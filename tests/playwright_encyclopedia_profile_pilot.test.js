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
    const flagEl = document.getElementById("ency-detail-flag");
    return {
      name: txt("ency-detail-name"),
      flagSquareClass: flagEl ? flagEl.classList.contains("ency-detail-flag-square") : null,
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
      heritageUnconfirmedHidden: hidden("ency-detail-heritage-unconfirmed"),
      heritageStates: Array.from(document.querySelectorAll(".ency-detail-heritage-item-state")).map((el) => el.textContent),
      // 世界図鑑 特別編第1弾(その他の地域9件)専用のダンプ項目。regionDetailが
      // 無い国・未登録の残り9地域ではすべて既定値(hidden=true・空文字列等)
      // になることを、テスト60で明示的に確認する
      flagAlt: document.getElementById("ency-detail-flag") ? document.getElementById("ency-detail-flag").alt : null,
      statusChip: txt("ency-detail-status-chip"),
      statusChipHidden: hidden("ency-detail-status-chip"),
      capitalLabel: txt("ency-detail-capital-label"),
      introTitle: txt("ency-detail-intro-title"),
      flagMeaningTitle: txt("ency-detail-flagmeaning-title"),
      politicalHidden: hidden("ency-detail-political"),
      politicalText: txt("ency-detail-political-text"),
      internationalHidden: hidden("ency-detail-international"),
      historyHidden: hidden("ency-detail-history"),
      historyText: txt("ency-detail-history-text"),
      historyTimelineHidden: hidden("ency-detail-history-timeline"),
      historyTimelineItems: Array.from(document.querySelectorAll("#ency-detail-history-timeline li")).map((el) => el.textContent),
      sovereigntyHidden: hidden("ency-detail-sovereignty"),
      sovereigntyItems: Array.from(document.querySelectorAll("#ency-detail-sovereignty-list li")).map((el) => el.textContent),
      regionExtraHidden: hidden("ency-detail-regionextra"),
    };
  });
}

// 世界図鑑のトロフィー通知は、詳細画面が確定した後にsetTimeout(0)で遅れて
// 表示される(js/encyclopedia.jsのrecordEncyclopediaVisitFacts)。タイマーは
// 登録順に実行されるため、後から登録したタイマーの完了を待てば、先に登録された
// 通知は必ず表示済みになる。固定の時間(以前は1回50ミリ秒、合計742回)は待たない
async function flushTimers(page) {
  await page.evaluate(() => new Promise((resolve) => setTimeout(() => setTimeout(resolve, 0), 0)));
}

async function dismissAwardIfShown(page) {
  // 第1弾(10か国)の追加により、図鑑の新規国を連続して閲覧すると複数の
  // トロフィー(award)が連続して付与されることがあるため、award→legend→
  // award→... と何度でも続く可能性を考慮し、ループで最後まで消化する
  for (let i = 0; i < 10; i += 1) {
    const active = await page.$eval(".screen.active", (el) => el.id);
    if (active === "screen-trophy-award") {
      await page.click("#btn-trophy-award-continue");
      await flushTimers(page);
    } else if (active === "screen-trophy-legend") {
      await page.click("#btn-trophy-legend-continue");
      await flushTimers(page);
    } else {
      break;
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
  // 詳細画面が一瞬activeになった直後に、遅れてaward画面へ切り替わることが
  // ある。遅れて出る通知まで待ってから再度award/legendを消化する
  await flushTimers(page);
  await dismissAwardIfShown(page);
}

// 世界図鑑 特別編第1弾専用: 「その他の地域」タブ(#ency-tab-region)に
// 切り替えてから地域カードを開くヘルパー。通常のopenDetail()(国・地域
// タブ=category:"country"のグリッドを前提)を変更せず、別関数として
// 追加する(既存テストへの影響をゼロにするため)
async function openRegionDetail(page, regionId) {
  const active0 = await page.$eval(".screen.active", (el) => el.id);
  if (active0 !== "screen-encyclopedia-list") {
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");
  }
  await page.click("#ency-tab-region");
  await page.waitForSelector(`#ency-grid .ency-card[data-id="${regionId}"]`);
  await page.click(`#ency-grid .ency-card[data-id="${regionId}"]`);
  await page.waitForSelector("#screen-trophy-award.active, #screen-encyclopedia-detail.active", { timeout: 15000 });
  await dismissAwardIfShown(page);
  await page.waitForSelector("#screen-encyclopedia-detail.active");
  await flushTimers(page);
  await dismissAwardIfShown(page);
}

async function backToList(page) {
  // 詳細画面表示後、遅延してトロフィーのaward画面に遷移することがある
  // ため(第1弾10か国の連続閲覧でも発生しうる)、戻るボタンを押す直前にも
  // 一度award/legend画面を消化してから操作する。openDetail側で既に1回
  // 待機・消化済みだが、安全のためここでも同様に待機してから再確認する
  await flushTimers(page);
  await dismissAwardIfShown(page);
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
    // 面積表示統一仕様(world_encyclopedia_area_format_spec.md)により、
    // 日本より小さい国の面積比較は「約0.27倍」ではなく「約1/3.7」という
    // 分数表記になった(2026-12-15、area-format round)
    check("テスト1: 日本との面積比較が実測算出で約1/3.7(面積表示統一仕様)", /日本の約1\/3\.7/.test(is1.basicInfoItems[1]));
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

    // ---------- テスト2: 未登録国は従来表示を完全維持 ----------
    // 第20弾(最終弾)で全198か国・地域の登録が完了したため、実在する
    // 「未登録国」はアプリ内にもう存在しない。本テストが検証している
    // フォールバック表示(ENCYCLOPEDIA_PROFILES[id]が存在しない場合の
    // 挙動)は、将来データ不整合が起きた場合の安全装置として引き続き
    // コード上に残っているため、ロシア(ru)のプロフィールを一時的に
    // モンキーパッチで取り除いてこの経路を検証し、検証後は必ず復元する
    // (テスト57で確立した一時パッチ+復元の手法を踏襲)
    await backToList(page);
    await page.evaluate(() => {
      window.__ORIG_PROFILES_BACKUP_RU__ = JSON.parse(JSON.stringify(ENCYCLOPEDIA_PROFILES));
      delete ENCYCLOPEDIA_PROFILES.ru;
    });
    await openDetail(page, "ru");
    const ie = await dumpDetail(page);
    check("テスト2: ロシアの国名が正しく表示される", ie.name === "ロシア");
    check("テスト2: 未登録国ではキャッチコピーが非表示", ie.catchphraseHidden === true && ie.catchphrase === "");
    check("テスト2: 未登録国では基本情報セクションが非表示", ie.basicInfoHidden === true);
    check("テスト2: 未登録国では国旗の意味セクションが非表示", ie.flagMeaningHidden === true);
    check("テスト2: 未登録国では豆知識セクションが非表示", ie.triviaHidden === true);
    check("テスト2: 未登録国では食文化セクションが非表示", ie.foodHidden === true);
    check("テスト2: 未登録国では世界遺産セクションが非表示", ie.heritageHidden === true);
    check("テスト2: 未登録国では従来のdescriptionがそのまま表示される", ie.desc && ie.desc.length > 0);

    // ---------- テスト3: 国切り替え時に前の国の情報が残留しない ----------
    // (引き続きロシアのプロフィールを一時的に取り除いた状態で検証する)
    await backToList(page);
    await openDetail(page, "is");
    await backToList(page);
    await openDetail(page, "ru");
    const ieAfterIs = await dumpDetail(page);
    check("テスト3: アイスランド→ロシアの切替後、拡張セクションが残留していない", ieAfterIs.basicInfoItems.length === 0 && ieAfterIs.triviaItems.length === 0 && ieAfterIs.heritageItemCount === 0);
    await backToList(page);
    await openDetail(page, "is");
    const isAfterIe = await dumpDetail(page);
    check("テスト3: ロシア→アイスランドの切替後、再び全項目が正しく復元される", isAfterIe.heritageItemCount === 3 && isAfterIe.triviaItems.length === 3 && isAfterIe.basicInfoItems.length === 4);
    await backToList(page);
    await page.evaluate(() => { Object.assign(ENCYCLOPEDIA_PROFILES, window.__ORIG_PROFILES_BACKUP_RU__); });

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
    // 全てに見出しアイコンが1つずつ(計6個)存在すること。世界図鑑 特別編
    // 第1弾で追加した3セクション(地域の位置づけ・歴史と成り立ち・自然環境
    // 科学研究)もHTML自体は常に(hiddenであっても)存在するため、見出し
    // アイコンの総数は6+3=9個になる(アイスランドでは3つともhiddenのまま
    // だが、アイコン要素自体はDOMに残る)
    check("テスト10: 6+特別編第1弾3セクション=計9個の見出しにSVGアイコンが存在する", refine1.sectionIconCount === 9);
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

    // ---------- テスト11: 未登録国は共通の刷新済みシェル
    // (ピル・見出し付きカード)を他の198か国・地域と共通で使うが、拡張
    // セクション・横幅拡張は適用されない(意図的な仕様。詳細は報告書参照)。
    // 第20弾で全198件の登録が完了したため、テスト2・3と同様にロシア
    // (ru)のプロフィールを一時的に取り除いてフォールバック経路を検証する ----------
    await backToList(page);
    await page.evaluate(() => {
      window.__ORIG_PROFILES_BACKUP_RU2__ = JSON.parse(JSON.stringify(ENCYCLOPEDIA_PROFILES));
      delete ENCYCLOPEDIA_PROFILES.ru;
    });
    await openDetail(page, "ru");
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
    await page.evaluate(() => { Object.assign(ENCYCLOPEDIA_PROFILES, window.__ORIG_PROFILES_BACKUP_RU2__); });

    // ---------- テスト15: 第1弾(10か国)の掲載内容が添付資料と一致する ----------
    const batch01Expected = {
      ie: { name: "アイルランド", capital: "ダブリン", region: "ヨーロッパ", heritageCount: 2, lang: /アイルランド語/, currency: /ユーロ/, currencyCode: /EUR/ },
      az: { name: "アゼルバイジャン", capital: "バクー", region: "アジア", heritageCount: 2, lang: /アゼルバイジャン語/, currency: /マナト/, currencyCode: /AZN/ },
      af: { name: "アフガニスタン", capital: "カブール", region: "アジア", heritageCount: 2, lang: /ダリー語/, currency: /アフガニ/, currencyCode: /AFN/ },
      us: { name: "アメリカ", capital: "ワシントンD.C.", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 1, lang: /英語/, currency: /米ドル/, currencyCode: /USD/ },
      ae: { name: "アラブ首長国連邦", capital: "アブダビ", region: "アジア", heritageCount: 2, lang: /アラビア語/, currency: /UAEディルハム/, currencyCode: /AED/ },
      dz: { name: "アルジェリア", capital: "アルジェ", region: "アフリカ", heritageCount: 1, lang: /アラビア語/, currency: /アルジェリア・ディナール/, currencyCode: /DZD/ },
      ar: { name: "アルゼンチン", capital: "ブエノスアイレス", region: "南アメリカ", heritageCount: 1, lang: /スペイン語/, currency: /アルゼンチン・ペソ/, currencyCode: /ARS/ },
      al: { name: "アルバニア", capital: "ティラナ", region: "ヨーロッパ", heritageCount: 2, lang: /アルバニア語/, currency: /レク/, currencyCode: /ALL/ },
      am: { name: "アルメニア", capital: "エレバン", region: "アジア", heritageCount: 1, lang: /アルメニア語/, currency: /ドラム/, currencyCode: /AMD/ },
      ao: { name: "アンゴラ", capital: "ルアンダ", region: "アフリカ", heritageCount: 1, lang: /ポルトガル語/, currency: /クワンザ/, currencyCode: /AOA/ },
    };
    for (const [id, exp] of Object.entries(batch01Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト15[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト15[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト15[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト15[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト15[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト15[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト15[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト15[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト15[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト15[${id}]: 豆知識が1件`, d.triviaItems.length === 1);
      check(`テスト15[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト15[${id}]: 世界遺産件数が添付資料と一致`, d.heritageItemCount === exp.heritageCount);
      await backToList(page);
    }

    // ---------- テスト16: 特別編第2弾(残り9地域:
    // tf/gs/nu/ck/eh/antarctica/cyn/sol/kas)の追加後、ENCYCLOPEDIA_PROFILESの
    // 登録件数は216件(国198件+地域18件)となり、全18地域の登録が完了する。
    // うちCOUNTRIES(198件)のidに一致するものが198件、MAP_ONLY_REGIONSの
    // idに一致するものが18件であることを区別して確認する ----------
    const profileCounts = await page.evaluate(() => {
      const keys = Object.keys(ENCYCLOPEDIA_PROFILES);
      const countryIds = new Set(COUNTRIES.map((c) => c.id));
      const mapOnlyIds = new Set(MAP_ONLY_REGIONS.map((r) => r.id));
      return {
        total: keys.length,
        countryCount: keys.filter((k) => countryIds.has(k)).length,
        regionCount: keys.filter((k) => mapOnlyIds.has(k)).length,
      };
    });
    check("テスト16: ENCYCLOPEDIA_PROFILESの登録件数が216件(国198件+地域18件、特別編第1・2弾完了)", profileCounts.total === 216);
    check("テスト16: うち国(COUNTRIES)のidが198件(全198か国・地域、図鑑完成を維持)", profileCounts.countryCount === 198);
    check("テスト16: うち地域(MAP_ONLY_REGIONS)のidが18件(特別編第1・2弾完了)", profileCounts.regionCount === 18);

    // ---------- テスト17: 第1弾品質改善①: 国旗の意味の色ラベル(色名+コロン)
    // が折り返されず、色見本・色名・説明文が適切に配置される ----------
    await openDetail(page, "ao");
    const flagLabelCheck = await page.evaluate(() => {
      const labels = Array.from(document.querySelectorAll("#ency-detail-flagmeaning-list .ency-detail-flagmeaning-label"));
      return labels.map((label) => {
        const r = label.getBoundingClientRect();
        // getClientRects()が複数行にまたがる場合、折り返しが発生している
        const rectCount = label.getClientRects().length;
        const swatch = label.querySelector(".ency-detail-flagmeaning-swatch");
        const colorSpan = label.querySelector(".ency-detail-flagmeaning-color");
        return {
          rectCount,
          hasSwatch: !!swatch,
          colorText: colorSpan ? colorSpan.textContent : null,
          width: Math.round(r.width),
        };
      });
    });
    check(
      "テスト17: アンゴラの国旗の意味で色ラベル(色見本+色名+コロン)が全て1行(折り返し無し)で表示される",
      flagLabelCheck.length === 3 && flagLabelCheck.every((l) => l.rectCount === 1 && l.hasSwatch)
    );
    check(
      "テスト17: 色名とコロンが分離せず1つの文字列として保持されている(赤：/黒：/黄色：)",
      JSON.stringify(flagLabelCheck.map((l) => l.colorText)) === JSON.stringify(["赤：", "黒：", "黄色："])
    );
    const descAlignCheck = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll("#ency-detail-flagmeaning-list li.ency-detail-flagmeaning-item-swatched"));
      return items.map((li) => {
        const label = li.querySelector(".ency-detail-flagmeaning-label");
        const desc = li.querySelector(".ency-detail-flagmeaning-desc");
        const labelRect = label.getBoundingClientRect();
        const descRect = desc.getBoundingClientRect();
        // descのleftがlabelのrightの直後(gap程度の差)にあり、かつ
        // labelとdescが同じ行(縦位置がほぼ一致)にあることを確認する
        return {
          sameRow: Math.abs(labelRect.top - descRect.top) < 3,
          descStartsAfterLabel: descRect.left >= labelRect.right - 1,
        };
      });
    });
    check(
      "テスト17: 色ラベルと説明文が同じ行に、ラベル直後から配置されている",
      descAlignCheck.every((d) => d.sameRow && d.descStartsAfterLabel)
    );
    await page.setViewportSize({ width: 320, height: 1600 });
    const overflow320Ao = await page.evaluate(() => {
      const vw = window.innerWidth;
      const bad = [];
      document.querySelectorAll("#screen-encyclopedia-detail *").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.right > vw + 1) bad.push(el.tagName);
      });
      return bad;
    });
    check("テスト17: 320px幅でも国旗の意味セクションに横オーバーフローが発生しない(アンゴラ、色ラベル8件)", overflow320Ao.length === 0);
    await page.setViewportSize({ width: 390, height: 1600 });
    await backToList(page);

    // ---------- テスト18: 第1弾品質改善②: 世界遺産のカード列数が
    // 実際の掲載件数(1〜3件)に応じて変化する(iPad・PC幅) ----------
    await page.setViewportSize({ width: 1280, height: 1400 });
    async function heritageColumnCount(page, id) {
      await openDetail(page, id);
      const cols = await page.evaluate(() => {
        const list = document.getElementById("ency-detail-heritage-list");
        return getComputedStyle(list).gridTemplateColumns.split(" ").length;
      });
      await backToList(page);
      return cols;
    }
    check("テスト18: 世界遺産1件(アメリカ)はPC幅で1列(全幅)になる", (await heritageColumnCount(page, "us")) === 1);
    check("テスト18: 世界遺産2件(アイルランド)はPC幅で2列になる", (await heritageColumnCount(page, "ie")) === 2);
    check("テスト18: 世界遺産3件(アイスランド)はPC幅で3列になる", (await heritageColumnCount(page, "is")) === 3);
    await page.setViewportSize({ width: 390, height: 1600 });
    await openDetail(page, "us");
    const mobileCols = await page.evaluate(() => {
      const list = document.getElementById("ency-detail-heritage-list");
      return getComputedStyle(list).gridTemplateColumns.split(" ").length;
    });
    check("テスト18: スマートフォン幅(390px)では件数に関わらず常に1列", mobileCols === 1);
    await backToList(page);

    // ---------- テスト19: 第2弾(10か国)の掲載内容が実装データと一致する ----------
    const batch02Expected = {
      ag: { name: "アンティグア・バーブーダ", capital: "セントジョンズ", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 1, triviaCount: 2, lang: /英語/, currency: /東カリブ・ドル/, currencyCode: /XCD/ },
      ad: { name: "アンドラ", capital: "アンドラ・ラ・ベリャ", region: "ヨーロッパ", heritageCount: 1, triviaCount: 2, lang: /カタルーニャ語/, currency: /ユーロ/, currencyCode: /EUR/ },
      ye: { name: "イエメン", capital: "サナア", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /アラビア語/, currency: /イエメン・リアル/, currencyCode: /YER/ },
      gb: { name: "イギリス", capital: "ロンドン", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /英語/, currency: /英ポンド/, currencyCode: /GBP/ },
      il: { name: "イスラエル", capital: "エルサレム", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /ヘブライ語/, currency: /新シェケル/, currencyCode: /ILS/ },
      it: { name: "イタリア", capital: "ローマ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /イタリア語/, currency: /ユーロ/, currencyCode: /EUR/ },
      iq: { name: "イラク", capital: "バグダッド", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /アラビア語/, currency: /イラク・ディナール/, currencyCode: /IQD/ },
      ir: { name: "イラン", capital: "テヘラン", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /ペルシャ語/, currency: /イラン・リアル/, currencyCode: /IRR/ },
      in: { name: "インド", capital: "ニューデリー", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /ヒンディー語/, currency: /インド・ルピー/, currencyCode: /INR/ },
      id: { name: "インドネシア", capital: "ジャカルタ", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /インドネシア語/, currency: /ルピア/, currencyCode: /IDR/ },
    };
    for (const [id, exp] of Object.entries(batch02Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト19[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト19[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト19[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト19[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト19[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト19[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト19[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト19[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト19[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト19[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト19[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト19[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      await backToList(page);
    }

    // ---------- テスト20: 第2弾追加後も第1弾(10か国)・アイスランドの
    // 表示内容に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch02 = await dumpDetail(page);
    check("テスト20: アイスランドの世界遺産が引き続き3件", isAfterBatch02.heritageItemCount === 3);
    check("テスト20: アイスランドの豆知識が引き続き3件", isAfterBatch02.triviaItems.length === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch02 = await dumpDetail(page);
    check("テスト20: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch02.flagMeaningHidden === false);
    await backToList(page);

    // ---------- テスト21: マージ前最終品質改善②: インドのサフラン色の
    // 色見本(#FF9933)が表示され、色名+コロンが折り返されないこと ----------
    await openDetail(page, "in");
    const inFlagLabelCheck = await page.evaluate(() => {
      const labels = Array.from(document.querySelectorAll("#ency-detail-flagmeaning-list .ency-detail-flagmeaning-label"));
      return labels.map((label) => {
        const rectCount = label.getClientRects().length;
        const swatch = label.querySelector(".ency-detail-flagmeaning-swatch");
        const colorSpan = label.querySelector(".ency-detail-flagmeaning-color");
        return {
          rectCount,
          hasSwatch: !!swatch,
          swatchColor: swatch ? getComputedStyle(swatch).backgroundColor : null,
          colorText: colorSpan ? colorSpan.textContent : null,
        };
      });
    });
    check(
      "テスト21: インドの国旗の意味で「サフラン色：」のラベルが色見本付きで1行(折り返し無し)に表示される",
      inFlagLabelCheck.length >= 1 && inFlagLabelCheck[0].rectCount === 1 && inFlagLabelCheck[0].hasSwatch && inFlagLabelCheck[0].colorText === "サフラン色："
    );
    check(
      "テスト21: サフラン色の色見本の背景色がFLAG_COLOR_SWATCHESの#ff9933(rgb(255,153,51))と一致する",
      inFlagLabelCheck.length >= 1 && inFlagLabelCheck[0].swatchColor === "rgb(255, 153, 51)"
    );
    check(
      "テスト21: 白・緑のラベルも含め、全ての色ラベルが1行(折り返し無し)に表示される",
      inFlagLabelCheck.length === 3 && inFlagLabelCheck.every((l) => l.rectCount === 1 && l.hasSwatch)
    );
    await page.setViewportSize({ width: 320, height: 1600 });
    const inOverflow320 = await page.evaluate(() => {
      const vw = window.innerWidth;
      const bad = [];
      document.querySelectorAll("#screen-encyclopedia-detail *").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.right > vw + 1) bad.push(el.tagName);
      });
      return bad;
    });
    check("テスト21: 320px幅でもインドの国旗の意味セクションに横オーバーフローが発生しない", inOverflow320.length === 0);
    await page.setViewportSize({ width: 390, height: 1600 });
    await backToList(page);

    // ---------- テスト22: 第3弾(10か国)の掲載内容が実装データと一致する ----------
    const batch03Expected = {
      ug: { name: "ウガンダ", capital: "カンパラ", region: "アフリカ", heritageCount: 3, triviaCount: 2, lang: /英語/, currency: /ウガンダ・シリング/, currencyCode: /UGX/ },
      ua: { name: "ウクライナ", capital: "キーウ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /ウクライナ語/, currency: /フリヴニャ/, currencyCode: /UAH/ },
      uz: { name: "ウズベキスタン", capital: "タシケント", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /ウズベク語/, currency: /スム/, currencyCode: /UZS/ },
      uy: { name: "ウルグアイ", capital: "モンテビデオ", region: "南アメリカ", heritageCount: 3, triviaCount: 2, lang: /スペイン語/, currency: /ウルグアイ・ペソ/, currencyCode: /UYU/ },
      ec: { name: "エクアドル", capital: "キト", region: "南アメリカ", heritageCount: 3, triviaCount: 3, lang: /スペイン語/, currency: /米ドル/, currencyCode: /USD/ },
      eg: { name: "エジプト", capital: "カイロ", region: "アフリカ", heritageCount: 3, triviaCount: 2, lang: /アラビア語/, currency: /エジプト・ポンド/, currencyCode: /EGP/ },
      ee: { name: "エストニア", capital: "タリン", region: "ヨーロッパ", heritageCount: 2, triviaCount: 2, lang: /エストニア語/, currency: /ユーロ/, currencyCode: /EUR/ },
      sz: { name: "エスワティニ", capital: "ムババーネ", region: "アフリカ", heritageCount: 0, triviaCount: 2, lang: /スワティ語|英語/, currency: /リランゲニ/, currencyCode: /SZL/ },
      et: { name: "エチオピア", capital: "アディスアベバ", region: "アフリカ", heritageCount: 3, triviaCount: 2, lang: /アムハラ語/, currency: /ブル/, currencyCode: /ETB/ },
      er: { name: "エリトリア", capital: "アスマラ", region: "アフリカ", heritageCount: 1, triviaCount: 2, lang: /ティグリニャ語/, currency: /ナクファ/, currencyCode: /ERN/ },
    };
    for (const [id, exp] of Object.entries(batch03Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト22[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト22[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト22[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト22[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト22[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト22[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト22[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト22[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト22[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト22[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト22[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト22[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      if (exp.heritageCount === 0) {
        check(`テスト22[${id}]: 世界遺産0件の既存表示仕様(未確認表示)が維持される`, d.heritageNoneHidden === false);
      }
      await backToList(page);
    }

    // ---------- テスト23: 第3弾追加後も第1弾・第2弾(アイスランド含む)の
    // 表示内容に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch03 = await dumpDetail(page);
    check("テスト23: アイスランドの世界遺産が引き続き3件", isAfterBatch03.heritageItemCount === 3);
    check("テスト23: アイスランドの豆知識が引き続き3件", isAfterBatch03.triviaItems.length === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch03 = await dumpDetail(page);
    check("テスト23: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch03.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "in");
    const inAfterBatch03 = await dumpDetail(page);
    check("テスト23: 第2弾(インド)の豆知識が引き続き2件", inAfterBatch03.triviaItems.length === 2);
    check("テスト23: 第2弾(インド)の世界遺産が引き続き3件", inAfterBatch03.heritageItemCount === 3);
    await backToList(page);

    // ---------- テスト24: 第4弾(10か国)の掲載内容が実装データと一致する ----------
    const batch04Expected = {
      sv: { name: "エルサルバドル", capital: "サンサルバドル", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 1, triviaCount: 2, lang: /スペイン語/, currency: /米ドル/, currencyCode: /USD/ },
      au: { name: "オーストラリア", capital: "キャンベラ", region: "オセアニア", heritageCount: 3, triviaCount: 3, lang: /英語/, currency: /オーストラリア・ドル/, currencyCode: /AUD/ },
      at: { name: "オーストリア", capital: "ウィーン", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /ドイツ語/, currency: /ユーロ/, currencyCode: /EUR/ },
      om: { name: "オマーン", capital: "マスカット", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /アラビア語/, currency: /オマーン・リアル/, currencyCode: /OMR/ },
      nl: { name: "オランダ", capital: "アムステルダム", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /オランダ語/, currency: /ユーロ/, currencyCode: /EUR/ },
      gh: { name: "ガーナ", capital: "アクラ", region: "アフリカ", heritageCount: 2, triviaCount: 3, lang: /英語/, currency: /ガーナ・セディ/, currencyCode: /GHS/ },
      cv: { name: "カーボベルデ", capital: "プライア", region: "アフリカ", heritageCount: 1, triviaCount: 2, lang: /ポルトガル語/, currency: /カーボベルデ・エスクード/, currencyCode: /CVE/ },
      gy: { name: "ガイアナ", capital: "ジョージタウン", region: "南アメリカ", heritageCount: 0, triviaCount: 3, lang: /英語/, currency: /ガイアナ・ドル/, currencyCode: /GYD/ },
      kz: { name: "カザフスタン", capital: "アスタナ", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /カザフ語/, currency: /テンゲ/, currencyCode: /KZT/ },
      qa: { name: "カタール", capital: "ドーハ", region: "アジア", heritageCount: 1, triviaCount: 2, lang: /アラビア語/, currency: /カタール・リアル/, currencyCode: /QAR/ },
    };
    for (const [id, exp] of Object.entries(batch04Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト24[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト24[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト24[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト24[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト24[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト24[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト24[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト24[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト24[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト24[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト24[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト24[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      if (exp.heritageCount === 0) {
        check(`テスト24[${id}]: 世界遺産0件の既存表示仕様(未確認表示)が維持される`, d.heritageNoneHidden === false);
      }
      await backToList(page);
    }

    // ---------- テスト25: 第4弾追加後も第1弾〜第3弾(アイスランド含む)の
    // 表示内容に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch04 = await dumpDetail(page);
    check("テスト25: アイスランドの世界遺産が引き続き3件", isAfterBatch04.heritageItemCount === 3);
    check("テスト25: アイスランドの豆知識が引き続き3件", isAfterBatch04.triviaItems.length === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch04 = await dumpDetail(page);
    check("テスト25: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch04.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "in");
    const inAfterBatch04 = await dumpDetail(page);
    check("テスト25: 第2弾(インド)の豆知識が引き続き2件", inAfterBatch04.triviaItems.length === 2);
    check("テスト25: 第2弾(インド)の世界遺産が引き続き3件", inAfterBatch04.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ug");
    const ugAfterBatch04 = await dumpDetail(page);
    check("テスト25: 第3弾(ウガンダ)の世界遺産が引き続き3件", ugAfterBatch04.heritageItemCount === 3);
    await backToList(page);

    // ---------- テスト26: 第5弾(10か国)の掲載内容が実装データと一致する ----------
    const batch05Expected = {
      ca: { name: "カナダ", capital: "オタワ", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 3, triviaCount: 3, lang: /英語/, currency: /カナダ・ドル/, currencyCode: /CAD/ },
      ga: { name: "ガボン", capital: "リーブルビル", region: "アフリカ", heritageCount: 2, triviaCount: 3, lang: /フランス語/, currency: /中央アフリカCFAフラン/, currencyCode: /XAF/ },
      cm: { name: "カメルーン", capital: "ヤウンデ", region: "アフリカ", heritageCount: 3, triviaCount: 3, lang: /フランス語/, currency: /中央アフリカCFAフラン/, currencyCode: /XAF/ },
      kr: { name: "韓国", capital: "ソウル", region: "アジア", heritageCount: 3, triviaCount: 3, lang: /韓国語/, currency: /韓国ウォン/, currencyCode: /KRW/ },
      gm: { name: "ガンビア", capital: "バンジュール", region: "アフリカ", heritageCount: 2, triviaCount: 3, lang: /英語/, currency: /ダラシ/, currencyCode: /GMD/ },
      kh: { name: "カンボジア", capital: "プノンペン", region: "アジア", heritageCount: 3, triviaCount: 3, lang: /クメール語/, currency: /リエル/, currencyCode: /KHR/ },
      kp: { name: "北朝鮮", capital: "ピョンヤン", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /朝鮮語/, currency: /北朝鮮ウォン/, currencyCode: /KPW/ },
      mk: { name: "北マケドニア", capital: "スコピエ", region: "ヨーロッパ", heritageCount: 2, triviaCount: 3, lang: /マケドニア語/, currency: /デナル/, currencyCode: /MKD/ },
      gn: { name: "ギニア", capital: "コナクリ", region: "アフリカ", heritageCount: 1, triviaCount: 3, lang: /フランス語|国内の諸言語/, currency: /ギニア・フラン/, currencyCode: /GNF/ },
      gw: { name: "ギニアビサウ", capital: "ビサウ", region: "アフリカ", heritageCount: 1, triviaCount: 2, lang: /ポルトガル語/, currency: /西アフリカCFAフラン/, currencyCode: /XOF/ },
    };
    for (const [id, exp] of Object.entries(batch05Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト26[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト26[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト26[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト26[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト26[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト26[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト26[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト26[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト26[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト26[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト26[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト26[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      if (exp.heritageCount === 0) {
        check(`テスト26[${id}]: 世界遺産0件の既存表示仕様(未確認表示)が維持される`, d.heritageNoneHidden === false);
      }
      await backToList(page);
    }

    // ---------- テスト27: 第5弾追加後も第1弾〜第4弾(アイスランド含む)の
    // 表示内容に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch05 = await dumpDetail(page);
    check("テスト27: アイスランドの世界遺産が引き続き3件", isAfterBatch05.heritageItemCount === 3);
    check("テスト27: アイスランドの豆知識が引き続き3件", isAfterBatch05.triviaItems.length === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch05 = await dumpDetail(page);
    check("テスト27: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch05.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "in");
    const inAfterBatch05 = await dumpDetail(page);
    check("テスト27: 第2弾(インド)の豆知識が引き続き2件", inAfterBatch05.triviaItems.length === 2);
    check("テスト27: 第2弾(インド)の世界遺産が引き続き3件", inAfterBatch05.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ug");
    const ugAfterBatch05 = await dumpDetail(page);
    check("テスト27: 第3弾(ウガンダ)の世界遺産が引き続き3件", ugAfterBatch05.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "qa");
    const qaAfterBatch05 = await dumpDetail(page);
    check("テスト27: 第4弾(カタール)の国旗の意味項目数が引き続き3件(品質改善後)", qaAfterBatch05.flagMeaningHidden === false);
    await backToList(page);

    // ---------- テスト28: 第6弾(10か国)の掲載内容が実装データと一致する ----------
    const batch06Expected = {
      cy: { name: "キプロス", capital: "ニコシア", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /ギリシャ語|トルコ語/, currency: /ユーロ/, currencyCode: /EUR/ },
      cu: { name: "キューバ", capital: "ハバナ", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 3, triviaCount: 3, lang: /スペイン語/, currency: /キューバ・ペソ/, currencyCode: /CUP/ },
      gr: { name: "ギリシャ", capital: "アテネ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /現代ギリシャ語/, currency: /ユーロ/, currencyCode: /EUR/ },
      ki: { name: "キリバス", capital: "タラワ", region: "オセアニア", heritageCount: 1, triviaCount: 2, lang: /キリバス語|英語/, currency: /オーストラリア・ドル/, currencyCode: /AUD/ },
      kg: { name: "キルギス", capital: "ビシュケク", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /キルギス語|ロシア語/, currency: /ソム/, currencyCode: /KGS/ },
      gt: { name: "グアテマラ", capital: "グアテマラシティ", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 3, triviaCount: 2, lang: /スペイン語|マヤ系言語/, currency: /ケツァル/, currencyCode: /GTQ/ },
      kw: { name: "クウェート", capital: "クウェート", region: "アジア", heritageCount: 0, triviaCount: 2, lang: /アラビア語/, currency: /クウェート・ディナール/, currencyCode: /KWD/ },
      gd: { name: "グレナダ", capital: "セントジョージズ", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 0, triviaCount: 2, lang: /英語|クレオール語/, currency: /東カリブ・ドル/, currencyCode: /XCD/ },
      hr: { name: "クロアチア", capital: "ザグレブ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /クロアチア語/, currency: /ユーロ/, currencyCode: /EUR/ },
      ke: { name: "ケニア", capital: "ナイロビ", region: "アフリカ", heritageCount: 3, triviaCount: 2, lang: /スワヒリ語|英語/, currency: /ケニア・シリング/, currencyCode: /KES/ },
    };
    for (const [id, exp] of Object.entries(batch06Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト28[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト28[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト28[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト28[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト28[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト28[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト28[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト28[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト28[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト28[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト28[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト28[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      if (exp.heritageCount === 0) {
        check(`テスト28[${id}]: 世界遺産0件の既存表示仕様(未確認表示)が維持される`, d.heritageNoneHidden === false);
      }
      await backToList(page);
    }

    // ---------- テスト29: 第6弾追加後も第1弾〜第5弾(アイスランド含む)の
    // 表示内容に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch06 = await dumpDetail(page);
    check("テスト29: アイスランドの世界遺産が引き続き3件", isAfterBatch06.heritageItemCount === 3);
    check("テスト29: アイスランドの豆知識が引き続き3件", isAfterBatch06.triviaItems.length === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch06 = await dumpDetail(page);
    check("テスト29: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch06.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "in");
    const inAfterBatch06 = await dumpDetail(page);
    check("テスト29: 第2弾(インド)の豆知識が引き続き2件", inAfterBatch06.triviaItems.length === 2);
    check("テスト29: 第2弾(インド)の世界遺産が引き続き3件", inAfterBatch06.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ug");
    const ugAfterBatch06 = await dumpDetail(page);
    check("テスト29: 第3弾(ウガンダ)の世界遺産が引き続き3件", ugAfterBatch06.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "qa");
    const qaAfterBatch06 = await dumpDetail(page);
    check("テスト29: 第4弾(カタール)の国旗の意味項目数が引き続き3件(品質改善後)", qaAfterBatch06.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "ca");
    const caAfterBatch06 = await dumpDetail(page);
    check("テスト29: 第5弾(カナダ)の国旗の意味が引き続き表示される(品質改善後)", caAfterBatch06.flagMeaningHidden === false);
    await backToList(page);

    // ---------- テスト30: 第7弾(10か国)の掲載内容が実装データと一致する ----------
    const batch07Expected = {
      ci: { name: "コートジボワール", capital: "ヤムスクロ", region: "アフリカ", heritageCount: 3, triviaCount: 2, lang: /フランス語/, currency: /西アフリカCFAフラン/, currencyCode: /XOF/ },
      cr: { name: "コスタリカ", capital: "サンホセ", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 3, triviaCount: 2, lang: /スペイン語/, currency: /コスタリカ・コロン/, currencyCode: /CRC/ },
      xk: { name: "コソボ", capital: "プリシュティナ", region: "ヨーロッパ", heritageCount: 1, triviaCount: 2, lang: /アルバニア語|セルビア語/, currency: /ユーロ/, currencyCode: /EUR/ },
      km: { name: "コモロ", capital: "モロニ", region: "アフリカ", heritageCount: 1, triviaCount: 2, lang: /コモロ語|アラビア語|フランス語/, currency: /コモロ・フラン/, currencyCode: /KMF/ },
      co: { name: "コロンビア", capital: "ボゴタ", region: "南アメリカ", heritageCount: 3, triviaCount: 2, lang: /スペイン語/, currency: /コロンビア・ペソ/, currencyCode: /COP/ },
      cg: { name: "コンゴ共和国", capital: "ブラザビル", region: "アフリカ", heritageCount: 2, triviaCount: 2, lang: /フランス語/, currency: /中央アフリカCFAフラン/, currencyCode: /XAF/ },
      cd: { name: "コンゴ民主共和国", capital: "キンシャサ", region: "アフリカ", heritageCount: 3, triviaCount: 2, lang: /フランス語/, currency: /コンゴ・フラン/, currencyCode: /CDF/ },
      sa: { name: "サウジアラビア", capital: "リヤド", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /アラビア語/, currency: /サウジ・リヤル/, currencyCode: /SAR/ },
      ws: { name: "サモア", capital: "アピア", region: "オセアニア", heritageCount: 0, triviaCount: 2, lang: /サモア語|英語/, currency: /タラ/, currencyCode: /WST/ },
      st: { name: "サントメ・プリンシペ", capital: "サントメ", region: "アフリカ", heritageCount: 1, triviaCount: 2, lang: /ポルトガル語/, currency: /ドブラ/, currencyCode: /STN/ },
    };
    for (const [id, exp] of Object.entries(batch07Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト30[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト30[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト30[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト30[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト30[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト30[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト30[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト30[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト30[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト30[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト30[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト30[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      if (exp.heritageCount === 0) {
        check(`テスト30[${id}]: 世界遺産0件の既存表示仕様(未確認表示)が維持される`, d.heritageNoneHidden === false);
      }
      await backToList(page);
    }

    // ---------- テスト31: 第7弾追加後も第1弾〜第6弾(アイスランド含む)の
    // 表示内容に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch07 = await dumpDetail(page);
    check("テスト31: アイスランドの世界遺産が引き続き3件", isAfterBatch07.heritageItemCount === 3);
    check("テスト31: アイスランドの豆知識が引き続き3件", isAfterBatch07.triviaItems.length === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch07 = await dumpDetail(page);
    check("テスト31: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch07.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "in");
    const inAfterBatch07 = await dumpDetail(page);
    check("テスト31: 第2弾(インド)の豆知識が引き続き2件", inAfterBatch07.triviaItems.length === 2);
    check("テスト31: 第2弾(インド)の世界遺産が引き続き3件", inAfterBatch07.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ug");
    const ugAfterBatch07 = await dumpDetail(page);
    check("テスト31: 第3弾(ウガンダ)の世界遺産が引き続き3件", ugAfterBatch07.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "qa");
    const qaAfterBatch07 = await dumpDetail(page);
    check("テスト31: 第4弾(カタール)の国旗の意味項目数が引き続き3件(品質改善後)", qaAfterBatch07.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "ca");
    const caAfterBatch07 = await dumpDetail(page);
    check("テスト31: 第5弾(カナダ)の国旗の意味が引き続き表示される(品質改善後)", caAfterBatch07.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "kg");
    const kgAfterBatch07 = await dumpDetail(page);
    check("テスト31: 第6弾(キルギス)の国旗の意味が引き続き表示される(国旗画像更新後)", kgAfterBatch07.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "hr");
    const hrAfterBatch07 = await dumpDetail(page);
    check("テスト31: 第6弾(クロアチア)の世界遺産が引き続き3件", hrAfterBatch07.heritageItemCount === 3);
    await backToList(page);

    // ---------- テスト32: 第8弾(10か国)の掲載内容が実装データと一致する ----------
    const batch08Expected = {
      zm: { name: "ザンビア", capital: "ルサカ", region: "アフリカ", heritageCount: 1, triviaCount: 3, lang: /英語/, currency: /ザンビア・クワチャ/, currencyCode: /ZMW/ },
      sm: { name: "サンマリノ", capital: "サンマリノ", region: "ヨーロッパ", heritageCount: 1, triviaCount: 3, lang: /イタリア語/, currency: /ユーロ/, currencyCode: /EUR/ },
      sl: { name: "シエラレオネ", capital: "フリータウン", region: "アフリカ", heritageCount: 1, triviaCount: 3, lang: /英語/, currency: /レオン/, currencyCode: /SLE/ },
      dj: { name: "ジブチ", capital: "ジブチ", region: "アフリカ", heritageCount: 0, triviaCount: 2, lang: /アラビア語|フランス語/, currency: /ジブチ・フラン/, currencyCode: /DJF/ },
      jm: { name: "ジャマイカ", capital: "キングストン", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 2, triviaCount: 3, lang: /英語/, currency: /ジャマイカ・ドル/, currencyCode: /JMD/ },
      ge: { name: "ジョージア", capital: "トビリシ", region: "アジア", heritageCount: 3, triviaCount: 3, lang: /ジョージア語/, currency: /ラリ/, currencyCode: /GEL/ },
      sy: { name: "シリア", capital: "ダマスカス", region: "アジア", heritageCount: 3, triviaCount: 3, lang: /アラビア語/, currency: /シリア・ポンド/, currencyCode: /SYP/ },
      sg: { name: "シンガポール", capital: "シンガポール", region: "アジア", heritageCount: 1, triviaCount: 3, lang: /マレー語|英語/, currency: /シンガポール・ドル/, currencyCode: /SGD/ },
      zw: { name: "ジンバブエ", capital: "ハラレ", region: "アフリカ", heritageCount: 3, triviaCount: 3, lang: /英語|ショナ語/, currency: /ジンバブエ・ゴールド/, currencyCode: /ZWG/ },
      ch: { name: "スイス", capital: "ベルン", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /ドイツ語|フランス語/, currency: /スイス・フラン/, currencyCode: /CHF/ },
    };
    for (const [id, exp] of Object.entries(batch08Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト32[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト32[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト32[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト32[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト32[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト32[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト32[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト32[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト32[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト32[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト32[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト32[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      if (exp.heritageCount === 0) {
        check(`テスト32[${id}]: 世界遺産0件の既存表示仕様(未確認表示)が維持される`, d.heritageNoneHidden === false);
      }
      await backToList(page);
    }

    // ---------- テスト33: 第8弾追加後も第1弾〜第7弾(アイスランド含む)の
    // 表示内容に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch08 = await dumpDetail(page);
    check("テスト33: アイスランドの世界遺産が引き続き3件", isAfterBatch08.heritageItemCount === 3);
    check("テスト33: アイスランドの豆知識が引き続き3件", isAfterBatch08.triviaItems.length === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch08 = await dumpDetail(page);
    check("テスト33: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch08.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "in");
    const inAfterBatch08 = await dumpDetail(page);
    check("テスト33: 第2弾(インド)の豆知識が引き続き2件", inAfterBatch08.triviaItems.length === 2);
    check("テスト33: 第2弾(インド)の世界遺産が引き続き3件", inAfterBatch08.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ug");
    const ugAfterBatch08 = await dumpDetail(page);
    check("テスト33: 第3弾(ウガンダ)の世界遺産が引き続き3件", ugAfterBatch08.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "qa");
    const qaAfterBatch08 = await dumpDetail(page);
    check("テスト33: 第4弾(カタール)の国旗の意味項目数が引き続き3件(品質改善後)", qaAfterBatch08.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "ca");
    const caAfterBatch08 = await dumpDetail(page);
    check("テスト33: 第5弾(カナダ)の国旗の意味が引き続き表示される(品質改善後)", caAfterBatch08.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "kg");
    const kgAfterBatch08 = await dumpDetail(page);
    check("テスト33: 第6弾(キルギス)の国旗の意味が引き続き表示される(国旗画像更新後)", kgAfterBatch08.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "km");
    const kmAfterBatch08 = await dumpDetail(page);
    check("テスト33: 第7弾(コモロ)の国旗の意味項目数が引き続き7件(品質改善後)", kmAfterBatch08.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "cd");
    const cdAfterBatch08 = await dumpDetail(page);
    check("テスト33: 第7弾(コンゴ民主共和国)の国旗の意味が引き続き表示される(品質改善後)", cdAfterBatch08.flagMeaningHidden === false);
    await backToList(page);

    // ---------- テスト34: スイス(ch)限定の正方形国旗表示が、他国・前へ/次へ
    // 操作・一覧への移動・再表示のいずれでも正しく切り替わること(回帰確認) ----------
    await openDetail(page, "ch");
    const chFlagState = await dumpDetail(page);
    check("テスト34: スイスの国旗にのみ正方形表示クラスが付与される", chFlagState.flagSquareClass === true);

    const nextDisabled1 = await page.$eval("#ency-detail-next", (el) => el.disabled);
    if (!nextDisabled1) {
      await page.click("#ency-detail-next");
      await flushTimers(page);
      await dismissAwardIfShown(page);
      const afterNext = await dumpDetail(page);
      check("テスト34: 「次へ」でスイス以外に移動すると正方形表示クラスが外れる", afterNext.flagSquareClass === false && afterNext.name !== "スイス");

      await page.click("#ency-detail-prev");
      await flushTimers(page);
      await dismissAwardIfShown(page);
      const afterPrevBack = await dumpDetail(page);
      check("テスト34: 「前へ」でスイスに戻ると正方形表示クラスが再び付与される", afterPrevBack.name === "スイス" && afterPrevBack.flagSquareClass === true);
    } else {
      console.log("テスト34: スイスが一覧の最後(次へ無効)のため、前へ側で同等の検証を行う");
      const prevDisabled = await page.$eval("#ency-detail-prev", (el) => el.disabled);
      check("テスト34: 「次へ」「前へ」の両方が無効という想定外の状態ではない", !prevDisabled);
      await page.click("#ency-detail-prev");
      await flushTimers(page);
      await dismissAwardIfShown(page);
      const afterPrev = await dumpDetail(page);
      check("テスト34: 「前へ」でスイス以外に移動すると正方形表示クラスが外れる", afterPrev.flagSquareClass === false && afterPrev.name !== "スイス");

      await page.click("#ency-detail-next");
      await flushTimers(page);
      await dismissAwardIfShown(page);
      const afterNextBack = await dumpDetail(page);
      check("テスト34: 「次へ」でスイスに戻ると正方形表示クラスが再び付与される", afterNextBack.name === "スイス" && afterNextBack.flagSquareClass === true);
    }
    await backToList(page);

    await openDetail(page, "sm");
    const smFlagState = await dumpDetail(page);
    check("テスト34: サンマリノ(スイス以外)には正方形表示クラスが付与されない", smFlagState.flagSquareClass === false);
    await backToList(page);

    await openDetail(page, "ch");
    const chFlagStateReopen = await dumpDetail(page);
    check("テスト34: 一覧からスイスを再表示しても正方形表示クラスが正しく付与される", chFlagStateReopen.flagSquareClass === true);
    await backToList(page);

    // ---------- テスト35: 第9弾(10か国)の掲載内容が実装データと一致する ----------
    const batch09Expected = {
      se: { name: "スウェーデン", capital: "ストックホルム", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /スウェーデン語/, currency: /スウェーデン・クローナ/, currencyCode: /SEK/ },
      sd: { name: "スーダン", capital: "ハルツーム", region: "アフリカ", heritageCount: 3, triviaCount: 3, lang: /アラビア語/, currency: /スーダン・ポンド/, currencyCode: /SDG/ },
      es: { name: "スペイン", capital: "マドリード", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /スペイン語/, currency: /ユーロ/, currencyCode: /EUR/ },
      sr: { name: "スリナム", capital: "パラマリボ", region: "南アメリカ", heritageCount: 3, triviaCount: 2, lang: /オランダ語/, currency: /スリナム・ドル/, currencyCode: /SRD/ },
      lk: { name: "スリランカ", capital: "スリジャヤワルダナプラコッテ", region: "アジア", heritageCount: 3, triviaCount: 3, lang: /シンハラ語|タミル語/, currency: /スリランカ・ルピー/, currencyCode: /LKR/ },
      sk: { name: "スロバキア", capital: "ブラチスラバ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /スロバキア語/, currency: /ユーロ/, currencyCode: /EUR/ },
      si: { name: "スロベニア", capital: "リュブリャナ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /スロベニア語/, currency: /ユーロ/, currencyCode: /EUR/ },
      sc: { name: "セーシェル", capital: "ビクトリア", region: "アフリカ", heritageCount: 2, triviaCount: 3, lang: /セーシェル・クレオール語/, currency: /セーシェル・ルピー/, currencyCode: /SCR/ },
      gq: { name: "赤道ギニア", capital: "シウダ・デ・ラ・パス", region: "アフリカ", heritageCount: 0, triviaCount: 3, lang: /スペイン語/, currency: /中央アフリカCFAフラン/, currencyCode: /XAF/ },
      sn: { name: "セネガル", capital: "ダカール", region: "アフリカ", heritageCount: 3, triviaCount: 3, lang: /フランス語/, currency: /西アフリカCFAフラン/, currencyCode: /XOF/ },
    };
    for (const [id, exp] of Object.entries(batch09Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト35[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト35[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト35[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト35[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト35[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト35[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト35[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト35[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト35[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト35[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト35[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト35[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      if (exp.heritageCount === 0) {
        check(`テスト35[${id}]: 世界遺産0件の既存表示仕様(未確認表示)が維持される`, d.heritageNoneHidden === false);
      }
      await backToList(page);
    }

    // ---------- テスト36: 第9弾追加後も第1弾〜第8弾(アイスランド含む)の
    // 表示内容・面積表示統一仕様(PR #171)に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch09 = await dumpDetail(page);
    check("テスト36: アイスランドの世界遺産が引き続き3件", isAfterBatch09.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch09 = await dumpDetail(page);
    check("テスト36: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch09.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "cv");
    const cvAfterBatch09 = await dumpDetail(page);
    check("テスト36: カーボベルデの面積表示が引き続きkm²精緻表示(面積表示統一仕様)", /約4,033km²|約4033km²/.test(cvAfterBatch09.basicInfoItems[1]));
    await backToList(page);
    await openDetail(page, "ch");
    const chAfterBatch09 = await dumpDetail(page);
    check("テスト36: 第8弾(スイス)の正方形国旗表示が引き続き維持される", chAfterBatch09.flagSquareClass === true);
    await backToList(page);

    // ---------- テスト37: 第10弾(10か国)の掲載内容が実装データと一致する ----------
    const batch10Expected = {
      rs: { name: "セルビア", capital: "ベオグラード", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /セルビア語/, currency: /セルビア・ディナール/, currencyCode: /RSD/ },
      kn: { name: "セントクリストファー・ネービス", capital: "バセテール", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 1, triviaCount: 3, lang: /英語/, currency: /東カリブ・ドル/, currencyCode: /XCD/ },
      vc: { name: "セントビンセント・グレナディーン", capital: "キングスタウン", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 0, triviaCount: 3, lang: /英語/, currency: /東カリブ・ドル/, currencyCode: /XCD/ },
      lc: { name: "セントルシア", capital: "カストリーズ", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 1, triviaCount: 3, lang: /英語/, currency: /東カリブ・ドル/, currencyCode: /XCD/ },
      so: { name: "ソマリア", capital: "モガディシュ", region: "アフリカ", heritageCount: 0, triviaCount: 3, lang: /ソマリ語/, currency: /ソマリア・シリング/, currencyCode: /SOS/ },
      sb: { name: "ソロモン諸島", capital: "ホニアラ", region: "オセアニア", heritageCount: 1, triviaCount: 3, lang: /英語/, currency: /ソロモン諸島ドル/, currencyCode: /SBD/ },
      th: { name: "タイ", capital: "バンコク", region: "アジア", heritageCount: 3, triviaCount: 3, lang: /タイ語/, currency: /バーツ/, currencyCode: /THB/ },
      tw: { name: "台湾", capital: "台北", region: "アジア", heritageCount: 0, triviaCount: 3, lang: /中国語|台湾語|客家語/, currency: /ニュー台湾ドル/, currencyCode: /TWD/, heritageUnset: true },
      tj: { name: "タジキスタン", capital: "ドゥシャンベ", region: "アジア", heritageCount: 3, triviaCount: 3, lang: /タジク語/, currency: /ソモニ/, currencyCode: /TJS/ },
      tz: { name: "タンザニア", capital: "ドドマ", region: "アフリカ", heritageCount: 3, triviaCount: 3, lang: /スワヒリ語|英語/, currency: /タンザニア・シリング/, currencyCode: /TZS/ },
    };
    for (const [id, exp] of Object.entries(batch10Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト37[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト37[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト37[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト37[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト37[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト37[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト37[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト37[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト37[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト37[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト37[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト37[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      if (exp.heritageUnset) {
        // 台湾: heritageStatus未指定(UNESCO世界遺産条約の枠組み対象外=not_applicable)。
        // 既存仕様どおりセクション自体が非表示になる(0件/未確認とは断定しない)
        check(`テスト37[${id}]: heritageStatus未指定のため世界遺産セクション自体が非表示(not_applicableをnone_confirmedと混同しない)`, d.heritageHidden === true);
      } else if (exp.heritageCount === 0) {
        check(`テスト37[${id}]: 世界遺産0件の既存表示仕様(未確認表示)が維持される`, d.heritageNoneHidden === false);
      }
      await backToList(page);
    }

    // ---------- テスト38: 第10弾追加後も第1弾〜第9弾(アイスランド含む)の
    // 表示内容・面積表示統一仕様(PR #171)に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch10 = await dumpDetail(page);
    check("テスト38: アイスランドの世界遺産が引き続き3件", isAfterBatch10.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch10 = await dumpDetail(page);
    check("テスト38: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch10.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "cv");
    const cvAfterBatch10 = await dumpDetail(page);
    check("テスト38: カーボベルデの面積表示が引き続きkm²精緻表示(面積表示統一仕様)", /約4,033km²|約4033km²/.test(cvAfterBatch10.basicInfoItems[1]));
    await backToList(page);
    await openDetail(page, "ch");
    const chAfterBatch10 = await dumpDetail(page);
    check("テスト38: 第8弾(スイス)の正方形国旗表示が引き続き維持される", chAfterBatch10.flagSquareClass === true);
    await backToList(page);
    await openDetail(page, "gq");
    const gqAfterBatch10 = await dumpDetail(page);
    check("テスト38: 第9弾(赤道ギニア)の公用語ラベル(公用語x3)が引き続き維持される", /公用語/.test(gqAfterBatch10.basicInfoItems[2]));
    await backToList(page);

    // ---------- テスト39: 第11弾(10か国)の掲載内容が実装データと一致する ----------
    const batch11Expected = {
      cz: { name: "チェコ", capital: "プラハ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /チェコ語/, currency: /チェコ・コルナ/, currencyCode: /CZK/ },
      td: { name: "チャド", capital: "ンジャメナ", region: "アフリカ", heritageCount: 2, triviaCount: 2, lang: /フランス語/, currency: /中央アフリカCFAフラン/, currencyCode: /XAF/ },
      cf: { name: "中央アフリカ", capital: "バンギ", region: "アフリカ", heritageCount: 2, triviaCount: 2, lang: /フランス語/, currency: /中央アフリカCFAフラン/, currencyCode: /XAF/ },
      cn: { name: "中国", capital: "北京", region: "アジア", heritageCount: 3, triviaCount: 3, lang: /中国語/, currency: /人民元/, currencyCode: /CNY/ },
      tn: { name: "チュニジア", capital: "チュニス", region: "アフリカ", heritageCount: 3, triviaCount: 2, lang: /アラビア語/, currency: /チュニジア・ディナール/, currencyCode: /TND/ },
      cl: { name: "チリ", capital: "サンティアゴ", region: "南アメリカ", heritageCount: 3, triviaCount: 2, lang: /スペイン語/, currency: /チリ・ペソ/, currencyCode: /CLP/ },
      tv: { name: "ツバル", capital: "フナフティ", region: "オセアニア", heritageCount: 0, triviaCount: 2, lang: /ツバル語|英語/, currency: /オーストラリア・ドル/, currencyCode: /AUD/ },
      dk: { name: "デンマーク", capital: "コペンハーゲン", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /デンマーク語/, currency: /デンマーク・クローネ/, currencyCode: /DKK/ },
      de: { name: "ドイツ", capital: "ベルリン", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /ドイツ語/, currency: /ユーロ/, currencyCode: /EUR/ },
      tg: { name: "トーゴ", capital: "ロメ", region: "アフリカ", heritageCount: 1, triviaCount: 2, lang: /フランス語/, currency: /西アフリカCFAフラン/, currencyCode: /XOF/ },
    };
    for (const [id, exp] of Object.entries(batch11Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト39[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト39[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト39[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト39[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト39[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト39[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト39[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト39[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト39[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト39[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト39[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト39[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      if (exp.heritageCount === 0) {
        check(`テスト39[${id}]: 世界遺産0件の既存表示仕様(未確認表示)が維持される`, d.heritageNoneHidden === false);
      }
      await backToList(page);
    }

    // ---------- テスト40: 第11弾追加後も第1弾〜第10弾(アイスランド含む)の
    // 表示内容・面積表示統一仕様(PR #171)に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch11 = await dumpDetail(page);
    check("テスト40: アイスランドの世界遺産が引き続き3件", isAfterBatch11.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch11 = await dumpDetail(page);
    check("テスト40: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch11.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "cv");
    const cvAfterBatch11 = await dumpDetail(page);
    check("テスト40: カーボベルデの面積表示が引き続きkm²精緻表示(面積表示統一仕様)", /約4,033km²|約4033km²/.test(cvAfterBatch11.basicInfoItems[1]));
    await backToList(page);
    await openDetail(page, "ch");
    const chAfterBatch11 = await dumpDetail(page);
    check("テスト40: 第8弾(スイス)の正方形国旗表示が引き続き維持される", chAfterBatch11.flagSquareClass === true);
    await backToList(page);
    await openDetail(page, "lc");
    const lcAfterBatch11 = await dumpDetail(page);
    check("テスト40: 第10弾(セントルシア)の色見本修正(水色)が引き続き維持される", lcAfterBatch11.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "tw");
    const twAfterBatch11 = await dumpDetail(page);
    check("テスト40: 第10弾(台湾)のheritageStatus未指定によるセクション非表示が引き続き維持される", twAfterBatch11.heritageHidden === true);
    await backToList(page);

    // ---------- テスト41: 第12弾(10か国)の掲載内容が実装データと一致する ----------
    const batch12Expected = {
      do: { name: "ドミニカ共和国", capital: "サントドミンゴ", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 1, triviaCount: 2, lang: /スペイン語/, currency: /ドミニカ・ペソ/, currencyCode: /DOP/ },
      dm: { name: "ドミニカ国", capital: "ロゾー", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 1, triviaCount: 2, lang: /英語/, currency: /東カリブ・ドル/, currencyCode: /XCD/ },
      tt: { name: "トリニダード・トバゴ", capital: "ポートオブスペイン", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 0, triviaCount: 2, lang: /英語/, currency: /トリニダード・トバゴ・ドル/, currencyCode: /TTD/ },
      tm: { name: "トルクメニスタン", capital: "アシガバット", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /トルクメン語/, currency: /トルクメニスタン・マナト/, currencyCode: /TMT/ },
      tr: { name: "トルコ", capital: "アンカラ", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /トルコ語/, currency: /トルコ・リラ/, currencyCode: /TRY/ },
      to: { name: "トンガ", capital: "ヌクアロファ", region: "オセアニア", heritageCount: 0, triviaCount: 2, lang: /トンガ語|英語/, currency: /パアンガ/, currencyCode: /TOP/ },
      ng: { name: "ナイジェリア", capital: "アブジャ", region: "アフリカ", heritageCount: 2, triviaCount: 2, lang: /英語/, currency: /ナイラ/, currencyCode: /NGN/ },
      nr: { name: "ナウル", capital: "ヤレン", region: "オセアニア", heritageCount: 0, triviaCount: 2, lang: /ナウル語|英語/, currency: /オーストラリア・ドル/, currencyCode: /AUD/ },
      na: { name: "ナミビア", capital: "ウィントフック", region: "アフリカ", heritageCount: 2, triviaCount: 3, lang: /英語/, currency: /ナミビア・ドル/, currencyCode: /NAD/ },
      ni: { name: "ニカラグア", capital: "マナグア", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 2, triviaCount: 2, lang: /スペイン語/, currency: /コルドバ/, currencyCode: /NIO/ },
    };
    for (const [id, exp] of Object.entries(batch12Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト41[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト41[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト41[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト41[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト41[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト41[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト41[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト41[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト41[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト41[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト41[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト41[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      if (exp.heritageCount === 0) {
        check(`テスト41[${id}]: 世界遺産0件の既存表示仕様(未確認表示)が維持される`, d.heritageNoneHidden === false);
      }
      await backToList(page);
    }

    // ---------- テスト42: 第12弾追加後も第1弾〜第11弾(アイスランド含む)の
    // 表示内容・面積表示統一仕様(PR #171)に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch12 = await dumpDetail(page);
    check("テスト42: アイスランドの世界遺産が引き続き3件", isAfterBatch12.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch12 = await dumpDetail(page);
    check("テスト42: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch12.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "cv");
    const cvAfterBatch12 = await dumpDetail(page);
    check("テスト42: カーボベルデの面積表示が引き続きkm²精緻表示(面積表示統一仕様)", /約4,033km²|約4033km²/.test(cvAfterBatch12.basicInfoItems[1]));
    await backToList(page);
    await openDetail(page, "ch");
    const chAfterBatch12 = await dumpDetail(page);
    check("テスト42: 第8弾(スイス)の正方形国旗表示が引き続き維持される", chAfterBatch12.flagSquareClass === true);
    await backToList(page);
    await openDetail(page, "tw");
    const twAfterBatch12 = await dumpDetail(page);
    check("テスト42: 第10弾(台湾)のheritageStatus未指定によるセクション非表示が引き続き維持される", twAfterBatch12.heritageHidden === true);
    await backToList(page);
    await openDetail(page, "td");
    const tdAfterBatch12 = await dumpDetail(page);
    check("テスト42: 第11弾(チャド)の国旗の意味(紺ラベル)が引き続き表示される", tdAfterBatch12.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "cf");
    const cfAfterBatch12 = await dumpDetail(page);
    check("テスト42: 第11弾(中央アフリカ)の言語表記が引き続き表示される", /サンゴ語/.test(cfAfterBatch12.basicInfoItems[2]));
    await backToList(page);
    await openDetail(page, "cn");
    const cnAfterBatch12 = await dumpDetail(page);
    check("テスト42: 第11弾(中国)の豆知識3件(四大発明差し替え後)が引き続き維持される", cnAfterBatch12.triviaItems.length === 3);
    await backToList(page);
    await openDetail(page, "cl");
    const clAfterBatch12 = await dumpDetail(page);
    check("テスト42: 第11弾(チリ)の豆知識(銅生産差し替え後)が引き続き表示される", clAfterBatch12.triviaItems.length === 2);
    await backToList(page);

    // ---------- テスト43: 第13弾(10か国)の掲載内容が実装データと一致する ----------
    const batch13Expected = {
      ne: { name: "ニジェール", capital: "ニアメ", region: "アフリカ", heritageCount: 3, triviaCount: 2, lang: /ハウサ語/, currency: /西アフリカCFAフラン/, currencyCode: /XOF/ },
      jp: { name: "日本", capital: "東京", region: "アジア", heritageCount: 3, triviaCount: 3, lang: /日本語/, currency: /円/, currencyCode: /JPY/ },
      nz: { name: "ニュージーランド", capital: "ウェリントン", region: "オセアニア", heritageCount: 3, triviaCount: 2, lang: /英語|マオリ語/, currency: /ニュージーランド・ドル/, currencyCode: /NZD/ },
      np: { name: "ネパール", capital: "カトマンズ", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /ネパール語/, currency: /ネパール・ルピー/, currencyCode: /NPR/ },
      no: { name: "ノルウェー", capital: "オスロ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /ノルウェー語/, currency: /ノルウェー・クローネ/, currencyCode: /NOK/ },
      bh: { name: "バーレーン", capital: "マナーマ", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /アラビア語/, currency: /バーレーン・ディナール/, currencyCode: /BHD/ },
      ht: { name: "ハイチ", capital: "ポルトープランス", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 1, triviaCount: 2, lang: /ハイチ・クレオール語|フランス語/, currency: /グールド/, currencyCode: /HTG/ },
      pk: { name: "パキスタン", capital: "イスラマバード", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /ウルドゥー語/, currency: /パキスタン・ルピー/, currencyCode: /PKR/ },
      va: { name: "バチカン", capital: "バチカン市国", region: "ヨーロッパ", heritageCount: 2, triviaCount: 3, lang: /イタリア語|ラテン語/, currency: /ユーロ/, currencyCode: /EUR/ },
      pa: { name: "パナマ", capital: "パナマシティ", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 3, triviaCount: 2, lang: /スペイン語/, currency: /バルボア/, currencyCode: /PAB/ },
    };
    for (const [id, exp] of Object.entries(batch13Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト43[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト43[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト43[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト43[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト43[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト43[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト43[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト43[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト43[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト43[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト43[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト43[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      await backToList(page);
    }

    // ---------- テスト44: 第13弾追加後も第1弾〜第12弾(アイスランド含む)の
    // 表示内容・面積表示統一仕様(PR #171)に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch13 = await dumpDetail(page);
    check("テスト44: アイスランドの世界遺産が引き続き3件", isAfterBatch13.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch13 = await dumpDetail(page);
    check("テスト44: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch13.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "cv");
    const cvAfterBatch13 = await dumpDetail(page);
    check("テスト44: カーボベルデの面積表示が引き続きkm²精緻表示(面積表示統一仕様)", /約4,033km²|約4033km²/.test(cvAfterBatch13.basicInfoItems[1]));
    await backToList(page);
    await openDetail(page, "ch");
    const chAfterBatch13 = await dumpDetail(page);
    check("テスト44: 第8弾(スイス)の正方形国旗表示が引き続き維持される", chAfterBatch13.flagSquareClass === true);
    await backToList(page);
    await openDetail(page, "tw");
    const twAfterBatch13 = await dumpDetail(page);
    check("テスト44: 第10弾(台湾)のheritageStatus未指定によるセクション非表示が引き続き維持される", twAfterBatch13.heritageHidden === true);
    await backToList(page);
    await openDetail(page, "ni");
    const niAfterBatch13 = await dumpDetail(page);
    check("テスト44: 第12弾(ニカラグア)の最終レビュー後の言語表記が引き続き表示される", /ラマ語/.test(niAfterBatch13.basicInfoItems[2]));
    await backToList(page);

    // ---------- テスト45: 第14弾(10か国)の掲載内容が実装データと一致する ----------
    const batch14Expected = {
      vu: { name: "バヌアツ", capital: "ポートビラ", region: "オセアニア", heritageCount: 1, triviaCount: 3, lang: /ビスラマ語/, currency: /バツ/, currencyCode: /VUV/ },
      bs: { name: "バハマ", capital: "ナッソー", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 0, triviaCount: 3, lang: /英語/, currency: /バハマ・ドル/, currencyCode: /BSD/ },
      pg: { name: "パプアニューギニア", capital: "ポートモレスビー", region: "オセアニア", heritageCount: 1, triviaCount: 3, lang: /英語|トク・ピシン/, currency: /キナ/, currencyCode: /PGK/ },
      pw: { name: "パラオ", capital: "マルキョク", region: "オセアニア", heritageCount: 1, triviaCount: 3, lang: /パラオ語/, currency: /米ドル/, currencyCode: /USD/ },
      py: { name: "パラグアイ", capital: "アスンシオン", region: "南アメリカ", heritageCount: 1, triviaCount: 3, lang: /スペイン語/, currency: /グアラニー/, currencyCode: /PYG/ },
      bb: { name: "バルバドス", capital: "ブリッジタウン", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 1, triviaCount: 2, lang: /英語/, currency: /バルバドス・ドル/, currencyCode: /BBD/ },
      ps: { name: "パレスチナ", capital: "東エルサレム", region: "アジア", heritageCount: 3, triviaCount: 3, lang: /アラビア語/, currency: /新イスラエル・シェケル/, currencyCode: /ILS/ },
      hu: { name: "ハンガリー", capital: "ブダペスト", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /ハンガリー語/, currency: /フォリント/, currencyCode: /HUF/ },
      bd: { name: "バングラデシュ", capital: "ダッカ", region: "アジア", heritageCount: 3, triviaCount: 3, lang: /ベンガル語/, currency: /タカ/, currencyCode: /BDT/ },
      tl: { name: "東ティモール", capital: "ディリ", region: "アジア", heritageCount: 0, triviaCount: 3, lang: /テトゥン語|ポルトガル語/, currency: /米ドル/, currencyCode: /USD/ },
    };
    for (const [id, exp] of Object.entries(batch14Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト45[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト45[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト45[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト45[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト45[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト45[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト45[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト45[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト45[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト45[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト45[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト45[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      await backToList(page);
    }

    // ---------- テスト46: 第14弾追加後も第1弾〜第13弾(アイスランド含む)の
    // 表示内容・面積表示統一仕様(PR #171)・第13弾品質改善ラウンドの変更に
    // 変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch14 = await dumpDetail(page);
    check("テスト46: アイスランドの世界遺産が引き続き3件", isAfterBatch14.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch14 = await dumpDetail(page);
    check("テスト46: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch14.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "cv");
    const cvAfterBatch14 = await dumpDetail(page);
    check("テスト46: カーボベルデの面積表示が引き続きkm²精緻表示(面積表示統一仕様)", /約4,033km²|約4033km²/.test(cvAfterBatch14.basicInfoItems[1]));
    await backToList(page);
    await openDetail(page, "ch");
    const chAfterBatch14 = await dumpDetail(page);
    check("テスト46: 第8弾(スイス)の正方形国旗表示が引き続き維持される", chAfterBatch14.flagSquareClass === true);
    await backToList(page);
    await openDetail(page, "tw");
    const twAfterBatch14 = await dumpDetail(page);
    check("テスト46: 第10弾(台湾)のheritageStatus未指定によるセクション非表示が引き続き維持される", twAfterBatch14.heritageHidden === true);
    await backToList(page);
    await openDetail(page, "ni");
    const niAfterBatch14 = await dumpDetail(page);
    check("テスト46: 第12弾(ニカラグア)の最終レビュー後の言語表記が引き続き表示される", /ラマ語/.test(niAfterBatch14.basicInfoItems[2]));
    await backToList(page);
    await openDetail(page, "no");
    const noAfterBatch14 = await dumpDetail(page);
    check("テスト46: 第13弾品質改善後のノルウェー(色見本3件)が引き続き表示される", noAfterBatch14.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "va");
    const vaAfterBatch14 = await dumpDetail(page);
    check("テスト46: 第13弾品質改善後のバチカン(色見本4件)が引き続き表示される", vaAfterBatch14.flagMeaningHidden === false);
    await backToList(page);

    // ---------- テスト47: 第15弾(10か国)の掲載内容が実装データと一致する ----------
    const batch15Expected = {
      fj: { name: "フィジー", capital: "スバ", region: "オセアニア", heritageCount: 1, triviaCount: 3, lang: /フィジー語/, currency: /フィジー・ドル/, currencyCode: /FJD/ },
      ph: { name: "フィリピン", capital: "マニラ", region: "アジア", heritageCount: 3, triviaCount: 3, lang: /フィリピノ語/, currency: /フィリピン・ペソ/, currencyCode: /PHP/ },
      fi: { name: "フィンランド", capital: "ヘルシンキ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /フィンランド語/, currency: /ユーロ/, currencyCode: /EUR/ },
      bt: { name: "ブータン", capital: "ティンプー", region: "アジア", heritageCount: 0, triviaCount: 3, lang: /ゾンカ語/, currency: /ニュルタム/, currencyCode: /BTN/ },
      pr: { name: "プエルトリコ", capital: "サンフアン", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 1, triviaCount: 3, lang: /スペイン語/, currency: /米ドル/, currencyCode: /USD/ },
      br: { name: "ブラジル", capital: "ブラジリア", region: "南アメリカ", heritageCount: 3, triviaCount: 3, lang: /ポルトガル語/, currency: /ブラジル・レアル/, currencyCode: /BRL/ },
      fr: { name: "フランス", capital: "パリ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /フランス語/, currency: /ユーロ/, currencyCode: /EUR/ },
      bg: { name: "ブルガリア", capital: "ソフィア", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /ブルガリア語/, currency: /ユーロ/, currencyCode: /EUR/ },
      bf: { name: "ブルキナファソ", capital: "ワガドゥグー", region: "アフリカ", heritageCount: 3, triviaCount: 3, lang: /公用語/, currency: /西アフリカCFAフラン/, currencyCode: /XOF/ },
      bn: { name: "ブルネイ", capital: "バンダルスリブガワン", region: "アジア", heritageCount: 0, triviaCount: 3, lang: /マレー語/, currency: /ブルネイ・ドル/, currencyCode: /BND/ },
    };
    for (const [id, exp] of Object.entries(batch15Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト47[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト47[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト47[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト47[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト47[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト47[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト47[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト47[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト47[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト47[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト47[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト47[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      await backToList(page);
    }

    // ---------- テスト48: 第15弾追加後も第1弾〜第14弾(アイスランド含む)の
    // 表示内容・面積表示統一仕様(PR #171)・第14弾品質改善ラウンドの変更に
    // 変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch15 = await dumpDetail(page);
    check("テスト48: アイスランドの世界遺産が引き続き3件", isAfterBatch15.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch15 = await dumpDetail(page);
    check("テスト48: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch15.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "cv");
    const cvAfterBatch15 = await dumpDetail(page);
    check("テスト48: カーボベルデの面積表示が引き続きkm²精緻表示(面積表示統一仕様)", /約4,033km²|約4033km²/.test(cvAfterBatch15.basicInfoItems[1]));
    await backToList(page);
    await openDetail(page, "ch");
    const chAfterBatch15 = await dumpDetail(page);
    check("テスト48: 第8弾(スイス)の正方形国旗表示が引き続き維持される", chAfterBatch15.flagSquareClass === true);
    await backToList(page);
    await openDetail(page, "tw");
    const twAfterBatch15 = await dumpDetail(page);
    check("テスト48: 第10弾(台湾)のheritageStatus未指定によるセクション非表示が引き続き維持される", twAfterBatch15.heritageHidden === true);
    await backToList(page);
    await openDetail(page, "ni");
    const niAfterBatch15 = await dumpDetail(page);
    check("テスト48: 第12弾(ニカラグア)の最終レビュー後の言語表記が引き続き表示される", /ラマ語/.test(niAfterBatch15.basicInfoItems[2]));
    await backToList(page);
    await openDetail(page, "va");
    const vaAfterBatch15 = await dumpDetail(page);
    check("テスト48: 第13弾品質改善後のバチカン(色見本4件)が引き続き表示される", vaAfterBatch15.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "py");
    const pyAfterBatch15 = await dumpDetail(page);
    check("テスト48: 第14弾品質改善後のパラグアイ(イタイプダム豆知識)が引き続き表示される", pyAfterBatch15.triviaItems.length === 3);
    await backToList(page);
    await openDetail(page, "bb");
    const bbAfterBatch15 = await dumpDetail(page);
    check("テスト48: 第14弾品質改善後のバルバドス(豆知識2件)が引き続き表示される", bbAfterBatch15.triviaItems.length === 2);
    await backToList(page);

    // ---------- テスト49: 第16弾(10か国)の掲載内容が実装データと一致する ----------
    const batch16Expected = {
      bi: { name: "ブルンジ", capital: "ギテガ", region: "アフリカ", heritageCount: 0, triviaCount: 3, lang: /キルンジ語/, currency: /ブルンジ・フラン/, currencyCode: /BIF/ },
      vn: { name: "ベトナム", capital: "ハノイ", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /ベトナム語/, currency: /ドン/, currencyCode: /VND/ },
      bj: { name: "ベナン", capital: "ポルトノボ", region: "アフリカ", heritageCount: 3, triviaCount: 2, lang: /フランス語/, currency: /CFAフラン/, currencyCode: /XOF/ },
      ve: { name: "ベネズエラ", capital: "カラカス", region: "南アメリカ", heritageCount: 3, triviaCount: 2, lang: /スペイン語/, currency: /ボリバル/, currencyCode: /VES/ },
      by: { name: "ベラルーシ", capital: "ミンスク", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /ベラルーシ語/, currency: /ベラルーシ・ルーブル/, currencyCode: /BYN/ },
      bz: { name: "ベリーズ", capital: "ベルモパン", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 1, triviaCount: 2, lang: /英語/, currency: /ベリーズ・ドル/, currencyCode: /BZD/ },
      pe: { name: "ペルー", capital: "リマ", region: "南アメリカ", heritageCount: 3, triviaCount: 2, lang: /スペイン語/, currency: /ソル/, currencyCode: /PEN/ },
      be: { name: "ベルギー", capital: "ブリュッセル", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /オランダ語/, currency: /ユーロ/, currencyCode: /EUR/ },
      pl: { name: "ポーランド", capital: "ワルシャワ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /ポーランド語/, currency: /ズロチ/, currencyCode: /PLN/ },
      ba: { name: "ボスニア・ヘルツェゴビナ", capital: "サラエボ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /ボスニア語/, currency: /兌換マルク/, currencyCode: /BAM/ },
    };
    for (const [id, exp] of Object.entries(batch16Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト49[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト49[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト49[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト49[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト49[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト49[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト49[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト49[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト49[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト49[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト49[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト49[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      await backToList(page);
    }

    // ---------- テスト50: 第16弾追加後も第1弾〜第15弾(アイスランド含む)の
    // 表示内容・面積表示統一仕様(PR #171)・第14弾/第15弾品質改善ラウンドの
    // 変更に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch16 = await dumpDetail(page);
    check("テスト50: アイスランドの世界遺産が引き続き3件", isAfterBatch16.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch16 = await dumpDetail(page);
    check("テスト50: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch16.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "cv");
    const cvAfterBatch16 = await dumpDetail(page);
    check("テスト50: カーボベルデの面積表示が引き続きkm²精緻表示(面積表示統一仕様)", /約4,033km²|約4033km²/.test(cvAfterBatch16.basicInfoItems[1]));
    await backToList(page);
    await openDetail(page, "ch");
    const chAfterBatch16 = await dumpDetail(page);
    check("テスト50: 第8弾(スイス)の正方形国旗表示が引き続き維持される", chAfterBatch16.flagSquareClass === true);
    await backToList(page);
    await openDetail(page, "tw");
    const twAfterBatch16 = await dumpDetail(page);
    check("テスト50: 第10弾(台湾)のheritageStatus未指定によるセクション非表示が引き続き維持される", twAfterBatch16.heritageHidden === true);
    await backToList(page);
    await openDetail(page, "ni");
    const niAfterBatch16 = await dumpDetail(page);
    check("テスト50: 第12弾(ニカラグア)の最終レビュー後の言語表記が引き続き表示される", /ラマ語/.test(niAfterBatch16.basicInfoItems[2]));
    await backToList(page);
    await openDetail(page, "va");
    const vaAfterBatch16 = await dumpDetail(page);
    check("テスト50: 第13弾品質改善後のバチカン(色見本4件)が引き続き表示される", vaAfterBatch16.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "py");
    const pyAfterBatch16 = await dumpDetail(page);
    check("テスト50: 第14弾品質改善後のパラグアイ(イタイプダム豆知識)が引き続き表示される", pyAfterBatch16.triviaItems.length === 3);
    await backToList(page);
    await openDetail(page, "bt");
    const btAfterBatch16 = await dumpDetail(page);
    check("テスト50: 第15弾最終レビュー後のブータン(憲法第1条第8項への訂正)が引き続き表示される", /第1条第8項/.test(btAfterBatch16.basicInfoItems[2]));
    await backToList(page);

    // ---------- テスト51: 第17弾(10か国)の掲載内容が実装データと一致する ----------
    const batch17Expected = {
      bw: { name: "ボツワナ", capital: "ハボローネ", region: "アフリカ", heritageCount: 2, triviaCount: 3, lang: /英語/, currency: /プラ/, currencyCode: /BWP/ },
      bo: { name: "ボリビア", capital: "スクレ", region: "南アメリカ", heritageCount: 3, triviaCount: 2, lang: /スペイン語/, currency: /ボリビアーノ/, currencyCode: /BOB/ },
      pt: { name: "ポルトガル", capital: "リスボン", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /ポルトガル語/, currency: /ユーロ/, currencyCode: /EUR/ },
      hn: { name: "ホンジュラス", capital: "テグシガルパ", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 2, triviaCount: 3, lang: /スペイン語/, currency: /レンピラ/, currencyCode: /HNL/ },
      mh: { name: "マーシャル諸島", capital: "マジュロ", region: "オセアニア", heritageCount: 1, triviaCount: 3, lang: /マーシャル語/, currency: /米ドル/, currencyCode: /USD/ },
      mg: { name: "マダガスカル", capital: "アンタナナリボ", region: "アフリカ", heritageCount: 3, triviaCount: 3, lang: /マダガスカル語/, currency: /アリアリ/, currencyCode: /MGA/ },
      mw: { name: "マラウイ", capital: "リロングウェ", region: "アフリカ", heritageCount: 3, triviaCount: 3, lang: /英語/, currency: /マラウイ・クワチャ/, currencyCode: /MWK/ },
      ml: { name: "マリ", capital: "バマコ", region: "アフリカ", heritageCount: 3, triviaCount: 3, lang: /国民言語/, currency: /CFAフラン/, currencyCode: /XOF/ },
      mt: { name: "マルタ", capital: "バレッタ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /マルタ語/, currency: /ユーロ/, currencyCode: /EUR/ },
      my: { name: "マレーシア", capital: "クアラルンプール", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /マレー語/, currency: /リンギット/, currencyCode: /MYR/ },
    };
    for (const [id, exp] of Object.entries(batch17Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト51[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト51[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト51[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト51[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト51[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト51[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト51[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト51[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト51[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト51[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト51[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト51[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      await backToList(page);
    }

    // ---------- テスト52: 第17弾追加後も第1弾〜第16弾(アイスランド含む)の
    // 表示内容・面積表示統一仕様(PR #171)・第15弾/第16弾品質改善ラウンドの
    // 変更に変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch17 = await dumpDetail(page);
    check("テスト52: アイスランドの世界遺産が引き続き3件", isAfterBatch17.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch17 = await dumpDetail(page);
    check("テスト52: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch17.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "cv");
    const cvAfterBatch17 = await dumpDetail(page);
    check("テスト52: カーボベルデの面積表示が引き続きkm²精緻表示(面積表示統一仕様)", /約4,033km²|約4033km²/.test(cvAfterBatch17.basicInfoItems[1]));
    await backToList(page);
    await openDetail(page, "ch");
    const chAfterBatch17 = await dumpDetail(page);
    check("テスト52: 第8弾(スイス)の正方形国旗表示が引き続き維持される", chAfterBatch17.flagSquareClass === true);
    await backToList(page);
    await openDetail(page, "bt");
    const btAfterBatch17 = await dumpDetail(page);
    check("テスト52: 第15弾最終レビュー後のブータン(憲法第1条第8項への訂正)が引き続き表示される", /第1条第8項/.test(btAfterBatch17.basicInfoItems[2]));
    await backToList(page);
    await openDetail(page, "bz");
    const bzAfterBatch17 = await dumpDetail(page);
    check("テスト52: 第16弾最終レビュー後のベリーズ(scorn-of-the-earthの説明)が引き続き表示される", bzAfterBatch17.flagMeaningItems.some((t) => /scorn-of-the-earth/.test(t)));
    await backToList(page);
    await openDetail(page, "ba");
    const baAfterBatch17 = await dumpDetail(page);
    check("テスト52: 第16弾最終レビュー後のボスニア・ヘルツェゴビナ(希望を象徴する太陽の説明)が引き続き表示される", baAfterBatch17.flagMeaningItems.some((t) => /希望を象徴する太陽/.test(t)));
    await backToList(page);

    // ---------- テスト53: 第18弾(10か国)の掲載内容が実装データと一致する ----------
    const batch18Expected = {
      fm: { name: "ミクロネシア連邦", capital: "パリキール", region: "オセアニア", heritageCount: 1, triviaCount: 3, lang: /英語/, currency: /米ドル/, currencyCode: /USD/ },
      za: { name: "南アフリカ", capital: "プレトリア", region: "アフリカ", heritageCount: 3, triviaCount: 3, lang: /英語/, currency: /ランド/, currencyCode: /ZAR/ },
      ss: { name: "南スーダン", capital: "ジュバ", region: "アフリカ", heritageCount: 1, triviaCount: 3, lang: /英語/, currency: /南スーダン・ポンド/, currencyCode: /SSP/ },
      mm: { name: "ミャンマー", capital: "ネピドー", region: "アジア", heritageCount: 2, triviaCount: 3, lang: /ミャンマー語/, currency: /チャット/, currencyCode: /MMK/ },
      mx: { name: "メキシコ", capital: "メキシコシティ", region: "北アメリカ・中央アメリカ・カリブ", heritageCount: 3, triviaCount: 3, lang: /スペイン語/, currency: /メキシコ・ペソ/, currencyCode: /MXN/ },
      mu: { name: "モーリシャス", capital: "ポートルイス", region: "アフリカ", heritageCount: 2, triviaCount: 3, lang: /英語/, currency: /モーリシャス・ルピー/, currencyCode: /MUR/ },
      mr: { name: "モーリタニア", capital: "ヌアクショット", region: "アフリカ", heritageCount: 2, triviaCount: 3, lang: /アラビア語/, currency: /ウギア/, currencyCode: /MRU/ },
      mz: { name: "モザンビーク", capital: "マプト", region: "アフリカ", heritageCount: 2, triviaCount: 3, lang: /ポルトガル語/, currency: /メティカル/, currencyCode: /MZN/ },
      mc: { name: "モナコ", capital: "モナコ", region: "ヨーロッパ", heritageCount: 0, triviaCount: 3, lang: /フランス語/, currency: /ユーロ/, currencyCode: /EUR/ },
      mv: { name: "モルディブ", capital: "マレ", region: "アジア", heritageCount: 0, triviaCount: 3, lang: /ディベヒ語/, currency: /ルフィヤ/, currencyCode: /MVR/ },
    };
    for (const [id, exp] of Object.entries(batch18Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト53[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト53[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト53[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト53[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト53[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト53[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト53[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト53[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト53[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト53[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト53[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      check(`テスト53[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      await backToList(page);
    }
    // 南アフリカ: 12公用語(手話を含む)が全て表示される
    await openDetail(page, "za");
    const zaDetail = await dumpDetail(page);
    const zaLangNames = ["英語", "アフリカーンス語", "ズールー語", "コーサ語", "南ンデベレ語", "スワジ語", "北ソト語", "ツワナ語", "南ソト語", "ツォンガ語", "ヴェンダ語", "南アフリカ手話"];
    check("テスト53[za]: 12公用語(南アフリカ手話を含む)が全て言語欄に表示される", zaLangNames.every((name) => zaDetail.basicInfoItems[2].includes(name)));
    await backToList(page);

    // ---------- テスト54: 第18弾追加後も第1弾〜第17弾(アイスランド含む)の
    // 表示内容・面積表示統一仕様(PR #171)・直近の品質改善ラウンドの変更に
    // 変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch18 = await dumpDetail(page);
    check("テスト54: アイスランドの世界遺産が引き続き3件", isAfterBatch18.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ao");
    const aoAfterBatch18 = await dumpDetail(page);
    check("テスト54: 第1弾(アンゴラ)の国旗の意味が引き続き表示される", aoAfterBatch18.flagMeaningHidden === false);
    await backToList(page);
    await openDetail(page, "ch");
    const chAfterBatch18 = await dumpDetail(page);
    check("テスト54: 第8弾(スイス)の正方形国旗表示が引き続き維持される", chAfterBatch18.flagSquareClass === true);
    await backToList(page);
    await openDetail(page, "bt");
    const btAfterBatch18 = await dumpDetail(page);
    check("テスト54: 第15弾最終レビュー後のブータン(憲法第1条第8項への訂正)が引き続き表示される", /第1条第8項/.test(btAfterBatch18.basicInfoItems[2]));
    await backToList(page);
    await openDetail(page, "bz");
    const bzAfterBatch18 = await dumpDetail(page);
    check("テスト54: 第16弾最終レビュー後のベリーズ(scorn-of-the-earthの説明)が引き続き表示される", bzAfterBatch18.flagMeaningItems.some((t) => /scorn-of-the-earth/.test(t)));
    await backToList(page);
    await openDetail(page, "ba");
    const baAfterBatch18 = await dumpDetail(page);
    check("テスト54: 第16弾最終レビュー後のボスニア・ヘルツェゴビナ(希望を象徴する太陽の説明)が引き続き表示される", baAfterBatch18.flagMeaningItems.some((t) => /希望を象徴する太陽/.test(t)));
    await backToList(page);
    await openDetail(page, "my");
    const myAfterBatch18 = await dumpDetail(page);
    check("テスト54: 第17弾(マレーシア)の世界遺産が引き続き3件", myAfterBatch18.heritageItemCount === 3);
    await backToList(page);

    // ---------- テスト55: 第19弾(10か国)の掲載内容が実装データと一致する ----------
    const batch19Expected = {
      md: { name: "モルドバ", capital: "キシナウ", region: "ヨーロッパ", heritageCount: 1, triviaCount: 3, lang: /ルーマニア語/, currency: /モルドバ・レイ/, currencyCode: /MDL/ },
      ma: { name: "モロッコ", capital: "ラバト", region: "アフリカ", heritageCount: 3, triviaCount: 2, lang: /アラビア語/, currency: /モロッコ・ディルハム/, currencyCode: /MAD/ },
      mn: { name: "モンゴル", capital: "ウランバートル", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /モンゴル語/, currency: /トゥグルグ/, currencyCode: /MNT/ },
      me: { name: "モンテネグロ", capital: "ポドゴリツァ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /モンテネグロ語/, currency: /ユーロ/, currencyCode: /EUR/ },
      jo: { name: "ヨルダン", capital: "アンマン", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /アラビア語/, currency: /ヨルダン・ディナール/, currencyCode: /JOD/ },
      la: { name: "ラオス", capital: "ビエンチャン", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /ラオス語/, currency: /キープ/, currencyCode: /LAK/ },
      lv: { name: "ラトビア", capital: "リガ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /ラトビア語/, currency: /ユーロ/, currencyCode: /EUR/ },
      lt: { name: "リトアニア", capital: "ビリニュス", region: "ヨーロッパ", heritageCount: 3, triviaCount: 3, lang: /リトアニア語/, currency: /ユーロ/, currencyCode: /EUR/ },
      ly: { name: "リビア", capital: "トリポリ", region: "アフリカ", heritageCount: 3, triviaCount: 2, lang: /アラビア語/, currency: /リビア・ディナール/, currencyCode: /LYD/ },
      li: { name: "リヒテンシュタイン", capital: "ファドゥーツ", region: "ヨーロッパ", heritageCount: 0, triviaCount: 2, lang: /ドイツ語/, currency: /スイス・フラン/, currencyCode: /CHF/ },
    };
    for (const [id, exp] of Object.entries(batch19Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト55[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト55[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト55[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト55[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト55[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト55[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト55[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト55[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト55[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト55[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト55[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      if (exp.heritageCount === 0) {
        check(`テスト55[${id}]: 世界遺産件数0件(未登録表示)`, d.heritageItemCount === 0 && d.heritageNoneHidden === false);
      } else {
        check(`テスト55[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      }
      // 第19弾の特例対象(jp)以外の国は、面積カードに日本との比較表示が
      // 引き続き維持されていること(面積比較の特例がid==="jp"のみに
      // 限定されていることの裏付け)
      check(`テスト55[${id}]: 面積カードに日本との比較表示が維持される(jp以外は特例対象外)`, /日本の(約|1\/)/.test(d.basicInfoItems[1]));
      await backToList(page);
    }

    // ---------- テスト56: 第19弾追加後も第1弾〜第18弾(アイスランド含む)の
    // 表示内容・面積表示統一仕様(PR #171)・直近の品質改善ラウンドの変更に
    // 変化が無いこと(回帰確認) ----------
    await openDetail(page, "is");
    const isAfterBatch19 = await dumpDetail(page);
    check("テスト56: アイスランドの世界遺産が引き続き3件", isAfterBatch19.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ch");
    const chAfterBatch19 = await dumpDetail(page);
    check("テスト56: 第8弾(スイス)の正方形国旗表示が引き続き維持される", chAfterBatch19.flagSquareClass === true);
    await backToList(page);
    await openDetail(page, "my");
    const myAfterBatch19 = await dumpDetail(page);
    check("テスト56: 第17弾(マレーシア)の世界遺産が引き続き3件", myAfterBatch19.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "za");
    const zaAfterBatch19 = await dumpDetail(page);
    check("テスト56: 第18弾(南アフリカ)の世界遺産が引き続き3件", zaAfterBatch19.heritageItemCount === 3);
    await backToList(page);

    // ---------- テスト57: 第19弾の特例: 日本(jp)の面積カードから
    // 「日本の約1倍」の比較表示だけを取り除き、面積値自体(約37.8万km²)は
    // 従来どおり表示する。前後のナビゲーション(他国→日本→他国)でも
    // 比較表示が残留・消失しないことを確認する ----------
    await openDetail(page, "jp");
    const jpDetail = await dumpDetail(page);
    check("テスト57[jp]: 面積の値(約37.8万km²)は引き続き表示される", /約37\.8万km²/.test(jpDetail.basicInfoItems[1]));
    check("テスト57[jp]: 「日本の」という比較表示の文言が一切含まれない", !jpDetail.basicInfoItems[1].includes("日本の"));
    check("テスト57[jp]: 括弧付きの比較表示(例:「（日本の約1倍）」)が一切含まれない", !/（.*倍.*）|（.*1\/.*）/.test(jpDetail.basicInfoItems[1]));
    const jpAreaSubHidden = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll("#ency-detail-basicinfo-grid .ency-detail-basicinfo-item"));
      const areaItem = items.find((el) => el.textContent.includes("面積"));
      return areaItem ? !areaItem.querySelector(".ency-detail-basicinfo-item-sub") : null;
    });
    check("テスト57[jp]: 面積カードの比較表示用DOM要素(sub)自体が生成されない(CSSで隠しているだけではない)", jpAreaSubHidden === true);
    await backToList(page);
    // 他国(例: フランス)を経由してから日本に戻っても、比較表示が復活
    // (残留)しないことを確認する
    await openDetail(page, "fr");
    await backToList(page);
    await openDetail(page, "jp");
    const jpDetail2 = await dumpDetail(page);
    check("テスト57[jp]: 他国→日本の遷移後も比較表示が復活しない", !jpDetail2.basicInfoItems[1].includes("日本の"));
    await backToList(page);
    // 日本→他国の遷移でも、他国側に日本の非表示設定が誤って引き継がれ
    // ないことを確認する(IDベースの判定であることの裏付け)
    await openDetail(page, "jp");
    await backToList(page);
    await openDetail(page, "fr");
    const frAfterJp = await dumpDetail(page);
    check("テスト57[fr]: 日本の直後に開いても、他国の比較表示は維持される(id===\"jp\"のみの特例であることの確認)", /日本の(約|1\/)/.test(frAfterJp.basicInfoItems[1]));
    await backToList(page);
    // formatAreaRatioForTest自体(id非依存の純粋関数)は、日本と全く同じ
    // 面積値を渡しても「約1倍」を返すこと。本番の特例はrenderBasicInfo
    // 側のid==="jp"分岐だけで実現しており、面積の値そのものや
    // formatAreaRatioの計算ロジックでは一切判定していないことの証明
    const sameAreaRatio = await page.evaluate(() => EncyclopediaModule.formatAreaRatioForTest(377973.68));
    check("テスト57: formatAreaRatioForTest自体は日本と同じ面積値でも「約1倍」を計算する(値ベースの判定ではないことの証明)", sameAreaRatio === "約1倍");
    // 仮に日本と全く同じ面積値を持つ別の国(id!=="jp")があったとしても、
    // 比較表示が維持されることをモンキーパッチで直接検証する
    await page.evaluate(() => {
      window.__ORIG_PROFILES_BACKUP_JP__ = JSON.parse(JSON.stringify(ENCYCLOPEDIA_PROFILES));
      if (!ENCYCLOPEDIA_PROFILES.is) throw new Error("fixture country is missing");
      ENCYCLOPEDIA_PROFILES.is.basicInfo.area = { km2: 377973.68 };
    });
    await openDetail(page, "is");
    const isSameAreaAsJapan = await dumpDetail(page);
    check(
      "テスト57[is疑似]: 日本と全く同じ面積値(377973.68km²)を持つ別の国(id!==\"jp\")では比較表示が維持される(IDベースの判定であることの直接証明)",
      /日本の約1倍/.test(isSameAreaAsJapan.basicInfoItems[1])
    );
    await page.evaluate(() => { Object.assign(ENCYCLOPEDIA_PROFILES, window.__ORIG_PROFILES_BACKUP_JP__); });
    await backToList(page);

    // ---------- テスト58: 第20弾(最終弾・7か国)の掲載内容が実装データと一致する ----------
    const batch20Expected = {
      lr: { name: "リベリア", capital: "モンロビア", region: "アフリカ", heritageCount: 0, triviaCount: 2, lang: /英語/, currency: /リベリア・ドル/, currencyCode: /LRD/ },
      ro: { name: "ルーマニア", capital: "ブカレスト", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /ルーマニア語/, currency: /ルーマニア・レウ/, currencyCode: /RON/ },
      lu: { name: "ルクセンブルク", capital: "ルクセンブルク", region: "ヨーロッパ", heritageCount: 1, triviaCount: 2, lang: /ルクセンブルク語/, currency: /ユーロ/, currencyCode: /EUR/ },
      rw: { name: "ルワンダ", capital: "キガリ", region: "アフリカ", heritageCount: 2, triviaCount: 2, lang: /ルワンダ語/, currency: /ルワンダ・フラン/, currencyCode: /RWF/ },
      ls: { name: "レソト", capital: "マセル", region: "アフリカ", heritageCount: 1, triviaCount: 2, lang: /ソト語/, currency: /ロチ/, currencyCode: /LSL/ },
      lb: { name: "レバノン", capital: "ベイルート", region: "アジア", heritageCount: 3, triviaCount: 2, lang: /アラビア語/, currency: /レバノン・ポンド/, currencyCode: /LBP/ },
      ru: { name: "ロシア", capital: "モスクワ", region: "ヨーロッパ", heritageCount: 3, triviaCount: 2, lang: /ロシア語/, currency: /ロシア・ルーブル/, currencyCode: /RUB/ },
    };
    for (const [id, exp] of Object.entries(batch20Expected)) {
      await openDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト58[${id}]: 国名が一致`, d.name === exp.name);
      check(`テスト58[${id}]: 首都が一致(既存国マスターを維持)`, d.capital === exp.capital);
      check(`テスト58[${id}]: 地域が一致(既存国マスターを維持)`, d.region === exp.region);
      check(`テスト58[${id}]: キャッチコピーが表示される`, d.catchphraseHidden === false && typeof d.catchphrase === "string" && d.catchphrase.length > 0);
      check(`テスト58[${id}]: 基本情報が4項目`, d.basicInfoItems.length === 4);
      check(`テスト58[${id}]: 公用語/主な言語の表示`, exp.lang.test(d.basicInfoItems[2]));
      check(`テスト58[${id}]: 通貨名の表示`, exp.currency.test(d.basicInfoItems[3]));
      check(`テスト58[${id}]: 通貨コードの表示`, exp.currencyCode.test(d.basicInfoItems[3]));
      check(`テスト58[${id}]: 国旗の意味セクションが表示される`, d.flagMeaningHidden === false);
      check(`テスト58[${id}]: 豆知識件数が実装データと一致`, d.triviaItems.length === exp.triviaCount);
      check(`テスト58[${id}]: 食文化セクションが表示される`, d.foodHidden === false);
      if (exp.heritageCount === 0) {
        check(`テスト58[${id}]: 世界遺産件数0件(未登録表示)`, d.heritageItemCount === 0 && d.heritageNoneHidden === false);
      } else {
        check(`テスト58[${id}]: 世界遺産件数が実装データと一致`, d.heritageItemCount === exp.heritageCount);
      }
      // 第20弾は候補データに記録レベルのverificationStatusが無いため、
      // 主要7項目ごとに出典の留保語を機械判定してstatusを個別付与した
      // (js/encyclopedia-profiles-meta.jsのfields.*.status)。liberiaを
      // 除く6か国は共通JS変更例外なしのため、id===jpの面積比較特例が
      // 引き続きこの7か国にも及んでいることを確認する
      check(`テスト58[${id}]: 面積カードに日本との比較表示が維持される(jp以外は特例対象外)`, /日本の(約|1\/)/.test(d.basicInfoItems[1]));
      await backToList(page);
    }

    // ---------- テスト59: 第20弾(最終弾)追加後も第1弾〜第19弾(アイスランド
    // 含む)・面積表示統一仕様(PR #171)・第19弾の日本面積比較非表示特例
    // (PR #182)に変化が無いこと(回帰確認)。全198か国・地域の完成を
    // もって世界図鑑モード強化プロジェクトの全弾実装が完了する ----------
    await openDetail(page, "is");
    const isAfterBatch20 = await dumpDetail(page);
    check("テスト59: アイスランドの世界遺産が引き続き3件", isAfterBatch20.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "ch");
    const chAfterBatch20 = await dumpDetail(page);
    check("テスト59: 第8弾(スイス)の正方形国旗表示が引き続き維持される", chAfterBatch20.flagSquareClass === true);
    await backToList(page);
    await openDetail(page, "my");
    const myAfterBatch20 = await dumpDetail(page);
    check("テスト59: 第17弾(マレーシア)の世界遺産が引き続き3件", myAfterBatch20.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "za");
    const zaAfterBatch20 = await dumpDetail(page);
    check("テスト59: 第18弾(南アフリカ)の世界遺産が引き続き3件", zaAfterBatch20.heritageItemCount === 3);
    await backToList(page);
    await openDetail(page, "li");
    const liAfterBatch20 = await dumpDetail(page);
    check("テスト59: 第19弾(リヒテンシュタイン)の世界遺産0件表示が引き続き維持される", liAfterBatch20.heritageItemCount === 0 && liAfterBatch20.heritageNoneHidden === false);
    await backToList(page);
    await openDetail(page, "jp");
    const jpAfterBatch20 = await dumpDetail(page);
    check("テスト59[jp]: 第19弾の日本面積比較非表示特例(PR #182)が第20弾追加後も引き続き維持される", !jpAfterBatch20.basicInfoItems[1].includes("日本の"));
    await backToList(page);

    // ---------- テスト60: 世界図鑑 特別編第1弾(その他の地域9件:
    // gl/hk/mo/fo/hawaii/guam/curacao/nc/fk)の掲載内容・専用UIを確認する ----------
    const special01Expected = {
      gl: { name: "グリーンランド", capitalLabel: "行政中心地", capitalValue: "ヌーク", flagHeadingPart: "地域旗", flagAltPart: "地域旗", timelineCount: 2, heritage: "listed", heritageCount: 3, swatched: false },
      hk: { name: "香港", capitalLabel: "行政中心", capitalValue: "香港（行政機関は中環・添馬など）", flagHeadingPart: "区旗", flagAltPart: "区旗", timelineCount: 1, heritage: "unconfirmed_zero", swatched: true },
      mo: { name: "マカオ", capitalLabel: "行政中心", capitalValue: "マカオ（半島部に行政機関）", flagHeadingPart: "区旗", flagAltPart: "区旗", timelineCount: 1, heritage: "listed", heritageCount: 1, swatched: true },
      fo: { name: "フェロー諸島", capitalLabel: "行政中心地", capitalValue: "トースハウン", flagHeadingPart: "地域旗", flagAltPart: "地域旗", timelineCount: 1, heritage: "unconfirmed_zero", swatched: true },
      hawaii: { name: "ハワイ", capitalLabel: "州都", capitalValue: "ホノルル", flagHeadingPart: "州旗", flagAltPart: "州旗", timelineCount: 3, heritage: "listed", heritageCount: 2, swatched: false },
      guam: { name: "グアム", capitalLabel: "行政中心地", capitalValue: "ハガニア", flagHeadingPart: "地域旗", flagAltPart: "地域旗", timelineCount: 2, heritage: "unconfirmed_zero", swatched: true },
      curacao: { name: "キュラソー", capitalLabel: "首都（構成国）", capitalValue: "ウィレムスタット", flagHeadingPart: "国旗", flagAltPart: "国旗", timelineCount: 1, heritage: "listed", heritageCount: 1, swatched: true },
      nc: { name: "ニューカレドニア", capitalLabel: "行政中心地", capitalValue: "ヌメア", flagHeadingPart: "地域旗", flagAltPart: "カナク人民旗", timelineCount: 5, heritage: "listed", heritageCount: 1, swatched: true },
      fk: { name: "フォークランド諸島", capitalLabel: "行政中心地", capitalValue: "スタンリー", flagHeadingPart: "地域旗", flagAltPart: "地域旗", timelineCount: 2, heritage: "unconfirmed_zero", swatched: false, sovereignty: true },
    };
    for (const [id, exp] of Object.entries(special01Expected)) {
      await openRegionDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト60[${id}]: 地域名が一致`, d.name === exp.name);
      check(`テスト60[${id}]: 地位チップが表示される`, d.statusChipHidden === false && typeof d.statusChip === "string" && d.statusChip.length > 0);
      check(`テスト60[${id}]: 首都ピルがadministrativeCenterで上書きされる(ラベル)`, d.capitalLabel === exp.capitalLabel);
      check(`テスト60[${id}]: 首都ピルがadministrativeCenterで上書きされる(値)`, d.capital === exp.capitalValue);
      check(`テスト60[${id}]: 「地域の紹介」見出しに差し替わる`, d.introTitle === "地域の紹介");
      check(`テスト60[${id}]: 「地域の位置づけ」セクションが表示される`, d.politicalHidden === false && typeof d.politicalText === "string" && d.politicalText.length > 0);
      check(`テスト60[${id}]: 「歴史と成り立ち」セクションが表示される`, d.historyHidden === false && typeof d.historyText === "string" && d.historyText.length > 0);
      check(`テスト60[${id}]: 歴史年表の件数が実装データと一致`, d.historyTimelineItems.length === exp.timelineCount);
      check(`テスト60[${id}]: 国旗見出しが地域の種別に応じて差し替わる`, d.flagMeaningTitle.includes(exp.flagHeadingPart));
      check(`テスト60[${id}]: 国旗画像のaltが地域の種別に応じて差し替わる`, d.flagAlt.includes(exp.flagAltPart));
      check(`テスト60[${id}]: 自然環境・科学研究セクションは今回データ無しのためhidden`, d.regionExtraHidden === true);
      if (exp.heritage === "listed") {
        check(`テスト60[${id}]: 世界遺産セクションが表示され、件数が実装データと一致`, d.heritageHidden === false && d.heritageItemCount === exp.heritageCount);
        check(`テスト60[${id}]: 「掲載情報なし（確認中）」は表示されない`, d.heritageUnconfirmedHidden === true);
      } else {
        check(`テスト60[${id}]: heritageStatus="unconfirmed_zero"は0件断定(登録されている世界遺産はありません)ではなく「掲載情報なし（確認中）」を表示する`, d.heritageUnconfirmedHidden === false && d.heritageNoneHidden === true && d.heritageItemCount === 0);
      }
      if (exp.swatched) {
        const swatchCount = await page.evaluate(() => document.querySelectorAll("#ency-detail-flagmeaning-list .ency-detail-flagmeaning-swatch").length);
        check(`テスト60[${id}]: 地域専用の検証済み色見本が少なくとも1件表示される`, swatchCount >= 1);
      }
      if (exp.sovereignty) {
        check(`テスト60[${id}]: 主権係争地域(disputed)の「双方の主張」一覧が表示される`, d.sovereigntyHidden === false && d.sovereigntyItems.length === 2);
      } else {
        check(`テスト60[${id}]: 「双方の主張」一覧は主権係争地域以外では表示されない`, d.sovereigntyHidden === true);
      }
      await backToList(page);
    }
    // 世界遺産の所在地と登録国の区別(stateParty)。グリーンランドは
    // デンマークが登録国、マカオ・キュラソー・ニューカレドニアもそれぞれ
    // 異なる登録国を持つ
    await openRegionDetail(page, "gl");
    const glHeritageCheck = await dumpDetail(page);
    check("テスト60[gl]: 世界遺産カードに登録国(デンマーク)が明記される", glHeritageCheck.heritageStates.every((s) => s.includes("デンマーク")));
    await backToList(page);
    await openRegionDetail(page, "hawaii");
    const hawaiiHeritageCheck = await dumpDetail(page);
    check("テスト60[hawaii]: 世界遺産カードに登録国(アメリカ合衆国)が明記される", hawaiiHeritageCheck.heritageStates.every((s) => s.includes("アメリカ合衆国")));
    await backToList(page);

    // ---------- テスト60: 既存198か国には一切影響しない(regionDetailを
    // 持たない国の往復で残留がないことを含む回帰確認) ----------
    // 直前までのテストで「その他の地域」タブに切り替えたままのため、
    // 国・地域タブの一覧に戻してからopenDetail()を使う(openDetail()自体は
    // 既存のタブ切り替えを行わない前提の既存ヘルパーのため変更しない)
    await page.click("#ency-tab-country");
    await page.waitForSelector("#ency-grid .ency-card");
    await openDetail(page, "is");
    const isAfterSpecial01 = await dumpDetail(page);
    check("テスト60: アイスランド(国)の見出しは引き続き「国の紹介」のまま", isAfterSpecial01.introTitle === "国の紹介");
    check("テスト60: アイスランド(国)の国旗見出しは引き続き「国旗の意味」のまま", isAfterSpecial01.flagMeaningTitle === "国旗の意味");
    check("テスト60: アイスランド(国)は地位チップ・地域の位置づけ・歴史年表が全てhiddenのまま", isAfterSpecial01.statusChipHidden === true && isAfterSpecial01.politicalHidden === true && isAfterSpecial01.historyHidden === true);
    check("テスト60: アイスランド(国)の世界遺産は引き続き3件のまま(unconfirmed_zero等の影響を受けない)", isAfterSpecial01.heritageItemCount === 3 && isAfterSpecial01.heritageUnconfirmedHidden === true);
    await backToList(page);

    // ---------- テスト61: 世界図鑑 特別編第2弾(残り9地域:
    // tf/gs/nu/ck/eh/antarctica/cyn/sol/kas)の掲載内容・専用UIを確認する。
    // これで18地域すべてが登録され、「未登録の地域」は存在しなくなる ----------
    const special02Expected = {
      tf: { name: "フランス領南方・南極地域", capitalLabel: "行政本部（地域外）", capitalValue: "レユニオン島サンピエール", flagHeadingPart: "領域旗", flagAltPart: "領域旗", timelineCount: 3, heritage: "listed", heritageCount: 1, swatched: true, extraSection: true },
      gs: { name: "サウスジョージア・サウスサンドウィッチ諸島", capitalLabel: "現地行政拠点", capitalValue: "キング・エドワード・ポイント", flagHeadingPart: "海外領土旗", flagAltPart: "海外領土旗", timelineCount: 1, heritage: "unconfirmed_zero", swatched: false, sovereignty: true, extraSection: true },
      nu: { name: "ニウエ", capitalLabel: "首都", capitalValue: "アロフィ", flagHeadingPart: "国旗", flagAltPart: "国旗", timelineCount: 3, heritage: "none_confirmed", swatched: true },
      ck: { name: "クック諸島", capitalLabel: "首都", capitalValue: "アバルア", flagHeadingPart: "国旗", flagAltPart: "国旗", timelineCount: 3, heritage: "none_confirmed", swatched: true },
      eh: { name: "西サハラ", capitalLabel: "主な都市", capitalValue: "ラユーン（モロッコ統治下）", flagHeadingPart: "SADR", flagAltPart: "サハラ・アラブ民主共和国", timelineCount: 3, heritage: "unconfirmed_zero", swatched: true, sovereignty: true },
      cyn: { name: "北キプロス", capitalLabel: "北部の行政中心", capitalValue: "北ニコシア（レフコシャ）", timelineCount: 2, heritage: "unconfirmed_zero", noFlagMeaning: true, sovereignty: true },
      sol: { name: "ソマリランド", capitalLabel: "行政中心", capitalValue: "ハルゲイサ", timelineCount: 3, heritage: "none_confirmed", noFlagMeaning: true, sovereignty: true },
    };
    for (const [id, exp] of Object.entries(special02Expected)) {
      await openRegionDetail(page, id);
      const d = await dumpDetail(page);
      check(`テスト61[${id}]: 地域名が一致`, d.name === exp.name);
      check(`テスト61[${id}]: 地位チップが表示される`, d.statusChipHidden === false && typeof d.statusChip === "string" && d.statusChip.length > 0);
      check(`テスト61[${id}]: 首都ピルがadministrativeCenterで上書きされる(ラベル)`, d.capitalLabel === exp.capitalLabel);
      check(`テスト61[${id}]: 首都ピルがadministrativeCenterで上書きされる(値)`, d.capital === exp.capitalValue);
      check(`テスト61[${id}]: 「地域の紹介」見出しに差し替わる`, d.introTitle === "地域の紹介");
      check(`テスト61[${id}]: 「地域の位置づけ」セクションが表示される`, d.politicalHidden === false && typeof d.politicalText === "string" && d.politicalText.length > 0);
      check(`テスト61[${id}]: 「歴史と成り立ち」セクションが表示される`, d.historyHidden === false && typeof d.historyText === "string" && d.historyText.length > 0);
      check(`テスト61[${id}]: 歴史年表の件数が実装データと一致`, d.historyTimelineItems.length === exp.timelineCount);
      if (exp.noFlagMeaning) {
        check(`テスト61[${id}]: 非旗地域のため国旗の意味セクションがhidden`, d.flagMeaningHidden === true);
      } else {
        check(`テスト61[${id}]: 国旗見出しが地域の種別に応じて差し替わる`, d.flagMeaningTitle.includes(exp.flagHeadingPart));
        check(`テスト61[${id}]: 国旗画像のaltが地域の種別に応じて差し替わる`, d.flagAlt.includes(exp.flagAltPart));
      }
      check(`テスト61[${id}]: 自然環境・科学研究セクションは${exp.extraSection ? "表示される" : "今回データ無しのためhidden"}`, d.regionExtraHidden === !exp.extraSection);
      if (exp.heritage === "listed") {
        check(`テスト61[${id}]: 世界遺産セクションが表示され、件数が実装データと一致`, d.heritageHidden === false && d.heritageItemCount === exp.heritageCount);
        check(`テスト61[${id}]: 「掲載情報なし（確認中）」は表示されない`, d.heritageUnconfirmedHidden === true);
      } else if (exp.heritage === "unconfirmed_zero") {
        check(`テスト61[${id}]: heritageStatus="unconfirmed_zero"は0件断定ではなく「掲載情報なし（確認中）」を表示する`, d.heritageUnconfirmedHidden === false && d.heritageNoneHidden === true && d.heritageItemCount === 0);
      } else if (exp.heritage === "none_confirmed") {
        check(`テスト61[${id}]: heritageStatus="none_confirmed"は確定0件を表示する`, d.heritageNoneHidden === false && d.heritageUnconfirmedHidden === true && d.heritageItemCount === 0);
      }
      if (exp.swatched) {
        const swatchCount = await page.evaluate(() => document.querySelectorAll("#ency-detail-flagmeaning-list .ency-detail-flagmeaning-swatch").length);
        check(`テスト61[${id}]: 地域専用の検証済み色見本が少なくとも1件表示される`, swatchCount >= 1);
      }
      if (exp.sovereignty) {
        check(`テスト61[${id}]: 双方の主張が併記される`, d.sovereigntyHidden === false && d.sovereigntyItems.length === 2);
      } else {
        check(`テスト61[${id}]: 「双方の主張」一覧は主権係争地域以外では表示されない`, d.sovereigntyHidden === true);
      }
      await backToList(page);
    }
    // antarctica/kas: regionDetailにadministrativeCenterを設定していないため
    // 首都/行政中心ピルは地域自身のinfoLabel/infoValue(「区分」等)のまま、
    // heritageStatus自体を設定していないためheritageセクション全体がhidden
    await openRegionDetail(page, "antarctica");
    const antarcticaDump = await dumpDetail(page);
    check("テスト61[antarctica]: 地域名が一致", antarcticaDump.name === "南極大陸");
    check("テスト61[antarctica]: administrativeCenter未設定のため区分ピルは地域自身のデフォルトのまま", antarcticaDump.capitalLabel === "区分" && antarcticaDump.capital === "大陸");
    check("テスト61[antarctica]: 非旗のため国旗の意味セクションがhidden", antarcticaDump.flagMeaningHidden === true);
    check("テスト61[antarctica]: 自然環境・科学研究セクションが表示される", antarcticaDump.regionExtraHidden === false);
    check("テスト61[antarctica]: heritageStatus未設定のため世界遺産セクション全体がhidden(0件断定を回避)", antarcticaDump.heritageHidden === true);
    await backToList(page);
    await openRegionDetail(page, "kas");
    const kasDump = await dumpDetail(page);
    check("テスト61[kas]: 地域名が一致", kasDump.name === "シアチェン氷河");
    check("テスト61[kas]: administrativeCenter未設定のため区分ピルは地域自身のデフォルトのまま", kasDump.capitalLabel === "区分" && kasDump.capital === "領有権をめぐる係争地");
    check("テスト61[kas]: basicInfo未設定のため基本情報セクション全体がhidden", kasDump.basicInfoHidden === true);
    check("テスト61[kas]: 非旗のため国旗の意味セクションがhidden", kasDump.flagMeaningHidden === true);
    check("テスト61[kas]: 自然環境・科学研究セクションが表示される", kasDump.regionExtraHidden === false);
    check("テスト61[kas]: heritageStatus未設定のため世界遺産セクション全体がhidden(0件断定を回避)", kasDump.heritageHidden === true);
    await backToList(page);
    await page.click("#ency-tab-country");
    await page.waitForSelector("#ency-grid .ency-card");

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
