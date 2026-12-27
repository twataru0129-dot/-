// ==========================================================
// PR #66追加修正: 隠しトロフィー判定用イベント記録の補強
//
// quizState.mistakeEvents(ライフが減った出来事を発生順序どおりに積む
// 履歴。{order, questionNumber, countryId, kind("wrong"|"pass"|"timeout"),
// livesAfter})が、実際のゲーム処理経路(FindCountryModule.simulateTapForTest
// = 本番のhandleTapと同一関数)を通して正しく記録されることを確認する。
//
// 実行方法: node tests/playwright_findcountry_mistake_events.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };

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

async function startCourse(page, base, difficultyIndex, questionCount) {
  await page.goto(base, { waitUntil: "load" });
  await page.click("#btn-mode-findcountry");
  await page.waitForSelector("#screen-findcountry-difficulty.active");
  const cards = await page.$$("#findcountry-difficulty-options .difficulty-card");
  await cards[difficultyIndex].click();
  await page.waitForSelector("#screen-findcountry-count.active");
  const countIndex = [5, 10, 20, 30].indexOf(questionCount);
  const countCards = await page.$$("#findcountry-count-options .count-card");
  await countCards[countIndex].click();
  await page.waitForSelector("#screen-map.findcountry-mode", { timeout: 15000 });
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

// PR #209残課題対応(項目A): 再挑戦ボタンの表示待ちが万一タイムアウトした
// 場合に、原因究明に使える診断情報(現在の問題ID・ミス履歴・画面/ボタン状態・
// タイマー表示・コンソールエラー・各操作の時刻)を必ず残す。診断なしの
// 素のタイムアウト例外でテスト全体を落とすのではなく、呼び出し元が
// check()で明示的にFAILとして記録し、後続のテストブロックへ進めるようにする
async function captureDiagnostics(page, consoleErrors) {
  const state = await page.evaluate(() => {
    const retryBtn = document.getElementById("findcountry-quiz-retry");
    const activeScreen = document.querySelector(".screen.active");
    return {
      currentCountryId: (typeof FindCountryModule !== "undefined" && FindCountryModule.getCurrentCountryId)
        ? FindCountryModule.getCurrentCountryId() : "N/A",
      mistakeEvents: (typeof FindCountryModule !== "undefined" && FindCountryModule.getMistakeEvents)
        ? FindCountryModule.getMistakeEvents() : [],
      activeScreenId: activeScreen ? activeScreen.id : null,
      retryHidden: retryBtn ? retryBtn.classList.contains("hidden") : null,
      retryDisabled: retryBtn ? retryBtn.disabled : null,
      resultText: document.getElementById("findcountry-quiz-result-text")
        ? document.getElementById("findcountry-quiz-result-text").textContent : null,
      livesText: document.getElementById("findcountry-quiz-lives")
        ? document.getElementById("findcountry-quiz-lives").textContent : null,
      timerText: document.getElementById("findcountry-quiz-timer")
        ? document.getElementById("findcountry-quiz-timer").textContent : null,
    };
  }).catch((e) => ({ evaluateError: String(e) }));
  return { capturedAtMs: Date.now(), ...state, consoleErrorsSoFar: consoleErrors.slice() };
}

// 不正解タップ1回がwrongイベントとしてちょうど1件・正しいkind/order/livesで
// 記録されること、かつ「もう一度さがす」ボタンが実際に現れることを確認する。
// タイムアウト時は診断情報を残したうえで{ok:false}を返し、呼び出し元が
// check()でFAILを記録できるようにする(無条件PASS・例外の握り潰しはしない)
async function tapWrongAndExpectRetry(page, consoleErrors, label) {
  const before = await page.evaluate(() => ({
    currentCountryId: FindCountryModule.getCurrentCountryId(),
    eventCount: FindCountryModule.getMistakeEvents().length,
  }));
  const tStart = Date.now();
  const wrongId = await tapWrong(page);
  let ok = true;
  let diagnostics = null;
  try {
    await page.waitForSelector("#findcountry-quiz-retry:not(.hidden)", { timeout: 5000 });
  } catch (e) {
    ok = false;
    diagnostics = await captureDiagnostics(page, consoleErrors);
    diagnostics.waitErrorMessage = String(e && e.message || e);
    diagnostics.waitStartedAtMs = tStart;
    diagnostics.waitFailedAfterMs = Date.now() - tStart;
    diagnostics.beforeTapState = before;
    diagnostics.wrongIdTapped = wrongId;
    console.log(`[診断:${label}] 再挑戦ボタンの表示待ちがタイムアウトしました:`, JSON.stringify(diagnostics, null, 2));
    return { ok, before, wrongId, diagnostics };
  }
  const events = await getMistakeEvents(page);
  const newEvent = events[events.length - 1];
  const exactlyOneNewWrong = events.length === before.eventCount + 1 && newEvent && newEvent.kind === "wrong";
  const correctOrder = newEvent && newEvent.order === before.eventCount + 1;
  if (!exactlyOneNewWrong || !correctOrder) {
    diagnostics = await captureDiagnostics(page, consoleErrors);
    diagnostics.beforeTapState = before;
    diagnostics.wrongIdTapped = wrongId;
    diagnostics.eventsAfterTap = events;
    console.log(`[診断:${label}] wrongイベントの記録内容が期待と異なります:`, JSON.stringify(diagnostics, null, 2));
  }
  return { ok, before, wrongId, newEvent, exactlyOneNewWrong, correctOrder, events };
}

// PR #210追加修正(項目A再対応): 「もう一度さがす」ボタンをクリックした後、
// 本番側のhandleRetryClick()が実際に完了した(ボタンが再びhidden化され、
// quizState.answered===falseに戻って次のタップを受理できる状態になった)
// ことを、固定のwaitForTimeout(100)ではなく状態ベース(ボタンのhidden化)で
// 確認する。タイムアウト時は診断情報を残す(無条件PASS・握り潰しはしない)
async function clickRetryAndConfirm(page, consoleErrors, label) {
  await page.click("#findcountry-quiz-retry");
  try {
    // state:"hidden"を明示する(既定のstate:"visible"のままだと、クラスの
    // 付与は正しく検出できても要素自体が不可視になった状態を"見える状態"
    // として待ち続けてしまい、本番側は即座に正しく動いているにもかかわらず
    // テスト側の記述ミスで常にタイムアウトしてしまう)
    await page.waitForSelector("#findcountry-quiz-retry", { state: "hidden", timeout: 5000 });
    return { ok: true };
  } catch (e) {
    const diagnostics = await captureDiagnostics(page, consoleErrors);
    diagnostics.waitErrorMessage = String((e && e.message) || e);
    console.log(
      `[診断:${label}] 「もう一度さがす」クリック後のボタン非表示化待ちがタイムアウトしました:`,
      JSON.stringify(diagnostics, null, 2)
    );
    return { ok: false, diagnostics };
  }
}

async function tapPass(page) {
  await page.click("#findcountry-quiz-pass");
  await page.waitForTimeout(100);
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

// 現在の問題を正解タップで確定し、「次の問題へ」/「結果を見る」を押して
// 進める(名前入力・トロフィー獲得通知が挟まっても自動で抜ける)
async function answerCorrectAndAdvance(page) {
  await tapCorrect(page);
  await page.waitForTimeout(150);
  await drainTrophyAwardScreens(page);
  await clickNext(page);
  await proceedPastNameEntryIfShown(page);
  await drainTrophyAwardScreens(page);
}

async function getMistakeEvents(page) {
  return page.evaluate(() => FindCountryModule.getMistakeEvents());
}

async function readLastPlayRecord(page) {
  return page.evaluate(() => FindCountryModule.getLastPlayRecordForTest());
}

(async () => {
  const consoleErrors = [];
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // テスト1: 同じ問題で2回誤答した場合、wrongイベントが2件記録される
  // (PR #209残課題対応: 1回の誤答タップがちょうど1件・正しいkind/orderで
  // 記録されること、かつ「もう一度さがす」後に同じ問題がタップ可能な
  // 状態へ正しく戻ることを、各ステップごとに明示的に確認する)
  // ========================================================
  let page1;
  try {
    const page = (page1 = await newPage(browser, consoleErrors));
    await startCourse(page, base, 0, 5); // 初級5問
    const q1Id = await page.evaluate(() => FindCountryModule.getCurrentCountryId());

    const r1 = await tapWrongAndExpectRetry(page, consoleErrors, "テスト1-1回目");
    check("テスト1: 1回目の誤答タップ直後に再挑戦ボタンが表示される", r1.ok === true);
    check("テスト1: 1回目の誤答がwrongイベントとしてちょうど1件・正しいorderで記録される", r1.ok && r1.exactlyOneNewWrong && r1.correctOrder);
    check("テスト1: 1回目の誤答でライフが4に正しく減っている", r1.ok && r1.newEvent && r1.newEvent.livesAfter === 4);
    if (r1.ok) {
      const retryClick1 = await clickRetryAndConfirm(page, consoleErrors, "テスト1-1回目クリック");
      check("テスト1: 「もう一度さがす」クリックが状態ベースで確認できる(ボタン非表示化)", retryClick1.ok === true);
      const sameQuestionAfterRetry = await page.evaluate(() => FindCountryModule.getCurrentCountryId());
      check("テスト1: 「もう一度さがす」後も同じ問題のままである", sameQuestionAfterRetry === q1Id);
      // 同じ問題が再びタップ可能(answered===trueのまま固着していない)状態に
      // 戻っていることを、実際に正解をタップして確認する(受理されなければ
      // handleTapの先頭にあるquizState.answeredガードで無視され続け、
      // 結果が一切変化しないため、ここでは「別の不正解」を試して確実に
      // 2件目のwrongイベントが積まれることをもって再受理を確認する)
      const r2 = await tapWrongAndExpectRetry(page, consoleErrors, "テスト1-2回目(再挑戦直後の再受理確認)");
      check("テスト1: 「もう一度さがす」後、同じ問題への再タップが正しく受理される(固着していない)", r2.ok === true);
      check("テスト1: 2回目の誤答もwrongイベントとしてちょうど1件追加・正しいorderで記録される", r2.ok && r2.exactlyOneNewWrong && r2.correctOrder);
      check("テスト1: 2回目の誤答でライフが3に正しく減っている", r2.ok && r2.newEvent && r2.newEvent.livesAfter === 3);
      if (r2.ok) {
        const retryClick2 = await clickRetryAndConfirm(page, consoleErrors, "テスト1-2回目クリック");
        check("テスト1: 2回目の「もう一度さがす」クリックも状態ベースで確認できる", retryClick2.ok === true);
        await tapCorrect(page); // 3回目でようやく正解、Q1を確定させる
      }
    }

    const events = await getMistakeEvents(page);
    const wrongEventsQ1 = events.filter((e) => e.kind === "wrong" && e.questionNumber === 1);
    check("テスト1: 同じ問題で2回誤答するとwrongイベントが2件記録される", wrongEventsQ1.length === 2);
    check("テスト1: 2件のorderが1,2の順になっている", wrongEventsQ1[0] && wrongEventsQ1[1] && wrongEventsQ1[0].order === 1 && wrongEventsQ1[1].order === 2);
    check("テスト1: ライフが4→3と正しく減っている", wrongEventsQ1[0] && wrongEventsQ1[0].livesAfter === 4 && wrongEventsQ1[1].livesAfter === 3);
  } catch (e) {
    check(`テスト1: 予期しない例外が発生せずに完走する (${e && e.message})`, false);
  } finally {
    // PR #210追加修正(項目A再対応): 例外発生時もページを確実に閉じる
    // (finallyで実行するため、tryブロック内のどこで失敗しても漏れない)
    if (page1) await page1.close().catch(() => {});
  }

  // ========================================================
  // テスト2: 誤答後に正解しても、wrongイベントが残る
  // ========================================================
  let page2;
  try {
    const page = (page2 = await newPage(browser, consoleErrors));
    await startCourse(page, base, 0, 5);

    const r2wrong = await tapWrongAndExpectRetry(page, consoleErrors, "テスト2-誤答");
    check("テスト2: 誤答タップ直後に再挑戦ボタンが表示される(診断ヘルパー適用)", r2wrong.ok === true);
    const retryClick2wrong = await clickRetryAndConfirm(page, consoleErrors, "テスト2-再挑戦クリック");
    check("テスト2: 「もう一度さがす」クリックが状態ベースで確認できる", retryClick2wrong.ok === true);
    const correctId = await page.evaluate(() => FindCountryModule.getCurrentCountryId());
    await page.evaluate((id) => FindCountryModule.simulateTapForTest(id), correctId);
    await page.waitForTimeout(150);
    await drainTrophyAwardScreens(page);
    await clickNext(page);
    await proceedPastNameEntryIfShown(page);
    await drainTrophyAwardScreens(page);
    // 残りの4問をすべて正解してコースをクリアする
    for (let i = 0; i < 4; i++) await answerCorrectAndAdvance(page);

    const record = await readLastPlayRecord(page);
    const wrongEvents = record.mistakeEvents.filter((e) => e.kind === "wrong");
    check("テスト2: コースクリア後もwrongイベントが削除されずに残っている", wrongEvents.length === 1);
    check("テスト2: ノーミス判定は引き続き正しくfalseになる(results[]が全件correctでも誤判定しない)", record.noMistakes === false);
  } catch (e) {
    check(`テスト2: 予期しない例外が発生せずに完走する (${e && e.message})`, false);
  } finally {
    if (page2) await page2.close().catch(() => {});
  }

  // ========================================================
  // テスト3: 誤答→パス→時間切れの順序が正しく記録される
  // (PR #210追加修正: 独立品質確認で実際にタイムアウトが観測されたテスト。
  // Q1の誤答→再挑戦にも診断ヘルパーを適用し、Q3の時間切れ待ちも固定の
  // waitForTimeout(31000)ではなく、実際に結果文言が「時間切れ」へ変わる
  // ことを状態ベースで待つ(タイマー自体の処理が万一遅延しても、固定値
  // より長めの猶予(35秒)の範囲で正しく検出でき、かつ早く変化すれば
  // その時点で先に進める)
  // ========================================================
  let page3;
  try {
    const page = (page3 = await newPage(browser, consoleErrors));
    await startCourse(page, base, 0, 5);

    // Q1: 誤答→再挑戦→正解(誤答イベントを1件発生させてからQ1を確定)
    const r3wrong = await tapWrongAndExpectRetry(page, consoleErrors, "テスト3-Q1誤答");
    check("テスト3: Q1誤答タップ直後に再挑戦ボタンが表示される(診断ヘルパー適用)", r3wrong.ok === true);
    const retryClick3 = await clickRetryAndConfirm(page, consoleErrors, "テスト3-Q1再挑戦クリック");
    check("テスト3: Q1「もう一度さがす」クリックが状態ベースで確認できる", retryClick3.ok === true);
    const q1CorrectId = await page.evaluate(() => FindCountryModule.getCurrentCountryId());
    await page.evaluate((id) => FindCountryModule.simulateTapForTest(id), q1CorrectId);
    await page.waitForTimeout(150);
    await drainTrophyAwardScreens(page);
    await clickNext(page);
    await proceedPastNameEntryIfShown(page);
    await drainTrophyAwardScreens(page);

    // Q2: パス
    await tapPass(page);
    await drainTrophyAwardScreens(page);
    await clickNext(page);
    await proceedPastNameEntryIfShown(page);
    await drainTrophyAwardScreens(page);

    // Q3: 時間切れ(上級20秒より短い初級30秒の制限時間が実際に尽きるのを
    // 待つ必要があるため、固定のwaitForTimeout(31000)ではなく、結果文言に
    // 「時間切れ」が実際に現れたことを状態ベースで確認する。本番の
    // FindCountryTimerがonTimeoutを呼ぶタイミングは30秒ちょうどだが、
    // テスト実行環境の負荷で描画が多少遅延しても確実に検出できるよう、
    // 猶予を35秒に設定する)
    let q3TimeoutOk = true;
    try {
      await page.waitForFunction(
        () => {
          const el = document.getElementById("findcountry-quiz-result-text");
          return !!(el && el.textContent && el.textContent.includes("時間切れ"));
        },
        null,
        { timeout: 35000 }
      );
    } catch (e) {
      q3TimeoutOk = false;
      const diagnostics = await captureDiagnostics(page, consoleErrors);
      diagnostics.waitErrorMessage = String((e && e.message) || e);
      console.log("[診断:テスト3-Q3時間切れ待ち] 結果文言が「時間切れ」に変化するのを状態ベースで待ったがタイムアウトしました:", JSON.stringify(diagnostics, null, 2));
    }
    check("テスト3: Q3の制限時間超過で結果文言が「時間切れ」に変化する(状態ベース確認)", q3TimeoutOk === true);
    await drainTrophyAwardScreens(page);
    await clickNext(page);
    await proceedPastNameEntryIfShown(page);
    await drainTrophyAwardScreens(page);

    const events = await getMistakeEvents(page);
    const kinds = events.map((e) => e.kind);
    check("テスト3: 誤答→パス→時間切れの順序で記録される", kinds.length >= 3 && kinds[0] === "wrong" && kinds[1] === "pass" && kinds[2] === "timeout");
    check("テスト3: orderも1,2,3の順になっている", events[0].order === 1 && events[1].order === 2 && events[2].order === 3);
  } catch (e) {
    check(`テスト3: 予期しない例外が発生せずに完走する (${e && e.message})`, false);
  } finally {
    if (page3) await page3.close().catch(() => {});
  }

  // ========================================================
  // テスト4: ライフ0になった最後のミスも記録される(beginner_5、5回連続誤答)
  // (PR #209残課題対応: ゲームオーバーに至った最後の誤答では
  // showWrongRetryFeedback()自体が呼ばれない=「もう一度さがす」ボタンが
  // 一度も表示されないことを明示的に確認する)
  // ========================================================
  let page4;
  try {
    const page = (page4 = await newPage(browser, consoleErrors));
    await startCourse(page, base, 0, 5);

    for (let i = 0; i < 4; i++) {
      const r = await tapWrongAndExpectRetry(page, consoleErrors, `テスト4-${i + 1}回目`);
      check(`テスト4: ${i + 1}回目の誤答後、ライフが残っている間は再挑戦ボタンが表示される`, r.ok === true);
      if (r.ok) {
        const retryClick4 = await clickRetryAndConfirm(page, consoleErrors, `テスト4-${i + 1}回目クリック`);
        check(`テスト4: ${i + 1}回目の「もう一度さがす」クリックが状態ベースで確認できる`, retryClick4.ok === true);
      }
    }
    // 5回目(最後のライフ)の誤答。再挑戦ボタンは出ずゲームオーバーになる
    await tapWrong(page);
    await page.waitForTimeout(200);

    const events = await getMistakeEvents(page);
    check("テスト4: ゲームオーバーまでの5回の誤答がすべて記録される", events.length === 5);
    const last = events[events.length - 1];
    check("テスト4: 最後のミスのlivesAfterが0になっている", last && last.livesAfter === 0 && last.kind === "wrong");

    const gameOverState = await page.evaluate(() => {
      const retryBtn = document.getElementById("findcountry-quiz-retry");
      return {
        retryHidden: retryBtn.classList.contains("hidden"),
        livesText: document.getElementById("findcountry-quiz-lives").textContent,
      };
    });
    check("テスト4: ゲームオーバーの最後の誤答では「もう一度さがす」ボタンが表示されない", gameOverState.retryHidden === true);
    check("テスト4: ゲームオーバー時のライフ表示が0個になっている", gameOverState.livesText === "🤍🤍🤍🤍🤍");
  } catch (e) {
    check(`テスト4: 予期しない例外が発生せずに完走する (${e && e.message})`, false);
  } finally {
    if (page4) await page4.close().catch(() => {});
  }

  // ========================================================
  // テスト5: 新しいゲーム開始時に記録が初期化される
  // ========================================================
  let page5;
  try {
    const page = (page5 = await newPage(browser, consoleErrors));
    await startCourse(page, base, 0, 5);
    const r5wrong = await tapWrongAndExpectRetry(page, consoleErrors, "テスト5-誤答");
    check("テスト5: 誤答タップ直後に再挑戦ボタンが表示される(診断ヘルパー適用)", r5wrong.ok === true);
    const retryClick5 = await clickRetryAndConfirm(page, consoleErrors, "テスト5-再挑戦クリック");
    check("テスト5: 「もう一度さがす」クリックが状態ベースで確認できる", retryClick5.ok === true);
    const eventsBeforeRestart = await getMistakeEvents(page);
    check("テスト5(前提): 1回目のプレイでミスイベントが記録されている", eventsBeforeRestart.length === 1);

    // コースをクリアして結果画面から「もう一度遊ぶ」で同じコースを再開する
    const correctId = await page.evaluate(() => FindCountryModule.getCurrentCountryId());
    await page.evaluate((id) => FindCountryModule.simulateTapForTest(id), correctId);
    await page.waitForTimeout(150);
    await drainTrophyAwardScreens(page);
    await clickNext(page);
    await proceedPastNameEntryIfShown(page);
    await drainTrophyAwardScreens(page);
    for (let i = 0; i < 4; i++) await answerCorrectAndAdvance(page);

    await page.click("#btn-findcountry-result-retry");
    await page.waitForSelector("#screen-map.findcountry-mode", { timeout: 15000 });
    await page.waitForTimeout(300);

    const eventsAfterRestart = await getMistakeEvents(page);
    check("テスト5: 新しいプレイ開始時にミスイベントが初期化される(0件)", eventsAfterRestart.length === 0);
    const recordAfterRestart = await readLastPlayRecord(page);
    check("テスト5: lastPlayRecordForTestも新しいプレイ開始時にnullへ初期化される", recordAfterRestart === null);
  } catch (e) {
    check(`テスト5: 予期しない例外が発生せずに完走する (${e && e.message})`, false);
  } finally {
    if (page5) await page5.close().catch(() => {});
  }

  // ========================================================
  // テスト6: 途中中断後に古いプレイの結果が残らない
  // (1プレイ目を完走させてlastPlayRecordForTestを確定させた後、2プレイ目を
  // 開始して1問だけ正解した状態で中断する。中断時にshowResult()自体が
  // 呼ばれないため、lastPlayRecordForTestは「1プレイ目の結果」のまま
  // 古い値を保持し続けるのではなく、2プレイ目の開始時点でnullにリセット
  // されていることを確認する)
  // ========================================================
  let page6;
  try {
    const page = (page6 = await newPage(browser, consoleErrors));
    await startCourse(page, base, 0, 5);
    for (let i = 0; i < 5; i++) await answerCorrectAndAdvance(page);

    const recordAfterPlay1 = await readLastPlayRecord(page);
    check("テスト6(前提): 1プレイ目完走後はlastPlayRecordForTestが記録されている", recordAfterPlay1 !== null);

    await page.click("#btn-findcountry-result-retry");
    await page.waitForSelector("#screen-map.findcountry-mode", { timeout: 15000 });
    await page.waitForTimeout(300);

    const recordRightAfterStart = await readLastPlayRecord(page);
    check("テスト6: 2プレイ目開始直後、1プレイ目の古い結果が残っていない(null)", recordRightAfterStart === null);

    // 2プレイ目を1問だけ正解した状態で中断する
    await tapCorrect(page);
    await page.waitForTimeout(150);
    await drainTrophyAwardScreens(page);
    await page.click("#findcountry-quiz-back");
    await page.waitForSelector("#confirm-modal:not(.hidden)", { timeout: 5000 });
    await page.click("#confirm-modal-yes");
    await page.waitForTimeout(300);

    const recordAfterAbandon = await readLastPlayRecord(page);
    check("テスト6: 中断後も(showResultが呼ばれないため)lastPlayRecordForTestはnullのまま、1プレイ目の古い結果と誤認しない", recordAfterAbandon === null);
  } catch (e) {
    check(`テスト6: 予期しない例外が発生せずに完走する (${e && e.message})`, false);
  } finally {
    if (page6) await page6.close().catch(() => {});
  }

  check("全テストでコンソール/ページエラーが発生していない", consoleErrors.length === 0);
  if (consoleErrors.length) console.log("consoleErrors:", consoleErrors);

  await browser.close();
  server.close();
  console.log(`\nTotal: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
  process.exit(fail > 0 ? 1 : 0);
})();
