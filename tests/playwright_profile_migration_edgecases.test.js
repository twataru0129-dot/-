// ==========================================================
// プロフィール機能(第1段階): 既存保存データ移行の異常系・境界値テスト。
// - 一部の保存キーしか存在しない場合
// - 壊れた(不正なJSON)保存データがある場合
// - 作成処理が「コピー後・レジストリ書き込み前」で中断された場合の
//   再試行の収束性(同じnextSeqを再利用し、安全に再実行できること)
// 実行方法: node tests/playwright_profile_migration_edgecases.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const MIME = {
  ".html": "text/html", ".js": "application/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".webp": "image/webp", ".geojson": "application/json",
};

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
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const browser = await chromium.launch();
  const consoleErrors = [];
  const base = `http://127.0.0.1:${port}/index.html`;

  try {
    // ==================================================================
    // A. 一部の保存キーしか存在しない場合、存在するものだけが移行される
    // ==================================================================
    const pageA = await newPage(browser, consoleErrors);
    await pageA.goto(base);
    await pageA.waitForSelector("#screen-profile-create.active");
    await pageA.evaluate(() => {
      // best_rateとencyclopedia_visitedだけを用意し、他(earned_titles等)は
      // 一切存在しない状態を再現する
      localStorage.setItem("wfq_v1_best_rate", "0.42");
      localStorage.setItem("wfq_v1_encyclopedia_visited", JSON.stringify({ version: 1, ids: { jp: true } }));
    });
    await pageA.goto(base);
    await pageA.waitForSelector("#screen-profile-create.active");
    await pageA.fill("#profile-create-name-input", "部分移行テスト");
    await pageA.click('.profile-flag-grid-item[data-id="jp"]');
    await pageA.click("#profile-create-submit");
    await pageA.waitForLoadState("load");
    await pageA.waitForSelector("#screen-top.active");
    const partial = await pageA.evaluate(() => ({
      bestRate: Storage.getBestRate("flag"),
      encCount: Storage.getEncyclopediaVisitedCount(),
      titles: Storage.getEarnedTitles("flag"),
      attempts: Storage.getAttempts("flag"),
    }));
    check("存在したキー(best_rate)だけが正しく移行される", partial.bestRate === 0.42);
    check("存在したキー(encyclopedia_visited)だけが正しく移行される", partial.encCount === 1);
    check("存在しなかったキー(titles)は空のまま安全に扱われる", Object.keys(partial.titles).length === 0);
    check("存在しなかったキー(attempts)は0のまま安全に扱われる", partial.attempts === 0);
    await pageA.close();

    // ==================================================================
    // B. 壊れた(不正なJSON)保存データがあっても、移行処理自体は
    //    クラッシュせず、コピーしたうえで各ストア側の既存の破損耐性
    //    (読み込み失敗時は空データ扱い)にそのまま委ねられる
    // ==================================================================
    const pageB = await newPage(browser, consoleErrors);
    await pageB.goto(base);
    await pageB.waitForSelector("#screen-profile-create.active");
    await pageB.evaluate(() => {
      localStorage.setItem("wfq_v1_trophy_earned", "{これは不正なJSONです");
      localStorage.setItem("wfq_v1_best_rate", "0.77");
    });
    await pageB.goto(base);
    await pageB.waitForSelector("#screen-profile-create.active");
    await pageB.fill("#profile-create-name-input", "破損データテスト");
    await pageB.click('.profile-flag-grid-item[data-id="fr"]');
    await pageB.click("#profile-create-submit");
    await pageB.waitForLoadState("load");
    await pageB.waitForSelector("#screen-top.active", { timeout: 5000 });
    const corrupted = await pageB.evaluate(() => ({
      bestRate: Storage.getBestRate("flag"),
      trophyEarnedCount: Object.keys(TrophyModule.getEarned()).length,
    }));
    check("壊れたJSONの移行後もアプリがクラッシュせずホーム画面まで進む", true);
    check("壊れていないキー(best_rate)は正常に移行される", corrupted.bestRate === 0.77);
    check("壊れたJSONのトロフィーデータは、既存の破損耐性により安全に0件(空)として扱われる", corrupted.trophyEarnedCount === 0);
    await pageB.close();

    // ==================================================================
    // C. 作成処理の中断・再試行: 「コピー後・レジストリ書き込み前」で
    //    中断されたのと同じ状況を再現し、再試行(同じ名前・国旗で再送信)が
    //    常に最新の(旧データ由来の)正しい値に収束することを確認する
    // ==================================================================
    const pageC = await newPage(browser, consoleErrors);
    await pageC.goto(base);
    await pageC.waitForSelector("#screen-profile-create.active");
    await pageC.evaluate(() => {
      // 旧データ(正しい値)
      localStorage.setItem("wfq_v1_best_rate", "0.95");
      // 「前回の作成試行」が既にコピーだけ完了していたが、レジストリへの
      // 書き込み前にクラッシュした状況を再現する: 1人目のプロフィールIDは
      // 必ず"p1"になる設計のため、"pf1_best_rate"に意図的に古い/誤った
      // 値を直接書き込んでおく。かつ、wfq_v1_profiles(レジストリ)はまだ
      // 存在しない(=作成は未完了)ままにする
      localStorage.setItem("wfq_v1_p1_best_rate", "0.10");
    });
    await pageC.goto(base);
    await pageC.waitForSelector("#screen-profile-create.active");
    await pageC.fill("#profile-create-name-input", "再試行テスト");
    await pageC.click('.profile-flag-grid-item[data-id="ca"]');
    await pageC.click("#profile-create-submit");
    await pageC.waitForLoadState("load");
    await pageC.waitForSelector("#screen-top.active");
    const retried = await pageC.evaluate(() => Storage.getBestRate("flag"));
    check("中断を再現したケースでも、再試行時に旧データから正しく再コピーされ収束する(0.10ではなく0.95になる)", retried === 0.95);
    await pageC.close();

    console.log(`\nconsoleErrors: ${consoleErrors.length}`);
    consoleErrors.forEach((e) => console.log("  -", e));
    check("JSエラーが発生していない", consoleErrors.length === 0);
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  process.exit(fail > 0 ? 1 : 0);
})();
