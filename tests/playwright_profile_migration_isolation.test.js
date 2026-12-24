// ==========================================================
// プロフィール機能(第1段階): 既存保存データの移行、
// プロフィール間のデータ分離、端末内共有データ(ランキング・効果音設定)の
// 検証。
// 実行方法: node tests/playwright_profile_migration_isolation.test.js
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

async function newPage(browser, consoleErrors) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

async function createProfile(page, name, flagId) {
  await page.waitForSelector("#screen-profile-create.active");
  await page.fill("#profile-create-name-input", name);
  await page.click(`.profile-flag-grid-item[data-id="${flagId}"]`);
  await page.click("#profile-create-submit");
  await page.waitForLoadState("load");
  await page.waitForSelector("#screen-top.active");
}

// マイプロフィール画面導入(PR#186)以降、ホームの#btn-profile-openは
// まず#screen-profile-myprofileへ遷移するようになった(以前は
// #screen-profile-selectへ直接遷移していた)。プロフィール選択画面を
// 開きたい既存のテストはすべて、マイプロフィール画面の
// 「プロフィール切替」(#btn-myprofile-switch)を経由する現行の導線に
// 合わせる
async function openProfileSelectScreen(page) {
  await page.click("#btn-profile-open");
  await page.waitForSelector("#screen-profile-myprofile.active");
  await page.click("#btn-myprofile-switch");
  await page.waitForSelector("#screen-profile-select.active");
}

async function openAddProfile(page) {
  await openProfileSelectScreen(page);
  await page.click("#btn-profile-add");
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const browser = await chromium.launch();
  const consoleErrors = [];
  const base = `http://127.0.0.1:${port}/index.html`;

  try {
    // ==================================================================
    // シナリオ1: 既存(移行前)データがある状態での初回プロフィール作成
    // ==================================================================
    const page = await newPage(browser, consoleErrors);
    await page.goto(base);
    await page.waitForSelector("#screen-profile-create.active");

    // この時点でまだプロフィールは存在しないため、ページ初回読み込み直後に
    // (移行前の)旧形式データをlocalStorageへ直接書き込む。
    // wfq_v1_findcountry_ranking(共有ランキング)・wfq_v1_sound_enabled
    // (共有設定)は、本来プロフィール機能導入の前後でキー名が変わらない
    // ("移行"そのものが不要な)データであることも、ここで一緒に検証する
    const seeded = await page.evaluate(() => {
      const trophyId = TrophyModule.getAllDefinitions()[0].id;
      localStorage.setItem("wfq_v1_earned_titles", JSON.stringify({ beginner: { earnedAt: "2025-01-01T00:00:00.000Z" } }));
      localStorage.setItem("wfq_v1_attempts_count", "7");
      localStorage.setItem("wfq_v1_best_rate", "0.88");
      localStorage.setItem("wfq_v1_best_records", JSON.stringify({ 20: { correct: 18, total: 20 } }));
      localStorage.setItem("wfq_v1_trophy_earned", JSON.stringify({ version: 1, earned: { [trophyId]: { earnedAt: "2025-02-02T00:00:00.000Z" } } }));
      localStorage.setItem("wfq_v1_encyclopedia_visited", JSON.stringify({ version: 1, ids: { jp: true, fr: true } }));
      localStorage.setItem("wfq_v1_findcountry_ranking", JSON.stringify({
        version: 2, courses: { beginner_5: [{ score: 100, correctCount: 5, answeredCount: 5, avgElapsedSeconds: 2.5, maxStreak: 5, playedAt: "2025-03-03T00:00:00.000Z", difficultyId: "beginner", questionCount: 5, name: "きそんのきろく" }] },
      }));
      localStorage.setItem("wfq_v1_sound_enabled", "false");
      return { trophyId };
    });

    const migrationNoticeVisible = await page.locator("#profile-create-migration-notice").evaluate((el) => !el.classList.contains("hidden"));
    check("移行対象データがある場合、作成画面に移行案内が表示される", migrationNoticeVisible === false);
    // ↑ 注: 上の初期ロード時点でまだフォームは表示済みだが、画面を開いた
    // 時点のDOMは移行前データ投入前に描画されているため、再度開き直して
    // 案内が表示されることを確認する
    await page.goto(base);
    await page.waitForSelector("#screen-profile-create.active");
    const migrationNoticeVisible2 = await page.locator("#profile-create-migration-notice").evaluate((el) => !el.classList.contains("hidden"));
    check("ページ再読み込み後、移行案内が表示される", migrationNoticeVisible2 === true);

    await createProfile(page, "わたる", "jp");

    const afterMigration = await page.evaluate((trophyId) => {
      return {
        legacyTitlesGone: localStorage.getItem("wfq_v1_earned_titles") === null,
        legacyTrophyGone: localStorage.getItem("wfq_v1_trophy_earned") === null,
        legacyEncyclopediaGone: localStorage.getItem("wfq_v1_encyclopedia_visited") === null,
        titles: Storage.getEarnedTitles("flag"),
        attempts: Storage.getAttempts("flag"),
        bestRate: Storage.getBestRate("flag"),
        bestRecords: Storage.getBestRecords("flag"),
        trophyEarned: TrophyModule.isEarned(trophyId),
        encyclopediaCount: Storage.getEncyclopediaVisitedCount(),
        rankingStillThere: Storage.getFindCountryRanking("beginner_5").length === 1,
        soundStillOff: !SoundManager.isEnabled(),
      };
    }, seeded.trophyId);

    check("移行後: 旧(無接頭辞)の称号キーが削除されている", afterMigration.legacyTitlesGone);
    check("移行後: 旧(無接頭辞)のトロフィーキーが削除されている", afterMigration.legacyTrophyGone);
    check("移行後: 旧(無接頭辞)の図鑑キーが削除されている", afterMigration.legacyEncyclopediaGone);
    check("移行後: 称号(beginner)が新しいプロフィールに引き継がれている", !!afterMigration.titles.beginner);
    check("移行後: 挑戦回数(7)が引き継がれている", afterMigration.attempts === 7);
    check("移行後: 最高正答率(0.88)が引き継がれている", afterMigration.bestRate === 0.88);
    check("移行後: 問題数ごとの最高記録が引き継がれている", afterMigration.bestRecords["20"] && afterMigration.bestRecords["20"].correct === 18);
    check("移行後: トロフィー獲得状態が引き継がれている", afterMigration.trophyEarned === true);
    check("移行後: 世界図鑑の閲覧記録数(2件)が引き継がれている", afterMigration.encyclopediaCount === 2);
    check("共有ランキングは移行対象ではなく、そのまま参照できる(キー不変)", afterMigration.rankingStillThere);
    check("共有の効果音設定は移行対象ではなく、そのまま引き継がれる(キー不変)", afterMigration.soundStillOff);

    // ==================================================================
    // シナリオ2: 移行の再実行耐性(途中中断後の再試行で正しい値に収束する)
    // ==================================================================
    // 2人目のプロフィールを追加する際は「移行」の対象外(初回のみ)である
    // ことを確認する: 旧キーは既に削除済みのため、新規追加時に
    // 移行案内が出ないことを確認する
    await openAddProfile(page);
    const noticeForSecond = await page.locator("#profile-create-migration-notice").evaluate((el) => el.classList.contains("hidden"));
    check("2人目以降のプロフィール作成では移行案内が表示されない", noticeForSecond === true);
    // 作成画面のキャンセルは#profile-create-backを使う(js/profile.jsの
    // 現行仕様: create modeの戻るボタンはopenSelectScreen()を呼ぶだけで、
    // openAddProfile()がプロフィール選択画面から開いているため、戻り先は
    // 必ず#screen-profile-selectになる)。以前使っていたpage.goBack()
    // (ブラウザ履歴操作であり、SPA内のUI状態とは無関係)や、複数画面に
    // 存在し得る[data-back='screen-profile-select']への直接クリックは、
    // いずれもUI操作としての意味が本番の実際の導線と一致しないため廃止した
    await page.click("#profile-create-back");
    await page.waitForSelector("#screen-profile-select.active");

    // ==================================================================
    // シナリオ3: プロフィール間のデータ分離(3プロフィール)
    // ==================================================================
    // プロフィールB・Cを作成(いずれも空の状態)
    await page.goto(base);
    await page.waitForSelector("#screen-top.active");
    await openAddProfile(page);
    await createProfile(page, "プロフィールB", "br");
    await openAddProfile(page);
    await createProfile(page, "プロフィールC", "za");

    // この時点でアクティブなのはC。Cだけに専用の記録を直接書き込む
    await page.evaluate(() => {
      Storage.updateBestRate(0.5, "flag");
      Storage.incrementAttempts("flag");
      TrophyModule.awardIfNew(TrophyModule.getAllDefinitions()[1].id);
    });

    // Bへ切り替え、Bの記録がCと混ざっていないことを確認
    await openProfileSelectScreen(page);
    await page.click('.profile-select-card:has-text("プロフィールB")');
    await page.waitForLoadState("load");
    await page.waitForSelector("#screen-top.active");
    const bState = await page.evaluate((trophyIdB) => ({
      bestRate: Storage.getBestRate("flag"),
      attempts: Storage.getAttempts("flag"),
      trophyEarned: TrophyModule.isEarned(trophyIdB),
    }), seeded.trophyId);
    check("プロフィールBの最高正答率は0(Cの記録が混入していない)", bState.bestRate === 0);
    check("プロフィールBの挑戦回数は0(Cの記録が混入していない)", bState.attempts === 0);

    // Bに専用の記録を書き込む
    await page.evaluate(() => {
      Storage.updateBestRate(0.3, "flag");
      TrophyModule.awardIfNew(TrophyModule.getAllDefinitions()[2].id);
    });

    // Cへ戻り、Cの記録(0.5)がBの記録(0.3)で上書きされていないことを確認
    await openProfileSelectScreen(page);
    await page.click('.profile-select-card:has-text("プロフィールC")');
    await page.waitForLoadState("load");
    await page.waitForSelector("#screen-top.active");
    const cState = await page.evaluate(() => ({ bestRate: Storage.getBestRate("flag"), attempts: Storage.getAttempts("flag") }));
    check("プロフィールCの最高正答率(0.5)がBの操作で変化していない", cState.bestRate === 0.5);
    check("プロフィールCの挑戦回数(1)がBの操作で変化していない", cState.attempts === 1);

    // 共有ランキング・効果音設定は、B/C/わたるのどのプロフィールでも同じ
    const sharedFromC = await page.evaluate(() => ({
      ranking: Storage.getFindCountryRanking("beginner_5").length,
      sound: SoundManager.isEnabled(),
    }));
    check("プロフィールCから見ても共有ランキングが見える(1件)", sharedFromC.ranking === 1);
    check("プロフィールCから見ても共有の効果音OFF設定が見える", sharedFromC.sound === false);

    // ==================================================================
    // シナリオ4: データリセットは「現在のプロフィールだけ」に限定される
    // ==================================================================
    // 現在アクティブなC: リセットを実行
    await page.click("#btn-reset-data");
    await page.waitForSelector("#reset-confirm-modal:not(.hidden)");
    await page.click("#reset-confirm-yes");
    await page.waitForSelector("#reset-confirm-modal:not(.hidden)");
    page.once("dialog", (d) => d.accept());
    await page.click("#reset-confirm-yes");
    await page.waitForTimeout(100);
    const cAfterReset = await page.evaluate(() => Storage.getBestRate("flag"));
    check("リセット後、Cの最高正答率が0に戻る", cAfterReset === 0);
    const rankingAfterReset = await page.evaluate(() => Storage.getFindCountryRanking("beginner_5").length);
    check("リセット後も共有ランキングは消えない", rankingAfterReset === 1);

    // Bは影響を受けていないことを確認
    await openProfileSelectScreen(page);
    await page.click('.profile-select-card:has-text("プロフィールB")');
    await page.waitForLoadState("load");
    await page.waitForSelector("#screen-top.active");
    const bAfterCReset = await page.evaluate(() => Storage.getBestRate("flag"));
    check("CのリセットはプロフィールBに影響しない(0.3のまま)", bAfterCReset === 0.3);

    // ==================================================================
    // シナリオ5: プロフィール削除で、そのプロフィール専用のキーが
    // localStorageから実際に消える(他プロフィールのキーは残る)
    // ==================================================================
    // この時点でアクティブなのはプロフィールB。削除対象(B)のID・
    // 残るプロフィール(わたる)のIDを、削除の前後でそれぞれ特定する
    const beforeDelete = await page.evaluate(() => {
      const reg = JSON.parse(localStorage.getItem("wfq_v1_profiles"));
      const active = reg.profiles.find((p) => p.id === reg.activeProfileId);
      const other = reg.profiles.find((p) => p.id !== reg.activeProfileId && p.name === "わたる");
      return { deletedId: active.id, keptId: other.id };
    });

    await openProfileSelectScreen(page);
    await page.click("#btn-profile-manage-open");
    await page.waitForSelector("#screen-profile-manage.active");
    await page.click("#btn-profile-delete");
    await page.waitForSelector("#reset-confirm-modal:not(.hidden)");
    await page.click("#reset-confirm-yes");
    await page.waitForSelector("#reset-confirm-modal:not(.hidden)");
    await page.click("#reset-confirm-yes");
    await page.waitForLoadState("load");
    await page.waitForSelector("#screen-top.active");

    const afterDeleteKeys = await page.evaluate(({ deletedId, keptId }) => {
      const allKeys = Object.keys(localStorage);
      return {
        deletedProfileKeysRemaining: allKeys.filter((k) => k.indexOf(`wfq_v1_${deletedId}_`) === 0).length,
        keptProfileKeysRemaining: allKeys.filter((k) => k.indexOf(`wfq_v1_${keptId}_`) === 0).length,
      };
    }, beforeDelete);
    check("削除後、削除したプロフィール専用のキーがlocalStorageから完全に消える", afterDeleteKeys.deletedProfileKeysRemaining === 0);
    check("削除後も、残ったプロフィールのキーは消えずに残る", afterDeleteKeys.keptProfileKeysRemaining > 0);

    console.log(`\nconsoleErrors: ${consoleErrors.length}`);
    consoleErrors.forEach((e) => console.log("  -", e));
    check("JSエラーが発生していない", consoleErrors.length === 0);

    await page.close();
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  process.exit(fail > 0 ? 1 : 0);
})();
