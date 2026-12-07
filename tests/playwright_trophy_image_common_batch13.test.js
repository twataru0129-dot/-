// ==========================================================
// 既存共通トロフィー②(第13弾、No.49・51〜54・58〜70、全18種類)の
// 差分確認テスト。
//
// 今回の18種類は、第9〜11弾(No.386〜425)の新設「commonTrophy」系列とは
// 異なり、既存のmode:"common"(モード横断34件)に属する、もともと存在して
// いたトロフィー定義。今回追加したのは専用画像のみで、トロフィーの内部ID・
// 番号・名称・獲得条件・判定ロジック・保存データ・隠しトロフィーの解放条件・
// 総数・表示順・カテゴリー分類・説明文・UIには一切変更を加えていない。
//
// 18種類のうち7種類(No.53・61・62・64・65・67・70)は既存の
// HIDDEN_TROPHY_NUMBERS(js/trophy.js)により元からhidden:trueの隠し
// トロフィー。既存のbuildTrophyCardElement()のsecretLocked判定
// (secretLocked = !!def.hidden && !earnedOverall)により、未獲得の間は
// 名称「？？？？？？」・条件非表示・画像非表示(フォールバック🔒アイコンの
// まま)になる、他の隠しトロフィーと完全に同じ既存の仕組みがそのまま
// 適用される(今回の画像追加のための新規コードは一切ない)。
// 残り11種類(No.49・51・52・54・58・59・60・63・66・68・69)は
// hidden:falseのため、第10弾の36種類と同様、未獲得でも正式名称・条件は
// 常に公開される(画像だけがbuildTrophyMarkHtml()の既存ゲートで秘匿される)。
//
// 実行方法: node tests/playwright_trophy_image_common_batch13.test.js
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

const ALL_NUMBERS = [49, 51, 52, 53, 54, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70];
const HIDDEN_NUMBERS = [53, 61, 62, 64, 65, 67, 70];
const PUBLIC_NUMBERS = [49, 51, 52, 54, 58, 59, 60, 63, 66, 68, 69];
const NAMES = {
  49: "究極の世界マスター", 51: "知識の番人", 52: "表と裏の達人", 53: "奇跡の一問",
  54: "あきらめない挑戦者", 58: "真の世界王", 59: "世界の伝説", 60: "完璧じゃなくてもいい",
  61: "ラストワンの魔法", 62: "虹の架け橋", 63: "運命の再会", 64: "真夜中の探検家",
  65: "奇跡の数字", 66: "リベンジ成功！", 67: "世界の反対側", 68: "逆転の天才",
  69: "ラストの伝説", 70: "早朝の探検家",
};
const DETAIL_MODAL_SAMPLES = [49, 58, 59, 65, 67, 68, 69, 70];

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

    // ---- 登録整合性: 今回の18種類が新規登録され、既存398件は
    // 引き続きすべて揃っていること・重複なし・hidden判定が正しいことを確認 ----
    const registry = await page.evaluate((payload) => {
      const { allNums, hiddenNums } = payload;
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      const defs = TrophyModule.getAllDefinitions();
      const hiddenCorrect = hiddenNums.every((n) => {
        const def = defs.find((t) => t.number === n);
        return !!def && def.hidden === true;
      });
      const publicNums = allNums.filter((n) => !hiddenNums.includes(n));
      const publicCorrect = publicNums.every((n) => {
        const def = defs.find((t) => t.number === n);
        return !!def && def.hidden === false;
      });
      return {
        count: keys.length,
        newKeysPresent: allNums.every((n) => keys.includes(`trophy_${n}`)),
        dupFree: new Set(keys).size === keys.length,
        hiddenCorrect,
        publicCorrect,
        batch1CapitalStillPresent: [1, 39].every((n) => keys.includes(`trophy_${n}_capital`)),
        flagTriviaStillPresent: [71, 100].every((n) => keys.includes(`trophy_${n}`)),
        findcountryAllStillPresent: [159, 191, 206, 220, 255].every((n) => keys.includes(`trophy_${n}`)),
        puzzleAllStillPresent: [256, 307, 355, 371, 385].every((n) => keys.includes(`trophy_${n}`)),
        sevenWondersStillPresent: [386, 390, 393, 394].every((n) => keys.includes(`trophy_${n}`)),
        batch10StillPresent: [395, 403, 410].every((n) => keys.includes(`trophy_${n}`)),
        batch11StillPresent: [411, 412, 421, 425].every((n) => keys.includes(`trophy_${n}`)),
      };
    }, { allNums: ALL_NUMBERS, hiddenNums: HIDDEN_NUMBERS });
    check("TROPHY_IMAGE_ASSETSが416件以上(398+18、以降のバッチで増加しうる)", registry.count >= 416);
    check("重複なし", registry.dupFree === true);
    check("No.49・51〜54・58〜70のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("No.53・61・62・64・65・67・70は既存仕様どおりhidden:true", registry.hiddenCorrect === true);
    check("残り11種類は既存仕様どおりhidden:false", registry.publicCorrect === true);
    check("首都通常トロフィー(No.1・39)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア(No.71・100)に影響なし", registry.flagTriviaStillPresent === true);
    check("「どこかな？」全弾代表に影響なし", registry.findcountryAllStillPresent === true);
    check("謎解き全弾代表(No.256〜385)に影響なし", registry.puzzleAllStillPresent === true);
    check("世界7不思議・特別2種(No.386〜394)に影響なし", registry.sevenWondersStillPresent === true);
    check("第10弾(No.395〜410)に影響なし", registry.batch10StillPresent === true);
    check("第11弾(No.411〜425)に影響なし", registry.batch11StillPresent === true);

    const totalBefore = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数456件のまま(画像登録数とトロフィー定義総数は別概念)", totalBefore === 456);

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");
    await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });

    // ---- 未獲得時(公開11種類): 正式名称・条件は表示されるが、固有画像は
    // 表示しない(フォールバック絵文字アイコンのまま) ----
    const beforePublic = await page.evaluate((numToName) => {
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
    }, Object.fromEntries(PUBLIC_NUMBERS.map((n) => [n, NAMES[n]])));
    for (const n of PUBLIC_NUMBERS) {
      const info = beforePublic[n];
      check(`No.${n}(公開) 未獲得時: 固有画像を表示しない`, !!info && info.hasImage === false);
      check(`No.${n}(公開) 未獲得時: 正式名称が表示される`, !!info && info.name === NAMES[n]);
      check(`No.${n}(公開) 未獲得時: 獲得条件が表示される`, !!info && info.hasCond === true);
    }

    // ---- 未獲得時(隠し7種類): 名称「？？？？？？」・条件非表示・
    // 画像非表示。ネタバレ防止の既存仕様がそのまま維持されていることを確認 ----
    const beforeHidden = await page.evaluate((nums) => {
      const results = {};
      nums.forEach((n) => {
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        const nameEl = card ? card.querySelector(".trophy-name") : null;
        const condEl = card ? card.querySelector(".trophy-cond") : null;
        const descEl = card ? card.querySelector(".trophy-description") : null;
        results[n] = {
          hasImage: !!img,
          name: nameEl ? nameEl.textContent.trim() : null,
          hasCond: !!(condEl && condEl.textContent.trim()),
          hasDesc: !!(descEl && descEl.textContent.trim()),
          isSecretClass: card ? card.classList.contains("trophy-card-secret") : null,
        };
      });
      return results;
    }, HIDDEN_NUMBERS);
    for (const n of HIDDEN_NUMBERS) {
      const info = beforeHidden[n];
      check(`No.${n}(隠し) 未獲得時: 固有画像を表示しない`, !!info && info.hasImage === false);
      check(`No.${n}(隠し) 未獲得時: 名称が「？？？？？？」に伏せられる(ネタバレなし)`, !!info && info.name === "？？？？？？");
      check(`No.${n}(隠し) 未獲得時: 獲得条件が非表示`, !!info && info.hasCond === false);
      check(`No.${n}(隠し) 未獲得時: 説明文が非表示`, !!info && info.hasDesc === false);
      check(`No.${n}(隠し) 未獲得時: trophy-card-secretクラスが付与される`, !!info && info.isSecretClass === true);
    }

    // ---- 全18種類を開発用の直接awardIfNew()で獲得させる(表示確認目的、
    // 既存バッチのテストと同じ手法) ----
    await page.evaluate((nums) => {
      nums.forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    }, ALL_NUMBERS);

    const totalAfter = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("獲得後も総数456件のまま", totalAfter === 456);

    // ---- 獲得後: 一覧カードで固有画像・正式名称が表示される(隠しトロフィー
    // も獲得後はネタバレなく正式に公開される) ----
    const afterCheck = await page.evaluate((numToName) => {
      const results = {};
      Object.keys(numToName).forEach((numStr) => {
        const n = Number(numStr);
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        const nameEl = card ? card.querySelector(".trophy-name") : null;
        results[n] = {
          earned: card ? card.dataset.earned === "true" : null,
          src: img ? img.getAttribute("src") : null,
          name: nameEl ? nameEl.textContent.trim() : null,
        };
      });
      return results;
    }, NAMES);
    for (const n of ALL_NUMBERS) {
      const info = afterCheck[n];
      check(`No.${n} 獲得後: srcが対応するwebpを指す`, !!info && info.earned === true && !!info.src && info.src.includes(`trophy_${n}.webp`));
      check(`No.${n} 獲得後: 正式名称が表示される`, !!info && info.name === NAMES[n]);
    }

    // ---- 詳細モーダル: 代表8種類(No.58・59・69の装飾、No.65の「100」、
    // No.67の国旗、No.68のカード/×/✓/矢印を含む) ----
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

    // ---- 画像デコード成功確認(18種類全件) ----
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
    // (No.53[隠し]・No.69[公開、豪華装飾])で画像が正しく表示されることを確認 ----
    await page.evaluate(() => {
      renderTrophyAwardScreen({ newTrophyIds: ["trophy_53", "trophy_69"], mode: null, total: null, correct: null });
      showScreen("screen-trophy-award");
    });
    await page.waitForSelector("#screen-trophy-award.active");
    const awardSrcs = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll("#trophy-award-list .trophy-mark-image"));
      return imgs.map((img) => img.getAttribute("src"));
    });
    check("獲得演出: No.53の画像が表示される", awardSrcs.some((s) => s && s.includes("trophy_53.webp")));
    check("獲得演出: No.69の画像が表示される", awardSrcs.some((s) => s && s.includes("trophy_69.webp")));

    // ---- 既存フィルター機能への影響なし確認(カテゴリー「共通」で絞り込み
    // ても今回の18種類が正しく含まれる) ----
    const filterCheck = await page.evaluate((nums) => {
      state.trophyListFilter = { topBucket: "all", category: "common", status: "all" };
      renderTrophyListScreen();
      return nums.every((n) => !!document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`));
    }, ALL_NUMBERS);
    check("既存の「共通」カテゴリーフィルターで18種類すべて表示される", filterCheck === true);
    await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });

    // ---- 既存の丸型トロフィー(No.71・159・256・385・395・411)には
    // 影響がない(回帰確認) ----
    const regression = await page.evaluate(() => {
      [71, 159].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      ["puzzle-01", "puzzle-hard-05"].forEach((qid) => TrophyModule.evaluatePuzzleAnswer({ questionId: qid, correct: true }));
      [395, 411].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      const results = {};
      [71, 159, 256, 385, 395, 411].forEach((n) => {
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        results[n] = img ? img.getAttribute("src") : null;
      });
      return results;
    });
    for (const n of [71, 159, 256, 385, 395, 411]) {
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
