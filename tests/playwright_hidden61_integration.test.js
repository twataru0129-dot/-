// ==========================================================
// 隠しトロフィー61種類(#195〜255、第2段階)の統合テスト。
// 実際のゲーム処理経路(FindCountryModule.simulateTapForTest = 本番の
// handleTapと同一関数)を通して、以下を確認する:
// - プレイ中に新しい61種類の獲得条件を満たしても、通知・ポップアップ・
//   画面停止が一切発生しない(既存トロフィーの通知経路とは完全に分離)
// - 条件を満たした瞬間にStorageへ即時保存され、途中中断しても保持される
// - 途中中断では最終得点系(#195〜228)が絶対に獲得されない
// - 既存トロフィー(例: No.159)は新61種類の追加後も変わらず即時に
//   獲得・保存される(全クイズモードのトロフィー獲得通知タイミング統一
//   (2026年追加)により、通知自体はプレイ中には表示されず、結果画面への
//   遷移後にまとめて表示される。既存の判定・保存経路に影響が無いことの確認)
//
// 実行方法: node tests/playwright_hidden61_integration.test.js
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

async function clickNext(page) {
  await page.click("#findcountry-quiz-next");
  await page.waitForTimeout(150);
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

async function getHiddenAwardedIdsThisPlay(page) {
  return page.evaluate(() => FindCountryModule.getHiddenAwardedIdsThisPlay());
}

async function proceedPastNameEntryIfShown(page) {
  const nameEntryActive = await page.$(".screen.active#screen-findcountry-rankin");
  if (nameEntryActive) {
    await page.click("#findcountry-rankin-continue");
    await page.waitForTimeout(200);
  }
}

// 現在の問題を正解タップで確定し、「次の問題へ」/「結果を見る」を押して
// 進める(名前入力・トロフィー獲得通知が挟まっても自動で抜ける)。
async function answerCorrectAndAdvance(page) {
  await tapCorrect(page);
  await page.waitForTimeout(150);
  await drainTrophyAwardScreens(page);
  await clickNext(page);
  await proceedPastNameEntryIfShown(page);
  await drainTrophyAwardScreens(page);
}

// パスして次の問題へ進める(警告なき連続1000点の記録を意図的に途切れさせる
// ための捨て問題用。pass自体は0点扱いになり、#229のような「○問連続1000点」
// 系の条件がウォームアップ中に偶然成立してしまうのを防ぐ)
async function passAndAdvance(page) {
  await page.click("#findcountry-quiz-pass");
  await page.waitForTimeout(150);
  await drainTrophyAwardScreens(page);
  await clickNext(page);
  await proceedPastNameEntryIfShown(page);
  await drainTrophyAwardScreens(page);
}

// globe.gl(3D地球儀)はページ内で最初に開いたときだけ初期化コストがかかり、
// その間も制限時間タイマーは動き続けるため、「○問連続1,000点」のような
// 時間に厳しい条件を計測する前に、使い捨てのプレイを1コース分行って
// 地球儀を温めておく(tests/playwright_findcountry_nomiss_record_logic.test.js
// のwarmUpGlobe()と同じ対策)。このプレイ自体はコレクションを更新するため、
// No.159「地図への第一歩」はこの使い捨てプレイの中で獲得される。
// なおこのコースは正解数ベースでクリア判定されるため(パスは消化数に
// 数えない)、2問正解するたびに1回パスを挟んで連続1000点の記録を途切れさせ
// (#229等の「○問連続」系が使い捨てコース自体で先取りされるのを防ぐ)、
// 結果画面に到達するまで続ける(問題数は固定の5問決め打ちにしない)
async function warmUpGlobe(page) {
  for (let i = 0; i < 20; i++) {
    const onResult = await page.$(".screen.active#screen-findcountry-result");
    if (onResult) break;
    await answerCorrectAndAdvance(page);
    const onResultAfter1 = await page.$(".screen.active#screen-findcountry-result");
    if (onResultAfter1) break;
    await answerCorrectAndAdvance(page);
    const onResultAfter2 = await page.$(".screen.active#screen-findcountry-result");
    if (onResultAfter2) break;
    await passAndAdvance(page);
  }
  await page.click("#btn-findcountry-result-retry");
  await page.waitForSelector("#screen-map.findcountry-mode", { timeout: 15000 });
  await page.waitForTimeout(300);
}

(async () => {
  const consoleErrors = [];
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // テストA: 隠しトロフィー#229「エンペラータイム」(3問連続1000点)を
  // 実タップ経路で達成しても、通知・ポップアップ・画面停止が一切
  // 発生しないことを確認する。同じプレイの最初の正解はNo.159(既存、
  // プレイ中は即時付与されるが通知は保留される)にも該当するため、
  // まずそちらも通知が出ないことを確認してから、その後の3問連続1000点でも
  // 通知が出ないことを見る
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await startCourse(page, base, 0, 5); // 初級5問

    check("テストA前提: #229は開始時点で未獲得", (await isEarned(page, "trophy_229")) === false);

    // 使い捨ての1コース分(1問目)で、既存のNo.159(「地図への第一歩」、
    // 初めての正解)が新61種類の追加後も変わらず即時に獲得・保存される
    // ことを確認する。全クイズモードのトロフィー獲得通知タイミング統一
    // (2026年追加)により、通知自体はプレイ中には表示されず、結果画面への
    // 遷移が完了するまで保留される(保留中の通知は、直後のanswerCorrect
    // AndAdvance/passAndAdvance内のdrainTrophyAwardScreens呼び出しで
    // 結果到達後にまとめて処理される)。この1問目はヘッドレスブラウザの
    // 地球儀コールドスタート分の時間を含むため得点の速さは問わない
    await tapCorrect(page);
    await page.waitForTimeout(150);
    const awardDuringPlay = await page.$(".screen.active#screen-trophy-award");
    check("テストA: No.159獲得直後もプレイ中は通知が表示されない(新61種類の追加後も統一仕様を維持)", !awardDuringPlay);
    const activeAfterNo159 = await page.$eval(".screen.active", (el) => el.id);
    check("テストA: No.159獲得直後も画面はscreen-mapのまま", activeAfterNo159 === "screen-map");
    check("テストA: それでもNo.159は内部的には即時に獲得・保存されている", (await isEarned(page, "trophy_159")) === true);
    await drainTrophyAwardScreens(page);
    await clickNext(page);
    await proceedPastNameEntryIfShown(page);
    await drainTrophyAwardScreens(page);

    // PR #210追加修正: No.159確認用の1問目(1,000点になり得る)の直後に
    // ウォームアップループを始めると、ループ側の「2問正解ごとにパスを
    // 挟む」対策が効く前に、この1問目+ループの最初の2問で偶然3問連続
    // 1,000点が成立し、#229がこの使い捨てプレイ中に先取りされてしまう
    // ことがある(実際にgetResults()ベースの検証で検出された)。ループに
    // 入る前に1回パスを挟み、このプレイ内で1,000点が3つ連続しないよう
    // 確実に断ち切っておく
    await passAndAdvance(page);

    // 残りの問題を消化し、同じコースをリトライして地球儀を温め直した状態で
    // 本来の計測(3問連続1000点)を行う。この使い捨てコース自体で偶然
    // 「3問連続1000点」が成立して#229が先取りされないよう、2問正解する
    // たびにパスを挟んで連続記録を途切れさせる(このコースは正解数ベースで
    // クリア判定されるため、パスは消化数に数えない。結果画面に到達するまで続ける)
    for (let i = 0; i < 20; i++) {
      const onResult = await page.$(".screen.active#screen-findcountry-result");
      if (onResult) break;
      await answerCorrectAndAdvance(page);
      const onResultAfter1 = await page.$(".screen.active#screen-findcountry-result");
      if (onResultAfter1) break;
      await answerCorrectAndAdvance(page);
      const onResultAfter2 = await page.$(".screen.active#screen-findcountry-result");
      if (onResultAfter2) break;
      await passAndAdvance(page);
    }
    await page.click("#btn-findcountry-result-retry");
    await page.waitForSelector("#screen-map.findcountry-mode", { timeout: 15000 });
    await page.waitForTimeout(300);

    // PR #210追加修正(項目B/C): #229「エンペラータイム」は「1プレイ中に
    // 3問連続で1,000点」が条件(js/trophy.js)であり、「3問連続正解」では
    // ない。本番から既に公開されているFindCountryModule.getResults()
    // (読み取り専用、本番コードの新規変更ではない)を各回答の直後に
    // 呼び、実際に記録された得点を見てから#229の獲得有無を確認すること
    // で、「本当に根拠どおり3問連続1,000点だったから獲得された」ことを
    // 1問ごとに裏付ける(末尾で一括確認するのではなく、1〜2問目では
    // 未獲得、3問目で初めて獲得されることを、そのつど検証する)
    // 1〜3問目: 3回連続1000点正解し、#229の条件(3問連続1000点)を満たす
    await tapCorrect(page);
    await page.waitForTimeout(150);
    const activeAfter1st = await page.$eval(".screen.active", (el) => el.id);
    check("テストA: 1問目正解後も画面はscreen-mapのまま(新61種類による画面停止なし)", activeAfter1st === "screen-map");
    const results1 = await page.evaluate(() => FindCountryModule.getResults());
    check("テストA(回答直後にgetResults()で確認): 1問目の実得点が1,000点だった", results1[0] && results1[0].points === 1000);
    check("テストA: 1問目終了時点では(まだ1問しか正解していないため)#229は未獲得", (await isEarned(page, "trophy_229")) === false);
    await drainTrophyAwardScreens(page);
    await clickNext(page);

    await tapCorrect(page);
    await page.waitForTimeout(150);
    const activeAfter2nd = await page.$eval(".screen.active", (el) => el.id);
    check("テストA: 2問目正解後も画面はscreen-mapのまま(新61種類による画面停止なし)", activeAfter2nd === "screen-map");
    const results2 = await page.evaluate(() => FindCountryModule.getResults());
    check("テストA(回答直後にgetResults()で確認): 2問目の実得点も1,000点だった", results2[1] && results2[1].points === 1000);
    check("テストA: 2問目終了時点でも(まだ2連続のため)#229は未獲得", (await isEarned(page, "trophy_229")) === false);
    await drainTrophyAwardScreens(page);
    await clickNext(page);

    await tapCorrect(page);
    await page.waitForTimeout(150);
    const activeAfter3rd = await page.$eval(".screen.active", (el) => el.id);
    check("テストA: #229の条件を満たす3問目正解後も通知・画面停止が発生しない(screen-mapのまま)", activeAfter3rd === "screen-map");
    const results3 = await page.evaluate(() => FindCountryModule.getResults());
    check(
      "テストA(回答直後にgetResults()で確認): #229判定の根拠となった1〜3問目が実際に記録上も3問連続1,000点だった",
      results3.length === 3 && results3.every((r) => r.points === 1000)
    );

    check("テストA: 3問連続1,000点が成立した3問目正解直後に#229が実際に獲得される(即時保存)", (await isEarned(page, "trophy_229")) === true);
    // 固定waitForTimeoutだと高負荷時にまれに間に合わないため(既知のタイミング
    // 依存の揺れ。今回のプロフィール機能とは無関係)、実際にidが積まれるまで
    // 条件ベースで待つ(検証内容自体は変更しない。最大3秒待っても積まれて
    // いなければ、それはテストが本来検出すべき不具合として失敗させる)
    const hiddenIds = await page.waitForFunction(
      () => {
        const ids = FindCountryModule.getHiddenAwardedIdsThisPlay();
        return ids.includes("trophy_229") ? ids : false;
      },
      null,
      { timeout: 3000 }
    ).then((handle) => handle.jsonValue()).catch(() => getHiddenAwardedIdsThisPlay(page));
    check("テストA: getHiddenAwardedIdsThisPlay()で#229の新規獲得を取得できる", Array.isArray(hiddenIds) && hiddenIds.includes("trophy_229"));

    await page.close();
  }

  // ========================================================
  // テストB: 隠しトロフィーを獲得した直後に途中中断しても、獲得状態が
  // 保持されることを確認する(保存はawardIfNewが即時に行うため、本来は
  // 画面遷移と無関係のはずだが、実際のUIの終了ボタン経路で確認する)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await startCourse(page, base, 0, 5);
    await warmUpGlobe(page); // 地球儀のコールドスタート分を本来の計測から除く

    await tapCorrect(page);
    await drainTrophyAwardScreens(page);
    await clickNext(page);
    await tapCorrect(page);
    await drainTrophyAwardScreens(page);
    await clickNext(page);
    await tapCorrect(page);
    await page.waitForTimeout(150);
    check("テストB前提: #229が獲得済みになっている", (await isEarned(page, "trophy_229")) === true);

    // 終了ボタンで中断する(自前のconfirm-modal)
    await drainTrophyAwardScreens(page);
    await page.click("#findcountry-quiz-back");
    await page.waitForSelector("#confirm-modal:not(.hidden)", { timeout: 5000 });
    await page.click("#confirm-modal-yes");
    await page.waitForTimeout(300);

    check("テストB: 中断後も#229の獲得状態がTrophyModule.isEarned()で保持される", (await isEarned(page, "trophy_229")) === true);
    const stillEarnedAfterReload = await page.evaluate(() => {
      // プロフィール機能(第1段階)導入後、このキーはプロフィールごとに
      // 分離されるため、固定の"wfq_v1_"ではなくSTORAGE_PREFIXを参照する
      const raw = localStorage.getItem(STORAGE_PREFIX + "trophy_earned");
      if (!raw) return false;
      const data = JSON.parse(raw);
      return !!(data.earned && data.earned.trophy_229 && data.earned.trophy_229.earnedAt);
    });
    check("テストB: localStorageの保存データにも#229のearnedAtが残っている", stillEarnedAfterReload === true);

    await page.close();
  }

  // ========================================================
  // テストC: 途中中断では最終得点系(#195〜228)が絶対に獲得されない
  // (クリアもゲームオーバーもしていない状態で、たとえ合計得点が
  // 偶然条件に近い値になっていても判定自体が行われないことを、
  // 実際の中断操作で確認する)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await startCourse(page, base, 0, 5);

    // 5問コースのうち3問だけ正解し(クリアに届かない)、中断する
    await tapCorrect(page);
    await drainTrophyAwardScreens(page);
    await clickNext(page);
    await tapCorrect(page);
    await drainTrophyAwardScreens(page);
    await clickNext(page);
    await tapCorrect(page);
    await page.waitForTimeout(150);
    await drainTrophyAwardScreens(page);

    await page.click("#findcountry-quiz-back");
    await page.waitForSelector("#confirm-modal:not(.hidden)", { timeout: 5000 });
    await page.click("#confirm-modal-yes");
    await page.waitForTimeout(300);

    const anyFinalScoreEarned = await page.evaluate(() => {
      for (let n = 195; n <= 228; n++) {
        if (TrophyModule.isEarned("trophy_" + n)) return n;
      }
      return null;
    });
    check("テストC: 途中中断では最終得点系(#195〜228)が1件も獲得されない", anyFinalScoreEarned === null);

    await page.close();
  }

  // ========================================================
  // テストD(PR #210追加修正: ご指示に基づきPlaywright Clock API
  // (pauseAt/runFor)を追加調査した。「install()をページ読込前に行い、
  // コース開始・地球儀canvas準備完了の直後に余計な待機を挟まずrunFor()
  // を呼ぶ」手順では単発実行で高精度な結果(誤差0.5%未満)が得られたが、
  // 同じ手順をこのテストの実構成(コース完走まで進める)で複数回
  // 再現しようとしたところ、runFor()の呼び出しそのものがページの
  // クラッシュ・強制終了を引き起こすことを約半数の試行で確認した
  // (verification_logs/clock_investigation/probe_clock6〜9b)。これは
  // 本プロジェクトが既にテスト4で記録していた「clockの時間操作はglobe.gl
  // のrAF駆動レンダリングと衝突する」という既知の懸念を、実際のページ
  // クラッシュという、より深刻な形で裏付ける結果であり、「無理に実装
  // せず調査結果と代替案を報告する」というご指示に基づき、精度は一歩
  // 譲るが安定して動作することが既に確認済みの実時間待ち(クロック偽装
  // なし。テスト4の実時間21秒待ちと同じ考え方)を今回も採用する。
  //
  // 3問連続1,000点の記録を、本物の時間経過(約4秒)による970点前後の
  // 正解(不正解ではない)で意図的に途切れさせた場合、#229が誤って
  // 早期獲得されないこと、その後にあらためて正真正銘の3問連続1,000点を
  // 成立させた場合は正しく獲得されることを、本番から既に公開されている
  // FindCountryModule.getResults()(読み取り専用、本番コードの新規変更
  // ではない)で各回答の直後に実得点を確認しながら検証する
  // ========================================================
  let pageD;
  try {
    const page = (pageD = await newPage(browser, consoleErrors));
    await startCourse(page, base, 0, 10); // 初級10問(6問分の余裕を確保)
    await warmUpGlobe(page);

    // 1問目: 即タップで1,000点
    await tapCorrect(page);
    let results = await page.evaluate(() => FindCountryModule.getResults());
    check("テストD(回答直後にgetResults()で確認): 1問目の実得点が1,000点", results[0] && results[0].points === 1000);
    check("テストD: 1問目終了時点では(まだ1問しか正解していないため)#229は未獲得", (await isEarned(page, "trophy_229")) === false);
    await drainTrophyAwardScreens(page);
    await clickNext(page);

    // 2問目: 即タップで1,000点
    await tapCorrect(page);
    results = await page.evaluate(() => FindCountryModule.getResults());
    check("テストD(回答直後にgetResults()で確認): 2問目の実得点も1,000点", results[1] && results[1].points === 1000);
    check("テストD: 2問目終了時点でも(まだ2連続のため)#229は未獲得", (await isEarned(page, "trophy_229")) === false);
    await drainTrophyAwardScreens(page);
    await clickNext(page);

    // 3問目: 約4秒の実時間待ちの後に正解(1,000点未満、ただし不正解ではない)
    await page.waitForTimeout(4000);
    await tapCorrect(page);
    results = await page.evaluate(() => FindCountryModule.getResults());
    const q3 = results[2];
    check("テストD(回答直後にgetResults()で確認): 3問目は不正解ではなく正解で、かつ1,000点未満だった(ストリーク破壊の根拠)", q3 && q3.result === "correct" && q3.points < 1000 && q3.points > 0);
    check("テストD: 3問連続1,000点がストリーク破壊(3問目が1,000点未満)により未成立のため#229は未獲得", (await isEarned(page, "trophy_229")) === false);
    await drainTrophyAwardScreens(page);
    await clickNext(page);

    // 4問目: あらためて即タップの3問連続1,000点の1問目
    await tapCorrect(page);
    results = await page.evaluate(() => FindCountryModule.getResults());
    check("テストD(回答直後にgetResults()で確認): 4問目(新しい連続の1問目)の実得点が1,000点", results[3] && results[3].points === 1000);
    check("テストD: 4問目終了時点では(新しい連続はまだ1問のため)#229は未獲得", (await isEarned(page, "trophy_229")) === false);
    await drainTrophyAwardScreens(page);
    await clickNext(page);

    // 5問目: 新しい連続の2問目
    await tapCorrect(page);
    results = await page.evaluate(() => FindCountryModule.getResults());
    check("テストD(回答直後にgetResults()で確認): 5問目(新しい連続の2問目)の実得点も1,000点", results[4] && results[4].points === 1000);
    check("テストD: 5問目終了時点でも(新しい連続はまだ2問のため)#229は未獲得", (await isEarned(page, "trophy_229")) === false);
    await drainTrophyAwardScreens(page);
    await clickNext(page);

    // 6問目: 新しい連続の3問目。ここで初めて3問連続1,000点が成立する
    await tapCorrect(page);
    results = await page.evaluate(() => FindCountryModule.getResults());
    const q456 = results.slice(3, 6).map((r) => r.points);
    check("テストD(回答直後にgetResults()で確認): 4〜6問目が実際に記録上も3問連続1,000点だった(#229獲得の根拠)", q456.length === 3 && q456.every((p) => p === 1000));
    check("テストD: あらためて3問連続1,000点を成立させると#229が正しく獲得される", (await isEarned(page, "trophy_229")) === true);
  } catch (e) {
    check(`テストD: 予期しない例外が発生せずに完走する (${e && e.message})`, false);
  } finally {
    if (pageD) await pageD.close().catch(() => {});
  }

  check("全テストでコンソール/ページエラーが発生していない", consoleErrors.length === 0);
  if (consoleErrors.length) console.log("consoleErrors:", consoleErrors);

  await browser.close();
  server.close();
  console.log(`\nTotal: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
  process.exit(fail > 0 ? 1 : 0);
})();
