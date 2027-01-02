// ==========================================================
// 保護対象ファイルの判定(tests/helpers/approved_changes.js)そのもののテスト。
// 承認済みの変更は取り込みの前後どちらでも通し、それ以外の変更は1文字でも
// 見逃さないことを、実際のjs/app.js・css/style.cssを書き換えて確かめる。
// ファイルは読むだけで、書き換えはメモリ上で行う。
//
// 使い方: node tests/approved_changes_logic.test.js
// ==========================================================
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { ROOT, check, getSummary, ensureOriginMainRef } = require("./helpers/nameframes_test_helpers");
const {
  APPROVED_PATCHES, REQUIRED_ONCE, PATCH_DIR, parsePatch, applyApproved, findUnapprovedChange, checkApprovedFile,
} = require("./helpers/approved_changes");

ensureOriginMainRef(ROOT);

for (const file of Object.keys(APPROVED_PATCHES)) {
  const mainSrc = execFileSync("git", ["show", `origin/main:${file}`], { cwd: ROOT, maxBuffer: 1024 * 1024 * 20 }).toString("utf8");
  const currentSrc = fs.readFileSync(path.join(ROOT, file), "utf8");
  const patchTexts = APPROVED_PATCHES[file].map((name) => fs.readFileSync(path.join(PATCH_DIR, name), "utf8"));
  const hunks = patchTexts.flatMap(parsePatch);
  const requiredOnce = REQUIRED_ONCE[file];
  const judge = (over) => findUnapprovedChange({ mainSrc, currentSrc, patchTexts, requiredOnce, ...over });
  const accepts = (name, over) => { const r = judge(over); check(`${file}: ${name}`, r === null); if (r) console.log("  理由:", r); };
  const rejects = (name, over) => check(`${file}: ${name}を検出する`, typeof judge(over) === "string");
  const edit = (from, to) => {
    if (currentSrc.split(from).length !== 2) throw new Error(`書き換える場所が1か所ではない: ${from.slice(0, 40)}`);
    return { currentSrc: currentSrc.replace(from, () => to) };
  };

  // ---------- 通すべきもの ----------
  const approved = applyApproved(mainSrc, patchTexts);
  check(`${file}: 現在の内容が承認済みの内容と一致する`, checkApprovedFile(ROOT, file) === null);
  accepts("承認済みの変更がmainに取り込まれた後も通る", { mainSrc: approved });
  const halfMerged = hunks.slice(0, Math.ceil(hunks.length / 2)).reduce((s, h) => s.replace(h.before, () => h.after), mainSrc);
  if (!halfMerged.includes(hunks[0].before)) accepts("承認済みの変更が一部だけmainにある場合も通る", { mainSrc: halfMerged });
  const addTop = (s) => `/* mainだけに先に入った、別の場所の変更 */\n${s}`;
  accepts("承認済みの変更と無関係な更新がmainと現在の両方にあれば通る", { mainSrc: addTop(mainSrc), currentSrc: addTop(currentSrc) });

  // ---------- 見逃してはいけないもの ----------
  // ファイル全体に散らした場所で、1文字の変更・1行の削除・1行の追加を試す
  const lines = currentSrc.split("\n");
  const sampled = lines.map((_, i) => i).filter((i) => lines[i].trim() !== "" && i % 25 === 0);
  const missed = [];
  for (const i of sampled) {
    const variants = {
      "1文字の変更": [...lines.slice(0, i), lines[i].slice(0, -1) + (lines[i].endsWith("x") ? "y" : "x"), ...lines.slice(i + 1)],
      "1行の削除": [...lines.slice(0, i), ...lines.slice(i + 1)],
      "1行の追加": [...lines.slice(0, i), "/* 想定外 */", ...lines.slice(i)],
    };
    for (const [kind, v] of Object.entries(variants)) if (judge({ currentSrc: v.join("\n") }) === null) missed.push(`${i + 1}行目: ${kind}`);
  }
  if (missed.length) console.log("  見逃し:", missed.slice(0, 10));
  check(`${file}: ${sampled.length}か所それぞれの1文字の変更・1行の削除・1行の追加を、すべて検出する`, sampled.length > 50 && missed.length === 0);

  rejects("空白だけの変更", { currentSrc: currentSrc.replace("  ", "   ") });
  rejects("改行コードの変更", { currentSrc: currentSrc.replace(/\n/g, "\r\n") });
  rejects("末尾への追記", { currentSrc: currentSrc + "/* 想定外 */\n" });
  rejects("ファイルを空にする変更", { currentSrc: "" });
  rejects("承認済みの変更をすべて取り消した状態", { currentSrc: mainSrc });
  const missedHunks = hunks.filter((h) => judge({ currentSrc: currentSrc.replace(h.after, () => h.before) }) === null);
  check(`${file}: 承認済みの変更${hunks.length}か所のうち、どの1か所が欠けても検出する`, missedHunks.length === 0);
  rejects("承認済みの変更の二重適用", { currentSrc: currentSrc.replace(hunks[0].after, () => hunks[0].after + hunks[0].after) });
  for (const part of requiredOnce) {
    // mainと現在の両方で同じように壊れていても、差が無いだけでは通さない
    const gone = (s) => s.replace(part, () => "");
    const twice = (s) => s.replace(part, () => part + part);
    rejects("ライセンス表示の処理がmainと現在の両方から消えた状態", { mainSrc: gone(mainSrc), currentSrc: gone(currentSrc) });
    rejects("ライセンス表示の処理がmainと現在の両方で重複した状態", { mainSrc: twice(mainSrc), currentSrc: twice(currentSrc) });
  }
  rejects("mainだけが変わり、現在の内容に反映されていない状態", { mainSrc: addTop(mainSrc) });
  rejects("承認済みの変更の前提になる箇所がmainから消えた状態", { mainSrc: mainSrc.replace(hunks[0].before, () => "") });

  // 以前の方式が比較から除外していた範囲(PR #187)も、今は検出する
  if (file === "js/app.js") {
    const mark = "// トロフィー一覧: スクロール移動ボタン";
    rejects("以前は除外していたスクロールボタン処理の変更", edit(mark, `${mark}\nwindow.__unexpected = true;`));
  } else {
    const mark = ".myprofile-name-frame-img { display: none; }\n";
    rejects("以前は除外していた鉛筆マーク周辺のCSSの変更", edit(mark, `${mark}.unexpected { color: red; }\n`));
  }
}

// ---------- 差分ファイルの読み取り ----------
{
  const good = "@@ -1,2 +1,2 @@\n a\n-b\n+c\n";
  const throws = (text) => { try { parsePatch(text); return false; } catch (e) { return true; } };
  const parsed = parsePatch(good);
  check("差分の読み取り: 変更前後の文字列に分かれる", parsed.length === 1 && parsed[0].before === "a\nb\n" && parsed[0].after === "a\nc\n");
  check("差分の読み取り: 空・途中切れ・余分な行・読めない行は失敗にする",
    throws("") && throws("@@ -1,2 +1,2 @@\n a\n-b\n") && throws(`${good} z\n`) && throws("@@ -1,2 +1,2 @@\n a\n?b\n+c\n"));
  const ambiguous = findUnapprovedChange({ mainSrc: "a\nb\na\nb\n", currentSrc: "a\nc\na\nb\n", patchTexts: [good] });
  check("差分の適用: 場所を1か所に決められないときは失敗にする", typeof ambiguous === "string");
  let unregistered = false;
  try { checkApprovedFile(ROOT, "js/profile.js"); } catch (e) { unregistered = true; }
  check("承認済みの変更が登録されていないファイルは、通さずに例外にする", unregistered);
}

const { pass, fail } = getSummary();
console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
process.exit(fail > 0 ? 1 : 0);
