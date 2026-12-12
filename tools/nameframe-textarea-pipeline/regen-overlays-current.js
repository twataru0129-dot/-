// 【修正ラウンド】現在production (js/nameframes.js) に実際に採用されている
// textArea/textAreaVariants(修正後の値)を使ってオーバーレイ画像を再生成する。
// analyze-batch9.jsのanalysis_batch9.json(当初の分析結果。400-402は手動
// 上書きされていたため当初から実採用値と不一致)とは独立に、常に"今
// 実際に使われている値"を正としてオーバーレイを描く。
const path = require("path");
const fs = require("fs");
const { drawOverlay } = require("./lib/overlay");
const { FontEvaluator } = require("./lib/fontEval");

const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");
const FRAMES = ["395", "396", "397", "398", "399", "400", "401", "402", "405", "406"];

async function main() {
  const evaluator = new FontEvaluator();
  await evaluator.init();
  for (const num of FRAMES) {
    const frameId = `frame_${num}`;
    const def = await evaluator.page.evaluate((fid) => NameFrameModule.getDefinition(fid), frameId);
    const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
    await drawOverlay(imgPath, path.join(OUT_DIR, `overlay_batch9_${num}.png`), {
      existing: def.textArea,
      short: def.textAreaVariants && def.textAreaVariants.short,
      long: def.textAreaVariants && def.textAreaVariants.long,
      width: 720, height: 216,
    });
    console.log(num, "done", JSON.stringify(def.textArea), def.textAreaVariants ? JSON.stringify(def.textAreaVariants) : "(variantsなし)");
  }
  await evaluator.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
