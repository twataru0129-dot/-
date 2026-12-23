// ==========================================================
// 非対称9種(No.005/064/079/087/106/206/211/217/218)画像改善(PR#148)の専用テスト
// 実行方法: node tests/playwright_nameframes_asym9.test.js
// 2026-12テスト基盤改善: 元はplaywright_nameframes.test.js(全65テスト
// セクション・2600行超の単一ファイル)の一部だったが、100種類到達を
// 見据えたファイル分割(各ラウンドごとに1ファイル)の一環でこのファイルに
// 切り出した。テスト内容・アサーションは一切変更していない(共通ヘルパーの
// 抽出に伴う参照方法の変更のみ)。範囲: 非対称9種画像改善(PR#148、テスト47〜52)
// ==========================================================
const path = require("path");
const { chromium } = require("playwright");
const {
  ROOT, check, getSummary, waitForHomeReady, newPageWithProfiles, baseProfile,
  awardTrophyForTest, startServer, computeIndependentMaxFontPx,
} = require("./helpers/nameframes_test_helpers");
const fs = require("fs");

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========== ここから2026-12改修(非対称9種画像改善)専用テスト ==========
  // 対象: No.005・064・079・087・106・206・211・217・218。右端のみに
  // ワンポイント装飾を配置した非対称デザインに差し替え、名前の表示中心を
  // フレーム全体ではなく右側イラストを除いた空白領域の中心に自然に
  // シフトさせる(既存のtextArea・CSS変数(--frame-text-left/right/top/
  // bottom)の仕組みをそのまま流用し、共通表示ロジック・CSS・4つの消費
  // 箇所(myprofile.js/findcountry.js/profileshare.js/gameshare.js)は
  // いずれも無変更)
  const ASYM9 = [
    { num: "005", frameId: "frame_005" },
    { num: "064", frameId: "frame_064" },
    { num: "079", frameId: "frame_079" },
    { num: "087", frameId: "frame_087" },
    { num: "106", frameId: "frame_106" },
    { num: "206", frameId: "frame_206" },
    { num: "211", frameId: "frame_211" },
    { num: "217", frameId: "frame_217" },
    { num: "218", frameId: "frame_218" },
  ];
  const ASYM9_EXPECTED = {
    frame_005: { textArea: { left: 19.5, right: 25.5, top: 29.7, bottom: 31.6 }, variants: { long: { left: 13.5, right: 25.5, top: 40.4, bottom: 37.1 } } },
    frame_064: { textArea: { left: 16.5, right: 26.5, top: 27, bottom: 27.4 }, variants: { long: { left: 10.5, right: 24.5, top: 38.1, bottom: 39.9 } } },
    frame_079: { textArea: { left: 11.5, right: 32.5, top: 30.7, bottom: 27.9 }, variants: { long: { left: 8.5, right: 24.5, top: 37.6, bottom: 41.8 } } },
    frame_087: { textArea: { left: 13.5, right: 31.5, top: 27, bottom: 32.5 }, variants: { long: { left: 8.5, right: 28.5, top: 34.8, bottom: 46.4 } } },
    frame_106: { textArea: { left: 15.5, right: 26.5, top: 28.4, bottom: 27.4 }, variants: { long: { left: 8.5, right: 26.5, top: 34.4, bottom: 38.1 } } },
    frame_206: { textArea: { left: 11.5, right: 32.5, top: 27.4, bottom: 29.7 }, variants: { long: { left: 7.5, right: 28.5, top: 38.5, bottom: 39.5 } } },
    frame_211: { textArea: { left: 13.5, right: 27.5, top: 27.9, bottom: 28.8 }, variants: { long: { left: 8.5, right: 25.5, top: 42.2, bottom: 37.6 } } },
    frame_217: { textArea: { left: 13.5, right: 30.5, top: 30.2, bottom: 29.7 }, variants: { long: { left: 10.5, right: 26.5, top: 39.5, bottom: 40.9 } } },
    frame_218: { textArea: { left: 13.5, right: 31.5, top: 28.4, bottom: 30.2 }, variants: { long: { left: 8.5, right: 28.5, top: 35.3, bottom: 37.6 } } },
  };
  // PR#147マージ直後(本改修開始前)の旧(左右対称)デザインでの実測フォント
  // サイズ(390px My Profile基準ボックス232x70px)。クリーンなorigin/main
  // worktreeで個別に実測して得た値
  const ASYM9_OLD_FONT = {
    frame_005: { short: 16, long: 8 },
    frame_064: { short: 16, long: 8 },
    frame_079: { short: 14, long: 8 },
    frame_087: { short: 12, long: 8 },
    frame_106: { short: 12, long: 8 },
    frame_206: { short: 18, long: 8 },
    frame_211: { short: 15, long: 8 },
    frame_217: { short: 16, long: 8 },
    frame_218: { short: 14, long: 8 },
  };

  // テスト47: 非対称9種のtextArea/textAreaVariantsが本ラウンドの再測定値と
  // 完全一致(旧デザイン向けの対称textAreaVariantsは全フレームで破棄済み)。
  // テスト48: 5文字・12文字いずれでも表示中心がフレーム中心(50%)より
  // 明らかに左側にあり、かつ旧デザインの実測フォントサイズを下回らない
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defsInfo = await page.evaluate((nums) => {
      const out = {};
      for (const num of nums) {
        const def = NameFrameModule.getDefinition(`frame_${num}`);
        out[num] = { textArea: def.textArea, variants: def.textAreaVariants || {} };
      }
      return out;
    }, ASYM9.map((f) => f.num));
    let allMatch = true;
    for (const { num, frameId } of ASYM9) {
      const expected = ASYM9_EXPECTED[frameId];
      const actual = defsInfo[num];
      const areaMatch = JSON.stringify(actual.textArea) === JSON.stringify(expected.textArea);
      const variantsMatch = JSON.stringify(actual.variants) === JSON.stringify(expected.variants);
      if (!areaMatch || !variantsMatch) { allMatch = false; console.log(`テスト47 NG: ${frameId}`, actual); }
    }
    check("テスト47: 非対称9種のtextArea/textAreaVariantsが本ラウンドの再測定値と完全一致(旧対称variantsは破棄済み)", allMatch);

    const refBox = { width: 232, height: 70 };
    const centerInfo = await page.evaluate(({ frames, box }) => {
      const out = {};
      for (const { num, frameId } of frames) {
        const r5 = NameFrameModule.getEffectiveTextArea(frameId, "さくら花子", box.width, box.height, { fontWeight: 800, fontFamily: "sans-serif" });
        const r12 = NameFrameModule.getEffectiveTextArea(frameId, "あいうえおかきくけこさし", box.width, box.height, { fontWeight: 800, fontFamily: "sans-serif" });
        const centerOf = (a) => (a.left + (100 - a.right)) / 2;
        out[num] = { center5: centerOf(r5.area), center12: centerOf(r12.area), font5: r5.fontPx, font12: r12.fontPx, variant5: r5.variant, variant12: r12.variant };
      }
      return out;
    }, { frames: ASYM9, box: refBox });
    let allOffCenter = true;
    let allNoRegression = true;
    const log48 = [];
    for (const { num, frameId } of ASYM9) {
      const c = centerInfo[num];
      log48.push(`No.${num}: center5=${c.center5}% center12=${c.center12}% font5=${c.font5}px(${c.variant5}) font12=${c.font12}px(${c.variant12})`);
      if (c.center5 >= 49 || c.center12 >= 49) { allOffCenter = false; console.log(`テスト48 NG: ${frameId} 中心が左寄りになっていない`, c); }
      const old = ASYM9_OLD_FONT[frameId];
      if (c.font5 < old.short || c.font12 < old.long) { allNoRegression = false; console.log(`テスト48 NG(非劣化): ${frameId}`, c, old); }
    }
    console.log("テスト48 詳細:\n  " + log48.join("\n  "));
    check("テスト48: 非対称9種すべてで、5文字・12文字いずれの表示中心もフレーム中心(50%)より明らかに左側(右装飾を避けた空白領域側)にある", allOffCenter);
    check("テスト48: 非対称9種すべてで、旧(左右対称)デザインの実測フォントサイズを5文字・12文字とも下回らない", allNoRegression);

    await page.close();
  }

  // テスト49: 画像差し替え前から該当フレームを装備済みだった想定の
  // プロフィールが、画像・textArea更新後も再装備・再取得なしで正しく
  // 表示されること(テスト44と同じ考え方、frame_005で代表確認)
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: "frame_005" })], "p1");
    page.on("pageerror", (e) => console.log("PAGE ERROR(テスト49):", e));
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_5"); });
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
    check("テスト49: 旧画像装備済み想定のプロフィールが再装備操作なしでframe_005のまま(nameFrameId不変)", state.nameFrameId === "frame_005");
    check("テスト49: 画像差し替え後も新画像(name_frame_005.webp)が正しく表示される", state.hasCustomFrame && state.imgSrc.includes("name_frame_005.webp"));
    check("テスト49: 画像差し替え後もフォントサイズが正しく計算される(空文字列にならない)", state.fontSize !== "");
    await page.close();
  }

  // テスト50: 非対称9種の新しいtextArea・textAreaVariantsの全候補が、実際の
  // 新画像のアルファチャンネル上で装飾と重なっていない(ピクセル単位の
  // 安全性再検証)
  {
    const { loadAlphaImage, verifyNoOverlap } = require("../tools/nameframe-textarea-pipeline/lib/pixelSearch");
    let allSafe = true;
    for (const { num, frameId } of ASYM9) {
      const img = await loadAlphaImage(path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`));
      const expected = ASYM9_EXPECTED[frameId];
      const areasToCheck = [["textArea(base)", expected.textArea]];
      if (expected.variants.long) areasToCheck.push(["long", expected.variants.long]);
      for (const [label, area] of areasToCheck) {
        const safe = verifyNoOverlap(img, area, 12);
        if (!safe) { allSafe = false; console.log(`テスト50 NG: ${frameId} ${label} が装飾と重なっている`, area); }
      }
    }
    check("テスト50: 非対称9種の新base/long候補すべてが、新画像の装飾(alpha>12)と重ならない(ピクセル単位再検証)", allSafe);
  }

  // テスト51: 非対称9種・C判定8種以外の23種類(優先6種+その他17種類)の
  // 画像ファイルが、PR#147マージ直後からバイト単位で一切変更されていない。
  // 【2026-12改修(中間品質点検C判定8種画像改善)】このテストは元々「非対称
  // 9種以外の31種類」を対象にしていたが、そのうち8種類(065・070・078・
  // 183・195・207・212・213)は本改修で意図的に画像を差し替えた対象その
  // ものになったため、対象から除外した(除外した8種類の不変性確認は
  // テスト53に引き継いでいる)
  {
    const crypto = require("crypto");
    const OTHER23_SHA256 = {
      "name_frame_006.webp": "586db13452710d52776fbedba7bb366b3776980ffc4cdc65fa60b94e2b4f1290",
      "name_frame_007.webp": "ee94dc7af405bfeadd8fae32eb59bcc08dee5815e7c2c834dcc4b564083599b4",
      "name_frame_029.webp": "1dbebc425120919d9fa589d4bdf3d2cd4e3be257db921e3f87bbcf37c3b907db",
      "name_frame_039.webp": "6928b5b5fa8a04923e586eab8885478536db45a14daed82b982c6d2735d7e56b",
      "name_frame_049.webp": "3c10268a291e102c9ec2470bb5d478967bca45a3ebbd1eebfc80e80e811259b1",
      "name_frame_059.webp": "7cc9a22ed605d9e08ff396fa91a02f58ea1970efcfa009388a21fa0cde383ff8",
      "name_frame_062.webp": "ac7cbb4fbfae30886cb50d8b49223ddbde7089048ef6edfa3cbd64c010c02e7a",
      "name_frame_071.webp": "f94a38d1b704287f2ff894aa436f3b81b6e0107aa0b9c47ca6d2ef1f7a298833",
      "name_frame_074.webp": "430e7c8d77a2a3db5e315d3f02977f6c0ef73d865ebd9c1968c510238a03950d",
      "name_frame_112.webp": "beec95a1fa4f33337fb5c5e8dc89494514227011c8ede33025c9d69483a8b719",
      "name_frame_130.webp": "7979c3e779da5161f4ed6903060c599c3c2c4bacfe519dc4fb253d864bbb5416",
      "name_frame_142.webp": "45d1c7d11452e2560f1b606e8ac703e38dbfb80a0efafa396ad91f61922ac0cf",
      "name_frame_158.webp": "bd7424e41d0bfcc1fa1959233a5460c2cfc663b0c0269612df3d9f41483f93b8",
      "name_frame_187.webp": "7cb752a7a4b9d8ef6229165e1b5689d58e4413d3ba088d7de90da7341ed25af8",
      "name_frame_188.webp": "d74f0609e3e0e8bc562b6f2fb8312b268626dd8f3d2da216349cc9306f90e022",
      "name_frame_192.webp": "ca1477784b4b180375311862d55b843f9e1454640dcac4c22c64ffa296cf1e77",
      "name_frame_193.webp": "d8e57e891a63b0a4d260ff2c183d57e3cdec4bea64a426acc0a6aabb7eebd0be",
      "name_frame_194.webp": "3a223a4453372e571e855c78228a0c20962a2ea3c0b394ee866b5bd37a652db0",
      "name_frame_196.webp": "171b016ba3dd1ce04de69c30bd62c48c26d1b8a150aaa01405a3233d040c974a",
      "name_frame_197.webp": "08f79bdc29b851b90740df485a112bfae38205245563922b43c3510bf1a2d7d0",
      "name_frame_198.webp": "484ad15b3785b723bd5f504c679f1a28b1e1c0f39806d5e28aecdf82dc1c5060",
      "name_frame_214.webp": "bb7a0d7344fc4b4339282a1d8b6b757a09842a563948dc22d82e9cafc36b12a1",
      "name_frame_216.webp": "e9524a21487885b37e13c4a79883e8fff5af518485ed7a7f91b69b79489ec22e",
    };
    const assetDir = path.join(ROOT, "assets", "nameframes");
    let unexpectedlyChanged = [];
    for (const [f, expectedHash] of Object.entries(OTHER23_SHA256)) {
      const content = fs.readFileSync(path.join(assetDir, f));
      const actualHash = crypto.createHash("sha256").update(content).digest("hex");
      if (actualHash !== expectedHash) unexpectedlyChanged.push(f);
    }
    check("テスト51: 非対称9種・C判定8種以外の23種類の画像ファイルが本ラウンド開始前からバイト単位で完全不変(SHA-256一致)", unexpectedlyChanged.length === 0 && Object.keys(OTHER23_SHA256).length === 23);
    if (unexpectedlyChanged.length) console.log("テスト51 NG(意図しない画像変更):", unexpectedlyChanged);
  }

  // テスト52: PR#148で改善した非対称9種類(No.005/064/079/087/106/206/211/
  // 217/218)が、本ラウンド(C判定8種画像改善)によって一切影響を受けていない
  // ことを明示的に確認する。画像バイナリのSHA-256一致に加え、実際の
  // getEffectiveTextAreaを呼び出し、5文字・12文字の実測フォントサイズが
  // PR#148マージ直後と完全に同一であることも確認する(ユーザー指定の
  // 明示確認事項)
  {
    const crypto = require("crypto");
    const ASYM9_SHA256 = {
      "name_frame_005.webp": "5d5a3b999313ef9525a974fe3657bc94e1af4c887cc5166fc24c80a2cc8b7f81",
      "name_frame_064.webp": "90914da63fd3e0320b80f27f7087647b10846d6c37af2ca0d46813ed69d70b87",
      "name_frame_079.webp": "46196889d70397f4a2b1444bd1c0e880a9f4326d9094227f63f8f4b4ce1dc813",
      "name_frame_087.webp": "49104c005bd308df560d676c583a3c3a35ce20afd6d5f2362408c49fc0b366c6",
      "name_frame_106.webp": "cca4b81f86cb256bcb7459400c2e98fc43ead7c99f5c79c6679a65333776db80",
      "name_frame_206.webp": "1e93b5f08c5090042c3025436781acb81ea4b97f92000b459f3f7df10c1087ae",
      "name_frame_211.webp": "8944e05901fc2bfc2434b638b3ec5ce9283c6d737fcc2fe5706d3937fdd4c6cf",
      "name_frame_217.webp": "27e40cd0e012effd81d6ba99708d6ca66243247d72e788e88a5c6ab3fbd9ce4d",
      "name_frame_218.webp": "7c1fa10e17b996750f766051528fae7177c201a4c6846a5686fe56938a572e6b",
    };
    const assetDir = path.join(ROOT, "assets", "nameframes");
    let unexpectedlyChanged = [];
    for (const [f, expectedHash] of Object.entries(ASYM9_SHA256)) {
      const content = fs.readFileSync(path.join(assetDir, f));
      const actualHash = crypto.createHash("sha256").update(content).digest("hex");
      if (actualHash !== expectedHash) unexpectedlyChanged.push(f);
    }
    check("テスト52: PR#148の非対称9種類の画像ファイルが本ラウンドでバイト単位で完全不変(SHA-256一致)", unexpectedlyChanged.length === 0);

    // 【既知のテスト課題5件修正(2026-12)】以前はPR#148マージ直後に実測記録
    // した固定のフォントサイズ値(例: frame_218のlong=11px)をそのまま期待値
    // としていたが、これはテキスト描画の実行環境(フォントレンダリング)に
    // 依存する実測値であり、環境によって12pxが正しい場合もある
    // (固定値のまま要求仕様を満たさなくなる)。そのため、本番の
    // measureTextWidthPx呼び出しには依存しない独立したCanvas計測
    // (computeIndependentMaxFontPx、helpers参照)で、固定された正式
    // textArea・textAreaVariants候補領域を基準に、横幅・縦幅の両条件を
    // 満たす最大フォントサイズをその場で算出し、本番の
    // getEffectiveTextAreaの結果と突き合わせる。固定の期待値(magic
    // number)は一切使わない
    const page = await browser.newPage();
    await page.goto(base, { waitUntil: "load" });
    const names = { short: "さくら花子", long: "あいうえおかきくけこさし" };
    const fontOpts = { fontWeight: 800, fontFamily: "sans-serif" };
    const fontResult = [];
    for (const { num, frameId } of ASYM9) {
      for (const [key, name] of Object.entries(names)) {
        const expectedFontPx = await computeIndependentMaxFontPx(page, frameId, name, 232, 70, fontOpts);
        const actual = await page.evaluate(
          ({ frameId, name, fontOpts }) => NameFrameModule.getEffectiveTextArea(frameId, name, 232, 70, fontOpts).fontPx,
          { frameId, name, fontOpts }
        );
        if (actual !== expectedFontPx) fontResult.push({ frameId, key, expected: expectedFontPx, actual });
      }
    }
    check("テスト52: PR#148の非対称9種類すべてで、5文字・12文字の実測フォントサイズが、独立計測で算出した横幅・縦幅両条件を満たす最大値と一致する", fontResult.length === 0);
    if (fontResult.length) console.log("テスト52 NG(フォントサイズ差異):", fontResult);
    await page.close();
  }


  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
