// ==========================================================
// 世界図鑑・全216件 総合品質点検 修正第4弾(世界遺産・出典と例外台帳)。
//
// data_patch.json(メタデータのみ11操作: pr/gl/mo/curacao/nc/hawaii/cynの
// heritageStatus出典・本文確認範囲の追記、antarctica/kasのomittedFields
// 非表示理由の明示)が、本番JSON上の表示に影響しないこと、および
// 実DOM上のheritageStatus表示が独立期待値(heritage_expectations.json)と
// 一致することを検証する。
//
// renderHeritage(profile)は通常編198件・特別編18件の両方で共通に呼ばれる
// 単一の関数で、profile.heritageStatus(listed/none_confirmed/
// unconfirmed_zero/未設定)とprofile.heritageSites配列だけで表示を決定する。
// 今回のdata_patch.jsonはいずれも出典管理データ(js/encyclopedia-profiles-
// meta.js)側の変更のみで、表示用データ(js/encyclopedia-profiles.js)の
// heritageStatus/heritageSitesは一切変更していないため、実DOM表示は
// 変更前と完全に同じになるはずである。本テストはその「無変更」を実測で
// 証明する。
//
// 期待値はheritage_expectations.json(総合品質点検パッケージ、全216件分の
// うち指示された23件)をそのまま埋め込んでいる(ファイル自体はコミットしない)。
//
// 実行方法: node tests/playwright_encyclopedia_audit_fix04_heritage.test.js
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
    const active = await page.$eval(".screen.active", (el) => el.id).catch(() => null);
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
  await page.waitForTimeout(40);
}

async function backToList(page) {
  await page.waitForTimeout(40);
  await dismissAwardIfShown(page);
  const active = await page.$eval(".screen.active", (el) => el.id).catch(() => null);
  if (active === "screen-encyclopedia-detail") {
    await page.click("#btn-ency-detail-back");
    await page.waitForSelector("#screen-encyclopedia-list.active").catch(() => {});
  }
}

async function newPage(browser, consoleErrors, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 1800 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

// 世界遺産セクションの実DOM状態を読み取る
async function readHeritageSection(page) {
  return page.evaluate(() => {
    const section = document.getElementById("ency-detail-heritage");
    const listEl = document.getElementById("ency-detail-heritage-list");
    const noneEl = document.getElementById("ency-detail-heritage-none");
    const unconfirmedEl = document.getElementById("ency-detail-heritage-unconfirmed");
    const countEl = document.getElementById("ency-detail-heritage-count");
    const items = Array.from(listEl.querySelectorAll(".ency-detail-heritage-item")).map((el) => {
      const nameEl = el.querySelector(".ency-detail-heritage-item-name");
      const stateEl = el.querySelector(".ency-detail-heritage-item-state");
      const descEl = el.querySelector(".ency-detail-heritage-item-desc");
      return {
        name: nameEl ? nameEl.textContent : null,
        state: stateEl ? stateEl.textContent : null,
        desc: descEl ? descEl.textContent : null,
      };
    });
    return {
      sectionHidden: section.classList.contains("hidden"),
      noneHidden: noneEl.classList.contains("hidden"),
      unconfirmedHidden: unconfirmedEl.classList.contains("hidden"),
      countText: countEl.textContent,
      itemCount: items.length,
      items,
    };
  });
}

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

async function imageLoadOk(page) {
  return page.evaluate(() => {
    const img = document.getElementById("ency-detail-flag");
    return img ? img.complete && img.naturalWidth > 0 : true;
  });
}

const HERITAGE_EXPECTATIONS = {
  "pr": {status: "listed", sites: [{name: "プエルト・リコのラ・フォルタレサとサン・ファン国定史跡", desc: "スペイン統治時代に築かれた要塞や城壁。UNESCOでは米国の登録物件。", state: null}]},
  "gl": {status: "listed", sites: [{name: "イルリサット・アイスフィヨルド", desc: "氷河から巨大な氷塊が海へ流れ出すフィヨルド。", state: "デンマーク"}, {name: "クヤター：氷床の縁のノース人とイヌイットの農業景観", desc: "異なる時代の農牧文化の痕跡が残る。", state: "デンマーク"}, {name: "アーシヴィスイト＝ニピサット：氷と海の間のイヌイットの狩猟地", desc: "長い狩猟と季節移動の歴史を伝える文化景観。", state: "デンマーク"}]},
  "mo": {status: "listed", sites: [{name: "マカオ歴史地区", desc: "寺院、教会、広場などが東西交流の歴史を伝える。", state: "中国"}]},
  "hawaii": {status: "listed", sites: [{name: "ハワイ火山国立公園", desc: "キラウエアとマウナロアなどの活火山を含む。", state: "アメリカ合衆国"}, {name: "パパハナウモクアケア", desc: "北西ハワイ諸島と周辺海域の広大な複合遺産。先住ハワイアンの文化と海洋生態系の双方が重要。州に関連する遺産として掲載。世界遺産登録範囲と海洋国家記念物の境界は同一ではない。", state: "アメリカ合衆国"}]},
  "curacao": {status: "listed", sites: [{name: "ウィレムスタット歴史地区、中心市街と港", desc: "港を挟む歴史地区の建築が多文化の交流を伝える。", state: "オランダ王国"}]},
  "nc": {status: "listed", sites: [{name: "ニューカレドニアのラグーン：サンゴ礁の多様性と関連生態系", desc: "六つの海域からなる、サンゴ礁と関連生態系の遺産。", state: "フランス"}]},
  "cyn": {status: "unconfirmed_zero", sites: []},
  "antarctica": {status: null, sites: []},
  "kas": {status: null, sites: []},
  "kr": {status: "listed", sites: [{name: "昌徳宮", desc: "自然の地形を生かして造られた王宮と庭園。", state: null}, {name: "石窟庵と仏国寺", desc: "新羅時代の仏教美術と建築を伝える。", state: null}, {name: "済州火山島と溶岩洞窟群", desc: "火山地形や溶岩洞窟が見られる。", state: null}]},
  "ga": {status: "listed", sites: [{name: "イヴィンド国立公園", desc: "熱帯林と川、滝がつくる生態系。", state: null}, {name: "ロペ＝オカンダの生態系と残存文化的景観", desc: "森林と草原に加え、人類の活動を示す遺跡が残る。", state: null}]},
  "jp": {status: "listed", sites: [{name: "富士山―信仰の対象と芸術の源泉", desc: "山への信仰や絵画などの文化を伝える。文化遺産。", state: null}, {name: "姫路城", desc: "白い城壁と優美な姿で知られる近世の城郭。", state: null}, {name: "屋久島", desc: "多雨の山地に樹齢の長いスギなどの森林が広がる。", state: null}]},
  "tw": {status: null, sites: []},
  "hk": {status: "unconfirmed_zero", sites: []},
  "fo": {status: "unconfirmed_zero", sites: []},
  "guam": {status: "unconfirmed_zero", sites: []},
  "fk": {status: "unconfirmed_zero", sites: []},
  "gs": {status: "unconfirmed_zero", sites: []},
  "eh": {status: "unconfirmed_zero", sites: []},
  "tf": {status: "listed", sites: [{name: "フランス領南方地域の陸と海", desc: "クロゼ、ケルゲレン、サンポール・アムステルダムなどの島々と周辺海域からなる自然遺産。海鳥や海生哺乳類の繁殖地を含む。アデリーランドや散在諸島はこの資産に含まれない。", state: "フランス"}]},
  "sol": {status: "none_confirmed", sites: []},
  "ck": {status: "none_confirmed", sites: []},
  "nu": {status: "none_confirmed", sites: []},
};

// spec指定の23件(390pxで確認)
const REPRESENTATIVE_23 = [
  "pr", "gl", "mo", "hawaii", "curacao", "nc", "cyn", "antarctica", "kas",
  "kr", "ga", "jp", "tw", "hk", "fo", "guam", "fk", "gs", "eh", "tf",
  "sol", "ck", "nu",
];

// spec指定の代表7件(320/820/1280pxでも確認)
const REPRESENTATIVE_EXTRA_WIDTH = ["gl", "hawaii", "cyn", "antarctica", "kas", "jp", "sol"];

function checkHeritageSection(prefix, id, result, exp) {
  if (exp.status === null) {
    // antarctica/kas/tw: 非表示(omittedFieldsに保留理由はあるが、画面上は
    // 従来どおりセクション自体が非表示。旧カードも残留しない)
    check(`${prefix}[${id}]: 世界遺産セクションが非表示`, result.sectionHidden === true);
    check(`${prefix}[${id}]: 一覧に旧カードが残留していない`, result.itemCount === 0);
  } else if (exp.status === "none_confirmed") {
    check(`${prefix}[${id}]: セクションが表示される`, result.sectionHidden === false);
    check(`${prefix}[${id}]: 「確認済み0件」メッセージが表示される`, result.noneHidden === false);
    check(`${prefix}[${id}]: 「確認中」メッセージは表示されない`, result.unconfirmedHidden === true);
    check(`${prefix}[${id}]: カード件数が0件`, result.itemCount === 0);
  } else if (exp.status === "unconfirmed_zero") {
    check(`${prefix}[${id}]: セクションが表示される`, result.sectionHidden === false);
    check(`${prefix}[${id}]: 「確認中」メッセージが表示される(0件断定と区別)`, result.unconfirmedHidden === false);
    check(`${prefix}[${id}]: 「確認済み0件」メッセージは表示されない`, result.noneHidden === true);
    check(`${prefix}[${id}]: カード件数が0件`, result.itemCount === 0);
  } else if (exp.status === "listed") {
    check(`${prefix}[${id}]: セクションが表示される`, result.sectionHidden === false);
    check(`${prefix}[${id}]: 「確認済み0件」「確認中」メッセージは表示されない`, result.noneHidden === true && result.unconfirmedHidden === true);
    const shown = exp.sites.slice(0, 3);
    check(`${prefix}[${id}]: カード件数が実装データと一致(厳選${shown.length}件)`, result.itemCount === shown.length);
    check(`${prefix}[${id}]: 「厳選」件数の表記が一致`, result.countText === `（厳選${shown.length}件）`);
    shown.forEach((s, idx) => {
      const it = result.items[idx] || {};
      check(`${prefix}[${id}]: カード${idx}の名称が一致`, it.name === s.name);
      check(`${prefix}[${id}]: カード${idx}の解説が一致`, it.desc === s.desc);
      if (s.state) {
        check(`${prefix}[${id}]: カード${idx}の登録国表示が一致`, it.state === `登録国：${s.state}`);
      } else {
        check(`${prefix}[${id}]: カード${idx}に登録国表示が無い(未設定)`, it.state === null);
      }
    });
  }
}

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const BASE = `http://127.0.0.1:${server.address().port}/`;

  check("前提確認: spec指定の確認対象が23件", REPRESENTATIVE_23.length === 23);
  check("前提確認: 期待値データが23件", Object.keys(HERITAGE_EXPECTATIONS).length === 23);

  // ---------- テスト1: 23件を390pxで開き、世界遺産セクションの表示/非表示・
  // カード件数・名称・解説・登録国表示・「厳選」件数・0件確定と確認中の
  // 区別を独立期待値と照合する。カード以外の横溢れ・画像読み込み失敗・
  // console/pageerrorも確認する ----------
  {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1800 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    let overflowTotal = 0;
    let imageFailTotal = 0;
    for (const id of REPRESENTATIVE_23) {
      const exp = HERITAGE_EXPECTATIONS[id];
      await openDetail(page, id);
      const result = await readHeritageSection(page);
      checkHeritageSection("テスト1・390px", id, result, exp);

      const overflow = await scanOverflow(page);
      if (overflow.length > 0) overflowTotal += 1;
      const imgOk = await imageLoadOk(page);
      if (!imgOk) imageFailTotal += 1;
    }
    check("テスト1: 23件で詳細画面内に横オーバーフローが発生していない", overflowTotal === 0);
    check("テスト1: 23件で国旗/アイコン画像の読み込みに失敗していない", imageFailTotal === 0);
    check("テスト1: 23件の巡回でコンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ---------- テスト2: 代表7件を320/820/1280pxでも確認 ----------
  for (const width of [320, 820, 1280]) {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width, height: 1400 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    for (const id of REPRESENTATIVE_EXTRA_WIDTH) {
      const exp = HERITAGE_EXPECTATIONS[id];
      await openDetail(page, id);
      const result = await readHeritageSection(page);
      checkHeritageSection(`テスト2・${width}px`, id, result, exp);
      const overflow = await scanOverflow(page);
      check(`テスト2・${width}px[${id}]: 横オーバーフローが発生していない`, overflow.length === 0);
      const imgOk = await imageLoadOk(page);
      check(`テスト2・${width}px[${id}]: 国旗/アイコン画像の読み込みに失敗していない`, imgOk);
    }
    check(`テスト2・${width}px: コンソール/ページエラーが発生していない`, consoleErrors.length === 0);
    await page.close();
  }

  // ---------- テスト3: 画面遷移時に世界遺産セクションの残留が無いこと ----------
  // listed(jp、3件)→非表示(antarctica)→none_confirmed(sol)→
  // unconfirmed_zero(cyn)→listed(pr、1件)の順に開き、各段階で正しい
  // 表示へ切り替わることを確認する
  {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1800 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    await openDetail(page, "jp");
    let result = await readHeritageSection(page);
    check("テスト3: jpのカード3件が前提どおり表示されている(前提確認)", result.itemCount === 3 && result.countText === "（厳選3件）");

    await openDetail(page, "antarctica");
    result = await readHeritageSection(page);
    check("テスト3: jpの直後にantarcticaを開くとセクション自体が非表示になる(jpのカードが残留していない)", result.sectionHidden === true && result.itemCount === 0);

    await openDetail(page, "sol");
    result = await readHeritageSection(page);
    check("テスト3: antarcticaの直後にsolを開くと「確認済み0件」のみ表示される(非表示状態が残留していない)", result.sectionHidden === false && result.noneHidden === false && result.unconfirmedHidden === true && result.itemCount === 0);

    await openDetail(page, "cyn");
    result = await readHeritageSection(page);
    check("テスト3: solの直後にcynを開くと「確認中」のみ表示される(「確認済み0件」のメッセージが残留していない)", result.sectionHidden === false && result.unconfirmedHidden === false && result.noneHidden === true && result.itemCount === 0);

    await openDetail(page, "pr");
    result = await readHeritageSection(page);
    check("テスト3: cynの直後にprを開くとカード1件が正しく表示される(「確認中」メッセージ・件数が残留していない)", result.unconfirmedHidden === true && result.noneHidden === true && result.itemCount === 1 && result.countText === "（厳選1件）" && result.items[0].name === HERITAGE_EXPECTATIONS.pr.sites[0].name);

    check("テスト3: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();
