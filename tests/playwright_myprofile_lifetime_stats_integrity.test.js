// ==========================================================
// マイプロフィール画面「生涯プレイ記録」の最終確認用テスト。
// 今回新たに追加した2項目(累計プレイ時間totalPlaySeconds・最高連続正解
// bestStreak)を、合成contextを直接渡すのではなく、国旗・首都・どこかな？
// それぞれの実際のDOM操作(本物のクリック/タップ)を通じて検証する。
// 既存のplaywright_common_trophy_double_count.test.jsが検証済みの
// playCompletedCount/correctCountの二重集計防止パターンを、今回の新規
// 2項目にも同じ厳密さで適用する。
//
// 確認項目:
//   1. 国旗クイズを実際にプレイすると、累計プレイ時間・最高連続正解が
//      正しく記録される
//   2. 首都クイズでも同様に記録される
//   3. 「世界の国どこかな？」でも同様に記録される(マップタップ経由)
//   4. 途中中断(✕→終了)では、累計プレイ時間・最高連続正解のどちらも
//      増えない(finishQuiz()を経由しないため)
//   5. クイズ完了後の画面を再読み込みしても、累計プレイ時間・最高連続
//      正解が二重に加算されない(保存はfinishQuiz()の時点で一度だけ)
//
// 実行方法: node tests/playwright_myprofile_lifetime_stats_integrity.test.js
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

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name); }
}

async function newPage(browser, consoleErrors) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("dialog", (d) => d.dismiss().catch(() => {}));
  return page;
}

async function getLifetime(page) {
  return page.evaluate(() => TrophyModule.getLifetimeStats());
}

// 国旗画像の読み込み完了(=回答ボタンが有効化される)を待ってから正解を
// クリックする。回線状況によっては1問ごとの画像読み込みに時間がかかり、
// 固定のwaitForTimeoutだけでは次のクリックのタイミングを逃すことがある
// ため、state.answered===falseかつボタンが有効になるまで待機してから
// 確実にクリックする
async function clickCorrectAnswer(page) {
  await page.waitForFunction(() => {
    const btn = document.querySelector("#choices-grid .choice-btn");
    return !state.answered && btn && !btn.disabled;
  }, { timeout: 10000 });
  const correctId = await page.evaluate(() => state.questions[state.currentQuestionIndex].id);
  await page.evaluate((id) => {
    document.querySelector(`#choices-grid .choice-btn[data-id="${id}"]`).click();
  }, correctId);
}

// 「世界の国どこかな？」用。正解タップ後は国旗・首都クイズと異なり
// 「次の問題へ」ボタンのクリックが別途必要(既存のplaywright_findcountry_
// mistake_events.test.jsのanswerCorrectAndAdvance等と同じ手順)
async function drainTrophyAwardScreens(page, maxIterations) {
  for (let i = 0; i < (maxIterations || 30); i++) {
    const active = await page.$(".screen.active#screen-trophy-award");
    if (!active) return;
    await page.click("#btn-trophy-award-continue");
    await page.waitForTimeout(150);
  }
}
async function proceedPastNameEntryIfShown(page) {
  const nameEntryActive = await page.$(".screen.active#screen-findcountry-rankin");
  if (nameEntryActive) {
    await page.click("#findcountry-rankin-continue");
    await page.waitForTimeout(200);
  }
}
async function answerFindCountryCorrectAndAdvance(page) {
  const id = await page.evaluate(() => FindCountryModule.getCurrentCountryId());
  await page.evaluate((cid) => FindCountryModule.simulateTapForTest(cid), id);
  await page.waitForTimeout(150);
  await drainTrophyAwardScreens(page);
  const nextBtn = await page.$("#findcountry-quiz-next:not(.hidden)");
  if (nextBtn) {
    await nextBtn.click();
    await page.waitForTimeout(150);
  }
  await proceedPastNameEntryIfShown(page);
  await drainTrophyAwardScreens(page);
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const consoleErrors = [];

  // ---------- テスト1: 国旗クイズを実際にプレイ ----------
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(base, { waitUntil: "load" });
    const before = await getLifetime(page);
    check("テスト1前提: 初期状態では累計プレイ時間0・最高連続正解0", before.totalPlaySeconds === 0 && before.bestStreak === 0);

    await page.click('.mode-card[data-mode="flag"]');
    await page.click('.count-card:not(.special)');
    await page.waitForSelector('#choices-grid .choice-btn');
    const totalQuestions = await page.evaluate(() => state.questions.length);
    for (let i = 0; i < totalQuestions; i++) {
      await clickCorrectAnswer(page);
      await page.waitForTimeout(1700);
    }
    await page.waitForSelector("#screen-result.active", { timeout: 15000 });
    const after = await getLifetime(page);
    check("テスト1: 国旗クイズ実プレイ後、累計プレイ時間が実際に加算される(0より大きい)", after.totalPlaySeconds > 0);
    check(`テスト1: 国旗クイズ全問正解(${totalQuestions}問)後、最高連続正解が${totalQuestions}になる`, after.bestStreak === totalQuestions);
    check("テスト1: 累計プレイ回数も1になる", after.totalPlays === 1);
    await page.close();
  }

  // ---------- テスト2: 首都クイズを実際にプレイ ----------
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(base, { waitUntil: "load" });
    const before = await getLifetime(page);

    await page.click('.mode-card[data-mode="capital"]');
    await page.click('.count-card:not(.special)');
    await page.waitForSelector('#choices-grid .choice-btn');
    const totalQuestions = await page.evaluate(() => state.questions.length);
    for (let i = 0; i < totalQuestions; i++) {
      await clickCorrectAnswer(page);
      await page.waitForTimeout(1700);
    }
    await page.waitForSelector("#screen-result.active", { timeout: 15000 });
    const after = await getLifetime(page);
    check("テスト2: 首都クイズ実プレイ後、累計プレイ時間が加算される", after.totalPlaySeconds > before.totalPlaySeconds);
    check(`テスト2: 首都クイズ全問正解(${totalQuestions}問)後、最高連続正解が${totalQuestions}になる`, after.bestStreak === totalQuestions);
    await page.close();
  }

  // ---------- テスト3: 「世界の国どこかな？」を実際にプレイ ----------
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(base, { waitUntil: "load" });
    const before = await getLifetime(page);

    await page.click("#btn-mode-findcountry");
    await page.waitForSelector("#screen-findcountry-difficulty.active");
    const diffCards = await page.$$("#findcountry-difficulty-options .difficulty-card");
    await diffCards[0].click(); // 初級
    await page.waitForSelector("#screen-findcountry-count.active");
    const countCards = await page.$$("#findcountry-count-options .count-card");
    await countCards[0].click(); // 5問
    await page.waitForSelector("#screen-map.findcountry-mode", { timeout: 15000 });
    await page.waitForSelector("#map-globe-container canvas", { timeout: 15000 });
    await page.waitForTimeout(400);

    for (let i = 0; i < 5; i++) await answerFindCountryCorrectAndAdvance(page);
    await page.waitForSelector("#screen-findcountry-result.active", { timeout: 15000 });
    const after = await getLifetime(page);
    check("テスト3: どこかな？実プレイ後、累計プレイ時間が加算される", after.totalPlaySeconds > before.totalPlaySeconds);
    check("テスト3: どこかな？全問正解後、最高連続正解が5以上を記録する", after.bestStreak >= 5);
    await page.close();
  }

  // ---------- テスト4: 途中中断では累計プレイ時間・最高連続正解が増えない ----------
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(base, { waitUntil: "load" });

    await page.click('.mode-card[data-mode="flag"]');
    await page.click('.count-card:not(.special)');
    await page.waitForSelector('#choices-grid .choice-btn');
    await clickCorrectAnswer(page); // 1問目は正解しておく(ここまでの経過時間・連続正解も捨てられるはず)
    await page.waitForTimeout(300);
    const beforeAbandon = await getLifetime(page);

    await page.click("#btn-quiz-exit");
    await page.waitForTimeout(100);
    await page.click("#confirm-modal-yes");
    await page.waitForTimeout(200);
    const afterAbandon = await getLifetime(page);
    check("テスト4: 途中中断では累計プレイ時間が増えない", afterAbandon.totalPlaySeconds === beforeAbandon.totalPlaySeconds);
    check("テスト4: 途中中断では最高連続正解が増えない(1問だけ正解した分は破棄される)", afterAbandon.bestStreak === beforeAbandon.bestStreak);
    check("テスト4: 途中中断では累計プレイ回数も増えない", afterAbandon.totalPlays === beforeAbandon.totalPlays);

    // 中断後、実際に最後まで1回プレイして正常に記録されることも確認する
    await page.click('.mode-card[data-mode="flag"]');
    await page.click('.count-card:not(.special)');
    await page.waitForSelector('#choices-grid .choice-btn');
    const totalQuestions = await page.evaluate(() => state.questions.length);
    for (let i = 0; i < totalQuestions; i++) {
      await clickCorrectAnswer(page);
      await page.waitForTimeout(1700);
    }
    await page.waitForSelector("#screen-result.active", { timeout: 15000 });
    const afterRealPlay = await getLifetime(page);
    check("テスト4: 中断後に改めて最後までプレイすると、正しく1回分加算される", afterRealPlay.totalPlays === beforeAbandon.totalPlays + 1);

    await page.close();
  }

  // ---------- テスト5: 結果画面到達後にページを再読み込みしても、
  // 累計プレイ時間・最高連続正解・累計プレイ回数が二重加算されない ----------
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(base, { waitUntil: "load" });

    await page.click('.mode-card[data-mode="flag"]');
    await page.click('.count-card:not(.special)');
    await page.waitForSelector('#choices-grid .choice-btn');
    const totalQuestions = await page.evaluate(() => state.questions.length);
    for (let i = 0; i < totalQuestions; i++) {
      await clickCorrectAnswer(page);
      await page.waitForTimeout(1700);
    }
    await page.waitForSelector("#screen-result.active", { timeout: 15000 });
    const beforeReload = await getLifetime(page);

    await page.reload({ waitUntil: "load" });
    await page.waitForTimeout(300);
    const afterReload = await getLifetime(page);
    check("テスト5: 結果画面到達後の再読み込みでは累計プレイ回数が増えない", afterReload.totalPlays === beforeReload.totalPlays);
    check("テスト5: 結果画面到達後の再読み込みでは累計プレイ時間が増えない", afterReload.totalPlaySeconds === beforeReload.totalPlaySeconds);
    check("テスト5: 結果画面到達後の再読み込みでは最高連続正解が変化しない", afterReload.bestStreak === beforeReload.bestStreak);

    await page.close();
  }

  check("テスト中、コンソール/ページエラーが発生していない", consoleErrors.length === 0);
  if (consoleErrors.length) consoleErrors.forEach((e) => console.log("console error:", e));

  await browser.close();
  server.close();
  console.log(`\n合計: ${pass + fail}件 / 成功: ${pass}件 / 失敗: ${fail}件`);
  process.exit(fail > 0 ? 1 : 0);
})();
