// ==========================================================
// 世界地図モード(探索モード)限定: iOSノッチ/Dynamic Island環境での
// 上下左右セーフエリア対応の常設回帰テスト(Capacitor試作版PR #213、
// APP-02/APP-02b参照)。
//
// 背景: #screen-map.activeは地球儀を画面端まで広げるため、
// .screenが本来持つpadding: env(safe-area-inset-*)を0にリセットする。
// クイズモード用の.findcountry-quiz-headerは自前でenv(safe-area-inset-top)
// を足して対応済みだったが、探索モード用の.map-topbar(戻るボタン+検索欄、
// その下の.map-toolbar-row2の地域フィルター・ランダムボタンも連動して
// 押し下げられる)・#map-pins-toggle-btn(JS側でpx計算して配置)には
// その対応が無く、iPhone実機でステータスバー/Dynamic Islandの下(縦向き)、
// およびノッチが画面左右どちらかに来る横向きで、操作不能になっていた。
//
// このテストはChrome DevTools Protocolの
// Emulation.setSafeAreaInsetsOverride(Chromium 1.63で確認済み)を使い、
// 実機が無くてもsafe-area-inset-top/right/bottom/leftに非ゼロ値を与えて
// 検証する。固定pxの応急処置ではなくenv()による対応であることを、
// インセット0(既存Web版・Android・iPad相当)でも挙動が変わらないことを
// 合わせて確認することで担保する。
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

// revertKindに応じて、css/map.css または js/map.js のどちらかを
// 「修正前」のバッファにすり替えて配信する(本番ファイル自体は
// 一切書き換えない、revert-check用のメモリ内パッチ)。
const CSS_PATCHES = [
  { fixed: "padding-top: calc(12px + env(safe-area-inset-top));", original: "padding-top: 12px;" },
  { fixed: "padding-right: calc(12px + env(safe-area-inset-right));", original: "padding-right: 12px;" },
  { fixed: "padding-left: calc(12px + env(safe-area-inset-left));", original: "padding-left: 12px;" },
];
const JS_PATCH = {
  fixed: 'btn.style.right = `calc(${wRect.right - cRect.right + 10}px + env(safe-area-inset-right))`;',
  original: 'btn.style.right = `${wRect.right - cRect.right + 10}px`;',
};

function startServer(revertKind) {
  const originalMapCss = fs.readFileSync(path.join(ROOT, "css/map.css"), "utf8");
  const originalMapJs = fs.readFileSync(path.join(ROOT, "js/map.js"), "utf8");

  let revertedMapCss = originalMapCss;
  for (const p of CSS_PATCHES) {
    if (!originalMapCss.includes(p.fixed)) {
      throw new Error(`css/map.cssに期待する修正後ルールが見つかりません: ${p.fixed}`);
    }
    revertedMapCss = revertedMapCss.split(p.fixed).join(p.original);
  }
  if (!originalMapJs.includes(JS_PATCH.fixed)) {
    throw new Error(`js/map.jsに期待する修正後の行が見つかりません: ${JS_PATCH.fixed}`);
  }
  const revertedMapJs = originalMapJs.split(JS_PATCH.fixed).join(JS_PATCH.original);

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]);
      if (p === "/") p = "/index.html";
      if ((revertKind === "css" || revertKind === "both") && p === "/css/map.css") {
        res.writeHead(200, { "Content-Type": "text/css" });
        res.end(revertedMapCss);
        return;
      }
      if ((revertKind === "js" || revertKind === "both") && p === "/js/map.js") {
        res.writeHead(200, { "Content-Type": "application/javascript" });
        res.end(revertedMapJs);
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
  return client;
}

async function openExploreMap(page, base) {
  await page.goto(base, { waitUntil: "load" });
  await page.click("#btn-mode-map");
  await page.waitForSelector("#map-globe-container canvas", { timeout: 15000 });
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
    const vw = window.innerWidth;
    const pinsBtn = document.getElementById("map-pins-toggle-btn");
    return {
      backBtn: r(document.getElementById("btn-map-back")),
      searchInput: r(document.getElementById("map-search-input")),
      regionWrap: r(document.querySelector(".map-region-wrap")),
      randomBtn: r(document.getElementById("map-random-btn")),
      pinsBtn: r(pinsBtn),
      topbarPadding: (() => {
        const cs = getComputedStyle(document.querySelector(".map-topbar"));
        return { top: cs.paddingTop, right: cs.paddingRight, left: cs.paddingLeft };
      })(),
      row2Padding: (() => {
        const cs = getComputedStyle(document.querySelector(".map-toolbar-row2"));
        return { right: cs.paddingRight, left: cs.paddingLeft };
      })(),
      viewportWidth: vw,
    };
  });
}

(async () => {
  const consoleErrors = [];
  const browser = await chromium.launch();
  const INSET = 59; // Dynamic Island機種の代表的なセーフエリア(pt)
  const INSET_BOTTOM = 34;

  // ---------- シナリオ1: 縦向き、iPhone15/16 Pro相当(Dynamic Island) ----------
  {
    const server = await startServer(null);
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await newPage(browser, consoleErrors, { width: 390, height: 844 });
    await setSafeAreaInsets(page, { top: INSET, topMax: INSET, bottom: INSET_BOTTOM, bottomMax: INSET_BOTTOM, left: 0, leftMax: 0, right: 0, rightMax: 0 });
    const isExplore = await openExploreMap(page, base);
    check("シナリオ1(縦向き): 探索モードで開けている", isExplore);
    const rects = await readLayoutRects(page);
    check("シナリオ1(縦向き): 戻るボタンがセーフエリア(59px)より下", rects.backBtn && rects.backBtn.top >= INSET);
    check("シナリオ1(縦向き): 検索欄がセーフエリアより下", rects.searchInput && rects.searchInput.top >= INSET);
    check("シナリオ1(縦向き): 地域フィルターがセーフエリアより下", rects.regionWrap && rects.regionWrap.top >= INSET);
    check("シナリオ1(縦向き): ランダムボタンがセーフエリアより下", rects.randomBtn && rects.randomBtn.top >= INSET);
    check("シナリオ1(縦向き): .map-topbarのpadding-topが71px(12+59)", rects.topbarPadding.top === "71px");

    // 操作可能性: 戻るボタン以外の全ボタン・検索欄・ピンボタンをクリック/入力して実際に機能することを確認
    await page.fill("#map-search-input", "にほん");
    await page.waitForSelector(".map-search-item", { timeout: 5000 });
    check("シナリオ1: 検索欄に入力して候補が表示される(操作可能)", true);
    await page.fill("#map-search-input", ""); // 候補一覧を閉じ、他ボタンのタップを妨げないようにする
    await page.waitForTimeout(100);
    await page.click("#map-pins-toggle-btn");
    const pinsActiveAfterClick = await page.evaluate(() => document.getElementById("map-pins-toggle-btn").classList.contains("active"));
    check("シナリオ1: ピンON/OFFボタンをクリックすると状態が切り替わる(操作可能)", pinsActiveAfterClick);
    await page.click("#map-pins-toggle-btn"); // 元に戻す
    await page.click("#map-random-btn");
    await page.waitForTimeout(400);
    check("シナリオ1: ランダムな国へボタンをクリックしてもエラーが出ない", consoleErrors.length === 0);
    await page.click("#btn-map-back");
    const backToHome = await page.evaluate(() => document.getElementById("screen-top").classList.contains("active"));
    check("シナリオ1: 戻るボタンでトップ画面へ戻れる(操作可能)", backToHome);

    await page.close();
    await server.close();
  }

  // ---------- シナリオ2: セーフエリアが無い環境(Android・既存Web版・iPad相当) ----------
  {
    const server = await startServer(null);
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await newPage(browser, consoleErrors, { width: 390, height: 844 });
    await setSafeAreaInsets(page, { top: 0, topMax: 0, bottom: 0, bottomMax: 0, left: 0, leftMax: 0, right: 0, rightMax: 0 });
    await openExploreMap(page, base);
    const rects = await readLayoutRects(page);
    check("シナリオ2(インセット0): .map-topbarのpadding-top/right/leftが従来どおり12px(回帰なし)", rects.topbarPadding.top === "12px" && rects.topbarPadding.right === "12px" && rects.topbarPadding.left === "12px");
    check("シナリオ2(インセット0): .map-toolbar-row2のpadding-right/leftが従来どおり12px(回帰なし)", rects.row2Padding.right === "12px" && rects.row2Padding.left === "12px");
    check("シナリオ2(インセット0): 戻るボタンの表示位置が従来どおり(top<30px程度)", rects.backBtn && rects.backBtn.top < 30);
    await page.close();
    await server.close();
  }

  // ---------- シナリオ3: 横向き、左側にノッチ(例: Face ID機種を左に倒した場合) ----------
  {
    const server = await startServer(null);
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await newPage(browser, consoleErrors, { width: 844, height: 390 });
    await setSafeAreaInsets(page, { top: 0, topMax: 0, bottom: 0, bottomMax: 0, left: INSET, leftMax: INSET, right: 0, rightMax: 0 });
    const isExplore = await openExploreMap(page, base);
    check("シナリオ3(横向き・左ノッチ): 探索モードで開けている", isExplore);
    const rects = await readLayoutRects(page);
    check("シナリオ3(横向き・左ノッチ): 戻るボタンの左端がセーフエリア(59px)より右", rects.backBtn && rects.backBtn.left >= INSET);
    check("シナリオ3(横向き・左ノッチ): 地域フィルターの左端がセーフエリアより右", rects.regionWrap && rects.regionWrap.left >= INSET);
    check("シナリオ3(横向き・左ノッチ): ランダムボタンの右側も画面内に収まっている", rects.randomBtn && rects.randomBtn.right <= rects.viewportWidth);
    await page.close();
    await server.close();
  }

  // ---------- シナリオ4: 横向き、右側にノッチ(反対向きに倒した場合) ----------
  {
    const server = await startServer(null);
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await newPage(browser, consoleErrors, { width: 844, height: 390 });
    await setSafeAreaInsets(page, { top: 0, topMax: 0, bottom: 0, bottomMax: 0, left: 0, leftMax: 0, right: INSET, rightMax: INSET });
    await openExploreMap(page, base);
    const rects = await readLayoutRects(page);
    check("シナリオ4(横向き・右ノッチ): 検索欄の右端がセーフエリア(59px)より左", rects.searchInput && (rects.viewportWidth - rects.searchInput.right) >= INSET);
    check("シナリオ4(横向き・右ノッチ): ランダムボタンの右端がセーフエリアより左", rects.randomBtn && (rects.viewportWidth - rects.randomBtn.right) >= INSET);
    check("シナリオ4(横向き・右ノッチ): ピンON/OFFボタンの右端がセーフエリアより左(JS計算値のenv()対応)", rects.pinsBtn && (rects.viewportWidth - rects.pinsBtn.right) >= INSET - 1);
    await page.close();
    await server.close();
  }

  // ---------- シナリオ5: 横向き→縦向きへの回転復帰 ----------
  {
    const server = await startServer(null);
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await newPage(browser, consoleErrors, { width: 844, height: 390 });
    const client = await setSafeAreaInsets(page, { top: 0, topMax: 0, bottom: 0, bottomMax: 0, left: INSET, leftMax: INSET, right: 0, rightMax: 0 });
    await openExploreMap(page, base);
    // 横向き→縦向きへ回転(ビューポートとセーフエリアの両方を切り替える)
    await page.setViewportSize({ width: 390, height: 844 });
    await client.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: INSET, topMax: INSET, bottom: INSET_BOTTOM, bottomMax: INSET_BOTTOM, left: 0, leftMax: 0, right: 0, rightMax: 0 } });
    await page.waitForTimeout(400); // 既存のresizeGlobe()デバウンス・再計算を待つ
    const rects = await readLayoutRects(page);
    check("シナリオ5(回転復帰): 縦向きに戻すと戻るボタンが再び上部セーフエリアより下", rects.backBtn && rects.backBtn.top >= INSET);
    check("シナリオ5(回転復帰): 縦向きに戻すと戻るボタンの左端は通常位置(12px付近)に戻る(横向きの左余白が残留しない)", rects.backBtn && rects.backBtn.left < 20);
    check("シナリオ5(回転復帰): ピンボタンの右端も縦向きの通常位置(セーフエリア無し)に戻る", rects.pinsBtn && (rects.viewportWidth - rects.pinsBtn.right) < 20);
    await page.close();
    await server.close();
  }

  // ---------- シナリオ6(リバート検証): CSSだけ修正前に戻すと左右の不具合が再現する ----------
  {
    const server = await startServer("css");
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await newPage(browser, consoleErrors, { width: 844, height: 390 });
    await setSafeAreaInsets(page, { top: 0, topMax: 0, bottom: 0, bottomMax: 0, left: INSET, leftMax: INSET, right: 0, rightMax: 0 });
    await openExploreMap(page, base);
    const rects = await readLayoutRects(page);
    check("シナリオ6(CSSのみrevert): 修正前は戻るボタンの左端がセーフエリア内に残る(本テストが不具合を検出できることの確認)", rects.backBtn && rects.backBtn.left < INSET);
    await page.close();
    await server.close();
  }

  // ---------- シナリオ7(リバート検証): JSだけ修正前に戻すとピンボタンの右側で不具合が再現する ----------
  {
    const server = await startServer("js");
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await newPage(browser, consoleErrors, { width: 844, height: 390 });
    await setSafeAreaInsets(page, { top: 0, topMax: 0, bottom: 0, bottomMax: 0, left: 0, leftMax: 0, right: INSET, rightMax: INSET });
    await openExploreMap(page, base);
    const rects = await readLayoutRects(page);
    check("シナリオ7(JSのみrevert): 修正前はピンボタンの右端がセーフエリア内に残る(本テストが不具合を検出できることの確認)", rects.pinsBtn && (rects.viewportWidth - rects.pinsBtn.right) < INSET);
    await page.close();
    await server.close();
  }

  await browser.close();

  check("コンソールエラー無し", consoleErrors.length === 0);
  if (consoleErrors.length) console.log("console errors:", consoleErrors);

  console.log(`\n結果: ${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
})().catch((e) => {
  console.error("テスト実行中に例外:", e);
  process.exit(1);
});
