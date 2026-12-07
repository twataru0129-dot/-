// ==========================================================
// プロフィール・シェア関連トロフィー4種類(表示No.56〜59、内部番号
// 426〜429)の追加機能の統合テスト。
// - No.56「自分だけの証」: 初めて有効な称号を設定したときに獲得。
//   解除しても既に獲得したトロフィー自体は失われないこと
// - No.57「栄光のショーケース」: 獲得済みの異なるトロフィーをお気に入り
//   3個すべてに設定したときに獲得。重複ID・未獲得ID混入時は誤獲得しない
// - No.58「世界への名刺」: プロフィールシェアの共有成功・画像保存成功で
//   獲得。プレビューのみ・キャンセル(AbortError)では獲得しない
// - No.59「栄光の瞬間」: ゲーム結果/ランキングシェアの共有成功・画像
//   保存成功で獲得。No.58とは相互に無関係(クロスファイアしない)
// - 既存トロフィー420種類の定義(ID・表示番号・名称・条件・カテゴリー等)
//   には一切手を加えていないこと(別途ベースライン比較で検証済み)
// - 新規4種類追加後も、既存の連鎖判定・救済付与・94%/95%・全制覇
//   (アカシック・レコード)が、コード変更なしで動的に正しい値
//   (424種類/456ユニット、90%=411、95%=434、全制覇=455)になること
// - 新規トロフィーの獲得が既存の累計・percentage系トロフィーを連鎖的に
//   解放しても、二重付与・無限ループが起きないこと
// - プロフィールの初回利用・切り替え時の遡及救済付与(No.56/57のみ)、
//   No.58/59には遡及付与されないこと(シェア履歴は捏造しない)
// - 同名の別プロフィール間でトロフィーが波及しないこと(プロフィールID
//   基準の分離)
// - アプリ再起動(リロード)後も獲得状態が維持されること
// 実行方法: node tests/playwright_trophy_share_additions.test.js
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

async function waitForHomeReady(page) {
  for (let i = 0; i < 8; i++) {
    const award = await page.$(".screen.active#screen-trophy-award");
    if (award) { await page.click("#btn-trophy-award-continue"); await page.waitForTimeout(100); continue; }
    const top = await page.$(".screen.active#screen-top");
    if (top) return;
    await page.waitForTimeout(100);
  }
}

function baseProfile(overrides) {
  const p = {
    id: "p1", name: "テスト", flagId: "jp", createdAt: new Date().toISOString(), schemaVersion: 1,
    nameFrameId: null, backgroundId: null, favoriteTrophyIds: null, titleTrophyId: null,
    trophyEarnedCount: 0, trophyTotalCount: 0,
  };
  return Object.assign(p, overrides || {});
}

// addInitScriptは、switchProfile()/reload()が引き起こす再読み込みの直前にも
// 毎回実行されるため、既にレジストリが存在する場合は上書きしない
// (既存テストのseedDefaultProfileと同じ方針)
async function seedProfiles(page, profiles, activeProfileId) {
  await page.addInitScript(({ profiles, activeProfileId }) => {
    if (localStorage.getItem("wfq_v1_profiles")) return;
    localStorage.setItem("wfq_v1_profiles", JSON.stringify({ version: 1, nextSeq: profiles.length + 1, activeProfileId, profiles }));
  }, { profiles, activeProfileId });
}

async function newPage(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  return { context, page };
}

async function openMyProfile(page) {
  // 称号・お気に入り設定の直後は、新規獲得トロフィーの獲得演出
  // (screen-trophy-award)がマイプロフィール画面より上に表示されることが
  // ある(修正後の正しい挙動: 画面遷移の最後にnotifyNonQuizTrophyAward()を
  // 呼ぶことで獲得演出が上書きされず表示される)。残っていれば閉じてから進む
  const award = await page.$(".screen.active#screen-trophy-award");
  if (award) {
    await page.click("#btn-trophy-award-continue");
    await page.waitForTimeout(150);
  }
  const already = await page.$(".screen.active#screen-profile-myprofile");
  if (already) return;
  await page.click("#btn-profile-open");
  await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
}

async function openTitleSelect(page) {
  await page.click("#btn-myprofile-title-edit");
  await page.waitForSelector("#screen-title-select.active", { timeout: 5000 });
  await page.waitForTimeout(150);
}

// title-select-rowはtrophyIdを直接DOM属性に持たないため、既存テスト
// (playwright_title_select.test.js)と同じく表示名で行を特定してクリックする
async function clickTitleRowByTrophyId(page, trophyId) {
  const name = await page.evaluate((id) => TrophyModule.getAllDefinitions().find((d) => d.id === id).name, trophyId);
  const found = await page.evaluate((n) => {
    const row = Array.from(document.querySelectorAll("#title-select-list .title-select-row"))
      .find((r) => r.querySelector(".title-select-row-name").textContent === n);
    if (!row) return false;
    row.click();
    return true;
  }, name);
  await page.waitForTimeout(80);
  return found;
}

async function openFavoriteSelect(page, slotIndex) {
  await page.evaluate((i) => { document.querySelectorAll(".myprofile-favorite-slot")[i].click(); }, slotIndex || 0);
  await page.waitForSelector("#screen-favorite-select.active", { timeout: 5000 });
  await page.waitForTimeout(150);
}

async function answerUntilResult(page, maxRounds) {
  for (let i = 0; i < (maxRounds || 20); i++) {
    const active = await page.$("#screen-result.active");
    if (active) return;
    await page.waitForSelector("#choices-grid .choice-btn:not([disabled])", { timeout: 3000 }).catch(() => {});
    const clicked = await page.evaluate(() => {
      const btn = document.querySelector("#choices-grid .choice-btn:not([disabled])");
      if (btn) { btn.click(); return true; }
      return false;
    });
    if (!clicked) break;
    await page.waitForTimeout(250);
  }
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  // ---------- テスト1: 全体集計の基礎数値(既存420種類+新規4種類) ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.text()); });
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const r = await page.evaluate(() => {
      const defs = TrophyModule.getAllDefinitions();
      const confirmedCount = defs.filter((d) => d.confirmed).length;
      const summary = TrophyModule.getProgressSummary();
      const newFour = [426, 427, 428, 429].map((n) => defs.find((d) => d.number === n));
      return {
        confirmedCount,
        unitTotal: summary.totalCount,
        newFour: newFour.map((d) => ({
          number: d.number, displayNumber: d.displayNumber, mode: d.mode, hidden: d.hidden,
          confirmed: d.confirmed, category: d.category, name: d.name,
        })),
      };
    });
    check("テスト1: 自己検証(console.assert)が1件もエラーを出していない", errors.length === 0);
    check("テスト1: confirmed:trueの種類数が424件", r.confirmedCount === 424);
    check("テスト1: 獲得単位の総数(dual-split分割込み)が456ユニット", r.unitTotal === 456);
    check("テスト1: No.426の表示番号が56", r.newFour[0].displayNumber === 56);
    check("テスト1: No.427の表示番号が57", r.newFour[1].displayNumber === 57);
    check("テスト1: No.428の表示番号が58", r.newFour[2].displayNumber === 58);
    check("テスト1: No.429の表示番号が59", r.newFour[3].displayNumber === 59);
    check("テスト1: 新規4種類すべてmode:commonTrophy・hidden:false・confirmed:true・category:common",
      r.newFour.every((d) => d.mode === "commonTrophy" && d.hidden === false && d.confirmed === true && d.category === "common"));
    check("テスト1: No.426の名称が「自分だけの証」", r.newFour[0].name === "自分だけの証");
    check("テスト1: No.427の名称が「栄光のショーケース」", r.newFour[1].name === "栄光のショーケース");
    check("テスト1: No.428の名称が「世界への名刺」", r.newFour[2].name === "世界への名刺");
    check("テスト1: No.429の名称が「栄光の瞬間」", r.newFour[3].name === "栄光の瞬間");
    await context.close();
  }

  // ---------- テスト2: 90%/95%/全制覇(アカシック・レコード)の動的しきい値 ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const r = await page.evaluate(() => {
      const unitTotal = TrophyModule.getProgressSummary().totalCount;
      const need90 = Math.ceil(unitTotal * 0.9);
      const need95 = Math.ceil(unitTotal * 0.95);
      const prog425 = TrophyModule.getCommonTrophyProgress(425);
      return { need90, need95, acashicTotal: prog425.total };
    });
    check("テスト2: 90%達成に必要なユニット数が411(コード変更なしで動的算出)", r.need90 === 411);
    check("テスト2: 95%達成に必要なユニット数が434(コード変更なしで動的算出)", r.need95 === 434);
    check("テスト2: アカシック・レコード(自身を除く全制覇)の分母が455(新規4種類も対象に含む)", r.acashicTotal === 455);
    await context.close();
  }

  // ---------- テスト3: No.56「自分だけの証」実UI経路(称号設定画面) ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });
    check("テスト3: 称号設定前はNo.56未獲得", (await page.evaluate(() => TrophyModule.isEarned("trophy_426"))) === false);

    await openMyProfile(page);
    await openTitleSelect(page);
    const clicked = await clickTitleRowByTrophyId(page, "trophy_59");
    check("テスト3: 称号選択画面でtrophy_59の行をクリックできる", clicked);
    await page.click("#btn-title-select-confirm");
    await page.waitForTimeout(250);
    const earnedAfterConfirm = await page.evaluate(() => TrophyModule.isEarned("trophy_426"));
    check("テスト3: 実UI経由で称号を正常に設定するとNo.56を獲得する", earnedAfterConfirm === true);
    // 獲得演出(screen-trophy-award)が、画面遷移(closeScreen())に即座に
    // 上書きされて消えることなく、実際に表示されることを確認する
    const awardVisible = await page.$(".screen.active#screen-trophy-award");
    check("テスト3: No.56獲得時に獲得演出画面が実際に表示される(画面遷移に上書きされて消えない)", !!awardVisible);

    // 解除してもNo.56自体は維持される
    await openMyProfile(page);
    await openTitleSelect(page);
    await page.click("#btn-title-select-clear");
    await page.waitForTimeout(250);
    const titleAfterClear = await page.evaluate(() => ProfileModule.getActiveProfile().titleTrophyId);
    const earnedAfterClear = await page.evaluate(() => TrophyModule.isEarned("trophy_426"));
    check("テスト3: 称号を解除すると称号設定自体はnullになる", titleAfterClear === null);
    check("テスト3: 称号を解除してもNo.56は取り消されない(既に獲得済みのトロフィーを没収しない)", earnedAfterClear === true);
    await context.close();
  }

  // ---------- テスト4: No.56 キャンセル操作では獲得しない ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });
    await openMyProfile(page);
    await openTitleSelect(page);
    await clickTitleRowByTrophyId(page, "trophy_59");
    await page.click("#btn-title-select-cancel-bottom");
    await page.waitForTimeout(200);
    const title = await page.evaluate(() => ProfileModule.getActiveProfile().titleTrophyId);
    const earned426 = await page.evaluate(() => TrophyModule.isEarned("trophy_426"));
    check("テスト4: キャンセルした場合は称号が設定されない", title === null);
    check("テスト4: キャンセル(保存失敗相当)の操作ではNo.56を獲得しない", earned426 === false);
    await context.close();
  }

  // ---------- テスト5: No.57「栄光のショーケース」実UI経路(お気に入り設定画面) ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { ["trophy_1", "trophy_2", "trophy_3"].forEach((id) => TrophyModule.awardIfNew(id)); });

    await openMyProfile(page);
    await openFavoriteSelect(page);
    // お気に入り設定画面を実際に開いた状態(applyChange()が呼ばれるのと同じ
    // ProfileModule.changeProfileFavorite経由)で、3枠設定までの挙動を検証する
    const direct = await page.evaluate(() => {
      const r1 = ProfileModule.changeProfileFavorite("p1", 0, "trophy_1");
      const r2 = ProfileModule.changeProfileFavorite("p1", 1, "trophy_2");
      const newly1 = TrophyModule.evaluateCommonTrophiesCatchUp();
      const earned2of3 = TrophyModule.isEarned("trophy_427");
      const r3 = ProfileModule.changeProfileFavorite("p1", 2, "trophy_3");
      const newly2 = TrophyModule.evaluateCommonTrophiesCatchUp();
      const earned3of3 = TrophyModule.isEarned("trophy_427");
      return { r1, r2, r3, newly1, newly2, earned2of3, earned3of3 };
    });
    check("テスト5: 2枠のみ設定した時点ではNo.57は未獲得", direct.earned2of3 === false);
    check("テスト5: 3枠すべてに異なる獲得済みトロフィーを設定するとNo.57を獲得する", direct.earned3of3 === true);
    check("テスト5: 3枠目設定直後のcatchUpの戻り値にtrophy_427が含まれる", direct.newly2.includes("trophy_427"));
    await context.close();
  }

  // ---------- テスト6: No.57 不正データ(重複・未獲得ID)安全性 ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [{ ...baseProfile(), favoriteTrophyIds: ["trophy_1", "trophy_1", null] }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const r = await page.evaluate(() => {
      TrophyModule.awardIfNew("trophy_1");
      const newly = TrophyModule.evaluateCommonTrophiesCatchUp();
      return { newly, earned427: TrophyModule.isEarned("trophy_427") };
    });
    check("テスト6: 重複IDのみ・1枠未設定の不正データではNo.57を誤獲得しない", r.earned427 === false && !r.newly.includes("trophy_427"));
    await context.close();
  }
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [{ ...baseProfile(), favoriteTrophyIds: ["trophy_1", "trophy_2", "trophy_99999"] }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const r = await page.evaluate(() => {
      TrophyModule.awardIfNew("trophy_1");
      TrophyModule.awardIfNew("trophy_2");
      const newly = TrophyModule.evaluateCommonTrophiesCatchUp();
      return { newly, earned427: TrophyModule.isEarned("trophy_427") };
    });
    check("テスト6: 存在しないID混入の不正データではNo.57を誤獲得しない", r.earned427 === false && !r.newly.includes("trophy_427"));
    await context.close();
  }

  // ---------- テスト7: No.58「世界への名刺」実UI経路(プロフィールシェア) ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    check("テスト7: シェア前はNo.58未獲得", (await page.evaluate(() => TrophyModule.isEarned("trophy_428"))) === false);

    await openMyProfile(page);
    await page.click("#btn-myprofile-share");
    await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
    check("テスト7: プレビュー表示だけではNo.58を獲得しない(共有・保存操作前)", (await page.evaluate(() => TrophyModule.isEarned("trophy_428"))) === false);

    await page.evaluate(() => { navigator.share = () => Promise.resolve(); navigator.canShare = () => true; });
    await page.evaluate(() => { document.getElementById("btn-profile-share-send").click(); });
    await page.waitForTimeout(300);
    const earned428 = await page.evaluate(() => TrophyModule.isEarned("trophy_428"));
    check("テスト7: navigator.share()が正常完了するとNo.58を獲得する", earned428 === true);
    const earned429Cross = await page.evaluate(() => TrophyModule.isEarned("trophy_429"));
    check("テスト7: No.58獲得時にNo.59へクロスファイアしない", earned429Cross === false);
    await context.close();
  }

  // ---------- テスト8: No.58 シェアキャンセル(AbortError)では獲得しない ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    await page.click("#btn-myprofile-share");
    await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
    await page.evaluate(() => {
      navigator.share = () => Promise.reject(Object.assign(new Error("cancelled"), { name: "AbortError" }));
      navigator.canShare = () => true;
    });
    await page.evaluate(() => { document.getElementById("btn-profile-share-send").click(); });
    await page.waitForTimeout(300);
    const earned428 = await page.evaluate(() => TrophyModule.isEarned("trophy_428"));
    check("テスト8: シェアのキャンセル(AbortError)ではNo.58を獲得しない", earned428 === false);
    await context.close();
  }

  // ---------- テスト9: No.58 非対応環境での画像保存フォールバック成功でも獲得する ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    await page.click("#btn-myprofile-share");
    await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
    await page.evaluate(() => { delete navigator.share; delete navigator.canShare; });
    await page.evaluate(() => { document.getElementById("btn-profile-share-send").click(); });
    await page.waitForTimeout(1200);
    const earned428 = await page.evaluate(() => TrophyModule.isEarned("trophy_428"));
    check("テスト9: シェアAPI非対応環境の画像保存フォールバック成功でもNo.58を獲得する", earned428 === true);
    await context.close();
  }

  // ---------- テスト10: No.59「栄光の瞬間」実UI経路(ゲーム結果シェア) ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-mode-flag");
    await page.waitForSelector("#screen-select.active", { timeout: 5000 });
    await page.locator("#count-options .count-card").first().click();
    await page.waitForSelector("#screen-quiz.active", { timeout: 5000 });
    await answerUntilResult(page);
    await page.waitForSelector("#screen-result.active", { timeout: 8000 });
    check("テスト10: ゲーム結果シェア前はNo.59未獲得", (await page.evaluate(() => TrophyModule.isEarned("trophy_429"))) === false);
    await page.click("#btn-result-share");
    await page.waitForSelector("#game-result-share-ready:not(.hidden)", { timeout: 10000 });
    await page.evaluate(() => { navigator.share = () => Promise.resolve(); navigator.canShare = () => true; });
    await page.evaluate(() => { document.getElementById("btn-game-result-share-send").click(); });
    await page.waitForTimeout(300);
    const earned429 = await page.evaluate(() => TrophyModule.isEarned("trophy_429"));
    check("テスト10: ゲーム結果シェアの共有成功でNo.59を獲得する", earned429 === true);
    const earned428Cross = await page.evaluate(() => TrophyModule.isEarned("trophy_428"));
    check("テスト10: No.59獲得時にNo.58へクロスファイアしない", earned428Cross === false);
    await context.close();
  }

  // ---------- テスト11: No.59 ランキングシェア経由(別の呼び出し元)でも獲得・二重付与なし ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      Storage.submitFindCountryRecord({ difficultyId: "beginner", questionCount: 5, score: 5000, correctCount: 5, answeredCount: 5, avgElapsedSeconds: 1.0, maxStreak: 5, playedAt: new Date().toISOString(), profileId: "p1" });
    });
    await page.click("#btn-mode-findcountry");
    await page.waitForSelector("#screen-findcountry-difficulty.active", { timeout: 5000 });
    await page.click("#btn-findcountry-ranking-open");
    await page.waitForSelector("#screen-findcountry-ranking.active", { timeout: 5000 });
    await page.waitForTimeout(250);
    await page.locator(".findcountry-rank-share-btn").first().click();
    await page.waitForSelector("#ranking-share-ready:not(.hidden)", { timeout: 10000 });
    await page.evaluate(() => { navigator.share = () => Promise.resolve(); navigator.canShare = () => true; });
    await page.evaluate(() => { document.getElementById("btn-ranking-share-send").click(); });
    await page.waitForTimeout(300);
    const earned429 = await page.evaluate(() => TrophyModule.isEarned("trophy_429"));
    check("テスト11: ランキングシェアの共有成功でもNo.59を獲得する(別の呼び出し元から同じ条件に到達)", earned429 === true);
    // もう一度共有しても二重付与やエラーが起きない(awardIfNewの既存冪等性)
    let errorThrown = false;
    await page.evaluate(() => { document.getElementById("btn-ranking-share-send").click(); }).catch(() => { errorThrown = true; });
    await page.waitForTimeout(300);
    check("テスト11: 獲得済み状態で再度共有してもエラーにならない(冪等性)", errorThrown === false);
    await context.close();
  }

  // ---------- テスト12: 連鎖判定 - 新規トロフィー獲得が既存の累計系トロフィーを連鎖解放する ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const r = await page.evaluate(() => {
      // mode:"common"(単一枠)の9種類を獲得し、累計10個(#395)まで1個足りない状態にする
      const ids = ["trophy_40", "trophy_41", "trophy_42", "trophy_43", "trophy_44", "trophy_45", "trophy_46", "trophy_47", "trophy_48"];
      ids.forEach((id) => TrophyModule.awardIfNew(id));
      const before395 = TrophyModule.isEarned("trophy_395");
      ProfileModule.changeProfileTitle("p1", "trophy_40");
      const newly = TrophyModule.evaluateCommonTrophiesCatchUp();
      const after395 = TrophyModule.isEarned("trophy_395");
      return { before395, after395, newly };
    });
    check("テスト12: 連鎖発生前は累計10個系(#395)が未獲得", r.before395 === false);
    check("テスト12: No.56の獲得が10個目としてカウントされ、#395が同じ評価の中で連鎖的に解放される", r.after395 === true);
    check("テスト12: 連鎖判定の戻り値にtrophy_395とtrophy_426の両方が含まれる(二重処理ではなく1回の連鎖呼び出しで両方解決)", r.newly.includes("trophy_395") && r.newly.includes("trophy_426"));
    await context.close();
  }

  // ---------- テスト13: 遡及救済付与 - No.56/57は既存プレイヤーに救済付与、No.58/59は対象外 ----------
  {
    const { context, page } = await newPage(browser);
    // 新機能実装前から有効な称号・3枠お気に入りが既に設定されていた、という状況を模擬
    await seedProfiles(page, [{
      ...baseProfile(),
      titleTrophyId: "trophy_59",
      favoriteTrophyIds: ["trophy_1", "trophy_2", "trophy_3"],
    }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      ["trophy_59", "trophy_1", "trophy_2", "trophy_3"].forEach((id) => TrophyModule.awardIfNew(id));
    });
    const before = await page.evaluate(() => ({ e426: TrophyModule.isEarned("trophy_426"), e427: TrophyModule.isEarned("trophy_427") }));
    check("テスト13: 救済付与(起動時catchUp)が走る前はNo.56/57とも未獲得", before.e426 === false && before.e427 === false);
    // 実際の起動経路(app.jsのproceedPastProfileGate -> evaluateCommonTrophiesCatchUp)を
    // 再現するため、リロードでアプリを再起動する
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const after = await page.evaluate(() => ({ e426: TrophyModule.isEarned("trophy_426"), e427: TrophyModule.isEarned("trophy_427"), e428: TrophyModule.isEarned("trophy_428"), e429: TrophyModule.isEarned("trophy_429") }));
    check("テスト13: アプリ再起動時の救済付与でNo.56が既存の有効な称号設定から付与される", after.e426 === true);
    check("テスト13: アプリ再起動時の救済付与でNo.57が既存の3枠お気に入り設定から付与される", after.e427 === true);
    check("テスト13: No.58には共有履歴が無いため遡及付与されない", after.e428 === false);
    check("テスト13: No.59にも共有履歴が無いため遡及付与されない", after.e429 === false);
    await context.close();
  }

  // ---------- テスト14: 同名の別プロフィール間でトロフィーが波及しない ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [
      { ...baseProfile(), id: "pa", name: "同名太郎", flagId: "jp" },
      { ...baseProfile(), id: "pb", name: "同名太郎", flagId: "us" },
    ], "pa");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      TrophyModule.awardIfNew("trophy_59");
      ProfileModule.changeProfileTitle("pa", "trophy_59");
      TrophyModule.evaluateCommonTrophiesCatchUp();
    });
    const paEarned = await page.evaluate(() => TrophyModule.isEarned("trophy_426"));
    check("テスト14: プロフィールpaはNo.56を獲得する", paEarned === true);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("pb"); }).catch(() => {}),
    ]);
    await waitForHomeReady(page);
    const pbEarned = await page.evaluate(() => TrophyModule.isEarned("trophy_426"));
    const pbActive = await page.evaluate(() => ProfileModule.getActiveProfile().id);
    check("テスト14: 切り替え先が同名の別プロフィールpbになっている", pbActive === "pb");
    check("テスト14: 同名の別プロフィールpbにはNo.56が波及しない(名前ではなくprofileId基準で分離)", pbEarned === false);
    await context.close();
  }

  // ---------- テスト15: アプリ再起動(リロード)後も獲得状態が維持される ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_428"); TrophyModule.awardIfNew("trophy_429"); });
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const r = await page.evaluate(() => ({ e428: TrophyModule.isEarned("trophy_428"), e429: TrophyModule.isEarned("trophy_429") }));
    check("テスト15: リロード後もNo.58の獲得状態が維持される", r.e428 === true);
    check("テスト15: リロード後もNo.59の獲得状態が維持される", r.e429 === true);
    await context.close();
  }

  // ---------- テスト16: トロフィー一覧画面での表示位置(No.55〜60の間に正しい順序で表示) ----------
  {
    const { context, page } = await newPage(browser);
    await seedProfiles(page, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-trophy-list");
    await page.waitForSelector("#screen-trophy-list.active", { timeout: 5000 });
    await page.waitForTimeout(300);
    const order = await page.evaluate(() => {
      const spans = Array.from(document.querySelectorAll("#trophy-grid .trophy-number"));
      return spans
        .map((s) => Number((s.textContent || "").replace(/[^0-9]/g, "")))
        .filter((n) => n >= 54 && n <= 61);
    });
    const expectedPresent = [56, 57, 58, 59].every((n) => order.includes(n));
    const sorted = order.slice().sort((a, b) => a - b);
    const isAscending = JSON.stringify(order) === JSON.stringify(sorted);
    check("テスト16: トロフィー一覧に表示番号56〜59がすべて存在する", expectedPresent);
    check("テスト16: 表示番号が54〜61の範囲で昇順に並んでいる(No.55の次にNo.56〜59、その後No.60)", isAscending);
    await context.close();
  }

  console.log(`\n合計: ${pass + fail} 件 / 成功: ${pass} / 失敗: ${fail}`);
  await browser.close();
  server.close();
  process.exitCode = fail > 0 ? 1 : 0;
})();
