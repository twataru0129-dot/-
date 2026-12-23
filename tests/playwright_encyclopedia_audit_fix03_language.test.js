// ==========================================================
// 世界図鑑・全216件 総合品質点検 修正第3弾(言語表記)。
//
// encyclopedia_language_fix03.patch (js/encyclopedia.js の renderBasicInfo
// 内、基本情報カードの見出しラベルを「公用語」から「言語」へ変更)および
// data_patch.json(cn/tj/mx/ph/gnの表示文字列更新、cn/tj/mx/ph/gn/bf/ml/ne/nz
// の出典メタデータ更新、計15操作)が、本番コード・データに適用された状態で
// 実際にDOM上でどう表示されるかを検証する。
//
// renderBasicInfo(profile, countryId)は通常編198件・特別編18件の両方で
// 共通に呼ばれる単一の関数であり、見出し変更はどちらにも等しく適用される。
// 言語カード自体の有無はコード分岐ではなく、各プロフィールの
// basicInfo.officialLanguagesが配列として存在し1件以上かどうかだけで
// 決まる(eh/antarctica/cyn/kasの4件はこのフィールドが無いため、見出しが
// 隠れるのではなく言語カードの要素自体が生成されない)。
//
// 期待値はlanguage_expectations.json(総合品質点検パッケージ、全216件分)
// をそのまま埋め込んでいる(ファイル自体はコミットしない)。
// 値の区切り文字「、」はjs側のlangs.join("、")を実表示仕様として扱う。
//
// 実行方法: node tests/playwright_encyclopedia_audit_fix03_language.test.js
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
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 1600 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

// 言語カード(存在する場合)を読み取る。見出し「言語」のラベルspanで
// 検索するため、将来カードの並び順が変わっても壊れにくい
async function readLanguageCard(page) {
  return page.evaluate(() => {
    const items = Array.from(document.querySelectorAll("#ency-detail-basicinfo-grid .ency-detail-basicinfo-item"));
    const isLangItem = (el) => {
      const span = el.querySelector(".ency-detail-basicinfo-item-label span");
      return !!span && span.textContent === "言語";
    };
    const matches = items.filter(isLangItem);
    if (matches.length === 0) {
      return { found: false, duplicateCount: 0, totalItems: items.length };
    }
    const el = matches[0];
    const labelSpan = el.querySelector(".ency-detail-basicinfo-item-label span");
    const valueDiv = el.querySelector(".ency-detail-basicinfo-item-value");
    const subTexts = Array.from(el.querySelectorAll(".ency-detail-basicinfo-item-sub")).map((d) => d.textContent);
    return {
      found: true,
      duplicateCount: matches.length,
      totalItems: items.length,
      labelText: labelSpan ? labelSpan.textContent : null,
      valueText: valueDiv ? valueDiv.textContent : null,
      subTexts,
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

const LANG_EXPECTATIONS = {
  "is": {hasLanguage: true, label: "言語", officialLanguages: ["アイスランド語"], officialLanguagesNote: null},
  "ie": {hasLanguage: true, label: "言語", officialLanguages: ["アイルランド語","英語"], officialLanguagesNote: null},
  "az": {hasLanguage: true, label: "言語", officialLanguages: ["アゼルバイジャン語"], officialLanguagesNote: null},
  "af": {hasLanguage: true, label: "言語", officialLanguages: ["ダリー語、パシュトー語（旧共和国の公用語）"], officialLanguagesNote: null},
  "us": {hasLanguage: true, label: "言語", officialLanguages: ["英語（2025年の大統領令による指定）"], officialLanguagesNote: null},
  "ae": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語"], officialLanguagesNote: null},
  "dz": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語","タマジクト語（ベルベル語）"], officialLanguagesNote: null},
  "ar": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語"], officialLanguagesNote: null},
  "al": {hasLanguage: true, label: "言語", officialLanguages: ["アルバニア語"], officialLanguagesNote: null},
  "am": {hasLanguage: true, label: "言語", officialLanguages: ["アルメニア語"], officialLanguagesNote: null},
  "ao": {hasLanguage: true, label: "言語", officialLanguages: ["ポルトガル語"], officialLanguagesNote: null},
  "ag": {hasLanguage: true, label: "言語", officialLanguages: ["英語"], officialLanguagesNote: null},
  "ad": {hasLanguage: true, label: "言語", officialLanguages: ["カタルーニャ語"], officialLanguagesNote: null},
  "ye": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語"], officialLanguagesNote: null},
  "gb": {hasLanguage: true, label: "言語", officialLanguages: ["英語(主な言語。ウェールズ語なども使用)"], officialLanguagesNote: null},
  "il": {hasLanguage: true, label: "言語", officialLanguages: ["ヘブライ語","アラビア語(特別な地位)"], officialLanguagesNote: null},
  "it": {hasLanguage: true, label: "言語", officialLanguages: ["イタリア語"], officialLanguagesNote: null},
  "iq": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語","クルド語"], officialLanguagesNote: null},
  "ir": {hasLanguage: true, label: "言語", officialLanguages: ["ペルシャ語"], officialLanguagesNote: null},
  "in": {hasLanguage: true, label: "言語", officialLanguages: ["ヒンディー語(連邦公用語)","英語(連邦の公務でも使用)"], officialLanguagesNote: null},
  "id": {hasLanguage: true, label: "言語", officialLanguages: ["インドネシア語(国語)"], officialLanguagesNote: null},
  "ug": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)","スワヒリ語(第2公用語)"], officialLanguagesNote: null},
  "ua": {hasLanguage: true, label: "言語", officialLanguages: ["ウクライナ語(国家語)"], officialLanguagesNote: null},
  "uz": {hasLanguage: true, label: "言語", officialLanguages: ["ウズベク語(国家語)"], officialLanguagesNote: null},
  "uy": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語(主要言語)"], officialLanguagesNote: null},
  "ec": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語(公用語)","キチュワ語・シュアール語(異文化間交流の公用語)"], officialLanguagesNote: null},
  "eg": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語(公用語)"], officialLanguagesNote: null},
  "ee": {hasLanguage: true, label: "言語", officialLanguages: ["エストニア語(公用語)"], officialLanguagesNote: null},
  "sz": {hasLanguage: true, label: "言語", officialLanguages: ["スワティ語","英語(公用語)"], officialLanguagesNote: null},
  "et": {hasLanguage: true, label: "言語", officialLanguages: ["アムハラ語(連邦の作業言語)ほか4言語"], officialLanguagesNote: "2020年にオロモ語、ティグリニャ語、ソマリ語、アファル語が連邦政府の作業言語に追加された。"},
  "er": {hasLanguage: true, label: "言語", officialLanguages: ["ティグリニャ語・アラビア語・英語など(主要言語)"], officialLanguagesNote: null},
  "sv": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語"], officialLanguagesNote: null},
  "au": {hasLanguage: true, label: "言語", officialLanguages: ["英語(主要言語)"], officialLanguagesNote: null},
  "at": {hasLanguage: true, label: "言語", officialLanguages: ["ドイツ語"], officialLanguagesNote: null},
  "om": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語(公用語)","英語も広く通用"], officialLanguagesNote: null},
  "nl": {hasLanguage: true, label: "言語", officialLanguages: ["オランダ語"], officialLanguagesNote: null},
  "gh": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)","各民族語"], officialLanguagesNote: null},
  "cv": {hasLanguage: true, label: "言語", officialLanguages: ["ポルトガル語(公用語)","クレオール語も広く使用"], officialLanguagesNote: null},
  "gy": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)","ガイアナ・クレオール語など"], officialLanguagesNote: null},
  "kz": {hasLanguage: true, label: "言語", officialLanguages: ["カザフ語(国語)","ロシア語(国家機関等で公式に使用)"], officialLanguagesNote: null},
  "qa": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語"], officialLanguagesNote: null},
  "ca": {hasLanguage: true, label: "言語", officialLanguages: ["英語(連邦公用語)","フランス語(連邦公用語)"], officialLanguagesNote: null},
  "ga": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語(公用語)"], officialLanguagesNote: null},
  "cm": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語(公用語)","英語(公用語)"], officialLanguagesNote: null},
  "kr": {hasLanguage: true, label: "言語", officialLanguages: ["韓国語"], officialLanguagesNote: null},
  "gm": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)"], officialLanguagesNote: null},
  "kh": {hasLanguage: true, label: "言語", officialLanguages: ["クメール語"], officialLanguagesNote: null},
  "kp": {hasLanguage: true, label: "言語", officialLanguages: ["朝鮮語"], officialLanguagesNote: null},
  "mk": {hasLanguage: true, label: "言語", officialLanguages: ["マケドニア語","アルバニア語"], officialLanguagesNote: "アルバニア語は法令上、使用できる範囲がマケドニア語と異なる。"},
  "gn": {hasLanguage: true, label: "言語", officialLanguages: ["国語とされる諸言語(公用語)","フランス語(公用語・作業言語)"], officialLanguagesNote: "2025年憲法第5条に基づく。"},
  "gw": {hasLanguage: true, label: "言語", officialLanguages: ["ポルトガル語(公用語)"], officialLanguagesNote: null},
  "cy": {hasLanguage: true, label: "言語", officialLanguages: ["ギリシャ語","トルコ語"], officialLanguagesNote: null},
  "cu": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語"], officialLanguagesNote: null},
  "gr": {hasLanguage: true, label: "言語", officialLanguages: ["現代ギリシャ語"], officialLanguagesNote: null},
  "ki": {hasLanguage: true, label: "言語", officialLanguages: ["キリバス語","英語"], officialLanguagesNote: null},
  "kg": {hasLanguage: true, label: "言語", officialLanguages: ["キルギス語（国語）","ロシア語（公用語）"], officialLanguagesNote: null},
  "gt": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語（公用語）","マヤ系言語など"], officialLanguagesNote: null},
  "kw": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語"], officialLanguagesNote: null},
  "gd": {hasLanguage: true, label: "言語", officialLanguages: ["英語（公用語）","クレオール語など"], officialLanguagesNote: null},
  "hr": {hasLanguage: true, label: "言語", officialLanguages: ["クロアチア語"], officialLanguagesNote: null},
  "ke": {hasLanguage: true, label: "言語", officialLanguages: ["スワヒリ語","英語"], officialLanguagesNote: null},
  "ci": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語(公用語)","各民族語"], officialLanguagesNote: null},
  "cr": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語"], officialLanguagesNote: null},
  "xk": {hasLanguage: true, label: "言語", officialLanguages: ["アルバニア語(公用語)","セルビア語(公用語)"], officialLanguagesNote: "自治体によっては、他の言語も公的に使用される。"},
  "km": {hasLanguage: true, label: "言語", officialLanguages: ["コモロ語","アラビア語","フランス語(公用語)"], officialLanguagesNote: null},
  "co": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語(公用語)","先住民の言語など"], officialLanguagesNote: null},
  "cg": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語(公用語)","リンガラ語・キトゥバ語(国語)"], officialLanguagesNote: null},
  "cd": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語(公用語)","リンガラ語・スワヒリ語・チルバ語・キコンゴ語(国語)"], officialLanguagesNote: null},
  "sa": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語(公用語)"], officialLanguagesNote: null},
  "ws": {hasLanguage: true, label: "言語", officialLanguages: ["サモア語","英語(公用語)"], officialLanguagesNote: null},
  "st": {hasLanguage: true, label: "言語", officialLanguages: ["ポルトガル語"], officialLanguagesNote: null},
  "zm": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)","ベンバ語・ニャンジャ語・トンガ語など"], officialLanguagesNote: null},
  "sm": {hasLanguage: true, label: "言語", officialLanguages: ["イタリア語"], officialLanguagesNote: null},
  "sl": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)","クリオ語・メンデ語・テムネ語など"], officialLanguagesNote: null},
  "dj": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語・フランス語(公用語)","ソマリ語・アファル語など"], officialLanguagesNote: null},
  "jm": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)","ジャマイカ・クレオール語"], officialLanguagesNote: null},
  "ge": {hasLanguage: true, label: "言語", officialLanguages: ["ジョージア語(公用語)","アブハズ語(アブハジア自治共和国で憲法上の公用語)"], officialLanguagesNote: null},
  "sy": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語(公用語)","クルド語(2026年に国の言語として承認)"], officialLanguagesNote: null},
  "sg": {hasLanguage: true, label: "言語", officialLanguages: ["マレー語(国語・公用語)","英語・中国語(標準中国語)・タミール語(公用語)"], officialLanguagesNote: null},
  "zw": {hasLanguage: true, label: "言語", officialLanguages: ["英語・ショナ語・ンデベレ語など(憲法で16言語を公認)"], officialLanguagesNote: null},
  "ch": {hasLanguage: true, label: "言語", officialLanguages: ["ドイツ語・フランス語・イタリア語・ロマンシュ語(国語)"], officialLanguagesNote: "連邦の公用語はドイツ語・フランス語・イタリア語の3言語。連邦がロマンシュ語話者とやり取りする際は、ロマンシュ語も公用語として扱われる。"},
  "se": {hasLanguage: true, label: "言語", officialLanguages: ["スウェーデン語"], officialLanguagesNote: null},
  "sd": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語","英語"], officialLanguagesNote: null},
  "es": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語(カスティージャ語)","一部地域でカタルーニャ語・バスク語なども公用語"], officialLanguagesNote: null},
  "sr": {hasLanguage: true, label: "言語", officialLanguages: ["オランダ語(公用語)","スラナン・トンゴなど"], officialLanguagesNote: null},
  "lk": {hasLanguage: true, label: "言語", officialLanguages: ["シンハラ語(公用語)","タミル語(公用語)","英語(連結語)"], officialLanguagesNote: null},
  "sk": {hasLanguage: true, label: "言語", officialLanguages: ["スロバキア語"], officialLanguagesNote: null},
  "si": {hasLanguage: true, label: "言語", officialLanguages: ["スロベニア語","一部地域でイタリア語・ハンガリー語も公用語"], officialLanguagesNote: null},
  "sc": {hasLanguage: true, label: "言語", officialLanguages: ["セーシェル・クレオール語(国語)","英語(国語)","フランス語(国語)"], officialLanguagesNote: null},
  "gq": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語(公用語)","フランス語(公用語)","ポルトガル語(公用語)"], officialLanguagesNote: null},
  "sn": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語(公用語)","ウォロフ語など"], officialLanguagesNote: null},
  "rs": {hasLanguage: true, label: "言語", officialLanguages: ["セルビア語(公用語)"], officialLanguagesNote: null},
  "kn": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)"], officialLanguagesNote: null},
  "vc": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)","セントビンセント・クレオール語"], officialLanguagesNote: null},
  "lc": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)","セントルシア・クレオール語"], officialLanguagesNote: null},
  "so": {hasLanguage: true, label: "言語", officialLanguages: ["ソマリ語(公用語)","アラビア語(第二言語)"], officialLanguagesNote: "2012年暫定憲法第5条に基づく。アラビア語は同条で「第二言語」と位置づけられている。"},
  "sb": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)","ピジン語(共通語)"], officialLanguagesNote: null},
  "th": {hasLanguage: true, label: "言語", officialLanguages: ["タイ語"], officialLanguagesNote: null},
  "tw": {hasLanguage: true, label: "言語", officialLanguages: ["中国語(華語)","台湾語","客家語","先住民族の諸言語","台湾手話"], officialLanguagesNote: "2019年施行の国家語言発展法は特定の言語を列挙せず「台湾の各民族が使用する自然言語および台湾手話」を国家語言と定義しており、文化部は中国語(華語)もこの定義に含まれるとしている。法律上はすべての国家語言が対等とされ、特定の言語を公用語と定める規定はない。中国語(華語)は政府・教育・ビジネス等で事実上の共通語としての役割を担う。"},
  "tj": {hasLanguage: true, label: "言語", officialLanguages: ["タジク語(国家語)","ロシア語(民族間交流言語)"], officialLanguagesNote: "憲法第2条でタジク語を国家語、ロシア語を「民族間交流言語」と規定している。"},
  "tz": {hasLanguage: true, label: "言語", officialLanguages: ["スワヒリ語(国語)","英語(公用語)"], officialLanguagesNote: null},
  "cz": {hasLanguage: true, label: "言語", officialLanguages: ["チェコ語(公用語)"], officialLanguagesNote: "行政手続法(2004年法律第500号)第16条により行政手続の言語と定められている。"},
  "td": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語(公用語)","アラビア語(公用語)"], officialLanguagesNote: "2023年憲法第10条(2025年10月の改正版においても維持)に基づく。"},
  "cf": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語(公用語)","サンゴ語(公用語・国語)"], officialLanguagesNote: "2023年憲法第1条に基づき、フランス語・サンゴ語がともに公用語と規定されている(サンゴ語は国語でもある)。"},
  "cn": {hasLanguage: true, label: "言語", officialLanguages: ["中国語(標準中国語・普通話)"], officialLanguagesNote: "2026年施行の改正法では、普通話は法定の全国共通言語と位置づけられています。"},
  "tn": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語(公用語)"], officialLanguagesNote: "2022年憲法第6条に基づく。"},
  "cl": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語"], officialLanguagesNote: "憲法に公用語の明文規定はなく、スペイン語が事実上の公用語として機能している。"},
  "tv": {hasLanguage: true, label: "言語", officialLanguages: ["ツバル語","英語"], officialLanguagesNote: null},
  "dk": {hasLanguage: true, label: "言語", officialLanguages: ["デンマーク語"], officialLanguagesNote: "憲法に公用語の明文規定はなく、デンマーク語が事実上の公用語として機能している。"},
  "de": {hasLanguage: true, label: "言語", officialLanguages: ["ドイツ語(公用語)"], officialLanguagesNote: "基本法(憲法)自体はドイツ語を公用語と明記していないが、行政手続法第23条・裁判所構成法第184条がドイツ語を行政・裁判の言語と定めている。"},
  "tg": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語(公用語)","エウェ語(国家語)","カビエ語(国家語)"], officialLanguagesNote: "現行憲法(2024年施行)は公用語の指定を法律事項とし、フランス語が実務上の公用語として機能している。エウェ語・カビエ語は国家語である。"},
  "do": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語(公用語)"], officialLanguagesNote: "憲法第5条に基づく。"},
  "dm": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)"], officialLanguagesNote: null},
  "tt": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)"], officialLanguagesNote: null},
  "tm": {hasLanguage: true, label: "言語", officialLanguages: ["トルクメン語(国家語)"], officialLanguagesNote: "憲法はトルクメン語を国家語と定める(2016年改正版)。"},
  "tr": {hasLanguage: true, label: "言語", officialLanguages: ["トルコ語(公用語)"], officialLanguagesNote: null},
  "to": {hasLanguage: true, label: "言語", officialLanguages: ["トンガ語","英語"], officialLanguagesNote: "憲法は法律を両言語で公布することを定めるが、英語を公用語と明記する条項は確認できていない。"},
  "ng": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)"], officialLanguagesNote: null},
  "nr": {hasLanguage: true, label: "言語", officialLanguages: ["ナウル語","英語"], officialLanguagesNote: "英語も行政・商業で広く使われており、資料によっては両言語を公用語として扱う。"},
  "na": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)"], officialLanguagesNote: null},
  "ni": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語(公用語)"], officialLanguagesNote: "カリブ海沿岸地域では、英語系クレオール語・ミスキト語・マヤンナ語・ウルワ語・ガリフナ語・ラマ語も公的に用いられる。"},
  "ne": {hasLanguage: true, label: "言語", officialLanguages: ["ハウサ語(国語)","フランス語・英語(業務言語)"], officialLanguagesNote: "2025年の再建憲章(第12条)に基づく。"},
  "jp": {hasLanguage: true, label: "言語", officialLanguages: ["日本語(事実上の公用語)"], officialLanguagesNote: "日本語を公用語と定める法律はないが、裁判所法第74条が裁判での使用を定める。"},
  "nz": {hasLanguage: true, label: "言語", officialLanguages: ["英語(公用語)","マオリ語(公用語)","ニュージーランド手話(公用語)"], officialLanguagesNote: "2026年8月施行の英語言語法により英語も公用語に追加され、3言語体制となった。"},
  "np": {hasLanguage: true, label: "言語", officialLanguages: ["ネパール語(連邦の公用語)"], officialLanguagesNote: "各州は州法で、ネパール語に加え独自の公用語を定めることができる。"},
  "no": {hasLanguage: true, label: "言語", officialLanguages: ["ノルウェー語(書き言葉はブークモールとニーノシュクの2つ)","サーミ語(行政地域で公的地位)"], officialLanguagesNote: null},
  "bh": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語(公用語)"], officialLanguagesNote: "憲法第2条に基づく。"},
  "ht": {hasLanguage: true, label: "言語", officialLanguages: ["ハイチ・クレオール語(公用語)","フランス語(公用語)"], officialLanguagesNote: "1987年憲法第5条に基づく。"},
  "pk": {hasLanguage: true, label: "言語", officialLanguages: ["ウルドゥー語(国語)","英語(行政等で使用)"], officialLanguagesNote: "憲法第251条に基づく。英語は代替措置が整うまで公的に使用される。"},
  "va": {hasLanguage: true, label: "言語", officialLanguages: ["イタリア語(市国の日常・行政)","ラテン語(聖座の公用語)"], officialLanguagesNote: null},
  "pa": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語(公用語)"], officialLanguagesNote: "憲法第7条に基づく。"},
  "vu": {hasLanguage: true, label: "言語", officialLanguages: ["ビスラマ語(国語・公用語)","英語(公用語)","フランス語(公用語)"], officialLanguagesNote: "憲法第3条第1項に基づく。"},
  "bs": {hasLanguage: true, label: "言語", officialLanguages: ["英語"], officialLanguagesNote: null},
  "pg": {hasLanguage: true, label: "言語", officialLanguages: ["英語","トク・ピシン","ヒリ・モトゥ語","パプアニューギニア手話"], officialLanguagesNote: "2015年に手話も第4の公用語として認められました。"},
  "pw": {hasLanguage: true, label: "言語", officialLanguages: ["パラオ語","英語"], officialLanguagesNote: "憲法第13条第1節に基づく(伝統的な言語全般は国語、パラオ語と英語が公用語)。"},
  "py": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語(公用語)","グアラニー語(公用語)"], officialLanguagesNote: "憲法第140条に基づく。"},
  "bb": {hasLanguage: true, label: "言語", officialLanguages: ["英語"], officialLanguagesNote: null},
  "ps": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語"], officialLanguagesNote: null},
  "hu": {hasLanguage: true, label: "言語", officialLanguages: ["ハンガリー語(公用語)"], officialLanguagesNote: "基本法第H条第1項に基づく。"},
  "bd": {hasLanguage: true, label: "言語", officialLanguages: ["ベンガル語(国家語)"], officialLanguagesNote: "憲法第3条(1988年第8次改正で「ベンガル語」表記に変更)に基づく。"},
  "tl": {hasLanguage: true, label: "言語", officialLanguages: ["テトゥン語(公用語)","ポルトガル語(公用語)"], officialLanguagesNote: "憲法第13条・第159条に基づく。インドネシア語・英語は業務言語。"},
  "fj": {hasLanguage: true, label: "言語", officialLanguages: ["英語（外務省の公用語表記）","フィジー語（イタウケイ語）","フィジー・ヒンディー語など"], officialLanguagesNote: null},
  "ph": {hasLanguage: true, label: "言語", officialLanguages: ["フィリピノ語（国語・公用語）","英語（公用語）"], officialLanguagesNote: null},
  "fi": {hasLanguage: true, label: "言語", officialLanguages: ["フィンランド語(国語)","スウェーデン語(国語)"], officialLanguagesNote: "憲法第17条では、フィンランド語とスウェーデン語を国語と定めています。"},
  "bt": {hasLanguage: true, label: "言語", officialLanguages: ["ゾンカ語(国語)"], officialLanguagesNote: "憲法第1条第8項では、ゾンカ語を国語と定めています。"},
  "pr": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語・英語（自治領政府の公用語）"], officialLanguagesNote: null},
  "br": {hasLanguage: true, label: "言語", officialLanguages: ["ポルトガル語（公用語）"], officialLanguagesNote: null},
  "fr": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語（公用語）"], officialLanguagesNote: null},
  "bg": {hasLanguage: true, label: "言語", officialLanguages: ["ブルガリア語（公用語）"], officialLanguagesNote: null},
  "bf": {hasLanguage: true, label: "言語", officialLanguages: ["法律で公用語に指定された国内の諸言語。フランス語・英語は作業言語。"], officialLanguagesNote: null},
  "bn": {hasLanguage: true, label: "言語", officialLanguages: ["マレー語（公用語）","英語も広く使われる"], officialLanguagesNote: null},
  "bi": {hasLanguage: true, label: "言語", officialLanguages: ["キルンジ語（国語・公用語）","フランス語・英語（公用語）"], officialLanguagesNote: "スワヒリ語は地域間の共通語として使われています。"},
  "vn": {hasLanguage: true, label: "言語", officialLanguages: ["ベトナム語（国語）"], officialLanguagesNote: "少数民族の言語も使われています。"},
  "bj": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語（公用語）"], officialLanguagesNote: null},
  "ve": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語（公用語）","先住民族の言語（先住民族にとって公用語）"], officialLanguagesNote: null},
  "by": {hasLanguage: true, label: "言語", officialLanguages: ["ベラルーシ語・ロシア語（公用語）"], officialLanguagesNote: null},
  "bz": {hasLanguage: true, label: "言語", officialLanguages: ["英語（公用語）"], officialLanguagesNote: "スペイン語、クレオール語、マヤ系言語なども使用されています。"},
  "pe": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語（公用語）"], officialLanguagesNote: "ケチュア語、アイマラ語などは、主に使われる地域で公用語とされています。"},
  "be": {hasLanguage: true, label: "言語", officialLanguages: ["オランダ語・フランス語・ドイツ語（公用語）"], officialLanguagesNote: null},
  "pl": {hasLanguage: true, label: "言語", officialLanguages: ["ポーランド語（公用語）"], officialLanguagesNote: null},
  "ba": {hasLanguage: true, label: "言語", officialLanguages: ["ボスニア語・セルビア語・クロアチア語（公用語として使用）"], officialLanguagesNote: null},
  "bw": {hasLanguage: true, label: "言語", officialLanguages: ["英語（公用語）","ツワナ語（国語）"], officialLanguagesNote: null},
  "bo": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語（公用語）","憲法で定める36の先住民言語（ケチュア語、アイマラ語などを含む、公用語）"], officialLanguagesNote: null},
  "pt": {hasLanguage: true, label: "言語", officialLanguages: ["ポルトガル語（公用語）"], officialLanguagesNote: "ミランダ・ド・ドウロ地域では、ミランダ語も公的に認められています。"},
  "hn": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語（公用語）"], officialLanguagesNote: null},
  "mh": {hasLanguage: true, label: "言語", officialLanguages: ["マーシャル語・英語（公用語）"], officialLanguagesNote: null},
  "mg": {hasLanguage: true, label: "言語", officialLanguages: ["マダガスカル語・フランス語（公用語）"], officialLanguagesNote: null},
  "mw": {hasLanguage: true, label: "言語", officialLanguages: ["英語（公用語）"], officialLanguagesNote: "チェワ語は広く使われる共通語です。"},
  "ml": {hasLanguage: true, label: "言語", officialLanguages: ["国民言語（バンバラ語など、公用語）","フランス語（作業言語）"], officialLanguagesNote: "2023年憲法第31条に基づく区分です。"},
  "mt": {hasLanguage: true, label: "言語", officialLanguages: ["マルタ語（国語・公用語）","英語（公用語）"], officialLanguagesNote: null},
  "my": {hasLanguage: true, label: "言語", officialLanguages: ["マレー語（国語・連邦の公用語）"], officialLanguagesNote: "中国語、タミール語、英語なども広く使われています。"},
  "fm": {hasLanguage: true, label: "言語", officialLanguages: ["英語（連邦の公用語）"], officialLanguagesNote: "各州では現地の言語も使われます。"},
  "za": {hasLanguage: true, label: "言語", officialLanguages: ["英語","アフリカーンス語","ズールー語","コーサ語","南ンデベレ語","スワジ語","北ソト語","ツワナ語","南ソト語","ツォンガ語","ヴェンダ語","南アフリカ手話"], officialLanguagesNote: "2023年に南アフリカ手話が加わり、現在は12言語が公用語です。"},
  "ss": {hasLanguage: true, label: "言語", officialLanguages: ["英語（公用語）"], officialLanguagesNote: "アラビア語系の言語や多くの民族言語も使われます。"},
  "mm": {hasLanguage: true, label: "言語", officialLanguages: ["ミャンマー語（公用語）"], officialLanguagesNote: "シャン語、カレン語なども使われます。"},
  "mx": {hasLanguage: true, label: "言語", officialLanguages: ["スペイン語（国語）","法に基づく先住民族の諸言語（国語）"], officialLanguagesNote: "スペイン語は広く使われますが、法律上、認められた先住民族の言語と同じ効力を持つ国語です。"},
  "mu": {hasLanguage: true, label: "言語", officialLanguages: ["英語（議会の公用語）"], officialLanguagesNote: "議会ではフランス語での発言も認められています。日常ではモーリシャス・クレオール語なども使われ、国全体の唯一の法定公用語ではありません。"},
  "mr": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語（公用語・国語）"], officialLanguagesNote: "プラール語、ソニンケ語、ウォロフ語も国語です。"},
  "mz": {hasLanguage: true, label: "言語", officialLanguages: ["ポルトガル語（公用語）"], officialLanguagesNote: "マクア語など多くの現地言語も使われます。"},
  "mc": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語（公用語）"], officialLanguagesNote: null},
  "mv": {hasLanguage: true, label: "言語", officialLanguages: ["ディベヒ語（国語）"], officialLanguagesNote: null},
  "md": {hasLanguage: true, label: "言語", officialLanguages: ["ルーマニア語"], officialLanguagesNote: "ロシア語も広く通用する。ガガウズ自治地域等の言語の扱いは全国の公用語と区別する。"},
  "ma": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語","アマジク語"], officialLanguagesNote: "2011年憲法第5条はアラビア語とアマジク語を公用語と定める。フランス語も広く使われるが公用語ではない。"},
  "mn": {hasLanguage: true, label: "言語", officialLanguages: ["モンゴル語"], officialLanguagesNote: "国家公用語はモンゴル語。カザフ語なども使われる。"},
  "me": {hasLanguage: true, label: "言語", officialLanguages: ["モンテネグロ語"], officialLanguagesNote: "憲法第13条ではセルビア語、ボスニア語、アルバニア語、クロアチア語も公的使用言語。キリル文字とラテン文字は同等とされる。"},
  "jo": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語"], officialLanguagesNote: "英語も通用するが、公用語と区別する。"},
  "la": {hasLanguage: true, label: "言語", officialLanguages: ["ラオス語"], officialLanguagesNote: "ラオ語とも呼ばれる。国内には多様な民族の言語がある。"},
  "lv": {hasLanguage: true, label: "言語", officialLanguages: ["ラトビア語"], officialLanguagesNote: "ロシア語などを使う住民もいる。"},
  "lt": {hasLanguage: true, label: "言語", officialLanguages: ["リトアニア語"], officialLanguagesNote: "ポーランド語、ロシア語なども使われる。"},
  "ly": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語"], officialLanguagesNote: "2011年暫定憲法ではアラビア語を公用語とする。アマジク語など他の文化集団の言語は国語として扱い、公用語と区別する。"},
  "li": {hasLanguage: true, label: "言語", officialLanguages: ["ドイツ語"], officialLanguagesNote: "日常会話ではアレマン系の方言も使われる。"},
  "lr": {hasLanguage: true, label: "言語", officialLanguages: ["英語（公用語）"], officialLanguagesNote: "クペレ語など多様な地域言語も使われる。"},
  "ro": {hasLanguage: true, label: "言語", officialLanguages: ["ルーマニア語（公用語）"], officialLanguagesNote: "ハンガリー語なども使われる。"},
  "lu": {hasLanguage: true, label: "言語", officialLanguages: ["ルクセンブルク語（国語）","フランス語（行政・司法語、法令言語）","ドイツ語（行政・司法語）"], officialLanguagesNote: null},
  "rw": {hasLanguage: true, label: "言語", officialLanguages: ["ルワンダ語（キニヤルワンダ語）","英語","フランス語","スワヒリ語"], officialLanguagesNote: "いずれも公用語。ルワンダ語は国語でもある。"},
  "ls": {hasLanguage: true, label: "言語", officialLanguages: ["ソト語（セソト語）","英語"], officialLanguagesNote: "いずれも公用語。"},
  "lb": {hasLanguage: true, label: "言語", officialLanguages: ["アラビア語（公用語・国語）"], officialLanguagesNote: "フランス語の使用場面は法律で定められる。英語も広く使われる。"},
  "ru": {hasLanguage: true, label: "言語", officialLanguages: ["ロシア語（連邦の公用語）"], officialLanguagesNote: "共和国では独自の公用語を定めることができる。"},
  "gl": {hasLanguage: true, label: "言語", officialLanguages: ["グリーンランド語（自治法上の公用語）","デンマーク語（行政・教育等で使用）"], officialLanguagesNote: null},
  "hk": {hasLanguage: true, label: "言語", officialLanguages: ["中国語（公用語）","英語（公用語）"], officialLanguagesNote: "日常の話し言葉では広東語が広く使われる。"},
  "mo": {hasLanguage: true, label: "言語", officialLanguages: ["中国語（基本法上の公用語）","ポルトガル語（基本法上の公用語）"], officialLanguagesNote: "広東語が広く使われ、英語も使用される。"},
  "fo": {hasLanguage: true, label: "言語", officialLanguages: ["フェロー語（自治法上の主要言語）","デンマーク語（公的な場で使用可）"], officialLanguagesNote: null},
  "hawaii": {hasLanguage: true, label: "言語", officialLanguages: ["英語（州憲法上の公用語）","ハワイ語（州憲法上の公用語）"], officialLanguagesNote: "ハワイ語の公的使用には法令上の条件がある。"},
  "guam": {hasLanguage: true, label: "言語", officialLanguages: ["英語（グアム法典上の公用語）","チャモロ語（グアム法典上の公用語）"], officialLanguagesNote: "公的な行為・取引の記録にチャモロ語を用いる義務はない。"},
  "curacao": {hasLanguage: true, label: "言語", officialLanguages: ["パピアメント語（公用語）","オランダ語（公用語）","英語（公用語）"], officialLanguagesNote: null},
  "nc": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語（公的な言語）"], officialLanguagesNote: "カナク諸語も文化・教育などで使われる。"},
  "fk": {hasLanguage: true, label: "言語", officialLanguages: ["英語（行政・日常で主に使われる言語）"], officialLanguagesNote: null},
  "tf": {hasLanguage: true, label: "言語", officialLanguages: ["フランス語"], officialLanguagesNote: "フランス本土の公用語であり、行政で使用される。恒久的な住民がいないため地域独自の公用語制度はない。"},
  "gs": {hasLanguage: true, label: "言語", officialLanguages: ["英語"], officialLanguagesNote: "英国の行政で使用される言語。恒久的な住民がいないため地域独自の公用語制度はない。"},
  "nu": {hasLanguage: true, label: "言語", officialLanguages: ["ニウエ語（法律上の公用語）","英語（議会等で使用）"], officialLanguagesNote: "2012年ニウエ語法第5条によりニウエ語が公用語。同法第6条では議会報告は原則として両言語を用いる。"},
  "ck": {hasLanguage: true, label: "言語", officialLanguages: ["クック諸島マオリ語","英語"], officialLanguagesNote: "2003年言語法第4条・第5条による。"},
  "eh": {hasLanguage: false, label: null, officialLanguages: [], officialLanguagesNote: null},
  "antarctica": {hasLanguage: false, label: null, officialLanguages: [], officialLanguagesNote: null},
  "cyn": {hasLanguage: false, label: null, officialLanguages: [], officialLanguagesNote: null},
  "sol": {hasLanguage: true, label: "言語", officialLanguages: ["ソマリ語（公用語）","アラビア語（第二言語）"], officialLanguagesNote: "現地統治主体の憲法による規定。英語も行政で用いられる。"},
  "kas": {hasLanguage: false, label: null, officialLanguages: [], officialLanguagesNote: null},
};

// 代表国・代表地域: 320/390/820/1280pxの4幅すべてで長文・改行・表示有無を
// 確認する対象(spec指定の17件)
const REPRESENTATIVE_EXTRA_WIDTH = [
  "cn", "tj", "mx", "ph", "gn", "nz", "jp", "tw", "ch", "za", "bf", "nu",
  "sol", "eh", "antarctica", "cyn", "kas",
];

function checkLanguageCard(prefix, id, card, exp) {
  if (exp.hasLanguage) {
    check(`${prefix}[${id}]: 言語カードが存在する`, card.found === true);
    if (!card.found) return;
    check(`${prefix}[${id}]: 言語カードの重複がない(1件のみ)`, card.duplicateCount === 1);
    check(`${prefix}[${id}]: 見出しが「${exp.label}」`, card.labelText === exp.label);
    const expectedValue = exp.officialLanguages.join("、");
    check(`${prefix}[${id}]: 値のテキストが実装データと一致`, card.valueText === expectedValue);
    if (exp.officialLanguagesNote) {
      check(`${prefix}[${id}]: 補足文が表示されている`, card.subTexts.length === 1 && card.subTexts[0] === exp.officialLanguagesNote);
    } else {
      check(`${prefix}[${id}]: 補足文が無い(空欄)`, card.subTexts.length === 0);
    }
  } else {
    check(`${prefix}[${id}]: 言語カードの要素自体が存在しない(見出しだけが隠れるのではない)`, card.found === false);
  }
}

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const BASE = `http://127.0.0.1:${server.address().port}/`;
  const allIds = Object.keys(LANG_EXPECTATIONS);
  check("前提確認: 期待値データが216件", allIds.length === 216);

  // ---------- テスト1: 全216件を390pxで開き、言語カードの有無・見出し・
  // 本文・補足(空欄含む)・重複の無さ・カード以外の横溢れ・画像読み込み
  // 失敗・console/pageerrorを確認する ----------
  {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1600 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    let foundTrueCount = 0;
    let foundFalseCount = 0;
    let overflowTotal = 0;
    let imageFailTotal = 0;
    for (const id of allIds) {
      const exp = LANG_EXPECTATIONS[id];
      await openDetail(page, id);
      const card = await readLanguageCard(page);
      checkLanguageCard("テスト1・390px", id, card, exp);
      if (card.found) foundTrueCount += 1; else foundFalseCount += 1;

      const overflow = await scanOverflow(page);
      if (overflow.length > 0) overflowTotal += 1;
      const imgOk = await imageLoadOk(page);
      if (!imgOk) imageFailTotal += 1;
    }
    check("テスト1: 言語カードが存在する件数が212件(通常198+特別14)", foundTrueCount === 212);
    check("テスト1: 言語カードが存在しない件数が4件(eh/antarctica/cyn/kas)", foundFalseCount === 4);
    check("テスト1: 全216件で詳細画面内に横オーバーフローが発生していない", overflowTotal === 0);
    check("テスト1: 全216件で国旗/アイコン画像の読み込みに失敗していない", imageFailTotal === 0);
    check("テスト1: 全216件の巡回でコンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ---------- テスト2: 代表17件を320/820/1280pxでも確認(長文の改行・
  // 表示有無・横溢れ・画像失敗・console/pageerrorを確認) ----------
  for (const width of [320, 820, 1280]) {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width, height: 1400 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    for (const id of REPRESENTATIVE_EXTRA_WIDTH) {
      const exp = LANG_EXPECTATIONS[id];
      await openDetail(page, id);
      const card = await readLanguageCard(page);
      checkLanguageCard(`テスト2・${width}px`, id, card, exp);
      const overflow = await scanOverflow(page);
      check(`テスト2・${width}px[${id}]: 横オーバーフローが発生していない`, overflow.length === 0);
      const imgOk = await imageLoadOk(page);
      check(`テスト2・${width}px[${id}]: 国旗/アイコン画像の読み込みに失敗していない`, imgOk);
    }
    check(`テスト2・${width}px: コンソール/ページエラーが発生していない`, consoleErrors.length === 0);
    await page.close();
  }

  // ---------- テスト3: 画面遷移で前の言語・補足が残留しないこと ----------
  // 言語カードあり(mx、2項目・補足あり)→言語カードなし(eh)→
  // 言語カードあり(tj、補足あり)の順に開き、直前の表示が残っていないか確認
  {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1600 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    await openDetail(page, "mx");
    let card = await readLanguageCard(page);
    check("テスト3: mxの言語カードが前提どおり表示されている(前提確認)", card.found === true && card.valueText === LANG_EXPECTATIONS.mx.officialLanguages.join("、"));

    await openDetail(page, "eh");
    card = await readLanguageCard(page);
    check("テスト3: mxの直後にehを開いても言語カードが存在しない(mxの文言が残留していない)", card.found === false);

    await openDetail(page, "tj");
    card = await readLanguageCard(page);
    check("テスト3: ehの直後にtjを開いても言語カードが正しく表示される(項目数・補足が残留していない)", card.found === true && card.duplicateCount === 1 && card.valueText === LANG_EXPECTATIONS.tj.officialLanguages.join("、") && card.subTexts.length === 1 && card.subTexts[0] === LANG_EXPECTATIONS.tj.officialLanguagesNote);

    await openDetail(page, "kas");
    card = await readLanguageCard(page);
    check("テスト3: tjの直後にkasを開いても言語カードが存在しない(tjの文言が残留していない)", card.found === false);

    check("テスト3: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();
