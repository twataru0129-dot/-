// 【PR #158 修正ラウンド】第10弾の残留ピクセル除去(【3.残留ピクセルの除去】)。
// 対象(拡大確認・アルファ走査で実際に検証済み。詳細はPR報告書を参照):
//  - No.414: 中央下部の宝石装飾付近、左右対称に浮いた2つの小さな金色の
//    弧状フラグメント(x=331-342/380-392, y=190-192)+右寄りの極小ノイズ
//    2点(x=273-275,y=192 / x=448-449,y=192)。いずれも本体の帯(y=176〜184
//    で連続)から完全に切り離されている(8近傍でも非連結)ことを確認済み。
//  - No.420: 王冠の左右上方にある、本体と完全に非連結な金色の破片
//    (x=296-329,y=33-44 / x=392-422,y=33-46)。拡大画像で、クリーンな
//    輪郭を持つがクラウン本体と繋がっていない「浮いた」形状であることを
//    確認済み。
//  - No.415: 右端近く(x=711-713,y=167-168)の極小の切り出し残留ピクセル。
// 手法: 対象の小さい連結成分(8近傍)を検出し、alpha/RGBをゼロにするだけ
// (周囲の装飾の画素は一切変更しない)。削除前に、各対象が実際に「本体から
// 孤立した小さい成分である」ことをコードで再検証してから処理する(目視だけ
// に頼らない)。
//
// 既存のtools/nameframe-textarea-pipeline/scan-batch10-defects.jsで検出した
// 連結成分(4近傍)のbboxをそのまま入力に使う。
//
// 使い方: node tools/nameframe-textarea-pipeline/fix-batch10-residual-pixels.js [--write]
const path = require("path");
const fs = require("fs");
const sharp = require("sharp");

const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");
const ALPHA_THRESHOLD = 12;
const MAX_ACCEPTABLE_COMPONENT_SIZE = 30; // 誤って本体(数万px)を巻き込んだら即座に気づけるようにする安全弁

// 対象フレームごとの、除去対象の小片の内部の既知の座標(シード点)。
// scan-batch10-defects.jsの連結成分検出(4近傍)で実際に検出したbboxの
// 内部の1点を使う(bboxそのものを塗りつぶすのではなく、その点から
// 連結成分を辿って、繋がっているピクセルだけを消す)。
const TARGETS = {
  414: [
    { seed: [336, 191], label: "左寄りの弧状フラグメント" },
    { seed: [386, 191], label: "右寄りの弧状フラグメント" },
    { seed: [274, 192], label: "極小ノイズ(x273-275)" },
    { seed: [448, 192], label: "極小ノイズ(x448-449)" },
  ],
  // No.420の2破片(拡大画像で、王冠本体と繋がっていないクリーンな輪郭の
  // 「浮いた」金色の欠片であることを目視確認済み)は238px/194pxとやや
  // 大きいため、既定の安全上限(30px)を個別に引き上げる
  420: [
    { seed: [312, 38], label: "王冠左上の破片", maxSize: 260 },
    { seed: [407, 40], label: "王冠右上の破片", maxSize: 260 },
  ],
  415: [
    { seed: [712, 167], label: "右端近くの極小残留" },
  ],
};

function connectedComponent(data, width, height, channels, startX, startY, threshold) {
  const startIdx = startY * width + startX;
  if (data[startIdx * channels + 3] <= threshold) return null;
  const visited = new Set([startIdx]);
  const stack = [startIdx];
  const members = [];
  let minX = startX, maxX = startX, minY = startY, maxY = startY;
  while (stack.length) {
    const idx = stack.pop();
    members.push(idx);
    const x = idx % width, y = (idx - x) / width;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const nIdx = ny * width + nx;
      if (visited.has(nIdx)) continue;
      if (data[nIdx * channels + 3] <= threshold) continue;
      visited.add(nIdx);
      stack.push(nIdx);
    }
  }
  return { members, minX, maxX, minY, maxY };
}

async function processFrame(num, { write }) {
  const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
  const { data, info } = await sharp(imgPath).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const out = Buffer.from(data);
  const removed = [];

  for (const target of TARGETS[num]) {
    const [sx, sy] = target.seed;
    const comp = connectedComponent(out, width, height, channels, sx, sy, ALPHA_THRESHOLD);
    if (!comp) {
      throw new Error(`No.${num} (${target.label}): seed (${sx},${sy}) has alpha<=${ALPHA_THRESHOLD} already — target not found where expected. Aborting.`);
    }
    const sizeLimit = target.maxSize || MAX_ACCEPTABLE_COMPONENT_SIZE;
    if (comp.members.length > sizeLimit) {
      throw new Error(`No.${num} (${target.label}): component larger than its safety limit (${comp.members.length}px > ${sizeLimit}px, bbox ${comp.minX},${comp.minY}-${comp.maxX},${comp.maxY}) — refusing to delete (would cut into real decoration). Aborting.`);
    }
    for (const idx2 of comp.members) {
      out[idx2 * channels] = 0; out[idx2 * channels + 1] = 0; out[idx2 * channels + 2] = 0; out[idx2 * channels + 3] = 0;
    }
    removed.push({ label: target.label, seed: target.seed, size: comp.members.length, bbox: [comp.minX, comp.minY, comp.maxX, comp.maxY] });
  }

  console.log(`No.${num}: removed ${removed.length} fragment(s): ${JSON.stringify(removed)}`);

  if (write) {
    await sharp(out, { raw: { width, height, channels } }).webp({ lossless: true }).toFile(imgPath);
  }
  const previewDir = process.env.PREVIEW_DIR;
  if (previewDir) {
    fs.mkdirSync(previewDir, { recursive: true });
    await sharp(out, { raw: { width, height, channels } }).png().toFile(path.join(previewDir, `preview_${num}.png`));
  }
  return { num, removed };
}

async function main() {
  const write = process.argv.includes("--write");
  const results = {};
  for (const num of Object.keys(TARGETS)) {
    results[num] = await processFrame(num, { write });
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "residual_pixel_fix_batch10.json"), JSON.stringify(results, null, 2));
  console.log(write ? "Wrote fixed images in place." : "Dry run only (pass --write to apply).");
}

module.exports = { processFrame, TARGETS };
if (require.main === module) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
