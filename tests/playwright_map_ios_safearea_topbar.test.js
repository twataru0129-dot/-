// ==========================================================
// 世界地図モード(探索モード)限定: iOSノッチ/Dynamic Island環境での
// 上部セーフエリア対応の常設回帰テスト(Capacitor試作版PR #213、
// APP-02参照)。
//
// 背景: #screen-map.activeは地球儀を画面端まで広げるため、
// .screenが本来持つpadding: env(safe-area-inset-*)を0にリセットする。
// クイズモード用の.findcountry-quiz-headerは自前でenv(safe-area-inset-top)
// を足して対応済みだったが、探索モード用の.map-topbar(戻るボタン+検索欄、
// その下の.map-toolbar-row2の地域フィルター・ランダムボタンも連動して
// 押し下げられる)にはその対応が無く、iPhone実機でステータスバー/
// Dynamic Islandの下に隠れて操作不能になっていた。
//
// このテストはChrome DevTools Protocolの
// Emulation.setSafeAreaInsetsOverride(Chromium 1.63能で確認済み)を使い、
// 実機が無くてもsafe-area-inset-top/bottomに非ゼロ値を与えて検証する。
// 固定pxの応急処置ではなくenv()による対応であることを、インセット0
// (既存Web版・Android相当)でも挙動が変わらないことを合わせて確認する
// ことで担保する。
//
// 実行方法: node tests/playwright_map_ios_safearea_topbar.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".geojson": "application/json" };

// reverted=trueのとき、css/map.css だけ「修正前」のバッファ(.map-topbarの
// padding-topがenv(safe-area-inset-top)を含まない版)にすり替えて配信する。
// 本番ファイル自体は一切書き換えない(revert-check用のメモリ内パッチ)。
function startServer(reverted) {
  const originalMapCss = fs.readFileSync(path.join(ROOT, "css/map.css"), "utf8");
  const FIXED_RULE = "padding: calc(12px + env(safe-area-inset-top)) 12px 12px;";
  const ORIGINAL_RULE = "padding: 12px 12px;";
  if (!originalMapCss.includes(FIXED_RULE)) {
    throw new Error("css/map.cssに期待する.map-topbarの修正後ルールが見つかりません(ファイルが変更された可能性があります)");
  }
  const revertedMapCss = originalMapCss.replace(FIXED_RULE, ORIGINAL_RULE);

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]);
      if (p === "/") p = "/index.html";
      if (reverted && p === "/css/map.css") {
        res.writeHead(200, { "Content-Type": "text/css" });
        res.end(revertedMapCss);
        return;
      }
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

let pass = 0;
let fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name); }
}

async function newPage(browser, consoleErrors, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 844 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

async function setSafeAreaInsets(page, insets) {
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setSafeAreaInsetsOverride", { insets });
}

async function openExploreMap(page, base) {
  await page.goto(base, { waitUntil: "load" });
  await page.click("#btn-mode-map");
  await page.waitForSelector("#map-globe-container canvas", { timeout: 15000 });
  // 探索モード(findcountry-modeではない)であることを確認
  const isExplore = await page.evaluate(() => !document.getElementById("screen-map").classList.contains("findcountry-mode"));
  return isExplore;
}

async function readLayoutRects(page) {
  return page.evaluate(() => {
    const r = (el) => {
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
    };
    return {
      backBtn: r(document.getElementById("btn-map-back")),
      searchInput: r(document.getElementById("map-search-input")),
      regionWrap: r(document.querySelector(".map-region-wrap")),
      randomBtn: r(document.getElementById("map-random-btn")),
      topbarPaddingTop: document.querySelector(".map-topbar") ? getComputedStyle(document.querySelector(".map-topbar")).paddingTop : null,
    };
  });
}

(async () => {
  const consoleErrors = [];
  const browser = await chromium.launch();

  // ---------- シナリオ1: iPhone15/16 Pro相当(Dynamic Island)のセーフエリア ----------
  const serverFixed1 = await startServer(false);
  const base1 = `http://127.0.0.1:${serverFixed1.address().port}`;
  const page1 = await newPage(browser, consoleErrors, { width: 390, height: 844 });
  const INSET_TOP = 59; // Dynamic Island機種の代表的な上部セーフエリア(pt)
  const INSET_BOTTOM = 34; // ホームインジケーター
  await setSafeAreaInsets(page1, { top: INSET_TOP, topMax: INSET_TOP, bottom: INSET_BOTTOM, bottomMax: INSET_BOTTOM, left: 0, leftMax: 0, right: 0, rightMax: 0 });
  const isExplore1 = await openExploreMap(page1, base1);
  check("シナリオ1: 探索モード(findcountry-modeではない)で開けている", isExplore1);
  const rects1 = await readLayoutRects(page1);
  console.log("シナリオ1 rects:", JSON.stringify(rects1));
  check("シナリオ1: 戻るボタンがセーフエリア(59px)より下にある", rects1.backBtn && rects1.backBtn.top >= INSET_TOP);
  check("シナリオ1: 国名検索欄がセーフエリア(59px)より下にある", rects1.searchInput && rects1.searchInput.top >= INSET_TOP);
  check("シナリオ1: 地域フィルター(全世界)がセーフエリアより下にある", rects1.regionWrap && rects1.regionWrap.top >= INSET_TOP);
  check("シナリオ1: ランダムな国へボタンがセーフエリアより下にある", rects1.randomBtn && rects1.randomBtn.top >= INSET_TOP);
  check("シナリオ1: .map-topbarのpadding-topがenv()込みで71px(12+59)", rects1.topbarPaddingTop === "71px");
  await page1.close();
  await serverFixed1.close();

  // ---------- シナリオ2: セーフエリアが無い環境(Android実機・既存Web版相当) ----------
  const serverFixed2 = await startServer(false);
  const base2 = `http://127.0.0.1:${serverFixed2.address().port}`;
  const page2 = await newPage(browser, consoleErrors, { width: 390, height: 844 });
  await setSafeAreaInsets(page2, { top: 0, topMax: 0, bottom: 0, bottomMax: 0, left: 0, leftMax: 0, right: 0, rightMax: 0 });
  await openExploreMap(page2, base2);
  const rects2 = await readLayoutRects(page2);
  check("シナリオ2(インセット0): .map-topbarのpadding-topが従来どおり12px(回帰なし)", rects2.topbarPaddingTop === "12px");
  check("シナリオ2(インセット0): 戻るボタンの表示位置が従来どおり(top<30px程度)", rects2.backBtn && rects2.backBtn.top < 30);
  await page2.close();
  await serverFixed2.close();

  // ---------- シナリオ3(リバート検証): 修正前のCSSに戻すと同条件で不具合が再現する ----------
  const serverReverted = await startServer(true);
  const base3 = `http://127.0.0.1:${serverReverted.address().port}`;
  const page3 = await newPage(browser, consoleErrors, { width: 390, height: 844 });
  await setSafeAreaInsets(page3, { top: INSET_TOP, topMax: INSET_TOP, bottom: INSET_BOTTOM, bottomMax: INSET_BOTTOM, left: 0, leftMax: 0, right: 0, rightMax: 0 });
  await openExploreMap(page3, base3);
  const rects3 = await readLayoutRects(page3);
  console.log("シナリオ3(revert) rects:", JSON.stringify(rects3));
  check("シナリオ3(revert): 修正前は戻るボタンがセーフエリアに重なる(本テストが不具合を検出できることの確認)", rects3.backBtn && rects3.backBtn.top < INSET_TOP);
  check("シナリオ3(revert): 修正前は.map-topbarのpadding-topが12pxのまま(env()未適用)", rects3.topbarPaddingTop === "12px");
  await page3.close();
  await serverReverted.close();

  await browser.close();

  check("コンソールエラー無し", consoleErrors.length === 0);
  if (consoleErrors.length) console.log("console errors:", consoleErrors);

  console.log(`\n結果: ${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
})().catch((e) => {
  console.error("テスト実行中に例外:", e);
  process.exit(1);
});
