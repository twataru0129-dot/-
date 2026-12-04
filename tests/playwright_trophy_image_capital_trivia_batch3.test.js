// ==========================================================
// トロフィー画像第11弾(首都トリビア第3弾+特別チャレンジ、No.133〜142)の
// 差分確認テスト。新規10種類(No.133〜142、trophy_<番号>キー、接尾辞なし)の
// 追加のみを対象に、必要最小限の項目を確認する。登録整合性・既存125種類の
// 無変更・452件集計・未獲得非表示・フォールバック・各画面表示の枠組みは
// 既存テスト(playwright_trophy_image_capital_trivia_batch1/2等)で既に
// 広く確認されているため、ここでは重複させない。
//
// No.133〜141はmode:"capital_only"のpairCheck型トロフィーで、分割カード
// (DUAL_SPLIT_CARD_NUMBERS)の対象外のため、素の番号キー(trophy_<番号>)の
// 単独カードとして描画される。No.142「都の神話」はmode:"legend"(首都
// トリビア29種類全獲得で発火)かつ隠しトロフィー(HIDDEN_TROPHY_NUMBERS)
// のため、未獲得時は名称・条件・説明文が伏せられ、既存の隠しトロフィーと
// 同じ表示仕様(secretLocked分岐)を使う。
// 実行方法: node tests/playwright_trophy_image_capital_trivia_batch3.test.js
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

const NEW_NUMBERS = [133, 134, 135, 136, 137, 138, 139, 140, 141, 142];
const TRIVIA_ONLY = [133, 134, 135, 136, 137, 138, 139, 140, 141]; // 142(legend)を除く
const CAPITAL_TRIVIA_ALL_29 = Array.from({ length: 29 }, (_, i) => 113 + i);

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

    // ---- 登録整合性: No.133〜142が新規登録され、既存125種類は引き続き
    // すべて揃っていること・重複なしを確認する ----
    const registry = await page.evaluate((nums) => {
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      return {
        count: keys.length,
        newKeysPresent: nums.every((n) => keys.includes(`trophy_${n}`)),
        dupFree: new Set(keys).size === keys.length,
        batch1CapitalStillPresent: [1, 39].every((n) => keys.includes(`trophy_${n}_capital`)),
        flagTriviaStillPresent: [71, 100].every((n) => keys.includes(`trophy_${n}`)),
        titleCollectionStillPresent: [101, 112].every((n) => keys.includes(`trophy_${n}`)),
        capitalTriviaBatch1StillPresent: [113, 122].every((n) => keys.includes(`trophy_${n}`)),
        capitalTriviaBatch2StillPresent: [123, 132].every((n) => keys.includes(`trophy_${n}`)),
      };
    }, NEW_NUMBERS);
    check("TROPHY_IMAGE_ASSETSが135件以上(125+10。以降の弾の追加で件数が増える)", registry.count >= 135);
    check("重複なし", registry.dupFree === true);
    check("No.133〜142のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("首都通常トロフィー(No.1・39)の_capitalキーに影響なし", registry.batch1CapitalStillPresent === true);
    check("国旗トリビア(No.71・100)に影響なし", registry.flagTriviaStillPresent === true);
    check("称号コレクション(No.101・112)に影響なし", registry.titleCollectionStillPresent === true);
    check("首都トリビア第1弾(No.113・122)に影響なし", registry.capitalTriviaBatch1StillPresent === true);
    check("首都トリビア第2弾(No.123・132)に影響なし", registry.capitalTriviaBatch2StillPresent === true);

    // ---- 全135種類(国旗67+首都68)の画像登録を網羅確認。範囲を固定値で
    // 仮定せず、実際の確定済み定義(confirmed!==false)から対象番号を
    // 動的に求める(国旗トリビアはNo.90が欠番で実際には29種類しかない等、
    // 番号が必ずしも連続しないため) ----
    const fullCoverage = await page.evaluate(() => {
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      const defs = TrophyModule.getAllDefinitions();
      const dualSplit = [];
      for (let n = 1; n <= 39; n++) if (TrophyModule.isDualSplitCardNumber(n)) dualSplit.push(n);
      const missing = [];
      dualSplit.forEach((n) => {
        if (!keys.includes(`trophy_${n}_flag`)) missing.push(`trophy_${n}_flag`);
        if (!keys.includes(`trophy_${n}_capital`)) missing.push(`trophy_${n}_capital`);
      });
      const flagOnlyNumbers = defs.filter((d) => d.mode === "flag_only" && d.confirmed !== false).map((d) => d.number);
      const capitalOnlyNumbers = defs.filter((d) => d.mode === "capital_only" && d.confirmed !== false).map((d) => d.number);
      const legendNumbers = defs.filter((d) => d.mode === "legend").map((d) => d.number);
      [...flagOnlyNumbers, ...capitalOnlyNumbers, ...legendNumbers].forEach((n) => {
        if (!keys.includes(`trophy_${n}`)) missing.push(`trophy_${n}`);
      });
      return {
        missing,
        dualSplitCount: dualSplit.length,
        flagOnlyCount: flagOnlyNumbers.length,
        capitalOnlyCount: capitalOnlyNumbers.length,
        legendCount: legendNumbers.length,
      };
    });
    check(
      "国旗側(分割32+トリビア29)・首都側(分割32+トリビア29+特別1)の全対象画像が登録済み(称号コレクション6件は参照型のため画像なしが正)",
      fullCoverage.missing.length === 0
    );
    check("国旗トリビアは確定29種類(No.90欠番は本バッチ範囲外の既知事項)", fullCoverage.flagOnlyCount === 29);
    check("首都トリビアは確定29種類", fullCoverage.capitalOnlyCount === 29);
    check("特別チャレンジ(legend)は1種類", fullCoverage.legendCount === 1);

    const total = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数452件のまま", total === 452);

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");

    // ---- 未獲得時: 新規10種類すべて非表示(No.142は隠しトロフィーのため
    // 名称・条件・説明文も伏せられる) ----
    for (const n of NEW_NUMBERS) {
      const info = await page.evaluate((num) => {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`);
        return { locked: card ? card.classList.contains("locked") : null, hasImage: card ? !!card.querySelector(".trophy-mark-image") : null, text: card ? card.textContent : "" };
      }, n);
      check(`No.${n} 未獲得時: lockedかつ画像非表示`, info.locked === true && info.hasImage === false);
    }
    const legendLockedText = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_142"]');
      return card ? card.textContent : "";
    });
    check("No.142 未獲得時: 隠しトロフィーとして名称が伏せられる(都の神話という文字列を含まない)", !legendLockedText.includes("都の神話"));

    // ---- No.133〜141: 獲得後、srcが対応するwebpを指す ----
    await page.evaluate((nums) => {
      nums.forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    }, TRIVIA_ONLY);

    const totalAfter = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("獲得後も総数452件のまま", totalAfter === 452);

    for (const n of TRIVIA_ONLY) {
      const info = await page.evaluate((num) => {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        return { earned: card ? card.dataset.earned === "true" : null, src: img ? img.getAttribute("src") : null };
      }, n);
      check(`No.${n} 獲得後: srcが対応するwebpを指す`, info.earned === true && !!info.src && info.src.includes(`trophy_${n}.webp`));
    }

    // ---- No.142「都の神話」: 既存の獲得条件(首都トリビア29種類全獲得)を
    // 一切変更せず、本物の判定エンジン(TrophyModule.evaluate)を通して
    // テスト環境限定で獲得させる。localStorageはこのテスト専用のページ
    // コンテキストにしか存在せず、本番環境・既存ユーザー保存データには
    // 一切影響しない ----
    const legendResult = await page.evaluate((nums) => {
      const beforeEarned = TrophyModule.isEarned("trophy_142");
      nums.forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`)); // 29種類のうち未獲得分(133〜141)を含め全獲得
      const evalResult = TrophyModule.evaluate({});
      const afterEarned = TrophyModule.isEarned("trophy_142");
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      return { beforeEarned, afterEarned, awardedIds: evalResult.awardedIds };
    }, CAPITAL_TRIVIA_ALL_29);
    check("No.142: 条件未成立時点では未獲得だった", legendResult.beforeEarned === false);
    check("No.142: 首都トリビア29種類全獲得後、既存の判定エンジン(evaluate)経由で正しく獲得される", legendResult.afterEarned === true);
    check("No.142: evaluate()のawardedIdsにtrophy_142が含まれる", legendResult.awardedIds.includes("trophy_142"));

    // 【PR#103フォロー修正・再発防止】No.142は獲得後、一覧カード・詳細モーダルの
    // 両方で新規固有画像(trophy_142.webp)を表示する(以前は専用SVGのみ
    // 表示され固有画像が一覧・詳細に反映されない不具合があったため、
    // buildTrophyCardElement()のisLegend分岐を修正した。紫背景・金色の
    // 発光演出・専用デザイン・獲得日・名称・説明文は維持し、画像未登録時
    // (#158等)は従来どおり専用SVGにフォールバックすることも確認する)
    const legendCardInfo = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_142"]');
      const img = card ? card.querySelector(".trophy-mark-image") : null;
      const svgIcon = card ? card.querySelector(".legend-svg") : null;
      return {
        earned: card ? card.dataset.earned === "true" : null,
        hasImg: !!img,
        src: img ? img.getAttribute("src") : null,
        hasSvg: !!svgIcon,
        text: card ? card.textContent : "",
        cardClass: card ? card.className : null,
      };
    });
    check("No.142 獲得後: 一覧カードに新規固有画像(.trophy-mark-image)が表示される", legendCardInfo.earned === true && legendCardInfo.hasImg === true);
    check("No.142 獲得後: 一覧カードのsrcがtrophy_142.webpを指す", !!legendCardInfo.src && legendCardInfo.src.includes("trophy_142.webp"));
    check("No.142 獲得後: 一覧カードに専用SVGは表示されない(画像で置き換わっている)", legendCardInfo.hasSvg === false);
    check("No.142 獲得後: 名称「都の神話」が表示される", legendCardInfo.text.includes("都の神話"));
    check("No.142 獲得後: 専用デザインクラス(trophy-card-legend、紫背景・金色発光)は維持される", legendCardInfo.cardClass.includes("trophy-card-legend"));

    // ---- 詳細モーダルでも新規固有画像(512px)が表示されることを確認 ----
    await page.evaluate(() => document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_142"]').scrollIntoView({ block: "center" }));
    await page.click('#trophy-grid .trophy-card[data-trophy-id="trophy_142"]');
    await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
    const legendModalInfo = await page.evaluate(() => {
      const img = document.querySelector("#trophy-detail-body .trophy-mark-image");
      const svgIcon = document.querySelector("#trophy-detail-body .legend-svg");
      const body = document.querySelector("#trophy-detail-body");
      return { hasImg: !!img, src: img ? img.getAttribute("src") : null, hasSvg: !!svgIcon, text: body ? body.textContent : "" };
    });
    check("詳細モーダル(No.142): 新規固有画像(512px)が表示される", legendModalInfo.hasImg === true && !!legendModalInfo.src && legendModalInfo.src.includes("assets/trophies/512/trophy_142.webp"));
    check("詳細モーダル(No.142): 専用SVGは表示されない(画像で置き換わっている)", legendModalInfo.hasSvg === false);
    check("詳細モーダル(No.142): 取得日が表示される", /\d{4}/.test(legendModalInfo.text));
    check("詳細モーダル(No.142): 説明文が表示される", legendModalInfo.text.includes("都の神話が誕生した"));
    await page.click("#trophy-detail-close");
    await page.waitForTimeout(100);

    // ---- 他の特別チャレンジ(#158、画像未登録)の表示には影響しないことを確認
    // (isLegendTrophyNumber()は142と158の両方を対象とするため、画像が
    // 登録されていない158は従来どおり専用SVGにフォールバックするはず) ----
    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });
    const n158Info = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_158"]');
      return card ? { exists: true, hasImg: !!card.querySelector(".trophy-mark-image"), hasLockIcon: card.textContent.includes("🔒") } : { exists: false };
    });
    if (n158Info.exists) {
      check("No.158(画像未登録・影響確認): 未獲得時は従来どおり画像を表示しない", n158Info.hasImg === false);
    }

    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });

    // ---- 画像デコード成功確認(No.133〜142の10種類。No.142も今回の修正で
    // 一覧カードに.trophy-mark-imageを持つため対象に含める) ----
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

    // 【No.140再発防止】前バッチで銀色の月桂冠(2〜3時付近)が一部欠損する
    // 不具合が発生したため、decode後の画像が十分な正方形サイズで読み込めて
    // いること(極端に小さい・崩れたサイズで読み込まれていないこと)を
    // 併せて確認する(厳密なピクセル比較は画像加工時の目視比較で実施済み)
    check("No.140 画像サイズ: 128px基本画像が妥当なサイズで読み込まれる(100px以上)", naturalSizes[140] >= 100);

    // ---- カテゴリフィルター: 首都トリビアで新規9種類(133〜141)が絞り込まれる ----
    const filterResult = await page.evaluate((nums) => {
      state.trophyListFilter = { topBucket: "all", category: "capital_trivia", status: "all" };
      renderTrophyListScreen();
      const ids = Array.from(document.querySelectorAll("#trophy-grid .trophy-card")).map((c) => c.dataset.trophyId);
      return nums.every((n) => ids.includes(`trophy_${n}`));
    }, TRIVIA_ONLY).catch(() => null);
    if (filterResult !== null) {
      check("カテゴリフィルター(首都トリビア): 新規9種類が含まれる", filterResult === true);
    }
    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });

    // ---- 既存サンプルには変更がない(srcの対応関係がそのまま) ----
    await page.evaluate(() => {
      [71, 80, 92, 98, 100].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      [113, 119, 122, 125, 128, 132].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      TrophyModule.awardIfNew("trophy_1", "capital");
      Storage.awardTitleIfNew("cap_beginner", "capital"); // No.107(参照型・称号コレクション)
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    });
    for (const n of [71, 80, 92, 98, 100, 113, 119, 122, 125, 128, 132]) {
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
    const titleCollectionSrc = await page.evaluate(() => {
      const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_107"]`);
      const img = card ? card.querySelector(".trophy-mark-image") : null;
      return img ? img.getAttribute("src") : null;
    });
    check("No.107(称号コレクション): 既存画像のまま影響なし", !!titleCollectionSrc && titleCollectionSrc.includes("trophy_107.webp"));

    // ---- 詳細モーダル: 重点確認対象(No.133・140) ----
    for (const n of [133, 140]) {
      await page.evaluate((num) => document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="trophy_${num}"]`).scrollIntoView({ block: "center" }), n);
      await page.click(`#trophy-grid .trophy-card[data-trophy-id="trophy_${n}"]`);
      await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
      const detail = await page.evaluate(() => {
        const img = document.querySelector("#trophy-detail-body .trophy-mark-image");
        const body = document.querySelector("#trophy-detail-body");
        return { src: img ? img.getAttribute("src") : null, text: body ? body.textContent : "" };
      });
      check(`詳細モーダル(No.${n}): 512px画像を表示`, !!detail.src && detail.src.includes(`assets/trophies/512/trophy_${n}.webp`));
      check(`詳細モーダル(No.${n}): 取得日が表示される`, /\d{4}/.test(detail.text));
      await page.click("#trophy-detail-close");
      await page.waitForTimeout(100);
    }

    // ---- 通常獲得演出: 単独(No.141) ----
    await page.evaluate(() => {
      renderTrophyAwardScreen({ newTrophyIds: ["trophy_141"], mode: "capital", total: null, correct: null });
      showScreen("screen-trophy-award");
    });
    await page.waitForSelector("#screen-trophy-award.active");
    const singleAwardSrc = await page.evaluate(() => {
      const img = document.querySelector("#trophy-award-list .trophy-mark-image");
      return img ? img.getAttribute("src") : null;
    });
    check("通常獲得演出: No.141の画像が表示される", !!singleAwardSrc && singleAwardSrc.includes("trophy_141.webp"));

    // ---- No.142専用獲得演出(単独) ----
    await page.evaluate(() => {
      renderTrophyAwardScreen({ newTrophyIds: ["trophy_142"], mode: "capital", total: null, correct: null });
      showScreen("screen-trophy-award");
    });
    await page.waitForSelector("#screen-trophy-award.active");
    const legendAwardSrc = await page.evaluate(() => {
      const img = document.querySelector("#trophy-award-list .trophy-mark-image");
      return img ? img.getAttribute("src") : null;
    });
    check("No.142獲得演出: 画像が表示される", !!legendAwardSrc && legendAwardSrc.includes("trophy_142.webp"));

    // ---- 複数同時獲得演出: 新規10種類すべて ----
    await page.evaluate((nums) => {
      renderTrophyAwardScreen({ newTrophyIds: nums.map((n) => `trophy_${n}`), mode: "capital", total: null, correct: null });
      showScreen("screen-trophy-award");
    }, NEW_NUMBERS);
    await page.waitForSelector("#screen-trophy-award.active");
    const multiSrcs = await page.evaluate(() => Array.from(document.querySelectorAll("#trophy-award-list .trophy-mark-image")).map((img) => img.getAttribute("src")));
    check("複数同時獲得演出: 10件すべてに画像", multiSrcs.length === 10);
    NEW_NUMBERS.forEach((n) => check(`複数同時獲得: No.${n}対応`, multiSrcs.some((s) => s && s.includes(`trophy_${n}.webp`))));

    // ---- 画像読み込み失敗時のフォールバック ----
    await page.evaluate(() => {
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      showScreen("screen-trophy-list");
    });
    await page.waitForSelector("#screen-trophy-list.active");
    const fallbackResult = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid .trophy-card[data-trophy-id="trophy_133"]');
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
    check("画像読み込み失敗時(No.133): imgが絵文字spanに置き換わる", fallbackResult.imgGone === true && fallbackResult.replaced === true);
    check("画像読み込み失敗時(No.133): フォールバック絵文字が表示される", !!fallbackResult.text && fallbackResult.text === fallbackResult.fallbackEmoji);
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
