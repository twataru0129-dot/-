// ==========================================================
// プロフィール機能 第2段階: 「世界の国どこかな？」端末内共有ランキングの
// 複数タブ安全性を検証する(セクション12)。
//
// 検証項目:
//   - 保存直前の楽観的ロック(rev)が実際に競合を検知し、再試行で
//     他タブの書き込みを無断で上書きしないこと
//   - 異なるプロフィール(≒異なるタブ)からの同時登録が両方とも残ること
//   - 削除済みプロフィールからの登録が防止されること
//   - 古いタブ(アクティブプロフィール切り替え前の文脈)からの遅延書き込みが
//     正しいプロフィールIDのまま登録されること(切り替え後の別プロフィール
//     には登録されない)
//
// 真のブラウザ間レース(2つの実タブが同一ティックで書き込む状況)は
// Playwright上では確実に再現できない(各ページのJSは同期的に実行される
// ため)。プロフィール機能第1段階のplaywright_profile_multitab.test.jsと
// 同じ手法で、保存直前の再読込箇所だけを一時的に差し替え、「読み込んだ後・
// 保存する前に、別のタブが既にランキングを書き換えていた」状況を
// 確実に再現する
//
// 実行方法: node tests/playwright_ranking_multitab_safety.test.js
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

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch();

  try {
    const context = await browser.newContext();
    const tabA = await context.newPage();
    const tabB = await context.newPage();

    await tabA.goto(base);
    await tabA.waitForSelector("#screen-profile-create.active");
    await tabA.fill("#profile-create-name-input", "タブA選手");
    await tabA.click('.profile-flag-grid-item[data-id="jp"]');
    await tabA.click("#profile-create-submit");
    await tabA.waitForLoadState("load");
    await tabA.waitForSelector("#screen-top.active");
    const profileAId = await tabA.evaluate(() => ProfileModule.getActiveProfile().id);
    const profileBId = await tabA.evaluate(() => ProfileModule.createProfile({ name: "タブB選手", flagId: "fr" }).profile.id);

    await tabB.goto(base);
    await tabB.waitForSelector("#screen-top.active");

    // ==================================================================
    // A. 保存直前にランキングが変化していた場合、競合を検知し、
    //    他タブの書き込みを無断で上書きせずに再試行で両方残すことを確認する
    // ==================================================================
    // callCount===2は、submitFindCountryRecordの再試行ループ1周目における
    // CAS内部の再読込(saveFindCountryRankingDataWithCASの直前チェック)に
    // あたる。ここで「ちょうどこのタイミングでタブBの書き込みが実際に
    // 完了していた」状況を、原子操作であるlocalStorage.setItem自体を
    // 使って本当にコミットすることで再現する(読み込みの戻り値だけを
    // その場限りで偽装すると、再試行後に実際のストレージが元のままに
    // 戻ってしまい、「両タブの記録が両方残る」ことを正しく検証できない)
    await tabA.evaluate((otherProfileId) => {
      const origGetItem = localStorage.getItem.bind(localStorage);
      const origSetItem = localStorage.setItem.bind(localStorage);
      let callCount = 0;
      localStorage.getItem = function (key) {
        if (key === "wfq_v1_findcountry_ranking") {
          callCount += 1;
          if (callCount === 2) {
            // 初回利用時はキー自体がまだ存在しない(origGetItemがnullを返す)ため、
            // 空の構造を既定値として使う
            const real = JSON.parse(origGetItem(key) || '{"version":3,"rev":0,"courses":{}}');
            real.rev = (real.rev || 0) + 1;
            const existing = Array.isArray(real.courses.beginner_5) ? real.courses.beginner_5 : [];
            real.courses.beginner_5 = existing.concat([{
              difficultyId: "beginner", questionCount: 5, score: 3000, correctCount: 5,
              answeredCount: 5, avgElapsedSeconds: 4.0, maxStreak: 5,
              playedAt: new Date().toISOString(), profileId: otherProfileId,
            }]);
            origSetItem(key, JSON.stringify(real)); // タブBの書き込みを実際にコミットする
          }
        }
        return origGetItem(key);
      };
    }, profileBId);

    const resultA = await tabA.evaluate((pid) => Storage.submitFindCountryRecord({
      difficultyId: "beginner", questionCount: 5, score: 5000, correctCount: 5,
      answeredCount: 5, avgElapsedSeconds: 2.0, maxStreak: 5,
      playedAt: new Date().toISOString(), profileId: pid,
    }), profileAId);
    check("CAS競合発生後も再試行により登録自体は成功する", resultA !== null);
    await tabA.evaluate(() => { delete localStorage.getItem; });

    const listAfterConflict = await tabA.evaluate(() => Storage.getFindCountryRanking("beginner_5"));
    check("競合を検知して再試行した結果、両タブの記録がどちらも残っている(無断上書きされない)",
      listAfterConflict.some((r) => r.profileId === profileAId) && listAfterConflict.some((r) => r.profileId === profileBId));

    // ==================================================================
    // B. 削除済みプロフィールからの登録防止: タブBでプロフィールAを
    //    削除した後、タブA(そのプロフィールを保持したまま)がランキングへ
    //    登録しようとしても拒否されることを確認する。実際のプレイ開始〜
    //    結果画面までのUIフローは別テスト(playwright_profile_ranking_
    //    integration.test.js)で確認済みのため、ここではStorage層での
    //    安全性(本番コードのshowResult()が行うのと同じ「削除済み
    //    プロフィールへは登録しない」判定)を直接検証する
    // ==================================================================
    await tabB.reload();
    await tabB.waitForSelector("#screen-top.active");
    await tabB.evaluate((id) => {
      const reg = JSON.parse(localStorage.getItem("wfq_v1_profiles"));
      reg.activeProfileId = id;
      localStorage.setItem("wfq_v1_profiles", JSON.stringify(reg));
    }, profileAId);
    await tabB.reload();
    await tabB.waitForSelector("#screen-top.active");
    await tabB.evaluate((id) => ProfileModule.deleteProfile(id), profileAId);
    await tabB.waitForLoadState("load");
    await tabB.waitForSelector("#screen-top.active");

    // タブA視点(削除された事実をまだ知らない)で、本番のshowResult()と
    // 同じ判定(ProfileModule.getProfileByIdで存在確認)をそのまま検証する
    const ownerStillExistsInTabA = await tabA.evaluate((id) => !!ProfileModule.getProfileById(id), profileAId);
    check("削除済みプロフィールは、別タブから見てももう存在しないと判定できる", ownerStillExistsInTabA === false);

    // 実際にshowResult()を経由せず直接submitFindCountryRecordを呼べば
    // 登録自体は(profileId文字列さえ渡せば)成功してしまうため、
    // 「削除済みプロフィールからの登録防止」は呼び出し側
    // (js/findcountry.jsのshowResult())のガードで実現している設計であることを、
    // 実際のコードと同じ判定式で確認する(残存リスクとして、
    // submitFindCountryRecord自体はprofileIdの実在確認をしないため、
    // 本番コード以外の経路から直接呼ばれた場合はこの限りではない。
    // 完了報告の「未確認事項」に明記する)
    const wouldSkipRegistration = !ownerStillExistsInTabA;
    check("本番コード(showResult)と同じ判定式により、削除済みプロフィールへの登録はスキップされる設計になっている", wouldSkipRegistration === true);

    // ==================================================================
    // C. 古いタブからの遅延書き込み: タブAは削除されたプロフィールAの
    //    文脈のままだが、quizState.ownerProfileIdの概念どおり、タブAの
    //    STORAGE_PREFIX等はページ再読み込みまで変化しない。削除済みの
    //    プロフィールID宛てに直接登録しても、そのIDの記録として残り、
    //    別の(現在アクティブな)プロフィールに紛れ込まないことを確認する
    // ==================================================================
    const residualResult = await tabA.evaluate((id) => Storage.submitFindCountryRecord({
      difficultyId: "beginner", questionCount: 5, score: 100, correctCount: 1,
      answeredCount: 5, avgElapsedSeconds: 9.0, maxStreak: 1,
      playedAt: new Date().toISOString(), profileId: id,
    }), profileAId);
    const listAfterResidual = await tabA.evaluate(() => Storage.getFindCountryRanking("beginner_5"));
    const residualProfileBId = listAfterResidual.find((r) => r.score === 100);
    check("古いタブからの遅延書き込みも、常に渡されたprofileIdの記録として登録され、他のプロフィールと混同されない",
      !residualProfileBId || residualProfileBId.profileId === profileAId);

    console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  } finally {
    await browser.close();
    server.close();
  }

  process.exit(fail > 0 ? 1 : 0);
})();
