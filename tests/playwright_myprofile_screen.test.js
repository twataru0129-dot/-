// ==========================================================
// マイプロフィール画面(第3段階: デザイン・基盤実装)の統合テスト。
// - ホーム画面からの導線(新設)・既存のプロフィール切り替え/管理導線が
//   引き続き機能すること
// - プレイヤー名・国旗・称号(titleTrophyId、未獲得idは安全に無視される)の表示
// - コレクターランク(420種類ベース、452枠とは異なる集計であること)の
//   各しきい値付近の挙動・ミシック(全種類達成)時の特別表示
// - お気に入りトロフィー3枠(未設定・部分設定・未獲得idの安全な無視)
// - 生涯プレイ記録6項目(実際のプレイによる集計、既存データ無しの初期表示)
// - プロフィールを切り替えると表示内容が正しく切り替わること(データ分離)
// - レスポンシブ(320〜1440px)で横はみ出しが無いこと
// - 既存のトロフィー420/452集計・プロフィール管理機能に影響が無いこと
// 実行方法: node tests/playwright_myprofile_screen.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };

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

// ホーム画面(screen-top)に到達するのを待つ。既存のトロフィー獲得通知
// システム(PR #132)により、累計獲得数のしきい値(#396〜402等)をまたいだ
// 直後にホーム画面へ到達すると、保留中の通知が自動的に表示されることが
// ある(意図された既存の正しい挙動)。このテストでは通知の中身自体を
// 検証対象にしていないため、表示されていれば閉じてから本来の検証に進む
async function waitForHomeReady(page) {
  for (let i = 0; i < 5; i++) {
    const award = await page.$(".screen.active#screen-trophy-award");
    if (award) {
      await page.click("#btn-trophy-award-continue");
      await page.waitForTimeout(150);
      continue;
    }
    const top = await page.$(".screen.active#screen-top");
    if (top) return;
    await page.waitForTimeout(100);
  }
  await page.waitForSelector("#screen-top.active", { timeout: 5000 });
}

// 各テストブロックを完全に独立させるため、毎回新しいブラウザコンテキスト
// (=新しいlocalStorage)でページを作る。プロフィール切り替え時のデータ
// 分離(テスト6)など、同一端末内での継続を検証したいテストだけは、
// そのテストの中で明示的に同じcontext/pageを使い回す
async function newPageWithProfiles(browser, profiles, activeId) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  // addInitScriptは、このページで発生する以降のすべてのナビゲーション
  // (switchProfile()が呼ぶwindow.location.reload()を含む)の直前に毎回
  // 実行される。既にレジストリが存在する場合は上書きしない(既存の
  // tests/_profile_test_helper.jsのseedDefaultProfile()と同じガード)ことで、
  // プロフィール切り替え後の再読み込みで元のデータに戻ってしまわないようにする
  await page.addInitScript((data) => {
    if (localStorage.getItem("wfq_v1_profiles")) return;
    localStorage.setItem("wfq_v1_profiles", JSON.stringify(data));
  }, { version: 1, nextSeq: profiles.length + 1, activeProfileId: activeId, profiles });
  page.on("pageerror", (e) => console.log("PAGE ERROR:", e));
  return page;
}

function baseProfile(overrides) {
  return Object.assign({
    id: "p1", name: "テスト", flagId: "jp", createdAt: new Date().toISOString(), schemaVersion: 1,
    nameFrameId: null, backgroundId: null, favoriteTrophyIds: null, titleTrophyId: null,
    trophyEarnedCount: 0, trophyTotalCount: 0,
  }, overrides || {});
}

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // テスト1: ホーム画面からの導線・既存機能(切り替え/管理)が維持されている
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    check("テスト1: ホームのプロフィールボタンからマイプロフィール画面が開く", true);

    await page.click("#screen-profile-myprofile .btn-back.profile-screen-back");
    await waitForHomeReady(page);
    check("テスト1: 戻るボタンでホーム画面に戻る", true);

    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.click("#btn-myprofile-switch");
    await page.waitForSelector("#screen-profile-select.active", { timeout: 5000 });
    check("テスト1: 「プロフィールを切り替える」で既存のプロフィール選択画面を開ける(既存機能が維持されている)", true);

    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active", { timeout: 5000 });
    check("テスト1: 「プロフィール編集」で既存のプロフィール管理画面を開ける", true);

    // プロフィールシェア機能(第1弾)の実装により、シェアボタンは有効化
    // されている(動作しないボタンを無効状態のまま放置しない、という
    // 元のテストの意図は、機能実装後は「有効かつ正しく動作する」ことの
    // 確認に引き継がれる。詳細な動作確認はplaywright_profile_share.
    // test.jsで行う)
    const shareDisabled = await page.evaluate(() => document.getElementById("btn-myprofile-share").disabled);
    check("テスト1: シェアボタンが有効化されている(プロフィールシェア機能実装済み)", shareDisabled === false);

    await page.close();
  }

  // ========================================================
  // テスト2: プレイヤー名・国旗・称号の表示(未設定/設定済み/未獲得idの安全な無視)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "とても長いプレイヤー名のテストです", titleTrophyId: null })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });

    const nameText = await page.textContent("#myprofile-name");
    check("テスト2: プレイヤー名が表示される", nameText === "とても長いプレイヤー名のテストです");
    const nameOverflow = await page.evaluate(() => {
      const el = document.getElementById("myprofile-name-frame");
      return el.scrollWidth - el.clientWidth;
    });
    check("テスト2: 長い名前でもカード外にはみ出さない(省略表示)", nameOverflow <= 1);

    const titleText = await page.textContent("#myprofile-title");
    check("テスト2: 称号未設定時は「称号未設定」と表示される", titleText.trim() === "称号未設定");

    // 未獲得・存在しないtrophyIdを称号に設定しても、安全に「称号未設定」のまま
    await page.evaluate(() => {
      const reg = JSON.parse(localStorage.getItem("wfq_v1_profiles"));
      reg.profiles[0].titleTrophyId = "trophy_9999_not_real";
      localStorage.setItem("wfq_v1_profiles", JSON.stringify(reg));
    });
    await page.evaluate(() => MyProfileModule.render());
    const titleTextAfterInvalid = await page.textContent("#myprofile-title");
    check("テスト2: 存在しない/未獲得のtitleTrophyIdは安全に無視され「称号未設定」のまま", titleTextAfterInvalid.trim() === "称号未設定");

    // 実際にトロフィーを1件獲得させ、称号に設定すると正式名称が表示される
    const titleName = await page.evaluate(() => {
      const def = TrophyModule.getDefinitionByNumber(2); // 国旗クイズ3問モード系、単一枠想定
      TrophyModule.awardIfNew(def.id);
      const reg = JSON.parse(localStorage.getItem("wfq_v1_profiles"));
      reg.profiles[0].titleTrophyId = def.id;
      localStorage.setItem("wfq_v1_profiles", JSON.stringify(reg));
      MyProfileModule.render();
      return def.name;
    });
    const titleTextAfterValid = await page.textContent("#myprofile-title");
    check("テスト2: 獲得済みトロフィーを称号に設定すると正式名称がそのまま表示される", titleTextAfterValid.trim() === titleName);

    await page.close();
  }

  // ========================================================
  // テスト3: コレクターランク(420種類ベース)の各段階・ミシック到達表示
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    const zero = await page.evaluate(() => TrophyModule.getCollectorRankInfo());
    check("テスト3: 獲得0件ではcurrentRankNameがnull(ランク未認定)", zero.currentRankName === null);
    // プロフィール・シェア関連トロフィー4種類(No.56〜59、いずれも分割型では
    // ない)の追加により、420種類基準の分母は424に、452ユニット基準は456になる
    check("テスト3: 獲得0件の分母は424(456ではない)", zero.totalCount === 424);
    check("テスト3: 獲得0件の次のランクは「駆け出し」、残り50個", zero.nextRankName === "駆け出し" && zero.remainingToNext === 50);

    // 50件獲得(駆け出し到達)。awardIfNew自体は獲得状況の保存だけで、
    // 累計獲得数8種類(#396〜402)自身の実際の判定・付与は、クイズ終了等の
    // 正式な経路(evaluateQuizFinish)が内部で呼ぶ共通トロフィー連鎖判定
    // (evaluateCommonTrophiesChain)でしか行われない。マイプロフィール画面の
    // ランク表示は実際の#396〜402の獲得状況(isEarned)を直接参照するため、
    // テストでも実際のプレイ終了経路を1回通して連鎖判定を発生させる
    const after50 = await page.evaluate(() => {
      const defs = TrophyModule.getAllDefinitions().filter((d) => d.confirmed && !TrophyModule.isDualSplitCardNumber(d.number));
      for (let i = 0; i < 50; i++) TrophyModule.awardIfNew(defs[i].id);
      // answerTimingsは空にし、この「連鎖判定を発生させるためだけの
      // ダミー呼び出し」自体が電光石火(#20、2秒以内正解)等の他のトロフィーを
      // 誤って新規獲得してしまわないようにする(after50.earnedCount===50の
      // 厳密な比較を保つため)
      TrophyModule.evaluateQuizFinish({ mode: "flag", total: 0, correct: 0, answerTimings: [] });
      return TrophyModule.getCollectorRankInfo();
    });
    // 50件を手動で獲得させた後、実際の連鎖判定(evaluateCommonTrophiesChain)が
    // 走ると、累計獲得数8種類のうち#395(累計10個)・#396(累計50個)自身も
    // この時点で実際に新規獲得される(いずれも420種類に含まれる正式な
    // トロフィーのため、表示用の獲得数にも正しく上乗せされる: 50+2=52件)。
    // これは意図した正しい動作であり、test用の期待値もそれに合わせる
    check("テスト3: 50件獲得で「駆け出し」に到達する", after50.currentRankName === "駆け出し" && after50.earnedCount === 52);
    check("テスト3: 50件獲得時点の次のランクは「シングル」、残り48個", after50.nextRankName === "シングル" && after50.remainingToNext === 48);

    await page.close();
  }

  // ミシック(全420種類達成)の特別表示は、参照型id(#101〜112)が
  // getEarned()の時点でStorage側の既存称号記録からしか合成されない都合上、
  // 実際に420件ぶん獲得させてテストするのが難しい。ここではマイプロフィール
  // 画面側の描画ロジック(MyProfileModule.renderCollectorRank相当)だけを、
  // TrophyModule.getCollectorRankInfo()の戻り値を差し替えて検証する
  // (TrophyModule本体の判定・しきい値ロジックは変更せず、呼び出し元の
  // 表示側が「全種類達成」の戻り値を正しく扱えるかどうかのテスト)
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.evaluate(() => {
      TrophyModule.getCollectorRankInfo = () => ({
        earnedCount: 424, totalCount: 424, currentRankName: "ミシック", currentRankTrophyNumber: 402,
        nextRankName: null, remainingToNext: 0, isMaxRank: true,
      });
      MyProfileModule.render();
    });
    const rankLabel = await page.textContent("#myprofile-rank-label");
    check("テスト3: ミシック到達時はcurrentRankNameが「ミシック」として表示される", rankLabel.trim() === "ミシック");
    const remainingText = await page.textContent("#myprofile-rank-remaining");
    check("テスト3: ミシック到達時は残り個数ではなくランク到達メッセージが表示される", remainingText.includes("ミシックランクに到達"));
    const nextHidden = await page.evaluate(() => document.getElementById("myprofile-rank-next-wrap").classList.contains("hidden"));
    check("テスト3: ミシック到達時は「次のランク」欄が表示されない", nextHidden === true);

    await page.close();
  }

  // 最終確認で発見・修正した回帰防止用テスト: 国旗クイズのみに偏って
  // プレイし、国旗・首都分割カードの「国旗側」だけを多数獲得した場合でも、
  // マイプロフィール画面のコレクターランク表示(420種類基準)が、実際の
  // ランクトロフィー(#396〜402、452ユニット基準で判定される既存仕様)の
  // 獲得状況と食い違わないことを確認する。分割カードを片面だけ獲得する
  // 偏ったプレイは、452ユニット基準では加算されるが420種類基準では
  // 加算されないため、ランク表示の判定根拠を誤って420種類基準の数値比較に
  // すると、「実際にはもう#396を獲得しているのに、マイプロフィール画面
  // ではまだ未到達と表示される」という不整合が発生する(修正前に実際に
  // 再現した)。この回帰を防ぐため、現在の実装(ランクバッジ自体は
  // isEarnedで#396〜402の実際の獲得状況を直接参照する)を固定化する
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    const result = await page.evaluate(() => {
      const defs = TrophyModule.getAllDefinitions().filter((d) => d.confirmed);
      const dualDefs = defs.filter((d) => TrophyModule.isDualSplitCardNumber(d.number));
      // 累計獲得数8種類(#395〜402)自身は、単独トロフィーの獲得プールから
      // 除外する(連鎖判定で自動的に獲得されるのを待つ対象のため)
      const singleDefs = defs.filter((d) => !TrophyModule.isDualSplitCardNumber(d.number) && !(d.number >= 395 && d.number <= 402));
      // 全デュアル分割カードの「国旗側」だけを獲得(国旗クイズ専念プレイヤー)
      dualDefs.forEach((d) => TrophyModule.awardIfNew(d.id, "flag"));
      // 単独トロフィーも20件獲得し、実際の累計獲得数(452ユニット基準)が
      // 確実に50を超える状態を作る(国旗側32ユニット+単独20ユニット=52)
      let singleCount = 0;
      for (const d of singleDefs) {
        if (singleCount >= 20) break;
        if (TrophyModule.awardIfNew(d.id)) singleCount += 1;
      }
      TrophyModule.evaluateQuizFinish({ mode: "flag", total: 0, correct: 0, answerTimings: [] });
      const earned = TrophyModule.getEarned();
      return {
        trophy396EarnedReally: !!earned["trophy_396"],
        rankInfo: TrophyModule.getCollectorRankInfo(),
      };
    });
    check("回帰防止: 国旗側のみ偏重プレイで実際に#396が獲得される(前提確認)", result.trophy396EarnedReally === true);
    check("回帰防止: #396が実際に獲得済みなら、マイプロフィールのランク表示も「駆け出し」を示す(420種類基準の数値だけで未到達と誤表示しない)", result.rankInfo.currentRankName === "駆け出し");

    await page.close();
  }

  // ========================================================
  // テスト4: お気に入りトロフィー3枠(未設定/部分設定/未獲得idの安全な無視)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });

    const emptyCount = await page.evaluate(() => document.querySelectorAll("#myprofile-favorites-grid .myprofile-favorite-slot").length);
    check("テスト4: favoriteTrophyIds未設定時、常に3枠表示される", emptyCount === 3);
    const emptySlots = await page.evaluate(() => document.querySelectorAll("#myprofile-favorites-grid .myprofile-favorite-slot.is-empty").length);
    check("テスト4: 未設定時は3枠すべてが空きスロットの見た目になる", emptySlots === 3);

    // 1件だけ獲得・設定 + 1件は未獲得のまま設定(安全に無視される)
    const favName = await page.evaluate(() => {
      const def = TrophyModule.getDefinitionByNumber(3);
      TrophyModule.awardIfNew(def.id);
      const reg = JSON.parse(localStorage.getItem("wfq_v1_profiles"));
      reg.profiles[0].favoriteTrophyIds = [def.id, "trophy_9999_not_real"];
      localStorage.setItem("wfq_v1_profiles", JSON.stringify(reg));
      MyProfileModule.render();
      return def.name;
    });
    const filledCount = await page.evaluate(() => document.querySelectorAll("#myprofile-favorites-grid .myprofile-favorite-slot:not(.is-empty)").length);
    check("テスト4: 獲得済みのidだけが実際のカードとして表示される(未獲得idは空き扱い)", filledCount === 1);
    const favNameShown = await page.evaluate(() => document.querySelector("#myprofile-favorites-grid .myprofile-favorite-slot:not(.is-empty) .myprofile-favorite-name").textContent);
    check("テスト4: お気に入りカードに正しいトロフィー名が表示される", favNameShown === favName);

    await page.close();
  }

  // ========================================================
  // テスト5: 生涯プレイ記録(実際のプレイによる集計)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    // 初期状態(プレイ記録なし)
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    const initialPlays = await page.textContent("#myprofile-stat-plays");
    const initialStartDate = await page.textContent("#myprofile-stat-startdate");
    check("テスト5: プレイ記録が無い初期状態では総プレイ回数が0", initialPlays.trim() === "0");
    check("テスト5: プレイ記録が無い初期状態ではプレイ開始日が「-」", initialStartDate.trim() === "-");

    // 実際に国旗クイズを1回プレイする
    await page.click("#screen-profile-myprofile .btn-back.profile-screen-back");
    await waitForHomeReady(page);
    await page.click("#btn-mode-flag");
    await page.waitForSelector("#screen-select.active", { timeout: 5000 });
    const countCards = await page.$$("#count-options .count-card");
    await countCards[0].click();
    await page.waitForSelector("#screen-quiz.active", { timeout: 5000 });
    for (let i = 0; i < 30; i++) {
      if (await page.$(".screen.active#screen-result")) break;
      const choices = await page.$$("#screen-quiz.active #choices-grid .choice-btn:not(:disabled)");
      if (choices.length === 0) { await page.waitForTimeout(100); continue; }
      await choices[0].click();
      await page.waitForTimeout(1700);
    }
    await page.waitForSelector("#screen-result.active", { timeout: 10000 });
    await page.click("#btn-result-top");
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });

    const playsAfter = await page.textContent("#myprofile-stat-plays");
    check("テスト5: 1プレイ後、総プレイ回数が1になる", playsAfter.trim() === "1");
    const startDateAfter = await page.textContent("#myprofile-stat-startdate");
    check("テスト5: 1プレイ後、プレイ開始日が「-」から実際の日付表示に変わる", startDateAfter.trim() !== "-" && /^\d{4}\.\d{2}\.\d{2}$/.test(startDateAfter.trim()));
    const daysPlayedAfter = await page.textContent("#myprofile-stat-daysplayed");
    check("テスト5: 1プレイ後、プレイ日数が1になる", daysPlayedAfter.trim() === "1");

    await page.close();
  }

  // ========================================================
  // テスト6: プロフィールを切り替えると表示内容が正しく切り替わる(データ分離)
  // ========================================================
  {
    const p1 = baseProfile({ id: "p1", name: "プレイヤー1", flagId: "jp" });
    const p2 = baseProfile({ id: "p2", name: "プレイヤー2", flagId: "us" });
    const page = await newPageWithProfiles(browser, [p1, p2], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      // コレクターランクの分母(420種類)は分割カードを両側達成して初めて
      // 1件と数えるため、ここでは確実に単一枠のトロフィーを1件だけ獲得させる
      const def = TrophyModule.getAllDefinitions().find((d) => d.confirmed && !TrophyModule.isDualSplitCardNumber(d.number));
      TrophyModule.awardIfNew(def.id);
    });
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    const p1Earned = await page.textContent("#myprofile-rank-earned");
    const p1Name = await page.textContent("#myprofile-name");
    check("テスト6: p1の名前が表示される", p1Name === "プレイヤー1");
    check("テスト6: p1は1件獲得済み", p1Earned.trim() === "1");

    // p2に切り替える(プロフィール選択画面→カードタップ)
    await page.click("#btn-myprofile-switch");
    await page.waitForSelector("#screen-profile-select.active", { timeout: 5000 });
    const cards = await page.$$(".profile-select-card");
    const p2Card = cards.find(async (c) => true); // 後段でテキスト判定
    let clicked = false;
    for (const c of cards) {
      const t = await c.textContent();
      if (t.includes("プレイヤー2")) {
        // ProfileModule.switchProfile()はSTORAGE_PREFIXを再評価するため、
        // 必ずwindow.location.reload()でページ全体を再読み込みする。
        // クリックと同時にナビゲーションの完了を待つ
        await Promise.all([page.waitForNavigation({ waitUntil: "load" }), c.click()]);
        clicked = true;
        break;
      }
    }
    check("テスト6: プロフィール選択画面でp2に切り替えられる", clicked);
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    const p2Name = await page.textContent("#myprofile-name");
    const p2Earned = await page.textContent("#myprofile-rank-earned");
    check("テスト6: p2に切り替えた後、名前がプレイヤー2に変わる", p2Name === "プレイヤー2");
    check("テスト6: p2はトロフィー未獲得のまま(p1の獲得状況が混在しない)", p2Earned.trim() === "0");

    await page.close();
  }

  // ========================================================
  // テスト7: レスポンシブ(横はみ出しの確認)
  // ========================================================
  for (const w of [320, 360, 375, 390, 430, 768, 1024, 1440]) {
    const page = await browser.newContext({ viewport: { width: w, height: 800 } }).then((c) => c.newPage());
    await page.addInitScript((data) => { localStorage.setItem("wfq_v1_profiles", JSON.stringify(data)); },
      { version: 1, nextSeq: 2, activeProfileId: "p1", profiles: [baseProfile({ name: "横幅確認用のとても長いプレイヤー名" })] });
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    check(`テスト7[${w}px]: 横方向のはみ出しが無い`, !overflow);
    await page.close();
  }

  // ========================================================
  // テスト8: 既存機能(420/452の既存集計、既存プロフィール管理)への影響確認
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const legacySummary = await page.evaluate(() => TrophyModule.getProgressSummary());
    // プロフィール・シェア関連トロフィー4種類の追加により452→456に変わるのは
    // 意図した仕様どおりの変化であり、「既存の集計方式自体」は変更していない
    check("テスト8: 既存のgetProgressSummary()の集計方式自体は変更されず、新規4種類を含めて456枠になっている", legacySummary.totalCount === 456);

    await page.evaluate(() => {
      const def = TrophyModule.getDefinitionByNumber(5);
      TrophyModule.awardIfNew(def.id);
    });
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active", { timeout: 5000 });
    const manageTrophyText = await page.textContent("#profile-manage-trophy-text");
    // プロフィール・シェア関連トロフィー4種類の追加により452→456に変わった
    check("テスト8: プロフィール管理画面の既存トロフィー表示(456枠基準)が壊れていない", manageTrophyText.includes("456"));

    await page.close();
  }

  await browser.close();
  server.close();

  console.log(`\nTotal: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
  process.exit(fail > 0 ? 1 : 0);
})();
