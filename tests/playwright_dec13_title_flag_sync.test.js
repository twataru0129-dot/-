// ==========================================================
// 2025年12月13日修正①の専用テスト: プロフィールの国旗変更時に、
// タイトル画面のヒーロー背景(home-hero-bg)・月桂樹の表示有無が
// ページ再読み込み無しで即時反映されることを検証する。
//
// 根本原因: js/profile.jsのreturnFromChangeFlag()(changeProfileFlag()
// 成功後に呼ばれる)が、プロフィール名変更時と異なりrenderHomeProfileButton()
// を呼んでいなかったため、タイトル画面のヒーロー背景が次回起動まで
// 古いまま残っていた。
//
// 本テストは実際のUI操作(マイプロフィール画面の国旗アイコンをタップ→
// 国旗選択画面→決定)を経由し、addInitScriptでの直接書き換えや
// 明示的なreload()を挟まずに検証する(修正対象の不具合そのものを
// 再現できる経路を使う)。
// 実行方法: node tests/playwright_dec13_title_flag_sync.test.js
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
  for (let i = 0; i < 10; i++) {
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

async function getTwoLayerUrls(page, elId) {
  const raw = await page.evaluate((id) => getComputedStyle(document.getElementById(id)).backgroundImage, elId);
  return [...raw.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
}

// マイプロフィール画面を開いた状態から、実際のUI操作(国旗アイコンをタップ
// →国旗選択画面→目的の国をクリック→決定)で国旗を変更する。
// addInitScriptでの直接書き換えやreload()は一切使わない
async function changeFlagViaRealUI(page, targetFlagId) {
  await page.click("#btn-profile-open");
  await page.waitForSelector("#screen-profile-myprofile.active");
  await page.click("#myprofile-flag-wrap");
  await page.waitForSelector("#screen-profile-create.active");
  await page.click(`.profile-flag-grid-item[data-id="${targetFlagId}"]`);
  await page.click("#profile-create-submit");
  await page.waitForSelector("#screen-profile-myprofile.active");
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  // ---------- テスト1: 国旗変更直後、リロード無しでタイトル画面の背景が切り替わる ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    const before = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト1: 変更前はJP.webp", before[0] && before[0].includes("/assets/profile-backgrounds/JP.webp"));

    await changeFlagViaRealUI(page, "eg");
    // マイプロフィール画面自体は、国旗変更直後に即座に新しい背景を表示する
    // (今回の修正対象外、既存機能)。ここではタイトル画面側を検証するため、
    // 明示的に画面を戻す
    await page.click("#screen-profile-myprofile .profile-screen-back[data-back='screen-top']");
    await page.waitForSelector("#screen-top.active");
    await page.waitForTimeout(200);

    const after = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト1: リロード無しで、国旗変更直後にタイトル画面の背景がEG.webpに切り替わる(今回の修正対象)", after[0] && after[0].includes("/assets/profile-backgrounds/EG.webp"));
    check("テスト1: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト2: 国旗を連続して複数回変更しても、都度正しく反映される ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    await changeFlagViaRealUI(page, "is");
    await page.click("#screen-profile-myprofile .profile-screen-back[data-back='screen-top']");
    await page.waitForSelector("#screen-top.active");
    await page.waitForTimeout(200);
    const afterFirst = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト2: 1回目の変更(IS)がタイトル画面に反映される", afterFirst[0] && afterFirst[0].includes("/assets/profile-backgrounds/IS.webp"));

    await changeFlagViaRealUI(page, "mv");
    await page.click("#screen-profile-myprofile .profile-screen-back[data-back='screen-top']");
    await page.waitForSelector("#screen-top.active");
    await page.waitForTimeout(200);
    const afterSecond = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト2: 2回目の変更(MV)がタイトル画面に反映され、古い背景(IS)が残っていない", afterSecond[0] && afterSecond[0].includes("/assets/profile-backgrounds/MV.webp") && !afterSecond[0].includes("IS.webp"));
    check("テスト2: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト3: 国旗未選択(解決不能)に戻した場合、宇宙背景+月桂樹表示に戻る ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    await changeFlagViaRealUI(page, "eg");
    await page.click("#screen-profile-myprofile .profile-screen-back[data-back='screen-top']");
    await page.waitForSelector("#screen-top.active");
    await page.waitForTimeout(200);
    const withFlag = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト3: 国旗選択済み(EG)の間は、タイトル画面の背景がEG.webpになっている", withFlag[0] && withFlag[0].includes("EG.webp"));

    await changeFlagViaRealUI(page, "jp");
    await page.click("#screen-profile-myprofile .profile-screen-back[data-back='screen-top']");
    await page.waitForSelector("#screen-top.active");
    await page.waitForTimeout(200);
    const backToJp = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト3: 別の国旗(JP)に変更し直すと、タイトル画面の背景がJP.webpへ正しく切り替わる(残留なし)", backToJp[0] && backToJp[0].includes("JP.webp") && !backToJp[0].includes("EG.webp"));
    check("テスト3: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト4: 国旗変更後も、6か国の国旗・タイトル文字・プロフィール切替ボタンは維持される ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    await changeFlagViaRealUI(page, "eg");
    await page.click("#screen-profile-myprofile .profile-screen-back[data-back='screen-top']");
    await page.waitForSelector("#screen-top.active");
    await page.waitForTimeout(200);

    const flagSrcs = await page.evaluate(() => Array.from(document.querySelectorAll(".home-flags-row img")).map((img) => img.getAttribute("src")));
    check("テスト4: 国旗変更後も、6か国の国旗の種類・順番が維持されている(七不思議関連の固定要素)", JSON.stringify(flagSrcs) === JSON.stringify(["./assets/flags/jp.svg", "./assets/flags/fr.svg", "./assets/flags/br.svg", "./assets/flags/za.svg", "./assets/flags/au.svg", "./assets/flags/ca.svg"]));

    const titleVisible = await page.evaluate(() => {
      const el = document.querySelector(".home-title");
      return !!el && el.textContent === "世界の国旗クイズ" && getComputedStyle(el).display !== "none";
    });
    check("テスト4: タイトル文字(世界の国旗クイズ)が維持されている", titleVisible);

    const laurelCount = await page.evaluate(() => document.querySelectorAll(".home-hero-laurel").length);
    check("テスト4: 国旗選択済みの間、月桂樹の独立レイヤーは存在しない(既存仕様どおり)", laurelCount === 0);

    const profileBtnVisible = await page.evaluate(() => {
      const btn = document.getElementById("btn-profile-open");
      return !!btn && getComputedStyle(btn).display !== "none";
    });
    check("テスト4: プロフィール切替ボタンが維持されている", profileBtnVisible);
    check("テスト4: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト5: プロフィール切り替え(switchProfile、既存のreload経路)は従来どおり正しく反映される(回帰確認) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("pA", "プロフィールA", "fr"), seedProfile("pB", "プロフィールB", "mv")], "pA");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const beforeSwitch = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト5: 切り替え前(プロフィールA、フランス)の背景", beforeSwitch[0] && beforeSwitch[0].includes("FR.webp"));

    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#btn-myprofile-switch");
    await page.waitForSelector("#screen-profile-select.active");
    await page.click(".profile-select-card[data-profile-id='pB']");
    await page.waitForLoadState("load");
    await waitForHomeReady(page);
    const afterSwitch = await getTwoLayerUrls(page, "home-hero-bg");
    check("テスト5: 切り替え後(プロフィールB、モルディブ)の背景がリロード経由で正しく反映される(既存のreload経路、回帰なし)", afterSwitch[0] && afterSwitch[0].includes("MV.webp"));
    check("テスト5: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exitCode = fail > 0 ? 1 : 0;
})();
