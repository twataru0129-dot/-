// variants_decision.json の内容を js/nameframes.js の各フレーム定義に
// textAreaVariants として追記する(既存のtextArea行は一切変更しない)。
const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.join(__dirname, "..", "..");
const FILE = path.join(REPO_ROOT, "js", "nameframes.js");
const variants = JSON.parse(fs.readFileSync(path.join(__dirname, "out", "variants_decision.json"), "utf8"));

let src = fs.readFileSync(FILE, "utf8");

function fmtNum(n) {
  return Number.isInteger(n) ? String(n) : String(n);
}
function fmtArea(a) {
  return `{ left: ${fmtNum(a.left)}, right: ${fmtNum(a.right)}, top: ${fmtNum(a.top)}, bottom: ${fmtNum(a.bottom)} }`;
}

let appliedCount = 0;
for (const [frameId, v] of Object.entries(variants)) {
  // マッチ対象: `{ frameId: "frame_XXX", ...textArea: { ... } },`
  // (defごとに1行、既存の形式はtrophyNumber等含む1〜2行の複数行オブジェクト)
  const re = new RegExp(
    `(\\{ frameId: "${frameId}",[\\s\\S]*?textArea: \\{[^}]*\\})( \\},)`
  );
  const m = src.match(re);
  if (!m) { console.error("NOT FOUND:", frameId); continue; }
  const parts = [];
  if (v.short) parts.push(`short: ${fmtArea(v.short)}`);
  if (v.long) parts.push(`long: ${fmtArea(v.long)}`);
  const insertion = `,\n      textAreaVariants: { ${parts.join(", ")} }`;
  const replacement = m[1] + insertion + m[2];
  src = src.replace(m[0], replacement);
  appliedCount++;
}

fs.writeFileSync(FILE, src);
console.log(`Applied textAreaVariants to ${appliedCount}/${Object.keys(variants).length} frames.`);
