// ネームフレーム第6弾のうち、12文字名の表示品質基準(390px幅相当で
// 既存中央値11px以上)をわずかに下回っているNo.233・235・246の3種類
// だけを対象に、textAreaVariants(short/long)を再探索する。
//
// 方針(reoptimize-batch10-fontsize.jsと同じ考え方を踏襲):
//   ・既存のtextArea(base)自体は一切変更しない。既存の表示が絶対に
//     悪化しないことを構造的に保証するため(getEffectiveTextArea/
//     getEffectiveBoxFitはexisting/short/longのうちフォントサイズが
//     最大になる候補を自動選択する)。
//   ・anchorYの刻みをanalyze-batch6.jsより細かく(5→2)、範囲も広げ、
//     stepPctも細かくして(対称0.5→0.25、非対称1→0.5)、より密な
//     候補集合から再探索する。
//   ・装飾との重なり判定(alphaThreshold=12)、追加の安全マージン確認
//     (CLEAR_X/CLEAR_Y=1.5、既存のanalyze-batch6.jsと同じ基準)は
//     一切緩めない。
//   ・画像の縦中心から大きく外れた非現実的な候補を除外する安全フィルタ
//     (batch10のreoptimizeスクリプトと同じisCentered)も適用する。
//
// 使い方: node tools/nameframe-textarea-pipeline/reoptimize-batch6-233-235-246.js
const path = require("path");
const fs = require("fs");
const { loadAlphaImage, searchCandidates, searchCandidatesAsymmetric, verifyNoOverlap } = require("./lib/pixelSearch");
const { drawOverlay } = require("./lib/overlay");
const { FontEvaluator } = require("./lib/fontEval");

const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");

const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };
const REF_BOX_W = 232, REF_BOX_H = 70; // 390px幅マイプロフィール実測値(既存と同じ基準)
const OPTS = { fontWeight: 800, fontFamily: "sans-serif" };
const CLEAR_X = 1.5, CLEAR_Y = 1.5; // analyze-batch6.jsと同じ安全マージン(緩めない)

// 既存(origin/main、js/nameframes.js)のtextArea/textAreaVariantsをそのまま
// 転記した、読み取り専用の比較基準。このスクリプト内でも書き換えない
const CURRENT = {
  233: {
    textArea: { left: 14.5, right: 29.5, top: 33.4, bottom: 33.9 },
    variants: { short: { left: 17.5, right: 32.5, top: 32.1, bottom: 28.4 }, long: { left: 13.5, right: 29.5, top: 35.3, bottom: 33.9 } },
  },
  235: {
    textArea: { left: 15.5, right: 28.5, top: 41.8, bottom: 21.9 },
    variants: { short: { left: 17.5, right: 31.5, top: 41.8, bottom: 18.2 }, long: { left: 14.5, right: 28.5, top: 44.6, bottom: 23.3 } },
  },
  246: {
    textArea: { left: 13.5, right: 30.5, top: 36.2, bottom: 39.5 },
    variants: { short: { left: 16.5, right: 35.5, top: 31.6, bottom: 29.7 }, long: { left: 12.5, right: 30.5, top: 38.5, bottom: 39.5 } },
  },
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

  // 本番のgetEffectiveTextArea(existing/short/longの3枠から最大フォント
  // サイズになる候補を自動選択する実関数)に候補群をそのまま渡して評価する
  // (選定ロジックの二重実装はしない)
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

    const beforeEff = await evalEffective(frameId, { existing: cur.textArea, variants: cur.variants });

    const seen = new Map();
    const anchorLo = 30, anchorHi = img.height - 30;
    for (let anchorY = anchorLo; anchorY <= anchorHi; anchorY += 2) {
      const sym = searchCandidates(img, { alphaThreshold: 12, marginPct: 1.5, widthFloorPct: 10, stepPct: 0.25, anchorY });
      const asym = searchCandidatesAsymmetric(img, { alphaThreshold: 12, marginPct: 1.5, leftMinPct: 2, leftMaxPct: 48, rightMinPct: 2, rightMaxPct: 48, stepPct: 0.5, anchorY });
      for (const c of sym.concat(asym)) {
        const a = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
        if (a.left + a.right >= 92 || a.top + a.bottom >= 92) continue;
        if (!seen.has(key(a))) seen.set(key(a), { area: a, anchorY });
      }
    }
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
    const bestShort = cands.reduce((best, c) => (!best || better(c, best, ["c1", "c5", "c8"])) ? c : best, null);
    const bestLong = cands.reduce((best, c) => (!best || better(c, best, ["c12", "c8"])) ? c : best, null);

    const candidateVariants = {};
    if (bestShort) candidateVariants.short = bestShort.area;
    if (bestLong) candidateVariants.long = bestLong.area;
    const afterEffNew = await evalEffective(frameId, { existing: cur.textArea, variants: candidateVariants });
    // 新旧の候補を両方とも渡し、本番の選定ロジック自体に「良い方」を
    // 選ばせる(人力で比較ロジックを再実装しない)。これにより新候補が
    // 既存より悪くても、既存のvariantsがそのまま選ばれ非劣化が保証される
    const combinedVariants = { short: candidateVariants.short || cur.variants.short, long: candidateVariants.long || cur.variants.long };
    const afterEffCombined = await evalEffective(frameId, { existing: cur.textArea, variants: combinedVariants });

    results[num] = {
      current: cur,
      beforeFonts: beforeEff,
      bestShortCandidate: bestShort ? { area: bestShort.area, fonts: bestShort.fonts, widthPct: bestShort.widthPct, anchorY: bestShort.anchorY } : null,
      bestLongCandidate: bestLong ? { area: bestLong.area, fonts: bestLong.fonts, widthPct: bestLong.widthPct, anchorY: bestLong.anchorY } : null,
      afterFontsWithNewVariantsOnly: afterEffNew,
      afterFontsWithCombinedVariants: afterEffCombined,
      totalCandidates: cands.length,
    };
    console.log(`\n=== No.${num} ===`);
    console.log("  現状(existing/short/long)の実効フォント:", JSON.stringify(beforeEff));
    console.log("  候補数:", cands.length);
    if (bestShort) console.log("  新bestShort:", JSON.stringify(bestShort.area), "幅%=" + bestShort.widthPct.toFixed(2), "fonts=" + JSON.stringify(bestShort.fonts));
    if (bestLong) console.log("  新bestLong:", JSON.stringify(bestLong.area), "幅%=" + bestLong.widthPct.toFixed(2), "fonts=" + JSON.stringify(bestLong.fonts));
    console.log("  新候補のみ採用時の実効フォント:", JSON.stringify(afterEffNew));
    console.log("  新旧併用(本番ロジックが自動選択)時の実効フォント:", JSON.stringify(afterEffCombined));

    await drawOverlay(imgPath, path.join(OUT_DIR, `overlay_reopt_batch6_${num}.png`), {
      existing: cur.textArea, short: bestShort && bestShort.area, long: bestLong && bestLong.area,
      width: img.width, height: img.height,
    });
  }

  fs.writeFileSync(path.join(OUT_DIR, "reoptimize_batch6_233_235_246.json"), JSON.stringify(results, null, 2));
  await evaluator.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
