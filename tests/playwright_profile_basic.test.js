// ==========================================================
// プロフィール機能(第1段階)基本動作テスト。
// 初回起動時の強制作成・名前バリデーション・198国旗ピッカー(検索・
// 地域フィルター・ネパール/スイス等の表示)・プロフィール追加・
// 選択画面の表示・名前変更・国旗変更・削除(最後の1人は削除不可)・
// ホーム画面のプロフィールボタン・7不思議用6国旗の非改変を確認する。
// 実行方法: node tests/playwright_profile_basic.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const MIME = {
  ".html": "text/html", ".js": "application/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".webp": "image/webp", ".geojson": "application/json",
};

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

async function newPage(browser, consoleErrors) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

// マイプロフィール画面導入(PR#186)以降、ホームの#btn-profile-openは
// まず#screen-profile-myprofileへ遷移するようになった(以前は
// #screen-profile-selectへ直接遷移していた)。プロフィール選択画面を
// 開きたい既存のテストはすべて、マイプロフィール画面の
// 「プロフィール切替」(#btn-myprofile-switch)を経由する現行の導線に
// 合わせる
async function openProfileSelectScreen(page) {
  await page.click("#btn-profile-open");
  await page.waitForSelector("#screen-profile-myprofile.active");
  await page.click("#btn-myprofile-switch");
  await page.waitForSelector("#screen-profile-select.active");
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const browser = await chromium.launch();
  const consoleErrors = [];

  try {
    const base = `http://127.0.0.1:${port}/index.html`;

    // ---- 1. 初回起動: プロフィール未作成ならゲームへ進めない ----
    const page = await newPage(browser, consoleErrors);
    await page.goto(base);
    await page.waitForSelector("#screen-profile-create.active", { timeout: 5000 });
    check("プロフィール未作成時、強制作成画面が表示される", true);
    const backHidden = await page.locator("#profile-create-back").evaluate((el) => getComputedStyle(el).display === "none");
    check("強制作成画面では戻るボタンが表示されない", backHidden === true);
    const submitDisabledInitially = await page.isDisabled("#profile-create-submit");
    check("名前・国旗とも未入力では作成ボタンが無効", submitDisabledInitially === true);

    // ---- 2. 名前バリデーション ----
    await page.fill("#profile-create-name-input", "   ");
    await page.waitForTimeout(30);
    const emptyError = await page.textContent("#profile-create-name-error");
    check("空白のみの名前はエラー表示される", emptyError.length > 0);
    check("空白のみの名前では作成ボタンが無効のまま", await page.isDisabled("#profile-create-submit"));

    await page.fill("#profile-create-name-input", "あ".repeat(13));
    await page.waitForTimeout(30);
    const longError = await page.textContent("#profile-create-name-error");
    check("13文字の名前はエラー表示される(12文字制限)", longError.length > 0);

    await page.fill("#profile-create-name-input", "あ".repeat(12));
    await page.waitForTimeout(30);
    check("12文字ちょうどの名前はエラーなし", (await page.textContent("#profile-create-name-error")) === "");

    await page.fill("#profile-create-name-input", "🎌にほん");
    await page.waitForTimeout(30);
    const emojiErrorEmpty = (await page.textContent("#profile-create-name-error")) === "";
    check("絵文字を含む短い名前はコードポイント単位で正しく許可される", emojiErrorEmpty);

    // ---- 3. 国旗ピッカー: 198件・検索・地域フィルター・特殊形状国旗 ----
    const flagCount = await page.locator(".profile-flag-grid-item").count();
    check("国旗ピッカーに198件すべて表示される", flagCount === 198);
    const npVisible = await page.locator('.profile-flag-grid-item[data-id="np"]').count();
    check("ネパール(非四角形国旗)が選択肢に含まれる", npVisible === 1);
    const chVisible = await page.locator('.profile-flag-grid-item[data-id="ch"]').count();
    check("スイス(正方形国旗)が選択肢に含まれる", chVisible === 1);

    await page.fill("#profile-flag-search-input", "日本");
    await page.waitForTimeout(30);
    const jpSearchVisible = await page.locator(".profile-flag-grid-item:not(.hidden)").count();
    check("国名検索「日本」で絞り込まれる", jpSearchVisible === 1);
    await page.fill("#profile-flag-search-input", "");

    await page.click('.profile-flag-region-chip[data-region="europe"]');
    await page.waitForTimeout(30);
    const europeVisible = await page.locator(".profile-flag-grid-item:not(.hidden)").count();
    check("地域フィルター「ヨーロッパ」で46件に絞り込まれる", europeVisible === 46);
    await page.click('.profile-flag-region-chip[data-region="all"]');

    // ---- 4. 名前・国旗が有効な場合のみ作成ボタンが有効 ----
    await page.fill("#profile-create-name-input", "わたる");
    await page.waitForTimeout(30);
    check("名前のみ有効、国旗未選択では作成ボタンが無効", await page.isDisabled("#profile-create-submit"));
    await page.click('.profile-flag-grid-item[data-id="jp"]');
    check("名前・国旗とも有効になると作成ボタンが有効になる", !(await page.isDisabled("#profile-create-submit")));

    await page.click("#profile-create-submit");
    await page.waitForLoadState("load");
    await page.waitForSelector("#screen-top.active", { timeout: 5000 });
    check("作成後、ホーム画面(screen-top)へ進む", true);

    // ---- 5. ホーム画面のプロフィールボタン・7不思議6国旗の非改変 ----
    const homeName = await page.textContent("#home-profile-name");
    check("ホーム画面のプロフィールボタンに名前が反映される", homeName === "わたる");
    const sevenWondersFlags = await page.locator(".home-flags-row img").evaluateAll(
      (imgs) => imgs.map((img) => img.getAttribute("src"))
    );
    check(
      "世界7不思議用の6国旗の種類・順序が変更されていない",
      JSON.stringify(sevenWondersFlags) === JSON.stringify([
        "./assets/flags/jp.svg", "./assets/flags/fr.svg", "./assets/flags/br.svg",
        "./assets/flags/za.svg", "./assets/flags/au.svg", "./assets/flags/ca.svg",
      ])
    );
    const catchphrase = await page.textContent(".home-subtitle");
    check("キャッチフレーズが変更されていない", catchphrase.trim() === "世界は広い。君はどこまで知っている？");

    // プロフィールボタンと6国旗が画面内で重なっていないか(矩形の重なりなし)
    const overlap = await page.evaluate(() => {
      const btn = document.getElementById("btn-profile-open").getBoundingClientRect();
      const row = document.querySelector(".home-flags-row").getBoundingClientRect();
      return !(btn.bottom <= row.top || btn.top >= row.bottom);
    });
    check("プロフィールボタンと6国旗の行が重なっていない", overlap === false);

    // ---- 6. 2人目のプロフィールを追加・選択画面・最大人数未満では削除可 ----
    await openProfileSelectScreen(page);
    let cardCount = await page.locator(".profile-select-card").count();
    check("選択画面にプロフィールが1件表示される", cardCount === 1);

    await page.click("#btn-profile-add");
    await page.waitForSelector("#screen-profile-create.active");
    const backVisibleNonForced = await page.locator("#profile-create-back").evaluate((el) => getComputedStyle(el).display !== "none");
    check("2人目追加時は戻るボタンが表示される", backVisibleNonForced);
    await page.fill("#profile-create-name-input", "かける");
    await page.click('.profile-flag-grid-item[data-id="br"]');
    await page.click("#profile-create-submit");
    await page.waitForLoadState("load");
    await page.waitForSelector("#screen-top.active");
    const activeAfterAdd = await page.textContent("#home-profile-name");
    check("新規プロフィール作成直後は、そのプロフィールがアクティブになる", activeAfterAdd === "かける");

    await openProfileSelectScreen(page);
    cardCount = await page.locator(".profile-select-card").count();
    check("選択画面にプロフィールが2件表示される", cardCount === 2);
    const activeBadgeCount = await page.locator(".profile-select-card.is-active").count();
    check("使用中マークが1件だけに表示される", activeBadgeCount === 1);

    // 非アクティブなカードをタップして切り替え
    await page.click('.profile-select-card:not(.is-active)');
    await page.waitForLoadState("load");
    await page.waitForSelector("#screen-top.active");
    const switchedName = await page.textContent("#home-profile-name");
    check("カードタップでプロフィールが切り替わる", switchedName === "わたる");

    // ---- 7. 名前変更・国旗変更(管理画面) ----
    await openProfileSelectScreen(page);
    await page.click("#btn-profile-manage-open");
    await page.waitForSelector("#screen-profile-manage.active");

    await page.click("#btn-profile-rename");
    await page.waitForSelector("#profile-rename-modal:not(.hidden)");
    await page.fill("#profile-rename-input", "");
    await page.click("#profile-rename-save");
    const renameErrorShown = (await page.textContent("#profile-rename-error")).length > 0;
    check("名前変更: 空の名前はエラーになり保存されない", renameErrorShown);
    await page.fill("#profile-rename-input", "わたる２");
    await page.click("#profile-rename-save");
    await page.waitForTimeout(50);
    const renamedOk = (await page.textContent("#profile-manage-name")) === "わたる２"
      && (await page.textContent("#home-profile-name")) === "わたる２";
    check("名前変更が管理画面・ホームボタン双方に反映される", renamedOk);

    await page.click("#btn-profile-change-flag");
    await page.waitForSelector("#screen-profile-create.active");
    check("国旗変更画面では名前入力欄が表示されない", await page.locator("#profile-create-name-section").evaluate((el) => el.classList.contains("hidden")));
    await page.click('.profile-flag-grid-item[data-id="de"]');
    await page.click("#profile-create-submit");
    await page.waitForSelector("#screen-profile-manage.active");
    await page.waitForTimeout(50);
    const flagChangedOk = (await page.getAttribute("#profile-manage-flag-img", "src") || "").includes("de.svg");
    check("国旗変更が管理画面に反映される", flagChangedOk);

    // ---- 8. データリセット文言にプロフィール名が明記される ----
    // マイプロフィール画面導入後、プロフィール選択画面の戻るボタンの
    // data-back属性は、この画面をどこから開いたかに応じて動的に書き換わる
    // (js/profile.js openSelectScreen)。本テストでは常にマイプロフィール
    // 経由(#btn-myprofile-switch)でこの画面を開いているため、戻るボタンは
    // マイプロフィールへ戻る。そこからさらにホーム(screen-top)へ戻る
    // 必要があるため、管理画面→選択画面→マイプロフィール→ホームの順に
    // 1画面ずつ、現在のアクティブ画面に限定したセレクターで戻る
    await page.click("#screen-profile-manage [data-back='screen-profile-select']");
    await page.waitForSelector("#screen-profile-select.active");
    await page.click("#screen-profile-select .profile-screen-back");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#screen-profile-myprofile [data-back='screen-top']");
    await page.waitForSelector("#screen-top.active");
    await page.click("#btn-reset-data");
    await page.waitForSelector("#reset-confirm-modal:not(.hidden)");
    const resetText = await page.textContent("#reset-confirm-text");
    check("データリセット確認に対象プレイヤー名が明記される", resetText.includes("わたる２"));
    const resetSubtext = await page.textContent("#reset-confirm-subtext");
    // プロフィール機能 第2段階の確定仕様変更: データリセットは現在の
    // プロフィールに紐付く「世界の国どこかな？」ランキング記録も対象に含む
    // ように変更されたため(他のプロフィールの記録・旧形式の記録は対象外)、
    // 説明文もそれに合わせて更新されている。
    // マージ前UI修正で削除対象を箇条書き(複数の子要素)に分けたため、
    // textContentは各行が連結された文字列になる点に留意して判定する
    check("データリセット説明文が、このプロフィールのランキング記録も削除対象に含まれると明記している", resetSubtext.includes("「世界の国どこかな？」ランキングに登録されているこのプロフィールの記録"));
    check("データリセット説明文が、他のプロフィールの記録・旧形式の記録には影響しないと明記している", resetSubtext.includes("他のプロフィールの記録や、名前入力方式の旧ランキング記録には影響しません"));
    await page.click("#reset-confirm-cancel");
    await page.waitForSelector("#reset-confirm-modal.hidden", { state: "attached" });

    // ---- 9. 最後の1人は削除できない ----
    await openProfileSelectScreen(page);
    await page.click('.profile-select-card:not(.is-active)');
    await page.waitForLoadState("load");
    await page.waitForSelector("#screen-top.active");
    await openProfileSelectScreen(page);
    await page.click('.profile-select-card:not(.is-active)');
    await page.waitForLoadState("load");
    await page.waitForSelector("#screen-top.active");
    // 2プロフィールの状態で、片方を削除
    await openProfileSelectScreen(page);
    await page.click("#btn-profile-manage-open");
    await page.waitForSelector("#screen-profile-manage.active");
    await page.click("#btn-profile-delete");
    await page.waitForSelector("#reset-confirm-modal:not(.hidden)");
    await page.click("#reset-confirm-yes");
    await page.waitForSelector("#reset-confirm-modal:not(.hidden)");
    await page.click("#reset-confirm-yes");
    await page.waitForLoadState("load").catch(() => {});
    await page.waitForSelector("#screen-top.active");
    await openProfileSelectScreen(page);
    const cardCountAfterDelete = await page.locator(".profile-select-card").count();
    check("削除後、プロフィールが1件になる", cardCountAfterDelete === 1);
    await page.click("#btn-profile-manage-open");
    await page.waitForSelector("#screen-profile-manage.active");
    const deleteDisabled = await page.isDisabled("#btn-profile-delete");
    check("残り1人になると削除ボタンが無効化される", deleteDisabled === true);

    console.log(`\nconsoleErrors: ${consoleErrors.length}`);
    consoleErrors.forEach((e) => console.log("  -", e));
    check("JSエラーが発生していない", consoleErrors.length === 0);

    await page.close();
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  process.exit(fail > 0 ? 1 : 0);
})();
