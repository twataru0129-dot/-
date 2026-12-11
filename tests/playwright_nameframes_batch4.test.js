// ==========================================================
// ネームフレーム第4弾(No.198・206・207・211・212・213・214・216・217・218)の統合テスト
// 実行方法: node tests/playwright_nameframes_batch4.test.js
// 2026-12テスト基盤改善: 元はplaywright_nameframes.test.js(全65テスト
// セクション・2600行超の単一ファイル)の一部だったが、100種類到達を
// 見据えたファイル分割(各ラウンドごとに1ファイル)の一環でこのファイルに
// 切り出した。テスト内容・アサーションは一切変更していない(共通ヘルパーの
// 抽出に伴う参照方法の変更のみ)。範囲: 第4弾(テスト26〜32)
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
  // 第4弾(今回、No.198・206・207・211・212・213・214・216・217・218)の
  // 統合テスト。10件すべてが隠しトロフィー(findcountry_hidden)に対応する
  // フレームのため、未解放時のマスク表示とネタバレ防止を重点的に確認する。
  // No.217のdisplayNameは依頼文の「NOT FOUND」ではなく、js/trophy.jsの
  // 正式名称「404 Not Found」を採用している
  // ========================================================
  const BATCH4_TABLE = [
    { frameId: "frame_198", trophyId: "trophy_198", name: "天使の祝福" },
    { frameId: "frame_206", trophyId: "trophy_206", name: "ニンニク入れますか？" },
    { frameId: "frame_207", trophyId: "trophy_207", name: "マラソンマン" },
    { frameId: "frame_211", trophyId: "trophy_211", name: "製作者の誕生日" },
    { frameId: "frame_212", trophyId: "trophy_212", name: "ハッピーニューイヤー" },
    { frameId: "frame_213", trophyId: "trophy_213", name: "良いお年を" },
    { frameId: "frame_214", trophyId: "trophy_214", name: "ファイナルヘブン" },
    { frameId: "frame_216", trophyId: "trophy_216", name: "E = mc²" },
    { frameId: "frame_217", trophyId: "trophy_217", name: "404 Not Found" },
    { frameId: "frame_218", trophyId: "trophy_218", name: "エベレスト" },
  ];

  // ========================================================
  // テスト26: 第4弾10種類の定義整合性(frameId・trophyId・表示名・画像パス)、
  // 既存30種類との重複が無いこと
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate(() => NameFrameModule.getAllDefinitions());
    let allOk26 = true;
    for (const t of BATCH4_TABLE) {
      const def = defs.find((d) => d.frameId === t.frameId);
      const ok = !!def && def.trophyId === t.trophyId && def.displayName === t.name &&
        def.image === `assets/nameframes/${t.frameId.replace("frame_", "name_frame_")}.webp`;
      if (!ok) { allOk26 = false; console.log("テスト26 NG:", t.frameId, JSON.stringify(def)); }
    }
    const allIds = defs.map((d) => d.frameId);
    const noDup = new Set(allIds).size === allIds.length;
    check("テスト26: 第4弾10種類の定義(frameId/trophyId/表示名/画像パス、No.217は正式名称「404 Not Found」)が正しく、重複が無い", allOk26 && noDup);
    await page.close();
  }

  // ========================================================
  // テスト27: 第4弾10種類すべての画像仕様(720×216・透過WebP、外周・中央
  // ともに実際のアルファチャンネルで透過していること)
  // ========================================================
  {
    const sharp = require("sharp");
    let allOk27 = true;
    for (const t of BATCH4_TABLE) {
      const def_image = `assets/nameframes/${t.frameId.replace("frame_", "name_frame_")}.webp`;
      const imgPath = path.join(ROOT, def_image);
      const meta = await sharp(imgPath).metadata();
      const stats = await sharp(imgPath).stats();
      const ok = meta.width === 720 && meta.height === 216 && meta.format === "webp" && meta.hasAlpha === true && stats.isOpaque === false;
      if (!ok) { allOk27 = false; console.log("テスト27 NG:", t.frameId, JSON.stringify({ w: meta.width, h: meta.height, hasAlpha: meta.hasAlpha, isOpaque: stats.isOpaque })); }
    }
    check("テスト27: 第4弾10種類すべてが720×216の透過WebP(実際にアルファチャンネルで透過している)", allOk27);
  }

  // ========================================================
  // テスト28: 第4弾10種類はすべて隠しトロフィーに対応するフレームのため、
  // 未解放時ロック・獲得で即座に解放されることを確認する(通常型は0種類)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    let allOk28 = true;
    for (const t of BATCH4_TABLE) {
      const before = await page.evaluate((id) => NameFrameModule.isUnlocked(id), t.frameId);
      await awardTrophyForTest(page, t.trophyId);
      const after = await page.evaluate((id) => NameFrameModule.isUnlocked(id), t.frameId);
      if (before !== false || after !== true) { allOk28 = false; console.log("テスト28 NG:", t.frameId, { before, after }); }
    }
    check("テスト28: 隠しトロフィー10種類(第4弾すべて)はいずれも未獲得時ロック、獲得で即座に解放される", allOk28);
    await page.close();
  }

  // ========================================================
  // テスト29: 第4弾10種類(すべて隠しトロフィー)のマスク表示。未解放中は
  // 選択画面で「？？？？？？」表記となり正式名称・獲得条件・画像(img要素)が
  // 伏せられ、獲得後は正式名称・画像が表示される。特にNo.211の「W」の
  // 宝石装飾・No.217の「404」「NOT FOUND」の文字装飾が、未解放中のDOMに
  // テキストとしても画像としても一切現れないことを確認する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => NameFrameModule.openSelectScreen());
    await page.waitForSelector("#screen-nameframe-select.active", { timeout: 5000 });

    let allOkMasked28 = true;
    for (const t of BATCH4_TABLE) {
      const info = await page.evaluate((fid) => {
        const cards = Array.from(document.querySelectorAll("#nameframe-select-list .nameframe-option"));
        const idx = NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === fid);
        const card = cards[idx + 1];
        if (!card) return null;
        return {
          name: card.querySelector(".nameframe-option-name").textContent,
          hasCondition: !!card.querySelector(".nameframe-option-condition") && card.querySelector(".nameframe-option-condition").textContent.length > 0,
          hasImg: !!card.querySelector(".nameframe-option-img"),
          html: card.innerHTML,
        };
      }, t.frameId);
      const ok = info && info.name === "？？？？？？" && !info.hasCondition && !info.hasImg &&
        !info.html.includes("404") && !info.html.toUpperCase().includes("NOT FOUND") && !/[^あ-ん。？]W/.test(info.html.replace(/<[^>]*>/g, ""));
      if (!ok) { allOkMasked28 = false; console.log("テスト29 NG(未解放時マスク):", t.frameId, JSON.stringify(info)); }
    }
    check("テスト29: 隠しトロフィー対応10種類(第4弾すべて)は未解放中「？？？？？？」表記・画像非表示で、No.211/217の装飾文字も一切漏れない", allOkMasked28);

    for (const t of BATCH4_TABLE) {
      await awardTrophyForTest(page, t.trophyId);
    }
    await page.evaluate(() => NameFrameModule.renderSelectScreen());
    let allOkRevealed28 = true;
    for (const t of BATCH4_TABLE) {
      const info = await page.evaluate((fid) => {
        const cards = Array.from(document.querySelectorAll("#nameframe-select-list .nameframe-option"));
        const idx = NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === fid);
        const card = cards[idx + 1];
        return card ? { name: card.querySelector(".nameframe-option-name").textContent, hasImg: !!card.querySelector(".nameframe-option-img") } : null;
      }, t.frameId);
      if (!info || info.name !== t.name || !info.hasImg) { allOkRevealed28 = false; console.log("テスト29 NG(獲得後表示):", t.frameId, JSON.stringify(info)); }
    }
    check("テスト29: 獲得後は第4弾10種類すべての正式名称・画像が正しく表示される(ネタバレ解除)", allOkRevealed28);
    await page.close();
  }

  // ========================================================
  // テスト30: 実装時点で既に獲得済みのトロフィーは、再獲得なしで即座に
  // フレームが解放される(今回はNo.218で代表確認)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_218");
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const unlocked = await page.evaluate(() => NameFrameModule.isUnlocked("frame_218"));
    check("テスト30: 既に獲得済みのトロフィー(今回はNo.218で代表確認)はページ再読み込み後も再獲得なしで解放済みのまま", unlocked === true);
    await page.close();
  }

  // ========================================================
  // テスト31: プロフィールごとの装備状態の分離・リロード後の復元・標準
  // フレームへの切り替え・称号との独立性(今回はNo.216で代表確認)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [
      baseProfile({ id: "p1" }),
      baseProfile({ id: "p2" }),
    ], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_216");
    const reg0 = await page.evaluate(() => { const r = JSON.parse(localStorage.getItem("wfq_v1_profiles")); r.profiles.find((p) => p.id === "p1").titleTrophyId = "trophy_216"; localStorage.setItem("wfq_v1_profiles", JSON.stringify(r)); });
    await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", "frame_216"); });
    const p1State = await page.evaluate(() => ProfileModule.getActiveProfile());
    check("テスト31: frame_216を装備できる(隠しトロフィー、獲得済み)", p1State.nameFrameId === "frame_216");

    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const afterReload = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト31: リロード後も装備状態(frame_216)が維持される", afterReload === "frame_216");

    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("p2"); }).catch(() => {}),
    ]);
    await waitForHomeReady(page);
    const p2Frame = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト31: 別プロフィール(p2)にはframe_216の装備状態が波及していない(常にnull)", p2Frame === null);
    const p2CanEquip = await page.evaluate(() => NameFrameModule.isUnlocked("frame_216"));
    check("テスト31: p2ではtrophy_216を獲得していないためframe_216は未解放のまま", p2CanEquip === false);

    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("p1"); }).catch(() => {}),
    ]);
    await waitForHomeReady(page);
    await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", null); });
    const backToStandard = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト31: 標準フレーム(null)へ戻せる", backToStandard === null);
    const titleStillSet = await page.evaluate(() => ProfileModule.getActiveProfile().titleTrophyId);
    check("テスト31: フレームを標準へ戻しても称号(titleTrophyId)は独立して維持される", titleStillSet === "trophy_216");

    await page.close();
  }

  // ========================================================
  // テスト32: ランキング画面(fitBoxToMaxWidth)・プロフィールシェア画像
  // (ProfileShareModule.generateCanvas)への反映が、第4弾10種類すべてで
  // 個別に(代表1件だけでなく)例外なく動作することを確認する。既存の
  // 共通ロジックをそのまま使っており、第4弾フレーム専用の追加実装は
  // 行っていない
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    let allOkRank = true, allOkShare = true;
    for (const t of BATCH4_TABLE) {
      await awardTrophyForTest(page, t.trophyId);
      await page.evaluate((fid) => { ProfileModule.changeProfileNameFrame("p1", fid); }, t.frameId);

      const rankFit = await page.evaluate((fid) => NameFrameModule.fitBoxToMaxWidth("さくら花子", fid, 300), t.frameId);
      const rankOk = rankFit && rankFit.fontPx > 0 && rankFit.boxWidth > 0 && Math.abs(rankFit.boxHeight / rankFit.boxWidth - 0.3) < 0.001;
      if (!rankOk) { allOkRank = false; console.log("テスト32 NG(ランキング):", t.frameId, JSON.stringify(rankFit)); }

      const shareOk = await page.evaluate(async () => {
        if (typeof ProfileShareModule === "undefined" || typeof ProfileShareModule.generateCanvas !== "function") return "no-module";
        try {
          const canvas = await ProfileShareModule.generateCanvas();
          return canvas && canvas.width === 1080 && canvas.height === 1350 ? "ok" : "bad-size";
        } catch (e) { return "error:" + e.message; }
      });
      if (shareOk !== "ok") { allOkShare = false; console.log("テスト32 NG(シェア):", t.frameId, shareOk); }
    }
    check("テスト32: 第4弾10種類すべてでランキング画面用fitBoxToMaxWidthが例外なく有効な値を返す(代表検証ではなく全件)", allOkRank);
    check("テスト32: 第4弾10種類すべてでプロフィールシェア画像が例外なく正しいサイズで生成される(代表検証ではなく全件)", allOkShare);
    await page.close();
  }


  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
