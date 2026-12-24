// ==========================================================
// tests/_trophy_logic_vm_fixture.js(TEST-01修正)自身の検証。
//
// 既存トロフィーロジックテスト15ファイルに加えた「VMサンドボックスへ
// 実在プロフィール(p1)をあらかじめ登録しておく」という共通フィクスチャが、
// 本番js/storage.jsの削除済みプロフィール保護(safeSet()の書込み拒否)を
// 弱めてしまっていないことを、対照実験で直接確認する。
//
// 実行方法: node tests/trophy_logic_vm_fixture_safety.test.js
// ==========================================================
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { seedSandboxProfileRegistry } = require("./_trophy_logic_vm_fixture");

const ROOT = path.join(__dirname, "..");
const FILES = [
  "js/countries.js",
  "js/puzzle-questions.js",
  "js/seven-wonders-questions.js",
  "js/map-regions.js",
  "js/capital-display.js",
  "js/encyclopedia-data.js",
  "js/profile.js", "js/storage.js",
  "js/trophy.js",
];

let pass = 0;
let fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name); }
}

// registryJson: サンドボックス起動前にwfq_v1_profilesへ書き込む値(省略時は何も書かない=従来どおり登録簿が空のまま)
function buildSandbox(registryJson) {
  const sandbox = {};
  sandbox.window = sandbox;
  sandbox.localStorage = (function () {
    let store = {};
    return {
      getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem(k, v) { store[k] = String(v); },
      removeItem(k) { delete store[k]; },
      clear() { store = {}; },
    };
  })();
  sandbox.console = { assert() {}, warn() {}, log() {} };
  sandbox.document = { addEventListener() {}, dispatchEvent() {}, getElementById() { return null; }, querySelector() { return null; } };
  if (registryJson) sandbox.localStorage.setItem("wfq_v1_profiles", registryJson);
  vm.createContext(sandbox);
  let code = "";
  FILES.forEach((f) => { code += fs.readFileSync(path.join(ROOT, f), "utf8") + "\n"; });
  code += "\nvar __exports__ = { TrophyModule: TrophyModule, Storage: Storage };";
  vm.runInContext(code, sandbox, { filename: "bundle.js" });
  return { Trophy: sandbox.__exports__.TrophyModule, Storage: sandbox.__exports__.Storage, localStorage: sandbox.localStorage };
}

function seededRegistryJson() {
  // _trophy_logic_vm_fixture.jsと全く同じ値を、buildSandbox()へ渡す形で再利用する
  const dummy = { localStorage: { setItem(k, v) { dummy._json = v; } } };
  seedSandboxProfileRegistry(dummy);
  return dummy._json;
}

// ---- 対照1: 共通フィクスチャでseedした正常なプロフィール(p1)では、通常どおり保存できる ----
{
  const { Trophy, Storage, localStorage } = buildSandbox(seededRegistryJson());
  check("対照1: seed済みの正常なプロフィール(p1)はisOwnProfileDeleted()=false", Storage.isOwnProfileDeleted() === false);
  const anyId = Trophy.getAllDefinitions().find((d) => !Trophy.isDualSplitCardNumber(d.number)).id;
  const awarded = Trophy.awardIfNew(anyId);
  check("対照1必須: 正常なプロフィールではawardIfNewが成功する(フィクスチャが保護を壊していない)", awarded === true);
  check("対照1必須: 実際にtrophy_earnedキーへ保存されている", localStorage.getItem("wfq_v1_p1_trophy_earned") !== null);
}

// ---- 対照2: 登録簿が「削除済み」を模した状態(activeProfileIdはp1のままだが、profiles配列が空)では、保存が拒否される ----
{
  const deletedRegistry = JSON.stringify({ version: 1, nextSeq: 2, activeProfileId: "p1", profiles: [] });
  const { Trophy, Storage, localStorage } = buildSandbox(deletedRegistry);
  check("対照2必須: p1がprofiles配列に存在しない場合、isOwnProfileDeleted()=true", Storage.isOwnProfileDeleted() === true);
  const anyId = Trophy.getAllDefinitions().find((d) => !Trophy.isDualSplitCardNumber(d.number)).id;
  const awarded = Trophy.awardIfNew(anyId);
  check("対照2必須: 削除済み(登録簿に存在しない)プロフィールではawardIfNewが拒否される", awarded === false);
  check("対照2必須: trophy_earnedキーへ書き込まれない", localStorage.getItem("wfq_v1_p1_trophy_earned") === null);
}

// ---- 対照3: プロフィールが1件も無い("_pending")従来どおりの状態でも、保存は引き続き拒否される(第3回評価ZIPの再現対象) ----
{
  const { Trophy, Storage, localStorage } = buildSandbox(null);
  check("対照3: プロフィール登録簿が空の場合、isOwnProfileDeleted()=true(_pendingは実在しない)", Storage.isOwnProfileDeleted() === true);
  const anyId = Trophy.getAllDefinitions().find((d) => !Trophy.isDualSplitCardNumber(d.number)).id;
  const awarded = Trophy.awardIfNew(anyId);
  check("対照3: プロフィール未作成状態でもawardIfNewは拒否される(従来どおり)", awarded === false);
  check("対照3: _pending宛のキーへ書き込まれない", localStorage.getItem("wfq_v1__pending_trophy_earned") === null);
}

console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
process.exit(fail > 0 ? 1 : 0);
