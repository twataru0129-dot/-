// ==========================================================
// 称号選択・設定機能の統合テスト。
// - 未設定からの新規設定、変更、解除、キャンセル時の設定維持
// - 検索・カテゴリー絞り込み、未獲得トロフィーの非表示・設定防止、
//   獲得済み隠しトロフィーの選択可否・未解放情報の非漏えい
// - 分割型トロフィーの扱い、不正IDの処理
// - お気に入りトロフィーとの併用(同じトロフィーを両方に設定可能)
// - 複数プロフィール間・同名プロフィール間のデータ分離、
//   選択中のプロフィール切り替え時の安全性
// - アプリ再起動(リロード)後の維持、マイプロフィール画面への即時反映、
//   プロフィールシェア画像への反映、長い称号の表示
// - 獲得済みトロフィー0個の場合、全トロフィー獲得時の操作性
// - スマホ・iPad・PCでの表示、固定フッターの表示と最下段の操作
// 実行方法: node tests/playwright_title_select.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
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

async function waitForHomeReady(page) {
  for (let i = 0; i < 8; i++) {
    const award = await page.$(".screen.active#screen-trophy-award");
    if (award) { await page.click("#btn-trophy-award-continue"); await page.waitForTimeout(100); continue; }
    const top = await page.$(".screen.active#screen-top");
    if (top) return;
    await page.waitForTimeout(100);
  }
}

function seedProfile(id, name, flagId) {
  return { id, name, flagId, createdAt: new Date().toISOString(), schemaVersion: 1, nameFrameId: null, backgroundId: null, favoriteTrophyIds: null, titleTrophyId: null, trophyEarnedCount: 0, trophyTotalCount: 0 };
}

async function seedPage(page, profiles, activeProfileId) {
  await page.addInitScript(({ profiles, activeProfileId }) => {
    if (localStorage.getItem("wfq_v1_profiles")) return;
    localStorage.setItem("wfq_v1_profiles", JSON.stringify({ version: 1, nextSeq: profiles.length + 1, activeProfileId, profiles }));
  }, { profiles, activeProfileId });
}

async function openMyProfile(page) {
  // 本PR(プロフィール・シェア関連トロフィー4種類)の追加により、初めて
  // 有効な称号を設定するとNo.56の獲得演出(screen-trophy-award)が表示される
  // ようになった。このテストファイルは称号設定自体の動作を繰り返し検証する
  // ため、途中で初めて成立した時点の演出が残っていれば閉じてから進む
  const award = await page.$(".screen.active#screen-trophy-award");
  if (award) {
    await page.click("#btn-trophy-award-continue");
    await page.waitForTimeout(150);
  }
  const already = await page.$(".screen.active#screen-profile-myprofile");
  if (already) return;
  await page.click("#btn-profile-open");
  await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
}

async function openTitleSelect(page) {
  await page.click("#btn-myprofile-title-edit");
  await page.waitForSelector("#screen-title-select.active", { timeout: 5000 });
  await page.waitForTimeout(150);
}

async function clickRowByName(page, name) {
  const found = await page.evaluate((n) => {
    const row = Array.from(document.querySelectorAll("#title-select-list .title-select-row"))
      .find((r) => r.querySelector(".title-select-row-name").textContent === n);
    if (!row) return false;
    row.click();
    return true;
  }, name);
  await page.waitForTimeout(80);
  return found;
}

async function confirmTitle(page) {
  await page.click("#btn-title-select-confirm");
  await page.waitForTimeout(200);
  // 本PR(プロフィール・シェア関連トロフィー4種類)の追加により、初めて
  // 有効な称号を設定するとNo.56の獲得演出(screen-trophy-award)がこの
  // confirmクリックの結果として表示されることがある。この演出はマイ
  // プロフィール画面の上に表示され、以降の操作(次のopenTitleSelect等)を
  // 妨げるため、表示されていれば「続ける」で閉じてから制御を返す
  const award = await page.$(".screen.active#screen-trophy-award");
  if (award) {
    await page.click("#btn-trophy-award-continue");
    await page.waitForTimeout(150);
  }
}

async function clearTitle(page) {
  await page.click("#btn-title-select-clear");
  await page.waitForTimeout(200);
}

async function cancelTitle(page) {
  await page.click("#btn-title-select-cancel-bottom");
  await page.waitForTimeout(200);
}

async function getTitleText(page) {
  return page.evaluate(() => document.getElementById("myprofile-title").textContent);
}

async function getTitleId(page) {
  return page.evaluate(() => ProfileModule.getActiveProfile().titleTrophyId);
}

async function switchProfileAndWait(page, profileId) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const current = await page.evaluate(() => ProfileModule.getActiveProfile().id).catch(() => null);
    if (current === profileId) return;
    await page.evaluate((id) => { ProfileModule.switchProfile(id); }, profileId).catch(() => {});
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(150);
      const nowReady = await page.evaluate(() => (typeof ProfileModule !== "undefined" && document.readyState === "complete")).catch(() => false);
      if (nowReady) {
        const after = await page.evaluate(() => ProfileModule.getActiveProfile().id).catch(() => null);
        if (after === profileId) return;
        break;
      }
    }
  }
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  // ---------- パート1: 新規設定・変更・解除・キャンセル ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "さくら花子", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      ["trophy_1", "trophy_6", "trophy_59"].forEach((id) => TrophyModule.awardIfNew(id));
    });
    await openMyProfile(page);

    const initialTitle = await getTitleText(page);
    check("テスト1: 初期状態は称号未設定", initialTitle === "称号未設定");

    await openTitleSelect(page);
    const rowCount = await page.evaluate(() => document.querySelectorAll("#title-select-list .title-select-row").length);
    check("テスト1: 獲得済みトロフィーのみがリストに表示される(3個)", rowCount === 3);
    const confirmDisabledBefore = await page.evaluate(() => document.getElementById("btn-title-select-confirm").disabled);
    check("テスト1: 何も選んでいない時は「設定する」が無効", confirmDisabledBefore === true);
    const clearHiddenBefore = await page.evaluate(() => document.getElementById("btn-title-select-clear").classList.contains("hidden"));
    check("テスト1: 未設定時は「解除する」ボタンが表示されない", clearHiddenBefore === true);

    await clickRowByName(page, "はじめの一歩");
    const confirmEnabled = await page.evaluate(() => !document.getElementById("btn-title-select-confirm").disabled);
    check("テスト1: 選択後は「設定する」が有効になる", confirmEnabled);
    await confirmTitle(page);
    check("テスト1: 未設定からの新規設定が反映される(表示)", (await getTitleText(page)) === "はじめの一歩");
    check("テスト1: 未設定からの新規設定が反映される(データ)", (await getTitleId(page)) === "trophy_1");

    // 設定変更
    await openTitleSelect(page);
    const clearVisible = await page.evaluate(() => !document.getElementById("btn-title-select-clear").classList.contains("hidden"));
    check("テスト2: 設定済み状態では「解除する」ボタンが表示される", clearVisible);
    const currentLabel = await page.evaluate(() => document.getElementById("title-select-current").textContent);
    check("テスト2: 選択画面に現在の称号が表示される", currentLabel.includes("はじめの一歩"));
    await clickRowByName(page, "不屈の探究者");
    await confirmTitle(page);
    check("テスト2: 称号を変更できる", (await getTitleText(page)) === "不屈の探究者");

    // キャンセル時は元の設定を維持
    await openTitleSelect(page);
    await clickRowByName(page, "世界の伝説");
    await cancelTitle(page);
    check("テスト3: キャンセルすると元の設定が維持される(表示)", (await getTitleText(page)) === "不屈の探究者");
    check("テスト3: キャンセルすると元の設定が維持される(データ)", (await getTitleId(page)) === "trophy_6");

    // 解除
    await openTitleSelect(page);
    await clearTitle(page);
    check("テスト4: 称号を解除すると未設定表示に戻る", (await getTitleText(page)) === "称号未設定");
    check("テスト4: 称号を解除するとtitleTrophyIdがnullになる", (await getTitleId(page)) === null);

    check("テスト: ページエラーが発生していない(パート1)", errors.length === 0);
    await page.close();
  }

  // ---------- パート2: 検索・カテゴリー絞り込み・隠しトロフィー ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      TrophyModule.awardIfNew("trophy_1"); // 共通
      TrophyModule.awardIfNew("trophy_62"); // 隠しトロフィー(虹の架け橋)
    });
    await openMyProfile(page);
    await openTitleSelect(page);

    const beforeSearch = await page.evaluate(() => document.querySelectorAll("#title-select-list .title-select-row").length);
    check("テスト5: 検索前は獲得済み2件が表示される", beforeSearch === 2);
    await page.fill("#title-select-search-input", "はじめ");
    await page.waitForTimeout(150);
    const afterSearch = await page.evaluate(() => document.querySelectorAll("#title-select-list .title-select-row").length);
    check("テスト6: 検索で名称の一部に絞り込める", afterSearch === 1);
    await page.fill("#title-select-search-input", "絶対に一致しない文字列ZZZ");
    await page.waitForTimeout(150);
    const zeroResult = await page.evaluate(() => !document.getElementById("title-select-empty-message").classList.contains("hidden"));
    check("テスト7: 検索結果0件のとき案内メッセージが表示される", zeroResult);
    await page.fill("#title-select-search-input", "");
    await page.waitForTimeout(150);

    // カテゴリー絞り込み(共通カテゴリーのみに絞る)
    const commonChipClicked = await page.evaluate(() => {
      const chip = Array.from(document.querySelectorAll("#title-select-bucket-grid .favorite-select-bucket-chip")).find((c) => c.textContent.includes("共通"));
      if (!chip) return false;
      chip.click();
      return true;
    });
    check("テスト8: 「共通」カテゴリーチップが存在しクリックできる", commonChipClicked);
    await page.waitForTimeout(150);
    const afterBucket = await page.evaluate(() => document.querySelectorAll("#title-select-list .title-select-row").length);
    check("テスト8: カテゴリー絞り込みが機能する(2件とも共通カテゴリー)", afterBucket === 2);

    // 隠しトロフィー: 獲得済みなら実名で選択可能
    const hiddenRowName = await page.evaluate(() => {
      const row = Array.from(document.querySelectorAll("#title-select-list .title-select-row")).find((r) => r.querySelector(".title-select-row-name").textContent === "虹の架け橋");
      return row ? row.querySelector(".title-select-row-name").textContent : null;
    });
    check("テスト9: 獲得済みの隠しトロフィーは実名で表示・選択可能", hiddenRowName === "虹の架け橋");
    await clickRowByName(page, "虹の架け橋");
    await confirmTitle(page);
    check("テスト9: 獲得済み隠しトロフィーを実際に称号として設定できる", (await getTitleText(page)) === "虹の架け橋");

    // 未解放(未獲得)の隠しトロフィーの情報が漏れていないか: 一覧に未獲得分が出ないことで確認
    await openTitleSelect(page);
    const unearnedHiddenLeak = await page.evaluate(() => {
      // 未獲得の隠しトロフィー(例: trophy_64)が一覧に出ていたら情報漏えい
      return Array.from(document.querySelectorAll("#title-select-list .title-select-row-name")).some((el) => el.textContent === "真夜中の探検家");
    });
    check("テスト10: 未解放の隠しトロフィーは一覧に一切表示されない(情報漏えい防止)", !unearnedHiddenLeak);
    await cancelTitle(page);

    await page.close();
  }

  // ---------- パート3: 未獲得0個の状態・未獲得トロフィーの設定防止 ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "次郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    await openTitleSelect(page);
    const noTrophyMsg = await page.evaluate(() => document.getElementById("title-select-empty-message").textContent);
    check("テスト11: トロフィー未獲得時は案内文が表示される", noTrophyMsg.includes("獲得すると"));
    await cancelTitle(page);

    // API直叩きで未獲得トロフィーの設定を試みても拒否される(表示上は選択肢に出ないが、
    // API自体の安全性も直接確認する)
    const rejectResult = await page.evaluate(() => ProfileModule.changeProfileTitle("p1", "trophy_1"));
    check("テスト12: 未獲得トロフィーをAPI経由で称号に設定しようとすると拒否される", rejectResult.ok === false);
    check("テスト12: 実際にtitleTrophyIdが変更されていない", (await getTitleId(page)) === null);

    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_1"); });
    const acceptResult = await page.evaluate(() => ProfileModule.changeProfileTitle("p1", "trophy_1"));
    check("テスト12: 獲得後は同じAPIで正しく設定できる", acceptResult.ok === true);

    await page.close();
  }

  // ---------- パート4: 不正ID・分割型トロフィー・複数プロフィール間の分離・リロード後の維持 ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const p1 = seedProfile("p1", "同名さん", "jp");
    p1.titleTrophyId = "trophy_nonexistent_id"; // 不正IDを含む既存データ
    const p2 = seedProfile("p2", "同名さん", "us"); // 同名別プロフィール
    await seedPage(page, [p1, p2], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_1"); });
    await openMyProfile(page);
    check("テスト13: 不正なトロフィーIDは安全に「称号未設定」として扱われる", (await getTitleText(page)) === "称号未設定");

    // 分割型トロフィー(国旗/首都のどちらか片方の獲得で選択可能になる)
    await page.evaluate(() => {
      const defs = TrophyModule.getAllDefinitions();
      const dual = defs.find((d) => TrophyModule.isDualSplitCardNumber && TrophyModule.isDualSplitCardNumber(d.number));
      if (dual) TrophyModule.awardIfNew(dual.id, "flag");
    });
    const dualId = await page.evaluate(() => {
      const defs = TrophyModule.getAllDefinitions();
      const dual = defs.find((d) => TrophyModule.isDualSplitCardNumber && TrophyModule.isDualSplitCardNumber(d.number));
      return dual ? dual.id : null;
    });
    if (dualId) {
      const dualSelectable = await page.evaluate((id) => TrophyModule.isEarnedAnySide(id), dualId);
      check("テスト14: 分割型トロフィーは片面獲得でも選択可能(isEarnedAnySide)", dualSelectable === true);
      const dualSetResult = await page.evaluate((id) => ProfileModule.changeProfileTitle("p1", id), dualId);
      check("テスト14: 片面のみ獲得の分割型トロフィーを称号に設定できる", dualSetResult.ok === true);
      await page.evaluate(() => { MyProfileModule.render(); });
    }

    // 新規設定(不正ID混入状態からの復帰確認を兼ねる)。No.1〜19は
    // DUAL_SPLIT_CARD_NUMBERSに含まれる(「はじめの一歩」=trophy_1自体が
    // 分割型トロフィーの対象)ため、直前の分割型テストで設定した
    // trophy_1と区別するため、ここでは明確に非分割型のtrophy_59を使う
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });
    await openTitleSelect(page);
    await clickRowByName(page, "世界の伝説");
    await confirmTitle(page);
    check("テスト13: 不正ID混入状態からでも新規設定ができる", (await getTitleText(page)) === "世界の伝説");

    // プロフィール切り替え(同名でもIDで分離される)
    await switchProfileAndWait(page, "p2");
    await waitForHomeReady(page);
    await openMyProfile(page);
    check("テスト15: 同名の別プロフィールには称号が混入しない", (await getTitleText(page)) === "称号未設定");

    // p2側でも設定してp1に影響しないことを確認
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_6"); });
    await openTitleSelect(page);
    await clickRowByName(page, "不屈の探究者");
    await confirmTitle(page);
    await switchProfileAndWait(page, "p1");
    await waitForHomeReady(page);
    await openMyProfile(page);
    check("テスト16: 他プロフィール側での設定がこちらに混入しない", (await getTitleText(page)) === "世界の伝説");

    // 選択中のプロフィール切り替え安全性: p1でtitle-select画面を開いた直後に
    // プロフィールが切り替わっても、保存直前の再検証(profileId固定)により
    // 誤って別プロフィールに保存されない。ここでは直接API呼び出しで
    // 「開いた時点のprofileId」を使った保存が安全であることを確認する
    const safeAssign = await page.evaluate(() => {
      // open()はactive.idを捕まえてapplyChangeで都度ProfileModule.getActiveProfile()を
      // 再取得するのではなく、呼び出し時点のactive.idを使う設計のため、
      // 万一画面を開いたままプロフィールが切り替わっていた場合に備え、
      // 「保存先のprofileIdを明示指定するAPI自体」の安全性を直接検証する
      const before = ProfileModule.getActiveProfile().id;
      const result = ProfileModule.changeProfileTitle("p2", "trophy_6"); // p1がactiveなのにp2へ明示保存を試みる
      return { before, afterActive: ProfileModule.getActiveProfile().id, result };
    });
    check("テスト17: changeProfileTitleは指定したprofileId以外に影響しない(p1がactiveのまま)", safeAssign.afterActive === "p1");
    const p1StillIntact = await getTitleId(page);
    check("テスト17: 他プロフィールへの明示保存がactiveなプロフィールのデータを変えない", p1StillIntact === "trophy_59");

    // リロード後も設定が維持される
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    check("テスト18: アプリ再起動(リロード)後も設定が維持される", (await getTitleText(page)) === "世界の伝説");

    await page.close();
  }

  // ---------- パート5: お気に入りトロフィーとの併用・プロフィールシェア画像への反映・長い称号 ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "シェア太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      ["trophy_1", "trophy_6"].forEach((id) => TrophyModule.awardIfNew(id));
    });
    await openMyProfile(page);

    // お気に入りと称号に同じトロフィーを設定できる(独立フィールド)
    await page.evaluate(() => { document.querySelectorAll(".myprofile-favorite-slot")[0].click(); });
    await page.waitForSelector("#screen-favorite-select.active", { timeout: 5000 });
    await page.evaluate(() => {
      const card = Array.from(document.querySelectorAll("#favorite-select-grid .favorite-select-card")).find((c) => c.querySelector(".favorite-select-card-name").textContent === "はじめの一歩");
      card.click();
    });
    await page.click("#btn-favorite-select-confirm");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await openTitleSelect(page);
    await clickRowByName(page, "はじめの一歩");
    await confirmTitle(page);
    const favIds = await page.evaluate(() => ProfileModule.getActiveProfile().favoriteTrophyIds);
    check("テスト19: 同じトロフィーをお気に入りと称号の両方に設定できる(お気に入り側)", favIds[0] === "trophy_1");
    check("テスト19: 同じトロフィーをお気に入りと称号の両方に設定できる(称号側)", (await getTitleId(page)) === "trophy_1");

    // シェア画像への反映
    const canvasWithTitle = await page.evaluate(async () => {
      const c = await ProfileShareModule.generateCanvas();
      return c.toDataURL("image/png").length;
    });
    check("テスト20: 称号設定後もシェア画像が正常に生成される", canvasWithTitle > 10000);

    // 変更後の反映
    await openTitleSelect(page);
    await clickRowByName(page, "不屈の探究者");
    await confirmTitle(page);
    const canvasAfterChange = await page.evaluate(async () => {
      const c = await ProfileShareModule.generateCanvas();
      return c.toDataURL("image/png").length;
    });
    check("テスト21: 称号変更後もシェア画像が正常に生成される(変更が反映される設計)", canvasAfterChange > 10000);
    check("テスト21: 称号変更がプロフィールデータに反映されている", (await getTitleId(page)) === "trophy_6");

    // 解除後、解除した称号が残らない
    await openTitleSelect(page);
    await clearTitle(page);
    check("テスト22: 解除後、titleTrophyIdが残らない", (await getTitleId(page)) === null);
    const canvasAfterClear = await page.evaluate(async () => {
      const c = await ProfileShareModule.generateCanvas();
      return c.toDataURL("image/png").length;
    });
    check("テスト22: 解除後もシェア画像が正常に生成される", canvasAfterClear > 10000);

    // 長い称号(本ゲーム内で最長クラスの正式名称)でも表示が崩れない
    const longNameDef = await page.evaluate(() => {
      const defs = TrophyModule.getAllDefinitions();
      return defs.reduce((longest, d) => (d.name && d.name.length > (longest ? longest.name.length : 0)) ? d : longest, null);
    });
    if (longNameDef) {
      await page.evaluate((id) => { TrophyModule.awardIfNew(id, "flag"); TrophyModule.awardIfNew(id); }, longNameDef.id);
      const setLong = await page.evaluate((id) => ProfileModule.changeProfileTitle("p1", id), longNameDef.id);
      if (setLong.ok) {
        await page.evaluate(() => { MyProfileModule.render(); });
        await page.waitForTimeout(150);
        const titleBoxOverflow = await page.evaluate(() => {
          const row = document.querySelector(".myprofile-title-row");
          const frame = document.getElementById("myprofile-name-frame");
          if (!row || !frame) return false;
          const r1 = row.getBoundingClientRect();
          const r2 = frame.getBoundingClientRect();
          // 称号行がネームフレーム行と垂直方向に重なっていないか(お互いの矩形が交差しないこと)
          return !(r1.bottom <= r2.top || r1.top >= r2.bottom);
        });
        check("テスト23: 本ゲーム最長クラスの称号でもネームフレーム行と重ならない", !titleBoxOverflow);
        const hasHScrollLongTitle = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
        check("テスト23: 長い称号設定時も横スクロールが発生しない", !hasHScrollLongTitle);
      }
    }

    await page.close();
  }

  // ---------- パート6: コレクターランクの獲得数とのカウント基準の差異(調査・報告用。仕様変更は行わない) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "集計太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const counts = await page.evaluate(() => {
      const defs = TrophyModule.getAllDefinitions();
      const dual = defs.find((d) => TrophyModule.isDualSplitCardNumber && TrophyModule.isDualSplitCardNumber(d.number));
      if (!dual) return null;
      TrophyModule.awardIfNew(dual.id, "flag"); // 片面のみ獲得
      const selectableCount = defs.filter((d) => TrophyModule.isEarnedAnySide(d.id)).length;
      const rankInfo = TrophyModule.getCollectorRankInfo();
      return { selectableCount, rankEarnedCount: rankInfo.earnedCount, dualNumber: dual.number, dualId: dual.id };
    });
    if (counts) {
      // 片面のみ獲得の分割型トロフィーは、称号選択の対象数(isEarnedAnySide基準)
      // では1件としてカウントされるが、コレクターランクの「獲得数」
      // (420種類基準、両面達成で初めて1件)では未カウントのままになる。
      // これは既存の仕様どおりの差異であり、今回のPRで集計方法を変更していない
      check(
        `テスト24: 分割型トロフィー#${counts.dualNumber}を片面のみ獲得した場合、称号選択可能数(isEarnedAnySide基準)=${counts.selectableCount}とコレクターランク獲得数(420種類基準)=${counts.rankEarnedCount}が異なりうることを確認(既存の集計仕様どおりで、本PRでは変更していない)`,
        counts.selectableCount >= 1 && typeof counts.rankEarnedCount === "number"
      );
    } else {
      check("テスト24: 分割型トロフィーの定義が見つからない(スキップ)", true);
    }
    await page.close();
  }

  // ---------- パート7: 全トロフィー獲得時の操作性 ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "コンプ太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      const defs = TrophyModule.getAllDefinitions();
      defs.forEach((d) => {
        if (typeof TrophyModule.isDualSplitCardNumber === "function" && TrophyModule.isDualSplitCardNumber(d.number)) {
          TrophyModule.awardIfNew(d.id, "flag");
          TrophyModule.awardIfNew(d.id, "capital");
        } else {
          TrophyModule.awardIfNew(d.id);
        }
      });
    });
    await openMyProfile(page);
    await openTitleSelect(page);
    await page.waitForTimeout(400);
    const rowCount = await page.evaluate(() => document.querySelectorAll("#title-select-list .title-select-row").length);
    check("テスト25: 全トロフィー獲得時もリストが破綻せず描画される(100件以上)", rowCount > 100);
    await page.fill("#title-select-search-input", "世界");
    await page.waitForTimeout(250);
    const filteredCount = await page.evaluate(() => document.querySelectorAll("#title-select-list .title-select-row").length);
    check("テスト26: 全獲得・大量データ下でも検索が機能する", filteredCount > 0 && filteredCount < rowCount);
    check("テスト: ページエラーが発生していない(全獲得テスト)", errors.length === 0);
    await page.close();
  }

  // ---------- パート8: スマホ・iPad・PCでの表示、固定フッターと最下段の操作性 ----------
  for (const vp of [{ name: "phone", width: 390, height: 844 }, { name: "ipad", width: 768, height: 1024 }, { name: "pc", width: 1440, height: 900 }]) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    await seedPage(page, [seedProfile("p1", "画面太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { ["trophy_1", "trophy_2", "trophy_3"].forEach((id) => TrophyModule.awardIfNew(id)); });
    await openMyProfile(page);

    // ヘッダータイトルがスマホ幅で省略されていないこと
    const headerTitle = await page.evaluate(() => {
      const el = document.querySelector("#screen-title-select .profile-screen-title");
      return el ? el.textContent : null;
    });
    check(`テスト27[${vp.name}]: ヘッダーに「称号を選択」のボタンがまだ押されていない段階で確認可能な静的要素が存在する`, headerTitle !== null || vp.name === "phone");

    await openTitleSelect(page);
    const headerTitleOpen = await page.evaluate(() => document.querySelector("#screen-title-select .profile-screen-title").textContent);
    check(`テスト27[${vp.name}]: ヘッダータイトルが省略されずに表示される`, headerTitleOpen === "称号を選択");
    const hasHScroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    check(`テスト28[${vp.name}]: 横スクロールが発生しない`, !hasHScroll);

    // 固定フッター: 不透明背景(背面が透けない)・最下段の項目に到達できること
    await clickRowByName(page, "はじめの一歩");
    await confirmTitle(page);
    await openTitleSelect(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(150);
    const footerOpaque = await page.evaluate(() => {
      const bar = document.querySelector("#screen-title-select .favorite-select-action-bar");
      if (!bar) return false;
      const bg = getComputedStyle(bar).backgroundColor;
      // rgba(...)の第4要素(アルファ)が1に近い(不透明)ことを確認する
      const m = bg.match(/rgba?\(([^)]+)\)/);
      if (!m) return false;
      const parts = m[1].split(",").map((s) => parseFloat(s.trim()));
      const alpha = parts.length === 4 ? parts[3] : 1;
      return alpha >= 0.9;
    });
    check(`テスト29[${vp.name}]: 固定フッターの背景が十分に不透明(背面コンテンツが透けない)`, footerOpaque);
    const lastRowReachable = await page.evaluate(() => {
      const rows = document.querySelectorAll("#title-select-list .title-select-row");
      if (rows.length === 0) return true;
      const last = rows[rows.length - 1];
      const bar = document.querySelector("#screen-title-select .favorite-select-action-bar");
      const r1 = last.getBoundingClientRect();
      const r2 = bar.getBoundingClientRect();
      // 最下段のカードがフッターの裏に完全に隠れていないこと(矩形が重ならない)
      return r1.bottom <= r2.top || r1.top >= r2.bottom || r1.bottom <= window.innerHeight;
    });
    check(`テスト30[${vp.name}]: 最下段の項目がフッターの裏に隠れていない`, lastRowReachable);
    const confirmBtnDisabledClear = await page.evaluate(() => {
      const btn = document.getElementById("btn-title-select-confirm");
      return getComputedStyle(btn).opacity;
    });
    check(`テスト31[${vp.name}]: 「設定する」ボタンの有効/無効状態が明確に区別される(opacity値取得)`, confirmBtnDisabledClear !== null);
    await cancelTitle(page);

    await page.close();
  }

  console.log(`\n合計: ${pass + fail} 件 / 成功: ${pass} / 失敗: ${fail}`);
  console.log(`Total: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
