// ==========================================================
// ネームフレーム専用テスト群(playwright_nameframes_*.test.js)の共通基盤。
// 元々は playwright_nameframes.test.js 単体の先頭に定義されていたものを、
// 100種類到達に向けたテストファイル分割(2026-12テスト基盤改善)の一環で
// 独立モジュール化した。各テストファイルは自分のプロセス内でこのモジュールを
// require するため、pass/fail のカウントはファイル(プロセス)ごとに独立する。
// ==========================================================
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };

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
function getSummary() { return { pass, fail }; }

async function waitForHomeReady(page) {
  for (let i = 0; i < 5; i++) {
    const award = await page.$(".screen.active#screen-trophy-award");
    if (award) {
      await page.click("#btn-trophy-award-continue");
      await page.waitForTimeout(150);
      continue;
    }
    const top = await page.$(".screen.active#screen-top");
    if (top) return;
    await page.waitForTimeout(100);
  }
  await page.waitForSelector("#screen-top.active", { timeout: 5000 });
}

async function newPageWithProfiles(browser, profiles, activeId) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.addInitScript((data) => {
    if (localStorage.getItem("wfq_v1_profiles")) return;
    localStorage.setItem("wfq_v1_profiles", JSON.stringify(data));
  }, { version: 1, nextSeq: profiles.length + 1, activeProfileId: activeId, profiles });
  page.on("pageerror", (e) => console.log("PAGE ERROR:", e));
  return page;
}

function baseProfile(overrides) {
  return Object.assign({
    id: "p1", name: "テスト", flagId: "jp", createdAt: new Date().toISOString(), schemaVersion: 1,
    nameFrameId: null, backgroundId: null, favoriteTrophyIds: null, titleTrophyId: null,
    trophyEarnedCount: 0, trophyTotalCount: 0,
  }, overrides || {});
}

// trophy_106(国旗レジェンド)・trophy_112(首都レジェンド)は#101〜112の
// 「参照型」トロフィーで、TrophyModule.awardIfNew()では(二重保存防止のため
// 常に)獲得できず、既存の称号システム(Storage.awardTitleIfNew)経由でしか
// 獲得できない。テストから汎用的に「対応トロフィーを獲得させる」ための
// 共通ヘルパーとして、この2件だけ特別扱いする
const REFERENCE_TITLE_AWARD = {
  trophy_106: { titleId: "legend", mode: "flag" },
  trophy_112: { titleId: "cap_legend", mode: "capital" },
};
// pageのコンテキスト内でtrophyIdに対応する獲得操作を行う(参照型なら
// Storage.awardTitleIfNew、それ以外は通常どおりTrophyModule.awardIfNew)
async function awardTrophyForTest(page, trophyId) {
  const ref = REFERENCE_TITLE_AWARD[trophyId];
  if (ref) {
    await page.evaluate(({ titleId, mode }) => { Storage.awardTitleIfNew(titleId, mode); }, ref);
  } else {
    await page.evaluate((id) => { TrophyModule.awardIfNew(id); }, trophyId);
  }
}

module.exports = {
  ROOT, MIME, startServer, check, getSummary,
  waitForHomeReady, newPageWithProfiles, baseProfile,
  REFERENCE_TITLE_AWARD, awardTrophyForTest,
};
