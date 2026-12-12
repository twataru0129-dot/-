// 【PR #158 修正ラウンド】No.412/414/415/420の中央プレート(不透明な名札部分)
// を透過させる。単純な「白色一括削除」ではなく、既存の
// tools/trophy-image-pipeline/lib/foreground-mask.js がトロフィー画像の
// 白背景除去で実際に使っている明度計算(computeBrightness, light-mode,
// lightMetric="min-chroma")をそのまま再利用し、彩度の高い金属/宝石/
// 建造物などの装飾ピクセルは常に前景として保護したうえで、
// 画像中央のプレート領域から4近傍フラッドフィル(=中央のプレートからだけ
// 連結的にたどれる低彩度・高明度ピクセルのみ)で透過対象を特定する。
// 外周の背景(既にalpha=0)には到達しない(装飾の縁取り・金枠が常に
// 間を塞いでいることを候補採用前に自動検証する)。
//
// 装飾の輪郭(金枠の縁、プレートに落ちる柔らかい陰影)は、プレートの
// 一部とみなして透過させる(透過後に「白い/灰色のにじみ」として残る
// ことを避けるため)。金枠そのものの彩度の高い縁取り・濃色の輪郭線は
// chromaThresholdにより保護されるため削除されない。
//
// 使い方: node tools/nameframe-textarea-pipeline/fix-batch10-transparency.js [--dry-run] [--write]
const path = require("path");
const fs = require("fs");
const sharp = require("sharp");
const { computeBrightness } = require("../trophy-image-pipeline/lib/foreground-mask.js");

const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");

// 画像ごとの設定。lightThreshold: この値を超える明度(min-chroma方式で算出)は
// プレート(背景)候補。chromaThreshold/chromaFloor: computeBrightnessに渡す
// min-chromaのパラメータ。seed: フラッドフィルの開始点(プレート内部の
// 1点。中央付近で実際に低彩度・高明度であることを別途検証する)。
const CONFIG = {
  412: { lightThreshold: 150, chromaThreshold: 28, seeds: [[360, 108]] },
  414: { lightThreshold: 150, chromaThreshold: 28, seeds: [[360, 108]] },
  415: { lightThreshold: 150, chromaThreshold: 28, seeds: [[360, 108]] },
  420: { lightThreshold: 150, chromaThreshold: 28, seeds: [[360, 108]] },
};

function floodFillFromSeeds(brightness, width, height, threshold, seeds) {
  const n = width * height;
  const isBackground = new Uint8Array(n);
  const visited = new Uint8Array(n);
  const stack = new Int32Array(n);
  let sp = 0;
  const isCandidate = (idx) => brightness[idx] > threshold;
  for (const [sx, sy] of seeds) {
    const idx = sy * width + sx;
    if (visited[idx] || !isCandidate(idx)) continue;
    visited[idx] = 1;
    isBackground[idx] = 1;
    stack[sp++] = idx;
  }
  while (sp > 0) {
    const idx = stack[--sp];
    const x = idx % width;
    const y = (idx - x) / width;
    const neighbors = [x > 0 ? idx - 1 : -1, x < width - 1 ? idx + 1 : -1, y > 0 ? idx - width : -1, y < height - 1 ? idx + width : -1];
    for (const nb of neighbors) {
      if (nb < 0 || visited[nb]) continue;
      visited[nb] = 1;
      if (!isCandidate(nb)) continue;
      isBackground[nb] = 1;
      stack[sp++] = nb;
    }
  }
  return isBackground;
}

// 2値マスクに小さいガウスぼかしをかけ、切り取り境界をわずかに滑らかにする
// (tools/trophy-image-pipeline/lib/process-cell.jsのbuildSmoothedAlphaと
// 同じ考え方: 既存コードの再利用ではなく同一パターンの踏襲)
async function smoothKeepMask(keepBinary, width, height, blurSigma) {
  if (!blurSigma || blurSigma <= 0) return keepBinary;
  const { data, info } = await sharp(keepBinary, { raw: { width, height, channels: 1 } })
    .blur(blurSigma)
    .toColourspace("b-w")
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.channels !== 1 || data.length !== width * height) {
    throw new Error(`smoothKeepMask: unexpected channels/size (channels=${info.channels}, size=${data.length})`);
  }
  return data;
}

function mopUpCutArtifactsOnce(isBackground, width, height, maxSize) {
  const n = width * height;
  const labels = new Int32Array(n).fill(-1);
  const stack = [];
  let mopped = 0;
  for (let start = 0; start < n; start++) {
    if (isBackground[start] || labels[start] !== -1) continue;
    const members = [];
    let touchesBackground = false;
    labels[start] = start;
    stack.push(start);
    while (stack.length) {
      const idx = stack.pop();
      members.push(idx);
      const x = idx % width, y = (idx - x) / width;
      const neighbors = [x > 0 ? idx - 1 : -1, x < width - 1 ? idx + 1 : -1, y > 0 ? idx - width : -1, y < height - 1 ? idx + width : -1];
      for (const nb of neighbors) {
        if (nb < 0) continue;
        if (isBackground[nb]) { touchesBackground = true; continue; }
        if (labels[nb] !== -1) continue;
        labels[nb] = start;
        stack.push(nb);
      }
    }
    if (members.length <= maxSize && touchesBackground) {
      for (const idx of members) isBackground[idx] = 1;
      mopped += members.length;
    }
  }
  return mopped;
}

// 連鎖的に小さくなっていく境界フラグメントを安定するまで繰り返し処理する
function mopUpCutArtifacts(isBackground, width, height, maxSize = 8) {
  let total = 0;
  for (let pass = 0; pass < 5; pass++) {
    const mopped = mopUpCutArtifactsOnce(isBackground, width, height, maxSize);
    total += mopped;
    if (mopped === 0) break;
  }
  return total;
}

async function processFrame(num, { write }) {
  const cfg = CONFIG[num];
  const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
  const { data, info } = await sharp(imgPath).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;

  // 1. 指定した座標(複数可)が実際にプレート(低彩度・高明度)であることを
  //    事前検証する。想定とズレていたら処理を中断する(無理な加工をしない)。
  const brightness = computeBrightness(data, width, height, channels, undefined, "light", "min-chroma", cfg.chromaThreshold, 255);
  for (const [sx, sy] of cfg.seeds) {
    const b = brightness[sy * width + sx];
    if (b <= cfg.lightThreshold) {
      throw new Error(`No.${num}: seed (${sx},${sy}) is not a background candidate (brightness=${b} <= threshold=${cfg.lightThreshold}); aborting.`);
    }
  }

  // 2. 中央のシード点から4近傍でフラッドフィル。装飾(金枠等)の縁に
  //    阻まれて外周まで到達しないことを検証する(到達したら安全マージンが
  //    無いと判断し処理を中断する)。
  const isBackground = floodFillFromSeeds(brightness, width, height, cfg.lightThreshold, cfg.seeds);
  let reachesBorder = false;
  for (let x = 0; x < width && !reachesBorder; x++) { if (isBackground[x] || isBackground[(height - 1) * width + x]) reachesBorder = true; }
  for (let y = 0; y < height && !reachesBorder; y++) { if (isBackground[y * width] || isBackground[y * width + (width - 1)]) reachesBorder = true; }
  if (reachesBorder) {
    throw new Error(`No.${num}: flood fill reached the image border (no safe margin from decoration) — aborting, needs manual review.`);
  }

  // 2.5 この加工自体が生み出しうる新規の微小な孤立ピクセル(フラッドフィル
  //    境界線上で、たまたま閾値をわずかに超えたまま孤立した1〜数px)を
  //    後始末する。新しく作った透過境界(isBackground)に実際に隣接する
  //    小さい(<=8px)連結成分だけを対象にする(=この加工と無関係な、
  //    画像のどこか別の場所にある本来の装飾の微小パーツには絶対に
  //    触れない。425のきらめき等、無関係な既存の微小装飾を守るための
  //    限定条件)
  mopUpCutArtifacts(isBackground, width, height);

  const bgCount = isBackground.reduce((s, v) => s + v, 0);

  // 3. 背景マスクの「保持(=前景)」側の二値マスクを1pxだけぼかし、
  //    透過境界のジャギーを和らげる(RGBは変更しない。alphaのみ)
  const keepBinary = Buffer.alloc(width * height);
  for (let i = 0; i < width * height; i++) keepBinary[i] = isBackground[i] ? 0 : 255;
  const smoothed = await smoothKeepMask(keepBinary, width, height, 0.6);

  // 4. 出力バッファを作る: 背景判定された領域はalpha=0・RGB=0(既存の
  //    透過済み96フレームと同じ慣例)。前景はRGBをそのまま維持し、
  //    alphaだけ平滑化後の値と元のalphaの小さい方を採用(装飾自体の
  //    alphaを決して増やさない。減らす方向にしか作用しない)。
  const out = Buffer.from(data);
  let changed = 0;
  for (let i = 0; i < width * height; i++) {
    const o = i * channels;
    if (isBackground[i]) {
      out[o] = 0; out[o + 1] = 0; out[o + 2] = 0; out[o + 3] = 0;
      changed++;
    } else {
      const newA = Math.min(out[o + 3], smoothed[i]);
      out[o + 3] = newA;
    }
  }

  const beforeOpaqueCenter = { x: cfg.seeds[0][0], y: cfg.seeds[0][1] };
  const centerIdx = (beforeOpaqueCenter.y * width + beforeOpaqueCenter.x) * channels;
  const afterCenterAlpha = out[centerIdx + 3];

  console.log(`No.${num}: plate pixels cleared=${changed} (${((changed / (width * height)) * 100).toFixed(1)}% of image), center alpha ${data[centerIdx + 3]} -> ${afterCenterAlpha}, reachesBorder=${reachesBorder}`);

  if (write) {
    await sharp(out, { raw: { width, height, channels } }).webp({ lossless: true }).toFile(imgPath);
  }
  const previewDir = process.env.PREVIEW_DIR;
  if (previewDir) {
    fs.mkdirSync(previewDir, { recursive: true });
    await sharp(out, { raw: { width, height, channels } }).png().toFile(path.join(previewDir, `preview_${num}.png`));
  }
  return { num, bgCount, changed, totalPx: width * height };
}

async function main() {
  const write = process.argv.includes("--write");
  const results = {};
  for (const num of Object.keys(CONFIG)) {
    results[num] = await processFrame(num, { write });
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "transparency_fix_batch10.json"), JSON.stringify(results, null, 2));
  console.log(write ? "Wrote fixed images in place." : "Dry run only (pass --write to apply).");
}

module.exports = { processFrame, CONFIG, mopUpCutArtifacts, floodFillFromSeeds };

if (require.main === module) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
