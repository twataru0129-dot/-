// ==========================================================
// iOS版の正式公開に向けた、設定値の確認(販売・課金対応 第4段階B-2、B-3)。
//
// 仮のIDや「試作版」の表記が残っていないかだけでなく、正式な値どうしが
// 食い違っていないことも確かめる。Android版は別の時期に公開するため、
// 仮のIDのままでもiOS版の判定には影響しない。ファイルは読むだけで、
// 書き換えない。
//
// 使い方: node tools/check-release-readiness.js
//   終了コード0: iOS版の設定がそろっている / 1: 残りがある
//   0でも、MANUAL_CHECKSの確認が終わるまでは公開できない
// ==========================================================
const fs = require("fs");
const path = require("path");
const { findOutdated, buildSite, loadAppInfo } = require("./build-support-site.js");

const ROOT = path.join(__dirname, "..");
const TRIAL_ID = "com.prototype.wfqapp";
const TRIAL_NAME = /試作版|prototype/i;
const ID_FORMAT = /^[A-Za-z][A-Za-z0-9-]*(\.[A-Za-z0-9-]+)+$/;

const PBXPROJ = "app/ios/App/App.xcodeproj/project.pbxproj";
const PLIST = "app/ios/App/App/Info.plist";
const STOREKIT = "app/ios/App/WFQStoreKitTest.storekit";
const ENTITLEMENT = "js/entitlement.js";
const APP_INFO = "js/app-info.js";

// 設定ファイルでは判定できない、公開前に必ず終える確認
const MANUAL_CHECKS = [
  "SandboxテストS1〜S10の全項目合格(承認待ち・拒否で完全版が解放されないことを含む)",
  "配布用ビルドでのオフライン起動(購入済み・未購入)",
  "iPhone・iPad本体での通信、シェア、写真への保存、日本語表示",
  "App Store Connectの登録内容(ID、価格、サポートURL、プライバシーの回答)",
  "公開したサポートページとプライバシーポリシーの内容とリンク",
];

const fileReader = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");

// patternの1つ目の( )に当たる値を、場所と一緒にすべて取り出す
function valuesOf(readFile, file, pattern) {
  const text = readFile(file);
  return [...text.matchAll(pattern)].map((m) => ({
    file, value: m[1], line: text.slice(0, m.index + m[0].lastIndexOf(m[1])).split("\n").length,
  }));
}

const plistValue = (key) => new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`, "g");

// 同じ値がそろうべき場所を調べる。countは見つかるはずの数
function checkIds(places, count) {
  if (places.length !== count) return [{ message: `設定の数が違う(${count}か所のはずが${places.length}か所)` }];
  const problems = places.filter((p) => !ID_FORMAT.test(p.value) || p.value.startsWith(TRIAL_ID) || TRIAL_NAME.test(p.value))
    .map((p) => ({ ...p, message: p.value.startsWith(TRIAL_ID) ? "仮のID" : "使えないID" }));
  if (!problems.length && new Set(places.map((p) => p.value)).size > 1) {
    return places.map((p) => ({ ...p, message: "ほかの場所と違うID" }));
  }
  // 一部だけ正式な値になっているときも、残りの仮のIDとして上で見つかる
  return problems;
}

function checkTrialName(readFile, files) {
  return files.flatMap((file) => readFile(file).split("\n")
    .map((value, i) => ({ file, line: i + 1, value: value.trim(), message: "「試作版」の表記" }))
    .filter(({ value }) => value.includes("試作版")));
}

function checkAppInfo(readFile) {
  const raw = Object.fromEntries(valuesOf(readFile, APP_INFO, /^ {4}(\w+: (?:null|"[^"\n]*")),/gm)
    .map((p) => [p.value.split(":")[0], { ...p, isNull: p.value.endsWith(": null") }]));
  const { values } = loadAppInfo(readFile);
  const problem = (key, label) => {
    const place = raw[key] || { file: APP_INFO };
    return { ...place, message: `${label}が${!raw[key] || place.isNull || / ""$/.test(place.value) ? "未確定" : "正しい形式でない"}` };
  };
  const required = {
    operatorName: "運営者名", privacyPolicyDate: "制定日", inquiryRetention: "お問い合わせの情報の保存期間",
    privacyPolicyUrl: "プライバシーポリシーの公開URL", appStoreUrl: "App StoreのURL",
  };
  const problems = Object.entries(required).filter(([key]) => !values[key]).map(([key, label]) => problem(key, label));
  // お問い合わせ先は、メールとフォームのどちらか一方でよい。書いた方の形式が
  // 正しくないときは、もう一方があっても知らせる
  const contacts = { contactEmail: "お問い合わせのメールアドレス", contactFormUrl: "お問い合わせフォームのURL" };
  const written = Object.keys(contacts).filter((key) => raw[key] && !raw[key].isNull && !/ ""$/.test(raw[key].value));
  if (!written.length) problems.push({ ...raw.contactEmail, file: APP_INFO, message: "お問い合わせ先(メールかフォーム)が未確定" });
  written.filter((key) => !values[key]).forEach((key) => problems.push(problem(key, contacts[key])));
  return problems;
}

function checkSupportSite(readFile) {
  const problems = findOutdated(readFile).map((file) => ({ file, message: "古いまま(node tools/build-support-site.js で作り直す)" }));
  if (buildSite(readFile).preview) problems.push({ file: "support-site/public/", message: "未確定の項目があり、公開前の確認用のまま" });
  return problems;
}

// iOS版の判定に使う項目。problemsがすべて空なら、設定はそろっている
function checkIos(readFile = fileReader) {
  const bundleIds = valuesOf(readFile, PBXPROJ, /PRODUCT_BUNDLE_IDENTIFIER = "?([^";]+)"?;/g);
  const productIds = [
    ...valuesOf(readFile, PLIST, plistValue("WFQFullVersionProductID")),
    ...valuesOf(readFile, ENTITLEMENT, /FULL_VERSION_PRODUCT_ID = "([^"]*)"/g),
    ...valuesOf(readFile, STOREKIT, /"productID" : "([^"]*)"/g),
  ];
  const displayNames = valuesOf(readFile, PLIST, plistValue("CFBundleDisplayName"));
  const shipped = ["index.html", "manifest.json", ENTITLEMENT, APP_INFO];
  return [
    { title: "アプリのID(Bundle ID)", problems: checkIds(bundleIds, 2) },
    { title: "商品ID", problems: checkIds(productIds, 3) },
    {
      title: "アプリ名と画面の「試作版」の表記",
      problems: [
        ...(displayNames.length === 1 && displayNames[0].value.trim() ? [] : [{ file: PLIST, message: "アプリ名が無い" }]),
        ...checkTrialName(readFile, [PLIST, ...shipped]),
      ],
    },
    { title: "運営者・お問い合わせ先・URL", problems: checkAppInfo(readFile) },
    { title: "サポートページとプライバシーポリシー", problems: checkSupportSite(readFile) },
  ];
}

// Android版の今の状態。iOS版の判定には使わない。一部だけ変わっていれば、
// iOSの切り替えで誤って変えた可能性があるため知らせる
function androidState(readFile = fileReader) {
  const ids = [
    ...valuesOf(readFile, "app/android/app/build.gradle", /(?:namespace = |applicationId )"([^"]*)"/g),
    ...valuesOf(readFile, "app/android/app/src/main/res/values/strings.xml", /<string name="(?:package_name|custom_url_scheme)">([^<]*)</g),
  ];
  const trial = ids.filter((p) => p.value === TRIAL_ID).length;
  if (ids.length === 4 && trial === 4) return "仮のIDのまま(iOS版の公開には影響しない)";
  if (ids.length === 4 && trial === 0 && new Set(ids.map((p) => p.value)).size === 1) return "正式なIDに変更済み";
  return "注意: IDがそろっていない(iOSの切り替えで誤って変えていないか確認)";
}

if (require.main === module) {
  const result = checkIos();
  const total = result.reduce((n, r) => n + r.problems.length, 0);
  console.log("【iOS版の設定】");
  for (const { title, problems } of result) {
    console.log(`\n${problems.length ? "×" : "○"} ${title}${problems.length ? `: 残り${problems.length}件` : ""}`);
    for (const p of problems) console.log(`  ${[p.file, p.line].filter(Boolean).join(":")}  ${p.message}${p.value ? `  ${p.value.slice(0, 70)}` : ""}`);
  }
  console.log(`\n【参考】Android版: ${androidState()}`);
  console.log("  app/capacitor.config.tsとapp/package.jsonの試作用の名前は、iPhoneに表示されず、IDにも使われないため、判定に含めない");
  console.log(total ? `\n判定: iOS版はまだ公開できません(設定の残り${total}件)。`
    : "\n判定: iOS版の設定はそろいました。公開には、次の確認もすべて必要です。");
  console.log(`\n【このツールでは判定できない、公開前に必須の確認】\n${MANUAL_CHECKS.map((c) => `  - ${c}`).join("\n")}`);
  process.exit(total ? 1 : 0);
}

module.exports = { MANUAL_CHECKS, checkIos, androidState, fileReader };
