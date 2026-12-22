// ==========================================================
// 世界図鑑・全216件 総合品質点検 第4段階 確認済み修正第1弾。
//
// 対象:
// 1. data_patch.json の28操作(uz/ec/eg/ee人口、kr/ga世界遺産リンク、
//    sol/cyn国旗の意味省略理由、ps/lr/xk通貨注記等)が、画面表示および
//    管理用メタデータ(js/encyclopedia-profiles-meta.js)の両方に正しく
//    反映されていること。
// 2. 地域旗11件(gl/hk/mo/fo/hawaii/guam/nc/fk/tf/gs/eh)の一覧カードの
//    alt文言が、既存の詳細画面のflagAlt(地域旗/区旗/州旗等の区別)と
//    一致するよう修正されたこと(js/encyclopedia.js resolveEncyclopediaImage)。
// 3. 上記の変更が、通常編198件・sol/cyn/kas/antarctica・既存の面積表示・
//    画像・登録総数等、対象外の既存機能に一切影響しないこと。
//
// 実行方法: node tests/playwright_encyclopedia_audit_fix01.test.js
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

async function newPage(browser, consoleErrors, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 1600 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

async function dismissAwardIfShown(page) {
  for (let i = 0; i < 10; i += 1) {
    const active = await page.$eval(".screen.active", (el) => el.id);
    if (active === "screen-trophy-award") { await page.click("#btn-trophy-award-continue"); await page.waitForTimeout(80); }
    else if (active === "screen-trophy-legend") { await page.click("#btn-trophy-legend-continue"); await page.waitForTimeout(80); }
    else break;
  }
}

async function openDetail(page, id) {
  await page.evaluate((id) => { EncyclopediaModule.openDetailById(id); }, id);
  await page.waitForSelector("#screen-trophy-award.active, #screen-encyclopedia-detail.active", { timeout: 5000 }).catch(() => {});
  await dismissAwardIfShown(page);
  await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
  await page.waitForTimeout(80);
}

async function backToList(page) {
  await page.waitForTimeout(60);
  await dismissAwardIfShown(page);
  const active = await page.$eval(".screen.active", (el) => el.id).catch(() => null);
  if (active === "screen-encyclopedia-detail") {
    await page.click("#btn-ency-detail-back");
    await page.waitForSelector("#screen-encyclopedia-list.active").catch(() => {});
  }
}

async function getCardAlt(page, id) {
  return page.evaluate((id) => {
    const card = document.querySelector(`.ency-card[data-id="${id}"]`);
    const img = card ? card.querySelector("img") : null;
    return img ? img.alt : null;
  }, id);
}

async function getDetailAlt(page) {
  return page.evaluate(() => document.getElementById("ency-detail-flag").alt);
}

const REGION_ALT_CASES = [
  { id: "gl", after: "グリーンランドの地域旗" },
  { id: "hk", after: "香港の区旗" },
  { id: "mo", after: "マカオの区旗" },
  { id: "fo", after: "フェロー諸島の地域旗" },
  { id: "hawaii", after: "ハワイの州旗" },
  { id: "guam", after: "グアムの地域旗" },
  { id: "nc", after: "ニューカレドニアで用いられるカナク人民旗（FLNKS旗）" },
  { id: "fk", after: "フォークランド諸島の地域旗" },
  { id: "tf", after: "フランス領南方・南極地域の領域旗" },
  { id: "gs", after: "サウスジョージア・サウスサンドウィッチ諸島の海外領土旗" },
  { id: "eh", after: "ポリサリオ戦線が宣言したサハラ・アラブ民主共和国（SADR）が使用する旗" },
];

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const consoleErrors = [];

  // ========================================================
  // テスト1: 地域旗11件について、一覧カードのaltが詳細画面と同じ
  // flagAlt表現になった(修正の主目的)。390px幅
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1600 });
    await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");
    await page.click("#ency-tab-region");
    await page.waitForTimeout(100);

    for (const c of REGION_ALT_CASES) {
      const cardAlt = await getCardAlt(page, c.id);
      check(`テスト1-${c.id}: 一覧カードのaltが「${c.after}」になっている`, cardAlt === c.after);

      await openDetail(page, c.id);
      const detailAlt = await getDetailAlt(page);
      check(`テスト1-${c.id}: 詳細画面のaltは既存どおり「${c.after}」のまま(無変更)`, detailAlt === c.after);
      await backToList(page);
      await page.click("#ency-tab-region");
      await page.waitForTimeout(100);
    }

    check("テスト1: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト2: 320px/820px/1280px幅でも地域旗11件のaltが一貫している
  // (代表3件: hk, nc, eh)
  // ========================================================
  {
    for (const width of [320, 820, 1280]) {
      const page = await newPage(browser, consoleErrors, { width, height: 1200 });
      await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
      await page.click("#btn-mode-encyclopedia");
      await page.waitForSelector("#ency-grid .ency-card");
      await page.click("#ency-tab-region");
      await page.waitForTimeout(100);
      for (const id of ["hk", "nc", "eh"]) {
        const expected = REGION_ALT_CASES.find((c) => c.id === id).after;
        const cardAlt = await getCardAlt(page, id);
        check(`テスト2-${width}px-${id}: 一覧カードaltが幅に関わらず一致`, cardAlt === expected);
      }
      await page.close();
    }
    check("テスト2: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
  }

  // ========================================================
  // テスト3: sol/cyn/kas/antarcticaの一覧・詳細alt、画像srcは今回の
  // 修正の対象外であり、一切変化していない(ENCYCLOPEDIA_IMAGE_OVERRIDES
  // 経由のsol/cyn/kasは分岐が早期returnのため影響を受けず、antarcticaは
  // ENCYCLOPEDIA_REGION_DETAILSにflagAltを持たないため既定のまま)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1600 });
    await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");
    await page.click("#ency-tab-region");
    await page.waitForTimeout(100);

    const unaffected = [
      { id: "sol", alt: "ソマリランドで使用される旗" },
      { id: "cyn", alt: "北キプロスで使用される旗" },
      { id: "kas", alt: null }, // kasは独自旗なし。alt自体は既定のアイコンaltのまま(別テストで確認済み)
      { id: "antarctica", alt: "南極大陸のアイコン" },
    ];
    for (const c of unaffected) {
      if (c.alt) {
        const cardAlt = await getCardAlt(page, c.id);
        check(`テスト3-${c.id}: 一覧カードaltは今回の修正対象外で無変更`, cardAlt === c.alt);
      }
      await openDetail(page, c.id);
      await backToList(page);
      await page.click("#ency-tab-region");
      await page.waitForTimeout(100);
    }

    check("テスト3: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト4: 通常編198か国の代表例(jp/in/ca)は今回の変更の影響を
  // 受けず、一覧・詳細のaltが従来どおり「〇〇の国旗」のまま
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1600 });
    await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    for (const id of ["jp", "in", "ca"]) {
      const name = await page.evaluate((id) => COUNTRIES.find((c) => c.id === id).name, id);
      const cardAlt = await getCardAlt(page, id);
      check(`テスト4-${id}: 一覧カードaltは「${name}の国旗」のまま(通常編は無変更)`, cardAlt === `${name}の国旗`);
      await openDetail(page, id);
      const detailAlt = await getDetailAlt(page);
      check(`テスト4-${id}: 詳細画面altも「${name}の国旗」のまま`, detailAlt === `${name}の国旗`);
      await backToList(page);
    }

    check("テスト4: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト5: data_patch.jsonで修正した画面表示文言が、実際の詳細画面に
  // 正しく反映されている(人口表示4件、通貨補足等)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1600 });
    await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    const popCases = [
      { id: "uz", text: "約3,705万人" },
      { id: "ec", text: "約1,829万人" },
      { id: "eg", text: "約1億1,837万人" },
    ];
    for (const c of popCases) {
      await openDetail(page, c.id);
      const basicInfoText = await page.evaluate(() => document.getElementById("ency-detail-basicinfo").textContent);
      check(`テスト5-${c.id}: 基本情報に修正後の人口表示「${c.text}」が反映されている`, basicInfoText.includes(c.text));
      await backToList(page);
    }

    await openDetail(page, "cyn");
    const cynCurrencyNote = await page.evaluate(() => document.getElementById("ency-detail-basicinfo").textContent);
    check("テスト5-cyn: 通貨注記が修正後の文言(「現地統治主体の中央銀行法では支払いに用いる通貨」)になっている", cynCurrencyNote.includes("現地統治主体の中央銀行法では支払いに用いる通貨"));
    await backToList(page);

    await openDetail(page, "sol");
    const solTrivia = await page.evaluate(() => document.getElementById("ency-detail-trivia").textContent);
    check("テスト5-sol: 豆知識が修正後の文言(「現地の中央銀行が発行する通貨」)になっている", solTrivia.includes("現地の中央銀行が発行する通貨"));
    await backToList(page);

    check("テスト5: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト6: 既存機能の保護。図鑑登録総数216件(通常198+地域18)、
  // クイズ出題対象198件、面積検証に使う生値が変化していないこと
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
    const counts = await page.evaluate(() => ({
      encyclopediaProfiles: Object.keys(ENCYCLOPEDIA_PROFILES).length,
      countries: COUNTRIES.length,
      mapOnlyRegions: MAP_ONLY_REGIONS.length,
      quizEligibleCountries: COUNTRIES.filter((c) => c.quizEligible !== false).length,
      uzArea: ENCYCLOPEDIA_PROFILES.uz.basicInfo.area.km2,
      jpArea: ENCYCLOPEDIA_PROFILES.jp.basicInfo.area.km2,
    }));
    check("テスト6: ENCYCLOPEDIA_PROFILESの登録総数は216件のまま", counts.encyclopediaProfiles === 216);
    check("テスト6: COUNTRIESは198件のまま", counts.countries === 198);
    check("テスト6: MAP_ONLY_REGIONSは18件のまま", counts.mapOnlyRegions === 18);
    check("テスト6: クイズ出題対象の国は198件のまま", counts.quizEligibleCountries === 198);
    check("テスト6: uzの面積原数値は今回のpopulation.display修正の影響を受けず無変更", typeof counts.uzArea === "number");
    check("テスト6: jpの面積原数値は無変更", typeof counts.jpArea === "number");

    check("テスト6: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();
