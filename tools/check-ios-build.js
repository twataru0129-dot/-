// ==========================================================
// iOSの配布用ビルドに、開発専用の機能や設定が混ざっていないかの確認
// (販売・課金対応 第4段階B-5)。
//
// Xcodeで作ったアプリ(.app、または.xcarchive)の中身を読むだけで、書き換えない。
// 使い方(Mac): node tools/check-ios-build.js "<.xcarchiveか.appの場所>"
//   終了コード0: 混入なし / 1: 混入か、確認できない項目がある
//
// Swiftの開発専用コードは、どれも同じDEBUGの条件で囲んである。返金テストの名前が
// 実行ファイルに無いことは、アプリがDEBUG無しでコンパイルされ、診断ログも
// 含まれないことを意味する。
// ==========================================================
const fs = require("fs");
const path = require("path");

// Swiftの型の名前は、コンパイル後も実行ファイルに残る。APP_MARKERは、読み取りが
// できていることを確かめる目印で、配布用のビルドにも必ずある
const DEBUG_MARKER = "WFQSandboxRefund";
const APP_MARKER = "WFQStoreKitPlugin";
// テスト専用のブリッジや、Web画面へ混ざってはいけない名前
const WEB_MARKERS = ["installScriptedBridge", "installOwnershipBridge", DEBUG_MARKER];

function resolveApp(target) {
  const stat = fs.statSync(target, { throwIfNoEntry: false });
  if (!stat || !stat.isDirectory()) throw new Error(`.appか.xcarchiveのフォルダを指定してください: ${target}`);
  if (!target.replace(/\/$/, "").endsWith(".xcarchive")) return target;
  const apps = path.join(target, "Products", "Applications");
  const names = fs.existsSync(apps) ? fs.readdirSync(apps).filter((n) => n.endsWith(".app")) : [];
  if (names.length !== 1) throw new Error(`.xcarchiveの中のアプリが1つではありません(${names.length}件)`);
  return path.join(apps, names[0]);
}

function listFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? listFiles(full) : [full];
  });
}

// 確認した項目の一覧。problemが空の項目は合格
function checkIosBuild(target) {
  const app = resolveApp(target);
  const files = listFiles(app);
  const rel = (f) => path.relative(app, f);
  const named = (pattern) => files.filter((f) => pattern.test(rel(f))).map(rel);
  const isMachO = (f) => {
    const head = Buffer.alloc(4);
    const fd = fs.openSync(f, "r");
    fs.readSync(fd, head, 0, 4, 0);
    fs.closeSync(fd);
    return ["cffaedfe", "cefaedfe", "cafebabe"].includes(head.toString("hex"));
  };
  const binaries = files.filter(isMachO).map((file) => ({ file, data: fs.readFileSync(file) }));
  const having = (marker) => binaries.filter(({ data }) => data.includes(marker)).map(({ file }) => rel(file));

  const results = [];
  const add = (title, problems) => results.push({ title, problems });

  add("実行ファイルを読み取れる", having(APP_MARKER).length ? [] : [`${APP_MARKER} が見つからない(アプリの場所が違うか、読み取れない)`]);
  add("返金テスト・診断ログなどの開発専用コードが無い(DEBUG無しでコンパイルされている)",
    [...having(DEBUG_MARKER).map((f) => `${f} に ${DEBUG_MARKER} がある`), ...named(/\.debug\.dylib$|__preview\.dylib$/).map((f) => `${f} は開発用ビルドだけにできるファイル`)]);
  add("StoreKitのローカルテスト設定が無い", named(/\.storekit$/));

  const configFile = path.join(app, "capacitor.config.json");
  let config = null;
  try { config = JSON.parse(fs.readFileSync(configFile, "utf8")); } catch (e) { /* 下で失敗にする */ }
  const ios = (config && config.ios) || {};
  const unreadable = config ? [] : ["capacitor.config.json を読み取れない"];
  add("WebViewのデバッグを有効にする設定が無い", config
    ? (ios.webContentsDebuggingEnabled ? ["ios.webContentsDebuggingEnabled が有効"] : []) : unreadable);
  add("配布用ビルドでログを出す設定が無い", config
    ? ([ios.loggingBehavior, config.loggingBehavior].includes("production") ? ["loggingBehavior が production"] : []) : unreadable);
  add("開発用サーバーへの接続設定が無い", config
    ? (config.server && config.server.url ? [`server.url が ${config.server.url}`] : []) : unreadable);

  const indexFile = path.join(app, "public", "index.html");
  const index = fs.existsSync(indexFile) ? fs.readFileSync(indexFile, "utf8") : "";
  add("アプリ用の画面として組み立ててある(購入の確認が必要な状態で始まる)",
    index.includes("window.__WFQ_APP_DISTRIBUTION__ = true;") ? [] : ["public/index.html にアプリ用の識別フラグが無い(Web版のままだと全機能が無料になる)"]);
  const webFiles = files.filter((f) => /^public\/.*\.(js|html|json)$/.test(rel(f).split(path.sep).join("/")));
  add("テスト用のファイルや仮の購入情報が無い", [
    ...named(/^public\/(?:.*\/)?(?:tests?|drafts|node_modules)\/|\.test\.js$|\.map$/),
    ...webFiles.flatMap((f) => {
      const text = fs.readFileSync(f, "utf8");
      return WEB_MARKERS.filter((m) => text.includes(m)).map((m) => `${rel(f)} に ${m} がある`);
    }),
  ]);
  return { app, results };
}

// 署名の種類は、混入の判定とは別に知らせる。アーカイブの時点では開発用の署名の
// ままのことがあり、App Storeへ送るときに配布用へ変わる
function signingNote(app) {
  const file = path.join(app, "embedded.mobileprovision");
  if (!fs.existsSync(file)) return "プロビジョニングの情報が無いため、署名の種類は判定できない";
  const text = fs.readFileSync(file, "latin1");
  return /<key>get-task-allow<\/key>\s*<true\/>/.test(text) ? "開発用の署名(このまま配布しない)" : "配布用の署名";
}

if (require.main === module) {
  let failed = true;
  try {
    const { app, results } = checkIosBuild(process.argv[2] || "");
    console.log(`対象: ${app}\n`);
    for (const { title, problems } of results) {
      console.log(`${problems.length ? "×" : "○"} ${title}`);
      problems.forEach((p) => console.log(`    ${p}`));
    }
    failed = results.some((r) => r.problems.length);
    console.log(`\n【参考】署名: ${signingNote(app)}`);
    console.log(failed ? "\n判定: 配布できません。×の項目を直してください。"
      : "\n判定: 調べた範囲では、開発専用の機能や設定は混ざっていません。\n  Safariの「開発」メニューにこのアプリの画面が出ないことは、iPhoneをつないで別に確認してください。");
  } catch (e) {
    console.error(`確認できませんでした: ${e.message}`);
  }
  process.exit(failed ? 1 : 0);
}

module.exports = { checkIosBuild, signingNote };
