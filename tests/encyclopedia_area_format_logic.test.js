// ==========================================================
// 世界図鑑 面積表示統一仕様(world_encyclopedia_area_format_spec.md)の
// ロジック層専用テスト。js/encyclopedia.jsをNodeのvmモジュールで
// ロードし(DOM不要)、formatAreaDisplayForTest/formatAreaRatioForTest
// (テスト専用アクセサ)を直接呼んで、境界値・異常値を含む仕様全体を
// 検証する。実データ(全81か国)の検証はworld_encyclopedia_area_format_validation.csv
// を生成する別スクリプトで行うため、ここでは実データに存在しない
// 境界値(1km²未満、日本と同じ面積等)も含めて網羅する。
// 依存パッケージ不要(node tests/playwright_encyclopedia_area_format.test.js で実行)。
// ==========================================================
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const JAPAN_AREA_KM2 = 377973.68;

function freshSandbox() {
  const sandbox = {};
  sandbox.window = sandbox;
  sandbox.document = {
    addEventListener() {},
    dispatchEvent() {},
    getElementById() { return null; },
    querySelector() { return null; },
    createElementNS() { return { setAttribute() {}, appendChild() {} }; },
  };
  sandbox.console = console;
  vm.createContext(sandbox);
  const files = ["js/countries.js", "js/map-regions.js", "js/encyclopedia.js"];
  let code = "";
  files.forEach((f) => { code += fs.readFileSync(path.join(ROOT, f), "utf8") + "\n"; });
  code += "\nvar __exports__ = { EncyclopediaModule: EncyclopediaModule };";
  vm.runInContext(code, sandbox, { filename: "bundle.js" });
  return sandbox.__exports__;
}

let pass = 0;
let fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name); }
}

const { EncyclopediaModule } = freshSandbox();
const formatAreaDisplay = EncyclopediaModule.formatAreaDisplayForTest;
const formatAreaRatio = EncyclopediaModule.formatAreaRatioForTest;

// ---------- 不正な入力値(異常値)は面積カード自体を安全に非表示にできる
// よう、必ず空文字列を返すこと ----------
const invalidInputs = [0, -1, -100, NaN, Infinity, -Infinity, "100", undefined, null, {}, [], true];
invalidInputs.forEach((v) => {
  check(`異常値 formatAreaDisplay(${JSON.stringify(v)}) は空文字列を返す`, formatAreaDisplay(v) === "");
  check(`異常値 formatAreaRatio(${JSON.stringify(v)}) は空文字列を返す`, formatAreaRatio(v) === "");
});

// ---------- 1km²未満の極小国(今後の登録を想定。バチカン市国相当) ----------
check("1km²未満(0.49km², バチカン市国相当): 0km²にならず「約0.49km²」", formatAreaDisplay(0.49) === "約0.49km²");
check("1km²未満(0.1km²): 「約0.1km²」", formatAreaDisplay(0.1) === "約0.1km²");
check("1km²未満(0.01km²): 0に丸まらず有効桁を維持", formatAreaDisplay(0.01) === "約0.01km²");

// ---------- 1km²の前後(表示区分の境界) ----------
check("1km²未満側(0.9km²)は万表記にならない", formatAreaDisplay(0.9) === "約0.9km²");
check("1km²ちょうどはkm²表記(約1km²)", formatAreaDisplay(1) === "約1km²");
check("1km²をわずかに超える(1.1km²)はkm²表記", formatAreaDisplay(1.1) === "約1.1km²");

// ---------- 10,000km²の前後(万km²表記への切り替え境界) ----------
check("10,000km²未満(9,999.9km²)はkm²表記・桁区切りあり", formatAreaDisplay(9999.9) === "約9,999.9km²");
check("10,000km²ちょうどは万km²表記(約1万km²)", formatAreaDisplay(10000) === "約1万km²");
check("10,000km²をわずかに超える(10,000.1km²)は万km²表記", formatAreaDisplay(10000.1) === "約1万km²");

// ---------- 桁区切り(1,000km²以上、万の整数部が1,000以上の場合) ----------
check("1,000km²以上はkm²表記に桁区切りが付く(約1,862km²)", formatAreaDisplay(1862) === "約1,862km²");
check("万km²の整数部が1,000以上になる超大国でも桁区切りが付く", formatAreaDisplay(17098242) === "約1,709.8万km²");

// ---------- 日本の約半分の面積 ----------
{
  const half = JAPAN_AREA_KM2 * 0.5;
  check("日本の約半分の面積は分数表記(約1/2)", formatAreaRatio(half) === "約1/2");
}

// ---------- 日本と面積が近い国(例: 日本の約0.8倍) ----------
{
  const near = JAPAN_AREA_KM2 * 0.8;
  const r = formatAreaRatio(near);
  check("日本と近い面積(0.8倍相当)は無理に分数化せず小数倍率表記", /^約[0-9.]+倍$/.test(r));
}

// ---------- 日本と同じ面積 ----------
check("日本と全く同じ面積は「約1倍」", formatAreaRatio(JAPAN_AREA_KM2) === "約1倍");
check("日本よりわずかに大きい(1.001倍)も「約1倍」付近に丸まる", formatAreaRatio(JAPAN_AREA_KM2 * 1.001) === "約1倍");

// ---------- 日本より大きい国 ----------
check("日本の約1.99倍相当は「約1.99倍」", formatAreaRatio(JAPAN_AREA_KM2 * 1.9913) === "約1.99倍");
check("日本の約26倍相当(実測した米国の比率)は「約26倍」", formatAreaRatio(9833517) === "約26倍");

// ---------- 非常に大きな国(ロシア相当) ----------
{
  const r = formatAreaRatio(17098242);
  check("非常に大きな国(ロシア相当、約45倍)は分数化されず小数倍率表記", /^約[0-9.]+倍$/.test(r));
}

// ---------- 分母を整数にすると誤差が大きくなる場合(相対誤差2%以内を維持) ----------
// 許容誤差2%の正式な定義は「分母同士の相対誤差」ではなく、「原数値から
// 計算した正確な面積比」と「丸めた分母から逆算した、実際に表示される
// 面積比」との相対誤差であることに注意(以下のerr計算もこれに合わせる)
{
  // 1/13.333... のような、きりの良い整数に丸めると誤差が大きくなるケース
  const km2 = JAPAN_AREA_KM2 / 13.333;
  const ratio = km2 / JAPAN_AREA_KM2;
  const r = formatAreaRatio(km2);
  const m = r.match(/^約1\/([0-9,.]+)$/);
  check("分母の丸めで相対誤差2%を超える場合、小数を含む分母を採用する", !!m);
  if (m) {
    const denom = parseFloat(m[1].replace(/,/g, ""));
    const impliedRatio = 1 / denom;
    const err = Math.abs(impliedRatio - ratio) / ratio;
    check(`採用した分母から逆算した面積比の相対誤差が2%以内(実測${(err * 100).toFixed(2)}%)`, err <= 0.02);
  }
}

// ---------- 「分母同士の相対誤差」と「面積比の相対誤差」の定義の違いにより
// 結果が変わる具体例(実際に差異が生じるkm2で、面積比基準の正しい判定に
// なっていることを確認する) ----------
{
  // km2≈3368のとき、分母同士の誤差基準では「1/110」(面積比の誤差2.02%、
  // 2%超過)を採用してしまうが、面積比基準では「1/112」(誤差0.20%)が
  // 正しく採用される
  const km2 = 3368;
  const ratio = km2 / JAPAN_AREA_KM2;
  const r = formatAreaRatio(km2);
  const m = r.match(/^約1\/([0-9,.]+)$/);
  check("分母同士の誤差基準と面積比基準で結果が分かれる具体例でも分数表記になる", !!m);
  if (m) {
    const denom = parseFloat(m[1].replace(/,/g, ""));
    const impliedRatio = 1 / denom;
    const err = Math.abs(impliedRatio - ratio) / ratio;
    check(`面積比基準の相対誤差が正しく2%以内に収まる(採用分母=${denom}、実測${(err * 100).toFixed(3)}%)`, err <= 0.02);
    check("面積比基準で正しい分母(112)が採用され、誤差の大きい110は採用されない", denom === 112);
  }
}

// ---------- 0.5倍付近(分数⇔小数表記の切替境界)を細かく走査し、
// 採用される表記がいずれも面積比基準で相対誤差2%を超えないことを確認 ----------
{
  let maxErr = 0, maxAtRatio = null;
  for (let r1000 = 450; r1000 <= 500; r1000 += 1) {
    const ratio = r1000 / 1000;
    const km2 = ratio * JAPAN_AREA_KM2;
    const disp = formatAreaRatio(km2);
    const mFrac = disp.match(/^約1\/([0-9,.]+)$/);
    const mDec = disp.match(/^約([0-9,.]+)倍$/);
    let implied;
    if (mFrac) implied = 1 / parseFloat(mFrac[1].replace(/,/g, ""));
    else if (mDec) implied = parseFloat(mDec[1].replace(/,/g, ""));
    const err = Math.abs(implied - ratio) / ratio;
    if (err > maxErr) { maxErr = err; maxAtRatio = ratio; }
  }
  check(`0.5倍付近(0.45〜0.50)を細かく走査しても面積比の相対誤差が2%を超えない(最大${(maxErr * 100).toFixed(3)}%、ratio=${maxAtRatio})`, maxErr <= 0.02);
}

// ---------- 分母の桁区切り(大きな分母) ----------
{
  const km2 = 61.2; // サンマリノ相当
  const r = formatAreaRatio(km2);
  check("大きな分母には桁区切りが付く(サンマリノ相当)", /^約1\/[0-9]{1,3}(,[0-9]{3})+$/.test(r));
}

// ---------- 分数表記の相対誤差が全体として2%以内であることの網羅確認 ----------
{
  let maxErr = 0;
  for (let km2 = 1; km2 < JAPAN_AREA_KM2 * 0.5; km2 += 997) {
    const ratio = km2 / JAPAN_AREA_KM2;
    const r = formatAreaRatio(km2);
    const m = r.match(/^約1\/([0-9,.]+)$/);
    if (!m) continue;
    const denom = parseFloat(m[1].replace(/,/g, ""));
    const implied = 1 / denom;
    const err = Math.abs(implied - ratio) / ratio;
    if (err > maxErr) maxErr = err;
  }
  check(`分数表記を網羅的に走査しても相対誤差が2%を超えない(最大${(maxErr * 100).toFixed(3)}%)`, maxErr <= 0.02);
}

// ---------- 丸めによって0km²・0万km²にならないことの確認 ----------
check("0.001km²でも0km²にならない", formatAreaDisplay(0.001) !== "" && !/約0km²$/.test(formatAreaDisplay(0.001)));
check("9,999km²は0万km²にならない(km²表記のまま)", !/約0万km²/.test(formatAreaDisplay(9999)));

// ---------- 実データ(cv・cy)の修正結果の再確認 ----------
check("カーボベルデ相当(4,033km²)は万km²に丸めず「約4,033km²」", formatAreaDisplay(4033) === "約4,033km²");
check("キプロス相当(9,251km²)は万km²に丸めず「約9,251km²」", formatAreaDisplay(9251) === "約9,251km²");

console.log(`\nTotal: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
process.exitCode = fail > 0 ? 1 : 0;
