// ==========================================================
// 正式アプリアイコン「世界への扉 WORLD」導入の専用テスト。
// favicon.ico・apple-touch-icon・manifest.json のPWAアイコン参照が
// 実在するファイルを指し、寸法・不透明性・maskable安全領域の前提を
// 満たしていることを確認する。
// 実行方法: node tests/playwright_app_icon.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]);
      if (p === "/") p = "/index.html";
      const full = path.join(ROOT, p);
      fs.readFile(full, (err, data) => {
        if (err) { res.writeHead(404); res.end("not found"); return; }
        res.writeHead(200, { "Content-Type": MIME[path.extname(full)] || "application/octet-stream" });
        res.end(data);
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

let pass = 0;
let fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name); }
}

// PNGのIHDRチャンクから幅・高さ・ビット深度・カラータイプを読む
// (カラータイプ 2=RGB(不透明) / 6=RGBA(透過あり))
function readPngHeader(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.readUInt32BE(0) !== 0x89504e47) return null;
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf.readUInt8(25);
  return { width, height, colorType };
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/`;

  // ---- ファイルシステム上の静的検証(寸法・不透明性・manifest整合性) ----
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
  check("manifest.json has 3 icons entries", Array.isArray(manifest.icons) && manifest.icons.length === 3);

  const byPurpose = {};
  for (const icon of manifest.icons || []) {
    byPurpose[icon.purpose] = icon;
    const iconPath = path.join(ROOT, icon.src.replace(/^\.\//, ""));
    check(`manifest icon file exists: ${icon.src}`, fs.existsSync(iconPath));
    const hdr = readPngHeader(iconPath);
    check(`manifest icon ${icon.src} is opaque RGB (colorType 2)`, !!hdr && hdr.colorType === 2);
    const [w, h] = icon.sizes.split("x").map(Number);
    check(`manifest icon ${icon.src} actual size matches declared sizes (${icon.sizes})`, !!hdr && hdr.width === w && hdr.height === h);
  }
  check("manifest declares one 'any' 192px icon", byPurpose.any && manifest.icons.some((i) => i.sizes === "192x192" && i.purpose === "any"));
  check("manifest declares one 'any' 512px icon", manifest.icons.some((i) => i.sizes === "512x512" && i.purpose === "any"));
  check("manifest declares one dedicated 'maskable' 512px icon (not the same file as the 'any' 512px icon)", (() => {
    const anyIcon = manifest.icons.find((i) => i.sizes === "512x512" && i.purpose === "any");
    const maskableIcon = manifest.icons.find((i) => i.purpose === "maskable");
    return !!anyIcon && !!maskableIcon && anyIcon.src !== maskableIcon.src;
  })());

  const appleTouchPath = path.join(ROOT, "apple-touch-icon.png.PNG");
  check("apple-touch-icon file exists", fs.existsSync(appleTouchPath));
  const appleHdr = readPngHeader(appleTouchPath);
  check("apple-touch-icon is opaque RGB (colorType 2)", !!appleHdr && appleHdr.colorType === 2);
  check("apple-touch-icon is at least 180x180", !!appleHdr && appleHdr.width >= 180 && appleHdr.height >= 180);

  const faviconPath = path.join(ROOT, "favicon.ico");
  check("favicon.ico file exists", fs.existsSync(faviconPath));
  const favBuf = fs.existsSync(faviconPath) ? fs.readFileSync(faviconPath) : Buffer.alloc(0);
  // ICOヘッダ: reserved(2)=0, type(2)=1, count(2)=埋め込み画像数
  const icoImageCount = favBuf.length >= 6 ? favBuf.readUInt16LE(4) : 0;
  check("favicon.ico contains at least 3 embedded sizes (16/32/48px)", icoImageCount >= 3);

  const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  check("index.html references favicon.ico as the icon link", /<link rel="icon" href="\.\/favicon\.ico"/.test(indexHtml));
  check("index.html references apple-touch-icon.png.PNG", /<link rel="apple-touch-icon" href="\.\/apple-touch-icon\.png\.PNG">/.test(indexHtml));
  check("index.html references manifest.json", /<link rel="manifest" href="\.\/manifest\.json">/.test(indexHtml));

  // ---- 実ブラウザでの読み込み確認(スモーク) ----
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", headless: true, args: ["--headless", "--no-sandbox"] });
  const page = await browser.newPage();
  const consoleErrors = [];
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });

  try {
    await page.goto(base, { waitUntil: "load" });

    // ヘッドレスChromiumはブラウザタブ用のfavicon.icoを自動取得しない
    // ことがあるため、HTTPサーバーからの実際の配信可否を明示的に確認する
    const faviconResp = await page.evaluate(async () => {
      const r = await fetch("./favicon.ico");
      return { ok: r.ok, status: r.status };
    });
    check("favicon.ico is served with HTTP 200", faviconResp.ok && faviconResp.status === 200);

    const manifestResp = await page.evaluate(async () => {
      const r = await fetch("./manifest.json");
      return { ok: r.ok, status: r.status };
    });
    check("manifest.json fetches successfully from the running page", manifestResp.ok);

    const appleTouchResp = await page.evaluate(async () => {
      const r = await fetch("./apple-touch-icon.png.PNG");
      return { ok: r.ok, status: r.status };
    });
    check("apple-touch-icon.png.PNG fetches successfully from the running page", appleTouchResp.ok);

    for (const icon of manifest.icons) {
      const resp = await page.evaluate(async (src) => {
        const r = await fetch(src);
        return { ok: r.ok, status: r.status };
      }, icon.src);
      check(`manifest icon fetches successfully from the running page: ${icon.src}`, resp.ok);
    }

    // 既存機能への影響がないことの最小限スモーク確認(ホーム画面の主要要素)
    await page.waitForSelector("#screen-top.active, #screen-profile-create.active", { timeout: 10000 });
    check("app still boots to a valid initial screen", true);

    check("no uncaught console/page errors while loading with the new icons", consoleErrors.length === 0);
    if (consoleErrors.length) consoleErrors.forEach((e) => console.log("  console error:", e));
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\nTotal: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
  process.exitCode = fail > 0 ? 1 : 0;
})();
