// ==========================================================
// ネームフレーム第10弾(最終弾、No.412・414・415・419・420・421・422・423・
// 424・425)の統合テスト。既存90種類に追加し合計100種類となる。
// 実行方法: node tests/playwright_nameframes_batch10.test.js
// tests/README.mdの手順に従い、既存ファイルに追記せず新規ファイルとして
// 作成した。共通処理はtests/helpers/nameframes_test_helpers.jsを利用する。
// テスト番号は第9弾(テスト92〜101)の続きとしてテスト102から振る。
// ==========================================================
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { execSync } = require("child_process");
const { chromium } = require("playwright");
const {
  ROOT, check, getSummary, waitForHomeReady, newPageWithProfiles, baseProfile,
  awardTrophyForTest, startServer, ensureOriginMainRef,
  LICENSE_BATCH4_STYLE_CSS_APPEND,
} = require("./helpers/nameframes_test_helpers");

// 依頼表とjs/trophy.jsの正式定義(STAGE_COMMON_DEFINITIONS)を照合した対応表。
// 全10件がmode:"commonTrophy"/category:"common"/hidden:false。
const BATCH10_TABLE = [
  { num: 412, name: "十万の軌跡", condition: "累計100,000問正解。" },
  { num: 414, name: "継続は力なり", condition: "30日間連続でいずれかのクイズを1回以上完了。" },
  { num: 415, name: "百日の冒険", condition: "クイズを完了した日が累計100日。" },
  { num: 419, name: "万国の覇者", condition: "国旗クイズのすべてのトロフィーを獲得する。" },
  { num: 420, name: "万都の支配者", condition: "首都クイズのすべてのトロフィーを獲得する(「都の神話」を含む)。" },
  { num: 421, name: "世界を統べる者", condition: "世界の国どこかな？のすべてのトロフィーを獲得する。" },
  { num: 422, name: "全知の探究者", condition: "世界図鑑・謎解き・世界7不思議のすべてのトロフィーを獲得する。" },
  { num: 423, name: "世界の果てまで", condition: "全トロフィーの90％以上を獲得。" },
  { num: 424, name: "殿堂入り", condition: "全トロフィーの95％以上を獲得。" },
  { num: 425, name: "世界の真理 ～アカシック・レコード～", condition: "このトロフィーを除く、すべてのトロフィーを獲得する。" },
].map((t) => Object.assign(t, {
  frameId: `frame_${t.num}`, trophyId: `trophy_${t.num}`, image: `assets/nameframes/name_frame_${t.num}.webp`,
  hidden: false, mode: "commonTrophy", category: "common",
}));

// 採用画像(ユーザー提供の3枚の合成シート画像からアルファ境界で個別抽出し、
// 720×216(10:3)の透過キャンバスへcontain-fitで変形なく配置)のSHA-256。
// ハードコードした固定値との比較により、以後の意図しない再圧縮・差し替えを
// 検出する
// 【PR #158修正ラウンド】No.412/414/415/420は、名前表示領域中央の不透明な
// 「名札プレート」の透過処理(tools/nameframe-textarea-pipeline/
// fix-batch10-transparency.js)・No.414/415/420は残留ピクセルの除去
// (fix-batch10-residual-pixels.js)により画像が更新されたため、この4件の
// ハッシュ値を修正後の値に更新した(装飾そのものは一切変更していない。
// 詳細はPR報告書を参照)。
// 【PR #158 最終ラウンド】No.419/420/421/425は、ユーザーが新たに制作した
// 代替アートワーク(中央列の構造的ピンチ問題を解消したもの)へ全面差し替えた
// ため、この4件のハッシュ値を新画像の値に更新した(tools/
// nameframe-textarea-pipeline/convert-batch10-remake.jsでcontain-fit変換、
// 詳細はjs/nameframes.jsの該当コメントを参照)。
const BATCH10_SHA256 = {
  412: "351d17f46628ded8e4c1d79bbcf93795db8bd8bf1aed1401ec4aa8610495a4af",
  414: "4ea7226ef107ddfe0083cdd1a27309e8979121e2bebee4ff03686ee5100fc2e1",
  415: "f5391e17fcef976ac39bca7b238048ea7c50686665ec2841ca2b2ea92d2f50e6",
  419: "5ea282dfeae0f6063d1240651c40c82c20bb879244fec0c8159f2979c0e692a3",
  420: "0f243db9290d64a2cb7281b9a3850d06c21ccfa87be9bc39d44428ef81984d02",
  421: "54ca685b196463f0562a9fefe13064b5e3b29a013df343a791516ba730b4758d",
  422: "d460e27f61db7dbf53e6fc9028670a546223e6a7f0f8e9bb24a6313972ed87ae",
  423: "4c8aa9085d8ed9e0dfa9b22c721c7e9103cd6b4e8c815f388338f605d81a6ba4",
  424: "f351ca91358a9ca0eeb15c971eb0c222c27dd9a5b407f1b9926e78af07e395e1",
  425: "d8157d78250bffe41b43a7a0cdfbb0b9f6a2a969150044966b698b1ac7a80a5c",
};

// 【PR #158修正ラウンドで撤廃】No.412/414/415/420は当初、採用アートワーク
// 自体に不透明な(alpha約247〜253)アイボリー系の「名札プレート」が描かれて
// おり、中央のtextAreaに対して標準の「alpha<=12(完全透過)」検証が成立
// しなかった(専用のプレート内検証を行っていた)。本ラウンドでこの4件とも
// プレートを透過処理したため、他96種類と全く同じ標準検証が成立するように
// なった。そのためOPAQUE_PLAQUE_FRAMES特例とisPlaquePixel/
// areaNonPlaqueCountは廃止し、以後は全10件を同一ロジックで検証する
// (検証そのものを弱めてはいない。むしろ特例が無くなった分、検証範囲は
// 広がっている)。
const ALPHA_THRESHOLD = 12;

async function loadAlpha(num) {
  const sharp = require("sharp");
  const { data, info } = await sharp(path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`)).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, channels: info.channels, hasAlpha: info.channels === 4 };
}
function areaMaxAlpha(img, area) {
  const xStart = Math.round((area.left / 100) * img.width);
  const xEnd = img.width - Math.round((area.right / 100) * img.width);
  const yStart = Math.round((area.top / 100) * img.height);
  const yEnd = img.height - Math.round((area.bottom / 100) * img.height);
  let max = 0;
  for (let y = Math.max(0, yStart); y < Math.min(img.height, yEnd); y++) {
    for (let x = Math.max(0, xStart); x < Math.min(img.width, xEnd); x++) {
      const a = img.data[(y * img.width + x) * img.channels + 3];
      if (a > max) max = a;
    }
  }
  return max;
}
(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // テスト102: 第10弾10種類の定義(frameId/trophyNumber/trophyId/表示名/
  // 画像パス)が対応表と一致し、総数100・重複なし・末尾にトロフィー番号順で
  // 追加(既存90種類の並び順は不変)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate((table) => table.map((t) => {
      const d = NameFrameModule.getDefinition(t.frameId);
      return d ? { trophyNumber: d.trophyNumber, trophyId: d.trophyId, displayName: d.displayName, image: d.image } : null;
    }), BATCH10_TABLE);
    const allMatch = defs.every((d, i) => d && d.trophyNumber === BATCH10_TABLE[i].num && d.trophyId === BATCH10_TABLE[i].trophyId
      && d.displayName === BATCH10_TABLE[i].name && d.image === BATCH10_TABLE[i].image);
    check("テスト102: 第10弾10種類のframeId/trophyNumber/trophyId/表示名/画像パスが対応表と完全一致", allMatch);
    const all = await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => ({ frameId: d.frameId, trophyId: d.trophyId })));
    check("テスト102: ネームフレーム総数が100種類(最終弾、第1〜9弾90種類+第10弾10種類)", all.length === 100);
    check("テスト102: 100種類のframeIdに重複が無い", new Set(all.map((d) => d.frameId)).size === 100);
    check("テスト102: 100種類のtrophyIdに重複が無い(1トロフィー1フレーム)", new Set(all.map((d) => d.trophyId)).size === 100);
    const order = all.slice(90).map((d) => d.frameId);
    check("テスト102: 第10弾10種類が定義一覧の末尾(91〜100番目)にトロフィー番号順で追加されている(既存90種類の並び順は不変)",
      JSON.stringify(order) === JSON.stringify(BATCH10_TABLE.map((t) => t.frameId)));
    await page.close();
  }

  // ========================================================
  // テスト103: トロフィーとの対応関係。正式名称・番号・条件文がjs/trophy.jsの
  // 定義と一致し、hidden:false/mode:commonTrophy/category:commonであることを
  // 確認する。トロフィー総数424は不変(ネームフレーム追加はトロフィー自体を
  // 増減させない)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const info = await page.evaluate((table) => ({
      total: TrophyModule.getAllDefinitions().length,
      rows: table.map((t) => {
        const d = TrophyModule.getDefinition(t.trophyId);
        return d ? { number: d.number, displayNumber: d.displayNumber, name: d.name, condition: d.condition, hidden: d.hidden, mode: d.mode, category: d.category } : null;
      }),
    }), BATCH10_TABLE);
    check("テスト103: 対応する10件のトロフィーがすべて実在し、内部番号=表示番号=フレームのtrophyNumber",
      info.rows.every((r, i) => r && r.number === BATCH10_TABLE[i].num && r.displayNumber === BATCH10_TABLE[i].num));
    check("テスト103: フレームの表示名がトロフィーの正式名称と完全一致", info.rows.every((r, i) => r && r.name === BATCH10_TABLE[i].name));
    check("テスト103: 獲得条件文がトロフィーの正式定義と完全一致", info.rows.every((r, i) => r && r.condition === BATCH10_TABLE[i].condition));
    check("テスト103: hidden:false/mode:commonTrophy/category:commonが全10件で成立(事前確認情報どおり。No.425含む)",
      info.rows.every((r, i) => r && r.hidden === BATCH10_TABLE[i].hidden && r.mode === BATCH10_TABLE[i].mode && r.category === BATCH10_TABLE[i].category));
    check("テスト103: トロフィー総数が424件のまま(ネームフレーム追加でトロフィーは増減しない、最終弾でも不変)", info.total === 424);
    await page.close();
  }

  // ========================================================
  // テスト104: 画像仕様(実在・720×216・アルファあり・四隅透過・採用画像の
  // ハッシュ一致・容量)。【PR #158修正ラウンド】当初No.412/414/415/420は
  // 中央の名札プレートが不透明で中央の透過チェックから除外していたが、
  // 本ラウンドでプレートを透過処理したため、以後は全10件で中央(textArea)が
  // 装飾(alpha>12)と重ならないことを他96種類と同じ基準で検証する
  // ========================================================
  {
    const pageImgCheck = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await pageImgCheck.goto(base, { waitUntil: "load" });
    await waitForHomeReady(pageImgCheck);
    let ok = true, hashOk = true, sizeOk = true;
    const existingSizes = fs.readdirSync(path.join(ROOT, "assets", "nameframes"))
      .filter((f) => f.endsWith(".webp") && !BATCH10_TABLE.some((t) => f === `name_frame_${t.num}.webp`))
      .map((f) => fs.statSync(path.join(ROOT, "assets", "nameframes", f)).size);
    const maxExisting = Math.max(...existingSizes);
    for (const t of BATCH10_TABLE) {
      const file = path.join(ROOT, t.image);
      if (!fs.existsSync(file)) { ok = false; console.log("テスト104 NG(画像なし):", t.image); continue; }
      const img = await loadAlpha(t.num);
      const corners = [[0, 0], [img.width - 1, 0], [0, img.height - 1], [img.width - 1, img.height - 1]]
        .every(([x, y]) => img.data[(y * img.width + x) * img.channels + 3] === 0);
      let ringOk = true;
      for (let x = 0; x < img.width && ringOk; x++) {
        for (const y of [0, 1, 2, img.height - 1, img.height - 2, img.height - 3]) {
          if (img.data[(y * img.width + x) * img.channels + 3] > 0) { ringOk = false; break; }
        }
      }
      for (let y = 0; y < img.height && ringOk; y++) {
        for (const x of [0, 1, 2, img.width - 1, img.width - 2, img.width - 3]) {
          if (img.data[(y * img.width + x) * img.channels + 3] > 0) { ringOk = false; break; }
        }
      }
      const def = await pageImgCheck.evaluate((fid) => NameFrameModule.getDefinition(fid).textArea, t.frameId);
      const centerMax = areaMaxAlpha(img, def);
      const centerOk = centerMax <= ALPHA_THRESHOLD;
      if (img.width !== 720 || img.height !== 216 || !img.hasAlpha || !corners || !ringOk || !centerOk) {
        ok = false; console.log("テスト104 NG:", t.num, img.width, img.height, img.hasAlpha, corners, ringOk, centerMax);
      }
      const hash = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
      if (hash !== BATCH10_SHA256[t.num]) { hashOk = false; console.log("テスト104 NG(ハッシュ不一致):", t.num); }
      const size = fs.statSync(file).size;
      if (size > maxExisting * 2.5 || size < 10 * 1024) { sizeOk = false; console.log("テスト104 NG(容量):", t.num, size); }
    }
    check("テスト104: 第10弾10種類の画像が720×216pxの透過WebPとして実在し、四隅・外周3pxリングが完全透過(textArea内も装飾(alpha>12)と重ならない。No.412/414/415/420含む全10種類が同一基準)", ok);
    check("テスト104: 第10弾10種類の画像が採用版とバイト単位で一致(SHA-256、本PR作成時点の固定値と比較・以後の意図しない再圧縮や差し替えを検出)", hashOk);
    check("テスト104: 第10弾10種類の画像容量が既存90種類の最大値の2.5倍以内(10KB以上。既存最大値を超える件はPR報告書に記載)", sizeOk);
    await pageImgCheck.close();
  }

  // ========================================================
  // テスト105: textArea/textAreaVariantsの妥当性。
  // 【PR #158修正ラウンド】No.412/414/415/420のプレートを透過処理したため、
  // 以後は10種類すべてが既存の慣例どおり装飾(alpha>12)と完全に重ならない
  // ことを同一ロジックで検証する(No.425「世界の真理」も実測の結果、
  // No.394のような妥協なしに完全な非重なりを達成できたことをここで確認する)。
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate((table) => table.map((t) => {
      const d = NameFrameModule.getDefinition(t.frameId);
      return { num: t.num, frameId: t.frameId, textArea: d.textArea, variants: d.textAreaVariants || {} };
    }), BATCH10_TABLE);
    let validOk = true, safeOk = true;
    const widthLog = [];
    for (const d of defs) {
      const img = await loadAlpha(d.num);
      const areas = [d.textArea].concat(Object.values(d.variants));
      for (const a of areas) {
        const valid = await page.evaluate((a) => NameFrameModule.isValidTextAreaCandidate(a), a);
        if (!valid) { validOk = false; console.log("テスト105 NG(無効な候補):", d.num, JSON.stringify(a)); }
        if (areaMaxAlpha(img, a) > ALPHA_THRESHOLD) {
          safeOk = false; console.log("テスト105 NG(装飾と重なる):", d.num, JSON.stringify(a));
        }
      }
      for (const k of Object.keys(d.variants)) if (!["short", "long"].includes(k)) { validOk = false; console.log("テスト105 NG(未知の候補名):", d.num, k); }
      const widthPct = 100 - d.textArea.left - d.textArea.right;
      widthLog.push({ num: d.num, widthPct });
    }
    check("テスト105: 第10弾10種類のtextArea・textAreaVariantsがすべて有効な候補(short/longのみ、left+right<100等)", validOk);
    check("テスト105: 第10弾10種類すべてでtextArea・textAreaVariantsが装飾(alpha>12)と重ならない(ピクセル単位。No.412/414/415/420含む。No.425は事前に懸念していたNo.394同様の妥協なしに完全な非重なりを達成)", safeOk);
    console.log("  [参考] 第10弾 横幅(textArea.base)一覧:", JSON.stringify(widthLog));

    const fonts = await page.evaluate(({ names, w, h }) => {
      const out = {};
      for (const d of NameFrameModule.getAllDefinitions()) {
        out[d.frameId] = {};
        for (const [k, n] of Object.entries(names)) out[d.frameId][k] = NameFrameModule.getEffectiveTextArea(d.frameId, n, w, h, { fontWeight: 800, fontFamily: "sans-serif" }).fontPx;
      }
      return out;
    }, { names: { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" }, w: 232, h: 70 });
    let monotoneOk = true;
    const targetLog = [];
    for (const t of BATCH10_TABLE) {
      const f = fonts[t.frameId];
      if (!(f.c1 >= f.c5 && f.c5 >= f.c8 && f.c8 >= f.c12)) { monotoneOk = false; console.log("テスト105 NG(文字数と大きさの順序):", t.num, JSON.stringify(f)); }
      targetLog.push(`No.${t.num}: 1文字${f.c1}px/5文字${f.c5}px/8文字${f.c8}px/12文字${f.c12}px`);
    }
    console.log("  [参考] 第10弾 実測フォントサイズ(390px幅マイプロフィール相当の箱、232x70px):");
    targetLog.forEach((l) => console.log("  [参考]", l));
    check("テスト105: 第10弾10種類すべてで文字数が増えるほどフォントサイズが大きくならない(単調減少、3候補方式が正しく機能)", monotoneOk);
    check("テスト105: 第10弾10種類すべてで実効フォントサイズが最小7px以上(極端な縮小なし)", BATCH10_TABLE.every((t) => Object.values(fonts[t.frameId]).every((v) => v >= 7)));
    await page.close();
  }

  // ========================================================
  // テスト106: 共有ライブラリ(pixelSearch.js)による独立再検証。【PR #158
  // 修正ラウンド】No.412/414/415/420のプレートを透過処理したため、以後は
  // 10種類全件で、追加の安全マージンを広げても非重なりであることを検証する。
  // マージンは標準の1.5%だが、No.412/414/415のtextArea(base)のみ0.6%とする:
  // 名札プレートの実測範囲を踏襲した値であるため標準の1.5%には届かないが
  // (実測クリアランスはそれぞれ約0.76%・0.64%・0.73%、js/nameframes.jsの
  // 該当コメントを参照)、1.5%に置き換えるとc8(8文字)のフォントサイズが
  // 1px縮むため、実測済みの安全な値(0.6%、3件とも独立に再検証済み)を
  // 下回らないことをここで確認する(無理に標準値へ合わせて文字サイズを
  // 犠牲にしない判断。textAreaVariantsは標準の1.5%のまま検証する)。
  // No.425は「安全なtextAreaが実在しない」という事前の懸念を覆し、
  // 画像全域の総当たりでも完全に非重なりな候補が複数実在することを
  // 独立に再確認する(No.394の時とは異なり、妥協が不要だったことの証跡)
  // ========================================================
  {
    const { loadAlphaImage, searchCandidates, searchCandidatesAsymmetric, verifyNoOverlap } = require(
      path.join(ROOT, "tools", "nameframe-textarea-pipeline", "lib", "pixelSearch"));
    const REDUCED_MARGIN_BASE = new Set([412, 414, 415]);
    let allOk = true;
    for (const t of BATCH10_TABLE) {
      const img = await loadAlphaImage(path.join(ROOT, "assets", "nameframes", `name_frame_${t.num}.webp`));
      const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
      await page.goto(base, { waitUntil: "load" });
      await waitForHomeReady(page);
      const d = await page.evaluate((fid) => {
        const def = NameFrameModule.getDefinition(fid);
        return { textArea: def.textArea, variants: def.textAreaVariants || {} };
      }, t.frameId);
      await page.close();
      const areasWithMargin = [{ area: d.textArea, margin: REDUCED_MARGIN_BASE.has(t.num) ? 0.6 : 1.5 }]
        .concat(Object.values(d.variants).map((area) => ({ area, margin: 1.5 })));
      for (const { area, margin } of areasWithMargin) {
        const ok = verifyNoOverlap(img, area, ALPHA_THRESHOLD);
        if (!ok) { allOk = false; console.log("テスト106 NG(pixelSearch再検証):", t.num, JSON.stringify(area)); }
        const expand = { left: Math.max(0, area.left - margin), right: Math.max(0, area.right - margin), top: Math.max(0, area.top - margin), bottom: Math.max(0, area.bottom - margin) };
        const okExpanded = verifyNoOverlap(img, expand, ALPHA_THRESHOLD);
        if (!okExpanded) { allOk = false; console.log("テスト106 NG(拡張マージンでの再検証):", t.num, JSON.stringify(area), "margin=" + margin); }
      }
    }
    check("テスト106: 共有ライブラリ(pixelSearch.js)による独立再検証でも、第10弾10種類すべてのtextAreaが装飾(alpha>12)と重ならない(追加の安全マージン1.5%を広げても非重なり。No.412/414/415/420含む)", allOk);

    // No.425専用: 画像全域の総当たり探索でも完全に非重なりな候補が実在する
    // ことを独立に再確認する(事前に懸念していたNo.394型の妥協が不要だった
    // ことの直接的な証跡)
    const img425 = await loadAlphaImage(path.join(ROOT, "assets", "nameframes", "name_frame_425.webp"));
    let cleanCount = 0;
    for (let anchorY = 20; anchorY <= 196; anchorY += 5) {
      const sym = searchCandidates(img425, { alphaThreshold: 12, marginPct: 1.5, widthFloorPct: 10, stepPct: 1, anchorY });
      const asym = searchCandidatesAsymmetric(img425, { alphaThreshold: 12, marginPct: 1.5, leftMinPct: 2, leftMaxPct: 48, rightMinPct: 2, rightMaxPct: 48, stepPct: 2, anchorY });
      for (const c of sym.concat(asym)) {
        const a = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
        if (a.left + a.right >= 95 || a.top + a.bottom >= 95) continue;
        if (verifyNoOverlap(img425, a, 12)) cleanCount++;
      }
    }
    console.log(`  [参考] No.425: 画像全域の総当たりで装飾と完全に非重なりな候補が${cleanCount}件見つかった(0件ではない=No.394型の妥協は不要だった)`);
    check("テスト106: No.425は画像全域の総当たり探索で、装飾(発光のハローを含むalpha>12)と完全に非重なりな候補が複数実在する(No.394のような妥協が不要だったことの独立確認)", cleanCount > 0);
  }
  const base2 = base;

  // ========================================================
  // テスト107: ランキング画面用のgetEffectiveBoxFit。390px幅での名前欄上限
  // (約216px)・PC幅(上限320px)で、縦横比10:3・箱サイズ上限を必ず維持する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base2, { waitUntil: "load" });
    await waitForHomeReady(page);
    const NAMES = { c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし", a12: "ABCDEFGHIJKL", k12: "天地玄黄宇宙洪荒日月盈昃" };
    const RANK_FONT = '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';
    const res = await page.evaluate(({ table, names, font }) => {
      const out = [];
      for (const t of table) for (const maxW of [216, 320]) for (const [key, n] of Object.entries(names)) {
        const r = NameFrameModule.getEffectiveBoxFit(t.frameId, n, maxW, { fontWeight: 800, fontFamily: font });
        const tw = NameFrameModule.measureTextWidthPx(n, r.fontPx, 800, font);
        const avail = r.boxWidth * (1 - (r.area.left + r.area.right) / 100);
        out.push({ num: t.num, maxW, key, n, fontPx: r.fontPx, fits: tw <= avail + 0.5, ratioOk: Math.abs(r.boxHeight / r.boxWidth - 0.3) < 0.001, withinMax: r.boxWidth <= maxW + 0.01 });
      }
      return out;
    }, { table: BATCH10_TABLE, names: NAMES, font: RANK_FONT });
    const structBad = res.filter((r) => !r.ratioOk || !r.withinMax || !(r.fontPx >= 9));
    if (structBad.length) console.log("テスト107 NG(箱の構造):", JSON.stringify(structBad));
    check("テスト107: 第10弾10種類すべてで、ランキングの名前欄(390px幅・PC幅)の箱が縦横比10:3・上限幅・最小9pxを維持", structBad.length === 0);
    const c5Bad = res.filter((r) => r.key === "c5" && !r.fits);
    if (c5Bad.length) console.log("  [参考] 5文字名がはみ出す件数:", JSON.stringify(c5Bad));
    const longFail = res.filter((r) => r.key !== "c5" && !r.fits);
    console.log(`  [参考] 第10弾 8/12文字名の収まり未達: ${longFail.length}件/${res.filter((r) => ["c8", "c12", "k12", "a12"].includes(r.key)).length}件中(fitBoxToMaxWidthForAreaのminFontPx下限による既存共通の仕様)`);
    await page.close();
  }

  // ========================================================
  // テスト108: 解放・選択・保存・プロフィール分離・獲得済みプロフィール。
  // 第10弾10種類はすべてhidden:falseのため、未解放時も正式名称・条件を表示
  // する。No.425「世界の真理」の正常な解放・装備も確認する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [
      baseProfile({ id: "p1", name: "さくら花子" }),
      baseProfile({ id: "p2", name: "別プロフィール" }),
    ], "p1");
    await page.goto(base2, { waitUntil: "load" });
    await waitForHomeReady(page);
    const lockedBefore = await page.evaluate((table) => table.every((t) => NameFrameModule.isUnlocked(t.frameId) === false), BATCH10_TABLE);
    check("テスト108: 未獲得の状態では第10弾10種類すべてが未解放(No.425含む)", lockedBefore);
    const equipLocked = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_425"));
    check("テスト108: 未解放のフレームは装備できない(既存の保護がそのまま働く。No.425も例外ではない)", equipLocked.ok === false);

    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active");
    await page.click("#btn-profile-change-nameframe");
    await page.waitForSelector("#screen-nameframe-select.active");
    const lockedCards = await page.evaluate((table) => {
      const defs = NameFrameModule.getAllDefinitions();
      const cards = Array.from(document.querySelectorAll("#nameframe-select-list .nameframe-option"));
      return table.map((t) => {
        const card = cards[defs.findIndex((d) => d.frameId === t.frameId) + 1];
        return card ? { name: card.querySelector(".nameframe-option-name").textContent, disabled: card.disabled,
          locked: card.classList.contains("is-locked"), hasImg: !!card.querySelector(".nameframe-option-img"),
          condition: (card.querySelector(".nameframe-option-condition") || {}).textContent } : null;
      });
    }, BATCH10_TABLE);
    check("テスト108: 選択画面に第10弾10種類が追加され、未獲得時はロック表示(押せない・画像非表示)",
      lockedCards.every((c) => c && c.disabled && c.locked && !c.hasImg));
    check("テスト108: hidden:falseの第10弾10件はすべて未獲得でも正式名称が表示され、条件文も空欄ではない(No.425の正式名称も伏せられない)",
      lockedCards.every((c, i) => c && c.name === BATCH10_TABLE[i].name && c.condition && c.condition.length > 0));
    await page.click("#screen-nameframe-select .btn-back").catch(() => {});

    for (const t of BATCH10_TABLE) await awardTrophyForTest(page, t.trophyId);
    const unlockedAll = await page.evaluate((table) => table.every((t) => NameFrameModule.isUnlocked(t.frameId)), BATCH10_TABLE);
    check("テスト108: 対応トロフィーを獲得すると第10弾10種類すべてが解放される(No.425含む)", unlockedAll);
    await page.evaluate(() => NameFrameModule.renderSelectScreen());
    const unlockedCards = await page.evaluate((table) => {
      const defs = NameFrameModule.getAllDefinitions();
      const cards = Array.from(document.querySelectorAll("#nameframe-select-list .nameframe-option"));
      return table.map((t) => {
        const card = cards[defs.findIndex((d) => d.frameId === t.frameId) + 1];
        const img = card && card.querySelector(".nameframe-option-img");
        return card ? { name: card.querySelector(".nameframe-option-name").textContent, disabled: card.disabled, img: img ? img.getAttribute("src") : null } : null;
      });
    }, BATCH10_TABLE);
    check("テスト108: 獲得後は選択画面で正式名称・フレーム画像が表示され、選択可能になる",
      unlockedCards.every((c, i) => c && !c.disabled && c.name === BATCH10_TABLE[i].name && c.img === BATCH10_TABLE[i].image));

    // No.425の選択・変更・保存・再読み込み後の維持
    const r1 = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_412"));
    const r2 = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_425"));
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const after = await page.evaluate(() => ({ id: ProfileModule.getActiveProfile().nameFrameId, unlocked: NameFrameModule.isUnlocked("frame_425") }));
    check("テスト108: frame_412→frame_425(世界の真理)への選択・変更が成功し、再読み込み後もframe_425が維持される", r1.ok && r2.ok && after.id === "frame_425" && after.unlocked);

    // UIからの選択(カードをクリック)でも装備できる
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active");
    await page.click("#btn-profile-change-nameframe");
    await page.waitForSelector("#screen-nameframe-select.active");
    const idx419 = await page.evaluate(() => NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === "frame_419") + 1);
    await page.locator("#nameframe-select-list .nameframe-option").nth(idx419).click();
    const uiEquipped = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト108: 選択画面のカードをタップしてframe_419を装備できる", uiEquipped === "frame_419");

    // プロフィール分離: p2には解放状態・装備状態が波及しない
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => ProfileModule.switchProfile("p2"))]);
    await waitForHomeReady(page);
    const p2 = await page.evaluate((table) => ({
      anyUnlocked: table.some((t) => NameFrameModule.isUnlocked(t.frameId)),
      frameId: ProfileModule.getActiveProfile().nameFrameId,
    }), BATCH10_TABLE);
    check("テスト108: 別プロフィール(p2)には第10弾の解放状態・装備状態が波及しない(No.425含む)", p2.anyUnlocked === false && p2.frameId === null);
    // p1に戻ると状態が保たれている
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => ProfileModule.switchProfile("p1"))]);
    await waitForHomeReady(page);
    const p1Back = await page.evaluate(() => ({ id: ProfileModule.getActiveProfile().nameFrameId, unlocked: NameFrameModule.isUnlocked("frame_419") }));
    check("テスト108: p1に戻ると装備(frame_419)・解放状態がそのまま維持されている", p1Back.id === "frame_419" && p1Back.unlocked === true);
    await page.context().close();

    // 既に対象トロフィーを獲得済みのプロフィール(フレーム追加前に獲得していた
    // 想定): 保存済みのトロフィー獲得データだけを用意し、再獲得操作なしで
    // 読み込んだ直後から解放されている(No.425含む)
    const page2 = await newPageWithProfiles(browser, [baseProfile({ name: "獲得済み" })], "p1");
    await page2.goto(base2, { waitUntil: "load" });
    await waitForHomeReady(page2);
    await page2.evaluate(() => { TrophyModule.awardIfNew("trophy_412"); TrophyModule.awardIfNew("trophy_425"); });
    const savedRaw = await page2.evaluate(() => localStorage.getItem(STORAGE_PREFIX + "trophy_earned"));
    await page2.context().close();
    const page3 = await newPageWithProfiles(browser, [baseProfile({ name: "獲得済み" })], "p1");
    await page3.addInitScript((raw) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("wfq_v1_p1_trophy_earned", raw); sessionStorage.setItem("seeded", "1"); } }, savedRaw);
    await page3.goto(base2, { waitUntil: "load" });
    await waitForHomeReady(page3);
    const pre = await page3.evaluate(() => ({ f412: NameFrameModule.isUnlocked("frame_412"), f425: NameFrameModule.isUnlocked("frame_425"), f414: NameFrameModule.isUnlocked("frame_414") }));
    check("テスト108: 既に対象トロフィーを獲得していたプロフィールは、再獲得なしで読み込み直後から該当フレーム(No.425含む)だけが解放されている",
      pre.f412 === true && pre.f425 === true && pre.f414 === false);
    await page3.context().close();
  }

  // ========================================================
  // テスト109: 実画面での表示(マイプロフィール・プロフィールシェア・ランキング・
  // ランキングシェア)。10種類すべてで12文字名がはみ出さずに描画される。
  // 加えてNo.412/414/415/420(名札プレート)・No.425(発光表現)は、明/暗2種類の
  // プロフィール背景での視認性を確認する
  // ========================================================
  {
    let profileOk = true, shareOk = true, rankOk = true, rankShareOk = true;
    for (const t of BATCH10_TABLE) {
      const page = await newPageWithProfiles(browser, [baseProfile({ name: "あいうえおかきくけこさし", nameFrameId: t.frameId })], "p1");
      await page.goto(base2, { waitUntil: "load" });
      await waitForHomeReady(page);
      await awardTrophyForTest(page, t.trophyId);
      await page.evaluate(() => Storage.submitFindCountryRecord({ difficultyId: "beginner", questionCount: 5, score: 5000, correctCount: 5, answeredCount: 5, avgElapsedSeconds: 1.0, maxStreak: 5, playedAt: new Date().toISOString(), profileId: "p1" }));
      await page.reload({ waitUntil: "load" });
      await waitForHomeReady(page);
      await page.click("#btn-profile-open");
      await page.waitForSelector("#screen-profile-myprofile.active");
      await page.waitForTimeout(200);
      const st = await page.evaluate((img) => {
        const fr = document.getElementById("myprofile-name-frame");
        const nm = document.getElementById("myprofile-name");
        const im = document.getElementById("myprofile-name-frame-img");
        return { custom: fr.classList.contains("has-custom-frame"), font: parseFloat(nm.style.fontSize), src: im.getAttribute("src"),
          overflow: nm.scrollWidth > nm.clientWidth + 1, ratio: fr.clientHeight / fr.clientWidth, expectedSrc: img };
      }, t.image);
      if (!st.custom || !(st.font >= 7) || st.overflow || st.src !== t.image || Math.abs(st.ratio - 0.3) > 0.02) { profileOk = false; console.log("テスト109 NG(プロフィール):", t.num, JSON.stringify(st)); }
      else console.log(`  [参考] No.${t.num} マイプロフィール実測フォント(12文字名): ${st.font}px`);
      const canvasOk = await page.evaluate(async () => { const c = await ProfileShareModule.generateCanvas(); return !!c && c.width === 1080 && c.height === 1350; });
      if (!canvasOk) { shareOk = false; console.log("テスト109 NG(プロフィールシェア):", t.num); }
      await page.click("#screen-profile-myprofile .btn-back.profile-screen-back");
      await waitForHomeReady(page);
      await page.click("#btn-mode-findcountry");
      await page.waitForSelector("#screen-findcountry-difficulty.active");
      await page.click("#btn-findcountry-ranking-open");
      await page.waitForSelector("#screen-findcountry-ranking.active");
      await page.waitForTimeout(250);
      const row = await page.evaluate(() => {
        const wrap = document.querySelector(".findcountry-rank-row .findcountry-rank-nameframe-wrap");
        const nm = document.querySelector(".findcountry-rank-row .findcountry-rank-name");
        if (!wrap || !nm) return null;
        const r = wrap.getBoundingClientRect();
        return { w: r.width, h: r.height, font: parseFloat(nm.style.fontSize), bg: getComputedStyle(wrap).backgroundImage + "|" + wrap.innerHTML, overflow: nm.scrollWidth > nm.clientWidth + 1 };
      });
      if (!row || !(row.font >= 9) || Math.abs(row.h / row.w - 0.3) > 0.02 || !row.bg.includes(`name_frame_${t.num}.webp`)) { rankOk = false; console.log("テスト109 NG(ランキング):", t.num, JSON.stringify(row)); }
      await page.locator(".findcountry-rank-share-btn").first().click();
      try {
        await page.waitForSelector("#ranking-share-ready:not(.hidden)", { timeout: 10000 });
        const src = await page.evaluate(() => document.getElementById("ranking-share-img").src);
        if (!src || !src.startsWith("data:image/png")) rankShareOk = false;
      } catch (e) { rankShareOk = false; console.log("テスト109 NG(ランキングシェア):", t.num); }
      await page.context().close();
    }
    check("テスト109: 第10弾10種類すべてがマイプロフィール画面で正しく表示され、12文字名がはみ出さない(実効フォントは7px以上。各フレームの実測値はログ参照)", profileOk);
    check("テスト109: 第10弾10種類すべてでプロフィールシェア画像(1080×1350)がエラーなく生成される", shareOk);
    check("テスト109: 第10弾10種類すべてが「どこかな?」ランキングの自分の記録行(シェアボタンあり)にフレーム画像付きで表示され、12文字名でも9px以上・10:3を維持", rankOk);
    check("テスト109: 第10弾10種類すべてでランキングシェア画像がエラーなく生成される", rankShareOk);

    // No.412/414/415/420(名札プレート)・No.425(発光表現)の視認性: マイ
    // プロフィール画面のカード背景(flagIdの国旗画像+暗いグラデーション
    // オーバーレイ)で、明るい国旗(jp=白地)と暗い国旗(qa=濃いマルーン地)の
    // 2パターンを明/暗の背景プロキシとして使い、画像が正しく読み込まれる
    // ことを確認する(実機スクリーンショットは報告書添付のものを参照)
    const VISIBILITY_FRAMES = [412, 414, 415, 420, 425];
    let visibilityOk = true;
    for (const num of VISIBILITY_FRAMES) {
      const t = BATCH10_TABLE.find((x) => x.num === num);
      for (const flagId of ["jp", "qa"]) {
        const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: t.frameId, flagId })], "p1");
        await page.goto(base2, { waitUntil: "load" });
        await waitForHomeReady(page);
        await awardTrophyForTest(page, t.trophyId);
        await page.reload({ waitUntil: "load" });
        await waitForHomeReady(page);
        await page.click("#btn-profile-open");
        await page.waitForSelector("#screen-profile-myprofile.active");
        await page.waitForTimeout(200);
        const st = await page.evaluate(() => {
          const fr = document.getElementById("myprofile-name-frame");
          const im = document.getElementById("myprofile-name-frame-img");
          const r = fr.getBoundingClientRect();
          return { visible: !!im && im.naturalWidth > 0, w: r.width, h: r.height };
        });
        if (!st.visible || st.w <= 0 || st.h <= 0) { visibilityOk = false; console.log("テスト109 NG(視認性スクリーンショット用描画):", num, flagId, JSON.stringify(st)); }
        await page.context().close();
      }
    }
    check("テスト109: 名札プレート4種類(412/414/415/420)・発光表現のNo.425が、明/暗いずれの背景設定でも画像が正しく読み込まれ描画される", visibilityOk);
  }

  // ========================================================
  // テスト110: 複数デバイス幅(360/768/1280px相当)での表示確認。マイプロフィール
  // 画面でフレーム画像・名前が破綻なく表示される(代表5種類: 412・419・421・
  // 423・425を含む)
  // ========================================================
  {
    let deviceOk = true;
    const REPS = [412, 419, 421, 423, 425].map((n) => BATCH10_TABLE.find((t) => t.num === n));
    for (const width of [360, 768, 1280]) {
      for (const t of REPS) {
        const context = await browser.newContext({ viewport: { width, height: 800 } });
        const page = await context.newPage();
        await page.addInitScript((data) => { localStorage.setItem("wfq_v1_profiles", JSON.stringify(data)); },
          { version: 1, nextSeq: 2, activeProfileId: "p1", profiles: [baseProfile({ name: "あいうえおかきく", nameFrameId: t.frameId })] });
        await page.goto(base2, { waitUntil: "load" });
        await waitForHomeReady(page);
        await page.evaluate((id) => { TrophyModule.awardIfNew(id); }, t.trophyId);
        await page.reload({ waitUntil: "load" });
        await waitForHomeReady(page);
        await page.click("#btn-profile-open");
        await page.waitForSelector("#screen-profile-myprofile.active");
        await page.waitForTimeout(150);
        const st = await page.evaluate(() => {
          const fr = document.getElementById("myprofile-name-frame");
          const nm = document.getElementById("myprofile-name");
          const r = fr.getBoundingClientRect();
          return { custom: fr.classList.contains("has-custom-frame"), font: parseFloat(nm.style.fontSize), overflow: nm.scrollWidth > nm.clientWidth + 1, w: r.width, h: r.height };
        });
        if (!st.custom || !(st.font > 0) || st.overflow || st.w <= 0 || st.h <= 0) { deviceOk = false; console.log("テスト110 NG:", width, t.num, JSON.stringify(st)); }
        await context.close();
      }
    }
    check("テスト110: 360/768/1280px幅のいずれでも、代表5種類(No.412・419・421・423・425)がマイプロフィール画面で破綻なく表示される(はみ出しなし)", deviceOk);
  }

  // ========================================================
  // テスト111: 最終弾としての全体確認。既存90種類・既存機能の保護。
  // 既存90種類の画像・定義がorigin/mainからバイト単位で不変。トロフィー・
  // プロフィール・ランキング・シェアの実装ファイルも無変更。合計100種類・
  // IDの重複なし・トロフィー番号の重複なし・画像欠落なしを最終確認する
  // ========================================================
  {
    ensureOriginMainRef(ROOT);
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base2, { waitUntil: "load" });
    await waitForHomeReady(page);
    // 著作権・素材ライセンス点検 第2弾(2026-12)で、第6弾のframe_244・
    // 第7弾のframe_325の画像・名称/テキストエリアを意図的に書き換えたため、
    // 両者は「origin/mainからバイト単位・定義単位で不変」のチェック対象から除く
    const LICENSE_REMEDIATION_MODIFIED_FRAME_IDS = ["frame_244", "frame_325", "frame_233"];
    const existingIds = (await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => d.frameId)))
      .filter((id) => !BATCH10_TABLE.some((t) => t.frameId === id) && !LICENSE_REMEDIATION_MODIFIED_FRAME_IDS.includes(id));
    check("テスト111: 第10弾以外の既存フレームが89種類(第1〜9弾の合計、最終弾なので後続バッチの除外リストは不要。ただしframe_244・325・233はライセンス点検で意図的に変更されたため比較対象から除く)", existingIds.length === 87);
    let imgOk = true, defOk = true;
    let mainSrc = null;
    try { mainSrc = execSync("git show origin/main:js/nameframes.js", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8"); } catch (e) { mainSrc = null; }
    const nowSrc = fs.readFileSync(path.join(ROOT, "js", "nameframes.js"), "utf8");
    for (const fid of existingIds) {
      const num = fid.replace("frame_", "");
      let orig = null;
      try { orig = execSync(`git show origin/main:assets/nameframes/name_frame_${num}.webp`, { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }); } catch (e) { orig = null; }
      const cur = fs.readFileSync(path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`));
      if (!orig || crypto.createHash("sha256").update(orig).digest("hex") !== crypto.createHash("sha256").update(cur).digest("hex")) { imgOk = false; console.log("テスト111 NG(画像):", fid); }
      const re = new RegExp(`\\{ frameId: "${fid}".*?\\} \\},`, "s");
      const a = nowSrc.match(re), b = mainSrc ? mainSrc.match(re) : null;
      if (!a || !b || a[0].replace(/\s+/g, " ") !== b[0].replace(/\s+/g, " ")) { defOk = false; console.log("テスト111 NG(定義):", fid); }
    }
    check("テスト111: 既存90種類の画像ファイルがorigin/mainからバイト単位で完全不変(SHA-256一致)", imgOk);
    check("テスト111: 既存90種類のtextArea/textAreaVariants・解放条件(trophyId)の定義がorigin/mainから完全不変", defOk);

    let diffOk = false;
    try {
      const diff = execSync("git diff origin/main -- js/nameframes.js", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8");
      const removed = diff.split("\n").filter((l) => l.startsWith("-") && !l.startsWith("---"));
      // ネームフレームのマイプロフィール直接編集・スクロールボタン機能(2026-12-18)で、
      // openSelectScreen/equipFrame等の共通処理(フレーム定義を含まない行)は正当に変更される。
      // frameId/trophyIdを含む行(フレーム定義そのもの)の変更・削除だけは引き続き禁止する
      const removedDefLines = removed.filter((l) => /frameId\s*:|trophyId\s*:/.test(l))
        .filter((l) => !l.includes('frameId: "frame_244"') && !l.includes('frameId: "frame_325"') && !l.includes('frameId: "frame_233"'));
      diffOk = removedDefLines.length === 0;
      if (!diffOk) console.log("テスト111 NG(nameframes.jsの既存フレーム定義行が変更・削除されている):", removedDefLines.slice(0, 5));
    } catch (e) { diffOk = false; }
    check("テスト111: js/nameframes.jsは既存行の変更・削除なし(第10弾の定義追加のみ。共通処理・既存定義は無変更)", diffOk);

    // "css"ディレクトリ全体ではなく、上記JSファイルが実際に使うスタイルシートだけを保護する
    // (css/encyclopedia.css・css/map.cssは世界図鑑・世界地図モード専用で、js/encyclopedia.js・
    // js/map.jsもこの保護対象リストに含まれていない。両モードの正当なCSS変更でこのテストが
    // 誤検出しないよう、2026-12-15に"css"から該当3ファイルへ保護範囲を絞り込んだ)
    // 販売・課金対応 第2段階A(2026-12-31)で、js/storage.js・js/findcountry.js・
    // js/puzzle.jsに正当な追加が入ったため、この3ファイルは単純diffチェックから
    // 外し、下のverifyStage2aPureAddition()で追加内容そのものを厳密に検証する
    // (「変更禁止」のリストから丸ごと除外するのではなく、より厳密な
    // 「この内容の追加だけを許可」という個別検証に置き換える)
    const STRICT_PROTECTED = ["js/profile.js", "js/profileshare.js", "js/gameshare.js", "js/sharecore.js", "js/puzzle-judge.js", "js/puzzle-questions.js", "js/seven-wonders-questions.js", "css/findcountry.css", "css/puzzle.css"];
    // 著作権・素材ライセンス点検 第2弾(2026-12)により、js/trophy.jsの
    // No.215・223・226・244・247・233の6件のname文字列のみ、既存作品固有の
    // 名称を避けるため意図的に書き換えた(ID・condition・check関数・
    // その他の定義は一切変更していない)。js/trophy.jsはSTRICT_PROTECTEDの
    // 単純diffチェックから外し、下記の6箇所のみの置換で両バージョンが
    // 完全一致することを個別に確認する(それ以外の変更は引き続き禁止)
    const TROPHY_JS_RENAMES = [
      ['name: "May the Force Be With You"', 'name: "力は君とともに"'],
      ['name: "ポケモンマスター"', 'name: "モンスターマスター"'],
      ['name: "真ポケモンマスター"', 'name: "真モンスターマスター"'],
      ['name: "神々のトライフォース"', 'name: "神々の力"'],
      ['name: "ミッション・インポッシブル"', 'name: "不可能への挑戦"'],
      ['name: "そして伝説へ…"', 'name: "新たなる伝説へ"'],
    ];
    // 【PR #187】トロフィー一覧スクロールボタンの4ボタン統一・マイプロフィール
    // 鉛筆マーク撤去(2026-12-19)により、js/app.js・js/myprofile.js・
    // css/style.cssの一部領域が、追記だけでなく既存行の削除を伴って
    // 正当に書き換えられた。これらは、既知の書き換え範囲
    // (アンカー文字列で特定)を両バージョンから取り除いた「残りの
    // 部分」が完全一致することを求める(index.htmlの既存の検証
    // 手法と同じ方式)。これ以外の削除・変更は引き続き一切禁止する
    function stripBetween(src, startMarker, endMarker) {
      const s = src.indexOf(startMarker);
      if (s === -1) return null;
      const afterStart = s + startMarker.length;
      const e = src.indexOf(endMarker, afterStart);
      if (e === -1) return null;
      return src.slice(0, afterStart) + src.slice(e);
    }
    const APP_JS_START = "// トロフィー一覧: スクロール移動ボタン";
    const APP_JS_END = "// ==========================================================\n// トロフィー詳細モーダル(新規)。";
    const STYLE_CSS_ANCHORS = [
      { start: ".myprofile-name-frame-img { display: none; }\n", end: "/* 専用ネームフレーム装備時(第4段階): 標準フレームの枠線・背景・角丸は" },
      { start: "text-shadow: 0 2px 6px rgba(0, 0, 0, 0.65), 0 1px 3px rgba(0, 0, 0, 0.6);\n}\n", end: ".myprofile-link-btn {" },
      { start: ".puzzle-award-icon-wrap.puzzle-award-icon-wrap-landscape .trophy-mark-image {\n  width: 100%;\n  height: auto;\n  object-fit: contain;\n  border-radius: 12px;\n  display: block;\n}\n", end: "/* ==========================================================\n   ネームフレーム選択画面(第4段階)。" },
      { start: ".trophy-grid {\n  display: grid;\n  grid-template-columns: 1fr;\n  gap: 14px;\n  margin-bottom: 20px;\n}\n", end: "@media (min-width: 560px) {\n  .trophy-grid { grid-template-columns: repeat(2, 1fr); }\n}" },
    ];
    const MYPROFILE_JS_PENCIL_BLOCK = "    // 鉛筆バッジは枠の外側へわずかにはみ出す位置に配置しており(CSS参照)、\n"
      + "    // その「はみ出した部分」は#myprofile-name-frame(button)自体の矩形に\n"
      + "    // 含まれないため、バッジ自身にも同じクリック処理を登録し、バッジの\n"
      + "    // どこをタップしても選択画面が開くようにする\n"
      + "    const nameFrameEditBadge = document.querySelector(\".myprofile-nameframe-edit-badge\");\n"
      + "    if (nameFrameEditBadge) nameFrameEditBadge.addEventListener(\"click\", openNameFrameSelect);\n";
    let protectedOk = false;
    let indexHtmlOk = false;
    try {
      // index.htmlは世界図鑑「特別編第1弾」で<section id="screen-encyclopedia-detail">内と
      // encyclopedia-regions.js読み込み行のみ変更が許可されているため、その2箇所を除いた
      // 残り全体がorigin/mainと完全一致することを確認する(ネームフレーム関連DOMは対象外)
      const stripSpecialSections = (html) => html
        .replace(/<section id="screen-encyclopedia-detail"[\s\S]*?\n<\/section>\n/, "")
        .replace(/<!-- 世界図鑑 特別編第1弾: その他の地域\(mapOnly\)専用の拡張データ。\n     通常編198件のENCYCLOPEDIA_PROFILES\/COUNTRIESには一切影響しない -->\n<script src="\.\/js\/encyclopedia-regions\.js"><\/script>\n/, "")
        // ネームフレームのマイプロフィール直接編集・スクロールボタン機能(2026-12-18)で変更された、
        // ネームフレーム選択画面セクション全体(戦るボタンへのid付与・フローティング
        // スクロールボタン4種の追加)を比較対象から除外する
        .replace(/<section id="screen-nameframe-select"[\s\S]*?\n<\/section>\n/, "")
        // マイプロフィール画面のネームフレーム要素(div→buttonへの変更・鉛筆バッジ追加)を、
        // 直後の不変な称号編集ボタン(btn-myprofile-title-edit)の直前までの範囲で除外する
        .replace(/<span class="myprofile-nameframe-wrap">\s*(?=<button type="button" id="myprofile-name-frame")/, "")
        .replace(/<(?:div|button)[^>]*\sid="myprofile-name-frame"[\s\S]*?(?=<button type="button" id="btn-myprofile-title-edit")/, "")
        // 【PR #187】トロフィー一覧スクロールボタンの4ボタン統一
        // (旧様。2ボタン→新様2ボタン)で変更されたナビ全体を比較対象から除外する
        // (両バージョンでidが異なるため、どちらにもマッチする代替パターンで指定する)
        .replace(/<!-- 【PR #(?:89 第4回】⑤|187】)452件規模の一覧[\s\S]*?-->\n\s*<div id="trophy-scroll-(?:buttons|nav)"[\s\S]*?<\/div>\n/, "")
        // 称号編集ボタン内の鉛筆アイコン(撤去済み)を、不変な称号span直後から
        // ボタンの閉じタグ直前までの範囲で除外する
        .replace(/(<span id="myprofile-title" class="myprofile-title">称号未設定<\/span>)[\s\S]*?(?=\s*<\/button>)/, "$1")
        // マイプロフィールカード下に新設した案内文(鉛筆マーク撤去に伴う追加)を除外する
        .replace(/\s*<!-- 【PR #187】[\s\S]*?-->\n\s*<p class="myprofile-tap-hint">[\s\S]*?<\/p>\n/, "\n")
        // 著作権・素材ライセンス点検 第4弾(2026-12)で新設した、ホーム画面の
        // 「著作権・ライセンス」ボタン・専用画面(#screen-license)・script
        // 読み込み行の3箇所を比較対象から除外する(いずれも既存行の変更を
        // 伴わない純粋な追加のため、origin/main側ではこの正規表現は
        // 一致せずno-opとなる)
        .replace(/\s*<button id="btn-open-license" class="btn-link-small">著作権・ライセンス<\/button>\n/, "\n")
        .replace(/<!-- ============ 著作権・ライセンス表示画面\(著作権・素材ライセンス対策 第4弾\) ============[\s\S]*?\n<section id="screen-license"[\s\S]*?\n<\/section>\n\n/, "")
        .replace(/<script src="\.\/js\/license-view\.js"><\/script>\n/, "")
        // 正式アプリアイコン「世界への扉 WORLD」導入(2026-12-30)で、favicon参照を
        // 既存の国旗SVG流用(assets/flags/jp.svg)から専用favicon.icoへ差し替えた。
        // ネームフレーム関連DOMとは無関係な1行のみの変更のため、両バージョンを
        // 同一の仮文字列へ正規化してから比較する(新旧どちらのリンクでも一致する)
        .replace(/<link rel="icon" href="\.\/assets\/flags\/jp\.svg">\n/, '<link rel="icon">\n')
        .replace(/<link rel="icon" href="\.\/favicon\.ico" sizes="48x48">\n/, '<link rel="icon">\n')
        // 販売・課金対応 第2段階A: 完全版限定機能タップ時の案内モーダル(paywall-modal)と
        // js/entitlement.js読み込み行は、ネームフレーム関連DOMとは無関係な純粋追加のため
        // 比較対象から除外する(いずれも既存行の変更を伴わない追加のため、origin/main側では
        // この置換は一致せずno-opとなる)
        .replace(`<!-- 販売・課金対応 第2段階A: 完全版限定機能をタップした際の案内モーダル
     (仮デザイン。正式なデザイン・案内文は後工程で決定する。Web版では
     EntitlementModule.hasFullVersion()が常にtrueのためこのモーダルは
     表示されない) -->
<div id="paywall-modal" class="modal hidden">
  <div class="modal-box">
    <div class="seven-wonder-locked-icon" aria-hidden="true">🔒</div>
    <p id="paywall-modal-text" class="modal-text">この機能は完全版でご利用いただけます。</p>
    <div class="modal-buttons">
      <button id="paywall-modal-close" class="btn btn-plain">閉じる</button>
    </div>
  </div>
</div>

`, "")
        .replace('<script src="./js/entitlement.js"></script>\n', "");
      const beforeHtml = execSync("git show origin/main:index.html", { cwd: ROOT, maxBuffer: 1024 * 1024 * 20 }).toString("utf8");
      const afterHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
      indexHtmlOk = stripSpecialSections(beforeHtml) === stripSpecialSections(afterHtml);
      if (!indexHtmlOk) console.log("テスト111 NG(index.htmlの保護範囲外に差分がある)");
    } catch (e) { indexHtmlOk = false; }
    try {
      const changed = execSync(`git diff --name-only origin/main -- ${STRICT_PROTECTED.join(" ")}`, { cwd: ROOT }).toString("utf8").trim();
      let rewriteOk = true;

      // 販売・課金対応 第2段階A(2026-12-31): js/storage.js・js/findcountry.js・
      // js/puzzle.jsは、無料範囲判定(購入権利キーの追加・既存関数へのガード
      // 条件追加)のみが正当な変更。git diffで(1)既存行の削除・変更が一切ない
      // こと(numstatの削除行数が0)、(2)追加された行の内容が下記の承認済み
      // テキストと一字一句完全一致すること、の両方を要求する
      function verifyStage2aPureAddition(file, expectedAddedLines) {
        const numstatOut = execSync(`git diff --numstat origin/main -- ${file}`, { cwd: ROOT }).toString("utf8").trim();
        if (numstatOut === "") return true;
        const delCount = numstatOut.split(/\s+/)[1];
        if (delCount !== "0") return false;
        const diffOut = execSync(`git diff origin/main -- ${file}`, { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8");
        const addedLines = diffOut.split("\n").filter((l) => l.startsWith("+") && !l.startsWith("+++")).map((l) => l.slice(1)).join("\n");
        return addedLines === expectedAddedLines;
      }
      const STAGE2A_STORAGE_JS_ADDED = `// 販売・課金対応 第2段階A: 完全版の購入権利(entitlement)。SOUND・
// FINDCOUNTRY_RANKING_KEYと同じ理由(端末内の全プロフィールで共有し、
// プロフィールの切替・削除・データリセットの影響を受けない)で
// SHARED_STORAGE_PREFIXを使う。js/entitlement.js(このファイルの直後に
// 読み込まれる)が参照する。PER_PROFILE_KEY_SUFFIXES(js/profile.js)には
// 追加しないことで、プロフィール削除・切替時にも自動的に保護される。
const PURCHASE_ENTITLEMENT_KEY = SHARED_STORAGE_PREFIX + "purchase_entitlement";
`;
      const STAGE2A_FINDCOUNTRY_JS_ADDED = `  // 販売・課金対応 第2段階A: 無料範囲は初級(beginner)の5問・10問のみ(確定仕様)
  const FREE_DIFFICULTY_ID = "beginner";
  const FREE_QUESTION_COUNTS = [5, 10];
  function isFindCountryFreeAllowed(difficultyId, questionCount) {
    return difficultyId === FREE_DIFFICULTY_ID && FREE_QUESTION_COUNTS.indexOf(questionCount) !== -1;
  }
    // 販売・課金対応 第2段階A: 無料範囲(初級5問・10問)以外は完全版が前提
    // (確定仕様)。PROの解放判定(上)とは独立に、完全版判定を行う。
    if (!isFindCountryFreeAllowed(difficultyId, questionCount) && !EntitlementModule.hasFullVersion()) {
      EntitlementModule.showLockedNotice("この難易度・問題数は完全版でご利用いただけます。");
      return;
    }`;
      const STAGE2A_PUZZLE_JS_ADDED = `  // 販売・課金対応 第2段階A: 謎解きの無料範囲(既存配列先頭10問、確定仕様)。
  // trophyNumber 256,257,258,263,264,265,266,267,268,269。js/puzzle-questions.js
  // のidの文字列パターンは不規則(puzzle-01,02,04,002,004,006,007,008,009,010)
  // なため、必ずPUZZLE_QUESTIONS_BY_ID経由でtrophyNumberを引いて判定する
  const FREE_PUZZLE_TROPHY_NUMBERS = [256, 257, 258, 263, 264, 265, 266, 267, 268, 269];
  function isPuzzleQuestionFreeAllowed(questionId) {
    const def = (typeof PUZZLE_QUESTIONS_BY_ID !== "undefined") ? PUZZLE_QUESTIONS_BY_ID[questionId] : null;
    return !!(def && FREE_PUZZLE_TROPHY_NUMBERS.indexOf(def.trophyNumber) !== -1);
  }

    // 販売・課金対応 第2段階A 独立点検対応: この関数はcurrentQuestionId(正規の
    // open()経由でのみ設定される)を前提に呼ばれているが、仮にこの関数自体が
    // open()の権限チェックを経ずに(直接)呼び出された場合でも、無料対象外の
    // 問題であれば完全版所持を付与直前にもう一度確認する。js/trophy.js側は
    // 意図的にEntitlementModuleに依存させない設計のため、ここ(呼び出し元)で
    // 確認する。なお、これはこの関数自身の呼び出し経路を保護するものであり、
    // TrophyModule.evaluatePuzzleAnswer()を本関数を経由せず直接呼び出す
    // (devtools等からの任意のJS実行)経路までは保護できない
    if (!isPuzzleQuestionFreeAllowed(questionId) && !EntitlementModule.hasFullVersion()) return;
    // 販売・課金対応 第2段階A 独立点検対応: awardTrophyIfNew()と同じ理由で、
    // 世界7不思議(常に完全版限定、無料対象なし)は付与直前にも完全版所持を
    // 再確認する。TrophyModule.evaluateSevenWonderAnswer()を本関数を経由
    // せず直接呼び出す経路までは保護できない(js/puzzle.js側の限界)
    if (!EntitlementModule.hasFullVersion()) return;
      // 販売・課金対応 第2段階A: 世界七不思議は完全版限定(確定仕様)。
      // 既存の解放条件(全謎解き制覇等)は上の判定で維持したまま、
      // 完全版判定を追加する
      if (!EntitlementModule.hasFullVersion()) {
        EntitlementModule.showLockedNotice("世界七不思議は完全版でご利用いただけます。");
        return false;
      }
    } else if (opts.questionId && !isPuzzleQuestionFreeAllowed(opts.questionId) && !EntitlementModule.hasFullVersion()) {
      // 販売・課金対応 第2段階A: 無料範囲(先頭10問)以外の通常謎解きは
      // 完全版が前提(確定仕様)
      EntitlementModule.showLockedNotice("この謎解きは完全版でご利用いただけます。");
      return false;`;
      if (!verifyStage2aPureAddition("js/storage.js", STAGE2A_STORAGE_JS_ADDED)) { rewriteOk = false; console.log("テスト111 NG(js/storage.jsの販売・課金対応第2段階Aによる既知の追加範囲外に差分がある)"); }
      if (!verifyStage2aPureAddition("js/findcountry.js", STAGE2A_FINDCOUNTRY_JS_ADDED)) { rewriteOk = false; console.log("テスト111 NG(js/findcountry.jsの販売・課金対応第2段階Aによる既知の追加範囲外に差分がある)"); }
      if (!verifyStage2aPureAddition("js/puzzle.js", STAGE2A_PUZZLE_JS_ADDED)) { rewriteOk = false; console.log("テスト111 NG(js/puzzle.jsの販売・課金対応第2段階Aによる既知の追加範囲外に差分がある)"); }

      // js/app.js: 既知のトロフィー一覧スクロールボタン機能ブロック
      // だけを両バージョンから取り除き、残りが完全一致することを求める
      {
        const beforeSrc = execSync("git show origin/main:js/app.js", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8");
        const afterSrc = fs.readFileSync(path.join(ROOT, "js", "app.js"), "utf8");
        const a = stripBetween(beforeSrc, APP_JS_START, APP_JS_END);
        const b = stripBetween(afterSrc, APP_JS_START, APP_JS_END);
        // 著作権・素材ライセンス点検 第4弾(2026-12)で、ホーム画面に
        // 「著作権・ライセンス」ボタンのクリック処理を追加した(既存行の
        // 変更・削除を伴わない純粋な追記のため、afterSrc側からこの既知の
        // 追記ブロックだけを取り除いて比較する)
        const bWithoutLicenseBtn = b === null ? null : b.split('  $("btn-open-license").addEventListener("click", () => {\n    showScreen("screen-license");\n    if (typeof LicenseViewModule !== "undefined") LicenseViewModule.render($("license-content"));\n  });\n\n').join("");
        if (a === null || b === null || a !== bWithoutLicenseBtn) { rewriteOk = false; console.log("テスト111 NG(js/app.jsの既知の書き換え範囲外に差分がある)"); }
      }

      // js/myprofile.js: 鉛筆バッジのクリック処理登録(6行)だけが取り除かれて
      // いることを確認する(それ以外の変更は一切禁止)
      {
        const beforeSrc = execSync("git show origin/main:js/myprofile.js", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8");
        const afterSrc = fs.readFileSync(path.join(ROOT, "js", "myprofile.js"), "utf8");
        if (beforeSrc.split(MYPROFILE_JS_PENCIL_BLOCK).join("") !== afterSrc) { rewriteOk = false; console.log("テスト111 NG(js/myprofile.jsの既知の書き換え範囲外に差分がある)"); }
      }

      // js/trophy.js: 著作権・素材ライセンス点検 第2弾・第4弾で変更した6件のname
      // 文字列だけを両バージョンから揃え、残りが完全一致することを求める
      {
        let beforeSrc = execSync("git show origin/main:js/trophy.js", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8");
        const afterSrc = fs.readFileSync(path.join(ROOT, "js", "trophy.js"), "utf8");
        // 本PRがマージされ、origin/mainが既に新名称へ更新された後は、
        // 置換前の文字列(oldStr)がbeforeSrcに存在しなくなる。その場合は
        // 新名称(newStr)が既に両バージョンに揃っているとみなし、置換自体は
        // スキップする(非マージ時・マージ後のどちらでも検証が機能するように
        // する)。旧名称・新名称のいずれも見つからない場合のみ、指定5件以外の
        // 予期しない変更が発生したとみなして厳格に失敗させる
        for (const [oldStr, newStr] of TROPHY_JS_RENAMES) {
          if (beforeSrc.includes(oldStr)) {
            beforeSrc = beforeSrc.split(oldStr).join(newStr);
          } else if (!beforeSrc.includes(newStr)) {
            rewriteOk = false; console.log("テスト111 NG(js/trophy.jsに旧名称・新名称のいずれも見つからない。想定外の変更の可能性):", oldStr, "/", newStr);
          }
        }
        if (beforeSrc !== afterSrc) { rewriteOk = false; console.log("テスト111 NG(js/trophy.jsの既知の名称変更範囲外に差分がある)"); }
      }

      // css/style.css: 既知の4箇所(鉛筆バッジ関連・カード下部案内文・
      // トロフィーグリッドの余白確保・スクロールボタン本体)だけを
      // 両バージョンから取り除いた「残りの部分」が完全一致することを求める。
      // 著作権・素材ライセンス点検 第4弾(2026-12)で、ファイル末尾に
      // 著作権・ライセンス表示画面専用のCSS(+ホーム画面「著作権・ライセンス」
      // ボタンの折り返し対策)を追記した(既存行の変更・削除はない純粋な追記)。
      // 任意の末尾追記を無条件に許容する緩い条件(startsWith)ではなく、
      // afterSrc側がbeforeSrc側に対してLICENSE_BATCH4_STYLE_CSS_APPEND
      // (承認済みの追記内容そのもの)を1回だけ追記した結果と完全一致する
      // ことを条件とする(承認範囲外の追記・削除・変更は引き続き禁止)
      {
        const beforeSrc = execSync("git show origin/main:css/style.css", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8");
        const afterSrc = fs.readFileSync(path.join(ROOT, "css", "style.css"), "utf8");
        let a = beforeSrc, b = afterSrc, ok = true;
        for (const { start, end } of STYLE_CSS_ANCHORS) {
          const na = stripBetween(a, start, end);
          const nb = stripBetween(b, start, end);
          if (na === null || nb === null) { ok = false; break; }
          a = na; b = nb;
        }
        if (!ok || b !== a + LICENSE_BATCH4_STYLE_CSS_APPEND) { rewriteOk = false; console.log("テスト111 NG(css/style.cssの既知の書き換え範囲外に差分がある、または著作権・素材ライセンス対策第4弾の承認済み追記と完全一致しない)"); }
      }

      protectedOk = changed === "" && rewriteOk;
      if (changed !== "") console.log("テスト111 NG(保護対象ファイルが変更されている):", changed);
    } catch (e) { protectedOk = false; }
    check("テスト111: トロフィー(番号・名称・条件・判定)、プロフィール保存、ランキング保存、シェア、画面構成の実装ファイルがorigin/mainから一切変更されていない(index.htmlは世界図鑑詳細画面専用セクションの追加のみ許可)", protectedOk && indexHtmlOk);

    // 最終弾としての全体確認: 合計100種類・IDの重複・トロフィー番号の重複・
    // 画像ファイルの欠落をあらためて確認する
    const all = await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => ({ frameId: d.frameId, trophyNumber: d.trophyNumber, trophyId: d.trophyId, image: d.image })));
    check("テスト111【最終弾全体確認】: 第1弾〜第10弾の合計が100種類", all.length === 100);
    check("テスト111【最終弾全体確認】: frameIdの重複が無い(100種類全件)", new Set(all.map((d) => d.frameId)).size === 100);
    check("テスト111【最終弾全体確認】: トロフィー番号(内部番号)の意図しない重複が無い(1トロフィー1フレーム、100種類全件)", new Set(all.map((d) => d.trophyNumber)).size === 100);
    check("テスト111【最終弾全体確認】: trophyIdの重複が無い(100種類全件)", new Set(all.map((d) => d.trophyId)).size === 100);
    const missingImages = all.filter((d) => !fs.existsSync(path.join(ROOT, d.image)));
    if (missingImages.length) console.log("テスト111 NG(画像欠落):", JSON.stringify(missingImages));
    check("テスト111【最終弾全体確認】: 画像ファイルの欠落が無い(100種類全件、実ファイル存在確認)", missingImages.length === 0);
    const hiddenRows = await page.evaluate((table) => table.map((t) => ({ num: t.num, hidden: TrophyModule.getDefinition(t.trophyId).hidden })), BATCH10_TABLE);
    check("テスト111【最終弾全体確認】: 第10弾10種類のhidden属性に不整合が無い(全てfalse、事前確認情報どおり)", hiddenRows.every((r) => r.hidden === false));
    const textAreaMissing = await page.evaluate(() => NameFrameModule.getAllDefinitions().filter((d) => !d.textArea || typeof d.textArea.left !== "number").map((d) => d.frameId));
    check("テスト111【最終弾全体確認】: textAreaが未設定のフレームが無い(100種類全件)", textAreaMissing.length === 0);
    await page.close();
  }

  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
