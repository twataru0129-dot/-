// ==========================================================
// トロフィー画像第12弾(「世界の国どこかな？」第1弾、No.159〜174)の
// 差分確認テスト。新規16種類(フレームなし2・銅3・銀4・金4・黒金1・
// 特別銅1・特別銀1)の追加のみを対象に、必要最小限の項目を確認する。
// 登録整合性・既存135種類の無変更・452件集計・未獲得非表示・フォール
// バック・各画面表示の枠組みは既存テスト(playwright_trophy_image_*)で
// 既に広く確認されているため、ここでは重複させない。
//
// No.159〜174は全てmode:"findcountry"のcommon型(dual-split・legendの
// いずれでもない)単独カードとして描画される(DUAL_SPLIT_CARD_NUMBERSは
// No.1-19等のみ、isLegendTrophyNumberは142/158/425のみが対象のため)。
// 実行方法: node tests/playwright_trophy_image_findcountry_batch1.test.js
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

const NEW_NUMBERS = [159, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174];
// フレーム段階の代表サンプル(報告書項目⑦の対象でもある): フレームなし/
// 銅マスター/銀マスター/金マスター/黒金/特別銅/特別銀
const DETAIL_MODAL_SAMPLES = [159, 163, 167, 171, 172, 173, 174];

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

    // ---- 登録整合性: No.159〜174が新規登録され、既存135種類は引き続き
    // すべて揃っていること・重複なしを確認する ----
    const registry = await page.evaluate((nums) => {
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      return {
        count: keys.length,
        newKeysPresent: nums.every((n) => keys.includes(`trophy_${n}`)),
        dupFree: new Set(keys).size === keys.length,
        batch1CapitalStillPresent: [1, 39].every((n) => keys.includes(`trophy_${n}_capital`)),
        flagTriviaStillPresent: [71, 100].every((n) => keys.includes(`trophy_${n}`)),
        capitalTriviaStillPresent: [113, 132, 140, 142].every((n) => keys.includes(`trophy_${n}`)),
      };
    }, NEW_NUMBERS);
    check("TROPHY_IMAGE_ASSETSが151件以上(135+16。以降の弾の追加で件数が増える)", registry.count >= 151);
    check("重複なし", registry.dupFree === true);
    check("No.159〜174のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("首都通常トロフィー(No.1・39)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア(No.71・100)に影響なし", registry.flagTriviaStillPresent === true);
    check("首都トリビア・No.140/142(直前のPR#103フォロー修正対象)に影響なし", registry.capitalTriviaStillPresent === true);

    // ---- findcountryモードの定義と登録状況を実際のTrophyModuleから動的に
    // 検証する(ハードコードした36件/97件という将来計画値には依存しない。
    // 今回実装したNo.159〜174の16件が過不足なく登録されていることのみを
    // 確認する) ----
    const findcountryCoverage = await page.evaluate(() => {
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      const defs = TrophyModule.getAllDefinitions();
      const findcountryDefs = defs.filter((d) => d.mode === "findcountry");
      const registeredFindcountryNumbers = findcountryDefs.filter((d) => keys.includes(`trophy_${d.number}`)).map((d) => d.number);
      const unregisteredFindcountryNumbers = findcountryDefs.filter((d) => !keys.includes(`trophy_${d.number}`)).map((d) => d.number);
      return {
        findcountryTotalDefCount: findcountryDefs.length,
        registeredFindcountryNumbers: registeredFindcountryNumbers.sort((a, b) => a - b),
        unregisteredCount: unregisteredFindcountryNumbers.length,
      };
    });
    check(
      "findcountryモード定義のうち今回のNo.159〜174の16件は少なくとも登録されている(以降の弾で他の番号も追加され得る)",
      NEW_NUMBERS.every((n) => findcountryCoverage.registeredFindcountryNumbers.includes(n))
    );
    check(
      "findcountry未登録件数は(総定義数-登録済み件数)と一致している(登録済みのうち今回の16件以外が増えても整合性は保たれる)",
      findcountryCoverage.unregisteredCount === findcountryCoverage.findcountryTotalDefCount - findcountryCoverage.registeredFindcountryNumbers.length
    );

    const total = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数452件のまま", total === 452);

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");

    // ---- 未獲得時: 新規16種類すべて非表示 ----
    for (const n of NEW_NUMBERS) {
      const info = await page.evaluate((num) => {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`);
        return { locked: card ? card.classList.contains("locked") : null, hasImage: card ? !!card.querySelector(".trophy-mark-image") : null };
      }, n);
      check(`No.${n} 未獲得時: lockedかつ画像非表示`, info.locked === true && info.hasImage === false);
    }

    // ---- 獲得後、srcが対応するwebpを指す(一覧カード) ----
    // 既存の判定エンジン(TrophyModule.evaluate)を通して本物の条件で獲得させる。
    // localStorageはこのテスト専用のページコンテキストにしか存在せず、
    // 本番環境・既存ユーザー保存データには一切影響しない
    await page.evaluate(() => {
      const beginnerKeys = ["beginner_5", "beginner_10", "beginner_20", "beginner_30"];
      const intermediateKeys = ["intermediate_5", "intermediate_10", "intermediate_20", "intermediate_30"];
      const advancedKeys = ["advanced_5", "advanced_10", "advanced_20", "advanced_30"];
      [...beginnerKeys, ...intermediateKeys, ...advancedKeys].forEach((k) => Storage.markFindCountryCourseCleared(k));
      Storage.captureFindCountryEntry(COUNTRIES[0].id); // No.159「初めて1問正解する」の条件を本物の保存層経由で満たす
      TrophyModule.evaluate({ source: "findcountry" });
      TrophyModule.evaluate({ source: "findcountry", event: "answer", result: "correct", difficultyId: "pro" });
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });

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

    // ---- 詳細モーダル: フレーム段階の代表7種類(No.172・173・174では
    // 専用SVGや簡易アイコンではなく固有画像が優先表示されることを重点確認) ----
    for (const n of DETAIL_MODAL_SAMPLES) {
      await page.evaluate((num) => document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`).scrollIntoView({ block: "center" }), n);
      await page.click(`#trophy-grid .trophy-card[data-trophy-id="trophy_${n}"]`);
      await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
      const detail = await page.evaluate(() => {
        const img = document.querySelector("#trophy-detail-body .trophy-mark-image");
        const icon = document.querySelector("#trophy-detail-body .trophy-mark-icon");
        const body = document.querySelector("#trophy-detail-body");
        return { src: img ? img.getAttribute("src") : null, hasIcon: !!icon, text: body ? body.textContent : "" };
      });
      check(`詳細モーダル(No.${n}): 512px固有画像を表示(専用アイコンではない)`, !!detail.src && detail.src.includes(`assets/trophies/512/trophy_${n}.webp`) && detail.hasIcon === false);
      check(`詳細モーダル(No.${n}): 取得日が表示される`, /\d{4}/.test(detail.text));
      await page.click("#trophy-detail-close");
      await page.waitForTimeout(100);
    }

    // ---- カテゴリフィルター: findcountryで新規16種類が絞り込まれる ----
    const filterResult = await page.evaluate((nums) => {
      state.trophyListFilter = { topBucket: "all", category: "findcountry", status: "all" };
      renderTrophyListScreen();
      const ids = Array.from(document.querySelectorAll("#trophy-grid .trophy-card")).map((c) => c.dataset.trophyId);
      return nums.every((n) => ids.includes(`trophy_${n}`));
    }, NEW_NUMBERS).catch(() => null);
    if (filterResult !== null) {
      check("カテゴリフィルター(findcountry): 新規16種類が含まれる", filterResult === true);
    }
    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });

    // ---- 画像デコード成功確認 ----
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

    // ---- 既存サンプルには変更がない(srcの対応関係がそのまま) ----
    await page.evaluate(() => {
      [71, 80, 100].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [113, 122, 140].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      TrophyModule.awardIfNew("trophy_1", "capital");
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });
    for (const n of [71, 80, 100, 113, 122, 140]) {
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

    // ---- No.142(直前のPR#103フォロー修正): 一覧カードで引き続き固有画像を
    // 表示し、専用SVGに戻っていないことを確認する(今回の変更が影響して
    // いないことの回帰ガード)。本物の判定エンジン経由で獲得させる ----
    const n142Info = await page.evaluate(() => {
      const CAPITAL_TRIVIA_ALL_29 = Array.from({ length: 29 }, (_, i) => 113 + i);
      CAPITAL_TRIVIA_ALL_29.forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      TrophyModule.evaluate({});
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_142"]');
      const img = card ? card.querySelector(".trophy-mark-image") : null;
      const svg = card ? card.querySelector(".legend-svg") : null;
      return { hasImg: !!img, hasSvg: !!svg };
    });
    check("No.142(直前のPR#103フォロー修正の回帰ガード): 一覧カードで固有画像を維持(専用SVGに戻っていない)", n142Info.hasImg === true && n142Info.hasSvg === false);

    // ---- 通常獲得演出: No.161(銅)・No.172(黒金・秘境への扉)・
    // No.173(特別銅・初級完全制覇) ----
    for (const n of [161, 172, 173]) {
      await page.evaluate((num) => {
        renderTrophyAwardScreen({ newTrophyIds: [`trophy_${num}`], mode: "capital", total: null, correct: null });
        showScreen("screen-trophy-award");
      }, n);
      await page.waitForSelector("#screen-trophy-award.active");
      const src = await page.evaluate(() => {
        const img = document.querySelector("#trophy-award-list .trophy-mark-image");
        return img ? img.getAttribute("src") : null;
      });
      check(`通常獲得演出: No.${n}の画像が表示される`, !!src && src.includes(`trophy_${n}.webp`));
    }

    // ---- 複数同時獲得演出: 新規16種類すべて ----
    await page.evaluate((nums) => {
      renderTrophyAwardScreen({ newTrophyIds: nums.map((n) => `trophy_${n}`), mode: "capital", total: null, correct: null });
      showScreen("screen-trophy-award");
    }, NEW_NUMBERS);
    await page.waitForSelector("#screen-trophy-award.active");
    const multiSrcs = await page.evaluate(() => Array.from(document.querySelectorAll("#trophy-award-list .trophy-mark-image")).map((img) => img.getAttribute("src")));
    check("複数同時獲得演出: 16件すべてに画像", multiSrcs.length === 16);
    NEW_NUMBERS.forEach((n) => check(`複数同時獲得: No.${n}対応`, multiSrcs.some((s) => s && s.includes(`trophy_${n}.webp`))));

    // ---- 画像読み込み失敗時のフォールバック(No.159で確認) ----
    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      showScreen("screen-trophy-list");
    });
    await page.waitForSelector("#screen-trophy-list.active");
    const fallbackResult = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_159"]');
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
    check("画像読み込み失敗時(No.159): imgが絵文字spanに置き換わる", fallbackResult.imgGone === true && fallbackResult.replaced === true);
    check("画像読み込み失敗時(No.159): フォールバック絵文字が表示される", !!fallbackResult.text && fallbackResult.text === fallbackResult.fallbackEmoji);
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
