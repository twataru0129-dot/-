// ==========================================================
// 世界図鑑トロフィー(第14弾、No.143〜158・259〜262、全20種類)の
// 差分確認テスト。
//
// No.143〜157・259〜261の16種類は通常の円形トロフィー(他バッチと同じ
// buildTrophyMarkHtml経由)。No.158「世界の叡智」は既存のGREAT_LEGEND_
// TROPHY_NUMBER(isLegendTrophyNumber)により、#142「都の神話」と同じ
// 「最高級デザイン」(trophy-card-legend)の対象だが、丸型画像自体は通常と
// 同じ円形表示(COMMON_LANDSCAPE_NUMBERSには含まれない)。かつ既存の
// HIDDEN_TROPHY_NUMBERSにより未獲得時は名称「？？？？？？」に伏せられる
// (secretLocked)。No.262「世界の大賢者」は世界図鑑トロフィーの最上位
// (19種類コンプリート)で、翼・王冠・宝石が円の外に広がる非円形デザイン
// のため、本バッチでCOMMON_LANDSCAPE_NUMBERSに追加し(JSロジックの新規
// 追加は最小限の1行のみ)、第9・11弾と同じ既存の非円形(landscape)表示
// 機構(trophyHeroImageHtml・CSS)をそのまま再利用する。hidden:falseの
// ため未獲得でも正式名称・条件は常に公開される。
//
// 実行方法: node tests/playwright_trophy_image_encyclopedia_batch14.test.js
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

const CIRCULAR_NUMBERS = [143, 144, 145, 146, 147, 148, 149, 150, 151, 152, 153, 154, 155, 156, 157, 259, 260, 261];
const LEGEND_NUMBER = 158;
const SPECIAL_NUMBER = 262;
const ALL_NUMBERS = [...CIRCULAR_NUMBERS, LEGEND_NUMBER, SPECIAL_NUMBER];
const NAMES = {
  143: "はじめての探検", 144: "世界への第一歩", 145: "知識の探求者", 146: "世界を知る者",
  147: "世界図鑑マスター", 148: "アジアの研究者", 149: "ヨーロッパの研究者", 150: "アフリカの研究者",
  151: "北米の研究者", 152: "南米の研究者", 153: "オセアニアの研究者", 154: "未知への好奇心",
  155: "世界をつなぐ旅人", 156: "知識を力に", 157: "学び直しの達人", 158: "世界の叡智",
  259: "未知なる領域の探究者", 260: "世界を結ぶ地図師", 261: "知識の道しるべ", 262: "世界の大賢者",
};
const DETAIL_MODAL_SAMPLES = [143, 147, 156, 157, 259, 261];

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

    // ---- 登録整合性 ----
    const registry = await page.evaluate((payload) => {
      const { allNums, legendNum } = payload;
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      const defs = TrophyModule.getAllDefinitions();
      const def158 = defs.find((d) => d.number === legendNum);
      const def262 = defs.find((d) => d.number === 262);
      return {
        count: keys.length,
        newKeysPresent: allNums.every((n) => keys.includes(`trophy_${n}`)),
        dupFree: new Set(keys).size === keys.length,
        is158Hidden: !!def158 && def158.hidden === true,
        is158Name: def158 ? def158.name : null,
        is158Condition: def158 ? def158.condition : null,
        is262Public: !!def262 && def262.hidden === false,
        batch1CapitalStillPresent: [1, 39].every((n) => keys.includes(`trophy_${n}_capital`)),
        flagTriviaStillPresent: [71, 100].every((n) => keys.includes(`trophy_${n}`)),
        findcountryAllStillPresent: [159, 191, 206, 220, 255].every((n) => keys.includes(`trophy_${n}`)),
        puzzleAllStillPresent: [256, 307, 355, 371, 385].every((n) => keys.includes(`trophy_${n}`)),
        sevenWondersStillPresent: [386, 390, 393, 394].every((n) => keys.includes(`trophy_${n}`)),
        batch10StillPresent: [395, 403, 410].every((n) => keys.includes(`trophy_${n}`)),
        batch11StillPresent: [411, 412, 421, 425].every((n) => keys.includes(`trophy_${n}`)),
        batch13StillPresent: [49, 53, 59, 65, 67, 68, 70].every((n) => keys.includes(`trophy_${n}`)),
        batch12StillPresent: [20, 29, 40, 46, 48].every((n) => keys.includes(`trophy_${n}`)),
        legacy142StillPresent: keys.includes("trophy_142"),
      };
    }, { allNums: ALL_NUMBERS, legendNum: LEGEND_NUMBER });
    check("TROPHY_IMAGE_ASSETSが452件以上(432+20)", registry.count >= 452);
    check("重複なし", registry.dupFree === true);
    check("No.143〜158・259〜262のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("No.158は既存仕様どおりhidden:true", registry.is158Hidden === true);
    check("No.158の正式名称は「世界の叡智」", registry.is158Name === "世界の叡智");
    check("No.158の獲得条件はCOUNTRIES全198件閲覧+No.148〜153全獲得", registry.is158Condition === "世界図鑑でCOUNTRIES全198件を閲覧し、No.148〜153の地域制覇トロフィーを全て獲得");
    check("No.262は既存仕様どおりhidden:false(公開)", registry.is262Public === true);
    check("首都通常トロフィー(No.1・39)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア(No.71・100)に影響なし", registry.flagTriviaStillPresent === true);
    check("「どこかな？」全弾代表に影響なし", registry.findcountryAllStillPresent === true);
    check("謎解き全弾代表(No.256〜385)に影響なし", registry.puzzleAllStillPresent === true);
    check("世界7不思議・特別2種(No.386〜394)に影響なし", registry.sevenWondersStillPresent === true);
    check("第10弾(No.395〜410)に影響なし", registry.batch10StillPresent === true);
    check("第11弾(No.411〜425)に影響なし", registry.batch11StillPresent === true);
    check("第13弾(No.49等)に影響なし", registry.batch13StillPresent === true);
    check("第12弾(No.20等)に影響なし", registry.batch12StillPresent === true);
    check("既存No.142(都の神話)の画像参照に影響なし", registry.legacy142StillPresent === true);

    const totalBefore = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数452件のまま(画像登録数とトロフィー定義総数は別概念)", totalBefore === 452);

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");
    await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });

    // ---- 未獲得時(通常16種類+No.262公開): 正式名称・条件は表示、画像は非表示 ----
    const publicNumbers = [...CIRCULAR_NUMBERS, SPECIAL_NUMBER];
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
    }, Object.fromEntries(publicNumbers.map((n) => [n, NAMES[n]])));
    for (const n of publicNumbers) {
      const info = beforePublic[n];
      check(`No.${n}(公開) 未獲得時: 固有画像を表示しない`, !!info && info.hasImage === false);
      check(`No.${n}(公開) 未獲得時: 正式名称が表示される`, !!info && info.name === NAMES[n]);
      check(`No.${n}(公開) 未獲得時: 獲得条件が表示される`, !!info && info.hasCond === true);
    }

    // ---- 未獲得時(No.158、隠し+レジェンド): 名称「？？？？？？」・
    // 条件非表示・画像非表示(ネタバレ防止) ----
    const before158 = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid [data-trophy-id="trophy_158"]');
      const img = card ? card.querySelector(".trophy-mark-image") : null;
      const nameEl = card ? card.querySelector(".trophy-name") : null;
      const condEl = card ? card.querySelector(".trophy-cond") : null;
      return {
        hasImage: !!img,
        name: nameEl ? nameEl.textContent.trim() : null,
        hasCond: !!(condEl && condEl.textContent.trim()),
        isSecretClass: card ? card.classList.contains("trophy-card-secret") : null,
      };
    });
    check("No.158(隠し+レジェンド) 未獲得時: 固有画像を表示しない", before158.hasImage === false);
    check("No.158(隠し+レジェンド) 未獲得時: 名称が「？？？？？？」に伏せられる(ネタバレなし)", before158.name === "？？？？？？");
    check("No.158(隠し+レジェンド) 未獲得時: 獲得条件が非表示", before158.hasCond === false);
    check("No.158(隠し+レジェンド) 未獲得時: trophy-card-secretクラスが付与される", before158.isSecretClass === true);

    // ---- 全20種類を開発用の直接awardIfNew()で獲得させる ----
    await page.evaluate((nums) => {
      nums.forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    }, ALL_NUMBERS);

    const totalAfter = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("獲得後も総数452件のまま", totalAfter === 452);

    // ---- 獲得後: 一覧カードで固有画像・正式名称が表示される。No.158は
    // trophy-card-legend、No.262はtrophy-mark-landscape(非円形)が付与 ----
    const afterCheck = await page.evaluate((numToName) => {
      const results = {};
      Object.keys(numToName).forEach((numStr) => {
        const n = Number(numStr);
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        const mark = card ? card.querySelector(".trophy-mark.earned") : null;
        results[n] = {
          earned: card ? card.dataset.earned === "true" : null,
          src: img ? img.getAttribute("src") : null,
          srcset: img ? img.getAttribute("srcset") : null,
          isLegendCard: card ? card.classList.contains("trophy-card-legend") : null,
          isLandscapeMark: mark ? mark.classList.contains("trophy-mark-landscape") : null,
        };
      });
      return results;
    }, NAMES);
    for (const n of ALL_NUMBERS) {
      const info = afterCheck[n];
      check(`No.${n} 獲得後: srcが対応するwebpを指す`, !!info && info.earned === true && !!info.src && info.src.includes(`trophy_${n}.webp`));
    }
    check("No.158 獲得後: trophy-card-legendクラスが付与される", afterCheck[158].isLegendCard === true);
    check("No.158 獲得後: 丸型のまま(trophy-mark-landscapeは付与されない)", afterCheck[158].isLandscapeMark === false);
    check("No.262 獲得後: trophy-mark-landscapeクラスが付与される(非円形)", afterCheck[262].isLandscapeMark === true);
    check("No.262 獲得後: srcset(256w/512w)付きの高解像度版を使用", !!afterCheck[262].srcset && afterCheck[262].srcset.includes("256w") && afterCheck[262].srcset.includes("512w"));
    check("No.262 獲得後: trophy-card-legendクラスは付与されない(既存legend3件のみ)", afterCheck[262].isLegendCard === false);

    // ---- 詳細モーダル: 代表6種類(通常) ----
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

    // ---- 詳細モーダル: No.158(legend)・No.262(landscape、非円形) ----
    for (const n of [158, 262]) {
      const cardHandle = await page.evaluateHandle((num) => {
        const el = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${num}"]`);
        if (el) el.scrollIntoView({ block: "center" });
        return el;
      }, n);
      await cardHandle.asElement().click();
      await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
      const detail = await page.evaluate(() => {
        const img = document.querySelector("#trophy-detail-body .trophy-mark-image");
        return { hasImg: !!img, src: img ? img.getAttribute("src") : null };
      });
      check(`詳細モーダル(No.${n}): 固有画像が表示される`, detail.hasImg === true && !!detail.src && detail.src.includes(`trophy_${n}.webp`));
      await page.click("#trophy-detail-close");
      await page.waitForTimeout(100);
    }

    // ---- 画像デコード成功確認(20種類全件) ----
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

    // ---- 獲得演出(screen-trophy-award、汎用キュー経由): No.147(通常)・
    // No.262(非円形・特別仕様)で画像が正しく表示されることを確認 ----
    await page.evaluate(() => {
      renderTrophyAwardScreen({ newTrophyIds: ["trophy_147", "trophy_262"], mode: null, total: null, correct: null });
      showScreen("screen-trophy-award");
    });
    await page.waitForSelector("#screen-trophy-award.active");
    const awardInfo = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll("#trophy-award-list .trophy-mark-image"));
      return imgs.map((img) => ({ src: img.getAttribute("src"), isLandscapeMark: !!img.closest(".trophy-award-mark-landscape") }));
    });
    check("獲得演出: No.147の画像が表示される", awardInfo.some((i) => i.src && i.src.includes("trophy_147.webp")));
    check("獲得演出: No.262の画像が表示される(非円形マーク付き)", awardInfo.some((i) => i.src && i.src.includes("trophy_262.webp") && i.isLandscapeMark));

    // ---- No.158専用のレジェンド達成演出(screen-trophy-legend)で固有画像が
    // 表示されることを確認(既存の#142・#425と同じ経路) ----
    const legendScreenInfo = await page.evaluate(() => {
      renderLegendAwardScreen(158);
      const wrap = document.getElementById("legend-icon-wrap");
      const img = wrap ? wrap.querySelector(".trophy-mark-image") : null;
      return { hasWrap: !!wrap, hasImg: !!img, src: img ? img.getAttribute("src") : null };
    });
    check("No.158専用演出画面: 画像が表示される", legendScreenInfo.hasImg === true && !!legendScreenInfo.src && legendScreenInfo.src.includes("trophy_158"));

    // ---- 既存フィルター機能への影響なし確認(世界図鑑カテゴリー) ----
    const filterCheck = await page.evaluate((nums) => {
      state.trophyListFilter = { topBucket: "all", category: "encyclopedia", status: "all" };
      renderTrophyListScreen();
      return nums.every((n) => !!document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`));
    }, ALL_NUMBERS);
    check("既存の「世界図鑑」カテゴリーフィルターで20種類すべて表示される", filterCheck === true);
    await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });

    // ---- 既存の丸型トロフィー・前バッチへの回帰確認 ----
    const regression = await page.evaluate(() => {
      [71, 159].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      ["puzzle-01", "puzzle-hard-05"].forEach((qid) => TrophyModule.evaluatePuzzleAnswer({ questionId: qid, correct: true }));
      [395, 411, 49, 20, 142].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      const results = {};
      [71, 159, 256, 385, 395, 411, 49, 20, 142].forEach((n) => {
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        results[n] = img ? img.getAttribute("src") : null;
      });
      return results;
    });
    for (const n of [71, 159, 256, 385, 395, 411, 49, 20, 142]) {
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
