// ==========================================================
// 既存共通トロフィー①(第12弾、No.20・22〜25・28・29・40〜48、全16種類)の
// 差分確認テスト。
//
// 対象16種類は、第13弾(No.49・51〜54・58〜70)と同様、もともと存在して
// いたmode:"common"のトロフィー定義。トロフィーの内部ID・番号・名称・
// 獲得条件・判定ロジック・保存データ・総数・表示順・カテゴリー分類・
// 説明文・一覧画面UIには一切変更を加えていない(js/trophy.jsは無改修)。
//
// 今回の16種類はいずれもHIDDEN_TROPHY_NUMBERSに含まれない(hidden:false)
// ため、未獲得でも正式名称・条件は常に公開される(画像だけが
// buildTrophyMarkHtml()の既存ゲートで秘匿される)、第10弾・第13弾の
// 公開トロフィーと同じ仕様。
//
// 実行方法: node tests/playwright_trophy_image_common_batch12.test.js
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

const ALL_NUMBERS = [20, 22, 23, 24, 25, 28, 29, 40, 41, 42, 43, 44, 45, 46, 47, 48];
const NAMES = {
  20: "電光石火", 22: "即答マスター", 23: "疾風の挑戦者", 24: "スピードキング",
  25: "超速トラベラー", 28: "秒速の王者", 29: "光速レジェンド", 40: "二つの扉を開く者",
  41: "ダブルビギナー", 42: "ダブルチャレンジャー", 43: "ダブルトラベラー", 44: "ダブルエキスパート",
  45: "ダブルマスター", 46: "世界知識の王者", 47: "世界を読み解く者", 48: "世界の知識王",
};
const DETAIL_MODAL_SAMPLES = [20, 29, 40, 46, 47, 48];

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

    // ---- 登録整合性: 今回の16種類が新規登録され、既存416件は
    // 引き続きすべて揃っていること・重複なし・hidden:falseであることを確認 ----
    const registry = await page.evaluate((payload) => {
      const { allNums } = payload;
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      const defs = TrophyModule.getAllDefinitions();
      const publicCorrect = allNums.every((n) => {
        const def = defs.find((t) => t.number === n);
        return !!def && def.hidden === false;
      });
      return {
        count: keys.length,
        newKeysPresent: allNums.every((n) => keys.includes(`trophy_${n}`)),
        dupFree: new Set(keys).size === keys.length,
        publicCorrect,
        batch1CapitalStillPresent: [1, 39].every((n) => keys.includes(`trophy_${n}_capital`)),
        flagTriviaStillPresent: [71, 100].every((n) => keys.includes(`trophy_${n}`)),
        findcountryAllStillPresent: [159, 191, 206, 220, 255].every((n) => keys.includes(`trophy_${n}`)),
        puzzleAllStillPresent: [256, 307, 355, 371, 385].every((n) => keys.includes(`trophy_${n}`)),
        sevenWondersStillPresent: [386, 390, 393, 394].every((n) => keys.includes(`trophy_${n}`)),
        batch10StillPresent: [395, 403, 410].every((n) => keys.includes(`trophy_${n}`)),
        batch11StillPresent: [411, 412, 421, 425].every((n) => keys.includes(`trophy_${n}`)),
        batch13StillPresent: [49, 53, 59, 65, 67, 68, 70].every((n) => keys.includes(`trophy_${n}`)),
      };
    }, { allNums: ALL_NUMBERS });
    check("TROPHY_IMAGE_ASSETSが432件以上(416+16、以降のバッチで増加しうる)", registry.count >= 432);
    check("重複なし", registry.dupFree === true);
    check("No.20・22〜25・28・29・40〜48のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("今回の16種類はすべて既存仕様どおりhidden:false", registry.publicCorrect === true);
    check("首都通常トロフィー(No.1・39)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア(No.71・100)に影響なし", registry.flagTriviaStillPresent === true);
    check("「どこかな？」全弾代表に影響なし", registry.findcountryAllStillPresent === true);
    check("謎解き全弾代表(No.256〜385)に影響なし", registry.puzzleAllStillPresent === true);
    check("世界7不思議・特別2種(No.386〜394)に影響なし", registry.sevenWondersStillPresent === true);
    check("第10弾(No.395〜410)に影響なし", registry.batch10StillPresent === true);
    check("第11弾(No.411〜425)に影響なし", registry.batch11StillPresent === true);
    check("第13弾(No.49等)に影響なし", registry.batch13StillPresent === true);

    const totalBefore = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数452件のまま(画像登録数とトロフィー定義総数は別概念)", totalBefore === 452);

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");
    await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });

    // ---- 未獲得時: 正式名称・条件は表示されるが、固有画像は
    // 表示しない(フォールバック絵文字アイコンのまま) ----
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
    for (const n of ALL_NUMBERS) {
      const info = beforeCheck[n];
      check(`No.${n} 未獲得時: 固有画像を表示しない`, !!info && info.hasImage === false);
      check(`No.${n} 未獲得時: 正式名称が表示される`, !!info && info.name === NAMES[n]);
      check(`No.${n} 未獲得時: 獲得条件が表示される`, !!info && info.hasCond === true);
    }

    // ---- 全16種類を開発用の直接awardIfNew()で獲得させる ----
    await page.evaluate((nums) => {
      nums.forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    }, ALL_NUMBERS);

    const totalAfter = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("獲得後も総数452件のまま", totalAfter === 452);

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
    for (const n of ALL_NUMBERS) {
      const info = afterCheck[n];
      check(`No.${n} 獲得後: srcが対応するwebpを指す`, !!info && info.earned === true && !!info.src && info.src.includes(`trophy_${n}.webp`));
    }

    // ---- 詳細モーダル: 代表6種類(No.29・46・48の豪華装飾を含む) ----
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

    // ---- 画像デコード成功確認(16種類全件) ----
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
    }, ALL_NUMBERS);
    ALL_NUMBERS.forEach((n) => check(`No.${n} 画像デコード成功`, naturalSizes[n] > 0));

    // ---- 獲得演出(screen-trophy-award、汎用キュー経由): 代表2件
    // (No.20・No.46)で画像が正しく表示されることを確認 ----
    await page.evaluate(() => {
      renderTrophyAwardScreen({ newTrophyIds: ["trophy_20", "trophy_46"], mode: null, total: null, correct: null });
      showScreen("screen-trophy-award");
    });
    await page.waitForSelector("#screen-trophy-award.active");
    const awardSrcs = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll("#trophy-award-list .trophy-mark-image"));
      return imgs.map((img) => img.getAttribute("src"));
    });
    check("獲得演出: No.20の画像が表示される", awardSrcs.some((s) => s && s.includes("trophy_20.webp")));
    check("獲得演出: No.46の画像が表示される", awardSrcs.some((s) => s && s.includes("trophy_46.webp")));

    // ---- 既存フィルター機能への影響なし確認 ----
    const filterCheck = await page.evaluate((nums) => {
      state.trophyListFilter = { topBucket: "all", category: "common", status: "all" };
      renderTrophyListScreen();
      return nums.every((n) => !!document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`));
    }, ALL_NUMBERS);
    check("既存の「共通」カテゴリーフィルターで16種類すべて表示される", filterCheck === true);
    await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });

    // ---- 既存の丸型トロフィー(No.71・159・256・385・395・411・49・68)には
    // 影響がない(回帰確認、第13弾分を含む) ----
    const regression = await page.evaluate(() => {
      [71, 159].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      ["puzzle-01", "puzzle-hard-05"].forEach((qid) => TrophyModule.evaluatePuzzleAnswer({ questionId: qid, correct: true }));
      [395, 411, 49, 68].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      const results = {};
      [71, 159, 256, 385, 395, 411, 49, 68].forEach((n) => {
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        results[n] = img ? img.getAttribute("src") : null;
      });
      return results;
    });
    for (const n of [71, 159, 256, 385, 395, 411, 49, 68]) {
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
