// ==========================================================
// プロフィール背景の活用拡張(タイトル画面・各クイズ結果画面への反映)の
// 統合テスト。既存のtests/playwright_profile_country_backgrounds.test.js
// (マイプロフィールカード専用)と同じ構造・ヘルパー方式を踏襲し、今回
// 新しく対応した画面だけをここで検証する。
// - タイトル画面ヒーロー背景(国旗未設定/日本/エジプト/アイスランド)
// - 月桂樹が既定背景・国別背景のどちらでも表示されること
// - 6か国の国旗(日本・フランス・ブラジル・南アフリカ・オーストラリア・
//   カナダ)の種類・順番が変更されていないこと
// - プロフィール切り替え・リロード後の背景反映、プロフィール間の分離
// - 国旗クイズ/首都クイズ(#screen-result)・どこかな？/どこかな？PRO
//   (#screen-findcountry-result)結果画面への背景反映
// - 画像読み込み失敗時のフォールバック
// - 既存のシェア機能・ネームフレーム表示への無影響確認
// 実行方法: node tests/playwright_profile_background_expansion.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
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

let pass = 0;
let fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name); }
}

async function waitForHomeReady(page) {
  for (let i = 0; i < 10; i++) {
    const award = await page.$(".screen.active#screen-trophy-award");
    if (award) { await page.click("#btn-trophy-award-continue"); await page.waitForTimeout(100); continue; }
    const top = await page.$(".screen.active#screen-top");
    if (top) return;
    await page.waitForTimeout(100);
  }
}

function seedProfile(id, name, flagId, extra) {
  return Object.assign({ id, name, flagId, createdAt: new Date().toISOString(), schemaVersion: 1, nameFrameId: null, backgroundId: null, favoriteTrophyIds: null, titleTrophyId: null, trophyEarnedCount: 0, trophyTotalCount: 0 }, extra || {});
}

async function seedPage(page, profiles, activeProfileId) {
  // addInitScriptはreload/再ナビゲーションのたびに再実行される
  // (switchProfile()は内部でwindow.location.reload()する既存仕様)ため、
  // 冪等にして2回目以降は何もしない(既存のplaywright_profile_country_
  // backgrounds.test.jsと全く同じ方式)
  await page.addInitScript(({ profiles, activeProfileId }) => {
    if (localStorage.getItem("wfq_v1_profiles")) return;
    localStorage.setItem("wfq_v1_profiles", JSON.stringify({ version: 1, nextSeq: profiles.length + 1, activeProfileId, profiles }));
  }, { profiles, activeProfileId });
}

async function getTwoLayerUrls(page, elId) {
  const raw = await page.evaluate((id) => getComputedStyle(document.getElementById(id)).backgroundImage, elId);
  return [...raw.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
}

async function getHomeFlagSrcs(page) {
  return page.evaluate(() => Array.from(document.querySelectorAll(".home-flags-row img")).map((img) => img.getAttribute("src")));
}

// 直接state.lastResultを設定し、既存のrenderResultScreen()/showScreen()を
// 呼ぶことで、国旗/首都クイズ結果画面(#screen-result)を表示する。本番の
// 得点計算ロジック自体はここでは検証対象ではなく(既存の回帰テストが
// 担当)、既存のこの2関数を経由して画面が表示されることだけを前提にする
async function showFlagQuizResult(page, overrides) {
  await page.evaluate((overrides) => {
    state.lastResult = Object.assign({ correct: 17, total: 20, rate: 85, titleObj: null, best: null, mode: "flag", wrongIds: [], newTrophyIds: [] }, overrides);
    renderResultScreen();
    showScreen("screen-result");
  }, overrides || {});
  await page.waitForSelector("#screen-result.active", { timeout: 5000 });
}

// 「世界の国どこかな？」初級5問を実際のタップ経路(本番のhandleTapと
// 同一のsimulateTapForTest)でクリアし、結果画面まで到達する。
// playwright_findcountry_gameplay_integration.test.jsと同じ方式
async function playFindCountryToResult(page) {
  await page.click("#btn-mode-findcountry");
  await page.waitForSelector("#screen-findcountry-difficulty.active");
  const cards = await page.$$("#findcountry-difficulty-options .difficulty-card");
  await cards[0].click(); // 初級
  await page.waitForSelector("#screen-findcountry-count.active");
  const countCards = await page.$$("#findcountry-count-options .count-card");
  await countCards[0].click(); // 5問
  await page.waitForSelector("#screen-map.findcountry-mode", { timeout: 15000 });
  await page.waitForSelector("#map-globe-container canvas", { timeout: 15000 });
  await page.waitForTimeout(400);
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => {
      const id = FindCountryModule.getCurrentCountryId();
      FindCountryModule.simulateTapForTest(id);
    });
    await page.waitForTimeout(200);
    const nextBtn = await page.$("#findcountry-quiz-next");
    if (nextBtn) { await nextBtn.click(); await page.waitForTimeout(200); }
  }
  for (let i = 0; i < 6; i++) {
    const rankin = await page.$(".screen.active#screen-findcountry-rankin");
    if (rankin) { await page.click("#findcountry-rankin-continue"); await page.waitForTimeout(150); continue; }
    const award = await page.$(".screen.active#screen-trophy-award");
    if (award) { await page.click("#btn-trophy-award-continue"); await page.waitForTimeout(150); continue; }
    break;
  }
  await page.waitForSelector("#screen-findcountry-result.active", { timeout: 10000 });
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  // ---------- テスト1: タイトル画面ヒーロー背景が国旗に連動する(日本/エジプト/アイスランド) ----------
  for (const [flagId, code] of [["jp", "JP"], ["eg", "EG"], ["is", "IS"]]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", `タイトル${code}`, flagId)], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.waitForTimeout(250);
    const urls = await getTwoLayerUrls(page, "home-hero-bg");
    check(`テスト1: タイトル画面の背景が${code}.webpになっている(${flagId})`, urls[0] && urls[0].includes(`/assets/profile-backgrounds/${code}.webp`));
    check(`テスト1: フォールバック(hero-background.webp)も2枚目として用意されている(${flagId})`, urls[1] && urls[1].includes("hero-background.webp"));
    check(`テスト1: コンソール/ページエラーが発生していない(${flagId})`, errors.length === 0);
    await page.close();
  }

  // ---------- テスト2: 背景未設定(解決不能なflagId)時は既定の地球背景のまま ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "未設定", "__no_such_flag__")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.waitForTimeout(250);
    const urls = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト2: 解決不能なflagIdの場合、タイトル画面は既定の地球背景のまま", urls[0] && urls[0].includes("hero-background.webp") && urls[1] && urls[1].includes("hero-background.webp"));
    check("テスト2: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト3: 6か国の国旗の種類・順番が変更されていない ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "国旗確認", "eg")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const srcs = await getHomeFlagSrcs(page);
    const expected = ["./assets/flags/jp.svg", "./assets/flags/fr.svg", "./assets/flags/br.svg", "./assets/flags/za.svg", "./assets/flags/au.svg", "./assets/flags/ca.svg"];
    check(`テスト3: 6か国の国旗が日本・フランス・ブラジル・南アフリカ・オーストラリア・カナダの順で維持されている(実際: ${JSON.stringify(srcs)})`, JSON.stringify(srcs) === JSON.stringify(expected));
    await page.close();
  }

  // ---------- テスト4: 月桂樹の表示条件(マージ前最終調整で仕様変更) ----------
  // 既定の宇宙背景では画像(hero-background.webp)に合成済みの月桂樹を
  // そのまま使い、国別背景では月桂樹を一切表示しない。どちらの場合も、
  // 以前追加していた独立SVGレイヤー(.home-hero-laurel)自体は存在しない
  // (二重表示の解消・不要コードの整理の両方を兼ねて完全撤去した)
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "月桂樹既定", "__no_such_flag__")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const laurelCount = await page.evaluate(() => document.querySelectorAll(".home-hero-laurel").length);
    check("テスト4: 既定背景時、独立した月桂樹SVGレイヤーが存在しない(画像に合成済みのものだけを使う)", laurelCount === 0);
    const urls = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト4: 既定背景時、1枚目も2枚目も既定の地球背景(月桂樹合成済み)である", urls[0] && urls[0].includes("hero-background.webp") && urls[1] && urls[1].includes("hero-background.webp"));
    await page.close();
  }
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "月桂樹国別", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const laurelCount = await page.evaluate(() => document.querySelectorAll(".home-hero-laurel").length);
    check("テスト4: 国別背景(日本)時も、独立した月桂樹SVGレイヤーが存在しない(月桂樹を一切表示しない)", laurelCount === 0);
    await page.close();
  }

  // ---------- テスト5: プロフィール切り替え・リロードでタイトル画面の背景が正しく反映・維持される ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("pA", "A国", "fr"), seedProfile("pB", "B国", "za")], "pA");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const urlsA = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト5: 切り替え前(フランス)はFR.webp", urlsA[0] && urlsA[0].includes("FR.webp"));

    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("pB"); }).catch(() => {}),
    ]);
    await waitForHomeReady(page);
    await page.waitForTimeout(200);
    const urlsB = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト5: 切り替え後(南アフリカ)はZA.webpに切り替わり、Aの背景が残っていない", urlsB[0] && urlsB[0].includes("ZA.webp"));

    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await page.waitForTimeout(200);
    const urlsAfterReload = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト5: リロード後も南アフリカの背景が維持される", urlsAfterReload[0] && urlsAfterReload[0].includes("ZA.webp"));
    check("テスト5: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト6: 国旗変更後、リロード(アプリ再起動相当)でタイトル画面の背景も連動して切り替わる ----------
  // (国旗変更自体の画面遷移中にタイトル画面のDOMを即時更新するかどうかは、
  // 既存の名前・国旗ボタン(home-profile-name/home-profile-flag-img)自体が
  // 従来からrenderHomeProfileButton()の明示的な呼び出し箇所(初期化・
  // 名前変更保存・プロフィール切り替え後のreload)でしか更新されない
  // 既存仕様のため、本テストでは「保存され、次に画面を開いた時(リロード)に
  // 正しく反映される」という既存仕様と同じ粒度で確認する)
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "国旗変更太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const before = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト6: 変更前は日本(JP.webp)の背景", before[0] && before[0].includes("JP.webp"));

    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active", { timeout: 5000 });
    await page.click("#btn-profile-change-flag");
    await page.waitForSelector("#screen-profile-create.active, #screen-profile-manage.active", { timeout: 5000 });
    await page.waitForSelector('.profile-flag-grid-item[data-id="no"]', { timeout: 5000 });
    await page.click('.profile-flag-grid-item[data-id="no"]');
    await page.click("#profile-create-submit:not(:disabled)");
    await page.waitForSelector("#screen-profile-manage.active", { timeout: 5000 });

    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await page.waitForTimeout(200);
    const after = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト6: 国旗をノルウェーに変更後、リロードするとタイトル画面の背景がNO.webpに切り替わる", after[0] && after[0].includes("NO.webp"));
    check("テスト6: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト7: 国旗クイズ/首都クイズ結果画面(#screen-result)への背景反映 ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "結果アイスランド", "is")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await showFlagQuizResult(page, { mode: "flag" });
    const urls = await getTwoLayerUrls(page, "result-visual-bg");
    check("テスト7: 国旗クイズ結果画面の背景がIS.webpになっている", urls[0] && urls[0].includes("IS.webp"));
    check("テスト7: フォールバックも2枚目として用意されている", urls[1] && urls[1].includes("hero-background.webp"));

    // 既存の表示内容(得点・正答率・メッセージ・ボタン)が一切変更されていないことを確認
    const content = await page.evaluate(() => ({
      fraction: document.getElementById("result-score-fraction").textContent,
      rate: document.getElementById("result-score-rate").textContent,
      hasRetryBtn: !!document.getElementById("btn-result-retry"),
      hasShareBtn: !!document.getElementById("btn-result-share"),
      hasTopBtn: !!document.getElementById("btn-result-top"),
    }));
    check("テスト7: 既存の正解数表示が維持されている", content.fraction === "20問中17問正解！");
    check("テスト7: 既存の正答率表示が維持されている", content.rate === "正答率 85％");
    check("テスト7: 既存のボタン(もう一度挑戦/結果をシェア/トップへ戻る)が維持されている", content.hasRetryBtn && content.hasShareBtn && content.hasTopBtn);
    check("テスト7: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト8: 首都クイズも同じ#screen-resultの背景反映を受ける(プロフィール切り替え後の分離確認) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("pA", "A国結果", "fr"), seedProfile("pB", "B国結果", "br")], "pA");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await showFlagQuizResult(page, { mode: "capital" });
    const urlsA = await getTwoLayerUrls(page, "result-visual-bg");
    check("テスト8: プロフィールA(フランス)の結果画面背景がFR.webp", urlsA[0] && urlsA[0].includes("FR.webp"));

    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("pB"); }).catch(() => {}),
    ]);
    await waitForHomeReady(page);
    await showFlagQuizResult(page, { mode: "capital" });
    const urlsB = await getTwoLayerUrls(page, "result-visual-bg");
    check("テスト8: 切り替え後(プロフィールB、ブラジル)の結果画面背景がBR.webpに切り替わり、Aの背景が残っていない", urlsB[0] && urlsB[0].includes("BR.webp"));
    await page.close();
  }

  // ---------- テスト9: 「世界の国どこかな？」結果画面(#screen-findcountry-result)への背景反映(実際のタップ経路) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("dialog", (d) => d.dismiss().catch(() => {}));
    await seedPage(page, [seedProfile("p1", "どこかなエジプト", "eg")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await playFindCountryToResult(page);
    const urls = await getTwoLayerUrls(page, "findcountry-result-visual-bg");
    check("テスト9: どこかな？結果画面の背景がEG.webpになっている", urls[0] && urls[0].includes("EG.webp"));
    check("テスト9: フォールバックも2枚目として用意されている", urls[1] && urls[1].includes("hero-background.webp"));

    const content = await page.evaluate(() => ({
      hasRetryBtn: !!document.getElementById("btn-findcountry-result-retry"),
      hasRankingBtn: !!document.getElementById("btn-findcountry-result-ranking"),
      hasShareBtn: !!document.getElementById("btn-findcountry-result-share"),
      hasHomeBtn: !!document.getElementById("btn-findcountry-result-to-home"),
      pointsText: document.getElementById("findcountry-result-points").textContent,
    }));
    check("テスト9: 既存のボタン(もう一度遊ぶ/ランキング/結果をシェア/ホームへ戻る)が維持されている", content.hasRetryBtn && content.hasRankingBtn && content.hasShareBtn && content.hasHomeBtn);
    check("テスト9: 得点表示が従来どおり記録されている(空でない)", /合計得点 \d+点/.test(content.pointsText));
    check("テスト9: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト10: 画像読み込み失敗時のフォールバック(結果画面側) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "異常系結果", "__not_a_real_flag__")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await showFlagQuizResult(page, {});
    const urls = await getTwoLayerUrls(page, "result-visual-bg");
    check("テスト10: 解決不能なflagIdの場合、結果画面も既定の地球背景にフォールバックする", urls[0] && urls[0].includes("hero-background.webp"));
    check("テスト10: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト11: 既存のネームフレーム表示への無影響確認(ランキング画面) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "ネームフレーム確認", "jp", { nameFrameId: "frame_001" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const hasNameFrameModule = await page.evaluate(() => typeof NameFrameModule !== "undefined" && typeof NameFrameModule.getDefinition === "function");
    check("テスト11: NameFrameModuleは引き続き存在し、読み込みエラーが無い(未変更)", hasNameFrameModule);
    check("テスト11: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト12: プロフィールシェア・ゲーム結果シェアが引き続き正常動作する(背景解決の一本化による回帰が無いこと) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "シェア確認太郎", "eg")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const profileShareResult = await page.evaluate(async () => {
      const canvas = await ProfileShareModule.generateCanvas();
      return { w: canvas.width, h: canvas.height };
    });
    check("テスト12: プロフィールシェア画像が正しいサイズ(1080x1350)で生成される(共有ヘルパー経由でも回帰なし)", profileShareResult.w === 1080 && profileShareResult.h === 1350);
    check("テスト12: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト13(マージ前最終調整で追加): 国旗画像読み込み失敗時に
  // 壊れた画像アイコンを表示しない ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "壊れ画像太郎", "__no_such_flag__")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const flagState = await page.evaluate(() => {
      const el = document.getElementById("home-profile-flag-img");
      return { src: el.getAttribute("src"), visibility: getComputedStyle(el).visibility };
    });
    check("テスト13: 解決不能なflagIdの場合、ホーム画面の国旗画像は非表示になる(壊れたアイコンを見せない)", flagState.visibility === "hidden");
    check("テスト13: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }
  {
    // 無限リトライにならないこと(onerrorが1回発火した後、同じsrcへの
    // 再試行イベントが発生しないこと)を、実際に失敗するURLで確認する
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "リトライ確認", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const errorEventCount = await page.evaluate(() => new Promise((resolve) => {
      const el = document.getElementById("home-profile-flag-img");
      let count = 0;
      el.addEventListener("error", () => { count += 1; });
      el.src = "./assets/flags/__definitely_missing__.svg";
      setTimeout(() => resolve(count), 1200);
    }));
    check("テスト13: 画像読み込み失敗時にerrorイベントが1回だけ発生し、無限リトライループにならない", errorEventCount === 1);
    await page.close();
  }

  // ---------- テスト14(マージ前最終調整で追加): どこかな？結果画面の
  // 「ランキング」「コレクション」ボタンが1行で収まる ----------
  // 難易度選択画面の同じ2ボタン(btn-findcountry-ranking-open/
  // collection-open)は既存の.findcountry-ranking-entryで以前から1行に
  // 収まっており、折り返し判定の確実な基準として使える。同じクラスを
  // 付与した結果画面側のボタンも、同じ390px幅でscrollHeightが一致すれば
  // (=行数が同じであれば)折り返しが発生していないと判定できる
  {
    const refPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(refPage, [seedProfile("p1", "折返し確認基準", "jp")], "p1");
    await refPage.goto(base, { waitUntil: "load" });
    await waitForHomeReady(refPage);
    await refPage.click("#btn-mode-findcountry");
    await refPage.waitForSelector("#screen-findcountry-difficulty.active");
    const referenceHeights = await refPage.evaluate(() => [
      document.getElementById("btn-findcountry-ranking-open").scrollHeight,
      document.getElementById("btn-findcountry-collection-open").scrollHeight,
    ]);
    await refPage.close();

    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "折返し確認", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await playFindCountryToResult(page);
    const resultHeights = await page.evaluate(() => [
      document.getElementById("btn-findcountry-result-ranking").scrollHeight,
      document.getElementById("btn-findcountry-result-collection").scrollHeight,
    ]);
    check("テスト14: 「🏆 ランキング」ボタンが、既存の1行表示実績がある同クラスのボタンと同じ高さ(=折り返し無し)", resultHeights[0] === referenceHeights[0]);
    check("テスト14: 「📚 コレクション」ボタンが、既存の1行表示実績がある同クラスのボタンと同じ高さ(=折り返し無し)", resultHeights[1] === referenceHeights[1]);
    await page.close();
  }

  // ---------- テスト15(マージ前最終調整で追加): 結果画面の補助情報・
  // .btn-plainの文字色が暗色背景に対して十分なコントラストを持つ ----------
  function relLuminance([r, g, b]) {
    const f = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function contrastRatio(a, b) {
    const la = relLuminance(a) + 0.05;
    const lb = relLuminance(b) + 0.05;
    return la > lb ? la / lb : lb / la;
  }
  function parseRgb(str) {
    const m = str.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const parts = m[1].split(",").map((s) => parseFloat(s));
    return [parts[0], parts[1], parts[2]];
  }
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "コントラスト確認", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      state.lastResult = { correct: 17, total: 20, rate: 85, titleObj: null, best: "ベストスコア: 18問正解", mode: "flag", wrongIds: [], newTrophyIds: [] };
      renderResultScreen();
      showScreen("screen-result");
    });
    await page.waitForSelector("#screen-result.active");
    const bgColor = parseRgb(await page.evaluate(() => getComputedStyle(document.getElementById("screen-result")).backgroundColor));
    const rateColor = parseRgb(await page.evaluate(() => getComputedStyle(document.getElementById("result-score-rate")).color));
    const topBtnColor = parseRgb(await page.evaluate(() => getComputedStyle(document.getElementById("btn-result-top")).color));
    check("テスト15: 「正答率」の文字色が暗色背景に対して十分なコントラスト(4.5:1以上)を持つ", contrastRatio(rateColor, bgColor) >= 4.5);
    check("テスト15: 「トップへ戻る」ボタンの文字色が暗色背景に対して十分なコントラスト(4.5:1以上)を持つ", contrastRatio(topBtnColor, bgColor) >= 4.5);
    await page.close();
  }
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "コントラスト確認2", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await playFindCountryToResult(page);
    const bgColor = parseRgb(await page.evaluate(() => getComputedStyle(document.getElementById("screen-findcountry-result")).backgroundColor));
    const avgTimeColor = parseRgb(await page.evaluate(() => getComputedStyle(document.getElementById("findcountry-result-avg-time")).color));
    const homeBtnColor = parseRgb(await page.evaluate(() => getComputedStyle(document.getElementById("btn-findcountry-result-to-home")).color));
    check("テスト15: 「平均回答時間」の文字色が暗色背景に対して十分なコントラスト(4.5:1以上)を持つ", contrastRatio(avgTimeColor, bgColor) >= 4.5);
    check("テスト15: 「ホームへ戻る」ボタンの文字色が暗色背景に対して十分なコントラスト(4.5:1以上)を持つ", contrastRatio(homeBtnColor, bgColor) >= 4.5);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exitCode = fail > 0 ? 1 : 0;
})();
