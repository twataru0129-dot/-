// ==========================================================
// 世界図鑑・全216件 総合品質点検 修正第5弾(通貨・ISO 4217)。
//
// data_patch.json(プロフィール3操作: bt.currenciesNote新設、na/szへの
// ZAR併記追加。メタデータ5操作: bt/sz/na/curacao/hawaiiの通貨出典・
// 確認範囲の更新)が、本番JSON上の表示と独立期待値(currency_expectations.json、
// 全216件分をそのまま埋め込み)に一致することを検証する。
//
// renderBasicInfo(profile)は通常編198件・特別編18件の両方で共通に呼ばれる
// 単一の関数で、profile.basicInfo.currencies配列とcurrenciesNoteだけで
// 通貨カードの表示を決定する(js/encyclopedia.js L405-414)。表示ラベルは
// 「通貨」固定、値は「名称（コード）」を全角読点「、」で連結(コード無しの
// 場合は名称のみ)。本テストはこの実装仕様どおりの文字列を独立に組み立てて
// 照合する(production codeのformatロジックを呼び出さない)。
//
// 実行方法: node tests/playwright_encyclopedia_audit_fix05_currency.test.js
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

// 通貨カードの実DOM状態を読み取る(人口・面積・言語・通貨の4項目は
// 同じ.ency-detail-basicinfo-itemクラスを共有するため、ラベルテキストで
// 「通貨」のカードを特定する)
async function readCurrencySection(page) {
  return page.evaluate(() => {
    const items = Array.from(document.querySelectorAll("#ency-detail-basicinfo-grid .ency-detail-basicinfo-item"));
    const currencyCard = items.find((el) => {
      const label = el.querySelector(".ency-detail-basicinfo-item-label span");
      return label && label.textContent === "通貨";
    });
    if (!currencyCard) return { found: false };
    const valueEl = currencyCard.querySelector(".ency-detail-basicinfo-item-value");
    const subs = Array.from(currencyCard.querySelectorAll(".ency-detail-basicinfo-item-sub")).map((s) => s.textContent);
    // 他カード(人口/面積/言語)が「通貨」ラベルで誤って重複生成されて
    // いないことも確認する
    const dupCount = items.filter((el) => {
      const label = el.querySelector(".ency-detail-basicinfo-item-label span");
      return label && label.textContent === "通貨";
    }).length;
    return {
      found: true,
      valueText: valueEl ? valueEl.textContent : null,
      subTexts: subs,
      dupCount,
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

// 独立期待値(currency_expectations.json、全216件)。production codeの
// フォーマット関数は使わず、ここで同じ書式規則を独立に適用する:
// 名称（コード）を全角読点「、」で連結(コード無しの場合は名称のみ)
const CURRENCY_EXPECTATIONS = {
  "ad": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "ae": {"currencies": [{"name": "UAEディルハム", "code": "AED"}], "currenciesNote": null},
  "af": {"currencies": [{"name": "アフガニ", "code": "AFN"}], "currenciesNote": null},
  "ag": {"currencies": [{"name": "東カリブ・ドル", "code": "XCD"}], "currenciesNote": null},
  "al": {"currencies": [{"name": "レク", "code": "ALL"}], "currenciesNote": null},
  "am": {"currencies": [{"name": "ドラム", "code": "AMD"}], "currenciesNote": null},
  "antarctica": {"currencies": [], "currenciesNote": null},
  "ao": {"currencies": [{"name": "クワンザ", "code": "AOA"}], "currenciesNote": null},
  "ar": {"currencies": [{"name": "アルゼンチン・ペソ", "code": "ARS"}], "currenciesNote": null},
  "at": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "au": {"currencies": [{"name": "オーストラリア・ドル", "code": "AUD"}], "currenciesNote": null},
  "az": {"currencies": [{"name": "マナト", "code": "AZN"}], "currenciesNote": null},
  "ba": {"currencies": [{"name": "兌換マルク", "code": "BAM"}], "currenciesNote": null},
  "bb": {"currencies": [{"name": "バルバドス・ドル", "code": "BBD"}], "currenciesNote": null},
  "bd": {"currencies": [{"name": "タカ", "code": "BDT"}], "currenciesNote": null},
  "be": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "bf": {"currencies": [{"name": "西アフリカCFAフラン", "code": "XOF"}], "currenciesNote": null},
  "bg": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "bh": {"currencies": [{"name": "バーレーン・ディナール", "code": "BHD"}], "currenciesNote": null},
  "bi": {"currencies": [{"name": "ブルンジ・フラン", "code": "BIF"}], "currenciesNote": null},
  "bj": {"currencies": [{"name": "CFAフラン（西アフリカ）", "code": "XOF"}], "currenciesNote": null},
  "bn": {"currencies": [{"name": "ブルネイ・ドル", "code": "BND"}], "currenciesNote": null},
  "bo": {"currencies": [{"name": "ボリビアーノ", "code": "BOB"}], "currenciesNote": null},
  "br": {"currencies": [{"name": "ブラジル・レアル", "code": "BRL"}], "currenciesNote": null},
  "bs": {"currencies": [{"name": "バハマ・ドル", "code": "BSD"}], "currenciesNote": null},
  "bt": {"currencies": [{"name": "ニュルタム", "code": "BTN"}], "currenciesNote": "国内決済は原則ニュルタム。インド・ルピー（INR）も受け入れられる場合がある。"},
  "bw": {"currencies": [{"name": "プラ", "code": "BWP"}], "currenciesNote": null},
  "by": {"currencies": [{"name": "ベラルーシ・ルーブル", "code": "BYN"}], "currenciesNote": null},
  "bz": {"currencies": [{"name": "ベリーズ・ドル", "code": "BZD"}], "currenciesNote": null},
  "ca": {"currencies": [{"name": "カナダ・ドル", "code": "CAD"}], "currenciesNote": null},
  "cd": {"currencies": [{"name": "コンゴ・フラン", "code": "CDF"}], "currenciesNote": null},
  "cf": {"currencies": [{"name": "中央アフリカCFAフラン", "code": "XAF"}], "currenciesNote": null},
  "cg": {"currencies": [{"name": "中央アフリカCFAフラン", "code": "XAF"}], "currenciesNote": null},
  "ch": {"currencies": [{"name": "スイス・フラン", "code": "CHF"}], "currenciesNote": null},
  "ci": {"currencies": [{"name": "西アフリカCFAフラン", "code": "XOF"}], "currenciesNote": null},
  "ck": {"currencies": [{"name": "ニュージーランド・ドル", "code": "NZD"}], "currenciesNote": "独自の硬貨もあるが、独自のISO 4217コードは付けない。"},
  "cl": {"currencies": [{"name": "チリ・ペソ", "code": "CLP"}], "currenciesNote": null},
  "cm": {"currencies": [{"name": "中央アフリカCFAフラン", "code": "XAF"}], "currenciesNote": null},
  "cn": {"currencies": [{"name": "人民元", "code": "CNY"}], "currenciesNote": null},
  "co": {"currencies": [{"name": "コロンビア・ペソ", "code": "COP"}], "currenciesNote": null},
  "cr": {"currencies": [{"name": "コスタリカ・コロン", "code": "CRC"}], "currenciesNote": null},
  "cu": {"currencies": [{"name": "キューバ・ペソ", "code": "CUP"}], "currenciesNote": null},
  "curacao": {"currencies": [{"name": "カリブ・ギルダー", "code": "XCG"}], "currenciesNote": null},
  "cv": {"currencies": [{"name": "カーボベルデ・エスクード", "code": "CVE"}], "currenciesNote": null},
  "cy": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "cyn": {"currencies": [{"name": "トルコ・リラ", "code": "TRY"}], "currenciesNote": "北部で使われる通貨。現地統治主体の中央銀行法では支払いに用いる通貨と定められている。"},
  "cz": {"currencies": [{"name": "チェコ・コルナ", "code": "CZK"}], "currenciesNote": null},
  "de": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "dj": {"currencies": [{"name": "ジブチ・フラン", "code": "DJF"}], "currenciesNote": null},
  "dk": {"currencies": [{"name": "デンマーク・クローネ", "code": "DKK"}], "currenciesNote": null},
  "dm": {"currencies": [{"name": "東カリブ・ドル", "code": "XCD"}], "currenciesNote": null},
  "do": {"currencies": [{"name": "ドミニカ・ペソ", "code": "DOP"}], "currenciesNote": null},
  "dz": {"currencies": [{"name": "アルジェリア・ディナール", "code": "DZD"}], "currenciesNote": null},
  "ec": {"currencies": [{"name": "米ドル", "code": "USD"}], "currenciesNote": null},
  "ee": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "eg": {"currencies": [{"name": "エジプト・ポンド", "code": "EGP"}], "currenciesNote": null},
  "eh": {"currencies": [{"name": "モロッコ・ディルハム", "code": "MAD"}], "currenciesNote": "国連統計に掲載された通貨。主にモロッコ統治地域での使用を指し、全域一律の法定通貨という意味ではない。"},
  "er": {"currencies": [{"name": "ナクファ", "code": "ERN"}], "currenciesNote": null},
  "es": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "et": {"currencies": [{"name": "ブル", "code": "ETB"}], "currenciesNote": null},
  "fi": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "fj": {"currencies": [{"name": "フィジー・ドル", "code": "FJD"}], "currenciesNote": null},
  "fk": {"currencies": [{"name": "フォークランド諸島ポンド", "code": "FKP"}], "currenciesNote": null},
  "fm": {"currencies": [{"name": "米ドル", "code": "USD"}], "currenciesNote": null},
  "fo": {"currencies": [{"name": "フェロー・クローナ", "code": "DKK"}], "currenciesNote": "独自図柄の紙幣はデンマーク国立銀行が発行。硬貨はデンマークと共通。独自紙幣はデンマーク国内の法定支払手段ではない。"},
  "fr": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "ga": {"currencies": [{"name": "中央アフリカCFAフラン", "code": "XAF"}], "currenciesNote": null},
  "gb": {"currencies": [{"name": "英ポンド", "code": "GBP"}], "currenciesNote": null},
  "gd": {"currencies": [{"name": "東カリブ・ドル", "code": "XCD"}], "currenciesNote": null},
  "ge": {"currencies": [{"name": "ラリ", "code": "GEL"}], "currenciesNote": null},
  "gh": {"currencies": [{"name": "ガーナ・セディ", "code": "GHS"}], "currenciesNote": null},
  "gl": {"currencies": [{"name": "デンマーク・クローネ", "code": "DKK"}], "currenciesNote": null},
  "gm": {"currencies": [{"name": "ダラシ", "code": "GMD"}], "currenciesNote": null},
  "gn": {"currencies": [{"name": "ギニア・フラン", "code": "GNF"}], "currenciesNote": null},
  "gq": {"currencies": [{"name": "中央アフリカCFAフラン", "code": "XAF"}], "currenciesNote": null},
  "gr": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "gs": {"currencies": [{"name": "英ポンド（スターリング・ポンド）", "code": "GBP"}], "currenciesNote": "2024年通貨条例第3条・第5条により法定通貨として規定。恒久的な居住者の有無とは別。"},
  "gt": {"currencies": [{"name": "ケツァル", "code": "GTQ"}], "currenciesNote": null},
  "guam": {"currencies": [{"name": "米ドル", "code": "USD"}], "currenciesNote": null},
  "gw": {"currencies": [{"name": "西アフリカCFAフラン", "code": "XOF"}], "currenciesNote": null},
  "gy": {"currencies": [{"name": "ガイアナ・ドル", "code": "GYD"}], "currenciesNote": null},
  "hawaii": {"currencies": [{"name": "米ドル", "code": "USD"}], "currenciesNote": null},
  "hk": {"currencies": [{"name": "香港ドル", "code": "HKD"}], "currenciesNote": null},
  "hn": {"currencies": [{"name": "レンピラ", "code": "HNL"}], "currenciesNote": null},
  "hr": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "ht": {"currencies": [{"name": "グールド", "code": "HTG"}], "currenciesNote": null},
  "hu": {"currencies": [{"name": "フォリント", "code": "HUF"}], "currenciesNote": null},
  "id": {"currencies": [{"name": "ルピア", "code": "IDR"}], "currenciesNote": null},
  "ie": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "il": {"currencies": [{"name": "新シェケル", "code": "ILS"}], "currenciesNote": null},
  "in": {"currencies": [{"name": "インド・ルピー", "code": "INR"}], "currenciesNote": null},
  "iq": {"currencies": [{"name": "イラク・ディナール", "code": "IQD"}], "currenciesNote": null},
  "ir": {"currencies": [{"name": "イラン・リアル", "code": "IRR"}], "currenciesNote": null},
  "is": {"currencies": [{"name": "アイスランド・クローナ", "code": "ISK"}], "currenciesNote": null},
  "it": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "jm": {"currencies": [{"name": "ジャマイカ・ドル", "code": "JMD"}], "currenciesNote": null},
  "jo": {"currencies": [{"name": "ヨルダン・ディナール", "code": "JOD"}], "currenciesNote": null},
  "jp": {"currencies": [{"name": "円", "code": "JPY"}], "currenciesNote": null},
  "kas": {"currencies": [], "currenciesNote": null},
  "ke": {"currencies": [{"name": "ケニア・シリング", "code": "KES"}], "currenciesNote": null},
  "kg": {"currencies": [{"name": "ソム", "code": "KGS"}], "currenciesNote": null},
  "kh": {"currencies": [{"name": "リエル", "code": "KHR"}], "currenciesNote": null},
  "ki": {"currencies": [{"name": "オーストラリア・ドル", "code": "AUD"}], "currenciesNote": null},
  "km": {"currencies": [{"name": "コモロ・フラン", "code": "KMF"}], "currenciesNote": null},
  "kn": {"currencies": [{"name": "東カリブ・ドル", "code": "XCD"}], "currenciesNote": null},
  "kp": {"currencies": [{"name": "北朝鮮ウォン", "code": "KPW"}], "currenciesNote": null},
  "kr": {"currencies": [{"name": "韓国ウォン", "code": "KRW"}], "currenciesNote": null},
  "kw": {"currencies": [{"name": "クウェート・ディナール", "code": "KWD"}], "currenciesNote": null},
  "kz": {"currencies": [{"name": "テンゲ", "code": "KZT"}], "currenciesNote": null},
  "la": {"currencies": [{"name": "キープ", "code": "LAK"}], "currenciesNote": null},
  "lb": {"currencies": [{"name": "レバノン・ポンド", "code": "LBP"}], "currenciesNote": null},
  "lc": {"currencies": [{"name": "東カリブ・ドル", "code": "XCD"}], "currenciesNote": null},
  "li": {"currencies": [{"name": "スイス・フラン", "code": "CHF"}], "currenciesNote": null},
  "lk": {"currencies": [{"name": "スリランカ・ルピー", "code": "LKR"}], "currenciesNote": null},
  "lr": {"currencies": [{"name": "リベリア・ドル", "code": "LRD"}, {"name": "米ドル", "code": "USD"}], "currenciesNote": null},
  "ls": {"currencies": [{"name": "ロチ", "code": "LSL"}, {"name": "南アフリカ・ランド", "code": "ZAR"}], "currenciesNote": null},
  "lt": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "lu": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "lv": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "ly": {"currencies": [{"name": "リビア・ディナール", "code": "LYD"}], "currenciesNote": null},
  "ma": {"currencies": [{"name": "モロッコ・ディルハム", "code": "MAD"}], "currenciesNote": null},
  "mc": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "md": {"currencies": [{"name": "モルドバ・レイ", "code": "MDL"}], "currenciesNote": null},
  "me": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "mg": {"currencies": [{"name": "アリアリ", "code": "MGA"}], "currenciesNote": null},
  "mh": {"currencies": [{"name": "米ドル", "code": "USD"}], "currenciesNote": null},
  "mk": {"currencies": [{"name": "デナル", "code": "MKD"}], "currenciesNote": null},
  "ml": {"currencies": [{"name": "CFAフラン（西アフリカ）", "code": "XOF"}], "currenciesNote": null},
  "mm": {"currencies": [{"name": "チャット", "code": "MMK"}], "currenciesNote": null},
  "mn": {"currencies": [{"name": "トゥグルグ", "code": "MNT"}], "currenciesNote": null},
  "mo": {"currencies": [{"name": "マカオ・パタカ", "code": "MOP"}], "currenciesNote": null},
  "mr": {"currencies": [{"name": "ウギア", "code": "MRU"}], "currenciesNote": null},
  "mt": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "mu": {"currencies": [{"name": "モーリシャス・ルピー", "code": "MUR"}], "currenciesNote": null},
  "mv": {"currencies": [{"name": "ルフィヤ", "code": "MVR"}], "currenciesNote": null},
  "mw": {"currencies": [{"name": "マラウイ・クワチャ", "code": "MWK"}], "currenciesNote": null},
  "mx": {"currencies": [{"name": "メキシコ・ペソ", "code": "MXN"}], "currenciesNote": null},
  "my": {"currencies": [{"name": "リンギット", "code": "MYR"}], "currenciesNote": null},
  "mz": {"currencies": [{"name": "メティカル", "code": "MZN"}], "currenciesNote": null},
  "na": {"currencies": [{"name": "ナミビア・ドル", "code": "NAD"}, {"name": "南アフリカ・ランド", "code": "ZAR"}], "currenciesNote": null},
  "nc": {"currencies": [{"name": "CFPフラン", "code": "XPF"}], "currenciesNote": null},
  "ne": {"currencies": [{"name": "西アフリカCFAフラン", "code": "XOF"}], "currenciesNote": null},
  "ng": {"currencies": [{"name": "ナイラ", "code": "NGN"}], "currenciesNote": null},
  "ni": {"currencies": [{"name": "コルドバ", "code": "NIO"}], "currenciesNote": null},
  "nl": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "no": {"currencies": [{"name": "ノルウェー・クローネ", "code": "NOK"}], "currenciesNote": null},
  "np": {"currencies": [{"name": "ネパール・ルピー", "code": "NPR"}], "currenciesNote": null},
  "nr": {"currencies": [{"name": "オーストラリア・ドル", "code": "AUD"}], "currenciesNote": null},
  "nu": {"currencies": [{"name": "ニュージーランド・ドル", "code": "NZD"}], "currenciesNote": null},
  "nz": {"currencies": [{"name": "ニュージーランド・ドル", "code": "NZD"}], "currenciesNote": null},
  "om": {"currencies": [{"name": "オマーン・リアル", "code": "OMR"}], "currenciesNote": null},
  "pa": {"currencies": [{"name": "バルボア", "code": "PAB"}, {"name": "米ドル", "code": "USD"}], "currenciesNote": null},
  "pe": {"currencies": [{"name": "ソル", "code": "PEN"}], "currenciesNote": null},
  "pg": {"currencies": [{"name": "キナ", "code": "PGK"}], "currenciesNote": null},
  "ph": {"currencies": [{"name": "フィリピン・ペソ", "code": "PHP"}], "currenciesNote": null},
  "pk": {"currencies": [{"name": "パキスタン・ルピー", "code": "PKR"}], "currenciesNote": null},
  "pl": {"currencies": [{"name": "ズロチ", "code": "PLN"}], "currenciesNote": null},
  "pr": {"currencies": [{"name": "米ドル", "code": "USD"}], "currenciesNote": null},
  "ps": {"currencies": [{"name": "新イスラエル・シェケル", "code": "ILS"}, {"name": "ヨルダン・ディナール", "code": "JOD"}, {"name": "米ドル", "code": "USD"}], "currenciesNote": null},
  "pt": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "pw": {"currencies": [{"name": "米ドル", "code": "USD"}], "currenciesNote": null},
  "py": {"currencies": [{"name": "グアラニー", "code": "PYG"}], "currenciesNote": null},
  "qa": {"currencies": [{"name": "カタール・リアル", "code": "QAR"}], "currenciesNote": null},
  "ro": {"currencies": [{"name": "ルーマニア・レウ", "code": "RON"}], "currenciesNote": null},
  "rs": {"currencies": [{"name": "セルビア・ディナール", "code": "RSD"}], "currenciesNote": null},
  "ru": {"currencies": [{"name": "ロシア・ルーブル", "code": "RUB"}], "currenciesNote": null},
  "rw": {"currencies": [{"name": "ルワンダ・フラン", "code": "RWF"}], "currenciesNote": null},
  "sa": {"currencies": [{"name": "サウジ・リヤル", "code": "SAR"}], "currenciesNote": null},
  "sb": {"currencies": [{"name": "ソロモン諸島ドル", "code": "SBD"}], "currenciesNote": null},
  "sc": {"currencies": [{"name": "セーシェル・ルピー", "code": "SCR"}], "currenciesNote": null},
  "sd": {"currencies": [{"name": "スーダン・ポンド", "code": "SDG"}], "currenciesNote": null},
  "se": {"currencies": [{"name": "スウェーデン・クローナ", "code": "SEK"}], "currenciesNote": null},
  "sg": {"currencies": [{"name": "シンガポール・ドル", "code": "SGD"}], "currenciesNote": null},
  "si": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "sk": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "sl": {"currencies": [{"name": "レオン", "code": "SLE"}], "currenciesNote": null},
  "sm": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "sn": {"currencies": [{"name": "西アフリカCFAフラン", "code": "XOF"}], "currenciesNote": null},
  "so": {"currencies": [{"name": "ソマリア・シリング", "code": "SOS"}], "currenciesNote": null},
  "sol": {"currencies": [], "currenciesNote": null},
  "sr": {"currencies": [{"name": "スリナム・ドル", "code": "SRD"}], "currenciesNote": null},
  "ss": {"currencies": [{"name": "南スーダン・ポンド", "code": "SSP"}], "currenciesNote": null},
  "st": {"currencies": [{"name": "ドブラ", "code": "STN"}], "currenciesNote": null},
  "sv": {"currencies": [{"name": "米ドル(主に流通)", "code": "USD"}], "currenciesNote": null},
  "sy": {"currencies": [{"name": "シリア・ポンド", "code": "SYP"}], "currenciesNote": null},
  "sz": {"currencies": [{"name": "リランゲニ", "code": "SZL"}, {"name": "南アフリカ・ランド", "code": "ZAR"}], "currenciesNote": null},
  "td": {"currencies": [{"name": "中央アフリカCFAフラン", "code": "XAF"}], "currenciesNote": null},
  "tf": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": "フランスの行政・会計上の通貨。一般居住地での流通とは区別する。"},
  "tg": {"currencies": [{"name": "西アフリカCFAフラン", "code": "XOF"}], "currenciesNote": null},
  "th": {"currencies": [{"name": "バーツ", "code": "THB"}], "currenciesNote": null},
  "tj": {"currencies": [{"name": "ソモニ", "code": "TJS"}], "currenciesNote": null},
  "tl": {"currencies": [{"name": "米ドル", "code": "USD"}], "currenciesNote": null},
  "tm": {"currencies": [{"name": "トルクメニスタン・マナト", "code": "TMT"}], "currenciesNote": null},
  "tn": {"currencies": [{"name": "チュニジア・ディナール", "code": "TND"}], "currenciesNote": null},
  "to": {"currencies": [{"name": "パアンガ", "code": "TOP"}], "currenciesNote": null},
  "tr": {"currencies": [{"name": "トルコ・リラ", "code": "TRY"}], "currenciesNote": null},
  "tt": {"currencies": [{"name": "トリニダード・トバゴ・ドル", "code": "TTD"}], "currenciesNote": null},
  "tv": {"currencies": [{"name": "オーストラリア・ドル", "code": "AUD"}], "currenciesNote": null},
  "tw": {"currencies": [{"name": "ニュー台湾ドル", "code": "TWD"}], "currenciesNote": null},
  "tz": {"currencies": [{"name": "タンザニア・シリング", "code": "TZS"}], "currenciesNote": null},
  "ua": {"currencies": [{"name": "フリヴニャ", "code": "UAH"}], "currenciesNote": null},
  "ug": {"currencies": [{"name": "ウガンダ・シリング", "code": "UGX"}], "currenciesNote": null},
  "us": {"currencies": [{"name": "米ドル", "code": "USD"}], "currenciesNote": null},
  "uy": {"currencies": [{"name": "ウルグアイ・ペソ", "code": "UYU"}], "currenciesNote": null},
  "uz": {"currencies": [{"name": "スム", "code": "UZS"}], "currenciesNote": null},
  "va": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "vc": {"currencies": [{"name": "東カリブ・ドル", "code": "XCD"}], "currenciesNote": null},
  "ve": {"currencies": [{"name": "ボリバル", "code": "VES"}], "currenciesNote": null},
  "vn": {"currencies": [{"name": "ドン", "code": "VND"}], "currenciesNote": null},
  "vu": {"currencies": [{"name": "バツ", "code": "VUV"}], "currenciesNote": null},
  "ws": {"currencies": [{"name": "タラ", "code": "WST"}], "currenciesNote": null},
  "xk": {"currencies": [{"name": "ユーロ", "code": "EUR"}], "currenciesNote": null},
  "ye": {"currencies": [{"name": "イエメン・リアル", "code": "YER"}], "currenciesNote": null},
  "za": {"currencies": [{"name": "ランド", "code": "ZAR"}], "currenciesNote": null},
  "zm": {"currencies": [{"name": "ザンビア・クワチャ", "code": "ZMW"}], "currenciesNote": null},
  "zw": {"currencies": [{"name": "ジンバブエ・ゴールド", "code": "ZWG"}], "currenciesNote": null},
};

function expectedText(exp) {
  const valid = (exp.currencies || []).filter((c) => c && c.name && c.name.trim());
  if (!valid.length) return null;
  return valid.map((c) => (c.code ? `${c.name}（${c.code}）` : c.name)).join("、");
}
function expectedNote(exp) {
  return (typeof exp.currenciesNote === "string" && exp.currenciesNote.trim()) ? exp.currenciesNote.trim() : null;
}

// spec指定の代表14件(320/820/1280pxでも確認)
const REPRESENTATIVE_14 = ["bt", "na", "sz", "ls", "ps", "lr", "curacao", "hawaii", "cyn", "sol", "antarctica", "kas", "jp", "fo"];

function checkCurrencyCard(prefix, id, result, exp) {
  const text = expectedText(exp);
  const note = expectedNote(exp);
  if (text === null) {
    check(`${prefix}[${id}]: 通貨カードが存在しない(非掲載)`, result.found === false);
    return;
  }
  check(`${prefix}[${id}]: 通貨カードが存在する`, result.found === true);
  if (!result.found) return;
  check(`${prefix}[${id}]: 値のテキストが独立期待値と一致`, result.valueText === text);
  check(`${prefix}[${id}]: 「通貨」ラベルのカードが重複していない`, result.dupCount === 1);
  if (note !== null) {
    check(`${prefix}[${id}]: 補足(currenciesNote)が表示される`, result.subTexts.includes(note));
  } else {
    check(`${prefix}[${id}]: 補足が無い(currenciesNote未設定)`, result.subTexts.length === 0 || !result.subTexts.some((t) => t && t.trim()));
  }
}

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const BASE = `http://127.0.0.1:${server.address().port}/`;

  const allIds = Object.keys(CURRENCY_EXPECTATIONS);
  check("前提確認: 期待値データが216件", allIds.length === 216);
  check("前提確認: spec指定の代表確認対象が14件", REPRESENTATIVE_14.length === 14);
  const hasCardCount = allIds.filter((id) => expectedText(CURRENCY_EXPECTATIONS[id]) !== null).length;
  check("前提確認: 通貨カードを持つ件数が213件(非掲載3件: antarctica/kas/sol)", hasCardCount === 213);

  // ---------- テスト1: 全216件を390pxで開き、通貨カードの有無・ラベル・
  // 値・補足・重複なしを独立期待値と照合する。横溢れ・画像読み込み失敗・
  // console/pageerrorも確認する ----------
  {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1800 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    let overflowTotal = 0;
    let imageFailTotal = 0;
    for (const id of allIds) {
      const exp = CURRENCY_EXPECTATIONS[id];
      await openDetail(page, id);
      const result = await readCurrencySection(page);
      checkCurrencyCard("テスト1・390px", id, result, exp);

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

  // ---------- テスト2: 代表14件を320/820/1280pxでも確認(長文の折り返し・
  // 見切れ、横溢れ、画像、console/pageerrorを確認) ----------
  for (const width of [320, 820, 1280]) {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width, height: 1400 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    for (const id of REPRESENTATIVE_14) {
      const exp = CURRENCY_EXPECTATIONS[id];
      await openDetail(page, id);
      const result = await readCurrencySection(page);
      checkCurrencyCard(`テスト2・${width}px`, id, result, exp);
      const overflow = await scanOverflow(page);
      check(`テスト2・${width}px[${id}]: 横オーバーフローが発生していない`, overflow.length === 0);
      const imgOk = await imageLoadOk(page);
      check(`テスト2・${width}px[${id}]: 国旗/地域旗画像の読み込みに失敗していない`, imgOk);
    }
    check(`テスト2・${width}px: コンソール/ページエラーが発生していない`, consoleErrors.length === 0);
    await page.close();
  }

  // ---------- テスト3: 画面遷移時に通貨カード・補足の残留が無いこと ----------
  // 通貨カード+補足あり(bt)→非掲載(antarctica)→通貨カードのみ補足なし(na)→
  // 非掲載(sol)→通貨カード+補足あり(fo)の順に開き、各段階で正しい表示へ
  // 切り替わることを確認する
  {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1800 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    await openDetail(page, "bt");
    let result = await readCurrencySection(page);
    check("テスト3: btの通貨カード+補足が前提どおり表示されている(前提確認)", result.found === true && result.subTexts.includes(expectedNote(CURRENCY_EXPECTATIONS.bt)));

    await openDetail(page, "antarctica");
    result = await readCurrencySection(page);
    check("テスト3: btの直後にantarcticaを開くと通貨カード自体が存在しない(btの値・補足が残留していない)", result.found === false);

    await openDetail(page, "na");
    result = await readCurrencySection(page);
    check("テスト3: antarcticaの直後にnaを開くと通貨カードのみ表示され補足は無い(非掲載状態が残留していない)",
      result.found === true && result.valueText === expectedText(CURRENCY_EXPECTATIONS.na) && (result.subTexts.length === 0 || !result.subTexts.some((t) => t && t.trim())));

    await openDetail(page, "sol");
    result = await readCurrencySection(page);
    check("テスト3: naの直後にsolを開くと通貨カード自体が存在しない(naの値が残留していない)", result.found === false);

    await openDetail(page, "fo");
    result = await readCurrencySection(page);
    check("テスト3: solの直後にfoを開くと通貨カード+補足が正しく表示される(非掲載状態が残留していない)",
      result.found === true && result.valueText === expectedText(CURRENCY_EXPECTATIONS.fo) && result.subTexts.includes(expectedNote(CURRENCY_EXPECTATIONS.fo)));

    check("テスト3: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();
