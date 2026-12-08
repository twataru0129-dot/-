// 8枚の「シミュレーション再現不能」フレーム(No.065・158・187・188・192・
// 195・196・197)について、既存(出荷済み)のtextArea値を再現できる
// パラメータ組み合わせが実在するかを広くスイープして調べる。
// 既定パラメータ(alpha=12, margin=1.5, floor=34, anchor=中央行)での
// 再現に失敗したことは既に確認済みのため、ここでは alpha・margin・floor・
// anchorY(中央行からのずれ)を広く変えて試す。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { loadAlphaImage, searchCandidates } = require("../lib/pixelSearch");

const REPO_ROOT = path.join(__dirname, "..", "..", "..");
const ASSET_DIR = path.join(REPO_ROOT, "assets", "nameframes");

function loadDefinitions() {
  const code = fs.readFileSync(path.join(REPO_ROOT, "js", "nameframes.js"), "utf8");
  const sandbox = { document: { createElement: () => ({ getContext: () => ({ measureText: () => ({ width: 0 }) }) }) } };
  vm.createContext(sandbox);
  vm.runInContext(code + "\nthis.__M = NameFrameModule;", sandbox);
  return sandbox.__M.getAllDefinitions();
}

const ANOMALY_NUMBERS = [65, 158, 187, 188, 192, 195, 196, 197];
const TOL = 0.25; // 丸め誤差を考慮した許容差(%ポイント)

function closeEnough(a, b) { return Math.abs(a - b) <= TOL; }

async function main() {
  const defs = loadDefinitions().filter((d) => ANOMALY_NUMBERS.includes(d.trophyNumber));
  const results = [];

  for (const def of defs) {
    const imgPath = path.join(ASSET_DIR, path.basename(def.image));
    const img = await loadAlphaImage(imgPath);
    const target = def.textArea;
    let found = null;
    let closest = null;
    const triedCount = { value: 0 };

    const alphaOptions = [1, 4, 8, 12, 16, 20, 24];
    const marginOptions = [0, 0.5, 1.0, 1.5, 2.0];
    const floorOptions = [20, 25, 30, 34];
    const anchorDeltas = [-Math.round(img.height * 0.15), -Math.round(img.height * 0.08), 0, Math.round(img.height * 0.08), Math.round(img.height * 0.15)];

    outer:
    for (const alpha of alphaOptions) {
      for (const margin of marginOptions) {
        for (const floor of floorOptions) {
          for (const dy of anchorDeltas) {
            triedCount.value++;
            const anchorY = Math.floor(img.height / 2) + dy;
            const cands = searchCandidates(img, { alphaThreshold: alpha, marginPct: margin, widthFloorPct: floor, stepPct: 0.5, anchorY });
            // ターゲットのleft%に最も近い候補を探し、そのtop/bottomも一致するか確認
            for (const c of cands) {
              const dist = Math.abs(c.left - target.left) + Math.abs(c.right - target.right) + Math.abs(c.top - target.top) + Math.abs(c.bottom - target.bottom);
              if (!closest || dist < closest.dist) {
                closest = { dist, alpha, margin, floor, anchorY, anchorDeltaFromCenter: dy, candidate: { left: c.left, right: c.right, top: c.top, bottom: c.bottom } };
              }
              if (closeEnough(c.left, target.left) && closeEnough(c.right, target.right) &&
                  closeEnough(c.top, target.top) && closeEnough(c.bottom, target.bottom)) {
                found = { alpha, margin, floor, anchorY, anchorDeltaFromCenter: dy, candidate: { left: c.left, right: c.right, top: c.top, bottom: c.bottom } };
                break outer;
              }
            }
          }
        }
      }
    }

    results.push({
      frameId: def.frameId, trophyNumber: def.trophyNumber, target,
      triedCombinations: triedCount.value,
      reproduced: !!found, params: found, closest,
    });
    console.log(`No.${def.trophyNumber}: target=${JSON.stringify(target)} -> ${found ? "REPRODUCED with " + JSON.stringify(found) : "NOT reproduced; closest dist=" + closest.dist.toFixed(2) + " via " + JSON.stringify({ alpha: closest.alpha, margin: closest.margin, floor: closest.floor, anchorDeltaFromCenter: closest.anchorDeltaFromCenter }) + " candidate=" + JSON.stringify(closest.candidate)}`);
  }

  fs.writeFileSync(path.join(__dirname, "..", "out", "anomaly_sweep.json"), JSON.stringify(results, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
