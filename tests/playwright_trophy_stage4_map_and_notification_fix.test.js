// ==========================================================
// 販売前総合品質点検 第4段階 TR-02・TR-03 専用テスト。
//
// TR-02: js/app.js の「四つの扉」(#403)。世界地図を最後に使った「その
// 瞬間」に即時付与されること。かつ、地図を開いた直後に通知演出で遮らず
// (既存の通知保留キューに積むだけ)、トップ画面に戻った際に自動的に
// 通知されること。
//
// TR-03: js/puzzle.js の謎解き正解時トロフィー通知。共通トロフィーの
// 連鎖で同時に獲得された、専用演出(最大1件)に収まりきらない残りのid
// (例: #395)を取りこぼさず、既存の通知保留キューへ渡すこと。
//
// 実行方法: node tests/playwright_trophy_stage4_map_and_notification_fix.test.js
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

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name); }
}

async function newPage(browser, consoleErrors) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

(async () => {
  const consoleErrors = [];
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // TR-02: ホーム画面の「世界地図」カードを開くことが「四つの扉」の
  // 最後の条件になる場合、その場で即時付与され、地図を開いた直後は
  // 通知演出で遮られず、トップ画面へ戻った時点で自動的に通知されること
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(base, { waitUntil: "load" });

    // 地図以外の4条件を既存の正規API(recordCommonModeUsed、本番コードが
    // 実際に呼ぶのと同じ関数)で先に満たしておく
    await page.evaluate(() => {
      ["flag", "capital", "findcountry", "encyclopedia"].forEach((k) => TrophyModule.recordCommonModeUsed(k));
    });
    const before = await page.evaluate(() => TrophyModule.isEarned("trophy_403"));
    check("TR-02 前提: 地図以外の4条件だけでは#403はまだ未獲得", before === false);

    await page.click("#btn-mode-map");
    await page.waitForSelector("#screen-map.active", { timeout: 10000 });

    const afterMapOpen = await page.evaluate(() => TrophyModule.isEarned("trophy_403"));
    check("TR-02(修正の核心): 地図を開いた直後に#403が即時付与される(修正前は救済判定が走るまで未獲得のままだった)", afterMapOpen === true);

    const screenRightAfterOpen = await page.evaluate(() => document.querySelector(".screen.active").id);
    check("TR-02: 即時付与されても地図を開いた直後の画面(screen-map)のまま、通知演出で遮られない", screenRightAfterOpen === "screen-map");
    const pendingRightAfterOpen = await page.evaluate(() => (TrophyModule.drainPendingTrophyNotifications ? TrophyModule.drainPendingTrophyNotifications() : null));
    // drainPendingTrophyNotifications は呼ぶと消費してしまうため、消費した
    // 内容がtrophy_403を含んでいたことを確認したうえで、テスト用に戻す
    check("TR-02: #403の通知は保留キューに積まれている(地図操作を遮る即時通知ではない)", Array.isArray(pendingRightAfterOpen) && pendingRightAfterOpen.includes("trophy_403"));
    await page.evaluate((ids) => TrophyModule.queuePendingTrophyNotification(ids), pendingRightAfterOpen);

    // トップ画面へ戻ると、保留中の通知が既存の安全策(showScreen側)で
    // 自動的に表示されること
    await page.click("#btn-map-back");
    await page.waitForSelector("#screen-trophy-award.active, #screen-trophy-legend.active, #screen-top.active", { timeout: 10000 });
    const screenAfterBack = await page.evaluate(() => document.querySelector(".screen.active").id);
    check("TR-02: トップ画面へ戻った時点で保留中の#403が自動的に通知される", screenAfterBack === "screen-trophy-award" || screenAfterBack === "screen-trophy-legend");

    check("TR-02: ここまででコンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // TR-02 否定側: 他の4条件のうち1つでも欠けていれば、地図を開いても
  // #403は付与されないこと
  // ========================================================
  {
    const localErrors = [];
    const page = await newPage(browser, localErrors);
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => {
      ["flag", "capital", "findcountry"].forEach((k) => TrophyModule.recordCommonModeUsed(k)); // encyclopediaをあえて欠かす
    });
    await page.click("#btn-mode-map");
    await page.waitForSelector("#screen-map.active", { timeout: 10000 });
    const earned = await page.evaluate(() => TrophyModule.isEarned("trophy_403"));
    check("TR-02否定側: 世界図鑑の利用が欠けている間は、地図を開いても#403は付与されない", earned === false);
    await page.close();
  }

  // ========================================================
  // TR-03: 謎解き正解時、共通トロフィーの連鎖で専用演出枠(最大1件)に
  // 収まりきらない共通トロフィーが同時獲得されても、取りこぼさず既存の
  // 通知保留キューへ渡されること
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    // 累計獲得数のしきい値10個に対し、世界図鑑から9件を正規経路で
    // あらかじめ満たしておく(監査証跡notification_reproduction.jsonと
    // 同じ再現条件)
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => {
      TrophyModule.getAllDefinitions().filter((d) => d.mode === "encyclopedia").slice(0, 9).forEach((d) => TrophyModule.awardIfNew(d.id));
    });
    const before395 = await page.evaluate(() => TrophyModule.isEarned("trophy_395"));
    check("TR-03 前提: 9件獲得時点では#395はまだ未獲得", before395 === false);

    // ?puzzleDev=1の開発用入口でpuzzle-01を直接開く(既存Playwrightテスト
    // (playwright_puzzle_trophy_award.test.js)と同じ既存の正規な試験用導線)
    await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-trophy-list");
    await page.waitForSelector("#screen-trophy-list.active");
    await page.click("#btn-dev-puzzle-entry");
    await page.waitForSelector('.puzzle-dev-question-btn[data-question-id="puzzle-01"]');
    await page.click('.puzzle-dev-question-btn[data-question-id="puzzle-01"]');
    await page.waitForSelector("#screen-puzzle-flag-select.active");
    await page.waitForTimeout(200);

    const answerIds = await page.evaluate(() => PUZZLE_QUESTIONS_BY_ID["puzzle-01"].answerIds.slice());
    for (const id of answerIds) {
      await page.click(`.puzzle-flag-card[data-id="${id}"]`);
    }
    await page.click("#puzzle-answer-submit");
    await page.waitForSelector("#screen-puzzle-trophy-award.active", { timeout: 10000 });

    const awardName = await page.$eval("#puzzle-award-name", (el) => el.textContent);
    check("TR-03: 謎解き自身の専用演出(1件)が表示される(複数件をこの画面に詰め込んでいない)", !!awardName && awardName.length > 0);

    const saved395 = await page.evaluate(() => TrophyModule.isEarned("trophy_395"));
    check("TR-03: #395(共通トロフィー)自体はこの時点で正しく保存されている(awardIfNew自体は修正前から正しく動いていた)", saved395 === true);

    const pendingIds = await page.evaluate(() => TrophyModule.drainPendingTrophyNotifications());
    check("TR-03(修正の核心): 専用演出に表示しきれなかった#395が、通知保留キューに取りこぼさず積まれている(修正前はここが空だった)", Array.isArray(pendingIds) && pendingIds.includes("trophy_395"));
    await page.evaluate((ids) => TrophyModule.queuePendingTrophyNotification(ids), pendingIds);

    // 専用演出を閉じ、国旗選択画面(戻り先)を経て、最終的にトップ画面へ
    // 戻った時点で#395が自動的に通知されること
    await page.click("#btn-puzzle-award-close");
    await page.waitForSelector("#screen-puzzle-flag-select.active");
    await page.click("#btn-puzzle-back");
    await page.waitForSelector("#screen-top.active, #screen-trophy-award.active, #screen-trophy-legend.active", { timeout: 10000 });
    const screenAfter = await page.evaluate(() => document.querySelector(".screen.active").id);
    check("TR-03: トップ画面へ戻った時点で保留中の#395が自動的に通知される", screenAfter === "screen-trophy-award" || screenAfter === "screen-trophy-legend");

    check("TR-03: ここまででコンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  await browser.close();
  server.close();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  process.exit(fail > 0 ? 1 : 0);
})();
