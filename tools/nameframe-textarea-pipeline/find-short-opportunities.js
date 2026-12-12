// 【修正ラウンド】各フレームの「現在の実効フォント(base+既存variants込み、
// getEffectiveTextAreaそのものを使用)」と、「全候補中でフォントサイズを
// 最大化する候補(幅は問わない)」を比較し、short変異体を追加することで
// 1/5/8文字名の表示サイズを安全に(非劣化保証つきで)引き上げられるかを
// 調べる。既存のbase/longはそのまま、shortの追加のみを検討する。
const path = require("path");
const { loadAlphaImage, searchCandidates, verifyNoOverlap } = require("./lib/pixelSearch");
const { FontEvaluator } = require("./lib/fontEval");

const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };
const KEYS = ["c1", "c5", "c8", "c12"];
const REF_BOX_W = 232, REF_BOX_H = 70;
const OPTS = { fontWeight: 800, fontFamily: "sans-serif" };
const CLEAR_X = 1.5, CLEAR_Y = 1.5;
const FRAMES = ["395", "396", "397", "398", "399", "400", "401", "402", "405", "406"];

async function main() {
  const evaluator = new FontEvaluator();
  await evaluator.init();

  const evalEffective = (frameId) => evaluator.page.evaluate(({ frameId, names, opts, w, h }) => {
    const out = {};
    for (const [k, n] of Object.entries(names)) {
      const r = NameFrameModule.getEffectiveTextArea(frameId, n, w, h, opts);
      out[k] = r.fontPx;
    }
    return out;
  }, { frameId, names: NAMES, opts: OPTS, w: REF_BOX_W, h: REF_BOX_H });

  const evalAreasRaw = (frameId, areas) => evaluator.page.evaluate(({ frameId, areas, names, opts, w, h }) => {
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

  for (const num of FRAMES) {
    const frameId = `frame_${num}`;
    const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
    const img = await loadAlphaImage(imgPath);
    const curEff = await evalEffective(frameId);

    const expand = (a) => ({ left: Math.max(0, a.left - CLEAR_X), right: Math.max(0, a.right - CLEAR_X), top: Math.max(0, a.top - CLEAR_Y), bottom: Math.max(0, a.bottom - CLEAR_Y) });
    const seen = new Map();
    for (let anchorY = 8; anchorY <= img.height - 8; anchorY += 2) {
      const sym = searchCandidates(img, { alphaThreshold: 12, marginPct: 1.5, widthFloorPct: 16, stepPct: 0.5, anchorY });
      for (const c of sym) {
        const a = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
        if (a.left + a.right >= 90 || a.top + a.bottom >= 90) continue;
        const k = `${a.left}/${a.right}/${a.top}/${a.bottom}`;
        if (!seen.has(k)) seen.set(k, a);
      }
    }
    const cands = Array.from(seen.values()).filter((a) => verifyNoOverlap(img, a, 12) && verifyNoOverlap(img, expand(a), 12));
    const fonts = await evalAreasRaw(frameId, cands);
    cands.forEach((a, i) => { a.fonts = fonts[i]; a.widthPct = 100 - a.left - a.right; });

    // best candidate per key (font-maximizing for c1/c5/c8 specifically,
    // since those are the "short name" lengths that matter most for the
    // My Profile / ranking visibility emphasis)
    const scoreShort = (a) => a.fonts.c1 + a.fonts.c5 + a.fonts.c8; // short-name-centric score
    let best = null;
    for (const a of cands) {
      if (!best || scoreShort(a) > scoreShort(best) || (scoreShort(a) === scoreShort(best) && a.widthPct > best.widthPct)) best = a;
    }
    const improves = best && KEYS.some((k) => best.fonts[k] > curEff[k]);
    console.log(`No.${num}: current effective=${JSON.stringify(curEff)}`);
    console.log(`  best-short-candidate area=${JSON.stringify({ left: best.left, right: best.right, top: best.top, bottom: best.bottom })} w=${best.widthPct.toFixed(1)} fonts=${JSON.stringify(best.fonts)} ${improves ? "=> IMPROVEMENT" : "=> no improvement"}`);
  }
  await evaluator.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
