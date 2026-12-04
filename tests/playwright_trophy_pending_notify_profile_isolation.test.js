// ==========================================================
// 全クイズモードのトロフィー獲得通知タイミング統一(2026年追加)の一部として
// 新設した、保留中トロフィー通知キュー(TrophyModule.queuePendingTrophy
// Notification/drainPendingTrophyNotifications、プロフィールごとに
// 独立したSTORAGE_PREFIXで保存される)が、
// - 結果画面を経由しない終了経路(アプリの強制終了を模したページ再読み込み)
//   でも保留内容を失わないこと
// - 別のプロフィールには一切漏れないこと(保留中の通知が別プロフィールの
//   画面に表示されたり、別プロフィールのキューに混ざったりしないこと)
// を確認する。
// 実行方法: node tests/playwright_trophy_pending_notify_profile_isolation.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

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

// p1・p2の2プロフィールを用意し、p1をアクティブにする
async function seedTwoProfiles(page, activeId) {
  await page.addInitScript((active) => {
    try {
      const key = "wfq_v1_profiles";
      localStorage.setItem(key, JSON.stringify({
        version: 1,
        nextSeq: 3,
        activeProfileId: active,
        profiles: [
          { id: "p1", name: "プレイヤー1", flagId: "jp", createdAt: new Date().toISOString(), schemaVersion: 1, nameFrameId: null, backgroundId: null, favoriteTrophyIds: null, trophyEarnedCount: 0, trophyTotalCount: 0 },
          { id: "p2", name: "プレイヤー2", flagId: "us", createdAt: new Date().toISOString(), schemaVersion: 1, nameFrameId: null, backgroundId: null, favoriteTrophyIds: null, trophyEarnedCount: 0, trophyTotalCount: 0 },
        ],
      }));
    } catch (e) { /* noop */ }
  }, activeId);
}

// 同一端末内でのプロフィール切り替え(=同じlocalStorageを共有する同一
// ブラウザコンテキスト内でのページ遷移・再読み込み)を再現するため、
// browser.newPage()(呼ぶたびに新しい独立したコンテキスト=別端末相当に
// なってしまう)ではなく、1つの共有contextから複数のページを作る
async function newPage(context, consoleErrors, activeId) {
  const page = await context.newPage();
  await seedTwoProfiles(page, activeId);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  page.on("dialog", (d) => d.dismiss().catch(() => {}));
  return page;
}

async function startCourse(page, base) {
  await page.goto(base, { waitUntil: "load" });
  await page.click("#btn-mode-findcountry");
  await page.waitForSelector("#screen-findcountry-difficulty.active");
  const cards = await page.$$("#findcountry-difficulty-options .difficulty-card");
  await cards[0].click(); // 初級
  await page.waitForSelector("#screen-findcountry-count.active");
  const countCards = await page.$$("#findcountry-count-options .count-card");
  await countCards[0].click(); // 5問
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

(async () => {
  const consoleErrors = [];
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  // 同一端末(同一ブラウザコンテキスト=同一localStorage)内でのプロフィール
  // 切り替えを再現するため、全ページを1つのcontextから作る
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });

  // ========================================================
  // p1でプレイ中にNo.159を獲得(通知は保留)した直後、結果画面にもホーム画面にも
  // 到達しないまま、アプリの強制終了を模してページを直接再読み込みする。
  // 保留中の通知はlocalStorageに永続化されているため、この時点では消えない
  // ========================================================
  const page1 = await newPage(context, consoleErrors, "p1");
  await startCourse(page1, base);
  await tapCorrect(page1);
  await page1.waitForTimeout(200);
  const awardDuringPlay = await page1.$(".screen.active#screen-trophy-award");
  check("p1プレイ中は通知が表示されない", !awardDuringPlay);

  const p1EarnedBeforeReload = await page1.evaluate(() => TrophyModule.isEarned("trophy_159"));
  check("p1: No.159はこの時点で内部的に獲得済み", p1EarnedBeforeReload === true);

  const p1PendingKeyBeforeReload = await page1.evaluate(() => localStorage.getItem("wfq_v1_p1_trophy_pending_notify"));
  check("p1: 保留キュー(wfq_v1_p1_trophy_pending_notify)にNo.159が保存されている(結果画面を経由しないアプリ終了でも消えない)",
    !!p1PendingKeyBeforeReload && p1PendingKeyBeforeReload.includes("trophy_159"));

  const p2PendingKeyUnaffected = await page1.evaluate(() => localStorage.getItem("wfq_v1_p2_trophy_pending_notify"));
  check("p2用の保留キューはこの時点で存在しない(p1のプレイがp2に影響しない)", !p2PendingKeyUnaffected);

  await page1.close();

  // ========================================================
  // アクティブプロフィールをp2に切り替えて再度アプリを開いた場合、p1の保留中
  // 通知がp2の画面に表示されたり、p2の保留キューに混ざったりしないことを確認する
  // ========================================================
  const page2 = await newPage(context, consoleErrors, "p2");
  await page2.goto(base, { waitUntil: "load" });
  await page2.waitForSelector("#screen-top.active", { timeout: 5000 });
  await page2.waitForTimeout(300);

  const awardShownForP2 = await page2.$(".screen.active#screen-trophy-award");
  check("p2でアプリを開いても、p1の保留中通知はp2の画面に表示されない", !awardShownForP2);

  const p2Earned159 = await page2.evaluate(() => TrophyModule.isEarned("trophy_159"));
  check("p2自身はNo.159を獲得していない(獲得状態もプロフィール間で独立している)", p2Earned159 === false);

  const p1KeyStillIntact = await page2.evaluate(() => localStorage.getItem("wfq_v1_p1_trophy_pending_notify"));
  check("p1の保留キューはp2のセッションでも書き換えられず、そのまま残っている", !!p1KeyStillIntact && p1KeyStillIntact.includes("trophy_159"));

  const p2PendingKeyStillEmpty = await page2.evaluate(() => localStorage.getItem("wfq_v1_p2_trophy_pending_notify"));
  check("p2自身の保留キューは空のまま(p1の内容が混入していない)", !p2PendingKeyStillEmpty || p2PendingKeyStillEmpty === "[]");

  await page2.close();

  // ========================================================
  // 再びp1に戻ると、ホーム画面に到達した時点で保留されていたNo.159の通知が
  // 正しく表示されること(安全策としてのshowScreen("screen-top")フック)
  // ========================================================
  const page1b = await newPage(context, consoleErrors, "p1");
  await page1b.goto(base, { waitUntil: "load" });
  // 保留中の通知があるアクティブプロフィールで開いた場合、showScreen
  // ("screen-top")のフックが初回表示の同じ呼び出しの中で即座に
  // screen-trophy-awardへ切り替えるため、screen-topがactiveのまま留まる
  // 瞬間を待たず、直接獲得演出画面の表示を待つ
  await page1b.waitForSelector("#screen-trophy-award.active", { timeout: 5000 });
  const awardText = await page1b.textContent("#trophy-award-list");
  check("p1に戻り、ホーム画面に到達した時点で保留されていたNo.159の通知が表示される", (awardText || "").includes("地図への第一歩"));

  await page1b.click("#btn-trophy-award-continue");
  await page1b.waitForTimeout(200);
  const activeAfter = await page1b.$eval(".screen.active", (el) => el.id);
  check("通知を閉じるとホーム画面(screen-top)に戻る", activeAfter === "screen-top");

  const p1KeyDrained = await page1b.evaluate(() => localStorage.getItem("wfq_v1_p1_trophy_pending_notify"));
  check("表示後、p1の保留キューは空になっている(重複表示防止)", !p1KeyDrained || p1KeyDrained === "[]");

  await page1b.close();

  check("コンソール/ページエラーが発生していない", consoleErrors.length === 0);
  if (consoleErrors.length) console.log(consoleErrors);

  await browser.close();
  server.close();

  console.log(`\nTotal: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
  process.exit(fail > 0 ? 1 : 0);
})();
