// ==========================================================
// 世界図鑑 特別編第2弾の事前安全性検証(フィクスチャのみ、本番データは
// 追加しない)。
//
// 第2弾の対象9地域(tf/gs/nu/ck/eh/antarctica/cyn/sol/kas)は、
// research/geography型(自然環境・科学研究中心)を含み、国旗の代わりに
// 非旗アイコン(isFlagImage:false)を使う地域や、人口・面積・通貨が
// そもそも存在しない(または一部欠落する)地域を含む見込みである。
//
// 本テストは、そうした「データがほぼ無い」極端なケースでも、特別編
// 第1弾で実装した4タイプ表示機構(js/encyclopedia.jsのrenderDetail系
// 関数群)が例外を投げず、該当セクションを安全に非表示へフォールバック
// することを、実データの追加を一切行わずに確認する。
//
// 検証方法: ブラウザのグローバルスコープ上でMAP_ONLY_REGIONS・
// ENCYCLOPEDIA_PROFILES・ENCYCLOPEDIA_REGION_DETAILSに、本番に存在しない
// 一時的なテスト専用ID(zzfixture_*)のフィクスチャを追加し、
// EncyclopediaModule.openDetailById()で直接開いて検証する。
// 既存216件(国198+地域18、第2弾の9地域は本番データとして実装済み)の
// COUNTRIES/MAP_ONLY_REGIONS/ENCYCLOPEDIA_PROFILESそのものは一切変更
// しない(追加のみ、既存要素の削除・上書きなし)。
//
// 実行方法: node tests/playwright_encyclopedia_special02_fixture_safety.test.js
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

// フィクスチャをMAP_ONLY_REGIONS/ENCYCLOPEDIA_PROFILES/
// ENCYCLOPEDIA_REGION_DETAILSへ追加し、openDetailByIdで直接開いて
// dumpDetail相当の状態を取得する
async function openFixture(page, fixture) {
  const consoleErrorsBefore = await page.evaluate(() => window.__fixtureConsoleErrors ? window.__fixtureConsoleErrors.length : 0);
  await page.evaluate((fx) => {
    MAP_ONLY_REGIONS.push(fx.region);
    ENCYCLOPEDIA_PROFILES[fx.region.id] = fx.profile;
    ENCYCLOPEDIA_REGION_DETAILS[fx.region.id] = fx.regionDetail;
  }, fixture);
  let threw = null;
  try {
    await page.evaluate((id) => { EncyclopediaModule.openDetailById(id); }, fixture.region.id);
  } catch (e) {
    threw = String(e);
  }
  await page.waitForSelector("#screen-trophy-award.active, #screen-encyclopedia-detail.active", { timeout: 5000 }).catch(() => {});
  await dismissAwardIfShown(page);
  await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(80);
  const dump = await page.evaluate(() => {
    function txt(id) { const el = document.getElementById(id); return el ? el.textContent.trim() : null; }
    function hidden(id) { const el = document.getElementById(id); return el ? el.classList.contains("hidden") : null; }
    const flagEl = document.getElementById("ency-detail-flag");
    return {
      screenActive: document.getElementById("screen-encyclopedia-detail").classList.contains("active"),
      name: txt("ency-detail-name"),
      flagAlt: flagEl ? flagEl.alt : null,
      statusChipHidden: hidden("ency-detail-status-chip"),
      capitalLabel: txt("ency-detail-capital-label"),
      basicInfoHidden: hidden("ency-detail-basicinfo"),
      basicInfoItems: Array.from(document.querySelectorAll("#ency-detail-basicinfo-grid .ency-detail-basicinfo-item")).length,
      flagMeaningHidden: hidden("ency-detail-flagmeaning"),
      triviaHidden: hidden("ency-detail-trivia"),
      foodHidden: hidden("ency-detail-food"),
      heritageHidden: hidden("ency-detail-heritage"),
      regionExtraHidden: hidden("ency-detail-regionextra"),
      politicalHidden: hidden("ency-detail-political"),
      historyHidden: hidden("ency-detail-history"),
      sovereigntyHidden: hidden("ency-detail-sovereignty"),
    };
  });
  const consoleErrorsAfter = await page.evaluate(() => window.__fixtureConsoleErrors ? window.__fixtureConsoleErrors.length : 0);
  return { threw, dump, newConsoleErrors: consoleErrorsAfter - consoleErrorsBefore };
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
  const server = await startServer();
  const port = server.address().port;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 1600 } });
  page.on("pageerror", (e) => {
    page.evaluate((msg) => {
      window.__fixtureConsoleErrors = window.__fixtureConsoleErrors || [];
      window.__fixtureConsoleErrors.push(msg);
    }, String(e)).catch(() => {});
  });
  await seedDefaultProfile(page);
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
  await page.evaluate(() => { window.__fixtureConsoleErrors = []; });
  await page.click("#btn-mode-encyclopedia");
  await page.waitForSelector("#ency-grid .ency-card");

  // 既存216件がフィクスチャ追加前後で変化しないことの前提確認
  const countBefore = await page.evaluate(() => Object.keys(ENCYCLOPEDIA_PROFILES).length);
  check("テスト1: フィクスチャ追加前のENCYCLOPEDIA_PROFILESは216件", countBefore === 216);

  // --- フィクスチャ1: research型、非旗アイコン、人口・面積・通貨すべて欠落 ---
  const researchFixture = {
    region: {
      id: "zzfixture_research", name: "テスト用リサーチ地域", englishName: "Test Research Area",
      region: "oceania", regionJa: "オセアニア", flag: "./assets/flags/jp.svg",
      aliases: ["テスト用リサーチ地域"], mapCode: "ZZ1", lat: 0, lng: 0,
      infoLabel: "区分", infoValue: "テスト用(研究対象地域)",
      description: "テスト用の説明。", mapOnly: true, quizEligible: false,
      isFlagImage: false, randomEligible: false,
    },
    profile: {
      catchphrase: "テスト用キャッチコピー",
      introduction: "テスト用の紹介文。",
      // basicInfoを完全に省略(population/area/officialLanguages/currenciesすべて無し)
    },
    regionDetail: {
      uiType: "research",
      flagHeading: "地域の象徴",
      flagAlt: "テスト用リサーチ地域のアイコン",
      politicalStatus: null,
      internationalStatus: null,
      history: null,
      historyTimeline: [],
      sovereigntyClaims: [],
      administrativeCenter: null,
    },
  };

  const r1 = await openFixture(page, researchFixture);
  check("テスト2[research型・全欠落]: renderDetailが例外を投げない", r1.threw === null);
  check("テスト2[research型・全欠落]: 詳細画面がactiveになる", r1.dump.screenActive === true);
  check("テスト2[research型・全欠落]: 名前が正しく表示される", r1.dump.name === "テスト用リサーチ地域");
  check("テスト2[research型・全欠落]: flagAltが非旗アイコン用の文言になる(isFlagImage:falseを尊重)", r1.dump.flagAlt === "テスト用リサーチ地域のアイコン");
  check("テスト2[research型・全欠落]: 地位チップはregionDetailにstatusChip未設定のためhidden", r1.dump.statusChipHidden === true);
  check("テスト2[research型・全欠落]: 行政中心が無いため既存の「区分」ピルのまま(capitalLabel上書きなし)", r1.dump.capitalLabel === "区分");
  check("テスト2[research型・全欠落]: basicInfoはpopulation/area/officialLanguages/currenciesすべて無いためhidden", r1.dump.basicInfoHidden === true && r1.dump.basicInfoItems === 0);
  check("テスト2[research型・全欠落]: flagMeaningはprofile.flagMeaning未設定のためhidden", r1.dump.flagMeaningHidden === true);
  check("テスト2[research型・全欠落]: triviaはprofile.trivia未設定のためhidden", r1.dump.triviaHidden === true);
  check("テスト2[research型・全欠落]: foodCultureはprofile.foodCulture未設定のためhidden", r1.dump.foodHidden === true);
  check("テスト2[research型・全欠落]: heritageはprofile.heritageStatus未設定のためhidden", r1.dump.heritageHidden === true);
  check("テスト2[research型・全欠落]: regionExtraはデータ未設定のためhidden(第2弾の自然環境・科学研究セクションのプレースホルダ)", r1.dump.regionExtraHidden === true);
  check("テスト2[research型・全欠落]: politicalStatus=nullのためhidden", r1.dump.politicalHidden === true);
  check("テスト2[research型・全欠落]: history=nullのためhidden", r1.dump.historyHidden === true);
  check("テスト2[research型・全欠落]: sovereigntyClaims=[]のためhidden", r1.dump.sovereigntyHidden === true);
  check("テスト2[research型・全欠落]: 新規コンソールエラーが発生していない", r1.newConsoleErrors === 0);
  await backToList(page);

  // --- フィクスチャ2: geography型、部分的なbasicInfo(areaのみ)、disputed型の主権主張 ---
  const geoFixture = {
    region: {
      id: "zzfixture_geography", name: "テスト用地理地域", englishName: "Test Geography Area",
      region: "asia", regionJa: "アジア", flag: "./assets/flags/jp.svg",
      aliases: ["テスト用地理地域"], mapCode: "ZZ2", lat: 0, lng: 0,
      infoLabel: "区分", infoValue: "テスト用(係争地域)",
      description: "テスト用の説明2。", mapOnly: true, quizEligible: false,
      isFlagImage: false, randomEligible: false,
    },
    profile: {
      catchphrase: "テスト用キャッチコピー2",
      introduction: "テスト用の紹介文2。",
      basicInfo: {
        area: { km2: 1234.5 },
        // population/officialLanguages/currenciesは意図的に省略(部分欠落)
      },
    },
    regionDetail: {
      uiType: "geography",
      statusChip: "テスト用地位チップ",
      flagHeading: "地域の象徴",
      flagAlt: "テスト用地理地域のアイコン",
      politicalStatus: "テスト用の位置づけ文。",
      internationalStatus: null,
      history: null,
      historyTimeline: [],
      sovereigntyClaims: [
        { party: "テスト国A", text: "テスト用の主張A。" },
        { party: "テスト国B", text: "テスト用の主張B。" },
      ],
      administrativeCenter: null,
    },
  };

  const r2 = await openFixture(page, geoFixture);
  check("テスト3[geography型・部分欠落]: renderDetailが例外を投げない", r2.threw === null);
  check("テスト3[geography型・部分欠落]: 詳細画面がactiveになる", r2.dump.screenActive === true);
  check("テスト3[geography型・部分欠落]: 地位チップが表示される(hidden=false)", r2.dump.statusChipHidden === false);
  check("テスト3[geography型・部分欠落]: politicalStatusが文字列のため地域の位置づけが表示される", r2.dump.politicalHidden === false);
  check("テスト3[geography型・部分欠落]: historyはnullのためhistoryセクションはhidden", r2.dump.historyHidden === true);
  check("テスト3[geography型・部分欠落]: sovereigntyClaims(2件)があるため主権主張セクションが表示される", r2.dump.sovereigntyHidden === false);
  check("テスト3[geography型・部分欠落]: basicInfoはarea1件のみでも表示される(1項目)", r2.dump.basicInfoHidden === false && r2.dump.basicInfoItems === 1);
  check("テスト3[geography型・部分欠落]: flagMeaning/trivia/food/heritageは未設定のためhidden", r2.dump.flagMeaningHidden === true && r2.dump.triviaHidden === true && r2.dump.foodHidden === true && r2.dump.heritageHidden === true);
  check("テスト3[geography型・部分欠落]: 新規コンソールエラーが発生していない", r2.newConsoleErrors === 0);
  await backToList(page);

  // フィクスチャ追加後も既存216件そのものの件数・内容が変わっていないこと
  // (フィクスチャは新規キー追加のみで、既存の216キーには一切触れていない)
  const countAfter = await page.evaluate(() => Object.keys(ENCYCLOPEDIA_PROFILES).length);
  check("テスト4: フィクスチャ追加後もENCYCLOPEDIA_PROFILESは216件+フィクスチャ2件=218件(既存216件は削除・上書きされていない)", countAfter === 218);
  const existingIntact = await page.evaluate(() => {
    return typeof ENCYCLOPEDIA_PROFILES.jp === "object" && ENCYCLOPEDIA_PROFILES.jp.catchphrase && typeof ENCYCLOPEDIA_PROFILES.hk === "object";
  });
  check("テスト4: 既存の日本(jp)・香港(hk)のプロフィールは引き続き存在する", existingIntact === true);

  // 既存の国・地域を一つ開いて、フィクスチャの影響が残っていないことを確認
  const active0 = await page.$eval(".screen.active", (el) => el.id);
  if (active0 !== "screen-encyclopedia-list") {
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");
  }
  await page.click('#ency-grid .ency-card[data-id="jp"]');
  await page.waitForSelector("#screen-trophy-award.active, #screen-encyclopedia-detail.active", { timeout: 15000 });
  await dismissAwardIfShown(page);
  await page.waitForSelector("#screen-encyclopedia-detail.active");
  await page.waitForTimeout(80);
  const jpAfterFixtures = await page.evaluate(() => {
    function txt(id) { const el = document.getElementById(id); return el ? el.textContent.trim() : null; }
    function hidden(id) { const el = document.getElementById(id); return el ? el.classList.contains("hidden") : null; }
    return { name: txt("ency-detail-name"), statusChipHidden: hidden("ency-detail-status-chip"), sovereigntyHidden: hidden("ency-detail-sovereignty") };
  });
  check("テスト5: フィクスチャを2件開いた後でも、日本(国)の表示は正常(地位チップ・主権主張はhiddenのまま)", jpAfterFixtures.name === "日本" && jpAfterFixtures.statusChipHidden === true && jpAfterFixtures.sovereigntyHidden === true);
  await backToList(page);

  // --- フィクスチャ3(ラウンド2追加): 地域専用のregionSwatch未登録かつ
  // 国向け辞書FLAG_COLOR_SWATCHESには登録済みの色名("赤")を使い、
  // renderFlagMeaningが国向け辞書へフォールバックしないことを確認する。
  // 「赤」はjs/encyclopedia.jsのFLAG_COLOR_SWATCHESに#dc2626として
  // 登録されているが、本フィクスチャの地域ID(zzfixture_swatch)は
  // REGION_FLAG_SWATCHESに一切登録していないため、色見本(スウォッチ)
  // 無しの文章のみの項目として描画されるのが正しい(ラウンド2での
  // フォールバック除去の回帰防止)
  const swatchFixture = {
    region: {
      id: "zzfixture_swatch", name: "テスト用スウォッチ地域", englishName: "Test Swatch Area",
      region: "asia", regionJa: "アジア", flag: "./assets/flags/jp.svg",
      aliases: ["テスト用スウォッチ地域"], mapCode: "ZZ3", lat: 0, lng: 0,
      infoLabel: "区分", infoValue: "テスト用(色見本フォールバック確認)",
      description: "テスト用の説明3。", mapOnly: true, quizEligible: false,
      isFlagImage: false, randomEligible: false,
    },
    profile: {
      catchphrase: "テスト用キャッチコピー3",
      introduction: "テスト用の紹介文3。",
      flagMeaning: {
        items: [
          { color: "赤", text: "テスト用の赤の説明(地域専用辞書には未登録)。" },
          { text: "色を持たない項目(比較対照用)。" },
        ],
      },
    },
    regionDetail: {
      uiType: "geography",
      flagHeading: "地域の象徴",
      flagAlt: "テスト用スウォッチ地域のアイコン",
      politicalStatus: null,
      internationalStatus: null,
      history: null,
      historyTimeline: [],
      sovereigntyClaims: [],
      administrativeCenter: null,
    },
  };

  const r3 = await openFixture(page, swatchFixture);
  const r3Detail = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll("#ency-detail-flagmeaning-list li"));
    return items.map((li) => ({
      swatched: li.classList.contains("ency-detail-flagmeaning-item-swatched"),
      hasSwatchEl: !!li.querySelector(".ency-detail-flagmeaning-swatch"),
      text: li.textContent.trim(),
    }));
  });
  check("テスト6[色見本フォールバック防止・赤]: renderDetailが例外を投げない", r3.threw === null);
  check("テスト6[色見本フォールバック防止・赤]: flagMeaningセクションが表示される", r3.dump.flagMeaningHidden === false);
  check("テスト6[色見本フォールバック防止・赤]: 「赤」項目に色見本クラスが付与されない(国向け辞書へフォールバックしていない)", r3Detail[0] && r3Detail[0].swatched === false);
  check("テスト6[色見本フォールバック防止・赤]: 「赤」項目に実際の色見本<span>要素が存在しない", r3Detail[0] && r3Detail[0].hasSwatchEl === false);
  check("テスト6[色見本フォールバック防止・赤]: 「赤」項目のテキストは文章のみで正しく表示される", r3Detail[0] && r3Detail[0].text === "赤：テスト用の赤の説明(地域専用辞書には未登録)。");
  check("テスト6[色見本フォールバック防止・赤]: 色を持たない比較項目も通常どおり表示される", r3Detail[1] && r3Detail[1].text === "色を持たない項目(比較対照用)。" && r3Detail[1].swatched === false);
  check("テスト6[色見本フォールバック防止・赤]: 新規コンソールエラーが発生していない", r3.newConsoleErrors === 0);
  await backToList(page);

  // 通常編(国)側は引き続きFLAG_COLOR_SWATCHESで「赤」が色見本付きで
  // 表示されることを確認する(国向け辞書自体・描画ロジックが
  // ラウンド2の変更で壊れていないことの回帰確認)
  const countryRedFixture = {
    region: {
      id: "zzfixture_countryred", name: "テスト用国フィクスチャ", englishName: "Test Country Fixture",
      region: "asia", regionJa: "アジア", flag: "./assets/flags/jp.svg",
      aliases: ["テスト用国フィクスチャ"], mapCode: "ZZ4", lat: 0, lng: 0,
      infoLabel: "首都", infoValue: "テスト用首都",
      description: "テスト用の説明4。", mapOnly: true, quizEligible: false,
      isFlagImage: true, randomEligible: false,
    },
    profile: {
      catchphrase: "テスト用キャッチコピー4",
      introduction: "テスト用の紹介文4。",
      flagMeaning: { items: [{ color: "赤", text: "テスト用の赤の説明(国向け辞書に登録済み)。" }] },
    },
    regionDetail: null,
  };
  // regionId=nullでopenFixtureを呼ぶため、ENCYCLOPEDIA_REGION_DETAILSには
  // 敢えて登録しない(通常編の国と同じ経路を通すための最小フィクスチャ)
  await page.evaluate((fx) => {
    MAP_ONLY_REGIONS.push(fx.region);
    ENCYCLOPEDIA_PROFILES[fx.region.id] = fx.profile;
  }, countryRedFixture);
  await page.evaluate((id) => { EncyclopediaModule.openDetailById(id); }, countryRedFixture.region.id);
  await page.waitForSelector("#screen-trophy-award.active, #screen-encyclopedia-detail.active", { timeout: 5000 }).catch(() => {});
  await dismissAwardIfShown(page);
  await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(80);
  const r4Detail = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll("#ency-detail-flagmeaning-list li"));
    return items.map((li) => ({
      swatched: li.classList.contains("ency-detail-flagmeaning-item-swatched"),
      bg: li.querySelector(".ency-detail-flagmeaning-swatch") ? li.querySelector(".ency-detail-flagmeaning-swatch").style.backgroundColor : null,
    }));
  });
  check("テスト7[国向け辞書の回帰確認]: regionId未指定(通常編扱い)の「赤」は従来どおり色見本付きで表示される", r4Detail[0] && r4Detail[0].swatched === true && r4Detail[0].bg === "rgb(220, 38, 38)");
  await backToList(page);

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
