// ==========================================================
// 世界図鑑・全216件 総合品質点検 修正第6弾(人口・面積・統計対象範囲)。
//
// data_patch.json(プロフィール10操作: cn/md/ru/ma/fr/noの人口・面積へ
// 統計対象範囲の注記(note)を追加。メタデータ7操作: cn/ru/ma/fr/no/ptの
// 出典・確認範囲の更新)が、本番JSON上の表示と独立期待値
// (population_area_expectations.json、全216件分をそのまま埋め込み)に
// 一致することを検証する。
//
// renderBasicInfo(profile)は通常編198件・特別編18件の両方で共通に呼ばれる
// 単一の関数で、人口カードはpopulation.display/statYear/note、面積カードは
// formatAreaDisplay/formatAreaRatioの算出値とarea.noteだけで表示を決定する
// (js/encyclopedia.js L344-416)。subListの順序は人口が[統計年, note]、
// 面積が[日本との比較, note]の順(コードの実装順そのまま)。
//
// 実行方法: node tests/playwright_encyclopedia_audit_fix06_population_area.test.js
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

async function newPage(browser, consoleErrors, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 1800 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

// 人口・面積カードの実DOM状態を読み取る(人口・面積・言語・通貨の4項目は
// 同じ.ency-detail-basicinfo-itemクラスを共有するため、ラベルテキストで
// 特定する)。is-visibleは要素の実際の可視性(display/visibility/opacity と
// 矩形サイズ)まで確認する
async function readBasicInfoCards(page) {
  return page.evaluate(() => {
    function isVisible(el) {
      if (!el) return false;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }
    const items = Array.from(document.querySelectorAll("#ency-detail-basicinfo-grid .ency-detail-basicinfo-item"));
    function findCard(label) {
      const el = items.find((it) => {
        const l = it.querySelector(".ency-detail-basicinfo-item-label span");
        return l && l.textContent === label;
      });
      if (!el) return { found: false };
      const valueEl = el.querySelector(".ency-detail-basicinfo-item-value");
      const subTexts = Array.from(el.querySelectorAll(".ency-detail-basicinfo-item-sub")).map((s) => s.textContent);
      const dupCount = items.filter((it) => {
        const l = it.querySelector(".ency-detail-basicinfo-item-label span");
        return l && l.textContent === label;
      }).length;
      return {
        found: true,
        isVisible: isVisible(el) && isVisible(valueEl),
        valueText: valueEl ? valueEl.textContent : null,
        valueEmpty: valueEl ? valueEl.textContent.trim() === "" : true,
        subTexts,
        dupCount,
      };
    }
    const sectionHidden = (() => {
      const section = document.getElementById("ency-detail-basicinfo");
      return section ? section.classList.contains("hidden") : true;
    })();
    return {
      sectionHidden,
      itemCount: items.length,
      population: findCard("人口"),
      area: findCard("面積"),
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

// 画像要素が存在しない場合はfalseを返す(「画像要素が無い場合もPASSに
// しない」という指示に従い、存在チェックを省略しない)
async function imageLoadOk(page) {
  return page.evaluate(() => {
    const img = document.getElementById("ency-detail-flag");
    if (!img) return false;
    return img.complete && img.naturalWidth > 0;
  });
}

// 独立期待値(population_area_expectations.json、全216件)。
// null は非掲載(カード自体が存在しない)を意味する。
const PA_EXPECTATIONS = {
  "ad": {"population": {"value": "約8.19万人", "subList": ["（2024年）"]}, "area": {"value": "約468km²", "subList": ["（日本の約1/800）"]}},
  "ae": {"population": {"value": "約1,006万人", "subList": ["（2023年）"]}, "area": {"value": "約8.36万km²", "subList": ["（日本の約1/4.5）"]}},
  "af": {"population": {"value": "約4,380万人", "subList": ["（2025年）"]}, "area": {"value": "約65.2万km²", "subList": ["（日本の約1.73倍）"]}},
  "ag": {"population": {"value": "約9.3万人", "subList": ["（2023年）"]}, "area": {"value": "約440km²", "subList": ["（日本の約1/860）"]}},
  "al": {"population": {"value": "約241万人", "subList": ["（2023年）"]}, "area": {"value": "約2.87万km²", "subList": ["（日本の約1/13）"]}},
  "am": {"population": {"value": "約300万人", "subList": ["（2025年）"]}, "area": {"value": "約2.98万km²", "subList": ["（日本の約1/12.7）"]}},
  "antarctica": {"population": {"value": "定住者なし", "subList": ["恒久的な住民なし。研究基地の一時滞在者は季節で変動。"]}, "area": {"value": "約1,394.2万km²", "subList": ["（日本の約36.9倍）", "英国南極調査所2026年2月資料の検索取得値。棚氷・島を含み、季節的な海氷は含めない。"]}},
  "ao": {"population": {"value": "約3,788万人", "subList": ["（2024年）"]}, "area": {"value": "約124.7万km²", "subList": ["（日本の約3.3倍）"]}},
  "ar": {"population": {"value": "約4,554万人", "subList": ["（2023年）"]}, "area": {"value": "約278万km²", "subList": ["（日本の約7.36倍）"]}},
  "at": {"population": {"value": "約922万人", "subList": ["（2026年）"]}, "area": {"value": "約8.4万km²", "subList": ["（日本の約1/4.5）"]}},
  "au": {"population": {"value": "約2,760万人", "subList": ["（2025年）"]}, "area": {"value": "約768.8万km²", "subList": ["（日本の約20.3倍）"]}},
  "az": {"population": {"value": "約1,040万人", "subList": ["（2025年）"]}, "area": {"value": "約8.66万km²", "subList": ["（日本の約1/4.4）"]}},
  "ba": {"population": {"value": "約314万人", "subList": ["（2025年）"]}, "area": {"value": "約5.1万km²", "subList": ["（日本の約1/7.4）"]}},
  "bb": {"population": {"value": "約28.1万人", "subList": ["（2023年）"]}, "area": {"value": "約430km²", "subList": ["（日本の約1/880）"]}},
  "bd": {"population": {"value": "約1億7,568万人", "subList": ["（2025年）"]}, "area": {"value": "約14.8万km²", "subList": ["（日本の約1/2.5）"]}},
  "be": {"population": {"value": "約1,187万人", "subList": ["（2026年）"]}, "area": {"value": "約3.05万km²", "subList": ["（日本の約1/12.4）"]}},
  "bf": {"population": {"value": "約2,355万人", "subList": ["（2024年）"]}, "area": {"value": "約27.4万km²", "subList": ["（日本の約0.725倍）"]}},
  "bg": {"population": {"value": "約642万人", "subList": ["（2025年）"]}, "area": {"value": "約11.1万km²", "subList": ["（日本の約1/3.4）"]}},
  "bh": {"population": {"value": "約160万人", "subList": ["（2025年）"]}, "area": {"value": "約786.8km²", "subList": ["（日本の約1/480）"]}},
  "bi": {"population": {"value": "約1,439万人", "subList": ["（2025年）"]}, "area": {"value": "約2.78万km²", "subList": ["（日本の約1/13.6）"]}},
  "bj": {"population": {"value": "約1,481万人", "subList": ["（2025年）"]}, "area": {"value": "約11.3万km²", "subList": ["（日本の約1/3.4）"]}},
  "bn": {"population": {"value": "約46万人", "subList": ["（2024年）"]}, "area": {"value": "約5,765km²", "subList": ["（日本の約1/66）"]}},
  "bo": {"population": {"value": "約1,258万人", "subList": ["（2025年）"]}, "area": {"value": "約110万km²", "subList": ["（日本の約2.91倍）"]}},
  "br": {"population": {"value": "約2億1,300万人", "subList": ["（2025年）"]}, "area": {"value": "約851.2万km²", "subList": ["（日本の約22.5倍）"]}},
  "bs": {"population": {"value": "約39.9万人", "subList": ["（2023年）"]}, "area": {"value": "約1.39万km²", "subList": ["（日本の約1/27）"]}},
  "bt": {"population": {"value": "約79万人", "subList": ["（2023年）"]}, "area": {"value": "約3.84万km²", "subList": ["（日本の約1/10）"]}},
  "bw": {"population": {"value": "約256万人", "subList": ["（2025年）"]}, "area": {"value": "約56.7万km²", "subList": ["（日本の約1.5倍）"]}},
  "by": {"population": {"value": "約906万人", "subList": ["（2026年）"]}, "area": {"value": "約20.8万km²", "subList": ["（日本の約0.549倍）"]}},
  "bz": {"population": {"value": "約42万人", "subList": ["（2025年）"]}, "area": {"value": "約2.3万km²", "subList": ["（日本の約1/16.5）"]}},
  "ca": {"population": {"value": "約4,180万人", "subList": ["（2026年）"]}, "area": {"value": "約998.5万km²", "subList": ["（日本の約26.4倍）"]}},
  "cd": {"population": {"value": "約1億928万人", "subList": ["（2024年）"]}, "area": {"value": "約234.5万km²", "subList": ["（日本の約6.2倍）"]}},
  "cf": {"population": {"value": "約551万人", "subList": ["（2025年）"]}, "area": {"value": "約62.3万km²", "subList": ["（日本の約1.65倍）"]}},
  "cg": {"population": {"value": "約633万人", "subList": ["（2024年）"]}, "area": {"value": "約34.2万km²", "subList": ["（日本の約0.905倍）"]}},
  "ch": {"population": {"value": "約904万人", "subList": ["（2024年）"]}, "area": {"value": "約4.1万km²", "subList": ["（日本の約1/9.2）"]}},
  "ci": {"population": {"value": "約3,271万人", "subList": ["（2025年）"]}, "area": {"value": "約32.2万km²", "subList": ["（日本の約0.853倍）"]}},
  "ck": {"population": {"value": "約17,300人", "subList": ["（2025年）", "2025年6月四半期の常住人口推計。総人口25,900人には非居住者を含む。"]}, "area": {"value": "約237km²", "subList": ["（日本の約1/1,600）", "外務省掲載の概数"]}},
  "cl": {"population": {"value": "約1,986万人", "subList": ["（2025年）"]}, "area": {"value": "約75.6万km²", "subList": ["（日本の約2倍）"]}},
  "cm": {"population": {"value": "約2,912万人", "subList": ["（2024年）"]}, "area": {"value": "約47.5万km²", "subList": ["（日本の約1.26倍）"]}},
  "cn": {"population": {"value": "約14億489万人", "subList": ["（2025年）", "中国本土の2025年末人口。香港・マカオ・台湾などを含まない。"]}, "area": {"value": "約960万km²", "subList": ["（日本の約25.4倍）"]}},
  "co": {"population": {"value": "約5,342万人", "subList": ["（2025年）"]}, "area": {"value": "約113.9万km²", "subList": ["（日本の約3.01倍）"]}},
  "cr": {"population": {"value": "約521万人", "subList": ["（2023年）"]}, "area": {"value": "約5.11万km²", "subList": ["（日本の約1/7.4）"]}},
  "cu": {"population": {"value": "約1,094万人", "subList": ["（2025年）"]}, "area": {"value": "約11万km²", "subList": ["（日本の約1/3.4）"]}},
  "curacao": {"population": {"value": "約15.8万人", "subList": ["（2026年）", "住民登録に基づく人口（1月1日）"]}, "area": {"value": "約444km²", "subList": ["（日本の約1/850）", "統計局掲載面積"]}},
  "cv": {"population": {"value": "約52.7万人", "subList": ["（2025年）"]}, "area": {"value": "約4,033km²", "subList": ["（日本の約1/94）"]}},
  "cy": {"population": {"value": "約137万人", "subList": ["（2025年）"]}, "area": {"value": "約9,251km²", "subList": ["（日本の約1/41）"]}},
  "cyn": {"population": null, "area": null},
  "cz": {"population": {"value": "約1,089万人", "subList": ["（2025年）"]}, "area": {"value": "約7.89万km²", "subList": ["（日本の約1/4.8）"]}},
  "de": {"population": {"value": "約8,347万人", "subList": ["（2025年）"]}, "area": {"value": "約35.7万km²", "subList": ["（日本の約0.945倍）"]}},
  "dj": {"population": {"value": "約117万人", "subList": ["（2024年）"]}, "area": {"value": "約2.32万km²", "subList": ["（日本の約1/16）"]}},
  "dk": {"population": {"value": "約605万人", "subList": ["（2026年）"]}, "area": {"value": "約4.3万km²", "subList": ["（日本の約1/8.8）"]}},
  "dm": {"population": {"value": "約6.6万人", "subList": ["（2023年）"]}, "area": {"value": "約750km²", "subList": ["（日本の約1/500）"]}},
  "do": {"population": {"value": "約1,152万人", "subList": ["（2025年）"]}, "area": {"value": "約4.84万km²", "subList": ["（日本の約1/7.8）"]}},
  "dz": {"population": {"value": "約4,681万人", "subList": ["（2024年）"]}, "area": {"value": "約238万km²", "subList": ["（日本の約6.3倍）"]}},
  "ec": {"population": {"value": "約1,829万人", "subList": ["（2025年）"]}, "area": {"value": "約25.6万km²", "subList": ["（日本の約0.677倍）"]}},
  "ee": {"population": {"value": "約137万人", "subList": ["（2025年）"]}, "area": {"value": "約4.5万km²", "subList": ["（日本の約1/8.4）"]}},
  "eg": {"population": {"value": "約1億1,837万人", "subList": ["（2025年）"]}, "area": {"value": "約100万km²", "subList": ["（日本の約2.65倍）"]}},
  "eh": {"population": {"value": "約60.1万人", "subList": ["（2025年）", "国連統計の2025年中位推計。地域外の難民キャンプ人口は合算しない。"]}, "area": {"value": "約26.6万km²", "subList": ["（日本の約0.704倍）", "国連統計2023年値。旧サギア・エル・ハムラと旧リオ・デ・オロの合計。主権帰属を示さない。"]}},
  "er": {"population": {"value": "約361万人", "subList": ["（2025年）"]}, "area": {"value": "約11.8万km²", "subList": ["（日本の約1/3.2）"]}},
  "es": {"population": {"value": "約4,936万人", "subList": ["（2025年）"]}, "area": {"value": "約50.6万km²", "subList": ["（日本の約1.34倍）"]}},
  "et": {"population": {"value": "約1億3,206万人", "subList": ["（2024年）"]}, "area": {"value": "約109.7万km²", "subList": ["（日本の約2.9倍）"]}},
  "fi": {"population": {"value": "約565万人", "subList": ["（2025年）"]}, "area": {"value": "約33.8万km²", "subList": ["（日本の約0.894倍）"]}},
  "fj": {"population": {"value": "約93万人", "subList": ["（2025年）"]}, "area": {"value": "約1.83万km²", "subList": ["（日本の約1/21）"]}},
  "fk": {"population": {"value": "約0.4万人", "subList": ["（2021年）", "国勢調査の通常居住人口。軍関係者等の取扱いの異なる値と区別する。"]}, "area": {"value": "約1.22万km²", "subList": ["（日本の約1/31）", "概数（原典の単位を再確認中）"]}},
  "fm": {"population": {"value": "約8万人", "subList": ["（2023年）"]}, "area": {"value": "約700km²", "subList": ["（日本の約1/540）"]}},
  "fo": {"population": {"value": "約5.6万人", "subList": ["（2026年）", "住民登録に基づく人口"]}, "area": {"value": "約1,399km²", "subList": ["（日本の約1/270）"]}},
  "fr": {"population": {"value": "約6,910万人(本土+海外5県)", "subList": ["（2026年）"]}, "area": {"value": "約54.9万km²", "subList": ["（日本の約1.45倍）", "フランス本土のみ（海外県を含まない）。"]}},
  "ga": {"population": {"value": "約254万人", "subList": ["（2024年）"]}, "area": {"value": "約26.8万km²", "subList": ["（日本の約0.708倍）"]}},
  "gb": {"population": {"value": "約6,949万人", "subList": ["（2025年）"]}, "area": {"value": "約24.3万km²", "subList": ["（日本の約0.643倍）"]}},
  "gd": {"population": {"value": "約11.7万人", "subList": ["（2025年）"]}, "area": {"value": "約340km²", "subList": ["（日本の約1/1,100）"]}},
  "ge": {"population": {"value": "約380万人", "subList": ["（2025年）"]}, "area": {"value": "約6.97万km²", "subList": ["（日本の約1/5.4）"]}},
  "gh": {"population": {"value": "約3,506万人", "subList": ["（2025年）"]}, "area": {"value": "約23.9万km²", "subList": ["（日本の約0.631倍）"]}},
  "gl": {"population": {"value": "約5.7万人", "subList": ["（2026年）", "10月1日時点の人口"]}, "area": {"value": "約216.6万km²", "subList": ["（日本の約5.73倍）", "氷床を含む陸地面積（統計資料の値）"]}},
  "gm": {"population": {"value": "約282万人", "subList": ["（2025年）"]}, "area": {"value": "約1.13万km²", "subList": ["（日本の約1/33）"]}},
  "gn": {"population": {"value": "約1,475万人", "subList": ["（2024年）"]}, "area": {"value": "約24.6万km²", "subList": ["（日本の約0.65倍）"]}},
  "gq": {"population": {"value": "約194万人", "subList": ["（2025年）"]}, "area": {"value": "約2.81万km²", "subList": ["（日本の約1/13.5）"]}},
  "gr": {"population": {"value": "約1,041万人", "subList": ["（2025年）"]}, "area": {"value": "約13.2万km²", "subList": ["（日本の約1/2.9）"]}},
  "gs": {"population": {"value": "定住者なし", "subList": ["恒久的な定住人口なし。研究者・行政職員は別。"]}, "area": {"value": "約3,800km²", "subList": ["（日本の約1/100）", "地域政府の陸上保護区の説明による領域全体の陸地面積の概数（2022年指定）。海洋保護区面積は含まない。"]}},
  "gt": {"population": {"value": "約1,869万人", "subList": ["（2025年）"]}, "area": {"value": "約10.9万km²", "subList": ["（日本の約1/3.5）"]}},
  "guam": {"population": {"value": "約15.4万人", "subList": ["（2020年）", "国勢調査に基づく人口（4月1日）"]}, "area": {"value": "約549.1km²", "subList": ["（日本の約1/700）", "概数（調査により異なる）"]}},
  "gw": {"population": {"value": "約220万人", "subList": ["（2024年）"]}, "area": {"value": "約3.61万km²", "subList": ["（日本の約1/10.5）"]}},
  "gy": {"population": {"value": "約83万人", "subList": ["（2024年）"]}, "area": {"value": "約21.5万km²", "subList": ["（日本の約0.569倍）"]}},
  "hawaii": {"population": {"value": "約143.3万人", "subList": ["（2025年）", "7月1日時点の推計人口"]}, "area": {"value": "約1.66万km²", "subList": ["（日本の約1/23）", "陸地面積のみ、海域は含めない（米国国勢調査局換算値）"]}},
  "hk": {"population": {"value": "約751.8万人", "subList": ["（2026年）", "2026年央の暫定推計（通常居住者＋移動居住者）"]}, "area": {"value": "約1,114.6km²", "subList": ["（日本の約1/340）", "2026年1月地政総署の陸地面積"]}},
  "hn": {"population": {"value": "約1,101万人", "subList": ["（2025年）"]}, "area": {"value": "約11.2万km²", "subList": ["（日本の約1/3.4）"]}},
  "hr": {"population": {"value": "約388万人", "subList": ["（2025年）"]}, "area": {"value": "約5.66万km²", "subList": ["（日本の約1/6.7）"]}},
  "ht": {"population": {"value": "約1,191万人", "subList": ["（2025年）"]}, "area": {"value": "約2.78万km²", "subList": ["（日本の約1/13.6）"]}},
  "hu": {"population": {"value": "約950万人", "subList": ["（2025年）"]}, "area": {"value": "約9.3万km²", "subList": ["（日本の約1/4）"]}},
  "id": {"population": {"value": "約2億7,900万人", "subList": ["（2023年）"]}, "area": {"value": "約192万km²", "subList": ["（日本の約5.08倍）"]}},
  "ie": {"population": {"value": "約554万人", "subList": ["（2025年）"]}, "area": {"value": "約7.03万km²", "subList": ["（日本の約1/5.4）"]}},
  "il": {"population": {"value": "約1,026万人", "subList": ["（2026年）"]}, "area": {"value": "約2.2万km²", "subList": ["（日本の約1/17）"]}},
  "in": {"population": {"value": "約14億5,094万人", "subList": ["（2024年）"]}, "area": {"value": "約328.7万km²", "subList": ["（日本の約8.7倍）"]}},
  "iq": {"population": {"value": "約4,604万人", "subList": ["（2024年）"]}, "area": {"value": "約43.8万km²", "subList": ["（日本の約1.16倍）"]}},
  "ir": {"population": {"value": "約9,240万人", "subList": ["（2025年）"]}, "area": {"value": "約164.8万km²", "subList": ["（日本の約4.36倍）"]}},
  "is": {"population": {"value": "約40万人", "subList": ["（2026年）"]}, "area": {"value": "約10.3万km²", "subList": ["（日本の約1/3.7）"]}},
  "it": {"population": {"value": "約5,897万人", "subList": ["（2024年）"]}, "area": {"value": "約30.2万km²", "subList": ["（日本の約0.799倍）"]}},
  "jm": {"population": {"value": "約283.9万人", "subList": ["（2024年）"]}, "area": {"value": "約1.1万km²", "subList": ["（日本の約1/34）"]}},
  "jo": {"population": {"value": "約1,152万人", "subList": ["（2025年）"]}, "area": {"value": "約8.9万km²", "subList": ["（日本の約1/4.2）"]}},
  "jp": {"population": {"value": "約1億2,260万人", "subList": ["（2026年）"]}, "area": {"value": "約37.8万km²", "subList": []}},
  "kas": {"population": null, "area": null},
  "ke": {"population": {"value": "約5,753万人", "subList": ["（2025年）"]}, "area": {"value": "約58.3万km²", "subList": ["（日本の約1.54倍）"]}},
  "kg": {"population": {"value": "約734万人", "subList": ["（2025年）"]}, "area": {"value": "約19.9万km²", "subList": ["（日本の約0.525倍）"]}},
  "kh": {"population": {"value": "約1,790万人", "subList": ["（2025年）"]}, "area": {"value": "約18.1万km²", "subList": ["（日本の約1/2.1）"]}},
  "ki": {"population": {"value": "約13.6万人", "subList": ["（2025年）"]}, "area": {"value": "約730km²", "subList": ["（日本の約1/520）"]}},
  "km": {"population": {"value": "約86万人", "subList": ["（2024年）"]}, "area": {"value": "約1,862km²", "subList": ["（日本の約1/200）"]}},
  "kn": {"population": {"value": "約4.7万人", "subList": ["（2025年）"]}, "area": {"value": "約260km²", "subList": ["（日本の約1/1,450）"]}},
  "kp": {"population": {"value": "約2,663万人", "subList": ["（2026年）"]}, "area": {"value": "約12万km²", "subList": ["（日本の約1/3.1）"]}},
  "kr": {"population": {"value": "約5,182万人", "subList": ["（2025年）"]}, "area": {"value": "約10万km²", "subList": ["（日本の約1/3.8）"]}},
  "kw": {"population": {"value": "約487万人", "subList": ["（2025年）"]}, "area": {"value": "約1.78万km²", "subList": ["（日本の約1/21）"]}},
  "kz": {"population": {"value": "約2,080万人", "subList": ["（2025年）"]}, "area": {"value": "約272.5万km²", "subList": ["（日本の約7.21倍）"]}},
  "la": {"population": {"value": "約787万人", "subList": ["（2025年）"]}, "area": {"value": "約24万km²", "subList": ["（日本の約0.635倍）"]}},
  "lb": {"population": {"value": "約585万人", "subList": ["（2025年）"]}, "area": {"value": "約1.05万km²", "subList": ["（日本の約1/36）"]}},
  "lc": {"population": {"value": "約18万人", "subList": ["（2025年）"]}, "area": {"value": "約620km²", "subList": ["（日本の約1/600）"]}},
  "li": {"population": {"value": "約4万人", "subList": ["（2025年）"]}, "area": {"value": "約160km²", "subList": ["（日本の約1/2,400）"]}},
  "lk": {"population": {"value": "約2,176万人", "subList": ["（2025年）"]}, "area": {"value": "約6.56万km²", "subList": ["（日本の約1/5.8）"]}},
  "lr": {"population": {"value": "約573万人", "subList": ["（2025年）"]}, "area": {"value": "約11.1万km²", "subList": ["（日本の約1/3.4）"]}},
  "ls": {"population": {"value": "約236万人", "subList": ["（2025年）"]}, "area": {"value": "約3.04万km²", "subList": ["（日本の約1/12.5）"]}},
  "lt": {"population": {"value": "約289万人", "subList": ["（2026年）"]}, "area": {"value": "約6.53万km²", "subList": ["（日本の約1/5.8）"]}},
  "lu": {"population": {"value": "約69万人", "subList": ["（2026年）"]}, "area": {"value": "約2,586km²", "subList": ["（日本の約1/146）"]}},
  "lv": {"population": {"value": "約185万人", "subList": ["（2026年）"]}, "area": {"value": "約6.46万km²", "subList": ["（日本の約1/5.9）"]}},
  "ly": {"population": {"value": "約746万人", "subList": ["（2025年）"]}, "area": {"value": "約176万km²", "subList": ["（日本の約4.66倍）"]}},
  "ma": {"population": {"value": "約3,843万人", "subList": ["（2025年）", "世界銀行の推計。西サハラを含まない。"]}, "area": {"value": "約44.6万km²", "subList": ["（日本の約1.18倍）", "西サハラを含まない。"]}},
  "mc": {"population": {"value": "約4万人", "subList": ["（2025年）"]}, "area": {"value": "約2.1km²", "subList": ["（日本の約1/180,000）"]}},
  "md": {"population": {"value": "約237万人", "subList": ["（2026年）", "ドニエストル川左岸・ベンデル市など一部地域を除く。"]}, "area": {"value": "約3.38万km²", "subList": ["（日本の約1/11）", "国全体の面積。人口とは集計範囲が異なる。"]}},
  "me": {"population": {"value": "約62万人", "subList": ["（2025年）"]}, "area": {"value": "約1.38万km²", "subList": ["（日本の約1/27）"]}},
  "mg": {"population": {"value": "約3,274万人", "subList": ["（2025年）"]}, "area": {"value": "約58.7万km²", "subList": ["（日本の約1.55倍）"]}},
  "mh": {"population": {"value": "約4万人", "subList": ["（2025年）"]}, "area": {"value": "約180km²", "subList": ["（日本の約1/2,100）"]}},
  "mk": {"population": {"value": "約182万人", "subList": ["（2025年）"]}, "area": {"value": "約2.57万km²", "subList": ["（日本の約1/14.7）"]}},
  "ml": {"population": {"value": "約2,520万人", "subList": ["（2025年）"]}, "area": {"value": "約124万km²", "subList": ["（日本の約3.28倍）"]}},
  "mm": {"population": {"value": "約5,138万人", "subList": ["（2024年）"]}, "area": {"value": "約68万km²", "subList": ["（日本の約1.8倍）"]}},
  "mn": {"population": {"value": "約359万人", "subList": ["（2025年）"]}, "area": {"value": "約156.4万km²", "subList": ["（日本の約4.14倍）"]}},
  "mo": {"population": {"value": "約68.8万人", "subList": ["（2026年）", "9月30日時点の人口"]}, "area": {"value": "約33.4km²", "subList": ["（日本の約1/11,300）", "統計局掲載の陸地面積。埋立により変化するため測定時点は別途確認。"]}},
  "mr": {"population": {"value": "約532万人", "subList": ["（2025年）"]}, "area": {"value": "約103万km²", "subList": ["（日本の約2.73倍）"]}},
  "mt": {"population": {"value": "約59万人", "subList": ["（2025年）"]}, "area": {"value": "約316km²", "subList": ["（日本の約1/1,200）"]}},
  "mu": {"population": {"value": "約126万人", "subList": ["（2024年）"]}, "area": {"value": "約2,040km²", "subList": ["（日本の約1/185）"]}},
  "mv": {"population": {"value": "約53万人", "subList": ["（2024年）"]}, "area": {"value": "約298km²", "subList": ["（日本の約1/1,270）"]}},
  "mw": {"population": {"value": "約2,222万人", "subList": ["（2025年）"]}, "area": {"value": "約11.8万km²", "subList": ["（日本の約1/3.2）"]}},
  "mx": {"population": {"value": "約1億2,601万人", "subList": ["（2020年）"]}, "area": {"value": "約196万km²", "subList": ["（日本の約5.19倍）"]}},
  "my": {"population": {"value": "約3,440万人", "subList": ["（2026年）"]}, "area": {"value": "約33万km²", "subList": ["（日本の約0.873倍）"]}},
  "mz": {"population": {"value": "約3,463万人", "subList": ["（2024年）"]}, "area": {"value": "約79.9万km²", "subList": ["（日本の約2.11倍）"]}},
  "na": {"population": {"value": "約309万人", "subList": ["（2025年）"]}, "area": {"value": "約82.4万km²", "subList": ["（日本の約2.18倍）"]}},
  "nc": {"population": {"value": "約26.5万人", "subList": ["（2025年）", "国勢調査に基づく人口（ISEE/INSEE公表値）"]}, "area": {"value": "約1.86万km²", "subList": ["（日本の約1/20）", "概数の陸地面積（原典未確認）"]}},
  "ne": {"population": {"value": "約2,792万人", "subList": ["（2025年）"]}, "area": {"value": "約126.7万km²", "subList": ["（日本の約3.35倍）"]}},
  "ng": {"population": {"value": "約2億3,752万人", "subList": ["（2025年）"]}, "area": {"value": "約92.4万km²", "subList": ["（日本の約2.44倍）"]}},
  "ni": {"population": {"value": "約691万人", "subList": ["（2024年）"]}, "area": {"value": "約13万km²", "subList": ["（日本の約1/2.9）"]}},
  "nl": {"population": {"value": "約1,813万人", "subList": ["（2025年）"]}, "area": {"value": "約4.19万km²", "subList": ["（日本の約1/9）"]}},
  "no": {"population": {"value": "約561万人", "subList": ["（2025年）"]}, "area": {"value": "約38.6万km²", "subList": ["（日本の約1.02倍）", "本土とスヴァールバル諸島などを含む概数。"]}},
  "np": {"population": {"value": "約2,962万人", "subList": ["（2025年）"]}, "area": {"value": "約14.7万km²", "subList": ["（日本の約1/2.6）"]}},
  "nr": {"population": {"value": "約1.2万人", "subList": ["（2024年）"]}, "area": {"value": "約21.1km²", "subList": ["（日本の約1/18,000）"]}},
  "nu": {"population": {"value": "約1,564人", "subList": ["（2022年）", "国勢調査の常住人口。2025年人口動態資料で再掲された2022年値。"]}, "area": {"value": "約259km²", "subList": ["（日本の約1/1,460）", "外務省掲載の面積"]}},
  "nz": {"population": {"value": "約532万人", "subList": ["（2025年）"]}, "area": {"value": "約27.1万km²", "subList": ["（日本の約0.716倍）"]}},
  "om": {"population": {"value": "約536万人", "subList": ["（2026年）"]}, "area": {"value": "約31万km²", "subList": ["（日本の約0.819倍）"]}},
  "pa": {"population": {"value": "約457万人", "subList": ["（2025年）"]}, "area": {"value": "約7.55万km²", "subList": ["（日本の約1/5）"]}},
  "pe": {"population": {"value": "約3,457万人", "subList": ["（2025年）"]}, "area": {"value": "約129万km²", "subList": ["（日本の約3.41倍）"]}},
  "pg": {"population": {"value": "約1,076万人", "subList": ["（2025年）"]}, "area": {"value": "約46.3万km²", "subList": ["（日本の約1.22倍）"]}},
  "ph": {"population": {"value": "約1億1,273万人", "subList": ["（2024年）"]}, "area": {"value": "約29.8万km²", "subList": ["（日本の約0.789倍）"]}},
  "pk": {"population": {"value": "約2億5,522万人", "subList": ["（2025年）"]}, "area": {"value": "約79.6万km²", "subList": ["（日本の約2.11倍）"]}},
  "pl": {"population": {"value": "約3,720万人", "subList": ["（2026年）"]}, "area": {"value": "約31.4万km²", "subList": ["（日本の約0.83倍）"]}},
  "pr": {"population": {"value": "約318万人", "subList": ["（2025年）"]}, "area": {"value": "約8,869km²", "subList": ["（日本の約1/43）"]}},
  "ps": {"population": {"value": "約556万人", "subList": ["（2025年）"]}, "area": {"value": "約6,020km²", "subList": ["（日本の約1/63）"]}},
  "pt": {"population": {"value": "約1,141万人", "subList": ["（2025年）"]}, "area": {"value": "約9.22万km²", "subList": ["（日本の約1/4.1）"]}},
  "pw": {"population": {"value": "約1.77万人", "subList": ["（2024年）"]}, "area": {"value": "約488km²", "subList": ["（日本の約1/770）"]}},
  "py": {"population": {"value": "約693万人", "subList": ["（2024年）"]}, "area": {"value": "約40.7万km²", "subList": ["（日本の約1.08倍）"]}},
  "qa": {"population": {"value": "約337万人", "subList": ["（2026年）"]}, "area": {"value": "約1.14万km²", "subList": ["（日本の約1/33）"]}},
  "ro": {"population": {"value": "約1,904万人", "subList": ["（2025年）"]}, "area": {"value": "約23.8万km²", "subList": ["（日本の約0.631倍）"]}},
  "rs": {"population": {"value": "約655万人", "subList": ["（2025年）"]}, "area": {"value": "約7.75万km²", "subList": ["（日本の約1/4.9）"]}},
  "ru": {"population": {"value": "約1億4,351万人", "subList": ["（2025年）", "世界銀行の推計。クリミアを含まない。"]}, "area": {"value": "約1,709.8万km²", "subList": ["（日本の約45.2倍）", "国連統計（2023年）。人口とは別の統計。"]}},
  "rw": {"population": {"value": "約1,457万人", "subList": ["（2025年）"]}, "area": {"value": "約2.63万km²", "subList": ["（日本の約1/14.4）"]}},
  "sa": {"population": {"value": "約3,530万人", "subList": ["（2024年）"]}, "area": {"value": "約215万km²", "subList": ["（日本の約5.69倍）"]}},
  "sb": {"population": {"value": "約83.9万人", "subList": ["（2025年）"]}, "area": {"value": "約2.89万km²", "subList": ["（日本の約1/13）"]}},
  "sc": {"population": {"value": "約12.3万人", "subList": ["（2025年）"]}, "area": {"value": "約460km²", "subList": ["（日本の約1/820）"]}},
  "sd": {"population": {"value": "約5,166万人", "subList": ["（2025年）"]}, "area": {"value": "約188万km²", "subList": ["（日本の約4.97倍）"]}},
  "se": {"population": {"value": "約1,060万人", "subList": ["（2025年）"]}, "area": {"value": "約45万km²", "subList": ["（日本の約1.19倍）"]}},
  "sg": {"population": {"value": "約620.9万人", "subList": ["（2026年）"]}, "area": {"value": "約745.1km²", "subList": ["（日本の約1/500）"]}},
  "si": {"population": {"value": "約213万人", "subList": ["（2025年）"]}, "area": {"value": "約2.03万km²", "subList": ["（日本の約1/19）"]}},
  "sk": {"population": {"value": "約541万人", "subList": ["（2025年）"]}, "area": {"value": "約4.9万km²", "subList": ["（日本の約1/7.7）"]}},
  "sl": {"population": {"value": "約881万人", "subList": ["（2025年）"]}, "area": {"value": "約7.17万km²", "subList": ["（日本の約1/5.3）"]}},
  "sm": {"population": {"value": "約3.4万人", "subList": ["（2025年）"]}, "area": {"value": "約61.2km²", "subList": ["（日本の約1/6,200）"]}},
  "sn": {"population": {"value": "約1,893万人", "subList": ["（2025年）"]}, "area": {"value": "約19.7万km²", "subList": ["（日本の約0.522倍）"]}},
  "so": {"population": {"value": "約1,965万人", "subList": ["（2025年）"]}, "area": {"value": "約63.8万km²", "subList": ["（日本の約1.69倍）"]}},
  "sol": {"population": null, "area": null},
  "sr": {"population": {"value": "約64万人", "subList": ["（2025年）"]}, "area": {"value": "約16.4万km²", "subList": ["（日本の約1/2.3）"]}},
  "ss": {"population": {"value": "約1,194万人", "subList": ["（2024年）"]}, "area": {"value": "約64万km²", "subList": ["（日本の約1.69倍）"]}},
  "st": {"population": {"value": "約23.6万人", "subList": ["（2024年）"]}, "area": {"value": "約1,001km²", "subList": ["（日本の約1/380）"]}},
  "sv": {"population": {"value": "約603万人", "subList": ["（2024年）"]}, "area": {"value": "約2.1万km²", "subList": ["（日本の約1/18）"]}},
  "sy": {"population": {"value": "約2,562万人", "subList": ["（2025年）"]}, "area": {"value": "約18.7万km²", "subList": ["（日本の約1/2）"]}},
  "sz": {"population": {"value": "約124万人", "subList": ["（2024年）"]}, "area": {"value": "約1.7万km²", "subList": ["（日本の約1/22）"]}},
  "td": {"population": {"value": "約2,100万人", "subList": ["（2025年）"]}, "area": {"value": "約128.4万km²", "subList": ["（日本の約3.4倍）"]}},
  "tf": {"population": {"value": "定住者なし", "subList": ["恒久的な定住人口なし。研究者・職員の一時滞在は別。"]}, "area": null},
  "tg": {"population": {"value": "約859万人", "subList": ["（2025年）"]}, "area": {"value": "約5.68万km²", "subList": ["（日本の約1/6.7）"]}},
  "th": {"population": {"value": "約7,162万人", "subList": ["（2025年）"]}, "area": {"value": "約51万km²", "subList": ["（日本の約1.35倍）"]}},
  "tj": {"population": {"value": "約1,079万人", "subList": ["（2025年）"]}, "area": {"value": "約14.3万km²", "subList": ["（日本の約1/2.7）"]}},
  "tl": {"population": {"value": "約139万人", "subList": ["（2023年）"]}, "area": {"value": "約1.49万km²", "subList": ["（日本の約1/25）"]}},
  "tm": {"population": {"value": "約760万人", "subList": ["（2025年）"]}, "area": {"value": "約48.8万km²", "subList": ["（日本の約1.29倍）"]}},
  "tn": {"population": {"value": "約1,235万人", "subList": ["（2025年）"]}, "area": {"value": "約16.4万km²", "subList": ["（日本の約1/2.3）"]}},
  "to": {"population": {"value": "約10.4万人", "subList": ["（2024年）"]}, "area": {"value": "約720km²", "subList": ["（日本の約1/520）"]}},
  "tr": {"population": {"value": "約8,609万人", "subList": ["（2025年）"]}, "area": {"value": "約78.1万km²", "subList": ["（日本の約2.07倍）"]}},
  "tt": {"population": {"value": "約137万人", "subList": ["（2023年）"]}, "area": {"value": "約5,130km²", "subList": ["（日本の約1/74）"]}},
  "tv": {"population": {"value": "約0.9万人", "subList": ["（2025年）"]}, "area": {"value": "約26km²", "subList": ["（日本の約1/14,500）"]}},
  "tw": {"population": {"value": "約2,330万人", "subList": ["（2025年）"]}, "area": {"value": "約3.6万km²", "subList": ["（日本の約1/10.5）"]}},
  "tz": {"population": {"value": "約7,055万人", "subList": ["（2025年）"]}, "area": {"value": "約94.5万km²", "subList": ["（日本の約2.5倍）"]}},
  "ua": {"population": {"value": "約3,773万人", "subList": ["（2023年）"]}, "area": {"value": "約60.4万km²", "subList": ["（日本の約1.6倍）"]}},
  "ug": {"population": {"value": "約5,002万人", "subList": ["（2024年）"]}, "area": {"value": "約24.1万km²", "subList": ["（日本の約0.638倍）"]}},
  "us": {"population": {"value": "約3億4,235万人", "subList": ["（2026年）"]}, "area": {"value": "約983.4万km²", "subList": ["（日本の約26倍）"]}},
  "uy": {"population": {"value": "約339万人", "subList": ["（2024年）"]}, "area": {"value": "約17.6万km²", "subList": ["（日本の約1/2.15）"]}},
  "uz": {"population": {"value": "約3,705万人", "subList": ["（2025年）"]}, "area": {"value": "約44.9万km²", "subList": ["（日本の約1.19倍）"]}},
  "va": {"population": {"value": "882人(居住者)", "subList": ["（2024年）"]}, "area": {"value": "約0.44km²", "subList": ["（日本の約1/860,000）"]}},
  "vc": {"population": {"value": "約10万人", "subList": ["（2025年）"]}, "area": {"value": "約390km²", "subList": ["（日本の約1/970）"]}},
  "ve": {"population": {"value": "約2,646万人", "subList": ["（2024年）"]}, "area": {"value": "約91.2万km²", "subList": ["（日本の約2.41倍）"]}},
  "vn": {"population": {"value": "約1億235万人", "subList": ["（2025年）"]}, "area": {"value": "約32.9万km²", "subList": ["（日本の約0.871倍）"]}},
  "vu": {"population": {"value": "約32.8万人", "subList": ["（2024年）"]}, "area": {"value": "約1.22万km²", "subList": ["（日本の約1/31）"]}},
  "ws": {"population": {"value": "約21.8万人", "subList": ["（2024年）"]}, "area": {"value": "約2,830km²", "subList": ["（日本の約1/134）"]}},
  "xk": {"population": {"value": "約160万人", "subList": ["（2024年）"]}, "area": {"value": "約1.09万km²", "subList": ["（日本の約1/35）"]}},
  "ye": {"population": {"value": "約4,060万人", "subList": ["（2024年）"]}, "area": {"value": "約55.5万km²", "subList": ["（日本の約1.47倍）"]}},
  "za": {"population": {"value": "約6,400万人", "subList": ["（2024年）"]}, "area": {"value": "約122万km²", "subList": ["（日本の約3.23倍）"]}},
  "zm": {"population": {"value": "約2,131万人", "subList": ["（2024年）"]}, "area": {"value": "約75.3万km²", "subList": ["（日本の約1.99倍）"]}},
  "zw": {"population": {"value": "約1,695万人", "subList": ["（2025年）"]}, "area": {"value": "約38.6万km²", "subList": ["（日本の約1.02倍）"]}},
};

// spec指定の代表18件(320/820/1280pxでも確認)
const REPRESENTATIVE_18 = ["cn", "fr", "ma", "md", "no", "pt", "ru", "uz", "ec", "eg", "ee", "jp", "va", "antarctica", "tf", "cyn", "sol", "kas"];

function checkCard(prefix, id, label, result, exp) {
  if (exp === null) {
    check(`${prefix}[${id}]: ${label}カードが存在しない(非掲載)`, result.found === false);
    return;
  }
  check(`${prefix}[${id}]: ${label}カードが存在する`, result.found === true);
  if (!result.found) return;
  check(`${prefix}[${id}]: ${label}カードが可視である`, result.isVisible === true);
  check(`${prefix}[${id}]: ${label}カードが空欄でない`, result.valueEmpty === false);
  check(`${prefix}[${id}]: ${label}の値が独立期待値と完全一致`, result.valueText === exp.value);
  check(`${prefix}[${id}]: ${label}ラベルのカードが重複していない`, result.dupCount === 1);
  const expSub = exp.subList || [];
  check(`${prefix}[${id}]: ${label}の補足件数が独立期待値と一致`, result.subTexts.length === expSub.length);
  expSub.forEach((s, idx) => {
    check(`${prefix}[${id}]: ${label}の補足${idx}(年/比較/注記の順序)が独立期待値と一致`, result.subTexts[idx] === s);
  });
}

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const BASE = `http://127.0.0.1:${server.address().port}/`;

  const allIds = Object.keys(PA_EXPECTATIONS);
  check("前提確認: 期待値データが216件", allIds.length === 216);
  check("前提確認: spec指定の代表確認対象が18件", REPRESENTATIVE_18.length === 18);
  const popCount = allIds.filter((id) => PA_EXPECTATIONS[id].population !== null).length;
  const areaCount = allIds.filter((id) => PA_EXPECTATIONS[id].area !== null).length;
  check("前提確認: 人口カードを持つ件数が213件(非掲載3件: cyn/sol/kas)", popCount === 213);
  check("前提確認: 面積カードを持つ件数が212件(非掲載4件: tf/cyn/sol/kas)", areaCount === 212);

  // ---------- テスト1: 全216件を390pxで開き、人口・面積カードの有無・可視性・
  // ラベル・値・補足の順序・重複なしを独立期待値と照合する(空欄カードが
  // 存在しないことも確認)。横溢れ・画像読み込み失敗・console/pageerrorも
  // 確認する ----------
  {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1800 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    let overflowTotal = 0;
    let imageFailTotal = 0;
    for (const id of allIds) {
      const exp = PA_EXPECTATIONS[id];
      await openDetail(page, id);
      const result = await readBasicInfoCards(page);
      checkCard("テスト1・390px", id, "人口", result.population, exp.population);
      checkCard("テスト1・390px", id, "面積", result.area, exp.area);

      const overflow = await scanOverflow(page);
      if (overflow.length > 0) overflowTotal += 1;
      const imgOk = await imageLoadOk(page);
      if (!imgOk) imageFailTotal += 1;
    }
    check("テスト1: 216件で詳細画面内に横オーバーフローが発生していない", overflowTotal === 0);
    check("テスト1: 216件で国旗/地域旗画像の読み込みに失敗していない", imageFailTotal === 0);
    check("テスト1: 216件の巡回でコンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ---------- テスト2: 代表18件を320/820/1280pxでも確認(長文の折り返し・
  // 見切れ、横溢れ、画像、console/pageerrorを確認) ----------
  for (const width of [320, 820, 1280]) {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width, height: 1400 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    for (const id of REPRESENTATIVE_18) {
      const exp = PA_EXPECTATIONS[id];
      await openDetail(page, id);
      const result = await readBasicInfoCards(page);
      checkCard(`テスト2・${width}px`, id, "人口", result.population, exp.population);
      checkCard(`テスト2・${width}px`, id, "面積", result.area, exp.area);
      const overflow = await scanOverflow(page);
      check(`テスト2・${width}px[${id}]: 横オーバーフローが発生していない`, overflow.length === 0);
      const imgOk = await imageLoadOk(page);
      check(`テスト2・${width}px[${id}]: 国旗/地域旗画像の読み込みに失敗していない`, imgOk);
    }
    check(`テスト2・${width}px: コンソール/ページエラーが発生していない`, consoleErrors.length === 0);
    await page.close();
  }

  // ---------- テスト3: 画面遷移時に人口・面積カード・補足の残留が無いこと ----------
  // cn(両方あり、注記付き)→cyn(両方非掲載)→jp(両方あり、面積は比較なし)→
  // antarctica(人口「定住者なし」、面積あり)→tf(人口「定住者なし」、面積は
  // 非掲載)の順に開き、各段階で正しい表示へ切り替わることを確認する
  {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1800 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    await openDetail(page, "cn");
    let result = await readBasicInfoCards(page);
    check("テスト3: cnの人口・面積カードが前提どおり表示されている(前提確認)", result.population.found === true && result.area.found === true);

    await openDetail(page, "cyn");
    result = await readBasicInfoCards(page);
    check("テスト3: cnの直後にcynを開くと人口・面積カードとも存在しない(cnの値・補足が残留していない)", result.population.found === false && result.area.found === false);

    await openDetail(page, "jp");
    result = await readBasicInfoCards(page);
    check("テスト3: cynの直後にjpを開くと人口・面積カードが表示され面積は日本との比較文言を持たない(非掲載状態が残留していない)",
      result.population.found === true && result.area.found === true &&
      !result.area.subTexts.some((t) => t && t.includes("日本の")));

    await openDetail(page, "antarctica");
    result = await readBasicInfoCards(page);
    check("テスト3: jpの直後にantarcticaを開くと人口は「定住者なし」、面積はカードとして表示される(jpの値が残留していない)",
      result.population.found === true && result.population.valueText === "定住者なし" && result.area.found === true);

    await openDetail(page, "tf");
    result = await readBasicInfoCards(page);
    check("テスト3: antarcticaの直後にtfを開くと人口は「定住者なし」、面積カードは存在しない(antarcticaの面積値が残留していない)",
      result.population.found === true && result.population.valueText === "定住者なし" && result.area.found === false);

    check("テスト3: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();
