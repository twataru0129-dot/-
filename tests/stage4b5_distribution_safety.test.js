// 販売・課金対応 第4段階B-5: 開発専用の機能が、配布用ビルド・Web版・Android版に
// 混ざらないことの確認。ブラウザは使わない。
//
// Swiftのコンパイルと、実際のアプリの中身は、ここでは確かめられない。
// 判定の単体テストは tests/swift/refund_gate/main.swift、作ったアプリの確認は
// tools/check-ios-build.js で行う。
//
// 実行方法: node tests/stage4b5_distribution_safety.test.js
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { checkIosBuild, signingNote } = require("../tools/check-ios-build.js");

const ROOT = path.join(__dirname, "..");
const IOS = "app/ios/App";
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name, detail === undefined ? "" : JSON.stringify(detail)); }
}

function walk(dir) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full, { withFileTypes: true }).flatMap((e) => {
    if (["node_modules", "www", "build", ".git", "public"].includes(e.name)) return [];
    const p = `${dir}/${e.name}`;
    return e.isDirectory() ? walk(p) : [p];
  });
}

// DEBUGを定義しないコンパイルで残る行だけを返す
function releaseSource(source) {
  const stack = [];
  const kept = source.split("\n").filter((line) => {
    const t = line.trim();
    if (t.startsWith("#if")) { stack.push(t === "#if DEBUG" ? "debug" : "other"); return false; }
    if (t === "#else" && stack.at(-1) === "debug") { stack[stack.length - 1] = "release"; return false; }
    if (t === "#else" && stack.at(-1) === "release") throw new Error("#elseが重なっている");
    if (t === "#endif") { if (!stack.length) throw new Error("#endifが多い"); stack.pop(); return false; }
    return !stack.includes("debug");
  });
  if (stack.length) throw new Error("#endifが足りない");
  return kept.join("\n");
}
const withoutComments = (source) => source.replace(/^\s*\/\/.*$/gm, "");

// ---------- 1. 返金テストのコード ----------
const swiftFiles = walk(`${IOS}/App`).filter((f) => f.endsWith(".swift"));
const gate = read(`${IOS}/App/WFQSandboxRefundGate.swift`);
const refund = read(`${IOS}/App/WFQSandboxRefundTest.swift`);
check("1-1 返金テストの2ファイルは、配布用のコンパイルでは空になる",
  [gate, refund].every((s) => releaseSource(s).trim() === ""));
const releaseLeaks = swiftFiles.filter((f) => /Refund|refund/.test(releaseSource(read(f))));
check("1-2 配布用のコンパイルで残るSwiftのどこにも、返金の申請が無い", swiftFiles.length === 9 && releaseLeaks.length === 0, { count: swiftFiles.length, releaseLeaks });
const requests = swiftFiles.flatMap((f) => (read(f).match(/beginRefundRequest|refundRequestSheet/g) || []).map(() => path.basename(f)));
check("1-3 返金を申請する場所は1か所だけ", requests.join() === "WFQSandboxRefundTest.swift", requests);
const requestBody = withoutComments(refund.slice(refund.indexOf("private func requestRefund()")));
check("1-4 申請の直前に取引を読み直し、条件を満たさなければ申請しない",
  /await readLatest\(\)\s+guard let transaction, refusal == nil else \{[\s\S]*?return\s+\}[\s\S]*beginRefundRequest/.test(requestBody));
check("1-5 環境は、App Storeが署名した取引の値がSandboxかどうかで判定する",
  refund.includes("isSandbox: transaction.environment == .sandbox,") && !/== \.xcode|!= \.production|== \.production/.test(refund));
check("1-6 条件は5つとも、満たさなければ断る",
  ["guard let candidate else", "guard candidate.isVerified else", "guard candidate.isSandbox else", "candidate.productID == productID else", "guard !candidate.isRevoked else"].every((s) => gate.includes(s)));
check("1-7 返金テストは、購入権利の判定や記録に触れない",
  !/WFQStoreManager\(|WFQEntitlementLedger|ledger|UserDefaults|\.finish\(|notifyListeners|CAPPlugin/.test(withoutComments(refund + gate)));
const view = read(`${IOS}/App/CapacitorView.swift`);
check("1-8 画面への組み込みは、開発用ビルドの1か所だけで、起動引数が無ければ何もしない",
  (view.match(/WFQSandboxRefundTest\.installIfRequested\(on: self\)/g) || []).length === 1 && !releaseSource(view).includes("sandboxRefundTest")
  && /guard WFQSandboxRefundGate\.isRequested\(by: ProcessInfo\.processInfo\.arguments\)/.test(refund));

// ---------- 2. Web版・Android版から届かない ----------
const webAndAndroid = ["index.html", "manifest.json", ...walk("js"), ...walk("css"), ...walk("app/android")]
  .filter((f) => /\.(html|js|css|json|java|kt|xml|gradle|properties)$/.test(f));
const reachable = webAndAndroid.filter((f) => /SandboxRefund|beginRefundRequest|refundRequest/i.test(read(f)));
check("2-1 Web版とAndroid版のどのファイルにも、返金テストへの入口が無い", webAndAndroid.length > 30 && reachable.length === 0, { count: webAndAndroid.length, reachable });
const methods = [...read(`${IOS}/App/WFQStoreKitPlugin.swift`).matchAll(/CAPPluginMethod\(name: "([^"]+)"/g)].map((m) => m[1]).sort();
check("2-2 JavaScriptから呼べる機能は、以前からの4つだけ", methods.join() === "getEntitlement,getProduct,purchase,restore", methods);

// ---------- 3. Xcodeの設定 ----------
const pbx = read(`${IOS}/App.xcodeproj/project.pbxproj`);
const configurations = [...pbx.matchAll(/isa = XCBuildConfiguration;[\s\S]*?\n\t\t\tname = (\w+);/g)].map((m) => ({ name: m[1], text: m[0] }));
const releases = configurations.filter((c) => c.name === "Release");
check("3-1 配布用の設定では、DEBUGが有効にならない",
  releases.length === 2 && releases.every((c) => !/\bDEBUG\b|-DDEBUG|ENABLE_TESTABILITY = YES|SWIFT_OPTIMIZATION_LEVEL = "-Onone"/.test(c.text))
  && releases.some((c) => c.text.includes('SWIFT_ACTIVE_COMPILATION_CONDITIONS = "";')));
const resources = pbx.slice(pbx.indexOf("isa = PBXResourcesBuildPhase"), pbx.indexOf("End PBXResourcesBuildPhase"));
check("3-2 StoreKitのローカルテスト設定を、アプリに入れない", resources.length > 0 && !/storekit/i.test(resources));
const sources = pbx.slice(pbx.indexOf("isa = PBXSourcesBuildPhase"), pbx.indexOf("End PBXSourcesBuildPhase"));
check("3-3 返金テストの2ファイルが、ビルド対象に1回ずつ入っている",
  ["Gate", "Test"].every((n) => sources.split(`WFQSandboxRefund${n}.swift in Sources`).length === 2));
const SCHEMES = `${IOS}/App.xcodeproj/xcshareddata/xcschemes`;
const schemes = Object.fromEntries(fs.readdirSync(path.join(ROOT, SCHEMES)).map((n) => [n.replace(".xcscheme", ""), read(`${SCHEMES}/${n}`)]));
check("3-4 共有スキームは3つ", Object.keys(schemes).sort().join() === "App-Release,App-SandboxRefundTest,App-StoreKitTest", Object.keys(schemes));
const launchConfig = (s) => (s.match(/<LaunchAction\s+buildConfiguration = "(\w+)"/) || [])[1];
const usesStoreKitFile = (s) => s.includes("StoreKitConfigurationFileReference");
const hasLaunchArgument = (s) => s.includes('argument = "-WFQSandboxRefundTest"');
const archivable = (s) => s.includes('buildForArchiving = "YES"');
check("3-5 返金テスト用のスキームは、開発用ビルドで起動し、ローカルテスト設定を使わず、アーカイブできない",
  launchConfig(schemes["App-SandboxRefundTest"]) === "Debug" && hasLaunchArgument(schemes["App-SandboxRefundTest"])
  && !usesStoreKitFile(schemes["App-SandboxRefundTest"]) && !archivable(schemes["App-SandboxRefundTest"]));
check("3-6 ローカルテスト用のスキームは、以前のまま(開発用ビルド・アーカイブ不可・返金テスト無し)",
  launchConfig(schemes["App-StoreKitTest"]) === "Debug" && usesStoreKitFile(schemes["App-StoreKitTest"])
  && !hasLaunchArgument(schemes["App-StoreKitTest"]) && !archivable(schemes["App-StoreKitTest"]));
check("3-7 配布用のスキームは、起動もアーカイブも配布用の設定で、テスト用の指定が無い",
  launchConfig(schemes["App-Release"]) === "Release" && /<ArchiveAction\s+buildConfiguration = "Release"/.test(schemes["App-Release"])
  && archivable(schemes["App-Release"]) && !usesStoreKitFile(schemes["App-Release"]) && !schemes["App-Release"].includes("CommandLineArgument"));

// ---------- 4. 診断ログ・デバッグ機能・仮の購入情報 ----------
const printing = swiftFiles.filter((f) => /\b(print|NSLog|debugPrint|dump|os_log|Logger)\(/.test(withoutComments(releaseSource(read(f))).replace(/CAPLog\.print\(/g, "")));
check("4-1 配布用のコンパイルで残るSwiftに、独自のログ出力が無い", printing.length === 0, printing);
const capacitorConfig = read("app/capacitor.config.ts");
check("4-2 Capacitorの設定に、WebViewのデバッグ・配布用でのログ・開発用サーバーの指定が無い",
  !/webContentsDebuggingEnabled|loggingBehavior|server\s*:|\burl\s*:/.test(capacitorConfig));
check("4-3 Swiftで、WebViewのデバッグを有効にしていない", swiftFiles.every((f) => !/isInspectable|isWebDebuggable/.test(read(f))));
const entitlement = read("js/entitlement.js");
const exported = entitlement.slice(entitlement.lastIndexOf("  return {"));
check("4-4 購入状態を書き換える入口が、公開している機能に無い",
  (exported.match(/^ {4}(\w+),$/gm) || []).length === 12 && !/set[A-Z]|unlock|grant|mock|debug|ForTest/i.test(exported), exported);
check("4-5 購入権利の判定は、URL・保存データを読まない",
  !/URLSearchParams|location\.(search|hash)|localStorage\s*\.|sessionStorage/.test(withoutComments(entitlement)));
const assemble = read("app/assemble_www.sh");
const copied = [...assemble.matchAll(/^cp .*"\$ROOT\/([^"]+)"/gm)].map((m) => m[1]);
check("4-6 アプリに入れるWebのファイルは許可リスト方式で、テストや開発用のフォルダを含まない",
  copied.length >= 6 && copied.every((f) => !/^(tests|tools|docs|drafts|node_modules|support-site)\b/.test(f)) && !/\$ROOT\/?"\s+"\$WWW/.test(assemble), copied);

// ---------- 5. 作ったアプリを調べるツールが、混入を見つけられる ----------
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wfq-ios-build-"));
const MACHO = Buffer.from("cffaedfe", "hex");
const binary = (...names) => Buffer.concat([MACHO, Buffer.from(`\0\0${names.join("\0")}\0`)]);
const CLEAN = {
  App: binary("WFQStoreKitPlugin", "WFQStoreManager"),
  "capacitor.config.json": JSON.stringify({ appId: "x", webDir: "www" }),
  "public/index.html": "<head>\n<script>window.__WFQ_APP_DISTRIBUTION__ = true;</script>",
  "public/js/app.js": "const a = 1;",
};
let builds = 0;
function makeApp(changes = {}, inArchive = false) {
  builds += 1;
  const top = path.join(tmp, inArchive ? `${builds}.xcarchive` : `${builds}.app`);
  const app = inArchive ? path.join(top, "Products", "Applications", "App.app") : top;
  for (const [file, data] of Object.entries({ ...CLEAN, ...changes })) {
    if (data === null) continue;
    fs.mkdirSync(path.dirname(path.join(app, file)), { recursive: true });
    fs.writeFileSync(path.join(app, file), data);
  }
  return top;
}
const problemsOf = (target) => checkIosBuild(target).results.filter((r) => r.problems.length).map((r) => r.title);
const config = (value) => ({ "capacitor.config.json": JSON.stringify(value) });
check("5-1 混入の無いアプリは、.appでも.xcarchiveでも合格する", problemsOf(makeApp()).length === 0 && problemsOf(makeApp({}, true)).length === 0);
const CONTAMINATED = [
  ["返金テストのコード", { App: binary("WFQStoreKitPlugin", "WFQSandboxRefundTest") }, "返金テスト"],
  ["開発用ビルドのファイル", { "App.debug.dylib": binary("x") }, "返金テスト"],
  ["別の実行ファイルに入った返金テスト", { "Frameworks/Extra.framework/Extra": binary("WFQSandboxRefundGate") }, "返金テスト"],
  [".storekitファイル", { "WFQStoreKitTest.storekit": "{}" }, "ローカルテスト設定"],
  ["WebViewのデバッグ", config({ ios: { webContentsDebuggingEnabled: true } }), "WebViewのデバッグ"],
  ["配布用でのログ", config({ loggingBehavior: "production" }), "ログを出す設定"],
  ["開発用サーバー", config({ server: { url: "http://192.168.0.2:3000" } }), "開発用サーバー"],
  ["Web版のままの画面", { "public/index.html": "<head>" }, "アプリ用の画面"],
  ["仮の購入情報のブリッジ", { "public/js/x.js": "installScriptedBridge()" }, "仮の購入情報"],
  ["テストのファイル", { "public/tests/a.js": "1" }, "仮の購入情報"],
  ["読み取れない実行ファイル", { App: Buffer.from("text") }, "読み取れる"],
  ["壊れたCapacitorの設定", { "capacitor.config.json": "{" }, "WebViewのデバッグ"],
];
for (const [name, changes, expected] of CONTAMINATED) {
  const titles = problemsOf(makeApp(changes));
  check(`5-2 混入を見つける: ${name}`, titles.length >= 1 && titles.some((t) => t.includes(expected)), titles);
}
const run = (target) => spawnSync(process.execPath, [path.join(ROOT, "tools/check-ios-build.js"), target], { encoding: "utf8" }).status;
check("5-3 終了コードは、混入なしで0、混入ありと対象なしで1",
  run(makeApp()) === 0 && run(makeApp(CONTAMINATED[0][1])) === 1 && run(path.join(tmp, "none.app")) === 1);
const provision = (value) => ({ "embedded.mobileprovision": `<key>get-task-allow</key>\n\t<${value}/>` });
check("5-4 署名の種類を知らせる", signingNote(makeApp(provision("true"))).startsWith("開発用") && signingNote(makeApp(provision("false"))).startsWith("配布用")
  && signingNote(makeApp()).includes("判定できない"));
fs.rmSync(tmp, { recursive: true, force: true });

console.log(`\nTotal: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
process.exit(fail > 0 ? 1 : 0);
