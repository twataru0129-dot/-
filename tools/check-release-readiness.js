// ==========================================================
// 正式公開の前に差し替える箇所の一覧(販売・課金対応 第4段階B-2)。
//
// 「試作版」の表記、仮のID、js/app-info.jsの未確定の項目が残っている場所を
// 表示する。残っていれば終了コード1、無ければ0。ファイルは読むだけで、
// 書き換えない。
//
// 使い方: node tools/check-release-readiness.js
// ==========================================================
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");

// アプリの配布物とビルド設定のうち、試作用の値が入るファイル
const CHECKS = [
  {
    title: "「試作版」の表記",
    pattern: /試作版|\bprototype"|-prototype\b/,
    files: [
      "app/ios/App/App/Info.plist",
      "app/android/app/src/main/res/values/strings.xml",
      "app/capacitor.config.ts",
      "app/package.json",
      "app/package-lock.json",
      "index.html",
      "manifest.json",
    ],
  },
  {
    title: "仮のID(com.prototype.…)",
    pattern: /com\.prototype\.wfqapp/,
    files: [
      "js/entitlement.js",
      "app/capacitor.config.ts",
      "app/ios/App/App/Info.plist",
      "app/ios/App/App.xcodeproj/project.pbxproj",
      "app/ios/App/WFQStoreKitTest.storekit",
      "app/android/app/build.gradle",
      "app/android/app/src/main/res/values/strings.xml",
    ],
  },
  {
    title: "js/app-info.jsの未確定の項目",
    pattern: /^ {4}\w+: null,/,
    files: ["js/app-info.js"],
  },
];

function findRemaining(readFile = (file) => fs.readFileSync(path.join(ROOT, file), "utf8")) {
  return CHECKS.map(({ title, pattern, files }) => ({
    title,
    places: files.flatMap((file) => readFile(file).split("\n")
      .map((text, i) => ({ file, line: i + 1, text }))
      .filter(({ text }) => pattern.test(text))),
  }));
}

if (require.main === module) {
  const result = findRemaining();
  const total = result.reduce((n, r) => n + r.places.length, 0);
  for (const { title, places } of result) {
    console.log(`\n■ ${title}: ${places.length}か所`);
    for (const p of places) console.log(`  ${p.file}:${p.line}  ${p.text.trim().slice(0, 90)}`);
  }
  console.log(total ? `\n正式公開の前に、残り${total}か所の差し替えが必要です。` : "\n差し替えが必要な箇所は残っていません。");
  process.exit(total ? 1 : 0);
}

module.exports = { CHECKS, findRemaining };
