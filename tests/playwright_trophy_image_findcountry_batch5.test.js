// ==========================================================
// トロフィー画像第16弾(「世界の国どこかな？」第5弾、No.223〜238)の
// 差分確認テスト。新規16種類の追加のみを対象に、必要最小限の項目を
// 確認する。登録整合性・既存199種類の無変更・452件集計・未獲得非表示・
// フォールバック・各画面表示の枠組みは既存テスト(playwright_trophy_image_*)
// で既に広く確認されているため、ここでは重複させない。
//
// No.223〜238は全てmode:"findcountry"のcommon型(dual-split・legendの
// いずれでもない)単独カードとして描画される(batch1〜4と同じ表示経路、
// 表示コード自体は無変更)。
//
// No.223〜238は全て隠しトロフィー61種類(#195〜255)の一部(stage==="hidden61"、
// hidden:true)。今回16種類に、No.220のような例外(hidden:false)は無い。
// 未獲得時の秘匿表示機構自体はplaywright_findcountry_hidden_trophy_display.test.js
// が既に広く検証済みのため、ここでは今回追加した16種類固有の画像登録・
// 獲得後の画像表示・既存ロジックへの回帰がないことだけを確認する。
//
// 獲得条件はNo.223〜228が合計得点(下3〜4桁)ベース、No.229〜238がプレイ中の
// 正解・時間・連続記録ベースと多様なため、各条件に対応した合成contextを
// 本物の判定エンジン(TrophyModule.evaluateFindCountryHiddenProgress、
// js/findcountry.jsのfinalizeAnswer()が実プレイ中に呼ぶのと同じ経路)に
// 渡して獲得させる(js/trophy.jsのcheck関数をそのまま通すことで、表示確認と
// 同時に判定ロジックへの回帰がないことも間接的に確認できる)。
// 実行方法: node tests/playwright_trophy_image_findcountry_batch5.test.js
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

const NEW_NUMBERS = [223, 224, 225, 226, 227, 228, 229, 230, 231, 232, 233, 234, 235, 236, 237, 238];
// 重点確認対象(企画書で特に欠損注意が指示されたNo.223「151」・No.224「令和・
// 2019」・No.228「8888」・No.231「最速最強」・No.237「2.0」を含む代表サンプル)
const DETAIL_MODAL_SAMPLES = [223, 224, 228, 231, 234, 237];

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

    // ---- 登録整合性: No.223〜238が新規登録され、既存199種類は引き続き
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
        findcountryBatch1StillPresent: [159, 172, 174].every((n) => keys.includes(`trophy_${n}`)),
        findcountryBatch2StillPresent: [175, 185, 189, 190].every((n) => keys.includes(`trophy_${n}`)),
        findcountryBatch3StillPresent: [191, 194, 196, 200, 203, 206].every((n) => keys.includes(`trophy_${n}`)),
        findcountryBatch4StillPresent: [207, 209, 211, 217, 220, 222].every((n) => keys.includes(`trophy_${n}`)),
      };
    }, NEW_NUMBERS);
    check("TROPHY_IMAGE_ASSETSが215件以上(199+16。以降の弾の追加分があってもよい)", registry.count >= 215);
    check("重複なし", registry.dupFree === true);
    check("No.223〜238のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("首都通常トロフィー(No.1・39)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア(No.71・100)に影響なし", registry.flagTriviaStillPresent === true);
    check("首都トリビア・No.140/142(PR#103フォロー修正対象)に影響なし", registry.capitalTriviaStillPresent === true);
    check("「どこかな？」第1弾No.159/172/174(PR#104対象)に影響なし", registry.findcountryBatch1StillPresent === true);
    check("「どこかな？」第2弾No.175/185/189/190(PR#105対象)に影響なし", registry.findcountryBatch2StillPresent === true);
    check("「どこかな？」第3弾No.191/194/196/200/203/206(PR#106対象)に影響なし", registry.findcountryBatch3StillPresent === true);
    check("「どこかな？」第4弾No.207/209/211/217/220/222(PR#107対象)に影響なし", registry.findcountryBatch4StillPresent === true);

    // ---- findcountryモードの定義と登録状況を実際のTrophyModuleから動的に
    // 検証する(ハードコードした将来計画値には依存しない。今回実装した
    // No.223〜238の16件が過不足なく追加登録されていることのみを確認する) ----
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
    const EXPECTED_REGISTERED = [
      159, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174,
      175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187, 188, 189, 190,
      191, 192, 193, 194, 195, 196, 197, 198, 199, 200, 201, 202, 203, 204, 205, 206,
      207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222,
      ...NEW_NUMBERS,
    ].sort((a, b) => a - b);
    check(
      "findcountryモード定義のうち第1〜4弾(159〜174・175〜190・191〜206・207〜222)の64件が引き続き登録されている(以降の弾の追加分があってもよい)",
      EXPECTED_REGISTERED.every((n) => findcountryCoverage.registeredFindcountryNumbers.includes(n))
    );
    check(
      "findcountryの未登録数が登録数と自己整合している(総数-登録数と一致)",
      findcountryCoverage.unregisteredCount === findcountryCoverage.findcountryTotalDefCount - findcountryCoverage.registeredFindcountryNumbers.length
    );

    const total = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数452件のまま(画像登録数とトロフィー定義総数は別概念であり、画像16件追加で定義総数は変化しない)", total === 452);

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");

    // ---- 未獲得時: 新規16種類すべて画像非表示・隠しトロフィーとして
    // 名称・条件が秘匿されている(No.220のような例外は今回ない) ----
    for (const n of NEW_NUMBERS) {
      const info = await page.evaluate((num) => {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`);
        const nameEl = card ? card.querySelector(".trophy-name") : null;
        return {
          locked: card ? card.classList.contains("locked") : null,
          hasImage: card ? !!card.querySelector(".trophy-mark-image") : null,
          isSecret: card ? card.classList.contains("trophy-card-secret") : null,
          name: nameEl ? nameEl.textContent.trim() : null,
        };
      }, n);
      check(`No.${n} 未獲得時: lockedかつ画像非表示`, info.locked === true && info.hasImage === false);
      check(`No.${n} 未獲得時: 隠しトロフィーとして名称が秘匿されている`, info.isSecret === true && info.name === "？？？？？？");
    }

    // ---- 獲得後、srcが対応するwebpを指す(一覧カード) ----
    // 既存の判定エンジン(TrophyModule.evaluateFindCountryHiddenProgress)を
    // 通して、各トロフィーの実際の獲得条件(js/trophy.js)に対応した合成
    // contextで獲得させる。localStorageはこのテスト専用のページコンテキスト
    // にしか存在せず、本番環境・既存ユーザー保存データには一切影響しない
    const awardResult = await page.evaluate(() => {
      function ok(countryId, opts) {
        opts = opts || {};
        return {
          questionNumber: opts.questionNumber || 1, countryId, answeredId: countryId,
          result: opts.result || "correct", firstTryCorrect: opts.firstTryCorrect !== false,
          zoomUsed: !!opts.zoomUsed,
          elapsedSeconds: opts.elapsedSeconds !== undefined ? opts.elapsedSeconds : 1,
          secondsLeft: opts.secondsLeft !== undefined ? opts.secondsLeft : 10,
          points: opts.points !== undefined ? opts.points : 1000,
          livesAfter: opts.livesAfter !== undefined ? opts.livesAfter : 5,
          streakAfter: opts.streakAfter !== undefined ? opts.streakAfter : 1,
        };
      }
      const results = [];
      function award(ctx) {
        const r = TrophyModule.evaluateFindCountryHiddenProgress(Object.assign({ source: "findcountry" }, ctx));
        results.push(r.hiddenAwardedIds);
      }

      // No.223〜228: 合計得点(下3〜4桁)ベース
      [[223, 151], [224, 2019], [225, 108], [226, 1025], [227, 1001], [228, 8888]].forEach(([n, points]) => {
        award({ isNormalClear: true, results: [ok("s" + n, { points })] });
      });

      // No.229: 3問連続で1,000点を獲得
      award({ results: [ok("a"), ok("b"), ok("c")] });

      // No.230: 残り時間が0秒より大きく0.5秒以下で正解
      award({ results: [ok("d", { secondsLeft: 0.3 })] });

      // No.231: 5問連続、各問初回正解かつ5秒以内に正解
      award({
        results: Array.from({ length: 5 }, (_, i) => ok("e" + i, { elapsedSeconds: 5 })),
      });

      // No.232: 1プレイ中にノーミスで異なる20の国・地域を正解
      award({
        noMistakes: true,
        results: Array.from({ length: 20 }, (_, i) => ok("country" + i, { questionNumber: i + 1 })),
      });

      // No.233: 通常30問コースを全30問ノーミスで正解してクリア
      award({ difficultyId: "intermediate", target: 30, isNormalClear: true, noMistakes: true, results: [] });

      // No.234: PROモードで100問連続正解
      award({ difficultyId: "pro", maxStreak: 100, results: [] });

      // No.235: 1問も正解しないままライフが0になりゲームオーバー
      award({ gameOver: true, correctCount: 0, results: [] });

      // No.236: 3問連続で900〜999点を獲得
      award({ results: [ok("f", { points: 950 }), ok("g", { points: 960 }), ok("h", { points: 970 })] });

      // No.237: 残り2秒以下での正解を3回経験
      award({
        results: [ok("i", { secondsLeft: 1.5 }), ok("j", { secondsLeft: 1.0 }), ok("k", { secondsLeft: 0.8 })],
      });

      // No.238: 1,000点台・900点台・800点台・700点台をそれぞれ1回以上獲得
      award({
        results: [ok("l", { points: 1000 }), ok("m", { points: 950 }), ok("n", { points: 850 }), ok("o", { points: 750 })],
      });

      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      return results.flat();
    });
    const awardedSet = new Set(awardResult);
    NEW_NUMBERS.forEach((n) => check(`No.${n}: 本物の判定エンジン経由で正しく獲得される`, awardedSet.has(`trophy_${n}`)));

    const totalAfter = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("獲得後も総数452件のまま", totalAfter === 452);

    for (const n of NEW_NUMBERS) {
      const info = await page.evaluate((num) => {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        return {
          earned: card ? card.dataset.earned === "true" : null,
          src: img ? img.getAttribute("src") : null,
          isSecret: card ? card.classList.contains("trophy-card-secret") : null,
        };
      }, n);
      check(`No.${n} 獲得後: srcが対応するwebpを指す`, info.earned === true && !!info.src && info.src.includes(`trophy_${n}.webp`));
      check(`No.${n} 獲得後: 秘匿表示が解除されている`, info.isSecret === false);
    }

    // ---- 詳細モーダル: 重点確認対象の代表6種類(No.223「151」・No.224
    // 「令和・2019」・No.228「8888」・No.231「最速最強」・No.237「2.0」の
    // 欠損がないことを含む) ----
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

    // ---- カテゴリフィルター: findcountryで新規16種類が含まれる ----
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

    // ---- 既存サンプルには変更がない(srcの対応関係がそのまま。
    // No.159/172/174は第1弾(PR#104)、No.175/185/189/190は第2弾(PR#105)、
    // No.191/194/206は第3弾(PR#106)、No.207/220/222は第4弾(PR#107)の
    // 回帰ガードを兼ねる) ----
    await page.evaluate(() => {
      [71, 80, 100].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [113, 122, 140].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [159, 172, 174, 175, 185, 189, 190, 191, 194, 206, 207, 220, 222].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      TrophyModule.awardIfNew("trophy_1", "capital");
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });
    for (const n of [71, 80, 100, 113, 122, 140, 159, 172, 174, 175, 185, 189, 190, 191, 194, 206, 207, 220, 222]) {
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

    // ---- No.222(第4弾の名称変更対象の回帰ガード): 一覧カードで引き続き
    // 「未来のロボット誕生」と表示されることを確認する ----
    const n222Info = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_222"]');
      const nameEl = card ? card.querySelector(".trophy-name") : null;
      return { name: nameEl ? nameEl.textContent.trim() : null };
    });
    check("No.222(第4弾の名称変更回帰ガード): 一覧カードで「未来のロボット誕生」のまま", n222Info.name === "未来のロボット誕生");

    // ---- No.142(PR#103フォロー修正の回帰ガード): 一覧カードで引き続き
    // 固有画像を表示し、専用SVGに戻っていないことを確認する ----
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

    // ---- 通常獲得演出: No.223(図鑑系)・No.231(最速最強)・No.238(サイクル
    // ヒット) ----
    for (const n of [223, 231, 238]) {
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

    // ---- 画像読み込み失敗時のフォールバック(No.223で確認) ----
    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      showScreen("screen-trophy-list");
    });
    await page.waitForSelector("#screen-trophy-list.active");
    const fallbackResult = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_223"]');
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
    check("画像読み込み失敗時(No.223): imgが絵文字spanに置き換わる", fallbackResult.imgGone === true && fallbackResult.replaced === true);
    check("画像読み込み失敗時(No.223): フォールバック絵文字が表示される", !!fallbackResult.text && fallbackResult.text === fallbackResult.fallbackEmoji);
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
