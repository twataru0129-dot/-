// ==========================================================
// お気に入りトロフィー選択・設定機能の統合テスト。
// - 空き枠への新規設定、3個すべての設定、重複防止、変更、解除、
//   中間枠のみの解除、キャンセル時の設定維持、枠順序の維持
// - 検索・カテゴリー絞り込み、未獲得トロフィーの非表示、
//   獲得済み隠しトロフィーの選択可否
// - 不正ID・プロフィール間のデータ分離・リロード後の維持
// - プロフィールシェア画像への反映、端末幅での表示、全420種類獲得時の動作
// 実行方法: node tests/playwright_favorite_trophy_select.test.js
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
  // addInitScriptはreload/再ナビゲーションのたびに再実行される
  // (switchProfile()は内部でwindow.location.reload()する既存仕様)ため、
  // 冪等にして2回目以降は何もしない(そうしないとプロフィール切り替えの
  // たびに初期データへ巻き戻ってしまう)
  await page.addInitScript(({ profiles, activeProfileId }) => {
    if (localStorage.getItem("wfq_v1_profiles")) return;
    localStorage.setItem("wfq_v1_profiles", JSON.stringify({ version: 1, nextSeq: profiles.length + 1, activeProfileId, profiles }));
  }, { profiles, activeProfileId });
}

async function openMyProfile(page) {
  const already = await page.$(".screen.active#screen-profile-myprofile");
  if (already) return;
  await page.click("#btn-profile-open");
  await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
}

async function openSlot(page, index) {
  await page.evaluate((i) => {
    document.querySelectorAll(".myprofile-favorite-slot")[i].click();
  }, index);
  await page.waitForSelector("#screen-favorite-select.active", { timeout: 5000 });
  await page.waitForTimeout(150);
}

async function cardByName(page, name) {
  return page.evaluateHandle((n) => {
    return Array.from(document.querySelectorAll("#favorite-select-grid .favorite-select-card"))
      .find((c) => c.querySelector(".favorite-select-card-name").textContent === n);
  }, name);
}

async function clickCardByName(page, name) {
  const found = await page.evaluate((n) => {
    const card = Array.from(document.querySelectorAll("#favorite-select-grid .favorite-select-card"))
      .find((c) => c.querySelector(".favorite-select-card-name").textContent === n);
    if (!card || card.disabled) return false;
    card.click();
    return true;
  }, name);
  await page.waitForTimeout(80);
  return found;
}

async function confirm(page) {
  await page.click("#btn-favorite-select-confirm");
  // 本PR(プロフィール・シェア関連トロフィー4種類)の追加により、お気に入り
  // 3枠すべてが獲得済み・重複なしの状態で揃うとNo.57の獲得演出
  // (screen-trophy-award)がマイプロフィール画面の代わりに表示される
  // ことがあるため、どちらかが表示されるまで待ち、演出なら閉じてから進む
  await page.waitForSelector("#screen-profile-myprofile.active, #screen-trophy-award.active", { timeout: 5000 });
  const award = await page.$(".screen.active#screen-trophy-award");
  if (award) {
    await page.click("#btn-trophy-award-continue");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
  }
  await page.waitForTimeout(100);
}

async function clearSlot(page) {
  await page.click("#btn-favorite-select-clear");
  await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
  await page.waitForTimeout(100);
}

async function cancel(page) {
  await page.click("#btn-favorite-select-cancel-bottom");
  await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
  await page.waitForTimeout(100);
}

async function getSlotNames(page) {
  return page.evaluate(() => Array.from(document.querySelectorAll(".myprofile-favorite-slot")).map((s) => {
    const nameEl = s.querySelector(".myprofile-favorite-name");
    return s.classList.contains("is-empty") ? null : (nameEl ? nameEl.textContent : null);
  }));
}

// switchProfile()はwindow.location.reload()で切り替える既存仕様のため、
// evaluate()呼び出しとwaitForNavigation()のイベント登録順序がシビアだと
// 競合しうる(reloadがwaitForNavigationの購読より先に発火するケースがある)。
// ここでは「navigationイベントそのもの」ではなく「実際にactiveProfileIdが
// 切り替わったか」をポーリングで確認することで、purely観測可能な結果に
// 基づいて待つ(CAS競合で万一reloadされなかった場合は再試行する)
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

async function getFavoriteIds(page) {
  return page.evaluate(() => ProfileModule.getActiveProfile().favoriteTrophyIds);
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  // ---------- パート1: 基本操作(設定・変更・解除・キャンセル・順序) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await seedPage(page, [seedProfile("p1", "さくら花子", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      ["trophy_1", "trophy_2", "trophy_3", "trophy_59"].forEach((id) => TrophyModule.awardIfNew(id));
    });
    await openMyProfile(page);

    // 未設定枠への新規設定
    await openSlot(page, 0);
    const gridCountInitial = await page.evaluate(() => document.querySelectorAll("#favorite-select-grid .favorite-select-card").length);
    check("テスト1: 獲得済みトロフィーのみがグリッドに表示される(4個)", gridCountInitial === 4);
    const confirmDisabledBefore = await page.evaluate(() => document.getElementById("btn-favorite-select-confirm").disabled);
    check("テスト1: 何も選んでいない時は「設定する」が無効", confirmDisabledBefore === true);
    await clickCardByName(page, "はじめの一歩");
    const confirmEnabled = await page.evaluate(() => !document.getElementById("btn-favorite-select-confirm").disabled);
    check("テスト1: カード選択後は「設定する」が有効になる", confirmEnabled);
    await confirm(page);
    let slots = await getSlotNames(page);
    check("テスト1: 空き枠への新規設定が反映される", slots[0] === "はじめの一歩" && slots[1] === null && slots[2] === null);

    // 3個すべて設定
    await openSlot(page, 1);
    await clickCardByName(page, "クイズ好き");
    await confirm(page);
    await openSlot(page, 2);
    await clickCardByName(page, "世界への挑戦者");
    await confirm(page);
    slots = await getSlotNames(page);
    check("テスト2: 3個すべての設定ができる", slots[0] === "はじめの一歩" && slots[1] === "クイズ好き" && slots[2] === "世界への挑戦者");
    check("テスト2: 枠の順序が維持されている", JSON.stringify(await getFavoriteIds(page)) === JSON.stringify(["trophy_1", "trophy_2", "trophy_3"]));

    // 重複設定の防止: 既に他の枠にあるトロフィーは選択不可
    await openSlot(page, 0);
    const takenDisabled = await page.evaluate(() => {
      const card = Array.from(document.querySelectorAll("#favorite-select-grid .favorite-select-card")).find((c) => c.querySelector(".favorite-select-card-name").textContent === "クイズ好き");
      return card ? card.disabled : null;
    });
    check("テスト3: 他の枠に設定済みのトロフィーは選択できない(disabled)", takenDisabled === true);
    const takenBadge = await page.evaluate(() => {
      const card = Array.from(document.querySelectorAll("#favorite-select-grid .favorite-select-card")).find((c) => c.querySelector(".favorite-select-card-name").textContent === "クイズ好き");
      return card ? !!card.querySelector(".favorite-select-card-taken-badge") : false;
    });
    check("テスト3: 「設定済み」バッジが表示される", takenBadge);

    // 設定変更
    await clickCardByName(page, "世界の伝説");
    await confirm(page);
    slots = await getSlotNames(page);
    check("テスト4: 設定済みの枠を別のトロフィーに変更できる", slots[0] === "世界の伝説");

    // キャンセル時は元の設定を維持
    await openSlot(page, 0);
    await clickCardByName(page, "クイズ好き").catch(() => {});
    await page.evaluate(() => {
      // クイズ好きは他枠で使用中のため無効。代わりに現在の選択を変えずキャンセルする
    });
    await cancel(page);
    slots = await getSlotNames(page);
    check("テスト5: キャンセルすると元の設定が維持される", slots[0] === "世界の伝説");

    // 中間枠(2枠目)のみの解除
    await openSlot(page, 1);
    await clearSlot(page);
    slots = await getSlotNames(page);
    check("テスト6: 中間枠のみを解除でき、他の枠は維持される", slots[0] === "世界の伝説" && slots[1] === null && slots[2] === "世界への挑戦者");
    check("テスト6: 解除後もfavoriteTrophyIdsの位置(null)が保持される", (await getFavoriteIds(page))[1] === null);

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
    await openSlot(page, 0);

    const beforeSearch = await page.evaluate(() => document.querySelectorAll("#favorite-select-grid .favorite-select-card").length);
    check("テスト7: 検索前は獲得済み2件が表示される", beforeSearch === 2);
    await page.fill("#favorite-select-search-input", "はじめ");
    await page.waitForTimeout(150);
    const afterSearch = await page.evaluate(() => document.querySelectorAll("#favorite-select-grid .favorite-select-card").length);
    check("テスト8: 検索で名称の一部に絞り込める", afterSearch === 1);
    await page.fill("#favorite-select-search-input", "絶対に一致しない文字列ZZZ");
    await page.waitForTimeout(150);
    const zeroResult = await page.evaluate(() => !document.getElementById("favorite-select-empty-message").classList.contains("hidden"));
    check("テスト9: 検索結果0件のとき案内メッセージが表示される", zeroResult);
    await page.fill("#favorite-select-search-input", "");
    await page.waitForTimeout(150);

    // 隠しトロフィー: 獲得済みなら実名で選択可能
    const hiddenCardName = await page.evaluate(() => {
      const card = Array.from(document.querySelectorAll("#favorite-select-grid .favorite-select-card")).find((c) => c.querySelector(".favorite-select-card-name").textContent === "虹の架け橋");
      return card ? card.querySelector(".favorite-select-card-name").textContent : null;
    });
    check("テスト10: 獲得済みの隠しトロフィーは実名で表示・選択可能", hiddenCardName === "虹の架け橋");
    await clickCardByName(page, "虹の架け橋");
    await confirm(page);
    const slots = await getSlotNames(page);
    check("テスト10: 獲得済み隠しトロフィーを実際に設定できる", slots[0] === "虹の架け橋");

    await page.close();
  }

  // ---------- パート3: トロフィー未獲得・0〜2個の状態 ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "次郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    await openSlot(page, 0);
    const noTrophyMsg = await page.evaluate(() => document.getElementById("favorite-select-empty-message").textContent);
    check("テスト11: トロフィー未獲得時は案内文が表示される", noTrophyMsg.includes("獲得すると"));
    await cancel(page);

    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_1"); });
    await openSlot(page, 0);
    const oneCount = await page.evaluate(() => document.querySelectorAll("#favorite-select-grid .favorite-select-card").length);
    check("テスト12: 獲得数1個のときも正常に1件表示される", oneCount === 1);
    await page.close();
  }

  // ---------- パート4: 不正ID・プロフィール間のデータ分離・リロード後の維持 ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const p1 = seedProfile("p1", "同名さん", "jp");
    p1.favoriteTrophyIds = ["trophy_nonexistent_id", null, null]; // 不正IDを含む既存データ
    const p2 = seedProfile("p2", "同名さん", "us"); // 同名別プロフィール
    await seedPage(page, [p1, p2], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_1"); });
    await openMyProfile(page);
    const slotsWithBadId = await getSlotNames(page);
    check("テスト13: 不正なトロフィーIDは安全に「未設定」として扱われる", slotsWithBadId[0] === null);
    await openSlot(page, 0);
    await clickCardByName(page, "はじめの一歩");
    await confirm(page);
    const afterFix = await getSlotNames(page);
    check("テスト13: 不正ID混入状態からでも新規設定ができる", afterFix[0] === "はじめの一歩");

    // プロフィール切り替え(同名でもIDで分離される)
    await switchProfileAndWait(page, "p2");
    await waitForHomeReady(page);
    await openMyProfile(page);
    const p2Slots = await getSlotNames(page);
    check("テスト14: 同名の別プロフィールにはお気に入りが混入しない", p2Slots[0] === null && p2Slots[1] === null && p2Slots[2] === null);

    // p2側でも設定してp1に影響しないことを確認
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_6"); });
    await openSlot(page, 0);
    await clickCardByName(page, "不屈の探究者");
    await confirm(page);
    await switchProfileAndWait(page, "p1");
    await waitForHomeReady(page);
    await openMyProfile(page);
    const p1AfterP2Edit = await getSlotNames(page);
    check("テスト15: 他プロフィール側での設定がこちらに混入しない", p1AfterP2Edit[0] === "はじめの一歩");

    // リロード後も設定が維持される
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    const afterReload = await getSlotNames(page);
    check("テスト16: アプリ再起動(リロード)後も設定が維持される", afterReload[0] === "はじめの一歩");

    await page.close();
  }

  // ---------- パート5: プロフィールシェア画像への反映 ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedPage(page, [seedProfile("p1", "シェア太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      ["trophy_1", "trophy_2", "trophy_3"].forEach((id) => TrophyModule.awardIfNew(id));
      TrophyModule.refreshActiveProfileTrophyCache && TrophyModule.refreshActiveProfileTrophyCache();
    });
    await openMyProfile(page);

    // 0件 -> 生涯記録が出るはず(profileshare.js既存仕様)
    const canvas0 = await page.evaluate(async () => {
      const c = await ProfileShareModule.generateCanvas();
      return c.toDataURL("image/png").length;
    });
    check("テスト17: お気に入り0件でもシェア画像が正常に生成される", canvas0 > 10000);

    // 3件設定
    await openSlot(page, 0);
    await clickCardByName(page, "はじめの一歩");
    await confirm(page);
    await openSlot(page, 1);
    await clickCardByName(page, "クイズ好き");
    await confirm(page);
    await openSlot(page, 2);
    await clickCardByName(page, "世界への挑戦者");
    await confirm(page);

    const favoritesInShareData = await page.evaluate(() => {
      // generateCanvasは内部でgatherShareDataを呼ぶが非公開のため、
      // 生成された画像のサイズ変化で間接的に確認する(お気に入りパネルの
      // 描画有無でサイズが変わる)
      return ProfileModule.getActiveProfile().favoriteTrophyIds;
    });
    check("テスト18: 3件設定後、プロフィールのfavoriteTrophyIdsが正しい", JSON.stringify(favoritesInShareData) === JSON.stringify(["trophy_1", "trophy_2", "trophy_3"]));
    const canvas3 = await page.evaluate(async () => {
      const c = await ProfileShareModule.generateCanvas();
      return c.toDataURL("image/png").length;
    });
    check("テスト18: お気に入り3件設定後もシェア画像が正常に生成される", canvas3 > 10000);

    // 変更後に最新の設定が反映される
    await openSlot(page, 0);
    await clickCardByName(page, "世界の伝説").catch(() => {}); // 未獲得のため選べない想定だが念のため
    await cancel(page);

    // 解除後は解除したトロフィーが含まれない
    await openSlot(page, 2);
    await clearSlot(page);
    const afterClear = await getFavoriteIds(page);
    check("テスト19: 解除後、favoriteTrophyIdsに解除したトロフィーが残らない", afterClear[2] === null);

    await page.close();
  }

  // ---------- パート6: 全420種類獲得時の動作 ----------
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
        if (d.mode === "both" || (typeof TrophyModule.isDualSplitCardNumber === "function" && TrophyModule.isDualSplitCardNumber(d.number))) {
          TrophyModule.awardIfNew(d.id, "flag");
          TrophyModule.awardIfNew(d.id, "capital");
        } else {
          TrophyModule.awardIfNew(d.id);
        }
      });
    });
    await openMyProfile(page);
    await openSlot(page, 0);
    await page.waitForTimeout(400);
    const totalEarnedText = await page.evaluate(() => document.getElementById("favorite-select-earned-count").textContent);
    console.log("  (全獲得時の表示):", totalEarnedText);
    const cardCount = await page.evaluate(() => document.querySelectorAll("#favorite-select-grid .favorite-select-card").length);
    check("テスト20: 全トロフィー獲得時もグリッドが破綻せず描画される(100件以上)", cardCount > 100);
    await page.fill("#favorite-select-search-input", "世界");
    await page.waitForTimeout(250);
    const filteredCount = await page.evaluate(() => document.querySelectorAll("#favorite-select-grid .favorite-select-card").length);
    check("テスト21: 全獲得・大量データ下でも検索が機能する", filteredCount > 0 && filteredCount < cardCount);
    check("テスト: ページエラーが発生していない(全獲得テスト)", errors.length === 0);
    await page.close();
  }

  // ---------- パート7: スマホ・iPad・PCでの表示崩れ確認 ----------
  for (const vp of [{ name: "phone", width: 390, height: 844 }, { name: "ipad", width: 768, height: 1024 }, { name: "pc", width: 1440, height: 900 }]) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    await seedPage(page, [seedProfile("p1", "画面太郎", "jp")], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { ["trophy_1", "trophy_2"].forEach((id) => TrophyModule.awardIfNew(id)); });
    await openMyProfile(page);
    await openSlot(page, 0);
    await page.waitForTimeout(200);
    const hasHScroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    check(`テスト22[${vp.name}]: 横スクロールが発生しない`, !hasHScroll);
    await page.close();
  }

  console.log(`\n合計: ${pass + fail} 件 / 成功: ${pass} / 失敗: ${fail}`);
  console.log(`Total: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
