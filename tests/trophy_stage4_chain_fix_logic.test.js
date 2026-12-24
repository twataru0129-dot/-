// ==========================================================
// 販売前総合品質点検 第4段階(TR-01)専用テスト。
// js/trophy.js evaluatePuzzleAnswer / evaluateSevenWonderAnswer の修正:
// 通常謎解き126問全問正解(#393ミステリーハンター獲得)・世界7不思議
// 7問全問正解(#394全知全能の神獲得)の「その瞬間」に、連鎖的に解放される
// 共通トロフィー(#422「全知の探究者」→#425「世界の真理」等)が、修正前は
// 一切判定されず、別の判定(アプリ再起動時の救済)が走るまで獲得が遅延
// していた不具合の修正を検証する。
//
// 証跡との対応: /root配下の監査ZIP(chain_reproduction.json・
// edge_results.json)が確認した再現条件を、本番コード(evaluatePuzzleAnswer/
// evaluateSevenWonderAnswer)を直接呼び出す形でそのまま再現する(判定の
// バイパスではない)。対象外の前提トロフィー(#393・#394・#422・#425・
// 403自身以外すべて)は、既存のtrophy_common_full_conquest.test.jsと同じ
// 手法(TrophyModule.awardIfNew()による正規の獲得経路の直接呼び出し)で
// 事前に満たす。#393・#394・#422・#425自身を直接awardすることは一切
// 行わず、必ず実際のcheck関数による連鎖判定だけで獲得させる。
//
// 実行方法: node tests/trophy_stage4_chain_fix_logic.test.js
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
  const warnings = [];
  sandbox.console = {
    assert(cond, ...m) { if (!cond) assertFailures.push(m.join(" ")); },
    warn(...m) { warnings.push(m.join(" ")); },
    log() {},
  };
  sandbox.document = { addEventListener() {}, dispatchEvent() {}, getElementById() { return null; }, querySelector() { return null; } };
  seedSandboxProfileRegistry(sandbox);
  vm.createContext(sandbox);
  let code = "";
  FILES.forEach((f) => { code += fs.readFileSync(path.join(ROOT, f), "utf8") + "\n"; });
  code += "\nvar __exports__ = { TrophyModule: TrophyModule, Storage: Storage };";
  vm.runInContext(code, sandbox, { filename: "bundle.js" });
  return { Trophy: sandbox.__exports__.TrophyModule, Storage: sandbox.__exports__.Storage, assertFailures, warnings };
}

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name); }
}

// 共通トロフィー35種類以外の全獲得単位を正規の経路(awardIfNew)で満たす。
// exceptNumbers自身・その依存関係上まだ満たせないもの(394/422/425/393等)
// はここでは一切触れない(呼び出し側がexceptNumbersで明示的に除外する)
function awardAllExcept(Trophy, exceptNumbers) {
  const exceptSet = new Set(exceptNumbers);
  Trophy.getAllDefinitions().forEach((d) => {
    if (exceptSet.has(d.number)) return;
    if (Trophy.isDualSplitCardNumber(d.number)) {
      Trophy.awardIfNew(d.id, "flag");
      Trophy.awardIfNew(d.id, "capital");
    } else {
      Trophy.awardIfNew(d.id);
    }
  });
}

// ========================================================
// シナリオ1: 世界7不思議の最後の1問(#394全知全能の神のトリガー)に正解した
// 「その瞬間」に、#422「全知の探究者」→#425「世界の真理」が連鎖的に即時
// 付与されること。監査証跡edge_results.jsonの"ultimate-trophy-last-wonder"
// と同じ前提条件(452/456)を再現する
// ========================================================
{
  const { Trophy, Storage, assertFailures } = freshSandbox();
  check("シナリオ1 前提: trophy.js自己検証にエラーがない", assertFailures.length === 0);

  const wonders = Trophy.getAllDefinitions().filter((d) => d.mode === "sevenWonder" && d.number !== Trophy.MYSTERY_HUNTER_NUMBER && d.number !== Trophy.OMNISCIENT_GOD_NUMBER);
  const lastWonder = wonders[wonders.length - 1];
  // 監査証跡と同じ除外条件(394/422/425/最後の1問の自身の番号、および
  // 101〜112番は対象外とする既存の除外範囲)で、他すべてを正規経路で満たす
  const exceptNumbers = [394, 422, 425, lastWonder.number];
  for (let n = 101; n <= 112; n++) exceptNumbers.push(n);
  awardAllExcept(Trophy, exceptNumbers);
  ["beginner", "challenger", "traveler", "expert", "master", "legend"].forEach((id) => {
    Storage.awardTitleIfNew(id, "flag");
    Storage.awardTitleIfNew("cap_" + id, "capital");
  });

  const before = Trophy.getProgressSummary();
  check("シナリオ1 前提: 事前状態が452/456(監査証跡と一致)", before.earnedCount === 452 && before.totalCount === 456);
  check("シナリオ1 前提: #422はまだ未獲得", Trophy.isEarned("trophy_422") === false);
  check("シナリオ1 前提: #425はまだ未獲得", Trophy.isEarned("trophy_425") === false);

  // 最後の1問に正解する「その1回の呼び出し」だけを見る(本番コードの
  // 実際の呼び出し経路と同じ。393/394/422/425は一切直接awardしていない)
  const result = Trophy.evaluateSevenWonderAnswer({ questionId: lastWonder.puzzleQuestionId || lastWonder.id, correct: true });

  check("シナリオ1: この1回の呼び出しで#394が即時獲得される", result.awardedIds.includes("trophy_394"));
  check("シナリオ1(修正の核心): この同じ1回の呼び出しで#422も即時獲得される(修正前は未獲得のままだった)", result.awardedIds.includes("trophy_422"));
  check("シナリオ1(修正の核心): この同じ1回の呼び出しで#425も即時獲得される(修正前は未獲得のままだった)", result.awardedIds.includes("trophy_425"));
  // 連鎖の順序: 422が425より先に配列へ積まれること(425は422の後にしか
  // 満たされ得ないため、evaluateCommonTrophiesChainの反復順序としても必然)
  check("シナリオ1: 獲得順序が#422→#425の順になっている", result.awardedIds.indexOf("trophy_422") < result.awardedIds.indexOf("trophy_425"));
  check("シナリオ1: 最終的に456/456(取りこぼしなし)", Trophy.getProgressSummary().earnedCount === 456);
  check("シナリオ1: 以後、追加の救済呼び出しをしても新規獲得は無い(既に取りこぼしていない証拠)", Trophy.evaluateCommonTrophiesCatchUp().length === 0);
}

// ========================================================
// シナリオ1の否定側(過検出防止): 条件が1つでも不足していれば、最後の
// 1問に正解しても#422・#425は付与されないこと
// ========================================================
{
  const { Trophy, Storage } = freshSandbox();
  const wonders = Trophy.getAllDefinitions().filter((d) => d.mode === "sevenWonder" && d.number !== Trophy.MYSTERY_HUNTER_NUMBER && d.number !== Trophy.OMNISCIENT_GOD_NUMBER);
  const lastWonder = wonders[wonders.length - 1];
  const exceptNumbers = [394, 422, 425, lastWonder.number];
  for (let n = 101; n <= 112; n++) exceptNumbers.push(n);
  // 追加で、全知の探究者の構成要素の1つ(世界図鑑専用トロフィー)も
  // あえて未獲得のままにしておく(条件不足の再現)
  const encyclopediaSample = Trophy.getAllDefinitions().find((d) => d.mode === "encyclopedia");
  exceptNumbers.push(encyclopediaSample.number);
  awardAllExcept(Trophy, exceptNumbers);
  ["beginner", "challenger", "traveler", "expert", "master", "legend"].forEach((id) => {
    Storage.awardTitleIfNew(id, "flag");
    Storage.awardTitleIfNew("cap_" + id, "capital");
  });

  const result = Trophy.evaluateSevenWonderAnswer({ questionId: lastWonder.puzzleQuestionId || lastWonder.id, correct: true });
  check("シナリオ1否定側: #394は獲得されるが条件不足のため#422は付与されない", result.awardedIds.includes("trophy_394") && !result.awardedIds.includes("trophy_422"));
  check("シナリオ1否定側: #425も付与されない", !result.awardedIds.includes("trophy_425"));
}

// ========================================================
// シナリオ2: 通常謎解き126問全問正解(#393ミステリーハンターのトリガー)の
// 「その瞬間」に、#422「全知の探究者」(世界図鑑・謎解き・世界7不思議の
// すべてのトロフィーを獲得、という純粋にカテゴリー完了だけで判定される
// 条件。累計獲得数のような他の連鎖(#395〜402)に巻き込まれて偶然満たされる
// ことがなく、393自身の連鎖を単独で切り分けられる)が連鎖的に即時付与
// されること。
// 世界7不思議(#394)は、evaluateSevenWonderAnswer()経由で先に(実際の
// 判定関数を使って)正規に獲得させておく。isAllSevenWondersEarned()は
// 393の状態を一切参照しないため、通常謎解きが126問未満の時点でも本物の
// 判定として成立する(UI側の解放順序の都合を切り離した、trophy.js単体の
// 検証)
// ========================================================
{
  const { Trophy } = freshSandbox();
  const puzzles = Trophy.getAllDefinitions().filter((d) => d.mode === "puzzle");
  check("シナリオ2 前提: 通常謎解きが126件存在する", puzzles.length === 126);
  const lastPuzzle = puzzles[puzzles.length - 1];
  const otherPuzzles = puzzles.slice(0, -1);
  const wonders = Trophy.getAllDefinitions().filter((d) => d.mode === "sevenWonder" && d.number !== Trophy.MYSTERY_HUNTER_NUMBER && d.number !== Trophy.OMNISCIENT_GOD_NUMBER);
  const encyclopedia = Trophy.getAllDefinitions().filter((d) => d.mode === "encyclopedia");

  // 世界図鑑20件を正規経路(awardIfNew)で満たす
  encyclopedia.forEach((d) => Trophy.awardIfNew(d.id));
  // 世界7不思議7問全問を、実際の判定関数(evaluateSevenWonderAnswer)で
  // 正解させる(#394も同じ経路で正規に獲得される)
  wonders.forEach((d) => Trophy.evaluateSevenWonderAnswer({ questionId: d.puzzleQuestionId, correct: true }));
  check("シナリオ2 前提: #394は正規に獲得済み", Trophy.isEarned("trophy_394") === true);
  // 他125問を正規の判定経路(evaluatePuzzleAnswer)で実際に正解させる
  // (バイパスではない。#393の実際の条件(isAllNormalPuzzlesEarned)は
  // この125問+最後の1問がすべて揃って初めて満たされる)
  otherPuzzles.forEach((d) => {
    Trophy.evaluatePuzzleAnswer({ questionId: d.puzzleQuestionId, correct: true });
  });
  check("シナリオ2 前提: #393はまだ未獲得(最後の1問が残っている)", Trophy.isEarned("trophy_393") === false);
  check("シナリオ2 前提: #422はまだ未獲得(世界7不思議の#393が欠けている)", Trophy.isEarned("trophy_422") === false);

  const result = Trophy.evaluatePuzzleAnswer({ questionId: lastPuzzle.puzzleQuestionId, correct: true });
  check("シナリオ2: 最後の1問の正解で#393が即時獲得される", result.awardedIds.includes("trophy_393"));
  check("シナリオ2(修正の核心): 同じ1回の呼び出しで#422も即時獲得される(修正前はこの呼び出しでは未獲得のままだった)", result.awardedIds.includes("trophy_422"));
  check("シナリオ2: #422が実際に保存されている", Trophy.isEarned("trophy_422") === true);
  check("シナリオ2: 以後、追加の救済呼び出しをしても新規獲得は無い", Trophy.evaluateCommonTrophiesCatchUp().length === 0);
}

// ========================================================
// シナリオ2の否定側: 世界図鑑・世界7不思議の前提条件を満たしていない
// 状態で最後の1問に正解しても、#393は獲得されるが#422は付与されないこと
// ========================================================
{
  const { Trophy } = freshSandbox();
  const puzzles = Trophy.getAllDefinitions().filter((d) => d.mode === "puzzle");
  const lastPuzzle = puzzles[puzzles.length - 1];
  const otherPuzzles = puzzles.slice(0, -1);
  otherPuzzles.forEach((d) => { Trophy.evaluatePuzzleAnswer({ questionId: d.puzzleQuestionId, correct: true }); });
  check("シナリオ2否定側 前提: #394(世界7不思議)は未獲得のまま", Trophy.isEarned("trophy_394") === false);

  const result = Trophy.evaluatePuzzleAnswer({ questionId: lastPuzzle.puzzleQuestionId, correct: true });
  check("シナリオ2否定側: #393は獲得されるが、条件不足のため#422は付与されない", result.awardedIds.includes("trophy_393") && !result.awardedIds.includes("trophy_422"));
  check("シナリオ2否定側: #422は実際に未保存のまま", Trophy.isEarned("trophy_422") === false);
}

console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
process.exit(fail > 0 ? 1 : 0);
