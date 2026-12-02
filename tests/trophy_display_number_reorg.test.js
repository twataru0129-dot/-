// ==========================================================
// 欠番トロフィー対応 第1段階: 既存トロフィーの番号・配置整理の検証テスト。
//
// 対象6件(内部番号→表示番号): 51→50・52→51・53→52・54→53・58→54・59→55。
// 内部番号(number)・id("trophy_<number>")・画像キー・保存データのキー・
// category/hidden/mode/判定ロジック・他トロフィーからの参照は一切変更せず、
// 画面表示用の番号(displayNumber)だけをここでずらしたことを確認する。
// 表示用の欠番は56・57・58・59・90の5件になる(内部番号の欠番50・55・56・
// 57・90とは別の概念。No.90はどちらの意味でも元から欠番のまま変更していない)。
//
// 実行方法: node tests/trophy_display_number_reorg.test.js
// ==========================================================
const vm = require("vm");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const FILES = [
  "js/countries.js", "js/puzzle-questions.js", "js/seven-wonders-questions.js",
  "js/map-regions.js", "js/capital-display.js", "js/encyclopedia-data.js",
  "js/storage.js", "js/trophy.js",
];

function freshSandbox() {
  const store = {};
  const assertFailures = [];
  const sandbox = {
    console: Object.assign({}, console, {
      assert: (cond, ...args) => { if (!cond) assertFailures.push(args.join(" ")); },
    }),
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  let code = FILES.map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
  code += "\nvar __exports__ = { TrophyModule: TrophyModule, Storage: Storage, STORAGE_PREFIX: STORAGE_PREFIX };";
  vm.runInContext(code, sandbox, { filename: "bundle.js" });
  return {
    Trophy: sandbox.__exports__.TrophyModule,
    Storage: sandbox.__exports__.Storage,
    prefix: sandbox.__exports__.STORAGE_PREFIX,
    store,
    assertFailures,
  };
}

let pass = 0, fail = 0;
function check(name, cond) { if (cond) { pass += 1; } else { fail += 1; console.log("FAIL:", name); } }

const MOVE_TABLE = { 51: 50, 52: 51, 53: 52, 54: 53, 58: 54, 59: 55 };
const EXPECTED = {
  51: { name: "知識の番人", hidden: false, category: "double", mode: "common" },
  52: { name: "表と裏の達人", hidden: false, category: "double", mode: "common" },
  53: { name: "奇跡の一問", hidden: true, category: "double", mode: "common" },
  54: { name: "あきらめない挑戦者", hidden: false, category: "double", mode: "common" },
  58: { name: "真の世界王", hidden: false, category: "double", mode: "common" },
  59: { name: "世界の伝説", hidden: false, category: "double", mode: "common" },
};

// ---- 基本構造: 自己検証0件・総数420・452件 ----
{
  const { Trophy, assertFailures } = freshSandbox();
  check("trophy.js自己検証(console.assert)が0件", assertFailures.length === 0);
  check("トロフィー定義総数が420件のまま", Trophy.getAllDefinitions().length === 420);
  check("一覧の集計総数が452件のまま", Trophy.getProgressSummary().totalCount === 452);
}

// ---- 対象6件: 表示番号・内部番号・名称・hidden・category・modeを個別確認 ----
{
  const { Trophy } = freshSandbox();
  const defs = Trophy.getAllDefinitions();
  Object.keys(MOVE_TABLE).forEach((numStr) => {
    const n = Number(numStr);
    const def = defs.find((d) => d.number === n);
    const exp = EXPECTED[n];
    check(`内部No.${n}: 定義が存在する`, !!def);
    check(`内部No.${n}: idが trophy_${n} のまま`, def.id === `trophy_${n}`);
    check(`内部No.${n}: 表示番号が${MOVE_TABLE[n]}`, def.displayNumber === MOVE_TABLE[n]);
    check(`内部No.${n}: 名称が「${exp.name}」のまま`, def.name === exp.name);
    check(`内部No.${n}: hiddenが${exp.hidden}のまま`, def.hidden === exp.hidden);
    check(`内部No.${n}: categoryが${exp.category}のまま`, def.category === exp.category);
    check(`内部No.${n}: modeが${exp.mode}のまま`, def.mode === exp.mode);
  });
}

// ---- 表示番号の欠番が56・57・58・59・90の5件であること・重複が無いこと ----
{
  const { Trophy } = freshSandbox();
  const displayNumbers = Trophy.getAllDefinitions().map((d) => d.displayNumber);
  check("displayNumberに重複が無い", new Set(displayNumbers).size === displayNumbers.length);
  [56, 57, 58, 59, 90].forEach((n) => {
    check(`表示番号No.${n}は欠番(どのトロフィーにも使われていない)`, !displayNumbers.includes(n));
  });
  // 旧来の内部欠番(50・55)は、今回の移動により該当するdisplayNumberの
  // 持ち主が存在するようになったことを確認する(50→内部51、55→内部59)
  check("表示番号No.50は内部No.51が担う", Trophy.getAllDefinitions().find((d) => d.displayNumber === 50).number === 51);
  check("表示番号No.55は内部No.59が担う", Trophy.getAllDefinitions().find((d) => d.displayNumber === 55).number === 59);
}

// ---- 「世界の伝説」(内部59→表示55)の獲得条件が、他トロフィーの番号を
// 直接参照せずhasAllTitles()のみに依存していること(移動の影響を受けない) ----
{
  const { Trophy } = freshSandbox();
  const def = Trophy.getAllDefinitions().find((d) => d.number === 59);
  check("世界の伝説(内部59)の獲得条件文が変化していない", def.condition === "国旗・首都の全12称号+国旗・首都それぞれ200回以上完了");
  check("世界の伝説(内部59)は判定関数(check)を保持している", typeof def.check === "function");
}

// ---- 保存データ互換性: 7プロファイル ----
function seedTrophyData(sb, earnedMap) {
  sb.store[sb.prefix + "trophy_earned"] = JSON.stringify({ version: 1, earned: earnedMap });
}
function readTrophyData(sb) {
  return JSON.parse(sb.store[sb.prefix + "trophy_earned"]);
}
function fullConquer(sb) {
  const TITLE_IDS = {
    flag: ["beginner", "challenger", "traveler", "expert", "master", "legend"],
    capital: ["cap_beginner", "cap_challenger", "cap_traveler", "cap_expert", "cap_master", "cap_legend"],
  };
  ["flag", "capital"].forEach((mode) => TITLE_IDS[mode].forEach((id) => sb.Storage.awardTitleIfNew(id, mode)));
  sb.Trophy.getAllDefinitions().filter((d) => d.category !== "common").forEach((d) => {
    if (sb.Trophy.isDualSplitCardNumber(d.number)) {
      sb.Trophy.awardIfNew(d.id, "flag");
      sb.Trophy.awardIfNew(d.id, "capital");
    } else {
      sb.Trophy.awardIfNew(d.id);
    }
  });
  sb.Trophy.getAllDefinitions().filter((d) => d.category === "common").forEach((d) => sb.Trophy.awardIfNew(d.id));
}
function dropUnits(sb, howMany) {
  const data = readTrophyData(sb);
  const defs = sb.Trophy.getAllDefinitions().filter((d) => d.category !== "common");
  let removed = 0;
  for (const d of defs) {
    if (removed >= howMany) break;
    const entry = data.earned[d.id];
    if (!entry) continue;
    if (sb.Trophy.isDualSplitCardNumber(d.number)) {
      if (entry.flag && removed < howMany) { delete entry.flag; removed++; }
      if (entry.capital && removed < howMany) { delete entry.capital; removed++; }
      if (!entry.flag && !entry.capital) delete data.earned[d.id];
    } else {
      delete data.earned[d.id];
      removed++;
    }
  }
  seedTrophyData(sb, data.earned);
  return removed;
}

// プロファイル1: 未獲得ユーザー
{
  const sb = freshSandbox();
  seedTrophyData(sb, {});
  const summary = sb.Trophy.getProgressSummary();
  check("P1未獲得: earnedCount=0 totalCount=452", summary.earnedCount === 0 && summary.totalCount === 452);
  Object.keys(MOVE_TABLE).forEach((n) => check(`P1未獲得: trophy_${n}が未獲得`, sb.Trophy.isEarned(`trophy_${n}`) === false));
}

// プロファイル2: 移動対象6種類をそれぞれ単独獲得
Object.keys(MOVE_TABLE).forEach((numStr) => {
  const n = Number(numStr);
  const earnedAt = `2026-01-0${(n % 9) + 1}T00:00:00.000Z`;
  const sb = freshSandbox();
  seedTrophyData(sb, { [`trophy_${n}`]: { earnedAt } });
  const earned = sb.Trophy.getEarned();
  check(`P2(No.${n}単独) earnedAtが保存データと完全一致`, earned[`trophy_${n}`].earnedAt === earnedAt);
  check(`P2(No.${n}単独) earnedCount=1`, sb.Trophy.getProgressSummary().earnedCount === 1);
  Object.keys(MOVE_TABLE).filter((x) => Number(x) !== n).forEach((o) => {
    check(`P2(No.${n}単独) 他のNo.${o}は未獲得のまま`, sb.Trophy.isEarned(`trophy_${o}`) === false);
  });
});

// プロファイル3: 移動対象6種類すべて獲得
{
  const sb = freshSandbox();
  const earnedMap = {};
  Object.keys(MOVE_TABLE).forEach((n, i) => { earnedMap[`trophy_${n}`] = { earnedAt: `2026-02-${String(i + 10).padStart(2, "0")}T12:00:00.000Z` }; });
  seedTrophyData(sb, earnedMap);
  check("P3(6件全獲得) earnedCount=6", sb.Trophy.getProgressSummary().earnedCount === 6);
  const earned = sb.Trophy.getEarned();
  Object.keys(earnedMap).forEach((id) => check(`P3(6件全獲得) ${id}のearnedAtが保存値と一致`, earned[id].earnedAt === earnedMap[id].earnedAt));
}

// プロファイル4: 部分獲得ユーザー(参照型#101〜112を除く多様なカテゴリー、
// デュアル分割カード3件[1・21・30]は国旗・首都両方を獲得した形で保存する)
{
  const sb = freshSandbox();
  const dualNumbers = [1, 21, 30];
  const singleNumbers = [40, 44, 49, 51, 53, 54, 61, 71, 80, 113, 142, 159, 195, 220,
    256, 300, 355, 386, 393, 395, 403, 411, 419, 421, 423, 425];
  const earnedMap = {};
  dualNumbers.forEach((n, i) => {
    earnedMap[`trophy_${n}`] = { flag: { earnedAt: `2026-03-01T0${i}:00:00.000Z` }, capital: { earnedAt: `2026-03-01T0${i}:30:00.000Z` } };
  });
  singleNumbers.forEach((n, i) => { earnedMap[`trophy_${n}`] = { earnedAt: `2026-03-02T0${i % 10}:00:00.000Z` }; });
  seedTrophyData(sb, earnedMap);
  const expectedCount = dualNumbers.length * 2 + singleNumbers.length;
  check("P4(部分獲得) earnedCountがサンプル数と一致", sb.Trophy.getProgressSummary().earnedCount === expectedCount);
  dualNumbers.forEach((n) => check(`P4(部分獲得) trophy_${n}が国旗・首都とも獲得済みのまま`, sb.Trophy.isEarned(`trophy_${n}`, "flag") === true && sb.Trophy.isEarned(`trophy_${n}`, "capital") === true));
  singleNumbers.forEach((n) => check(`P4(部分獲得) trophy_${n}が獲得済みのまま`, sb.Trophy.isEarned(`trophy_${n}`) === true));
}

// プロファイル5/6/7: 90%(407件)・95%(430件)・452/452完全制覇
{
  const sbFull = freshSandbox();
  fullConquer(sbFull);
  const fullSummary = sbFull.Trophy.getProgressSummary();
  check("P7(452/452完全制覇) earnedCount===totalCount===452", fullSummary.earnedCount === 452 && fullSummary.totalCount === 452);
  check("P7 完全制覇: truncatedPercent=100.0", sbFull.Trophy.truncatedPercent(fullSummary.earnedCount, fullSummary.totalCount) === 100);
  Object.keys(MOVE_TABLE).forEach((n) => check(`P7 完全制覇: trophy_${n}が獲得済み`, sbFull.Trophy.isEarned(`trophy_${n}`) === true));

  [["P5", 90, 407], ["P6", 95, 430]].forEach(([label, pct, targetCount]) => {
    const sb = freshSandbox();
    fullConquer(sb);
    dropUnits(sb, 452 - targetCount);
    const summary = sb.Trophy.getProgressSummary();
    check(`${label}(${pct}%=${targetCount}件) 実測件数が${targetCount}`, summary.earnedCount === targetCount);
  });
}

console.log(`\nTotal: ${pass + fail} Pass: ${pass} Fail: ${fail}`);
process.exit(fail > 0 ? 1 : 0);
