// ==========================================================
// マイプロフィール画面の3点修正(戻るボタンの遷移先・国旗タップでの
// 国旗変更・国旗アイコンの透明化)の統合テスト。
// - 戻るボタンの入口ごとの戻り先(マイプロフィール/プロフィール選択/
//   プロフィール管理それぞれからの入口を区別)
// - 国旗タップで既存の国旗選択画面が開き、現在の国旗が選択済みになる
// - 国旗変更の確定・キャンセルそれぞれの挙動(背景画像も同時に切り替わる)
// - 国旗アイコンの円形バッジ(濃紺背景・金枠・影)が消え、国旗本体の
//   サイズ・位置は維持されていること(ネパール等の非長方形国旗を含む)
// - 既存のプロフィール管理画面からの国旗変更経路が引き続き動作すること
// - プロフィールシェア画像にも円形バッジが描画されないこと
// 実行方法: node tests/playwright_profile_flag_nav_polish.test.js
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

function seedProfile(id, name, flagId, extra) {
  return Object.assign({ id, name, flagId, createdAt: new Date().toISOString(), schemaVersion: 1, nameFrameId: null, backgroundId: null, favoriteTrophyIds: null, titleTrophyId: null, trophyEarnedCount: 0, trophyTotalCount: 0 }, extra || {});
}

async function seedPage(page, profiles, activeProfileId) {
  await page.addInitScript(({ profiles, activeProfileId }) => {
    if (localStorage.getItem("wfq_v1_profiles")) return;
    localStorage.setItem("wfq_v1_profiles", JSON.stringify({ version: 1, nextSeq: profiles.length + 1, activeProfileId, profiles }));
  }, { profiles, activeProfileId });
}

async function openMyProfile(page) {
  const already = await page.$(".screen.active#screen-profile-myprofile");
  if (already) return;
  await page.click("#btn-profile-open");
  await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
}

async function activeScreenId(page) {
  return page.evaluate(() => {
    const el = document.querySelector(".screen.active");
    return el ? el.id : null;
  });
}

async function getCardBgUrls(page) {
  const raw = await page.evaluate(() => getComputedStyle(document.getElementById("myprofile-card-bg")).backgroundImage);
  return [...raw.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  // ---------- テスト1: マイプロフィール→プロフィール管理→戻る→マイプロフィール ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "テスト太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active", { timeout: 5000 });
    await page.click("#screen-profile-manage .profile-screen-back");
    await page.waitForTimeout(150);
    check("テスト1: マイプロフィール→プロフィール管理→戻る→マイプロフィールに戻る", await activeScreenId(page) === "screen-profile-myprofile");
    check("テスト1: エラーなし", errors.length === 0);
    await page.close();
  }

  // ---------- テスト2: プロフィール選択→プロフィール管理→戻る→プロフィール選択(既存経路を維持) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "テスト太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    await page.click("#btn-myprofile-switch");
    await page.waitForSelector("#screen-profile-select.active", { timeout: 5000 });
    await page.click("#btn-profile-manage-open");
    await page.waitForSelector("#screen-profile-manage.active", { timeout: 5000 });
    await page.click("#screen-profile-manage .profile-screen-back");
    await page.waitForTimeout(150);
    check("テスト2: プロフィール選択→プロフィール管理→戻る→プロフィール選択(退行なし)", await activeScreenId(page) === "screen-profile-select");
    await page.close();
  }

  // ---------- テスト3: マイプロフィール→プロフィール切替→戻る→マイプロフィール ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "テスト太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    await page.click("#btn-myprofile-switch");
    await page.waitForSelector("#screen-profile-select.active", { timeout: 5000 });
    await page.click("#screen-profile-select .profile-screen-back");
    await page.waitForTimeout(150);
    check("テスト3: マイプロフィール→プロフィール切替→戻る→マイプロフィール", await activeScreenId(page) === "screen-profile-myprofile");
    await page.close();
  }

  // ---------- テスト4: プロフィール管理→国旗選択→戻る→プロフィール管理(既存経路を維持) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "テスト太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    await page.click("#btn-myprofile-switch");
    await page.waitForSelector("#screen-profile-select.active", { timeout: 5000 });
    await page.click("#btn-profile-manage-open");
    await page.waitForSelector("#screen-profile-manage.active", { timeout: 5000 });
    await page.click("#btn-profile-change-flag");
    await page.waitForSelector("#screen-profile-create.active", { timeout: 5000 });
    await page.click("#profile-create-back");
    await page.waitForTimeout(150);
    check("テスト4: プロフィール管理→国旗選択→戻る→プロフィール管理(退行なし)", await activeScreenId(page) === "screen-profile-manage");
    await page.close();
  }

  // ---------- テスト5: マイプロフィール→国旗タップ→国旗選択(現在の国旗が選択済み)→戻る→マイプロフィール(元の国旗・背景を維持) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "テスト太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    const bgBefore = await getCardBgUrls(page);
    await page.click("#myprofile-flag-wrap");
    await page.waitForSelector("#screen-profile-create.active", { timeout: 5000 });
    const titleText = await page.textContent("#profile-create-title");
    check("テスト5: 国旗タップで国旗変更モードの画面が開く(タイトル表示)", titleText === "国旗を変更");
    const jpSelected = await page.locator('.profile-flag-grid-item[data-id="jp"]').evaluate((el) => el.classList.contains("is-selected"));
    check("テスト5: 現在の国旗(日本)が選択済みとして表示される", jpSelected);
    await page.click("#profile-create-back");
    await page.waitForTimeout(150);
    check("テスト5: キャンセル(戻る)でマイプロフィールに戻る", await activeScreenId(page) === "screen-profile-myprofile");
    const flagSrcAfterCancel = await page.evaluate(() => document.getElementById("myprofile-flag-img").src);
    check("テスト5: キャンセル後も国旗は変更されていない(日本のまま)", flagSrcAfterCancel.includes("/jp.svg"));
    const bgAfterCancel = await getCardBgUrls(page);
    check("テスト5: キャンセル後も背景は変更されていない", JSON.stringify(bgAfterCancel) === JSON.stringify(bgBefore));
    await page.close();
  }

  // ---------- テスト6: マイプロフィール→国旗タップ→トルコを選択→決定→マイプロフィールで国旗・背景が同時に切り替わる ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "テスト太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    await page.click("#myprofile-flag-wrap");
    await page.waitForSelector("#screen-profile-create.active", { timeout: 5000 });
    await page.click('.profile-flag-grid-item[data-id="tr"]');
    await page.click("#profile-create-submit");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.waitForTimeout(200);
    const flagSrc = await page.evaluate(() => document.getElementById("myprofile-flag-img").src);
    check("テスト6: 国旗がトルコに切り替わっている", flagSrc.includes("/tr.svg"));
    const bgUrls = await getCardBgUrls(page);
    check("テスト6: 背景もトルコ(TR.webp)に同時に切り替わっている", bgUrls.some((u) => u.includes("profile-backgrounds/TR.webp")));
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("wfq_v1_profiles")).profiles.find((p) => p.id === "p1").flagId);
    check("テスト6: 保存データにもトルコが反映されている", stored === "tr");
    await page.close();
  }

  // ---------- テスト7: 2プロフィール環境で、国旗変更が現在のプロフィールだけに反映される ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "プロファイルA", "jp"), seedProfile("p2", "プロファイルB", "fr")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    await page.click("#myprofile-flag-wrap");
    await page.waitForSelector("#screen-profile-create.active", { timeout: 5000 });
    await page.click('.profile-flag-grid-item[data-id="br"]');
    await page.click("#profile-create-submit");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    const reg = await page.evaluate(() => JSON.parse(localStorage.getItem("wfq_v1_profiles")));
    const p1 = reg.profiles.find((p) => p.id === "p1");
    const p2 = reg.profiles.find((p) => p.id === "p2");
    check("テスト7: アクティブなプロフィール(p1)だけブラジルに変わっている", p1.flagId === "br");
    check("テスト7: 別プロフィール(p2)のフランスは変化していない", p2.flagId === "fr");
    await page.close();
  }

  // ---------- テスト8: 国旗アイコンの透明化(円形背景・枠・影が無い。国旗本体のサイズ・位置は維持) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "テスト太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    const style = await page.evaluate(() => {
      const cs = getComputedStyle(document.getElementById("myprofile-flag-wrap"));
      return {
        bg: cs.backgroundImage, bgColor: cs.backgroundColor, border: cs.borderStyle,
        boxShadow: cs.boxShadow, width: cs.width, height: cs.height, padding: cs.paddingTop,
      };
    });
    check("テスト8: 背景画像(円形グラデーション)が設定されていない", style.bg === "none");
    check("テスト8: 背景色が設定されていない(透明)", style.bgColor === "rgba(0, 0, 0, 0)");
    check("テスト8: 枠線が無い", style.border === "none");
    check("テスト8: box-shadowが無い", style.boxShadow === "none");
    check("テスト8: 幅92pxを維持", style.width === "92px");
    check("テスト8: 高さ92pxを維持", style.height === "92px");
    check("テスト8: パディング10pxを維持(国旗本体の大きさ・位置を変えない)", style.padding === "10px");
    check("テスト8: コンソール/ページエラーなし", errors.length === 0);
    await page.close();
  }

  // ---------- テスト9: ネパールの国旗(非長方形)が円形マスクで切り取られず表示される ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "ネパール確認", "np")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    const result = await page.evaluate(() => {
      const wrap = document.getElementById("myprofile-flag-wrap");
      const cs = getComputedStyle(wrap);
      const img = document.getElementById("myprofile-flag-img");
      return { overflow: cs.overflow, borderRadius: cs.borderRadius, imgSrc: img.src, imgVisible: img.naturalWidth > 0 || img.complete };
    });
    check("テスト9: ネパール国旗表示時もoverflowがクリップされていない(visible)", result.overflow === "visible");
    check("テスト9: 円形マスク用のborder-radiusが設定されていない", result.borderRadius === "0px");
    check("テスト9: ネパールの国旗画像が設定されている", result.imgSrc.includes("/np.svg"));
    await page.close();
  }

  // ---------- テスト10: プロフィールシェア画像にも円形バッジが描画されない ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "シェア確認", "ch")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const result = await page.evaluate(async () => {
      const canvas = await ProfileShareModule.generateCanvas();
      const ctx = canvas.getContext("2d");
      // 旧実装の円形バッジは中心(flagCX,flagCY)=(70+148, 186+150)=(218,336)、
      // 半径92pxのopaqueな濃紺グラデーション(#1c2748→#0c1226)を描画していた。
      // その円の縁近く(国旗本体のdrawContain描画範囲の外側になりやすい
      // 角)をサンプリングし、もはやopaqueな濃紺一色ではないことを確認する
      const corner = ctx.getImageData(218 - 80, 336 - 80, 1, 1).data;
      return { w: canvas.width, h: canvas.height, corner: [corner[0], corner[1], corner[2], corner[3]] };
    });
    check("テスト10: シェア画像は引き続き1080x1350で生成される", result.w === 1080 && result.h === 1350);
    // 旧グラデーションの開始色 rgb(28,57,72)付近( #1c2748 )からの乖離を確認
    // (許容誤差15。円形バッジが無くなったことで、パネルの半透明塗り
    // (rgba(8,14,30,0.55))越しの色になり、明確に異なる値になるはず)
    const [r, g, b] = result.corner;
    const closeToOldGradient = Math.abs(r - 28) < 15 && Math.abs(g - 39) < 15 && Math.abs(b - 72) < 15;
    check("テスト10: 円形バッジの濃紺グラデーションが描画されていない", !closeToOldGradient);
    check("テスト10: コンソール/ページエラーなし", errors.length === 0);
    await page.close();
  }

  // ---------- テスト11: 長い名前・カスタムネームフレーム装備時も国旗タップ機能とレイアウトが崩れない ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "あいうえおかきくけこさし", "za")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      TrophyModule.awardIfNew("trophy_5");
      ProfileModule.changeProfileNameFrame("p1", "frame_005");
    });
    await openMyProfile(page);
    const flagWrapBox = await page.locator("#myprofile-flag-wrap").boundingBox();
    check("テスト11: 長い名前+カスタムフレーム装備時も国旗アイコンが表示されタップ可能(サイズ取得できる)", !!flagWrapBox && flagWrapBox.width > 0);
    await page.click("#myprofile-flag-wrap");
    await page.waitForSelector("#screen-profile-create.active", { timeout: 5000 });
    check("テスト11: この状態でも国旗タップで選択画面が開く", await activeScreenId(page) === "screen-profile-create");
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exitCode = fail > 0 ? 1 : 0;
})();
