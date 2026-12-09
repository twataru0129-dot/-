const path = require("path");
const fs = require("fs");
const { loadAlphaImage, searchCandidatesAsymmetric, verifyNoOverlap } = require("./lib/pixelSearch");
const { drawOverlay } = require("./lib/overlay");
const { FontEvaluator } = require("./lib/fontEval");

const FRAMES = ["065","070","078","183","195","207","212","213"];
const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");
fs.mkdirSync(OUT_DIR, { recursive: true });

const SHORT_NAME = "さくら花子"; // 5 chars
const LONG_NAME = "あいうえおかきくけこさし"; // 12 chars
const REF_BOX_W = 232, REF_BOX_H = 70; // established 390px My Profile reference box

function fontPxFor(evaluator, frameId, name, area) {
  return evaluator.evalSingleLineFontPx(frameId, name, area, REF_BOX_W, REF_BOX_H, { fontWeight: 800, fontFamily: "sans-serif" });
}

async function main() {
  const evaluator = new FontEvaluator();
  await evaluator.init();
  const results = [];

  for (const num of FRAMES) {
    const frameId = `frame_${num}`;
    const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
    const img = await loadAlphaImage(imgPath);

    // wide asymmetric search: left/right independent, 1% steps
    const candidates = searchCandidatesAsymmetric(img, {
      alphaThreshold: 12, marginPct: 1.5,
      leftMinPct: 2, leftMaxPct: 40,
      rightMinPct: 2, rightMaxPct: 40,
      stepPct: 1,
    });

    // base = candidate maximizing 5-char font size (this becomes the new textArea)
    let base = null, baseFont = -1;
    for (const c of candidates) {
      const area = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
      const fpx = await fontPxFor(evaluator, frameId, SHORT_NAME, area);
      if (fpx > baseFont) { baseFont = fpx; base = area; }
    }

    // existing (old, symmetric, pre-change) font for comparison, before we touch def
    const oldFontShort = await evaluator.evalExisting(frameId, SHORT_NAME, REF_BOX_W, REF_BOX_H, { fontWeight: 800, fontFamily: "sans-serif" });
    const oldFontLong = await evaluator.evalExisting(frameId, LONG_NAME, REF_BOX_W, REF_BOX_H, { fontWeight: 800, fontFamily: "sans-serif" });

    // short candidate: best for 5-char beyond base (may equal base)
    let bestShort = null, bestShortFont = baseFont;
    for (const c of candidates) {
      const area = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
      const fpx = await fontPxFor(evaluator, frameId, SHORT_NAME, area);
      if (fpx > bestShortFont) { bestShortFont = fpx; bestShort = area; }
    }

    // long candidate: best for 12-char
    let bestLong = null, bestLongFontVsBase = await fontPxFor(evaluator, frameId, LONG_NAME, base);
    const baseFontLong = bestLongFontVsBase;
    for (const c of candidates) {
      const area = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
      const fpx = await fontPxFor(evaluator, frameId, LONG_NAME, area);
      if (fpx > bestLongFontVsBase) { bestLongFontVsBase = fpx; bestLong = area; }
    }

    const baseSafe = verifyNoOverlap(img, base, 12);
    const shortSafe = bestShort ? verifyNoOverlap(img, bestShort, 12) : null;
    const longSafe = bestLong ? verifyNoOverlap(img, bestLong, 12) : null;

    const centerXBase = (base.left + (100 - base.right)) / 2;

    results.push({
      frameId, num,
      base, baseFont, baseSafe, centerXBase,
      oldFontShort, oldFontLong,
      bestShort, bestShortFont: bestShort ? bestShortFont : null, shortSafe,
      bestLong, bestLongFont: bestLong ? bestLongFontVsBase : null, baseFontLong, longSafe,
    });

    await drawOverlay(imgPath, path.join(OUT_DIR, `overlay_${num}.png`), {
      existing: base, short: bestShort, long: bestLong, width: img.width, height: img.height,
    });

    console.log(frameId, "base:", JSON.stringify(base), "baseFont5:", baseFont, "(old:", oldFontShort, ") baseFont12:", baseFontLong, "(old:", oldFontLong, ") centerX:", centerXBase.toFixed(1),
      "short+:", bestShort ? bestShortFont : "none", "long+:", bestLong ? bestLongFontVsBase : "none",
      "safe(base/short/long):", baseSafe, shortSafe, longSafe);
  }

  fs.writeFileSync(path.join(OUT_DIR, "analysis_c8.json"), JSON.stringify(results, null, 2));
  await evaluator.close();
}
main().catch(e => { console.error(e); process.exit(1); });
