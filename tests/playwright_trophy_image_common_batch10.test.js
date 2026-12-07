// ==========================================================
// 共通トロフィー第10弾(No.395〜410、全16種類)の差分確認テスト。
// 既存のトロフィー一覧UI・共通トロフィー判定ロジック・既存の
// playwright_common_trophy_*.test.js・trophy_common_*.test.js・
// playwright_trophy_image_puzzle_batch{1-8}.test.js・
// playwright_trophy_image_seven_wonders_special.test.js で広く検証済みの
// 基盤には触れず、今回追加した16種類固有の画像登録・秘匿表示(未獲得時に
// 画像だけは表示しない)・獲得後の画像表示だけを確認する。
//
// 共通トロフィー(#395〜425)は他の謎解き・隠しトロフィーと異なり、
// 未獲得でも名称・条件を常に表示する公開仕様(buildTrophyCardElement()の
// secretLocked判定がfalseのまま)。この点は今回の画像追加で一切変更して
// いない。画像自体の秘匿(未獲得時は表示しない)は、buildTrophyMarkHtml()
// の既存の共通ゲート(imageKeyはearned && typeof number === "number"の
// 場合のみ解決)により、他の全トロフィーと完全に同じ仕組みで保たれる。
//
// 獲得演出はnotifyNonQuizTrophyAward()経由の既存のscreen-trophy-award
// (汎用の複数件対応キュー)を使う。これは画像実装バッチ1〜9とは異なる
// 経路だが、CSS側の円形マスク(.trophy-award-mark、.trophy-mark-image)は
// 既存の丸型トロフィーと共通のため、専用のCSS変更は不要(今回のバッチで
// CSS変更は一切行っていない)。
//
// 実行方法: node tests/playwright_trophy_image_common_batch10.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");

const ROOT = path.join(__dirname, "..");
const MIME = {
  ".html": "text/html", ".js": "application/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".webp": "image/webp", ".geojson": "application/json",
};

const NEW_NUMBERS = Array.from({ length: 16 }, (_, i) => 395 + i);
const NAMES = {
  395: "チュートリアルは終わりだ", 396: "駆け出しハンター", 397: "シングルハンター", 398: "ダブルハンター",
  399: "トリプルハンター", 400: "エピックハンター", 401: "レジェンドハンター", 402: "ミシックハンター",
  403: "四つの扉", 404: "トリプルスリー", 405: "三冠王", 406: "四天王",
  407: "世界への挑戦", 408: "飽くなき探究心", 409: "終わらない旅", 410: "知識の積み重ね",
};
const DETAIL_MODAL_SAMPLES = [395, 400, 402, 403, 404, 406, 408, 410];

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

(async () => {
  const server = await startServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const consoleErrors = [];
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });

  try {
    await page.goto(baseUrl);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector("#screen-top.active");

    // ---- 登録整合性: No.395〜410が新規登録され、既存367種類は
    // 引き続きすべて揃っていること・重複なしを確認する ----
    const registry = await page.evaluate((nums) => {
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      return {
        count: keys.length,
        newKeysPresent: nums.every((n) => keys.includes(`trophy_${n}`)),
        dupFree: new Set(keys).size === keys.length,
        batch1CapitalStillPresent: [1, 39].every((n) => keys.includes(`trophy_${n}_capital`)),
        flagTriviaStillPresent: [71, 100].every((n) => keys.includes(`trophy_${n}`)),
        findcountryAllStillPresent: [159, 191, 206, 220, 255].every((n) => keys.includes(`trophy_${n}`)),
        puzzleAllStillPresent: [256, 307, 355, 371, 385].every((n) => keys.includes(`trophy_${n}`)),
        sevenWondersStillPresent: [386, 390, 393, 394].every((n) => keys.includes(`trophy_${n}`)),
      };
    }, NEW_NUMBERS);
    check("TROPHY_IMAGE_ASSETSが383件以上(367+16)", registry.count >= 383);
    check("重複なし", registry.dupFree === true);
    check("No.395〜410のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("首都通常トロフィー(No.1・39)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア(No.71・100)に影響なし", registry.flagTriviaStillPresent === true);
    check("「どこかな？」全弾代表に影響なし", registry.findcountryAllStillPresent === true);
    check("謎解き全弾代表(No.256〜385)に影響なし", registry.puzzleAllStillPresent === true);
    check("世界7不思議・特別2種(No.386〜394)に影響なし", registry.sevenWondersStillPresent === true);

    const totalBefore = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数456件のまま(画像登録数とトロフィー定義総数は別概念)", totalBefore === 456);

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");
    await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });

    // ---- 未獲得時: 共通トロフィーは公開仕様どおり正式名称・条件を表示
    // するが、固有画像は表示しない(フォールバック絵文字アイコンのまま)
    // ことを確認する ----
    const beforeCheck = await page.evaluate((numToName) => {
      const results = {};
      Object.keys(numToName).forEach((numStr) => {
        const n = Number(numStr);
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        const nameEl = card ? card.querySelector(".trophy-name") : null;
        const condEl = card ? card.querySelector(".trophy-cond") : null;
        results[n] = {
          hasImage: !!img,
          name: nameEl ? nameEl.textContent.trim() : null,
          hasCond: !!(condEl && condEl.textContent.trim()),
        };
      });
      return results;
    }, NAMES);
    for (const n of NEW_NUMBERS) {
      const info = beforeCheck[n];
      check(`No.${n} 未獲得時: 固有画像を表示しない(フォールバックアイコンのまま)`, !!info && info.hasImage === false);
      check(`No.${n} 未獲得時: 公開仕様どおり正式名称が表示される`, !!info && info.name === NAMES[n]);
      check(`No.${n} 未獲得時: 獲得条件が表示される`, !!info && info.hasCond === true);
    }

    // ---- 実際の連鎖判定経由で1件(No.403「四つの扉」)を正しく獲得させる
    // (recordCommonModeUsed()を5種類すべて記録→evaluate()で連鎖判定) ----
    const chainResult = await page.evaluate(() => {
      ["flag", "capital", "findcountry", "map", "encyclopedia"].forEach((k) => TrophyModule.recordCommonModeUsed(k));
      return TrophyModule.evaluate({});
    });
    check("実際の連鎖判定(5モード使用→evaluate())でtrophy_403が獲得される", chainResult.awardedIds.includes("trophy_403"));

    // ---- 残り15件は開発用の直接awardIfNew()で獲得させる(表示確認が目的、
    // 既存バッチのテストと同じ手法) ----
    await page.evaluate((nums) => {
      nums.filter((n) => n !== 403).forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    }, NEW_NUMBERS);

    const totalAfter = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("獲得後も総数456件のまま", totalAfter === 456);

    // ---- 獲得後: 一覧カードで固有画像・正式名称が表示される ----
    const afterCheck = await page.evaluate((numToName) => {
      const results = {};
      Object.keys(numToName).forEach((numStr) => {
        const n = Number(numStr);
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        results[n] = { earned: card ? card.dataset.earned === "true" : null, src: img ? img.getAttribute("src") : null };
      });
      return results;
    }, NAMES);
    for (const n of NEW_NUMBERS) {
      const info = afterCheck[n];
      check(`No.${n} 獲得後: srcが対応するwebpを指す`, !!info && info.earned === true && !!info.src && info.src.includes(`trophy_${n}.webp`));
    }

    // ---- 詳細モーダル: 代表8種類 ----
    for (const n of DETAIL_MODAL_SAMPLES) {
      const cardHandle = await page.evaluateHandle((num) => {
        const el = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${num}"]`);
        if (el) el.scrollIntoView({ block: "center" });
        return el;
      }, n);
      await cardHandle.asElement().click();
      await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
      const detail = await page.evaluate(() => {
        const img = document.querySelector("#trophy-detail-body .trophy-mark-image");
        const icon = document.querySelector("#trophy-detail-body .trophy-mark-icon");
        return { src: img ? img.getAttribute("src") : null, hasIcon: !!icon };
      });
      check(`詳細モーダル(No.${n}): 512px固有画像を表示(フォールバックアイコンではない)`, !!detail.src && detail.src.includes(`assets/trophies/512/trophy_${n}.webp`) && detail.hasIcon === false);
      await page.click("#trophy-detail-close");
      await page.waitForTimeout(100);
    }

    // ---- 画像デコード成功確認 ----
    const naturalSizes = await page.evaluate(async (nums) => {
      const results = {};
      for (const num of nums) {
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${num}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        if (!img) { results[num] = null; continue; }
        card.scrollIntoView({ block: "center" });
        if (!img.complete) {
          await Promise.race([
            new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); }),
            new Promise((r) => setTimeout(r, 5000)),
          ]);
        }
        results[num] = img.naturalWidth;
      }
      return results;
    }, NEW_NUMBERS);
    NEW_NUMBERS.forEach((n) => check(`No.${n} 画像デコード成功`, naturalSizes[n] > 0));

    // ---- 獲得演出(screen-trophy-award、汎用キュー経由): 代表1件(No.395)
    // で画像が正しく表示されることを確認する ----
    await page.evaluate(() => {
      renderTrophyAwardScreen({ newTrophyIds: ["trophy_395"], mode: null, total: null, correct: null });
      showScreen("screen-trophy-award");
    });
    await page.waitForSelector("#screen-trophy-award.active");
    const awardSrc = await page.evaluate(() => {
      const img = document.querySelector("#trophy-award-list .trophy-mark-image");
      return img ? img.getAttribute("src") : null;
    });
    check("獲得演出: No.395の画像が表示される", !!awardSrc && awardSrc.includes("trophy_395.webp"));

    // ---- 既存の丸型トロフィー(No.71・159・256・372・386)には影響がない
    // (回帰確認) ----
    const regression = await page.evaluate(() => {
      [71, 159].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      ["puzzle-01", "puzzle-hard-05"].forEach((qid) => TrophyModule.evaluatePuzzleAnswer({ questionId: qid, correct: true }));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      const results = {};
      [71, 159, 256, 385].forEach((n) => {
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        results[n] = img ? img.getAttribute("src") : null;
      });
      return results;
    });
    for (const n of [71, 159, 256, 385]) {
      check(`No.${n}(既存): 対応関係に変更なし`, !!regression[n] && regression[n].includes(`trophy_${n}.webp`));
    }

    console.log(`\nconsoleErrors: ${consoleErrors.length}`);
    consoleErrors.forEach((e) => console.log("  -", e));
    check("JSエラーが発生していない", consoleErrors.length === 0);
  } finally {
    await page.close();
    await browser.close();
    server.close();
  }

  console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  process.exit(fail > 0 ? 1 : 0);
})();
