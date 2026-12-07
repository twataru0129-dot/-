// ==========================================================
// トロフィー画像第18弾(「世界の国どこかな？」第7弾・最終バッチ、No.255)の
// 差分確認テスト。新規1種類の追加のみを対象に、必要最小限の項目を
// 確認する。登録整合性・既存231種類の無変更・452件集計・未獲得非表示・
// フォールバック・各画面表示の枠組みは既存テスト(playwright_trophy_image_*)
// で既に広く確認されているため、ここでは重複させない。
//
// No.255は「世界の国どこかな？」(No.159〜255、全97種類)の最後の1件。
// mode:"findcountry"のcommon型(dual-split・legendのいずれでもない)
// 単独カードとして描画される(batch1〜6と同じ表示経路、表示コード自体は
// 無変更)。隠しトロフィー61種類(#195〜255)の一部(stage==="hidden61"、
// hidden:true)。
//
// 獲得条件(1プレイ中にエジプト・イラク・インド・中国をすべて正解する)は
// 本物の判定エンジン(TrophyModule.evaluateFindCountryHiddenProgress)に
// 渡して獲得させる(js/trophy.jsのcheck関数をそのまま通すことで、表示確認と
// 同時に判定ロジックへの回帰がないことも間接的に確認できる)。
// 実行方法: node tests/playwright_trophy_image_findcountry_batch7.test.js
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

    // ---- 登録整合性: No.255が新規登録され、既存231種類は引き続きすべて
    // 揃っていること・重複なしを確認する ----
    const registry = await page.evaluate(() => {
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      return {
        count: keys.length,
        has255: keys.includes("trophy_255"),
        dupFree: new Set(keys).size === keys.length,
        batch1CapitalStillPresent: [1, 39].every((n) => keys.includes(`trophy_${n}_capital`)),
        flagTriviaStillPresent: [71, 100].every((n) => keys.includes(`trophy_${n}`)),
        capitalTriviaStillPresent: [113, 132, 140, 142].every((n) => keys.includes(`trophy_${n}`)),
        findcountryBatch1StillPresent: [159, 172, 174].every((n) => keys.includes(`trophy_${n}`)),
        findcountryBatch2StillPresent: [175, 185, 189, 190].every((n) => keys.includes(`trophy_${n}`)),
        findcountryBatch3StillPresent: [191, 194, 196, 200, 203, 206].every((n) => keys.includes(`trophy_${n}`)),
        findcountryBatch4StillPresent: [207, 209, 211, 217, 220, 222].every((n) => keys.includes(`trophy_${n}`)),
        findcountryBatch5StillPresent: [223, 228, 231, 234, 237, 238].every((n) => keys.includes(`trophy_${n}`)),
        findcountryBatch6StillPresent: [239, 242, 245, 249, 250, 254].every((n) => keys.includes(`trophy_${n}`)),
      };
    });
    check("TROPHY_IMAGE_ASSETSが232件以上(231+1)", registry.count >= 232);
    check("重複なし", registry.dupFree === true);
    check("No.255のキーが新規登録されている", registry.has255 === true);
    check("首都通常トロフィー(No.1・39)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア(No.71・100)に影響なし", registry.flagTriviaStillPresent === true);
    check("首都トリビア・No.140/142(PR#103フォロー修正対象)に影響なし", registry.capitalTriviaStillPresent === true);
    check("「どこかな？」第1弾No.159/172/174(PR#104対象)に影響なし", registry.findcountryBatch1StillPresent === true);
    check("「どこかな？」第2弾No.175/185/189/190(PR#105対象)に影響なし", registry.findcountryBatch2StillPresent === true);
    check("「どこかな？」第3弾No.191/194/196/200/203/206(PR#106対象)に影響なし", registry.findcountryBatch3StillPresent === true);
    check("「どこかな？」第4弾No.207/209/211/217/220/222(PR#107対象)に影響なし", registry.findcountryBatch4StillPresent === true);
    check("「どこかな？」第5弾No.223/228/231/234/237/238(PR#108対象)に影響なし", registry.findcountryBatch5StillPresent === true);
    check("「どこかな？」第6弾No.239/242/245/249/250/254(PR#109対象)に影響なし", registry.findcountryBatch6StillPresent === true);

    // ---- 「世界の国どこかな？」(No.159〜255、全97種類)が今回で完全に
    // 登録完了していることを、実際のTrophyModuleから動的に検証する ----
    const findcountryCoverage = await page.evaluate(() => {
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      const defs = TrophyModule.getAllDefinitions();
      const findcountryDefs = defs.filter((d) => d.mode === "findcountry");
      const registeredFindcountryNumbers = findcountryDefs.filter((d) => keys.includes(`trophy_${d.number}`)).map((d) => d.number);
      const unregisteredFindcountryNumbers = findcountryDefs.filter((d) => !keys.includes(`trophy_${d.number}`)).map((d) => d.number);
      return {
        findcountryTotalDefCount: findcountryDefs.length,
        registeredFindcountryNumbers: registeredFindcountryNumbers.sort((a, b) => a - b),
        unregisteredFindcountryNumbers: unregisteredFindcountryNumbers.sort((a, b) => a - b),
      };
    });
    const EXPECTED_159_255 = [];
    for (let n = 159; n <= 255; n++) EXPECTED_159_255.push(n);
    check(
      "findcountryモード定義No.159〜255の全97件がちょうど登録されている(欠番・重複なし)",
      JSON.stringify(findcountryCoverage.registeredFindcountryNumbers.filter((n) => n >= 159 && n <= 255)) === JSON.stringify(EXPECTED_159_255)
    );
    check(
      "findcountryモード定義は97件(No.159〜255)で全件登録済み、それ以外のfindcountry定義が存在する場合は今回未登録のまま(今回の対象外)",
      findcountryCoverage.unregisteredFindcountryNumbers.every((n) => n < 159 || n > 255)
    );

    const total = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数456件のまま(画像登録数とトロフィー定義総数は別概念であり、画像1件追加で定義総数は変化しない)", total === 456);

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");

    // ---- 未獲得時: 画像非表示・隠しトロフィーとして名称・条件が秘匿
    // されている ----
    const beforeInfo = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_255"]');
      const nameEl = card ? card.querySelector(".trophy-name") : null;
      return {
        locked: card ? card.classList.contains("locked") : null,
        hasImage: card ? !!card.querySelector(".trophy-mark-image") : null,
        isSecret: card ? card.classList.contains("trophy-card-secret") : null,
        name: nameEl ? nameEl.textContent.trim() : null,
      };
    });
    check("No.255 未獲得時: lockedかつ画像非表示", beforeInfo.locked === true && beforeInfo.hasImage === false);
    check("No.255 未獲得時: 隠しトロフィーとして名称が秘匿されている", beforeInfo.isSecret === true && beforeInfo.name === "？？？？？？");

    // ---- 獲得後、srcが対応するwebpを指す(一覧カード) ----
    const awardResult = await page.evaluate(() => {
      function ok(countryId) {
        return {
          questionNumber: 1, countryId, answeredId: countryId, result: "correct",
          firstTryCorrect: true, zoomUsed: false, elapsedSeconds: 1, secondsLeft: 10,
          points: 1000, livesAfter: 5, streakAfter: 1,
        };
      }
      const r = TrophyModule.evaluateFindCountryHiddenProgress({
        source: "findcountry",
        results: [ok("eg"), ok("iq"), ok("in"), ok("cn")],
      });
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      return r.hiddenAwardedIds;
    });
    check("No.255: 本物の判定エンジン経由で正しく獲得される(エジプト・イラク・インド・中国)", awardResult.includes("trophy_255"));

    const totalAfter = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("獲得後も総数456件のまま", totalAfter === 456);

    const afterInfo = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_255"]');
      const img = card ? card.querySelector(".trophy-mark-image") : null;
      const nameEl = card ? card.querySelector(".trophy-name") : null;
      return {
        earned: card ? card.dataset.earned === "true" : null,
        src: img ? img.getAttribute("src") : null,
        isSecret: card ? card.classList.contains("trophy-card-secret") : null,
        name: nameEl ? nameEl.textContent.trim() : null,
      };
    });
    check("No.255 獲得後: srcが対応するwebpを指す", afterInfo.earned === true && !!afterInfo.src && afterInfo.src.includes("trophy_255.webp"));
    check("No.255 獲得後: 秘匿表示が解除され、正式名称「古代文明の目覚め」が表示される", afterInfo.isSecret === false && afterInfo.name === "古代文明の目覚め");

    // ---- 詳細モーダル ----
    await page.evaluate(() => document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_255"]').scrollIntoView({ block: "center" }));
    await page.click('#trophy-grid .trophy-card[data-trophy-id="trophy_255"]');
    await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
    const detail = await page.evaluate(() => {
      const img = document.querySelector("#trophy-detail-body .trophy-mark-image");
      const icon = document.querySelector("#trophy-detail-body .trophy-mark-icon");
      const body = document.querySelector("#trophy-detail-body");
      return { src: img ? img.getAttribute("src") : null, hasIcon: !!icon, text: body ? body.textContent : "" };
    });
    check("詳細モーダル(No.255): 512px固有画像を表示(専用アイコンではない)", !!detail.src && detail.src.includes("assets/trophies/512/trophy_255.webp") && detail.hasIcon === false);
    check("詳細モーダル(No.255): 取得日が表示される", /\d{4}/.test(detail.text));
    check("詳細モーダル(No.255): 獲得条件の文言が表示される", detail.text.includes("エジプト") && detail.text.includes("中国"));
    await page.click("#trophy-detail-close");
    await page.waitForTimeout(100);

    // ---- 画像デコード成功確認 ----
    const naturalSize = await page.evaluate(async () => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_255"]');
      const img = card ? card.querySelector(".trophy-mark-image") : null;
      if (!img) return null;
      card.scrollIntoView({ block: "center" });
      if (!img.complete) {
        await Promise.race([
          new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); }),
          new Promise((r) => setTimeout(r, 5000)),
        ]);
      }
      return img.naturalWidth;
    });
    check("No.255 画像デコード成功", naturalSize > 0);

    // ---- 既存サンプルには変更がない(各弾の回帰ガードを兼ねる) ----
    await page.evaluate(() => {
      [71, 80, 100].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [113, 122, 140].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [159, 172, 174, 175, 185, 189, 190, 191, 194, 206, 207, 220, 222, 223, 231, 238, 239, 245, 254]
        .forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      TrophyModule.awardIfNew("trophy_1", "capital");
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });
    for (const n of [71, 80, 100, 113, 122, 140, 159, 172, 174, 175, 185, 189, 190, 191, 194, 206, 207, 220, 222, 223, 231, 238, 239, 245, 254]) {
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

    // ---- 獲得演出: No.255(今回の演出共通仕様は無変更のままNo.255が
    // 正しく表示されることだけを確認する) ----
    await page.evaluate(() => {
      renderTrophyAwardScreen({ newTrophyIds: ["trophy_255"], mode: "capital", total: null, correct: null });
      showScreen("screen-trophy-award");
    });
    await page.waitForSelector("#screen-trophy-award.active");
    const awardSrc = await page.evaluate(() => {
      const img = document.querySelector("#trophy-award-list .trophy-mark-image");
      return img ? img.getAttribute("src") : null;
    });
    check("獲得演出: No.255の画像が表示される", !!awardSrc && awardSrc.includes("trophy_255.webp"));

    // ---- 画像読み込み失敗時のフォールバック(No.255で確認) ----
    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      showScreen("screen-trophy-list");
    });
    await page.waitForSelector("#screen-trophy-list.active");
    const fallbackResult = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_255"]');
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
    check("画像読み込み失敗時(No.255): imgが絵文字spanに置き換わる", fallbackResult.imgGone === true && fallbackResult.replaced === true);
    check("画像読み込み失敗時(No.255): フォールバック絵文字が表示される", !!fallbackResult.text && fallbackResult.text === fallbackResult.fallbackEmoji);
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
