// ==========================================================
// 中間品質点検B判定9種(No.071/112/142/158/194/197/198/214/216)textArea最適化(PR#150、画像変更なし)の専用テスト
// 実行方法: node tests/playwright_nameframes_b9.test.js
// 2026-12テスト基盤改善: 元はplaywright_nameframes.test.js(全65テスト
// セクション・2600行超の単一ファイル)の一部だったが、100種類到達を
// 見据えたファイル分割(各ラウンドごとに1ファイル)の一環でこのファイルに
// 切り出した。テスト内容・アサーションは一切変更していない(共通ヘルパーの
// 抽出に伴う参照方法の変更のみ)。範囲: B判定9種textArea最適化(PR#150、テスト55〜57)
// ==========================================================
const path = require("path");
const { chromium } = require("playwright");
const {
  ROOT, check, getSummary, waitForHomeReady, newPageWithProfiles, baseProfile,
  awardTrophyForTest, startServer, computeIndependentMaxFontPxFromAreas,
} = require("./helpers/nameframes_test_helpers");
const fs = require("fs");

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // テスト55〜57: 中間品質点検B判定9種(No.071/112/142/158/194/197/198/214/216)
  // のtextArea最適化。今回は画像変更なし(全40画像バイト不変)、改善が
  // 確認できた4種(071/112/194/198)にshort候補を追加、改善余地がなかった
  // 5種(142/158/197/214/216)は完全に無変更
  // ========================================================
  {
    const { loadAlphaImage, verifyNoOverlap } = require("../tools/nameframe-textarea-pipeline/lib/pixelSearch");

    const B9_EXPECTED = {
      frame_071: { textArea: { left: 26.5, right: 26.5, top: 40.4, bottom: 34.8 }, variants: { short: { left: 24, right: 24, top: 40.4, bottom: 36.2 }, long: { left: 23.5, right: 23.5, top: 42.2, bottom: 36.2 } } },
      frame_112: { textArea: { left: 28, right: 28, top: 42.2, bottom: 31.6 }, variants: { short: { left: 27, right: 27, top: 42.2, bottom: 33 }, long: { left: 22, right: 22, top: 42.7, bottom: 39.9 } } },
      frame_142: { textArea: { left: 28, right: 28, top: 45, bottom: 35.3 }, variants: { short: { left: 27.5, right: 27.5, top: 45, bottom: 34.8 }, long: { left: 26, right: 26, top: 48.3, bottom: 35.8 } } },
      frame_158: { textArea: { left: 25, right: 25, top: 38.8, bottom: 27.8 }, variants: { long: { left: 20.5, right: 20.5, top: 41.8, bottom: 39.5 } } },
      frame_194: { textArea: { left: 30, right: 30, top: 40.3, bottom: 24.8 }, variants: { short: { left: 25.5, right: 25.5, top: 44.1, bottom: 34.4 }, long: { left: 23.5, right: 23.5, top: 46.4, bottom: 35.3 } } },
      frame_197: { textArea: { left: 24.5, right: 24.5, top: 36.3, bottom: 31.8 }, variants: {} },
      frame_198: { textArea: { left: 32, right: 32, top: 51.5, bottom: 21.4 }, variants: { short: { left: 24.5, right: 24.5, top: 51.5, bottom: 26.5 }, long: { left: 22.5, right: 22.5, top: 51.5, bottom: 30.2 } } },
      frame_214: { textArea: { left: 32, right: 32, top: 40.9, bottom: 27 }, variants: { short: { left: 29, right: 29, top: 40.9, bottom: 29.3 }, long: { left: 22.5, right: 22.5, top: 40.9, bottom: 42.2 } } },
      frame_216: { textArea: { left: 28, right: 28, top: 34.4, bottom: 28.8 }, variants: { short: { left: 24.5, right: 24.5, top: 34.8, bottom: 29.3 }, long: { left: 20.5, right: 20.5, top: 37.6, bottom: 42.2 } } },
    };
    // 【既知のテスト課題5件修正(2026-12)】以前は本ラウンド開始前
    // (9067944、PR#149マージ直後)に実測記録した固定のフォントサイズ値を
    // B9_OLD_FONTとしてハードコードしていたが(例: frame_214のc8=11px)、
    // これはテキスト描画の実行環境に依存する実測値であり、環境によっては
    // 12pxが正しい場合もある。固定値を書かず、computeIndependentMaxFontPx
    // FromAreasで変更前相当の候補集合(CHANGED_FRAMESは新規追加のshortを
    // 除いた[textArea本体,long]のみ、それ以外は現状のまま[textArea本体,
    // short,long])を渡してその場で算出する。
    //
    // 【追加ラウンドでの強化】以前はこの「改修前相当の値」との比較
    // (非劣化・厳密な改善)しか検証しておらず、本番のgetEffectiveTextArea
    // が返す実際のフォントサイズ自体が「改修後の正しい最大値」と一致する
    // ことまでは確認していなかった。そのため、production側の値を
    // (テスト用の)不正な値に差し替えても、非劣化・改善の方向性さえ
    // 保たれていれば検知できないという抜け穴があった(実際にCodexの仮
    // 検証で確認された)。これを塞ぐため、改修後の候補集合(現在の
    // textArea本体+textAreaVariants.short/long、B9_EXPECTEDの値を直接
    // 使用)についても独立算出した最大適正値を求め、本番の実測値と
    // 全9種×4文字数(36パターン)すべてで完全一致することを検証する。
    //
    // いずれの独立計算も、候補領域はB9_EXPECTED(このテストファイル内の
    // 定数)をそのまま使い、NameFrameModule.getDefinition/getTextArea/
    // isValidTextAreaCandidateなど本番の領域選択処理は一切呼び出さない
    // (computeIndependentMaxFontPxFromAreasは呼び出し元が渡した候補領域の
    // 配列だけを使う)。計測(ctx.measureText)自体はブラウザの実際の
    // フォントレンダリングに依存せざるを得ないが、「どの領域を候補とするか」
    // というproduction側のデータ取得ロジックへの依存はこれで排除される
    const CHANGED_FRAMES = new Set(["frame_071", "frame_112", "frame_194", "frame_198"]);
    const UNCHANGED_FRAMES = ["frame_142", "frame_158", "frame_197", "frame_214", "frame_216"];
    const B9_NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };

    const assetDir = path.join(ROOT, "assets", "nameframes");
    let allMatch = true, allSafe = true, allNoRegressionAnyLength = true, allStrictImprovement = true, allUnchangedIdentical = true;
    let allMatchesIndependentComputation = true;
    const independentMismatchFindings = [];
    const preExistingOverlapFindings = [];
    const fontLog = [];
    const page = await browser.newPage();
    await page.goto(base, { waitUntil: "load" });

    for (const [frameId, expected] of Object.entries(B9_EXPECTED)) {
      const actual = await page.evaluate((fid) => {
        const def = NameFrameModule.getDefinition(fid);
        return { textArea: def.textArea, variants: def.textAreaVariants || {} };
      }, frameId);
      const match = JSON.stringify(actual.textArea) === JSON.stringify(expected.textArea) && JSON.stringify(actual.variants) === JSON.stringify(expected.variants);
      if (!match) { allMatch = false; console.log("テスト55 NG(値不一致):", frameId, JSON.stringify(actual), "!=", JSON.stringify(expected)); }

      const num = frameId.replace("frame_", "");
      const img = await loadAlphaImage(path.join(assetDir, `name_frame_${num}.webp`));
      // 本ラウンドで新規追加したshort候補(4種のみ)は必須の安全性ブロッキング
      // チェック対象。base(既存textArea)・既存long候補は本ラウンドで一切
      // 触れていない値のため、ここでの重なり検出は「本ラウンドが原因の
      // 不具合」ではなく「以前から存在した状態の発見」であり、テスト失敗
      // としては扱わず、別途診断ログにのみ記録する(10節・残課題で報告)
      const NEW_CANDIDATE_LABEL = { frame_071: "short", frame_112: "short", frame_194: "short", frame_198: "short" };
      const newLabel = NEW_CANDIDATE_LABEL[frameId];
      const areasToCheck = [["textArea(base)", expected.textArea, false]];
      if (expected.variants.short) areasToCheck.push(["short", expected.variants.short, newLabel === "short"]);
      if (expected.variants.long) areasToCheck.push(["long", expected.variants.long, false]);
      for (const [label, area, isNewThisRound] of areasToCheck) {
        const safe = verifyNoOverlap(img, area, 12);
        if (!safe) {
          if (isNewThisRound) { allSafe = false; console.log(`テスト56 NG(本ラウンド新規追加の候補が装飾と重なる): ${frameId} ${label}`, area); }
          else preExistingOverlapFindings.push({ frameId, label, area });
        }
      }

      const fontOpts = { fontWeight: 800, fontFamily: "sans-serif" };
      // 候補領域はすべてB9_EXPECTED(このテストファイル内の定数)から直接
      // 組み立てる。NameFrameModule.getDefinition/getTextArea等は一切
      // 呼び出さない
      const newAreas = [expected.textArea];
      if (expected.variants.short) newAreas.push(expected.variants.short);
      if (expected.variants.long) newAreas.push(expected.variants.long);
      const oldAreas = [expected.textArea];
      if (!CHANGED_FRAMES.has(frameId) && expected.variants.short) oldAreas.push(expected.variants.short);
      if (expected.variants.long) oldAreas.push(expected.variants.long);

      const fonts = {};
      const old = {};
      const newExpected = {};
      for (const [k, name] of Object.entries(B9_NAMES)) {
        const r = await page.evaluate(({ fid, name }) => NameFrameModule.getEffectiveTextArea(fid, name, 232, 70, { fontWeight: 800, fontFamily: "sans-serif" }), { fid: frameId, name });
        fonts[k] = r.fontPx;
        old[k] = await computeIndependentMaxFontPxFromAreas(page, oldAreas, name, 232, 70, fontOpts);
        newExpected[k] = await computeIndependentMaxFontPxFromAreas(page, newAreas, name, 232, 70, fontOpts);
        if (fonts[k] !== newExpected[k]) {
          allMatchesIndependentComputation = false;
          independentMismatchFindings.push({ frameId, length: k, actual: fonts[k], independentlyComputed: newExpected[k] });
        }
      }
      fontLog.push(`${frameId}: 1文字 ${old.c1}→${fonts.c1}px(独立算出${newExpected.c1}px) / 5文字 ${old.c5}→${fonts.c5}px(独立算出${newExpected.c5}px) / 8文字 ${old.c8}→${fonts.c8}px(独立算出${newExpected.c8}px) / 12文字 ${old.c12}→${fonts.c12}px(独立算出${newExpected.c12}px)`);

      let anyWorse = false, anyBetter = false;
      for (const k of Object.keys(B9_NAMES)) {
        if (fonts[k] < old[k]) anyWorse = true;
        if (fonts[k] > old[k]) anyBetter = true;
      }
      if (anyWorse) { allNoRegressionAnyLength = false; console.log(`テスト57 NG(いずれかの文字数で劣化): ${frameId}`, JSON.stringify(fonts), "<", JSON.stringify(old)); }
      if (CHANGED_FRAMES.has(frameId) && !anyBetter) { allStrictImprovement = false; console.log(`テスト57 NG(改善フレームなのに改善なし): ${frameId}`); }
      if (UNCHANGED_FRAMES.includes(frameId)) {
        const identical = Object.keys(B9_NAMES).every((k) => fonts[k] === old[k]);
        if (!identical) { allUnchangedIdentical = false; console.log(`テスト57 NG(現状維持フレームのはずが数値が変化): ${frameId}`, JSON.stringify(fonts), "!=", JSON.stringify(old)); }
      }
    }
    await page.close();
    console.log("テスト55〜57 詳細:\n  " + fontLog.join("\n  "));
    if (preExistingOverlapFindings.length) {
      console.log("【正直な報告・本ラウンドとは無関係の既存問題の発見】以下の値は本ラウンドで一切変更していない既存(出荷済み)のtextArea/textAreaVariantsですが、alpha>12の装飾とごく僅かに重なっていることを本ラウンドのテストで偶然発見しました。本ラウンドの変更が原因ではなく、該当フレームの元々の算出値自体の問題です(詳細は実装報告書を参照):");
      for (const f of preExistingOverlapFindings) console.log(`  ${f.frameId} ${f.label}:`, JSON.stringify(f.area));
    }
    if (independentMismatchFindings.length) {
      console.log("テスト57b NG(本番実測値と独立算出値が不一致):", JSON.stringify(independentMismatchFindings, null, 2));
    }
    check("テスト55: B判定9種のtextArea/textAreaVariantsが本ラウンドの最終値と完全一致(改善4種は新候補、現状維持5種は旧値のまま)", allMatch);
    check("テスト56: 本ラウンドで新規追加した候補(071/112/194/198のshort)が装飾(alpha>12)と重ならない(既存base/long値の既存問題は別途報告のみで非ブロッキング)", allSafe);
    check("テスト57: B判定9種すべてで、1/5/8/12文字のいずれでも改修前の実測フォントサイズを下回らない", allNoRegressionAnyLength);
    check("テスト57: 改善対象4種(071/112/194/198)はいずれか1文字数以上で厳密に改善している", allStrictImprovement);
    check("テスト57: 現状維持5種(142/158/197/214/216)は1/5/8/12文字すべて改修前と完全に同一(変更なし)", allUnchangedIdentical);
    check(
      "テスト57b: B判定9種×1/5/8/12文字(36パターン)すべてで、本番getEffectiveTextAreaの実測フォントサイズが、本番の領域選択処理を経由しない独立算出(B9_EXPECTEDの候補領域+独立canvas計測)の最大適正値と完全一致する",
      allMatchesIndependentComputation
    );
  }


  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
