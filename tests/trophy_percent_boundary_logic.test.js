// ==========================================================
// 総点検レポートD-1フォロー: 進捗率(%)表示の丸め方式統一(TrophyModule.
// truncatedPercent)の正しさと、No.423「世界の果てまで」(90%)・No.424
// 「殿堂入り」(95%)・No.425「世界の真理」(100%)の判定境界値(ちょうど
// 閾値の1件手前・1件後)を、カスケード(他の共通トロフィーの連鎖的な
// 同時獲得)に惑わされず単独で切り出して検証する。
//
// 手法: No.423/424/425以外の共通トロフィー28種類(#395〜422)は、本テストの
// 対象ではないため、あらかじめ正規のawardIfNew()で直接獲得済みにしておく
// (この28種類自身の実際の獲得条件を検証するテストではなく、421件の既存
// トロフィー側だけを1件ずつ積み増して#423/424/425の判定境界だけを
// 単独で観察するための前提条件として扱う)。これにより、#423/424/425の
// 分母(getAllValidUnits())に対する実獲得数を、既存トロフィー421件の
// 積み増し量だけで精密に制御できる(他の共通トロフィーが連鎖的に新規
// 獲得されてカウントが一度に飛ぶ、という既知の交絡を避けるため)。
// ==========================================================
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { seedSandboxProfileRegistry } = require("./_trophy_logic_vm_fixture");

const ROOT = path.join(__dirname, "..");
const FILES = [
  "js/countries.js", "js/puzzle-questions.js", "js/seven-wonders-questions.js",
  "js/map-regions.js", "js/capital-display.js", "js/encyclopedia-data.js",
  "js/profile.js", "js/storage.js", "js/trophy.js",
];

function freshSandbox() {
  const sandbox = {};
  sandbox.window = sandbox;
  const store = {};
  sandbox.localStorage = {
    getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; },
    clear() { Object.keys(store).forEach((k) => delete store[k]); },
  };
  const assertFailures = [];
  sandbox.console = { assert(cond, msg) { if (!cond) assertFailures.push(msg); }, warn() {}, log() {} };
  sandbox.document = { addEventListener() {}, dispatchEvent() {}, getElementById() { return null; }, querySelector() { return null; } };
  seedSandboxProfileRegistry(sandbox);
  vm.createContext(sandbox);
  let code = "";
  FILES.forEach((f) => { code += fs.readFileSync(path.join(ROOT, f), "utf8") + "\n"; });
  code += "\nvar __exports__ = { TrophyModule: TrophyModule, Storage: Storage };";
  vm.runInContext(code, sandbox, { filename: "bundle.js" });
  return { assertFailures, Trophy: sandbox.__exports__.TrophyModule, Storage: sandbox.__exports__.Storage };
}

let pass = 0, fail = 0;
function check(name, cond) { if (cond) { pass += 1; } else { fail += 1; console.log("FAIL:", name); } }

const { Trophy, Storage, assertFailures } = freshSandbox();
check("trophy.js self-validation has zero failures", assertFailures.length === 0);

// ---- truncatedPercent()自体の純粋関数としての正しさ ----
// truncatedPercent自体は単純な丸め関数であり、分母に何を渡すかとは無関係の
// ため、452/407/406を使った既存の検証ケース自体はそのまま有効(関数の
// 正しさの検証であって、現在のトロフィー総数が452という意味ではない)
check("truncatedPercent(452,452) は厳密に100", Trophy.truncatedPercent(452, 452) === 100);
check("truncatedPercent(0,452) は0", Trophy.truncatedPercent(0, 452) === 0);
check("truncatedPercent(407,452) は切り捨てで90.0(真値90.044...%)", Trophy.truncatedPercent(407, 452) === 90);
check("truncatedPercent(406,452) は切り捨てで89.8(真値89.823...%、90.0に繰り上がらない)", Trophy.truncatedPercent(406, 452) === 89.8);
check("truncatedPercent(1,3) は切り捨てで33.3(四捨五入ではない)", Trophy.truncatedPercent(1, 3) === 33.3);
check("truncatedPercent(total=0) は0(0除算しない)", Trophy.truncatedPercent(5, 0) === 0);
// 実際の達成率より高い値を絶対に表示しない(全域の網羅チェック)
let overshoot = 0;
for (let total = 1; total <= 460; total++) {
  for (let current = 0; current <= total; current++) {
    const got = Trophy.truncatedPercent(current, total);
    if (got > (current / total) * 100 + 1e-9) overshoot++;
  }
}
check("truncatedPercentは0〜460件の全組み合わせで実際の達成率を上回らない", overshoot === 0);

// ---- 境界値検証: #423(90%)・#424(95%)・#425(100%)を、他の共通
// トロフィー(#395〜422)の連鎖に惑わされず単独で切り出して確認する ----

// 事前条件: #395〜422(28種類)+プロフィール・シェア関連トロフィー4種類
// (#426〜429)をあらかじめ直接獲得済みにする(いずれも本テストの対象外。
// #395〜422自身の正しさはtrophy_common_full_conquest.test.jsで、
// #426〜429自身の正しさはtests/playwright_trophy_share_additions.test.js
// で別途検証済み。ここでは#425の分母に新規4種類も含まれる仕様を背景の
// 固定値として扱うため、#423/424/425の判定に影響しないよう先に獲得する)
for (let n = 395; n <= 422; n++) {
  Trophy.awardIfNew(`trophy_${n}`);
}
[426, 427, 428, 429].forEach((n) => Trophy.awardIfNew(`trophy_${n}`));
check("#395〜422(28種類)+#426〜429(4種類)、計32種類を事前に獲得済みにできた",
  [...Array(28)].every((_, i) => Trophy.isEarned(`trophy_${395 + i}`)) && [426, 427, 428, 429].every((n) => Trophy.isEarned(`trophy_${n}`)));

// #423〜425はまだ未獲得であることを確認
check("準備段階で#423はまだ未獲得", Trophy.isEarned("trophy_423") === false);
check("準備段階で#424はまだ未獲得", Trophy.isEarned("trophy_424") === false);
check("準備段階で#425はまだ未獲得", Trophy.isEarned("trophy_425") === false);

const totalUnits = Trophy.getAllDefinitions().reduce((sum, d) => sum + (Trophy.isDualSplitCardNumber(d.number) ? 2 : 1), 0);
// プロフィール・シェア関連トロフィー4種類の追加により452→456に変わった
check("getAllValidUnits()相当の総単位数は456", totalUnits === 456);

// 既存421件(#395〜425以外)の獲得アクション一覧を構築する(dual分割は
// flag/capitalを別アクションとして積む。#101〜112参照型はStorage経由)
const TITLE_IDS = {
  flag: ["beginner", "challenger", "traveler", "expert", "master", "legend"],
  capital: ["cap_beginner", "cap_challenger", "cap_traveler", "cap_expert", "cap_master", "cap_legend"],
};
const actions = [];
Trophy.getAllDefinitions().filter((d) => d.category !== "common").forEach((d) => {
  if (d.number >= 101 && d.number <= 112) return; // 参照型は下でまとめて扱う
  if (Trophy.isDualSplitCardNumber(d.number)) {
    actions.push(() => Trophy.awardIfNew(d.id, "flag"));
    actions.push(() => Trophy.awardIfNew(d.id, "capital"));
  } else {
    actions.push(() => Trophy.awardIfNew(d.id));
  }
});
["flag", "capital"].forEach((mode) => {
  TITLE_IDS[mode].forEach((id) => actions.push(() => Storage.awardTitleIfNew(id, mode)));
});
check("既存421件分の獲得アクションを構築できた", actions.length === 421);

let appliedCount = 0;
function applyActionsUpTo(target) {
  while (appliedCount < target) { actions[appliedCount](); appliedCount++; }
}
function currentEarnedTotal() {
  return Trophy.getProgressSummary().earnedCount;
}

// ---- #423「世界の果てまで」(90%、456件中411件必要)の境界値 ----
// プロフィール・シェア関連トロフィー4種類の追加で基準値が452→456、事前
// 獲得数が28→32種類に、それぞれ+4増えたため、applyActionsUpTo()に渡す
// 非common獲得アクション数そのもの(378・379・400・401・421)は変わらない
// (+4と+4が相殺する)が、各時点の絶対的な総獲得数・しきい値は+4ずれる
applyActionsUpTo(378); // 32(事前)+378 = 410件 = 90%未満の最大値
check("410件時点の総獲得数は410", currentEarnedTotal() === 410);
Trophy.evaluate({});
check("410/456(89.9%)では#423はまだ獲得されない(410 < 411)", Trophy.isEarned("trophy_423") === false);

applyActionsUpTo(379); // 32+379 = 411件 = ちょうど90%ライン
check("411件時点の総獲得数は411", currentEarnedTotal() === 411);
Trophy.evaluate({});
check("411/456(ちょうど90%超過の最小値)で#423が獲得される", Trophy.isEarned("trophy_423") === true);
const totalAfter423 = currentEarnedTotal(); // 411 + #423自身の1件 = 412
check("#423獲得直後の総獲得数は412(411+#423自身)", totalAfter423 === 412);
check("412件到達時点では#424(95%、434件必要)はまだ獲得されない", Trophy.isEarned("trophy_424") === false);

// ---- #424「殿堂入り」(95%、456件中434件必要)の境界値 ----
// 現在412件(32+379+#423)。433件(95%未満の最大値)になるまで、残り21件を積み増す
applyActionsUpTo(379 + 21); // 非common獲得数400件 → 総数 32+400+1(#423) = 433
Trophy.evaluate({});
check("433件時点では#424はまだ獲得されない(433 < 434)", Trophy.isEarned("trophy_424") === false && currentEarnedTotal() === 433);

applyActionsUpTo(379 + 22); // 非common獲得数401件 → 総数 32+401+1(#423) = 434 ちょうど
Trophy.evaluate({});
check("434件時点で#424(殿堂入り)が獲得される(ちょうど95%超過の最小値)", Trophy.isEarned("trophy_424") === true && currentEarnedTotal() === 435);

// ---- #425「世界の真理」(自分自身を除く全件、455件。プロフィール・シェア
// 関連トロフィー4種類も対象に含める仕様どおり、自己除外以外の特例は無い)----
applyActionsUpTo(421); // 残りの非common全件(20件)を獲得
Trophy.evaluate({});
const finalSummary = Trophy.getProgressSummary();
check("最終的に456/456(100%)に到達した", finalSummary.earnedCount === 456 && finalSummary.totalCount === 456);
check("#425(世界の真理)が連鎖判定の結果として獲得される(自己参照なし)", Trophy.isEarned("trophy_425") === true);
check("100%到達時のtruncatedPercentは厳密に100.0", Trophy.truncatedPercent(finalSummary.earnedCount, finalSummary.totalCount) === 100);

console.log(`\n合計: ${pass + fail}件 / 成功: ${pass}件 / 失敗: ${fail}件`);
process.exit(fail > 0 ? 1 : 0);
