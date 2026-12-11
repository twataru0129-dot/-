// ==========================================================
// ネームフレーム高速スモークテスト(2026-12テスト基盤改善で新規追加)。
// 既存のplaywright_nameframes_*.test.jsは各バッチの詳細検証(ピクセル単位の
// 安全領域再検証・実測フォントサイズの非劣化確認等)を行うため、バッチが
// 増えるほど実行時間が伸びる。このファイルは逆に、NAME_FRAME_DEFINITIONSを
// 動的に全件走査する(frameIdをハードコードしない)ことで、将来バッチが
// 何件追加されても実行時間がほぼ変わらない、軽量な全件サニティチェックを
// 提供する。目的は「全フレームが壊れていないか」の高速な一次確認であり、
// 各バッチの詳細な非劣化保証・ピクセル安全性の最終確認は引き続き各バッチ
// 専用ファイルの責務とする(このファイルはそれらを置き換えない)。
// 実行方法: node tests/playwright_nameframes_smoke.test.js
// ==========================================================
const path = require("path");
const { chromium } = require("playwright");
const {
  check, getSummary, waitForHomeReady, newPageWithProfiles, baseProfile,
  awardTrophyForTest, startServer, ROOT,
} = require("./helpers/nameframes_test_helpers");

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // スモーク1: 全フレーム定義が構造的に妥当(frameId/trophyId/displayName/
  // imageの必須フィールドが揃っている・frameId/trophyIdの重複が無い・
  // 画像パスの命名規則(assets/nameframes/name_frame_XXX.webp)に従っている)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate(() => NameFrameModule.getAllDefinitions());

    const allHaveRequiredFields = defs.every((d) =>
      typeof d.frameId === "string" && d.frameId.length > 0 &&
      typeof d.trophyId === "string" && d.trophyId.length > 0 &&
      typeof d.displayName === "string" && d.displayName.length > 0 &&
      typeof d.image === "string" && d.image.length > 0 &&
      d.textArea && typeof d.textArea.left === "number" && typeof d.textArea.right === "number" &&
      typeof d.textArea.top === "number" && typeof d.textArea.bottom === "number"
    );
    check(`スモーク1: 全${defs.length}種類のフレーム定義が必須フィールド(frameId/trophyId/displayName/image/textArea)を備えている`, allHaveRequiredFields);

    const frameIds = defs.map((d) => d.frameId);
    check("スモーク1: frameIdに重複が無い", new Set(frameIds).size === frameIds.length);
    const trophyIds = defs.map((d) => d.trophyId);
    check("スモーク1: trophyIdに重複が無い", new Set(trophyIds).size === trophyIds.length);

    const namingOk = defs.every((d) => {
      const num = d.frameId.replace("frame_", "");
      return d.image === `assets/nameframes/name_frame_${num}.webp`;
    });
    check("スモーク1: 全フレームの画像パスが命名規則(name_frame_<番号>.webp)に従っている", namingOk);
    await page.close();
  }

  // ========================================================
  // スモーク2: 全フレーム画像が720×216(10:3)・透過WebPとして実在する
  // (ファイルシステムレベルの軽量チェック。ピクセル単位の安全領域検証は
  // 行わない。それは各バッチ専用ファイルの責務)
  // ========================================================
  {
    const sharp = require("sharp");
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate(() => NameFrameModule.getAllDefinitions());
    let allOk = true;
    const bad = [];
    for (const d of defs) {
      try {
        const meta = await sharp(path.join(ROOT, d.image)).metadata();
        const ratioOk = Math.abs(meta.width / meta.height - 720 / 216) < 0.01;
        if (meta.format !== "webp" || !meta.hasAlpha || !ratioOk) { allOk = false; bad.push(d.frameId); }
      } catch (e) {
        allOk = false; bad.push(`${d.frameId}(読み込み失敗: ${e.message})`);
      }
    }
    check(`スモーク2: 全${defs.length}種類の画像ファイルが実在し、720×216(10:3)・透過WebPである`, allOk);
    if (!allOk) console.log("スモーク2 NG:", bad);
    await page.close();
  }

  // ========================================================
  // スモーク3: 全フレームでgetEffectiveTextArea/getEffectiveBoxFitが
  // 代表的な名前(5文字・12文字)に対して例外なく有効な値を返す
  // (詳細なフォントサイズの非劣化保証・改善確認は各バッチ専用ファイルの
  // 責務。ここでは「クラッシュしない・有効な値が返る」ことのみ確認する)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const result = await page.evaluate(() => {
      const defs = NameFrameModule.getAllDefinitions();
      const names = ["さくら花子", "あいうえおかきくけこさし"];
      const bad = [];
      for (const d of defs) {
        for (const name of names) {
          try {
            const r1 = NameFrameModule.getEffectiveTextArea(d.frameId, name, 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
            if (!r1 || !Number.isFinite(r1.fontPx) || r1.fontPx <= 0) bad.push(`${d.frameId}/${name}/textArea`);
            const r2 = NameFrameModule.getEffectiveBoxFit(d.frameId, name, 300, { fontWeight: 800, fontFamily: "sans-serif" });
            if (!r2 || !Number.isFinite(r2.fontPx) || r2.fontPx <= 0) bad.push(`${d.frameId}/${name}/boxFit`);
          } catch (e) {
            bad.push(`${d.frameId}/${name}/例外:${e.message}`);
          }
        }
      }
      return bad;
    });
    check(`スモーク3: 全フレーム×5文字・12文字ですべて例外なく有効なフォントサイズが算出される`, result.length === 0);
    if (result.length) console.log("スモーク3 NG:", result);
    await page.close();
  }

  // ========================================================
  // スモーク4: 代表1フレーム(最後に追加されたフレーム)で実際のDOM描画
  // (マイプロフィール画面)が例外なく完了することを確認する
  // (全フレームの実画面描画確認は各バッチ専用ファイルの責務であり、
  // ここでは「表示パイプライン自体が生きている」ことのみ確認する)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate(() => NameFrameModule.getAllDefinitions());
    const latest = defs[defs.length - 1];
    await awardTrophyForTest(page, latest.trophyId);
    await page.evaluate((frameId) => { ProfileModule.changeProfileNameFrame("p1", frameId); }, latest.frameId);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.waitForTimeout(250);
    const state = await page.evaluate(() => ({
      hasCustomFrame: document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"),
      fontSize: document.getElementById("myprofile-name").style.fontSize,
    }));
    check(`スモーク4: 最新フレーム(${latest.frameId})がマイプロフィール画面で例外なく表示される`, state.hasCustomFrame && state.fontSize !== "");
    await page.close();
  }

  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
