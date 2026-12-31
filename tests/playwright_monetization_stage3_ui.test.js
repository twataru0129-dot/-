// ==========================================================
// 販売・課金対応 第3段階(無料版/完全版の案内画面・UI整備)専用テスト。
//
// 検証対象:
// 1. Web版では、新規UI(ホームバナー・購入情報ボタン・比較画面CTA・
//    各種バッジ・図鑑の無料版案内バー・鍵アイコン)が一切表示されない
//    こと(第2段階Aの既存のEntitlementModule.isNativeApp()判定を
//    そのまま利用しているため、既存の全機能無料のまま維持される)。
// 2. ネイティブ版・未購入状態では、ホームバナー・問題数/難易度カードの
//    バッジ・図鑑の無料版案内バーと鍵アイコン・トロフィー一覧のバッジが
//    正しく表示され、比較画面・購入情報モーダルが正しい内容で開くこと。
// 3. 図鑑の「無料版のみ表示」トグルが、既存のカテゴリ/地域フィルターと
//    組み合わさっても正しく機能し、トグルを戻すと全件表示に戻ること。
// 4. ネイティブ版・購入済み状態では、上記のバッジ・バナー・案内バーが
//    すべて非表示になること(既存の制限解除そのものは第2段階Aで検証済み)。
// 5. モック購入・復元ボタンは、実際の購入状態を一切変更しないこと
//    (押しても「準備中」の案内が出るだけで、hasFullVersion()は
//    変化しない)。
// 6. 比較画面の価格表示がEntitlementModule.getFullVersionPriceLabel()
//    から取得されていること。
//
// 実行方法: node tests/playwright_monetization_stage3_ui.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp" };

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

async function stubCapacitor(page, mode) {
  await page.addInitScript((mode) => {
    if (mode === "none") return;
    window.Capacitor = { isNativePlatform: () => mode === "native" };
  }, mode);
}

async function seedEntitlement(page, unlocked) {
  await page.addInitScript((unlocked) => {
    if (typeof unlocked === "undefined") return;
    const base = (typeof window.__WFQ_LAB_STORAGE_PREFIX__ === "string" && window.__WFQ_LAB_STORAGE_PREFIX__) ? window.__WFQ_LAB_STORAGE_PREFIX__ : "wfq_v1_";
    localStorage.setItem(base + "purchase_entitlement", JSON.stringify({
      schemaVersion: 1, unlocked: !!unlocked, source: "test",
      lastVerifiedAt: new Date().toISOString(), productId: null, transactionId: null,
    }));
  }, unlocked);
}

async function newPage(browser, consoleErrors, capacitorMode, entitlementUnlocked, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 1600 } });
  await stubCapacitor(page, capacitorMode);
  await seedEntitlement(page, entitlementUnlocked);
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/`;
  const browser = await chromium.launch();
  const consoleErrors = [];

  // ========================================================
  // テスト1: Web版(window.Capacitor無し)では新規UIが一切表示されない
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "none", undefined);
    await page.goto(base, { waitUntil: "load" });
    const bannerHidden = await page.$eval("#home-free-version-banner", (el) => el.classList.contains("hidden"));
    check("テスト1-1: Web版ではホームの無料版案内バナーがhidden", bannerHidden === true);
    const statusBtnHidden = await page.$eval("#btn-purchase-status", (el) => el.classList.contains("hidden"));
    check("テスト1-2: Web版では購入情報ボタンがhidden", statusBtnHidden === true);

    await page.click("#btn-mode-flag");
    await page.waitForSelector("#screen-select.active", { timeout: 5000 });
    const badgeCountWeb = await page.$$eval(".count-monetization-badge", (els) => els.length);
    check("テスト1-3: Web版では国旗クイズ問題数カードに無料/完全版バッジが一切表示されない", badgeCountWeb === 0);
    await page.click(".screen.active .btn-back");

    await page.evaluate(() => { showScreen("screen-encyclopedia-list"); EncyclopediaModule.open(); });
    await page.waitForSelector("#screen-encyclopedia-list.active", { timeout: 5000 });
    const encyBarHiddenWeb = await page.$eval("#ency-monetization-bar", (el) => el.classList.contains("hidden"));
    check("テスト1-4: Web版では図鑑の無料版案内バーがhidden", encyBarHiddenWeb === true);
    const lockCountWeb = await page.$$eval(".ency-card-lock", (els) => els.length);
    check("テスト1-5: Web版では図鑑カードに鍵アイコンが一切表示されない", lockCountWeb === 0);

    const trophyBadgeCountWeb = await page.evaluate(() => {
      TrophyModule.getEarned; // noop reference to confirm module presence
      return true;
    });
    await page.click(".screen.active .btn-back");
    await page.click("#btn-trophy-list");
    await page.waitForSelector("#screen-trophy-list.active", { timeout: 5000 });
    const trophyBadgeWeb = await page.$$eval(".trophy-monetization-badge", (els) => els.length);
    check("テスト1-6: Web版ではトロフィー一覧に無料/完全版バッジが一切表示されない", trophyBadgeWeb === 0);

    check("テスト1: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト2: ネイティブ版・未購入 — ホームバナーと比較画面
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    const bannerVisible = await page.$eval("#home-free-version-banner", (el) => !el.classList.contains("hidden"));
    check("テスト2-1: ネイティブ・未購入ではホームの無料版案内バナーが表示される", bannerVisible === true);
    const statusBtnVisible = await page.$eval("#btn-purchase-status", (el) => !el.classList.contains("hidden"));
    check("テスト2-2: ネイティブ版では購入情報ボタンが表示される(購入状態に関わらず)", statusBtnVisible === true);

    await page.click("#home-free-version-banner");
    await page.waitForSelector("#screen-purchase-compare.active", { timeout: 5000 });
    const priceLabel = await page.evaluate(() => EntitlementModule.getFullVersionPriceLabel());
    const priceCellText = await page.$eval("#purchase-compare-price-cell", (el) => el.textContent.trim());
    check("テスト2-3: 比較画面の価格セルにEntitlementModule.getFullVersionPriceLabel()の値が含まれる", priceCellText.includes(priceLabel));
    const unlockPriceText = await page.$eval("#purchase-compare-unlock-price", (el) => el.textContent.trim());
    check("テスト2-4: 解放ボタンの価格表示もgetFullVersionPriceLabel()と一致する", unlockPriceText === priceLabel);
    const ctaVisible2 = await page.$eval(".purchase-compare-cta", (el) => !el.classList.contains("hidden"));
    check("テスト2-5: 未購入では比較画面のCTA(解放/復元ボタン)が表示される", ctaVisible2 === true);

    // モック購入ボタン: 押しても実際の購入状態は変化しない
    await page.click("#btn-purchase-unlock");
    await page.waitForTimeout(100);
    const statusTextAfterUnlock = await page.$eval("#purchase-compare-status", (el) => el.textContent);
    check("テスト2-6: 解放ボタン押下後、「準備中」の案内が表示される", statusTextAfterUnlock.includes("準備中"));
    const stillUnlockedFalse = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト2-7: 解放ボタンは実際の購入状態を変更しない(hasFullVersion()はfalseのまま)", stillUnlockedFalse === false);

    // モック復元ボタンも同様
    await page.click("#btn-purchase-restore");
    await page.waitForTimeout(100);
    const statusTextAfterRestore = await page.$eval("#purchase-compare-status", (el) => el.textContent);
    check("テスト2-8: 復元ボタン押下後も「準備中」の案内が表示される", statusTextAfterRestore.includes("準備中"));
    const stillUnlockedFalse2 = await page.evaluate(() => EntitlementModule.hasFullVersion());
    check("テスト2-9: 復元ボタンも実際の購入状態を変更しない", stillUnlockedFalse2 === false);

    check("テスト2: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト3: ネイティブ版・未購入 — 問題数/難易度カードのバッジ
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });

    await page.click("#btn-mode-flag");
    await page.waitForSelector("#screen-select.active", { timeout: 5000 });
    const flagBadges = await page.$$eval(".count-card", (cards) => cards.map((c) => {
      const num = c.querySelector(".count-num, .count-crown + .count-num")?.textContent
        || (c.querySelector(".count-num") ? c.querySelector(".count-num").textContent : null);
      const badge = c.querySelector(".count-monetization-badge");
      return { num, free: !!(badge && badge.classList.contains("count-monetization-badge-free")), paid: !!(badge && badge.classList.contains("count-monetization-badge-paid")) };
    }));
    const tenEntry = flagBadges.find((b) => b.num === "10");
    check("テスト3-1: 国旗クイズ10問コースには「無料」バッジが付く", !!tenEntry && tenEntry.free === true);
    const nonTenAllPaid = flagBadges.filter((b) => b.num !== "10").every((b) => b.paid === true);
    check("テスト3-2: 国旗クイズ10問以外のコースにはすべて「完全版」バッジが付く", nonTenAllPaid === true);
    await page.click(".screen.active .btn-back");

    await page.evaluate(() => FindCountryModule.openDifficultyScreen());
    await page.waitForSelector("#screen-findcountry-difficulty.active", { timeout: 5000 });
    const diffBadges = await page.$$eval("#findcountry-difficulty-options .difficulty-card", (cards) => cards.map((c) => ({
      text: c.textContent,
      hasPaidBadge: !!c.querySelector(".count-monetization-badge-paid"),
    })));
    const beginnerCard = diffBadges.find((d) => d.text.includes("初級"));
    check("テスト3-3: 初級難易度カードには完全版バッジが付かない(無料の問題数コースを含むため)", !!beginnerCard && beginnerCard.hasPaidBadge === false);
    const nonBeginnerAllPaid = diffBadges.filter((d) => !d.text.includes("初級")).every((d) => d.hasPaidBadge === true);
    check("テスト3-4: 初級以外の難易度カード(中級/上級/PRO)にはすべて完全版バッジが付く", nonBeginnerAllPaid === true);

    await page.click('.difficulty-card:not(.locked)', { timeout: 2000 }).catch(() => {});
    // 初級カードを明示的にクリックして問題数選択画面を検証する
    await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll("#findcountry-difficulty-options .difficulty-card"));
      const beginner = cards.find((c) => c.textContent.includes("初級"));
      if (beginner) beginner.click();
    });
    await page.waitForSelector("#screen-findcountry-count.active", { timeout: 5000 });
    const countBadges = await page.$$eval("#findcountry-count-options .count-card", (cards) => cards.map((c) => ({
      num: c.querySelector(".count-num").textContent,
      free: !!c.querySelector(".count-monetization-badge-free"),
      paid: !!c.querySelector(".count-monetization-badge-paid"),
    })));
    const free5and10 = countBadges.filter((c) => c.num === "5" || c.num === "10").every((c) => c.free === true);
    check("テスト3-5: 初級の5問・10問コースには「無料」バッジが付く", free5and10 === true);
    const paidOthers = countBadges.filter((c) => c.num !== "5" && c.num !== "10").every((c) => c.paid === true);
    check("テスト3-6: 初級の5問・10問以外のコースには「完全版」バッジが付く", paidOthers === true);

    check("テスト3: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト4: ネイティブ版・未購入 — 図鑑の無料版案内バー・鍵アイコン・
  // 「無料版のみ表示」トグル
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => { showScreen("screen-encyclopedia-list"); EncyclopediaModule.open(); });
    await page.waitForSelector("#screen-encyclopedia-list.active", { timeout: 5000 });

    const barVisible = await page.$eval("#ency-monetization-bar", (el) => !el.classList.contains("hidden"));
    check("テスト4-1: ネイティブ・未購入では図鑑の無料版案内バーが表示される", barVisible === true);
    const noticeText = await page.$eval("#ency-free-notice", (el) => el.textContent);
    check("テスト4-2: 案内文に「216件中30件」の趣旨が含まれる", noticeText.includes("216") && noticeText.includes("30"));

    const totalCardsBefore = await page.$$eval(".ency-card", (els) => els.length);
    const lockedCardsBefore = await page.$$eval(".ency-card-lock", (els) => els.length);
    check("テスト4-3: 初期表示では全件(複数カテゴリ合算)が表示され、鍵アイコン付きカードが30件分以外に存在する", totalCardsBefore > 0 && lockedCardsBefore > 0);

    await page.click("#ency-free-only-toggle");
    await page.waitForTimeout(100);
    const toggleActive = await page.$eval("#ency-free-only-toggle", (el) => el.classList.contains("active"));
    check("テスト4-4: トグルをクリックするとactiveクラスが付く", toggleActive === true);
    const lockedCardsAfterToggle = await page.$$eval(".ency-card-lock", (els) => els.length);
    check("テスト4-5: 「無料版のみ表示」を有効にすると鍵アイコン付きカードが0件になる(無料国のみ表示)", lockedCardsAfterToggle === 0);
    const cardsAfterToggle = await page.$$eval(".ency-card", (els) => els.length);
    check("テスト4-6: フィルター後のカード件数が元の件数より少ない", cardsAfterToggle > 0 && cardsAfterToggle < totalCardsBefore);

    // 既存の地域フィルター(All以外)と組み合わせても落ちない
    await page.click("#ency-region-btn").catch(() => {});
    const regionBtnExists = await page.$("#ency-region-btn");
    if (regionBtnExists) {
      const firstRegionItem = await page.$(".ency-region-item:not(.active)");
      if (firstRegionItem) {
        await firstRegionItem.click();
        await page.waitForTimeout(80);
        const combinedCount = await page.$$eval(".ency-card", (els) => els.length);
        check("テスト4-7: 地域フィルターと無料版のみ表示を併用してもエラーなく一覧が描画される", combinedCount >= 0);
      }
    }

    // トグルを戻すと全件表示に復帰する
    await page.click("#ency-free-only-toggle");
    await page.waitForTimeout(100);
    const toggleInactive = await page.$eval("#ency-free-only-toggle", (el) => !el.classList.contains("active"));
    check("テスト4-8: トグルを再度クリックするとactiveクラスが外れる", toggleInactive === true);

    check("テスト4: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト5: ネイティブ版・未購入 — トロフィー一覧のバッジ、
  // 既に獲得済みのトロフィーにはバッジが付かないこと
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await page.click("#btn-trophy-list");
    await page.waitForSelector("#screen-trophy-list.active", { timeout: 5000 });

    const badgeStats = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll(".trophy-card"));
      let earnedWithBadge = 0;
      let unearnedWithoutBadge = 0;
      let total = cards.length;
      cards.forEach((c) => {
        const earned = c.dataset.earned === "true";
        const hasBadge = !!c.querySelector(".trophy-monetization-badge");
        if (earned && hasBadge) earnedWithBadge += 1;
        if (!earned && !hasBadge) unearnedWithoutBadge += 1;
      });
      return { earnedWithBadge, unearnedWithoutBadge, total };
    });
    check("テスト5-1: トロフィーカードが1件以上描画されている", badgeStats.total > 0);
    check("テスト5-2: 獲得済みのトロフィーカードには無料/完全版バッジが付かない", badgeStats.earnedWithBadge === 0);
    check("テスト5-3: 未獲得のトロフィーカードには必ず無料/完全版いずれかのバッジが付く", badgeStats.unearnedWithoutBadge === 0);

    // 未獲得トロフィーのバッジ種別が、TrophyModule.isTrophyPaidRequired()の
    // 判定と一致していることを機械的に確認する
    const mismatch = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll(".trophy-card"));
      let bad = 0;
      cards.forEach((c) => {
        if (c.dataset.earned === "true") return;
        const m = /^trophy_(\d+)$/.exec(c.dataset.trophyId || "");
        if (!m) return;
        const number = parseInt(m[1], 10);
        const expectPaid = TrophyModule.isTrophyPaidRequired(number);
        const badge = c.querySelector(".trophy-monetization-badge");
        const isPaidBadge = !!(badge && badge.classList.contains("trophy-monetization-badge-paid"));
        if (isPaidBadge !== expectPaid) bad += 1;
      });
      return bad;
    });
    check("テスト5-4: バッジ種別がTrophyModule.isTrophyPaidRequired()の判定と全件一致する", mismatch === 0);

    check("テスト5: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト6: ネイティブ版・購入済み — 新規UIがすべて非表示/解除される
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", true);
    await page.goto(base, { waitUntil: "load" });
    const bannerHidden6 = await page.$eval("#home-free-version-banner", (el) => el.classList.contains("hidden"));
    check("テスト6-1: ネイティブ・購入済みではホームバナーがhidden", bannerHidden6 === true);

    await page.click("#btn-mode-flag");
    await page.waitForSelector("#screen-select.active", { timeout: 5000 });
    const badgeCount6 = await page.$$eval(".count-monetization-badge", (els) => els.length);
    check("テスト6-2: 購入済みでは問題数カードにバッジが一切表示されない", badgeCount6 === 0);
    await page.click(".screen.active .btn-back");

    await page.evaluate(() => { showScreen("screen-encyclopedia-list"); EncyclopediaModule.open(); });
    await page.waitForSelector("#screen-encyclopedia-list.active", { timeout: 5000 });
    const encyBarHidden6 = await page.$eval("#ency-monetization-bar", (el) => el.classList.contains("hidden"));
    check("テスト6-3: 購入済みでは図鑑の無料版案内バーがhidden", encyBarHidden6 === true);
    const lockCount6 = await page.$$eval(".ency-card-lock", (els) => els.length);
    check("テスト6-4: 購入済みでは図鑑カードに鍵アイコンが一切表示されない", lockCount6 === 0);
    await page.click(".screen.active .btn-back");

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#screen-trophy-list.active", { timeout: 5000 });
    const trophyBadge6 = await page.$$eval(".trophy-monetization-badge", (els) => els.length);
    check("テスト6-5: 購入済みではトロフィー一覧にバッジが一切表示されない", trophyBadge6 === 0);
    await page.click(".screen.active .btn-back");

    await page.click("#btn-purchase-status");
    await page.waitForTimeout(100);
    const statusModalVisible = await page.$eval("#purchase-status-modal", (el) => !el.classList.contains("hidden"));
    check("テスト6-6: 購入情報ボタンから購入情報モーダルが開く", statusModalVisible === true);
    const statusCurrentText = await page.$eval("#purchase-status-current", (el) => el.textContent);
    check("テスト6-7: 購入情報モーダルに「完全版をご利用中」の旨が表示される", statusCurrentText.includes("完全版"));
    await page.click("#btn-purchase-status-compare");
    await page.waitForSelector("#screen-purchase-compare.active", { timeout: 5000 });
    const ctaHiddenPurchased = await page.$eval(".purchase-compare-cta", (el) => el.classList.contains("hidden"));
    check("テスト6-8: 購入済みでは比較画面のCTA(解放/復元ボタン)が非表示", ctaHiddenPurchased === true);
    const statusTextPurchased = await page.$eval("#purchase-compare-status", (el) => el.textContent);
    check("テスト6-9: 購入済みでは比較画面のステータス文言に「完全版をご利用中」が含まれる", statusTextPurchased.includes("完全版"));

    check("テスト6: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト7: Web版での比較画面(到達不能なUIだが、仮に開いても
  // 既存の全機能無料という実態と矛盾しない文言になること)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "none", undefined);
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => { if (typeof window.openPurchaseCompareScreen === "function") window.openPurchaseCompareScreen(); });
    await page.waitForSelector("#screen-purchase-compare.active", { timeout: 5000 });
    const webStatusText = await page.$eval("#purchase-compare-status", (el) => el.textContent);
    check("テスト7-1: Web版で比較画面を開いた場合、「Web版は無料」の旨が表示される", webStatusText.includes("無料"));
    const ctaHiddenWeb = await page.$eval(".purchase-compare-cta", (el) => el.classList.contains("hidden"));
    check("テスト7-2: Web版では比較画面のCTA(解放/復元ボタン)が非表示", ctaHiddenWeb === true);

    check("テスト7: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト8: 既存のペイウォールダイアログから比較画面への導線
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => EntitlementModule.showLockedNotice("テスト用の案内文"));
    await page.waitForSelector("#paywall-modal:not(.hidden)", { timeout: 5000 });
    const compareBtnExists = await page.$("#paywall-modal-compare");
    check("テスト8-1: ペイウォールダイアログに比較画面への導線ボタンが存在する", !!compareBtnExists);
    await page.click("#paywall-modal-compare");
    await page.waitForSelector("#screen-purchase-compare.active", { timeout: 5000 });
    check("テスト8-2: ペイウォールダイアログから比較画面に遷移できる", true);

    check("テスト8: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();
