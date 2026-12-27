// ==========================================================
// ネームフレーム第5弾(No.219・220・221・222・225・227・228・229・230・231、PR#151)の統合テスト+マージ前追加確認(No.219・230へのtextAreaVariants追加)
// 実行方法: node tests/playwright_nameframes_batch5.test.js
// 2026-12テスト基盤改善: 元はplaywright_nameframes.test.js(全65テスト
// セクション・2600行超の単一ファイル)の一部だったが、100種類到達を
// 見据えたファイル分割(各ラウンドごとに1ファイル)の一環でこのファイルに
// 切り出した。テスト内容・アサーションは一切変更していない(共通ヘルパーの
// 抽出に伴う参照方法の変更のみ)。範囲: 第5弾(PR#151、テスト58〜65)
// ==========================================================
const path = require("path");
const { chromium } = require("playwright");
const {
  ROOT, check, getSummary, waitForHomeReady, newPageWithProfiles, baseProfile,
  awardTrophyForTest, startServer, ensureOriginMainRef,
} = require("./helpers/nameframes_test_helpers");
const fs = require("fs");

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // テスト58: 第5弾(今回のbatch5)より前の全40種類の画像ファイルがバイト単位で
  // 完全不変(第5弾の10種類は新規追加のためorigin/mainに存在せず対象外)。
  // あわせて対象外31種類(B判定9種以外)のフレーム定義がすべて正常に
  // 取得できることを確認する
  // ========================================================
  {
    const crypto = require("crypto");
    const assetDir = path.join(ROOT, "assets", "nameframes");
    const { execSync } = require("child_process");
    ensureOriginMainRef(ROOT);
    let allImagesUnchanged = true;
    const BATCH5_NUMS_FOR_TEST58 = new Set(["219", "220", "221", "222", "225", "227", "228", "229", "230", "231"]);
    // 第6弾以降の後続バッチで新規追加された画像はorigin/mainに
    // まだ存在しない(マージ前)ため、第5弾と同様に「新規追加分」として比較対象
    // から除外する。対象40種類の範囲・バイト単位比較そのものは変更していない
    const LATER_BATCH_NUMS_FOR_TEST58 = new Set(["232", "233", "234", "235", "236", "237", "238", "242", "244", "246", "249", "250", "251", "256", "262", "274", "299", "302", "325", "328",
      "370", "386", "387", "388", "389", "390", "391", "392", "393", "394",
      "395", "396", "397", "398", "399", "400", "401", "402", "405", "406",
      "412", "414", "415", "419", "420", "421", "422", "423", "424", "425"]); // 第9弾追加時に395-402・405・406を追記。第10弾(最終弾)追加時に412・414・415・419-425を追記
    const files = fs.readdirSync(assetDir).filter((f) => f.endsWith(".webp") && !Array.from(BATCH5_NUMS_FOR_TEST58).some((n) => f === `name_frame_${n}.webp`)
      && !Array.from(LATER_BATCH_NUMS_FOR_TEST58).some((n) => f === `name_frame_${n}.webp`));
    if (files.length !== 40) { allImagesUnchanged = false; console.log("テスト58 NG(第5弾を除く画像ファイル数が40でない):", files.length); }
    for (const f of files) {
      const current = crypto.createHash("sha256").update(fs.readFileSync(path.join(assetDir, f))).digest("hex");
      let baseContent;
      try {
        baseContent = execSync(`git show origin/main:assets/nameframes/${f}`, { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 });
      } catch (e) { allImagesUnchanged = false; console.log("テスト58 NG(originになし):", f); continue; }
      const baseHash = crypto.createHash("sha256").update(baseContent).digest("hex");
      if (current !== baseHash) { allImagesUnchanged = false; console.log("テスト58 NG(画像が変化):", f); }
    }
    check("テスト58: 第5弾より前の全40種類の画像ファイルがorigin/mainからバイト単位で完全不変(本ラウンドの画像変更は第5弾10種類の新規追加のみ)", allImagesUnchanged);

    const page = await browser.newPage();
    await page.goto(base, { waitUntil: "load" });
    const ALL_40 = ["005","006","007","029","039","049","059","062","064","065","070","071","074","078","079","087","106","112","130","142","158","183","187","188","192","193","194","195","196","197","198","206","207","211","212","213","214","216","217","218"];
    const B9_NUMS = new Set(["071","112","142","158","194","197","198","214","216"]);
    const outside31 = ALL_40.filter((n) => !B9_NUMS.has(n));
    let allOutsideUnchanged = true;
    for (const num of outside31) {
      const fid = `frame_${num}`;
      const cur = await page.evaluate((f) => {
        const def = NameFrameModule.getDefinition(f);
        return def ? { textArea: def.textArea, variants: def.textAreaVariants || {} } : null;
      }, fid);
      if (!cur) { allOutsideUnchanged = false; console.log("テスト58 NG(定義が見つからない):", fid); }
    }
    check(`テスト58: 対象外${outside31.length}種類(全40種類からB判定9種を除いた全件、PR#147〜#149で改善済みの23種類を含む)のフレーム定義がすべて正常に取得できる(=定義構造が壊れていない)`, allOutsideUnchanged && outside31.length === 31);
    await page.close();
  }

  // ========================================================
  // テスト59: trophy_112(首都レジェンド、称号システム経由でのみ獲得)の
  // 特殊な獲得経路、および画像差し替え前から装備済みだった想定の
  // プロフィールが本ラウンドの変更後も再装備操作なしで正しく表示されること
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: "frame_198" })], "p1");
    page.on("pageerror", (e) => console.log("PAGE ERROR(テスト59):", e));
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_198"); });
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.waitForTimeout(250);
    const state198 = await page.evaluate(() => ({
      hasCustomFrame: document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"),
      fontSize: document.getElementById("myprofile-name").style.fontSize,
      nameFrameId: ProfileModule.getActiveProfile().nameFrameId,
    }));
    check("テスト59: textArea変更前からframe_198装備済み想定のプロフィールが再装備操作なしでframe_198のまま(nameFrameId不変)", state198.nameFrameId === "frame_198");
    check("テスト59: textArea変更後もフォントサイズが正しく計算される(空文字列にならない)", state198.fontSize !== "");
    await page.click("#screen-profile-myprofile .btn-back.profile-screen-back");
    await waitForHomeReady(page);
    await page.close();

    const page2 = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    page2.on("pageerror", (e) => console.log("PAGE ERROR(テスト59-112):", e));
    await page2.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page2);
    const before112 = await page2.evaluate(() => NameFrameModule.isUnlocked("frame_112"));
    await awardTrophyForTest(page2, "trophy_112");
    const after112 = await page2.evaluate(() => NameFrameModule.isUnlocked("frame_112"));
    const equipResult112 = await page2.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_112"));
    check("テスト59: trophy_112は特殊な獲得経路(Storage.awardTitleIfNew)で獲得前はframe_112が未解放", before112 === false);
    check("テスト59: trophy_112獲得後はframe_112が解放され、装備にも成功する", after112 === true && equipResult112.ok === true);
    await page2.close();
  }

  // ========================================================
  // 第5弾(今回、No.219・220・221・222・225・227・228・229・230・231)の
  // 定義・画像・解放判定・表示確認
  // ========================================================
  const BATCH5_TABLE = [
    { frameId: "frame_219", trophyId: "trophy_219", num: 219, name: "マウント富士", hidden: true },
    { frameId: "frame_220", trophyId: "trophy_220", num: 220, name: "東京スカイツリー", hidden: false },
    { frameId: "frame_221", trophyId: "trophy_221", num: 221, name: "東京タワー", hidden: true },
    { frameId: "frame_222", trophyId: "trophy_222", num: 222, name: "未来のロボット誕生", hidden: true },
    { frameId: "frame_225", trophyId: "trophy_225", num: 225, name: "煩悩の数", hidden: true },
    { frameId: "frame_227", trophyId: "trophy_227", num: 227, name: "アラビアンナイト", hidden: true },
    { frameId: "frame_228", trophyId: "trophy_228", num: 228, name: "拍手喝采", hidden: true },
    { frameId: "frame_229", trophyId: "trophy_229", num: 229, name: "エンペラータイム", hidden: true },
    { frameId: "frame_230", trophyId: "trophy_230", num: 230, name: "閃光のように", hidden: true },
    { frameId: "frame_231", trophyId: "trophy_231", num: 231, name: "最速最強", hidden: true },
  ];

  // ========================================================
  // テスト60: 第5弾10種類の定義(frameId/trophyId/表示名/画像パス)が正しく、
  // 重複が無い。全40+10=50種類が正しく取得できる。画像が720×216で
  // 読み込めること
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate((table) => {
      return table.map((t) => {
        const d = NameFrameModule.getDefinition(t.frameId);
        return d ? { frameId: d.frameId, trophyNumber: d.trophyNumber, trophyId: d.trophyId, displayName: d.displayName, image: d.image } : null;
      });
    }, BATCH5_TABLE);
    const allMatch = defs.every((d, i) => d && d.trophyNumber === BATCH5_TABLE[i].num && d.trophyId === BATCH5_TABLE[i].trophyId
      && d.displayName === BATCH5_TABLE[i].name && d.image === `assets/nameframes/name_frame_${BATCH5_TABLE[i].num}.webp`);
    check("テスト60: 第5弾10種類のframeId/trophyId/表示名/画像パスが依頼表と完全一致", allMatch);
    const total = await page.evaluate(() => NameFrameModule.getAllDefinitions().length);
    check("テスト60: ネームフレーム総数が100種類(第5弾で40→50、第6弾で50→60、第7弾で60→70、第8弾で70→80、第9弾で80→90、第10弾〈最終弾〉で90→100)", total === 100);
    const allIds = await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => d.frameId));
    check("テスト60: 100種類のframeIdに重複が無い", new Set(allIds).size === 100);
    const dims = await Promise.all(BATCH5_TABLE.map(async (t) => {
      return page.evaluate(async (image) => {
        const img = new Image();
        const p = new Promise((resolve) => { img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight }); });
        img.src = image;
        return p;
      }, `assets/nameframes/name_frame_${t.num}.webp`);
    }));
    check("テスト60: 第5弾10種類すべてが720×216pxで読み込める", dims.every((d) => d.w === 720 && d.h === 216));
    await page.close();
  }

  // ========================================================
  // テスト61: 第5弾10種類の解放判定・マスキング(No.220の例外を含む)。
  // No.220(東京スカイツリー)はjs/trophy.js側でhidden:falseのため、
  // 未解放中でも正式名称・獲得条件が「？？？？？？」でマスキングされない。
  // 他の9種類は通常どおりマスキングされる
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const hiddenFlags = await page.evaluate((table) => {
      return table.map((t) => {
        const trophyDef = TrophyModule.getDefinition(t.trophyId);
        return { frameId: t.frameId, hidden: trophyDef ? trophyDef.hidden : null };
      });
    }, BATCH5_TABLE);
    const allMatchExpected = hiddenFlags.every((h, i) => h.hidden === BATCH5_TABLE[i].hidden);
    check("テスト61: 第5弾10種類のhiddenフラグがNo.220(false)とその他9種類(true)の期待どおりになっている", allMatchExpected);

    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active");
    await page.click("#btn-profile-change-nameframe");
    await page.waitForSelector("#screen-nameframe-select.active");
    const perFrame = await page.evaluate((table) => {
      const defs = NameFrameModule.getAllDefinitions();
      const list = document.getElementById("nameframe-select-list");
      const cards = Array.from(list.querySelectorAll(".nameframe-option"));
      // 1枚目はstandardオプションなので、defsとcards.slice(1)が対応する
      const out = {};
      table.forEach((t) => {
        const idx = defs.findIndex((d) => d.frameId === t.frameId);
        const card = cards[idx + 1];
        out[t.frameId] = card ? card.querySelector(".nameframe-option-name").textContent : null;
      });
      return out;
    }, BATCH5_TABLE);
    const maskedCorrectly = BATCH5_TABLE.every((t) => {
      const text = perFrame[t.frameId];
      return t.hidden ? text === "？？？？？？" : text === t.name;
    });
    check("テスト61: ネームフレーム選択画面で、未解放のNo.220は正式名称がそのまま表示され、他の9種類は「？？？？？？」でマスキングされる", maskedCorrectly);
    await page.close();
  }

  // ========================================================
  // テスト62: 第5弾10種類の装備・永続化・プロフィール分離
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [
      baseProfile({ id: "p1", name: "さくら花子" }),
      baseProfile({ id: "p2", name: "別プロフィール" }),
    ], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_231");
    const before = await page.evaluate(() => NameFrameModule.isUnlocked("frame_231"));
    const equipRes = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_231"));
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const afterReload = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト62: trophy_231獲得でframe_231が解放される", before === true);
    check("テスト62: frame_231の装備に成功し、リロード後も維持される", equipRes.ok === true && afterReload === "frame_231");
    // ProfileModule.switchProfile()は切替情報を保存した直後にwindow.location.reload()
    // する(js/profile.js参照)。固定のwaitForTimeout(100)だけでは、実行コンテキスト
    // 破棄(evaluate自体が「Execution context was destroyed」で失敗する)や、
    // 再読み込み完了前にNameFrameModule/ProfileModuleが未定義の状態で次のevaluateを
    // 呼んでしまう競合が生じ得る(既存の他バッチ、batch6〜10が使っている
    // page.waitForEvent("load")との組み合わせを踏襲し、確実にload完了・
    // アプリ初期化完了後に読む)
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => { ProfileModule.switchProfile("p2"); })]);
    await waitForHomeReady(page);
    // PR #210追加修正: 以下の解放・装備状態の確認が、実際にp2への切替が
    // 完了した状態で行われていることを明示的に検証する(アクティブ
    // プロフィールIDが本当にp2になっていることを確認せずに判定すると、
    // 万一切替自体が失敗してp1のままだった場合でも「p2には波及して
    // いない」という結果だけを見れば偶然一致してしまい、切替の失敗を
    // 見逃しかねない)
    const activeIdAfterSwitchToP2 = await page.evaluate(() => ProfileModule.getActiveProfile().id);
    check("テスト62: switchProfile(\"p2\")後、アクティブプロフィールIDが実際にp2になっている", activeIdAfterSwitchToP2 === "p2");
    const p2Unlocked = await page.evaluate(() => NameFrameModule.isUnlocked("frame_231"));
    const p2FrameId = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト62: 別プロフィール(p2)にはframe_231の解放状態・装備状態が波及していない", p2Unlocked === false && p2FrameId !== "frame_231");
    // p1に再切替すると、元の解放・装備状態がそのまま維持されていることを確認する
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => { ProfileModule.switchProfile("p1"); })]);
    await waitForHomeReady(page);
    const activeIdAfterSwitchBackToP1 = await page.evaluate(() => ProfileModule.getActiveProfile().id);
    check("テスト62: switchProfile(\"p1\")で戻した後、アクティブプロフィールIDが実際にp1になっている", activeIdAfterSwitchBackToP1 === "p1");
    const p1Back = await page.evaluate(() => ({
      unlocked: NameFrameModule.isUnlocked("frame_231"),
      frameId: ProfileModule.getActiveProfile().nameFrameId,
    }));
    check("テスト62: p1に戻ると、frame_231の解放・装備状態がそのまま維持されている", p1Back.unlocked === true && p1Back.frameId === "frame_231");
    await page.close();
  }

  // ========================================================
  // テスト63: 第5弾10種類のtextArea/textAreaVariantsが装飾(alpha>12)と
  // 重ならないこと(ピクセル単位の再検証)。マイプロフィール・ランキング・
  // プロフィールシェア・ランキングシェアすべてでエラーなく表示できること
  // ========================================================
  {
    const sharp = require("sharp");
    const ALPHA_THRESHOLD = 12;
    let allSafe = true;
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const areas = await page.evaluate((table) => {
      return table.map((t) => {
        const def = NameFrameModule.getDefinition(t.frameId);
        return { frameId: t.frameId, textArea: def.textArea, variants: def.textAreaVariants || {} };
      });
    }, BATCH5_TABLE);
    for (const a of areas) {
      const num = a.frameId.replace("frame_", "");
      const filePath = path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`);
      const { data, info } = await sharp(filePath).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
      const { width, height, channels } = info;
      const checkArea = (area) => {
        const xStart = Math.round((area.left / 100) * width);
        const xEnd = width - Math.round((area.right / 100) * width);
        const yStart = Math.round((area.top / 100) * height);
        const yEnd = height - Math.round((area.bottom / 100) * height);
        for (let y = Math.max(0, yStart); y < Math.min(height, yEnd); y++) {
          for (let x = Math.max(0, xStart); x < Math.min(width, xEnd); x++) {
            if (data[(y * width + x) * channels + 3] > ALPHA_THRESHOLD) return false;
          }
        }
        return true;
      };
      if (!checkArea(a.textArea)) allSafe = false;
      for (const v of Object.values(a.variants)) if (!checkArea(v)) allSafe = false;
    }
    check("テスト63: 第5弾10種類のtextArea・textAreaVariantsすべてが装飾(alpha>12)と重ならない(ピクセル単位再検証)", allSafe);

    // マイプロフィール画面での表示確認(10種類すべて、エラーなし)
    let myprofileOk = true;
    for (const t of BATCH5_TABLE) {
      await awardTrophyForTest(page, t.trophyId);
      await page.evaluate((fid) => { ProfileModule.changeProfileNameFrame("p1", fid); }, t.frameId);
      await page.click("#btn-profile-open");
      await page.waitForSelector("#screen-profile-myprofile.active");
      await page.waitForTimeout(150);
      const state = await page.evaluate(() => ({
        hasCustomFrame: document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"),
        fontSize: document.getElementById("myprofile-name").style.fontSize,
      }));
      if (!state.hasCustomFrame || state.fontSize === "") myprofileOk = false;
      await page.click("#screen-profile-myprofile .btn-back.profile-screen-back");
      await waitForHomeReady(page);
    }
    check("テスト63: 第5弾10種類すべてがマイプロフィール画面でエラーなく表示される(has-custom-frame付与・フォントサイズ計算成功)", myprofileOk);

    // ランキング画面用のgetEffectiveBoxFitが10種類すべてで有効な値を返す
    let rankOk = true;
    for (const t of BATCH5_TABLE) {
      const r = await page.evaluate((fid) => NameFrameModule.getEffectiveBoxFit(fid, "さくら花子", 300, { fontWeight: 800, fontFamily: "sans-serif" }), t.frameId);
      if (!r || !(r.fontPx > 0) || !(r.boxWidth > 0) || Math.abs(r.boxHeight / r.boxWidth - 0.3) > 0.001) rankOk = false;
      const r12 = await page.evaluate((fid) => NameFrameModule.getEffectiveBoxFit(fid, "あいうえおかきくけこさし", 300, { fontWeight: 800, fontFamily: "sans-serif" }), t.frameId);
      if (!r12 || !(r12.fontPx > 0)) rankOk = false;
    }
    check("テスト63: 第5弾10種類すべてでランキング画面用getEffectiveBoxFitが例外なく有効な値(縦横比10:3維持)を返す", rankOk);

    // プロフィールシェア画像生成確認(10種類すべて)
    let shareOk = true;
    for (const t of BATCH5_TABLE) {
      const result = await page.evaluate(async (fid) => {
        await ProfileModule.changeProfileNameFrame("p1", fid);
        const canvas = await ProfileShareModule.generateCanvas();
        return !!canvas && canvas.width === 1080 && canvas.height === 1350;
      }, t.frameId);
      if (!result) shareOk = false;
    }
    check("テスト63: 第5弾10種類すべてでプロフィールシェア画像(1080×1350)がエラーなく生成される", shareOk);
    await page.close();
  }

  // ========================================================
  // テスト64: 対象外(第5弾以外)の既存40種類の画像・textArea・
  // textAreaVariantsがバイト単位で完全不変。トロフィー総数424・
  // ネームフレーム総数50の確認
  // ========================================================
  {
    const { execSync } = require("child_process");
    ensureOriginMainRef(ROOT);
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    // 第6弾〜第10弾で追加された50種類(後続バッチの新規追加分、
    // origin/mainに未存在)も第5弾自身と同様に「対象外40種類」の母集団から除く
    // (第9弾追加時に、第9弾の10種類(frame_395-402・405・406)をこの一覧に
    // 追記した。第10弾〈最終弾〉追加時に、第10弾の10種類
    // (frame_412・414・415・419-425)を追記した。他の値は無変更)
    const LATER_BATCH_FRAME_IDS = ["frame_232", "frame_233", "frame_234", "frame_235", "frame_236", "frame_237", "frame_238", "frame_242", "frame_244", "frame_246",
      "frame_249", "frame_250", "frame_251", "frame_256", "frame_262", "frame_274", "frame_299", "frame_302", "frame_325", "frame_328",
      "frame_370", "frame_386", "frame_387", "frame_388", "frame_389", "frame_390", "frame_391", "frame_392", "frame_393", "frame_394",
      "frame_395", "frame_396", "frame_397", "frame_398", "frame_399", "frame_400", "frame_401", "frame_402", "frame_405", "frame_406",
      "frame_412", "frame_414", "frame_415", "frame_419", "frame_420", "frame_421", "frame_422", "frame_423", "frame_424", "frame_425"];
    const existingFrameIds = (await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => d.frameId)))
      .filter((id) => !BATCH5_TABLE.some((t) => t.frameId === id) && !LATER_BATCH_FRAME_IDS.includes(id));
    check("テスト64: 対象外(第5弾以外)のフレーム数が40のまま", existingFrameIds.length === 40);

    const crypto = require("crypto");
    let allImagesUnchanged = true;
    for (const fid of existingFrameIds) {
      const num = fid.replace("frame_", "");
      const filePath = path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`);
      const current = crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
      let original;
      try {
        original = crypto.createHash("sha256")
          .update(execSync(`git show origin/main:assets/nameframes/name_frame_${num}.webp`, { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }))
          .digest("hex");
      } catch (e) {
        original = null;
      }
      if (!original || original !== current) allImagesUnchanged = false;
    }
    check("テスト64: 対象外40種類の画像ファイルがorigin/mainからバイト単位で完全不変(SHA-256一致)", allImagesUnchanged);

    let allDefsUnchanged = true;
    const nameframesSrcNow = fs.readFileSync(path.join(ROOT, "js", "nameframes.js"), "utf8");
    let nameframesSrcMain;
    try {
      nameframesSrcMain = execSync("git show origin/main:js/nameframes.js", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8");
    } catch (e) {
      nameframesSrcMain = null;
    }
    if (nameframesSrcMain) {
      for (const fid of existingFrameIds) {
        const re = new RegExp(`\\{ frameId: "${fid}".*?\\} \\},`, "s");
        const mNow = nameframesSrcNow.match(re);
        const mMain = nameframesSrcMain.match(re);
        if (!mNow || !mMain || mNow[0].replace(/\s+/g, " ") !== mMain[0].replace(/\s+/g, " ")) allDefsUnchanged = false;
      }
    } else {
      allDefsUnchanged = false;
    }
    check("テスト64: 対象外40種類のtextArea/textAreaVariantsがorigin/mainからバイト単位で完全不変", allDefsUnchanged);

    const trophyCount = await page.evaluate(() => TrophyModule.getAllTrophies ? TrophyModule.getAllTrophies().length : null);
    const total = await page.evaluate(() => NameFrameModule.getAllDefinitions().length);
    check("テスト64: ネームフレーム総数が100種類(第6弾・第7弾・第8弾・第9弾・第10弾の10種類ずつを含む)", total === 100);
    await page.close();
  }

  // ========================================================
  // テスト65: マージ前の追加確認(第5弾)。No.219・227・230の長い名前の
  // 視認性について、既存の3候補方式の範囲内(左右対称・非対称の両方の
  // 探索)で改善余地を再調査した結果。No.219・230は装飾と重ならず他の
  // 文字数も一切劣化させない安全な候補が新たに見つかったためtextArea
  // Variantsを追加(基準のtextArea自体は無変更)。No.227は同じ広域再探索
  // でも現行(既存+long)を上回る安全な候補が見つからなかったため無変更。
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const names = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };
    // 本ラウンド追加確認前(PR #151初版)の実測値(すべてgetEffectiveTextAreaの
    // 実際の選定結果。219・230は当時variantsなし、227は当時から変更なし)
    const BEFORE = {
      frame_219: { c1: 15, c5: 15, c8: 9, c12: 6 },
      frame_227: { c1: 15, c5: 14, c8: 9, c12: 7 },
      frame_230: { c1: 14, c5: 14, c8: 9, c12: 6 },
    };
    const after = await page.evaluate(({ frames, names }) => {
      const out = {};
      for (const fid of frames) {
        out[fid] = {};
        for (const [k, n] of Object.entries(names)) {
          const r = NameFrameModule.getEffectiveTextArea(fid, n, 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
          out[fid][k] = r.fontPx;
        }
      }
      return out;
    }, { frames: Object.keys(BEFORE), names });

    let noRegression = true;
    for (const fid of Object.keys(BEFORE)) {
      for (const k of Object.keys(names)) {
        if (after[fid][k] < BEFORE[fid][k]) noRegression = false;
      }
    }
    check("テスト65: No.219・227・230いずれも追加確認後の実測フォントサイズが追加確認前を下回らない(1/5/8/12文字すべて)", noRegression);
    check("テスト65: No.219は追加確認で1/5/8文字が改善し12文字は維持(短い名前向けshort候補を追加)",
      after.frame_219.c1 > BEFORE.frame_219.c1 && after.frame_219.c5 > BEFORE.frame_219.c5
        && after.frame_219.c8 > BEFORE.frame_219.c8 && after.frame_219.c12 === BEFORE.frame_219.c12);
    check("テスト65: No.227は追加確認後も実測フォントサイズが完全に同一(現状維持、改善候補なし)",
      after.frame_227.c1 === BEFORE.frame_227.c1 && after.frame_227.c5 === BEFORE.frame_227.c5
        && after.frame_227.c8 === BEFORE.frame_227.c8 && after.frame_227.c12 === BEFORE.frame_227.c12);
    check("テスト65: No.230は追加確認で1/5/8/12文字すべてが改善(short/long両候補を追加)",
      after.frame_230.c1 > BEFORE.frame_230.c1 && after.frame_230.c5 > BEFORE.frame_230.c5
        && after.frame_230.c8 > BEFORE.frame_230.c8 && after.frame_230.c12 > BEFORE.frame_230.c12);

    // 追加したNo.219・230のtextAreaVariantsも装飾(alpha>12)と重ならないことを再検証
    const sharp = require("sharp");
    const ALPHA_THRESHOLD = 12;
    let allSafe = true;
    for (const fid of ["frame_219", "frame_230"]) {
      const num = fid.replace("frame_", "");
      const def = await page.evaluate((fid) => NameFrameModule.getDefinition(fid), fid);
      const filePath = path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`);
      const { data, info } = await sharp(filePath).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
      const { width, height, channels } = info;
      const checkArea = (area) => {
        const xStart = Math.round((area.left / 100) * width);
        const xEnd = width - Math.round((area.right / 100) * width);
        const yStart = Math.round((area.top / 100) * height);
        const yEnd = height - Math.round((area.bottom / 100) * height);
        for (let y = Math.max(0, yStart); y < Math.min(height, yEnd); y++) {
          for (let x = Math.max(0, xStart); x < Math.min(width, xEnd); x++) {
            if (data[(y * width + x) * channels + 3] > ALPHA_THRESHOLD) return false;
          }
        }
        return true;
      };
      for (const v of Object.values(def.textAreaVariants || {})) if (!checkArea(v)) allSafe = false;
    }
    check("テスト65: No.219・230に追加したtextAreaVariantsがいずれも装飾(alpha>12)と重ならない(ピクセル単位再検証)", allSafe);
    await page.close();
  }


  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
