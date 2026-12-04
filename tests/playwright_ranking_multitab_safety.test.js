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

    // タブA視点(削除された事実をまだ知らない)で、ProfileModule.
    // getProfileByIdが既に存在しないと判定することを確認する
    const ownerStillExistsInTabA = await tabA.evaluate((id) => !!ProfileModule.getProfileById(id), profileAId);
    check("削除済みプロフィールは、別タブから見てももう存在しないと判定できる", ownerStillExistsInTabA === false);

    // 追加修正(マージ前安全性確認セクション6): 以前はjs/findcountry.jsの
    // showResult()側のガードだけに依存していたため、Storage.submit
    // FindCountryRecord()を直接(本番のshowResult()を経由せず)呼んだ場合は
    // 削除済みプロフィールIDでも登録できてしまっていた。保存処理側
    // (Storage層)にも同じ確認を追加したため、タブA(削除された事実を
    // 知らないまま)が直接Storage APIを呼んでも登録が拒否されることを
    // 確認する
    const rejectedResult = await tabA.evaluate((id) => Storage.submitFindCountryRecord({
      difficultyId: "beginner", questionCount: 5, score: 100, correctCount: 1,
      answeredCount: 5, avgElapsedSeconds: 9.0, maxStreak: 1,
      playedAt: new Date().toISOString(), profileId: id,
    }), profileAId);
    check("Storage層が削除済みプロフィールID宛ての登録を直接拒否する(呼び出し元のガードに依存しない)", rejectedResult === null);
    const listAfterRejected = await tabA.evaluate(() => Storage.getFindCountryRanking("beginner_5"));
    check("拒否された記録はランキングに一切保存されない", !listAfterRejected.some((r) => r.score === 100));

    // ==================================================================
    // C. 古いタブからの遅延書き込み: アクティブな(削除されていない)
    //    プロフィールIDであれば、常に渡されたprofileIdの記録として登録され、
    //    別の(現在アクティブな)プロフィールに紛れ込まないことを確認する
    // ==================================================================
    const residualResult = await tabA.evaluate((id) => Storage.submitFindCountryRecord({
      difficultyId: "beginner", questionCount: 5, score: 100, correctCount: 1,
      answeredCount: 5, avgElapsedSeconds: 9.0, maxStreak: 1,
      playedAt: new Date().toISOString(), profileId: id,
    }), profileBId);
    const listAfterResidual = await tabA.evaluate(() => Storage.getFindCountryRanking("beginner_5"));
    const residualRecord = listAfterResidual.find((r) => r.score === 100);
    check("古いタブからの遅延書き込みも、常に渡されたprofileIdの記録として登録され、他のプロフィールと混同されない",
      !!residualRecord && residualRecord.profileId === profileBId);

    // ==================================================================
    // D. マージ前安全性確認セクション8: プロフィール削除とデータリセットが
    //    同じプロフィールIDに対してほぼ同時に(タブAのデータリセットが
    //    保存するより前に、タブBがそのプロフィール自体を削除する形で)
    //    競合しても、削除済み記録が復活したり、他プロフィールの記録が
    //    消失したりしないことを確認する。removeFindCountryRankingRecords
    //    ForProfile()もCASの再試行ループで保護されているため、タブAの
    //    「リセット」操作がタブBの「削除」操作を上書きで無効化しないはず
    // ==================================================================
    const profileCId = await tabB.evaluate(() => ProfileModule.createProfile({ name: "タブC選手", flagId: "it" }).profile.id);
    await tabB.evaluate((id) => Storage.submitFindCountryRecord({
      difficultyId: "intermediate", questionCount: 10, score: 7000, correctCount: 10,
      answeredCount: 10, avgElapsedSeconds: 3.0, maxStreak: 10,
      playedAt: new Date().toISOString(), profileId: id,
    }), profileCId);
    await tabB.evaluate((id) => Storage.submitFindCountryRecord({
      difficultyId: "intermediate", questionCount: 10, score: 6000, correctCount: 9,
      answeredCount: 10, avgElapsedSeconds: 4.0, maxStreak: 9,
      playedAt: new Date().toISOString(), profileId: id,
    }), profileBId);

    // タブA視点でのデータリセット(removeFindCountryRankingRecordsForProfile)が
    // 内部でlocalStorage.getItemを呼ぶ直前に、タブBが別のプロフィール(C)を
    // 削除して先にランキングを書き換えてしまう状況を再現する
    await tabA.evaluate((otherProfileId) => {
      const origGetItem = localStorage.getItem.bind(localStorage);
      let callCount = 0;
      localStorage.getItem = function (key) {
        if (key === "wfq_v1_findcountry_ranking") {
          callCount += 1;
          if (callCount === 1) {
            // タブBが「プロフィールC」を削除し、Cの記録を実際に削除した後の状態を模す
            const real = JSON.parse(origGetItem(key));
            real.rev = (real.rev || 0) + 1;
            real.courses.intermediate_10 = (real.courses.intermediate_10 || []).filter((r) => r.profileId !== otherProfileId);
            const origSetItem = localStorage.setItem.bind(localStorage);
            origSetItem(key, JSON.stringify(real));
          }
        }
        return origGetItem(key);
      };
    }, profileCId);
    const resetResult = await tabA.evaluate((id) => Storage.removeFindCountryRankingRecordsForProfile(id), profileBId);
    await tabA.evaluate(() => { delete localStorage.getItem; });
    check("データリセット(プロフィールB分)とプロフィール削除(C分)が競合しても、リセット自体は成功する", resetResult === true);

    const finalList = await tabA.evaluate(() => Storage.getFindCountryRanking("intermediate_10"));
    check("競合後も、削除済みプロフィール(C)の記録は復活していない", !finalList.some((r) => r.profileId === profileCId));
    check("競合後も、リセット対象(B)の記録は正しく削除されている", !finalList.some((r) => r.profileId === profileBId));

    console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  } finally {
    await browser.close();
    server.close();
  }

  process.exit(fail > 0 ? 1 : 0);
})();
