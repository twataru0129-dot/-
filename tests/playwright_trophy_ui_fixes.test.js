// ==========================================================
// 総点検レポート対応PR用の差分確認テスト。
// D-5: .legend-description・.puzzle-award-description・
// .seven-wonders-cinematic-desc の3箇所が左揃えになり、かつ親パネル・
// 見出し・トロフィー画像・ボタン等は中央揃えのまま維持されていることを
// 確認する。
// D-1: renderTrophyHero()・renderLegendAwardScreen()の表示上の達成率(%)が
// TrophyModule.truncatedPercent()による切り捨て方式に統一され、全獲得時は
// 必ず100.0%になることを確認する。
// 既存の左揃え(.trophy-cond等、一覧/詳細画面)には変更がないことも回帰確認する。
// 実行方法: node tests/playwright_trophy_ui_fixes.test.js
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

(async () => {
  const server = await startServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const consoleErrors = [];
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });

  try {
    await page.goto(baseUrl);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector("#screen-top.active");

    // ---- D-5: #142「都の神話」専用演出(screen-trophy-legend)----
    const legendInfo = await page.evaluate(() => {
      renderLegendAwardScreen(142);
      showScreen("screen-trophy-legend");
      const panel = document.querySelector(".legend-panel");
      const desc = document.querySelector(".legend-description");
      const heading = document.querySelector(".legend-heading");
      const subheading = document.querySelector(".legend-subheading");
      const iconWrap = document.querySelector(".legend-icon-wrap");
      return {
        panelAlign: getComputedStyle(panel).textAlign,
        descAlign: getComputedStyle(desc).textAlign,
        headingAlign: getComputedStyle(heading).textAlign,
        subheadingAlign: getComputedStyle(subheading).textAlign,
        iconDisplay: getComputedStyle(iconWrap).display,
        iconBg: getComputedStyle(iconWrap).backgroundImage,
      };
    });
    check("legend-panel(親)は中央揃えのまま", legendInfo.panelAlign === "center");
    check("legend-description(説明文)は左揃えになった", legendInfo.descAlign === "left");
    check("legend-heading(見出し)は中央揃えのまま(継承)", legendInfo.headingAlign === "center");
    check("legend-subheading(副見出し)は中央揃えのまま(継承)", legendInfo.subheadingAlign === "center");
    check("legend-icon-wrap(トロフィー画像枠)の表示に変化なし", legendInfo.iconDisplay !== "none");

    // ---- D-5: 謎解きトロフィー獲得演出(screen-puzzle-trophy-award)----
    const puzzleAwardInfo = await page.evaluate(() => {
      const def = TrophyModule.getDefinition("trophy_256");
      renderPuzzleTrophyAwardScreen(def);
      showScreen("screen-puzzle-trophy-award");
      const panel = document.querySelector(".puzzle-award-panel");
      const desc = document.querySelector(".puzzle-award-description");
      const heading = document.querySelector(".puzzle-award-heading");
      const iconWrap = document.querySelector(".puzzle-award-icon-wrap");
      return {
        panelAlign: getComputedStyle(panel).textAlign,
        descAlign: getComputedStyle(desc).textAlign,
        headingAlign: getComputedStyle(heading).textAlign,
        iconDisplay: getComputedStyle(iconWrap).display,
      };
    });
    check("puzzle-award-panel(親)は中央揃えのまま", puzzleAwardInfo.panelAlign === "center");
    check("puzzle-award-description(説明文)は左揃えになった", puzzleAwardInfo.descAlign === "left");
    check("puzzle-award-heading(見出し)は中央揃えのまま(継承)", puzzleAwardInfo.headingAlign === "center");
    check("puzzle-award-icon-wrap(トロフィー画像枠)の表示に変化なし", puzzleAwardInfo.iconDisplay !== "none");

    // ---- D-5: 世界7不思議の専用演出(screen-seven-wonders-unlock)----
    const sevenWondersInfo = await page.evaluate(() => {
      showSevenWondersUnlockScreen();
      const panel = document.querySelector(".seven-wonders-cinematic-panel");
      const desc = document.querySelector(".seven-wonders-cinematic-desc");
      const heading = document.querySelector(".seven-wonders-cinematic-heading");
      return {
        panelAlign: getComputedStyle(panel).textAlign,
        descAlign: getComputedStyle(desc).textAlign,
        headingAlign: getComputedStyle(heading).textAlign,
      };
    });
    check("seven-wonders-cinematic-panel(親)は中央揃えのまま", sevenWondersInfo.panelAlign === "center");
    check("seven-wonders-cinematic-desc(説明文)は左揃えになった", sevenWondersInfo.descAlign === "left");
    check("seven-wonders-cinematic-heading(見出し)は中央揃えのまま(継承)", sevenWondersInfo.headingAlign === "center");

    // ---- 回帰確認: 既存の一覧・詳細画面の左揃えには変化がない ----
    // (showSevenWondersUnlockScreen()でscreen-top以外に遷移しているため、
    // #btn-trophy-listをクリックできるよう一度screen-topへ戻す。localStorage
    // は保持されたままリロードされる)
    await page.goto(baseUrl);
    await page.waitForSelector("#screen-top.active");
    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");
    const existingAlignInfo = await page.evaluate(() => {
      const cond = document.querySelector("#trophy-grid .trophy-cond");
      const puzzleCond = document.querySelector("#trophy-grid .trophy-card-puzzle .trophy-cond.trophy-puzzle-question");
      return {
        condAlign: cond ? getComputedStyle(cond).textAlign : null,
        puzzleCondAlign: puzzleCond ? getComputedStyle(puzzleCond).textAlign : null,
      };
    });
    check("既存の.trophy-cond(一覧画面)は引き続き左揃え(回帰なし)", existingAlignInfo.condAlign === "left");
    if (existingAlignInfo.puzzleCondAlign !== null) {
      check("既存の謎解き問題文(.trophy-puzzle-question)は引き続き左揃え(回帰なし)", existingAlignInfo.puzzleCondAlign === "left");
    }

    // ---- D-3回帰確認: trophy-card-sevenwonder-lockedは引き続き生成される
    // (削除しなかったことの確認) ----
    await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });
    const lockedCardCount = await page.evaluate(() => document.querySelectorAll(".trophy-card-sevenwonder-locked").length);
    check("trophy-card-sevenwonder-lockedクラスは引き続き生成される(削除していない)", lockedCardCount > 0);

    // ---- D-1: 進捗率表示の一貫性・切り捨て保証 ----
    const percentInfo0 = await page.evaluate(() => {
      renderTrophyHero();
      const summary = TrophyModule.getProgressSummary();
      return {
        text: document.getElementById("trophy-hero-percent").textContent,
        expected: `${TrophyModule.truncatedPercent(summary.earnedCount, summary.totalCount).toFixed(1)}%`,
        earnedCount: summary.earnedCount,
      };
    });
    check("未獲得状態(0件)でヘッダーの表示は0.0%", percentInfo0.text === "0.0%" && percentInfo0.earnedCount === 0);
    check("ヘッダーの表示がtruncatedPercentの計算結果と一致する", percentInfo0.text === percentInfo0.expected);

    // 一部だけ獲得させて、ヘッダー表示とtruncatedPercent()が常に一致することを確認
    const percentInfoPartial = await page.evaluate(() => {
      [49, 51, 52, 53, 54, 58, 59, 60, 61, 71, 72, 73].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      renderTrophyHero();
      const summary = TrophyModule.getProgressSummary();
      const truncated = TrophyModule.truncatedPercent(summary.earnedCount, summary.totalCount);
      return {
        text: document.getElementById("trophy-hero-percent").textContent,
        expected: `${truncated.toFixed(1)}%`,
        barWidth: document.getElementById("trophy-hero-bar-fill").style.width,
        expectedBarWidth: `${Math.min(100, truncated)}%`,
      };
    });
    check("一部獲得状態でもヘッダー表示がtruncatedPercentと一致する", percentInfoPartial.text === percentInfoPartial.expected);
    check("進捗バーの幅もtruncatedPercent基準で一致する(表示間の不整合解消)", percentInfoPartial.barWidth === percentInfoPartial.expectedBarWidth);

    // 全獲得状態で必ず100.0%になることを確認(renderTrophyHero・
    // renderLegendAwardScreenの両方)
    const percentInfoFull = await page.evaluate(() => {
      TrophyModule.getAllDefinitions().forEach((d) => {
        if (TrophyModule.isDualSplitCardNumber(d.number)) {
          TrophyModule.awardIfNew(d.id, "flag");
          TrophyModule.awardIfNew(d.id, "capital");
        } else {
          TrophyModule.awardIfNew(d.id);
        }
      });
      ["beginner", "challenger", "traveler", "expert", "master", "legend"].forEach((id) => Storage.awardTitleIfNew(id, "flag"));
      ["cap_beginner", "cap_challenger", "cap_traveler", "cap_expert", "cap_master", "cap_legend"].forEach((id) => Storage.awardTitleIfNew(id, "capital"));
      TrophyModule.recordCommonModeUsed("flag");
      TrophyModule.recordCommonModeUsed("capital");
      TrophyModule.recordCommonModeUsed("findcountry");
      TrophyModule.recordCommonModeUsed("map");
      TrophyModule.recordCommonModeUsed("encyclopedia");
      TrophyModule.evaluateCommonTrophiesCatchUp();
      renderTrophyHero();
      const summary = TrophyModule.getProgressSummary();
      renderLegendAwardScreen(425);
      const legendDescText = document.getElementById("trophy-legend-description").innerHTML;
      return {
        heroText: document.getElementById("trophy-hero-percent").textContent,
        earnedCount: summary.earnedCount,
        totalCount: summary.totalCount,
        legendHasExact100: legendDescText.includes("(100.0%)"),
        legendHas100NoDecimalIssue: !legendDescText.includes("(100%)"),
      };
    });
    check("全獲得シミュレーションでトロフィー一覧ヘッダーが100.0%を表示する", percentInfoFull.heroText === "100.0%");
    check("renderLegendAwardScreen(#425)の最終獲得数表示も(100.0%)になる", percentInfoFull.legendHasExact100 === true);
    check("ハードコードされた(100%)という表記は使われていない", percentInfoFull.legendHas100NoDecimalIssue === true);

    // ---- 長文の折り返し確認(phone幅375〜390pxでの溢れ・横スクロール無し)----
    await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });
    const overflowCheck = await page.evaluate(() => {
      const conds = Array.from(document.querySelectorAll("#trophy-grid .trophy-cond"));
      let overflowing = 0;
      conds.forEach((el) => { if (el.scrollWidth > el.clientWidth + 1) overflowing++; });
      return { checked: conds.length, overflowing };
    });
    check(`一覧画面の獲得条件テキスト(${overflowCheck.checked}件)に横方向のはみ出しが無い`, overflowCheck.overflowing === 0);

    console.log(`\nconsoleErrors: ${consoleErrors.length}`);
    consoleErrors.forEach((e) => console.log("  -", e));
    check("JSエラーが発生していない", consoleErrors.length === 0);
  } finally {
    await page.close();
    await browser.close();
    server.close();
  }

  console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  process.exit(fail > 0 ? 1 : 0);
})();
