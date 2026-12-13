// PR #157のクロスプロフィール・ランキング表示修正が、第10弾最終ラウンドで
// 差し替えた新アートワーク(No.419/421)でも正しく機能することを確認する。
// tests/playwright_ranking_nameframe_other_profiles.test.jsと同じ手法
// (ProfileModule.changeProfileNameFrame/Storage.submitFindCountryRecord/
// localStorageのactiveProfileId直接切替+page.reload、newPageWithProfilesの
// 既存ガード(if (localStorage.getItem(key)) return;)を再利用)で、
// プロフィールA(フレームを装備・記録を提出)→プロフィールB(そのフレームを
// 未解放)へ切り替えてランキング画面を閲覧し、Aの記録行に新アートワークが
// 正しく表示されることを確認する。
//
// 使い方: node tools/nameframe-textarea-pipeline/verify-batch10-remake-cross-profile.js
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");
const {
  check, getSummary, waitForHomeReady, baseProfile, awardTrophyForTest, startServer, newPageWithProfiles,
} = require(path.join(__dirname, "..", "..", "tests", "helpers", "nameframes_test_helpers"));

const SHOT_DIR = process.env.SHOT_DIR || path.join(__dirname, "out", "cross_profile_shots");

async function setActive(page, id) {
  await page.evaluate((id) => {
    const k = "wfq_v1_profiles"; const r = JSON.parse(localStorage.getItem(k));
    r.activeProfileId = id; r.rev = (r.rev || 0) + 1; localStorage.setItem(k, JSON.stringify(r));
  }, id);
  await page.reload({ waitUntil: "load" });
  await waitForHomeReady(page);
}
async function openRanking(page) {
  await page.click("#btn-mode-findcountry");
  await page.waitForSelector("#screen-findcountry-difficulty.active");
  await page.click("#btn-findcountry-ranking-open");
  await page.waitForSelector("#screen-findcountry-ranking.active");
  await page.waitForTimeout(300);
}

async function runCase(browser, base, { frameId, trophyId, label }) {
  const PLAYERS = [
    { id: "p1", name: `装備者${label}`, flagId: "jp", frame: frameId, trophy: trophyId, score: 5000 },
    { id: "p2", name: `未解放者${label}`, flagId: "fr", frame: null, trophy: null, score: 4000 },
  ];
  const page = await newPageWithProfiles(browser, PLAYERS.map((p) => baseProfile({ id: p.id, name: p.name, flagId: p.flagId })), "p1");
  await page.goto(base, { waitUntil: "load" });
  await waitForHomeReady(page);

  for (const p of PLAYERS) {
    await setActive(page, p.id);
    if (p.frame) {
      await awardTrophyForTest(page, p.trophy);
      const r = await page.evaluate(({ id, f }) => ProfileModule.changeProfileNameFrame(id, f), { id: p.id, f: p.frame });
      check(`[${label}] p1がtrophy_${trophyId.replace("trophy_", "")}獲得後に${frameId}を装備できる`, r.ok === true);
    }
    await page.evaluate((p) => Storage.submitFindCountryRecord({ difficultyId: "beginner", questionCount: 5, score: p.score, correctCount: 5,
      answeredCount: 5, avgElapsedSeconds: 1.5, maxStreak: 5, playedAt: new Date().toISOString(), profileId: p.id }), p);
  }

  // p2(未解放者、frameIdを獲得していない)としてランキングを閲覧する
  await setActive(page, "p2");
  const p2Owns = await page.evaluate((f) => NameFrameModule.isUnlocked(f), frameId);
  check(`[${label}] 閲覧者(p2)は${frameId}を未解放である(クロスプロフィール検証の前提)`, p2Owns === false);
  await openRanking(page);
  await page.waitForTimeout(300);
  const row = await page.evaluate((expectName) => {
    const rows = Array.from(document.querySelectorAll(".findcountry-rank-row"));
    const r = rows.find((row) => (row.querySelector(".findcountry-rank-name") || {}).textContent === expectName);
    if (!r) return null;
    const wrap = r.querySelector(".findcountry-rank-nameframe-wrap");
    const m = (wrap ? wrap.outerHTML : "").match(/name_frame_(\d+)\.webp/);
    return { frame: m ? `frame_${m[1]}` : null, bg: wrap ? getComputedStyle(wrap).backgroundImage : null };
  }, `装備者${label}`);
  check(`[${label}] 閲覧者(p2、${frameId}未解放)から見てもp1の記録行には${frameId}(新アートワーク)が正しく表示される`, !!row && row.frame === frameId);
  if (row) console.log(`  [${label}] row.bg=${row.bg}`);

  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOT_DIR, `ranking_other_profile_${frameId}.png`) });

  await page.context().close();
}

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  await runCase(browser, base, { frameId: "frame_419", trophyId: "trophy_419", label: "419" });
  await runCase(browser, base, { frameId: "frame_425", trophyId: "trophy_425", label: "425" });

  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
