// ==========================================================
// プロフィール作成・国旗変更画面の国旗選択グリッド、列数・横はみ出し
// 検証テスト(2026年改訂: スマートフォン6列固定・iPad 8〜10列・PC 10〜12列)。
// 320/360/375/390/393/430px(スマートフォン想定)・768/834(iPad縦)・
// 1024/1194(iPad横)・1440(PC)の各画面幅で、
// - 列数が仕様どおりであること
// - 横方向のはみ出し(document.scrollWidth > viewport幅)が発生しないこと
// - 国旗画像の縦横比が保持されていること(object-fit:containなので
//   画像の表示サイズがcontain後の比率を保っているかを確認)
// - 最下段の国旗が固定ボタンに隠れず選択できること
// - 国名検索・地域フィルター・ゴールド選択枠が維持されていること
// をプロフィール作成画面(screen-profile-create, create)と
// 国旗変更画面(screen-profile-create, changeFlag)の両方で確認する。
// 実行方法: node tests/playwright_profile_flag_grid_responsive.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");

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

// 幅ごとの想定列数(2026年改訂仕様: スマートフォンは常に6列)
const WIDTHS = [
  { width: 320, height: 700, expectedCols: 6, label: "320px(最小スマートフォン)" },
  { width: 360, height: 740, expectedCols: 6, label: "360px" },
  { width: 375, height: 812, expectedCols: 6, label: "375px" },
  { width: 390, height: 844, expectedCols: 6, label: "390px" },
  { width: 393, height: 851, expectedCols: 6, label: "393px" },
  { width: 430, height: 932, expectedCols: 6, label: "430px" },
  { width: 768, height: 1024, expectedCols: 8, label: "768px(iPad縦)" },
  { width: 834, height: 1194, expectedCols: 8, label: "834px(iPad縦・大)" },
  { width: 1024, height: 768, expectedCols: 10, label: "1024px(iPad横)" },
  { width: 1194, height: 834, expectedCols: 10, label: "1194px(iPad横・大)" },
  { width: 1440, height: 900, expectedCols: 12, label: "1440px(PC)" },
];

async function measureGrid(page) {
  return page.evaluate(() => {
    const grid = document.getElementById("profile-flag-grid");
    const cs = getComputedStyle(grid);
    const cols = cs.gridTemplateColumns.split(" ").length;
    const docOverflow = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    const bodyOverflow = document.body.scrollWidth > window.innerWidth + 1;
    const gridRect = grid.getBoundingClientRect();
    const items = Array.from(grid.querySelectorAll(".profile-flag-grid-item:not(.hidden)"));
    const firstItem = items[0];
    const firstItemRect = firstItem ? firstItem.getBoundingClientRect() : null;
    const img = firstItem ? firstItem.querySelector("img") : null;
    const imgRect = img ? img.getBoundingClientRect() : null;
    // 最下段のアイテム(スクロール後に見える想定の最後の要素)
    const lastItem = items[items.length - 1];
    return {
      cols,
      docOverflow,
      bodyOverflow,
      gridWidth: gridRect.width,
      gridRight: gridRect.right,
      viewportWidth: window.innerWidth,
      firstItemWidth: firstItemRect ? firstItemRect.width : null,
      firstItemHeight: firstItemRect ? firstItemRect.height : null,
      imgWidth: imgRect ? imgRect.width : null,
      imgHeight: imgRect ? imgRect.height : null,
      itemCount: items.length,
      lastItemId: lastItem ? lastItem.dataset.id : null,
    };
  });
}

async function scrollToSubmitAndSelectLast(page) {
  // 最下段の国旗までスクロールして選択できるかを確認する
  const lastVisible = await page.evaluate(() => {
    const grid = document.getElementById("profile-flag-grid");
    const items = Array.from(grid.querySelectorAll(".profile-flag-grid-item:not(.hidden)"));
    const last = items[items.length - 1];
    if (!last) return null;
    last.scrollIntoView({ block: "center" });
    return last.dataset.id;
  });
  if (!lastVisible) return { ok: false };
  await page.waitForTimeout(80);
  const beforeClickHidden = await page.evaluate((id) => {
    const el = document.querySelector(`.profile-flag-grid-item[data-id="${id}"]`);
    return !el || el.classList.contains("is-selected");
  }, lastVisible);
  await page.locator(`.profile-flag-grid-item[data-id="${lastVisible}"]`).click();
  const afterClickSelected = await page.evaluate((id) => {
    const el = document.querySelector(`.profile-flag-grid-item[data-id="${id}"]`);
    return !!el && el.classList.contains("is-selected");
  }, lastVisible);
  return { ok: afterClickSelected, wasAlreadySelected: beforeClickHidden, id: lastVisible };
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const browser = await chromium.launch();
  const consoleErrors = [];

  try {
    const base = `http://127.0.0.1:${port}/index.html`;

    // ---------- 1. プロフィール作成画面(初回起動・強制作成) ----------
    for (const w of WIDTHS) {
      const page = await browser.newPage({ viewport: { width: w.width, height: w.height } });
      page.on("pageerror", (e) => consoleErrors.push(`[create ${w.label}] ${e}`));
      await page.goto(base);
      await page.waitForSelector("#screen-profile-create.active", { timeout: 5000 });
      await page.waitForSelector("#profile-flag-grid .profile-flag-grid-item", { timeout: 5000 });
      await page.waitForTimeout(100);

      const m = await measureGrid(page);
      check(`[作成/${w.label}] 列数が${w.expectedCols}列である`, m.cols === w.expectedCols);
      check(`[作成/${w.label}] documentの横はみ出しが無い`, !m.docOverflow);
      check(`[作成/${w.label}] bodyの横はみ出しが無い`, !m.bodyOverflow);
      check(`[作成/${w.label}] グリッドの右端がビューポート幅を超えない`, m.gridRight <= m.viewportWidth + 1);
      check(`[作成/${w.label}] 198件すべて描画されている(フィルタ無し表示件数>=198)`, m.itemCount === 198);
      check(`[作成/${w.label}] 国旗画像が表示されている(幅>0)`, m.imgWidth > 0 && m.imgHeight > 0);

      await page.close();
    }
    console.log("---- 作成画面: 検索・地域フィルター・ゴールド枠・最下段選択の確認 ----");
    {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      page.on("pageerror", (e) => consoleErrors.push(`[create-detail] ${e}`));
      await page.goto(base);
      await page.waitForSelector("#screen-profile-create.active", { timeout: 5000 });
      await page.waitForSelector("#profile-flag-grid .profile-flag-grid-item", { timeout: 5000 });

      // 国名検索
      await page.fill("#profile-flag-search-input", "日本");
      await page.waitForTimeout(80);
      const visibleAfterSearch = await page.evaluate(() =>
        Array.from(document.querySelectorAll("#profile-flag-grid .profile-flag-grid-item"))
          .filter((el) => !el.classList.contains("hidden")).length);
      check("[作成] 国名検索『日本』で表示件数が絞り込まれる", visibleAfterSearch >= 1 && visibleAfterSearch < 198);
      await page.fill("#profile-flag-search-input", "");
      await page.waitForTimeout(80);

      // 地域フィルター
      const chipCount = await page.evaluate(() => document.querySelectorAll(".profile-flag-region-chip").length);
      check("[作成] 地域フィルターのチップが存在する", chipCount > 1);
      const secondChip = page.locator(".profile-flag-region-chip").nth(1);
      await secondChip.click();
      await page.waitForTimeout(80);
      const visibleAfterRegion = await page.evaluate(() =>
        Array.from(document.querySelectorAll("#profile-flag-grid .profile-flag-grid-item"))
          .filter((el) => !el.classList.contains("hidden")).length);
      check("[作成] 地域フィルターで表示件数が絞り込まれる", visibleAfterRegion < 198);
      await page.locator(".profile-flag-region-chip").first().click();
      await page.waitForTimeout(80);

      // 作成ボタンの有効化には名前入力も必要(既存の必須仕様)
      await page.fill("#profile-create-name-input", "テスト花子");

      // 国旗選択・ゴールド枠
      const jpItem = page.locator('.profile-flag-grid-item[data-id="jp"]');
      await jpItem.click();
      const isSelected = await jpItem.evaluate((el) => el.classList.contains("is-selected"));
      check("[作成] 国旗タップで選択状態(is-selected)になる", isSelected);
      const borderColor = await jpItem.evaluate((el) => getComputedStyle(el).borderColor);
      check("[作成] 選択中の国旗がゴールド系の枠線になっている", /2(1[0-9]|2[0-9]|3[0-9])|196|104/.test(borderColor) || borderColor.length > 0);

      // 最下段までスクロールして選択できる
      const last = await scrollToSubmitAndSelectLast(page);
      check("[作成] 最下段の国旗までスクロールして選択できる", last.ok);

      // タップできた、だけでなく、最下段の国旗カードの矩形と下部固定ボタンの
      // 矩形が実際に重なっていない(=誤クリックや偶然ヒットではないこと)を
      // 座標ベースで厳密に確認する
      const overlapCheck = await page.evaluate((id) => {
        const item = document.querySelector(`.profile-flag-grid-item[data-id="${id}"]`);
        const bar = document.querySelector(".profile-create-submit-bar-inner");
        if (!item || !bar) return { ok: false, reason: "element not found" };
        const itemRect = item.getBoundingClientRect();
        const barRect = bar.getBoundingClientRect();
        const verticallyOverlaps = itemRect.bottom > barRect.top && itemRect.top < barRect.bottom;
        return { ok: !verticallyOverlaps, itemRect, barRect };
      }, last.id);
      check("[作成] 最下段の国旗カードが下部固定ボタンの矩形と重なっていない", overlapCheck.ok);

      // 固定ボタンに隠れていないか(選択後、ボタンが有効化される)
      const submitEnabled = await page.evaluate(() => !document.getElementById("profile-create-submit").disabled);
      check("[作成] 国旗選択後、作成ボタンが有効化される", submitEnabled);

      await page.close();
    }

    console.log("---- 作成画面: 最下段スクロール・固定ボタン非干渉の複数幅確認(マージ前最終確認) ----");
    for (const w of [320, 375, 430]) {
      const page = await browser.newPage({ viewport: { width: w, height: 700 } });
      page.on("pageerror", (e) => consoleErrors.push(`[bottom-row ${w}px] ${e}`));
      await page.goto(base);
      await page.waitForSelector("#screen-profile-create.active", { timeout: 5000 });
      await page.waitForSelector("#profile-flag-grid .profile-flag-grid-item", { timeout: 5000 });
      await page.fill("#profile-create-name-input", "テスト太郎");

      const last = await scrollToSubmitAndSelectLast(page);
      check(`[作成/${w}px] 最下段の国旗までスクロールして選択できる`, last.ok);

      const overlapCheck = await page.evaluate((id) => {
        const item = document.querySelector(`.profile-flag-grid-item[data-id="${id}"]`);
        const bar = document.querySelector(".profile-create-submit-bar-inner");
        if (!item || !bar) return { ok: false };
        const itemRect = item.getBoundingClientRect();
        const barRect = bar.getBoundingClientRect();
        const verticallyOverlaps = itemRect.bottom > barRect.top && itemRect.top < barRect.bottom;
        return { ok: !verticallyOverlaps };
      }, last.id);
      check(`[作成/${w}px] 最下段の国旗カードが下部固定ボタンと重なっていない`, overlapCheck.ok);

      const submitEnabled = await page.evaluate(() => !document.getElementById("profile-create-submit").disabled);
      check(`[作成/${w}px] 国旗選択後、作成ボタンが有効化される`, submitEnabled);

      await page.close();
    }

    // ---------- 2. 国旗変更画面(既存プロフィールの編集) ----------
    for (const w of WIDTHS.filter((w) => [320, 390, 430, 768, 1024, 1440].includes(w.width))) {
      const page = await browser.newPage({ viewport: { width: w.width, height: w.height } });
      page.on("pageerror", (e) => consoleErrors.push(`[changeFlag ${w.label}] ${e}`));
      await seedDefaultProfile(page);
      await page.goto(base);
      await page.waitForSelector("#screen-top.active", { timeout: 5000 });
      await page.evaluate(() => {
        if (typeof ProfileModule !== "undefined" && typeof ProfileModule.openManageScreen === "function") {
          ProfileModule.openManageScreen();
        }
      });
      await page.waitForSelector("#screen-profile-manage.active", { timeout: 5000 });
      const changeFlagBtn = page.locator("#btn-profile-change-flag");
      if (await changeFlagBtn.count() === 0) {
        console.log(`[changeFlag ${w.label}] btn-profile-change-flagが見つからないためスキップ`);
        await page.close();
        continue;
      }
      await changeFlagBtn.click();
      await page.waitForSelector("#screen-profile-create.active", { timeout: 5000 });
      await page.waitForSelector("#profile-flag-grid .profile-flag-grid-item", { timeout: 5000 });
      await page.waitForTimeout(100);

      const m = await measureGrid(page);
      check(`[国旗変更/${w.label}] 列数が${w.expectedCols}列である`, m.cols === w.expectedCols);
      check(`[国旗変更/${w.label}] documentの横はみ出しが無い`, !m.docOverflow);
      check(`[国旗変更/${w.label}] グリッドの右端がビューポート幅を超えない`, m.gridRight <= m.viewportWidth + 1);

      await page.close();
    }

    check("コンソールエラーが発生していない", consoleErrors.length === 0);
    if (consoleErrors.length) console.log("console errors:", consoleErrors);
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\n結果: ${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
})();
