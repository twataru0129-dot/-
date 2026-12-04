// ==========================================================
// プロフィール機能(第1段階)追加安全性確認: 既存保存データ移行処理の
// 障害注入テスト。コピー途中・検証失敗・プロフィールレジストリ保存失敗
// それぞれで、旧データが失われない・移行先データとレジストリの両方が
// 安全に確定する前に旧データを削除しないことを確認する。
// 実行方法: node tests/playwright_profile_fault_injection.test.js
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

async function newPage(browser) {
  return browser.newPage({ viewport: { width: 390, height: 844 } });
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const browser = await chromium.launch();
  const base = `http://127.0.0.1:${port}/index.html`;

  try {
    // ==================================================================
    // A. プロフィールレジストリの保存に失敗した場合、旧データは一切
    //    削除されず、かつ移行先(新しい名前空間)のコピーはそのまま残る
    //    (次回の再試行でレジストリだけ保存できれば、そのまま正しく復旧する)
    // ==================================================================
    const pageA = await newPage(browser);
    await pageA.goto(base);
    await pageA.evaluate(() => {
      localStorage.setItem("wfq_v1_best_rate", "0.63");
      localStorage.setItem("wfq_v1_attempts_count", "9");
    });
    await pageA.reload();
    await pageA.waitForSelector("#screen-profile-create.active");

    // localStorage.setItemを差し替え、"wfq_v1_profiles"(レジストリ)への
    // 書き込みだけを常に失敗させる(容量超過等を模す)。他のキーへの
    // 書き込みは通常どおり成功させる
    await pageA.evaluate(() => {
      const orig = localStorage.setItem.bind(localStorage);
      window.__origSetItem = orig;
      Object.defineProperty(window, "__registryWriteBlocked", { value: true, writable: true });
      localStorage.setItem = function (key, value) {
        if (window.__registryWriteBlocked && key === "wfq_v1_profiles") {
          throw new DOMException("QuotaExceededError(テスト用に注入)", "QuotaExceededError");
        }
        return orig(key, value);
      };
    });

    await pageA.fill("#profile-create-name-input", "障害注入A");
    await pageA.click('.profile-flag-grid-item[data-id="jp"]');
    // alert()が出るため拾っておく
    let alertSeenA = false;
    pageA.once("dialog", (d) => { alertSeenA = true; d.accept(); });
    await pageA.click("#profile-create-submit");
    await pageA.waitForTimeout(300);

    const afterFailedRegistrySave = await pageA.evaluate(() => ({
      stillOnCreateScreen: document.getElementById("screen-profile-create").classList.contains("active"),
      legacyBestRateStillThere: localStorage.getItem("wfq_v1_best_rate") === "0.63",
      legacyAttemptsStillThere: localStorage.getItem("wfq_v1_attempts_count") === "9",
      copiedBestRatePresent: localStorage.getItem("wfq_v1_p1_best_rate") === "0.63",
      registryExists: localStorage.getItem("wfq_v1_profiles") === null,
    }));
    check("レジストリ保存失敗時: 作成画面に留まる(ホームへ進まない)", afterFailedRegistrySave.stillOnCreateScreen);
    check("レジストリ保存失敗時: 旧データ(best_rate)が削除されずに残る", afterFailedRegistrySave.legacyBestRateStillThere);
    check("レジストリ保存失敗時: 旧データ(attempts_count)が削除されずに残る", afterFailedRegistrySave.legacyAttemptsStillThere);
    check("レジストリ保存失敗時でも、移行先への事前コピー自体は行われている(データ消失ではなく、確定前の一時状態)", afterFailedRegistrySave.copiedBestRatePresent);
    check("レジストリ保存失敗時: プロフィール登録簿はまだ作成されていない", afterFailedRegistrySave.registryExists);

    // 障害を解除して再試行すると、同じID(p1)に正しく収束し、
    // 旧データも安全に削除される
    await pageA.evaluate(() => { window.__registryWriteBlocked = false; });
    await pageA.click("#profile-create-submit");
    await pageA.waitForLoadState("load");
    await pageA.waitForSelector("#screen-top.active", { timeout: 5000 });
    const afterRetry = await pageA.evaluate(() => ({
      bestRate: Storage.getBestRate("flag"),
      attempts: Storage.getAttempts("flag"),
      legacyGone: localStorage.getItem("wfq_v1_best_rate") === null && localStorage.getItem("wfq_v1_attempts_count") === null,
    }));
    check("障害解除後の再試行で、最高正答率が正しく引き継がれる(0.63)", afterRetry.bestRate === 0.63);
    check("障害解除後の再試行で、挑戦回数が正しく引き継がれる(9)", afterRetry.attempts === 9);
    check("障害解除後の再試行で、旧データが安全に削除される(レジストリ確定後)", afterRetry.legacyGone);
    await pageA.close();

    // ==================================================================
    // B. コピー自体(移行先キーへの書き込み)が一部失敗した場合、
    //    1件でも検証に失敗すれば旧データは一切削除されない
    // ==================================================================
    const pageB = await newPage(browser);
    await pageB.goto(base);
    await pageB.evaluate(() => {
      localStorage.setItem("wfq_v1_best_rate", "0.77");
      localStorage.setItem("wfq_v1_encyclopedia_visited", JSON.stringify({ version: 1, ids: { jp: true } }));
    });
    await pageB.reload();
    await pageB.waitForSelector("#screen-profile-create.active");

    // "encyclopedia_visited"の移行先コピー(wfq_v1_p1_encyclopedia_visited)
    // への書き込みだけを失敗させる(1件でも検証失敗があれば旧データを
    // 一切削除しない、という設計を確認するため)
    await pageB.evaluate(() => {
      const orig = localStorage.setItem.bind(localStorage);
      localStorage.setItem = function (key, value) {
        if (key === "wfq_v1_p1_encyclopedia_visited") {
          throw new DOMException("書き込み失敗(テスト用に注入)", "QuotaExceededError");
        }
        return orig(key, value);
      };
    });

    await pageB.fill("#profile-create-name-input", "障害注入B");
    await pageB.click('.profile-flag-grid-item[data-id="fr"]');
    await pageB.click("#profile-create-submit");
    await pageB.waitForLoadState("load").catch(() => {});
    await pageB.waitForTimeout(300);

    const afterPartialCopyFailure = await pageB.evaluate(() => ({
      legacyBestRateStillThere: localStorage.getItem("wfq_v1_best_rate") === "0.77",
      legacyEncyclopediaStillThere: localStorage.getItem("wfq_v1_encyclopedia_visited") !== null,
    }));
    check("移行先コピーの一部が失敗した場合、旧データ(best_rate)も削除されない(安全側)", afterPartialCopyFailure.legacyBestRateStillThere);
    check("移行先コピーの一部が失敗した場合、失敗した側の旧データ(encyclopedia_visited)も削除されない", afterPartialCopyFailure.legacyEncyclopediaStillThere);
    await pageB.close();

    console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  } finally {
    await browser.close();
    server.close();
  }

  process.exit(fail > 0 ? 1 : 0);
})();
