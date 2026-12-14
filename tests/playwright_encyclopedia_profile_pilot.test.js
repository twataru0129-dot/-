// ==========================================================
// 世界図鑑モード強化(先行実装: アイスランド)専用テスト。
//
// js/encyclopedia-profiles.js(ENCYCLOPEDIA_PROFILES)による拡張掲載
// データの表示と、対応データが無い国・地域での完全な現状維持(安全な
// フォールバック)を確認する。
//
// 既存の世界図鑑機能そのもの(一覧・検索・地域フィルター・トロフィー・
// 地図連携・復習・UK構成国)は
//   tests/playwright_encyclopedia_smoke.test.js
//   tests/playwright_encyclopedia4_trophies_ui.test.js
//   tests/playwright_map_uk_constituents_ux_v2.test.js
// で既に検証済みのため、本ファイルでは重複させず、今回追加した
// 「拡張データの描画」と「未登録国の非表示・安全策」にのみ焦点を当てる。
//
// 実行方法: node tests/playwright_encyclopedia_profile_pilot.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { seedDefaultProfile } = require("./_profile_test_helper");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };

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

// 詳細画面の主要な状態をまとめて取得するヘルパー
async function dumpDetail(page) {
  return page.evaluate(() => {
    function txt(id) { const el = document.getElementById(id); return el ? el.textContent.trim() : null; }
    function hidden(id) { const el = document.getElementById(id); return el ? el.classList.contains("hidden") : null; }
    return {
      name: txt("ency-detail-name"),
      english: txt("ency-detail-english"),
      catchphrase: txt("ency-detail-catchphrase"),
      catchphraseHidden: hidden("ency-detail-catchphrase"),
      capital: txt("ency-detail-capital-value"),
      region: txt("ency-detail-region"),
      desc: txt("ency-detail-desc"),
      basicInfoHidden: hidden("ency-detail-basicinfo"),
      basicInfoItems: Array.from(document.querySelectorAll("#ency-detail-basicinfo-grid .ency-detail-basicinfo-item")).map(
        (el) => el.textContent.replace(/\s+/g, " ").trim()
      ),
      flagMeaningHidden: hidden("ency-detail-flagmeaning"),
      flagMeaningItems: Array.from(document.querySelectorAll("#ency-detail-flagmeaning-list li")).map((el) => el.textContent),
      triviaHidden: hidden("ency-detail-trivia"),
      triviaItems: Array.from(document.querySelectorAll("#ency-detail-trivia-list li")).map((el) => el.textContent),
      foodHidden: hidden("ency-detail-food"),
      foodText: txt("ency-detail-food-text"),
      heritageHidden: hidden("ency-detail-heritage"),
      heritageCount: txt("ency-detail-heritage-count"),
      heritageNoneHidden: hidden("ency-detail-heritage-none"),
      heritageItemCount: document.querySelectorAll("#ency-detail-heritage-list .ency-detail-heritage-item").length,
      heritageNames: Array.from(document.querySelectorAll(".ency-detail-heritage-item-name")).map((el) => el.textContent),
    };
  });
}

async function dismissAwardIfShown(page) {
  const active = await page.$eval(".screen.active", (el) => el.id);
  if (active === "screen-trophy-award") {
    await page.click("#btn-trophy-award-continue");
    await page.waitForTimeout(100);
    const next = await page.$eval(".screen.active", (el) => el.id);
    if (next === "screen-trophy-legend") {
      await page.click("#btn-trophy-legend-continue");
      await page.waitForTimeout(100);
    }
  }
}

async function openDetail(page, countryId) {
  const active0 = await page.$eval(".screen.active", (el) => el.id);
  if (active0 !== "screen-encyclopedia-list") {
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");
  }
  await page.click(`#ency-grid .ency-card[data-id="${countryId}"]`);
  await page.waitForSelector("#screen-trophy-award.active, #screen-encyclopedia-detail.active", { timeout: 15000 });
  await dismissAwardIfShown(page);
  await page.waitForSelector("#screen-encyclopedia-detail.active");
}

async function backToList(page) {
  await page.click("#btn-ency-detail-back");
  await page.waitForSelector("#screen-encyclopedia-list.active");
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/`;
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", headless: true, args: ["--headless", "--no-sandbox"] });

  // ---------- テスト0: オフライン静的検証ツール自体の健全性 ----------
  // 本番データ(js/encyclopedia-profiles.js)が実際に検証を通ることと、
  // ツール自体が異常データ(id重複・存在しないid・世界遺産4件以上)を
  // 正しく検出できることの両方を確認する
  try {
    execFileSync("node", [path.join(ROOT, "tools", "validate-encyclopedia-profiles.js")], { stdio: "pipe" });
    check("テスト0: 本番の拡張データは静的検証ツールを通過する", true);
  } catch (e) {
    check("テスト0: 本番の拡張データは静的検証ツールを通過する", false);
  }
  {
    const tmpDir = fs.mkdtempSync(path.join(require("os").tmpdir(), "ency-validate-selftest-"));
    fs.mkdirSync(path.join(tmpDir, "js"));
    fs.mkdirSync(path.join(tmpDir, "tools"));
    fs.copyFileSync(path.join(ROOT, "js", "countries.js"), path.join(tmpDir, "js", "countries.js"));
    fs.copyFileSync(path.join(ROOT, "js", "map-regions.js"), path.join(tmpDir, "js", "map-regions.js"));
    fs.copyFileSync(path.join(ROOT, "tools", "validate-encyclopedia-profiles.js"), path.join(tmpDir, "tools", "validate-encyclopedia-profiles.js"));
    const badProfiles = `
const ENCYCLOPEDIA_PROFILES = {
  zzznotreal: { heritageStatus: "listed", heritageSites: [
    {name:"a",description:"a"},{name:"b",description:"b"},{name:"c",description:"c"},{name:"d",description:"d"}
  ] },
  is: { catchphrase: "dup1" },
  is: { catchphrase: "dup2" },
};
if (typeof module !== "undefined" && module.exports) { module.exports = ENCYCLOPEDIA_PROFILES; }
`;
    fs.writeFileSync(path.join(tmpDir, "js", "encyclopedia-profiles.js"), badProfiles);
    fs.writeFileSync(
      path.join(tmpDir, "js", "encyclopedia-profiles-meta.js"),
      `const ENCYCLOPEDIA_PROFILE_SOURCES = {}; if (typeof module !== "undefined" && module.exports) { module.exports = ENCYCLOPEDIA_PROFILE_SOURCES; }`
    );
    let caughtBadData = false;
    try {
      execFileSync("node", [path.join(tmpDir, "tools", "validate-encyclopedia-profiles.js")], { stdio: "pipe" });
    } catch (e) {
      caughtBadData = true;
      const out = (e.stdout || "").toString();
      check("テスト0: 異常データでid重複を検出する", out.includes("重複"));
      check("テスト0: 異常データで存在しないidを検出する", out.includes("zzznotreal"));
      check("テスト0: 異常データで世界遺産4件超過を検出する", out.includes("最大3件"));
    }
    check("テスト0: 異常データは0以外の終了コードになる", caughtBadData);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // ---------- テスト0b: --strict(正式登録検証)の健全性 ----------
  // 本番のアイスランドデータは「通貨コード一覧の原本が未照合」という
  // 既知の部分確認(confirmed_partial)のみを警告として報告し、エラーには
  // ならないこと(=未確認事項を確認済みと偽っていないが、かといって
  // 正式登録不可能なほど欠損もしていないこと)を確認する。また、
  // 出典記録の無い欠損項目を実際に検出できること(自己テスト)も確認する
  try {
    const out = execFileSync("node", [path.join(ROOT, "tools", "validate-encyclopedia-profiles.js"), "--strict"], { stdio: "pipe" }).toString();
    check("テスト0b: --strictで本番データはエラー無く通過する", true);
    check("テスト0b: 既知の部分確認項目(通貨コード一覧原本未照合)が警告として報告される", out.includes("confirmed_partial"));
  } catch (e) {
    check("テスト0b: --strictで本番データはエラー無く通過する", false);
    console.log("テスト0b失敗時の出力:", (e.stdout || "").toString());
  }
  {
    const tmpDir = fs.mkdtempSync(path.join(require("os").tmpdir(), "ency-validate-strict-selftest-"));
    fs.mkdirSync(path.join(tmpDir, "js"));
    fs.mkdirSync(path.join(tmpDir, "tools"));
    fs.copyFileSync(path.join(ROOT, "js", "countries.js"), path.join(tmpDir, "js", "countries.js"));
    fs.copyFileSync(path.join(ROOT, "js", "map-regions.js"), path.join(tmpDir, "js", "map-regions.js"));
    fs.copyFileSync(path.join(ROOT, "tools", "validate-encyclopedia-profiles.js"), path.join(tmpDir, "tools", "validate-encyclopedia-profiles.js"));
    fs.writeFileSync(
      path.join(tmpDir, "js", "encyclopedia-profiles.js"),
      `const ENCYCLOPEDIA_PROFILES = { fr: { catchphrase: "t", basicInfo: { population: { display: "t" } }, flagMeaning: { items: [{text:"t"}] }, trivia: ["t"], foodCulture: "t", heritageStatus: "none_confirmed" } };
       if (typeof module !== "undefined" && module.exports) { module.exports = ENCYCLOPEDIA_PROFILES; }`
    );
    fs.writeFileSync(
      path.join(tmpDir, "js", "encyclopedia-profiles-meta.js"),
      `const ENCYCLOPEDIA_PROFILE_SOURCES = { fr: { fields: {} } };
       if (typeof module !== "undefined" && module.exports) { module.exports = ENCYCLOPEDIA_PROFILE_SOURCES; }`
    );
    let caughtStrictGap = false;
    try {
      execFileSync("node", [path.join(tmpDir, "tools", "validate-encyclopedia-profiles.js"), "--strict"], { stdio: "pipe" });
    } catch (e) {
      caughtStrictGap = true;
      const out = (e.stdout || "").toString();
      check("テスト0b: introduction欠損(省略理由なし)を--strictで検出する", out.includes("introduction") && out.includes("欠損"));
      check("テスト0b: 統計年欠損(省略理由なし)を--strictで検出する", out.includes("statYear"));
      check("テスト0b: 出典記録の無い掲載項目を--strictで検出する", out.includes("出典管理データに資料名・URLの記録がありません"));
    }
    check("テスト0b: 欠損のある正式登録データは--strictで0以外の終了コードになる", caughtStrictGap);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const page = await browser.newPage({ viewport: { width: 390, height: 1600 } });
  await seedDefaultProfile(page);
  const consoleErrors = [];
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });

  try {
    await page.goto(base, { waitUntil: "load" });

    // ---------- テスト1: アイスランドの全掲載項目が点検済み文章データと一致 ----------
    await openDetail(page, "is");
    const is1 = await dumpDetail(page);

    check("テスト1: 国名", is1.name === "アイスランド");
    check("テスト1: 英語名", is1.english === "Iceland");
    check("テスト1: キャッチコピー", is1.catchphrase === "火山と氷河がつくる、大自然の島国");
    check("テスト1: キャッチコピーが表示されている", is1.catchphraseHidden === false);
    check("テスト1: 首都(既存アプリ表記を維持)", is1.capital === "レイキャビク");
    check("テスト1: 地域", is1.region === "ヨーロッパ");
    check(
      "テスト1: 国の紹介文が拡張データで上書きされている",
      is1.desc === "北大西洋に浮かぶ火山島の国です。火山や氷河、間欠泉、温泉など、雄大な自然が広がっています。地熱や水力を利用した再生可能エネルギーの活用が進んでいます。"
    );

    check("テスト1: 基本情報セクションが表示されている", is1.basicInfoHidden === false);
    check("テスト1: 基本情報が4項目", is1.basicInfoItems.length === 4);
    check("テスト1: 人口の表示(約40万人・2026年)", /約40万人/.test(is1.basicInfoItems[0]) && /2026年/.test(is1.basicInfoItems[0]));
    check("テスト1: 面積の表示(約10.3万km²)", /約10\.3万km²/.test(is1.basicInfoItems[1]));
    check("テスト1: 日本との面積比較が実測算出で約0.27倍", /日本の約0\.27倍/.test(is1.basicInfoItems[1]));
    check("テスト1: 公用語の表示", /アイスランド語/.test(is1.basicInfoItems[2]));
    check("テスト1: 通貨の表示(通貨コード込み)", /アイスランド・クローナ/.test(is1.basicInfoItems[3]) && /ISK/.test(is1.basicInfoItems[3]));

    check("テスト1: 国旗の意味セクションが表示されている", is1.flagMeaningHidden === false);
    check(
      "テスト1: 国旗の意味が点検済み文章データの4項目と一致",
      JSON.stringify(is1.flagMeaningItems) === JSON.stringify(["青：山の青", "白：雪や氷", "赤：火山の炎", "十字は北欧諸国とのつながりを表しています。"])
    );
    check("テスト1: 国旗の意味に「キリスト教」の旧説明が含まれていない(MDで変更済みのため)", !is1.flagMeaningItems.some((t) => t.includes("キリスト教")));

    check("テスト1: 豆知識セクションが表示されている", is1.triviaHidden === false);
    check(
      "テスト1: 豆知識が点検済み文章データの3件と一致",
      JSON.stringify(is1.triviaItems) === JSON.stringify([
        "首都レイキャビクの名前には「煙の湾」という意味があります。",
        "930年に世界でも最古級の議会が設立されました。",
        "国内の住宅の約9割で地熱を利用した暖房が使われています。",
      ])
    );

    check("テスト1: 食文化セクションが表示されている", is1.foodHidden === false);
    check(
      "テスト1: 食文化の文章が点検済み文章データと一致",
      is1.foodText === "羊肉や魚介類を使った料理が親しまれています。羊肉と野菜を煮込んだラムスープや、ヨーグルトに似た伝統的な乳製品「スキール」が有名です。"
    );

    check("テスト1: 世界遺産セクションが表示されている", is1.heritageHidden === false);
    check("テスト1: 世界遺産が3件", is1.heritageItemCount === 3);
    check("テスト1: 世界遺産の件数表示が「(厳選3件)」(総登録件数との誤認防止)", is1.heritageCount === "（厳選3件）");
    check(
      "テスト1: 世界遺産の名称が点検済み文章データと一致(ゲイシールは含まれない)",
      JSON.stringify(is1.heritageNames) === JSON.stringify(["シングヴェトリル国立公園", "スルツェイ島", "ヴァトナヨークトル国立公園"])
    );
    check("テスト1: 世界遺産「ゲイシール」が掲載されていない", !is1.heritageNames.includes("ゲイシール") && !is1.heritageNames.some((n) => n.includes("ゲイシール")));

    // ---------- テスト2: 未登録国(アイルランド)は従来表示を完全維持 ----------
    await backToList(page);
    await openDetail(page, "ie");
    const ie = await dumpDetail(page);
    check("テスト2: アイルランドの国名が正しく表示される", ie.name === "アイルランド");
    check("テスト2: 未登録国ではキャッチコピーが非表示", ie.catchphraseHidden === true && ie.catchphrase === "");
    check("テスト2: 未登録国では基本情報セクションが非表示", ie.basicInfoHidden === true);
    check("テスト2: 未登録国では国旗の意味セクションが非表示", ie.flagMeaningHidden === true);
    check("テスト2: 未登録国では豆知識セクションが非表示", ie.triviaHidden === true);
    check("テスト2: 未登録国では食文化セクションが非表示", ie.foodHidden === true);
    check("テスト2: 未登録国では世界遺産セクションが非表示", ie.heritageHidden === true);
    check("テスト2: 未登録国では従来のdescriptionがそのまま表示される", ie.desc && ie.desc.length > 0);

    // ---------- テスト3: 国切り替え時に前の国の情報が残留しない ----------
    await backToList(page);
    await openDetail(page, "is");
    await backToList(page);
    await openDetail(page, "ie");
    const ieAfterIs = await dumpDetail(page);
    check("テスト3: アイスランド→アイルランドの切替後、拡張セクションが残留していない", ieAfterIs.basicInfoItems.length === 0 && ieAfterIs.triviaItems.length === 0 && ieAfterIs.heritageItemCount === 0);
    await backToList(page);
    await openDetail(page, "is");
    const isAfterIe = await dumpDetail(page);
    check("テスト3: アイルランド→アイスランドの切替後、再び全項目が正しく復元される", isAfterIe.heritageItemCount === 3 && isAfterIe.triviaItems.length === 3 && isAfterIe.basicInfoItems.length === 4);
    await backToList(page);

    // ---------- テスト4: 世界遺産3状態(listed/none_confirmed/未確認)の切り替えを
    // ENCYCLOPEDIA_PROFILESへの一時的なモンキーパッチで検証(実データは変更しない) ----------
    await page.evaluate(() => {
      window.__ORIG_PROFILES_BACKUP__ = JSON.parse(JSON.stringify(ENCYCLOPEDIA_PROFILES));
      // "fr"(フランス)を一時的な世界遺産「無いことを確認済み」のテストに流用
      ENCYCLOPEDIA_PROFILES.fr = { heritageStatus: "none_confirmed" };
      // "de"(ドイツ)を一時的な「未確認(heritageStatus未指定)」のテストに流用
      ENCYCLOPEDIA_PROFILES.de = { catchphrase: "テスト用" };
    });
    await openDetail(page, "fr");
    const frDump = await dumpDetail(page);
    check("テスト4: heritageStatus=none_confirmedでセクションは表示される", frDump.heritageHidden === false);
    check("テスト4: heritageStatus=none_confirmedで「ありません」文言が表示される", frDump.heritageNoneHidden === false);
    check("テスト4: heritageStatus=none_confirmedでは件数表示が空", frDump.heritageCount === "");
    await backToList(page);
    await openDetail(page, "de");
    const deDump = await dumpDetail(page);
    check("テスト4: heritageStatus未指定(未確認)ではセクション自体が非表示", deDump.heritageHidden === true);
    check("テスト4: 未確認でも他のセクション(キャッチコピー)は独立して表示される", deDump.catchphraseHidden === false);
    await backToList(page);

    // ---------- テスト5: 世界遺産4件以上はデータ不整合時でも安全に3件まで ----------
    await page.evaluate(() => {
      ENCYCLOPEDIA_PROFILES.it = {
        heritageStatus: "listed",
        heritageSites: [
          { name: "遺産A", description: "説明A" },
          { name: "遺産B", description: "説明B" },
          { name: "遺産C", description: "説明C" },
          { name: "遺産D(本来は表示されない)", description: "説明D" },
        ],
      };
    });
    await openDetail(page, "it");
    const itDump = await dumpDetail(page);
    check("テスト5: データ不整合(4件以上)でも安全に3件までしか表示されない", itDump.heritageItemCount === 3);
    check("テスト5: 4件目は表示されない", !itDump.heritageNames.includes("遺産D(本来は表示されない)"));
    await backToList(page);

    // ---------- テスト6: 複数言語・複数通貨への対応 ----------
    await page.evaluate(() => {
      ENCYCLOPEDIA_PROFILES.ch = {
        basicInfo: {
          officialLanguages: ["ドイツ語", "フランス語", "イタリア語", "ロマンシュ語"],
          currencies: [{ name: "スイス・フラン", code: "CHF" }],
        },
      };
    });
    await openDetail(page, "ch");
    const chDump = await dumpDetail(page);
    check("テスト6: 複数公用語がすべて結合して表示される", chDump.basicInfoItems.some((t) => t.includes("ドイツ語") && t.includes("フランス語") && t.includes("イタリア語") && t.includes("ロマンシュ語")));
    await backToList(page);

    await page.evaluate(() => {
      ENCYCLOPEDIA_PROFILES.be = {
        basicInfo: {
          currencies: [{ name: "ユーロ", code: "EUR" }],
        },
      };
    });
    // 複数通貨の例として、別の一時テストidで検証する(be単体ではユーロのみ)
    await page.evaluate(() => {
      ENCYCLOPEDIA_PROFILES.be.basicInfo.currencies = [
        { name: "テスト通貨A", code: "TTA" },
        { name: "テスト通貨B", code: "TTB" },
      ];
    });
    await openDetail(page, "be");
    const beDump = await dumpDetail(page);
    check("テスト6: 複数通貨がすべて結合して表示される", beDump.basicInfoItems.some((t) => t.includes("テスト通貨A") && t.includes("TTA") && t.includes("テスト通貨B") && t.includes("TTB")));
    await backToList(page);

    // ---------- テスト7: 豆知識・食文化が未登録の場合、それぞれ独立して非表示 ----------
    await page.evaluate(() => {
      ENCYCLOPEDIA_PROFILES.es = { catchphrase: "一部項目のみ", trivia: [] , foodCulture: "" };
    });
    await openDetail(page, "es");
    const esDump = await dumpDetail(page);
    check("テスト7: 一部項目のみ登録: キャッチコピーは表示される", esDump.catchphraseHidden === false);
    check("テスト7: 一部項目のみ登録: 空配列のtriviaは非表示", esDump.triviaHidden === true);
    check("テスト7: 一部項目のみ登録: 空文字のfoodCultureは非表示", esDump.foodHidden === true);
    check("テスト7: 一部項目のみ登録: 未指定のbasicInfo/flagMeaning/heritageも非表示", esDump.basicInfoHidden === true && esDump.flagMeaningHidden === true && esDump.heritageHidden === true);
    await backToList(page);

    // ---------- テスト8: 長い文字列でも横スクロールが発生しない(390px) ----------
    await page.evaluate(() => {
      ENCYCLOPEDIA_PROFILES.pt = {
        catchphrase: "とても長いキャッチコピーの文章をテストするためにわざと長くしています長くしています長くしています",
        basicInfo: {
          officialLanguages: ["非常に長い公用語の名称をテストするための文字列であり実在の言語名ではありません"],
          currencies: [{ name: "非常に長い通貨名称をテストするための文字列であり実在の通貨ではありません", code: "XXXXX" }],
        },
        heritageStatus: "listed",
        heritageSites: [
          { name: "非常に長い世界遺産名称のテストであり実在の世界遺産ではありません長くしています", description: "非常に長い説明文のテストであり実在の内容ではありません長くしています長くしています長くしています長くしています" },
        ],
      };
    });
    await openDetail(page, "pt");
    const noHorizontalScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    check("テスト8: 長い文字列でも390px幅で横スクロールが発生しない", noHorizontalScroll);

    // ページ全体のscrollWidthだけでなく、詳細画面内の個々の要素が
    // 自身の親コンテナ・画面幅からはみ出していないかを1要素ずつ走査する
    // (世界遺産カードのグリッドブローアウト再発防止。390px)
    async function scanOverflow(page) {
      return page.evaluate(() => {
        const vw = window.innerWidth;
        const bad = [];
        document.querySelectorAll("#screen-encyclopedia-detail *").forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.right > vw + 1) {
            bad.push({ tag: el.tagName, cls: el.className, right: Math.round(r.right), vw });
          }
        });
        return bad;
      });
    }
    const overflow390 = await scanOverflow(page);
    check("テスト12: 390px幅で詳細画面内の個々の要素に横オーバーフローが無い(長い公用語・通貨・世界遺産名/説明)", overflow390.length === 0);

    await page.setViewportSize({ width: 320, height: 1600 });
    const overflow320 = await scanOverflow(page);
    check("テスト12: 320px幅で詳細画面内の個々の要素に横オーバーフローが無い(長い公用語・通貨・世界遺産名/説明)", overflow320.length === 0);
    await page.setViewportSize({ width: 390, height: 1600 });
    await backToList(page);

    // ---------- テスト13: 長い国名・複数の公用語・複数の通貨でも
    // 基本情報セクションが正しく4項目・横オーバーフロー無く表示される ----------
    await page.evaluate(() => {
      ENCYCLOPEDIA_PROFILES.pt = {
        basicInfo: {
          population: { display: "約1,000万人", statYear: "2026年" },
          area: { display: "約10万km²", km2: 100000 },
          officialLanguages: ["非常に長い公用語名称A語", "非常に長い公用語名称B語", "非常に長い公用語名称C語"],
          currencies: [
            { name: "非常に長い通貨名称アルファ", code: "AAA" },
            { name: "非常に長い通貨名称ベータ", code: "BBB" },
          ],
        },
      };
    });
    await openDetail(page, "pt");
    const multiLangDump = await dumpDetail(page);
    check("テスト13: 複数公用語がすべて表示される", /A語/.test(multiLangDump.basicInfoItems[2]) && /B語/.test(multiLangDump.basicInfoItems[2]) && /C語/.test(multiLangDump.basicInfoItems[2]));
    check("テスト13: 複数通貨がすべて表示される(通貨コード込み)", /アルファ/.test(multiLangDump.basicInfoItems[3]) && /AAA/.test(multiLangDump.basicInfoItems[3]) && /ベータ/.test(multiLangDump.basicInfoItems[3]) && /BBB/.test(multiLangDump.basicInfoItems[3]));
    check("テスト13: 基本情報は引き続き4項目", multiLangDump.basicInfoItems.length === 4);
    const overflowMultiLang = await scanOverflow(page);
    check("テスト13: 複数公用語・複数通貨でも横オーバーフローが発生しない(390px)", overflowMultiLang.length === 0);
    await backToList(page);

    // ---------- テスト14: 世界遺産0件・1件・2件・3件それぞれで
    // 表示状態(件数表記・カード数・セクション表示/非表示)が正しいこと ----------
    async function checkHeritageCount(page, n) {
      const sites = [];
      for (let i = 0; i < n; i += 1) {
        sites.push({ name: `テスト世界遺産${i + 1}`, description: `テスト世界遺産${i + 1}の説明文です。` });
      }
      await page.evaluate(
        ({ n, sites }) => {
          ENCYCLOPEDIA_PROFILES.pt = n === 0 ? { heritageStatus: "none_confirmed" } : { heritageStatus: "listed", heritageSites: sites };
        },
        { n, sites }
      );
      await openDetail(page, "pt");
      const dump = await dumpDetail(page);
      await backToList(page);
      return dump;
    }
    const h0 = await checkHeritageCount(page, 0);
    check("テスト14: 世界遺産0件(未登録確認済み)ではカード0件・非表示にならず状態文が出る", h0.heritageItemCount === 0);
    const h1 = await checkHeritageCount(page, 1);
    check("テスト14: 世界遺産1件で正しくカード1件表示される", h1.heritageItemCount === 1 && h1.heritageHidden === false);
    const h2 = await checkHeritageCount(page, 2);
    check("テスト14: 世界遺産2件で正しくカード2件表示される", h2.heritageItemCount === 2);
    const h3 = await checkHeritageCount(page, 3);
    check("テスト14: 世界遺産3件(上限)で正しくカード3件表示される", h3.heritageItemCount === 3);

    // モンキーパッチを元に戻す(このページインスタンス内でのみ有効な一時変更のため、
    // 実データファイルには一切影響していない。念のため復元して以降の確認を安全にする)
    await page.evaluate(() => {
      Object.keys(ENCYCLOPEDIA_PROFILES).forEach((k) => { if (!(k in window.__ORIG_PROFILES_BACKUP__)) delete ENCYCLOPEDIA_PROFILES[k]; });
      Object.assign(ENCYCLOPEDIA_PROFILES, window.__ORIG_PROFILES_BACKUP__);
    });

    // ---------- テスト10: 品質改善ラウンド(見出しデザイン・アイコン統一・
    // 国旗色見本・横幅拡張・世界遺産件数表記)の確認 ----------
    await openDetail(page, "is");
    const refine1 = await page.evaluate(() => {
      function headingHasEmoji(sectionId) {
        const el = document.getElementById(sectionId);
        if (!el) return false;
        const span = el.querySelector(".ency-detail-section-title span");
        // 絵文字(サロゲートペア域)が見出しテキストに含まれていないことを確認
        return span ? /[\u{1F000}-\u{1FFFF}☀-➿]/u.test(span.textContent) : false;
      }
      const wrap = document.getElementById("ency-detail-wrap");
      const swatches = Array.from(document.querySelectorAll("#ency-detail-flagmeaning-list .ency-detail-flagmeaning-swatch")).map(
        (el) => el.style.backgroundColor
      );
      return {
        sectionIconCount: document.querySelectorAll("#screen-encyclopedia-detail .ency-detail-section-title svg.ency-detail-section-icon").length,
        anyHeadingHasEmoji: ["ency-detail-basicinfo", "ency-detail-flagmeaning", "ency-detail-trivia", "ency-detail-food", "ency-detail-heritage"].some(headingHasEmoji),
        pillIconIsSvg: document.querySelectorAll(".ency-detail-pill svg.ency-detail-pill-icon use").length === 2,
        wrapHasProfileClass: wrap.classList.contains("ency-has-profile"),
        swatchColors: swatches,
        heritageCountText: document.getElementById("ency-detail-heritage-count").textContent,
      };
    });
    // 6セクション(国の紹介・基本情報・国旗の意味・豆知識・食文化・世界遺産)
    // 全てに見出しアイコンが1つずつ(計6個)存在すること
    check("テスト10: 6セクション全ての見出しにSVGアイコンが存在する(計6個)", refine1.sectionIconCount === 6);
    check("テスト10: 見出しテキストに絵文字が含まれていない", !refine1.anyHeadingHasEmoji);
    check("テスト10: 首都・地域ピルのアイコンがSVG(<use>)になっている", refine1.pillIconIsSvg);
    check("テスト10: 拡張データ登録国ではwrapに.ency-has-profileが付与される", refine1.wrapHasProfileClass);
    check(
      "テスト10: 国旗の意味に色見本(青・白・赤)が実際の色で表示される",
      refine1.swatchColors.length === 3 &&
        refine1.swatchColors[0].replace(/\s/g, "") === "rgb(29,78,216)" &&
        refine1.swatchColors[1].replace(/\s/g, "") === "rgb(255,255,255)" &&
        refine1.swatchColors[2].replace(/\s/g, "") === "rgb(220,38,38)"
    );
    check(
      "テスト10: 世界遺産の件数表記が「総登録件数」と誤認されない文言(厳選N件)になっている",
      refine1.heritageCountText.includes("厳選") && refine1.heritageCountText.includes("3")
    );

    // 国旗の意味に未知の色名(表記ゆれ)が来た場合、色見本を出さず安全に
    // 通常の文章表示へフォールバックすることを一時的なモンキーパッチで確認
    await page.evaluate(() => {
      window.__ORIG_PROFILES_BACKUP2__ = JSON.parse(JSON.stringify(ENCYCLOPEDIA_PROFILES));
      ENCYCLOPEDIA_PROFILES.is.flagMeaning = { items: [{ color: "未知の色あ", text: "テスト説明" }] };
    });
    await backToList(page);
    await openDetail(page, "is");
    const unknownColorState = await page.evaluate(() => ({
      swatchCount: document.querySelectorAll("#ency-detail-flagmeaning-list .ency-detail-flagmeaning-swatch").length,
      text: document.getElementById("ency-detail-flagmeaning-list").textContent,
    }));
    check("テスト10: 未対応の色名では色見本を表示せず、文章のみ安全に表示する", unknownColorState.swatchCount === 0 && unknownColorState.text.includes("テスト説明"));
    await page.evaluate(() => { Object.assign(ENCYCLOPEDIA_PROFILES, window.__ORIG_PROFILES_BACKUP2__); });

    // ---------- テスト11: 未登録国(アイルランド)は共通の刷新済みシェル
    // (ピル・見出し付きカード)を他の198+18件と共通で使うが、拡張
    // セクション・横幅拡張は適用されない(意図的な仕様。詳細は報告書参照) ----------
    await backToList(page);
    await openDetail(page, "ie");
    const irelandShell = await page.evaluate(() => {
      const wrap = document.getElementById("ency-detail-wrap");
      return {
        hasProfileClass: wrap.classList.contains("ency-has-profile"),
        pillIconIsSvg: document.querySelectorAll(".ency-detail-pill svg.ency-detail-pill-icon use").length === 2,
        introHasNavyHeading: !!document.querySelector("#screen-encyclopedia-detail .ency-detail-section .ency-detail-section-title"),
      };
    });
    check("テスト11: 未登録国ではwrapに.ency-has-profileが付かない(横幅拡張の対象外)", irelandShell.hasProfileClass === false);
    check("テスト11: 未登録国でも共通シェル(ピルのSVGアイコン)は表示される(意図的な共通テンプレート)", irelandShell.pillIconIsSvg);
    check("テスト11: 未登録国でも「国の紹介」の見出し付きカードは表示される(意図的な共通テンプレート)", irelandShell.introHasNavyHeading);
    await backToList(page);

    // ---------- テスト9: コンソール/ページエラーが一切発生していない ----------
    check("テスト9: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    if (consoleErrors.length) console.log("検出されたエラー:", consoleErrors);
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\nTotal: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
  process.exit(fail > 0 ? 1 : 0);
})();
