// No.65/188/192: 粗いスイープでleft/right%が既存値と完全一致する解が
// 見つかっているため、xStart/xEndをその値に固定し、垂直方向(alpha×anchorY
// ×margin)だけを精密スイープして、top/bottomも再現できるか確認する
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { loadAlphaImage, rowUnsafe } = require("../lib/pixelSearch");

const REPO_ROOT = path.join(__dirname, "..", "..", "..");
const ASSET_DIR = path.join(REPO_ROOT, "assets", "nameframes");

function loadDefinitions() {
  const code = fs.readFileSync(path.join(REPO_ROOT, "js", "nameframes.js"), "utf8");
  const sandbox = { document: { createElement: () => ({ getContext: () => ({ measureText: () => ({ width: 0 }) }) }) } };
  vm.createContext(sandbox);
  vm.runInContext(code + "\nthis.__M = NameFrameModule;", sandbox);
  return sandbox.__M.getAllDefinitions();
}

const TARGETS = [65, 188, 192];
const TOL = 0.05;
function closeEnough(a, b) { return Math.abs(a - b) <= TOL; }

async function main() {
  const defs = loadDefinitions().filter((d) => TARGETS.includes(d.trophyNumber));
  for (const def of defs) {
    const imgPath = path.join(ASSET_DIR, path.basename(def.image));
    const img = await loadAlphaImage(imgPath);
    const target = def.textArea;

    let found = null, closest = null;
    for (let margin = 0; margin <= 2.0; margin += 0.1) {
      // target.left = Lpct + margin なので、marginを決めればLpctが決まる(xStart/xEndは
      // marginとは独立に「生の」Lpctから算出する必要があるため、Lpct = target.left - margin)
      const Lpct = target.left - margin;
      if (Lpct < 0) continue;
      const xStart = Math.round((Lpct / 100) * img.width);
      const xEnd = img.width - xStart;
      if (xEnd <= xStart) continue;
      for (let alpha = 0; alpha <= 40; alpha += 1) {
        for (let dy = -50; dy <= 50; dy += 1) {
          const anchorY = Math.floor(img.height / 2) + dy;
          const ay = Math.max(0, Math.min(img.height - 1, anchorY));
          let topSafe = ay, bottomSafe = ay;
          while (topSafe - 1 >= 0 && !rowUnsafe(img, topSafe - 1, xStart, xEnd, alpha)) topSafe--;
          while (bottomSafe + 1 < img.height && !rowUnsafe(img, bottomSafe + 1, xStart, xEnd, alpha)) bottomSafe++;
          const topInsetPx = topSafe, bottomInsetPx = img.height - 1 - bottomSafe;
          const top = Math.round(((topInsetPx / img.height) * 100 + margin) * 10) / 10;
          const bottom = Math.round(((bottomInsetPx / img.height) * 100 + margin) * 10) / 10;
          const dist = Math.abs(top - target.top) + Math.abs(bottom - target.bottom);
          if (!closest || dist < closest.dist) closest = { dist, alpha, margin: Math.round(margin * 10) / 10, dy, top, bottom };
          if (closeEnough(top, target.top) && closeEnough(bottom, target.bottom)) {
            found = { alpha, margin: Math.round(margin * 10) / 10, dy, top, bottom };
          }
        }
        if (found) break;
      }
      if (found) break;
    }
    console.log(`No.${def.trophyNumber}: target top/bottom=${target.top}/${target.bottom} -> ${found ? "REPRODUCED " + JSON.stringify(found) : "NOT reproduced, closest=" + JSON.stringify(closest)}`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
