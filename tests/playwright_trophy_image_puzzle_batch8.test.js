// ==========================================================
// 謎解きトロフィー画像第8弾(No.372〜385、通常9種類+激ムズ5種類、
// 計14種類)の差分確認テスト。
// 既存のトロフィー一覧UI・謎解き判定ロジック・各種
// playwright_puzzle_*.test.js・playwright_trophy_image_puzzle_batch1〜7.test.js
// で広く検証済みの基盤には触れず、今回追加した14種類固有の画像登録・
// 秘匿表示(正解の手がかりになる固有画像を未正解時に絶対表示しない)・
// 獲得後の画像表示だけを確認する。
//
// 第1〜7弾と同様、番号は372〜385で連番(欠番なし)。通常謎解き9種類
// (372〜380)と激ムズ謎解き5種類(381〜385)は、どちらもjs/trophy.js側で
// PUZZLE_QUESTIONS[].trophyNumberから自動生成される同じ仕組みを使い、
// 画像管理(TROPHY_IMAGE_ASSETS)にも専用の分岐は存在しない。そのため
// 本テストでも両者を区別せず、同じ秘匿ゲート・同じ判定エンジン経由で
// 検証する。
//
// 既存のbuildTrophyMarkHtml()は「earned && typeof number === "number"」の
// 場合にのみ画像キーを解決する共通ゲートを持ち、findcountry隠しトロフィー
// (No.159〜255)・謎解き第1〜7弾(No.256〜371)と全く同じ経路を謎解き
// 第8弾のカード(buildPuzzleTrophyCardElement)も通る。そのため、
// 未正解時は画像キー自体が一切渡されず、パズルピースアイコン(🧩)の
// ままになる設計を確認する。
//
// 獲得はTrophyModule.evaluatePuzzleAnswer({questionId, correct:true})を
// 本物の判定エンジンとしてそのまま使う(js/puzzle.jsのhandleSubmit()が
// 正解時に呼ぶのと同じ経路)。
// 実行方法: node tests/playwright_trophy_image_puzzle_batch8.test.js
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

// number -> puzzleQuestionId(js/puzzle-questions.jsのtrophyNumber対応)
// 372〜380は通常謎解き(puzzle-113〜puzzle-121)、381〜385は激ムズ謎解き
// (puzzle-hard-01〜puzzle-hard-05)
const NUMBER_TO_QID = {
  372: "puzzle-113", 373: "puzzle-114", 374: "puzzle-115", 375: "puzzle-116",
  376: "puzzle-117", 377: "puzzle-118", 378: "puzzle-119", 379: "puzzle-120",
  380: "puzzle-121",
  381: "puzzle-hard-01", 382: "puzzle-hard-02", 383: "puzzle-hard-03",
  384: "puzzle-hard-04", 385: "puzzle-hard-05",
};
const NEW_NUMBERS = Object.keys(NUMBER_TO_QID).map(Number);
const HARD_NUMBERS = [381, 382, 383, 384, 385];
// 重点確認対象(通常・激ムズ双方から代表を選ぶ)
const DETAIL_MODAL_SAMPLES = [372, 375, 378, 380, 381, 382, 384, 385];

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

    // ---- 登録整合性: No.372〜385が新規登録され、既存344種類は
    // 引き続きすべて揃っていること・重複なしを確認する ----
    const registry = await page.evaluate((nums) => {
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      return {
        count: keys.length,
        newKeysPresent: nums.every((n) => keys.includes(`trophy_${n}`)),
        dupFree: new Set(keys).size === keys.length,
        batch1CapitalStillPresent: [1, 39].every((n) => keys.includes(`trophy_${n}_capital`)),
        flagTriviaStillPresent: [71, 100].every((n) => keys.includes(`trophy_${n}`)),
        capitalTriviaStillPresent: [113, 132, 140, 142].every((n) => keys.includes(`trophy_${n}`)),
        findcountryAllStillPresent: [159, 191, 206, 220, 222, 238, 245, 255].every((n) => keys.includes(`trophy_${n}`)),
        puzzleBatch1StillPresent: [256, 263, 264, 275].every((n) => keys.includes(`trophy_${n}`)),
        puzzleBatch2StillPresent: [276, 283, 291].every((n) => keys.includes(`trophy_${n}`)),
        puzzleBatch3StillPresent: [292, 300, 307].every((n) => keys.includes(`trophy_${n}`)),
        puzzleBatch4StillPresent: [308, 317, 323].every((n) => keys.includes(`trophy_${n}`)),
        puzzleBatch5StillPresent: [324, 331, 339].every((n) => keys.includes(`trophy_${n}`)),
        puzzleBatch6StillPresent: [340, 352, 355].every((n) => keys.includes(`trophy_${n}`)),
        puzzleBatch7StillPresent: [356, 362, 364, 370, 371].every((n) => keys.includes(`trophy_${n}`)),
      };
    }, NEW_NUMBERS);
    check("TROPHY_IMAGE_ASSETSが358件以上(344+14)", registry.count >= 358);
    check("重複なし", registry.dupFree === true);
    check("No.372〜385のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("首都通常トロフィー(No.1・39)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア(No.71・100)に影響なし", registry.flagTriviaStillPresent === true);
    check("首都トリビア・No.140/142(PR#103フォロー修正対象)に影響なし", registry.capitalTriviaStillPresent === true);
    check("「どこかな？」全弾(No.159〜255代表)に影響なし", registry.findcountryAllStillPresent === true);
    check("謎解き第1弾(No.256〜275代表)に影響なし", registry.puzzleBatch1StillPresent === true);
    check("謎解き第2弾(No.276〜291代表)に影響なし", registry.puzzleBatch2StillPresent === true);
    check("謎解き第3弾(No.292〜307代表)に影響なし", registry.puzzleBatch3StillPresent === true);
    check("謎解き第4弾(No.308〜323代表)に影響なし", registry.puzzleBatch4StillPresent === true);
    check("謎解き第5弾(No.324〜339代表)に影響なし", registry.puzzleBatch5StillPresent === true);
    check("謎解き第6弾(No.340〜355代表)に影響なし", registry.puzzleBatch6StillPresent === true);
    check("謎解き第7弾(No.356〜371代表)に影響なし", registry.puzzleBatch7StillPresent === true);
    // 世界図鑑No.259〜262が当時未登録だったことを確認する項目はここに
    // あったが、第14弾で正式に画像登録されたため、恒久的に成立しなく
    // なったこのチェックは撤去した(撤去判断の経緯はPR参照)。

    const total = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数456件のまま(画像登録数とトロフィー定義総数は別概念、No.372〜385は定義済みで今回は画像追加のみ)", total === 456);

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");
    await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });

    // ---- 未獲得時(未正解時): 新規14種類すべて、正解の手がかりになる
    // 固有画像を絶対に表示しない(パズルピースアイコンのまま)・正式名称も
    // 伏せられている・問題文と「この謎に挑む」ボタンは表示される ----
    const puzzleCardsBefore = await page.evaluate((numberToQid) => {
      const results = {};
      document.querySelectorAll("#trophy-grid .trophy-card-puzzle").forEach((card) => {
        const numEl = card.querySelector(".trophy-number");
        const num = numEl ? parseInt(numEl.textContent.replace("No.", ""), 10) : null;
        if (num == null || !(num in numberToQid)) return;
        const img = card.querySelector(".trophy-mark-image");
        const nameEl = card.querySelector(".trophy-name");
        const btn = card.querySelector(".btn-puzzle-challenge");
        const iconEl = card.querySelector(".trophy-mark-icon");
        results[num] = {
          hasImage: !!img,
          iconText: iconEl ? iconEl.textContent : null,
          name: nameEl ? nameEl.textContent.trim() : null,
          hasChallengeButton: !!btn,
          questionText: card.querySelector(".trophy-puzzle-question")
            ? card.querySelector(".trophy-puzzle-question").textContent.trim()
            : null,
        };
      });
      return results;
    }, NUMBER_TO_QID);
    for (const n of NEW_NUMBERS) {
      const info = puzzleCardsBefore[n];
      check(`No.${n} 未正解時: 固有画像を表示しない(パズルピースアイコンのまま)`, !!info && info.hasImage === false && info.iconText === "🧩");
      check(`No.${n} 未正解時: 正式名称が「？？？？？」で伏せられている`, !!info && info.name === "？？？？？");
      check(`No.${n} 未正解時: 問題文と「この謎に挑む」ボタンが表示される`, !!info && info.hasChallengeButton === true && !!info.questionText);
    }

    // ---- 誤答・別問題の正解では獲得されないことを確認(混線しないこと) ----
    const noCrossAward = await page.evaluate((numberToQid) => {
      const wrongResult = TrophyModule.evaluatePuzzleAnswer({ questionId: numberToQid[372], correct: false });
      const crossResult = TrophyModule.evaluatePuzzleAnswer({ questionId: "puzzle-does-not-exist", correct: true });
      return {
        wrongAwardedNothing: wrongResult.awardedIds.length === 0 && wrongResult.hiddenAwardedIds.length === 0,
        crossAwardedNothing: crossResult.awardedIds.length === 0 && crossResult.hiddenAwardedIds.length === 0,
      };
    }, NUMBER_TO_QID);
    check("誤答(correct:false)では何も獲得されない", noCrossAward.wrongAwardedNothing === true);
    check("存在しない問題idでは何も獲得されない(混線しない)", noCrossAward.crossAwardedNothing === true);

    // ---- 1問だけ正解させ(激ムズの最初、No.381)、対象の1件だけが獲得され、
    // 他の13件は未正解のままであることを確認(通常と激ムズが混線しない
    // ことの直接確認) ----
    const singleAwardResult = await page.evaluate((qid) => {
      const r = TrophyModule.evaluatePuzzleAnswer({ questionId: qid, correct: true });
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      return r.awardedIds;
    }, NUMBER_TO_QID[381]);
    check("No.381(激ムズ)のみ正解させた結果、trophy_381だけが獲得される", singleAwardResult.length === 1 && singleAwardResult[0] === "trophy_381");
    const othersStillLocked = await page.evaluate((numberToQid) => {
      const results = {};
      document.querySelectorAll("#trophy-grid .trophy-card-puzzle").forEach((card) => {
        const numEl = card.querySelector(".trophy-number");
        const num = numEl ? parseInt(numEl.textContent.replace("No.", ""), 10) : null;
        if (num == null || !(num in numberToQid) || num === 381) return;
        results[num] = card.dataset.earned === "false";
      });
      return Object.values(results).every(Boolean) && Object.keys(results).length === 13;
    }, NUMBER_TO_QID);
    check("No.381以外の13件は未正解のまま(1件の正解が他13件を誤って解放しない)", othersStillLocked === true);

    // ---- 残り13件も正解させ、全14件が獲得されることを確認 ----
    const awardResult = await page.evaluate((numberToQid) => {
      const ids = [];
      Object.entries(numberToQid).forEach(([num, qid]) => {
        if (Number(num) === 381) return; // 既に正解済み
        const r = TrophyModule.evaluatePuzzleAnswer({ questionId: qid, correct: true });
        ids.push(...r.awardedIds);
      });
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      return ids;
    }, NUMBER_TO_QID);
    const awardedSet = new Set(awardResult);
    NEW_NUMBERS.filter((n) => n !== 381).forEach((n) => check(`No.${n}: 本物の判定エンジン経由で正しく獲得される`, awardedSet.has(`trophy_${n}`)));

    const totalAfter = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("獲得後も総数456件のまま", totalAfter === 456);

    // ---- 獲得後: 一覧カードで固有画像・正式名称が表示される ----
    const puzzleCardsAfter = await page.evaluate((numberToQid) => {
      const results = {};
      document.querySelectorAll("#trophy-grid .trophy-card-puzzle").forEach((card) => {
        const numEl = card.querySelector(".trophy-number");
        const num = numEl ? parseInt(numEl.textContent.replace("No.", ""), 10) : null;
        if (num == null || !(num in numberToQid)) return;
        const img = card.querySelector(".trophy-mark-image");
        const nameEl = card.querySelector(".trophy-name");
        results[num] = {
          earned: card.dataset.earned === "true",
          src: img ? img.getAttribute("src") : null,
          name: nameEl ? nameEl.textContent.trim() : null,
        };
      });
      return results;
    }, NUMBER_TO_QID);
    for (const n of NEW_NUMBERS) {
      const info = puzzleCardsAfter[n];
      check(`No.${n} 正解後: srcが対応するwebpを指す`, !!info && info.earned === true && !!info.src && info.src.includes(`trophy_${n}.webp`));
      check(`No.${n} 正解後: 正式名称が伏せられずに表示される`, !!info && info.name !== "？？？？？" && !!info.name);
    }

    // ---- 詳細モーダル: 通常・激ムズ双方の代表8種類 ----
    for (const n of DETAIL_MODAL_SAMPLES) {
      const cardHandle = await page.evaluateHandle((num) => {
        let found = null;
        document.querySelectorAll("#trophy-grid .trophy-card-puzzle").forEach((card) => {
          const numEl = card.querySelector(".trophy-number");
          const cardNum = numEl ? parseInt(numEl.textContent.replace("No.", ""), 10) : null;
          if (cardNum === num) found = card;
        });
        if (found) found.scrollIntoView({ block: "center" });
        return found;
      }, n);
      await cardHandle.asElement().click();
      await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
      const detail = await page.evaluate(() => {
        const img = document.querySelector("#trophy-detail-body .trophy-mark-image");
        const icon = document.querySelector("#trophy-detail-body .trophy-mark-icon");
        const body = document.querySelector("#trophy-detail-body");
        return { src: img ? img.getAttribute("src") : null, hasIcon: !!icon, text: body ? body.textContent : "" };
      });
      check(`詳細モーダル(No.${n}): 512px固有画像を表示(パズルピースアイコンのままではない)`, !!detail.src && detail.src.includes(`assets/trophies/512/trophy_${n}.webp`) && detail.hasIcon === false);
      check(`詳細モーダル(No.${n}): 取得日が表示される`, /\d{4}/.test(detail.text));
      await page.click("#trophy-detail-close");
      await page.waitForTimeout(100);
    }

    // ---- 画像デコード成功確認 ----
    const naturalSizes = await page.evaluate(async (numberToQid) => {
      const results = {};
      for (const numStr of Object.keys(numberToQid)) {
        const num = Number(numStr);
        let card = null;
        document.querySelectorAll("#trophy-grid .trophy-card-puzzle").forEach((c) => {
          const numEl = c.querySelector(".trophy-number");
          if (numEl && parseInt(numEl.textContent.replace("No.", ""), 10) === num) card = c;
        });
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
    }, NUMBER_TO_QID);
    NEW_NUMBERS.forEach((n) => check(`No.${n} 画像デコード成功`, naturalSizes[n] > 0));

    // ---- 既存サンプルには変更がない(各モード代表の回帰ガード、
    // 謎解き第1〜7弾代表も含む) ----
    await page.evaluate(() => {
      [71, 80, 100].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [113, 122, 140].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [159, 191, 206, 220, 222, 238, 245, 255].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      TrophyModule.awardIfNew("trophy_1", "capital");
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });
    for (const n of [71, 80, 100, 113, 122, 140, 159, 191, 206, 220, 222, 238, 245, 255]) {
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

    // ---- 謎解き第1〜7弾(各弾の先頭・末尾代表)の画像表示に影響がないこと ----
    await page.evaluate(() => {
      [
        "puzzle-01", "puzzle-011",
        "puzzle-017", "puzzle-032",
        "puzzle-033", "puzzle-048",
        "puzzle-049", "puzzle-064",
        "puzzle-065", "puzzle-080",
        "puzzle-081", "puzzle-096",
        "puzzle-097", "puzzle-112",
      ].forEach((qid) => TrophyModule.evaluatePuzzleAnswer({ questionId: qid, correct: true }));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });
    for (const n of [256, 270, 276, 291, 292, 307, 308, 323, 324, 339, 340, 355, 356, 371]) {
      const src = await page.evaluate((num) => {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        return img ? img.getAttribute("src") : null;
      }, n);
      check(`No.${n}(謎解き第1〜7弾・既存): 対応関係に変更なし`, !!src && src.includes(`trophy_${n}.webp`));
    }

    const n222Info = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_222"]');
      const nameEl = card ? card.querySelector(".trophy-name") : null;
      return { name: nameEl ? nameEl.textContent.trim() : null };
    });
    check("No.222(第4弾の名称変更回帰ガード): 一覧カードで「未来のロボット誕生」のまま", n222Info.name === "未来のロボット誕生");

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
    check("No.142(PR#103フォロー修正の回帰ガード): 一覧カードで固有画像を維持(専用SVGに戻っていない)", n142Info.hasImg === true && n142Info.hasSvg === false);

    // ---- 獲得演出: No.372・No.381(通常/激ムズそれぞれ1件ずつ、演出共通
    // 仕様は無変更のまま正しく表示されることだけを確認する) ----
    await page.evaluate(() => {
      renderTrophyAwardScreen({ newTrophyIds: ["trophy_372", "trophy_381"], mode: null, total: null, correct: null });
      showScreen("screen-trophy-award");
    });
    await page.waitForSelector("#screen-trophy-award.active");
    const awardSrcs = await page.evaluate(() => {
      return Array.from(document.querySelectorAll("#trophy-award-list .trophy-mark-image")).map((img) => img.getAttribute("src"));
    });
    check("獲得演出: No.372(通常)の画像が表示される", awardSrcs.some((s) => s && s.includes("trophy_372.webp")));
    check("獲得演出: No.381(激ムズ)の画像が表示される", awardSrcs.some((s) => s && s.includes("trophy_381.webp")));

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
