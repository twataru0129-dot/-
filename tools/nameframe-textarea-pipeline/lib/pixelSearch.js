// ピクセル解析による安全領域(textArea)候補の探索。本体アプリのコードとは
// 独立(オフライン専用)。実行時にはこのファイルは一切読み込まれない。
const sharp = require("sharp");

async function loadAlphaImage(imagePath) {
  const { data, info } = await sharp(imagePath).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, channels: info.channels };
}

function rowUnsafe(img, y, xStart, xEnd, alphaThreshold) {
  for (let x = xStart; x < xEnd; x++) {
    const idx = (y * img.width + x) * img.channels;
    if (img.data[idx + 3] > alphaThreshold) return true;
  }
  return false;
}

// 1つの画像に対して、横インセット候補ごとに、指定した基準行(anchorY、既定は
// 画像の中央行)から上下に独立に安全帯を広げ、装飾(アルファ値>alphaThreshold)
// に当たった時点で止める。top/bottomが別々に止まるため、装飾が上下非対称な
// 場合は自然にtop%とbottom%が異なる値になる(「独立解析」は、この中央行基準
// 拡張そのものが持つ性質であり、別アルゴリズムではない)。
// 戻り値: 各横インセット候補ごとの {left,right,top,bottom(%), safeHeightPx,
//          Lpct} の配列(マージン適用後の%値)
function searchCandidates(img, opts) {
  const o = Object.assign({
    alphaThreshold: 12,
    marginPct: 1.5,
    widthFloorPct: 34,
    stepPct: 0.5,
    anchorY: Math.floor(img.height / 2),
  }, opts || {});
  const candidates = [];
  const anchorY = Math.max(0, Math.min(img.height - 1, o.anchorY));
  for (let Lpct = 5; Lpct <= (100 - o.widthFloorPct) / 2; Lpct += o.stepPct) {
    const xStart = Math.round((Lpct / 100) * img.width);
    const xEnd = img.width - xStart;
    if (xEnd <= xStart) continue;
    let topSafe = anchorY, bottomSafe = anchorY;
    while (topSafe - 1 >= 0 && !rowUnsafe(img, topSafe - 1, xStart, xEnd, o.alphaThreshold)) topSafe--;
    while (bottomSafe + 1 < img.height && !rowUnsafe(img, bottomSafe + 1, xStart, xEnd, o.alphaThreshold)) bottomSafe++;
    const topInsetPx = topSafe;
    const bottomInsetPx = img.height - 1 - bottomSafe;
    const left = Math.round((Lpct + o.marginPct) * 10) / 10;
    const right = left;
    const top = Math.round(((topInsetPx / img.height) * 100 + o.marginPct) * 10) / 10;
    const bottom = Math.round(((bottomInsetPx / img.height) * 100 + o.marginPct) * 10) / 10;
    candidates.push({ left, right, top, bottom, Lpct, safeHeightPx: bottomSafe - topSafe + 1, topSafe, bottomSafe, xStart, xEnd });
  }
  return candidates;
}

// 画素レベルで、指定した矩形(%インセット)が装飾(アルファ値>alphaThreshold)
// と重なっていないかを検証する(候補採用前の安全確認。オーバーレイ目視と
// 併用する)
function verifyNoOverlap(img, area, alphaThreshold) {
  const xStart = Math.round((area.left / 100) * img.width);
  const xEnd = img.width - Math.round((area.right / 100) * img.width);
  const yStart = Math.round((area.top / 100) * img.height);
  const yEnd = img.height - Math.round((area.bottom / 100) * img.height);
  for (let y = yStart; y < yEnd; y++) {
    if (rowUnsafe(img, y, xStart, xEnd, alphaThreshold)) return false;
  }
  return true;
}

module.exports = { loadAlphaImage, searchCandidates, verifyNoOverlap, rowUnsafe };
