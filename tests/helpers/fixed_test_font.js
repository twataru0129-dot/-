// ==========================================================
// 文字幅を測るテストの書体を「Noto Sans JP」に固定する(Stage 4B-1)。
//
// css/style.cssの--font-mainが名指ししている書体で、かな・漢字の幅は文字
// サイズとちょうど同じ。Linuxの代替書体の中には、かなが標準より広いもの
// (WenQuanYi Zen Heiの太字は約1.02倍)があり、環境によって結果が変わっていた。
//
// 書体は開発用の依存関係(package.jsonで版を固定)から読み、アプリには含めない。
// ==========================================================
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

// 太さ800(ネームフレームの名前の太さ)で使われる書体
const POSTSCRIPT_NAME = "NotoSansJP-ExtraBold";
const PACKAGE = "@expo-google-fonts/noto-sans-jp";

// chromium.launch()に渡す設定を返す。Chromiumが書体の設定にfontconfigを使う
// のはLinuxだけなので、macOSなどではOSの書体のまま動かし、下の
// findFontProblemsで幅の条件を満たすかを確かめる
function fixedFontLaunchOptions() {
  if (process.platform !== "linux") return {};
  let fontDir;
  try { fontDir = path.dirname(require.resolve(`${PACKAGE}/package.json`)); } catch (e) {
    throw new Error(`テスト用の書体が見つかりません。リポジトリのルートで npm install を実行してください(${PACKAGE})`);
  }
  // 登録する書体を1種類だけにして、どの書体名の指定でも同じ結果にする
  const id = crypto.createHash("sha256").update(fontDir).digest("hex").slice(0, 12);
  const workDir = path.join(os.tmpdir(), `wfq-test-font-${process.getuid()}-${id}`);
  fs.mkdirSync(workDir, { recursive: true, mode: 0o700 });
  const escapeXml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const config = `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>${escapeXml(fontDir)}</dir>
  <cachedir>${escapeXml(path.join(workDir, "cache"))}</cachedir>
</fontconfig>
`;
  const configPath = path.join(workDir, "fonts.conf");
  const tmpPath = `${configPath}.${process.pid}`;
  fs.writeFileSync(tmpPath, config);
  fs.renameSync(tmpPath, configPath);
  return { env: { ...process.env, FONTCONFIG_FILE: configPath } };
}

// 書体の固定が効いているかを、空のページで調べる。問題が無ければ空の配列を返す。
// 幅は、かな12文字・漢字12文字がどちらも文字サイズの12倍であることを求める
async function findFontProblems(browser, families) {
  const page = await browser.newPage();
  const samples = ["あいうえおかきくけこさし", "天地玄黄宇宙洪荒日月盈昃"];
  await page.setContent(families.map(() => "<p></p>").join(""));
  const widths = await page.evaluate(({ samples, families }) => families.map((family, i) => {
    const el = document.querySelectorAll("p")[i];
    el.style.cssText = `font-weight:800;font-size:20px;font-family:${family}`;
    el.textContent = samples.join("");
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `800 100px ${family}`;
    return samples.map((text) => ctx.measureText(text).width / 100);
  }), { samples, families });

  const problems = [];
  families.forEach((family, i) => {
    if (widths[i].some((w) => Math.abs(w - samples[0].length) > 0.01)) problems.push(`${family}: 12文字の幅が文字サイズの${widths[i].join("倍・")}倍`);
  });
  if (process.platform === "linux") {
    const client = await page.context().newCDPSession(page);
    await client.send("DOM.enable");
    await client.send("CSS.enable");
    const { root } = await client.send("DOM.getDocument");
    const { nodeIds } = await client.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: "p" });
    for (let i = 0; i < families.length; i++) {
      const { fonts } = await client.send("CSS.getPlatformFontsForNode", { nodeId: nodeIds[i] });
      const used = fonts.map((f) => f.postScriptName);
      if (used.length !== 1 || used[0] !== POSTSCRIPT_NAME) problems.push(`${families[i]}: 使われた書体が${used.join("・") || "不明"}`);
    }
  }
  await page.close();
  return problems;
}

module.exports = { fixedFontLaunchOptions, findFontProblems };
