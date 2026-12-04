// ==========================================================
// プロフィール機能(第1段階)追加安全性確認: 複数タブ(同一ブラウザ
// コンテキスト=同じlocalStorageを共有する複数ページ)でのプロフィール
// 同時操作の安全性を確認する。
// - 同時プロフィール作成でのID衝突防止(楽観的ロック)
// - 削除済みプロフィールIDの再利用防止
// - 他タブでの更新を検知するバナー表示
// 実行方法: node tests/playwright_profile_multitab.test.js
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
  const port = server.address().port;
  const browser = await chromium.launch();
  const base = `http://127.0.0.1:${port}/index.html`;

  try {
    // 同じブラウザコンテキスト(=同じlocalStorage)の2ページを、2つの
    // タブに見立てる
    const context = await browser.newContext();
    const tabA = await context.newPage();
    const tabB = await context.newPage();

    await tabA.goto(base);
    await tabA.waitForSelector("#screen-profile-create.active");
    await tabA.fill("#profile-create-name-input", "タブA初代");
    await tabA.click('.profile-flag-grid-item[data-id="jp"]');
    await tabA.click("#profile-create-submit");
    await tabA.waitForLoadState("load");
    await tabA.waitForSelector("#screen-top.active");

    // 両タブとも同じ(1件だけの)プロフィール状態を開く
    await tabB.goto(base);
    await tabB.waitForSelector("#screen-top.active");

    // ==================================================================
    // A. 楽観的ロック(CAS)が実際に衝突を検知することを直接確認する。
    //    JavaScriptは1ページ内では常に同期実行されるため、2つの実タブの
    //    createProfile()呼び出しを自動テストで完全に同時発火させることは
    //    できない(Promise.allで投げても、どちらかが丸ごと先に完了する)。
    //    そこで、保存直前にレジストリを再読込する箇所(CAS本体)だけを
    //    一時的に差し替え、「読み込んだ後・保存する前に、別のタブが
    //    既にレジストリを書き換えていた」状況を確実に再現する
    // ==================================================================
    await tabA.evaluate(() => {
      const origGetItem = localStorage.getItem.bind(localStorage);
      let callCount = 0;
      localStorage.getItem = function (key) {
        if (key === "wfq_v1_profiles") {
          callCount += 1;
          // 1回目(createProfile冒頭の読み込み)は実際の値を返すが、
          // 2回目以降(CASの保存直前の再読込)は、revだけをインクリメント
          // した「別タブが先に書き込んだ後」の状態を返す
          if (callCount >= 2) {
            const real = JSON.parse(origGetItem(key));
            real.rev = (real.rev || 0) + 1;
            return JSON.stringify(real);
          }
        }
        return origGetItem(key);
      };
    });
    const conflictSimResult = await tabA.evaluate(() => ProfileModule.createProfile({ name: "競合シミュレーション", flagId: "fr" }));
    check("CAS: 保存直前にレジストリが変化していた場合、競合として検知される", conflictSimResult.ok === false && conflictSimResult.conflict === true);
    await tabA.evaluate(() => { delete localStorage.getItem; }); // 差し替えを解除し、元のネイティブ実装に戻す
    const realRegAfterConflictSim = await tabA.evaluate(() => JSON.parse(localStorage.getItem("wfq_v1_profiles")));
    check("CAS: 競合を検知した場合、レジストリへの書き込みは一切行われない(プロフィールは1件のまま)", realRegAfterConflictSim.profiles.length === 1);

    // 通常どおり(差し替えなし)の作成は引き続き正常に成功する
    const normalCreateResult = await tabA.evaluate(() => ProfileModule.createProfile({ name: "通常作成", flagId: "ca" }));
    check("CASの差し替え解除後、通常の作成は正常に成功する", normalCreateResult.ok === true);
    const regAfterNormal = await tabA.evaluate(() => JSON.parse(localStorage.getItem("wfq_v1_profiles")));
    check("通常作成後、プロフィールが正しく2件になる", regAfterNormal.profiles.length === 2);

    // ==================================================================
    // B. プロフィール削除後、内部IDが再利用されないことを確認する
    // ==================================================================
    const deletedId = regAfterNormal.profiles[regAfterNormal.profiles.length - 1].id;
    await tabA.evaluate((id) => {
      // 削除対象をアクティブにしてから削除(reloadが発生するため、評価後に
      // 明示的にreloadを待つ)
      const reg = JSON.parse(localStorage.getItem("wfq_v1_profiles"));
      reg.activeProfileId = id;
      localStorage.setItem("wfq_v1_profiles", JSON.stringify(reg));
    }, deletedId);
    await tabA.reload();
    await tabA.waitForSelector("#screen-top.active");
    await tabA.evaluate((id) => ProfileModule.deleteProfile(id), deletedId);
    await tabA.waitForLoadState("load");
    await tabA.waitForSelector("#screen-top.active");
    const newProfileResult = await tabA.evaluate(() => ProfileModule.createProfile({ name: "削除後の新規", flagId: "au" }));
    check("削除後に新規作成したプロフィールのIDが、削除済みIDと重複しない", newProfileResult.profile.id !== deletedId);

    // ==================================================================
    // C. 他タブでの更新を検知し、再読み込み案内バナーが表示される
    // ==================================================================
    await tabA.bringToFront();
    await tabA.reload();
    await tabA.waitForSelector("#screen-top.active");
    await tabB.bringToFront();
    await tabB.reload();
    await tabB.waitForSelector("#screen-top.active");
    // tabBでプロフィールの名前を変更し、tabAがstorageイベントで検知できるか確認
    const activeIdInB = await tabB.evaluate(() => ProfileModule.getActiveProfile().id);
    await tabB.evaluate((id) => ProfileModule.renameProfile(id, "他タブから変更"), activeIdInB);
    await tabA.waitForSelector(".profile-stale-tab-banner", { timeout: 3000 }).catch(() => {});
    const bannerVisible = await tabA.locator(".profile-stale-tab-banner").count();
    check("他のタブでプロフィール情報が更新されると、再読み込み案内バナーが表示される", bannerVisible > 0);

    console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  } finally {
    await browser.close();
    server.close();
  }

  process.exit(fail > 0 ? 1 : 0);
})();
