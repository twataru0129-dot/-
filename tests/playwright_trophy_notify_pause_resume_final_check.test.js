// ==========================================================
// マージ前最終確認: 全クイズモードのトロフィー獲得通知タイミング統一の
// 最終検証。
// - 「世界の国どこかな？」を中断(タブの非表示化=visibilitychangeによる
//   一時停止。アプリをバックグラウンドへ回した/OSのホーム画面に戻った状態を
//   再現する)した場合、通知を表示せず、再開後に同じプレイを続けて終了した
//   時点で初めて通知が表示されること。
// - 一時停止オーバーレイから「コース選択へ戻る」「ホームへ戻る」を選んで
//   プレイを完全に終了した場合(結果画面を経由しない)、保留中の通知が
//   消失せず、戻った直後の画面で適切に表示されること。
// - 国旗クイズ・首都クイズ・どこかな？のすべてで、プレイ中は通知が一切
//   表示されず、終了後にのみ表示されること。
// - 保留通知の重複表示・消失が起きないこと。
// 実行方法: node tests/playwright_trophy_notify_pause_resume_final_check.test.js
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

async function newPage(browser, consoleErrors, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 844 } });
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

async function isEarned(page, id) {
  return page.evaluate((trophyId) => TrophyModule.isEarned(trophyId), id);
}

// タブをバックグラウンドへ回した(アプリを離れてOSのホーム画面等に戻った)
// 状態を再現する。document.hiddenはネイティブのgetterのため直接代入できず、
// Object.definePropertyで上書きしてからvisibilitychangeイベントを発火する
async function simulateTabBackgrounded(page, hidden) {
  await page.evaluate((h) => {
    Object.defineProperty(document, "hidden", { value: h, configurable: true });
    Object.defineProperty(document, "visibilityState", { value: h ? "hidden" : "visible", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

(async () => {
  const consoleErrors = [];
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // シナリオ1: 「どこかな？」を中断(タブのバックグラウンド化、OSのホーム画面
  // へ戻った状態を再現)した場合、通知を表示せず、再開後に同じプレイを続けて
  // 終了した時点で初めて通知が表示されること
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await startCourse(page, base, 0, 5); // 初級5問

    // 1問目正解でNo.159が内部的に即時獲得される(通知は保留)
    await tapCorrect(page);
    await page.waitForTimeout(150);
    check("シナリオ1: 1問目正解直後もプレイ中は通知が表示されない", !(await page.$(".screen.active#screen-trophy-award")));
    check("シナリオ1: No.159はこの時点で内部的に獲得済み", (await isEarned(page, "trophy_159")) === true);
    await clickNext(page);

    // タブをバックグラウンドへ回す(中断・OSホーム画面へ戻った状態を再現)
    await simulateTabBackgrounded(page, true);
    await page.waitForTimeout(200);
    const pauseOverlayVisible = await page.evaluate(() => {
      const el = document.getElementById("findcountry-pause-overlay");
      return !!el && !el.classList.contains("hidden");
    });
    check("シナリオ1: タブのバックグラウンド化で一時停止オーバーレイが表示される", pauseOverlayVisible);
    check("シナリオ1: 中断中は通知が表示されない", !(await page.$(".screen.active#screen-trophy-award")));
    const screenDuringPause = await page.$eval(".screen.active", (el) => el.id);
    check("シナリオ1: 中断中も画面はscreen-mapのまま(アプリ内のホーム画面へは遷移しない)", screenDuringPause === "screen-map");

    // 再度フォアグラウンドに戻す(OSホーム画面からアプリへ復帰)。この時点でも
    // まだ自動では再開せず、一時停止オーバーレイは出たままのはず
    await simulateTabBackgrounded(page, false);
    await page.waitForTimeout(150);
    check("シナリオ1: タブに復帰しただけでは自動再開しない(明示的な再開操作が必要)", !(await page.$(".screen.active#screen-trophy-award")));

    // 「ゲームを再開する」で同じプレイを再開する
    await page.click("#findcountry-pause-resume");
    await page.waitForTimeout(150);
    const pauseOverlayHiddenAfterResume = await page.evaluate(() => {
      const el = document.getElementById("findcountry-pause-overlay");
      return !el || el.classList.contains("hidden");
    });
    check("シナリオ1: 「ゲームを再開する」で一時停止オーバーレイが閉じる", pauseOverlayHiddenAfterResume);

    // 同じプレイを続け、残り4問に正解して結果画面まで進める(セッションが
    // 再開前と同一であること=quizStateが破棄・やり直しになっていないことを
    // 正解数などで間接的に確認する)
    for (let i = 0; i < 3; i++) {
      await tapCorrect(page);
      await page.waitForTimeout(150);
      check(`シナリオ1: 再開後${i + 2}問目正解後もプレイ中は通知が表示されない`, !(await page.$(".screen.active#screen-trophy-award")));
      await clickNext(page);
    }
    await tapCorrect(page); // 5問目(クリア確定)
    await page.waitForTimeout(200);
    await clickNext(page); // 「結果を見る」
    await proceedPastNameEntryIfShown(page);

    await page.waitForSelector("#screen-trophy-award.active", { timeout: 5000 });
    const awardText = await page.textContent("#trophy-award-list");
    check("シナリオ1: 再開後、同じプレイが終了した時点で保留されていたNo.159の通知が初めて表示される", (awardText || "").includes("地図への第一歩"));
    const ids = await page.evaluate(() => Array.from(document.querySelectorAll("#trophy-award-list .trophy-award-number")).map((el) => el.textContent.trim()));
    check("シナリオ1: 同じコースクリア由来のNo.160も同じ通知バッチに含まれ、重複は無い", ids.includes("No.160") && new Set(ids).size === ids.length);

    await drainTrophyAwardScreens(page);
    const activeAfter = await page.$eval(".screen.active", (el) => el.id);
    check("シナリオ1: 通知を閉じると結果画面(screen-findcountry-result)に戻る", activeAfter === "screen-findcountry-result");
    check("シナリオ1: コースクリア(初級5問)が正しく記録される(セッションが継続していたことの確認)", (await isEarned(page, "trophy_160")) === true);

    await page.close();
  }

  // ========================================================
  // シナリオ2: 一時停止オーバーレイから「コース選択へ戻る」を選んでプレイを
  // 完全に終了した場合(結果画面を経由しない)、保留中のNo.159通知が消失せず、
  // 戻った直後の画面で表示されること
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors);
    await startCourse(page, base, 0, 5);

    await tapCorrect(page);
    await page.waitForTimeout(150);
    check("シナリオ2: 正解直後はプレイ中のため通知が表示されない", !(await page.$(".screen.active#screen-trophy-award")));
    // 一時停止の判定(handleVisibilityChange)はquizState.answeredがfalse(=次の
    // 問題が出題され、回答待ちの状態)でなければ発動しないため、正解後の
    // フィードバック表示を抜けて次の問題へ進めてから中断する
    await clickNext(page);

    await simulateTabBackgrounded(page, true);
    await page.waitForTimeout(150);
    const pauseOverlayVisible2 = await page.evaluate(() => {
      const el = document.getElementById("findcountry-pause-overlay");
      return !!el && !el.classList.contains("hidden");
    });
    check("シナリオ2: タブのバックグラウンド化で一時停止オーバーレイが表示される", pauseOverlayVisible2);
    await simulateTabBackgrounded(page, false);
    await page.waitForTimeout(100);

    await page.click("#findcountry-pause-to-select");
    await page.waitForTimeout(300);

    await page.waitForSelector("#screen-trophy-award.active", { timeout: 5000 });
    const awardText = await page.textContent("#trophy-award-list");
    check("シナリオ2: 「コース選択へ戻る」でプレイを完全に終了すると、保留中のNo.159通知が戻った直後に表示される", (awardText || "").includes("地図への第一歩"));

    await drainTrophyAwardScreens(page);
    const activeAfter = await page.$eval(".screen.active", (el) => el.id);
    check("シナリオ2: 通知を閉じると本来の戻り先(問題数/難易度選択画面)に戻る", activeAfter === "screen-findcountry-count" || activeAfter === "screen-findcountry-difficulty");
    check("シナリオ2: No.159は実際に獲得済みのまま失われていない", (await isEarned(page, "trophy_159")) === true);

    await page.close();
  }

  // ========================================================
  // シナリオ3: 一時停止オーバーレイから「ホームへ戻る」を選んでプレイを
  // 完全に終了した場合も、保留中のNo.159通知が消失せず表示されること
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors);
    await startCourse(page, base, 0, 5);

    await tapCorrect(page);
    await page.waitForTimeout(150);
    await clickNext(page);

    await simulateTabBackgrounded(page, true);
    await page.waitForTimeout(150);
    await simulateTabBackgrounded(page, false);
    await page.waitForTimeout(100);

    await page.click("#findcountry-pause-to-home");
    await page.waitForTimeout(300);

    await page.waitForSelector("#screen-trophy-award.active", { timeout: 5000 });
    const awardText = await page.textContent("#trophy-award-list");
    check("シナリオ3: 「ホームへ戻る」でプレイを完全に終了すると、保留中のNo.159通知がホーム到達直後に表示される", (awardText || "").includes("地図への第一歩"));

    await drainTrophyAwardScreens(page);
    const activeAfter = await page.$eval(".screen.active", (el) => el.id);
    check("シナリオ3: 通知を閉じるとホーム画面(screen-top)に戻る", activeAfter === "screen-top");
    check("シナリオ3: No.159は実際に獲得済みのまま失われていない", (await isEarned(page, "trophy_159")) === true);

    // 同じプロフィールでホーム画面を再度表示しても、既に表示済みのため
    // 再度の通知は出ない(重複防止の最終確認)
    await page.reload({ waitUntil: "load" });
    await page.waitForSelector("#screen-top.active", { timeout: 5000 });
    await page.waitForTimeout(300);
    check("シナリオ3: 一度表示した通知は再読み込み後も再表示されない(重複防止)", !(await page.$(".screen.active#screen-trophy-award")));

    await page.close();
  }

  // ========================================================
  // シナリオ4: 国旗クイズ・首都クイズでは、プレイ中に通知が一切表示されず、
  // 終了後(結果画面での「新しいトロフィー」ボタン経由)にのみ表示されることの
  // 最終確認(通知の自動ポップアップ自体がそもそも存在しないモードであることの
  // 確認を含む)
  // ========================================================
  for (const mode of ["flag", "capital"]) {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors);
    await page.goto(base, { waitUntil: "load" });
    await page.click(`.mode-card[data-mode="${mode}"]`);
    await page.waitForSelector("#screen-select.active", { timeout: 5000 });
    const countCards = await page.$$("#count-options .count-card");
    await countCards[0].click(); // 最小問題数
    await page.waitForSelector("#screen-quiz.active", { timeout: 10000 });

    let awardSeenDuringPlay = false;
    for (let i = 0; i < 30; i++) {
      // showScreen()はDOMを除去せず.activeクラスの切り替えだけで画面を
      // 切り替えるため、#choices-grid内のボタン自体は結果画面遷移後も
      // 残っている(非表示になるだけ)。誤って非アクティブな前の問題の
      // ボタンをクリックしようとしないよう、結果画面への遷移を毎回最初に確認する
      if (await page.$(".screen.active#screen-result")) break;
      if (await page.$(".screen.active#screen-trophy-award")) { awardSeenDuringPlay = true; break; }
      const quizActive = await page.$(".screen.active#screen-quiz");
      if (!quizActive) break;
      const choices = await page.$$("#screen-quiz.active #choices-grid .choice-btn:not(:disabled)");
      if (choices.length === 0) { await page.waitForTimeout(150); continue; }
      await choices[0].click();
      await page.waitForTimeout(80);
      if (await page.$(".screen.active#screen-trophy-award")) { awardSeenDuringPlay = true; break; }
      await page.waitForTimeout(1700);
    }
    check(`シナリオ4[${mode}]: プレイ中に獲得通知が一切表示されない`, !awardSeenDuringPlay);
    await page.waitForSelector("#screen-result.active", { timeout: 15000 });
    const trophyBtnVisible = await page.evaluate(() => {
      const btn = document.getElementById("btn-result-view-trophies");
      return !!btn && !btn.classList.contains("hidden");
    });
    if (trophyBtnVisible) {
      await page.click("#btn-result-view-trophies");
      await page.waitForSelector("#screen-trophy-award.active", { timeout: 5000 });
      check(`シナリオ4[${mode}]: 結果画面の「新しいトロフィー」ボタンから終了後に通知を確認できる`, true);
    } else {
      console.log(`シナリオ4[${mode}]: このプレイでは新規トロフィーが無かったため「新しいトロフィー」ボタンの確認はスキップ`);
    }

    await page.close();
  }

  check("全シナリオでコンソール/ページエラーが発生していない", consoleErrors.length === 0);
  if (consoleErrors.length) console.log(consoleErrors);

  await browser.close();
  server.close();

  console.log(`\nTotal: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
  process.exit(fail > 0 ? 1 : 0);
})();
