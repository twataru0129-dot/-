// ==========================================================
// 世界図鑑・全216件 総合品質点検 修正第7弾(特別編の政治的地位・中立的表現)。
//
// data_patch.json(regionsドキュメント8操作: eh history/historyTimeline、
// cyn statusChip/politicalStatus/sovereigntyClaims、sol sovereigntyClaims、
// tf politicalStatus。metadataドキュメント19操作: 上記4地域+hawaii/guam/
// kas/gl/hk/mo/fo/curacao/nu/ck/gs/fkの計16地域のpoliticalStatusNote等)が、
// js/encyclopedia-regions.js(ENCYCLOPEDIA_REGION_DETAILS)上の実データと
// 独立期待値(region_expectations.json、本ラウンド実装前に固定した全18
// 地域分をそのまま埋め込み)に一致することを、実際の詳細画面DOMで検証する。
//
// renderStatusChip/renderPoliticalStatus/renderHistory/renderRegionExtra
// (js/encyclopedia.js L677-768)は4種UI(governance/disputed/research/
// geography)の全てで共通に呼ばれる関数で、regionDetailの各フィールドの
// 有無だけで表示/非表示を切り替える。本テストはこの実際の切り替え結果を
// 検証し、期待値をレンダラーから再生成することはしない。
//
// 実行方法: node tests/playwright_encyclopedia_audit_fix07_region_status.test.js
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
const csvRows = []; // id, width, item, result, measured, reason
function check(name, cond, csv) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name); }
  if (csv) csvRows.push([csv.id, csv.width, csv.item, cond ? "PASS" : "FAIL", csv.measured === false ? "未実測" : "実測", cond ? "" : (csv.reason || name)]);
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
  await page.waitForTimeout(60);
}

async function newPage(browser, consoleErrors, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 1800 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

function isVisibleInPage(el) {
  if (!el) return false;
  const cs = getComputedStyle(el);
  if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

// 地域詳細画面の実DOM状態を一括で読み取る
async function readRegionDetail(page) {
  return page.evaluate(() => {
    function isVisible(el) {
      if (!el) return false;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }
    const statusChipEl = document.getElementById("ency-detail-status-chip");
    const politicalSection = document.getElementById("ency-detail-political");
    const politicalTextEl = document.getElementById("ency-detail-political-text");
    const intlWrap = document.getElementById("ency-detail-international");
    const intlTextEl = document.getElementById("ency-detail-international-text");
    const historySection = document.getElementById("ency-detail-history");
    const historyTextEl = document.getElementById("ency-detail-history-text");
    const timelineEl = document.getElementById("ency-detail-history-timeline");
    const sovWrap = document.getElementById("ency-detail-sovereignty");
    const sovList = document.getElementById("ency-detail-sovereignty-list");
    const capitalLabelEl = document.getElementById("ency-detail-capital-label");
    const capitalValueEl = document.getElementById("ency-detail-capital-value");
    const extraSection = document.getElementById("ency-detail-regionextra");
    const extraTitleEl = document.getElementById("ency-detail-regionextra-title");
    const extraTextEl = document.getElementById("ency-detail-regionextra-text");
    const flagImg = document.getElementById("ency-detail-flag");

    const timeline = Array.from(timelineEl ? timelineEl.querySelectorAll("li") : []).map((li) => {
      const yearEl = li.querySelector(".ency-detail-history-timeline-year");
      const year = yearEl ? yearEl.textContent : "";
      const full = li.textContent || "";
      return { year, text: full.slice(year.length) };
    });
    const sovClaims = Array.from(sovList ? sovList.querySelectorAll("li") : []).map((li) => {
      const partyEl = li.querySelector(".ency-detail-sovereignty-party");
      const partyRaw = partyEl ? partyEl.textContent : "";
      const party = partyRaw.replace(/：$/, "");
      const full = li.textContent || "";
      return { party, text: full.slice(partyRaw.length) };
    });

    return {
      statusChipText: statusChipEl ? statusChipEl.textContent : null,
      statusChipHidden: statusChipEl ? statusChipEl.classList.contains("hidden") : null,
      politicalSectionHidden: politicalSection ? politicalSection.classList.contains("hidden") : null,
      politicalText: politicalTextEl ? politicalTextEl.textContent : null,
      intlWrapHidden: intlWrap ? intlWrap.classList.contains("hidden") : null,
      intlText: intlTextEl ? intlTextEl.textContent : null,
      historySectionHidden: historySection ? historySection.classList.contains("hidden") : null,
      historyText: historyTextEl ? historyTextEl.textContent : null,
      timelineHidden: timelineEl ? timelineEl.classList.contains("hidden") : null,
      timeline,
      sovWrapHidden: sovWrap ? sovWrap.classList.contains("hidden") : null,
      sovClaims,
      capitalLabel: capitalLabelEl ? capitalLabelEl.textContent : null,
      capitalValue: capitalValueEl ? capitalValueEl.textContent : null,
      extraSectionHidden: extraSection ? extraSection.classList.contains("hidden") : null,
      extraTitle: extraTitleEl ? extraTitleEl.textContent : null,
      extraText: extraTextEl ? extraTextEl.textContent : null,
      flagSrc: flagImg ? flagImg.src : null,
      flagComplete: flagImg ? (flagImg.complete && flagImg.naturalWidth > 0) : false,
      statusChipVisible: isVisible(statusChipEl),
      politicalSectionVisible: isVisible(politicalSection),
      historySectionVisible: isVisible(historySection),
      extraSectionVisible: isVisible(extraSection),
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

// 独立期待値(region_expectations.json、本ラウンド実装前に固定した全18地域分)。
const REGION_EXPECTATIONS = {
  "gl": {
    "uiType": "governance",
    "statusChip": "デンマーク王国の自治地域",
    "flagHeading": "地域旗の意味",
    "flagAlt": "グリーンランドの地域旗",
    "administrativeCenter": {
      "label": "行政中心地",
      "name": "ヌーク"
    },
    "politicalStatus": "デンマーク王国の自治地域。独自の議会と政府があり、移管された分野を自治政府が担う。外交・防衛などには王国としての枠組みがある。",
    "history": "1979年に自治制度が始まり、2009年の自治法で権限が拡大した。同法は住民が独立を選択した場合の手続も定める。",
    "historyTimeline": [
      {
        "year": "1979",
        "text": "自治制度が始まる"
      },
      {
        "year": "2009",
        "text": "自治法により権限が拡大。住民が独立を選択した場合の手続も規定"
      }
    ]
  },
  "hk": {
    "uiType": "governance",
    "statusChip": "中華人民共和国の特別行政区",
    "flagHeading": "区旗の意味",
    "flagAlt": "香港の区旗",
    "administrativeCenter": {
      "label": "行政中心",
      "name": "香港（行政機関は中環・添馬など）"
    },
    "politicalStatus": "中華人民共和国の特別行政区。基本法に基づき、外交・防衛などを除く分野で高度な自治を行う制度が設けられている。",
    "history": "英国の統治を経て、1997年7月1日に中国へ返還された。基本法により特別行政区が発足した。",
    "historyTimeline": [
      {
        "year": "1997",
        "text": "7月1日に中国へ返還。基本法により特別行政区が発足"
      }
    ]
  },
  "mo": {
    "uiType": "governance",
    "statusChip": "中華人民共和国の特別行政区",
    "flagHeading": "区旗の意味",
    "flagAlt": "マカオの区旗",
    "administrativeCenter": {
      "label": "行政中心",
      "name": "マカオ（半島部に行政機関）"
    },
    "politicalStatus": "中華人民共和国の特別行政区。基本法により高度な自治を行う制度が設けられ、行政・立法・司法を担う。外交と防衛は中央政府が担当し、中国本土とは異なる通貨も用いる。",
    "history": "16世紀からポルトガル人の活動拠点となり、長くポルトガルの統治下にあった。1999年12月20日に中国へ返還され、特別行政区となった。",
    "historyTimeline": [
      {
        "year": "1999",
        "text": "12月20日に中国へ返還。特別行政区となる"
      }
    ]
  },
  "fo": {
    "uiType": "governance",
    "statusChip": "デンマーク王国の自治地域",
    "flagHeading": "地域旗の意味",
    "flagAlt": "フェロー諸島の地域旗",
    "administrativeCenter": {
      "label": "行政中心地",
      "name": "トースハウン"
    },
    "politicalStatus": "デンマーク王国の自治地域。独自の議会・政府を持ち、移管された分野を担う。EUには加盟していない。",
    "history": "北欧系の人々が定住した歴史を持ち、1948年の自治法で自治制度が確立した。",
    "historyTimeline": [
      {
        "year": "1948",
        "text": "自治法により自治制度が確立"
      }
    ]
  },
  "hawaii": {
    "uiType": "governance",
    "statusChip": "アメリカ合衆国の州",
    "flagHeading": "州旗の意味",
    "flagAlt": "ハワイの州旗",
    "administrativeCenter": {
      "label": "州都",
      "name": "ホノルル"
    },
    "politicalStatus": "アメリカ合衆国の州。連邦の一部として州政府・州議会を持つ。",
    "history": "ハワイ王国が成立した後、1893年の王政転覆、1898年の米国による併合を経て、1959年に50番目の州となった。",
    "historyTimeline": [
      {
        "year": "1893",
        "text": "ハワイ王国の王政が転覆"
      },
      {
        "year": "1898",
        "text": "米国がハワイを併合"
      },
      {
        "year": "1959",
        "text": "50番目の州となる"
      }
    ]
  },
  "guam": {
    "uiType": "governance",
    "statusChip": "アメリカ合衆国の未編入領域（準州）",
    "flagHeading": "地域旗の意味",
    "flagAlt": "グアムの地域旗",
    "administrativeCenter": {
      "label": "行政中心地",
      "name": "ハガニア"
    },
    "politicalStatus": "米国の未編入領域で、自治政府を持つ準州。国連の非自治地域リストにも掲載されている。",
    "history": "スペインの統治を経て1898年に米国の統治下となった。第二次世界大戦中は日本が占領し、1950年の基本法（Organic Act）で自治制度の枠組みが整った。",
    "historyTimeline": [
      {
        "year": "1898",
        "text": "米国の統治下となる"
      },
      {
        "year": "1950",
        "text": "基本法（Organic Act）により自治制度の枠組みが整う"
      }
    ]
  },
  "curacao": {
    "uiType": "governance",
    "statusChip": "オランダ王国を構成する国",
    "flagHeading": "国旗の意味",
    "flagAlt": "キュラソーの国旗",
    "administrativeCenter": {
      "label": "首都（構成国）",
      "name": "ウィレムスタット"
    },
    "politicalStatus": "オランダ王国を構成する4か国の一つ。自治を行う政府を持つが、独立した主権国家として王国から分離しているわけではない。",
    "history": "オランダの植民地支配と奴隷制の歴史を経て、オランダ領アンティルの一部となった。2010年10月10日の同組織の解体により現在の構成国となった。",
    "historyTimeline": [
      {
        "year": "2010",
        "text": "10月10日、オランダ領アンティルの解体により現在の構成国となる"
      }
    ]
  },
  "nc": {
    "uiType": "governance",
    "statusChip": "フランスの特別な地位を持つ地域",
    "flagHeading": "地域旗の意味（カナク人民旗）",
    "flagAlt": "ニューカレドニアで用いられるカナク人民旗（FLNKS旗）",
    "administrativeCenter": {
      "label": "行政中心地",
      "name": "ヌメア"
    },
    "politicalStatus": "フランスの特別な地位を持つ地域。独自の議会・政府があり、1998年のヌメア協定と1999年の組織法に基づく制度を持つ。国連の非自治地域リストに掲載され、将来の制度について政治的な協議が続く。",
    "history": "1853年にフランスが領有を宣言。1998年のヌメア協定以降、権限移管や将来の地位をめぐる議論が続く。2025年のブージヴァル合意と2026年1月のエリゼ＝ウディノ補完合意を受けた憲法改正案は、2月24日に上院で可決されたが4月2日に国民議会で否決された。制度の成立・施行とは区別する。2026年12月16日の上院公開ページでは、引き続き審議中とされている。",
    "historyTimeline": [
      {
        "year": "1853",
        "text": "フランスが領有を宣言"
      },
      {
        "year": "1998",
        "text": "ヌメア協定を締結"
      },
      {
        "year": "1999",
        "text": "組織法を制定"
      },
      {
        "year": "2025",
        "text": "ブージヴァル合意"
      },
      {
        "year": "2026",
        "text": "1月の補完合意を受けた憲法改正案が2月24日に上院で可決、4月2日に国民議会で否決（成立・施行はしていない）"
      }
    ]
  },
  "fk": {
    "uiType": "disputed",
    "statusChip": "英国の海外領土（主権は係争中）",
    "flagHeading": "地域旗の意味",
    "flagAlt": "フォークランド諸島の地域旗",
    "administrativeCenter": {
      "label": "行政中心地",
      "name": "スタンリー"
    },
    "politicalStatus": "英国が海外領土として統治し、自治政府を持つ。英国政府は主権と住民の自決権を主張する。一方、アルゼンチンはマルビナス諸島と呼び、自国の領土として主権を主張する。国連は非自治地域に掲載し、両国間の主権問題は未解決である。",
    "history": "英国とアルゼンチンなどの歴史的な主張があり、1833年以降は英国の統治が続く（1982年の紛争期を除く）。1982年に武力紛争が起きた後も、主権問題は解決していない。",
    "historyTimeline": [
      {
        "year": "1833",
        "text": "以降、英国の統治が続く（1982年の紛争期を除く）"
      },
      {
        "year": "1982",
        "text": "武力紛争が発生。主権問題は未解決のまま"
      }
    ],
    "sovereigntyClaims": [
      {
        "party": "英国",
        "text": "主権と住民の自決権を主張"
      },
      {
        "party": "アルゼンチン",
        "text": "マルビナス諸島と呼び、自国の領土として主権を主張"
      }
    ]
  },
  "tf": {
    "uiType": "research",
    "statusChip": "フランスの海外領域",
    "flagHeading": "領域旗の意味",
    "flagAlt": "フランス領南方・南極地域の領域旗",
    "administrativeCenter": {
      "label": "行政本部（地域外）",
      "name": "レユニオン島サンピエール"
    },
    "politicalStatus": "フランスが管理する海外領域。アデリーランドには南極条約第4条の枠組みが適用される。散在諸島の一部では、マダガスカルやモーリシャスとの主権問題が残る。南極条約は領有権の主張を承認するものではない。",
    "history": "1955年に領域として設置され、現在はクロゼ、ケルゲレン、サンポール・アムステルダム、散在諸島、アデリーランドの5地区を管理する。散在諸島は2007年に加わった。行政本部は2000年からレユニオン島のサンピエールに置かれている。",
    "historyTimeline": [
      {
        "year": "1955",
        "text": "領域として設置"
      },
      {
        "year": "2000",
        "text": "行政本部をレユニオン島サンピエールに設置"
      },
      {
        "year": "2007",
        "text": "散在諸島が管理下に加わる"
      }
    ],
    "extraSection": {
      "heading": "自然環境・科学研究",
      "text": "クロゼ、ケルゲレン、サンポール・アムステルダム、散在諸島、アデリーランドの5地区からなり、亜南極の島には海鳥や海生哺乳類が多く生息する。科学調査と自然環境の保護を目的として、研究者や技術者が交代で基地に滞在する。"
    }
  },
  "gs": {
    "uiType": "research",
    "statusChip": "英国の海外領土（主権はアルゼンチンも主張）",
    "flagHeading": "海外領土旗の意味",
    "flagAlt": "サウスジョージア・サウスサンドウィッチ諸島の海外領土旗",
    "administrativeCenter": {
      "label": "現地行政拠点",
      "name": "キング・エドワード・ポイント"
    },
    "politicalStatus": "英国が海外領土として統治し、主権を有するとしている。一方、アルゼンチンも主権を主張している。現在の統治と双方の主張は区別する。",
    "history": "英国の統治を経て1985年にフォークランド諸島属領から分離し、別個の海外領土となった。かつて捕鯨が行われ、現在は自然保護や調査が重視される。",
    "historyTimeline": [
      {
        "year": "1985",
        "text": "フォークランド諸島属領から分離し、別個の海外領土となる"
      }
    ],
    "sovereigntyClaims": [
      {
        "party": "英国",
        "text": "海外領土として統治し、主権を有すると主張"
      },
      {
        "party": "アルゼンチン",
        "text": "主権を主張"
      }
    ],
    "extraSection": {
      "heading": "自然環境・科学研究",
      "text": "2022年に陸地全域が自然保護区に指定され、外来種の除去などの取り組みにより在来の野生生物の回復が進んでいる。ペンギンやアザラシ、海鳥などが生息し、サウスサンドウィッチ諸島は11の火山島からなる。"
    }
  },
  "nu": {
    "uiType": "governance",
    "statusChip": "ニュージーランドとの自由連合による自治国",
    "flagHeading": "国旗の意味",
    "flagAlt": "ニウエの国旗",
    "administrativeCenter": {
      "label": "首都",
      "name": "アロフィ"
    },
    "politicalStatus": "ニュージーランドとの自由連合による自治国。独自の政府を持ち、外交関係を築いている。日本は2015年5月15日に国家承認し、同年8月に外交関係を開設した。国連には加盟していない。アプリのその他の地域という区分は国家承認を否定するものではない。",
    "history": "英国の保護領、ニュージーランドの属領を経て、1974年に憲法に基づく自治と自由連合へ移行した。",
    "historyTimeline": [
      {
        "year": "1900",
        "text": "英国の保護領となる"
      },
      {
        "year": "1974",
        "text": "憲法に基づく自治と自由連合へ移行"
      },
      {
        "year": "2015",
        "text": "5月15日に日本が国家承認、8月に外交関係を開設"
      }
    ]
  },
  "ck": {
    "uiType": "governance",
    "statusChip": "ニュージーランドとの自由連合による自治国",
    "flagHeading": "国旗の意味",
    "flagAlt": "クック諸島の国旗",
    "administrativeCenter": {
      "label": "首都",
      "name": "アバルア"
    },
    "politicalStatus": "ニュージーランドとの自由連合による自治国。国際法上の主体として独自の外交関係を結ぶ。日本は2011年3月25日に国家承認。",
    "history": "1901年にニュージーランドの属領となり、1965年に憲法に基づく自治と自由連合へ移行した。",
    "historyTimeline": [
      {
        "year": "1901",
        "text": "ニュージーランドの属領となる"
      },
      {
        "year": "1965",
        "text": "憲法に基づく自治と自由連合へ移行"
      },
      {
        "year": "2011",
        "text": "3月25日に日本が国家承認"
      }
    ]
  },
  "eh": {
    "uiType": "disputed",
    "statusChip": "国連の非自治地域（モロッコが大部分を統治）",
    "flagHeading": "SADR（サハラ・アラブ民主共和国）の旗の意味",
    "flagAlt": "ポリサリオ戦線が宣言したサハラ・アラブ民主共和国（SADR）が使用する旗",
    "administrativeCenter": {
      "label": "主な都市",
      "name": "ラユーン（モロッコ統治下）"
    },
    "politicalStatus": "国連の非自治地域。モロッコが大部分を統治し主権を主張する一方、ポリサリオ戦線は独立を求め、サハラ・アラブ民主共和国を宣言している。最終的な政治的地位は未解決。",
    "history": "スペインの統治を経て1975〜1976年に撤退が進み、1976年にサハラ・アラブ民主共和国の樹立が宣言された。1991年に国連住民投票ミッション（MINURSO）が設置されたが、住民投票は実現しなかった。2026年10月31日に任期が満了し、11月1日には撤収に向けた動きが始まった。最終的な政治的地位は未解決である。",
    "historyTimeline": [
      {
        "year": "1976",
        "text": "スペインの撤退が進み、サハラ・アラブ民主共和国の樹立が宣言される"
      },
      {
        "year": "1991",
        "text": "国連住民投票ミッション（MINURSO）が設置"
      },
      {
        "year": "2026",
        "text": "10月31日に任期が満了、11月1日には撤収に向けた動きが始まる"
      }
    ],
    "sovereigntyClaims": [
      {
        "party": "モロッコ",
        "text": "大部分を統治し、主権を主張"
      },
      {
        "party": "ポリサリオ戦線",
        "text": "独立を求め、サハラ・アラブ民主共和国の樹立を宣言"
      }
    ]
  },
  "antarctica": {
    "uiType": "geography",
    "statusChip": "南極条約の枠組みで管理される大陸",
    "politicalStatus": "独立国ではない。南極条約は平和的利用と科学調査の自由を重視し、第4条は既存の領有権主張の立場を保全しつつ、新たな主張や拡大を認めない。",
    "history": "1957〜1958年の国際地球観測年を背景に1959年に南極条約が署名され、1961年に発効した。1991年には環境保護議定書が採択された。",
    "historyTimeline": [
      {
        "year": "1959",
        "text": "南極条約に署名"
      },
      {
        "year": "1961",
        "text": "条約が発効"
      },
      {
        "year": "1991",
        "text": "環境保護議定書が採択"
      }
    ],
    "extraSection": {
      "heading": "自然環境・科学研究",
      "text": "南極氷床には地球の淡水の大きな割合が蓄えられており、周辺の海にはペンギンやアザラシなどが生息する。各国の観測基地で科学調査が行われ、南極条約は平和的利用と科学的調査の自由を重視している。"
    }
  },
  "cyn": {
    "uiType": "disputed",
    "statusChip": "独立を宣言した地域（トルコが国家承認）",
    "administrativeCenter": {
      "label": "北部の行政中心",
      "name": "北ニコシア（レフコシャ）"
    },
    "politicalStatus": "1983年に北部の統治主体が独立を宣言し、トルコが国家として承認している。国連安保理は決議541・550で、キプロス共和国以外のキプロス国家を承認しないよう各国に要請している。",
    "history": "1974年の紛争以降、島の北部と南部は国連が管理する緩衝地帯で隔てられている。1983年に北部が独立を宣言したが、政治的解決は未達成。",
    "historyTimeline": [
      {
        "year": "1974",
        "text": "紛争以降、島の北部と南部が国連管理の緩衝地帯で隔てられる"
      },
      {
        "year": "1983",
        "text": "北部が独立を宣言"
      }
    ],
    "sovereigntyClaims": [
      {
        "party": "北キプロス（トルコが国家承認）",
        "text": "1983年に独立を宣言し、独自の統治を行う"
      },
      {
        "party": "国連安全保障理事会",
        "text": "独立宣言を法的に無効とし、キプロス共和国以外のキプロス国家を承認しないよう各国に要請（決議541・550）"
      }
    ]
  },
  "sol": {
    "uiType": "disputed",
    "statusChip": "独立を宣言した地域（国際的な承認は限定的）",
    "administrativeCenter": {
      "label": "行政中心",
      "name": "ハルゲイサ"
    },
    "politicalStatus": "1991年に独立を宣言し、独自の政府などを運営している。2025年12月26日にイスラエルが独立国家として承認したが、ソマリア政府は反対し、アフリカ連合もソマリアの統一と領土保全を支持している。国際的な地位をめぐる立場は分かれる。",
    "history": "かつて英国の保護領だった地域が1960年に旧イタリア統治地域と統合し、ソマリアとなった。1991年にソマリランド側が独立を宣言した。",
    "historyTimeline": [
      {
        "year": "1960",
        "text": "旧英国保護領が旧イタリア統治地域と統合しソマリアとなる"
      },
      {
        "year": "1991",
        "text": "ソマリランド側が独立を宣言"
      },
      {
        "year": "2025",
        "text": "12月26日にイスラエルが独立国家として承認"
      }
    ],
    "sovereigntyClaims": [
      {
        "party": "ソマリランド（イスラエルが国家承認）",
        "text": "1991年に独立を宣言し、独自の政府を運営"
      },
      {
        "party": "ソマリア政府・アフリカ連合",
        "text": "ソマリア政府は独立に反対。アフリカ連合もソマリアの統一と領土保全を支持"
      }
    ]
  },
  "kas": {
    "uiType": "geography",
    "statusChip": "インド・パキスタン間の係争地（氷河本体はインド側が実効支配）",
    "politicalStatus": "独立国や自治領ではない。カシミールをめぐるインド・パキスタン間の係争に関連し、氷河本体はインド側が実効支配している。実効支配と法的な領有権の確定は異なる。",
    "history": "1947年の英領インド分離独立以降のカシミール問題と関連し、1980年代以降この高山地域をめぐる対立が続いてきた。",
    "historyTimeline": [
      {
        "year": "1947",
        "text": "英領インドの分離独立に伴いカシミール問題が生じる"
      },
      {
        "year": "1980年代",
        "text": "以降、この高山地域をめぐる対立が続く"
      }
    ],
    "extraSection": {
      "heading": "自然環境・科学研究",
      "text": "氷河は標高の高い厳しい自然環境にあり、積雪が圧縮されて氷となり重力でゆっくりと流れる。氷河が運ぶ岩石や土砂はモレーンと呼ばれる筋状の地形をつくる。"
    }
  }
};

const WIDTHS = [
  { label: "320px", width: 320, height: 1100 },
  { label: "390px", width: 390, height: 1900 },
  { label: "820px", width: 820, height: 1300 },
  { label: "1280px", width: 1280, height: 1000 },
];

const REGION_IDS = Object.keys(REGION_EXPECTATIONS);

function expectedCapitalLabel(id, exp) {
  if (exp.administrativeCenter) return exp.administrativeCenter.label;
  if (id === "antarctica") return "区分";
  if (id === "kas") return "区分";
  return null; // 期待値不明(本テストの対象外)
}
function expectedCapitalValue(id, exp) {
  if (exp.administrativeCenter) return exp.administrativeCenter.name;
  if (id === "antarctica") return "大陸";
  if (id === "kas") return "領有権をめぐる係争地";
  return null;
}

(async () => {
  const server = await startServer();
  const BASE = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();

  // ---------- テスト1: 全18地域 × 4画面幅(72ケース) ----------
  let measured1 = 0;
  for (const vp of WIDTHS) {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width: vp.width, height: vp.height });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    for (const id of REGION_IDS) {
      const exp = REGION_EXPECTATIONS[id];
      await openDetail(page, id);
      const d = await readRegionDetail(page);
      measured1 += 1;

      // 地位チップ
      check(`テスト1[${vp.label}] ${id}: statusChip一致`, d.statusChipText === exp.statusChip && d.statusChipHidden === false && d.statusChipVisible === true,
        { id, width: vp.label, item: "statusChip", measured: true });

      // 政治的地位
      check(`テスト1[${vp.label}] ${id}: politicalStatus一致・セクション表示`, d.politicalText === exp.politicalStatus && d.politicalSectionHidden === false && d.politicalSectionVisible === true,
        { id, width: vp.label, item: "politicalStatus", measured: true });

      // 国際的地位補足(全18地域でinternationalStatus未設定のため非表示を確認)
      check(`テスト1[${vp.label}] ${id}: internationalStatus欄は非表示(未設定)`, !exp.internationalStatus ? d.intlWrapHidden === true : d.intlText === exp.internationalStatus,
        { id, width: vp.label, item: "internationalStatus", measured: true });

      // 歴史本文
      check(`テスト1[${vp.label}] ${id}: history一致・セクション表示`, d.historyText === exp.history && d.historySectionHidden === false && d.historySectionVisible === true,
        { id, width: vp.label, item: "history", measured: true });

      // 年表(件数・順序・年・本文)
      const expTimeline = Array.isArray(exp.historyTimeline) ? exp.historyTimeline : [];
      const timelineOk = expTimeline.length === d.timeline.length &&
        expTimeline.every((t, i) => d.timeline[i] && d.timeline[i].year === t.year && d.timeline[i].text === t.text);
      check(`テスト1[${vp.label}] ${id}: historyTimeline件数${expTimeline.length}件・内容一致`, timelineOk && (expTimeline.length > 0 ? d.timelineHidden === false : d.timelineHidden === true),
        { id, width: vp.label, item: "historyTimeline", measured: true });

      // 主権主張一覧(件数・順序・当事者・本文、無ければ0件・非表示)
      const expClaims = Array.isArray(exp.sovereigntyClaims) ? exp.sovereigntyClaims : [];
      const claimsOk = expClaims.length === d.sovClaims.length &&
        expClaims.every((c, i) => d.sovClaims[i] && d.sovClaims[i].party === c.party && d.sovClaims[i].text === c.text);
      check(`テスト1[${vp.label}] ${id}: sovereigntyClaims件数${expClaims.length}件・内容一致`, claimsOk && (expClaims.length > 0 ? d.sovWrapHidden === false : d.sovWrapHidden === true),
        { id, width: vp.label, item: "sovereigntyClaims", measured: true });

      // 行政中心/区分ピル(antarctica・kasは既存フォールバック文言を維持)
      const expLabel = expectedCapitalLabel(id, exp);
      const expValue = expectedCapitalValue(id, exp);
      check(`テスト1[${vp.label}] ${id}: 行政中心/区分ピルのラベル・値一致`, d.capitalLabel === expLabel && d.capitalValue === expValue,
        { id, width: vp.label, item: "administrativeCenter", measured: true });

      // 自然環境・科学研究等(extraSection、無ければ非表示)
      const expExtra = exp.extraSection;
      if (expExtra) {
        const expHeading = (typeof expExtra.heading === "string" && expExtra.heading.trim()) ? expExtra.heading.trim() : "自然環境・科学研究";
        check(`テスト1[${vp.label}] ${id}: extraSection一致・表示`, d.extraTitle === expHeading && d.extraText === expExtra.text && d.extraSectionHidden === false && d.extraSectionVisible === true,
          { id, width: vp.label, item: "extraSection", measured: true });
      } else {
        check(`テスト1[${vp.label}] ${id}: extraSectionは非表示(未設定)`, d.extraSectionHidden === true,
          { id, width: vp.label, item: "extraSection", measured: true });
      }

      // 国旗/非旗アイコン画像が実際に読み込まれている
      check(`テスト1[${vp.label}] ${id}: 旗/アイコン画像の読み込み`, d.flagComplete === true,
        { id, width: vp.label, item: "flagImage", measured: true });

      // 横溢れ・console/pageerror(特に変更4地域・320pxを重視するが全件確認)
      const overflow = await scanOverflow(page);
      check(`テスト1[${vp.label}] ${id}: 横溢れなし`, overflow.length === 0,
        { id, width: vp.label, item: "overflow", measured: true, reason: overflow.length ? JSON.stringify(overflow[0]) : "" });
    }
    check(`テスト1[${vp.label}]: コンソール/ページエラーなし`, consoleErrors.length === 0,
      { id: "-", width: vp.label, item: "consoleErrors", measured: true, reason: consoleErrors[0] || "" });
    await page.close();
  }

  // ---------- テスト2: 通常編代表3か国 × 4画面幅(12ケース) ----------
  for (const vp of WIDTHS) {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width: vp.width, height: vp.height });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    for (const id of ["jp", "ru", "cy"]) {
      await openDetail(page, id);
      const d = await readRegionDetail(page);
      check(`テスト2[${vp.label}] ${id}: 地域専用カード(statusChip)は表示されない`, d.statusChipHidden === true,
        { id, width: vp.label, item: "statusChip-absent", measured: true });
      check(`テスト2[${vp.label}] ${id}: 政治的地位セクションは表示されない`, d.politicalSectionHidden === true,
        { id, width: vp.label, item: "politicalSection-absent", measured: true });
      check(`テスト2[${vp.label}] ${id}: 歴史セクションは表示されない`, d.historySectionHidden === true,
        { id, width: vp.label, item: "historySection-absent", measured: true });
      check(`テスト2[${vp.label}] ${id}: extraSectionは表示されない`, d.extraSectionHidden === true,
        { id, width: vp.label, item: "extraSection-absent", measured: true });
      check(`テスト2[${vp.label}] ${id}: 首都ラベルは「首都」のまま(既存表示を維持)`, d.capitalLabel === "首都",
        { id, width: vp.label, item: "capitalLabel-unchanged", measured: true });
    }
    check(`テスト2[${vp.label}]: コンソール/ページエラーなし`, consoleErrors.length === 0,
      { id: "-", width: vp.label, item: "consoleErrors", measured: true });
    await page.close();
  }

  // ---------- テスト3: 画面遷移時の表示残留確認 ----------
  {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1900 });
    await page.goto(`${BASE}?puzzleDev=1`, { waitUntil: "load" });
    await page.click("#btn-mode-encyclopedia");
    await page.waitForSelector("#ency-grid .ency-card");

    // 経路1: disputed(cyn) -> governance(gl) -> research(tf) -> geography(kas) -> 通常編(jp)
    const path1 = ["cyn", "gl", "tf", "kas", "jp"];
    for (let i = 0; i < path1.length; i += 1) {
      const id = path1[i];
      await openDetail(page, id);
      const d = await readRegionDetail(page);
      const exp = REGION_EXPECTATIONS[id];
      if (exp) {
        check(`テスト3経路1[${i}] ${id}: statusChip残留なし`, d.statusChipText === exp.statusChip,
          { id, width: "390px(経路1)", item: "residue-statusChip", measured: true });
        const expClaims = Array.isArray(exp.sovereigntyClaims) ? exp.sovereigntyClaims : [];
        check(`テスト3経路1[${i}] ${id}: sovereigntyClaims件数残留なし(${expClaims.length}件)`, d.sovClaims.length === expClaims.length,
          { id, width: "390px(経路1)", item: "residue-sovereigntyClaims", measured: true });
      } else {
        check(`テスト3経路1[${i}] ${id}: 地域専用セクション残留なし(statusChip非表示)`, d.statusChipHidden === true && d.politicalSectionHidden === true && d.historySectionHidden === true,
          { id, width: "390px(経路1)", item: "residue-regular-country", measured: true });
      }
    }

    // 経路2: disputed(sol) -> disputed(eh) -> geography(antarctica) -> 通常編(cy)
    const path2 = ["sol", "eh", "antarctica", "cy"];
    for (let i = 0; i < path2.length; i += 1) {
      const id = path2[i];
      await openDetail(page, id);
      const d = await readRegionDetail(page);
      const exp = REGION_EXPECTATIONS[id];
      if (exp) {
        check(`テスト3経路2[${i}] ${id}: statusChip残留なし`, d.statusChipText === exp.statusChip,
          { id, width: "390px(経路2)", item: "residue-statusChip", measured: true });
        const expTimeline = Array.isArray(exp.historyTimeline) ? exp.historyTimeline : [];
        check(`テスト3経路2[${i}] ${id}: historyTimeline件数残留なし(${expTimeline.length}件)`, d.timeline.length === expTimeline.length,
          { id, width: "390px(経路2)", item: "residue-historyTimeline", measured: true });
      } else {
        check(`テスト3経路2[${i}] ${id}: 地域専用セクション残留なし(statusChip非表示)`, d.statusChipHidden === true && d.politicalSectionHidden === true && d.historySectionHidden === true,
          { id, width: "390px(経路2)", item: "residue-regular-country", measured: true });
      }
    }

    check("テスト3: コンソール/ページエラーなし", consoleErrors.length === 0,
      { id: "-", width: "390px(経路確認)", item: "consoleErrors", measured: true });
    await page.close();
  }

  // CSVを書き出す(実測/未実測、失敗理由を含む)
  const csvLines = ["id,width,item,result,measured,reason"];
  csvRows.forEach((r) => {
    csvLines.push(r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
  });
  fs.writeFileSync(path.join(__dirname, "..", "audit_fix07_region_status_cases.csv"), csvLines.join("\n") + "\n");

  console.log(`\n基本ケース(テスト1+2): ${WIDTHS.length * REGION_IDS.length + WIDTHS.length * 3}件 / assertion合計: ${pass + fail}件`);
  console.log(`合計: ${pass} 件成功 / ${fail} 件失敗`);
  server.close();
  await browser.close();
  process.exit(fail > 0 ? 1 : 0);
})();
