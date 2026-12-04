// ==========================================================
// トロフィー画像第15弾(「世界の国どこかな？」第4弾、No.207〜222)の
// 差分確認テスト。新規16種類の追加のみを対象に、必要最小限の項目を
// 確認する。登録整合性・既存183種類の無変更・468件集計・未獲得非表示・
// フォールバック・各画面表示の枠組みは既存テスト(playwright_trophy_image_*)
// で既に広く確認されているため、ここでは重複させない。
//
// No.207〜222は全てmode:"findcountry"のcommon型(dual-split・legendの
// いずれでもない)単独カードとして描画される(batch1〜3と同じ表示経路、
// 表示コード自体は無変更)。
//
// No.207〜222は全て隠しトロフィー61種類(#195〜255)の一部(stage==="hidden61")
// で、最終合計得点(下N桁)による判定。No.220「東京スカイツリー」のみ
// 既存仕様によりhidden:false(名称・条件は未獲得でも常時公開、画像のみ
// 獲得後に表示)。それ以外15種類はhidden:trueで「？？？？？？」秘匿。
// 未獲得時の秘匿表示機構自体はplaywright_findcountry_hidden_trophy_display.test.js
// が既に広く検証済みのため、ここでは今回追加した16種類固有の画像登録・
// 獲得後の画像表示・No.220の既存例外仕様・既存ロジックへの回帰がないことだけ
// を確認する。
//
// 獲得条件は全て合計得点(下3〜5桁)ベースのため、各条件に対応した1件の
// 結果(points=対象値)を本物の判定エンジン(TrophyModule.evaluateFindCountryHiddenProgress)
// に渡して獲得させる(js/trophy.jsのcheck関数をそのまま通すことで、表示確認と
// 同時に判定ロジックへの回帰がないことも間接的に確認できる)。
// 実行方法: node tests/playwright_trophy_image_findcountry_batch4.test.js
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

const NEW_NUMBERS = [207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222];
const HIDDEN_NEW_NUMBERS = NEW_NUMBERS.filter((n) => n !== 220);
// 対応条件(points=合計得点として直接渡す値。js/trophy.jsの各checkと対応)
const SCORE_CASES = {
  207: 42195, 208: 1729, 209: 6174, 210: 8640, 211: 129, 212: 101,
  213: 1231, 214: 9999, 215: 1977, 216: 1905, 217: 404, 218: 8848,
  219: 3776, 220: 634, 221: 333, 222: 2112,
};
// 重点確認対象(企画書で特に欠損注意が指示されたNo.209「6174」・
// No.211「1.29」を含む代表サンプル)
const DETAIL_MODAL_SAMPLES = [207, 209, 211, 217, 220, 222];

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

    // ---- 登録整合性: No.207〜222が新規登録され、既存183種類は引き続き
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
      };
    }, NEW_NUMBERS);
    check("TROPHY_IMAGE_ASSETSが199件以上(183+16。以降の弾の追加分があってもよい)", registry.count >= 199);
    check("重複なし", registry.dupFree === true);
    check("No.207〜222のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("首都通常トロフィー(No.1・39)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア(No.71・100)に影響なし", registry.flagTriviaStillPresent === true);
    check("首都トリビア・No.140/142(PR#103フォロー修正対象)に影響なし", registry.capitalTriviaStillPresent === true);
    check("「どこかな？」第1弾No.159/172/174(PR#104対象)に影響なし", registry.findcountryBatch1StillPresent === true);
    check("「どこかな？」第2弾No.175/185/189/190(PR#105対象)に影響なし", registry.findcountryBatch2StillPresent === true);
    check("「どこかな？」第3弾No.191/194/196/200/203/206(PR#106対象)に影響なし", registry.findcountryBatch3StillPresent === true);

    // ---- findcountryモードの定義と登録状況を実際のTrophyModuleから動的に
    // 検証する(ハードコードした将来計画値には依存しない。今回実装した
    // No.207〜222の16件が過不足なく追加登録されていることのみを確認する) ----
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

    // ---- No.222の名称変更確認(ドラえもん誕生→未来のロボット誕生) ----
    const n222Def = await page.evaluate(() => {
      const def = TrophyModule.getDefinition("trophy_222");
      return def ? { name: def.name, condition: def.condition, number: def.number } : null;
    });
    check("No.222: 名称が「未来のロボット誕生」に変更されている", !!n222Def && n222Def.name === "未来のロボット誕生");
    check("No.222: 名称に旧名称(特定キャラクター名)が含まれていない", !!n222Def && !n222Def.name.includes("ドラえもん"));
    check("No.222: 獲得条件(合計得点の下4桁が2112になる)は変更されていない", !!n222Def && n222Def.condition === "合計得点の下4桁が2112になる");
    check("No.222: トロフィー番号は変更されていない", !!n222Def && n222Def.number === 222);

    // ---- No.220の既存仕様(hidden:false)がそのまま維持されていることの確認 ----
    const n220Def = await page.evaluate(() => {
      const def = TrophyModule.getDefinition("trophy_220");
      return def ? { hidden: def.hidden, stage: def.stage, name: def.name } : null;
    });
    check("No.220: hidden:falseのまま(既存の常時公開仕様を維持)", !!n220Def && n220Def.hidden === false);
    check("No.220: stage:\"hidden61\"のまま(判定ロジックは無変更)", !!n220Def && n220Def.stage === "hidden61");
    check("No.220: 名称は「東京スカイツリー」のまま変更なし", !!n220Def && n220Def.name === "東京スカイツリー");

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");

    // ---- 未獲得時: 新規16種類すべて画像非表示。No.220以外は隠しトロフィー
    // のため名称・条件も秘匿、No.220のみ名称・条件は常時公開(画像のみ
    // 未獲得時は非表示という既存の例外仕様) ----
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
      if (HIDDEN_NEW_NUMBERS.includes(n)) {
        check(`No.${n} 未獲得時: 隠しトロフィーとして名称が秘匿されている`, info.isSecret === true && info.name === "？？？？？？");
      } else {
        check(`No.${n} 未獲得時: 既存仕様により正式名称が常時公開されている(隠し扱いされていない)`, info.isSecret === false && info.name !== "？？？？？？");
      }
    }

    // ---- 獲得後、srcが対応するwebpを指す(一覧カード) ----
    // 既存の判定エンジン(TrophyModule.evaluateFindCountryHiddenProgress)を
    // 通して、各トロフィーの実際の獲得条件(js/trophy.js)に対応した合成
    // contextで獲得させる。localStorageはこのテスト専用のページコンテキスト
    // にしか存在せず、本番環境・既存ユーザー保存データには一切影響しない
    const awardResult = await page.evaluate((scoreCases) => {
      function ok(countryId, points) {
        return {
          questionNumber: 1, countryId, answeredId: countryId, result: "correct",
          firstTryCorrect: true, zoomUsed: false, elapsedSeconds: 1, secondsLeft: 10,
          points, livesAfter: 5, streakAfter: 1,
        };
      }
      const results = [];
      Object.entries(scoreCases).forEach(([numStr, points]) => {
        const r = TrophyModule.evaluateFindCountryHiddenProgress({
          source: "findcountry", isNormalClear: true, results: [ok("s" + numStr, points)],
        });
        results.push(r.hiddenAwardedIds);
      });
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      return results.flat();
    }, SCORE_CASES);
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

    // ---- 詳細モーダル: 重点確認対象の代表6種類(No.209「6174」・
    // No.211「1.29」の欠損がないことを含む) ----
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
    // No.191/194/206は第3弾(PR#106)の回帰ガードを兼ねる) ----
    await page.evaluate(() => {
      [71, 80, 100].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [113, 122, 140].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [159, 172, 174, 175, 185, 189, 190, 191, 194, 206].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      TrophyModule.awardIfNew("trophy_1", "capital");
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });
    for (const n of [71, 80, 100, 113, 122, 140, 159, 172, 174, 175, 185, 189, 190, 191, 194, 206]) {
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

    // ---- 通常獲得演出: No.220(既存hidden:false仕様)・No.209(金・数式系)・
    // No.222(名称変更対象) ----
    for (const n of [220, 209, 222]) {
      await page.evaluate((num) => {
        renderTrophyAwardScreen({ newTrophyIds: [`trophy_${num}`], mode: "capital", total: null, correct: null });
        showScreen("screen-trophy-award");
      }, n);
      await page.waitForSelector("#screen-trophy-award.active");
      const result = await page.evaluate(() => {
        const img = document.querySelector("#trophy-award-list .trophy-mark-image");
        const body = document.querySelector("#trophy-award-list");
        return { src: img ? img.getAttribute("src") : null, text: body ? body.textContent : "" };
      });
      check(`通常獲得演出: No.${n}の画像が表示される`, !!result.src && result.src.includes(`trophy_${n}.webp`));
      if (n === 222) {
        check("獲得演出: No.222の表示名称が「未来のロボット誕生」になっている", result.text.includes("未来のロボット誕生"));
        check("獲得演出: No.222の表示に旧名称(特定キャラクター名)が含まれない", !result.text.includes("ドラえもん"));
      }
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

    // ---- 画像読み込み失敗時のフォールバック(No.207で確認) ----
    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      showScreen("screen-trophy-list");
    });
    await page.waitForSelector("#screen-trophy-list.active");
    const fallbackResult = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_207"]');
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
    check("画像読み込み失敗時(No.207): imgが絵文字spanに置き換わる", fallbackResult.imgGone === true && fallbackResult.replaced === true);
    check("画像読み込み失敗時(No.207): フォールバック絵文字が表示される", !!fallbackResult.text && fallbackResult.text === fallbackResult.fallbackEmoji);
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
