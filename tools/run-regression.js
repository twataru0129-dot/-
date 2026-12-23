#!/usr/bin/env node
// ==========================================================
// 世界の国旗クイズ: 回帰テスト一括実行ツール(2026-12テスト基盤改善)。
// これまで各ラウンドでその場限りのbashスクリプトを書いて実行していたが、
// ネームフレーム100種類到達を見据え、再利用可能な形でリポジトリに
// コミットした。tests/配下の *.test.js を列挙し、設定した並列度・
// ファイル単位のタイムアウトで実行し、PASS/FAILを集計する。
//
// 使い方:
//   node tools/run-regression.js                    全テストを並列度2で実行
//   node tools/run-regression.js --parallel=4        並列度を変更
//   node tools/run-regression.js --sequential         並列度1(逐次実行)
//   node tools/run-regression.js --timeout=120        既定タイムアウト(秒)を変更
//   node tools/run-regression.js --filter=nameframes  ファイル名に部分一致するものだけ実行
//   node tools/run-regression.js --out=path/to/dir    ログ出力先ディレクトリを指定
//
// 終了コード: 1件でも失敗(非0終了・タイムアウト含む)があれば1、全件成功なら0。
// ==========================================================
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const ROOT = path.join(__dirname, "..");
const TESTS_DIR = path.join(ROOT, "tests");

// 既知に時間のかかるファイル専用のタイムアウト(秒)。未記載のファイルは
// DEFAULT_TIMEOUT_SEC を使う。一律延長ではなく、実測に基づく個別設定。
const TIMEOUT_OVERRIDES_SEC = {
  "playwright_map_uk_labels_visibility.test.js": 200,
  "playwright_map_uk_constituents.test.js": 150,
  "playwright_map_uk_constituents_ux_v2.test.js": 150,
  // 2026-12マージ前最終確認: 無競合時83.4秒に対し、7並行プロセス負荷下
  // (他の重いPlaywrightテスト6本を同時実行)での再実測で最大89秒まで
  // 伸びることを確認した。120秒では31秒の余裕しかなかったため150秒へ
  // 拡大(本ファイル特有のサイズは今後のバッチ追加では増加しないため、
  // これ以上の追加分割は不要と判断)
  "playwright_nameframes_core.test.js": 150,
  "playwright_nameframes_batch5.test.js": 60,
  // 2026-12テスト基盤改善での実測(単体・無競合実行)に基づき追加。
  // いずれも一部文字数・一部デバイスの網羅検証を1ファイルで行っており、
  // 失敗ではなく単純に時間がかかるテスト(今回の変更とは無関係)
  "playwright_findcountry_hidden61_end_of_play_notify.test.js": 130,
  "playwright_findcountry_nomiss_record_logic.test.js": 200,
  "playwright_findcountry_mistake_events.test.js": 120,
  "playwright_gameshare.test.js": 280,
  // 第16弾(161か国化・テスト49/50追加)で単体実行89.0秒まで伸び、既定の
  // 90秒に対して余裕がほぼ無くなった(並列負荷下で実際にタイムアウト発生を
  // 確認)。playwright_nameframes_core.test.jsと同じ考え方で150秒へ拡大。
  // 第17弾以降も10か国ずつ増える構造上、将来的にはこのファイル自体の
  // バッチ別分割が望ましいが、今回は必要最小限の修正としてタイムアウト
  // 調整のみ行う(分割は別課題として引き継ぐ)
  "playwright_encyclopedia_profile_pilot.test.js": 150,
  // 総合品質点検 修正第10弾(追加修正): 当初、存在しない
  // "#screen-encyclopedia.active" を待つセレクタ不具合を修正した版では
  // 単体実測513秒だったが、実際には EncyclopediaModule.open() の
  // evaluate呼び出し自体が画面遷移(showScreen)を行わず、waitForSelectorが
  // 毎回5秒タイムアウトし続けていたことが追加修正で判明(.catch(() => {})
  // により握り潰され失敗には見えていなかった)。実際の画面遷移ボタン
  // (#btn-mode-encyclopedia)のクリックに置き換えた結果、単体・無競合実測は
  // 61.6秒まで短縮。88基本ケース+代表6ケース+画面遷移検証で95回の
  // ページ読み込みを伴う大規模テストであり、並列実行時の負荷も考慮して
  // 実測値の約2倍の余裕を見て120秒とする。
  "playwright_encyclopedia_audit_fix08_writing.test.js": 120,
};
const DEFAULT_TIMEOUT_SEC = 90;

function parseArgs(argv) {
  const args = { parallel: 2, timeout: null, filter: null, out: null };
  for (const a of argv) {
    if (a === "--sequential") args.parallel = 1;
    else if (a.startsWith("--parallel=")) args.parallel = parseInt(a.split("=")[1], 10);
    else if (a.startsWith("--timeout=")) args.timeout = parseInt(a.split("=")[1], 10);
    else if (a.startsWith("--filter=")) args.filter = a.split("=")[1];
    else if (a.startsWith("--out=")) args.out = a.split("=")[1];
  }
  return args;
}

function checkPrerequisites() {
  const sharpPath = path.join(ROOT, "node_modules", "sharp");
  if (!fs.existsSync(sharpPath)) {
    console.error(
      "[run-regression] 依存関係が未インストールです。一部のテストが" +
        " require(\"sharp\") でクラッシュします。先にリポジトリルートで" +
        " `npm install` を実行してください。(package.json は sharp のみを" +
        " devDependency として宣言しており、本体アプリのビルド依存ではありません)"
    );
    process.exit(2);
  }
}

function runOne(file, timeoutSec, outDir) {
  return new Promise((resolve) => {
    const logPath = outDir ? path.join(outDir, `${file}.log`) : null;
    const logStream = logPath ? fs.createWriteStream(logPath) : null;
    const start = Date.now();
    const child = spawn(process.execPath, [path.join(TESTS_DIR, file)], { cwd: ROOT });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutSec * 1000);

    let buf = "";
    const onData = (d) => {
      buf += d.toString();
      if (logStream) logStream.write(d);
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);

    child.on("close", (code) => {
      clearTimeout(timer);
      if (logStream) logStream.end();
      const elapsedSec = ((Date.now() - start) / 1000).toFixed(1);
      resolve({ file, code: timedOut ? 124 : code, timedOut, elapsedSec, tailOutput: buf.trim().split("\n").slice(-3).join(" / ") });
    });
  });
}

async function runPool(files, parallel, getTimeout, outDir) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < files.length) {
      const file = files[idx++];
      const r = await runOne(file, getTimeout(file), outDir);
      results.push(r);
      const status = r.code === 0 ? "PASS" : r.timedOut ? `FAIL(timeout ${getTimeout(file)}s)` : `FAIL(${r.code})`;
      console.log(`${status.padEnd(20)} ${file}  (${r.elapsedSec}s)`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(parallel, files.length) }, worker));
  return results;
}

(async () => {
  checkPrerequisites();
  const args = parseArgs(process.argv.slice(2));
  const getTimeout = (file) => args.timeout || TIMEOUT_OVERRIDES_SEC[file] || DEFAULT_TIMEOUT_SEC;

  let files = fs.readdirSync(TESTS_DIR).filter((f) => f.endsWith(".test.js"));
  if (args.filter) files = files.filter((f) => f.includes(args.filter));
  files.sort();

  let outDir = args.out;
  if (outDir) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  console.log(`[run-regression] ${files.length} 件のテストファイルを並列度${args.parallel}で実行します\n`);
  const start = Date.now();
  const results = await runPool(files, args.parallel, getTimeout, outDir);
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);

  const failed = results.filter((r) => r.code !== 0);
  console.log(`\n合計: ${results.length}件 / 成功: ${results.length - failed.length}件 / 失敗: ${failed.length}件  (総実行時間: ${elapsed}s)`);
  if (failed.length) {
    console.log("\n失敗したファイル:");
    for (const r of failed) console.log(`  - ${r.file}: ${r.timedOut ? "タイムアウト" : `exit ${r.code}`}  末尾出力: ${r.tailOutput}`);
  }
  if (outDir) {
    fs.writeFileSync(path.join(outDir, "summary.json"), JSON.stringify({ results, elapsed }, null, 2));
  }
  process.exit(failed.length > 0 ? 1 : 0);
})();
