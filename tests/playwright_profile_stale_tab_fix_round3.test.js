// ==========================================================
// 販売前総合品質点検 第5段階(プロフィール・ランキング・セーブデータ)
// PR #203 第2回独立検証で実測された、同じ根本原因(操作対象のプロフィールid
// を動的に取得する一方、実績・設定の参照先はこのタブ自身の固定保存先のまま
// という不一致)による関連2件の専用テスト。
//
// PROFILE-01C(必須): js/profile.js の changeProfileTitle/changeProfileFavorite/
//   changeProfileNameFrame/changeProfileFlag/renameProfile は、いずれも
//   呼び出し元がProfileModule.getActiveProfile()(常に最新のレジストリを
//   動的に読み直す)で決めた保存先idへ、このタブ自身の固定保存先データを
//   使って検証した内容を保存していた。別タブでの切替後にこのタブで変更を
//   確定すると、「自分の実績で検証したのに、保存先は今ライブでアクティブな
//   別のプロフィール」という不一致により、未獲得の称号等を他人に誤って
//   保存してしまっていた。個別の入口ごとに同じ検証を繰り返すのではなく、
//   この5関数の冒頭でStorage.isActiveProfileStale()を確認する共通の安全策
//   として実装した。
//
// PROFILE-01D(必須): 開始済みの国旗/首都クイズが、別タブでのプロフィール
//   削除後に完了すると、削除済みの個人データ7キー(common_progress・
//   trophy_stats・earned_titles・best_records・attempts_count・best_rate・
//   trophy_earned)が再生成されていた。新規開始時のガード(PROFILE-01B)だけ
//   では、既に開始済みのプレイの完了処理までは防げないため、個人データの
//   書込み境界(js/storage.jsのsafeSet())で、このタブ自身の持ち主プロフィール
//   が既に削除されている場合は書き込みを拒否する共通の安全策を実装した
//   (切替えられただけでまだ存在する場合は、開始済みプレイの所有者は固定の
//   まま正常に保存する)。あわせて、safeSet()の成否を見ずに無条件で
//   「新規獲得/新しい記録」を返していたawardTitleIfNew/updateBestRecordも、
//   実際に保存できた場合だけそう返すよう修正した(保存できなかった場合に
//   誤って新規獲得・保存成功を通知しないため)。
//
// 実行方法: node tests/playwright_profile_stale_tab_fix_round3.test.js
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

async function clickById(page, id) {
  await page.evaluate((elId) => document.getElementById(elId).click(), id);
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/index.html`;
  const browser = await chromium.launch();

  try {
    // ======================================================
    // シナリオ1(PROFILE-01C): 古いタブでの称号確定が、未獲得の称号を
    //   他人(今ライブでアクティブな別プロフィール)に誤って保存しないこと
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
      await a.fill("#profile-create-name-input", "検証K");
      await a.click('.profile-flag-grid-item[data-id="jp"]');
      await a.click("#profile-create-submit");
      await waitTop(a);

      // Aにtrophy_159(非分割カード)を直接付与し、称号選択画面で実際に選択・
      // 「この称号を設定する」ボタンを押下可能な状態にしておく
      const seedOk = await a.evaluate(() => TrophyModule.awardIfNew("trophy_159"));
      check("シナリオ1セットアップ: Aにtrophy_159を付与できる", seedOk === true);
      await a.click("#btn-profile-open");
      await a.waitForSelector("#screen-profile-myprofile.active");
      await a.click("#btn-myprofile-title-edit");
      await a.waitForSelector("#screen-title-select.active");
      await a.locator(".title-select-row").first().click();
      const confirmEnabled = await a.evaluate(() => !document.getElementById("btn-title-select-confirm").disabled);
      check("シナリオ1セットアップ: 称号選択画面で確定ボタンが有効になる", confirmEnabled === true);

      await b.goto(base);
      await waitTop(b);
      const createResult = await b.evaluate(() => ProfileModule.createProfile({ name: "検証L", flagId: "fr" }));
      check("シナリオ1セットアップ: 検証L(p2)の作成に成功する(Bはtrophy_159未獲得)", createResult.ok === true && createResult.profile.id === "p2");
      await b.reload();
      await waitTop(b);

      const bBefore = await b.evaluate(() => ({
        title: ProfileModule.getActiveProfile().titleTrophyId,
        earned: TrophyModule.isEarnedAnySide("trophy_159"),
      }));
      check("シナリオ1セットアップ: BのtitleTrophyIdはnull、trophy_159は未獲得", bBefore.title === null && bBefore.earned === false);

      // 古いタブAで「この称号を設定する」を実クリック(バナーがA上部に重なる
      // ことがあるため、要素自身のclick()を直接呼んで確実にハンドラを実行する)
      await clickById(a, "btn-title-select-confirm");
      await a.waitForTimeout(300);

      const bAfter = await b.evaluate(() => ({
        title: ProfileModule.getActiveProfile().titleTrophyId,
        earned: TrophyModule.isEarnedAnySide("trophy_159"),
      }));
      check("PROFILE-01C必須: 古いタブでの確定後も、BのtitleTrophyIdはnullのまま(他人の未獲得称号として保存されない)", bAfter.title === null);
      check("PROFILE-01C必須: 古いタブでの確定後も、Bはtrophy_159を獲得しない", bAfter.earned === false);

      // 保存が拒否された結果、称号選択画面の表示自体がきちんと残っている
      // こと(フリーズ・無反応ではなく、エラーメッセージ表示後に一覧が
      // 再描画される既存の設計どおり動作すること)
      const screenStillTitleSelect = await a.evaluate(() => document.getElementById("screen-title-select").classList.contains("active"));
      check("PROFILE-01C: 保存拒否後も称号選択画面の表示が維持される(フリーズしない)", screenStillTitleSelect === true);

      // 対照: お気に入り・ネームフレーム・国旗・名前変更の4関数も、staleな
      // 間は同じ理由で保存を拒否すること(直接呼び出しで、個別の関数が
      // 問題なく通ってしまわないかを確認する)
      const staleOpsResult = await a.evaluate(() => {
        const id = ProfileModule.getActiveProfile().id; // 今ライブでアクティブなp2
        return {
          favorite: ProfileModule.changeProfileFavorite(id, 0, null),
          frame: ProfileModule.changeProfileNameFrame(id, null),
          flag: ProfileModule.changeProfileFlag(id, "jp"),
          rename: ProfileModule.renameProfile(id, "不正な上書き"),
        };
      });
      check("PROFILE-01C(同根): staleな間はchangeProfileFavoriteも拒否される", staleOpsResult.favorite.ok === false);
      check("PROFILE-01C(同根): staleな間はchangeProfileNameFrameも拒否される", staleOpsResult.frame.ok === false);
      check("PROFILE-01C(同根): staleな間はchangeProfileFlagも拒否される", staleOpsResult.flag.ok === false);
      check("PROFILE-01C(同根): staleな間はrenameProfileも拒否される(Bの名前が「不正な上書き」に書き換わらない)", staleOpsResult.rename.ok === false);
      const bNameAfter = await b.evaluate(() => ProfileModule.getActiveProfile().name);
      check("PROFILE-01C(同根): 拒否された結果、Bの名前は「検証L」のまま変化しない", bNameAfter === "検証L");

      // 対照: 非staleな自分自身(B)では、同じ4関数が正常に成功すること
      const nonStaleOpsResult = await b.evaluate(() => {
        const id = ProfileModule.getActiveProfile().id;
        return {
          favorite: ProfileModule.changeProfileFavorite(id, 0, null),
          frame: ProfileModule.changeProfileNameFrame(id, null),
          flag: ProfileModule.changeProfileFlag(id, "ca"),
          rename: ProfileModule.renameProfile(id, "検証L改"),
        };
      });
      check("対照: 非staleな自分自身ではchangeProfileFavoriteが成功する", nonStaleOpsResult.favorite.ok === true);
      check("対照: 非staleな自分自身ではchangeProfileNameFrameが成功する", nonStaleOpsResult.frame.ok === true);
      check("対照: 非staleな自分自身ではchangeProfileFlagが成功する", nonStaleOpsResult.flag.ok === true);
      check("対照: 非staleな自分自身ではrenameProfileが成功する", nonStaleOpsResult.rename.ok === true);

      check("console/pageerrorが一切発生していない(シナリオ1)", errors.length === 0);
      await context.close();
    }

    // ======================================================
    // シナリオ2(PROFILE-01D): 開始済みの国旗クイズの完了時に、別タブでの
    //   削除後なら削除済み個人データキーを再生成せず、切替えのみ(まだ存在)
    //   なら正常に保存すること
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
      await a.fill("#profile-create-name-input", "検証M");
      await a.click('.profile-flag-grid-item[data-id="jp"]');
      await a.click("#profile-create-submit");
      await waitTop(a);

      // Aで国旗10問クイズを開始(削除・切替の前。新規開始ガードはstaleで
      // ない間は働かないため正常に開始できる)
      await a.click("#btn-mode-flag");
      await a.waitForSelector("#screen-select.active");
      await a.click("#count-options .count-card");
      await a.waitForSelector("#screen-quiz.active");

      await b.goto(base);
      await waitTop(b);
      await b.evaluate(() => ProfileModule.createProfile({ name: "検証N", flagId: "ca" }));
      await b.reload();
      await waitTop(b);

      async function answerAllCorrectly(page) {
        const total = await page.evaluate(() => state.questions.length);
        for (let i = 0; i < total; i += 1) {
          await page.waitForFunction(
            (idx) => state.currentQuestionIndex === idx && !state.answered
              && document.querySelector("#choices-grid .choice-btn")
              && !document.querySelector("#choices-grid .choice-btn").disabled,
            i,
            { timeout: 12000 }
          );
          await page.evaluate(() => {
            document.querySelector('#choices-grid .choice-btn[data-id="' + state.questions[state.currentQuestionIndex].id + '"]').click();
          });
        }
        await page.waitForSelector("#screen-result.active", { timeout: 15000 });
        return page.evaluate(() => state.lastResult);
      }

      // ---- 削除済みの場合: 個人データキーが再生成されず、誤った新規獲得/
      //      保存成功の表示も出ないこと ----
      const deleteResult = await b.evaluate(() => ProfileModule.deleteProfile("p1"));
      check("シナリオ2セットアップ: 非アクティブなp1(検証M)の削除に成功する", deleteResult.ok === true);
      const keysBefore = await b.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("wfq_v1_p1_")));
      check("シナリオ2セットアップ: 削除直後、p1の個人データキーは1件も存在しない", keysBefore.length === 0);

      const resultDeleted = await answerAllCorrectly(a);
      check("PROFILE-01D必須: 削除済みプロフィールでの完了後も、10問正解の結果画面自体は表示される(強制終了しない)", resultDeleted.correct === 10 && resultDeleted.total === 10);

      const keysAfterDeleted = await b.evaluate(() => {
        const names = [
          "common_progress", "trophy_stats", "earned_titles", "best_records",
          "attempts_count", "best_rate", "trophy_earned",
        ];
        const out = {};
        names.forEach((n) => { out[n] = localStorage.getItem("wfq_v1_p1_" + n); });
        return out;
      });
      Object.keys(keysAfterDeleted).forEach((name) => {
        check(`PROFILE-01D必須: 削除済みプロフィールの個人データキー wfq_v1_p1_${name} が再生成されない`, keysAfterDeleted[name] === null);
      });
      check("PROFILE-01D必須: 削除済みプロフィールでの完了では、誤った新規称号(isNewTitle)を通知しない", resultDeleted.isNewTitle === false);
      check("PROFILE-01D必須: 削除済みプロフィールでの完了では、誤った最高記録(best)を通知しない", resultDeleted.best === null || resultDeleted.best === undefined);
      check("PROFILE-01D必須: 削除済みプロフィールでの完了では、誤ったトロフィー新規獲得(newTrophyIds)を通知しない", Array.isArray(resultDeleted.newTrophyIds) && resultDeleted.newTrophyIds.length === 0);

      const registryAfter = await b.evaluate(() => JSON.parse(localStorage.getItem("wfq_v1_profiles")));
      check("PROFILE-01D: 一連の操作後も、削除済みのp1がレジストリに復活しない", !registryAfter.profiles.some((p) => p.id === "p1"));

      // ---- 対照: 切替えのみ(まだ存在)の場合は、開始済みプレイの所有者は
      //      固定のまま正常に保存されること ----
      // (p2が既に存在するため、再読込しても強制作成画面は出ない。新しい
      // プロフィールはBと同じ方法(直接呼び出し)で作成し、作成直後に
      // アクティブになったところをAが再読込で引き継ぐ)
      const newProfileResult = await a.evaluate(() => ProfileModule.createProfile({ name: "検証O", flagId: "jp" }));
      check("対照セットアップ: 新しいプロフィール(検証O)の作成に成功する", newProfileResult.ok === true);
      await a.reload();
      await waitTop(a);
      const aOwnId = await a.evaluate(() => Storage.OWN_PROFILE_ID_AT_LOAD);
      check("対照セットアップ: 再読込後、Aの保存先が新しいプロフィール自身のidになっている", aOwnId === newProfileResult.profile.id);
      await a.click("#btn-mode-flag");
      await a.waitForSelector("#screen-select.active");
      await a.click("#count-options .count-card");
      await a.waitForSelector("#screen-quiz.active");

      // Bから、A自身のプロフィール(aOwnId)以外の既存プロフィール(p2、B自身)
      // へ切替える(=aOwnId自体は削除しない)ことで、Aをstaleにしつつ
      // aOwnIdの存在は維持したまま「切替えのみ」の状態を作る
      const switchResult = await b.evaluate(() => ProfileModule.switchProfile("p2"));
      check("対照セットアップ: Bのタブから別の既存プロフィールへ切替えのみ行える(aOwnIdは削除しない)", switchResult.ok === true);
      const aStaleNow = await a.evaluate(() => Storage.isActiveProfileStale());
      check("対照セットアップ: 切替えにより、Aはstaleと検知される", aStaleNow === true);
      const existsStill = await a.evaluate((id) => !!ProfileModule.getProfileById(id), aOwnId);
      check("対照セットアップ: 切替後もaOwnId(検証O)はレジストリに存在し続ける", existsStill === true);

      const resultSwitchedOnly = await answerAllCorrectly(a);
      check("対照: 切替えのみ(まだ存在)の場合は、10問正解の完了が正常に処理される", resultSwitchedOnly.correct === 10 && resultSwitchedOnly.total === 10);
      check("対照: 切替えのみ(まだ存在)の場合は、新規称号(beginner)が正しく通知される", resultSwitchedOnly.isNewTitle === true);
      check("対照: 切替えのみ(まだ存在)の場合は、最高記録が正しく保存される", !!resultSwitchedOnly.best && resultSwitchedOnly.best.correct === 10);
      const commonProgressAfterSwitchedOnly = await a.evaluate((id) => {
        try { return JSON.parse(localStorage.getItem("wfq_v1_" + id + "_common_progress")); } catch (e) { return null; }
      }, aOwnId);
      check("対照: 切替えのみ(まだ存在)の場合は、common_progressが自分自身(p3)のキーへ正常に保存される", !!commonProgressAfterSwitchedOnly && commonProgressAfterSwitchedOnly.playCompletedCount.flag === 1);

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
