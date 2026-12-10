const path = require("path");
const fs = require("fs");
const { loadAlphaImage, searchCandidates, verifyNoOverlap } = require("./lib/pixelSearch");
const { drawOverlay } = require("./lib/overlay");
const { FontEvaluator } = require("./lib/fontEval");

const FRAMES = ["071","112","142","158","194","197","198","214","216"];
const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");
fs.mkdirSync(OUT_DIR, { recursive: true });

const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };
const KEYS = Object.keys(NAMES);
const REF_BOX_W = 232, REF_BOX_H = 70;
const OPTS = { fontWeight: 800, fontFamily: "sans-serif" };

async function fontsFor(evaluator, frameId, area) {
  const out = {};
  for (const [k, name] of Object.entries(NAMES)) {
    out[k] = await evaluator.evalSingleLineFontPx(frameId, name, area, REF_BOX_W, REF_BOX_H, OPTS);
  }
  return out;
}
function maxPerKey(...fontObjs) {
  const out = {};
  for (const k of KEYS) out[k] = Math.max(...fontObjs.filter(Boolean).map(f => f[k]));
  return out;
}
function dominates(newMax, oldMax) {
  let strictlyBetter = false;
  for (const k of KEYS) {
    if (newMax[k] < oldMax[k]) return false;
    if (newMax[k] > oldMax[k]) strictlyBetter = true;
  }
  return strictlyBetter;
}

async function main() {
  const evaluator = new FontEvaluator();
  await evaluator.init();
  const results = [];

  for (const num of FRAMES) {
    const frameId = `frame_${num}`;
    const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
    const img = await loadAlphaImage(imgPath);
    const candidates = searchCandidates(img, { alphaThreshold: 12, marginPct: 1.5, widthFloorPct: 20, stepPct: 0.5 });

    const existingArea = await evaluator.page.evaluate((fid) => NameFrameModule.getDefinition(fid).textArea, frameId);
    const existingVariants = await evaluator.page.evaluate((fid) => NameFrameModule.getDefinition(fid).textAreaVariants || null, frameId);
    const existingBaseFonts = await fontsFor(evaluator, frameId, existingArea);
    const existingShortFonts = existingVariants && existingVariants.short ? await fontsFor(evaluator, frameId, existingVariants.short) : null;
    const existingLongFonts = existingVariants && existingVariants.long ? await fontsFor(evaluator, frameId, existingVariants.long) : null;
    const currentMax = maxPerKey(existingBaseFonts, existingShortFonts, existingLongFonts);

    const evaluated = [];
    for (const c of candidates) {
      const area = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
      const fonts = await fontsFor(evaluator, frameId, area);
      const safe = verifyNoOverlap(img, area, 12);
      if (safe) evaluated.push({ area, fonts });
    }

    // Try replacing BASE itself: new overall max = max(candidate, existingShort, existingLong) vs currentMax, must dominate
    let newBase = null, newBaseScore = -1;
    for (const e of evaluated) {
      const simMax = maxPerKey(e.fonts, existingShortFonts, existingLongFonts);
      if (dominates(simMax, currentMax)) {
        const score = KEYS.reduce((s,k)=>s+simMax[k],0);
        if (score > newBaseScore) { newBaseScore = score; newBase = e; }
      }
    }

    // Try adding/replacing SHORT slot (keep base+long as-is): simMax = max(existingBase, candidate, existingLong)
    let newShort = null, newShortScore = -1;
    for (const e of evaluated) {
      const simMax = maxPerKey(existingBaseFonts, e.fonts, existingLongFonts);
      if (dominates(simMax, currentMax)) {
        const score = KEYS.reduce((s,k)=>s+simMax[k],0);
        if (score > newShortScore) { newShortScore = score; newShort = e; }
      }
    }

    // Try adding/replacing LONG slot (keep base+short as-is): simMax = max(existingBase, existingShort, candidate)
    let newLong = null, newLongScore = -1;
    for (const e of evaluated) {
      const simMax = maxPerKey(existingBaseFonts, existingShortFonts, e.fonts);
      if (dominates(simMax, currentMax)) {
        const score = KEYS.reduce((s,k)=>s+simMax[k],0);
        if (score > newLongScore) { newLongScore = score; newLong = e; }
      }
    }

    const finalMax = maxPerKey(
      newBase ? newBase.fonts : existingBaseFonts,
      newShort ? newShort.fonts : existingShortFonts,
      newLong ? newLong.fonts : existingLongFonts
    );
    const improved = dominates(finalMax, currentMax);

    results.push({
      frameId, num, existingArea, existingVariants, currentMax,
      newBase: newBase ? { area: newBase.area, fonts: newBase.fonts } : null,
      newShort: newShort ? { area: newShort.area, fonts: newShort.fonts } : null,
      newLong: newLong ? { area: newLong.area, fonts: newLong.fonts } : null,
      finalMax, improved,
    });

    console.log(frameId, "currentMax:", JSON.stringify(currentMax), "-> finalMax:", JSON.stringify(finalMax), "improved:", improved,
      "| newBase:", newBase ? JSON.stringify(newBase.area) : "no change",
      "| newShort:", newShort ? JSON.stringify(newShort.area) : "no change",
      "| newLong:", newLong ? JSON.stringify(newLong.area) : "no change");

    await drawOverlay(imgPath, path.join(OUT_DIR, `overlay_b9_${num}.png`), {
      existing: newBase ? newBase.area : existingArea,
      short: newShort ? newShort.area : (existingVariants && existingVariants.short),
      long: newLong ? newLong.area : (existingVariants && existingVariants.long),
      width: img.width, height: img.height,
    });
  }

  fs.writeFileSync(path.join(OUT_DIR, "analysis_b9.json"), JSON.stringify(results, null, 2));
  await evaluator.close();
}
main().catch(e => { console.error(e); process.exit(1); });
