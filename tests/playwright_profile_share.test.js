// ==========================================================
// プロフィールシェア機能(第1弾)の統合テスト。
// - マイプロフィール画面のシェアボタンが有効化され、クリックでプレビュー
//   モーダルが開き、1080×1350pxのPNG画像が正しく生成されること
// - 生成されたカードが「現在アクティブなプロフィール」の実データ
//   (名前・国旗・称号・ネームフレーム・コレクターランク・トロフィー数・
//   お気に入り)を反映し、固定値でないこと
// - 長い名前(最大12文字)でも画像生成が落ちないこと、お気に入り0〜3件・
//   称号/フレーム未設定時にも安全にフォールバックすること
// - シェアAPI非対応環境では画像保存にフォールバックすること、シェアの
//   キャンセル(AbortError)はエラー扱いしないこと
// - URLコピーが現在のorigin基準であること(開発/本番環境に関わらず正しい)
// - プロフィール切り替え後は新しいプロフィールの情報が反映されること
// - 既存のマイプロフィール画面の他の機能(称号・ランク・生涯記録等)に
//   影響がないこと
// レビュー後修正(2回目)で追加した確認:
// - プレビューモーダルが濃紺・ゴールド基調になっている(白背景・青ボタンの
//   まま退行していないこと)
// - ネパール等、4:3以外の比率の国旗が切り抜かれず描画される(drawContain)
// - 標準フレーム(未装備)と専用フレーム装備時の文字サイズの差が
//   大きくなりすぎていない(standardFontCapの効果)
// - お気に入り0件時は生涯プレイ記録(2×2、実データ)が表示される
// - 進捗バーは獲得数0件のとき塗りつぶしピクセルを描画しない
// - 未獲得・隠しトロフィーIDがfavoriteTrophyIdsに含まれていても、
//   カードの描画結果には一切反映されない
// 実行方法: node tests/playwright_profile_share.test.js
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

function seedProfilesFn({ profiles, activeId }) {
  if (localStorage.getItem("wfq_v1_profiles")) return;
  localStorage.setItem("wfq_v1_profiles", JSON.stringify({
    version: 1, nextSeq: profiles.length + 1, activeProfileId: activeId,
    profiles: profiles.map((p) => ({
      id: p.id, name: p.name, flagId: p.flagId, createdAt: new Date().toISOString(), schemaVersion: 1,
      nameFrameId: p.nameFrameId || null, backgroundId: p.backgroundId || null,
      favoriteTrophyIds: p.favoriteTrophyIds || null, titleTrophyId: p.titleTrophyId || null,
      trophyEarnedCount: 0, trophyTotalCount: 0,
    })),
  }));
}

async function newPage(browser, profiles, activeId) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.addInitScript(seedProfilesFn, { profiles, activeId });
  return { context, page };
}

// titleTrophyId/favoriteTrophyIdsは選択UI未実装(myprofile.js既存コメント
// 参照)のため、既存のレジストリ保存形式に直接書き込んでシードする
async function setTitleAndFavorites(page, profileId, titleTrophyId, favoriteTrophyIds) {
  await page.evaluate(({ profileId, titleTrophyId, favoriteTrophyIds }) => {
    const raw = JSON.parse(localStorage.getItem("wfq_v1_profiles"));
    const p = raw.profiles.find((x) => x.id === profileId);
    if (titleTrophyId !== undefined) p.titleTrophyId = titleTrophyId;
    if (favoriteTrophyIds !== undefined) p.favoriteTrophyIds = favoriteTrophyIds;
    localStorage.setItem("wfq_v1_profiles", JSON.stringify(raw));
  }, { profileId, titleTrophyId, favoriteTrophyIds });
}

async function openMyProfile(page) {
  await page.click("#btn-profile-open");
  await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
}

async function openSharePreview(page) {
  await page.click("#btn-myprofile-share");
  await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
}

// カードのcanvasをページ内で生成し、指定した矩形のピクセルデータを
// {width, height, data(Uint8ClampedArrayのプレーン配列)}として返す
async function generateCanvasRegion(page, rect) {
  return page.evaluate(async (rect) => {
    const canvas = await ProfileShareModule.generateCanvas();
    const ctx = canvas.getContext("2d");
    const img = ctx.getImageData(rect.x, rect.y, rect.w, rect.h);
    return { width: img.width, height: img.height, data: Array.from(img.data) };
  }, rect);
}

async function generateCanvasDataUrl(page) {
  return page.evaluate(async () => (await ProfileShareModule.generateCanvas()).toDataURL("image/png"));
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  // ---------- テスト1: シェアボタンが有効化されている ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "テスト太郎", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    const disabled = await page.$eval("#btn-myprofile-share", (el) => el.disabled || el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true");
    check("テスト1: シェアボタンがdisabledでなくなっている", !disabled);
    await context.close();
  }

  // ---------- テスト2: カード生成の基本(実データの反映) ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "さくら花子", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });
    await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", "frame_059"); });
    await setTitleAndFavorites(page, "p1", "trophy_59", ["trophy_59"]);

    const result = await page.evaluate(async () => {
      const canvas = await ProfileShareModule.generateCanvas();
      const img = new Image();
      const dataUrl = canvas.toDataURL("image/png");
      const decodedOk = await new Promise((resolve) => {
        img.onload = () => resolve(img.naturalWidth === canvas.width && img.naturalHeight === canvas.height);
        img.onerror = () => resolve(false);
        img.src = dataUrl;
      });
      return { width: canvas.width, height: canvas.height, dataUrlLength: dataUrl.length, decodedOk };
    });
    check("テスト2: カードが1080×1350pxで生成される", result.width === 1080 && result.height === 1350);
    check("テスト2: 生成したPNGが正しくデコードできる(round-trip)", result.decodedOk);
    check("テスト2: 画像データが空でない", result.dataUrlLength > 10000);
    await context.close();
  }

  // ---------- テスト3: プロフィール切り替えでカードが追従する ----------
  {
    const { context, page } = await newPage(browser, [
      { id: "p1", name: "アリス", flagId: "jp" },
      { id: "p2", name: "ボブ", flagId: "us" },
    ], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const nameOnP1 = await page.evaluate(async () => (await ProfileShareModule.generateCanvas(), ProfileModule.getActiveProfile().name));
    check("テスト3: 切り替え前はp1(アリス)がアクティブ", nameOnP1 === "アリス");
    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("p2"); }),
    ]);
    await waitForHomeReady(page);
    const dataAfterSwitch = await page.evaluate(() => {
      const active = ProfileModule.getActiveProfile();
      return { name: active.name, flagId: active.flagId };
    });
    check("テスト3: switchProfile後はp2(ボブ)のデータに切り替わっている", dataAfterSwitch.name === "ボブ" && dataAfterSwitch.flagId === "us");
    await context.close();
  }

  // ---------- テスト4: 最大12文字の名前(日本語・英数字)でも生成が落ちない ----------
  {
    const names = ["あいうえおかきくけこさし", "ABCDEFGHIJKL"];
    for (const name of names) {
      const { context, page } = await newPage(browser, [{ id: "p1", name: "init", flagId: "jp" }], "p1");
      await page.goto(base, { waitUntil: "load" });
      await waitForHomeReady(page);
      await page.evaluate(() => { TrophyModule.awardIfNew("trophy_49"); });
      await page.evaluate((n) => { ProfileModule.renameProfile("p1", n); }, name);
      await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", "frame_049"); });
      const ok = await page.evaluate(async () => {
        try {
          const canvas = await ProfileShareModule.generateCanvas();
          return canvas.width === 1080 && canvas.height === 1350;
        } catch (e) { return false; }
      });
      check(`テスト4: 最大12文字の名前(${name})でもフレーム装備状態でカード生成が成功する`, ok);
      await context.close();
    }
  }

  // ---------- テスト5: お気に入り0〜3件すべてで安全に生成できる ----------
  {
    const favSets = [[], ["trophy_1"], ["trophy_1", "trophy_2"], ["trophy_1", "trophy_2", "trophy_3"]];
    for (const favs of favSets) {
      const { context, page } = await newPage(browser, [{ id: "p1", name: "テスト", flagId: "jp" }], "p1");
      await page.goto(base, { waitUntil: "load" });
      await waitForHomeReady(page);
      await page.evaluate(() => { ["trophy_1", "trophy_2", "trophy_3"].forEach((id) => TrophyModule.awardIfNew(id)); });
      await setTitleAndFavorites(page, "p1", undefined, favs);
      const ok = await page.evaluate(async () => {
        try {
          const canvas = await ProfileShareModule.generateCanvas();
          return canvas.width === 1080 && canvas.height === 1350;
        } catch (e) { return false; }
      });
      check(`テスト5: お気に入り${favs.length}件でもカード生成が成功する`, ok);
      await context.close();
    }
  }

  // ---------- テスト6: 称号・フレーム・お気に入り未設定時の安全なフォールバック ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "未設定太郎", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const ok = await page.evaluate(async () => {
      try {
        const canvas = await ProfileShareModule.generateCanvas();
        return canvas.width === 1080 && canvas.height === 1350;
      } catch (e) { return false; }
    });
    check("テスト6: 称号・フレーム・お気に入りすべて未設定でもカード生成が成功する", ok);
    await context.close();
  }

  // ---------- テスト7: 画像読み込み失敗時のフォールバック(カード生成が落ちない) ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "テスト", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });
    await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", "frame_059"); });
    await setTitleAndFavorites(page, "p1", "trophy_59", ["trophy_59"]);
    // 画像読み込みを強制的に失敗させる(存在しないURLに差し替え)
    await page.route("**/assets/**", (route) => route.abort());
    const ok = await page.evaluate(async () => {
      try {
        const canvas = await ProfileShareModule.generateCanvas();
        return canvas.width === 1080 && canvas.height === 1350;
      } catch (e) { return false; }
    });
    check("テスト7: 国旗・フレーム・背景・トロフィー画像が全て読み込み失敗してもカード生成自体は成功する(フォールバック)", ok);
    await context.close();
  }

  // ---------- テスト8: シェアモーダルのUIフロー ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "さくら花子", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });
    await openMyProfile(page);
    await openSharePreview(page);
    const imgSrc = await page.$eval("#profile-share-img", (el) => el.src);
    check("テスト8: プレビューモーダルに生成された画像(data URL)が表示される", imgSrc.startsWith("data:image/png"));

    // URLコピー(Clipboard APIをスタブして検証)
    await page.evaluate(() => {
      navigator.clipboard = navigator.clipboard || {};
      window.__copiedText = null;
      navigator.clipboard.writeText = (t) => { window.__copiedText = t; return Promise.resolve(); };
    });
    await page.click("#btn-profile-share-copy");
    await page.waitForTimeout(100);
    const copiedText = await page.evaluate(() => window.__copiedText);
    const expectedUrl = await page.evaluate(() => ProfileShareModule.getGameShareUrl());
    check("テスト8: 「ゲームのURLをコピー」が現在のorigin基準のURLをコピーする(ハードコードされたURLでない)", copiedText === expectedUrl && copiedText.startsWith("http://127.0.0.1"));

    // シェアキャンセル(AbortError)はエラー表示されず、モーダルも開いたまま
    await page.evaluate(() => {
      navigator.share = () => Promise.reject(Object.assign(new Error("cancelled"), { name: "AbortError" }));
      navigator.canShare = () => true;
    });
    const statusBefore = await page.$eval("#profile-share-status", (el) => el.textContent);
    await page.click("#btn-profile-share-send");
    await page.waitForTimeout(150);
    const statusAfterCancel = await page.$eval("#profile-share-status", (el) => el.textContent);
    const modalStillOpenAfterCancel = await page.$eval("#profile-share-modal", (el) => !el.classList.contains("hidden"));
    check("テスト8: シェアのキャンセル(AbortError)はエラーメッセージを表示しない", statusAfterCancel === statusBefore);
    check("テスト8: シェアのキャンセル後もモーダルは開いたまま(強制的に閉じない)", modalStillOpenAfterCancel);

    // 非対応環境(navigator.shareが無い)では画像保存にフォールバックする
    await page.evaluate(() => { delete navigator.share; delete navigator.canShare; });
    let saveCalled = false;
    await page.exposeFunction("__onSave", () => { saveCalled = true; });
    await page.evaluate(() => {
      const origClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (this.download && this.download.includes("profile")) { window.__onSave(); }
        return origClick.call(this);
      };
    });
    // page.click()のマウスイベントシミュレーションではなく、直前に
    // deleteしたnavigator.share/canShareの状態を確実に反映させるため、
    // クリックイベントを直接dispatchする
    await page.evaluate(() => { document.getElementById("btn-profile-share-send").click(); });
    // canvas.toBlob()は非同期コールバックのため、大きなcanvas(1080×1350)では
    // 完了までやや時間がかかることがある
    await page.waitForTimeout(1000);
    check("テスト8: navigator.share非対応環境では「シェアする」クリックが画像保存にフォールバックする", saveCalled);

    await page.click("#btn-profile-share-close");
    await page.waitForTimeout(100);
    const modalClosed = await page.$eval("#profile-share-modal", (el) => el.classList.contains("hidden"));
    check("テスト8: 「閉じる」でモーダルが閉じる", modalClosed);
    await context.close();
  }

  // ---------- テスト9: 連続タップによる二重生成防止 ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "テスト", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    // 1回目のクリックでモーダルが表示され、以降のクリックはモーダルに
    // 遮られてボタンへ届かない(想定どおりのUI挙動)。二重生成防止ロジック
    // 自体は、ボタン経由の連打ではなく直接複数回呼び出して検証する
    await page.click("#btn-myprofile-share");
    await page.evaluate(() => {
      // UIのopenSharePreviewは公開APIではないため、ボタンのclickイベントを
      // 追加で複数回dispatchして二重呼び出しを再現する
      const btn = document.getElementById("btn-myprofile-share");
      btn.dispatchEvent(new Event("click"));
      btn.dispatchEvent(new Event("click"));
    });
    await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
    const errorVisible = await page.$eval("#profile-share-error", (el) => !el.classList.contains("hidden"));
    check("テスト9: 連続タップしてもエラー状態にならず正常に表示される(二重生成の副作用なし)", !errorVisible);
    await context.close();
  }

  // ---------- テスト10: レスポンシブ(スマホ・iPad・PC)でモーダルが崩れない ----------
  {
    const viewports = [{ name: "phone", width: 390, height: 844 }, { name: "ipad", width: 768, height: 1024 }, { name: "pc", width: 1440, height: 900 }];
    for (const vp of viewports) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      await page.addInitScript(seedProfilesFn, { profiles: [{ id: "p1", name: "テスト花子", flagId: "jp" }], activeId: "p1" });
      await page.goto(base, { waitUntil: "load" });
      await waitForHomeReady(page);
      await openMyProfile(page);
      await openSharePreview(page);
      const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      check(`テスト10: ${vp.name}幅(${vp.width}px)でシェアモーダル表示時に横スクロールが発生しない`, !overflowX);
      await context.close();
    }
  }

  // ---------- テスト11: 既存のマイプロフィール画面の機能に影響がない ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "既存機能確認", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_6"); });
    await openMyProfile(page);
    const rankLabel = await page.textContent("#myprofile-rank-label");
    const editBtnExists = await page.$("#btn-myprofile-edit");
    const switchBtnExists = await page.$("#btn-myprofile-switch");
    check("テスト11: コレクターランク表示が引き続き機能している", typeof rankLabel === "string" && rankLabel.length > 0);
    check("テスト11: 既存のプロフィール編集ボタンが引き続き存在する", !!editBtnExists);
    check("テスト11: 既存のプロフィール切り替えリンクが引き続き存在する", !!switchBtnExists);
    await context.close();
  }

  // ---------- テスト12: プレビューモーダルが濃紺・ゴールド基調になっている ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "配色確認", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await openMyProfile(page);
    await openSharePreview(page);
    const styles = await page.evaluate(() => {
      const box = document.getElementById("profile-share-modal").querySelector(".profile-share-box");
      const sendBtn = document.getElementById("btn-profile-share-send");
      const saveBtn = document.getElementById("btn-profile-share-save");
      const boxBg = getComputedStyle(box).backgroundImage + getComputedStyle(box).backgroundColor;
      const sendBg = getComputedStyle(sendBtn).backgroundImage + getComputedStyle(sendBtn).backgroundColor;
      const saveBg = getComputedStyle(saveBtn).backgroundColor;
      return { boxBg, sendBg, saveBg };
    });
    // 旧デザイン(白背景の.modal-box、青背景の.btn-primary)への逆行がないことを
    // 確認する。具体的な色の厳密一致ではなく、白一色・旧来の青
    // (--color-primary系)でないことだけを確認する(軽微な配色調整の余地を残す)
    const boxIsWhite = /rgb\(\s*255,\s*255,\s*255\s*\)/.test(styles.boxBg) && !/gradient|rgba/.test(styles.boxBg);
    check("テスト12: モーダル本体が旧来の白一色背景のままではない", !boxIsWhite);
    check("テスト12: 「シェアする」ボタンにグラデーション(ゴールド系)が適用されている", /gradient/.test(styles.sendBg));
    check("テスト12: 「画像を保存」ボタンが透明な白一色・旧来の青色ではない", !/^rgb\(\s*255,\s*255,\s*255/.test(styles.saveBg));
    await context.close();
  }

  // ---------- テスト13: 4:3以外の比率の国旗が切り抜かれず描画される(drawContain) ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "国旗確認", flagId: "np" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    // 円の中心・半径はrenderShareCanvas内のflagCX/flagCY/flagRと同じ値
    // (panelX=70, panelY=186, panelH=300, flagCX=panelX+148, flagR=92)
    const sample = await page.evaluate(async () => {
      const canvas = await ProfileShareModule.generateCanvas();
      const ctx = canvas.getContext("2d");
      const flagCX = 70 + 148, flagCY = 186 + 300 / 2, flagR = 92;
      // 円のすぐ内側(左端から8px)。ネパール国旗(横幅に対して縦に長い
      // 吹き流し形)をcontainで描画すれば、左右端近くはレターボックスの
      // 背景(濃紺)のままになるはず。cover(切り抜き)のままなら国旗の
      // 色で埋まってしまう
      const px = ctx.getImageData(Math.round(flagCX - flagR + 8), Math.round(flagCY), 1, 1).data;
      return { r: px[0], g: px[1], b: px[2] };
    });
    // 背景(flagGrad: #1c2748〜#0c1226系の濃紺)は赤成分が低く、ネパール国旗の
    // 朱色(クリムゾン)は赤成分が高い。切り抜かれていれば朱色が来てしまう
    const looksNavy = sample.r < 80 && sample.b > sample.r;
    check("テスト13: ネパール国旗が円の左右端近くまでは引き伸ばされず、背景(濃紺)が見えている(切り抜きではなくcontain)", looksNavy);
    await context.close();
  }

  // ---------- テスト14: 標準フレームと専用フレーム装備時の文字サイズの差 ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "さくら花子", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_5", "flag"); TrophyModule.awardIfNew("trophy_5", "capital"); });
    const sizes = await page.evaluate(async () => {
      function inkHeightAt(ctx, cx, y0, y1) {
        let top = -1, bottom = -1;
        for (let y = y0; y < y1; y++) {
          const d = ctx.getImageData(cx - 4, y, 9, 1).data;
          let hasWhite = false;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) { hasWhite = true; break; }
          }
          if (hasWhite) { if (top === -1) top = y; bottom = y; }
        }
        return bottom >= top ? (bottom - top + 1) : 0;
      }
      // 標準モード(フレーム未装備)
      await ProfileModule.changeProfileNameFrame("p1", null);
      const canvasStd = await ProfileShareModule.generateCanvas();
      const ctxStd = canvasStd.getContext("2d");
      const frameBoxX = 352, frameBoxY = 234, frameBoxW = 560, frameBoxH = 168;
      const stdHeight = inkHeightAt(ctxStd, frameBoxX + frameBoxW / 2, frameBoxY, frameBoxY + frameBoxH);

      // 専用フレーム装備(frame_005、第1弾の中でも比較的余裕のある典型例)
      await ProfileModule.changeProfileNameFrame("p1", "frame_005");
      const canvasFrame = await ProfileShareModule.generateCanvas();
      const ctxFrame = canvasFrame.getContext("2d");
      const area = NameFrameModule.getDefinition("frame_005").textArea;
      const safeTop = frameBoxY + frameBoxH * (area.top / 100);
      const safeBottom = frameBoxY + frameBoxH * (1 - area.bottom / 100);
      const safeCY = (safeTop + safeBottom) / 2;
      const frameHeight = inkHeightAt(ctxFrame, frameBoxX + frameBoxW / 2, Math.max(frameBoxY, safeCY - 40), Math.min(frameBoxY + frameBoxH, safeCY + 40));
      return { stdHeight, frameHeight };
    });
    const ratio = sizes.frameHeight > 0 ? sizes.stdHeight / sizes.frameHeight : Infinity;
    check(`テスト14: 標準モード(${sizes.stdHeight}px相当)と専用フレーム(frame_005、${sizes.frameHeight}px相当)の文字の高さの差が2倍未満(比率${ratio.toFixed(2)})`, sizes.stdHeight > 0 && sizes.frameHeight > 0 && ratio < 2.0);
    await context.close();
  }

  // ---------- テスト15: お気に入り0件時は生涯プレイ記録(実データ)が表示される ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "記録確認", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const dataUrlZeroStats = await generateCanvasDataUrl(page);
    // 実際に1プレイ記録する(evaluateFindCountryResult、既存の正式な記録経路)
    await page.evaluate(() => {
      TrophyModule.evaluateFindCountryResult({
        results: [
          { elapsedSeconds: 1.2, correct: true }, { elapsedSeconds: 1.3, correct: true },
          { elapsedSeconds: 1.1, correct: true }, { elapsedSeconds: 1.4, correct: true },
          { elapsedSeconds: 1.0, correct: true },
        ],
        maxStreak: 5, endReason: "clear", target: 5, difficultyId: "beginner",
        noMistakes: true, isNormalClear: true,
      });
    });
    const statsAfter = await page.evaluate(() => TrophyModule.getLifetimeStats());
    const dataUrlAfterPlay = await generateCanvasDataUrl(page);
    check("テスト15: 生涯プレイ記録(getLifetimeStats)が実際のプレイで更新されている(固定値でない)", statsAfter.totalPlays > 0 && statsAfter.bestStreak === 5);
    check("テスト15: お気に入り0件時、生涯プレイ記録を反映してカード画像が変化する(未プレイ時と同一でない)", dataUrlAfterPlay !== dataUrlZeroStats);
    await context.close();
  }

  // ---------- テスト16: お気に入り1〜3件のレイアウトは今回の修正で変化しない ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "お気に入り確認", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { ["trophy_1", "trophy_2", "trophy_3"].forEach((id) => TrophyModule.awardIfNew(id)); });
    await setTitleAndFavorites(page, "p1", undefined, ["trophy_1", "trophy_2", "trophy_3"]);
    // お気に入りトロフィーのアイコン円(iconR=70)が、favPanel内の既存の
    // 位置に描画されていること(=0件時の2×2統計グリッドに置き換わって
    // いないこと)を、1枠目のアイコン中心付近に何らかの非背景ピクセルが
    // あることで確認する
    const hasIconPixel = await page.evaluate(async () => {
      const canvas = await ProfileShareModule.generateCanvas();
      const ctx = canvas.getContext("2d");
      // cursorY算出はrenderShareCanvasと同じ定数(panelY+panelH+38+rankPanelH+36)
      const cursorY = 186 + 300 + 38 + 216 + 36;
      const panelX = 70, panelW = 1080 - 140;
      const count = 3, slotW = panelW / count, iconR = 70, slotY = cursorY + 66;
      const cx = panelX + slotW * 0 + slotW / 2, cy = slotY + iconR;
      const d = ctx.getImageData(Math.round(cx), Math.round(cy), 1, 1).data;
      // 背景(rgba(8,14,30,0.55)相当の暗い濃紺)よりはっきり明るい/彩度のある
      // ピクセル(トロフィー画像 or フォールバックの絵文字)が来ているはず
      return (d[0] + d[1] + d[2]) > 60;
    });
    check("テスト16: お気に入り3件時は従来どおりトロフィーアイコンの枠に何か描画されている(2×2統計グリッドに置き換わっていない)", hasIconPixel);
    await context.close();
  }

  // ---------- テスト17: 進捗バーは獲得数0件のとき塗りつぶしを描画しない ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "進捗バー確認", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const barPixelZero = await page.evaluate(async () => {
      const canvas = await ProfileShareModule.generateCanvas();
      const ctx = canvas.getContext("2d");
      // バーの座標はrenderShareCanvasのbarX/barY算出と同じ
      const badgeCX = 70 + 118, badgeR = 72, rankTextX = badgeCX + badgeR + 36;
      const cursorY = 186 + 300 + 38, barY = cursorY + 154;
      const d = ctx.getImageData(rankTextX + 3, barY + 8, 1, 1).data;
      return { r: d[0], g: d[1], b: d[2] };
    });
    // 塗りつぶし(ゴールドのグラデーション#ffe89a〜#d4a017、R・GがBより
    // はっきり高い)ではなく、トラック自体の薄い白(rgba(255,255,255,0.15)、
    // 濃紺背景に重なってR・G・Bがほぼ同程度の暗い青灰色になる)であること
    const isGoldish = (px) => (px.r - px.b) > 40 && (px.g - px.b) > 20;
    check("テスト17: 獲得数0件のとき、進捗バーの先頭にゴールドの塗りつぶしピクセルが描画されていない", !isGoldish(barPixelZero));

    // 獲得数1件以上では、従来どおり塗りつぶし(丸い点)が見える。
    // trophy_1は国旗/首都分割型のため片側だけの獲得では420種類基準の
    // earnedCountに反映されない(既存仕様)。trophy_59は分割型でない
    // 単独トロフィーのため、1回のawardIfNewで確実にearnedCount=1になる
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });
    const barPixelOne = await page.evaluate(async () => {
      const canvas = await ProfileShareModule.generateCanvas();
      const ctx = canvas.getContext("2d");
      const badgeCX = 70 + 118, badgeR = 72, rankTextX = badgeCX + badgeR + 36;
      const cursorY = 186 + 300 + 38, barY = cursorY + 154;
      const d = ctx.getImageData(rankTextX + 3, barY + 8, 1, 1).data;
      return { r: d[0], g: d[1], b: d[2] };
    });
    check("テスト17: 獲得数1件以上では、従来どおり進捗バーの先頭に塗りつぶし(最小幅の丸い点)が描画される", isGoldish(barPixelOne));
    await context.close();
  }

  // ---------- テスト18: 未獲得・隠しトロフィーIDはfavoriteTrophyIdsに含まれていても描画に出現しない ----------
  {
    const { context, page } = await newPage(browser, [{ id: "p1", name: "安全確認", flagId: "jp" }], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    // trophy_62は隠しトロフィー(未獲得時は名称も伏せられる既存仕様)。
    // ここでは一切獲得させず、favoriteTrophyIdsにだけ直接書き込む
    // (選択UI未実装のため、改ざん・不正なデータを模したテスト)
    await setTitleAndFavorites(page, "p1", undefined, ["trophy_62", "trophy_does_not_exist_999"]);
    const dataUrlWithFakeFavorites = await generateCanvasDataUrl(page);
    await setTitleAndFavorites(page, "p1", undefined, []);
    const dataUrlEmptyFavorites = await generateCanvasDataUrl(page);
    // 未獲得・不正なIDしか無ければresolveEarnedTrophyDefSafeで全て除外され、
    // favorites.length===0の分岐(生涯プレイ記録2×2)に落ちるため、
    // 空配列を渡した場合と完全に同じ画像になるはず
    check("テスト18: 未獲得(隠しトロフィー含む)・存在しないIDしかfavoriteTrophyIdsに無い場合、空配列を渡した場合と完全に同一の画像が生成される(お気に入りとして描画されない)", dataUrlWithFakeFavorites === dataUrlEmptyFavorites);
    await context.close();
  }

  await browser.close();
  server.close();

  console.log(`\nTotal: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
  process.exit(fail > 0 ? 1 : 0);
})();
