// No.419/420/421/425 新アートワーク差し替えの確認用画像(実アプリの実際の
// スクリーンショット)を一括生成する。
// 生成物: ④1/5/8/12文字(ja)プロフィール画面比較、⑤No.423/424 vs 対象4種の
// 5文字/12文字比較、⑥ランキング画面(390/820/1280px)
// 使い方: OUT_DIR=... node tools/nameframe-textarea-pipeline/capture-batch10-remake-confirmation-images.js
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");
const sharp = require("sharp");
const {
  check, getSummary, waitForHomeReady, baseProfile, awardTrophyForTest, startServer, newPageWithProfiles,
} = require(path.join(__dirname, "..", "..", "tests", "helpers", "nameframes_test_helpers"));

const OUT_DIR = process.env.OUT_DIR || path.join(__dirname, "out", "confirmation_images");
const FRAMES = [419, 420, 421, 425];
const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };

async function captureMyProfile(browser, base, frameId, trophyId, name) {
  const page = await newPageWithProfiles(browser, [baseProfile({ name, nameFrameId: null })], "p1");
  await page.goto(base, { waitUntil: "load" });
  await waitForHomeReady(page);
  await awardTrophyForTest(page, trophyId);
  await page.evaluate((f) => ProfileModule.changeProfileNameFrame("p1", f), frameId);
  await page.reload({ waitUntil: "load" });
  await waitForHomeReady(page);
  await page.click("#btn-profile-open");
  await page.waitForSelector("#screen-profile-myprofile.active");
  await page.waitForTimeout(250);
  const fontPx = await page.evaluate(() => parseFloat(document.getElementById("myprofile-name").style.fontSize));
  const box = await page.evaluate(() => {
    const el = document.getElementById("myprofile-name-frame");
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  const pad = 14;
  const clip = { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: box.width + pad * 2, height: box.height + pad * 2 };
  const buf = await page.screenshot({ clip });
  await page.context().close();
  return { buf, fontPx };
}

async function captureRanking(browser, base, frameId, trophyId, viewportWidth) {
  const page = await newPageWithProfiles(browser, [baseProfile({ name: "あいうえおかきくけこさし", nameFrameId: null })], "p1");
  await page.setViewportSize({ width: viewportWidth, height: 900 });
  await page.goto(base, { waitUntil: "load" });
  await waitForHomeReady(page);
  await awardTrophyForTest(page, trophyId);
  await page.evaluate((f) => ProfileModule.changeProfileNameFrame("p1", f), frameId);
  await page.reload({ waitUntil: "load" });
  await waitForHomeReady(page);
  await page.evaluate(() => Storage.submitFindCountryRecord({ difficultyId: "beginner", questionCount: 5, score: 5000, correctCount: 5, answeredCount: 5, avgElapsedSeconds: 1.0, maxStreak: 5, playedAt: new Date().toISOString(), profileId: "p1" }));
  await page.reload({ waitUntil: "load" });
  await waitForHomeReady(page);
  await page.click("#btn-mode-findcountry");
  await page.waitForSelector("#screen-findcountry-difficulty.active");
  await page.click("#btn-findcountry-ranking-open");
  await page.waitForSelector("#screen-findcountry-ranking.active");
  await page.waitForTimeout(300);
  const buf = await page.screenshot({ fullPage: false });
  await page.context().close();
  return buf;
}

async function stackVertical(items, outPath, labelHeight = 28) {
  const width = Math.max(...items.map((i) => i.width));
  let totalH = 0;
  const meta = [];
  for (const it of items) { meta.push({ top: totalH, h: labelHeight + it.height }); totalH += labelHeight + it.height + 8; }
  const canvas = sharp({ create: { width, height: totalH, channels: 3, background: { r: 255, g: 255, b: 255 } } });
  const composites = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const labelSvg = `<svg width="${width}" height="${labelHeight}" xmlns="http://www.w3.org/2000/svg"><rect width="${width}" height="${labelHeight}" fill="#2c2c2c"/><text x="8" y="${labelHeight - 8}" font-size="16" fill="white" font-family="sans-serif">${it.label}</text></svg>`;
    composites.push({ input: Buffer.from(labelSvg), top: meta[i].top, left: 0 });
    composites.push({ input: it.buf, top: meta[i].top + labelHeight, left: 0 });
  }
  await canvas.composite(composites).png().toFile(outPath);
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ④ 1/5/8/12文字(ja)プロフィール画面比較、フレームごとに1枚の縦並び画像
  for (const num of FRAMES) {
    const frameId = `frame_${num}`;
    const trophyId = `trophy_${num}`;
    const items = [];
    for (const [key, name] of Object.entries(NAMES)) {
      const { buf, fontPx } = await captureMyProfile(browser, base, frameId, trophyId, name);
      const meta = await sharp(buf).metadata();
      items.push({ buf, width: meta.width, height: meta.height, label: `No.${num} ${key}(${name.length}文字 "${name}") font-size=${fontPx}px` });
    }
    await stackVertical(items, path.join(OUT_DIR, `profile_compare_${num}.png`));
    console.log(`④ profile_compare_${num}.png done`);
  }

  // ⑤ No.423/424 vs 対象4種、5文字/12文字で横並び比較
  const REF = [423, 424];
  const TARGET = FRAMES;
  for (const key of ["c5", "c12"]) {
    const name = NAMES[key];
    const items = [];
    for (const num of REF.concat(TARGET)) {
      const frameId = `frame_${num}`;
      const trophyId = `trophy_${num}`;
      const { buf, fontPx } = await captureMyProfile(browser, base, frameId, trophyId, name);
      const meta = await sharp(buf).metadata();
      items.push({ buf, width: meta.width, height: meta.height, label: `No.${num}${REF.includes(num) ? "(参照)" : "(対象)"} ${key}="${name}" font-size=${fontPx}px` });
    }
    await stackVertical(items, path.join(OUT_DIR, `ref_vs_target_${key}.png`));
    console.log(`⑤ ref_vs_target_${key}.png done`);
  }

  // ⑥ ランキング画面 390/820/1280px幅
  for (const num of FRAMES) {
    const frameId = `frame_${num}`;
    const trophyId = `trophy_${num}`;
    const items = [];
    for (const w of [390, 820, 1280]) {
      const buf = await captureRanking(browser, base, frameId, trophyId, w);
      const meta = await sharp(buf).metadata();
      items.push({ buf, width: meta.width, height: meta.height, label: `No.${num} ランキング画面 幅${w}px` });
    }
    // 横並びにする(幅が異なるため、各画像を同じ高さにパディングして横に並べる)
    const maxH = Math.max(...items.map((i) => i.height));
    const totalW = items.reduce((s, i) => s + i.width + 10, 0);
    const canvas = sharp({ create: { width: totalW, height: maxH + 28, channels: 3, background: { r: 255, g: 255, b: 255 } } });
    let left = 0;
    const composites = [];
    for (const it of items) {
      const labelSvg = `<svg width="${it.width}" height="28" xmlns="http://www.w3.org/2000/svg"><rect width="${it.width}" height="28" fill="#2c2c2c"/><text x="6" y="20" font-size="14" fill="white" font-family="sans-serif">${it.label}</text></svg>`;
      composites.push({ input: Buffer.from(labelSvg), top: 0, left });
      composites.push({ input: it.buf, top: 28, left });
      left += it.width + 10;
    }
    await canvas.composite(composites).png().toFile(path.join(OUT_DIR, `ranking_widths_${num}.png`));
    console.log(`⑥ ranking_widths_${num}.png done`);
  }

  const { pass, fail } = getSummary();
  console.log(`\n(内部チェック) ${pass}件成功/${fail}件失敗`);
  await browser.close();
  server.close();
  process.exit(0);
})();
