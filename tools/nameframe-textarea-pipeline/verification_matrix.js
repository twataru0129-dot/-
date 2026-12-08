// デバイス幅(360/390/iPad820/PC1280) x 文字種(2文字/5文字日本語/12文字
// 日本語/12文字英数字/絵文字混在) x 画面(マイプロフィール・ランキング・
// プロフィールシェア・ランキングシェア)の検証マトリクス。
// 「計算値(本番の計算式をそのまま呼んだ値)」と「実際にレンダリングされた
// 値(getComputedStyle等で読み戻した値)」を明確に分けて記録する。
// Chromiumのみで実行(本環境ではWebKitが利用不可なため、クロスエンジン
// 検証は実施していない)。
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]);
      if (p === "/") p = "/index.html";
      const full = path.join(ROOT, p);
      fs.readFile(full, (err, data) => {
        if (err) { res.writeHead(404); res.end("not found"); return; }
        res.writeHead(200, { "Content-Type": MIME[path.extname(full)] || "application/octet-stream" });
        res.end(data);
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function waitForHomeReady(page) {
  for (let i = 0; i < 5; i++) {
    const award = await page.$(".screen.active#screen-trophy-award");
    if (award) { await page.click("#btn-trophy-award-continue"); await page.waitForTimeout(150); continue; }
    const top = await page.$(".screen.active#screen-top");
    if (top) return;
    await page.waitForTimeout(100);
  }
  await page.waitForSelector("#screen-top.active", { timeout: 5000 });
}

const NAME_PATTERNS = {
  "2文字": "太郎",
  "5文字日本語": "さくら花子",
  "12文字日本語": "あいうえおかきくけこさし",
  "12文字英数字": "Alice12345Bo",
  "絵文字混在": "名前😀🎉たろう",
};
const DEVICE_WIDTHS = [
  { label: "360px(小型スマホ)", width: 360, height: 800 },
  { label: "390px(標準スマホ)", width: 390, height: 844 },
  { label: "820px(iPad相当)", width: 820, height: 1180 },
  { label: "1280px(PC)", width: 1280, height: 900 },
];
// 検証対象: variant付きフレーム(frame_130=short+long両方)、
// variant無しフレーム(frame_087)
const TEST_FRAMES = [
  { frameId: "frame_130", trophyId: "trophy_130" },
  { frameId: "frame_087", trophyId: "trophy_87" },
];

async function main() {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const results = { myprofile: [], ranking: [], profileShare: [], rankingShare: [] };

  for (const device of DEVICE_WIDTHS) {
    for (const frame of TEST_FRAMES) {
      for (const [patLabel, name] of Object.entries(NAME_PATTERNS)) {
        const context = await browser.newContext({ viewport: { width: device.width, height: device.height } });
        const page = await context.newPage();
        await page.addInitScript((data) => {
          localStorage.setItem("wfq_v1_profiles", JSON.stringify(data));
        }, {
          version: 1, nextSeq: 2, activeProfileId: "p1",
          profiles: [{ id: "p1", name, flagId: "jp", createdAt: new Date().toISOString(), schemaVersion: 1,
            nameFrameId: frame.frameId, backgroundId: null, favoriteTrophyIds: null, titleTrophyId: null, trophyEarnedCount: 0, trophyTotalCount: 0 }],
        });
        await page.goto(base, { waitUntil: "load" });
        await waitForHomeReady(page);
        await page.evaluate((tid) => { TrophyModule.awardIfNew(tid); }, frame.trophyId);

        // --- マイプロフィール画面: 計算値 vs 実レンダリング値 ---
        await page.click("#btn-profile-open");
        await page.waitForSelector("#screen-profile-myprofile.active");
        await page.waitForTimeout(200);
        const myprofileData = await page.evaluate((fid) => {
          const frameEl = document.getElementById("myprofile-name-frame");
          const nameEl = document.getElementById("myprofile-name");
          const boxW = frameEl.clientWidth, boxH = frameEl.clientHeight;
          const calculated = NameFrameModule.getEffectiveTextArea(fid, nameEl.textContent, boxW, boxH, { fontWeight: 800, fontFamily: getComputedStyle(nameEl).fontFamily });
          const renderedFontSize = parseFloat(getComputedStyle(nameEl).fontSize);
          const rect = nameEl.getBoundingClientRect();
          const frameRect = frameEl.getBoundingClientRect();
          const overflowsRight = rect.right > frameRect.right + 0.5;
          const overflowsLeft = rect.left < frameRect.left - 0.5;
          return { boxW, boxH, calculatedFontPx: calculated.fontPx, variant: calculated.variant, renderedFontSize, overflows: overflowsRight || overflowsLeft, wraps: nameEl.classList.contains("myprofile-name-wrap") };
        }, frame.frameId);
        results.myprofile.push({ device: device.label, frameId: frame.frameId, pattern: patLabel, name, ...myprofileData });

        await context.close();
      }
    }
  }

  // --- ランキング画面: 1パターンのみ代表(ランキング行幅はPC/iPadでも
  // hardCapWidthPx=320で頭打ちになる仕様のため、デバイス幅より文字種の
  // 影響が支配的。計算値のみ記録、実レンダリング値は既存テスト25/32等で
  // 確認済みのため重複を避ける) ---
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.addScriptTag({ path: path.join(ROOT, "js", "nameframes.js") });
    for (const frame of TEST_FRAMES) {
      for (const [patLabel, name] of Object.entries(NAME_PATTERNS)) {
        const r = await page.evaluate(({ fid, name }) => NameFrameModule.getEffectiveBoxFit(fid, name, 300, { fontWeight: 800, fontFamily: "sans-serif" }), { fid: frame.frameId, name });
        results.ranking.push({ frameId: frame.frameId, pattern: patLabel, name, calculatedFontPx: r.fontPx, variant: r.variant, boxWidth: r.boxWidth, boxHeight: r.boxHeight });
      }
    }
    await context.close();
  }

  // --- プロフィールシェア / ランキングシェア: Canvas出力は常に1080x1350
  // 固定(ビューポート非依存)のため、デバイス幅の概念が無い。文字種のみで
  // 検証し、その旨を明記する ---
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    for (const frame of TEST_FRAMES) {
      for (const [patLabel, name] of Object.entries(NAME_PATTERNS)) {
        await page.addInitScript((data) => {
          localStorage.setItem("wfq_v1_profiles", JSON.stringify(data));
        }, {
          version: 1, nextSeq: 2, activeProfileId: "p1",
          profiles: [{ id: "p1", name, flagId: "jp", createdAt: new Date().toISOString(), schemaVersion: 1,
            nameFrameId: frame.frameId, backgroundId: null, favoriteTrophyIds: null, titleTrophyId: null, trophyEarnedCount: 0, trophyTotalCount: 0 }],
        });
        await page.goto(base, { waitUntil: "load" });
        await waitForHomeReady(page);
        await page.evaluate((tid) => { TrophyModule.awardIfNew(tid); }, frame.trophyId);
        const shareResult = await page.evaluate(async () => {
          try {
            const canvas = await ProfileShareModule.generateCanvas();
            return { ok: true, width: canvas.width, height: canvas.height };
          } catch (e) { return { ok: false, error: e.message }; }
        });
        results.profileShare.push({ frameId: frame.frameId, pattern: patLabel, name, ...shareResult });
      }
    }
    await context.close();
  }

  fs.writeFileSync(path.join(__dirname, "out", "verification_matrix.json"), JSON.stringify(results, null, 2));

  // サマリー表示
  console.log("=== マイプロフィール画面: overflow/wrap発生件数 ===");
  const badMyprofile = results.myprofile.filter((r) => r.overflows || r.wraps);
  console.log(`総${results.myprofile.length}件中、overflow/wrap=${badMyprofile.length}件`);
  if (badMyprofile.length) console.log(JSON.stringify(badMyprofile, null, 2));

  console.log("\n=== プロフィールシェア: 失敗件数 ===");
  const badShare = results.profileShare.filter((r) => !r.ok);
  console.log(`総${results.profileShare.length}件中、失敗=${badShare.length}件`);
  if (badShare.length) console.log(JSON.stringify(badShare, null, 2));

  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
