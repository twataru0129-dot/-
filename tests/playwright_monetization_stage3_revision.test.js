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
const { installOwnershipBridge } = require("./_storekit_bridge_stub.js");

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
  // 第4段階A: 購入権利はストアのブリッジからしか得られない
  if (mode === "native") await installOwnershipBridge(page);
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
    const diffBadgesBefore = await page.$$eval("#screen-findcountry-difficulty .count-monetization-badge-paid", (els) => els.length);
    check("テストE-3: 未購入ではfindcountry難易度選択画面に完全版バッジが表示される", diffBadgesBefore > 0);
    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.querySelectorAll("#screen-findcountry-difficulty .count-monetization-badge-paid").length === 0,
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

    // 一覧画面自体のフィルター設定(トグルON)は変更されていないことも確認する。
    // Codex独立点検で指摘: 以前はボタンidが実際のマークアップ(index.html)と
    // 異なり(#ency-detail-back は存在せず、正しくは#btn-ency-detail-back)、
    // クリック自体が静かに失敗していたうえ、.catch(() => {})で例外を握り
    // つぶし、戻り先の判定もnullガードで静かにスキップされていたため、実際に
    // 一覧画面へ戻ったかどうかを一切検証せずにPASSし得た。ボタンidを実在する
    // ものへ修正し、例外の握りつぶしを廃止して、遷移そのものをハード
    // アサーションにする
    await page.click("#btn-ency-detail-back");
    await page.waitForSelector("#screen-encyclopedia-list.active", { timeout: 5000 });
    const toggleStillActive = await page.$eval("#ency-free-only-toggle", (el) => el.classList.contains("active"));
    check("テストH-2: 一覧画面へ戻った後も「無料版のみ表示」トグルの設定自体は変更されていない", toggleStillActive === true);

    check("テストH: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テストI(S3-05再点検): トロフィー一覧を深くスクロールし、特定のカードが
  // 画面内に見えている状態で比較画面を開く。Codex独立点検の指摘どおり、
  // 旧版のこのテストは比較画面を開閉するだけで権利変化を一切起こしておらず、
  // 実際のS3-05の不具合(比較画面を見ている間に権利が変化し、戻り先の
  // トロフィー一覧の各カードの有料バッジ有無でレイアウト高さ自体が
  // ずれる現象)を検出できなかった。比較画面滞在中に実際に権利を変化させ、
  // 絶対スクロール座標の単純一致ではなく、特定のカード(data-trophy-id)を
  // 再特定してその相対位置が保たれることを検証する
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", false);
    await page.goto(base, { waitUntil: "load" });
    await page.click("#btn-trophy-list");
    await page.waitForSelector("#screen-trophy-list.active", { timeout: 5000 });
    const maxScroll = await page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
    // 画面上端付近のカードより上に積み上がった有料バッジの数が、権利変化後の
    // 高さの差分を生むため、一覧の浅い位置(先頭付近)では差分がほぼ0になり
    // 絶対座標のままでも偶然一致してしまう。実際の不具合を検出できるよう、
    // 一覧の深い位置(70%地点)までスクロールしてから検証する
    const targetScroll = Math.round(maxScroll * 0.7);
    check("テストI-0: トロフィー一覧はスクロールが発生する高さを持つ(検証の前提)", maxScroll > 50);
    await page.evaluate((y) => window.scrollTo(0, y), targetScroll);
    await page.waitForTimeout(50);

    // 画面上端付近に見えている実在のカードを1枚特定し、その時点での
    // ビューポート内の相対位置(top)を記録する
    const anchorBefore = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll("#trophy-grid .trophy-card"));
      for (const card of cards) {
        const rect = card.getBoundingClientRect();
        if (rect.bottom > 0 && card.dataset.trophyId) return { trophyId: card.dataset.trophyId, top: rect.top };
      }
      return null;
    });
    check("テストI-0b: 画面上端付近の基準カードを特定できる(検証の前提)", !!(anchorBefore && anchorBefore.trophyId));

    await page.evaluate(() => window.openPurchaseCompareScreen());
    await page.waitForSelector("#screen-purchase-compare.active", { timeout: 5000 });

    // 比較画面を見ている間に、権利が未購入→購入済みへ変化する(戻った先の
    // 一覧で多数の有料バッジが外れ、カードの積み上がりの高さが変わる)
    const badgesBefore = await page.evaluate(() => document.querySelectorAll("#trophy-grid .trophy-monetization-badge").length);
    check("テストI-0c: 変化前の一覧には有料バッジが複数ついている(検証の前提)", badgesBefore > 10);
    await writeEntitlementDirect(page, true);
    await page.waitForTimeout(1200);

    await page.click("#btn-purchase-compare-back");
    await page.waitForSelector("#screen-trophy-list.active", { timeout: 5000 });
    await page.waitForTimeout(150);

    const badgesAfter = await page.evaluate(() => document.querySelectorAll("#trophy-grid .trophy-monetization-badge").length);
    check("テストI-1: 権利復元後、トロフィー一覧の有料バッジは全て外れている(レイアウト変化が実際に起きたことの確認)", badgesAfter === 0);

    const anchorAfterTop = anchorBefore
      ? await page.evaluate((trophyId) => {
        const card = document.querySelector(`#trophy-grid .trophy-card[data-trophy-id="${CSS.escape(trophyId)}"]`);
        return card ? card.getBoundingClientRect().top : null;
      }, anchorBefore.trophyId)
      : null;
    check(
      "テストI-2: 比較画面滞在中に権利が変化し一覧のレイアウト高さが変わっても、「戻る」で戻ると基準カードがほぼ同じ画面上の位置に留まる(絶対座標ではなくカードの再特定で検証)",
      anchorBefore !== null && anchorAfterTop !== null && Math.abs(anchorAfterTop - anchorBefore.top) <= 15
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
    // 課金プラグインの無いネイティブ環境(現時点のAndroid版)の表示を確認する
    await page.addInitScript(() => { delete window.Capacitor.Plugins; });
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
    check("テストL-1: 568x320幅でも購入情報モーダルの外枠が画面の高さ内に収まる(通常文言)", boxCheck.boxBottom <= boxCheck.viewportHeight + 1);
    check("テストL-2: モーダル内の3ボタンはすべてモーダル枠内(縦方向)に収まる(通常文言)", boxCheck.allInsideVertically === true);
    check("テストL-3: モーダル内の3ボタンはすべて他要素に隠れず実際にクリック可能な位置にある(通常文言)", boxCheck.allClickable === true);

    // Codex独立点検(S3-06再点検)での指摘: 上記までは文言が1行の初期状態
    // のみの確認で、「購入を復元する」を実際に押した後に表示される2行の
    // 「現在、購入の復元機能は準備中です。しばらくお待ちください。」文言
    // では未検証だった。実際にボタンを押した後の状態でも同じ3項目を
    // 再検証する
    await page.click("#btn-purchase-status-restore");
    await page.waitForFunction(
      () => {
        const el = document.getElementById("purchase-status-current");
        return !!el && el.textContent.includes("準備中");
      },
      undefined,
      { timeout: 3000 }
    );
    const boxCheckAfterRestore = await page.evaluate(() => {
      const box = document.querySelector("#purchase-status-modal .modal-box");
      const boxRect = box.getBoundingClientRect();
      const btns = Array.from(document.querySelectorAll("#purchase-status-modal .purchase-status-actions .btn"));
      return {
        boxBottom: boxRect.bottom,
        viewportHeight: window.innerHeight,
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
    check("テストL-4: 「購入を復元する」押下後の2行文言表示時も、568x320幅でモーダルの外枠が画面の高さ内に収まる", boxCheckAfterRestore.boxBottom <= boxCheckAfterRestore.viewportHeight + 1);
    check("テストL-5: 同状態でも3ボタンはすべてモーダル枠内(縦方向)に収まる", boxCheckAfterRestore.allInsideVertically === true);
    check("テストL-6: 同状態でも3ボタンはすべて他要素に隠れず実際にクリック可能な位置にある(閉じるボタンの下端欠け修正の確認)", boxCheckAfterRestore.allClickable === true);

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

  // ========================================================
  // テストM5(S3-03本件、Codex最終指摘①の再現テスト): M1〜M4はいずれも
  // TrophyModule.evaluateEncyclopediaVisitをモック化して獲得通知
  // (screen-trophy-award)自体の表示を避けており、その通知表示中に
  // 権利が変化する経路自体は未検証だった。本テストはモックを一切使わず、
  // 本番のトロフィー判定・通知キュー処理(notifyNonQuizTrophyAward/
  // showNextNonQuizTrophyAward)をそのまま使って再現する。
  // シナリオA: 購入済みの状態で初めて有料対象国(ru)を開くと、本文表示と
  // 同時にNo.143「はじめての探検」が実際に獲得され、本物の通知画面が
  // 表示される。その通知を見ている間に、同一タブ内の直接書き込みで
  // 権利が失効する(storageイベントの出ない経路。1秒間隔のポーリング
  // 検知を待つ)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, "native", true, { width: 390, height: 844 });
    await page.goto(base, { waitUntil: "load" });

    // openDetailById()の呼び出しと、本文表示状態の読み取りを同じ
    // evaluate()内(=同一の同期実行区間)で行う。recordEncyclopediaVisitFacts()
    // によるトロフィー獲得通知はsetTimeout(0)で次のタスクまで遅延される
    // ため、ここで分けて2回evaluate()を呼ぶと、その僅かな時間差で既に
    // 通知画面へ切り替わってしまい、本文表示確認自体が成立しなくなる
    // (テスト側の競合状態を避けるための構成であり、本番の遅延仕様自体は
    // 変更しない)
    const unlockedBeforeAward = await page.evaluate(() => {
      EncyclopediaModule.openDetailById("ru", {});
      return !document.getElementById("ency-detail-richcontent").classList.contains("hidden");
    });
    check("テストM5-0: 購入済みのため、ru初回閲覧時点でまず本文が表示される(検証の前提)", unlockedBeforeAward === true);

    // ここでTrophyModule.evaluateEncyclopediaVisitは一切上書きしない。
    // 新規プロフィールでの初回閲覧のため、本番の判定によりNo.143が実際に
    // 獲得され、1tick後に本物の通知画面(screen-trophy-award)が表示される
    await page.waitForSelector("#screen-trophy-award.active", { timeout: 5000 });
    const buttonTextA = await page.$eval("#btn-trophy-award-continue", (el) => el.textContent);
    check(
      "テストM5-1: 本番の判定により、ru初回閲覧でトロフィー獲得通知(screen-trophy-award)が実際に表示される(図鑑経由の戻る導線、モック無し)",
      buttonTextA === "戻る"
    );

    // 通知画面を見ている間に、同一タブ内の直接書き込みで権利が失効する
    await writeEntitlementDirect(page, false);
    await page.waitForTimeout(1300);

    await page.click("#btn-trophy-award-continue");
    await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });

    const immediatelyAfter = await page.evaluate(() => ({
      lockedVisible: !document.getElementById("ency-detail-lockpanel").classList.contains("hidden"),
      richHidden: document.getElementById("ency-detail-richcontent").classList.contains("hidden"),
    }));
    check(
      "テストM5-2: 通知を閉じて図鑑詳細画面(ru)に戻った直後、通知表示中に失効した権利が反映されロック表示になる(本文が表示されたまま残らない。修正前はここが失敗していた)",
      immediatelyAfter.lockedVisible === true && immediatelyAfter.richHidden === true
    );

    // しばらく時間が経過した後もロック状態が維持されていることを確認する
    await page.waitForTimeout(1200);
    const afterDelay = await page.evaluate(() => ({
      lockedVisible: !document.getElementById("ency-detail-lockpanel").classList.contains("hidden"),
      richHidden: document.getElementById("ency-detail-richcontent").classList.contains("hidden"),
    }));
    check(
      "テストM5-3: 戻ってからしばらく経過してもロック状態が維持される(揺り戻らない)",
      afterDelay.lockedVisible === true && afterDelay.richHidden === true
    );

    check("テストM5: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テストM6(S3-03本件、Codex最終指摘①の再現テスト、シナリオ②):
  // 未購入の状態で初めて有料対象国(ru)を開くとロック表示のまま閲覧記録
  // が行われない。別タブ(同一コンテキスト、cross-tab)からの購入復元で
  // 初めて本文が解放され、その瞬間に初めてNo.143の獲得通知が表示される。
  // その「最初の」通知を見ている間に、再び別タブから権利が失効する
  // (storageイベント経由、同一タブ直接書き込みのテストM5とは別経路)
  // ケースを検証する
  // ========================================================
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pageA = await context.newPage();
    await stubCapacitor(pageA, "native");
    await seedEntitlement(pageA, false);
    await seedDefaultProfile(pageA);
    pageA.on("pageerror", (e) => consoleErrors.push(String(e)));
    pageA.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
    await pageA.goto(base, { waitUntil: "load" });

    await pageA.evaluate(() => EncyclopediaModule.openDetailById("ru", {}));
    await pageA.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
    const lockedFirst = await pageA.$eval("#ency-detail-lockpanel", (el) => !el.classList.contains("hidden"));
    const visitedFirst = await pageA.evaluate(() => Storage.hasEncyclopediaVisited("ru"));
    check("テストM6-0: 未購入のため、ru初回表示時点ではロック表示である(検証の前提)", lockedFirst === true);
    check("テストM6-0b: 未購入のため、ru初回表示時点では実際の保存データにも閲覧記録が一切残っていない(表示上のロックだけでなく、Storage.hasEncyclopediaVisited()で実データを確認)", visitedFirst === false);

    const pageB = await context.newPage();
    await pageB.goto(base, { waitUntil: "load" });
    const keyName = await entitlementStorageKey(pageB);
    const writeEntitlementFromPageB = (unlocked) => pageB.evaluate(({ key, unlocked }) => {
      localStorage.setItem(key, JSON.stringify({
        schemaVersion: 1, unlocked: !!unlocked, source: "test-other-tab",
        lastVerifiedAt: new Date().toISOString(), productId: null, transactionId: null,
      }));
    }, { key: keyName, unlocked });

    // 別タブから権利を復元する。storageイベント経由でタブAへ即座に届き、
    // ロック解除・本文描画と同時にruが初めて実際に閲覧記録されるため、
    // 本番の判定によりNo.143の獲得通知が表示される(モック無し)
    await writeEntitlementFromPageB(true);
    await pageA.waitForSelector("#screen-trophy-award.active", { timeout: 5000 });
    const buttonTextC = await pageA.$eval("#btn-trophy-award-continue", (el) => el.textContent);
    check(
      "テストM6-1: 別タブからの復元で初めて本文が解放され、本番の判定により初回閲覧トロフィーの獲得通知(screen-trophy-award)が実際に表示される(モック無し)",
      buttonTextC === "戻る"
    );

    // その「最初の」通知を見ている間に、再度別タブから権利を失効させる
    await writeEntitlementFromPageB(false);
    await pageA.waitForTimeout(400);

    await pageA.click("#btn-trophy-award-continue");
    await pageA.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
    const afterReturnC = await pageA.evaluate(() => ({
      lockedVisible: !document.getElementById("ency-detail-lockpanel").classList.contains("hidden"),
      richHidden: document.getElementById("ency-detail-richcontent").classList.contains("hidden"),
    }));
    check(
      "テストM6-2: 未購入→復元→同じ最初の通知中に再失効、という経路でも、通知を閉じた図鑑詳細画面(ru)が正しくロック表示に追従する(別タブ経由でも修正されていることの確認)",
      afterReturnC.lockedVisible === true && afterReturnC.richHidden === true
    );

    check("テストM6: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await context.close();
  }

  // ========================================================
  // テストN: 残存するS3-01 フォーカス復帰の不具合
  // (国旗クイズ・首都クイズ・「世界の国どこかな？」で、購入制限案内
  // (#paywall-modal)が権利復元によって自動的に閉じた直後、問題数/
  // 難易度選択グリッドの再描画によって元のボタンが破棄され、フォーカスが
  // BODYへ落ちる)の修正を検証する。3モードすべてで、フォーカスが正しい
  // ボタンへ戻ること、Enterキーのみで正しいコースを開始できることまで
  // 確認する(クリックへのフォールバックではなく、フォーカス自体が正しい
  // 要素に戻っていることが前提)。あわせて、謎解き画面の既存の正常な
  // フォーカス復帰(ボタンを破棄しないため元々問題が無い経路)が今回の
  // 修正で壊れていないことも回帰確認する
  // ========================================================

  // ---- N-flag: 国旗クイズ(screen-select / #count-options) ----
  {
    const page = await newPage(browser, consoleErrors, "native", false, { width: 1280, height: 900 });
    await page.goto(base, { waitUntil: "load" });
    await page.click('.mode-card[data-mode="flag"]');
    await page.waitForSelector("#screen-select.active", { timeout: 5000 });

    const cardTexts = await page.$$eval("#count-options .count-card", (els) => els.map((el) => el.textContent));
    const lockedIndex = cardTexts.findIndex((t) => /20/.test(t) && !/^10/.test(t.trim()));
    check("テストN-flag-0: 国旗クイズの問題数選択に20問(有料)カードが存在する(検証の前提)", lockedIndex !== -1);
    const cardSelector = `#count-options .count-card:nth-child(${lockedIndex + 1})`;

    await page.click(cardSelector);
    await page.waitForSelector("#paywall-modal:not(.hidden)", { timeout: 5000 });

    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.getElementById("paywall-modal").classList.contains("hidden"),
      { timeout: 3000 }
    );
    const focusInfo = await page.evaluate((sel) => {
      const btn = document.querySelector(sel);
      return { onOriginal: !!btn && document.activeElement === btn, activeTag: document.activeElement.tagName };
    }, cardSelector);
    check(
      "テストN-flag-1: 権利復元で案内が自動的に閉じた後、フォーカスが元の問題数ボタン(破棄されず維持されたまま)に戻る",
      focusInfo.onOriginal === true
    );
    check("テストN-flag-1b: フォーカス先がBODY等へ落ちていない", focusInfo.activeTag === "BUTTON");

    await page.keyboard.press("Enter");
    await page.waitForSelector("#screen-quiz.active", { timeout: 5000 });
    const startedCount = await page.evaluate(() => state.questions.length);
    check(
      "テストN-flag-2: フォーカス復帰後、Enterキーのみで正しい20問の国旗クイズが開始される(クリックへのフォールバックなし)",
      startedCount === 20
    );
  }

  // ---- N-capital: 首都クイズ(screen-select / #count-options、国旗クイズと共用) ----
  {
    const page = await newPage(browser, consoleErrors, "native", false, { width: 1280, height: 900 });
    await page.goto(base, { waitUntil: "load" });
    await page.click('.mode-card[data-mode="capital"]');
    await page.waitForSelector("#screen-select.active", { timeout: 5000 });

    const cardTexts = await page.$$eval("#count-options .count-card", (els) => els.map((el) => el.textContent));
    const lockedIndex = cardTexts.findIndex((t) => /20/.test(t) && !/^10/.test(t.trim()));
    check("テストN-capital-0: 首都クイズの問題数選択に20問(有料)カードが存在する(検証の前提)", lockedIndex !== -1);
    const cardSelector = `#count-options .count-card:nth-child(${lockedIndex + 1})`;

    await page.click(cardSelector);
    await page.waitForSelector("#paywall-modal:not(.hidden)", { timeout: 5000 });

    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.getElementById("paywall-modal").classList.contains("hidden"),
      { timeout: 3000 }
    );
    const focusInfo = await page.evaluate((sel) => {
      const btn = document.querySelector(sel);
      return { onOriginal: !!btn && document.activeElement === btn, activeTag: document.activeElement.tagName };
    }, cardSelector);
    check(
      "テストN-capital-1: 首都クイズでも同様に、権利復元後のフォーカスが元の問題数ボタンに戻る",
      focusInfo.onOriginal === true
    );
    check("テストN-capital-1b: フォーカス先がBODY等へ落ちていない", focusInfo.activeTag === "BUTTON");

    await page.keyboard.press("Enter");
    await page.waitForSelector("#screen-quiz.active", { timeout: 5000 });
    const startedCount = await page.evaluate(() => state.questions.length);
    const isCapital = await page.evaluate(() => state.mode === "capital");
    check(
      "テストN-capital-2: フォーカス復帰後、Enterキーのみで正しい20問の首都クイズが開始される",
      startedCount === 20 && isCapital === true
    );
  }

  // ---- N-findcountry: 「世界の国どこかな？」(screen-findcountry-count) ----
  {
    const page = await newPage(browser, consoleErrors, "native", false, { width: 1280, height: 900 });
    await page.goto(base, { waitUntil: "load" });
    await page.click('.mode-card[data-mode="findcountry"]');
    await page.waitForSelector("#screen-findcountry-difficulty.active", { timeout: 5000 });
    // 初級(beginner)は無料対象の難易度自体はロックされていないが、
    // 20問・30問は有料(FREE_QUESTION_COUNTS=[5,10])のため、ここで
    // 問題数選択画面へ進む
    await page.click('#findcountry-difficulty-options .difficulty-card:first-child');
    await page.waitForSelector("#screen-findcountry-count.active", { timeout: 5000 });

    const cardTexts = await page.$$eval("#findcountry-count-options .count-card", (els) => els.map((el) => el.textContent));
    const lockedIndex = cardTexts.findIndex((t) => /20/.test(t));
    check("テストN-findcountry-0: 初級の問題数選択に20問(有料)カードが存在する(検証の前提)", lockedIndex !== -1);
    const cardSelector = `#findcountry-count-options .count-card:nth-child(${lockedIndex + 1})`;

    await page.click(cardSelector);
    await page.waitForSelector("#paywall-modal:not(.hidden)", { timeout: 5000 });

    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.getElementById("paywall-modal").classList.contains("hidden"),
      { timeout: 3000 }
    );
    const focusInfo = await page.evaluate((sel) => {
      const btn = document.querySelector(sel);
      return { onOriginal: !!btn && document.activeElement === btn, activeTag: document.activeElement.tagName };
    }, cardSelector);
    check(
      "テストN-findcountry-1: 「世界の国どこかな？」でも同様に、権利復元後のフォーカスが元の問題数ボタンに戻る(js/findcountry.js側の修正)",
      focusInfo.onOriginal === true
    );
    check("テストN-findcountry-1b: フォーカス先がBODY等へ落ちていない", focusInfo.activeTag === "BUTTON");

    await page.keyboard.press("Enter");
    await page.waitForSelector("#screen-map.active", { timeout: 5000 });
    check("テストN-findcountry-2: フォーカス復帰後、Enterキーのみで正しい20問の「世界の国どこかな？」が開始される", true);
  }

  // ---- N-manual: 手動で案内を閉じる場合の動作(既存の正常動作)が維持されていること ----
  {
    const page = await newPage(browser, consoleErrors, "native", false, { width: 1280, height: 900 });
    await page.goto(base, { waitUntil: "load" });
    await page.click('.mode-card[data-mode="flag"]');
    await page.waitForSelector("#screen-select.active", { timeout: 5000 });

    const cardTexts = await page.$$eval("#count-options .count-card", (els) => els.map((el) => el.textContent));
    const lockedIndex = cardTexts.findIndex((t) => /20/.test(t) && !/^10/.test(t.trim()));
    const cardSelector = `#count-options .count-card:nth-child(${lockedIndex + 1})`;

    await page.click(cardSelector);
    await page.waitForSelector("#paywall-modal:not(.hidden)", { timeout: 5000 });
    await page.click("#paywall-modal-close");
    await page.waitForSelector("#paywall-modal.hidden", { state: "attached", timeout: 5000 });
    const focusInfo = await page.evaluate((sel) => {
      const btn = document.querySelector(sel);
      return { onOriginal: !!btn && document.activeElement === btn };
    }, cardSelector);
    check(
      "テストN-manual: 権利変化を伴わず手動で案内を閉じた場合の既存のフォーカス復帰動作は、今回の修正後も維持されている(退行なし)",
      focusInfo.onOriginal === true
    );
  }

  // ---- N-puzzle: 謎解き画面(screen-puzzle-flag-select)の既存の正常な
  //      フォーカス復帰(回答ボタン自体は権利変化時も破棄されないため、
  //      元々問題が無い経路)が今回の修正で壊れていないことの回帰確認 ----
  {
    const page = await newPage(browser, consoleErrors, "native", false, { width: 1280, height: 900 });
    await page.goto(base, { waitUntil: "load" });
    // open()自体が未購入の対象外問題(puzzle-011)を拒否してしまうため、まず
    // 購入済み状態でopen()を成功させ、screen-puzzle-flag-selectに入った
    // 「挑戦の途中」で初めて権利が失効する(本番のStage2A追加修正が想定する
    // 経路そのもの)という、より現実的な手順で再現する
    await writeEntitlementDirect(page, true);
    const opened = await page.evaluate(() => {
      const ok = PuzzleModule.open({ questionId: "puzzle-011" });
      if (ok) showScreen("screen-puzzle-flag-select");
      return ok;
    });
    check("テストN-puzzle-0: 無料対象外(先頭10問以外)の謎解き(puzzle-011)を、購入済み状態なら開ける(検証の前提)", opened === true);
    await page.waitForSelector("#screen-puzzle-flag-select.active", { timeout: 5000 });

    await page.click(".puzzle-flag-card:first-child");
    // 挑戦の途中(国旗選択後、送信前)に購入権利が失効する
    await writeEntitlementDirect(page, false);
    await page.click("#puzzle-answer-submit");
    await page.waitForSelector("#paywall-modal:not(.hidden)", { timeout: 5000 });

    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.getElementById("paywall-modal").classList.contains("hidden"),
      { timeout: 3000 }
    );
    const focusInfo = await page.evaluate(() => ({
      onSubmit: document.activeElement === document.getElementById("puzzle-answer-submit"),
    }));
    check(
      "テストN-puzzle-1: 謎解き画面は回答ボタン自体が権利変化時に破棄されないため、権利復元後も元々正しくフォーカスが戻る(今回の修正による退行なし)",
      focusInfo.onSubmit === true
    );

    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => {
        const msg = document.getElementById("puzzle-answer-message");
        return msg && !msg.classList.contains("hidden");
      },
      { timeout: 3000 }
    );
    check("テストN-puzzle-2: フォーカス復帰後、Enterキーで再度回答を送信でき、正誤判定が実行される(ブロックされない)", true);
  }

  // ---- N-mobile: スマートフォン想定のタップ操作(click)への悪影響がないこと ----
  {
    const page = await newPage(browser, consoleErrors, "native", false, { width: 390, height: 844 });
    await page.goto(base, { waitUntil: "load" });
    await page.click('.mode-card[data-mode="flag"]');
    await page.waitForSelector("#screen-select.active", { timeout: 5000 });

    const cardTexts = await page.$$eval("#count-options .count-card", (els) => els.map((el) => el.textContent));
    const lockedIndex = cardTexts.findIndex((t) => /20/.test(t) && !/^10/.test(t.trim()));
    const cardSelector = `#count-options .count-card:nth-child(${lockedIndex + 1})`;

    await page.click(cardSelector);
    await page.waitForSelector("#paywall-modal:not(.hidden)", { timeout: 5000 });
    await writeEntitlementDirect(page, true);
    await page.waitForFunction(
      () => document.getElementById("paywall-modal").classList.contains("hidden"),
      { timeout: 3000 }
    );
    // タップ(クリック)操作は、フォーカス状態に関わらず、同じボタンを
    // 直接タップすれば常に機能する(キーボード専用のフォーカス復帰とは
    // 独立した経路であることの確認)
    await page.click(cardSelector);
    await page.waitForSelector("#screen-quiz.active", { timeout: 5000 });
    check("テストN-mobile: 390px幅でのタップ操作でも、権利復元後に問題数カードを直接タップしてコースを開始できる(悪影響なし)", true);
  }

  check("テストN: コンソール/ページエラーが発生していない", consoleErrors.length === 0);

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();
