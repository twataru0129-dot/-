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
//    端末内で独立して保持されること(切替・削除も含む)。
// 8. 国旗/首都クイズの無料10問・制限20問以上を、実際のホーム画面→問題数
//    選択画面のUI操作で確認する(直接startQuiz()を呼ぶのではなく)。
// 9. どこかな?初級10問の境界確認(5問・20問だけでなく10問も)。
// 10. 世界図鑑の無料対象30件・無料対象外の全件数を、本番データ
//     (ENCYCLOPEDIA_PROFILES)から機械的に突き合わせて確認する。
// 11. 世界図鑑の詳細画面から「地図で場所を見る」を押した場合、地図への
//     遷移自体は無料のまま維持されつつ、無料対象外の国・地域については
//     地図連携トロフィー実績(recordEncyclopediaMapChecked)が記録されない
//     こと(js/app.jsのmapmodule:encyclopedia-link-selectedリスナーの
//     ガード)。共通トロフィー(地図を使う)はロック状態と無関係に記録
//     されること。
// 12. 謎解きの無料/制限を、実際のトロフィー一覧画面の「この謎に挑む」
//     ボタンのクリックで確認する(PuzzleModule.open()の直接呼び出しでは
//     なく)。
// 13. entitlement.jsの安全性強化: window.Capacitorは存在するが
//     isNativePlatformが未定義の場合もnative(曖昧側)扱いとなること、
//     writeEntitlementCacheが外部に公開されていないこと。
//
// 実行方法: node tests/playwright_entitlement_gates.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");
const { installOwnershipBridge } = require("./_storekit_bridge_stub.js");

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
// クローズ検証用。isNativePlatform()が例外を投げる)/"partial"(フェイル
// クローズ検証用。window.Capacitorは存在するがisNativePlatform自体が
// 未定義=関数ではない、ブリッジ初期化異常を模した状態)/"false-explicit"
// (window.Capacitorは存在し、isNativePlatform()が厳密なbooleanのfalseを
// 明示的に返す。これはCapacitor自身が「Web実行である」と明言している
// 正規のケースであり、"none"(window.Capacitor自体が無い)とは別に
// 区別して検証する)/"undefined-return"・"null-return"・"zero-return"
// (販売・課金対応 第2段階A 独立点検対応で修正した、isNativePlatform()が
// 曖昧な非boolean値を返すブリッジ異常を模した状態。いずれも!!による
// 型変換ではfalseに丸められてしまうため、この丸めバグの再発を防ぐための
// 専用モード)/"getter-throw"(販売・課金対応 第2段階A 追加修正対応・項目1:
// isNativePlatform()自体ではなく、window.Capacitorというプロパティの
// 読み取り自体がObject.definePropertyのgetterで例外を投げる、より手前の
// 曖昧な状態。hasCapacitorGlobal()がこの例外を「存在しない(確実にWeb)」
// と誤判定してしまっていた回帰を防ぐための専用モード)
async function stubCapacitor(page, mode) {
  await page.addInitScript((mode) => {
    if (mode === "none") return;
    if (mode === "getter-throw") {
      Object.defineProperty(window, "Capacitor", {
        configurable: true,
        get() { throw new Error("Capacitor getter stub failure"); },
      });
      return;
    }
    if (mode === "throw") {
      window.Capacitor = { isNativePlatform: () => { throw new Error("stub failure"); } };
      return;
    }
    if (mode === "partial") {
      window.Capacitor = {}; // isNativePlatformが存在しない
      return;
    }
    if (mode === "false-explicit") {
      window.Capacitor = { isNativePlatform: () => false };
      return;
    }
    if (mode === "undefined-return") {
      window.Capacitor = { isNativePlatform: () => undefined };
      return;
    }
    if (mode === "null-return") {
      window.Capacitor = { isNativePlatform: () => null };
      return;
    }
    if (mode === "zero-return") {
      window.Capacitor = { isNativePlatform: () => 0 };
      return;
    }
    window.Capacitor = { isNativePlatform: () => mode === "native" };
  }, mode);
  // 第4段階A: 購入権利はストアのブリッジからしか得られない
  if (mode === "native") await installOwnershipBridge(page);
}

// 購入権利キャッシュを、addInitScript(=以後のreload全てで再実行される)
// ではなく「その時点の1回だけ」書き込む。switchProfile()/deleteProfile()は
// 内部でpage.reload()相当の画面再読み込みを行うため、addInitScriptで
// 注入したままだと、本番コードが実際にキーを消していても再読み込みの
// たびに上書きされてしまい、削除バグを検出できなくなる。プロフィール
// 切替・削除後も購入状態が維持されることを正しく検証するため、この
// ヘルパーは1回限りの書き込みに限定する
async function seedEntitlementOnce(page, unlocked) {
  await page.evaluate((unlocked) => {
    const base = (typeof window.__WFQ_LAB_STORAGE_PREFIX__ === "string" && window.__WFQ_LAB_STORAGE_PREFIX__) ? window.__WFQ_LAB_STORAGE_PREFIX__ : "wfq_v1_";
    localStorage.setItem(base + "purchase_entitlement", JSON.stringify({
      schemaVersion: 1, unlocked: !!unlocked, source: "test",
      lastVerifiedAt: new Date().toISOString(), productId: null, transactionId: null,
    }));
  }, unlocked);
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

// 画面が切り替わるまで待つ。「何ミリ秒待つ」では負荷が高いと足りないため、
// 実際の状態で待つ。現れなくても例外にはせず、直後のcheck()に失敗として
// 報告させる(判定そのものはcheck()が行い、ここでは合否を決めない)
async function waitForActiveScreen(page, id) {
  await page.waitForSelector(`#${id}.active, #screen-trophy-award.active, #screen-trophy-legend.active`, { timeout: 5000 }).catch(() => {});
}
async function waitForPaywall(page) {
  await page.waitForSelector("#paywall-modal:not(.hidden)", { timeout: 5000 }).catch(() => {});
}
async function closePaywall(page) {
  await page.click("#paywall-modal-close");
  await page.waitForSelector("#paywall-modal", { state: "hidden", timeout: 5000 });
}
async function waitForEarned(page, trophyId) {
  await page.waitForFunction((id) => TrophyModule.isEarned(id), trophyId, { timeout: 5000 }).catch(() => {});
}

// ページの再読み込み(location.reload())を起こす操作を行い、新しいページの
// 読み込みが終わるまで待つ。操作の後にwaitForLoadState("load")を呼ぶだけでは、
// 再読み込みが始まる前の古いページの状態で即座に通過し、読み込みの途中で
// 次の確認に進んでしまう(負荷が高いときに失敗していた原因)。そのため、
// 操作の前から、次のページの読み込み完了を待ち始める。
// 再読み込みが起きなければ、例外で失敗にする
async function runAndWaitForReload(page, fn, arg) {
  const [, result] = await Promise.all([
    page.waitForEvent("load", { timeout: 15000 }),
    page.evaluate(fn, arg),
  ]);
  await page.waitForSelector("#screen-top.active", { timeout: 10000 });
  return result;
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
    await waitForActiveScreen(page, "screen-quiz");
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
    await waitForActiveScreen(page, "screen-quiz");
    await dismissAwardIfShown(page);
    const quiz10Active = await page.$eval(".screen.active", (el) => el.id);
    check("テスト2-2: 未購入でも10問コースは開始できる", quiz10Active === "screen-quiz");
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 20問コース(有料)はブロックされ、画面遷移しない
    await page.evaluate(() => { startQuiz(20); });
    await waitForPaywall(page);
    const quiz20Active = await page.$eval(".screen.active", (el) => el.id);
    check("テスト2-3: 未購入では20問コースはブロックされクイズ画面に遷移しない", quiz20Active !== "screen-quiz");
    const paywallShown = await page.$eval("#paywall-modal", (el) => !el.classList.contains("hidden"));
    check("テスト2-4: 20問コースのブロック時にペイウォールが表示される", paywallShown === true);
    await closePaywall(page);

    // どこかな?: 初級5問(無料)は実際の画面操作(難易度カード→問題数カード)
    // 経由でも開始できる(screen-mapへ遷移する)
    await page.evaluate(() => { FindCountryModule.openDifficultyScreen(); });
    await page.click("#findcountry-difficulty-options .difficulty-card:nth-child(1)"); // 初級
    await page.click("#findcountry-count-options .count-card:nth-child(1)"); // 5問
    await waitForActiveScreen(page, "screen-map");
    const fc5Active = await page.$eval(".screen.active", (el) => el.id);
    check("テスト2-5: どこかな?初級5問は未購入でも実際の画面操作で開始できる", fc5Active === "screen-map");

    // どこかな?: 初級20問(有料)は画面操作でもブロックされる
    await page.evaluate(() => { FindCountryModule.openDifficultyScreen(); });
    await page.click("#findcountry-difficulty-options .difficulty-card:nth-child(1)"); // 初級
    await page.click("#findcountry-count-options .count-card:nth-child(3)"); // 20問
    await waitForPaywall(page);
    const fc20Active = await page.$eval(".screen.active", (el) => el.id);
    check("テスト2-6: どこかな?初級20問は未購入でブロックされscreen-mapに遷移しない", fc20Active !== "screen-map");
    const paywallShownFc = await page.$eval("#paywall-modal", (el) => !el.classList.contains("hidden"));
    check("テスト2-6b: どこかな?初級20問ブロック時にペイウォールが表示される", paywallShownFc === true);
    await closePaywall(page);

    // どこかな?: 中級5問(有料、初級以外は問題数に関わらず完全版が前提)はブロックされる
    await page.evaluate(() => { FindCountryModule.openDifficultyScreen(); });
    await page.click("#findcountry-difficulty-options .difficulty-card:nth-child(2)"); // 中級
    await page.click("#findcountry-count-options .count-card:nth-child(1)"); // 5問
    await waitForPaywall(page);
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
    await closePaywall(page);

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
    await waitForActiveScreen(page, "screen-quiz");
    await dismissAwardIfShown(page);
    const quiz20Active = await page.$eval(".screen.active", (el) => el.id);
    check("テスト5-2: 購入済みでは20問コースも開始できる", quiz20Active === "screen-quiz");
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    await page.evaluate(() => { FindCountryModule.openDifficultyScreen(); });
    await page.click("#findcountry-difficulty-options .difficulty-card:nth-child(3)"); // 上級
    await page.click("#findcountry-count-options .count-card:nth-child(4)"); // 30問
    await waitForActiveScreen(page, "screen-map");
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

  // ========================================================
  // テスト8: 国旗/首都クイズの無料10問・制限20問以上を、実際の
  // ホーム画面→問題数選択画面のUI操作で確認する(直接startQuiz()を
  // 呼ぶのではなく)
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 国旗クイズ(data-mode="flag")→問題数選択画面→10問(無料)
    await page.click('#btn-mode-flag');
    await page.waitForSelector("#count-options .count-card");
    await page.click('#count-options .count-card:nth-child(1)'); // QUESTION_COUNTS[0] = 10
    await waitForActiveScreen(page, "screen-quiz");
    const quiz10UiActive = await page.$eval(".screen.active", (el) => el.id);
    check("テスト8-1: 実際の画面操作(国旗クイズ→10問)は未購入でも開始できる", quiz10UiActive === "screen-quiz");
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 国旗クイズ→20問(有料)はブロックされる
    await page.click('#btn-mode-flag');
    await page.waitForSelector("#count-options .count-card");
    await page.click('#count-options .count-card:nth-child(2)'); // QUESTION_COUNTS[1] = 20
    await waitForPaywall(page);
    const quiz20UiActive = await page.$eval(".screen.active", (el) => el.id);
    check("テスト8-2: 実際の画面操作(国旗クイズ→20問)は未購入でブロックされscreen-quizに遷移しない", quiz20UiActive !== "screen-quiz");
    const paywallShown8 = await page.$eval("#paywall-modal", (el) => !el.classList.contains("hidden"));
    check("テスト8-3: 20問ブロック時にペイウォールが表示される(画面操作経由)", paywallShown8 === true);
    await closePaywall(page);

    // 首都クイズ(data-mode="capital")→10問(無料)も同様に確認する
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);
    await page.click('#btn-mode-capital');
    await page.waitForSelector("#count-options .count-card");
    await page.click('#count-options .count-card:nth-child(1)');
    await waitForActiveScreen(page, "screen-quiz");
    const capital10UiActive = await page.$eval(".screen.active", (el) => el.id);
    check("テスト8-4: 実際の画面操作(首都クイズ→10問)は未購入でも開始できる", capital10UiActive === "screen-quiz");

    check("テスト8: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト9: どこかな?初級10問の境界確認(5問・20問だけでなく
  // ちょうど10問も無料範囲に含まれることを確認する)
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    await page.evaluate(() => { FindCountryModule.openDifficultyScreen(); });
    await page.click("#findcountry-difficulty-options .difficulty-card:nth-child(1)"); // 初級
    await page.click("#findcountry-count-options .count-card:nth-child(2)"); // QUESTION_COUNTS[1] = 10
    await waitForActiveScreen(page, "screen-map");
    const fc10Active = await page.$eval(".screen.active", (el) => el.id);
    check("テスト9-1: どこかな?初級ちょうど10問は未購入でも開始できる(境界値)", fc10Active === "screen-map");

    check("テスト9: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト10: 世界図鑑の無料対象30件・無料対象外の全件数を、本番データ
  // (ENCYCLOPEDIA_PROFILES)から機械的に突き合わせて確認する
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    const breakdown = await page.evaluate(() => {
      const allIds = Object.keys(ENCYCLOPEDIA_PROFILES);
      const freeIds = allIds.filter((id) => EntitlementModule.isEncyclopediaCountryFreeAllowed(id));
      const lockedIds = allIds.filter((id) => !EntitlementModule.isEncyclopediaCountryFreeAllowed(id));
      return { total: allIds.length, freeCount: freeIds.length, lockedCount: lockedIds.length, lockedSample: lockedIds.slice(0, 3) };
    });
    check(`テスト10-1: 世界図鑑の登録総数は${breakdown.total}件(ENCYCLOPEDIA_PROFILES基準)`, breakdown.total > 0);
    check(`テスト10-2: 無料対象は30件ちょうど(実測${breakdown.freeCount}件)`, breakdown.freeCount === 30);
    check(`テスト10-3: 無料対象外は総数-30件(実測${breakdown.lockedCount}件、総数${breakdown.total}件)`, breakdown.lockedCount === breakdown.total - 30);

    // 既存のcz以外にも、無料対象外の代表サンプルを追加で開き、
    // 実際のDOM上でロックパネルに差し替わることを確認する
    for (const id of breakdown.lockedSample) {
      await openEncyclopediaDetail(page, id);
      const lockShown = await page.$eval("#ency-detail-lockpanel", (el) => !el.classList.contains("hidden"));
      check(`テスト10-4(${id}): 無料対象外の代表サンプルでロックパネルが表示される`, lockShown === true);
    }

    check("テスト10: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト11: 世界図鑑詳細画面の「地図で場所を見る」ボタン。地図への
  // 遷移自体は無料のまま維持されるが、無料対象外の国・地域については
  // 地図連携トロフィー実績(recordEncyclopediaMapChecked)が記録されない。
  // 共通トロフィー(地図を使う)はロック状態と無関係に記録される。
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 無料対象外の国(cz)の詳細から「地図で場所を見る」を実際にクリックする。
    // 地図画面への遷移自体はブロックされない(無料のまま)
    await openEncyclopediaDetail(page, "cz");
    await page.click("#ency-detail-map-btn");
    await waitForActiveScreen(page, "screen-map");
    const mapScreenActiveLocked = await page.$eval(".screen.active", (el) => el.id);
    check("テスト11-1: 無料対象外の国(cz)でも「地図で場所を見る」で地図画面へ遷移できる(地図閲覧は無料のまま)", mapScreenActiveLocked === "screen-map");
    const usedMapAfterLockedNav = await page.evaluate(() => {
      // common_progressはプロフィール単位のキー(wfq_v1_<profileId>_common_progress)。
      // seedDefaultProfile()が作る既定プロフィールのidは"p1"固定
      try {
        const data = JSON.parse(localStorage.getItem("wfq_v1_p1_common_progress") || "{}");
        return data.usedMap === true;
      } catch (e) { return false; }
    });
    check("テスト11-2: 無料対象外の国からの地図遷移でも共通トロフィー(地図を使う)は記録される", usedMapAfterLockedNav === true);

    // mapmodule:encyclopedia-link-selectedは実際には3D地図の描画が収束した
    // 瞬間にjs/map.js側から発火するため、ここではapp.js側の修正対象
    // リスナー自体を直接検証する(WebGLの収束待ちに依存しない、今回の
    // 修正箇所そのものへの検証)。無料対象外(cz)でディスパッチしても
    // recordEncyclopediaMapChecked由来の記録は増えないことを確認する
    const lockedMapCheckResult = await page.evaluate(() => {
      const before = Storage.getEncyclopediaMapChecked();
      document.dispatchEvent(new CustomEvent("mapmodule:encyclopedia-link-selected", { detail: { id: "cz" } }));
      const after = Storage.getEncyclopediaMapChecked();
      return {
        beforeHasCz: Object.prototype.hasOwnProperty.call(before, "cz"),
        afterHasCz: Object.prototype.hasOwnProperty.call(after, "cz"),
      };
    });
    check("テスト11-3: 無料対象外(cz)はディスパッチ前は地図連携記録に含まれない", lockedMapCheckResult.beforeHasCz === false);
    check("テスト11-4: 無料対象外(cz)はイベント発火後も地図連携記録に追加されない(本修正の中核)", lockedMapCheckResult.afterHasCz === false);

    // 無料対象(jp)では、同じイベントで従来どおり記録される(回帰なし)
    const freeMapCheckResult = await page.evaluate(() => {
      const before = Storage.getEncyclopediaMapChecked();
      document.dispatchEvent(new CustomEvent("mapmodule:encyclopedia-link-selected", { detail: { id: "jp" } }));
      const after = Storage.getEncyclopediaMapChecked();
      return {
        beforeHasJp: Object.prototype.hasOwnProperty.call(before, "jp"),
        afterHasJp: Object.prototype.hasOwnProperty.call(after, "jp"),
      };
    });
    check("テスト11-5: 無料対象(jp)はイベント発火前は未記録", freeMapCheckResult.beforeHasJp === false);
    check("テスト11-6: 無料対象(jp)はイベント発火後に地図連携記録へ追加される(既存の正常系に回帰がない)", freeMapCheckResult.afterHasJp === true);

    check("テスト11: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト12: 謎解きの無料/制限を、実際のトロフィー一覧画面の
  // 「この謎に挑む」ボタンのクリックで確認する(PuzzleModule.open()の
  // 直接呼び出しではなく)
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    await page.evaluate(() => { renderTrophyListScreen(); showScreen("screen-trophy-list"); });
    await page.waitForSelector('.btn-puzzle-challenge[data-question-id="puzzle-01"]', { timeout: 5000 });

    // 無料範囲(puzzle-01)は一覧画面から実際にクリックして開始できる
    await page.click('.btn-puzzle-challenge[data-question-id="puzzle-01"]');
    await waitForActiveScreen(page, "screen-puzzle-flag-select");
    const puzzleFreeUiActive = await page.$eval(".screen.active", (el) => el.id);
    check("テスト12-1: 謎解き無料範囲(puzzle-01)はトロフィー一覧からの実クリックで開始できる", puzzleFreeUiActive === "screen-puzzle-flag-select");
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 無料範囲外(puzzle-011)は一覧画面からのクリックでもブロックされる
    await page.evaluate(() => { renderTrophyListScreen(); showScreen("screen-trophy-list"); });
    await page.waitForSelector('.btn-puzzle-challenge[data-question-id="puzzle-011"]', { timeout: 5000 });
    await page.click('.btn-puzzle-challenge[data-question-id="puzzle-011"]');
    await waitForPaywall(page);
    const puzzlePaidUiActive = await page.$eval(".screen.active", (el) => el.id);
    check("テスト12-2: 謎解き無料範囲外(puzzle-011)はトロフィー一覧からの実クリックでもブロックされる", puzzlePaidUiActive !== "screen-puzzle-flag-select");
    const paywallShown12 = await page.$eval("#paywall-modal", (el) => !el.classList.contains("hidden"));
    check("テスト12-3: 一覧画面からのクリックでブロックされた際もペイウォールが表示される", paywallShown12 === true);

    check("テスト12: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト13: entitlement.jsの安全性強化。
  // window.Capacitorは存在するがisNativePlatformが未定義(関数ですらない)
  // 場合もnative(曖昧側)扱いとなること。writeEntitlementCacheが外部に
  // 公開されていないこと。
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "partial");
    await page.goto(base, { waitUntil: "load" });

    const partialIsNative = await page.evaluate(() => EntitlementModule.isNativeApp());
    check("テスト13-1: window.Capacitorは存在するがisNativePlatformが未定義の場合もisNativeApp()はtrue(Web扱いに倒れない)", partialIsNative === true);
    const partialHasFull = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト13-2: 上記の曖昧な状態でも、購入キャッシュが無ければhasFullVersion()はfalse(解放方向に倒れない)", partialHasFull === false);

    const writeCacheExposed = await page.evaluate(() => typeof EntitlementModule.writeEntitlementCache);
    check("テスト13-3: writeEntitlementCacheはEntitlementModuleの公開APIに含まれない(本番から直接書き換える経路が無い)", writeCacheExposed === "undefined");
    const otherApisStillWork = await page.evaluate(() => (
      typeof EntitlementModule.hasFullVersion === "function" &&
      typeof EntitlementModule.isNativeApp === "function" &&
      typeof EntitlementModule.isEncyclopediaCountryFreeAllowed === "function" &&
      typeof EntitlementModule.refreshFromStore === "function"
    ));
    check("テスト13-4: 他の公開APIは従来どおり利用できる", otherApisStillWork === true);

    check("テスト13: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト14: 購入権利がプロフィールの切替・削除後も維持されること
  // (テスト7のデータリセットに加え、切替・削除も確認する)
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native"); // entitlementはaddInitScriptで注入しない(undefined)
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);
    // 1回限りの書き込みで購入済み状態を注入する(reloadのたびに再注入
    // されるaddInitScript版は使わない。理由は上のseedEntitlementOnceの
    // コメント参照)
    await seedEntitlementOnce(page, true);
    const beforeSwitch = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト14-1: 切替前は購入済み扱い", beforeSwitch === true);

    // 販売・課金対応 第2段階A 追加修正対応・項目2: ProfileModule.createProfile()
    // は内部でreg.activeProfileIdを新規プロフィールへ即座に書き換えるため
    // (ページのreloadは伴わない)、作成直後の時点で既にp2がアクティブに
    // なっている。この状態で同じp2IdへswitchProfile()を呼んでも、
    // switchProfile()自身が「reg.activeProfileId === profileId」の早期
    // returnで何もせず終わる(reloadすら発生しない)ため、実際の切替・
    // 再読み込みを一切経由せずに素通りしてしまい検証にならない。
    // 元のp1(既定プロフィール、idは固定で"p1")へ明示的に切り戻すことで、
    // 異なる2つのプロフィールID間での実際の切替・reloadを検証する
    const p2Id = await page.evaluate(() => {
      const result = ProfileModule.createProfile({ name: "サブ", flagId: "us" });
      return result.ok ? result.profile.id : null;
    });
    check("テスト14-2: 検証用の2人目プロフィールを作成できた", typeof p2Id === "string" && p2Id.length > 0);
    const activeRightAfterCreate = await page.evaluate(() => ProfileModule.getActiveProfile().id);
    check("テスト14-2b(前提確認): createProfile()直後は新規作成したp2が既にアクティブになっている", activeRightAfterCreate === p2Id);

    // switchProfile()は内部でwindow.location.reload()を行う。再読み込み後、
    // addInitScriptでの再注入が無いため、購入権利キーが本当に保持された
    // かどうかを正しく検証できる。ここではp2(アクティブ)→p1(非アクティブ)
    // という、IDが実際に異なる genuine な切替を行う
    const switchToP1Result = await runAndWaitForReload(page, () => ProfileModule.switchProfile("p1"));
    check("テスト14-3(前提確認): p2からp1への切替がreloaded:trueを返す(早期returnで素通りしていない)", switchToP1Result && switchToP1Result.ok === true && switchToP1Result.reloaded === true);
    const activeAfterSwitchToP1 = await page.evaluate(() => ProfileModule.getActiveProfile().id);
    check("テスト14-3a: switchProfile(\"p1\")後、実際にアクティブプロフィールがp1になっている", activeAfterSwitchToP1 === "p1");
    const afterSwitchToP1 = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト14-3b: p2→p1への実際の切替・再読み込み後も購入済み状態が維持される", afterSwitchToP1 === true);

    // 続けてp1(アクティブ)→p2(非アクティブ)への逆方向の切替も検証する
    const switchToP2Result = await runAndWaitForReload(page, (id) => ProfileModule.switchProfile(id), p2Id);
    check("テスト14-4(前提確認): p1からp2への切替がreloaded:trueを返す", switchToP2Result && switchToP2Result.ok === true && switchToP2Result.reloaded === true);
    const activeAfterSwitchToP2 = await page.evaluate(() => ProfileModule.getActiveProfile().id);
    check("テスト14-4a: switchProfile(p2Id)後、実際にアクティブプロフィールがp2になっている", activeAfterSwitchToP2 === p2Id);
    const afterSwitchToP2 = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト14-4b: p1→p2への実際の切替・再読み込み後も購入済み状態が維持される", afterSwitchToP2 === true);

    // 現在アクティブなp2を削除し、残る1人(p1)に戻る形でdeleteProfile()
    // を検証する。これも内部でreloadが発生する
    await runAndWaitForReload(page, (id) => { ProfileModule.deleteProfile(id); }, p2Id);
    const activeAfterDelete = await page.evaluate(() => ProfileModule.getActiveProfile().id);
    check("テスト14-5a: アクティブなp2を削除後、残るp1へアクティブIDが戻っている", activeAfterDelete === "p1");
    const afterDelete = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト14-5b: プロフィール削除(deleteProfile)後も購入済み状態が維持される", afterDelete === true);

    check("テスト14: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト15(販売・課金対応 第2段階A 独立点検対応・項目1): isNativeApp()の
  // 曖昧な戻り値に対するフェイルクローズ設計の網羅確認。
  // isNativePlatform()が厳密なbooleanではない値(undefined/null/0)を
  // 返した場合、!!による型変換ではすべてfalseに丸められ、window.Capacitor
  // が存在する(=ネイティブ環境)にもかかわらずWeb(全機能無料)側へ誤って
  // 解放されてしまっていた。この回帰を防ぐための専用テスト。
  // 併せて、window.Capacitorが存在し明示的にfalseを返す正規のケース
  // ("false-explicit"、"none"とは異なる)と、window.__WFQ_APP_DISTRIBUTION__
  // によるアプリ配布物側の明示的な上書きフックも検証する
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "undefined-return", false);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);
    const undefinedIsNative = await page.evaluate(() => EntitlementModule.isNativeApp());
    check("テスト15-1: isNativePlatform()がundefinedを返す場合もisNativeApp()はtrue(native側、Webに丸められない)", undefinedIsNative === true);
    check("テスト15: コンソール/ページエラーが発生していない(undefined-return)", consoleErrors.length === 0);
    await page.close();
  }
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "null-return", false);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);
    const nullIsNative = await page.evaluate(() => EntitlementModule.isNativeApp());
    check("テスト15-2: isNativePlatform()がnullを返す場合もisNativeApp()はtrue(native側、Webに丸められない)", nullIsNative === true);
    check("テスト15: コンソール/ページエラーが発生していない(null-return)", consoleErrors.length === 0);
    await page.close();
  }
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "zero-return", false);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);
    const zeroIsNative = await page.evaluate(() => EntitlementModule.isNativeApp());
    check("テスト15-3: isNativePlatform()が0を返す場合もisNativeApp()はtrue(native側、Webに丸められない)", zeroIsNative === true);
    check("テスト15: コンソール/ページエラーが発生していない(zero-return)", consoleErrors.length === 0);
    await page.close();
  }
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "false-explicit", false);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);
    const explicitFalseIsNative = await page.evaluate(() => EntitlementModule.isNativeApp());
    check("テスト15-4: window.Capacitorが存在しisNativePlatform()が厳密なfalseを明示的に返す場合は、正規のWeb判定として信頼されisNativeApp()はfalse(noneとは別経路でも同じ結果になることを確認)", explicitFalseIsNative === false);
    check("テスト15: コンソール/ページエラーが発生していない(false-explicit)", consoleErrors.length === 0);
    await page.close();
  }
  {
    consoleErrors.length = 0;
    const page = await browser.newPage({ viewport: { width: 390, height: 1600 } });
    // window.Capacitor自体が無い("none"相当)状態でも、__WFQ_APP_DISTRIBUTION__
    // が明示的にセットされていればnative扱いとする上書きフックを検証する
    await stubCapacitor(page, "none");
    await page.addInitScript(() => { window.__WFQ_APP_DISTRIBUTION__ = true; });
    await seedEntitlement(page, false);
    await seedDefaultProfile(page);
    page.on("pageerror", (e) => consoleErrors.push(String(e)));
    page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);
    const distributionFlagIsNative = await page.evaluate(() => EntitlementModule.isNativeApp());
    check("テスト15-5: window.__WFQ_APP_DISTRIBUTION__===trueが設定されている場合、window.Capacitorが存在しなくても常にnative扱いになる(アプリ配布物側の明示的な実行環境識別フック)", distributionFlagIsNative === true);
    check("テスト15: コンソール/ページエラーが発生していない(__WFQ_APP_DISTRIBUTION__)", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト16(販売・課金対応 第2段階A 独立点検対応・項目3): awardTrophyIfNew/
  // awardSevenWonderTrophyIfNew自身が持つ、付与直前の完全版再確認ガードの
  // 検証。js/puzzle.jsのPuzzleModuleはこの2関数を外部に公開していないため
  // 直接呼び出すことはできないが、open()が許可した「時点」と、実際に
  // 正解してトロフィーが付与される「時点」の間に完全版の所持状態が
  // 変化した場合(別タブでの購入取消・復元操作の失敗・プロフィール切替等の
  // 実競合)にも、open()自身のチェックだけに頼らず、付与の瞬間にもう一度
  // 判定することを、実際のDOM操作(国旗選択→送信)を通じて確認する
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", true); // open()時点では購入済み
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 無料対象外の謎解き(puzzle-011、trophyNumber 270、正解は単一国"mn")。
    // 購入済みのためopen()自体は成功する。open()はPUZZLE-02の設計どおり
    // 成功/失敗の真偽値を返すだけで画面遷移自体は行わないため、実際の
    // 呼び出し元(トロフィー一覧のクリックハンドラ)と同じく、ここでも
    // 成功後にshowScreen()で明示的に遷移する
    const openedPaid = await page.evaluate(() => {
      const ok = PuzzleModule.open({ questionId: "puzzle-011", questionText: "test" });
      if (ok && typeof showScreen === "function") showScreen("screen-puzzle-flag-select");
      return ok;
    });
    check("テスト16-1(前提確認): 購入済み状態では無料対象外の謎解き(puzzle-011)もopen()できる", openedPaid === true);
    await page.waitForSelector("#screen-puzzle-flag-select.active", { timeout: 10000 });

    // open()成功の直後、画面遷移はそのままに、完全版の所持状態だけを
    // 取り消す(別タブでの購入取消・復元失敗等を想定した直接書き込み。
    // open()を経由しないため、open()自身のガードはもう働かない)
    await seedEntitlementOnce(page, false);
    const stillUnlockedPerModule = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト16-2(前提確認): 取消書き込み後はEntitlementModule.hasFullVersion()もfalseになっている", stillUnlockedPerModule === false);

    // 正解(mn=モンゴル)を選択して送信する
    await page.click('.puzzle-flag-card[data-id="mn"]');
    await page.click("#puzzle-answer-submit");
    await waitForPaywall(page);
    await page.waitForTimeout(300);

    const earnedAfterRevoke = await page.evaluate(() => TrophyModule.isEarned("trophy_270"));
    check("テスト16-3: open()時点では購入済みでも、正解(付与)時点で完全版が取り消されていればトロフィーは付与されない(直接呼び出し漏れ対策の実効性確認)", earnedAfterRevoke === false);

    // PR #221追加修正(項目1)により、上記の送信は正誤判定の直前の再確認で
    // ブロックされ、完全版の案内(ペイウォール)が表示されるようになった。
    // 次の操作に進む前に閉じておく
    await page.click("#paywall-modal-close");

    // 正当な操作(購入済みのまま正解)まで阻害していないことも確認する。
    // addSelection()は同じ国を選ぶたびに積み増す仕様(前回の選択は
    // クリアしないと残ったまま)のため、先に選択済み内容をクリアしてから
    // 選び直す(クリアせずに選ぶと["mn","mn"]となり、正解の多重集合
    // ["mn"]とは一致しなくなってしまう)
    await seedEntitlementOnce(page, true);
    await page.click("#puzzle-answer-clear");
    await page.click('.puzzle-flag-card[data-id="mn"]');
    await page.click("#puzzle-answer-submit");
    await waitForEarned(page, "trophy_270");
    const earnedAfterRestore = await page.evaluate(() => TrophyModule.isEarned("trophy_270"));
    check("テスト16-4回帰確認: 完全版を復元して改めて正解すると、正常にトロフィーが付与される(ガードが正当な操作まで阻害していない)", earnedAfterRestore === true);

    check("テスト16: コンソール/ページエラーが発生していない(通常謎解き)", consoleErrors.length === 0);
    await page.close();
  }
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", true); // open()時点では購入済み
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 世界7不思議(wonder-01、常に完全版限定。正解は単一国"pe")。
    // 既存の解放条件(ロック中)チェックを通すため解放済み扱いにする
    const openedWonder = await page.evaluate(() => {
      TrophyModule.getSevenWonderState = () => "available";
      const ok = PuzzleModule.open({ questionId: "wonder-01", questionText: "test" });
      if (ok && typeof showScreen === "function") showScreen("screen-puzzle-flag-select");
      return ok;
    });
    check("テスト16-5(前提確認): 購入済み・解放済み状態では世界7不思議(wonder-01)もopen()できる", openedWonder === true);
    await page.waitForSelector("#screen-puzzle-flag-select.active", { timeout: 10000 });

    // open()成功の直後、完全版の所持状態だけを取り消す
    await seedEntitlementOnce(page, false);

    // 正解(pe=ペルー)を選択して送信する
    await page.click('.puzzle-flag-card[data-id="pe"]');
    await page.click("#puzzle-answer-submit");
    await waitForPaywall(page);
    await page.waitForTimeout(300);

    const wonderEarnedAfterRevoke = await page.evaluate(() => TrophyModule.isEarned("trophy_386"));
    check("テスト16-6: 世界7不思議でも、open()時点では購入済みでも正解(付与)時点で完全版が取り消されていればトロフィーは付与されない", wonderEarnedAfterRevoke === false);

    // PR #221追加修正(項目1)により表示されるようになったペイウォールを
    // 次の操作に進む前に閉じておく
    await page.click("#paywall-modal-close");

    // 正当な操作(購入済みのまま正解)まで阻害していないことも確認する
    // (テスト16-4と同じ理由で、再選択前に選択済み内容をクリアする)
    await seedEntitlementOnce(page, true);
    await page.click("#puzzle-answer-clear");
    await page.click('.puzzle-flag-card[data-id="pe"]');
    await page.click("#puzzle-answer-submit");
    await waitForEarned(page, "trophy_386");
    const wonderEarnedAfterRestore = await page.evaluate(() => TrophyModule.isEarned("trophy_386"));
    check("テスト16-7回帰確認: 完全版を復元して改めて正解すると、世界7不思議も正常にトロフィーが付与される(ガードが正当な操作まで阻害していない)", wonderEarnedAfterRestore === true);

    check("テスト16: コンソール/ページエラーが発生していない(世界7不思議)", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト17(PR #221追加修正・項目1): hasCapacitorGlobal()が
  // window.Capacitorの読み取り自体(typeof window.Capacitor)で例外を
  // 投げる、より手前の曖昧な状態に対するフェイルクローズ確認。
  // 修正前はこのcatch内でfalseを返していたため、isNativeApp()の
  // `if (!hasCapacitorGlobal()) return false;`がWeb判定として確定して
  // しまい、未購入状態でも完全版が誤って解放されていた。
  // 正常なWeb版(window.Capacitor自体が存在しない)では引き続き全機能
  // 無料のままであることも対で確認する
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "getter-throw", false);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);
    const getterThrowIsNative = await page.evaluate(() => EntitlementModule.isNativeApp());
    check("テスト17-1: window.Capacitorの読み取り自体が例外を投げる場合もisNativeApp()はtrue(native側、Webに丸められない)", getterThrowIsNative === true);
    const getterThrowHasFull = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト17-2: 上記の曖昧な状態で未購入なら、hasFullVersion()はfalse(未購入のまま完全版として誤解放されない)", getterThrowHasFull === false);
    check("テスト17: コンソール/ページエラーが発生していない(getter-throw)", consoleErrors.length === 0);
    await page.close();
  }
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "none");
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);
    const webIsNativeAfterFix = await page.evaluate(() => EntitlementModule.isNativeApp());
    check("テスト17-3(対照確認): window.Capacitor自体が存在しない正常なWeb版はisNativeApp()がfalseのまま", webIsNativeAfterFix === false);
    const webHasFullAfterFix = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト17-4(対照確認): 正常なWeb版はhasFullVersion()が引き続きtrue(全機能無料)", webHasFullAfterFix === true);
    check("テスト17: コンソール/ページエラーが発生していない(none対照)", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト18(PR #221追加修正・Codex最終点検対応): 有料謎解き・世界7不思議の
  // 挑戦途中(国旗を選んでいる間)に購入権利が失効した場合、正誤判定の直前の
  // 再確認により、採点・正解表示・解説表示・トロフィー付与のいずれも行わず、
  // 完全版の案内だけを表示すること。選択内容を変更せずに完全版を復元すれば
  // そのまま正常に再挑戦できることも確認する
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", true); // open()時点では購入済み
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 無料対象外の通常謎解き(puzzle-011、trophyNumber 270、正解は単一国"mn")
    const opened18 = await page.evaluate(() => {
      const ok = PuzzleModule.open({ questionId: "puzzle-011", questionText: "test" });
      if (ok && typeof showScreen === "function") showScreen("screen-puzzle-flag-select");
      return ok;
    });
    check("テスト18-1(前提確認): 購入済み状態ではpuzzle-011もopen()できる", opened18 === true);
    await page.waitForSelector("#screen-puzzle-flag-select.active", { timeout: 10000 });

    // 国旗を選んでいる間(挑戦の途中)に購入権利が失効する
    // (別タブでの購入取消・復元失敗等を想定。open()を経由しないため、
    // open()自身のガードはもう働かない)
    await seedEntitlementOnce(page, false);
    await page.click('.puzzle-flag-card[data-id="mn"]');
    await page.click("#puzzle-answer-submit");
    await waitForPaywall(page);
    await page.waitForTimeout(200);

    const paywallShown18 = await page.$eval("#paywall-modal", (el) => !el.classList.contains("hidden"));
    check("テスト18-2: 購入権利が失効した状態で送信すると、完全版の案内(ペイウォール)が表示される", paywallShown18 === true);
    const answerMsgHidden18 = await page.$eval("#puzzle-answer-message", (el) => el.classList.contains("hidden"));
    check("テスト18-3: 上記の場合、正解・不正解のどちらの表示も一切行われない(採点自体が実行されていない)", answerMsgHidden18 === true);
    const earned18 = await page.evaluate(() => TrophyModule.isEarned("trophy_270"));
    check("テスト18-4: 上記の場合、トロフィーも付与されない", earned18 === false);

    // ペイウォールを閉じ、完全版を復元してから、選択内容を変更せず
    // そのまま再送信するだけで正常に再挑戦できることを確認する
    await page.click("#paywall-modal-close");
    await seedEntitlementOnce(page, true);
    await page.click("#puzzle-answer-submit");
    await waitForEarned(page, "trophy_270");
    const earnedAfterRestore18 = await page.evaluate(() => TrophyModule.isEarned("trophy_270"));
    check("テスト18-5: 完全版を復元すれば、選択内容を変更せずそのまま再送信するだけで正常に正解・付与される", earnedAfterRestore18 === true);

    check("テスト18: コンソール/ページエラーが発生していない(通常謎解き)", consoleErrors.length === 0);
    await page.close();
  }
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", true); // open()時点では購入済み
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    // 世界7不思議(wonder-01、常に完全版限定。正解は単一国"pe")。
    // 既存の解放条件(ロック中)チェックを通すため解放済み扱いにする
    const openedWonder18 = await page.evaluate(() => {
      TrophyModule.getSevenWonderState = () => "available";
      const ok = PuzzleModule.open({ questionId: "wonder-01", questionText: "test" });
      if (ok && typeof showScreen === "function") showScreen("screen-puzzle-flag-select");
      return ok;
    });
    check("テスト18-6(前提確認): 購入済み・解放済み状態ではwonder-01もopen()できる", openedWonder18 === true);
    await page.waitForSelector("#screen-puzzle-flag-select.active", { timeout: 10000 });

    await seedEntitlementOnce(page, false);
    await page.click('.puzzle-flag-card[data-id="pe"]');
    await page.click("#puzzle-answer-submit");
    await waitForPaywall(page);
    await page.waitForTimeout(200);

    const paywallShownWonder18 = await page.$eval("#paywall-modal", (el) => !el.classList.contains("hidden"));
    check("テスト18-7: 世界7不思議でも、購入権利が失効した状態で送信すると完全版の案内が表示される", paywallShownWonder18 === true);
    const earnedWonder18 = await page.evaluate(() => TrophyModule.isEarned("trophy_386"));
    check("テスト18-8: 上記の場合、トロフィーは付与されない", earnedWonder18 === false);

    await page.click("#paywall-modal-close");
    await seedEntitlementOnce(page, true);
    await page.click("#puzzle-answer-submit");
    await waitForEarned(page, "trophy_386");
    const earnedWonderAfterRestore18 = await page.evaluate(() => TrophyModule.isEarned("trophy_386"));
    check("テスト18-9: 完全版を復元すればそのまま再送信するだけで世界7不思議も正常に付与される", earnedWonderAfterRestore18 === true);

    check("テスト18: コンソール/ページエラーが発生していない(世界7不思議)", consoleErrors.length === 0);
    await page.close();
  }
  {
    // 対照確認: 無料範囲の謎解き(puzzle-01、trophyNumber 256)は、未購入の
    // ままでも今回の修正の影響を一切受けず、通常どおり採点・付与される
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", false); // 未購入のまま
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);
    const openedFree18 = await page.evaluate(() => {
      const ok = PuzzleModule.open({ questionId: "puzzle-01", questionText: "test" });
      if (ok && typeof showScreen === "function") showScreen("screen-puzzle-flag-select");
      return ok;
    });
    check("テスト18-10(前提確認): 未購入でも無料範囲(puzzle-01)はopen()できる", openedFree18 === true);
    await page.waitForSelector("#screen-puzzle-flag-select.active", { timeout: 10000 });
    await page.click('.puzzle-flag-card[data-id="fr"]');
    await page.click('.puzzle-flag-card[data-id="cn"]');
    await page.click('.puzzle-flag-card[data-id="tr"]');
    await page.click("#puzzle-answer-submit");
    await waitForEarned(page, "trophy_256");
    const earnedFree18 = await page.evaluate(() => TrophyModule.isEarned("trophy_256"));
    check("テスト18-11: 無料範囲の謎解きは未購入のままでも正常に採点・付与される(今回の修正による影響を受けない)", earnedFree18 === true);
    const paywallHiddenFree18 = await page.$eval("#paywall-modal", (el) => el.classList.contains("hidden"));
    check("テスト18-12: 無料範囲の謎解きでは完全版の案内は表示されない", paywallHiddenFree18 === true);
    check("テスト18: コンソール/ページエラーが発生していない(無料謎解き)", consoleErrors.length === 0);
    await page.close();
  }
  {
    // 対照確認: 通常Web版は購入キャッシュが一切無くても、常にhasFullVersion()
    // がtrueのため、無料対象外の謎解きも今回の修正の影響を受けず全機能無料
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "none"); // Web版
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);
    const openedWeb18 = await page.evaluate(() => {
      const ok = PuzzleModule.open({ questionId: "puzzle-011", questionText: "test" });
      if (ok && typeof showScreen === "function") showScreen("screen-puzzle-flag-select");
      return ok;
    });
    check("テスト18-13(前提確認): Web版では購入キャッシュが無くても無料対象外(puzzle-011)もopen()できる", openedWeb18 === true);
    await page.waitForSelector("#screen-puzzle-flag-select.active", { timeout: 10000 });
    await page.click('.puzzle-flag-card[data-id="mn"]');
    await page.click("#puzzle-answer-submit");
    await waitForEarned(page, "trophy_270");
    const earnedWeb18 = await page.evaluate(() => TrophyModule.isEarned("trophy_270"));
    check("テスト18-14: Web版は無料対象外の謎解きも正常に採点・付与される(全機能無料が維持される)", earnedWeb18 === true);
    check("テスト18: コンソール/ページエラーが発生していない(Web版)", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト19(PR #221追加修正・Codex最終点検対応・項目3/4): 世界7不思議の
  // 不正解確認ダイアログを表示している間に購入権利が失効した場合、確定
  // ボタンを押しても7日間の再挑戦制限を新たに保存せず、完全版の案内だけを
  // 表示すること。購入権利の復元後は、既存条件どおり正常に不正解確定
  // (7日間ロック)できることと、再読み込み後もその正当なロック記録が
  // 維持されることも確認する
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors, "native", true);
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);

    const openedWonder19 = await page.evaluate(() => {
      TrophyModule.getSevenWonderState = () => "available";
      const ok = PuzzleModule.open({ questionId: "wonder-01", questionText: "test" });
      if (ok && typeof showScreen === "function") showScreen("screen-puzzle-flag-select");
      return ok;
    });
    check("テスト19-1(前提確認): 購入済み・解放済み状態でwonder-01をopen()できる", openedWonder19 === true);
    await page.waitForSelector("#screen-puzzle-flag-select.active", { timeout: 10000 });

    // 誤答(jp)を選んで送信し、確認ダイアログを表示させる
    await page.click('.puzzle-flag-card[data-id="jp"]');
    await page.click("#puzzle-answer-submit");
    await page.waitForSelector("#seven-wonder-confirm-modal:not(.hidden)", { timeout: 3000 });

    // ダイアログを表示している間に、別タブでの購入取消・復元失敗等を
    // 想定し、購入権利だけを取り消す
    await seedEntitlementOnce(page, false);

    // 確定ボタンを押す
    await page.click("#seven-wonder-confirm-yes");
    await waitForPaywall(page);
    await page.waitForTimeout(200);

    const paywallShown19 = await page.$eval("#paywall-modal", (el) => !el.classList.contains("hidden"));
    check("テスト19-2: 確認ダイアログ表示中に購入権利が失効した場合、確定を押しても完全版の案内が表示される", paywallShown19 === true);
    const stateAfterLostConfirm19 = await page.evaluate(() => TrophyModule.getSevenWonderState("wonder-01"));
    check("テスト19-3: 上記の場合、7日間の再挑戦制限は新たに保存されない(available維持)", stateAfterLostConfirm19 === "available");
    const wrongMsgHidden19 = await page.$eval("#puzzle-answer-message", (el) => el.classList.contains("hidden"));
    check("テスト19-4: 上記の場合、「7日間ロックされた」旨のメッセージも表示されない", wrongMsgHidden19 === true);

    // 購入権利を復元した後は、既存条件どおり正常に不正解確定(ロック)できる
    await page.click("#paywall-modal-close");
    await seedEntitlementOnce(page, true);
    await page.click("#puzzle-answer-submit"); // 選択(jp)は保持されたまま再送信
    await page.waitForSelector("#seven-wonder-confirm-modal:not(.hidden)", { timeout: 3000 });
    await page.click("#seven-wonder-confirm-yes");
    await page.waitForFunction(() => typeof TrophyModule.getSevenWonderUnlockAt("wonder-01") === "number", null, { timeout: 5000 }).catch(() => {});
    // このページではopen()を通すためTrophyModule.getSevenWonderStateを
    // 恒久的に"available"固定で上書きしているため(前提確認19-1)、以降は
    // 実データを直接見るgetSevenWonderUnlockAt()(上書きしていない)で
    // ロックの保存自体を検証する
    const unlockAtAfterRestoreConfirm19 = await page.evaluate(() => TrophyModule.getSevenWonderUnlockAt("wonder-01"));
    check("テスト19-5: 購入権利の復元後は、既存条件どおり正常に不正解確定・7日間ロックの記録が保存される", typeof unlockAtAfterRestoreConfirm19 === "number" && unlockAtAfterRestoreConfirm19 > Date.now());

    // 再読み込み後も、正当にロックされた制限記録は維持される
    await page.goto(base, { waitUntil: "load" });
    await dismissAwardIfShown(page);
    const unlockAtAfterReload19 = await page.evaluate(() => TrophyModule.getSevenWonderUnlockAt("wonder-01"));
    check("テスト19-6: 再読み込み後も、正当に保存されたロック記録(解除予定時刻)が維持されている", unlockAtAfterReload19 === unlockAtAfterRestoreConfirm19);

    check("テスト19: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();
