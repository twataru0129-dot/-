// ==========================================================
// 優先6種(No.006/007/029/039/062/193)画像改善(PR#147)の専用テスト
// 実行方法: node tests/playwright_nameframes_priority6.test.js
// 2026-12テスト基盤改善: 元はplaywright_nameframes.test.js(全65テスト
// セクション・2600行超の単一ファイル)の一部だったが、100種類到達を
// 見据えたファイル分割(各ラウンドごとに1ファイル)の一環でこのファイルに
// 切り出した。テスト内容・アサーションは一切変更していない(共通ヘルパーの
// 抽出に伴う参照方法の変更のみ)。範囲: 優先6種画像改善(PR#147、テスト42〜46)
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
  // テスト42〜47: 優先6種(No.006/007/029/039/062/193)画像改善の専用テスト
  // (2026-12実装)。画像・textArea・textAreaVariantsを刷新し、PR #146の
  // 3候補方式(getEffectiveTextArea/getEffectiveBoxFit)をそのまま適用する。
  // ========================================================
  const PRIORITY6 = [
    { num: "006", frameId: "frame_006", trophyId: "trophy_6" },
    { num: "007", frameId: "frame_007", trophyId: "trophy_7" },
    { num: "029", frameId: "frame_029", trophyId: "trophy_29" },
    { num: "039", frameId: "frame_039", trophyId: "trophy_39" },
    { num: "062", frameId: "frame_062", trophyId: "trophy_62" },
    { num: "193", frameId: "frame_193", trophyId: "trophy_193" },
  ];
  // 本ラウンドで再測定した新しいtextArea/textAreaVariants(js/nameframes.js
  // と同一の値。改修前後の数値がずれていないことをここでも固定して検証する)
  const PRIORITY6_EXPECTED = {
    frame_006: { textArea: { left: 24.5, right: 24.5, top: 22.8, bottom: 19.6 },
      variants: { short: { left: 20, right: 20, top: 22.8, bottom: 31.1 }, long: { left: 20, right: 20, top: 22.8, bottom: 31.1 } } },
    frame_007: { textArea: { left: 13.5, right: 13.5, top: 36.2, bottom: 27.9 },
      variants: { long: { left: 12.5, right: 12.5, top: 37.1, bottom: 35.8 } } },
    frame_029: { textArea: { left: 21, right: 21, top: 30.7, bottom: 25.6 },
      variants: { long: { left: 11.5, right: 11.5, top: 47.3, bottom: 28.4 } } },
    frame_039: { textArea: { left: 16.5, right: 16.5, top: 33.4, bottom: 31.6 },
      variants: { long: { left: 13.5, right: 13.5, top: 34.8, bottom: 42.2 } } },
    frame_062: { textArea: { left: 27.5, right: 27.5, top: 32.1, bottom: 27.9 },
      variants: { short: { left: 25, right: 25, top: 35.3, bottom: 27.9 }, long: { left: 15.5, right: 15.5, top: 43.2, bottom: 35.8 } } },
    frame_193: { textArea: { left: 15.5, right: 15.5, top: 22.8, bottom: 22.3 },
      variants: { long: { left: 11.5, right: 11.5, top: 33, bottom: 41.3 } } },
  };
  // 画像差し替え前(main、PR#146時点)の実測フォントサイズ(390pxマイプロフィール
  // 基準ボックス、5文字「さくら花子」/12文字「あいうえおかきくけこさし」)。
  // nameframes_global_textarea_optimization_report.mdの§4表より引用
  const PRIORITY6_OLD_FONT = {
    frame_006: { short: 16, long: 8 },
    frame_007: { short: 15, long: 7 },
    frame_029: { short: 16, long: 7 },
    frame_039: { short: 16, long: 7 },
    frame_062: { short: 15, long: 7 },
    frame_193: { short: 16, long: 6 },
  };

  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "テスト" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    // テスト42: 優先6種それぞれのtextArea・textAreaVariantsが、本ラウンドで
    // 再測定した値と完全一致し(手集計ミスの排除)、isValidTextAreaCandidate
    // で全候補が有効と判定される
    const defsInfo = await page.evaluate((nums) => {
      const out = {};
      for (const n of nums) {
        const def = NameFrameModule.getDefinition(`frame_${n}`);
        out[n] = { textArea: def.textArea, variants: def.textAreaVariants || null };
      }
      return out;
    }, PRIORITY6.map((f) => f.num));
    let allMatch = true;
    for (const { num, frameId } of PRIORITY6) {
      const expected = PRIORITY6_EXPECTED[frameId];
      const actual = defsInfo[num];
      const areaMatch = JSON.stringify(actual.textArea) === JSON.stringify(expected.textArea);
      const variantsMatch = JSON.stringify(actual.variants) === JSON.stringify(expected.variants);
      if (!areaMatch || !variantsMatch) {
        allMatch = false;
        console.log(`テスト42 NG: ${frameId} textArea一致=${areaMatch} variants一致=${variantsMatch}`, actual);
      }
    }
    check("テスト42: 優先6種のtextArea/textAreaVariantsが本ラウンドの再測定値と完全一致", allMatch);

    // テスト43: 優先6種それぞれについて、改修前(PR#146時点、クリーンなmain)の
    // 実測フォントサイズと比較して、5文字・12文字のいずれも悪化していない
    // (視認性を損なってまでフォントサイズを拡大していないかの裏付けとして、
    // 新しい安全領域に対する非劣化保証(テスト36で全40種検証済み)に加え、
    // 画像差し替えという「新しい基準そのもの」が旧基準を下回っていないことを
    // 明示的に確認する)
    const refBox = { width: 232, height: 70 }; // 390px実測値(calibrate_reference_box.jsで確認済み)
    const newFontByFrame = await page.evaluate(({ frames, box }) => {
      const out = {};
      for (const { num, frameId } of frames) {
        const shortFit = NameFrameModule.getEffectiveTextArea(frameId, "さくら花子", box.width, box.height, { fontWeight: 800, fontFamily: "sans-serif" });
        const longFit = NameFrameModule.getEffectiveTextArea(frameId, "あいうえおかきくけこさし", box.width, box.height, { fontWeight: 800, fontFamily: "sans-serif" });
        out[num] = { short: shortFit.fontPx, long: longFit.fontPx, shortVariant: shortFit.variant, longVariant: longFit.variant };
      }
      return out;
    }, { frames: PRIORITY6, box: refBox });
    let noRegressionVsOld = true;
    const comparisonLog = [];
    for (const { num, frameId } of PRIORITY6) {
      const oldF = PRIORITY6_OLD_FONT[frameId];
      const newF = newFontByFrame[num];
      comparisonLog.push(`No.${num}: 5文字 ${oldF.short}px→${newF.short}px(${newF.shortVariant}) / 12文字 ${oldF.long}px→${newF.long}px(${newF.longVariant})`);
      if (newF.short < oldF.short || newF.long < oldF.long) {
        noRegressionVsOld = false;
        console.log(`テスト43 NG: ${frameId} 5文字${oldF.short}->${newF.short} 12文字${oldF.long}->${newF.long}`);
      }
    }
    console.log("テスト43 詳細:\n  " + comparisonLog.join("\n  "));
    check("テスト43: 優先6種すべてで、画像改修前(PR#146時点)の実測フォントサイズを5文字・12文字とも下回らない", noRegressionVsOld);

    await page.close();
  }

  // テスト44: 画像差し替え前から該当フレームを装備済みだった想定の
  // プロフィール(nameFrameIdが既に優先6種のいずれかを指している保存データ)
  // が、画像・textArea更新後も再装備・再取得なしで正しく表示されること
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: "frame_006" })], "p1");
    page.on("pageerror", (e) => console.log("PAGE ERROR(テスト44):", e));
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    // この既存プロフィールは「画像差し替え前に、既にtrophy_6を獲得しframe_006を
    // 装備していた」状態を再現するため、保存データのnameFrameIdはそのままに
    // トロフィー獲得状態だけ追いつかせる(awardIfNewは新規付与のみ行い、
    // 既存のnameFrameId設定を変更しない)
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_6"); });
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.waitForTimeout(250);
    const state = await page.evaluate(() => ({
      hasCustomFrame: document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"),
      imgSrc: document.getElementById("myprofile-name-frame-img").src,
      fontSize: document.getElementById("myprofile-name").style.fontSize,
      nameFrameId: ProfileModule.getActiveProfile().nameFrameId,
    }));
    check("テスト44: 旧画像装備済み想定のプロフィールが再装備操作なしでframe_006のまま(nameFrameId不変)", state.nameFrameId === "frame_006");
    check("テスト44: 画像差し替え後も新画像(name_frame_006.webp)が正しく表示される", state.hasCustomFrame && state.imgSrc.includes("name_frame_006.webp"));
    check("テスト44: 画像差し替え後もフォントサイズが正しく計算される(空文字列にならない)", state.fontSize !== "");
    await page.close();
  }

  // テスト45: 優先6種の新しいtextArea・textAreaVariantsの全候補が、実際の
  // 新画像のアルファチャンネル上で装飾と重なっていない(ピクセル単位の
  // 安全性再検証。bin/analyze-all.js生成時の検証と独立に、本番画像ファイルを
  // 直接読み込んで確認する)
  {
    const { loadAlphaImage, verifyNoOverlap } = require("../tools/nameframe-textarea-pipeline/lib/pixelSearch");
    let allSafe = true;
    for (const { num, frameId } of PRIORITY6) {
      const img = await loadAlphaImage(path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`));
      const expected = PRIORITY6_EXPECTED[frameId];
      const areasToCheck = [["textArea(base)", expected.textArea]];
      if (expected.variants.short) areasToCheck.push(["short", expected.variants.short]);
      if (expected.variants.long) areasToCheck.push(["long", expected.variants.long]);
      for (const [label, area] of areasToCheck) {
        const safe = verifyNoOverlap(img, area, 12);
        if (!safe) { allSafe = false; console.log(`テスト45 NG: ${frameId} ${label} が装飾と重なっている`, area); }
      }
    }
    check("テスト45: 優先6種の新base/short/long候補すべてが、新画像の装飾(alpha>12)と重ならない(ピクセル単位再検証)", allSafe);
  }

  // テスト46: 優先6種・非対称9種・C判定8種以外の17種類の画像ファイルが、
  // PR#146マージ直後のorigin/main時点からバイト単位で一切変更されていない。
  // SHA-256ハッシュを固定値として記録し直接比較する(テスト33・35が検証
  // するtextArea/textAreaVariantsとは独立に、画像バイナリそのものの
  // 不変性を確認する)
  // 【2026-12改修(非対称9種画像改善)】このテストは元々「優先6種以外の
  // 34種類」を対象にしていたが、そのうち9種類(005・064・079・087・106・
  // 206・211・217・218)は本改修で意図的に画像を差し替えた対象そのものに
  // なったため、対象から除外した(除外した9種類の不変性確認はテスト51に
  // 引き継いでいる)。
  // 【2026-12改修(中間品質点検C判定8種画像改善)】さらに今回、残り25種類の
  // うち8種類(065・070・078・183・195・207・212・213)も意図的に画像を
  // 差し替えた対象になったため、対象から除外した(除外した8種類の不変性
  // 確認はテスト53に引き継いでいる)。残り17種類についてはPR#146時点からの
  // 不変性を引き続きそのまま検証しており、検証の強度は一切弱めていない
  {
    const crypto = require("crypto");
    const OTHER17_SHA256 = {
      "name_frame_049.webp": "3c10268a291e102c9ec2470bb5d478967bca45a3ebbd1eebfc80e80e811259b1",
      "name_frame_059.webp": "7cc9a22ed605d9e08ff396fa91a02f58ea1970efcfa009388a21fa0cde383ff8",
      "name_frame_071.webp": "f94a38d1b704287f2ff894aa436f3b81b6e0107aa0b9c47ca6d2ef1f7a298833",
      "name_frame_074.webp": "430e7c8d77a2a3db5e315d3f02977f6c0ef73d865ebd9c1968c510238a03950d",
      "name_frame_112.webp": "beec95a1fa4f33337fb5c5e8dc89494514227011c8ede33025c9d69483a8b719",
      "name_frame_130.webp": "7979c3e779da5161f4ed6903060c599c3c2c4bacfe519dc4fb253d864bbb5416",
      "name_frame_142.webp": "45d1c7d11452e2560f1b606e8ac703e38dbfb80a0efafa396ad91f61922ac0cf",
      "name_frame_158.webp": "bd7424e41d0bfcc1fa1959233a5460c2cfc663b0c0269612df3d9f41483f93b8",
      "name_frame_187.webp": "7cb752a7a4b9d8ef6229165e1b5689d58e4413d3ba088d7de90da7341ed25af8",
      "name_frame_188.webp": "d74f0609e3e0e8bc562b6f2fb8312b268626dd8f3d2da216349cc9306f90e022",
      "name_frame_192.webp": "ca1477784b4b180375311862d55b843f9e1454640dcac4c22c64ffa296cf1e77",
      "name_frame_194.webp": "3a223a4453372e571e855c78228a0c20962a2ea3c0b394ee866b5bd37a652db0",
      "name_frame_196.webp": "171b016ba3dd1ce04de69c30bd62c48c26d1b8a150aaa01405a3233d040c974a",
      "name_frame_197.webp": "08f79bdc29b851b90740df485a112bfae38205245563922b43c3510bf1a2d7d0",
      "name_frame_198.webp": "484ad15b3785b723bd5f504c679f1a28b1e1c0f39806d5e28aecdf82dc1c5060",
      "name_frame_214.webp": "bb7a0d7344fc4b4339282a1d8b6b757a09842a563948dc22d82e9cafc36b12a1",
      "name_frame_216.webp": "e9524a21487885b37e13c4a79883e8fff5af518485ed7a7f91b69b79489ec22e",
    };
    const assetDir = path.join(ROOT, "assets", "nameframes");
    const allFiles = fs.readdirSync(assetDir).filter((f) => f.startsWith("name_frame_") && f.endsWith(".webp"));
    check("テスト46: assets/nameframes配下のネームフレーム画像ファイル数が100になっている(第5弾・第6弾・第7弾・第8弾・第9弾・第10弾〈最終弾〉各10種類の追加分)", allFiles.length === 100);

    let unexpectedlyChanged = [];
    for (const [f, expectedHash] of Object.entries(OTHER17_SHA256)) {
      const content = fs.readFileSync(path.join(assetDir, f));
      const actualHash = crypto.createHash("sha256").update(content).digest("hex");
      if (actualHash !== expectedHash) unexpectedlyChanged.push(f);
    }
    check("テスト46: 優先6種・非対称9種・C判定8種以外の17種類の画像ファイルがPR#146時点からバイト単位で完全不変(SHA-256一致)", unexpectedlyChanged.length === 0 && Object.keys(OTHER17_SHA256).length === 17);
    if (unexpectedlyChanged.length) console.log("テスト46 NG(意図しない画像変更):", unexpectedlyChanged);
  }


  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
