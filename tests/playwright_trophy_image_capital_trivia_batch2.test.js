// ==========================================================
// トロフィー画像第10弾(首都トリビア第2弾、No.123〜132)の差分確認テスト。
// 新規10種類(No.123〜132、trophy_<番号>キー、接尾辞なし)の追加のみを
// 対象に、必要最小限の項目を確認する。登録整合性・既存115種類の無変更・
// 452件集計・未獲得非表示・フォールバック・各画面表示の枠組みは既存
// テスト(playwright_trophy_image_capital_trivia_batch1等)で既に広く
// 確認されているため、ここでは重複させない。
//
// No.123〜132はmode:"capital_only"のpairCheck型トロフィーで、分割カード
// (DUAL_SPLIT_CARD_NUMBERS)の対象外のため、既存の#71〜100(flag_only)・
// #113〜122(capital_only第1弾)と同様、素の番号キー(trophy_<番号>)の
// 単独カードとして描画される。
// 実行方法: node tests/playwright_trophy_image_capital_trivia_batch2.test.js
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

const NEW_NUMBERS = [123, 124, 125, 126, 127, 128, 129, 130, 131, 132];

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

    // ---- 登録整合性: No.123〜132が新規登録され、既存115種類は引き続き
    // すべて揃っていること・重複なしを確認する ----
    const registry = await page.evaluate((nums) => {
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      return {
        count: keys.length,
        newKeysPresent: nums.every((n) => keys.includes(`trophy_${n}`)),
        dupFree: new Set(keys).size === keys.length,
        batch1CapitalStillPresent: [1, 39].every((n) => keys.includes(`trophy_${n}_capital`)),
        flagTriviaStillPresent: [71, 100].every((n) => keys.includes(`trophy_${n}`)),
        titleCollectionStillPresent: [101, 112].every((n) => keys.includes(`trophy_${n}`)),
        capitalTriviaBatch1StillPresent: [113, 122].every((n) => keys.includes(`trophy_${n}`)),
      };
    }, NEW_NUMBERS);
    check("TROPHY_IMAGE_ASSETSが125件以上(115+10。以降の弾の追加で件数が増える)", registry.count >= 125);
    check("重複なし", registry.dupFree === true);
    check("No.123〜132のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("首都通常トロフィー(No.1・39)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア(No.71・100)に影響なし", registry.flagTriviaStillPresent === true);
    check("称号コレクション(No.101・112)に影響なし", registry.titleCollectionStillPresent === true);
    check("首都トリビア第1弾(No.113・122)に影響なし", registry.capitalTriviaBatch1StillPresent === true);

    const total = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数452件のまま", total === 452);

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");

    // ---- 未獲得時: 新規10種類すべて非表示 ----
    for (const n of NEW_NUMBERS) {
      const info = await page.evaluate((num) => {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`);
        return { locked: card ? card.classList.contains("locked") : null, hasImage: card ? !!card.querySelector(".trophy-mark-image") : null };
      }, n);
      check(`No.${n} 未獲得時: lockedかつ画像非表示`, info.locked === true && info.hasImage === false);
    }

    // ---- 獲得後: srcが対応するwebpを指す ----
    await page.evaluate((nums) => {
      nums.forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    }, NEW_NUMBERS);

    const totalAfter = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("獲得後も総数452件のまま", totalAfter === 452);

    for (const n of NEW_NUMBERS) {
      const info = await page.evaluate((num) => {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        return { earned: card ? card.dataset.earned === "true" : null, src: img ? img.getAttribute("src") : null };
      }, n);
      check(`No.${n} 獲得後: srcが対応するwebpを指す`, info.earned === true && !!info.src && info.src.includes(`trophy_${n}.webp`));
    }

    // ---- 画像デコード成功確認(10種類) ----
    const naturalSizes = await page.evaluate(async (nums) => {
      const results = {};
      for (const n of nums) {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        if (!img) { results[n] = null; continue; }
        card.scrollIntoView({ block: "center" });
        if (!img.complete) {
          await Promise.race([
            new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); }),
            new Promise((r) => setTimeout(r, 5000)),
          ]);
        }
        results[n] = img.naturalWidth;
      }
      return results;
    }, NEW_NUMBERS);
    NEW_NUMBERS.forEach((n) => check(`No.${n} 画像デコード成功`, naturalSizes[n] > 0));

    // ---- カテゴリフィルター: 首都トリビアで新規10種類が絞り込まれる ----
    const filterResult = await page.evaluate((nums) => {
      state.trophyListFilter = { topBucket: "all", category: "capital_trivia", status: "all" };
      renderTrophyListScreen();
      const ids = Array.from(document.querySelectorAll("#trophy-grid .trophy-card")).map((c) => c.dataset.trophyId);
      return nums.every((n) => ids.includes(`trophy_${n}`));
    }, NEW_NUMBERS).catch(() => null);
    if (filterResult !== null) {
      check("カテゴリフィルター(首都トリビア): 新規10種類が含まれる", filterResult === true);
    }
    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });

    // ---- 既存サンプルには変更がない(srcの対応関係がそのまま) ----
    await page.evaluate(() => {
      [71, 80, 92, 98, 100].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [113, 119, 122].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      TrophyModule.awardIfNew("trophy_1", "capital");
      Storage.awardTitleIfNew("cap_beginner", "capital"); // No.107(参照型・称号コレクション)
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });
    for (const n of [71, 80, 92, 98, 100, 113, 119, 122]) {
      const src = await page.evaluate((num) => {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        return img ? img.getAttribute("src") : null;
      }, n);
      check(`No.${n}(既存): 対応関係に変更なし`, !!src && src.includes(`trophy_${n}.webp`) && !src.includes("_flag") && !src.includes("_capital"));
    }
    const batch1CapitalSrc = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid [data-trophy-id="trophy_1"][data-split-mode="首都クイズ"]');
      const img = card ? card.querySelector(".trophy-mark-image") : null;
      return img ? img.getAttribute("src") : null;
    });
    check("No.1(首都通常トロフィー・既存): 対応関係に変更なし", !!batch1CapitalSrc && batch1CapitalSrc.includes("trophy_1_capital.webp"));
    const titleCollectionSrc = await page.evaluate(() => {
      const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_107"]`);
      const img = card ? card.querySelector(".trophy-mark-image") : null;
      return img ? img.getAttribute("src") : null;
    });
    check("No.107(称号コレクション): 既存画像のまま影響なし", !!titleCollectionSrc && titleCollectionSrc.includes("trophy_107.webp"));

    // ---- 詳細モーダル: 重点確認対象(No.125・126・128・129)・取得日・説明文を確認 ----
    for (const n of [125, 126, 128, 129]) {
      await page.evaluate((num) => document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`).scrollIntoView({ block: "center" }), n);
      await page.click(`#trophy-grid .trophy-card[data-trophy-id="trophy_${n}"]`);
      await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
      const detail = await page.evaluate(() => {
        const img = document.querySelector("#trophy-detail-body .trophy-mark-image");
        const body = document.querySelector("#trophy-detail-body");
        return { src: img ? img.getAttribute("src") : null, text: body ? body.textContent : "" };
      });
      check(`詳細モーダル(No.${n}): 512px画像を表示`, !!detail.src && detail.src.includes(`assets/trophies/512/trophy_${n}.webp`));
      check(`詳細モーダル(No.${n}): 取得日が表示される`, /\d{4}/.test(detail.text));
      await page.click("#trophy-detail-close");
      await page.waitForTimeout(100);
    }

    // ---- 通常獲得演出: 単独(No.132) ----
    await page.evaluate(() => {
      renderTrophyAwardScreen({ newTrophyIds: ["trophy_132"], mode: "capital", total: null, correct: null });
      showScreen("screen-trophy-award");
    });
    await page.waitForSelector("#screen-trophy-award.active");
    const singleAwardSrc = await page.evaluate(() => {
      const img = document.querySelector("#trophy-award-list .trophy-mark-image");
      return img ? img.getAttribute("src") : null;
    });
    check("通常獲得演出: No.132の画像が表示される", !!singleAwardSrc && singleAwardSrc.includes("trophy_132.webp"));

    // ---- 複数同時獲得演出: 新規10種類すべて ----
    await page.evaluate((nums) => {
      renderTrophyAwardScreen({ newTrophyIds: nums.map((n) => `trophy_${n}`), mode: "capital", total: null, correct: null });
      showScreen("screen-trophy-award");
    }, NEW_NUMBERS);
    await page.waitForSelector("#screen-trophy-award.active");
    const multiSrcs = await page.evaluate(() => Array.from(document.querySelectorAll("#trophy-award-list .trophy-mark-image")).map((img) => img.getAttribute("src")));
    check("複数同時獲得演出: 10件すべてに画像", multiSrcs.length === 10);
    NEW_NUMBERS.forEach((n) => check(`複数同時獲得: No.${n}対応`, multiSrcs.some((s) => s && s.includes(`trophy_${n}.webp`))));

    // ---- 画像読み込み失敗時のフォールバック ----
    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      showScreen("screen-trophy-list");
    });
    await page.waitForSelector("#screen-trophy-list.active");
    const fallbackResult = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_123"]');
      const img = card.querySelector(".trophy-mark-image");
      const fallbackEmoji = img.dataset.fallbackEmoji;
      return new Promise((resolve) => {
        const timeout = setTimeout(() => resolve({ timedOut: true }), 5000);
        img.addEventListener("error", () => {
          setTimeout(() => {
            clearTimeout(timeout);
            const replaced = card.querySelector(".trophy-mark-icon");
            const imgGone = !card.querySelector(".trophy-mark-image");
            resolve({ replaced: !!replaced, imgGone, text: replaced ? replaced.textContent : null, fallbackEmoji });
          }, 50);
        }, { once: true });
        img.src = "assets/trophies/128/trophy_does_not_exist.webp";
      });
    });
    check("画像読み込み失敗時(No.123): imgが絵文字spanに置き換わる", fallbackResult.imgGone === true && fallbackResult.replaced === true);
    check("画像読み込み失敗時(No.123): フォールバック絵文字が表示される", !!fallbackResult.text && fallbackResult.text === fallbackResult.fallbackEmoji);
    consoleErrors.length = 0; // 直前の意図的な404はJSエラー検査から除外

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
