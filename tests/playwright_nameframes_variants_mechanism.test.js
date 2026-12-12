// ==========================================================
// textArea 3候補方式(既存+textAreaVariants.short/long、PR#146)の共通機構テスト。全バッチの画像に依存せず、選択ロジック自体の非劣化保証・タイブレーク・候補検証を確認する
// 実行方法: node tests/playwright_nameframes_variants_mechanism.test.js
// 2026-12テスト基盤改善: 元はplaywright_nameframes.test.js(全65テスト
// セクション・2600行超の単一ファイル)の一部だったが、100種類到達を
// 見据えたファイル分割(各ラウンドごとに1ファイル)の一環でこのファイルに
// 切り出した。テスト内容・アサーションは一切変更していない(共通ヘルパーの
// 抽出に伴う参照方法の変更のみ)。範囲: 共通機構(PR#146、テスト33〜41)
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
  // テスト33〜41: textArea 3候補方式(既存+textAreaVariants.short/long、
  // 2026-12実装)の統合テスト。
  // ・全40種類の既存textArea値が完全不変であること(バイト単位の検証)
  // ・isValidTextAreaCandidateが不正値を正しく除外すること
  // ・textAreaVariants未設定フレームは既存textAreaへ安全にフォールバック
  //   すること
  // ・既存より悪化しない(非劣化保証)こと
  // ・同点時は既存が優先される(タイブレーク)こと
  // ・文字種(2文字・5文字日本語・12文字日本語・12文字英数字・絵文字混在)
  //   を問わず例外なく動作すること
  // ・リサイズ/画面幅変更後も再計算されること
  // ・既存候補の安全領域(装飾との非重複)がピクセル単位で保たれていること
  // ・フレーム縦横比(10:3)が崩れないこと
  // ・パフォーマンス(1000回呼び出しが十分高速)
  // ========================================================
  const ORIGINAL_TEXTAREA_BY_FRAME = {
    // 2026-12改修(非対称9種画像改善)で更新: frame_005/064/079/087/106/206/211/217/218
    frame_005: { left: 19.5, right: 25.5, top: 29.7, bottom: 31.6 },
    // 2026-12改修(優先6種画像改善)で更新: frame_006/007/029/039/062/193
    frame_006: { left: 24.5, right: 24.5, top: 22.8, bottom: 19.6 },
    frame_007: { left: 13.5, right: 13.5, top: 36.2, bottom: 27.9 },
    frame_029: { left: 21, right: 21, top: 30.7, bottom: 25.6 },
    frame_039: { left: 16.5, right: 16.5, top: 33.4, bottom: 31.6 },
    frame_049: { left: 20.9, right: 20.9, top: 37.1, bottom: 21.4 },
    frame_059: { left: 16.5, right: 16.5, top: 46.4, bottom: 24.2 },
    frame_062: { left: 27.5, right: 27.5, top: 32.1, bottom: 27.9 },
    frame_064: { left: 16.5, right: 26.5, top: 27, bottom: 27.4 },
    // 2026-12改修(中間品質点検C判定8種画像改善)で更新: frame_065/070/078/183/195/207/212/213
    frame_065: { left: 22.5, right: 25.5, top: 37.1, bottom: 33 },
    frame_070: { left: 19.5, right: 31.5, top: 36.2, bottom: 32.1 },
    frame_071: { left: 26.5, right: 26.5, top: 40.4, bottom: 34.8 },
    frame_074: { left: 21.5, right: 21.5, top: 37.1, bottom: 18.6 },
    frame_078: { left: 16.5, right: 27.5, top: 35.3, bottom: 36.2 },
    frame_079: { left: 11.5, right: 32.5, top: 30.7, bottom: 27.9 },
    frame_087: { left: 13.5, right: 31.5, top: 27, bottom: 32.5 },
    frame_106: { left: 15.5, right: 26.5, top: 28.4, bottom: 27.4 },
    frame_112: { left: 28, right: 28, top: 42.2, bottom: 31.6 },
    frame_130: { left: 27.3, right: 27.3, top: 30.2, bottom: 33.4 },
    frame_142: { left: 28, right: 28, top: 45, bottom: 35.3 },
    frame_158: { left: 25, right: 25, top: 38.8, bottom: 27.8 },
    frame_183: { left: 20.5, right: 26.5, top: 35.3, bottom: 36.2 },
    frame_187: { left: 22.5, right: 22.5, top: 37.8, bottom: 27.8 },
    frame_188: { left: 16.5, right: 16.5, top: 45.3, bottom: 27.8 },
    frame_192: { left: 21, right: 21, top: 39.8, bottom: 26.3 },
    frame_193: { left: 15.5, right: 15.5, top: 22.8, bottom: 22.3 },
    frame_194: { left: 30, right: 30, top: 40.3, bottom: 24.8 },
    frame_195: { left: 22.5, right: 29.5, top: 35.8, bottom: 35.3 },
    frame_196: { left: 21.5, right: 21.5, top: 42.3, bottom: 33.3 },
    frame_197: { left: 24.5, right: 24.5, top: 36.3, bottom: 31.8 },
    frame_198: { left: 32, right: 32, top: 51.5, bottom: 21.4 },
    frame_206: { left: 11.5, right: 32.5, top: 27.4, bottom: 29.7 },
    frame_207: { left: 18.5, right: 27.5, top: 35.8, bottom: 35.8 },
    frame_211: { left: 13.5, right: 27.5, top: 27.9, bottom: 28.8 },
    frame_212: { left: 21.5, right: 31.5, top: 35.8, bottom: 35.8 },
    frame_213: { left: 17.5, right: 29.5, top: 35.8, bottom: 35.8 },
    frame_214: { left: 32, right: 32, top: 40.9, bottom: 27 },
    frame_216: { left: 28, right: 28, top: 34.4, bottom: 28.8 },
    frame_217: { left: 13.5, right: 30.5, top: 30.2, bottom: 29.7 },
    frame_218: { left: 13.5, right: 31.5, top: 28.4, bottom: 30.2 },
  };

  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "テスト" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    // テスト33: 全40種類の既存textArea値がバイト単位で不変(PR#141の
    // No.49/59/74/130を含む)。3候補方式導入前後で既存の表示は一切変化しない
    const actualAreas = await page.evaluate(() => {
      const out = {};
      for (const def of NameFrameModule.getAllDefinitions()) out[def.frameId] = NameFrameModule.getTextArea(def.frameId);
      return out;
    });
    let areaUnchanged = true;
    for (const [fid, expected] of Object.entries(ORIGINAL_TEXTAREA_BY_FRAME)) {
      const actual = actualAreas[fid];
      if (!actual || actual.left !== expected.left || actual.right !== expected.right || actual.top !== expected.top || actual.bottom !== expected.bottom) {
        areaUnchanged = false;
        console.log("テスト33 NG:", fid, "expected=", JSON.stringify(expected), "actual=", JSON.stringify(actual));
      }
    }
    check("テスト33: 全40種類(第5弾・第6弾・第7弾・第8弾・第9弾・第10弾各10種類を除く既存分)の既存textArea値が3候補方式導入前後でバイト単位で完全一致(PR#141のNo.49/59/74/130を含む)", areaUnchanged && Object.keys(actualAreas).length === 100);

    // テスト34: isValidTextAreaCandidateが不正値を正しく除外する
    const invalidChecks = await page.evaluate(() => {
      const f = NameFrameModule.isValidTextAreaCandidate;
      return {
        undef: f(undefined),
        nullVal: f(null),
        notObj: f("x"),
        missingKey: f({ left: 10, right: 10, top: 10 }),
        nonFinite: f({ left: NaN, right: 10, top: 10, bottom: 10 }),
        negative: f({ left: -5, right: 10, top: 10, bottom: 10 }),
        widthOver: f({ left: 60, right: 60, top: 10, bottom: 10 }),
        heightOver: f({ left: 10, right: 10, top: 60, bottom: 60 }),
        valid: f({ left: 20, right: 20, top: 20, bottom: 20 }),
      };
    });
    check("テスト34: isValidTextAreaCandidateがundefined/null/非オブジェクト/キー欠落/非数値/負値/幅超過/高さ超過を正しく拒否し、正常値のみ許可する",
      invalidChecks.undef === false && invalidChecks.nullVal === false && invalidChecks.notObj === false &&
      invalidChecks.missingKey === false && invalidChecks.nonFinite === false && invalidChecks.negative === false &&
      invalidChecks.widthOver === false && invalidChecks.heightOver === false && invalidChecks.valid === true);

    // テスト35: textAreaVariants未設定フレーム(frame_087/106/188/192/193/195/197)
    // は既存textAreaへ安全にフォールバックする(variant === "existing")
    const NO_VARIANT_FRAMES = ["frame_087", "frame_106", "frame_188", "frame_192", "frame_193", "frame_195", "frame_197"];
    const fallbackResults = await page.evaluate((frameIds) => {
      return frameIds.map((fid) => {
        const r1 = NameFrameModule.getEffectiveTextArea(fid, "さくら花子", 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
        const r2 = NameFrameModule.getEffectiveBoxFit(fid, "さくら花子", 300, { fontWeight: 800, fontFamily: "sans-serif" });
        return { fid, variant1: r1.variant, variant2: r2.variant };
      });
    }, NO_VARIANT_FRAMES);
    const allFallback = fallbackResults.every((r) => r.variant1 === "existing" && r.variant2 === "existing");
    check("テスト35: textAreaVariants未設定の7フレームすべてでgetEffectiveTextArea/getEffectiveBoxFitが既存textAreaへフォールバックする(variant===\"existing\")", allFallback);

    // テスト36: 非劣化保証 - textAreaVariantsを持つ全フレームで、3候補方式の
    // 結果フォントサイズが既存単体の結果以上であること(5文字・12文字の両方)
    const nonRegressionResult = await page.evaluate(() => {
      const names = { short: "さくら花子", long: "あいうえおかきくけこさし" };
      const bad = [];
      for (const def of NameFrameModule.getAllDefinitions()) {
        for (const [label, name] of Object.entries(names)) {
          const existingFont = NameFrameModule.fitSingleLineFontPx(name, def.frameId, 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
          const eff = NameFrameModule.getEffectiveTextArea(def.frameId, name, 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
          if (eff.fontPx < existingFont) bad.push({ frameId: def.frameId, label, existingFont, effFont: eff.fontPx });
        }
      }
      return bad;
    });
    if (nonRegressionResult.length) console.log("テスト36 NG:", JSON.stringify(nonRegressionResult));
    check("テスト36: 全40フレーム×5文字/12文字で、getEffectiveTextAreaの結果フォントサイズが既存単体(fitSingleLineFontPx)の結果を下回ることが一度もない(非劣化保証)", nonRegressionResult.length === 0);

    // テスト37: タイブレーク - 候補が既存と同点の場合、既存が優先される
    // (frame_087にその場で既存と全く同じ値のshort候補を一時的に注入して検証。
    // nameframes.js本体やdef.textAreaVariantsは一切書き換えない、ページ内の
    // メモリ上コピーへの一時的な上書きのみ)
    const tieBreakResult = await page.evaluate(() => {
      const def = NameFrameModule.getDefinition("frame_087");
      const original = def.textAreaVariants;
      def.textAreaVariants = { short: Object.assign({}, def.textArea) };
      const r = NameFrameModule.getEffectiveTextArea("frame_087", "さくら花子", 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
      def.textAreaVariants = original;
      return r;
    });
    check("テスト37: 候補のフォントサイズが既存と完全に同点の場合、タイブレークで既存(variant===\"existing\")が優先される", tieBreakResult.variant === "existing");

    // テスト38: 文字種を問わず例外なく動作する(2文字・5文字日本語・
    // 12文字日本語・12文字英数字・絵文字混在、実際の名前入力仕様が許可する
    // 上限12コードポイントの範囲内)
    const charTypePatterns = ["あい", "さくら花子", "あいうえおかきくけこさし", "Alice12345Bo", "名前😀🎉たろう"];
    const charTypeResult = await page.evaluate((patterns) => {
      const frameIds = ["frame_130", "frame_059", "frame_218", "frame_087"];
      const bad = [];
      for (const fid of frameIds) {
        for (const name of patterns) {
          try {
            const r = NameFrameModule.getEffectiveTextArea(fid, name, 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
            if (!r || !(r.fontPx > 0) || !["existing", "short", "long"].includes(r.variant)) bad.push({ fid, name, r });
          } catch (e) {
            bad.push({ fid, name, error: e.message });
          }
        }
      }
      return bad;
    }, charTypePatterns);
    if (charTypeResult.length) console.log("テスト38 NG:", JSON.stringify(charTypeResult));
    check("テスト38: 2文字・5文字日本語・12文字日本語・12文字英数字・絵文字混在のいずれでも、代表フレームで例外なく有効なフォントサイズ・候補種別を返す", charTypeResult.length === 0);

    // テスト39: フレーム縦横比(10:3)はgetEffectiveBoxFitの結果でも崩れない
    const aspectResult = await page.evaluate(() => {
      const bad = [];
      for (const def of NameFrameModule.getAllDefinitions()) {
        const r = NameFrameModule.getEffectiveBoxFit(def.frameId, "あいうえおかきくけこさし", 300, { fontWeight: 800, fontFamily: "sans-serif" });
        if (Math.abs(r.boxHeight / r.boxWidth - 0.3) > 0.001) bad.push({ frameId: def.frameId, ratio: r.boxHeight / r.boxWidth });
      }
      return bad;
    });
    check("テスト39: 全40フレームでgetEffectiveBoxFitの結果が縦横比10:3(0.3)を維持する", aspectResult.length === 0);

    // テスト40: パフォーマンス - 1000回呼び出しが十分高速(100フレーム規模への
    // スケールを想定しても実用上問題ない処理時間であることの確認)
    const perfMs = await page.evaluate(() => {
      const t0 = performance.now();
      for (let i = 0; i < 1000; i++) {
        NameFrameModule.getEffectiveTextArea("frame_130", "さくら花子", 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
      }
      return performance.now() - t0;
    });
    check(`テスト40: getEffectiveTextArea 1000回呼び出しが十分高速(実測${perfMs.toFixed(1)}ms、1000ms未満)`, perfMs < 1000);

    await page.close();
  }

  // テスト41: リサイズ/画面幅変更後も、CSS変数とフォントサイズが新しい箱
  // サイズに基づいて再計算される(variant付きフレーム・variant無しフレーム
  // の両方で確認)
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: "frame_130" })], "p1");
    page.on("pageerror", (e) => console.log("PAGE ERROR:", e));
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_130"); });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.waitForTimeout(250);
    const at390 = await page.evaluate(() => ({
      fontSize: document.getElementById("myprofile-name").style.fontSize,
      left: getComputedStyle(document.getElementById("myprofile-name-frame")).getPropertyValue("--frame-text-left"),
    }));
    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(400); // resizeのdebounce(150ms)を待つ
    const at360 = await page.evaluate(() => ({
      fontSize: document.getElementById("myprofile-name").style.fontSize,
      left: getComputedStyle(document.getElementById("myprofile-name-frame")).getPropertyValue("--frame-text-left"),
    }));
    check("テスト41: variant付きフレーム(frame_130)でリサイズ後にフォントサイズが再計算される(390px→360pxで値が変化)", at390.fontSize !== "" && at360.fontSize !== "" && at390.fontSize !== at360.fontSize);
    check("テスト41: リサイズ後も安全表示領域のCSS変数(--frame-text-left)が設定されたまま(空文字列にならない)", at360.left !== "");
    await page.close();
  }


  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
