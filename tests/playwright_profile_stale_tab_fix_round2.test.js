// ==========================================================
// 販売前総合品質点検 第5段階(プロフィール・ランキング・セーブデータ)
// PR #203 独立検証で追加で実測された、同じ根本原因(固定保存先 STORAGE_PREFIX
// と、都度読み直す動的なアクティブIDの不一致)による関連2件の専用テスト。
//
// PROFILE-01A(必須): js/profile.js の refreshActiveProfileTrophyCache() は
//   「現在ライブなアクティブプロフィール」の登録簿エントリへ、このタブ
//   自身のトロフィー集計(=固定保存先から読む値)を書き込む設計のため、
//   古いタブ(stale)でこれが呼ばれると、無関係な別プロフィールの集計が
//   このタブ自身の実績で上書きされてしまっていた。
//
// PROFILE-01B(必須): js/app.js の国旗/首都クイズ開始(startQuiz(count))は、
//   js/findcountry.jsのstartQuiz()と異なりstaleチェックが無かったため、
//   削除済みプロフィールに固定された古いタブから新規クイズを開始すると、
//   削除済みのcommon_progressキーが復活していた。同じ書き込み経路を持つ
//   世界地図(自由探索)・世界図鑑の詳細閲覧についても、画面自体は閲覧
//   目的のため引き続き開けるが、個人データの書き込みだけを安全に省略
//   するよう修正した。
//
// 実行方法: node tests/playwright_profile_stale_tab_fix_round2.test.js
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

async function attachWatchers(page, errors, dialogs) {
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("dialog", (d) => { dialogs.push(d.message()); d.accept().catch(() => {}); });
}

async function registry(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("wfq_v1_profiles") || '{"profiles":[]}'));
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/index.html`;
  const browser = await chromium.launch();

  try {
    // ======================================================
    // シナリオ1(PROFILE-01A): 古いタブでの表示操作が、別プロフィールの
    //   トロフィー集計キャッシュを誤って上書きしないこと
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
      await a.fill("#profile-create-name-input", "検証G");
      await a.click('.profile-flag-grid-item[data-id="jp"]');
      await a.click("#profile-create-submit");
      await waitTop(a);
      // Aに1件トロフィーを直接付与し、A自身の実獲得数を1にしておく
      const firstTrophyId = await a.evaluate(() => TrophyModule.getAllDefinitions().find((d) => !TrophyModule.isDualSplitCardNumber(d.number)).id);
      await a.evaluate((id) => TrophyModule.awardIfNew(id), firstTrophyId);
      await a.click("#btn-profile-open");
      await a.waitForSelector("#screen-profile-myprofile.active");

      await b.goto(base);
      await waitTop(b);
      const createResult = await b.evaluate(() => ProfileModule.createProfile({ name: "検証H", flagId: "fr" }));
      check("セットアップ: 検証H(p2)の作成に成功する(Bの実獲得数は0のまま)", createResult.ok === true && createResult.profile.id === "p2");
      await b.reload();
      await waitTop(b);

      const staleState = await a.evaluate(() => Storage.isActiveProfileStale());
      check("PROFILE-01A: 他タブでの切替後、Aはstaleと検知される", staleState === true);

      const regBefore = await registry(b);
      const p1Before = regBefore.profiles.find((p) => p.id === "p1");
      const p2Before = regBefore.profiles.find((p) => p.id === "p2");

      // 古いタブAで「プロフィール切替」ボタンを押す(renderProfileSelectList
      // → refreshActiveProfileTrophyCache()が呼ばれる実際の導線)
      await a.click("#btn-myprofile-switch");
      await a.waitForSelector("#screen-profile-select.active");
      await a.waitForTimeout(300);

      const regAfter = await registry(b);
      const p1After = regAfter.profiles.find((p) => p.id === "p1");
      const p2After = regAfter.profiles.find((p) => p.id === "p2");
      check("PROFILE-01A必須: 古いタブでの表示操作後も、p2(検証H)の集計キャッシュが0のまま(Aの実績で上書きされない)", p2After.trophyEarnedCount === 0 && p2After.trophyEarnedCount === p2Before.trophyEarnedCount);
      check("PROFILE-01A必須: 古いタブでの表示操作後も、p1(検証G)自身の集計キャッシュも変化しない(stale中は一切書き込まない)", p1After.trophyEarnedCount === p1Before.trophyEarnedCount);

      // 対照: 非staleなB自身が、実際にトロフィーを獲得した後に同じ経路を
      // 通ると、正しく自分の実獲得数(2件)に更新されること
      const defs = await b.evaluate(() => TrophyModule.getAllDefinitions().filter((d) => !TrophyModule.isDualSplitCardNumber(d.number)).slice(0, 2).map((d) => d.id));
      await b.evaluate((ids) => ids.forEach((id) => TrophyModule.awardIfNew(id)), defs);
      await b.click("#btn-profile-open");
      await b.waitForSelector("#screen-profile-myprofile.active");
      await b.click("#btn-myprofile-switch");
      await b.waitForSelector("#screen-profile-select.active");
      await b.click("#btn-profile-manage-open");
      await b.waitForSelector("#screen-profile-manage.active");
      const p2SelfUpdated = await b.evaluate(() => ProfileModule.getActiveProfile().trophyEarnedCount);
      check("対照: 非staleな自分自身の操作では、集計キャッシュが正しく実獲得数(2)に更新される", p2SelfUpdated === 2);

      check("console/pageerrorが一切発生していない(シナリオ1)", errors.length === 0);
      await context.close();
    }

    // ======================================================
    // シナリオ2(PROFILE-01B): 削除済みプロフィールに固定された古いタブ
    //   から、新規の国旗クイズ開始・世界地図・世界図鑑の閲覧を行っても、
    //   削除済みの個人データキーが復活しないこと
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
      await a.fill("#profile-create-name-input", "検証I");
      await a.click('.profile-flag-grid-item[data-id="jp"]');
      await a.click("#profile-create-submit");
      await waitTop(a);

      await b.goto(base);
      await waitTop(b);
      await b.evaluate(() => ProfileModule.createProfile({ name: "検証J", flagId: "ca" }));
      await b.reload();
      await waitTop(b);

      const deleteResult = await b.evaluate(() => ProfileModule.deleteProfile("p1"));
      check("シナリオ2セットアップ: 非アクティブなp1(検証I)の削除に成功する", deleteResult.ok === true);
      const commonBefore = await b.evaluate(() => localStorage.getItem("wfq_v1_p1_common_progress"));
      const visitedBefore = await b.evaluate(() => localStorage.getItem("wfq_v1_p1_encyclopedia_visited"));
      check("シナリオ2セットアップ: 削除直後、p1のcommon_progress/encyclopedia_visitedキーは存在しない", commonBefore === null && visitedBefore === null);

      // ---- 必須: 削除済みの古いタブAで国旗クイズを新規開始 → 中止される ----
      await a.click("#btn-mode-flag");
      await a.waitForSelector("#screen-select.active");
      await a.click("#count-options .count-card");
      await a.waitForTimeout(300);
      const quizScreenActive = await a.evaluate(() => document.getElementById("screen-quiz").classList.contains("active"));
      check("PROFILE-01B必須: 削除済みプロフィールに固定された古いタブでの国旗クイズ開始は中止される", quizScreenActive === false);
      check("PROFILE-01B必須: 中止時に案内アラートが表示される", dialogsA.some((m) => m.includes("再読み込み")));
      const commonAfterQuizAttempt = await a.evaluate(() => localStorage.getItem("wfq_v1_p1_common_progress"));
      check("PROFILE-01B必須: クイズ開始を試みても、削除済みのcommon_progressキーが復活しない", commonAfterQuizAttempt === null);

      // ---- 必須: 同じ古いタブAで世界地図を開く → 画面は開けるが個人データは書き込まれない ----
      await a.evaluate(() => { showScreen("screen-top"); });
      await waitTop(a);
      await a.click("#btn-mode-map");
      await a.waitForSelector("#screen-map.active");
      await a.waitForTimeout(300);
      const mapScreenActive = await a.evaluate(() => document.getElementById("screen-map").classList.contains("active"));
      check("PROFILE-01B: 削除済みプロフィールの古いタブでも、世界地図の閲覧自体は中断されない", mapScreenActive === true);
      const commonAfterMap = await a.evaluate(() => localStorage.getItem("wfq_v1_p1_common_progress"));
      check("PROFILE-01B必須: 世界地図を開いても、削除済みのcommon_progressキーが復活しない", commonAfterMap === null);

      // ---- 必須: 同じ古いタブAで世界図鑑の詳細を開く → 画面は開けるが個人データは書き込まれない ----
      // (再読み込み案内バナーが画面上部に重なっており、通常のクリックは
      // もちろんforce:trueでも実際のクリック先がバナー側になってしまう
      // ため、本筋と無関係なこの表示上の重なりは要素自身のclick()を直接
      // 呼ぶことで回避する。ボタン自体の本来のイベントハンドラは実行される)
      await a.evaluate(() => document.getElementById("btn-map-back").click());
      await waitTop(a);
      await a.evaluate(() => document.getElementById("btn-mode-encyclopedia").click());
      await a.waitForSelector("#screen-encyclopedia-list.active");
      await a.evaluate(() => EncyclopediaModule.openDetailById("jp"));
      await a.waitForSelector("#screen-encyclopedia-detail.active");
      await a.waitForTimeout(300);
      const visitedAfterEncy = await a.evaluate(() => localStorage.getItem("wfq_v1_p1_encyclopedia_visited"));
      check("PROFILE-01B必須: 世界図鑑の詳細を開いても、削除済みのencyclopedia_visitedキーが復活しない", visitedAfterEncy === null);

      // ---- 対照: 非staleなB自身では、国旗クイズ・世界地図・世界図鑑の
      //      いずれも従来どおり正常に動作し、個人データが正しく記録される ----
      await b.click("#btn-mode-flag");
      await b.waitForSelector("#screen-select.active");
      await b.click("#count-options .count-card");
      await b.waitForSelector("#screen-quiz.active");
      check("対照: 非staleなタブでは国旗クイズが正常に開始される", true);
      await b.evaluate(() => { showScreen("screen-top"); });
      await waitTop(b);

      await b.click("#btn-mode-map");
      await b.waitForSelector("#screen-map.active");
      await b.waitForTimeout(300);
      const commonAfterMapControl = await b.evaluate(() => { try { return JSON.parse(localStorage.getItem("wfq_v1_p2_common_progress")); } catch (e) { return null; } });
      check("対照: 非staleなタブでは世界地図を開くと正しくcommon_progress(usedMap)が記録される", !!commonAfterMapControl && commonAfterMapControl.usedMap === true);
      await b.click("#btn-map-back");
      await waitTop(b);

      await b.click("#btn-mode-encyclopedia");
      await b.waitForSelector("#screen-encyclopedia-list.active");
      await b.evaluate(() => EncyclopediaModule.openDetailById("jp"));
      // 非staleな実在プロフィールでの初回訪問のため、閲覧記録に伴い図鑑
      // トロフィーが正規に新規獲得され、詳細画面から獲得演出画面へ自動的に
      // 切り替わることがある(こちらは今回の修正と無関係な既存の正常動作)。
      // ここではどちらの画面になっても構わないので両方を許容する
      await b.waitForSelector("#screen-encyclopedia-detail.active, #screen-trophy-award.active");
      await b.waitForTimeout(300);
      const visitedAfterEncyControl = await b.evaluate(() => localStorage.getItem("wfq_v1_p2_encyclopedia_visited"));
      check("対照: 非staleなタブでは世界図鑑の詳細を開くと正しくencyclopedia_visitedが記録される", visitedAfterEncyControl !== null);

      const registryAfterAll = await b.evaluate(() => JSON.parse(localStorage.getItem("wfq_v1_profiles")));
      check("PROFILE-01B: 一連の操作後も、削除済みのp1がレジストリに復活しない", !registryAfterAll.profiles.some((p) => p.id === "p1"));

      check("console/pageerrorが一切発生していない(シナリオ2)", errors.length === 0);
      await context.close();
    }

    console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  } finally {
    await browser.close();
    server.close();
  }

  process.exit(fail > 0 ? 1 : 0);
})();
