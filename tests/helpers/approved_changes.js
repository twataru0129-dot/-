// ==========================================================
// 承認済みの変更だけを認める、保護対象ファイルの判定(Stage 4B-1)。
//
// 「origin/mainの内容に、承認済みの変更を当てはめた結果」と現在の内容が、
// ファイル全体で完全に一致することを求める。比較から除外する範囲は無い。
//
// - 承認済みの変更がmainへ取り込まれる前でも後でも、同じ判定になる
//   (以前の方式は「mainとの差として1回だけ現れる」ことを条件にしていたため、
//   取り込まれた後はmain自体を調べても必ず失敗していた)
// - 承認済みの変更が一部でも欠けた場合も、余分な変更と同じく失敗にする
// - 後の変更が、前の承認済みの変更と同じ場所を書き換えてもよい。その場合も
//   mainへの取り込みの前後で同じ判定になる(第4段階B-2)
//
// 変更を新しく承認するときは、PRの差分をtests/fixtures/approved_changes/に
// 保存し、下のAPPROVED_PATCHESに追加する(手順はtests/README.md)。
// ==========================================================
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { LICENSE_BATCH4_STYLE_CSS_APPEND } = require("./nameframes_test_helpers");

const PATCH_DIR = path.join(__dirname, "..", "fixtures", "approved_changes");

// ファイルごとの承認済みの変更。承認した順に並べる
const APPROVED_PATCHES = {
  "js/app.js": ["pr224_js_app_js.patch", "stage4b2_js_app_js.patch"],
  "css/style.css": ["pr224_css_style_css.patch", "stage4b2_css_style_css.patch"],
  "index.html": ["stage4b2_index_html.patch", "stage4b3_index_html.patch"],
  "js/sharecore.js": ["stage4b2_js_sharecore_js.patch"],
};

// 承認済みで、すでにmainにある変更のうち、1回だけ含まれることを確かめるもの
// (著作権・素材ライセンス対策 第4弾、PR #217)
const REQUIRED_ONCE = {
  "js/app.js": [`  $("btn-open-license").addEventListener("click", () => {
    showScreen("screen-license");
    if (typeof LicenseViewModule !== "undefined") LicenseViewModule.render($("license-content"));
  });
`],
  "css/style.css": [LICENSE_BATCH4_STYLE_CSS_APPEND],
};

function countOf(text, part) {
  return text.split(part).length - 1;
}

// unified diffを、変更前後の文字列の組に分ける。行番号は使わない
// (mainの別の場所が変わっても、承認済みの変更を見つけられるようにするため)。
// 読めない行は無視せずに例外にする
function parsePatch(patchText) {
  const hunks = [];
  let hunk = null;
  for (const line of patchText.replace(/\n$/, "").split("\n")) {
    const header = line.match(/^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/);
    if (header) {
      if (hunk && (hunk.oldLeft || hunk.newLeft)) throw new Error("差分の行数が見出しと合わない");
      hunk = { before: "", after: "", oldLeft: Number(header[1] || 1), newLeft: Number(header[2] || 1) };
      hunks.push(hunk);
    } else if (hunk && (hunk.oldLeft || hunk.newLeft)) {
      const mark = line[0];
      if (mark !== " " && mark !== "-" && mark !== "+") throw new Error(`読めない差分の行: ${line}`);
      if (mark !== "+") { hunk.before += line.slice(1) + "\n"; hunk.oldLeft -= 1; }
      if (mark !== "-") { hunk.after += line.slice(1) + "\n"; hunk.newLeft -= 1; }
    } else if (hunk) {
      throw new Error(`差分の後に余分な行がある: ${line}`);
    }
  }
  if (!hunks.length || hunk.oldLeft || hunk.newLeft) throw new Error("差分が空、または途中で切れている");
  return hunks.map(({ before, after }) => ({ before, after }));
}

// mainの内容に承認済みの変更を当てはめる。すでに取り込まれている変更は、
// 新しい順にいったん元へ戻し、すべてを承認した順に当てはめ直す(後の変更が
// 前の変更と同じ場所を書き換えていても、取り込みの前後で同じ結果になる)。
// 場所を1か所に決められない変更があれば例外にする
function applyApproved(mainSrc, patchTexts) {
  const hunks = patchTexts.flatMap(parsePatch);
  let text = mainSrc;
  const replaceOnly = (from, to) => {
    const at = text.indexOf(from);
    text = text.slice(0, at) + to + text.slice(at + from.length);
  };
  // 追加した部分が前後の行と同じ形で終わると、変更後の文章の中にも変更前の
  // 文章が現れる。その分は、まだ取り込まれていない箇所として数えない
  const places = ({ before, after }) => {
    const merged = countOf(text, after);
    return { merged, pending: countOf(text, before) - merged * countOf(after, before) };
  };
  for (const { before, after } of [...hunks].reverse()) {
    const { merged, pending } = places({ before, after });
    if (merged === 1 && pending === 0) replaceOnly(after, before);
  }
  for (const { before, after } of hunks) {
    const { merged, pending } = places({ before, after });
    if (merged !== 0 || pending !== 1) {
      throw new Error(`承認済みの変更の場所を特定できない(変更後${merged}か所・変更前${pending}か所): ${after.split("\n")[0].trim()}`);
    }
    replaceOnly(before, after);
  }
  return text;
}

// 合格ならnull、不合格なら理由を返す
function findUnapprovedChange({ mainSrc, currentSrc, patchTexts, requiredOnce = [] }) {
  let expected;
  try { expected = applyApproved(mainSrc, patchTexts); } catch (e) { return e.message; }
  if (currentSrc !== expected) {
    const a = expected.split("\n"), b = currentSrc.split("\n");
    const i = a.findIndex((line, n) => line !== b[n]);
    const at = i === -1 ? a.length : i;
    return `承認済みの内容と違う(${at + 1}行目付近: ${JSON.stringify((b[at] || "").slice(0, 80))})`;
  }
  for (const part of requiredOnce) {
    const n = countOf(currentSrc, part);
    if (n !== 1) return `承認済みの追加が${n}回ある(1回だけのはず): ${part.trim().split("\n")[0].slice(0, 60)}`;
  }
  return null;
}

// 実際のファイルを、rootのorigin/mainと比べて判定する
function checkApprovedFile(root, file) {
  const names = APPROVED_PATCHES[file];
  if (!names) throw new Error(`承認済みの変更が登録されていないファイル: ${file}`);
  return findUnapprovedChange({
    mainSrc: execFileSync("git", ["show", `origin/main:${file}`], { cwd: root, maxBuffer: 1024 * 1024 * 20 }).toString("utf8"),
    currentSrc: fs.readFileSync(path.join(root, file), "utf8"),
    patchTexts: names.map((name) => fs.readFileSync(path.join(PATCH_DIR, name), "utf8")),
    requiredOnce: REQUIRED_ONCE[file],
  });
}

module.exports = { APPROVED_PATCHES, REQUIRED_ONCE, PATCH_DIR, parsePatch, applyApproved, findUnapprovedChange, checkApprovedFile };
