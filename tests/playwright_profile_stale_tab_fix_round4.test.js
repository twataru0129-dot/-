// ==========================================================
// 販売前総合品質点検 第5段階(プロフィール・ランキング・セーブデータ)
// PR #203 第3回独立確認で実測された関連不具合の専用テスト。
//
// PROFILE-01E(必須): js/sharecore.js の ShareCore.createShareController()
//   (プロフィールシェア・ゲーム結果シェア・ランキングシェアが共通で使う
//   共有画像プレビューの開始処理)は、各機能のデータ収集処理
//   (gatherShareData()等)が「今ライブでアクティブな別プロフィールの名前・
//   国旗・ネームフレーム」と「このタブ自身の固定保存先から読むトロフィー
//   獲得数等の実績」を混在させてしまう問題を抱えていた。別タブでの
//   プロフィール切替・削除後、古いタブで新しく共有プレビューを生成すると、
//   他人の名前と自分の実績が混在したカードが生成されていた。
//   個別の3機能それぞれにチェックを実装するのではなく、共有画像生成が
//   必ず経由するopenPreview()の冒頭1箇所に、共通のstaleタブ拒否ガードを
//   追加し、新規生成の開始自体を安全に中止するようにした。
//
// 実行方法: node tests/playwright_profile_stale_tab_fix_round4.test.js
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

async function waitTop(page) {
  return page.waitForSelector("#screen-top.active", { timeout: 15000 });
}

async function attachWatchers(page, errors, dialogs) {
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("dialog", (d) => { dialogs.push(d.message()); d.accept().catch(() => {}); });
}

async function clickById(page, id) {
  await page.evaluate((elId) => document.getElementById(elId).click(), id);
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/index.html`;
  const browser = await chromium.launch();

  try {
    // ======================================================
    // シナリオ1(PROFILE-01E必須): 古いタブでのプロフィールシェア
    //   プレビュー生成が、他人の名前と自分の実績が混在したカードを
    //   生成しないこと
    // ======================================================
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const errors = [];
      const dialogsA = [];
      const dialogsB = [];
      const a = await context.newPage();
      const b = await context.newPage();
      await attachWatchers(a, errors, dialogsA);
      await attachWatchers(b, errors, dialogsB);

      await a.goto(base);
      await a.waitForSelector("#screen-profile-create.active");
      await a.fill("#profile-create-name-input", "検証P");
      await a.click('.profile-flag-grid-item[data-id="jp"]');
      await a.click("#profile-create-submit");
      await waitTop(a);
      await a.evaluate(() => TrophyModule.awardIfNew("trophy_159"));
      await a.click("#btn-profile-open");
      await a.waitForSelector("#screen-profile-myprofile.active");

      await b.goto(base);
      await waitTop(b);
      await b.evaluate(() => ProfileModule.createProfile({ name: "検証Q", flagId: "fr" }));
      await b.reload();
      await waitTop(b);

      const bEarnedBefore = await b.evaluate(() => TrophyModule.getProgressSummary().earnedCount);
      check("シナリオ1セットアップ: Bの実獲得数は0", bEarnedBefore === 0);

      // fillTextの実引数を監視し、実際にカードへ描画されようとした文字列を記録する
      await a.evaluate(() => {
        window.__captureText = [];
        const f = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (...args) {
          window.__captureText.push(String(args[0]));
          return f.apply(this, args);
        };
      });

      await clickById(a, "btn-myprofile-share");
      await a.waitForTimeout(500);

      const modalHidden = await a.evaluate(() => document.getElementById("profile-share-modal").classList.contains("hidden"));
      check("PROFILE-01E必須: 古いタブでの共有プレビューは開始されず、モーダル自体が表示されない", modalHidden === true);
      check("PROFILE-01E必須: 中止時に再読込を案内するアラートが表示される", dialogsA.some((m) => m.includes("再読み込み") && m.includes("共有")));
      const drawn = await a.evaluate(() => window.__captureText);
      check("PROFILE-01E必須: 共有カードへの描画自体が一切行われない(他人の名前・実績混在が発生し得ない)", Array.isArray(drawn) && drawn.length === 0);

      // 対照: 非staleな自分自身(B)では、通常どおり共有プレビューが生成され、
      // 自分自身の名前・実績だけが正しく描画されること
      await b.click("#btn-profile-open");
      await b.waitForSelector("#screen-profile-myprofile.active");
      await b.evaluate(() => {
        window.__captureText = [];
        const f = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (...args) {
          window.__captureText.push(String(args[0]));
          return f.apply(this, args);
        };
      });
      await b.click("#btn-myprofile-share");
      await b.waitForFunction(() => !document.getElementById("profile-share-ready").classList.contains("hidden"), null, { timeout: 15000 });
      const bDrawn = await b.evaluate(() => window.__captureText);
      check("対照: 非staleな自分自身の共有プレビューは正常に生成される", bDrawn.includes("検証Q"));
      check("対照: 他人(検証P)の名前は描画されない", !bDrawn.includes("検証P"));
      check("対照: 他人の実績(1件)を示す文言は描画されない(自分の0件のみ)", !bDrawn.some((x) => x.startsWith("トロフィー 1 /")));
      check("console/pageerrorが一切発生していない(シナリオ1)", errors.length === 0);
      await context.close();
    }

    // ======================================================
    // シナリオ2(PROFILE-01E同根・限定確認): 古いタブでのゲーム結果シェア
    //   (認定証)プレビュー生成も、同じ共通ガードで中止されること
    // ======================================================
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const errors = [];
      const dialogsA = [];
      const a = await context.newPage();
      const b = await context.newPage();
      await attachWatchers(a, errors, dialogsA);
      await attachWatchers(b, errors, []);

      await a.goto(base);
      await a.waitForSelector("#screen-profile-create.active");
      await a.fill("#profile-create-name-input", "検証R");
      await a.click('.profile-flag-grid-item[data-id="jp"]');
      await a.click("#profile-create-submit");
      await waitTop(a);
      await a.click("#btn-mode-flag");
      await a.waitForSelector("#screen-select.active");
      await a.click("#count-options .count-card");
      await a.waitForSelector("#screen-quiz.active");

      const total = await a.evaluate(() => state.questions.length);
      for (let i = 0; i < total; i += 1) {
        await a.waitForFunction(
          (idx) => state.currentQuestionIndex === idx && !state.answered
            && document.querySelector("#choices-grid .choice-btn")
            && !document.querySelector("#choices-grid .choice-btn").disabled,
          i,
          { timeout: 12000 }
        );
        await a.evaluate(() => {
          document.querySelector('#choices-grid .choice-btn[data-id="' + state.questions[state.currentQuestionIndex].id + '"]').click();
        });
      }
      await a.waitForSelector("#screen-result.active", { timeout: 15000 });

      await b.goto(base);
      await waitTop(b);
      await b.evaluate(() => ProfileModule.createProfile({ name: "検証S", flagId: "ca" }));
      await b.reload();
      await waitTop(b);

      await clickById(a, "btn-result-share");
      await a.waitForTimeout(500);
      const gameResultModalHidden = await a.evaluate(() => document.getElementById("game-result-share-modal").classList.contains("hidden"));
      check("PROFILE-01E(同根): 古いタブでのゲーム結果シェアプレビューも開始されず、モーダルが表示されない", gameResultModalHidden === true);
      check("PROFILE-01E(同根): 中止時にアラートが表示される", dialogsA.some((m) => m.includes("再読み込み") && m.includes("共有")));

      check("console/pageerrorが一切発生していない(シナリオ2)", errors.length === 0);
      await context.close();
    }

    console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  } finally {
    await browser.close();
    server.close();
  }

  process.exit(fail > 0 ? 1 : 0);
})();
