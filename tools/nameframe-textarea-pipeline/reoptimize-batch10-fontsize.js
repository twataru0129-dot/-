// 【PR #158 修正ラウンド、最重要項目】第10弾のtextArea/textAreaVariants
// 再最適化(文字サイズ改善)。対象: No.412/414/415/419/420/421/422/425
// (No.423/424はユーザー指示によりタッチしない)。
//
// 調査結果(投稿された調査メモのとおり): fitSingleLineFontPxForAreaの
// 高さ制約neededByHeight = (fontPx*lineHeightFactor / vertFrac) /
// FRAME_ASPECT_HEIGHT_RATIOが、特にNo.419/420/421/425で幅制約より先に
// 効いている(vertFracが13〜16%しかない)。横幅を削ってでも縦方向の安全帯を
// 広げたtextAreaVariants.shortを追加するのが、既存の確立手法
// (No.422/423/424で採用済み)。
//
// 既存のtextArea(base)自体は変更しない(=既存の12文字名の表示が絶対に
// 悪化しない)。variants.short/longだけを探索・追加/更新する。
// getEffectiveTextArea/getEffectiveBoxFitは名前ごとに
// existing/short/longのうちフォントサイズ最大のものを自動選択するため、
// 「既存を変えず候補を追加するだけ」は構造的に非劣化を保証する
// (batch9のreoptimize-batch9-height.js・batch10自身のanalyze-batch10.js
// と同じ考え方を踏襲)。
//
// 使い方: node tools/nameframe-textarea-pipeline/reoptimize-batch10-fontsize.js
const path = require("path");
const fs = require("fs");
const { loadAlphaImage, searchCandidates, searchCandidatesAsymmetric, verifyNoOverlap } = require("./lib/pixelSearch");
const { FontEvaluator } = require("./lib/fontEval");

const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");

const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };
const REF_BOX_W = 232, REF_BOX_H = 70;
const OPTS = { fontWeight: 800, fontFamily: "sans-serif" };
const CLEAR_X = 1.5, CLEAR_Y = 1.5;

// 対象フレーム。既存のtextArea/textAreaVariants(現状)はjs/nameframes.jsから
// そのまま転記(読み取り専用の比較基準)
const CURRENT = {
  412: { textArea: { left: 27.8, right: 27.5, top: 47.2, bottom: 32.4 } },
  414: { textArea: { left: 28.9, right: 25.1, top: 43.1, bottom: 34.3 } },
  415: { textArea: { left: 28.3, right: 31.7, top: 42.1, bottom: 35.2 } },
  419: { textArea: { left: 24.5, right: 24.5, top: 51.5, bottom: 32.5 } },
  420: { textArea: { left: 26.1, right: 27.6, top: 50.0, bottom: 36.6 } },
  421: { textArea: { left: 31.5, right: 31.5, top: 46.4, bottom: 39.9 }, variants: { long: { left: 31, right: 31, top: 46.4, bottom: 41.3 } } },
  422: { textArea: { left: 27.5, right: 27.5, top: 39.9, bottom: 36.7 }, variants: { short: { left: 29, right: 29, top: 38.5, bottom: 36.7 } } },
  425: { textArea: { left: 30.5, right: 31.5, top: 45.5, bottom: 39.5 } },
};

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

  // 実際のgetEffectiveTextArea相当(existing/short/long候補群からの
  // 最大選択)を、与えた候補セットに対して計算する(本番の選定ロジックを
  // 再実装せず、本番関数にそのまま候補群を渡して評価する)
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
  for (const num of Object.keys(CURRENT)) {
    const frameId = `frame_${num}`;
    const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
    const img = await loadAlphaImage(imgPath);
    const cur = CURRENT[num];
    const expand = (a) => ({ left: Math.max(0, a.left - CLEAR_X), right: Math.max(0, a.right - CLEAR_X), top: Math.max(0, a.top - CLEAR_Y), bottom: Math.max(0, a.bottom - CLEAR_Y) });

    // 1. 現状のbefore値(baseline)
    const beforeEff = await evalEffective(frameId, { existing: cur.textArea, variants: cur.variants || {} });

    // 2. anchorYスイープ(対称・非対称の両方)で全候補を集める。
    //    anchorYの範囲は既存のanalyze-batch10.jsと同じ20〜196に揃える
    //    (画像全高ではなく実際の「枠の開口部」付近に限定する: 画像の
    //    上下端近くまでanchorYを広げると、枠の絵柄が存在しない単なる
    //    余白(=枠の外側の透明領域)を「装飾と重ならない安全な帯」として
    //    誤検出してしまう。実際に421で up=1.5%/down=81.6% という、
    //    画像最上部に偏った非現実的な候補が出たため、この範囲制限に加えて
    //    縦方向の中心が画像中心に近いことも別途要求する)
    const seen = new Map();
    const anchorLo = Math.max(6, 20), anchorHi = Math.min(img.height - 6, 196);
    for (let anchorY = anchorLo; anchorY <= anchorHi; anchorY += 2) {
      const sym = searchCandidates(img, { alphaThreshold: 12, marginPct: 1.5, widthFloorPct: 10, stepPct: 0.5, anchorY });
      const asym = searchCandidatesAsymmetric(img, { alphaThreshold: 12, marginPct: 1.5, leftMinPct: 2, leftMaxPct: 48, rightMinPct: 2, rightMaxPct: 48, stepPct: 1, anchorY });
      for (const c of sym.concat(asym)) {
        const a = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
        if (a.left + a.right >= 92 || a.top + a.bottom >= 92) continue;
        if (!seen.has(key(a))) seen.set(key(a), { area: a, anchorY });
      }
    }
    // 縦方向の中心が画像の中心から離れすぎている(=枠の外側や端に偏った
    // 非現実的な帯)候補を除外する安全フィルタ
    const isCentered = (a) => {
      const centerPct = (a.top + (100 - a.top - a.bottom) / 2);
      return Math.abs(centerPct - 50) <= 20; // 画像縦中心から±20%以内
    };
    const cands = Array.from(seen.values())
      .filter((c) => isCentered(c.area))
      .filter((c) => verifyNoOverlap(img, c.area, 12) && verifyNoOverlap(img, expand(c.area), 12));
    const fonts = await evalAll(frameId, cands.map((c) => c.area));
    cands.forEach((c, i) => { c.fonts = fonts[i]; c.widthPct = widthPctOf(c.area); });

    // 3. "short"候補: 1/5/8文字向け。fonts.c1(=c5、幅が十分なら同値になりやすい)
    //    が最大のものを探す。同点は幅優先、その次に面積優先(既存の
    //    タイブレーク方針を踏襲)
    const better = (x, y, keys) => {
      for (const k of keys) { if (x.fonts[k] !== y.fonts[k]) return x.fonts[k] > y.fonts[k]; }
      if (x.widthPct !== y.widthPct) return x.widthPct > y.widthPct;
      return areaOf(x.area) > areaOf(y.area);
    };
    const bestShort = cands.reduce((best, c) => (!best || better(c, best, ["c1", "c5", "c8"])) ? c : best, null);
    const bestLong = cands.reduce((best, c) => (!best || better(c, best, ["c12", "c8"])) ? c : best, null);

    // 4. 候補セット(existingは不変。short/longは「既存のshort/long」と
    //    「新たに見つけたbestShort/bestLong」のうち、実際にgetEffective
    //    選択で勝つ方を両方渡して本番関数に選ばせる…のではなく、ここでは
    //    単純にbestShort/bestLongを採用候補とし、結果が既存以上であることを
        // 後段で検証する(existing自体は常にフォールバックとして残るため
    //    非劣化は構造的に保証される)
    const candidateVariants = {};
    if (bestShort) candidateVariants.short = bestShort.area;
    if (bestLong) candidateVariants.long = bestLong.area;
    // 既存のvariantsがあれば、新候補と共存させず「良い方」を選ぶため両方
    // 評価して比較する(置き換えによる退行を避ける)
    const afterEff = await evalEffective(frameId, { existing: cur.textArea, variants: candidateVariants });
    const afterEffKeepOld = cur.variants ? await evalEffective(frameId, { existing: cur.textArea, variants: cur.variants }) : null;

    results[num] = {
      current: cur,
      beforeFonts: beforeEff,
      bestShortCandidate: bestShort ? { area: bestShort.area, fonts: bestShort.fonts, widthPct: bestShort.widthPct } : null,
      bestLongCandidate: bestLong ? { area: bestLong.area, fonts: bestLong.fonts, widthPct: bestLong.widthPct } : null,
      afterFontsWithNewVariants: afterEff,
      afterFontsWithOldVariants: afterEffKeepOld,
      totalCandidates: cands.length,
    };
    console.log(`\n=== No.${num} ===`);
    console.log("  before(1/5/8/12):", JSON.stringify(beforeEff));
    console.log("  候補数:", cands.length);
    if (bestShort) console.log("  bestShort:", JSON.stringify(bestShort.area), "widthPct=" + bestShort.widthPct.toFixed(1), "fonts=" + JSON.stringify(bestShort.fonts));
    if (bestLong) console.log("  bestLong:", JSON.stringify(bestLong.area), "widthPct=" + bestLong.widthPct.toFixed(1), "fonts=" + JSON.stringify(bestLong.fonts));
    console.log("  after(新候補込み) 1/5/8/12:", JSON.stringify(afterEff));
  }

  fs.writeFileSync(path.join(OUT_DIR, "reoptimize_fontsize_batch10.json"), JSON.stringify(results, null, 2));
  await evaluator.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
