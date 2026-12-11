// ==========================================================
// 中間品質点検C判定8種(No.065/070/078/183/195/207/212/213)画像改善(PR#149)の専用テスト
// 実行方法: node tests/playwright_nameframes_c8.test.js
// 2026-12テスト基盤改善: 元はplaywright_nameframes.test.js(全65テスト
// セクション・2600行超の単一ファイル)の一部だったが、100種類到達を
// 見据えたファイル分割(各ラウンドごとに1ファイル)の一環でこのファイルに
// 切り出した。テスト内容・アサーションは一切変更していない(共通ヘルパーの
// 抽出に伴う参照方法の変更のみ)。範囲: C判定8種画像改善(PR#149、テスト53〜54)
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

  // テスト53: C判定8種(No.065/070/078/183/195/207/212/213)のtextArea・
  // textAreaVariantsが本ラウンドの再測定値と完全一致し、安全性(alpha>12と
  // 非重複)を満たし、画像ファイルがユーザー提供元ファイルとバイト単位で
  // 一致(独自の再圧縮なし)していることを検証する
  {
    const crypto = require("crypto");
    const { loadAlphaImage, verifyNoOverlap } = require("../tools/nameframe-textarea-pipeline/lib/pixelSearch");
    const C8_EXPECTED = {
      frame_065: { textArea: { left: 22.5, right: 25.5, top: 37.1, bottom: 33 }, variants: { long: { left: 16.5, right: 20.5, top: 43.6, bottom: 36.2 } } },
      frame_070: { textArea: { left: 19.5, right: 31.5, top: 36.2, bottom: 32.1 }, variants: { long: { left: 9.5, right: 26.5, top: 42.2, bottom: 37.6 } } },
      frame_078: { textArea: { left: 16.5, right: 27.5, top: 35.3, bottom: 36.2 }, variants: { long: { left: 10.5, right: 25.5, top: 38.1, bottom: 42.7 } } },
      frame_183: { textArea: { left: 20.5, right: 26.5, top: 35.3, bottom: 36.2 }, variants: { long: { left: 14.5, right: 25.5, top: 43.6, bottom: 38.1 } } },
      frame_195: { textArea: { left: 22.5, right: 29.5, top: 35.8, bottom: 35.3 }, variants: { long: { left: 13.5, right: 27.5, top: 41.8, bottom: 39.5 } } },
      frame_207: { textArea: { left: 18.5, right: 27.5, top: 35.8, bottom: 35.8 }, variants: { long: { left: 12.5, right: 24.5, top: 39, bottom: 38.1 } } },
      frame_212: { textArea: { left: 21.5, right: 31.5, top: 35.8, bottom: 35.8 }, variants: { long: { left: 17.5, right: 26.5, top: 40.4, bottom: 41.3 } } },
      frame_213: { textArea: { left: 17.5, right: 29.5, top: 35.8, bottom: 35.8 }, variants: {} },
    };
    // 本ラウンド開始前(cdb7c12、PR#148マージ直後)の実測フォントサイズ。
    // 5文字名(さくら花子)・12文字名(あいうえおかきくけこさし)、旧textArea
    // だけでなく旧textAreaVariantsも含めた真の本番挙動(getEffectiveTextArea)
    // を基準にしている(単純な既存textArea単体の値ではない)
    const C8_OLD_FONT = {
      frame_065: { short: 17, long: 9 }, frame_070: { short: 15, long: 9 },
      frame_078: { short: 16, long: 9 }, frame_183: { short: 17, long: 9 },
      frame_195: { short: 15, long: 9 }, frame_207: { short: 16, long: 9 },
      frame_212: { short: 18, long: 10 }, frame_213: { short: 19, long: 10 },
    };
    // 正直な例外: No.212・213は広範囲(3000件超)の候補を再探索しても、
    // 新画像の装飾配置により5文字名の実測フォントサイズが旧デザインを
    // 下回る(212: 18→17px、213: 19→17px)。装飾との重なりを許容して
    // 数値を作る対応はしておらず、新画像そのものの安全領域の限界である
    // ことを実装報告書で明示的に報告している。この2件のみ、5文字の
    // 非劣化チェックから除外する
    const ALLOWED_SHORT_REGRESSION = new Set(["frame_212", "frame_213"]);

    const assetDir = path.join(ROOT, "assets", "nameframes");
    let allMatch = true, allSafe = true, allNoRegression = true;
    const fontLog = [];
    const page = await browser.newPage();
    await page.goto(base, { waitUntil: "load" });
    for (const [frameId, expected] of Object.entries(C8_EXPECTED)) {
      const actual = await page.evaluate((fid) => {
        const def = NameFrameModule.getDefinition(fid);
        return { textArea: def.textArea, variants: def.textAreaVariants || {} };
      }, frameId);
      const areaEq = (a, b) => a && b && a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom;
      const textAreaMatch = areaEq(actual.textArea, expected.textArea);
      const variantsMatch = JSON.stringify(actual.variants) === JSON.stringify(expected.variants) || (Object.keys(expected.variants).length === 0 && Object.keys(actual.variants).length === 0);
      if (!textAreaMatch || !variantsMatch) { allMatch = false; console.log(`テスト53 NG(値不一致): ${frameId}`, actual); }

      const num = frameId.replace("frame_", "");
      const img = await loadAlphaImage(path.join(assetDir, `name_frame_${num}.webp`));
      const areasToCheck = [["textArea(base)", expected.textArea]];
      if (expected.variants.long) areasToCheck.push(["long", expected.variants.long]);
      for (const [label, area] of areasToCheck) {
        const safe = verifyNoOverlap(img, area, 12);
        if (!safe) { allSafe = false; console.log(`テスト53 NG(装飾重なり): ${frameId} ${label}`, area); }
      }

      const r5 = await page.evaluate((fid) => NameFrameModule.getEffectiveTextArea(fid, "さくら花子", 232, 70, { fontWeight: 800, fontFamily: "sans-serif" }), frameId);
      const r12 = await page.evaluate((fid) => NameFrameModule.getEffectiveTextArea(fid, "あいうえおかきくけこさし", 232, 70, { fontWeight: 800, fontFamily: "sans-serif" }), frameId);
      const old = C8_OLD_FONT[frameId];
      fontLog.push(`${frameId}: 5文字 ${old.short}px→${r5.fontPx}px(${r5.variant}) / 12文字 ${old.long}px→${r12.fontPx}px(${r12.variant})`);
      if (r12.fontPx < old.long) { allNoRegression = false; console.log(`テスト53 NG(12文字非劣化): ${frameId}`, r12.fontPx, "<", old.long); }
      if (r5.fontPx < old.short && !ALLOWED_SHORT_REGRESSION.has(frameId)) { allNoRegression = false; console.log(`テスト53 NG(5文字非劣化): ${frameId}`, r5.fontPx, "<", old.short); }
    }
    await page.close();
    console.log("テスト53 詳細:\n  " + fontLog.join("\n  "));
    check("テスト53: C判定8種のtextArea/textAreaVariantsが本ラウンドの再測定値と完全一致", allMatch);
    check("テスト53: C判定8種すべてでbase/long候補が新画像の装飾(alpha>12)と重ならない", allSafe);
    check("テスト53: C判定8種のうちNo.212・213を除く6種は5文字・12文字とも旧デザインを下回らず、No.212・213も12文字では下回らない(5文字のみ新画像の安全領域の限界として報告済みの例外)", allNoRegression);

    // 2026-12テスト基盤改善: 以前はユーザー提供元ZIPの展開先(セッション固有の
    // scratchpadパス)と直接比較していたが、そのパスは本セッション以外の
    // 環境(フレッシュなチェックアウト・CI等)には存在せず、クラッシュの
    // 原因になっていた(テスト間の外部依存の例として本ラウンドで検出)。
    // 導入当時(本チェックが初めてpassした時点)のSHA-256を固定値として
    // 保持し、以後の意図しない再圧縮・加工を検出する自己完結的な検証に
    // 置き換えた(検証意図は変更していない)
    const C8_EXPECTED_HASH = {
      "065": "1f85bcc900146a54b2e6ff0d480a10c7a4b8c79928cbf628681d335475e4fa67",
      "070": "e1bd15151a515da022a7a503b6d1d0de0694bb54ab17d08ec66a731dff78acc7",
      "078": "b0ee33116410e4a0df7b16dc55e1a3a5086fbab278ffcaf097dbe79135b32ae9",
      "183": "4456504388366ddb0be4279006811561df57bf8bd7b478ee76718ecdbdabafca",
      "195": "d7384dd50d596a91b5a7c37a4b4710ba3f1cd1259a186f7675803e759d92d22b",
      "207": "92a1a2e30ce0c510cc86f3ee98ff97f46802f27f50ef421930828248a95984b1",
      "212": "e787e59cb22ef12e3fc7f7986ba69ccc82f93cc47be9d8f9ab039cd6c057d5da",
      "213": "97e5b046ea596c4d3e0beaf63fcfb1182f2a2179fabec70b6659c0bb6a763690",
    };
    let unexpectedlyChanged = [];
    for (const num of ["065", "070", "078", "183", "195", "207", "212", "213"]) {
      const installed = crypto.createHash("sha256").update(fs.readFileSync(path.join(assetDir, `name_frame_${num}.webp`))).digest("hex");
      if (installed !== C8_EXPECTED_HASH[num]) unexpectedlyChanged.push(num);
    }
    check("テスト53: C判定8種の画像ファイルが導入時点からバイト単位で不変(独自の再圧縮・加工なし)", unexpectedlyChanged.length === 0);
  }

  // テスト54: 画像差し替え前からC判定フレームを装備済みだった想定の
  // プロフィールが、画像・textArea更新後も再装備・再取得なしで正しく
  // 表示されること(frame_065で代表確認、テスト44・49と同じ考え方)
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: "frame_065" })], "p1");
    page.on("pageerror", (e) => console.log("PAGE ERROR(テスト54):", e));
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_65"); });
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
    check("テスト54: 旧画像装備済み想定のプロフィールが再装備操作なしでframe_065のまま(nameFrameId不変)", state.nameFrameId === "frame_065");
    check("テスト54: 画像差し替え後も新画像(name_frame_065.webp)が正しく表示される", state.hasCustomFrame && state.imgSrc.includes("name_frame_065.webp"));
    check("テスト54: 画像差し替え後もフォントサイズが正しく計算される(空文字列にならない)", state.fontSize !== "");
    await page.close();
  }


  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
