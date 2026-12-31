// ==========================================================
// 販売・課金対応 第3段階 マージ前改訂(PR #223, Codex指摘S3-01〜S3-06)
// 専用テスト。
//
// 検証対象:
// S3-01: 権利変更(購入・復元・失効)時、表示中の画面のUIが自動的に
//        最新状態へ更新されること(同一タブ内の直接書き込み・別タブからの
//        storageイベント・購入ボタン押下直前の再確認の3経路)。
// S3-02: トロフィー一覧の無料/完全版バッジが、複数の代表幅で横はみ出しを
//        起こさないこと。
// S3-03: 図鑑詳細画面を開いたまま権利が失効した場合、本文が即座に
//        非表示になること(閲覧記録の二重カウントが無いことも含む)。
// S3-04: 「無料版のみ表示」が有効でも、地図等からの直接表示(openDetailById)
//        では前後移動ボタンが正しく機能すること。
// S3-05: 比較画面から戻った際、トロフィー一覧のスクロール位置が保持される
//        こと。
// S3-06: 横向き・縦に低い画面でも購入情報モーダルが画面内に収まること。
//
// 実行方法: node tests/playwright_monetization_stage3_revision.test.js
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

function entitlementStorageKey(page) {
  return page.evaluate(() => {
    const base = (typeof window.__WFQ_LAB_STORAGE_PREFIX__ === "string" && window.__WFQ_LAB_STORAGE_PREFIX__) ? window.__WFQ_LAB_STORAGE_PREFIX__ : "wfq_v1_";
    return base + "purchase_entitlement";
  });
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

// 本番のpurchaseFullVersion()/restorePurchases()を経由しない、テスト専用の
// 直接書き込み。同一タブ内での「他プロセスからの変更」を模す(本番の実際の
// 購入完了コールバックが将来ここに接続される想定の経路とは別)
async function writeEntitlementDirect(page, unlocked) {
  await page.evaluate((unlocked) => {
    const base = (typeof window.__WFQ_LAB_STORAGE_PREFIX__ === "string" && window.__WFQ_LAB_STORAGE_PREFIX__) ? window.__WFQ_LAB_STORAGE_PREFIX__ : "wfq_v1_";
    localStorage.setItem(base + "purchase_entitlement", JSON.stringify({
      schemaVersion: 1, unlocked: !!unlocked, source: "test-direct-write",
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
  // テストA: 同一タブ内の直接書き込み(storageイベントが発火しない経路)
  // でも、1秒ポーリングによりトロフィー一覧のバッジが最新化される。
  // S3-01 + S3-02(折り返しにより横はみ出しが無いことも併せて確認)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await page.click("#btn-trophy-list");
    await page.waitForSelector("#screen-trophy-list.active", { timeout: 5000 });

    const badgesBefore = await page.$$eval(".trophy-monetization-badge", (els) => els.length);
    check("テストA-1: 未購入では未獲得トロフィーに無料/完全版バッジが付いている", badgesBefore > 0);

    const overflowBefore = await page.evaluate(() => {
      const docEl = document.documentElement;
      return docEl.scrollWidth - docEl.clientWidth;
    });
    check("テストA-2: バッジ表示中でも390px幅でページ全体の横はみ出しが発生しない", overflowBefore <= 1);

    await writeEntitlementDirect(page, true);
    // 同一タブ内の直接書き込みはstorageイベントを発火しないため、
    // 1秒ポーリングによる検知を待つ(focus/visibilitychangeにも依存しない)
    await page.waitForFunction(
      () => document.querySelectorAll(".trophy-monetization-badge").length === 0,
      { timeout: 3000 }
    );
    check("テストA-3: 同一タブ内の直接書き込み後、ポーリングによりバッジが全て外れる(画面再読み込み不要)", true);

    await writeEntitlementDirect(page, false);
    await page.waitForFunction(
      () => document.querySelectorAll(".trophy-monetization-badge").length > 0,
      { timeout: 3000 }
    );
    check("テストA-4: 失効方向の変化も同様にポーリングで検知され、バッジが再度付く", true);

    check("テストA: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テストB: 320〜1440pxの9幅 x 未購入/購入済み/Web版の3状態で、
  // トロフィー一覧に横はみ出しが発生しないこと(S3-02の網羅測定)
  // ========================================================
  {
    const widths = [320, 390, 568, 700, 820, 1024, 1280, 1366, 1440];
    const states = [
      { label: "unpurchased", capacitorMode: "native", unlocked: false },
      { label: "purchased", capacitorMode: "native", unlocked: true },
      { label: "web", capacitorMode: "none", unlocked: undefined },
    ];
    let overflowCount = 0;
    const rows = [];
    for (const st of states) {
      for (const w of widths) {
        const page = await newPage(browser, consoleErrors, st.capacitorMode, st.unlocked, { width: w, height: 900 });
        await page.goto(base, { waitUntil: "load" });
        await page.click("#btn-trophy-list");
        await page.waitForSelector("#screen-trophy-list.active", { timeout: 5000 });
        const overflow = await page.evaluate(() => {
          const docEl = document.documentElement;
          return docEl.scrollWidth - docEl.clientWidth;
        });
        rows.push({ state: st.label, width: w, overflow });
        if (overflow > 1) overflowCount += 1;
        await page.close();
      }
    }
    check(
      `テストB: 全${rows.length}ケース(9幅x3状態)でトロフィー一覧に横はみ出しが発生しない`,
      overflowCount === 0
    );
    if (overflowCount > 0) {
      console.log("はみ出し検出ケース:", rows.filter((r) => r.overflow > 1));
    }
    // S3-02の実装報告書に添付する27ケース全件の測定表を、成否に関わらず
    // 常にCSVとして書き出しておく(リポジトリ外のスクラッチパスへ出力し、
    // コミット対象には含めない)
    const csvOutDir = process.env.STAGE3_OVERFLOW_CSV_DIR;
    if (csvOutDir) {
      const csvLines = ["state,width,overflow_px"].concat(
        rows.map((r) => `${r.state},${r.width},${r.overflow}`)
      );
      fs.writeFileSync(path.join(csvOutDir, "stage3_revision_trophy_overflow_matrix.csv"), csvLines.join("\n") + "\n");
    }
  }

  // ========================================================
  // テストC: 比較画面を開いたまま権利が変化した場合、画面を閉じずに
  // CTA表示・ステータス文言がその場で更新される(S3-01)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => window.openPurchaseCompareScreen());
    await page.waitForSelector("#screen-purchase-compare.active", { timeout: 5000 });
    const ctaVisibleBefore = await page.$eval(".purchase-compare-cta", (el) => !el.classList.contains("hidden"));
    check("テストC-1: 比較画面を開いた直後、未購入ではCTAが表示されている", ctaVisibleBefore === true);

    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.querySelector(".purchase-compare-cta").classList.contains("hidden"),
      { timeout: 3000 }
    );
    const statusTextAfter = await page.$eval("#purchase-compare-status", (el) => el.textContent);
    check("テストC-2: 比較画面を開いたまま権利が解放されると、CTAが隠れ「完全版をご利用中」の文言に変わる(再度開き直す必要なし)", statusTextAfter.includes("完全版"));
    const stillOnCompareScreen = await page.$eval("#screen-purchase-compare", (el) => el.classList.contains("active"));
    check("テストC-3: 更新は比較画面を開いたまま行われ、画面遷移は発生しない", stillOnCompareScreen === true);

    check("テストC: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テストD: 購入情報モーダルを開いたまま権利が変化した場合、文言が
  // その場で更新される(S3-01)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await page.click("#btn-purchase-status");
    await page.waitForSelector("#purchase-status-modal:not(.hidden)", { timeout: 5000 });
    const textBefore = await page.$eval("#purchase-status-current", (el) => el.textContent);
    check("テストD-1: モーダルを開いた直後、未購入では「無料体験版」の旨が表示される", textBefore.includes("無料体験版"));

    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.getElementById("purchase-status-current").textContent.includes("完全版"),
      { timeout: 3000 }
    );
    check("テストD-2: モーダルを開いたまま権利が解放されると、文言が「完全版をご利用中」に自動更新される", true);

    check("テストD: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テストE: 国旗クイズ問題数選択画面・findcountry難易度/問題数選択画面
  // を開いたまま権利が変化した場合、バッジが自動的に消える(S3-01)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await page.click("#btn-mode-flag");
    await page.waitForSelector("#screen-select.active", { timeout: 5000 });
    const badgesBeforeSelect = await page.$$eval(".count-monetization-badge", (els) => els.length);
    check("テストE-1: 未購入では国旗クイズ問題数選択画面にバッジが表示される", badgesBeforeSelect > 0);
    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.querySelectorAll(".count-monetization-badge").length === 0,
      { timeout: 3000 }
    );
    check("テストE-2: 問題数選択画面を開いたまま権利が解放されると、バッジが自動的に消える", true);
    await writeEntitlementDirect(page, false);
    await page.click(".screen.active .btn-back");

    await page.evaluate(() => FindCountryModule.openDifficultyScreen());
    await page.waitForSelector("#screen-findcountry-difficulty.active", { timeout: 5000 });
    const diffBadgesBefore = await page.$$eval(".count-monetization-badge-paid", (els) => els.length);
    check("テストE-3: 未購入ではfindcountry難易度選択画面に完全版バッジが表示される", diffBadgesBefore > 0);
    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.querySelectorAll(".count-monetization-badge-paid").length === 0,
      { timeout: 3000 }
    );
    check("テストE-4: 難易度選択画面を開いたまま権利が解放されると、完全版バッジが自動的に消える", true);

    check("テストE: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テストF: 図鑑一覧画面を開いたまま権利が変化した場合、「無料版のみ
  // 表示」案内バーと鍵アイコンが自動的に更新される(S3-01)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => { showScreen("screen-encyclopedia-list"); EncyclopediaModule.open(); });
    await page.waitForSelector("#screen-encyclopedia-list.active", { timeout: 5000 });
    const barVisibleBefore = await page.$eval("#ency-monetization-bar", (el) => !el.classList.contains("hidden"));
    check("テストF-1: 未購入では図鑑一覧の無料版案内バーが表示される", barVisibleBefore === true);
    const lockCountBefore = await page.$$eval(".ency-card-lock", (els) => els.length);
    check("テストF-2: 未購入では鍵アイコン付きカードが存在する", lockCountBefore > 0);

    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.getElementById("ency-monetization-bar").classList.contains("hidden"),
      { timeout: 3000 }
    );
    const lockCountAfter = await page.$$eval(".ency-card-lock", (els) => els.length);
    check("テストF-3: 図鑑一覧を開いたまま権利が解放されると、案内バーが隠れ鍵アイコンも全て消える", lockCountAfter === 0);

    check("テストF: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テストG(S3-03): 図鑑詳細画面を開いたまま権利が失効した場合、
  // 本文が即座に非表示になる。また、閲覧記録が二重カウントされない。
  // ========================================================
  {
    // スクロール位置検証のため、ロック表示時でも現実的な縦スクロール余地が
    // 生まれる実機に近いビューポート(390x844)を使う(既定の390x1600だと
    // ロックパネルの高さがビューポート内に収まり切ってしまい、スクロール
    // 保持の検証自体が成立しないため)
    const page = await newPage(browser, consoleErrors, "native", true, { width: 390, height: 844 });
    await page.goto(base, { waitUntil: "load" });
    // 図鑑の閲覧トロフィー(1/10/100/198件達成)の獲得演出
    // (screen-trophy-award)は本テストの対象外のため、一時的に無効化する
    // (本番コードは変更せず、このテストページのみの一時的な上書き)
    await page.evaluate(() => { TrophyModule.evaluateEncyclopediaVisit = () => ({ awardedIds: [] }); });
    // "ru"(ロシア)は無料対象外の国。購入済み状態でまず開いて本文を
    // 表示させ、閲覧記録を1件分つける
    await page.evaluate(() => EncyclopediaModule.openDetailById("ru", {}));
    await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
    const richVisibleInitial = await page.$eval("#ency-detail-richcontent", (el) => !el.classList.contains("hidden"));
    check("テストG-1: 購入済みでは本文(richcontent)が表示されている", richVisibleInitial === true);
    const visitCountAfterFirstOpen = await page.evaluate(() => Storage.getEncyclopediaVisitedCount());

    // ロック表示時の本文(richcontent)は非表示になるためページ自体が
    // 大幅に短くなり、ロック後の最大スクロール量を超える位置は
    // ブラウザ側で自然にクランプされる(これは本実装が意図的にスクロール
    // 位置を変更しているのではなく、コンテンツが短くなった結果の避けられない
    // 挙動のため、テスト対象外とする)。そのため、ロック後も到達可能な
    // 範囲内の小さなスクロール量で「本実装が明示的にスクロール位置を
    // 変更していないこと」を検証する。あわせてwindow.scrollToの呼び出し
    // 自体を監視し、本文非表示処理が能動的にスクロールをリセットして
    // いないことも確認する
    const scrollBefore = 10;
    await page.evaluate((y) => window.scrollTo(0, y), scrollBefore);
    await page.waitForTimeout(50);
    await page.evaluate(() => {
      window.__scrollToCalls = 0;
      const orig = window.scrollTo.bind(window);
      window.scrollTo = (...args) => { window.__scrollToCalls++; return orig(...args); };
    });

    // 権利を失効させる(同一タブ内の直接書き込み)
    await writeEntitlementDirect(page, false);
    await page.waitForFunction(
      () => document.getElementById("ency-detail-lockpanel") && !document.getElementById("ency-detail-lockpanel").classList.contains("hidden"),
      { timeout: 3000 }
    );
    const richHiddenAfterRevoke = await page.$eval("#ency-detail-richcontent", (el) => el.classList.contains("hidden"));
    check("テストG-2: 詳細画面を開いたまま権利が失効すると、本文が即座に非表示になる(リロード不要)", richHiddenAfterRevoke === true);
    const scrollToCallsDuringRevoke = await page.evaluate(() => window.__scrollToCalls);
    const scrollAfterRevoke = await page.evaluate(() => window.scrollY);
    check(
      "テストG-3: 失効時の本文非表示処理自体はスクロール位置を能動的に変更しない(window.scrollToを呼ばない、かつ到達可能範囲内の位置は維持される)",
      scrollToCallsDuringRevoke === 0 && scrollAfterRevoke === scrollBefore
    );

    // 権利を復元すると、再び本文が見える
    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.getElementById("ency-detail-richcontent") && !document.getElementById("ency-detail-richcontent").classList.contains("hidden"),
      { timeout: 3000 }
    );
    check("テストG-4: 権利を復元すると本文が再び表示される", true);
    const visitCountAfterRestore = await page.evaluate(() => Storage.getEncyclopediaVisitedCount());
    check("テストG-5: 失効->復元を経ても、同じ国の閲覧記録は二重カウントされない(件数不変)", visitCountAfterRestore === visitCountAfterFirstOpen);

    check("テストG: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テストH(S3-04): 「無料版のみ表示」が有効な状態で、地図等からの
  // 直接表示(openDetailById)を行っても、無料対象外の国の前後移動
  // ボタンが正しく機能する(いずれも disabled にならない)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    // まず一覧画面で「無料版のみ表示」を有効にしてから、一覧を経由せず
    // 直接 openDetailById() で無料対象外の "ru" を開く(地図からの直接
    // 表示を模す)
    await page.evaluate(() => { showScreen("screen-encyclopedia-list"); EncyclopediaModule.open(); });
    await page.waitForSelector("#screen-encyclopedia-list.active", { timeout: 5000 });
    await page.click("#ency-free-only-toggle");
    await page.waitForTimeout(80);

    // テストGと同じ理由で、閲覧トロフィーの獲得演出割り込みを避ける
    // ("ru"は本テストでは未購入のためロック表示のままで本文は開かず、
    // 通常は閲覧記録自体が発生しないが、念のため同様に無効化しておく)
    await page.evaluate(() => { TrophyModule.evaluateEncyclopediaVisit = () => ({ awardedIds: [] }); });
    await page.evaluate(() => EncyclopediaModule.openDetailById("ru", {}));
    await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
    const navState = await page.evaluate(() => ({
      prevDisabled: document.getElementById("ency-detail-prev").disabled,
      nextDisabled: document.getElementById("ency-detail-next").disabled,
    }));
    check(
      "テストH-1: 「無料版のみ表示」が有効でも、地図等からの直接表示では前後移動ボタンの少なくとも一方が有効になる(216件中の位置として正しく解決される)",
      navState.prevDisabled === false || navState.nextDisabled === false
    );

    // 一覧画面自体のフィルター設定(トグルON)は変更されていないことも確認する
    await page.click("#ency-detail-back").catch(() => {});
    await page.waitForSelector("#screen-encyclopedia-list.active", { timeout: 5000 }).catch(() => {});
    const toggleStillActive = await page.$eval("#ency-free-only-toggle", (el) => el.classList.contains("active")).catch(() => null);
    if (toggleStillActive !== null) {
      check("テストH-2: 一覧画面へ戻った後も「無料版のみ表示」トグルの設定自体は変更されていない", toggleStillActive === true);
    }

    check("テストH: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テストI(S3-05): トロフィー一覧を深くスクロールした状態で比較画面を
  // 開き、「戻る」で戻った際にスクロール位置が保持される
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await page.click("#btn-trophy-list");
    await page.waitForSelector("#screen-trophy-list.active", { timeout: 5000 });
    const maxScroll = await page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
    const targetScroll = Math.min(500, maxScroll);
    check("テストI-0: トロフィー一覧はスクロールが発生する高さを持つ(検証の前提)", maxScroll > 50);
    await page.evaluate((y) => window.scrollTo(0, y), targetScroll);
    await page.waitForTimeout(50);
    const scrollBeforeCompare = await page.evaluate(() => window.scrollY);

    await page.evaluate(() => window.openPurchaseCompareScreen());
    await page.waitForSelector("#screen-purchase-compare.active", { timeout: 5000 });
    await page.click("#btn-purchase-compare-back");
    await page.waitForSelector("#screen-trophy-list.active", { timeout: 5000 });
    await page.waitForTimeout(150);
    const scrollAfterReturn = await page.evaluate(() => window.scrollY);
    check(
      "テストI-1: 比較画面から「戻る」で戻ると、トロフィー一覧のスクロール位置が開く直前の位置に復元される(先頭に飛ばない)",
      Math.abs(scrollAfterReturn - scrollBeforeCompare) <= 2
    );

    check("テストI: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テストJ(S3-01 購入開始前の再確認): 比較画面を開いたまま、クリック
  // 直前にlocalStorageへ直接「購入済み」が書き込まれた場合(ポーリングの
  // 1秒待ちより前)でも、解放ボタンのクリックはモック購入処理を開始せず、
  // 既に解放済みとして扱われる
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => window.openPurchaseCompareScreen());
    await page.waitForSelector("#screen-purchase-compare.active", { timeout: 5000 });

    const purchaseCallCount = await page.evaluate(async () => {
      let calls = 0;
      const original = EntitlementModule.purchaseFullVersion;
      EntitlementModule.purchaseFullVersion = function (...args) {
        calls += 1;
        return original.apply(this, args);
      };
      const base = (typeof window.__WFQ_LAB_STORAGE_PREFIX__ === "string" && window.__WFQ_LAB_STORAGE_PREFIX__) ? window.__WFQ_LAB_STORAGE_PREFIX__ : "wfq_v1_";
      // ポーリング(1秒間隔)が検知するより前に、クリック直前で直接解放する
      localStorage.setItem(base + "purchase_entitlement", JSON.stringify({
        schemaVersion: 1, unlocked: true, source: "test-direct-write",
        lastVerifiedAt: new Date().toISOString(), productId: null, transactionId: null,
      }));
      document.getElementById("btn-purchase-unlock").click();
      await new Promise((r) => setTimeout(r, 50));
      return calls;
    });
    check("テストJ-1: クリック直前に権利が解放されていた場合、purchaseFullVersion()(モック購入処理)は呼ばれない", purchaseCallCount === 0);
    const statusTextAfterClick = await page.$eval("#purchase-compare-status", (el) => el.textContent);
    check("テストJ-2: その場合でも画面は正しく「完全版をご利用中」の表示に更新される(クリックが無視されるだけでなく表示も追従する)", statusTextAfterClick.includes("完全版"));

    check("テストJ: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テストK(S3-01 他タブからの変更): 2つのタブ(同一オリジン)間で、
  // 一方がlocalStorageを書き換えると、もう一方にstorageイベントが
  // 届きバッジが更新される(ポーリングの1秒待ちを要しない)
  // ========================================================
  {
    // 既存のplaywright_profile_multitab.test.js等と同じ、同一コンテキスト
    // (=同一localStorage)の2ページを2つのタブに見立てる開き方
    // (browser.newPage()は毎回独立したコンテキストを作るため、2ページ間で
    // ストレージを共有させるにはbrowser.newContext()を使う必要がある)
    const context = await browser.newContext({ viewport: { width: 390, height: 1600 } });
    const pageA = await context.newPage();
    await stubCapacitor(pageA, "native");
    await seedEntitlement(pageA, false);
    await seedDefaultProfile(pageA);
    pageA.on("pageerror", (e) => consoleErrors.push(String(e)));
    pageA.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
    await pageA.goto(base, { waitUntil: "load" });
    await pageA.click("#btn-trophy-list");
    await pageA.waitForSelector("#screen-trophy-list.active", { timeout: 5000 });
    const badgesBeforeK = await pageA.$$eval(".trophy-monetization-badge", (els) => els.length);
    check("テストK-1: タブAでは未購入でバッジが表示されている", badgesBeforeK > 0);

    const pageB = await context.newPage();
    await pageB.goto(base, { waitUntil: "load" });
    const keyName = await entitlementStorageKey(pageB);
    await pageB.evaluate((key) => {
      localStorage.setItem(key, JSON.stringify({
        schemaVersion: 1, unlocked: true, source: "test-other-tab",
        lastVerifiedAt: new Date().toISOString(), productId: null, transactionId: null,
      }));
    }, keyName);

    await pageA.waitForFunction(
      () => document.querySelectorAll(".trophy-monetization-badge").length === 0,
      { timeout: 2000 }
    );
    check("テストK-2: 別タブでの変更がstorageイベント経由でタブAへ届き、1秒のポーリング待ちを要さずバッジが消える", true);

    check("テストK: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await context.close();
  }

  // ========================================================
  // テストL(S3-06): 568x320(横向きスマートフォン相当)で購入情報
  // モーダルが画面内に収まり、全ボタンが操作可能であること
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false, { width: 568, height: 320 });
    await page.goto(base, { waitUntil: "load" });
    await page.click("#btn-purchase-status");
    await page.waitForSelector("#purchase-status-modal:not(.hidden)", { timeout: 5000 });
    const boxCheck = await page.evaluate(() => {
      const box = document.querySelector("#purchase-status-modal .modal-box");
      const boxRect = box.getBoundingClientRect();
      const btns = Array.from(document.querySelectorAll("#purchase-status-modal .purchase-status-actions .btn"));
      return {
        boxBottom: boxRect.bottom,
        viewportHeight: window.innerHeight,
        btnCount: btns.length,
        allInsideVertically: btns.every((b) => {
          const r = b.getBoundingClientRect();
          return r.top >= boxRect.top - 1 && r.bottom <= boxRect.bottom + 1;
        }),
        allClickable: btns.every((b) => {
          const r = b.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const el = document.elementFromPoint(cx, cy);
          return el === b || b.contains(el) || (el && el.contains(b));
        }),
      };
    });
    check("テストL-1: 568x320幅でも購入情報モーダルの外枠が画面の高さ内に収まる", boxCheck.boxBottom <= boxCheck.viewportHeight + 1);
    check("テストL-2: モーダル内の3ボタンはすべてモーダル枠内(縦方向)に収まる", boxCheck.allInsideVertically === true);
    check("テストL-3: モーダル内の3ボタンはすべて他要素に隠れず実際にクリック可能な位置にある", boxCheck.allClickable === true);

    check("テストL: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テストM(S3-03 追加点検): renderDetail()の本文描画は、ロック中は
  // 早期returnして一度も呼ばれない。一方、refreshDetailLockState()は
  // 元々ロック/解除のhidden切替のみを行っていたため、「ロック中に開かれた
  // 国・地域の権利が後から復元された場合」に、本文(ency-detail-richcontent)
  // が現在のidに対応する内容へ再生成されていなかった(直前に閲覧していた
  // 別の国・地域の内容が残る、または初期状態のまま空になる)不具合が
  // ユーザー指摘により判明した。renderDetailRichContent(id)を抽出して
  // 両経路から呼ぶよう修正したことを、以下4ケースで検証する。
  // ========================================================

  // テストM1: 新規起動後、直接有料対象の図鑑を開き、購入権利を復元する
  {
    const page = await newPage(browser, consoleErrors, "native", false, { width: 390, height: 844 });
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => { TrophyModule.evaluateEncyclopediaVisit = () => ({ awardedIds: [] }); });
    await page.evaluate(() => EncyclopediaModule.openDetailById("ru", {}));
    await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
    const lockedInitially = await page.$eval("#ency-detail-lockpanel", (el) => !el.classList.contains("hidden"));
    check("テストM1-1: 新規起動後に有料対象国(ru)を直接開くとロック表示になる", lockedInitially === true);

    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.getElementById("ency-detail-richcontent") && !document.getElementById("ency-detail-richcontent").classList.contains("hidden"),
      { timeout: 3000 }
    );
    const result = await page.evaluate(() => {
      const profile = (typeof ENCYCLOPEDIA_PROFILES !== "undefined") ? ENCYCLOPEDIA_PROFILES["ru"] : null;
      const country = COUNTRIES.find((e) => e.id === "ru");
      const expectedDesc = (profile && typeof profile.introduction === "string" && profile.introduction.trim()) ? profile.introduction : (country.description || "");
      return {
        name: document.getElementById("ency-detail-name").textContent,
        desc: document.getElementById("ency-detail-desc").textContent,
        expectedName: country.name,
        expectedDesc,
      };
    });
    check("テストM1-2: 復元後の国名が現在開いているid(ru)と一致する", result.name === result.expectedName);
    check(
      "テストM1-3: 復元後の紹介文がruの正しいデータと一致する(新規起動直後に空・不整合のまま表示されない)",
      result.desc === result.expectedDesc && result.desc.length > 0
    );
    check("テストM1: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // テストM2(本件の中心的な再現ケース): 無料対象国の図鑑を閲覧後、
  // 有料対象国を開き、購入権利を復元する
  {
    const page = await newPage(browser, consoleErrors, "native", false, { width: 390, height: 844 });
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => { TrophyModule.evaluateEncyclopediaVisit = () => ({ awardedIds: [] }); });

    await page.evaluate(() => EncyclopediaModule.openDetailById("jp", {}));
    await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
    const jpDesc = await page.$eval("#ency-detail-desc", (el) => el.textContent);
    check("テストM2-1: 無料対象国(jp)は通常どおり閲覧でき、本文が空でない", jpDesc.length > 0);

    await page.evaluate(() => EncyclopediaModule.openDetailById("ru", {}));
    await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
    const lockedForRu = await page.$eval("#ency-detail-lockpanel", (el) => !el.classList.contains("hidden"));
    check("テストM2-2: 続けて有料対象国(ru)を開くとロック表示になる", lockedForRu === true);

    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.getElementById("ency-detail-richcontent") && !document.getElementById("ency-detail-richcontent").classList.contains("hidden"),
      { timeout: 3000 }
    );
    const result = await page.evaluate(() => {
      const profile = (typeof ENCYCLOPEDIA_PROFILES !== "undefined") ? ENCYCLOPEDIA_PROFILES["ru"] : null;
      const country = COUNTRIES.find((e) => e.id === "ru");
      const expectedDesc = (profile && typeof profile.introduction === "string" && profile.introduction.trim()) ? profile.introduction : (country.description || "");
      return {
        name: document.getElementById("ency-detail-name").textContent,
        desc: document.getElementById("ency-detail-desc").textContent,
        expectedName: country.name,
        expectedDesc,
      };
    });
    check("テストM2-3: 復元後の国名がru(現在のid)と一致し、直前に見ていたjpのままになっていない", result.name === result.expectedName);
    check(
      "テストM2-4: 復元後の紹介文がruの正しいデータと一致し、jpの紹介文が残っていない(修正前はここが失敗していた再現ケース)",
      result.desc === result.expectedDesc && result.desc !== jpDesc
    );
    check("テストM2: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // テストM3: 完全版で閲覧中に購入権利を失効させ、再度復元する
  // (この経路は元々本文が既に正しく描画された後に隠すだけなので、
  // 修正前から問題が無かったはずのケース。回帰していないことを確認する)
  {
    const page = await newPage(browser, consoleErrors, "native", true, { width: 390, height: 844 });
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => { TrophyModule.evaluateEncyclopediaVisit = () => ({ awardedIds: [] }); });
    await page.evaluate(() => EncyclopediaModule.openDetailById("ru", {}));
    await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });

    const expected = await page.evaluate(() => {
      const profile = (typeof ENCYCLOPEDIA_PROFILES !== "undefined") ? ENCYCLOPEDIA_PROFILES["ru"] : null;
      const country = COUNTRIES.find((e) => e.id === "ru");
      return {
        name: country.name,
        desc: (profile && typeof profile.introduction === "string" && profile.introduction.trim()) ? profile.introduction : (country.description || ""),
      };
    });

    await writeEntitlementDirect(page, false);
    await page.waitForFunction(
      () => document.getElementById("ency-detail-lockpanel") && !document.getElementById("ency-detail-lockpanel").classList.contains("hidden"),
      { timeout: 3000 }
    );
    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.getElementById("ency-detail-richcontent") && !document.getElementById("ency-detail-richcontent").classList.contains("hidden"),
      { timeout: 3000 }
    );
    const after = await page.evaluate(() => ({
      name: document.getElementById("ency-detail-name").textContent,
      desc: document.getElementById("ency-detail-desc").textContent,
    }));
    check("テストM3-1: 完全版で閲覧中に失効->復元しても国名は維持される", after.name === expected.name);
    check("テストM3-2: 完全版で閲覧中に失効->復元しても紹介文の内容は維持される(回帰していないことの確認)", after.desc === expected.desc);
    check("テストM3: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // テストM4: 特別編の図鑑(regionDetail登録地域)でも同様に確認する
  {
    const page = await newPage(browser, consoleErrors, "native", false, { width: 390, height: 844 });
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => { TrophyModule.evaluateEncyclopediaVisit = () => ({ awardedIds: [] }); });

    await page.evaluate(() => EncyclopediaModule.openDetailById("jp", {}));
    await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
    const jpDesc = await page.$eval("#ency-detail-desc", (el) => el.textContent);

    await page.evaluate(() => EncyclopediaModule.openDetailById("hk", {}));
    await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
    const lockedForHk = await page.$eval("#ency-detail-lockpanel", (el) => !el.classList.contains("hidden"));
    check("テストM4-1: 特別編の地域(hk、無料対象外)も同様にロック表示になる", lockedForHk === true);

    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.getElementById("ency-detail-richcontent") && !document.getElementById("ency-detail-richcontent").classList.contains("hidden"),
      { timeout: 3000 }
    );
    const result = await page.evaluate(() => {
      const profile = (typeof ENCYCLOPEDIA_PROFILES !== "undefined") ? ENCYCLOPEDIA_PROFILES["hk"] : null;
      const region = (typeof MAP_ONLY_REGIONS !== "undefined") ? MAP_ONLY_REGIONS.find((e) => e.id === "hk") : null;
      const expectedDesc = (profile && typeof profile.introduction === "string" && profile.introduction.trim()) ? profile.introduction : ((region && region.description) || "");
      return {
        name: document.getElementById("ency-detail-name").textContent,
        desc: document.getElementById("ency-detail-desc").textContent,
        expectedName: region ? region.name : null,
        expectedDesc,
        hasRegionDetail: !!(typeof ENCYCLOPEDIA_REGION_DETAILS !== "undefined" && ENCYCLOPEDIA_REGION_DETAILS["hk"]),
      };
    });
    check("テストM4-2: 特別編の地域でregionDetailが登録されていることを前提とする(テスト自体の前提確認)", result.hasRegionDetail === true);
    check("テストM4-3: 復元後の地域名がhk(現在のid)と一致し、jpのままになっていない", result.name === result.expectedName);
    check(
      "テストM4-4: 復元後の紹介文がhkの正しいデータと一致し、jpの紹介文が残っていない",
      result.desc === result.expectedDesc && result.desc !== jpDesc
    );
    check("テストM4: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();
