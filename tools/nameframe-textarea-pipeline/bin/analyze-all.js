// 全40フレームに対し、実際の安全領域探索(ピクセル解析)+実際の
// fitSingleLineFontPx(本番コードそのもの、ヘッドレスChromium経由)で
// short/long候補を評価し、既存textAreaとの比較結果をJSON出力する。
// 使い方: node bin/analyze-all.js [frame_005,frame_006,...]  (省略時は全40)
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { loadAlphaImage, searchCandidates, verifyNoOverlap } = require("../lib/pixelSearch");
const { FontEvaluator } = require("../lib/fontEval");
const { drawOverlay } = require("../lib/overlay");

const REPO_ROOT = path.join(__dirname, "..", "..", "..");
const ASSET_DIR = path.join(REPO_ROOT, "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "..", "out");
fs.mkdirSync(OUT_DIR, { recursive: true });

// nameframes.js の NAME_FRAME_DEFINITIONS を読む(本体コードを変更しない、
// 読み取り専用。Node上でvmサンドボックスに読み込むだけ)
function loadDefinitions() {
  const code = fs.readFileSync(path.join(REPO_ROOT, "js", "nameframes.js"), "utf8");
  const sandbox = { document: { createElement: () => ({ getContext: () => ({ measureText: () => ({ width: 0 }) }) }) } };
  vm.createContext(sandbox);
  vm.runInContext(code + "\nthis.__M = NameFrameModule;", sandbox);
  return sandbox.__M.getAllDefinitions();
}

const SHORT_NAME = "さくら花子"; // 5文字(代表名)
const LONG_NAME = "あいうえおかきくけこさし"; // 12文字(代表名)
const REF_BOX = { width: 232, height: 70 }; // 390px My Profile実測値(calibrate_reference_box.jsで確認済み)
const FONT_OPTS = { fontWeight: 800, fontFamily: "sans-serif" };

async function main() {
  const only = process.argv[2] ? process.argv[2].split(",") : null;
  const defs = loadDefinitions().filter((d) => !only || only.includes(d.frameId));

  const evaluator = new FontEvaluator();
  await evaluator.init();

  const report = [];
  for (const def of defs) {
    const num = def.trophyNumber;
    const imgPath = path.join(ASSET_DIR, path.basename(def.image));
    const img = await loadAlphaImage(imgPath);

    // 既存(現行)textAreaでの基準値
    const existingShortFont = await evaluator.evalSingleLineFontPx(def.frameId, SHORT_NAME, def.textArea, REF_BOX.width, REF_BOX.height, FONT_OPTS);
    const existingLongFont = await evaluator.evalSingleLineFontPx(def.frameId, LONG_NAME, def.textArea, REF_BOX.width, REF_BOX.height, FONT_OPTS);

    // 修正した目的関数(フォントサイズ最大化)で候補を生成: 既定パラメータ
    // (alpha=12, margin=1.5, floor=34)で候補矩形を全列挙し、各候補を実際の
    // fitSingleLineFontPxで評価してshort/long最良を選ぶ
    const candidates = searchCandidates(img, { alphaThreshold: 12, marginPct: 1.5, widthFloorPct: 34, stepPct: 0.5 });

    let bestShort = { area: def.textArea, fontPx: existingShortFont };
    let bestLong = { area: def.textArea, fontPx: existingLongFont };
    for (const cand of candidates) {
      const area = { left: cand.left, right: cand.right, top: cand.top, bottom: cand.bottom };
      const sFont = await evaluator.evalSingleLineFontPx(def.frameId, SHORT_NAME, area, REF_BOX.width, REF_BOX.height, FONT_OPTS);
      if (sFont > bestShort.fontPx) bestShort = { area, fontPx: sFont };
      const lFont = await evaluator.evalSingleLineFontPx(def.frameId, LONG_NAME, area, REF_BOX.width, REF_BOX.height, FONT_OPTS);
      if (lFont > bestLong.fontPx) bestLong = { area, fontPx: lFont };
    }

    const shortGain = bestShort.fontPx - existingShortFont;
    const longGain = bestLong.fontPx - existingLongFont;
    const shortSafe = shortGain > 0 ? verifyNoOverlap(img, bestShort.area, 12) : null;
    const longSafe = longGain > 0 ? verifyNoOverlap(img, bestLong.area, 12) : null;

    const entry = {
      frameId: def.frameId, trophyNumber: num,
      existing: def.textArea, existingShortFont, existingLongFont,
      bestShort: shortGain > 0 ? bestShort.area : null, shortGain, shortSafe,
      bestLong: longGain > 0 ? bestLong.area : null, longGain, longSafe,
    };
    report.push(entry);
    console.log(`No.${num} (${def.frameId}): existing short=${existingShortFont}px long=${existingLongFont}px | best short gain=${shortGain}px(safe=${shortSafe}) long gain=${longGain}px(safe=${longSafe})`);

    if ((shortGain > 0 && shortSafe) || (longGain > 0 && longSafe)) {
      await drawOverlay(imgPath, path.join(OUT_DIR, `overlay_${num}.png`), {
        existing: def.textArea,
        short: (shortGain > 0 && shortSafe) ? bestShort.area : null,
        long: (longGain > 0 && longSafe) ? bestLong.area : null,
        width: img.width, height: img.height,
      });
    }
  }

  await evaluator.close();
  fs.writeFileSync(path.join(OUT_DIR, "analysis.json"), JSON.stringify(report, null, 2));
  console.log(`\nWrote ${path.join(OUT_DIR, "analysis.json")}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
