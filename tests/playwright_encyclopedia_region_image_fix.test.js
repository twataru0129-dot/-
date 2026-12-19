// ==========================================================
// 世界図鑑 ソマリランド(sol)・北キプロス(cyn)・シアチェン氷河(kas)の
// 画像表示修正。
//
// 対象3地域について、図鑑の一覧カード・詳細画面でのみ画像を差し替える
// (js/encyclopedia.js のresolveEncyclopediaImage()経由)。
// js/map-regions.js(MAP_ONLY_REGIONS)のflag/isFlagImage/mapOnly/
// quizEligible/randomEligible等は地図モード用の意図的な中立アイコン設定
// であり、一切変更しない。kasは既存のassets/map/glacier-icon.svgを
// そのまま使うため画像src自体は変わらず、図鑑詳細画面にのみ「独自の
// 旗なし」の注記を追加する。
//
// 既存の政治的地位・領有権等の説明(ENCYCLOPEDIA_REGION_DETAILS)、
// クイズ出題対象198件、図鑑登録総数216件、既存の国・地域データは
// 一切変更しない。
//
// 実行方法: node tests/playwright_encyclopedia_region_image_fix.test.js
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

async function dumpDetailImage(page) {
  return page.evaluate(() => {
    const img = document.getElementById("ency-detail-flag");
    const cap = document.getElementById("ency-detail-flag-caption");
    return {
      src: img.src,
      alt: img.alt,
      caption: cap ? cap.textContent : null,
      captionHidden: cap ? cap.classList.contains("hidden") : null,
      statusChip: document.getElementById("ency-detail-status-chip") ? document.getElementById("ency-detail-status-chip").textContent.trim() : null,
      political: document.getElementById("ency-detail-political") ? document.getElementById("ency-detail-political").textContent.trim() : null,
    };
  });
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

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const consoleErrors = [];

  // ========================================================
  // テスト1: ソマリランド(sol)は図鑑の一覧・詳細で新しい旗画像を使い、
  // 画像直下の注記は表示しない。既存の政治的地位説明は変更されていない
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    const regionBeforeFix = await page.evaluate(() => {
      const r = MAP_ONLY_REGIONS.find((x) => x.id === "sol");
      return { flag: r.flag, isFlagImage: r.isFlagImage, mapOnly: r.mapOnly, quizEligible: r.quizEligible, randomEligible: r.randomEligible };
    });
    check("テスト1: MAP_ONLY_REGIONSのsolエントリのflag/isFlagImage等は地図モード用の既存値のまま(中立アイコン)", regionBeforeFix.flag === "./assets/map/unrecognized-region-icon.svg" && regionBeforeFix.isFlagImage === false && regionBeforeFix.mapOnly === true && regionBeforeFix.quizEligible === false && regionBeforeFix.randomEligible === false);

    await openDetail(page, "sol");
    const detail = await dumpDetailImage(page);
    check("テスト1: 詳細画面でsolの新しい旗画像(sol.svg)が使われる", detail.src.endsWith("/assets/encyclopedia/region-images/sol.svg"));
    check("テスト1: 詳細画面でsolのaltが「使用される旗」の表現になっている", detail.alt === "ソマリランドで使用される旗");
    check("テスト1: solの画像直下の注記は表示されない(非表示)", detail.captionHidden === true && !detail.caption);
    check("テスト1: 既存の政治的地位の説明文が維持されている(イスラエルの承認とソマリア政府の反対に関する記述を含む)", typeof detail.political === "string" && detail.political.includes("2025年12月26日にイスラエルが独立国家として承認") && detail.political.includes("ソマリア政府は反対"));

    await backToList(page);
    await page.click("#ency-tab-region");
    await page.waitForTimeout(100);
    const cardInfo = await page.evaluate(() => {
      const card = document.querySelector('.ency-card[data-id="sol"]');
      const img = card ? card.querySelector("img") : null;
      return img ? { src: img.src, alt: img.alt } : null;
    });
    check("テスト1: 一覧カードでもsolの新しい旗画像(sol.svg)が使われる(詳細画面と同じ解決処理)", !!cardInfo && cardInfo.src.endsWith("/assets/encyclopedia/region-images/sol.svg"));
    check("テスト1: 一覧カードのaltも詳細画面と同じ「使用される旗」の表現", !!cardInfo && cardInfo.alt === "ソマリランドで使用される旗");

    check("テスト1: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト2: 北キプロス(cyn)も同様に新しい旗画像を使い、注記は表示しない。
  // 既存の政治的地位・領有権の説明は変更されていない
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    const regionBeforeFix = await page.evaluate(() => {
      const r = MAP_ONLY_REGIONS.find((x) => x.id === "cyn");
      return { flag: r.flag, isFlagImage: r.isFlagImage };
    });
    check("テスト2: MAP_ONLY_REGIONSのcynエントリのflagは地図モード用の既存値のまま(中立アイコン)", regionBeforeFix.flag === "./assets/map/unrecognized-region-icon.svg" && regionBeforeFix.isFlagImage === false);

    await openDetail(page, "cyn");
    const detail = await dumpDetailImage(page);
    check("テスト2: 詳細画面でcynの新しい旗画像(cyn.svg)が使われる", detail.src.endsWith("/assets/encyclopedia/region-images/cyn.svg"));
    check("テスト2: 詳細画面でcynのaltが「使用される旗」の表現になっている", detail.alt === "北キプロスで使用される旗");
    check("テスト2: cynの画像直下の注記は表示されない(非表示)", detail.captionHidden === true && !detail.caption);
    check("テスト2: 既存の政治的地位の説明文が維持されている(国連安保理決議541・550への言及を含む)", typeof detail.political === "string" && detail.political.includes("国連安保理決議541") && detail.political.includes("550"));

    await backToList(page);
    await page.click("#ency-tab-region");
    await page.waitForTimeout(100);
    const cardInfo = await page.evaluate(() => {
      const card = document.querySelector('.ency-card[data-id="cyn"]');
      const img = card ? card.querySelector("img") : null;
      return img ? { src: img.src, alt: img.alt } : null;
    });
    check("テスト2: 一覧カードでもcynの新しい旗画像(cyn.svg)が使われる", !!cardInfo && cardInfo.src.endsWith("/assets/encyclopedia/region-images/cyn.svg"));

    check("テスト2: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト3: シアチェン氷河(kas)は画像src自体は従来のglacier-icon.svgの
  // ままだが、詳細画面にのみ「独自の旗なし」の注記が表示される。
  // 一覧カードには注記を表示しない
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    const regionBeforeFix = await page.evaluate(() => {
      const r = MAP_ONLY_REGIONS.find((x) => x.id === "kas");
      return { flag: r.flag, isFlagImage: r.isFlagImage };
    });
    check("テスト3: MAP_ONLY_REGIONSのkasエントリのflagは既存のglacier-icon.svgのまま(無変更)", regionBeforeFix.flag === "./assets/map/glacier-icon.svg" && regionBeforeFix.isFlagImage === false);

    await openDetail(page, "kas");
    const detail = await dumpDetailImage(page);
    check("テスト3: 詳細画面のkasの画像srcは既存のglacier-icon.svgのまま(画像の差し替えなし)", detail.src.endsWith("/assets/map/glacier-icon.svg"));
    check("テスト3: kasの画像直下に「独自の旗なし」の注記が表示される", detail.captionHidden === false && detail.caption === "独自の旗なし");

    await backToList(page);
    await page.click("#ency-tab-region");
    await page.waitForTimeout(100);
    const cardInfo = await page.evaluate(() => {
      const card = document.querySelector('.ency-card[data-id="kas"]');
      const img = card ? card.querySelector("img") : null;
      const hasCaption = card ? !!card.querySelector(".ency-detail-flag-caption") : null;
      return img ? { src: img.src, hasCaption } : null;
    });
    check("テスト3: 一覧カードのkas画像srcも既存のglacier-icon.svgのまま", !!cardInfo && cardInfo.src.endsWith("/assets/map/glacier-icon.svg"));
    check("テスト3: 一覧カードには「独自の旗なし」の注記要素が無い(詳細画面専用)", !!cardInfo && cardInfo.hasCaption === false);

    check("テスト3: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト4: sol→kas→jp の順に詳細画面を移動した際、kasで表示された
  // 「独自の旗なし」の注記が別の国・地域に残らない
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    await openDetail(page, "sol");
    let d = await dumpDetailImage(page);
    check("テスト4: solでは注記が出ていない(前提確認)", d.captionHidden === true);

    await openDetail(page, "kas");
    d = await dumpDetailImage(page);
    check("テスト4: kasでは注記が表示される(前提確認)", d.captionHidden === false && d.caption === "独自の旗なし");

    await openDetail(page, "jp");
    d = await dumpDetailImage(page);
    check("テスト4: kasの直後に日本(jp)を開いても注記が残っていない", d.captionHidden === true && !d.caption);

    await openDetail(page, "cyn");
    d = await dumpDetailImage(page);
    check("テスト4: 続けて北キプロス(cyn)を開いても注記が残っていない", d.captionHidden === true && !d.caption);

    check("テスト4: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト5: 既存機能の保護。図鑑登録総数216件、クイズ出題対象198件
  // (国旗クイズ)が維持されている
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
    const counts = await page.evaluate(() => ({
      encyclopediaProfiles: Object.keys(ENCYCLOPEDIA_PROFILES).length,
      countries: COUNTRIES.length,
      mapOnlyRegions: MAP_ONLY_REGIONS.length,
      quizEligibleCountries: COUNTRIES.filter((c) => c.quizEligible !== false).length,
    }));
    check("テスト5: ENCYCLOPEDIA_PROFILESの登録総数は216件のまま", counts.encyclopediaProfiles === 216);
    check("テスト5: COUNTRIESは198件のまま", counts.countries === 198);
    check("テスト5: MAP_ONLY_REGIONSは18件のまま", counts.mapOnlyRegions === 18);
    check("テスト5: クイズ出題対象の国は198件のまま", counts.quizEligibleCountries === 198);

    check("テスト5: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト6: 狭幅(320px)・広幅(820px)いずれでも、画像とkasの注記が
  // 画面幅からあふれない
  // ========================================================
  {
    for (const vp of [{ label: "320px", width: 320, height: 900 }, { label: "820px", width: 820, height: 1000 }]) {
      const page = await newPage(browser, consoleErrors, { width: vp.width, height: vp.height });
      await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
      await page.click("#btn-mode-encyclopedia");
      await page.waitForSelector("#ency-grid .ency-card");
      await openDetail(page, "kas");
      const overflow = await page.evaluate(() => {
        const img = document.getElementById("ency-detail-flag");
        const cap = document.getElementById("ency-detail-flag-caption");
        const imgRect = img.getBoundingClientRect();
        const capRect = cap.getBoundingClientRect();
        return {
          imgOverflowsRight: imgRect.right > document.documentElement.clientWidth + 1,
          capOverflowsRight: capRect.right > document.documentElement.clientWidth + 1,
          capBelowImg: capRect.top >= imgRect.bottom - 1,
        };
      });
      check(`テスト6(${vp.label}): kasの画像が画面幅からあふれない`, overflow.imgOverflowsRight === false);
      check(`テスト6(${vp.label}): kasの注記が画面幅からあふれない`, overflow.capOverflowsRight === false);
      check(`テスト6(${vp.label}): 注記が画像の直下に配置されている`, overflow.capBelowImg === true);
      await page.close();
    }
    check("テスト6: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
  }

  // ========================================================
  // テスト7: ソマリランド(sol)・北キプロス(cyn)の画像枠は、既定の4:3では
  // なく本来の縦横比(2:1・3:2)に上書きされ、object-fit:containの
  // レターボックス(不要な余白)が生じない。シアチェン氷河(kas)・既存国
  // (jp)の画像枠は既定の4:3のまま変化しない(PR #188追加レビュー対応)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    await openDetail(page, "sol");
    let d = await page.evaluate(() => {
      const img = document.getElementById("ency-detail-flag");
      const r = img.getBoundingClientRect();
      return { aspect: getComputedStyle(img).aspectRatio, ratio: r.width / r.height };
    });
    check("テスト7: solの詳細画像のaspect-ratioが2/1に上書きされている", d.aspect === "2 / 1");
    check("テスト7: solの詳細画像の実際の表示比率が2:1に近い(レターボックスなし)", Math.abs(d.ratio - 2) < 0.05);

    await openDetail(page, "cyn");
    d = await page.evaluate(() => {
      const img = document.getElementById("ency-detail-flag");
      const r = img.getBoundingClientRect();
      return { aspect: getComputedStyle(img).aspectRatio, ratio: r.width / r.height };
    });
    check("テスト7: cynの詳細画像のaspect-ratioが3/2に上書きされている", d.aspect === "3 / 2");
    check("テスト7: cynの詳細画像の実際の表示比率が3:2に近い(レターボックスなし)", Math.abs(d.ratio - 1.5) < 0.05);

    // kas・jpの順に移動しても、既定の4:3から変化しない(前のid用インライン
    // スタイルが残らないことの確認を兼ねる)
    await openDetail(page, "kas");
    d = await page.evaluate(() => {
      const img = document.getElementById("ency-detail-flag");
      return { aspect: getComputedStyle(img).aspectRatio, inlineStyle: img.getAttribute("style") };
    });
    check("テスト7: kasの詳細画像は既定の4:3のまま(インラインスタイル上書きなし)", d.aspect === "4 / 3" && !d.inlineStyle);

    await openDetail(page, "jp");
    d = await page.evaluate(() => {
      const img = document.getElementById("ency-detail-flag");
      return { aspect: getComputedStyle(img).aspectRatio, inlineStyle: img.getAttribute("style") };
    });
    check("テスト7: 既存国(jp)の詳細画像は既定の4:3のまま(sol/cynの上書きが残らない)", d.aspect === "4 / 3" && !d.inlineStyle);

    // 一覧カードでも同様に、sol/cynのみ本来の比率で表示される
    await backToList(page);
    await page.click("#ency-tab-region");
    await page.waitForTimeout(100);
    const cardRatios = await page.evaluate(() => {
      const out = {};
      ["sol", "cyn", "kas"].forEach((id) => {
        const card = document.querySelector(`.ency-card[data-id="${id}"]`);
        const img = card.querySelector("img");
        out[id] = img.getAttribute("style") || "";
      });
      return out;
    });
    check("テスト7: 一覧カードのsol画像にaspect-ratio:2/1のインライン指定がある", cardRatios.sol.includes("2 / 1"));
    check("テスト7: 一覧カードのcyn画像にaspect-ratio:3/2のインライン指定がある", cardRatios.cyn.includes("3 / 2"));
    check("テスト7: 一覧カードのkas画像にはaspect-ratioのインライン指定が無い(既定の4:3のまま)", cardRatios.kas === "");

    check("テスト7: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();

async function newPage(browser, consoleErrors, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 1600 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}
