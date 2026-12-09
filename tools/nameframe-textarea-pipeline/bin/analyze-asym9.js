// 非対称9種(No.005/064/079/087/106/206/211/217/218)専用の解析スクリプト。
// 右側のみに装飾を持つ新画像に対し、左右を独立に探索するsearchCandidatesAsymmetric
// を使い、実際のfitSingleLineFontPx(本番コードそのもの)でベース/short/long候補を
// 決める。既存39フレーム向けのbin/analyze-all.jsとは独立しており、analyze-all.jsの
// 既存の挙動は一切変更していない。
const fs = require("fs");
const path = require("path");
const { loadAlphaImage, searchCandidatesAsymmetric, verifyNoOverlap } = require("../lib/pixelSearch");
const { FontEvaluator } = require("../lib/fontEval");
const { drawOverlay } = require("../lib/overlay");

const REPO_ROOT = path.join(__dirname, "..", "..", "..");
const ASSET_DIR = path.join(REPO_ROOT, "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "..", "out");
fs.mkdirSync(OUT_DIR, { recursive: true });

const FRAMES = ["005", "064", "079", "087", "106", "206", "211", "217", "218"];
const SHORT_NAME = "さくら花子";
const LONG_NAME = "あいうえおかきくけこさし";
const REF_BOX = { width: 232, height: 70 };
const FONT_OPTS = { fontWeight: 800, fontFamily: "sans-serif" };

async function main() {
  const evaluator = new FontEvaluator();
  await evaluator.init();

  const report = [];
  for (const num of FRAMES) {
    const frameId = `frame_${num}`;
    const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
    const img = await loadAlphaImage(imgPath);

    const candidates = searchCandidatesAsymmetric(img, {
      alphaThreshold: 12, marginPct: 1.5,
      leftMinPct: 2, leftMaxPct: 20, rightMinPct: 10, rightMaxPct: 55, stepPct: 1,
    });
    console.log(`No.${num}: ${candidates.length} candidates generated`);

    // ベース候補: 5文字名で最大フォントサイズになる候補をそのままbase(textArea)に
    // 採用する(新規フレームのため、従来の「高さ優先」単独既定値は存在しない。
    // PR#146で是正した目的関数をベースの決定にもそのまま適用する)
    let base = null;
    for (const cand of candidates) {
      const area = { left: cand.left, right: cand.right, top: cand.top, bottom: cand.bottom };
      const sFont = await evaluator.evalSingleLineFontPx(frameId, SHORT_NAME, area, REF_BOX.width, REF_BOX.height, FONT_OPTS);
      if (!base || sFont > base.fontPx) base = { area, fontPx: sFont, cand };
    }
    if (!base) throw new Error(`No safe candidate found for ${frameId}`);
    const baseArea = base.area;
    const baseShortFont = base.fontPx;
    const baseLongFont = await evaluator.evalSingleLineFontPx(frameId, LONG_NAME, baseArea, REF_BOX.width, REF_BOX.height, FONT_OPTS);
    const baseCenterX = (baseArea.left + (100 - baseArea.right)) / 2;

    // short: baseを上回る5文字最適候補が別にあれば採用(通常はbase自体が
    // 5文字最適なので追加されないことが多い)
    // long: 12文字名で最大フォントサイズになる候補を別途探索
    let bestShort = { area: baseArea, fontPx: baseShortFont };
    let bestLong = { area: baseArea, fontPx: baseLongFont };
    for (const cand of candidates) {
      const area = { left: cand.left, right: cand.right, top: cand.top, bottom: cand.bottom };
      const sFont = await evaluator.evalSingleLineFontPx(frameId, SHORT_NAME, area, REF_BOX.width, REF_BOX.height, FONT_OPTS);
      if (sFont > bestShort.fontPx) bestShort = { area, fontPx: sFont };
      const lFont = await evaluator.evalSingleLineFontPx(frameId, LONG_NAME, area, REF_BOX.width, REF_BOX.height, FONT_OPTS);
      if (lFont > bestLong.fontPx) bestLong = { area, fontPx: lFont };
    }

    const shortGain = bestShort.fontPx - baseShortFont;
    const longGain = bestLong.fontPx - baseLongFont;
    const shortSafe = shortGain > 0 ? verifyNoOverlap(img, bestShort.area, 12) : null;
    const longSafe = longGain > 0 ? verifyNoOverlap(img, bestLong.area, 12) : null;
    const baseSafe = verifyNoOverlap(img, baseArea, 12);

    // 非対称性の確認: 中心が画像全体の中心(50%)より明らかに左寄りであること
    const shortCenterX = (bestShort.area.left + (100 - bestShort.area.right)) / 2;
    const longCenterX = (bestLong.area.left + (100 - bestLong.area.right)) / 2;

    const entry = {
      frameId, trophyNumber: Number(num),
      base: baseArea, baseShortFont, baseLongFont, baseSafe, baseCenterX,
      bestShort: (shortGain > 0 && shortSafe) ? bestShort.area : null, shortGain, shortSafe, shortCenterX,
      bestLong: (longGain > 0 && longSafe) ? bestLong.area : null, longGain, longSafe, longCenterX,
    };
    report.push(entry);
    console.log(`No.${num}: base=${JSON.stringify(baseArea)} (center=${baseCenterX.toFixed(1)}%, short=${baseShortFont}px, long=${baseLongFont}px, safe=${baseSafe})`);
    console.log(`         short gain=${shortGain}px(safe=${shortSafe}) long gain=${longGain}px(safe=${longSafe})`);

    await drawOverlay(imgPath, path.join(OUT_DIR, `overlay_${num}.png`), {
      existing: baseArea,
      short: (shortGain > 0 && shortSafe) ? bestShort.area : null,
      long: (longGain > 0 && longSafe) ? bestLong.area : null,
      width: img.width, height: img.height,
    });
  }

  await evaluator.close();
  fs.writeFileSync(path.join(OUT_DIR, "analysis_asym9.json"), JSON.stringify(report, null, 2));
  console.log(`\nWrote ${path.join(OUT_DIR, "analysis_asym9.json")}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
