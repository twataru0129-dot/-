// 第10弾: 最終的にjs/nameframes.jsへ採用した値でオーバーレイ画像を再生成する
// (analyze-batch10.jsを部分実行した履歴とは独立に、採用値の最終確認用)。
// 実行方法: node tools/nameframe-textarea-pipeline/final_overlays_batch10.js
const path = require("path");
const fs = require("fs");
const { drawOverlay } = require("./lib/overlay");

const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");
fs.mkdirSync(OUT_DIR, { recursive: true });

const FINAL = {
  412: { existing: { left: 27.8, right: 27.5, top: 47.2, bottom: 32.4 } },
  414: { existing: { left: 28.9, right: 25.1, top: 43.1, bottom: 34.3 } },
  415: { existing: { left: 28.3, right: 31.7, top: 42.1, bottom: 35.2 } },
  419: { existing: { left: 24.5, right: 24.5, top: 51.5, bottom: 32.5 } },
  420: { existing: { left: 26.1, right: 27.6, top: 50.0, bottom: 36.6 } },
  421: { existing: { left: 31.5, right: 31.5, top: 46.4, bottom: 39.9 }, long: { left: 31, right: 31, top: 46.4, bottom: 41.3 } },
  422: { existing: { left: 27.5, right: 27.5, top: 39.9, bottom: 36.7 }, short: { left: 29, right: 29, top: 38.5, bottom: 36.7 } },
  423: { existing: { left: 21.5, right: 21.5, top: 36.7, bottom: 41.8 }, short: { left: 28, right: 28, top: 35.8, bottom: 28.4 }, long: { left: 22.5, right: 24.5, top: 35.8, bottom: 39 } },
  424: { existing: { left: 23.5, right: 23.5, top: 40.9, bottom: 29.7 }, short: { left: 27.5, right: 27.5, top: 40.4, bottom: 26.5 } },
  425: { existing: { left: 30.5, right: 31.5, top: 45.5, bottom: 39.5 } },
};

async function main() {
  for (const [num, cfg] of Object.entries(FINAL)) {
    const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
    const outPath = path.join(OUT_DIR, `overlay_batch10_final_${num}.png`);
    await drawOverlay(imgPath, outPath, {
      existing: cfg.existing, short: cfg.short || null, long: cfg.long || null,
      width: 720, height: 216,
    });
    console.log("wrote", outPath);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
