// 販売・課金対応 第4段階B-2「正式公開に向けたアプリ改善」の専用テスト。
//
// プライバシーポリシー・お問い合わせ、無料版とトロフィー数の表記、iOSの
// シェア、承認が必要な購入の案内、iOSの設定ファイルを確かめる。Web版と
// Android版に意図しない変化が無いことも確かめる。
// 実際のiOSの共有画面・写真への保存・メニューの言語は、実機での確認が必要。
//
// 使い方: node tests/playwright_stage4b2_release_readiness.test.js
//   STAGE4B2_SHOTS=<フォルダ> を付けると、確認用のスクリーンショットも保存する
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { chromium } = require("playwright");
const { seedDefaultProfile } = require("./_profile_test_helper.js");
const { installScriptedBridge } = require("./_storekit_bridge_stub.js");
const { findRemaining } = require("../tools/check-release-readiness.js");

const ROOT = path.join(__dirname, "..");
const SHOTS = process.env.STAGE4B2_SHOTS;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
const CATCHPHRASE = "世界は広い。君はどこまで知っている？";
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name, detail === undefined ? "" : JSON.stringify(detail)); }
}

// js/app-info.jsの確定前の値を、テスト用の値に置き換えた内容
function appInfoWith(values) {
  let source = read("js/app-info.js");
  for (const [key, value] of Object.entries(values)) {
    const replaced = source.replace(new RegExp(`(\\n    ${key}: )null,`), (_, head) => `${head}${JSON.stringify(value)},`);
    if (replaced === source) throw new Error(`js/app-info.jsに未確定の${key}が無い`);
    source = replaced;
  }
  return source;
}

// 値はテスト専用(example.comは説明用に予約されたドメイン)
const READY = {
  operatorName: "テスト運営者",
  contactEmail: "support@example.com",
  contactFormUrl: "https://example.com/contact",
  privacyPolicyUrl: "https://example.com/privacy",
  privacyPolicyDate: "2027年1月1日",
  appStoreUrl: "https://apps.apple.com/jp/app/id0000000000",
};

function startServer() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split("?")[0]);
    const file = path.join(ROOT, rel === "/" ? "index.html" : rel);
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

const text = (page, sel) => page.$eval(sel, (el) => el.textContent.trim());
const visible = (page, sel) => page.locator(sel).isVisible();
const activeScreen = (page) => page.$eval(".screen.active", (el) => el.id);
const waitText = (page, sel, part) => page.waitForFunction(
  ([s, p]) => document.querySelector(s).textContent.includes(p), [sel, part], { timeout: 5000 }
);
const openCompare = async (page) => {
  await page.evaluate(() => window.openPurchaseCompareScreen());
  await page.waitForSelector("#screen-purchase-compare.active");
};
async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), animations: "disabled" });
}

// 端末の共有画面の代わりに、渡された内容を記録する
const recordShares = (page) => page.addInitScript(() => {
  window.__shares = [];
  window.__copied = [];
  navigator.canShare = () => true;
  navigator.share = async (data) => {
    window.__shares.push({ text: data.text, title: data.title, url: data.url, files: (data.files || []).map((f) => ({ type: f.type, size: f.size })) });
  };
  Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.__copied.push(t); } } });
});

// 4種類のシェア(プロフィール・結果・ランキング・記念画像)で渡される内容
async function shareAll(page) {
  await page.evaluate(() => { showScreen("screen-profile-myprofile"); document.getElementById("btn-myprofile-share").click(); });
  await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 20000 });
  const copyVisible = await visible(page, "#btn-profile-share-copy");
  await shot(page, `シェア_${page.viewportSize().width}_${copyVisible ? "URLあり" : "URLなし"}`);
  await page.click("#btn-profile-share-send");
  await waitText(page, "#profile-share-status", "シェアしました");
  const shared = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 8;
    const ids = (p) => ({
      modal: `${p}-modal`, loading: `${p}-loading`, ready: `${p}-ready`, error: `${p}-error`, img: `${p}-img`,
      iosHint: `${p}-ios-hint`, status: `${p}-status`, errorText: `${p}-error-text`,
    });
    // 結果・ランキングは、画像の中身に関わらず同じ文章の作り方を使う
    for (const p of ["game-result-share", "ranking-share"]) {
      const sendBtn = document.createElement("button");
      sendBtn.id = `test-send-${p}`;
      document.body.appendChild(sendBtn);
      const c = ShareCore.createShareController({
        ids: { ...ids(p), sendBtn: sendBtn.id }, generate: async () => canvas, filename: "t.png",
        buildShareText: () => `${ShareCore.CATCHPHRASE}\n${ShareCore.getGameShareUrl()}`,
      });
      c.initUI();
      await c.openPreview();
      const before = window.__shares.length;
      sendBtn.click();
      while (window.__shares.length === before) await new Promise((r) => setTimeout(r, 10));
      c.closePreview();
      sendBtn.remove();
    }
    await ShareCore.shareOrSaveCanvas(canvas, { filename: "memorial.png" });
    return window.__shares;
  });
  return { shared, copyVisible, copyButtons: await page.$$eval(
    "#btn-profile-share-copy, #btn-game-result-share-copy, #btn-ranking-share-copy",
    (els) => els.map((el) => !el.classList.contains("hidden"))
  ) };
}

const scenarios = [];
function scenario(name, options, run) { scenarios.push({ name, options, run }); }

// ---------- Web版 ----------
scenario("Web版", { web: true, share: true }, async (page, { base }) => {
  check("W-1 ホームに、アプリ版だけの入口が出ない", !(await visible(page, "#home-app-info-links"))
    && !(await visible(page, "#btn-purchase-status")) && !(await visible(page, "#home-free-version-banner")));
  check("W-2 すべての機能が使える", await page.evaluate(() => EntitlementModule.hasFullVersion()));
  const { shared, copyButtons } = await shareAll(page);
  check("W-3 4種類のシェアの文章に、これまでどおり公開中のURLが入る",
    shared.length === 4 && shared.every((s) => s.text === `${CATCHPHRASE}\n${base}` && s.files[0].type === "image/png"), shared);
  check("W-4 URLのコピーボタンが3か所とも出る", copyButtons.every((v) => v), copyButtons);
  await page.click("#btn-profile-share-copy");
  await waitText(page, "#profile-share-status", "コピーしました");
  check("W-5 コピーされるのは公開中のURL", (await page.evaluate(() => window.__copied)).join() === base);
});

// ---------- プライバシーポリシー・お問い合わせ ----------
scenario("アプリ版(未確定)", {}, async (page) => {
  check("P-1 ホームに2つの入口が出る", await visible(page, "#btn-open-privacy") && await visible(page, "#btn-open-contact"));
  await page.click("#btn-open-privacy");
  check("P-2 プライバシーポリシーが開く", await activeScreen(page) === "screen-privacy");
  const body = await text(page, "#screen-privacy .license-content");
  check("P-3 扱う情報・広告・購入・シェア・削除・連絡先の説明がある",
    ["端末の中に保存", "広告", "完全版の購入", "シェアと画像の保存", "情報の削除", "運営者とお問い合わせ"].every((w) => body.includes(w)));
  check("P-4 未確定の項目は準備中と表示し、公開前の案だと分かる",
    body.includes("正式公開前の案") && body.includes("運営者：準備中") && body.includes("制定日：準備中"));
  await page.click("#btn-privacy-contact");
  check("P-5 プライバシーポリシーからお問い合わせへ進める", await activeScreen(page) === "screen-contact");
  check("P-6 未確定の間は準備中とだけ表示し、連絡先もリンクも出さない",
    (await text(page, "#contact-pending")).includes("準備中") && !(await visible(page, "#contact-ready")));
  const hrefs = await page.$$eval("#screen-privacy a, #screen-contact a", (els) => els.map((a) => [a.getAttribute("href"), a.offsetParent !== null]));
  check("P-7 行き先の無いリンクが画面に出ない", hrefs.length === 3 && hrefs.every(([href, shown]) => href === null && !shown), hrefs);
  await page.click("#screen-contact .btn-back");
  check("P-8 戻ると、開いた元のプライバシーポリシーに戻る", await activeScreen(page) === "screen-privacy");
  await page.click("#screen-privacy .btn-back");
  check("P-9 もう一度戻るとホームに戻る", await activeScreen(page) === "screen-top");
  await page.click("#btn-open-contact");
  await page.click("#screen-contact .btn-back");
  check("P-10 ホームから開いたお問い合わせは、ホームに戻る", await activeScreen(page) === "screen-top");
});

scenario("アプリ版(確定後)", { appInfo: READY, share: true }, async (page) => {
  await page.click("#btn-open-privacy");
  const body = await text(page, "#screen-privacy .license-content");
  check("R-1 確定した運営者名と制定日が出て、案の注意書きが消える",
    body.includes("運営者：テスト運営者") && body.includes("制定日：2027年1月1日") && !(await visible(page, "#privacy-draft-note")));
  const link = (sel) => page.$eval(sel, (a) => [a.href, a.target, a.offsetParent !== null].join(" "));
  check("R-2 公開ページへのリンクが出る", await link("#privacy-public-link") === "https://example.com/privacy _blank true");
  await page.click("#btn-privacy-contact");
  check("R-3 フォームとメールのリンクが出て、準備中の表示が消える",
    await link("#contact-form-link") === "https://example.com/contact _blank true"
    && await link("#contact-email-link") === "mailto:support@example.com  true"
    && await text(page, "#contact-email-text") === "support@example.com" && !(await visible(page, "#contact-pending")));
  const { shared, copyButtons } = await shareAll(page);
  check("R-4 App StoreのURLが確定すると、シェアの文章に入る",
    shared.length === 4 && shared.every((s) => s.text === `${CATCHPHRASE}\n${READY.appStoreUrl}`), shared);
  check("R-5 URLのコピーボタンも使えるようになる", copyButtons.every((v) => v), copyButtons);
});

scenario("アプリ版(不正な値)", { appInfo: {
  contactEmail: "support@example", contactFormUrl: "http://example.com/contact",
  privacyPolicyUrl: "javascript:alert(1)", appStoreUrl: "https://apps.apple.com.example.com/app",
} }, async (page) => {
  const values = await page.evaluate(() => AppInfoModule.getValues());
  check("R-6 形式の正しくない連絡先やURLは、未確定として扱う", Object.values(values).every((v) => v === null), values);
  await page.click("#btn-open-contact");
  check("R-7 その場合も準備中と表示する", await visible(page, "#contact-pending") && !(await visible(page, "#contact-ready")));
});

// ---------- iOSのシェア ----------
scenario("iOSのシェア", { share: true }, async (page) => {
  const { shared, copyVisible, copyButtons } = await shareAll(page);
  check("S-1 4種類のシェアすべてで、URLなしの文章と画像を渡す", shared.length === 4
    && shared.every((s) => s.text === CATCHPHRASE && s.url === undefined && s.files.length === 1 && s.files[0].type === "image/png" && s.files[0].size > 0), shared);
  check("S-2 共有できるURLが無い間は、コピーボタンを3か所とも出さない", !copyVisible && copyButtons.every((v) => !v), copyButtons);
  await page.evaluate(() => document.getElementById("btn-profile-share-copy").click());
  await page.waitForTimeout(100);
  check("S-3 無効なURLをコピーしない", (await page.evaluate(() => window.__copied)).length === 0);
  check("S-4 シェアの後のトロフィー(世界への名刺)は、これまでどおり獲得できる",
    await page.evaluate(() => Object.keys(localStorage).some((k) => k.endsWith("trophy_earned") && localStorage.getItem(k).includes("trophy_428"))));
});

scenario("Android版", { android: true, share: true }, async (page, { base }) => {
  const { shared, copyButtons } = await shareAll(page);
  check("A-1 Android版のシェアの文章とコピーボタンは、これまでと変わらない",
    shared.every((s) => s.text === `${CATCHPHRASE}\n${base}`) && copyButtons.every((v) => v), shared);
  await page.evaluate(() => showScreen("screen-top"));
  check("A-2 購入の準備ができていないことと、価格の表示は変わらない", await page.evaluate(() => !EntitlementModule.hasFullVersion()
    && EntitlementModule.getFullVersionPriceLabel() === "¥400" && EntitlementModule.getStoreState().entitlement === "unsupported"));
});

// ---------- 表記 ----------
scenario("無料版の表記", {}, async (page) => {
  check("T-1 ホームの案内が「無料版」になっている", (await text(page, "#home-free-version-banner")).includes("現在は無料版をご利用中です"));
  await openCompare(page);
  const cards = await page.$$eval(".purchase-compare-card", (els) => els.map((el) => el.textContent));
  check("T-2 トロフィーの説明が、無料版213個・完全版は全456個（424種類）",
    cards[0].includes("トロフィー：213個への挑戦") && cards[1].includes("トロフィー：全456個（424種類）への挑戦"), cards);
  const counts = await page.evaluate(() => {
    renderTrophyListScreen();
    const ids = [...document.querySelectorAll("#trophy-grid .trophy-card")].map((c) => c.dataset.trophyId);
    return { cards: ids.length, kinds: new Set(ids).size };
  });
  check("T-3 画面の数が、アプリのトロフィーの定義と合っている(424種類)", counts.kinds === 424, counts);
  check("T-4 定義の合計が無料213・全456", /free: 213, paidRequired: 243, total: 456/.test(read("js/trophy.js")));
  await page.evaluate(() => { showScreen("screen-top"); document.getElementById("btn-purchase-status").click(); });
  check("T-5 購入情報も「無料版」", await text(page, "#purchase-status-current") === "現在は無料版をご利用中です。");
});

scenario("完全版の表示", { owned: true }, async (page) => {
  await page.waitForFunction(() => EntitlementModule.hasFullVersion());
  check("F-1 完全版では無料版の案内が出ず、2つの入口は出る",
    !(await visible(page, "#home-free-version-banner")) && await visible(page, "#btn-open-privacy") && await visible(page, "#btn-open-contact"));
  await openCompare(page);
  check("F-2 完全版を利用中と表示し、購入ボタンを出さない",
    await text(page, "#purchase-compare-status") === "✓ 完全版をご利用中です。" && !(await visible(page, "#btn-purchase-unlock")));
});

// ---------- 承認が必要な購入(Ask to Buy) ----------
const pendingPurchase = (page) => page.evaluate(() => {
  window.__store.handlers.purchase = () => Promise.resolve({ status: "pending", entitlement: window.__store.entitlement(false) });
});
scenario("承認が必要な購入: 案内が残らない", {}, async (page) => {
  await openCompare(page);
  const normal = await text(page, "#purchase-compare-status");
  await pendingPurchase(page);
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "まだ完了していません");
  await shot(page, "購入_承認が必要な場合の案内");
  const started = Date.now();
  check("B-1 「承認待ち」とは表示せず、購入が完了していないことだけを伝える", !(await text(page, "#screen-purchase-compare")).includes("承認待ち"));
  check("B-2 完全版は解放せず、ボタンも使える", await page.evaluate(() => !EntitlementModule.hasFullVersion())
    && await page.$eval("#btn-purchase-unlock", (b) => !b.disabled));
  await page.waitForFunction((t) => document.querySelector("#purchase-compare-status").textContent.trim() === t, normal, { timeout: 14000 });
  check("B-3 案内は、読める時間(8秒以上)を置いて、操作しなくても消える", Date.now() - started > 8000, Date.now() - started);
  await page.evaluate(() => { showScreen("screen-top"); document.getElementById("btn-purchase-status").click(); });
  check("B-4 購入情報にも残らず、無料版と表示する", await text(page, "#purchase-status-current") === "現在は無料版をご利用中です。");
});

scenario("承認が必要な購入: アプリを離れる・別の結果", {}, async (page) => {
  await openCompare(page);
  await pendingPurchase(page);
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "まだ完了していません");
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "先ほど購入の手続きをしています");
  check("B-5 続けて押しても、購入の申請を重ねない", await page.evaluate(() => window.__store.calls.purchase) === 1);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.visibilityState;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  check("B-6 アプリを離れて戻ると、案内が消えている", await text(page, "#purchase-compare-status") === "");
  // 保留の案内を出した後に別の結果が出たら、時間がたってもその結果は消さない
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "先ほど購入の手続きをしています");
  await page.click("#btn-purchase-restore");
  await waitText(page, "#purchase-compare-status", "復元できる購入が見つかりませんでした");
  await page.waitForTimeout(11000);
  check("B-7 後から出た別の案内は消さない", (await text(page, "#purchase-compare-status")).includes("復元できる購入が見つかりませんでした"));
  await page.evaluate(() => { window.__store.setOwned(true); window.__store.emit(window.__store.entitlement()); });
  check("B-8 後から承認されれば、操作なしで完全版になる", await text(page, "#purchase-compare-status") === "✓ 完全版をご利用中です。");
});

// ---------- 画面の大きさ ----------
const SIZES = [["iPhone小", 320, 568], ["iPhone", 390, 844], ["iPhone横", 844, 390], ["iPad", 820, 1180], ["iPad横", 1180, 820], ["PC", 1440, 900]];
for (const [label, width, height] of SIZES) {
  for (const ready of [false, true]) {
    scenario(`画面 ${label}${ready ? "(確定後)" : ""}`, { viewport: { width, height }, appInfo: ready ? READY : undefined }, async (page) => {
      const problems = [];
      const inspect = async (screen) => {
        const found = await page.evaluate((id) => {
          const root = document.getElementById(id);
          const out = [];
          if (document.documentElement.scrollWidth > window.innerWidth) out.push(`横にはみ出す: ${document.documentElement.scrollWidth}px`);
          // ホームの既存のカードは、飾りを枠からはみ出させて隠す作りのため、
          // 案内バナーと下部の入口だけを調べる
          const targets = id === "screen-top"
            ? root.querySelectorAll("#home-free-version-banner, .home-footer button") : root.querySelectorAll("h2, p, li, a, button");
          targets.forEach((el) => {
            if (el.offsetParent === null) return;
            const r = el.getBoundingClientRect();
            if (r.left < -0.5 || r.right > window.innerWidth + 0.5 || el.scrollWidth > el.clientWidth + 1) out.push(`切れている: ${el.textContent.trim().slice(0, 20)}`);
          });
          const title = root.querySelector(".ency-title, .purchase-compare-title");
          const back = root.querySelector(".btn-back");
          if (title && back) {
            const t = title.getBoundingClientRect(), b = back.getBoundingClientRect();
            if (b.right > t.left && b.left < t.right && b.bottom > t.top && b.top < t.bottom) out.push("戻るボタンと見出しが重なる");
            if (t.height > 48) out.push("見出しが2行になる");
          }
          return out;
        }, screen);
        problems.push(...found.map((f) => `${screen}: ${f}`));
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${label}${ready ? "_確定後" : ""}_${screen}.png`), fullPage: true, animations: "disabled" });
      };
      await inspect("screen-top");
      await page.click("#btn-open-privacy");
      await inspect("screen-privacy");
      await page.click("#btn-privacy-contact");
      await inspect("screen-contact");
      await openCompare(page);
      await inspect("screen-purchase-compare");
      check(`L-1 ${label}${ready ? "(確定後)" : ""}(${width}×${height}): ホーム・プライバシー・お問い合わせ・比較画面に、はみ出しや重なりが無い`, problems.length === 0, problems);
    });
  }
}

// ---------- ファイルの確認 ----------
function checkFiles() {
  // 本物のiOSアプリの配信元(capacitor://localhost)では、ブリッジの状態によらず
  // 無効なURLを返さない
  const shareUrl = (location, capacitor) => {
    const context = vm.createContext({ location, window: { Capacitor: capacitor }, navigator: {}, document: {}, console });
    return vm.runInContext(`${read("js/sharecore.js")};ShareCore.getGameShareUrl()`, context);
  };
  const ios = { protocol: "capacitor:", origin: "capacitor://localhost", pathname: "/", href: "capacitor://localhost/" };
  const web = { protocol: "https:", origin: "https://example.com", pathname: "/game/index.html", href: "https://example.com/game/index.html" };
  check("S-5 capacitor://localhostでは、ブリッジが使えなくても無効なURLを返さない",
    shareUrl(ios, undefined) === "" && shareUrl(ios, { getPlatform: () => "ios" }) === "");
  check("W-6 Web版のURLの作り方は変わらない", shareUrl(web, undefined) === "https://example.com/game/");

  const plist = read("app/ios/App/App/Info.plist");
  const value = (key) => (plist.match(new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`)) || [])[1];
  check("I-1 写真は「追加」の権限だけを、理由を添えて求める",
    /「写真」に保存/.test(value("NSPhotoLibraryAddUsageDescription") || "") && !plist.includes("<key>NSPhotoLibraryUsageDescription</key>"));
  check("I-2 カメラ・位置情報・追跡などの権限を求めない",
    (plist.match(/<key>NS\w+UsageDescription<\/key>/g) || []).length === 1);
  const pbx = read("app/ios/App/App.xcodeproj/project.pbxproj");
  check("I-3 基本の言語が日本語で、対応言語も日本語だけ", value("CFBundleDevelopmentRegion") === "ja"
    && /<key>CFBundleLocalizations<\/key>\s*<array>\s*<string>ja<\/string>\s*<\/array>/.test(plist)
    && /developmentRegion = ja;/.test(pbx) && /knownRegions = \(\s*ja,\s*Base,\s*\);/.test(pbx));
  check("I-4 iPadへの対応と画面の向きが変わらない", (pbx.match(/TARGETED_DEVICE_FAMILY = "1,2";/g) || []).length === 2
    && plist.includes("<key>UISupportedInterfaceOrientations~ipad</key>") && (plist.match(/UIInterfaceOrientation\w+<\/string>/g) || []).length === 7);

  const shipped = ["index.html", ...fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js")).map((f) => `js/${f}`)];
  check("T-6 配布物に「無料体験版」の表記が残っていない", shipped.every((f) => !read(f).includes("無料体験版")));
  check("T-7 アプリの画面には「試作版」の表記が無い", shipped.every((f) => !read(f).includes("試作版")));
  const [trial, ids, undecided] = findRemaining().map((r) => r.places);
  check("T-8 正式版で差し替える箇所の一覧に、試作版の表記・仮のID・未確定の項目が出る",
    trial.some((p) => p.file.endsWith("Info.plist")) && ids.length > 0 && undecided.length > 0);
  check("T-9 すべて差し替えると、一覧が空になる", findRemaining((file) => read(file)
    .replace(/\(?試作版\)?|-prototype/g, "").replace(/com\.prototype\.wfqapp/g, "com.example.app").replace(/^( {4}\w+: )null,/gm, '$1"",'))
    .every((r) => r.places.length === 0));
}

(async () => {
  checkFiles();
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  async function runScenario({ name, options, run }) {
    const errors = [];
    const external = [];
    const context = await browser.newContext({ viewport: options.viewport || { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1 });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("request", (r) => { if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(base)) external.push(r.url()); });
    try {
      if (options.android) await page.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {} }; });
      else if (!options.web) await installScriptedBridge(page, { owned: !!options.owned });
      if (options.share) await recordShares(page);
      if (options.appInfo) {
        await page.route("**/js/app-info.js", (route) => route.fulfill({ contentType: "text/javascript", body: appInfoWith(options.appInfo) }));
      }
      await seedDefaultProfile(page);
      await page.goto(base, { waitUntil: "load" });
      if (!options.web) await page.waitForFunction(() => EntitlementModule.getStoreState().entitlement !== "checking");
      await run(page, { base });
      check(`${name}: エラーも外部への通信も無い`, errors.length === 0 && external.length === 0, { errors, external });
    } catch (e) {
      check(`${name}: 最後まで実行できた`, false, String(e).split("\n").slice(0, 3));
    } finally {
      await context.close();
    }
  }

  const queue = scenarios.slice();
  await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) await runScenario(queue.shift()); }));
  await browser.close();
  server.close();
  console.log(`\n合計: ${pass + fail}件 / 成功 ${pass}件 / 失敗 ${fail}件`);
  process.exit(fail === 0 ? 0 : 1);
})();
