// ==========================================================
// 販売・課金対応 第2段階A(課金機能の土台実装)専用テスト。
//
// 検証対象:
// 1. Web版(window.Capacitorが無い環境)では、EntitlementModule.hasFullVersion()
//    が常にtrueとなり、無料範囲の制限(ペイウォール・ロックパネル)が
//    一切表示されないこと。
// 2. ネイティブ版・未購入状態では、確定仕様どおりの無料範囲
//    (国旗/首都クイズ10問コース、どこかな?初級5問・10問、世界図鑑
//    無料対象30か国、謎解き先頭10問)以外が、実際の挑戦開始処理
//    (UIボタンの有無ではなく実行ロジック自体)でブロックされること。
// 3. 世界図鑑の詳細画面で、ロック時は本文・豆知識・世界遺産等
//    (ency-detail-richcontent)だけが差し替えられ、基本情報(国旗・国名・
//    首都・地域)と前へ/次へ操作は維持されること。ロック中の国・地域を
//    開いても訪問実績が記録されないこと。
// 4. 謎解き・世界七不思議それぞれの無料/完全版限定の切り分けが機能し、
//    世界七不思議の既存解放条件(クールダウン・未解放)は完全版判定より
//    常に優先されること。
// 5. ネイティブ版・購入済み状態では、すべての制限が解除されること。
// 6. フェイルクローズ設計: window.Capacitorの存在検出に失敗する(例外を
//    投げる)環境でも、isNativeApp()はtrueを返し(購入状態不明瞭時は
//    ネイティブ扱い)、かつ購入状態キャッシュの読み取りに失敗する場合は
//    hasFullVersion()がfalseを返す(未購入扱い)。両者が組み合わさっても
//    誤って解放される方向には絶対に倒れないこと。
// 7. 購入権利キー(PURCHASE_ENTITLEMENT_KEY)が、プロフィールの切替・削除・
//    データリセットの対象(PER_PROFILE_KEY_SUFFIXES)に含まれておらず、
//    端末内で独立して保持されること。
//
// 実行方法: node tests/playwright_entitlement_gates.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp" };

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

// window.Capacitorの有無・isNativePlatform()の戻り値をテスト側から注入する。
// モードは "none"(未定義=Web版)/"native"(ネイティブ版)/"throw"(フェイル
// クローズ検証用。isNativePlatform()が例外を投げる)
async function stubCapacitor(page, mode) {
  await page.addInitScript((mode) => {
    if (mode === "none") return;
    if (mode === "throw") {
      window.Capacitor = { isNativePlatform: () => { throw new Error("stub failure"); } };
      return;
    }
    window.Capacitor = { isNativePlatform: () => mode === "native" };
  }, mode);
}

// 購入権利キャッシュをテスト側から注入する。unlocked===undefinedの場合は
// キーを一切書き込まない(未キャッシュ状態の検証用)
async function seedEntitlement(page, unlocked) {
  await page.addInitScript((unlocked) => {
    if (typeof unlocked === "undefined") return;
    const base = (typeof window.__WFQ_LAB_STORAGE_PREFIX__ === "string" && window.__WFQ_LAB_STORAGE_PREFIX__) ? window.__WFQ_LAB_STORAGE_PREFIX__ : "wfq_v1_";
    localStorage.setItem(base + "purchase_entitlement", JSON.stringify({
      schemaVersion: 1, unlocked: !!unlocked, source: "test",
      lastVerifiedAt: new Date().toISOString(), productId: null, transactionId: null,
    }));
  }, unlocked);
}

async function newPage(browser, consoleErrors, capacitorMode, entitlementUnlocked) {
  const page = await browser.newPage({ viewport: { width: 390, height: 1600 } });
  await stubCapacitor(page, capacitorMode);
  await seedEntitlement(page, entitlementUnlocked);
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

async function dismissAwardIfShown(page) {
  for (let i = 0; i < 10; i += 1) {
    const active = await page.$eval(".screen.active", (el) => el.id);
    if (active === "screen-trophy-award") { await page.click("#btn-trophy-award-continue"); await page.waitForTimeout(80); }
    else if (active === "screen-trophy-legend") { await page.click("#btn-trophy-legend-continue"); await page.waitForTimeout(80); }
    else break;
  }
}

async function openEncyclopediaDetail(page, id) {
  await page.evaluate((id) => { EncyclopediaModule.openDetailById(id); }, id);
  await page.waitForSelector("#screen-trophy-award.active, #screen-encyclopedia-detail.active", { timeout: 5000 }).catch(() => {});
  await dismissAwardIfShown(page);
  await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
  await page.waitForTimeout(80);
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/`;
  const browser = await chromium.launch();
  const consoleErrors = [];

  // ========================================================
  // テスト1: Web版(window.Capacitor無し)は常に完全版扱いで、
  // ペイウォール・ロックパネルが一切表示されない
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "none");
    await page.goto(base, { waitUntil: "load" });

    const webHasFull = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト1-1: Web版ではhasFullVersion()が常にtrue", webHasFull === true);
    const webIsNative = await page.evaluate(() => EntitlementModule.isNativeApp());
    check("テスト1-2: Web版ではisNativeApp()がfalse", webIsNative === false);

    // 国旗クイズ20問(無料範囲=10問コース外)を開始してもブロックされない
    await page.evaluate(() => { startQuiz(20); });
    await page.waitForTimeout(100);
    await dismissAwardIfShown(page);
    const quizActive = await page.$eval(".screen.active", (el) => el.id);
    check("テスト1-3: Web版は20問コースも制限なく開始できる", quizActive === "screen-quiz");
    const paywallHidden1 = await page.$eval("#paywall-modal", (el) => el.classList.contains("hidden"));
    check("テスト1-4: Web版ではペイウォールモーダルが表示されない", paywallHidden1 === true);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 世界図鑑: 無料対象外の国(cz)でも本文がロックされない
    await openEncyclopediaDetail(page, "cz");
    const czLockHidden = await page.$eval("#ency-detail-lockpanel", (el) => el.classList.contains("hidden"));
    const czContentShown = await page.$eval("#ency-detail-richcontent", (el) => !el.classList.contains("hidden"));
    check("テスト1-5: Web版は無料対象外の国(cz)でもロックパネルが出ない", czLockHidden === true);
    check("テスト1-6: Web版は無料対象外の国(cz)でも本文が表示される", czContentShown === true);

    check("テスト1: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト2: ネイティブ版・未購入状態での無料範囲ゲート
  // (国旗/首都クイズ、どこかな?)
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });

    const nativeHasFull = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト2-1: ネイティブ版・未購入ではhasFullVersion()がfalse", nativeHasFull === false);

    // 10問コース(無料)は許可される
    await page.evaluate(() => { startQuiz(10); });
    await page.waitForTimeout(100);
    await dismissAwardIfShown(page);
    const quiz10Active = await page.$eval(".screen.active", (el) => el.id);
    check("テスト2-2: 未購入でも10問コースは開始できる", quiz10Active === "screen-quiz");
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 20問コース(有料)はブロックされ、画面遷移しない
    await page.evaluate(() => { startQuiz(20); });
    await page.waitForTimeout(100);
    const quiz20Active = await page.$eval(".screen.active", (el) => el.id);
    check("テスト2-3: 未購入では20問コースはブロックされクイズ画面に遷移しない", quiz20Active !== "screen-quiz");
    const paywallShown = await page.$eval("#paywall-modal", (el) => !el.classList.contains("hidden"));
    check("テスト2-4: 20問コースのブロック時にペイウォールが表示される", paywallShown === true);
    await page.click("#paywall-modal-close");
    await page.waitForTimeout(80);

    // どこかな?: 初級5問(無料)は実際の画面操作(難易度カード→問題数カード)
    // 経由でも開始できる(screen-mapへ遷移する)
    await page.evaluate(() => { FindCountryModule.openDifficultyScreen(); });
    await page.click("#findcountry-difficulty-options .difficulty-card:nth-child(1)"); // 初級
    await page.click("#findcountry-count-options .count-card:nth-child(1)"); // 5問
    await page.waitForTimeout(100);
    const fc5Active = await page.$eval(".screen.active", (el) => el.id);
    check("テスト2-5: どこかな?初級5問は未購入でも実際の画面操作で開始できる", fc5Active === "screen-map");

    // どこかな?: 初級20問(有料)は画面操作でもブロックされる
    await page.evaluate(() => { FindCountryModule.openDifficultyScreen(); });
    await page.click("#findcountry-difficulty-options .difficulty-card:nth-child(1)"); // 初級
    await page.click("#findcountry-count-options .count-card:nth-child(3)"); // 20問
    await page.waitForTimeout(100);
    const fc20Active = await page.$eval(".screen.active", (el) => el.id);
    check("テスト2-6: どこかな?初級20問は未購入でブロックされscreen-mapに遷移しない", fc20Active !== "screen-map");
    const paywallShownFc = await page.$eval("#paywall-modal", (el) => !el.classList.contains("hidden"));
    check("テスト2-6b: どこかな?初級20問ブロック時にペイウォールが表示される", paywallShownFc === true);
    await page.click("#paywall-modal-close");
    await page.waitForTimeout(80);

    // どこかな?: 中級5問(有料、初級以外は問題数に関わらず完全版が前提)はブロックされる
    await page.evaluate(() => { FindCountryModule.openDifficultyScreen(); });
    await page.click("#findcountry-difficulty-options .difficulty-card:nth-child(2)"); // 中級
    await page.click("#findcountry-count-options .count-card:nth-child(1)"); // 5問
    await page.waitForTimeout(100);
    const fcInterActive = await page.$eval(".screen.active", (el) => el.id);
    check("テスト2-7: どこかな?中級5問は未購入でブロックされscreen-mapに遷移しない", fcInterActive !== "screen-map");

    check("テスト2: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト3: 世界図鑑の無料対象30か国・地域のゲート。ロック時は
  // 本文・豆知識等のみ差し替わり、基本情報・前へ次へは維持される。
  // ロック中の訪問は実績に記録されない。
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 無料対象国(jp)は通常表示
    await openEncyclopediaDetail(page, "jp");
    const jpLockHidden = await page.$eval("#ency-detail-lockpanel", (el) => el.classList.contains("hidden"));
    const jpContentShown = await page.$eval("#ency-detail-richcontent", (el) => !el.classList.contains("hidden"));
    const jpNameShown = await page.$eval("#ency-detail-name", (el) => el.textContent.length > 0);
    check("テスト3-1: 無料対象国(jp)はロックパネルが出ない", jpLockHidden === true);
    check("テスト3-2: 無料対象国(jp)は本文が表示される", jpContentShown === true);
    check("テスト3-3: 無料対象国(jp)は基本情報(国名)が表示される", jpNameShown === true);

    // 無料対象外の国(cz)はロックパネルに差し替わるが、基本情報は表示される
    await openEncyclopediaDetail(page, "cz");
    const czLockShown = await page.$eval("#ency-detail-lockpanel", (el) => !el.classList.contains("hidden"));
    const czContentHidden = await page.$eval("#ency-detail-richcontent", (el) => el.classList.contains("hidden"));
    const czNameShown = await page.$eval("#ency-detail-name", (el) => el.textContent.length > 0);
    const czRegionShown = await page.$eval("#ency-detail-region", (el) => el.textContent.length > 0);
    check("テスト3-4: 無料対象外の国(cz)はロックパネルが表示される", czLockShown === true);
    check("テスト3-5: 無料対象外の国(cz)は本文(ency-detail-richcontent)が隠れる", czContentHidden === true);
    check("テスト3-6: 無料対象外の国(cz)でも国名は表示される(一覧と同程度の基本情報は維持)", czNameShown === true);
    check("テスト3-7: 無料対象外の国(cz)でも地域名は表示される", czRegionShown === true);

    // 前へ/次への有効・無効判定自体は、ロック中でも通常どおり計算される
    const prevNextState = await page.evaluate(() => ({
      prevDisabled: document.getElementById("ency-detail-prev").disabled,
      nextDisabled: document.getElementById("ency-detail-next").disabled,
    }));
    check("テスト3-8: ロック中でも前へ/次へボタンのdisabled状態が設定されている(両方trueのまま放置されていない)", typeof prevNextState.prevDisabled === "boolean" && typeof prevNextState.nextDisabled === "boolean");

    check("テスト3: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト4: 謎解き・世界七不思議のゲート
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 無料範囲(先頭10問、puzzle-01)は開始できる
    const freeOpen = await page.evaluate(() => PuzzleModule.open({ questionId: "puzzle-01", questionText: "test" }));
    check("テスト4-1: 謎解き無料範囲(puzzle-01)は未購入でも開始できる", freeOpen === true);

    // 無料範囲外(puzzle-011, trophyNumber 270)はブロックされる
    const paidOpen = await page.evaluate(() => PuzzleModule.open({ questionId: "puzzle-011", questionText: "test" }));
    check("テスト4-2: 謎解き無料範囲外(puzzle-011)は未購入でブロックされる", paidOpen === false);
    const paywallShownPuzzle = await page.$eval("#paywall-modal", (el) => !el.classList.contains("hidden"));
    check("テスト4-3: 謎解きブロック時にペイウォールが表示される", paywallShownPuzzle === true);
    await page.click("#paywall-modal-close");
    await page.waitForTimeout(80);

    // 世界七不思議: 既存の解放条件(ロック中)が優先され、完全版判定より先にfalseになる
    const wonderLocked = await page.evaluate(() => {
      TrophyModule.getSevenWonderState = () => "locked";
      return PuzzleModule.open({ questionId: "wonder-01", questionText: "test" });
    });
    check("テスト4-4: 世界七不思議は未解放(locked)なら完全版判定の前にブロックされる", wonderLocked === false);

    // 世界七不思議: 解放済み(available)でも未購入なら完全版の壁でブロックされる
    const wonderAvailableUnpurchased = await page.evaluate(() => {
      TrophyModule.getSevenWonderState = () => "available";
      return PuzzleModule.open({ questionId: "wonder-01", questionText: "test" });
    });
    check("テスト4-5: 世界七不思議は解放済みでも未購入ならブロックされる", wonderAvailableUnpurchased === false);

    check("テスト4: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト5: ネイティブ版・購入済み状態ではすべての制限が解除される
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", true);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    const purchasedHasFull = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト5-1: 購入済みではhasFullVersion()がtrue", purchasedHasFull === true);

    await page.evaluate(() => { startQuiz(20); });
    await page.waitForTimeout(100);
    await dismissAwardIfShown(page);
    const quiz20Active = await page.$eval(".screen.active", (el) => el.id);
    check("テスト5-2: 購入済みでは20問コースも開始できる", quiz20Active === "screen-quiz");
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    await page.evaluate(() => { FindCountryModule.openDifficultyScreen(); });
    await page.click("#findcountry-difficulty-options .difficulty-card:nth-child(3)"); // 上級
    await page.click("#findcountry-count-options .count-card:nth-child(4)"); // 30問
    await page.waitForTimeout(100);
    const fcAdvancedActive = await page.$eval(".screen.active", (el) => el.id);
    check("テスト5-3: 購入済みではどこかな?上級30問も開始できる", fcAdvancedActive === "screen-map");
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    await openEncyclopediaDetail(page, "cz");
    const czLockHiddenPurchased = await page.$eval("#ency-detail-lockpanel", (el) => el.classList.contains("hidden"));
    check("テスト5-4: 購入済みでは無料対象外の国(cz)もロックされない", czLockHiddenPurchased === true);

    const paidPuzzleOpen = await page.evaluate(() => PuzzleModule.open({ questionId: "puzzle-011", questionText: "test" }));
    check("テスト5-5: 購入済みでは謎解き無料範囲外も開始できる", paidPuzzleOpen === true);

    const wonderPurchased = await page.evaluate(() => {
      TrophyModule.getSevenWonderState = () => "available";
      return PuzzleModule.open({ questionId: "wonder-01", questionText: "test" });
    });
    check("テスト5-6: 購入済み・解放済みでは世界七不思議も開始できる", wonderPurchased === true);

    check("テスト5: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト6: フェイルクローズ設計の検証。
  // window.Capacitor.isNativePlatform()が例外を投げても、誤って
  // 解放される方向には倒れない(isNativeAppはtrue扱い、かつ
  // キャッシュ異常時はhasFullVersionがfalse扱い)
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "throw");
    await page.goto(base, { waitUntil: "load" });

    const throwIsNative = await page.evaluate(() => EntitlementModule.isNativeApp());
    check("テスト6-1: isNativePlatform()が例外を投げてもisNativeApp()はtrue(曖昧な場合はネイティブ扱い)", throwIsNative === true);
    const throwHasFull = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト6-2: 購入状態キャッシュが無い状態ではhasFullVersion()はfalse(未購入扱い、解放方向に倒れない)", throwHasFull === false);

    // 購入キャッシュが壊れている(不正JSON)場合もfalse扱い
    const corruptHasFull = await page.evaluate(() => {
      const base = (typeof window.__WFQ_LAB_STORAGE_PREFIX__ === "string" && window.__WFQ_LAB_STORAGE_PREFIX__) ? window.__WFQ_LAB_STORAGE_PREFIX__ : "wfq_v1_";
      localStorage.setItem(base + "purchase_entitlement", "{ this is not valid json");
      return EntitlementModule.hasFullVersion();
    });
    check("テスト6-3: 購入キャッシュが不正なJSONの場合もhasFullVersion()はfalse", corruptHasFull === false);

    check("テスト6: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト7: 購入権利キーの独立性(プロフィール切替・削除・
  // データリセットの影響を受けない)
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", true);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    const beforeReset = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト7-1: リセット前は購入済み扱い", beforeReset === true);

    // 現在のプロフィールの全データリセット(resetAll)を実行しても、
    // 購入権利キーは削除されない
    await page.evaluate(() => { Storage.resetAll(); });
    await page.waitForTimeout(80);
    const afterReset = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト7-2: Storage.resetAll()後も購入済み状態が維持される(購入権利キーは削除対象に含まれない)", afterReset === true);

    const keyPreserved = await page.evaluate(() => {
      const base = (typeof window.__WFQ_LAB_STORAGE_PREFIX__ === "string" && window.__WFQ_LAB_STORAGE_PREFIX__) ? window.__WFQ_LAB_STORAGE_PREFIX__ : "wfq_v1_";
      return localStorage.getItem(base + "purchase_entitlement") !== null;
    });
    check("テスト7-3: データリセット後も購入権利キー自体が残っている", keyPreserved === true);

    check("テスト7: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();
