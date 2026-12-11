// ==========================================================
// ネームフレーム第3弾(No.158・183・187・188・192・193・194・195・196・197)の統合テスト
// 実行方法: node tests/playwright_nameframes_batch3.test.js
// 2026-12テスト基盤改善: 元はplaywright_nameframes.test.js(全65テスト
// セクション・2600行超の単一ファイル)の一部だったが、100種類到達を
// 見据えたファイル分割(各ラウンドごとに1ファイル)の一環でこのファイルに
// 切り出した。テスト内容・アサーションは一切変更していない(共通ヘルパーの
// 抽出に伴う参照方法の変更のみ)。範囲: 第3弾(テスト19〜25)
// ==========================================================
const path = require("path");
const { chromium } = require("playwright");
const {
  ROOT, check, getSummary, waitForHomeReady, newPageWithProfiles, baseProfile,
  awardTrophyForTest, startServer,
} = require("./helpers/nameframes_test_helpers");
const fs = require("fs");

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // 第3弾(今回、No.158・183・187・188・192・193・194・195・196・197)の
  // 統合テスト。No.158・195・196・197は隠しトロフィーに対応する初めての
  // フレームのため、未解放時のマスク表示を重点的に確認する
  // ========================================================
  const BATCH3_TABLE = [
    { frameId: "frame_158", trophyId: "trophy_158", name: "世界の叡智", hidden: true },
    { frameId: "frame_183", trophyId: "trophy_183", name: "秘境コレクター", hidden: false },
    { frameId: "frame_187", trophyId: "trophy_187", name: "不死鳥の逆転劇", hidden: false },
    { frameId: "frame_188", trophyId: "trophy_188", name: "ラスト1秒の奇跡", hidden: false },
    { frameId: "frame_192", trophyId: "trophy_192", name: "PROの王", hidden: false },
    { frameId: "frame_193", trophyId: "trophy_193", name: "奇跡の16連撃", hidden: false },
    { frameId: "frame_194", trophyId: "trophy_194", name: "新世界の神", hidden: false },
    { frameId: "frame_195", trophyId: "trophy_195", name: "運命の数字", hidden: true },
    { frameId: "frame_196", trophyId: "trophy_196", name: "神のいたずら", hidden: true },
    { frameId: "frame_197", trophyId: "trophy_197", name: "悪魔の契約", hidden: true },
  ];

  // ========================================================
  // テスト19: 第3弾10種類の定義整合性(frameId・trophyId・表示名・画像パス)、
  // 既存20種類との重複が無いこと
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate(() => NameFrameModule.getAllDefinitions());
    let allOk15 = true;
    for (const t of BATCH3_TABLE) {
      const def = defs.find((d) => d.frameId === t.frameId);
      const ok = !!def && def.trophyId === t.trophyId && def.displayName === t.name &&
        def.image === `assets/nameframes/${t.frameId.replace("frame_", "name_frame_")}.webp`;
      if (!ok) { allOk15 = false; console.log("テスト19 NG:", t.frameId, JSON.stringify(def)); }
    }
    const frameIds = defs.map((d) => d.frameId);
    const noDup = new Set(frameIds).size === frameIds.length;
    check("テスト19: 第3弾10種類の定義(frameId/trophyId/表示名/画像パス)が正しく、重複が無い", allOk15 && noDup);
    await page.close();
  }

  // ========================================================
  // テスト20: 第3弾10種類すべての画像仕様(720×216・透過WebP)
  // ========================================================
  {
    const sharp = require("sharp");
    let allOk16 = true;
    for (const t of BATCH3_TABLE) {
      const imgPath = path.join(ROOT, "assets/nameframes", `${t.frameId.replace("frame_", "name_frame_")}.webp`);
      const meta = await sharp(imgPath).metadata();
      const stats = await sharp(imgPath).stats();
      const hasRealAlpha = stats.isOpaque === false;
      const ok = meta.width === 720 && meta.height === 216 && meta.format === "webp" && meta.hasAlpha === true && hasRealAlpha;
      if (!ok) { allOk16 = false; console.log("テスト20 NG:", t.frameId, JSON.stringify({ w: meta.width, h: meta.height, hasAlpha: meta.hasAlpha, isOpaque: stats.isOpaque })); }
    }
    check("テスト20: 第3弾10種類すべてが720×216の透過WebP(実際にアルファチャンネルで透過している)", allOk16);
  }

  // ========================================================
  // テスト21: 通常トロフィー獲得でのフレーム即時解放(No.183・187・188・
  // 192・193・194)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    let allOk17 = true;
    for (const t of BATCH3_TABLE.filter((x) => !x.hidden)) {
      const before = await page.evaluate((id) => NameFrameModule.isUnlocked(id), t.frameId);
      await awardTrophyForTest(page, t.trophyId);
      const after = await page.evaluate((id) => NameFrameModule.isUnlocked(id), t.frameId);
      if (before !== false || after !== true) { allOk17 = false; console.log("テスト21 NG:", t.frameId, { before, after }); }
    }
    check("テスト21: 通常型トロフィー6種類(No.183/187/188/192/193/194)はいずれも未獲得時ロック、獲得で即座に解放される", allOk17);
    await page.close();
  }

  // ========================================================
  // テスト22: 隠しトロフィー(No.158・195・196・197)に対応するフレームの
  // マスク表示。未解放中は選択画面で「？？？？？？」表記となり正式名称・
  // 獲得条件が伏せられ、獲得後は正式名称・条件が表示される
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => NameFrameModule.openSelectScreen());
    await page.waitForSelector("#screen-nameframe-select.active", { timeout: 5000 });

    let allOkMasked = true;
    for (const t of BATCH3_TABLE.filter((x) => x.hidden)) {
      const info = await page.evaluate((fid) => {
        const cards = Array.from(document.querySelectorAll("#nameframe-select-list .nameframe-option"));
        const idx = NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === fid);
        const card = cards[idx + 1]; // +1 because index 0 is the standard-frame option
        if (!card) return null;
        return { name: card.querySelector(".nameframe-option-name").textContent, hasCondition: !!card.querySelector(".nameframe-option-condition") && card.querySelector(".nameframe-option-condition").textContent.length > 0 };
      }, t.frameId);
      if (!info || info.name !== "？？？？？？" || info.hasCondition) { allOkMasked = false; console.log("テスト22 NG(未解放時マスク):", t.frameId, JSON.stringify(info)); }
    }
    check("テスト22: 隠しトロフィー対応の4種類(No.158/195/196/197)は未解放中「？？？？？？」表記で正式名称・獲得条件が伏せられる", allOkMasked);

    let allOkRevealed = true;
    for (const t of BATCH3_TABLE.filter((x) => x.hidden)) {
      await awardTrophyForTest(page, t.trophyId);
    }
    await page.evaluate(() => NameFrameModule.renderSelectScreen());
    for (const t of BATCH3_TABLE.filter((x) => x.hidden)) {
      const info = await page.evaluate((fid) => {
        const cards = Array.from(document.querySelectorAll("#nameframe-select-list .nameframe-option"));
        const idx = NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === fid);
        const card = cards[idx + 1];
        return card ? card.querySelector(".nameframe-option-name").textContent : null;
      }, t.frameId);
      if (info !== t.name) { allOkRevealed = false; console.log("テスト22 NG(獲得後表示):", t.frameId, info); }
    }
    check("テスト22: 獲得後は隠しトロフィー対応4種類の正式名称が正しく表示される(ネタバレ解除)", allOkRevealed);
    await page.close();
  }

  // ========================================================
  // テスト23: 実装時点で既に獲得済みのトロフィーは、再獲得なしで即座に
  // フレームが解放される(リロードや新規ページ読み込みでの確認)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_197");
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const unlocked = await page.evaluate(() => NameFrameModule.isUnlocked("frame_197"));
    check("テスト23: 既に獲得済みのトロフィー(今回はNo.197で代表確認)はページ再読み込み後も再獲得なしで解放済みのまま", unlocked === true);
    await page.close();
  }

  // ========================================================
  // テスト24: プロフィールごとの装備状態の分離・リロード後の復元・
  // 標準フレームへの切り替え・称号との独立性(第3弾フレームで再確認)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [
      baseProfile({ id: "p1", name: "プロファイルA" }),
      baseProfile({ id: "p2", name: "プロファイルB" }),
    ], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_192");
    await page.evaluate(() => {
      ProfileModule.changeProfileNameFrame("p1", "frame_192");
      const reg = JSON.parse(localStorage.getItem("wfq_v1_profiles"));
      reg.profiles.find((p) => p.id === "p1").titleTrophyId = "trophy_192";
      localStorage.setItem("wfq_v1_profiles", JSON.stringify(reg));
    });
    const p1State = await page.evaluate(() => {
      const active = ProfileModule.getActiveProfile();
      return { nameFrameId: active.nameFrameId };
    });
    check("テスト24: frame_192を装備できる(通常型トロフィー)", p1State.nameFrameId === "frame_192");

    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const afterReload = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト24: リロード後も装備状態(frame_192)が維持される", afterReload === "frame_192");

    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("p2"); }).catch(() => {}),
    ]);
    await waitForHomeReady(page);
    const p2Frame = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト24: 別プロフィール(p2)にはframe_192の装備状態が波及していない(常にnull)", p2Frame === null);
    const p2CanEquip = await page.evaluate(() => NameFrameModule.isUnlocked("frame_192"));
    check("テスト24: p2ではtrophy_192を獲得していないためframe_192は未解放のまま", p2CanEquip === false);

    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("p1"); }).catch(() => {}),
    ]);
    await waitForHomeReady(page);
    await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", null); });
    const backToStandard = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト24: 標準フレーム(null)へ戻せる", backToStandard === null);
    const titleStillSet = await page.evaluate(() => ProfileModule.getActiveProfile().titleTrophyId);
    check("テスト24: フレームを標準へ戻しても称号(titleTrophyId)は独立して維持される", titleStillSet === "trophy_192");

    await page.close();
  }

  // ========================================================
  // テスト25: ランキング画面(fitBoxToMaxWidth)・プロフィールシェア画像
  // (profileshare.js)・ゲーム結果シェア(gameshare.js)への反映は、既存の
  // 共通ロジック(NameFrameModule.getDefinition/isUnlocked/fitSingleLineFontPx
  // /fitBoxToMaxWidth)をそのまま使っており、第3弾フレーム専用の追加実装は
  // 行っていない。代表してNo.195(隠しトロフィー・非対称textAreaの例)で
  // 両方の計算が例外なく動作し、プロフィールシェア画像が正しく生成される
  // ことを確認する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_195");
    await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", "frame_195"); });

    const rankFit = await page.evaluate(() => NameFrameModule.fitBoxToMaxWidth("さくら花子", "frame_195", 300));
    check("テスト25: ランキング画面用のfitBoxToMaxWidthがNo.195でも例外なく有効な値を返す", rankFit && rankFit.fontPx > 0 && rankFit.boxWidth > 0 && Math.abs(rankFit.boxHeight / rankFit.boxWidth - 0.3) < 0.001);

    const shareOk = await page.evaluate(async () => {
      if (typeof ProfileShareModule === "undefined" || typeof ProfileShareModule.generateCanvas !== "function") return "no-module";
      try {
        const canvas = await ProfileShareModule.generateCanvas();
        return canvas && canvas.width === 1080 && canvas.height === 1350 ? "ok" : "bad-size";
      } catch (e) { return "error:" + e.message; }
    });
    check(`テスト25: frame_195装備中にプロフィールシェア画像(ProfileShareModule)が例外なく正しいサイズで生成される(結果: ${shareOk})`, shareOk === "ok");
    await page.close();
  }


  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
