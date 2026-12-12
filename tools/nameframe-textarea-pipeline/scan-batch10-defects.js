// Fine-grained per-pixel defect scanner for batch10 name frames.
// For each frame: (1) report the center-plaque alpha/RGB stats, (2) do a
// connected-component labeling of all alpha>12 pixels and report every
// component's bounding box + pixel count, so isolated small fragments can
// be told apart from the main decoration body without guessing.
const path = require("path");
const sharp = require("sharp");

const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const FRAMES = ["412", "414", "415", "419", "420", "421", "422", "423", "424", "425"];
const ALPHA_THRESHOLD = 12;

async function loadAlpha(imgPath) {
  const { data, info } = await sharp(imgPath).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, channels: info.channels };
}

// 4-connected component labeling over the alpha>threshold mask.
function connectedComponents(img, threshold) {
  const { width, height, data, channels } = img;
  const labels = new Int32Array(width * height).fill(-1);
  const comps = [];
  const stack = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (labels[idx] !== -1) continue;
      const a = data[idx * channels + 3];
      if (a <= threshold) continue;
      // flood fill
      const compId = comps.length;
      labels[idx] = compId;
      stack.push(idx);
      let minX = x, maxX = x, minY = y, maxY = y, count = 0;
      while (stack.length) {
        const cur = stack.pop();
        const cy = Math.floor(cur / width);
        const cx = cur % width;
        count++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
        const neighbors = [
          [cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1],
        ];
        for (const [nx, ny] of neighbors) {
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const nIdx = ny * width + nx;
          if (labels[nIdx] !== -1) continue;
          const na = data[nIdx * channels + 3];
          if (na <= threshold) continue;
          labels[nIdx] = compId;
          stack.push(nIdx);
        }
      }
      comps.push({ id: compId, minX, maxX, minY, maxY, count, w: maxX - minX + 1, h: maxY - minY + 1 });
    }
  }
  return comps;
}

function samplePatch(img, cx, cy, half) {
  const { data, width, height, channels } = img;
  let sumA = 0, sumR = 0, sumG = 0, sumB = 0, n = 0;
  let minA = 255, maxA = 0;
  for (let y = Math.max(0, cy - half); y <= Math.min(height - 1, cy + half); y++) {
    for (let x = Math.max(0, cx - half); x <= Math.min(width - 1, cx + half); x++) {
      const idx = (y * width + x) * channels;
      const a = data[idx + 3];
      sumA += a; sumR += data[idx]; sumG += data[idx + 1]; sumB += data[idx + 2];
      if (a < minA) minA = a;
      if (a > maxA) maxA = a;
      n++;
    }
  }
  return { avgA: sumA / n, avgR: sumR / n, avgG: sumG / n, avgB: sumB / n, minA, maxA, n };
}

async function main() {
  const report = {};
  for (const num of FRAMES) {
    const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
    const img = await loadAlpha(imgPath);
    const { width, height } = img;
    const cx = Math.floor(width / 2), cy = Math.floor(height / 2);

    const centerPatch = samplePatch(img, cx, cy, 20);
    const centerPatchSmall = samplePatch(img, cx, cy, 6);

    // Border strip check: outermost 2px ring should be fully alpha=0 (or
    // very close) for every frame. Report any pixel with alpha>threshold
    // within the outer 2px ring.
    const borderViolations = [];
    const checkBorderPixel = (x, y) => {
      const idx = (y * width + x) * img.channels;
      const a = img.data[idx + 3];
      if (a > ALPHA_THRESHOLD) borderViolations.push({ x, y, a, r: img.data[idx], g: img.data[idx + 1], b: img.data[idx + 2] });
    };
    for (let x = 0; x < width; x++) { checkBorderPixel(x, 0); checkBorderPixel(x, 1); checkBorderPixel(x, height - 1); checkBorderPixel(x, height - 2); }
    for (let y = 0; y < height; y++) { checkBorderPixel(0, y); checkBorderPixel(1, y); checkBorderPixel(width - 1, y); checkBorderPixel(width - 2, y); }

    const comps = connectedComponents(img, ALPHA_THRESHOLD);
    comps.sort((a, b) => b.count - a.count);
    const totalDecorationPixels = comps.reduce((s, c) => s + c.count, 0);
    const smallComps = comps.filter((c) => c.count < 400 && c.count > 0);

    report[num] = {
      width, height,
      centerPatch20px: centerPatch,
      centerPatch6px: centerPatchSmall,
      borderViolationCount: borderViolations.length,
      borderViolationsSample: borderViolations.slice(0, 20),
      totalComponents: comps.length,
      topComponents: comps.slice(0, 6).map((c) => ({ count: c.count, bbox: [c.minX, c.minY, c.maxX, c.maxY], w: c.w, h: c.h })),
      smallComponents: smallComps.map((c) => ({ count: c.count, bbox: [c.minX, c.minY, c.maxX, c.maxY], w: c.w, h: c.h })),
    };
    console.log(`No.${num}: center20=A${centerPatch.avgA.toFixed(1)} RGB(${centerPatch.avgR.toFixed(0)},${centerPatch.avgG.toFixed(0)},${centerPatch.avgB.toFixed(0)}) minA/maxA=${centerPatch.minA}/${centerPatch.maxA} | borderViol=${borderViolations.length} | comps=${comps.length} smallComps=${smallComps.length}`);
    if (smallComps.length) {
      for (const c of smallComps) console.log(`    small comp: count=${c.count} bbox=[${c.minX},${c.minY}]-[${c.maxX},${c.maxY}] (${c.w}x${c.h})`);
    }
  }
  require("fs").writeFileSync(path.join(__dirname, "out", "defect_scan_batch10.json"), JSON.stringify(report, null, 2));
}
main().catch((e) => { console.error(e); process.exit(1); });
