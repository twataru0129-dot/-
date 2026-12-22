// ==========================================================
// 世界図鑑・全216件 総合品質点検 第4段階 確認済み修正第2弾(国旗色見本)。
//
// js/encyclopedia.js の COUNTRY_FLAG_SWATCH_OVERRIDES(通常編77か国・
// 既存色見本98件)が、実DOM上で実際に新しいhexで表示されることを検証する。
// スクリプトは colorNameToSwatch() の第2引数(regionId、実際には常に
// entry.id)で国別辞書を優先し、未登録色は共通辞書(FLAG_COLOR_SWATCHES)に
// フォールバックする。既存の色見本辞書そのもの・本文・色名・地域専用
// 分岐(REGION_FLAG_SWATCHES)は一切変更していない。
//
// 期待値は swatch_expectations.json(総合品質点検パッケージ)の
// 変更98件分をそのまま埋め込んでいる(ファイル自体はコミットしない)。
//
// 実行方法: node tests/playwright_encyclopedia_audit_fix02_swatches.test.js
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

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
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

async function newPage(browser, consoleErrors, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 1600 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

async function readFlagMeaningItems(page) {
  return page.evaluate(() => {
    const items = Array.from(document.querySelectorAll("#ency-detail-flagmeaning-list li"));
    return items.map((li) => {
      const swatch = li.querySelector(".ency-detail-flagmeaning-swatch");
      const colorLabel = li.querySelector(".ency-detail-flagmeaning-color");
      return {
        swatched: li.classList.contains("ency-detail-flagmeaning-item-swatched"),
        bg: swatch ? getComputedStyle(swatch).backgroundColor : null,
        label: colorLabel ? colorLabel.textContent : null,
      };
    });
  });
}

const CHANGED_SWATCHES = {
  "ae": [{"hex": "#00732f", "itemIndex": 2, "label": "緑"}, {"hex": "#ff0000", "itemIndex": 5, "label": "赤"}],
  "am": [{"hex": "#0033a0", "itemIndex": 3, "label": "青"}, {"hex": "#f2a800", "itemIndex": 4, "label": "オレンジ"}],
  "ao": [{"hex": "#ff0000", "itemIndex": 2, "label": "赤"}],
  "az": [{"hex": "#00b9e4", "itemIndex": 0, "label": "青"}],
  "bd": [{"hex": "#006a4e", "itemIndex": 0, "label": "緑"}],
  "bf": [{"hex": "#35a100", "itemIndex": 1, "label": "緑"}],
  "bj": [{"hex": "#319400", "itemIndex": 0, "label": "緑"}],
  "bs": [{"hex": "#08ced6", "itemIndex": 0, "label": "水色"}, {"hex": "#ffe900", "itemIndex": 1, "label": "金色"}],
  "cd": [{"hex": "#007fff", "itemIndex": 1, "label": "水色"}],
  "cf": [{"hex": "#0000ff", "itemIndex": 0, "label": "青"}, {"hex": "#009a00", "itemIndex": 2, "label": "緑"}],
  "cg": [{"hex": "#00ca00", "itemIndex": 0, "label": "緑"}, {"hex": "#ff0000", "itemIndex": 2, "label": "赤"}],
  "ch": [{"hex": "#ff0000", "itemIndex": 0, "label": "赤"}],
  "ci": [{"hex": "#00cd00", "itemIndex": 2, "label": "緑"}],
  "cl": [{"hex": "#0039a6", "itemIndex": 0, "label": "青"}],
  "co": [{"hex": "#00148e", "itemIndex": 1, "label": "青"}],
  "cu": [{"hex": "#002a8f", "itemIndex": 0, "label": "青"}],
  "cv": [{"hex": "#081873", "itemIndex": 0, "label": "青"}],
  "cy": [{"hex": "#435125", "itemIndex": 2, "label": "緑"}],
  "dj": [{"hex": "#6699ff", "itemIndex": 0, "label": "水色"}],
  "dm": [{"hex": "#108c00", "itemIndex": 0, "label": "緑"}],
  "ec": [{"hex": "#00148e", "itemIndex": 1, "label": "青"}],
  "ee": [{"hex": "#1791ff", "itemIndex": 0, "label": "青"}],
  "er": [{"hex": "#b4d7f4", "itemIndex": 1, "label": "青"}],
  "et": [{"hex": "#298c08", "itemIndex": 0, "label": "緑"}],
  "fi": [{"hex": "#002f6c", "itemIndex": 1, "label": "青"}],
  "fm": [{"hex": "#6797d6", "itemIndex": 0, "label": "水色"}],
  "fr": [{"hex": "#000091", "itemIndex": 0, "label": "青"}],
  "ga": [{"hex": "#36a100", "itemIndex": 0, "label": "緑"}],
  "gh": [{"hex": "#006b3f", "itemIndex": 2, "label": "緑"}],
  "gm": [{"hex": "#ff0000", "itemIndex": 0, "label": "赤"}, {"hex": "#000099", "itemIndex": 1, "label": "青"}, {"hex": "#009900", "itemIndex": 2, "label": "緑"}],
  "gn": [{"hex": "#ff0000", "itemIndex": 0, "label": "赤"}, {"hex": "#009900", "itemIndex": 2, "label": "緑"}],
  "gt": [{"hex": "#4997d0", "itemIndex": 0, "label": "水色"}],
  "gy": [{"hex": "#399408", "itemIndex": 0, "label": "緑"}],
  "hu": [{"hex": "#388d00", "itemIndex": 2, "label": "緑"}],
  "in": [{"hex": "#128807", "itemIndex": 2, "label": "緑"}],
  "jm": [{"hex": "#009900", "itemIndex": 2, "label": "緑"}],
  "ke": [{"hex": "#bb0000", "itemIndex": 1, "label": "赤"}, {"hex": "#006600", "itemIndex": 2, "label": "緑"}],
  "kh": [{"hex": "#032ea1", "itemIndex": 0, "label": "青"}],
  "km": [{"hex": "#3b5aa3", "itemIndex": 3, "label": "青"}],
  "kn": [{"hex": "#35a100", "itemIndex": 0, "label": "緑"}],
  "kp": [{"hex": "#3e5698", "itemIndex": 2, "label": "青"}],
  "kz": [{"hex": "#00abc2", "itemIndex": 0, "label": "水色"}],
  "lk": [{"hex": "#005641", "itemIndex": 2, "label": "緑"}],
  "mh": [{"hex": "#e2ae57", "itemIndex": 2, "label": "オレンジ"}],
  "ml": [{"hex": "#009a00", "itemIndex": 0, "label": "緑"}, {"hex": "#ff0000", "itemIndex": 2, "label": "赤"}],
  "mr": [{"hex": "#006233", "itemIndex": 0, "label": "緑"}],
  "mu": [{"hex": "#151f6d", "itemIndex": 1, "label": "青"}],
  "mx": [{"hex": "#006847", "itemIndex": 0, "label": "緑"}],
  "my": [{"hex": "#000066", "itemIndex": 3, "label": "紺"}],
  "mz": [{"hex": "#ff0000", "itemIndex": 0, "label": "赤"}, {"hex": "#009a00", "itemIndex": 1, "label": "緑"}],
  "na": [{"hex": "#3662a2", "itemIndex": 0, "label": "青"}, {"hex": "#38a100", "itemIndex": 3, "label": "緑"}],
  "np": [{"hex": "#000063", "itemIndex": 1, "label": "紺"}],
  "ph": [{"hex": "#0038a8", "itemIndex": 0, "label": "青"}],
  "pk": [{"hex": "#0c590b", "itemIndex": 0, "label": "緑"}],
  "pt": [{"hex": "#ff0000", "itemIndex": 0, "label": "赤"}, {"hex": "#006600", "itemIndex": 1, "label": "緑"}],
  "py": [{"hex": "#0038a8", "itemIndex": 2, "label": "青"}],
  "rs": [{"hex": "#0c4076", "itemIndex": 1, "label": "青"}],
  "sa": [{"hex": "#165d31", "itemIndex": 0, "label": "緑"}],
  "sb": [{"hex": "#006000", "itemIndex": 1, "label": "緑"}],
  "sc": [{"hex": "#003d88", "itemIndex": 0, "label": "青"}, {"hex": "#fcd955", "itemIndex": 1, "label": "黄"}],
  "sl": [{"hex": "#00cd00", "itemIndex": 0, "label": "緑"}, {"hex": "#0000cd", "itemIndex": 2, "label": "青"}],
  "sn": [{"hex": "#0b7226", "itemIndex": 0, "label": "緑"}, {"hex": "#bc0000", "itemIndex": 2, "label": "赤"}],
  "sz": [{"hex": "#b10c0c", "itemIndex": 1, "label": "赤"}],
  "tg": [{"hex": "#118600", "itemIndex": 0, "label": "緑"}],
  "th": [{"hex": "#a51931", "itemIndex": 0, "label": "赤"}, {"hex": "#2d2a4a", "itemIndex": 2, "label": "青"}],
  "tj": [{"hex": "#cc0000", "itemIndex": 0, "label": "赤"}, {"hex": "#006600", "itemIndex": 2, "label": "緑"}],
  "tv": [{"hex": "#009fca", "itemIndex": 0, "label": "水色"}],
  "tw": [{"hex": "#ff0000", "itemIndex": 0, "label": "赤"}, {"hex": "#000095", "itemIndex": 1, "label": "青"}],
  "tz": [{"hex": "#009900", "itemIndex": 0, "label": "緑"}, {"hex": "#0099ff", "itemIndex": 3, "label": "青"}],
  "us": [{"hex": "#192f5d", "itemIndex": 4, "label": "青"}],
  "uy": [{"hex": "#0038a8", "itemIndex": 1, "label": "青"}],
  "uz": [{"hex": "#0099b5", "itemIndex": 0, "label": "青"}],
  "vc": [{"hex": "#199a00", "itemIndex": 2, "label": "緑"}],
  "ve": [{"hex": "#00247d", "itemIndex": 1, "label": "青"}],
  "ws": [{"hex": "#002b7f", "itemIndex": 1, "label": "青"}],
  "zm": [{"hex": "#198a00", "itemIndex": 0, "label": "緑"}],
  "zw": [{"hex": "#006400", "itemIndex": 0, "label": "緑"}, {"hex": "#ffd200", "itemIndex": 1, "label": "金色"}],
};

const EXTRA_WIDTH_IDS = ["uz", "cy", "hu", "bj", "bf", "er", "et", "na", "zm", "kn", "gy"];
const SPECIAL_REGION_IDS = ["gl", "hk", "mo", "fo", "hawaii", "guam", "curacao", "nc", "fk", "tf", "gs", "nu", "ck", "eh", "antarctica", "cyn", "sol", "kas"];
const UNTARGETED_REPRESENTATIVES = ["jp", "ca", "gb", "qa"];
const SPECIAL_REPRESENTATIVES_EXTRA_WIDTH = ["hk", "sol", "kas", "antarctica"];

// swatch_expectations.json の region:true 行(特別編、計44件、14 id分)。
// antarctica/cyn/sol/kasは候補データ側にも色見本登録が無いため行自体が
// 存在しない(=0件であることが期待値)。before===afterなので、今回の
// パッチで地域側の色が変化していないことの期待値としてそのまま使える。
// labelがnull/hexがnullの項目は色見本を持たない(非表示)ことの期待値
const REGION_SWATCH_EXPECTATIONS = {
  "gl": [{"itemIndex": 0, "label": "白と赤", "hex": null}, {"itemIndex": 1, "label": "円", "hex": null}, {"itemIndex": 2, "label": "十字のない構成", "hex": null}],
  "hk": [{"itemIndex": 0, "label": "赤", "hex": "#EC1B2E"}, {"itemIndex": 1, "label": "白いバウヒニア", "hex": "#FFFFFF"}, {"itemIndex": 2, "label": "五つの赤い星", "hex": "#EC1B2E"}],
  "mo": [{"itemIndex": 0, "label": "緑", "hex": "#00785E"}, {"itemIndex": 1, "label": "白いハス", "hex": "#FFFFFF"}, {"itemIndex": 2, "label": "黄色い五つの星", "hex": "#FBD116"}],
  "fo": [{"itemIndex": 0, "label": "白", "hex": "#FFFFFF"}, {"itemIndex": 1, "label": "赤と青", "hex": null}, {"itemIndex": 2, "label": "北欧十字", "hex": null}],
  "hawaii": [{"itemIndex": 0, "label": "白・赤・青の8本の横線", "hex": null}, {"itemIndex": 1, "label": "左上のユニオン・ジャック", "hex": null}],
  "guam": [{"itemIndex": 0, "label": "青地と赤い縁", "hex": null}, {"itemIndex": 1, "label": "中央の紋章", "hex": null}, {"itemIndex": 2, "label": "GUAM", "hex": "#BD0728"}],
  "curacao": [{"itemIndex": 0, "label": "青", "hex": "#002B7F"}, {"itemIndex": 1, "label": "黄", "hex": "#F9E814"}, {"itemIndex": 2, "label": "白い二つの星", "hex": "#FFFFFF"}],
  "nc": [{"itemIndex": 0, "label": "青・赤・緑", "hex": null}, {"itemIndex": 1, "label": "黄色い円", "hex": "#FAE600"}, {"itemIndex": 2, "label": "黒い屋根飾り", "hex": "#000001"}, {"itemIndex": 3, "label": "フランス国旗との関係", "hex": null}],
  "fk": [{"itemIndex": 0, "label": "青地・左上の英国旗", "hex": null}, {"itemIndex": 1, "label": "盾の羊", "hex": null}, {"itemIndex": 2, "label": "帆船と波", "hex": null}, {"itemIndex": 3, "label": "標語", "hex": null}],
  "tf": [{"itemIndex": 0, "label": "青地とフランス三色旗", "hex": null}, {"itemIndex": 1, "label": "白い組み文字", "hex": "#FFFFFF"}, {"itemIndex": 2, "label": "白い星", "hex": "#FFFFFF"}],
  "gs": [{"itemIndex": 0, "label": "英国旗と青地", "hex": null}, {"itemIndex": 1, "label": "動物の紋章", "hex": null}, {"itemIndex": 2, "label": "標語", "hex": null}],
  "nu": [{"itemIndex": 0, "label": "金黄色", "hex": "#FEDD00"}, {"itemIndex": 1, "label": "英国旗", "hex": null}, {"itemIndex": 2, "label": "4つの小さな星", "hex": null}, {"itemIndex": 3, "label": "青い円と大きな星", "hex": null}],
  "ck": [{"itemIndex": 0, "label": "濃青", "hex": "#000066"}, {"itemIndex": 1, "label": "英国旗", "hex": null}, {"itemIndex": 2, "label": "15個の白い星", "hex": null}],
  "eh": [{"itemIndex": 0, "label": "黒・白・緑・赤", "hex": null}, {"itemIndex": 1, "label": "赤い三角形", "hex": "#C4111B"}, {"itemIndex": 2, "label": "赤い三日月と星", "hex": null}],
  // antarctica/cyn/sol/kas: REGION_FLAG_SWATCHESに色見本登録が無いため、
  // 全項目が色見本なしであることが期待値(0件)
  "antarctica": null,
  "cyn": null,
  "sol": null,
  "kas": null,
};

// swatch_expectations.json の id別行(通常編、region:false)。
// before===afterであり、今回のCOUNTRY_FLAG_SWATCH_OVERRIDES(77か国)に
// 含まれない対象外代表4か国の既存色が変化していないことの期待値
const UNTARGETED_SWATCH_EXPECTATIONS = {
  "jp": [{"itemIndex": 0, "label": "白", "hex": "#ffffff"}, {"itemIndex": 1, "label": null, "hex": null}],
  "ca": [{"itemIndex": 0, "label": null, "hex": null}, {"itemIndex": 1, "label": null, "hex": null}, {"itemIndex": 2, "label": null, "hex": null}],
  "gb": [{"itemIndex": 0, "label": null, "hex": null}, {"itemIndex": 1, "label": null, "hex": null}, {"itemIndex": 2, "label": null, "hex": null}, {"itemIndex": 3, "label": null, "hex": null}, {"itemIndex": 4, "label": null, "hex": null}],
  "qa": [{"itemIndex": 0, "label": "白", "hex": "#ffffff"}, {"itemIndex": 1, "label": "えんじ色", "hex": "#8d1b3d"}, {"itemIndex": 2, "label": null, "hex": null}],
};

async function verifySwatchesAt(browser, consoleErrors, viewport, ids) {
  const page = await newPage(browser, consoleErrors, viewport);
  let server;
  const base = global.__AUDIT_FIX02_BASE__;
  await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
  await page.click("#btn-mode-encyclopedia");
  await page.waitForSelector("#ency-grid .ency-card");

  for (const id of ids) {
    const expected = CHANGED_SWATCHES[id];
    await openDetail(page, id);
    const items = await readFlagMeaningItems(page);
    for (const e of expected) {
      const it = items[e.itemIndex];
      const ok = it && it.swatched && it.bg === hexToRgb(e.hex) && it.label === `${e.label}：`;
      check(`${viewport.width}px ${id}[${e.itemIndex}]「${e.label}」の色見本が新色${e.hex}で表示される`, ok);
      if (!ok) {
        console.log("  detail:", JSON.stringify({ expectedRgb: hexToRgb(e.hex), actual: it }));
      }
    }
    // 横溢れの簡易確認(colorSpan/descSpanがコンテナ幅を超えない)
    const overflow = await page.evaluate(() => {
      const list = document.getElementById("ency-detail-flagmeaning-list");
      if (!list) return false;
      return list.scrollWidth > list.clientWidth + 2;
    });
    check(`${viewport.width}px ${id}: 国旗の意味リストの横溢れがない`, !overflow);
    await backToList(page);
  }
  check(`${viewport.width}px: コンソール/ページエラーが発生していない`, consoleErrors.length === 0);
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  global.__AUDIT_FIX02_BASE__ = `http://127.0.0.1:${server.address().port}/`;
  const consoleErrors = [];

  // テスト1: 対象77か国すべてを390pxで検証(98色見本)
  await verifySwatchesAt(browser, consoleErrors, { width: 390, height: 1800 }, Object.keys(CHANGED_SWATCHES));

  // テスト2: 11か国を320/820/1280pxでも追加検証
  for (const width of [320, 820, 1280]) {
    await verifySwatchesAt(browser, consoleErrors, { width, height: 1400 }, EXTRA_WIDTH_IDS);
  }

  // 1項目分の色見本の有無・色・ラベルをswatch_expectations.jsonの期待値と
  // 照合する共通ヘルパー。expected.labelがnull: 色フィールド自体が無い
  // (ラベル要素も無い)。expected.label有りでhexがnull: ラベルは表示される
  // が色見本は出ない(対象の辞書に登録が無い色名)。hexも有り: 色見本が
  // その色で表示される
  function checkSwatchExpectation(prefix, id, idx, it, expected) {
    if (expected.label === null) {
      check(`${prefix} ${id}[${idx}]: 色フィールドが無く色見本・ラベルとも表示されない`, !it.swatched && it.label === null);
      return;
    }
    const expectedLabelText = `${expected.label}：`;
    if (expected.hex === null) {
      const ok = !it.swatched && it.label === expectedLabelText;
      check(`${prefix} ${id}[${idx}]「${expected.label}」: ラベルは表示されるが色見本は出ない(登録色なし)`, ok);
      if (!ok) console.log("  detail:", JSON.stringify({ expected, actual: it }));
      return;
    }
    const ok = it.swatched && it.bg === hexToRgb(expected.hex) && it.label === expectedLabelText;
    check(`${prefix} ${id}[${idx}]「${expected.label}」: 色見本が${expected.hex}で表示される`, ok);
    if (!ok) console.log("  detail:", JSON.stringify({ expectedRgb: hexToRgb(expected.hex), actual: it }));
  }

  // テスト3: 特別編18件は390pxで全件確認。swatch_expectations.json基準で
  // 地域色見本の色・件数・非表示(登録色なしの項目)が維持されていることを
  // 1項目ずつ照合する。antarctica/cyn/sol/kasはREGION_FLAG_SWATCHESに
  // 登録が無いため、全項目が色見本なしであることを確認する
  {
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1600 });
    await page.goto(`${global.__AUDIT_FIX02_BASE__}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");
    for (const id of SPECIAL_REGION_IDS) {
      await openDetail(page, id);
      const items = await readFlagMeaningItems(page);
      const expectedList = REGION_SWATCH_EXPECTATIONS[id];
      if (expectedList === null) {
        const swatchedCount = items.filter((it) => it.swatched).length;
        check(`特別編390px ${id}: 地域専用色見本の登録が無いため色見本0件(件数も維持)`, swatchedCount === 0);
      } else {
        check(`特別編390px ${id}: 国旗の意味の項目数が維持されている(${expectedList.length}件)`, items.length === expectedList.length);
        expectedList.forEach((e, idx) => checkSwatchExpectation("特別編390px", id, idx, items[idx], e));
      }
      await backToList(page);
    }
    check("特別編390px: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // テスト4: 通常の対象外代表(jp/ca/gb/qa)を390pxで確認。swatch_expectations.json
  // 基準で、色変更対象外の国の既存色(共通辞書FLAG_COLOR_SWATCHES由来)が
  // 1項目ずつ一致することを確認する
  {
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1600 });
    await page.goto(`${global.__AUDIT_FIX02_BASE__}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");
    for (const id of UNTARGETED_REPRESENTATIVES) {
      await openDetail(page, id);
      const items = await readFlagMeaningItems(page);
      const expectedList = UNTARGETED_SWATCH_EXPECTATIONS[id];
      check(`対象外代表390px ${id}: 国旗の意味の項目数が維持されている(${expectedList.length}件)`, items.length === expectedList.length);
      expectedList.forEach((e, idx) => checkSwatchExpectation("対象外代表390px", id, idx, items[idx], e));
      await backToList(page);
    }
    check("対象外代表390px: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // テスト5: 特別編代表(hk/sol/kas/antarctica)を320/820/1280pxでも確認。
  // 画面遷移時の色残留・横溢れ・新規コンソールエラー・画像読み込み失敗がないこと
  for (const width of [320, 820, 1280]) {
    const page = await newPage(browser, consoleErrors, { width, height: 1400 });
    await page.goto(`${global.__AUDIT_FIX02_BASE__}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");
    for (const id of SPECIAL_REPRESENTATIVES_EXTRA_WIDTH) {
      await openDetail(page, id);
      const imgOk = await page.evaluate(() => {
        const img = document.getElementById("ency-detail-flag");
        return img ? img.complete && img.naturalWidth > 0 : false;
      });
      check(`特別編代表${width}px ${id}: 国旗/アイコン画像の読み込みに失敗していない`, imgOk);
      await backToList(page);
    }
    check(`特別編代表${width}px: コンソール/ページエラーが発生していない`, consoleErrors.length === 0);
    await page.close();
  }

  // テスト6: 画面遷移時の色残留がないこと(変更国→非変更国の連続遷移)
  {
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1600 });
    await page.goto(`${global.__AUDIT_FIX02_BASE__}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    await openDetail(page, "uz");
    let items = await readFlagMeaningItems(page);
    check("テスト6: uzの直後の色見本が正しい(前提確認)", items[0].bg === hexToRgb("#0099b5"));
    await backToList(page);

    await openDetail(page, "jp");
    items = await readFlagMeaningItems(page);
    const jpHasNoSwatchedResidue = items.every((it) => !it.swatched || it.bg !== hexToRgb("#0099b5"));
    check("テスト6: uzの直後にjpを開いてもuzの色が残留していない", jpHasNoSwatchedResidue);
    await backToList(page);

    check("テスト6: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();
