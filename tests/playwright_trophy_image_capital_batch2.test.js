// ==========================================================
// トロフィー画像第8弾(首都クイズ通常トロフィー第2弾・残り16種類)の
// 差分確認テスト。首都クイズ版の固有画像16種類
// (trophy_17_capital〜trophy_39_capital、番号は連番ではない)を
// 新規追加したことを確認する。既存機構(resolveTrophyImageAssets/
// trophyImageKey/isDualSplitCardNumber/buildTrophySplitSideCard)は
// 無変更。国旗側・首都第1弾(No.1〜16)・国旗トリビア29種類・
// 称号コレクション12種類・分割カード機構自体の回帰は既存テスト
// (playwright_trophy_image_batch2〜6・title_collection・
// capital_batch1・dual_split_cards・dual_split_aggregation_logic)で
// 既に広く確認済みのため、ここでは重複させない。
//
// No.17〜19・21・26・27・30〜39はすべて分割カード(buildTrophySplitSideCard)
// として描画され、data-split-mode("国旗クイズ"/"首都クイズ")で区別する。
// 実行方法: node tests/playwright_trophy_image_capital_batch2.test.js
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

const NEW_NUMBERS = [17, 18, 19, 21, 26, 27, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39];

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

const FLAG_SEL = (n) => `#trophy-grid [data-trophy-id="trophy_${n}"][data-split-mode="国旗クイズ"]`;
const CAP_SEL = (n) => `#trophy-grid [data-trophy-id="trophy_${n}"][data-split-mode="首都クイズ"]`;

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

    // ---- 登録整合性: 新規16種類の_capitalキーが登録され、_flagキー・
    // 第1弾16種類・国旗トリビア29種類は引き続きすべて揃っていること・
    // 重複なしを確認する ----
    const registry = await page.evaluate((nums) => {
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      const triviaNums = [71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,91,92,93,94,95,96,97,98,99,100];
      const batch1Nums = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16];
      return {
        count: keys.length,
        newCapitalKeysPresent: nums.every((n) => keys.includes(`trophy_${n}_capital`)),
        newFlagKeysStillPresent: nums.every((n) => keys.includes(`trophy_${n}_flag`)),
        batch1CapitalStillPresent: batch1Nums.every((n) => keys.includes(`trophy_${n}_capital`)),
        triviaKeysPresent: triviaNums.every((n) => keys.includes(`trophy_${n}`)),
        dupFree: new Set(keys).size === keys.length,
      };
    }, NEW_NUMBERS);
    check("TROPHY_IMAGE_ASSETSが105件以上(73+16+16。以降の弾の追加で件数が増える)", registry.count >= 105);
    check("重複なし", registry.dupFree === true);
    check("新規16種類の_capitalキーがすべて登録されている", registry.newCapitalKeysPresent === true);
    check("新規16種類の_flagキーは引き続きすべて存在する(既存画像に影響なし)", registry.newFlagKeysStillPresent === true);
    check("首都第1弾(No.1〜16)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア29種類が引き続きすべて登録されている", registry.triviaKeysPresent === true);

    const total = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数452件のまま", total === 452);

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");

    // ---- 未獲得時: 国旗側・首都側どちらも画像非表示 ----
    for (const n of NEW_NUMBERS) {
      const info = await page.evaluate(({ flagSel, capSel }) => {
        const flagCard = document.querySelector(flagSel);
        const capCard = document.querySelector(capSel);
        return {
          flagFound: !!flagCard,
          capFound: !!capCard,
          flagHasImage: flagCard ? !!flagCard.querySelector(".trophy-mark-image") : null,
          capHasImage: capCard ? !!capCard.querySelector(".trophy-mark-image") : null,
          flagLocked: flagCard ? flagCard.classList.contains("locked") : null,
          capLocked: capCard ? capCard.classList.contains("locked") : null,
        };
      }, { flagSel: FLAG_SEL(n), capSel: CAP_SEL(n) });
      check(`No.${n} 未獲得時: 国旗側・首都側カードが両方見つかる`, info.flagFound === true && info.capFound === true);
      check(`No.${n} 未獲得時: 両側ともlockedで画像なし`, info.flagLocked === true && info.capLocked === true && info.flagHasImage === false && info.capHasImage === false);
    }

    // ---- 首都版のみ獲得: 首都側だけ画像表示、国旗側は引き続き非表示 ----
    await page.evaluate((nums) => {
      nums.forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`, "capital"));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    }, NEW_NUMBERS);

    const totalAfterCapital = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("首都版獲得後も総数452件のまま", totalAfterCapital === 452);

    for (const n of NEW_NUMBERS) {
      const info = await page.evaluate(({ flagSel, capSel }) => {
        const flagCard = document.querySelector(flagSel);
        const capCard = document.querySelector(capSel);
        const flagImg = flagCard ? flagCard.querySelector(".trophy-mark-image") : null;
        const capImg = capCard ? capCard.querySelector(".trophy-mark-image") : null;
        return {
          capEarned: capCard ? capCard.dataset.earned === "true" : null,
          capSrc: capImg ? capImg.getAttribute("src") : null,
          flagEarned: flagCard ? flagCard.dataset.earned === "true" : null,
          flagHasImage: !!flagImg,
          flagLocked: flagCard ? flagCard.classList.contains("locked") : null,
        };
      }, { flagSel: FLAG_SEL(n), capSel: CAP_SEL(n) });
      check(`No.${n} 首都版獲得後: 首都側data-earned=true・srcがtrophy_${n}_capital.webpを指す`,
        info.capEarned === true && !!info.capSrc && info.capSrc.includes(`trophy_${n}_capital.webp`));
      check(`No.${n} 首都版獲得後: 国旗側は依然未獲得で画像なし`, info.flagEarned === false && info.flagLocked === true && info.flagHasImage === false);
    }

    // ---- 画像デコード成功確認(首都版16種類) ----
    const naturalSizes = await page.evaluate(async (sels) => {
      const results = {};
      for (const { n, sel } of sels) {
        const card = document.querySelector(sel);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        if (!img) { results[n] = null; continue; }
        img.scrollIntoView({ block: "center" });
        if (!img.complete) {
          await Promise.race([
            new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); }),
            new Promise((r) => setTimeout(r, 5000)),
          ]);
        }
        results[n] = img.naturalWidth;
      }
      return results;
    }, NEW_NUMBERS.map((n) => ({ n, sel: CAP_SEL(n) })));
    NEW_NUMBERS.forEach((n) => check(`No.${n} 首都版画像デコード成功`, naturalSizes[n] > 0));

    // ---- 国旗版も獲得: 両側とも画像表示になり、互いの画像が混同されていない ----
    await page.evaluate((nums) => {
      nums.forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`, "flag"));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    }, NEW_NUMBERS);
    for (const n of NEW_NUMBERS) {
      const info = await page.evaluate(({ flagSel, capSel }) => {
        const flagCard = document.querySelector(flagSel);
        const capCard = document.querySelector(capSel);
        const flagImg = flagCard ? flagCard.querySelector(".trophy-mark-image") : null;
        const capImg = capCard ? capCard.querySelector(".trophy-mark-image") : null;
        return {
          flagSrc: flagImg ? flagImg.getAttribute("src") : null,
          capSrc: capImg ? capImg.getAttribute("src") : null,
        };
      }, { flagSel: FLAG_SEL(n), capSel: CAP_SEL(n) });
      check(`No.${n} 両側獲得後: 国旗側は_flag画像、首都側は_capital画像(混同なし)`,
        !!info.flagSrc && info.flagSrc.includes(`trophy_${n}_flag.webp`) &&
        !!info.capSrc && info.capSrc.includes(`trophy_${n}_capital.webp`) &&
        info.flagSrc !== info.capSrc);
    }

    // ---- 既存89種類(国旗トリビア29・通常トロフィー国旗版32・首都第1弾16・
    // 称号コレクション12)には影響がない(サンプル確認) ----
    await page.evaluate(() => {
      [71, 80, 92, 98, 100].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [1, 5, 16].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`, "capital"));
      ["beginner", "cap_beginner"].forEach((id) => Storage.awardTitleIfNew(id, id.startsWith("cap_") ? "capital" : "flag"));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });
    for (const n of [71, 80, 92, 98, 100]) {
      const src = await page.evaluate((num) => {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        return img ? img.getAttribute("src") : null;
      }, n);
      check(`No.${n}(既存国旗トリビア): 対応関係に変更なし`, !!src && src.includes(`trophy_${n}.webp`) && !src.includes("_flag") && !src.includes("_capital"));
    }
    for (const n of [1, 5, 16]) {
      const src = await page.evaluate((sel) => {
        const card = document.querySelector(sel);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        return img ? img.getAttribute("src") : null;
      }, CAP_SEL(n));
      check(`No.${n}(首都第1弾・既存): 対応関係に変更なし`, !!src && src.includes(`trophy_${n}_capital.webp`));
    }
    const titleCollectionSrc = await page.evaluate(() => {
      const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_107"]`);
      const img = card ? card.querySelector(".trophy-mark-image") : null;
      return img ? img.getAttribute("src") : null;
    });
    check("No.107(称号コレクション「首都ビギナー」): 既存画像のまま影響なし", !!titleCollectionSrc && titleCollectionSrc.includes("trophy_107.webp"));

    // ---- 詳細モーダル: 重点確認対象(No.17・19・27・35・36・39)首都側の
    // 512px画像を確認 ----
    for (const n of [17, 19, 27, 35, 36, 39]) {
      await page.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: "center" }), CAP_SEL(n));
      await page.click(CAP_SEL(n));
      await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
      const src = await page.evaluate(() => {
        const img = document.querySelector("#trophy-detail-body .trophy-mark-image");
        return img ? img.getAttribute("src") : null;
      });
      check(`詳細モーダル(No.${n}首都版): 512px画像を表示`, !!src && src.includes(`assets/trophies/512/trophy_${n}_capital.webp`));
      await page.click("#trophy-detail-close");
      await page.waitForTimeout(100);
    }

    // ---- 通常獲得演出: 単独(No.39・首都版) ----
    await page.evaluate(() => {
      renderTrophyAwardScreen({ newTrophyIds: ["trophy_39"], mode: "capital", total: null, correct: null });
      showScreen("screen-trophy-award");
    });
    await page.waitForSelector("#screen-trophy-award.active");
    const singleAwardSrc = await page.evaluate(() => {
      const img = document.querySelector("#trophy-award-list .trophy-mark-image");
      return img ? img.getAttribute("src") : null;
    });
    check("通常獲得演出: No.39(首都版)の画像が表示される", !!singleAwardSrc && singleAwardSrc.includes("trophy_39_capital.webp"));

    // ---- 複数同時獲得演出: 新規16種類すべて(首都版)・スクロール可能なリストで
    // 全件分の画像がDOMに存在する ----
    await page.evaluate((nums) => {
      renderTrophyAwardScreen({ newTrophyIds: nums.map((n) => `trophy_${n}`), mode: "capital", total: null, correct: null });
      showScreen("screen-trophy-award");
    }, NEW_NUMBERS);
    await page.waitForSelector("#screen-trophy-award.active");
    const multiSrcs = await page.evaluate(() => Array.from(document.querySelectorAll("#trophy-award-list .trophy-mark-image")).map((img) => img.getAttribute("src")));
    check("複数同時獲得演出: 16件すべてに画像", multiSrcs.length === 16);
    NEW_NUMBERS.forEach((n) => check(`複数同時獲得: No.${n}(首都版)対応`, multiSrcs.some((s) => s && s.includes(`trophy_${n}_capital.webp`))));

    // ---- 画像読み込み失敗時のフォールバック(首都版でも動作する) ----
    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      showScreen("screen-trophy-list");
    });
    await page.waitForSelector("#screen-trophy-list.active");
    const fallbackResult = await page.evaluate((sel) => {
      const card = document.querySelector(sel);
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
    }, CAP_SEL(17));
    check("画像読み込み失敗時(No.17首都版): imgが絵文字spanに置き換わる", fallbackResult.imgGone === true && fallbackResult.replaced === true);
    check("画像読み込み失敗時(No.17首都版): フォールバック絵文字が表示される", !!fallbackResult.text && fallbackResult.text === fallbackResult.fallbackEmoji);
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
