// 安全領域の比較オーバーレイ画像を生成する(目視確認用)。
// 既存の慣例(赤=既存textArea、緑=short候補、青=long候補の破線矩形)を踏襲
const sharp = require("sharp");

function rectSvg(area, width, height, color, dash) {
  const x = (area.left / 100) * width;
  const y = (area.top / 100) * height;
  const w = width - x - (area.right / 100) * width;
  const h = height - y - (area.bottom / 100) * height;
  return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="none" stroke="${color}" stroke-width="3" stroke-dasharray="${dash}"/>`;
}

async function drawOverlay(imagePath, outPath, { existing, short, long, width, height }) {
  const parts = [];
  if (existing) parts.push(rectSvg(existing, width, height, "red", "10,6"));
  if (short) parts.push(rectSvg(short, width, height, "lime", "6,6"));
  if (long) parts.push(rectSvg(long, width, height, "blue", "3,3"));
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${parts.join("")}</svg>`;
  const base = sharp(imagePath).resize(width, height, { fit: "fill" });
  const overlay = Buffer.from(svg);
  await base
    .composite([{ input: overlay, top: 0, left: 0 }])
    .png()
    .toFile(outPath);
}

module.exports = { drawOverlay };
