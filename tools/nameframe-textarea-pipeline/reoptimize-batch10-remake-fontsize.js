// No.419/420/421/425 の新アートワーク(ユーザー提供の再制作版、構造的ピンチ
// 問題を解消したもの)に対して、textArea/textAreaVariantsを完全に一から
// (旧アートワーク向けの値を一切引き継がず)再探索する。
//
// 手法はbatch9/batch10のreoptimize-*-fontsize.jsと同じ(本番コードの
// fitSingleLineFontPx/getEffectiveTextAreaをヘッドレスChromiumで直接呼ぶ。
// 計算式の再実装はしない)だが、旧アートワーク向けの既存textAreaを基準に
// 「置き換えると改善するか」を検証するのではなく、新しい画像の全域を
// ゼロから総当たりして最良の base/short/long を選び直す点が異なる
// (旧textAreaは完全に別の、はるかに悪いジオメトリ向けに調整された値のため、
// 引き継ぐ意味がない: タスク指示のとおり)。
//
// 使い方: node tools/nameframe-textarea-pipeline/reoptimize-batch10-remake-fontsize.js
const path = require("path");
const fs = require("fs");
const { loadAlphaImage, searchCandidates, searchCandidatesAsymmetric, verifyNoOverlap } = require("./lib/pixelSearch");
const { FontEvaluator } = require("./lib/fontEval");

const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");

const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12ja: "あいうえおかきくけこさし", c12latin: "ABCDEFGHIJKL" };
const REF_BOX_W = 232, REF_BOX_H = 70; // 390px幅プロフィール画面相当(既存踏襲の基準箱)
const OPTS = { fontWeight: 800, fontFamily: "sans-serif" };
const CLEAR_X = 1.5, CLEAR_Y = 1.5; // 採用前の追加安全マージン検証用(候補自体のmarginPctとは別に、さらに広げた矩形でも非重なりであることを確認する)

const FRAMES = [419, 420, 421, 425];

function widthPctOf(a) { return 100 - a.left - a.right; }
function areaOf(a) { return (100 - a.left - a.right) * (100 - a.top - a.bottom); }
function key(a) { return `${a.left}/${a.right}/${a.top}/${a.bottom}`; }

async function main() {
  const evaluator = new FontEvaluator();
  await evaluator.init();

  const evalAll = (frameId, areas) => evaluator.page.evaluate(({ frameId, areas, names, opts, w, h }) => {
    const def = NameFrameModule.getDefinition(frameId);
    const original = def.textArea;
    const out = areas.map((area) => {
      def.textArea = area;
      const f = {};
      for (const [k, n] of Object.entries(names)) f[k] = NameFrameModule.fitSingleLineFontPx(n, frameId, w, h, opts);
      return f;
    });
    def.textArea = original;
    return out;
  }, { frameId, areas, names: NAMES, opts: OPTS, w: REF_BOX_W, h: REF_BOX_H });

  const evalEffective = (frameId, candidateAreas) => evaluator.page.evaluate(({ frameId, candidateAreas, names, opts, w, h }) => {
    const def = NameFrameModule.getDefinition(frameId);
    const originalArea = def.textArea;
    const originalVariants = def.textAreaVariants;
    const out = {};
    def.textArea = candidateAreas.existing;
    def.textAreaVariants = candidateAreas.variants;
    for (const [k, n] of Object.entries(names)) {
      const r = NameFrameModule.getEffectiveTextArea(frameId, n, w, h, opts);
      out[k] = { fontPx: r.fontPx, variant: r.variant };
    }
    def.textArea = originalArea;
    def.textAreaVariants = originalVariants;
    return out;
  }, { frameId, candidateAreas, names: NAMES, opts: OPTS, w: REF_BOX_W, h: REF_BOX_H });

  const results = {};
  for (const num of FRAMES) {
    const frameId = `frame_${num}`;
    const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
    const img = await loadAlphaImage(imgPath);
    const expand = (a) => ({ left: Math.max(0, a.left - CLEAR_X), right: Math.max(0, a.right - CLEAR_X), top: Math.max(0, a.top - CLEAR_Y), bottom: Math.max(0, a.bottom - CLEAR_Y) });

    // 画像全域をanchorY 2px刻みで総当たり(対称・非対称の両方)
    const seen = new Map();
    const anchorLo = 6, anchorHi = img.height - 6;
    for (let anchorY = anchorLo; anchorY <= anchorHi; anchorY += 2) {
      const sym = searchCandidates(img, { alphaThreshold: 12, marginPct: 1.5, widthFloorPct: 10, stepPct: 0.5, anchorY });
      const asym = searchCandidatesAsymmetric(img, { alphaThreshold: 12, marginPct: 1.5, leftMinPct: 2, leftMaxPct: 48, rightMinPct: 2, rightMaxPct: 48, stepPct: 1, anchorY });
      for (const c of sym.concat(asym)) {
        const a = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
        if (a.left + a.right >= 92 || a.top + a.bottom >= 92) continue;
        if (!seen.has(key(a))) seen.set(key(a), { area: a, anchorY });
      }
    }
    // 縦方向の中心が画像中心から離れすぎている(=枠の外側の非現実的な帯)候補を除外
    const isCentered = (a) => {
      const centerPct = (a.top + (100 - a.top - a.bottom) / 2);
      return Math.abs(centerPct - 50) <= 20;
    };
    const cands = Array.from(seen.values())
      .filter((c) => isCentered(c.area))
      .filter((c) => verifyNoOverlap(img, c.area, 12) && verifyNoOverlap(img, expand(c.area), 12));
    const fonts = await evalAll(frameId, cands.map((c) => c.area));
    cands.forEach((c, i) => { c.fonts = fonts[i]; c.widthPct = widthPctOf(c.area); });

    const better = (x, y, keys) => {
      for (const k of keys) { if (x.fonts[k] !== y.fonts[k]) return x.fonts[k] > y.fonts[k]; }
      if (x.widthPct !== y.widthPct) return x.widthPct > y.widthPct;
      return areaOf(x.area) > areaOf(y.area);
    };
    // base: 12文字(ja/latin)を主、8文字を副に最大化する候補(どのvariantも
    // 無い名前にも使われる「常に有効な」フォールバックのため、最長名に強い
    // ものを選ぶ)
    const bestBase = cands.reduce((best, c) => (!best || better(c, best, ["c12ja", "c12latin", "c8"])) ? c : best, null);
    // short: 1/5/8文字(短い名前)を最大化する候補
    const bestShort = cands.reduce((best, c) => (!best || better(c, best, ["c1", "c5", "c8"])) ? c : best, null);
    // long: 12文字(ja/latin)に特化して、baseよりさらに有利な候補があるか
    // (baseと同じ場合は採用しない=冗長なvariantを増やさない)
    const bestLong = cands.reduce((best, c) => (!best || better(c, best, ["c12latin", "c12ja", "c8"])) ? c : best, null);

    const variants = {};
    if (bestShort && key(bestShort.area) !== key(bestBase.area)) variants.short = bestShort.area;
    if (bestLong && key(bestLong.area) !== key(bestBase.area) && (!bestShort || key(bestLong.area) !== key(bestShort.area))) {
      // bestLongがbestBaseより実際に優れている場合のみ候補として残す
      const dummy = { fonts: bestLong.fonts, widthPct: bestLong.widthPct, area: bestLong.area };
      if (better(dummy, bestBase, ["c12latin", "c12ja"])) variants.long = bestLong.area;
    }

    const afterEff = await evalEffective(frameId, { existing: bestBase.area, variants });

    results[num] = {
      totalCandidates: cands.length,
      base: bestBase.area,
      baseFonts: bestBase.fonts,
      shortCandidate: bestShort ? { area: bestShort.area, fonts: bestShort.fonts } : null,
      longCandidate: bestLong ? { area: bestLong.area, fonts: bestLong.fonts } : null,
      variantsAdopted: variants,
      effectiveFonts: afterEff,
    };
    console.log(`\n=== No.${num} ===`);
    console.log("  候補数:", cands.length);
    console.log("  base:", JSON.stringify(bestBase.area), "fonts=", JSON.stringify(bestBase.fonts));
    if (variants.short) console.log("  short:", JSON.stringify(variants.short), "fonts=", JSON.stringify(bestShort.fonts));
    if (variants.long) console.log("  long:", JSON.stringify(variants.long), "fonts=", JSON.stringify(bestLong.fonts));
    console.log("  effective(採用後) 1/5/8/12ja/12latin:", JSON.stringify(afterEff));
  }

  fs.writeFileSync(path.join(OUT_DIR, "reoptimize_fontsize_batch10_remake.json"), JSON.stringify(results, null, 2));
  await evaluator.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
