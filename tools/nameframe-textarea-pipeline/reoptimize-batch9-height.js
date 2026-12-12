// 【修正ラウンド】batch9の高さ方向(textArea.top/bottom)の再探索。
// 元のanalyze-batch9.jsはanchorYを6px刻み(20〜196)で探索し、横幅優先の
// タイブレークで候補を選んでいた。本スクリプトはanchorYを2px刻み
// (8〜height-8)まで細かくし、かつ「現在採用中のleft/right(横幅)を固定した
// ときに、より高さ(フォントサイズ)が稼げるtop/bottom候補が存在するか」を
// 専用に調べる(横幅を犠牲にしない改善のみを探す)。
// 既存のanalyze-batch9.js・js/nameframes.jsは変更しない(読み取り専用)。
const path = require("path");
const fs = require("fs");
const { loadAlphaImage, searchCandidates, searchCandidatesAsymmetric, verifyNoOverlap } = require("./lib/pixelSearch");
const { FontEvaluator } = require("./lib/fontEval");

const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");

const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };
const KEYS = ["c8", "c5", "c12", "c1"];
const REF_BOX_W = 232, REF_BOX_H = 70;
const OPTS = { fontWeight: 800, fontFamily: "sans-serif" };
const CLEAR_X = 1.5, CLEAR_Y = 1.5;

// 現在js/nameframes.jsに採用済みのtextArea(base)。left/rightはこのまま
// 固定し、top/bottomだけをより良く出来ないか探す。
const CURRENT = {
  395: { left: 11, right: 11, top: 43.6, bottom: 21.4 },
  396: { left: 12.5, right: 12.5, top: 54.3, bottom: 22.3 },
  397: { left: 13, right: 13, top: 46.9, bottom: 27.9 },
  398: { left: 12, right: 12, top: 45.9, bottom: 28.8 },
  399: { left: 12, right: 12, top: 46.4, bottom: 30.2 },
  400: { left: 12.5, right: 12.5, top: 39.9, bottom: 33.9 },
  401: { left: 12, right: 12, top: 39.5, bottom: 37.1 },
  402: { left: 12.5, right: 12.5, top: 39.5, bottom: 34.8 },
  405: { left: 12.5, right: 12.5, top: 51, bottom: 27.4 },
  406: { left: 16.5, right: 16.5, top: 48.7, bottom: 29.7 },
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

  const results = {};
  for (const num of Object.keys(CURRENT)) {
    const frameId = `frame_${num}`;
    const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
    const img = await loadAlphaImage(imgPath);
    const cur = CURRENT[num];
    const expand = (a) => ({ left: Math.max(0, a.left - CLEAR_X), right: Math.max(0, a.right - CLEAR_X), top: Math.max(0, a.top - CLEAR_Y), bottom: Math.max(0, a.bottom - CLEAR_Y) });

    // (A) current baseline font, for comparison
    const [curFonts] = await evalAll(frameId, [cur]);

    // (B) fine anchorY sweep, symmetric search only, collecting ALL candidates
    // (not just at the current width) so we can inspect both "same width,
    // better height" and "any width>=65%, better height" opportunities.
    const seen = new Map();
    for (let anchorY = 8; anchorY <= img.height - 8; anchorY += 2) {
      const sym = searchCandidates(img, { alphaThreshold: 12, marginPct: 1.5, widthFloorPct: 16, stepPct: 0.5, anchorY });
      for (const c of sym) {
        const a = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
        if (a.left + a.right >= 90 || a.top + a.bottom >= 90) continue;
        if (!seen.has(key(a))) seen.set(key(a), { area: a, anchorY });
      }
    }
    const cands = Array.from(seen.values()).filter((c) => verifyNoOverlap(img, c.area, 12) && verifyNoOverlap(img, expand(c.area), 12));
    const fonts = await evalAll(frameId, cands.map((c) => c.area));
    cands.forEach((c, i) => { c.fonts = fonts[i]; c.widthPct = widthPctOf(c.area); });

    // same-left/right candidates (within 0.1pt tolerance of current width)
    const sameWidth = cands.filter((c) => Math.abs(c.area.left - cur.left) < 0.6 && Math.abs(c.area.right - cur.right) < 0.6);
    const better = (x, y) => KEYS.some((k) => x.fonts[k] > y.fonts[k]) && KEYS.every((k) => x.fonts[k] >= y.fonts[k]);
    let bestSameWidth = null;
    for (const c of sameWidth) if (better(c, { fonts: curFonts })) {
      if (!bestSameWidth || KEYS.some((k) => c.fonts[k] > bestSameWidth.fonts[k])) {
        // prefer the one with the largest area among improvements
        if (!bestSameWidth || areaOf(c.area) > areaOf(bestSameWidth.area)) bestSameWidth = c;
      }
    }

    // also: best candidate at width >= current width - 1 (allow trivial width
    // give-back only if it strictly improves font and stays >= current-1pt)
    const widthFloor = cur ? (100 - cur.left - cur.right) - 1 : 0;
    let bestAtOrAboveWidth = null;
    for (const c of cands) {
      if (c.widthPct < widthFloor) continue;
      if (better(c, { fonts: curFonts })) {
        if (!bestAtOrAboveWidth || KEYS.some((k) => c.fonts[k] > bestAtOrAboveWidth.fonts[k]) ||
            (KEYS.every((k) => c.fonts[k] === bestAtOrAboveWidth.fonts[k]) && c.widthPct > bestAtOrAboveWidth.widthPct)) {
          bestAtOrAboveWidth = c;
        }
      }
    }

    results[num] = {
      current: { area: cur, fonts: curFonts, widthPct: widthPctOf(cur) },
      bestSameWidth: bestSameWidth ? { area: bestSameWidth.area, fonts: bestSameWidth.fonts, widthPct: bestSameWidth.widthPct, anchorY: bestSameWidth.anchorY } : null,
      bestAtOrAboveWidth: bestAtOrAboveWidth ? { area: bestAtOrAboveWidth.area, fonts: bestAtOrAboveWidth.fonts, widthPct: bestAtOrAboveWidth.widthPct, anchorY: bestAtOrAboveWidth.anchorY } : null,
      totalCandidates: cands.length,
    };
    console.log(`No.${num}: current=${JSON.stringify(cur)} w=${widthPctOf(cur).toFixed(1)} fonts=${JSON.stringify(curFonts)}`);
    console.log(`  bestSameWidth=${bestSameWidth ? JSON.stringify(bestSameWidth.area) + " fonts=" + JSON.stringify(bestSameWidth.fonts) : "なし(改善候補なし)"}`);
    console.log(`  bestAtOrAboveWidth=${bestAtOrAboveWidth ? JSON.stringify(bestAtOrAboveWidth.area) + " w=" + bestAtOrAboveWidth.widthPct.toFixed(1) + " fonts=" + JSON.stringify(bestAtOrAboveWidth.fonts) : "なし(改善候補なし)"}`);
  }
  fs.writeFileSync(path.join(OUT_DIR, "reoptimize_height_batch9.json"), JSON.stringify(results, null, 2));
  await evaluator.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
