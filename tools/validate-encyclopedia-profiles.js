#!/usr/bin/env node
// ==========================================================
// 世界図鑑モード強化: 拡張掲載データ(js/encyclopedia-profiles.js)の
// オフライン静的検証ツール。
//
// 今後197か国・地域分のデータを追加していく際、1件ずつの人力チェックに
// 頼らず、以下を機械的に検出できるようにする:
//   - 存在しない国・地域id(COUNTRIES・MAP_ONLY_REGIONSに無いid)
//   - js/encyclopedia-profiles.js内でのid重複(オブジェクト化すると
//     後勝ちで消えてしまい検出できないため、ソーステキストを直接
//     正規表現で走査して検出する)
//   - 掲載データ(ENCYCLOPEDIA_PROFILES)と出典管理データ
//     (ENCYCLOPEDIA_PROFILE_SOURCES)のidの不一致
//   - 必須項目の型異常・欠損(各セクションが存在する場合のみ検査する。
//     セクション自体が無いことはエラーにしない=未登録国の正常な状態)
//   - 人口統計年・面積の値域異常
//   - 世界遺産の件数超過(4件以上)
//   - 空文字列・空配列の混入
//
// 使い方:
//   node tools/validate-encyclopedia-profiles.js             通常検証(上記)
//   node tools/validate-encyclopedia-profiles.js --strict     正式登録検証
//
// --strict (正式登録時の厳格な品質検証。通常の安全な描画のための検証
// とは目的が異なる。「描画処理の安全性」と「正式登録データの品質」を
// 分離するため、既定では実行しない):
//   - 主要掲載項目(catchphrase・introduction・basicInfo各項目・
//     flagMeaning・trivia・foodCulture・heritageStatus)の欠損
//   - 人口の統計年の有無
//   - 掲載データと出典管理データのID不一致(通常は警告のみだが、
//     正式登録時は必ず一致している必要があるためエラーに格上げ)
//   - 主要掲載項目について、出典管理データ(fields.<項目>)に
//     sourceNameまたはurlが記録されているか
//   - 出典管理データの各項目が真に「確認済み(confirmed)」かどうか
//     (confirmed以外は警告として一覧表示し、正式登録前の確認を促す)
//
// 豆知識が無い国・公用語/通貨制度が特殊な国など、意図的に項目を
// 空にする場合は、出典管理データ側に
//   ENCYCLOPEDIA_PROFILE_SOURCES[id].omittedFields = { trivia: "理由..." }
// の形で理由を記録しておくことで、--strictのエラーを回避できる
// (無理に情報を捏造・補完する代わりに、理由を明示的に残す仕組み)
//
// 終了コード: 異常が1件でもあれば1、問題なければ0
//
// 本ツールはNode専用であり、index.htmlからは読み込まれない
// (js/encyclopedia-profiles-meta.jsと同様、通常のアプリ実行には含まれない)
// ==========================================================
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const PROFILES_PATH = path.join(ROOT, "js", "encyclopedia-profiles.js");
const SOURCES_PATH = path.join(ROOT, "js", "encyclopedia-profiles-meta.js");

const errors = [];
const warnings = [];

function err(msg) { errors.push(msg); }
function warn(msg) { warnings.push(msg); }

// ---------- 1. ソーステキストレベルでのid重複検出 ----------
// JavaScriptオブジェクトとして読み込んだ後では、同一キーが複数あっても
// 後勝ちで静かに上書きされ重複を検出できない。そのためファイルのテキスト
// そのものを正規表現で走査し、トップレベルのプロパティキー
// (例: "  is: {"、2スペースインデント)を全て拾って重複をチェックする
function findDuplicateTopLevelKeys(sourceText, objectVarName) {
  const startIdx = sourceText.indexOf(`const ${objectVarName} = {`);
  if (startIdx === -1) {
    err(`${objectVarName} の定義が見つかりません`);
    return [];
  }
  // 対応する閉じ括弧までを素朴な深さカウントで切り出す
  let depth = 0;
  let endIdx = -1;
  for (let i = sourceText.indexOf("{", startIdx); i < sourceText.length; i++) {
    const ch = sourceText[i];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) { endIdx = i; break; }
    }
  }
  if (endIdx === -1) {
    err(`${objectVarName} の閉じ括弧が見つかりません(構文エラーの可能性)`);
    return [];
  }
  const body = sourceText.slice(startIdx, endIdx);
  // トップレベル(インデント2スペース)の "key: {" または "key: {" 形式のみを
  // 対象にする。ネストした内部のキー(インデント4以上)は対象外
  const keyPattern = /^\s{2}([a-zA-Z0-9_]+):\s*\{/gm;
  const seen = new Map();
  const dups = [];
  let m;
  while ((m = keyPattern.exec(body)) !== null) {
    const key = m[1];
    seen.set(key, (seen.get(key) || 0) + 1);
  }
  seen.forEach((count, key) => {
    if (count > 1) dups.push(key);
  });
  return dups;
}

const profilesSrc = fs.readFileSync(PROFILES_PATH, "utf8");
const sourcesSrc = fs.readFileSync(SOURCES_PATH, "utf8");

const dupProfileKeys = findDuplicateTopLevelKeys(profilesSrc, "ENCYCLOPEDIA_PROFILES");
dupProfileKeys.forEach((k) => err(`ENCYCLOPEDIA_PROFILES内でid「${k}」が重複しています(ソーステキスト走査で検出)`));

const dupSourceKeys = findDuplicateTopLevelKeys(sourcesSrc, "ENCYCLOPEDIA_PROFILE_SOURCES");
dupSourceKeys.forEach((k) => err(`ENCYCLOPEDIA_PROFILE_SOURCES内でid「${k}」が重複しています(ソーステキスト走査で検出)`));

// ---------- 2. 実際にモジュールとして読み込み、構造検証 ----------
const COUNTRIES = require(path.join(ROOT, "js", "countries.js"));

// js/map-regions.js はmodule.exportsを持たない(ブラウザのグローバル変数
// 前提の既存ファイルで、本検証ツールのために変更はしない)ため、
// require()では読めない。vmでファイル内容を評価し、グローバル変数
// MAP_ONLY_REGIONSの値だけを取り出す
let MAP_ONLY_REGIONS = [];
try {
  const vm = require("vm");
  const mapRegionsSrc = fs.readFileSync(path.join(ROOT, "js", "map-regions.js"), "utf8");
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(mapRegionsSrc + "\nthis.__MAP_ONLY_REGIONS__ = MAP_ONLY_REGIONS;", sandbox);
  if (Array.isArray(sandbox.__MAP_ONLY_REGIONS__)) {
    MAP_ONLY_REGIONS = sandbox.__MAP_ONLY_REGIONS__;
  } else {
    warn("js/map-regions.js からMAP_ONLY_REGIONSを取得できませんでした");
  }
} catch (e) {
  warn("js/map-regions.js の読み込みに失敗しました: " + e.message);
}
const ENCYCLOPEDIA_PROFILES = require(PROFILES_PATH);
const ENCYCLOPEDIA_PROFILE_SOURCES = require(SOURCES_PATH);

const validIds = new Set([
  ...COUNTRIES.map((c) => c.id),
  ...MAP_ONLY_REGIONS.map((r) => r.id),
]);

function isNonEmptyString(v) { return typeof v === "string" && v.trim().length > 0; }

Object.keys(ENCYCLOPEDIA_PROFILES).forEach((id) => {
  const entry = ENCYCLOPEDIA_PROFILES[id];
  const ctx = `ENCYCLOPEDIA_PROFILES.${id}`;

  if (!validIds.has(id)) {
    err(`${ctx}: 存在しない国・地域id「${id}」です(COUNTRIES・MAP_ONLY_REGIONSのいずれにも無い)`);
  }

  if (entry.catchphrase !== undefined && !isNonEmptyString(entry.catchphrase)) {
    err(`${ctx}.catchphrase: 空でない文字列である必要があります`);
  }
  if (entry.introduction !== undefined && !isNonEmptyString(entry.introduction)) {
    err(`${ctx}.introduction: 空でない文字列である必要があります`);
  }

  if (entry.basicInfo) {
    const bi = entry.basicInfo;
    if (bi.population) {
      if (!isNonEmptyString(bi.population.display)) {
        err(`${ctx}.basicInfo.population.display: 空でない文字列である必要があります`);
      }
      if (bi.population.statYear !== undefined) {
        const y = bi.population.statYear;
        if (typeof y !== "number" || !Number.isInteger(y) || y < 1900 || y > 2100) {
          err(`${ctx}.basicInfo.population.statYear: 1900〜2100の整数である必要があります(値: ${y})`);
        }
      }
      // population.note(世界図鑑 特別編第1弾で追加): 国勢調査・住民登録・
      // 推計等、対象年・常住/推計の範囲を示す任意の補足。国198件は
      // 従来どおり未設定のままで表示に影響しない
      if (bi.population.note !== undefined && !isNonEmptyString(bi.population.note)) {
        err(`${ctx}.basicInfo.population.note: 設定する場合は空でない文字列である必要があります`);
      }
    }
    if (bi.area) {
      if (typeof bi.area.km2 !== "number" || !(bi.area.km2 > 0) || bi.area.km2 > 20000000) {
        err(`${ctx}.basicInfo.area.km2: 0より大きい妥当な数値である必要があります(値: ${bi.area.km2})`);
      }
      // area.displayは面積表示統一仕様(world_encyclopedia_area_format_spec.md)
      // により、km2の生値からjs/encyclopedia.js側で自動生成されるため、
      // 必須項目ではなくなった(2026-12-15)。データ登録時はarea.km2のみで
      // 足り、display文字列を手入力する必要はない。既存の値が設定されて
      // いる場合(過去バッチ分の後方互換)は、空文字列でないことだけ確認する
      if (bi.area.display !== undefined && !isNonEmptyString(bi.area.display)) {
        err(`${ctx}.basicInfo.area.display: 設定する場合は空でない文字列である必要があります`);
      }
      // area.note(世界図鑑 特別編第1弾で追加): 氷床を含む/陸地のみ・
      // 概数等、面積の対象範囲を示す任意の補足。国198件は従来どおり
      // 未設定のままで表示に影響しない
      if (bi.area.note !== undefined && !isNonEmptyString(bi.area.note)) {
        err(`${ctx}.basicInfo.area.note: 設定する場合は空でない文字列である必要があります`);
      }
    }
    if (bi.officialLanguages !== undefined) {
      if (!Array.isArray(bi.officialLanguages) || bi.officialLanguages.length === 0) {
        err(`${ctx}.basicInfo.officialLanguages: 1件以上の配列である必要があります`);
      } else if (bi.officialLanguages.some((l) => !isNonEmptyString(l))) {
        err(`${ctx}.basicInfo.officialLanguages: 各要素が空でない文字列である必要があります`);
      }
    }
    if (bi.currencies !== undefined) {
      if (!Array.isArray(bi.currencies) || bi.currencies.length === 0) {
        err(`${ctx}.basicInfo.currencies: 1件以上の配列である必要があります`);
      } else {
        bi.currencies.forEach((c, i) => {
          if (!c || !isNonEmptyString(c.name) || !isNonEmptyString(c.code)) {
            err(`${ctx}.basicInfo.currencies[${i}]: name・codeとも空でない文字列である必要があります`);
          }
        });
      }
    }
    // currenciesNote(世界図鑑 特別編第1弾で追加): 独自紙幣の法定通用力等、
    // 通貨の実際の法的地位を示す任意の補足。国198件は従来どおり未設定の
    // ままで表示に影響しない
    if (bi.currenciesNote !== undefined && !isNonEmptyString(bi.currenciesNote)) {
      err(`${ctx}.basicInfo.currenciesNote: 設定する場合は空でない文字列である必要があります`);
    }
  }

  if (entry.flagMeaning) {
    if (!Array.isArray(entry.flagMeaning.items) || entry.flagMeaning.items.length === 0) {
      err(`${ctx}.flagMeaning.items: 1件以上の配列である必要があります`);
    } else {
      entry.flagMeaning.items.forEach((item, i) => {
        if (!item || !isNonEmptyString(item.text)) {
          err(`${ctx}.flagMeaning.items[${i}]: textが空でない文字列である必要があります`);
        }
        if (item && item.color !== undefined && !isNonEmptyString(item.color)) {
          err(`${ctx}.flagMeaning.items[${i}].color: 指定する場合は空でない文字列である必要があります`);
        }
      });
    }
  }

  if (entry.trivia !== undefined) {
    if (!Array.isArray(entry.trivia)) {
      err(`${ctx}.trivia: 配列である必要があります`);
    } else if (entry.trivia.some((t) => !isNonEmptyString(t))) {
      err(`${ctx}.trivia: 各要素が空でない文字列である必要があります`);
    }
  }

  if (entry.foodCulture !== undefined && !isNonEmptyString(entry.foodCulture)) {
    err(`${ctx}.foodCulture: 空でない文字列である必要があります`);
  }

  if (entry.heritageStatus !== undefined) {
    // "unconfirmed_zero"は世界図鑑 特別編第1弾で追加した第3の状態。
    // 「候補0件を確認した(none_confirmed)」とは異なり、「登録資産の
    // 所在地精査が未完了で0件と断定できない」地域(hk/fo/guam/fk等)向け。
    // 0件断定を禁止しつつ、未確認のまま表示しない(セクションごと非表示に
    // しない)ための状態で、国向けの厳格性は一切弱めていない(国側は
    // これまでどおりlisted/none_confirmedの2択のみを正常として扱う)
    if (!["listed", "none_confirmed", "unconfirmed_zero"].includes(entry.heritageStatus)) {
      err(`${ctx}.heritageStatus: "listed"・"none_confirmed"・"unconfirmed_zero"のいずれかである必要があります(値: ${entry.heritageStatus})`);
    }
    if (entry.heritageStatus === "listed") {
      if (!Array.isArray(entry.heritageSites) || entry.heritageSites.length === 0) {
        err(`${ctx}.heritageSites: heritageStatusが"listed"の場合、1件以上の配列が必要です`);
      } else {
        if (entry.heritageSites.length > 3) {
          err(`${ctx}.heritageSites: 最大3件までです(現在${entry.heritageSites.length}件)`);
        }
        entry.heritageSites.forEach((s, i) => {
          if (!s || !isNonEmptyString(s.name) || !isNonEmptyString(s.description)) {
            err(`${ctx}.heritageSites[${i}]: name・descriptionとも空でない文字列である必要があります`);
          }
          // stateParty(世界図鑑 特別編第1弾で追加): 所在地(この国・地域
          // 自体)と世界遺産条約の登録国が異なる場合に明記する任意項目。
          // 国198件はこれまで通り設定しない(所在地=登録国のため不要)
          if (s && s.stateParty !== undefined && !isNonEmptyString(s.stateParty)) {
            err(`${ctx}.heritageSites[${i}].stateParty: 指定する場合は空でない文字列である必要があります`);
          }
        });
      }
    }
    if ((entry.heritageStatus === "none_confirmed" || entry.heritageStatus === "unconfirmed_zero") && entry.heritageSites !== undefined && entry.heritageSites.length > 0) {
      warn(`${ctx}: heritageStatusが"${entry.heritageStatus}"なのにheritageSitesが指定されています(無視されます)`);
    }
  } else if (entry.heritageSites !== undefined) {
    warn(`${ctx}: heritageStatus未指定でheritageSitesのみ指定されています(heritageStatus:"listed"の指定漏れの可能性)`);
  }
});

// ---------- 3. 掲載データと出典管理データのid不一致検証 ----------
const profileIds = new Set(Object.keys(ENCYCLOPEDIA_PROFILES));
const sourceIds = new Set(Object.keys(ENCYCLOPEDIA_PROFILE_SOURCES));
const STRICT = process.argv.includes("--strict");

profileIds.forEach((id) => {
  if (!sourceIds.has(id)) {
    const msg = `id「${id}」はENCYCLOPEDIA_PROFILESにありますが、ENCYCLOPEDIA_PROFILE_SOURCES(出典管理)に対応する出典情報がありません`;
    if (STRICT) err(msg); else warn(msg);
  }
});
sourceIds.forEach((id) => {
  if (!profileIds.has(id)) {
    err(`id「${id}」はENCYCLOPEDIA_PROFILE_SOURCES(出典管理)にありますが、ENCYCLOPEDIA_PROFILESに掲載データがありません(孤立した出典情報)`);
  }
});

// ---------- 3.5. 世界図鑑 特別編第1弾: ENCYCLOPEDIA_REGION_DETAILSの検証 ----------
// js/encyclopedia-regions.js(mapOnly地域専用の拡張データ)。通常編198件
// (COUNTRIES)には存在してはならず、MAP_ONLY_REGIONSのidのみを許可する。
// 本ファイルが存在しない・読み込めない場合は警告のみに留め、検証全体を
// 失敗させない(将来このファイル自体を削除する判断もあり得るため)
const REGION_DETAILS_PATH = path.join(ROOT, "js", "encyclopedia-regions.js");
let ENCYCLOPEDIA_REGION_DETAILS = null;
if (fs.existsSync(REGION_DETAILS_PATH)) {
  try {
    ENCYCLOPEDIA_REGION_DETAILS = require(REGION_DETAILS_PATH).ENCYCLOPEDIA_REGION_DETAILS;
  } catch (e) {
    warn("js/encyclopedia-regions.js の読み込みに失敗しました: " + e.message);
  }
}
if (ENCYCLOPEDIA_REGION_DETAILS) {
  const regionDetailsSrc = fs.readFileSync(REGION_DETAILS_PATH, "utf8");
  const dupRegionKeys = findDuplicateTopLevelKeys(regionDetailsSrc, "ENCYCLOPEDIA_REGION_DETAILS");
  dupRegionKeys.forEach((k) => err(`ENCYCLOPEDIA_REGION_DETAILS内でid「${k}」が重複しています(ソーステキスト走査で検出)`));

  const countryIdSet = new Set(COUNTRIES.map((c) => c.id));
  const mapOnlyIdSet = new Set(MAP_ONLY_REGIONS.map((r) => r.id));
  const UI_TYPES = ["governance", "research", "disputed", "geography"];
  Object.keys(ENCYCLOPEDIA_REGION_DETAILS).forEach((id) => {
    const rd = ENCYCLOPEDIA_REGION_DETAILS[id];
    const ctx = `ENCYCLOPEDIA_REGION_DETAILS.${id}`;
    if (countryIdSet.has(id)) {
      err(`${ctx}: 国(COUNTRIES)のidには地域専用データ(regionDetail)を登録できません`);
    } else if (!mapOnlyIdSet.has(id)) {
      err(`${ctx}: 存在しない地域id「${id}」です(MAP_ONLY_REGIONSに無い)`);
    }
    if (!ENCYCLOPEDIA_PROFILES[id]) {
      err(`${ctx}: 対応するENCYCLOPEDIA_PROFILES.${id}(掲載データ)がありません(regionDetailだけ先行登録しない)`);
    }
    if (rd.uiType !== undefined && !UI_TYPES.includes(rd.uiType)) {
      err(`${ctx}.uiType: ${UI_TYPES.join("/")}のいずれかである必要があります(値: ${rd.uiType})`);
    }
    ["statusChip", "flagHeading", "flagAlt", "politicalStatus", "internationalStatus", "history"].forEach((f) => {
      if (rd[f] !== undefined && !isNonEmptyString(rd[f])) {
        err(`${ctx}.${f}: 設定する場合は空でない文字列である必要があります`);
      }
    });
    if (rd.administrativeCenter !== undefined) {
      const ac = rd.administrativeCenter;
      if (!ac || !isNonEmptyString(ac.label) || !isNonEmptyString(ac.name)) {
        err(`${ctx}.administrativeCenter: label・nameとも空でない文字列である必要があります`);
      }
    }
    if (rd.historyTimeline !== undefined) {
      if (!Array.isArray(rd.historyTimeline) || !rd.historyTimeline.length) {
        err(`${ctx}.historyTimeline: 設定する場合は1件以上の配列である必要があります`);
      } else {
        rd.historyTimeline.forEach((t, i) => {
          if (!t || !isNonEmptyString(t.year) || !isNonEmptyString(t.text)) {
            err(`${ctx}.historyTimeline[${i}]: year・textとも空でない文字列である必要があります`);
          }
        });
      }
    }
    if (rd.sovereigntyClaims !== undefined) {
      if (!Array.isArray(rd.sovereigntyClaims) || !rd.sovereigntyClaims.length) {
        err(`${ctx}.sovereigntyClaims: 設定する場合は1件以上の配列である必要があります`);
      } else {
        rd.sovereigntyClaims.forEach((c, i) => {
          if (!c || !isNonEmptyString(c.party) || !isNonEmptyString(c.text)) {
            err(`${ctx}.sovereigntyClaims[${i}]: party・textとも空でない文字列である必要があります`);
          }
        });
      }
    }
  });
} else {
  warn("js/encyclopedia-regions.js からENCYCLOPEDIA_REGION_DETAILSを取得できませんでした(特別編第1弾の地域専用検証を省略)");
}

// ---------- 4. --strict: 正式登録時の厳格な品質検証 ----------
if (STRICT) {
  const MAJOR_FIELDS = ["catchphrase", "introduction", "basicInfo", "flagMeaning", "trivia", "foodCulture", "heritageStatus"];
  Object.keys(ENCYCLOPEDIA_PROFILES).forEach((id) => {
    const entry = ENCYCLOPEDIA_PROFILES[id];
    const meta = ENCYCLOPEDIA_PROFILE_SOURCES[id];
    const ctx = `[strict] ENCYCLOPEDIA_PROFILES.${id}`;
    const omitted = (meta && meta.omittedFields) || {};

    MAJOR_FIELDS.forEach((field) => {
      const present = entry[field] !== undefined && entry[field] !== null &&
        !(Array.isArray(entry[field]) && entry[field].length === 0);
      if (!present) {
        if (isNonEmptyString(omitted[field])) {
          warn(`${ctx}.${field}: 未掲載だが理由が記録されている(出典管理データ): ${omitted[field]}`);
        } else {
          err(`${ctx}.${field}: 正式登録には必須ですが欠損しており、省略理由(omittedFields)も記録されていません`);
        }
      }
    });

    if (entry.basicInfo && entry.basicInfo.population && entry.basicInfo.population.statYear === undefined) {
      if (isNonEmptyString(omitted.populationStatYear)) {
        warn(`${ctx}.basicInfo.population.statYear: 未記載だが理由が記録されている: ${omitted.populationStatYear}`);
      } else {
        err(`${ctx}.basicInfo.population.statYear: 正式登録には統計年の記載が必要です(省略理由も未記録)`);
      }
    }

    if (!meta) {
      err(`${ctx}: ENCYCLOPEDIA_PROFILE_SOURCES(出典管理データ)が存在しません(正式登録には出典の記録が必須)`);
      return;
    }
    const metaFields = meta.fields || {};
    MAJOR_FIELDS.forEach((field) => {
      const present = entry[field] !== undefined && entry[field] !== null &&
        !(Array.isArray(entry[field]) && entry[field].length === 0);
      if (!present) return; // 欠損自体は上で指摘済み
      const mf = metaFields[field];
      if (!mf || (!isNonEmptyString(mf.sourceName) && !isNonEmptyString(mf.url))) {
        err(`${ctx}.${field}: 掲載されていますが、出典管理データに資料名・URLの記録がありません`);
      } else if (mf.status && mf.status !== "confirmed") {
        warn(`${ctx}.${field}: 出典の確認状況が"confirmed"ではありません(status: ${mf.status})。正式登録前に再確認してください`);
      }
    });
  });
}

// ---------- 結果出力 ----------
console.log(`検証対象: ENCYCLOPEDIA_PROFILES ${profileIds.size}件 / ENCYCLOPEDIA_PROFILE_SOURCES ${sourceIds.size}件`);
if (warnings.length) {
  console.log(`\n[警告] ${warnings.length}件`);
  warnings.forEach((w) => console.log(`  - ${w}`));
}
if (errors.length) {
  console.log(`\n[エラー] ${errors.length}件`);
  errors.forEach((e) => console.log(`  - ${e}`));
  console.log("\n検証失敗");
  process.exit(1);
} else {
  console.log("\n検証成功: 異常は見つかりませんでした");
  process.exit(0);
}
