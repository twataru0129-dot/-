// ==========================================================
// 欠番トロフィー対応 第1段階(PR #126)・第2段階: 既存トロフィーの
// 番号・配置整理の検証テスト。
//
// 第1段階 対象6件(内部番号→表示番号): 51→50・52→51・53→52・54→53・58→54・59→55。
// 第2段階 対象10件(内部番号→表示番号): 91→90・92→91・93→92・94→93・95→94・
//   96→95・97→96・98→97・99→98・100→99。
// 内部番号(number)・id("trophy_<number>")・画像キー・保存データのキー・
// category/hidden/mode/判定ロジック・他トロフィーからの参照は一切変更せず、
// 画面表示用の番号(displayNumber)だけをここでずらしたことを確認する。
// 表示用の欠番は56・57・58・59・100の5件になる(内部番号の欠番50・55・56・
// 57・90とは別の概念。内部欠番90は第2段階で表示上は解消されるが、内部番号
// としては引き続き欠番のまま=SKIPPED_NUMBERSは変更していない)。
//
// 実行方法: node tests/trophy_display_number_reorg.test.js
// ==========================================================
const vm = require("vm");
const { seedSandboxProfileRegistry } = require("./_trophy_logic_vm_fixture");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const FILES = [
  "js/countries.js", "js/puzzle-questions.js", "js/seven-wonders-questions.js",
  "js/map-regions.js", "js/capital-display.js", "js/encyclopedia-data.js",
  "js/profile.js", "js/storage.js", "js/trophy.js",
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
  seedSandboxProfileRegistry(sandbox);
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

const STAGE1_MOVE_TABLE = { 51: 50, 52: 51, 53: 52, 54: 53, 58: 54, 59: 55 };
const STAGE2_MOVE_TABLE = { 91: 90, 92: 91, 93: 92, 94: 93, 95: 94, 96: 95, 97: 96, 98: 97, 99: 98, 100: 99 };
const MOVE_TABLE = Object.assign({}, STAGE1_MOVE_TABLE, STAGE2_MOVE_TABLE);
const EXPECTED = {
  51: { name: "知識の番人", hidden: false, category: "double", mode: "common" },
  52: { name: "表と裏の達人", hidden: false, category: "double", mode: "common" },
  53: { name: "奇跡の一問", hidden: true, category: "double", mode: "common" },
  54: { name: "あきらめない挑戦者", hidden: false, category: "double", mode: "common" },
  58: { name: "真の世界王", hidden: false, category: "double", mode: "common" },
  59: { name: "世界の伝説", hidden: false, category: "double", mode: "common" },
  91: { name: "左側通行の仲間", hidden: false, category: "trivia", mode: "flag_only" },
  92: { name: "独立を守った国々", hidden: false, category: "trivia", mode: "flag_only" },
  93: { name: "10億人の世界", hidden: false, category: "trivia", mode: "flag_only" },
  94: { name: "同じ言葉、遠い国", hidden: false, category: "trivia", mode: "flag_only" },
  95: { name: "海を越えたフランス語", hidden: false, category: "trivia", mode: "flag_only" },
  96: { name: "海まで二つの国", hidden: false, category: "trivia", mode: "flag_only" },
  97: { name: "イタリアの中の国", hidden: false, category: "trivia", mode: "flag_only" },
  98: { name: "二つの大陸をまたぐ国", hidden: false, category: "trivia", mode: "flag_only" },
  99: { name: "細長い国の秘密", hidden: false, category: "trivia", mode: "flag_only" },
  100: { name: "太平洋の島々", hidden: false, category: "trivia", mode: "flag_only" },
};

// ---- 基本構造: 自己検証0件・総数424・456件 ----
// プロフィール・シェア関連トロフィー4種類(内部番号426〜429)の追加により
// 420→424、452→456になった(今回のリナンバリング対象16件自体には無関係)
{
  const { Trophy, assertFailures } = freshSandbox();
  check("trophy.js自己検証(console.assert)が0件", assertFailures.length === 0);
  check("トロフィー定義総数が424件のまま", Trophy.getAllDefinitions().length === 424);
  check("一覧の集計総数が456件のまま", Trophy.getProgressSummary().totalCount === 456);
}

// ---- 対象16件(第1段階6件+第2段階10件): 表示番号・内部番号・名称・
// hidden・category・modeを個別確認 ----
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

// ---- 表示番号の欠番は100の1件だけであること・重複が無いこと ----
// 表示番号56〜59は、本テスト作成時点では将来の拡張用に予約された欠番
// だったが、プロフィール・シェア関連トロフィー4種類(内部番号426〜429)の
// 追加によってこの枠に割り当てられ、欠番ではなくなった(予約枠を使い切る
// という当初の設計どおりの変化であり、100だけが引き続き予約欠番として残る)
{
  const { Trophy } = freshSandbox();
  const displayNumbers = Trophy.getAllDefinitions().map((d) => d.displayNumber);
  check("displayNumberに重複が無い", new Set(displayNumbers).size === displayNumbers.length);
  [100].forEach((n) => {
    check(`表示番号No.${n}は欠番(どのトロフィーにも使われていない)`, !displayNumbers.includes(n));
  });
  check("表示番号No.56は内部No.426(自分だけの証)が担う(予約枠を使用)", Trophy.getAllDefinitions().find((d) => d.displayNumber === 56).number === 426);
  check("表示番号No.57は内部No.427(栄光のショーケース)が担う(予約枠を使用)", Trophy.getAllDefinitions().find((d) => d.displayNumber === 57).number === 427);
  check("表示番号No.58は内部No.428(世界への名刺)が担う(予約枠を使用)", Trophy.getAllDefinitions().find((d) => d.displayNumber === 58).number === 428);
  check("表示番号No.59は内部No.429(栄光の瞬間)が担う(予約枠を使用)", Trophy.getAllDefinitions().find((d) => d.displayNumber === 59).number === 429);
  // 旧来の内部欠番(50・55・90)は、移動により該当するdisplayNumberの
  // 持ち主が存在するようになったことを確認する(50→内部51、55→内部59、90→内部91)
  check("表示番号No.50は内部No.51が担う", Trophy.getAllDefinitions().find((d) => d.displayNumber === 50).number === 51);
  check("表示番号No.55は内部No.59が担う", Trophy.getAllDefinitions().find((d) => d.displayNumber === 55).number === 59);
  check("表示番号No.90は内部No.91が担う", Trophy.getAllDefinitions().find((d) => d.displayNumber === 90).number === 91);
  // 内部番号の欠番(SKIPPED_NUMBERS=50・55・56・57・90)は今回も変更していない
  // ことを確認する(内部欠番と表示欠番を混同しない)
  const internalNumbers = new Set(Trophy.getAllDefinitions().map((d) => d.number));
  [50, 55, 56, 57, 90].forEach((n) => {
    check(`内部番号No.${n}は引き続き欠番(どのトロフィーの内部番号にもなっていない)`, !internalNumbers.has(n));
  });
}

// ---- No.89以前・No.101以降の表示番号は変更されていないこと ----
{
  const { Trophy } = freshSandbox();
  const defs = Trophy.getAllDefinitions();
  [1, 40, 49, 71, 89].forEach((n) => {
    const def = defs.find((d) => d.number === n);
    check(`内部No.${n}: 表示番号が変化していない(${n}のまま)`, def.displayNumber === n);
  });
  [101, 102, 112, 113, 142, 159, 256, 395, 425].forEach((n) => {
    const def = defs.find((d) => d.number === n);
    check(`内部No.${n}: 表示番号が変化していない(${n}のまま)`, def.displayNumber === n);
  });
}

// ---- 「世界の伝説」(内部59→表示55)の獲得条件が、他トロフィーの番号を
// 直接参照せずhasAllTitles()のみに依存していること(移動の影響を受けない) ----
{
  const { Trophy } = freshSandbox();
  const def = Trophy.getAllDefinitions().find((d) => d.number === 59);
  check("世界の伝説(内部59)の獲得条件文が変化していない", def.condition === "国旗・首都の全12称号+国旗・首都それぞれ200回以上完了");
  check("世界の伝説(内部59)は判定関数(check)を保持している", typeof def.check === "function");
}

// ---- 保存データ互換性: 8プロファイル ----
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

// プロファイル1: トロフィー未獲得
{
  const sb = freshSandbox();
  seedTrophyData(sb, {});
  const summary = sb.Trophy.getProgressSummary();
  check("P1未獲得: earnedCount=0 totalCount=456", summary.earnedCount === 0 && summary.totalCount === 456);
  Object.keys(MOVE_TABLE).forEach((n) => check(`P1未獲得: trophy_${n}が未獲得`, sb.Trophy.isEarned(`trophy_${n}`) === false));
}

// プロファイル2: 今回(第2段階)の移動対象10種類をそれぞれ単独で獲得済み
Object.keys(STAGE2_MOVE_TABLE).forEach((numStr) => {
  const n = Number(numStr);
  const earnedAt = `2026-04-0${(n % 9) + 1}T00:00:00.000Z`;
  const sb = freshSandbox();
  seedTrophyData(sb, { [`trophy_${n}`]: { earnedAt } });
  const earned = sb.Trophy.getEarned();
  check(`P2(No.${n}単独) earnedAtが保存データと完全一致`, earned[`trophy_${n}`].earnedAt === earnedAt);
  check(`P2(No.${n}単独) earnedCount=1`, sb.Trophy.getProgressSummary().earnedCount === 1);
  Object.keys(STAGE2_MOVE_TABLE).filter((x) => Number(x) !== n).forEach((o) => {
    check(`P2(No.${n}単独) 他のNo.${o}は未獲得のまま`, sb.Trophy.isEarned(`trophy_${o}`) === false);
  });
});

// プロファイル3: 今回の移動対象10種類をすべて獲得済み
{
  const sb = freshSandbox();
  const earnedMap = {};
  Object.keys(STAGE2_MOVE_TABLE).forEach((n, i) => { earnedMap[`trophy_${n}`] = { earnedAt: `2026-04-${String(i + 10).padStart(2, "0")}T12:00:00.000Z` }; });
  seedTrophyData(sb, earnedMap);
  check("P3(第2段階10件全獲得) earnedCount=10", sb.Trophy.getProgressSummary().earnedCount === 10);
  const earned = sb.Trophy.getEarned();
  Object.keys(earnedMap).forEach((id) => check(`P3(第2段階10件全獲得) ${id}のearnedAtが保存値と一致`, earned[id].earnedAt === earnedMap[id].earnedAt));
}

// プロファイル4: 前回(第1段階)の移動対象6種類を獲得済み
{
  const sb = freshSandbox();
  const earnedMap = {};
  Object.keys(STAGE1_MOVE_TABLE).forEach((n, i) => { earnedMap[`trophy_${n}`] = { earnedAt: `2026-02-${String(i + 10).padStart(2, "0")}T12:00:00.000Z` }; });
  seedTrophyData(sb, earnedMap);
  check("P4(第1段階6件全獲得) earnedCount=6", sb.Trophy.getProgressSummary().earnedCount === 6);
  const earned = sb.Trophy.getEarned();
  Object.keys(earnedMap).forEach((id) => check(`P4(第1段階6件全獲得) ${id}のearnedAtが保存値と一致`, earned[id].earnedAt === earnedMap[id].earnedAt));
}

// プロファイル5: 前回・今回の移動対象16種類をすべて獲得済み
{
  const sb = freshSandbox();
  const earnedMap = {};
  Object.keys(MOVE_TABLE).forEach((n, i) => { earnedMap[`trophy_${n}`] = { earnedAt: `2026-05-${String((i % 28) + 1).padStart(2, "0")}T09:00:00.000Z` }; });
  seedTrophyData(sb, earnedMap);
  check("P5(16件全獲得) earnedCount=16", sb.Trophy.getProgressSummary().earnedCount === 16);
  const earned = sb.Trophy.getEarned();
  Object.keys(earnedMap).forEach((id) => check(`P5(16件全獲得) ${id}のearnedAtが保存値と一致`, earned[id].earnedAt === earnedMap[id].earnedAt));
}

// プロファイル6/7/8: 90%(411件)・95%(434件)・456/456完全制覇
// プロファイル・シェア関連トロフィー4種類の追加で基準値が452→456に増えた
// ため、90%/95%の必要件数もMath.ceil(456*0.9)=411、Math.ceil(456*0.95)=434
// に動的に変わる(#423/#424のcheck関数自体はコード変更していない)
{
  const sbFull = freshSandbox();
  fullConquer(sbFull);
  const fullSummary = sbFull.Trophy.getProgressSummary();
  check("P8(456/456完全制覇) earnedCount===totalCount===456", fullSummary.earnedCount === 456 && fullSummary.totalCount === 456);
  check("P8 完全制覇: truncatedPercent=100.0", sbFull.Trophy.truncatedPercent(fullSummary.earnedCount, fullSummary.totalCount) === 100);
  Object.keys(MOVE_TABLE).forEach((n) => check(`P8 完全制覇: trophy_${n}が獲得済み`, sbFull.Trophy.isEarned(`trophy_${n}`) === true));

  [["P6", 90, 411], ["P7", 95, 434]].forEach(([label, pct, targetCount]) => {
    const sb = freshSandbox();
    fullConquer(sb);
    dropUnits(sb, 456 - targetCount);
    const summary = sb.Trophy.getProgressSummary();
    check(`${label}(${pct}%=${targetCount}件) 実測件数が${targetCount}`, summary.earnedCount === targetCount);
  });
}

console.log(`\nTotal: ${pass + fail} Pass: ${pass} Fail: ${fail}`);
process.exit(fail > 0 ? 1 : 0);
