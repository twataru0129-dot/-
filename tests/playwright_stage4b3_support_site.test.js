// 販売・課金対応 第4段階B-3「プライバシーポリシー・サポートページ」の専用テスト。
//
// - 公開ページとアプリ内のポリシーが一致すること、外部へ通信しないこと
// - ポリシーとサポートページの説明が、アプリの実際の動作と合っていること
// - 公開前の確認ツールが、Android版を仮のIDのまま残してもiOS版を正しく判定すること
//
// 使い方: node tests/playwright_stage4b3_support_site.test.js
//   STAGE4B3_SHOTS=<フォルダ> を付けると、確認用のスクリーンショットも保存する
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { chromium } = require("playwright");
const { installScriptedBridge } = require("./_storekit_bridge_stub.js");
const { buildSite, findOutdated, readRepoFile: read } = require("../tools/build-support-site.js");
const { checkIos, androidState } = require("../tools/check-release-readiness.js");

const ROOT = path.join(__dirname, "..");
const SHOTS = process.env.STAGE4B3_SHOTS;
const SITE = "support-site/public";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name, detail === undefined ? "" : JSON.stringify(detail)); }
}

// 値はテスト専用(example.comは説明用に予約されたドメイン)
const READY = {
  operatorName: "テスト運営者",
  contactEmail: "support@example.com",
  contactFormUrl: "https://example.com/contact",
  inquiryRetention: "対応が終わってから1年間",
  privacyPolicyUrl: "https://example.com/privacy",
  privacyPolicyDate: "2027年1月1日",
  appStoreUrl: "https://apps.apple.com/jp/app/id0000000000",
};

// リポジトリのファイルを、一部だけ書き換えたものとして読む関数を作る。
// editsは「パス→書き換える関数」。公開ページは、書き換えた内容から作り直す
function virtualRepo(edits, { rebuild = true } = {}) {
  const edited = (file) => (edits[file] ? edits[file](read(file)) : read(file));
  const site = rebuild ? buildSite(edited).files : {};
  return (file) => site[file] || edited(file);
}
const withValues = (values) => (source) => Object.entries(values).reduce((text, [key, value]) => {
  const replaced = text.replace(new RegExp(`(\\n    ${key}: )null,`), (_, head) => `${head}${JSON.stringify(value)},`);
  if (replaced === text) throw new Error(`js/app-info.jsに未確定の${key}が無い`);
  return replaced;
}, source);
const readyRepo = virtualRepo({ "js/app-info.js": withValues(READY) });

// /ready/ の下は、値が確定した後の内容を返す
function startServer() {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(req.url.split("?")[0]).slice(1);
    const ready = rel.startsWith("ready/");
    if (ready) rel = rel.slice("ready/".length);
    if (rel === "" || rel.endsWith("/")) rel += "index.html";
    try {
      const isText = /\.(html|js|css)$/.test(rel);
      const body = ready && isText ? readyRepo(rel) : fs.readFileSync(path.join(ROOT, rel));
      res.writeHead(200, { "Content-Type": MIME[path.extname(rel)] || "application/octet-stream" });
      res.end(body);
    } catch (e) { res.writeHead(404); res.end(); }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// ---------- ファイルの確認 ----------
function checkFiles() {
  check("F-1 公開ページが、アプリの本文と今の値から作ったものと一致する", findOutdated().length === 0, findOutdated());
  const site = { support: read(`${SITE}/index.html`), privacy: read(`${SITE}/privacy.html`) };
  const undecided = Object.values(buildSite().files).every((html) => html.includes("公開前の確認用") && html.includes('name="robots" content="noindex"'));
  check("F-2 未確定の間は、公開前の確認用と分かり、検索に載らない", undecided && Object.values(site).every((html) => html.includes("準備中")));
  const readyPages = Object.values(buildSite(readyRepo).files);
  check("F-3 確定すると、準備中・確認用の表示と検索の除外が消える", readyPages.every((html) => !/準備中|公開前|noindex/.test(html)));
  check("F-4 公開ページにスクリプト・埋め込み・外部の読み込みが無い", [...Object.values(site), ...readyPages]
    .every((html) => !/<script|<iframe|<form|<object|<embed|\son\w+=/i.test(html) && !/(?:src|<link[^>]*href)="https?:/i.test(html)
      && html.includes("default-src 'none'")) && !/url\(|@import/.test(read(`${SITE}/style.css`)));

  // 値は文章として扱い、HTMLとして解釈されない
  const escaped = Object.values(buildSite(virtualRepo({ "js/app-info.js": withValues({ operatorName: "<b>A&B</b>" }) })).files);
  check("F-5 運営者名などに記号があっても、文章として表示する", escaped.every((html) => html.includes("&#60;b&#62;A&#38;B&#60;/b&#62;") && !html.includes("<b>A&B")));

  check("F-6 公開ページは、アプリとWeb版の配布物に入らない",
    !read("app/assemble_www.sh").includes("support-site") && !read(".github/workflows/pages.yml").includes("support-site"));

  // 公開用ワークフローの確認部分を実際に動かす
  const script = read("support-site/.github/workflows/pages.yml").match(/run: \|\n([\s\S]*?)\n {6}- uses/)[1].replace(/^ {10}/gm, "");
  const gate = (files) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wfq-site-"));
    fs.mkdirSync(path.join(dir, "public"));
    for (const [file, html] of Object.entries(files)) fs.writeFileSync(path.join(dir, "public", path.basename(file)), html);
    const { status } = spawnSync("bash", ["-c", script], { cwd: dir });
    fs.rmSync(dir, { recursive: true });
    return status;
  };
  check("F-7 公開の処理は、未確定の項目が残っていれば止まり、確定していれば進む",
    gate(buildSite().files) === 1 && gate(buildSite(readyRepo).files) === 0);

  // ---------- 説明の根拠 ----------
  const jsFiles = fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js"));
  const calls = jsFiles.flatMap((f) => [...read(`js/${f}`).split("\n").map((l) => l.replace(/\/\/.*$/, "")).join("\n")
    .matchAll(/\bfetch\(|XMLHttpRequest|sendBeacon|new WebSocket|new EventSource|document\.cookie/g)].map((m) => `${f}:${m[0]}`));
  check("E-1 アプリの通信の命令は、同梱ファイルを読む2か所だけ", calls.length === 2 && calls.every((c) => /^(license-view|map)\.js:fetch\($/.test(c)), calls);
  const pbx = read("app/ios/App/App.xcodeproj/project.pbxproj");
  check("E-2 対応機種・買い切り・ファミリー共有・人数の説明が、設定と合っている",
    (pbx.match(/IPHONEOS_DEPLOYMENT_TARGET = ([\d.]+);/g) || []).every((l) => l.includes("16.0")) && site.support.includes("iOS 16・iPadOS 16以降")
    && /"displayPrice" : "400"/.test(read("app/ios/App/WFQStoreKitTest.storekit")) && /"type" : "NonConsumable"/.test(read("app/ios/App/WFQStoreKitTest.storekit"))
    && /"familyShareable" : false/.test(read("app/ios/App/WFQStoreKitTest.storekit")) && site.support.includes("ファミリー共有には対応していません")
    && /PROFILE_MAX_COUNT = 10;/.test(read("js/profile.js")) && site.support.includes("最大10人"));
  const permissions = read("app/ios/App/App/Info.plist").match(/NS\w+UsageDescription/g) || [];
  check("E-3 写真を読み取らず、位置情報や追跡の許可も求めない", permissions.join() === "NSPhotoLibraryAddUsageDescription", permissions);

  // ---------- 公開前の確認ツール ----------
  const PBX = "app/ios/App/App.xcodeproj/project.pbxproj", PLIST = "app/ios/App/App/Info.plist", KIT = "app/ios/App/WFQStoreKitTest.storekit";
  const id = (to) => (s) => s.replaceAll("com.prototype.wfqapp", to);
  const official = {
    "js/app-info.js": withValues(READY),
    [PBX]: id("com.example.quiz"),
    [PLIST]: (s) => id("com.example.quiz")(s).replace("(試作版)", ""),
    "js/entitlement.js": id("com.example.quiz"),
    [KIT]: id("com.example.quiz"),
  };
  const remaining = (edits, options) => checkIos(virtualRepo(edits, options)).filter((r) => r.problems.length).map((r) => r.title);
  const TITLES = ["アプリのID(Bundle ID)", "商品ID", "アプリ名と画面の「試作版」の表記", "運営者・お問い合わせ先・URL", "サポートページとプライバシーポリシー"];
  const only = (name, edits, title, options) => {
    const got = remaining({ ...official, ...edits }, options);
    check(name, got.length === 1 && got[0] === title, got);
  };
  check("C-1 今は、5つの項目すべてが未完了と判定する", remaining({}).join() === TITLES.join(), remaining({}));
  check("C-2 iOS版だけを正式な値にすれば、Android版が仮のIDのままでも、設定はそろったと判定する",
    remaining(official).length === 0 && androidState(virtualRepo(official)).startsWith("仮のIDのまま"), remaining(official));
  const androidFiles = ["app/android/app/build.gradle", "app/android/app/src/main/res/values/strings.xml"];
  const androidOnly = Object.fromEntries(androidFiles.map((f) => [f, id("com.example.quiz")]));
  check("C-3 Android版だけを変えても、iOS版は未完了のまま", remaining(androidOnly).join() === TITLES.join());
  check("C-4 Android版のIDを一部だけ変えると、注意が出る", androidState(virtualRepo({ [androidFiles[0]]: androidOnly[androidFiles[0]] })).startsWith("注意")
    && androidState(virtualRepo(androidOnly)) === "正式なIDに変更済み");
  only("C-5 Bundle IDの片方だけが仮のまま", { [PBX]: (s) => s.replace("com.prototype.wfqapp", "com.example.quiz") }, TITLES[0]);
  only("C-6 Bundle IDの2か所が食い違う", { [PBX]: (s) => s.replace("com.prototype.wfqapp", "com.example.quiz").replace("com.prototype.wfqapp", "com.example.quizz") }, TITLES[0]);
  for (const [label, file] of [["Info.plist", PLIST], ["entitlement.js", "js/entitlement.js"], ["storekit", KIT]]) {
    only(`C-7 商品IDが${label}だけ違う`, { [file]: (s) => official[file](s).replace(/quiz\.fullversion/, "quiz.fullversoin") }, TITLES[1]);
    only(`C-8 商品IDが${label}だけ仮のまま`, { [file]: (s) => (file === PLIST ? s.replace("(試作版)", "") : s) }, TITLES[1]);
  }
  only("C-9 アプリ名に試作版が残る", { [PLIST]: id("com.example.quiz") }, TITLES[2]);
  only("C-10 画面に試作版の表記が残る", { "index.html": (s) => s.replace("<title>世界の国旗クイズ</title>", "<title>世界の国旗クイズ(試作版)</title>") }, TITLES[2]);
  only("C-11 公開ページが古いまま", {}, TITLES[4], { rebuild: false });
  const without = (key) => { const v = { ...READY }; delete v[key]; return { "js/app-info.js": withValues(v) }; };
  check("C-12 お問い合わせ先は、メールとフォームのどちらか一方でよい",
    remaining({ ...official, ...without("contactEmail") }).length === 0 && remaining({ ...official, ...without("contactFormUrl") }).length === 0);
  const noContact = { ...READY }; delete noContact.contactEmail; delete noContact.contactFormUrl;
  check("C-13 両方とも無ければ未完了", remaining({ ...official, "js/app-info.js": withValues(noContact) }).includes(TITLES[3]));
  for (const key of ["operatorName", "inquiryRetention", "privacyPolicyDate", "privacyPolicyUrl", "appStoreUrl"]) {
    check(`C-14 ${key}が未確定なら未完了`, remaining({ ...official, ...without(key) }).includes(TITLES[3]));
  }
  for (const [key, bad] of [["contactEmail", "support@example"], ["contactFormUrl", "http://example.com/"], ["privacyPolicyUrl", "example.com/privacy"], ["appStoreUrl", "https://example.com/app"]]) {
    const got = checkIos(virtualRepo({ ...official, "js/app-info.js": withValues({ ...READY, [key]: bad }) }))[3].problems;
    check(`C-15 ${key}の形式が正しくなければ、場所を示して未完了`, got.length === 1 && got[0].message.includes("正しい形式でない") && got[0].line > 0, got);
  }
  const cli = spawnSync(process.execPath, [path.join(ROOT, "tools/check-release-readiness.js")], { encoding: "utf8" });
  check("C-16 実行すると、公開できないことと、実機・Sandboxの必須確認を表示し、終了コード1になる",
    cli.status === 1 && /iOS版はまだ公開できません/.test(cli.stdout) && /S1〜S10/.test(cli.stdout) && /オフライン起動/.test(cli.stdout), cli.stdout);
}

const normalize = (text) => text.replace(/\s+/g, "");

(async () => {
  checkFiles();
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  async function withPage(viewport, run, prepare = async () => {}) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: SHOTS ? 2 : 1 });
    const page = await context.newPage();
    const seen = { errors: [], external: [] };
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => seen.errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") seen.errors.push(m.text()); });
    page.on("request", (r) => { if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(base)) seen.external.push(r.url()); });
    try { await prepare(page); return await run(page, seen, context); } finally { await context.close(); }
  }

  // ---------- アプリと公開ページの一致 ----------
  for (const [label, prefix] of [["未確定", ""], ["確定後", "ready/"]]) {
    const appText = await withPage({ width: 390, height: 844 }, async (page) => {
      await page.goto(`${base}${prefix}index.html`);
      // アプリの操作ボタンと、公開前の案であることの注意書きは、ポリシーの本文ではない
      return page.$eval("#screen-privacy .license-content", (el) => [...el.children]
        .filter((c) => c.id !== "privacy-draft-note" && !c.classList.contains("app-info-actions")).map((c) => c.textContent).join("\n"));
    }, (page) => installScriptedBridge(page, {}));
    const siteText = await withPage({ width: 390, height: 844 }, async (page) => {
      await page.goto(`${base}${prefix}${SITE}/privacy.html`);
      return page.$eval(".policy", (el) => el.textContent);
    });
    const [a, b] = [normalize(appText), normalize(siteText)];
    check(`M-1 ${label}: アプリ内と公開ページのポリシーの文章が、最後まで一致する`, a.length > 1000 && b.startsWith(a), [a.length, b.length]);
    check(`M-2 ${label}: 公開ページだけにあるのは、お問い合わせ先の表示`,
      b.slice(a.length) === (prefix ? "お問い合わせフォームを開くメールを作成するメールアドレス：support@example.com" : "お問い合わせ先：準備中"), b.slice(a.length));
  }
  await withPage({ width: 390, height: 844 }, async (page) => {
    await page.goto(`${base}index.html`);
    const app = await page.$$eval(".purchase-compare-feature-list", (els) => els.map((ul) => [...ul.children].map((li) => li.textContent)));
    await page.goto(`${base}${SITE}/index.html`);
    const rows = await page.$$eval("tbody tr", (els) => els.map((tr) => [...tr.children].map((c) => c.textContent)));
    check("M-3 サポートページの比較表が、アプリの比較画面と一致する",
      rows.length === 8 && rows.every(([name, free, full], i) => app[0][i] === `${name}：${free}` && app[1][i] === `${name}：${full}`), rows);
  }, (page) => installScriptedBridge(page, {}));

  // ---------- 画面の大きさ・通信・リンク ----------
  const SIZES = [["iPhone小", 320, 568], ["iPhone", 390, 844], ["iPhone横", 844, 390], ["iPad", 820, 1180], ["iPad横", 1180, 820], ["PC", 1440, 900]];
  await Promise.all([["", "公開前"], ["ready/", "確定後"]].map(async ([prefix, state]) => {
    for (const [label, width, height] of SIZES) {
      await withPage({ width, height }, async (page, seen, context) => {
        const problems = [];
        for (const [file, name] of [["index.html", "サポート"], ["privacy.html", "プライバシーポリシー"]]) {
          await page.goto(`${base}${prefix}${SITE}/${file}`);
          if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `公開ページ_${state}_${label}_${name}.png`), fullPage: true });
          await page.$$eval("details", (els) => els.forEach((d) => { d.open = true; }));
          if (SHOTS && name === "サポート" && label === "iPhone") await page.locator("#faq").screenshot({ path: path.join(SHOTS, `公開ページ_${state}_${label}_よくある質問を開いた状態.png`) });
          problems.push(...await page.evaluate(() => {
            const out = [];
            if (document.documentElement.scrollWidth > window.innerWidth) out.push(`横にはみ出す ${document.documentElement.scrollWidth}`);
            document.querySelectorAll("h1, h2, p, li, a, td, th, summary").forEach((el) => {
              const r = el.getBoundingClientRect();
              if (r.left < -0.5 || r.right > window.innerWidth + 0.5) out.push(`切れている: ${el.textContent.trim().slice(0, 20)}`);
            });
            document.querySelectorAll(".toc a, .button, summary").forEach((el) => {
              if (el.getBoundingClientRect().height < 44) out.push(`押す範囲が小さい: ${el.textContent.trim()}`);
            });
            const image = document.querySelector(".hero img");
            if (!image.naturalWidth) out.push("アイコンが表示されない");
            if (getComputedStyle(document.querySelector(".hero")).borderBottomStyle !== "solid") out.push("スタイルが適用されない");
            return out.map((o) => `${document.title}: ${o}`);
          }));
        }
        const cookies = await context.cookies();
        check(`L-1 ${state} ${label}(${width}×${height}): はみ出し・外部通信・Cookie・エラーが無い`,
          !problems.length && !seen.external.length && !cookies.length && !seen.errors.length, { problems, ...seen, cookies });
      });
    }
  }));
  await withPage({ width: 390, height: 844 }, async (page) => {
    for (const [prefix, outside] of [["", ["https://reportaproblem.apple.com/"]], ["ready/", ["https://example.com/contact", "https://reportaproblem.apple.com/", "mailto:support@example.com"]]]) {
      const links = [];
      for (const file of ["index.html", "privacy.html"]) {
        await page.goto(`${base}${prefix}${SITE}/${file}`);
        links.push(...await page.$$eval("a", (els) => els.map((a) => ({ href: a.getAttribute("href"), ok: !a.getAttribute("href").startsWith("#") || !!document.querySelector(a.getAttribute("href")) }))));
      }
      const external = [...new Set(links.map((l) => l.href).filter((h) => !/^(#|\.\/(index|privacy)\.html$)/.test(h)))].sort();
      check(`L-2 ${prefix ? "確定後" : "公開前"}: ページ内のリンクに行き先があり、外へのリンクは決めたものだけ`, links.every((l) => l.ok) && external.join() === outside.join(), { links, external });
    }
    await page.goto(`${base}${SITE}/index.html`);
    await page.click("#contact a");
    await page.click("footer a");
    check("L-3 サポートページとプライバシーポリシーを行き来できる", (await page.textContent("h1")) === "サポート");
  });

  // ---------- 削除の説明と、実際の動作 ----------
  const seedAll = (page) => page.addInitScript(() => {
    if (localStorage.getItem("wfq_v1_profiles")) return;
    const suffixes = ["earned_titles", "attempts_count", "best_rate", "best_records", "capital_earned_titles", "capital_attempts_count", "capital_best_rate",
      "capital_best_records", "findcountry_collection", "findcountry_progress", "findcountry_nomiss_progress", "findcountry_pro_tiny", "encyclopedia_visited",
      "encyclopedia_map_checked", "encyclopedia_reviewed", "encyclopedia_region_visited", "encyclopedia_search_opened", "seven_wonders_lock", "trophy_earned",
      "trophy_stats", "common_progress", "trophy_pending_notify"];
    const profile = (id, name) => ({ id, name, flagId: "jp", createdAt: "2027-01-01T00:00:00.000Z", schemaVersion: 1, nameFrameId: null, backgroundId: null,
      favoriteTrophyIds: ["trophy_001", null, null], titleTrophyId: "trophy_001", trophyEarnedCount: 1, trophyTotalCount: 424 });
    localStorage.setItem("wfq_v1_profiles", JSON.stringify({ version: 1, nextSeq: 3, activeProfileId: "p1", rev: 1, profiles: [profile("p1", "あおい"), profile("p2", "そら")] }));
    for (const id of ["p1", "p2"]) for (const s of suffixes) localStorage.setItem(`wfq_v1_${id}_${s}`, "{}");
    const record = (profileId, score) => ({ profileId, difficultyId: "beginner", questionCount: 5, score, correctCount: 5, answeredCount: 5, rate: 100, avgElapsedSeconds: 3, playedAt: "2027-01-01T00:00:00.000Z" });
    localStorage.setItem("wfq_v1_findcountry_ranking", JSON.stringify({ version: 3, rev: 1, courses: { beginner_5: [record("p1", 500), record("p2", 400)] } }));
    localStorage.setItem("wfq_v1_sound_enabled", "false");
    localStorage.setItem("wfq_v1_map_pins_visible", "1");
  });
  const state = (page) => page.evaluate(() => {
    const ranking = JSON.parse(localStorage.getItem("wfq_v1_findcountry_ranking"));
    return {
      suffixes: PER_PROFILE_KEY_SUFFIXES.length,
      own: Object.keys(localStorage).filter((k) => k.startsWith("wfq_v1_p1_")),
      other: Object.keys(localStorage).filter((k) => k.startsWith("wfq_v1_p2_")).length,
      ranking: Object.values(ranking.courses).flat().map((r) => r.profileId).join(),
      profiles: JSON.parse(localStorage.getItem("wfq_v1_profiles")).profiles.map(({ id, name, flagId, favoriteTrophyIds, titleTrophyId }) => ({ id, name, flagId, favoriteTrophyIds, titleTrophyId })),
      settings: [localStorage.getItem("wfq_v1_sound_enabled"), localStorage.getItem("wfq_v1_map_pins_visible")].join(),
      full: EntitlementModule.hasFullVersion(),
      unknown: Object.keys(localStorage).filter((k) => !/^wfq_v1_(p\d+_\w+|profiles|findcountry_ranking|sound_enabled|map_pins_visible)$/.test(k)),
    };
  });
  const confirmTwice = async (page) => {
    await page.click("#reset-confirm-yes");
    await page.waitForFunction(() => document.getElementById("reset-confirm-text").textContent.includes("本当に"));
    await page.click("#reset-confirm-yes");
  };
  const openOwned = async (page) => {
    await installScriptedBridge(page, { owned: true });
    await seedAll(page);
    page.on("dialog", (d) => d.accept());
    await page.goto(`${base}index.html`);
    await page.waitForFunction(() => EntitlementModule.hasFullVersion());
  };
  await withPage({ width: 390, height: 844 }, async (page) => {
    await openOwned(page);
    const before = await state(page);
    check("D-1 保存場所は、ポリシーに書いた4種類(プロフィール・プレイ記録・ランキング・設定)だけで、購入の記録は保存しない",
      before.unknown.length === 0 && before.own.length === before.suffixes && before.ranking === "p1,p2", before);
    await page.click("#btn-reset-data");
    await confirmTwice(page);
    await page.waitForFunction(() => !JSON.parse(localStorage.getItem("wfq_v1_findcountry_ranking")).courses.beginner_5.some((r) => r.profileId === "p1"));
    const after = await state(page);
    check("D-2 リセットで、使用中のプロフィールのプレイ記録とランキングの記録が消える", after.own.length === 0 && after.ranking === "p2", after);
    check("D-3 プレイヤー名や国旗、ほかのプロフィール、設定、完全版の購入は残る", JSON.stringify(after.profiles) === JSON.stringify(before.profiles)
      && after.other === before.other && after.settings === before.settings && after.full, after);
  });
  await withPage({ width: 390, height: 844 }, async (page) => {
    await openOwned(page);
    const before = await state(page);
    await page.evaluate(() => ProfileModule.openManageScreen({ returnTo: "screen-profile-select" }));
    await page.click("#btn-profile-delete");
    await Promise.all([page.waitForNavigation(), confirmTwice(page)]);
    await page.waitForFunction(() => EntitlementModule.hasFullVersion());
    const after = await state(page);
    check("D-4 プロフィールの削除で、そのプロフィールの情報と記録がすべて消え、ほかは残る", after.own.length === 0 && after.ranking === "p2"
      && after.profiles.map((p) => p.id).join() === "p2" && after.other === before.other && after.settings === before.settings, after);
    check("D-5 最後の1人は削除できない", await page.evaluate(() => ProfileModule.deleteProfile("p2").ok === false));
  });

  // ---------- アプリ内の画面 ----------
  for (const [prefix, label] of [["", "未確定"], ["ready/", "確定後"]]) {
    for (const [size, width, height] of SIZES) {
      await withPage({ width, height }, async (page, seen) => {
        await page.goto(`${base}${prefix}index.html`);
        await page.click("#btn-open-privacy");
        const wide = await page.evaluate(() => [...document.querySelectorAll("#screen-privacy h2, #screen-privacy p, #screen-privacy li, #screen-privacy button, #screen-privacy a")]
          .filter((el) => el.offsetParent && (el.getBoundingClientRect().right > window.innerWidth + 0.5 || el.scrollWidth > el.clientWidth + 1)).map((el) => el.textContent.trim().slice(0, 20)));
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `アプリ内_${label}_${size}_プライバシーポリシー.png`), fullPage: true, animations: "disabled" });
        check(`V-1 アプリ内のプライバシーポリシー ${label} ${size}: 文章が切れず、外部通信もエラーも無い`, !wide.length && !seen.external.length && !seen.errors.length, { wide, ...seen });
      }, async (page) => { await installScriptedBridge(page, {}); await seedAll(page); });
    }
  }

  await browser.close();
  server.close();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
