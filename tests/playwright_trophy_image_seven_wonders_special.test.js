// ==========================================================
// 世界7不思議本体7問(No.386〜392)+隠し特別2種(No.393ミステリーハンター・
// No.394全知全能の神、計9種類)の固有トロフィー画像の差分確認テスト。
//
// 世界7不思議の既存の解放条件・判定・7日間ロック・演出遷移そのものは
// tests/playwright_seven_wonders.test.js で既に広く検証済みのため、この
// テストでは再検証しない(このテストを実行する前に、既存テストが全件
// 成功することを別途確認している)。ここでは今回追加した9種類固有の
// 画像登録・秘匿表示(未解放・未獲得時に正解の手がかりになる画像を
// 絶対に表示しない)・横長の特別画像が丸型マスクなしで正しく表示される
// ことだけを確認する。
//
// 既存のbuildTrophyMarkHtml()の共通ゲート(imageKeyはearned &&
// typeof number === "number"の場合のみ解決)は他のトロフィーと完全に
// 同じで、丸型マスクの解除は表示側(CSSのtrophy-mark-landscape修飾
// クラス)だけで行っている。そのため秘匿性に関する確認観点は他の
// 謎解きバッチのテストと同じ考え方で検証する。
//
// 実行方法: node tests/playwright_trophy_image_seven_wonders_special.test.js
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

const SEVEN_WONDERS_NUMBERS = [386, 387, 388, 389, 390, 391, 392];
const ALL_NUMBERS = [...SEVEN_WONDERS_NUMBERS, 393, 394];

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

async function answerCurrentFlagScreen(page, answerIds) {
  for (const id of answerIds) {
    await page.click(`.puzzle-flag-card[data-id="${id}"]`);
  }
  await page.click("#puzzle-answer-submit");
}

// #btn-trophy-listはscreen-topにしか存在しないため、謎解き挑戦画面など
// 任意の画面からトロフィー一覧へ戻るには、一度トップへ再読み込みしてから
// 改めて開く(localStorageの獲得記録はページ再読み込みをまたいで保持される)
async function openTrophyList(page, baseUrl) {
  await page.goto(baseUrl, { waitUntil: "load" });
  await page.click("#btn-trophy-list");
  await page.waitForSelector("#screen-trophy-list.active");
  await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });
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
    await page.goto(baseUrl, { waitUntil: "load" });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "load" });
    await page.waitForSelector("#screen-top.active");

    // ---- 登録整合性: No.386〜394が新規登録され、既存358種類は
    // 引き続きすべて揃っていること・重複なしを確認する ----
    const registry = await page.evaluate((nums) => {
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      return {
        count: keys.length,
        newKeysPresent: nums.every((n) => keys.includes(`trophy_${n}`)),
        dupFree: new Set(keys).size === keys.length,
        puzzleBatch8StillPresent: [372, 380, 385].every((n) => keys.includes(`trophy_${n}`)),
        puzzleBatch1to7Spot: [256, 291, 307, 323, 339, 355, 371].every((n) => keys.includes(`trophy_${n}`)),
      };
    }, ALL_NUMBERS);
    check("TROPHY_IMAGE_ASSETSが367件以上(358+9)", registry.count >= 367);
    check("重複なし", registry.dupFree === true);
    check("No.386〜394のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("謎解き第8弾(No.372/380/385)に影響なし", registry.puzzleBatch8StillPresent === true);
    check("謎解き第1〜7弾代表に影響なし", registry.puzzleBatch1to7Spot === true);

    const totalBefore = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数452件のまま(画像追加のみ、定義数は変化しない)", totalBefore === 452);

    // ---- 未解放時: 世界7不思議7問はロック表示(鍵アイコン)で、固有画像は
    // 一切表示されない ----
    await page.click("#btn-trophy-list");
    await page.waitForSelector("#screen-trophy-list.active");
    await page.click('#trophy-bucket-grid .trophy-category-chip[data-bucket="sevenWonders"]');
    await page.waitForTimeout(150);
    const lockedCheck = await page.evaluate(() => {
      const lockedCards = Array.from(document.querySelectorAll(".trophy-card-sevenwonder-locked"));
      return {
        count: lockedCards.length,
        anyHasImage: lockedCards.some((c) => !!c.querySelector(".trophy-mark-image")),
      };
    });
    check("未解放時: 世界7不思議7問はすべてロック表示", lockedCheck.count >= 7);
    check("未解放時: ロック中のカードに固有画像は一切出ない", lockedCheck.anyHasImage === false);

    // ---- 未獲得時: ミステリーハンター・全知全能の神は？？？？？？で
    // 完全に伏せられ、固有画像も表示されない ----
    const specialBefore = await page.evaluate((nums) => {
      const results = {};
      nums.forEach((n) => {
        const card = document.querySelector(`[data-trophy-id="trophy_${n}"]`);
        const nameEl = card ? card.querySelector(".trophy-name") : null;
        results[n] = { name: nameEl ? nameEl.textContent.trim() : null, hasImage: !!(card && card.querySelector(".trophy-mark-image")) };
      });
      return results;
    }, [393, 394]);
    check("No.393 未発見時: ？？？？？？で伏せられ、固有画像も出ない", specialBefore[393].name === "？？？？？？" && specialBefore[393].hasImage === false);
    check("No.394 未発見時: ？？？？？？で伏せられ、固有画像も出ない", specialBefore[394].name === "？？？？？？" && specialBefore[394].hasImage === false);

    // ---- 通常謎解き130問全問正解→最後の1問を実UIで解き、ミステリー
    // ハンター解放演出で画像が正しく表示されることを確認する ----
    const lastInfo = await page.evaluate(() => {
      const defs = TrophyModule.getAllDefinitions().filter((d) => d.category === "puzzle" && d.puzzleQuestionId);
      const last = defs[defs.length - 1];
      defs.slice(0, -1).forEach((d) => {
        TrophyModule.evaluatePuzzleAnswer({ questionId: d.puzzleQuestionId, correct: true });
      });
      return { lastQuestionId: last.puzzleQuestionId, lastAnswerIds: PUZZLE_QUESTIONS_BY_ID[last.puzzleQuestionId].answerIds.slice() };
    });
    await page.goto(`${baseUrl}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-trophy-list");
    await page.waitForSelector("#btn-dev-puzzle-entry:not(.hidden)");
    await page.click("#btn-dev-puzzle-entry");
    await page.waitForSelector(`.puzzle-dev-question-btn[data-question-id="${lastInfo.lastQuestionId}"]`);
    await page.click(`.puzzle-dev-question-btn[data-question-id="${lastInfo.lastQuestionId}"]`);
    await page.waitForSelector("#screen-puzzle-flag-select.active");
    await answerCurrentFlagScreen(page, lastInfo.lastAnswerIds);
    await page.waitForSelector("#screen-puzzle-trophy-award.active", { timeout: 4000 });
    await page.click("#btn-puzzle-award-close");
    await page.waitForSelector("#screen-seven-wonders-unlock.active", { timeout: 4000 });
    const unlockIconInfo = await page.evaluate(() => {
      const wrap = document.getElementById("seven-wonders-unlock-icon-wrap");
      const img = wrap ? wrap.querySelector(".trophy-mark-image") : null;
      return { hasImg: !!img, src: img ? img.getAttribute("src") : null };
    });
    check("ミステリーハンター解放演出: 横長の固有画像(trophy_393)が表示される", unlockIconInfo.hasImg === true && unlockIconInfo.src.includes("trophy_393.webp"));
    await page.click("#btn-seven-wonders-unlock-continue");
    await page.waitForSelector("#screen-puzzle-flag-select.active", { timeout: 4000 });

    // ---- 解放後: 一覧でNo.386〜392(未解答)はまだ画像なし(🗝️アイコンの
    // まま)。ミステリーハンター(393)は獲得済みで画像が表示される ----
    await openTrophyList(page, baseUrl);
    const afterUnlockCheck = await page.evaluate(() => {
      const card386 = document.querySelector('[data-trophy-id="trophy_386"]');
      const card393 = document.querySelector('[data-trophy-id="trophy_393"]');
      return {
        card386HasImage: !!(card386 && card386.querySelector(".trophy-mark-image")),
        card393Src: card393 && card393.querySelector(".trophy-mark-image") ? card393.querySelector(".trophy-mark-image").getAttribute("src") : null,
        card393Landscape: !!(card393 && card393.querySelector(".trophy-mark.trophy-mark-landscape")),
      };
    });
    check("解放直後: No.386はまだ未解答のため固有画像は出ない", afterUnlockCheck.card386HasImage === false);
    check("ミステリーハンター獲得後: 一覧で固有画像(trophy_393)が表示される", !!afterUnlockCheck.card393Src && afterUnlockCheck.card393Src.includes("trophy_393.webp"));
    check("ミステリーハンター獲得後: 丸型マスクではなく横長表示(trophy-mark-landscape)になっている", afterUnlockCheck.card393Landscape === true);

    // ---- 世界7不思議7問のうち6問を正解させ、7問目を実UIで解いて
    // 全知全能の神の演出で画像が正しく表示されることを確認する ----
    await page.evaluate(() => {
      const list = typeof SEVEN_WONDERS_QUESTIONS !== "undefined" ? SEVEN_WONDERS_QUESTIONS : [];
      list.slice(0, -1).forEach((q) => TrophyModule.evaluateSevenWonderAnswer({ questionId: q.id, correct: true }));
    });
    await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });
    const lastWonder = await page.evaluate(() => {
      const list = typeof SEVEN_WONDERS_QUESTIONS !== "undefined" ? SEVEN_WONDERS_QUESTIONS : [];
      const last = list[list.length - 1];
      return { number: last.trophyNumber, answerIds: last.answerIds.slice() };
    });
    const challengeBtn = await page.$(`[data-trophy-id="trophy_${lastWonder.number}"] .btn-sevenwonder-challenge`);
    await challengeBtn.click();
    await page.waitForSelector("#screen-puzzle-flag-select.active");
    await answerCurrentFlagScreen(page, lastWonder.answerIds);
    await page.waitForSelector("#screen-puzzle-trophy-award.active", { timeout: 4000 });
    const lastWonderAwardInfo = await page.evaluate(() => {
      const wrap = document.getElementById("puzzle-award-icon-wrap");
      const img = wrap ? wrap.querySelector(".trophy-mark-image") : null;
      return { isLandscapeWrap: wrap.classList.contains("puzzle-award-icon-wrap-landscape"), hasImg: !!img, src: img ? img.getAttribute("src") : null };
    });
    check(`世界7不思議獲得演出(No.${lastWonder.number}): 横長表示クラスが付く`, lastWonderAwardInfo.isLandscapeWrap === true);
    check(`世界7不思議獲得演出(No.${lastWonder.number}): 固有画像が表示される`, lastWonderAwardInfo.hasImg === true && lastWonderAwardInfo.src.includes(`trophy_${lastWonder.number}.webp`));
    await page.click("#btn-puzzle-award-close");
    await page.waitForSelector("#screen-seven-wonders-omniscient.active", { timeout: 4000 });
    const omniscientIconInfo = await page.evaluate(() => {
      const wrap = document.getElementById("seven-wonders-omniscient-icon-wrap");
      const img = wrap ? wrap.querySelector(".trophy-mark-image") : null;
      return { hasImg: !!img, src: img ? img.getAttribute("src") : null };
    });
    check("全知全能の神の全制覇演出: 横長の固有画像(trophy_394)が表示される", omniscientIconInfo.hasImg === true && omniscientIconInfo.src.includes("trophy_394.webp"));
    await page.click("#btn-seven-wonders-omniscient-continue");

    const totalAfter = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("獲得後も総数452件のまま", totalAfter === 452);

    // ---- 一覧: 386〜394すべて獲得後、正しい画像・横長表示になっている ----
    await openTrophyList(page, baseUrl);
    const gridFinal = await page.evaluate((nums) => {
      const results = {};
      nums.forEach((n) => {
        const card = document.querySelector(`[data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        const landscapeMark = card ? card.querySelector(".trophy-mark.trophy-mark-landscape") : null;
        results[n] = { src: img ? img.getAttribute("src") : null, landscape: !!landscapeMark, name: card ? card.querySelector(".trophy-name").textContent.trim() : null };
      });
      return results;
    }, ALL_NUMBERS);
    for (const n of ALL_NUMBERS) {
      const info = gridFinal[n];
      check(`No.${n} 一覧: srcが対応するwebpを指す`, !!info && !!info.src && info.src.includes(`trophy_${n}.webp`));
      check(`No.${n} 一覧: 円形マスクではなく横長表示(trophy-mark-landscape)`, !!info && info.landscape === true);
      check(`No.${n} 一覧: 正式名称が表示される(伏せられていない)`, !!info && info.name !== "？？？？？？" && !!info.name);
    }

    // ---- 詳細モーダル非対象であることの確認(既存仕様、今回変更していない) ----
    // isTrophyDetailEligible()は.trophy-card-sevenwonder(世界7不思議専用
    // カード、隠し特別2種を含む)を元々対象外としている(ロック中タップ案内・
    // 7日間クールダウン表示・挑戦フローという専用インタラクションを優先する
    // ため)。今回の画像追加でこの既存の除外ロジックには一切手を加えておらず、
    // 一覧カード自体が既に十分な大きさの横長画像を常時表示するため、
    // クリックしても詳細モーダルが開かないことを確認する
    const detailEligibility = await page.evaluate((nums) => {
      const results = {};
      nums.forEach((n) => {
        const card = document.querySelector(`[data-trophy-id="trophy_${n}"]`);
        results[n] = !!card && card.classList.contains("trophy-card-sevenwonder");
      });
      return results;
    }, [389, 393, 394]);
    for (const n of [389, 393, 394]) {
      check(`No.${n}: 既存仕様どおり汎用の詳細モーダル対象外(trophy-card-sevenwonderクラス)のまま`, detailEligibility[n] === true);
    }

    // ---- 画像デコード成功確認(386〜394全件) ----
    const naturalSizes = await page.evaluate(async (nums) => {
      const results = {};
      for (const num of nums) {
        const card = document.querySelector(`[data-trophy-id="trophy_${num}"]`);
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

    // ---- 既存の丸型トロフィー(No.1・71・159・256・372)には今回のCSS変更
    // (trophy-mark-landscape追加)の影響が一切なく、引き続き円形マスクが
    // かかっていることを確認する(回帰確認) ----
    const circularRegression = await page.evaluate(() => {
      TrophyModule.awardIfNew("trophy_1", "capital");
      TrophyModule.awardIfNew("trophy_71");
      TrophyModule.awardIfNew("trophy_159");
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      const results = {};
      [71, 159, 256, 372].forEach((n) => {
        const card = document.querySelector(`[data-trophy-id="trophy_${n}"]`);
        const mark = card ? card.querySelector(".trophy-mark") : null;
        results[n] = { hasLandscapeClass: !!(mark && mark.classList.contains("trophy-mark-landscape")) };
      });
      const capitalCard = document.querySelector('[data-trophy-id="trophy_1"][data-split-mode="首都クイズ"]');
      const capitalMark = capitalCard ? capitalCard.querySelector(".trophy-mark") : null;
      results[1] = { hasLandscapeClass: !!(capitalMark && capitalMark.classList.contains("trophy-mark-landscape")) };
      return results;
    });
    for (const n of [1, 71, 159, 256, 372]) {
      check(`No.${n}(既存・丸型): trophy-mark-landscapeが付いていない(円形マスクのまま)`, circularRegression[n].hasLandscapeClass === false);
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
