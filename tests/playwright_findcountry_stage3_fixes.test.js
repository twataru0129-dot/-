// ==========================================================
// 販売前総合品質点検 第3段階で発見した3件の最小修正の専用テスト。
// 対象: js/findcountry.js
//
// MAP-01(必須): 結果画面からのランキングが別の問題数を開く
//   btn-findcountry-result-rankingがquizState.sequence.length(実際の
//   出題回数。パス・時間切れのたびに追加出題するため目標問題数と一致する
//   とは限らない)を渡していたため、早期終了・パス後の完走で、保存先の
//   コース(targetCorrectCount基準)と異なる問題数のランキング画面が開き、
//   かつ存在しないタブ数のため全タブが非選択になっていた。
//
// MAP-02(推奨): 終了確認ダイアログを開いている間、タイマーが止まらない
//   handleQuizBackClick/applyTimerPauseStateが終了確認中の状態を
//   考慮していなかったため、終了を迷っている間も制限時間が消費され
//   続けていた。
//
// MAP-03(必須): WebGL非対応案内から戻ってもクイズの状態が残る
//   findcountry.jsのMapModule.open()呼び出しにonBackを渡していなかった
//   ため、WebGL非対応時の「トップへ戻る」(js/map.jsの共通handleBackClick)
//   が既定動作(そのままscreen-topへ)を取り、クイズ専用の後始末
//   (leaveFindCountryMapMode、タイマー・ピン強制表示・タップコールバック・
//   findcountry-modeクラス等)を経由しないまま画面が残留していた。
//
// 実行方法: node tests/playwright_findcountry_stage3_fixes.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".geojson": "application/json" };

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

async function newPage(browser, consoleErrors) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  page.on("dialog", (d) => d.dismiss().catch(() => {}));
  return page;
}

async function openDifficulty(page, base) {
  await page.goto(base, { waitUntil: "load" });
  await page.click("#btn-mode-findcountry");
  await page.waitForSelector("#screen-findcountry-difficulty.active");
}

// difficultyIndex: 0=初級 1=中級 2=上級 3=PRO(DIFFICULTIES配列の順序どおり)
async function startCourse(page, difficultyIndex, questionCount) {
  const cards = await page.$$("#findcountry-difficulty-options .difficulty-card");
  await cards[difficultyIndex].click();
  if (questionCount === null) {
    await page.waitForSelector("#screen-map.findcountry-mode", { timeout: 15000 });
    return;
  }
  await page.waitForSelector("#screen-findcountry-count.active");
  const countIndex = [5, 10, 20, 30].indexOf(questionCount);
  const countCards = await page.$$("#findcountry-count-options .count-card");
  await countCards[countIndex].click();
  await page.waitForSelector("#screen-map.findcountry-mode", { timeout: 15000 });
}

async function waitGlobeReady(page) {
  await page.waitForSelector("#map-globe-container canvas", { timeout: 15000 });
  await page.waitForTimeout(400);
}

async function tapCorrect(page) {
  return page.evaluate(() => {
    const id = FindCountryModule.getCurrentCountryId();
    FindCountryModule.simulateTapForTest(id);
    return id;
  });
}

async function tapWrong(page) {
  return page.evaluate(() => {
    const correctId = FindCountryModule.getCurrentCountryId();
    const wrongId = correctId === "jp" ? "fr" : "jp";
    FindCountryModule.simulateTapForTest(wrongId);
    return wrongId;
  });
}

async function clickNext(page) {
  await page.click("#findcountry-quiz-next");
  await page.waitForTimeout(150);
}

async function proceedPastNameEntryIfShown(page) {
  const nameEntryActive = await page.$(".screen.active#screen-findcountry-rankin");
  if (nameEntryActive) {
    await page.click("#findcountry-rankin-continue");
    await page.waitForTimeout(200);
  }
}

async function drainTrophyAwardScreens(page, maxIterations) {
  for (let i = 0; i < (maxIterations || 30); i++) {
    const active = await page.$(".screen.active#screen-trophy-award");
    if (!active) return;
    await page.click("#btn-trophy-award-continue");
    await page.waitForTimeout(150);
  }
}

async function answerCorrectAndAdvance(page) {
  await tapCorrect(page);
  await page.waitForTimeout(150);
  await drainTrophyAwardScreens(page);
  await clickNext(page);
  await proceedPastNameEntryIfShown(page);
  await drainTrophyAwardScreens(page);
}

async function passAndAdvance(page) {
  await page.click("#findcountry-quiz-pass");
  await page.waitForTimeout(150);
  await drainTrophyAwardScreens(page);
  await clickNext(page);
  await proceedPastNameEntryIfShown(page);
  await drainTrophyAwardScreens(page);
}

// 既存のplaywright_findcountry_gameplay_integration.test.jsのテストCと同じ
// 手順: 「結果を見る」クリック後はTOP5入賞なら先に名前入力画面(rankin)、
// トロフィー獲得通知(trophy-award)のいずれか(または両方、どちらが先かは
// プレイ内容によって変わる)を経由してから結果画面に到達する。結果画面を
// いきなり待つのではなく、まず経由しうる画面を順に捌いてから待つ
async function finishToResult(page) {
  await page.waitForTimeout(200);
  await proceedPastNameEntryIfShown(page);
  await drainTrophyAwardScreens(page);
  await page.waitForSelector("#screen-findcountry-result.active, #screen-trophy-award.active, #screen-findcountry-rankin.active", { timeout: 10000 });
  await proceedPastNameEntryIfShown(page);
  await drainTrophyAwardScreens(page);
  await page.waitForSelector("#screen-findcountry-result.active", { timeout: 10000 });
}

(async () => {
  const consoleErrors = [];
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // MAP-01 テスト1: 初級5問をパス1回+5正解(計6回答)で完走した場合、
  // ランキングは「5問」(保存先のコース)が開くこと。修正前はパスを
  // 挟むとsequence.length(6)を渡し、「6問」というタブが存在しない
  // 問題数・ラベルで開いていた
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await openDifficulty(page, base);
    await startCourse(page, 0, 5); // 初級・5問
    await waitGlobeReady(page);

    await passAndAdvance(page); // 1回パス(sequence+1、correctCountは増えない)
    for (let i = 0; i < 5; i++) await answerCorrectAndAdvance(page); // 5正解でクリア
    await finishToResult(page);

    await page.click("#btn-findcountry-result-ranking");
    await page.waitForSelector("#screen-findcountry-ranking.active");
    const label = await page.textContent("#findcountry-ranking-course-label");
    check("MAP-01 テスト1: 保存先と同じ「初級・5問」のラベルでランキングが開く(パスを挟んでも6問にならない)", (label || "").trim() === "🌱 初級・5問");
    const activeCountTabText = await page.evaluate(() => {
      const el = document.querySelector("#findcountry-ranking-count-tabs .findcountry-ranking-tab.active");
      return el ? el.textContent : null;
    });
    check("MAP-01 テスト1: 「5問」タブがactiveになっている(全タブ非選択にならない)", activeCountTabText === "5問");

    await page.close();
  }

  // ========================================================
  // MAP-01 テスト2: 上級10問で、1問目を3回連続不正解(ライフ3を使い切り)して
  // 1問も正解せずにゲームオーバーになった場合も、ランキングは「10問」
  // (保存先のコース)が開くこと。修正前はsequence.length(1)を渡し、
  // 「1問」という存在しないタブ数で開いていた
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await openDifficulty(page, base);
    await startCourse(page, 2, 10); // 上級・10問
    await waitGlobeReady(page);

    // 上級のmaxLivesは3。同じ問題に3回連続不正解でライフ0=即ゲームオーバー
    // (handleWrongTap: ライフが残っていれば再挑戦待ち、0になれば
    // finalizeAnswerへ進む)。1〜2回目の不正解後は「もう一度さがす」を
    // 押して再挑戦状態を解除してから次の不正解タップを行う必要がある
    await tapWrong(page);
    await page.waitForSelector("#findcountry-quiz-retry:not(.hidden)", { timeout: 5000 });
    await page.click("#findcountry-quiz-retry");
    await page.waitForTimeout(100);
    await tapWrong(page);
    await page.waitForSelector("#findcountry-quiz-retry:not(.hidden)", { timeout: 5000 });
    await page.click("#findcountry-quiz-retry");
    await page.waitForTimeout(100);
    await tapWrong(page); // 3回目でライフ0、ゲームオーバー確定
    await page.waitForTimeout(250);
    await drainTrophyAwardScreens(page);
    await clickNext(page); // 「結果を見る」
    await finishToResult(page);

    await page.click("#btn-findcountry-result-ranking");
    await page.waitForSelector("#screen-findcountry-ranking.active");
    const label = await page.textContent("#findcountry-ranking-course-label");
    check("MAP-01 テスト2: 1問も正解せず早期ゲームオーバーでも「上級・10問」のラベルでランキングが開く(1問にならない)", (label || "").trim() === "🔥 上級・10問");
    const activeCountTabText = await page.evaluate(() => {
      const el = document.querySelector("#findcountry-ranking-count-tabs .findcountry-ranking-tab.active");
      return el ? el.textContent : null;
    });
    check("MAP-01 テスト2: 「10問」タブがactiveになっている", activeCountTabText === "10問");

    await page.close();
  }

  // ========================================================
  // MAP-01 テスト3(回帰確認): ミスなく通常完走した場合(answered数 ===
  // targetCorrectCount)は、修正前後で挙動が変わらないこと
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await openDifficulty(page, base);
    await startCourse(page, 0, 5); // 初級・5問
    await waitGlobeReady(page);
    for (let i = 0; i < 5; i++) await answerCorrectAndAdvance(page);
    await finishToResult(page);

    await page.click("#btn-findcountry-result-ranking");
    await page.waitForSelector("#screen-findcountry-ranking.active");
    const label = await page.textContent("#findcountry-ranking-course-label");
    check("MAP-01 テスト3(回帰): ミスなしの通常完走では従来どおり「初級・5問」が開く", (label || "").trim() === "🌱 初級・5問");

    await page.close();
  }

  // ========================================================
  // MAP-02 テスト1: 終了確認ダイアログを開いている間はタイマーが止まる。
  // 表示されたままの残り秒数が一定時間待っても減らないこと、「続ける」で
  // 残り秒数から再開することを確認する
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await openDifficulty(page, base);
    await startCourse(page, 0, 5); // 初級・5問(制限30秒)
    await waitGlobeReady(page);

    await page.click("#findcountry-quiz-back");
    await page.waitForSelector("#confirm-modal:not(.hidden)");
    const timerAtOpen = await page.textContent("#findcountry-quiz-timer");

    // 実時間で約2.2秒待つ(修正前の独立監査でも25→23秒の減少が実測された
    // のと同程度の待機時間)。制限時間(30秒)に対して十分短く、タイマーが
    // 動いたままなら必ず表示上の秒数が1以上減るはずの長さにしている
    await page.waitForTimeout(2200);
    const timerDuringConfirm = await page.textContent("#findcountry-quiz-timer");
    check(
      "MAP-02 テスト1: 終了確認を約2.2秒表示しても、表示中の残り秒数が変化しない(タイマー停止)",
      timerDuringConfirm === timerAtOpen
    );

    await page.click("#confirm-modal-no"); // 続ける
    await page.waitForSelector("#confirm-modal.hidden", { state: "attached" });
    await page.waitForTimeout(1300);
    const timerAfterResume = await page.textContent("#findcountry-quiz-timer");
    check(
      "MAP-02 テスト1: 「続ける」後は残り秒数から再開し、時間が経過すれば表示が減る(タイマーが完全に死んでいない)",
      timerAfterResume !== timerAtOpen
    );
    const screenAfterResume = await page.$eval(".screen.active", (el) => el.id);
    check("MAP-02 テスト1: 「続ける」後も画面はscreen-mapのまま(クイズ継続)", screenAfterResume === "screen-map");

    await page.close();
  }

  // ========================================================
  // MAP-02 テスト2: 「終了する」を選ぶと既存どおり問題数選択画面に戻る
  // (手動一時停止・連打ガードが既存の離脱処理を壊していないこと)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await openDifficulty(page, base);
    await startCourse(page, 0, 5);
    await waitGlobeReady(page);

    await page.click("#findcountry-quiz-back");
    await page.waitForSelector("#confirm-modal:not(.hidden)");
    await page.click("#confirm-modal-yes"); // 終了する
    await page.waitForSelector("#screen-findcountry-count.active", { timeout: 5000 });
    check("MAP-02 テスト2: 「終了する」で問題数選択画面(既存の離脱先)に戻る", true);
    const stillFindCountryMode = await page.evaluate(() => document.getElementById("screen-map").classList.contains("findcountry-mode"));
    check("MAP-02 テスト2: 終了後はfindcountry-modeクラスが外れている", stillFindCountryMode === false);

    await page.close();
  }

  // ========================================================
  // MAP-02 テスト3: 終了ボタンを連打しても確認モーダルが二重に開かず、
  // コンソールエラーも発生しない(quizBackConfirmOpenによる連打防止)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    const localErrors = [];
    page.on("pageerror", (e) => localErrors.push(String(e)));
    await openDifficulty(page, base);
    await startCourse(page, 0, 5);
    await waitGlobeReady(page);

    // showConfirm()はモーダルを同期的に表示するため、通常のpage.click()を
    // 2回連続で呼ぶと2回目はモーダルに覆われて操作不能判定でタイムアウトする。
    // 実際の連打(素早く2回ハンドラが呼ばれる状況)を再現するため、要素の
    // click()を直接2回同期的に発火させる
    await page.evaluate(() => {
      document.getElementById("findcountry-quiz-back").click();
      document.getElementById("findcountry-quiz-back").click(); // 連打(2回目は既存ガードで無視されるはず)
    });
    await page.waitForSelector("#confirm-modal:not(.hidden)");
    await page.waitForTimeout(200);
    const modalCount = await page.$$eval("#confirm-modal", (els) => els.length);
    check("MAP-02 テスト3: 終了ボタンを連打してもconfirm-modal要素は1つのまま(二重生成されない)", modalCount === 1);
    check("MAP-02 テスト3: 連打してもページ例外が発生しない", localErrors.length === 0);
    await page.click("#confirm-modal-no");

    await page.close();
  }

  // ========================================================
  // MAP-02 テスト4: 地球儀の初回読み込み待ち(timerがまだnull)の間に
  // 終了確認を開いてキャンセルしても、その後の読み込み完了時に
  // タイマーが正しく開始・動作すること(既存のbeginTimerWhenGlobeReady
  // との整合性)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await openDifficulty(page, base);
    await startCourse(page, 0, 5);
    // あえてwaitGlobeReadyを呼ばず、地球儀canvas生成前に終了確認を開く
    await page.click("#findcountry-quiz-back");
    await page.waitForSelector("#confirm-modal:not(.hidden)");
    await page.click("#confirm-modal-no"); // 続ける
    await page.waitForSelector("#confirm-modal.hidden", { state: "attached" });

    await waitGlobeReady(page);
    await page.waitForTimeout(600);
    const timerText = await page.textContent("#findcountry-quiz-timer");
    check("MAP-02 テスト4: 読み込み待ち中に終了確認を開閉してもタイマーが正しく表示される(空文字列やNaNにならない)", /^[⏱⏰] \d+$/.test((timerText || "").trim()));
    await tapCorrect(page);
    await page.waitForTimeout(150);
    const screenAfterAnswer = await page.$eval(".screen.active", (el) => el.id);
    check("MAP-02 テスト4: その後も正常にタップで回答確定できる(screen-mapのまま)", screenAfterAnswer === "screen-map");

    await page.close();
  }

  console.log(`\nconsoleErrors: ${consoleErrors.length}`);
  consoleErrors.forEach((e) => console.log("  -", e));
  check("JSエラーが発生していない(MAP-01/02テスト全体)", consoleErrors.length === 0);

  await browser.close();

  // ========================================================
  // MAP-03: WebGL非対応端末で、クイズの非対応案内から「トップへ戻る」を
  // 押した後、クイズの状態(findcountry-modeクラス・専用ヘッダー等)が
  // 残らないこと。実機の代わりに--disable-webglで起動したChromiumを使う
  // ========================================================
  {
    const unsupportedBrowser = await chromium.launch({ args: ["--disable-webgl", "--disable-webgl2"] });
    const unsupportedErrors = [];
    const page = await unsupportedBrowser.newPage({ viewport: { width: 390, height: 844 } });
    await seedDefaultProfile(page);
    page.on("pageerror", (e) => unsupportedErrors.push(String(e)));
    page.on("console", (msg) => { if (msg.type() === "error") unsupportedErrors.push(msg.text()); });

    await page.goto(base, { waitUntil: "load" });

    // ベースラインの確認: 通常の世界地図モードでも非対応案内が出ること
    await page.click("#btn-mode-map");
    await page.waitForSelector("#map-unsupported:not(.hidden)", { timeout: 10000 });
    check("MAP-03 前提確認: WebGL無効化環境では通常の世界地図でも非対応案内が表示される", true);
    await page.click("#map-unsupported-back");
    await page.waitForSelector("#screen-top.active");

    // クイズ側: 非対応案内からの「トップへ戻る」でクイズ状態が残らないこと
    await page.click("#btn-mode-findcountry");
    await page.waitForSelector("#screen-findcountry-difficulty.active");
    const cards = await page.$$("#findcountry-difficulty-options .difficulty-card");
    await cards[0].click(); // 初級
    await page.waitForSelector("#screen-findcountry-count.active");
    const countCards = await page.$$("#findcountry-count-options .count-card");
    await countCards[0].click(); // 5問
    await page.waitForSelector("#screen-map.findcountry-mode", { timeout: 15000 });
    await page.waitForSelector("#map-unsupported:not(.hidden)", { timeout: 10000 });
    check("MAP-03 前提確認: クイズ経由でもWebGL非対応案内が表示される(findcountry-mode中)", true);

    await page.click("#map-unsupported-back");
    await page.waitForSelector("#screen-top.active", { timeout: 5000 });
    const leakState = await page.evaluate(() => ({
      findCountryModeClass: document.getElementById("screen-map").classList.contains("findcountry-mode"),
      quizHeaderHidden: document.getElementById("findcountry-quiz-header").classList.contains("hidden"),
      quizFooterHidden: document.getElementById("findcountry-quiz-footer").classList.contains("hidden"),
    }));
    check("MAP-03: 非対応案内の「トップへ戻る」後、#screen-mapのfindcountry-modeクラスが残らない", leakState.findCountryModeClass === false);
    check("MAP-03: 非対応案内の「トップへ戻る」後、クイズ専用ヘッダーが再び隠れている", leakState.quizHeaderHidden === true);
    check("MAP-03: 非対応案内の「トップへ戻る」後、クイズ専用フッターが再び隠れている", leakState.quizFooterHidden === true);

    // 後始末が効いていることを、通常の世界地図を開き直して確認する
    // (修正前はクイズ専用ヘッダーが可視のまま残っていた)
    await page.click("#btn-mode-map");
    await page.waitForSelector("#map-unsupported:not(.hidden)", { timeout: 10000 });
    const headerVisibleOverNormalMap = await page.evaluate(() => !document.getElementById("findcountry-quiz-header").classList.contains("hidden"));
    check("MAP-03: その後に通常の世界地図を開いてもクイズ専用ヘッダーが可視化しない", headerVisibleOverNormalMap === false);

    check("MAP-03: WebGL非対応シナリオ全体でコンソール/ページエラーが発生していない", unsupportedErrors.length === 0);

    await page.close();
    await unsupportedBrowser.close();
  }

  server.close();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  process.exit(fail > 0 ? 1 : 0);
})();
