// ==========================================================
// 販売前総合品質点検 第5段階(プロフィール・ランキング・セーブデータ)の
// 2件の最小修正の専用テスト。
// 対象: js/storage.js, js/profile.js, js/app.js, js/findcountry.js
//
// PROFILE-01(必須): 他タブでのプロフィール切替後、古いタブ(STORAGE_PREFIX は
//   スクリプト読み込み時に固定)で確認ダイアログの文言・ランキング登録先
//   (常にレジストリを都度読み直す「動的」な値)と、実際に読み書きされる
//   個人データ(固定された保存先)が食い違ったまま、リセット・新規プレイ
//   開始などの破壊的操作/記録操作が実行されてしまっていた。
//   Storage.isActiveProfileStale()(このタブのSTORAGE_PREFIXが指す
//   プロフィールIDと、現在ライブなアクティブIDを比較)を新設し、
//   js/app.jsのリセット確認フロー(開始前・1段階目確認後・実行直前の3箇所)
//   と js/findcountry.jsのstartQuiz()(新規プレイ開始の唯一の入口)で
//   この食い違いを検知した場合、操作を中止して再読み込みを案内する。
//
// PROFILE-02(必須): js/trophy.jsのTROPHY_PENDING_NOTIFY_KEY
//   (STORAGE_PREFIX + "trophy_pending_notify")が、js/profile.jsの
//   PER_PROFILE_KEY_SUFFIXES(プロフィール削除時にそのプロフィール固有の
//   データとして削除する接尾辞の一覧)に含まれていなかったため、
//   プロフィール削除後もこのキーだけ残存していた。
//
// 実行方法: node tests/playwright_profile_stale_tab_fix.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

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

async function waitTop(page) {
  return page.waitForSelector("#screen-top.active", { timeout: 15000 });
}

async function snap(page) {
  return page.evaluate(() => ({
    prefix: STORAGE_PREFIX,
    ownLoadId: Storage.OWN_PROFILE_ID_AT_LOAD,
    stale: Storage.isActiveProfileStale(),
    active: ProfileModule.getActiveProfile() ? ProfileModule.getActiveProfile().id : null,
    p1Attempts: localStorage.getItem("wfq_v1_p1_attempts_count"),
    p2Attempts: localStorage.getItem("wfq_v1_p2_attempts_count"),
    p1Pending: localStorage.getItem("wfq_v1_p1_trophy_pending_notify"),
    ranking: Storage.getFindCountryRanking("beginner_5").map((r) => ({ profileId: r.profileId, score: r.score })),
    registryHasP1: JSON.parse(localStorage.getItem("wfq_v1_profiles") || '{"profiles":[]}').profiles.some((p) => p.id === "p1"),
  }));
}

async function attachWatchers(page, errors, dialogs) {
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("dialog", (d) => { dialogs.push(d.message()); d.accept().catch(() => {}); });
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/index.html`;
  const browser = await chromium.launch();

  try {
    // ======================================================
    // シナリオ1: 基本の2プロフィール環境での一連の検証
    //   A=p1(「検証A」、このタブは最後までp1固定のまま=古いタブ)
    //   B=p2(「検証B」、作成直後からアクティブ=常に自分自身で非stale)
    // ======================================================
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const errors = [];
      const dialogsA = [];
      const dialogsB = [];
      const a = await context.newPage();
      const b = await context.newPage();
      await attachWatchers(a, errors, dialogsA);
      await attachWatchers(b, errors, dialogsB);

      await a.goto(base);
      await a.waitForSelector("#screen-profile-create.active");
      await a.fill("#profile-create-name-input", "検証A");
      await a.click('.profile-flag-grid-item[data-id="jp"]');
      await a.click("#profile-create-submit");
      await waitTop(a);
      await a.evaluate(() => { localStorage.setItem(STORAGE_PREFIX + "attempts_count", "17"); });

      await b.goto(base);
      await waitTop(b);
      const createResult = await b.evaluate(() => ProfileModule.createProfile({ name: "検証B", flagId: "fr" }));
      check("セットアップ: 検証B(p2)の作成に成功する", createResult.ok === true && createResult.profile.id === "p2");
      await b.reload();
      await waitTop(b);
      await b.evaluate(() => {
        localStorage.setItem(STORAGE_PREFIX + "attempts_count", "29");
        [["p1", 1000], ["p2", 2000]].forEach(([id, score]) => {
          Storage.submitFindCountryRecord({
            difficultyId: "beginner", questionCount: 5, score, correctCount: 2, answeredCount: 5,
            avgElapsedSeconds: 4, maxStreak: 2, playedAt: "2026-01-01T00:00:00Z", profileId: id,
          });
        });
      });

      // ---- ここからA(p1に固定されたまま)は、ライブなアクティブ(p2)と食い違う ----
      const staleState = await a.evaluate(() => Storage.isActiveProfileStale());
      check("PROFILE-01: 他タブでの切替後、古いタブはStorage.isActiveProfileStale()でtrueを検知する", staleState === true);
      const nonStaleState = await b.evaluate(() => Storage.isActiveProfileStale());
      check("対照: 切替を行った(=自分自身がアクティブな)タブ自体はstaleと判定されない", nonStaleState === false);

      await a.waitForSelector(".profile-stale-tab-banner", { timeout: 5000 }).catch(() => {});
      const bannerVisible = await a.locator(".profile-stale-tab-banner").count();
      check("PROFILE-01: 既存の再読み込み案内バナーも引き続き表示される", bannerVisible > 0);

      const before = await snap(a);
      check("セットアップ確認: A(p1)の挑戦回数=17、B(p2)=29、ランキング2件が揃っている", before.p1Attempts === "17" && before.p2Attempts === "29" && before.ranking.length === 2);

      // ---- 必須シナリオ: 古いタブでリセットを実行 → 中止されるべき ----
      await a.click("#btn-reset-data");
      await a.waitForTimeout(300);
      const modalVisibleAfterStaleClick = await a.evaluate(() => !document.getElementById("reset-confirm-modal").classList.contains("hidden"));
      check("PROFILE-01必須: 古いタブでのリセットは確認ダイアログを開く前に中止される", modalVisibleAfterStaleClick === false);
      check("PROFILE-01必須: 古いタブでのリセット試行時に再読み込み案内アラートが表示される", dialogsA.some((m) => m.includes("再読み込み")));

      const afterStaleReset = await snap(a);
      check("PROFILE-01必須: 中止後もA(p1)の挑戦回数が17のまま保持される(消失しない)", afterStaleReset.p1Attempts === "17");
      check("PROFILE-01必須: 中止後もB(p2)の挑戦回数が29のまま保持される(無関係なプロフィールに影響しない)", afterStaleReset.p2Attempts === "29");
      check("PROFILE-01必須: 中止後もランキング2件がそのまま維持される", afterStaleReset.ranking.length === 2);

      // ---- 必須シナリオ: 古いタブで新しいプレイを開始 → 開始されないべき ----
      const dialogCountBeforeNewPlay = dialogsA.length;
      await a.click("#btn-mode-findcountry");
      await a.waitForSelector("#screen-findcountry-difficulty.active");
      await a.click("#findcountry-difficulty-options .difficulty-card:not(.locked)");
      await a.waitForSelector("#screen-findcountry-count.active");
      await a.click("#findcountry-count-options .count-card");
      await a.waitForTimeout(300);
      const screenAfterStaleStart = await a.evaluate(() => document.getElementById("screen-findcountry-count").classList.contains("active"));
      const mapActiveAfterStaleStart = await a.evaluate(() => document.getElementById("screen-map").classList.contains("active"));
      check("PROFILE-01必須: 古いタブでの新規プレイ開始は中止され、問題数選択画面に留まる", screenAfterStaleStart === true && mapActiveAfterStaleStart === false);
      check("PROFILE-01必須: 古いタブでの新規プレイ開始試行時にも案内アラートが表示される", dialogsA.length > dialogCountBeforeNewPlay);

      // ---- 対照: 非staleなB(自分自身がアクティブ)では、通常どおりリセットが実行される ----
      await b.click("#btn-reset-data");
      await b.waitForSelector("#reset-confirm-modal:not(.hidden)");
      await b.click("#reset-confirm-yes");
      await b.waitForFunction(() => document.getElementById("reset-confirm-yes").textContent === "はい");
      await b.click("#reset-confirm-yes");
      await b.waitForFunction(() => document.getElementById("reset-confirm-modal").classList.contains("hidden"));
      const afterControlReset = await snap(b);
      check("対照: 非staleなタブでのリセットは引き続き正常に実行される(B(p2)の挑戦回数が消える)", afterControlReset.p2Attempts === null);
      check("対照: 非staleなタブでのリセットは他プロフィール(p1)に影響しない", afterControlReset.p1Attempts === "17");
      check("対照: 非staleなタブでのリセットは自分のランキング記録だけ削除する(p1の記録だけ残る)", afterControlReset.ranking.length === 1 && afterControlReset.ranking[0].profileId === "p1");

      // ---- 対照: 非staleなB(自分自身がアクティブ)では、新規プレイが正常に開始できる ----
      await b.click("#btn-mode-findcountry");
      await b.waitForSelector("#screen-findcountry-difficulty.active");
      await b.click("#findcountry-difficulty-options .difficulty-card:not(.locked)");
      await b.waitForSelector("#screen-findcountry-count.active");
      await b.click("#findcountry-count-options .count-card");
      await b.waitForSelector("#screen-map.active");
      const mapModeActiveControl = await b.evaluate(() => document.getElementById("screen-map").classList.contains("findcountry-mode"));
      check("対照: 非staleなタブでは新規プレイ開始が正常に動作する(地図クイズ画面へ遷移する)", mapModeActiveControl === true);
      const ownerIdControl = await b.evaluate(() => FindCountryModule.getOwnerProfileIdForTest());
      check("対照: 非staleなタブで開始したプレイのownerProfileIdは自分自身(p2)と一致する", ownerIdControl === "p2");

      check("console/pageerrorが一切発生していない(シナリオ1)", errors.length === 0);
      await context.close();
    }

    // ======================================================
    // シナリオ2(PROFILE-01): 1段階目の確認ダイアログを表示している間に
    //   別タブでプロフィールが切り替わった場合、2段階目の確認を表示する
    //   前に中止されることを確認する
    // ======================================================
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const errors = [];
      const dialogsA = [];
      const dialogsB = [];
      const a = await context.newPage();
      const b = await context.newPage();
      await attachWatchers(a, errors, dialogsA);
      await attachWatchers(b, errors, dialogsB);

      await a.goto(base);
      await a.waitForSelector("#screen-profile-create.active");
      await a.fill("#profile-create-name-input", "検証C");
      await a.click('.profile-flag-grid-item[data-id="jp"]');
      await a.click("#profile-create-submit");
      await waitTop(a);
      await a.evaluate(() => { localStorage.setItem(STORAGE_PREFIX + "attempts_count", "11"); });

      // この時点ではプロフィールはp1のみ。Aはまだstaleではない
      const staleBeforeDialog = await a.evaluate(() => Storage.isActiveProfileStale());
      check("シナリオ2セットアップ: ダイアログを開く前のAはまだstaleではない", staleBeforeDialog === false);

      await a.click("#btn-reset-data");
      await a.waitForSelector("#reset-confirm-modal:not(.hidden)");
      const step1Text = await a.locator("#reset-confirm-text").textContent();
      check("シナリオ2: 1段階目の確認文には現在のプロフィール名(検証C)が表示される", step1Text.includes("検証C"));

      // ---- 1段階目のダイアログを開いたまま、別タブ(B)でp2を作成しアクティブにする ----
      await b.goto(base);
      await waitTop(b);
      const createResult2 = await b.evaluate(() => ProfileModule.createProfile({ name: "検証D", flagId: "ca" }));
      check("シナリオ2セットアップ: 検証D(p2)の作成に成功する", createResult2.ok === true);

      // 1段階目で「すべて削除する」を押す → 2段階目を表示する前に中止されるべき
      await a.click("#reset-confirm-yes");
      await a.waitForTimeout(300);
      const step2ModalVisible = await a.evaluate(() => !document.getElementById("reset-confirm-modal").classList.contains("hidden"));
      check("PROFILE-01必須: 確認ダイアログ表示中に他タブで切替が起きた場合、2段階目は表示されずに中止される", step2ModalVisible === false);
      check("PROFILE-01必須: 確認ダイアログ中の切替検知時にも案内アラートが表示される", dialogsA.some((m) => m.includes("再読み込み")));

      const afterMidDialog = await a.evaluate(() => localStorage.getItem(STORAGE_PREFIX + "attempts_count"));
      check("PROFILE-01必須: 確認ダイアログ中の切替検知により中止された後も、元の挑戦回数(11)が維持される", afterMidDialog === "11");

      check("console/pageerrorが一切発生していない(シナリオ2)", errors.length === 0);
      await context.close();
    }

    // ======================================================
    // シナリオ3(PROFILE-01「削除済みIDが復活しないこと」+ PROFILE-02):
    //   非アクティブなp1をBから削除した後、p1に固定されたAタブでの操作が
    //   引き続き中止され、p1がレジストリに復活しないこと。
    //   削除に伴いp1のtrophy_pending_notifyキーも一緒に削除されること。
    // ======================================================
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const errors = [];
      const dialogsA = [];
      const dialogsB = [];
      const a = await context.newPage();
      const b = await context.newPage();
      await attachWatchers(a, errors, dialogsA);
      await attachWatchers(b, errors, dialogsB);

      await a.goto(base);
      await a.waitForSelector("#screen-profile-create.active");
      await a.fill("#profile-create-name-input", "検証E");
      await a.click('.profile-flag-grid-item[data-id="jp"]');
      await a.click("#profile-create-submit");
      await waitTop(a);

      // 先にBでp2を作成してアクティブにしておく(p1が保留中の通知を積んだ
      // 直後に別のページが新規にp1としてロードされると、そのページ自身の
      // 初回読み込み時点の安全策(showScreen側)でp1の保留通知が即座に
      // 排出されてしまい、削除時点での残存確認ができなくなるため)
      await b.goto(base);
      await waitTop(b);
      const createResult3 = await b.evaluate(() => ProfileModule.createProfile({ name: "検証F", flagId: "br" }));
      check("シナリオ3セットアップ: 検証F(p2)の作成に成功する", createResult3.ok === true);
      await b.reload();
      await waitTop(b);

      // PROFILE-02検証用: p1に保留中のトロフィー通知を1件、本番APIで積んでおく
      await a.evaluate(() => { TrophyModule.queuePendingTrophyNotification(["trophy_159"]); });
      const pendingBefore = await a.evaluate(() => localStorage.getItem(STORAGE_PREFIX + "trophy_pending_notify"));
      check("PROFILE-02セットアップ: p1に保留中の通知キーが保存されている", pendingBefore === '["trophy_159"]');

      // p1は現在アクティブではない(p2がアクティブ)ため、削除してもBはreloadされない
      const deleteResult = await b.evaluate(() => ProfileModule.deleteProfile("p1"));
      check("シナリオ3: 非アクティブなp1の削除に成功する", deleteResult.ok === true && deleteResult.reloaded === false);

      const registryAfterDelete = await b.evaluate(() => JSON.parse(localStorage.getItem("wfq_v1_profiles")));
      check("シナリオ3: 削除後、レジストリにp1が存在しない", !registryAfterDelete.profiles.some((p) => p.id === "p1"));

      // PROFILE-02: 削除に伴い、p1のtrophy_pending_notifyキーも一緒に削除されているべき
      const pendingAfterDelete = await b.evaluate(() => localStorage.getItem("wfq_v1_p1_trophy_pending_notify"));
      check("PROFILE-02必須: プロフィール削除時に、そのプロフィールの保留中トロフィー通知キーも削除される", pendingAfterDelete === null);

      // Aはp1に固定されたまま。p1は既に削除されているので、引き続きstale(かつ復活不可)
      const staleAfterDelete = await a.evaluate(() => Storage.isActiveProfileStale());
      check("PROFILE-01: 自分自身が削除された後も、古いタブはstaleのままと検知する", staleAfterDelete === true);

      await a.click("#btn-reset-data");
      await a.waitForTimeout(300);
      const modalVisibleAfterDeleteAttempt = await a.evaluate(() => !document.getElementById("reset-confirm-modal").classList.contains("hidden"));
      check("PROFILE-01必須: 削除済みのプロフィールに固定された古いタブでのリセットも中止される", modalVisibleAfterDeleteAttempt === false);

      const registryAfterAttempt = await a.evaluate(() => JSON.parse(localStorage.getItem("wfq_v1_profiles")));
      check("PROFILE-01必須: 古いタブからの操作試行後も、削除済みのp1がレジストリに復活しない", !registryAfterAttempt.profiles.some((p) => p.id === "p1"));

      check("console/pageerrorが一切発生していない(シナリオ3)", errors.length === 0);
      await context.close();
    }

    console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  } finally {
    await browser.close();
    server.close();
  }

  process.exit(fail > 0 ? 1 : 0);
})();
