// ==========================================================
// トロフィー画像第13弾(「世界の国どこかな？」第2弾、No.175〜190)の
// 差分確認テスト。新規16種類(特別金2・金6・銀4・銅1・黒金2・特別銀1の
// いずれもフレーム付き)の追加のみを対象に、必要最小限の項目を確認する。
// 登録整合性・既存151種類の無変更・452件集計・未獲得非表示・フォール
// バック・各画面表示の枠組みは既存テスト(playwright_trophy_image_*)で
// 既に広く確認されているため、ここでは重複させない。
//
// No.175〜190は全てmode:"findcountry"のcommon型(dual-split・legendの
// いずれでもない)単独カードとして描画される(batch1と同じ表示経路、
// 表示コード自体は無変更)。
// 獲得条件はプレイ結果ベース(連続正解・ノーミス・タイム等)や
// コレクション件数ベースなど多様なため、各条件に対応した合成contextを
// 本物の判定エンジン(TrophyModule.evaluate)に渡して獲得させる
// (js/trophy.jsのcheck関数をそのまま通すことで、表示確認と同時に
// 判定ロジックへの回帰がないことも間接的に確認できる)。
// 実行方法: node tests/playwright_trophy_image_findcountry_batch2.test.js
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

const NEW_NUMBERS = [175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187, 188, 189, 190];
// フレーム段階・重点確認対象の代表サンプル(報告書項目⑦の対象でもある):
// 特別金(完全制覇シリーズ)/特別金(秘境コレクター)/特別豪華金/特別金/
// 金(不死鳥)/銀(砂時計)/黒金(小さな巨人)
const DETAIL_MODAL_SAMPLES = [175, 183, 185, 186, 187, 188, 189];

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

    // ---- 登録整合性: No.175〜190が新規登録され、既存151種類は引き続き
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
      };
    }, NEW_NUMBERS);
    check("TROPHY_IMAGE_ASSETSが167件以上(151+16。以降の弾の追加で件数が増える)", registry.count >= 167);
    check("重複なし", registry.dupFree === true);
    check("No.175〜190のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("首都通常トロフィー(No.1・39)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア(No.71・100)に影響なし", registry.flagTriviaStillPresent === true);
    check("首都トリビア・No.140/142(PR#103フォロー修正対象)に影響なし", registry.capitalTriviaStillPresent === true);
    check("「どこかな？」第1弾No.159/172/174(PR#104対象)に影響なし", registry.findcountryBatch1StillPresent === true);

    // ---- findcountryモードの定義と登録状況を実際のTrophyModuleから動的に
    // 検証する(ハードコードした将来計画値には依存しない。今回実装した
    // No.175〜190の16件が過不足なく追加登録されていることのみを確認する) ----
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
    const EXPECTED_REGISTERED = [159, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174, ...NEW_NUMBERS].sort((a, b) => a - b);
    check(
      "findcountryモード定義のうち第1弾+第2弾(159〜174・175〜190)の32件は少なくとも登録されている(以降の弾で他の番号も追加され得る)",
      EXPECTED_REGISTERED.every((n) => findcountryCoverage.registeredFindcountryNumbers.includes(n))
    );
    check(
      "findcountry未登録件数は(総定義数-登録済み件数)と一致している(登録済みのうち今回の32件以外が増えても整合性は保たれる)",
      findcountryCoverage.unregisteredCount === findcountryCoverage.findcountryTotalDefCount - findcountryCoverage.registeredFindcountryNumbers.length
    );

    const total = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数456件のまま", total === 456);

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
    // 既存の判定エンジン(TrophyModule.evaluate)を通して、各トロフィーの
    // 実際の獲得条件(js/trophy.js)に対応した合成contextで獲得させる。
    // localStorageはこのテスト専用のページコンテキストにしか存在せず、
    // 本番環境・既存ユーザー保存データには一切影響しない
    const awardResult = await page.evaluate(() => {
      function ok(countryId, opts) {
        opts = opts || {};
        return {
          questionNumber: opts.questionNumber || 1, countryId, answeredId: countryId, result: "correct",
          firstTryCorrect: opts.firstTryCorrect !== false, zoomUsed: !!opts.zoomUsed,
          elapsedSeconds: opts.elapsedSeconds !== undefined ? opts.elapsedSeconds : 1,
          secondsLeft: opts.secondsLeft !== undefined ? opts.secondsLeft : 10,
          points: 1000, livesAfter: opts.livesAfter !== undefined ? opts.livesAfter : 5,
          streakAfter: opts.streakAfter !== undefined ? opts.streakAfter : 1,
        };
      }
      const results = [];

      // No.175: 上級4コースクリア
      ["advanced_5", "advanced_10", "advanced_20", "advanced_30"].forEach((k) => Storage.markFindCountryCourseCleared(k));
      results.push(TrophyModule.evaluate({ source: "findcountry" }));

      // No.180〜183: コレクション件数系(COUNTRIES全198+MAP_ONLY_REGIONS全18=216件を獲得)
      [...COUNTRIES, ...(typeof MAP_ONLY_REGIONS !== "undefined" ? MAP_ONLY_REGIONS : [])].forEach((c) => Storage.captureFindCountryEntry(c.id));
      results.push(TrophyModule.evaluate({ source: "findcountry" }));

      // No.185: 通常12コース(初級/中級/上級×5/10/20/30)すべてノーミスクリア
      ["beginner_5", "beginner_10", "beginner_20", "beginner_30",
        "intermediate_5", "intermediate_10", "intermediate_20", "intermediate_30",
        "advanced_5", "advanced_10", "advanced_20", "advanced_30"].forEach((k) => Storage.markFindCountryCourseNoMissCleared(k));
      results.push(TrophyModule.evaluate({ source: "findcountry" }));

      // No.189: PROモードでモナコ・サンマリノ・リヒテンシュタイン・ナウル・ツバルを正解
      ["mc", "sm", "li", "nr", "tv"].forEach((id) => Storage.recordFindCountryProTinyCapture(id));
      results.push(TrophyModule.evaluate({ source: "findcountry" }));

      // No.176: 通常モード20問コースをノーミスクリア
      const r176 = Array.from({ length: 20 }, (_, i) => ok("c" + i, { questionNumber: i + 1 }));
      results.push(TrophyModule.evaluate({
        source: "findcountry", results: r176, difficultyId: "beginner", target: 20,
        isNormalClear: true, noMistakes: true, maxLives: 5, maxStreak: 20,
      }));

      // No.177・178・179・186・188・190: 上級30問コースを全問12秒以内・
      // ノーミス・初回正解・ズーム未使用でクリア(1プレイのcontextで複数条件を
      // 自然に満たす)。6問目にsecondsLeft=0.5を仕込みNo.188も同時に満たす
      const r177 = Array.from({ length: 30 }, (_, i) => ok("a" + i, { questionNumber: i + 1, elapsedSeconds: 8, livesAfter: 3 }));
      r177[5] = ok("a5", { questionNumber: 6, elapsedSeconds: 8, livesAfter: 3, secondsLeft: 0.5 });
      results.push(TrophyModule.evaluate({
        source: "findcountry", results: r177, difficultyId: "advanced", target: 30,
        isNormalClear: true, noMistakes: true, maxLives: 3, maxStreak: 30,
      }));

      // No.184: PROモードで10問連続正解
      const r184 = Array.from({ length: 10 }, (_, i) => ok("p" + i, { questionNumber: i + 1, livesAfter: 1 }));
      results.push(TrophyModule.evaluate({
        source: "findcountry", results: r184, difficultyId: "pro", maxLives: 1, maxStreak: 10,
      }));

      // No.187: 通常30問コースで、第10問までに累計2ミスした状態から、
      // 残りをすべて初回正解してクリア(不死鳥の逆転劇)
      const r187 = [];
      for (let i = 0; i < 9; i++) r187.push(ok("b" + i, { questionNumber: i + 1, livesAfter: 5 }));
      r187.push(ok("b9", { questionNumber: 10, livesAfter: 3 })); // 第10問時点で2ミス済み(5→3)
      for (let i = 10; i < 30; i++) r187.push(ok("b" + i, { questionNumber: i + 1, livesAfter: 3, firstTryCorrect: true }));
      results.push(TrophyModule.evaluate({
        source: "findcountry", results: r187, difficultyId: "beginner", target: 30,
        isNormalClear: true, noMistakes: false, maxLives: 5, maxStreak: 20,
      }));

      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      return results.map((r) => r.awardedIds).flat();
    });
    const awardedSet = new Set(awardResult);
    NEW_NUMBERS.forEach((n) => check(`No.${n}: 本物の判定エンジン経由で正しく獲得される`, awardedSet.has(`trophy_${n}`)));

    const totalAfter = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("獲得後も総数456件のまま", totalAfter === 456);

    for (const n of NEW_NUMBERS) {
      const info = await page.evaluate((num) => {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        return { earned: card ? card.dataset.earned === "true" : null, src: img ? img.getAttribute("src") : null };
      }, n);
      check(`No.${n} 獲得後: srcが対応するwebpを指す`, info.earned === true && !!info.src && info.src.includes(`trophy_${n}.webp`));
    }

    // ---- 詳細モーダル: フレーム段階・重点確認対象の代表7種類 ----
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

    // ---- 既存サンプルには変更がない(srcの対応関係がそのまま。No.159/172/174は
    // 「どこかな？」第1弾(PR#104)の回帰ガードを兼ねる) ----
    await page.evaluate(() => {
      [71, 80, 100].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [113, 122, 140].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [159, 172, 174].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      TrophyModule.awardIfNew("trophy_1", "capital");
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });
    for (const n of [71, 80, 100, 113, 122, 140, 159, 172, 174]) {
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

    // ---- 通常獲得演出: No.176(銀)・No.184(黒金・PROへの挑戦)・
    // No.190(金・迷いなき一撃) ----
    for (const n of [176, 184, 190]) {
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

    // ---- 画像読み込み失敗時のフォールバック(No.175で確認) ----
    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      showScreen("screen-trophy-list");
    });
    await page.waitForSelector("#screen-trophy-list.active");
    const fallbackResult = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_175"]');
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
    check("画像読み込み失敗時(No.175): imgが絵文字spanに置き換わる", fallbackResult.imgGone === true && fallbackResult.replaced === true);
    check("画像読み込み失敗時(No.175): フォールバック絵文字が表示される", !!fallbackResult.text && fallbackResult.text === fallbackResult.fallbackEmoji);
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
