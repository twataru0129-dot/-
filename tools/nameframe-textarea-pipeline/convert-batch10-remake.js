// No.419/420/421/425 の新アートワーク(ユーザー提供、構造的ピンチ問題を解消した
// 再制作版)を、プロジェクトの実際の出荷仕様(720x216・10:3・透過WebP)へ変換する。
//
// 変換方法(contain-fit、既存バッチと同じ考え方):
//   1. ソース(1536x512、3:1)から、実際のアートワーク部分のアルファ境界
//      バウンディングボックスを検出し(alpha>=1、ソフトな発光縁取りも含めて
//      保持する)、その矩形で切り出す(変形なし、トリミングのみ)。
//   2. 切り出した矩形の実測縦横比を維持したまま、720x216キャンバスの
//      どちらか一方の軸を「ほぼ埋める」倍率(FILL_FRACTION)で拡大する
//      (軸は、切り出し矩形の縦横比とキャンバス縦横比(10:3=3.333)の大小関係
//      から自動選択: 矩形がキャンバスより「縦長寄り」なら高さ基準、
//      「横長寄り」なら幅基準 — 常にアスペクト比を保つため、引き伸ばし・
//      変形は発生しない)。
//   3. 余った軸は中央寄せの透過マージン(レターボックス/ピラーボックス)で
//      埋める。
//   4. 可逆圧縮(lossless WebP)で書き出す(既存100フレームと同じVP8L規約)。
//
// 使い方: node tools/nameframe-textarea-pipeline/convert-batch10-remake.js [--dry-run] [--write]
const path = require("path");
const fs = require("fs");
const sharp = require("sharp");

const SRC_DIR = path.join(__dirname, "..", "..", "_incoming_batch10_remake");
const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");

const TARGET_W = 720;
const TARGET_H = 216;
const FILL_FRACTION = 0.97; // 埋める軸の充填率(残り3%は中央寄せの安全マージン)

const FRAMES = [419, 420, 421, 425];

async function findAlphaBBox(data, width, height, channels, threshold = 0) {
  let minX = width, maxX = -1, minY = height, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * channels + 3];
      if (a > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) throw new Error("no non-transparent pixels found");
  return { minX, minY, maxX, maxY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

async function processFrame(num, { write }) {
  const srcPath = path.join(SRC_DIR, `nameframe_${num}_transparent.png`);
  const destPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);

  const { data, info } = await sharp(srcPath).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
  const { width: srcW, height: srcH, channels } = info;
  if (channels !== 4) throw new Error(`No.${num}: expected RGBA (4ch), got ${channels}ch`);

  const bbox = await findAlphaBBox(data, srcW, srcH, channels, 0);
  const contentAspect = bbox.w / bbox.h;
  const canvasAspect = TARGET_W / TARGET_H;

  // 切り出し(トリミングのみ。拡縮・変形はまだ行わない)
  const trimmed = await sharp(srcPath)
    .extract({ left: bbox.minX, top: bbox.minY, width: bbox.w, height: bbox.h })
    .toBuffer();

  let outW, outH;
  if (contentAspect < canvasAspect) {
    // 矩形がキャンバスより縦長寄り -> 高さ基準で埋める
    outH = Math.round(TARGET_H * FILL_FRACTION);
    outW = Math.round(outH * contentAspect);
  } else {
    // 矩形がキャンバスより横長寄り(または同じ) -> 幅基準で埋める
    outW = Math.round(TARGET_W * FILL_FRACTION);
    outH = Math.round(outW / contentAspect);
  }
  // 安全のため、どちらの軸もキャンバスを超えないことを保証(FILL_FRACTION<1なので
  // 通常発生しないが、丸め誤差のガードとして明示的に検証する)
  if (outW > TARGET_W || outH > TARGET_H) {
    throw new Error(`No.${num}: computed size ${outW}x${outH} exceeds canvas ${TARGET_W}x${TARGET_H}`);
  }

  const resized = await sharp(trimmed)
    .resize(outW, outH, { fit: "fill" }) // トリミング後の矩形は既にアスペクト確定済みなので、ここでの fill はアスペクト保持そのもの(変形は発生しない)
    .toBuffer();

  const left = Math.round((TARGET_W - outW) / 2);
  const top = Math.round((TARGET_H - outH) / 2);

  const canvas = sharp({
    create: { width: TARGET_W, height: TARGET_H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite([{ input: resized, left, top }]);

  const outBuffer = await canvas.webp({ lossless: true }).toBuffer();

  const result = {
    num,
    srcDims: `${srcW}x${srcH}`,
    contentBBox: bbox,
    contentAspect: +contentAspect.toFixed(4),
    outW, outH, left, top,
    pillarboxOrLetterbox: contentAspect < canvasAspect ? "pillarbox (left/right margin)" : "letterbox (top/bottom margin)",
    outBytes: outBuffer.length,
  };
  console.log(`No.${num}: src ${srcW}x${srcH} -> content bbox ${bbox.w}x${bbox.h} (aspect ${result.contentAspect}) -> placed ${outW}x${outH} at (${left},${top}) on ${TARGET_W}x${TARGET_H} canvas [${result.pillarboxOrLetterbox}], output ${outBuffer.length} bytes`);

  if (write) {
    // 既にlossless WebVPとしてエンコード済みのバッファをそのままファイルへ
    // 書き出す(sharpへ再度通すと既定のlossy設定で再エンコードされてしまう
    // ため、必ずBufferを直接書き込む)
    fs.writeFileSync(destPath, outBuffer);
  }
  const previewDir = process.env.PREVIEW_DIR;
  if (previewDir) {
    fs.mkdirSync(previewDir, { recursive: true });
    await sharp(outBuffer).png().toFile(path.join(previewDir, `preview_${num}.png`));
  }
  return result;
}

async function main() {
  const write = process.argv.includes("--write");
  const results = {};
  for (const num of FRAMES) {
    results[num] = await processFrame(num, { write });
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "convert_batch10_remake.json"), JSON.stringify(results, null, 2));
  console.log(write ? "Wrote converted images in place." : "Dry run only (pass --write to apply).");
}

module.exports = { processFrame, findAlphaBBox };

if (require.main === module) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
