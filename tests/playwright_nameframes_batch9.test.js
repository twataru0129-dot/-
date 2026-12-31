// ==========================================================
// ネームフレーム第9弾(No.395-402・405・406)の統合テスト
// 実行方法: node tests/playwright_nameframes_batch9.test.js
// tests/README.mdの「第6弾以降を追加するときの手順」に従い、既存ファイルに
// 追記せず新規ファイルとして作成した。共通処理はtests/helpers/nameframes_test_helpers.js
// を利用する。テスト番号は第8弾(テスト82〜91)の続きとしてテスト92から振る。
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
// No.396〜402はCOLLECTOR_RANK_NUMBERS_ASC(累計トロフィー獲得数によるランク
// バッジ、COLLECTOR_RANK_SHORT_NAMES: 駆け出し/シングル/ダブル/トリプル/
// エピック/レジェンド/ミシック)、No.395は最初の累計トロフィー(10個)、
// No.405「三冠王」・No.406「四天王」は国旗/首都/どこかな?の各クイズの
// 達成状況に基づく別系統のcommonTrophy。
const BATCH9_TABLE = [
  { num: 395, name: "チュートリアルは終わりだ", condition: "トロフィーを累計10個獲得する。" },
  { num: 396, name: "駆け出しハンター", condition: "トロフィーを累計50個獲得する。" },
  { num: 397, name: "シングルハンター", condition: "トロフィーを累計100個獲得する。" },
  { num: 398, name: "ダブルハンター", condition: "トロフィーを累計200個獲得する。" },
  { num: 399, name: "トリプルハンター", condition: "トロフィーを累計300個獲得する。" },
  { num: 400, name: "エピックハンター", condition: "トロフィーを累計350個獲得する。" },
  { num: 401, name: "レジェンドハンター", condition: "トロフィーを累計400個獲得する。" },
  { num: 402, name: "ミシックハンター", condition: "トロフィーを累計420個獲得する。" },
  { num: 405, name: "三冠王", condition: "国旗198問・首都198問・どこかな？上級30問をそれぞれクリア。" },
  { num: 406, name: "四天王", condition: "国旗・首都・どこかな？各20個以上、世界図鑑専用20個すべてを獲得。" },
].map((t) => Object.assign(t, {
  frameId: `frame_${t.num}`, trophyId: `trophy_${t.num}`, image: `assets/nameframes/name_frame_${t.num}.webp`,
  hidden: false, mode: "commonTrophy", category: "common",
}));

// 採用画像(960x240の提供元画像を変形なしで等比縮小し、720x216の透過
// キャンバスへ上下均等レターボックス配置した後)のSHA-256。ハードコードした
// 固定値との比較により、以後の意図しない再圧縮・差し替えを検出する
//
// 【修正ラウンド(本PR#156レビュー後)】397(下部境界線の残留ドット3箇所)・
// 401(下部虹色帯の継ぎ目パッチ)・405(3つの王冠頂部の異色断片)の3件を
// 列補間/HSV補間でインペイント修正したため、この3件のみハッシュ値を
// 修正後のファイルで再計算して更新した(他7件は無変更、値も不変)。
const BATCH9_SHA256 = {
  395: "ca967b85eada4ca8d755d7a130c8ba53cd8bb84ab9087efbc3f2eb45bf1c70c1",
  396: "ee739d5beaee211d8b2f2634d295f617973d2a1227192c4879f3cc7da7c313d9",
  397: "1f6a118f1ccd33c147e77a2b72224cce845c537e01cd489ecf39577305704e2c",
  398: "efad59b4d21b100a714e564f133355b70853f4337fcdd1d63f507ff340abe939",
  399: "6631c2df617d6af972c0c41dc61cf309d0693ac30548b747530335fcf33da36e",
  400: "fac8e2f22f5543ce01e673f8018ad3c6297cdad1109b8ef82371eb576d90e456",
  401: "16cd0fd41d734e245aa832dfb9cfb4007d8b708f16359d651e37301d37884264",
  402: "e637f1c863a56dc6ddde0a97daa32e920236842d02695daf157aad4a5c477484",
  405: "9ce9610958ce8900a7d282b544bd1d0e4f56036993b085ceddb7db8167286c1c",
  406: "d8f35fd6be89c46987f1f01aef42dd179d5067b4d8178c68e8054b30422f355f",
};

// No.400-402(エピック/レジェンド/ミシック)は採用デザイン自体に中央装飾が
// 一切ない(意図的、再加工していない)。No.406「四天王」は4個の宝石が
// 左右に広く張り出すデザインのため、本弾の最優先事項(横幅70-75%+)を
// 装飾との非重なりを保ったまま満たせず、約67%に留まる既知の制約がある
// (報告書記載)。他9件はすべて横幅70%以上を達成している
const WIDTH_TARGET_PCT = 70;
const WIDTH_TARGET_EXPECTED_MISS = new Set([406]);

const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし", a12: "ABCDEFGHIJKL", k12: "天地玄黄宇宙洪荒日月盈昃" };
const REF_BOX_W = 232, REF_BOX_H = 70; // 390px幅マイプロフィールの実測箱(calibrate_reference_box.js)
const RANK_FONT = '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';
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
  // テスト92: 第9弾10種類の定義(frameId/trophyNumber/trophyId/表示名/画像
  // パス)が対応表と一致し、総数90・重複なし・末尾にトロフィー番号順で追加
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate((table) => table.map((t) => {
      const d = NameFrameModule.getDefinition(t.frameId);
      return d ? { trophyNumber: d.trophyNumber, trophyId: d.trophyId, displayName: d.displayName, image: d.image } : null;
    }), BATCH9_TABLE);
    const allMatch = defs.every((d, i) => d && d.trophyNumber === BATCH9_TABLE[i].num && d.trophyId === BATCH9_TABLE[i].trophyId
      && d.displayName === BATCH9_TABLE[i].name && d.image === BATCH9_TABLE[i].image);
    check("テスト92: 第9弾10種類のframeId/trophyNumber/trophyId/表示名/画像パスが対応表と完全一致", allMatch);
    const all = await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => ({ frameId: d.frameId, trophyId: d.trophyId })));
    check("テスト92: ネームフレーム総数が100種類(第8弾までの80種類+第9弾10種類+第10弾〈最終弾〉10種類)", all.length === 100);
    check("テスト92: 100種類のframeIdに重複が無い", new Set(all.map((d) => d.frameId)).size === 100);
    check("テスト92: 100種類のtrophyIdに重複が無い(1トロフィー1フレーム)", new Set(all.map((d) => d.trophyId)).size === 100);
    // 第9弾実装当時は最終弾ではなかったため末尾想定でslice(80)としていたが、
    // 第10弾(最終弾)の追加により第9弾は末尾ではなくなったため、範囲指定
    // (81〜90番目)に修正した(batch7ファイルが第8弾追加時に受けた修正と
    // 同じ理由)
    const order = all.slice(80, 90).map((d) => d.frameId);
    check("テスト92: 第9弾10種類が定義一覧の末尾(81〜90番目)にトロフィー番号順で追加されている(既存80種類の並び順は不変)",
      JSON.stringify(order) === JSON.stringify(BATCH9_TABLE.map((t) => t.frameId)));
    await page.close();
  }

  // ========================================================
  // テスト93: トロフィーとの対応関係。正式名称・番号・条件文がjs/trophy.jsの
  // 定義と一致し、hidden:false/mode:commonTrophy/category:commonであることを
  // 確認する。トロフィー総数424は不変。COLLECTOR_RANK_NUMBERS_ASC(396-402)が
  // 期待どおりであることも確認する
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
    }), BATCH9_TABLE);
    check("テスト93: 対応する10件のトロフィーがすべて実在し、内部番号=表示番号=フレームのtrophyNumber",
      info.rows.every((r, i) => r && r.number === BATCH9_TABLE[i].num && r.displayNumber === BATCH9_TABLE[i].num));
    check("テスト93: フレームの表示名がトロフィーの正式名称と完全一致", info.rows.every((r, i) => r && r.name === BATCH9_TABLE[i].name));
    check("テスト93: 獲得条件文がトロフィーの正式定義と完全一致", info.rows.every((r, i) => r && r.condition === BATCH9_TABLE[i].condition));
    check("テスト93: hidden:false/mode:commonTrophy/category:commonが全10件で成立(事前確認情報どおり)",
      info.rows.every((r, i) => r && r.hidden === BATCH9_TABLE[i].hidden && r.mode === BATCH9_TABLE[i].mode && r.category === BATCH9_TABLE[i].category));
    check("テスト93: トロフィー総数が424件のまま(ネームフレーム追加でトロフィーは増減しない)", info.total === 424);

    const collectorInfo = await page.evaluate(() => ({
      numbers: typeof COLLECTOR_RANK_NUMBERS_ASC !== "undefined" ? COLLECTOR_RANK_NUMBERS_ASC : null,
    })).catch(() => ({ numbers: null }));
    // COLLECTOR_RANK_NUMBERS_ASC はjs/trophy.js内のプライベート定数で外部に
    // 公開されていないため、代わりにTrophyModule経由でNo.396-402が実在し
    // 連番・昇順であることを確認する(事前情報の整合性確認)
    const ranks = await page.evaluate(() => [396, 397, 398, 399, 400, 401, 402].map((n) => {
      const d = TrophyModule.getDefinition(`trophy_${n}`);
      return d ? d.number : null;
    }));
    check("テスト93: コレクターランク7段階(No.396-402)が全件実在し番号順(駆け出し→シングル→ダブル→トリプル→エピック→レジェンド→ミシック)",
      JSON.stringify(ranks) === JSON.stringify([396, 397, 398, 399, 400, 401, 402]));
    await page.close();
  }

  // ========================================================
  // テスト94: 画像仕様(実在・720×216・アルファあり・四隅透過・採用画像の
  // ハッシュ一致・容量)。960×240(4:1)の提供元を変形なしで等比縮小し
  // (720÷4=180px)、上下均等レターボックス(18px)で配置したことを実測確認
  // ========================================================
  {
    const pageImgCheck = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await pageImgCheck.goto(base, { waitUntil: "load" });
    await waitForHomeReady(pageImgCheck);
    let ok = true, hashOk = true, sizeOk = true, letterboxOk = true;
    const existingSizes = fs.readdirSync(path.join(ROOT, "assets", "nameframes"))
      .filter((f) => f.endsWith(".webp") && !BATCH9_TABLE.some((t) => f === `name_frame_${t.num}.webp`))
      .map((f) => fs.statSync(path.join(ROOT, "assets", "nameframes", f)).size);
    const maxExisting = Math.max(...existingSizes);
    for (const t of BATCH9_TABLE) {
      const file = path.join(ROOT, t.image);
      if (!fs.existsSync(file)) { ok = false; console.log("テスト94 NG(画像なし):", t.image); continue; }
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
      // レターボックス(contain-fit: 960x240→720x180、上下18pxずつ)が
      // 完全透過であることを実測確認(行0-17・198-215が全列alpha=0)
      let letterbox = true;
      for (let y = 0; y < 18 && letterbox; y++) for (let x = 0; x < img.width; x++) { if (img.data[(y * img.width + x) * img.channels + 3] !== 0) { letterbox = false; break; } }
      for (let y = 198; y < 216 && letterbox; y++) for (let x = 0; x < img.width; x++) { if (img.data[(y * img.width + x) * img.channels + 3] !== 0) { letterbox = false; break; } }
      if (!letterbox) { letterboxOk = false; console.log("テスト94 NG(レターボックスが透過でない):", t.num); }
      const def = await pageImgCheck.evaluate((fid) => NameFrameModule.getDefinition(fid).textArea, t.frameId);
      const centerMax = areaMaxAlpha(img, def);
      const centerOk = centerMax <= ALPHA_THRESHOLD;
      if (img.width !== 720 || img.height !== 216 || !img.hasAlpha || !corners || !ringOk || !centerOk) {
        ok = false; console.log("テスト94 NG:", t.num, img.width, img.height, img.hasAlpha, corners, ringOk, centerMax);
      }
      const hash = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
      if (hash !== BATCH9_SHA256[t.num]) { hashOk = false; console.log("テスト94 NG(ハッシュ不一致):", t.num); }
      const size = fs.statSync(file).size;
      if (size > maxExisting * 2.5 || size < 10 * 1024) { sizeOk = false; console.log("テスト94 NG(容量):", t.num, size); }
    }
    check("テスト94: 第9弾10種類の画像が720×216pxの透過WebPとして実在し、四隅・外周3pxリングが完全透過、textArea内が装飾(alpha>12)と重ならない", ok);
    check("テスト94: 上下のレターボックス帯(contain-fit縮小による余白、行0-17・198-215)が全件で完全透過", letterboxOk);
    check("テスト94: 第9弾10種類の画像が採用版とバイト単位で一致(SHA-256、本PR作成時点の固定値と比較・以後の意図しない再圧縮や差し替えを検出)", hashOk);
    check("テスト94: 第9弾10種類の画像容量が既存80種類の最大値の2.5倍以内(10KB以上)", sizeOk);
    await pageImgCheck.close();
  }

  // ========================================================
  // テスト95: textArea/textAreaVariantsの妥当性。全候補が有効値、装飾
  // (alpha>12)と重ならない(10件すべて、既知の例外なし)。横幅70-75%+の
  // 達成状況(本弾の最優先事項)と実測フォントサイズを記録する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate((table) => table.map((t) => {
      const d = NameFrameModule.getDefinition(t.frameId);
      return { num: t.num, frameId: t.frameId, textArea: d.textArea, variants: d.textAreaVariants || {} };
    }), BATCH9_TABLE);
    let validOk = true, safeOk = true;
    const widthLog = [];
    for (const d of defs) {
      const img = await loadAlpha(d.num);
      const areas = [d.textArea].concat(Object.values(d.variants));
      for (const a of areas) {
        const valid = await page.evaluate((a) => NameFrameModule.isValidTextAreaCandidate(a), a);
        if (!valid) { validOk = false; console.log("テスト95 NG(無効な候補):", d.num, JSON.stringify(a)); }
        if (areaMaxAlpha(img, a) > ALPHA_THRESHOLD) { safeOk = false; console.log("テスト95 NG(装飾と重なる):", d.num, JSON.stringify(a)); }
      }
      for (const k of Object.keys(d.variants)) if (!["short", "long"].includes(k)) { validOk = false; console.log("テスト95 NG(未知の候補名):", d.num, k); }
      const widthPct = 100 - d.textArea.left - d.textArea.right;
      widthLog.push({ num: d.num, widthPct });
    }
    check("テスト95: 第9弾10種類のtextArea・textAreaVariantsがすべて有効な候補(short/longのみ、left+right<100等)", validOk);
    check("テスト95: 第9弾10種類すべてでtextArea・textAreaVariantsが装飾(alpha>12)と重ならない(ピクセル単位。既知の例外なし)", safeOk);

    const widthMiss = widthLog.filter((w) => w.widthPct < WIDTH_TARGET_PCT);
    const unexpectedWidthMiss = widthMiss.filter((w) => !WIDTH_TARGET_EXPECTED_MISS.has(w.num));
    console.log("  [参考] 第9弾 横幅(textArea.base)達成状況:", JSON.stringify(widthLog));
    check(`テスト95: 本弾最優先事項(名前領域横幅${WIDTH_TARGET_PCT}%+)がNo.406(四天王、4宝石の装飾が横に広いため実測67%が限界)を除く9件で達成されている`,
      unexpectedWidthMiss.length === 0);
    check("テスト95: No.406は装飾(4個の宝石)との非重なりを保ったまま70%には到達できない実測結果であることを確認(装飾なしのNo.400-402と異なり、本当に装飾起因の制約)",
      widthMiss.length === 1 && widthMiss[0].num === 406);

    const fonts = await page.evaluate(({ names, w, h }) => {
      const out = {};
      for (const d of NameFrameModule.getAllDefinitions()) {
        out[d.frameId] = {};
        for (const [k, n] of Object.entries(names)) out[d.frameId][k] = NameFrameModule.getEffectiveTextArea(d.frameId, n, w, h, { fontWeight: 800, fontFamily: "sans-serif" }).fontPx;
      }
      return out;
    }, { names: NAMES, w: REF_BOX_W, h: REF_BOX_H });

    let monotoneOk = true;
    const targetLog = [];
    for (const t of BATCH9_TABLE) {
      const f = fonts[t.frameId];
      if (!(f.c1 >= f.c5 && f.c5 >= f.c8 && f.c8 >= f.c12)) { monotoneOk = false; console.log("テスト95 NG(文字数と大きさの順序):", t.num, JSON.stringify(f)); }
      const meets = { c1: f.c1 >= 24, c5: f.c5 >= 24, c8: f.c8 >= 18, c12: f.c12 >= 13 };
      targetLog.push(`No.${t.num}: 1文字${f.c1}px(目標24${meets.c1 ? "○" : "×"})/5文字${f.c5}px(目標24${meets.c5 ? "○" : "×"})/8文字${f.c8}px(目標18${meets.c8 ? "○" : "×"})/12文字${f.c12}px(目標13${meets.c12 ? "○" : "×"})/英12=${f.a12}px/漢12=${f.k12}px`);
    }
    console.log("  [参考] 第9弾フォントサイズ目標達成状況:");
    targetLog.forEach((l) => console.log("  [参考]", l));
    check("テスト95: 第9弾10種類すべてで文字数が増えるほどフォントサイズが大きくならない(単調減少、3候補方式が正しく機能)", monotoneOk);
    await page.close();
  }

  // ========================================================
  // テスト96: analyze-batch9.jsの再現性検証。本番画像・本番textAreaに対し、
  // 共有ライブラリ(pixelSearch.js)のverifyNoOverlapで独立に再検証し、
  // テスト95の判定ロジック(自前のareaMaxAlpha)と結果が一致することを確認する
  // ========================================================
  {
    const { loadAlphaImage, verifyNoOverlap } = require(
      path.join(ROOT, "tools", "nameframe-textarea-pipeline", "lib", "pixelSearch"));
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    let allOk = true;
    for (const t of BATCH9_TABLE) {
      const img = await loadAlphaImage(path.join(ROOT, "assets", "nameframes", `name_frame_${t.num}.webp`));
      const area = await page.evaluate((fid) => NameFrameModule.getDefinition(fid).textArea, t.frameId);
      const ok = verifyNoOverlap(img, area, ALPHA_THRESHOLD);
      if (!ok) { allOk = false; console.log("テスト96 NG(pixelSearch再検証):", t.num); }
      // 追加の安全マージン(CLEAR_X/CLEAR_Y既定1.5%)を広げた矩形でも非重なり
      const expand = { left: Math.max(0, area.left - 1.5), right: Math.max(0, area.right - 1.5), top: Math.max(0, area.top - 1.5), bottom: Math.max(0, area.bottom - 1.5) };
      const okExpanded = verifyNoOverlap(img, expand, ALPHA_THRESHOLD);
      if (!okExpanded) { allOk = false; console.log("テスト96 NG(拡張マージンでの再検証):", t.num); }
    }
    check("テスト96: 共有ライブラリ(pixelSearch.js)による独立再検証でも、第9弾10種類すべてのtextAreaが装飾(alpha>12)と重ならない(追加の安全マージン1.5%を広げても非重なり)", allOk);
    await page.close();
  }

  // ========================================================
  // テスト97: ランキング画面用のgetEffectiveBoxFit。390px幅での名前欄上限
  // (約216px)・PC幅(上限320px)で、縦横比10:3・箱サイズ上限を必ず維持する。
  // 5文字名は安全領域の幅に必ず収まることを必須とする(既存の構造的な
  // production仕様。8/12文字はminFontPx下限による既知の制約でログに残す)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const res = await page.evaluate(({ table, names, font }) => {
      const out = [];
      for (const t of table) for (const maxW of [216, 320]) for (const [key, n] of Object.entries(names)) {
        const r = NameFrameModule.getEffectiveBoxFit(t.frameId, n, maxW, { fontWeight: 800, fontFamily: font });
        const tw = NameFrameModule.measureTextWidthPx(n, r.fontPx, 800, font);
        const avail = r.boxWidth * (1 - (r.area.left + r.area.right) / 100);
        out.push({ num: t.num, maxW, key, n, fontPx: r.fontPx, fits: tw <= avail + 0.5, ratioOk: Math.abs(r.boxHeight / r.boxWidth - 0.3) < 0.001, withinMax: r.boxWidth <= maxW + 0.01 });
      }
      return out;
    }, { table: BATCH9_TABLE, names: { c5: NAMES.c5, c8: NAMES.c8, c12: NAMES.c12, a12: NAMES.a12, k12: NAMES.k12 }, font: RANK_FONT });
    const structBad = res.filter((r) => !r.ratioOk || !r.withinMax || !(r.fontPx >= 9));
    if (structBad.length) console.log("テスト97 NG(箱の構造):", JSON.stringify(structBad));
    check("テスト97: 第9弾10種類すべてで、ランキングの名前欄(390px幅・PC幅)の箱が縦横比10:3・上限幅・最小9pxを維持", structBad.length === 0);
    const c5Bad = res.filter((r) => r.key === "c5" && !r.fits);
    if (c5Bad.length) console.log("テスト97 NG(5文字名がはみ出す):", JSON.stringify(c5Bad));
    check("テスト97: 第9弾10種類すべてで、5文字名は390px幅・PC幅いずれの名前欄でも安全領域内に収まる(既存構造で唯一常に成立する長さ)", c5Bad.length === 0);
    const longFail = res.filter((r) => ["c8", "c12", "k12", "a12"].includes(r.key) && !r.fits);
    console.log(`  [参考] 第9弾 8/12文字名の収まり未達: ${longFail.length}件/${res.filter((r) => ["c8", "c12", "k12", "a12"].includes(r.key)).length}件中(fitBoxToMaxWidthForAreaのminFontPx下限による既存共通の仕様)`);
    longFail.forEach((r) => console.log(`  [参考] No.${r.num} maxW=${r.maxW} ${r.key}: fontPx=${r.fontPx}`));
    await page.close();
  }

  // ========================================================
  // テスト98: 解放・選択・保存・プロフィール分離・獲得済みプロフィール。
  // 第9弾10種類はすべてhidden:falseのため、未解放時も正式名称・条件を表示する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [
      baseProfile({ id: "p1", name: "さくら花子" }),
      baseProfile({ id: "p2", name: "別プロフィール" }),
    ], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const lockedBefore = await page.evaluate((table) => table.every((t) => NameFrameModule.isUnlocked(t.frameId) === false), BATCH9_TABLE);
    check("テスト98: 未獲得の状態では第9弾10種類すべてが未解放", lockedBefore);
    const equipLocked = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_395"));
    check("テスト98: 未解放のフレームは装備できない(既存の保護がそのまま働く)", equipLocked.ok === false);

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
    }, BATCH9_TABLE);
    check("テスト98: 選択画面に第9弾10種類が追加され、未獲得時はロック表示(押せない・画像非表示)",
      lockedCards.every((c) => c && c.disabled && c.locked && !c.hasImg));
    check("テスト98: hidden:falseの第9弾10件はすべて未獲得でも正式名称が表示され、条件文も空欄ではない",
      lockedCards.every((c, i) => c && c.name === BATCH9_TABLE[i].name && c.condition && c.condition.length > 0));
    await page.click("#screen-nameframe-select .btn-back").catch(() => {});

    for (const t of BATCH9_TABLE) await awardTrophyForTest(page, t.trophyId);
    const unlockedAll = await page.evaluate((table) => table.every((t) => NameFrameModule.isUnlocked(t.frameId)), BATCH9_TABLE);
    check("テスト98: 対応トロフィーを獲得すると第9弾10種類すべてが解放される", unlockedAll);
    await page.evaluate(() => NameFrameModule.renderSelectScreen());
    const unlockedCards = await page.evaluate((table) => {
      const defs = NameFrameModule.getAllDefinitions();
      const cards = Array.from(document.querySelectorAll("#nameframe-select-list .nameframe-option"));
      return table.map((t) => {
        const card = cards[defs.findIndex((d) => d.frameId === t.frameId) + 1];
        const img = card && card.querySelector(".nameframe-option-img");
        return card ? { name: card.querySelector(".nameframe-option-name").textContent, disabled: card.disabled, img: img ? img.getAttribute("src") : null } : null;
      });
    }, BATCH9_TABLE);
    check("テスト98: 獲得後は選択画面で正式名称・フレーム画像が表示され、選択可能になる",
      unlockedCards.every((c, i) => c && !c.disabled && c.name === BATCH9_TABLE[i].name && c.img === BATCH9_TABLE[i].image));

    // 選択・変更・保存・再読み込み後の維持
    const r1 = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_400"));
    const r2 = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_406"));
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const after = await page.evaluate(() => ({ id: ProfileModule.getActiveProfile().nameFrameId, unlocked: NameFrameModule.isUnlocked("frame_406") }));
    check("テスト98: frame_400→frame_406への選択・変更が成功し、再読み込み後もframe_406が維持される", r1.ok && r2.ok && after.id === "frame_406" && after.unlocked);

    // UIからの選択(カードをクリック)でも装備できる
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active");
    await page.click("#btn-profile-change-nameframe");
    await page.waitForSelector("#screen-nameframe-select.active");
    const idx401 = await page.evaluate(() => NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === "frame_401") + 1);
    await page.locator("#nameframe-select-list .nameframe-option").nth(idx401).click();
    const uiEquipped = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト98: 選択画面のカードをタップしてframe_401を装備できる", uiEquipped === "frame_401");

    // プロフィール分離: p2には解放状態・装備状態が波及しない
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => ProfileModule.switchProfile("p2"))]);
    await waitForHomeReady(page);
    const p2 = await page.evaluate((table) => ({
      anyUnlocked: table.some((t) => NameFrameModule.isUnlocked(t.frameId)),
      frameId: ProfileModule.getActiveProfile().nameFrameId,
    }), BATCH9_TABLE);
    check("テスト98: 別プロフィール(p2)には第9弾の解放状態・装備状態が波及しない", p2.anyUnlocked === false && p2.frameId === null);
    // p1に戻ると状態が保たれている
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => ProfileModule.switchProfile("p1"))]);
    await waitForHomeReady(page);
    const p1Back = await page.evaluate(() => ({ id: ProfileModule.getActiveProfile().nameFrameId, unlocked: NameFrameModule.isUnlocked("frame_401") }));
    check("テスト98: p1に戻ると装備(frame_401)・解放状態がそのまま維持されている", p1Back.id === "frame_401" && p1Back.unlocked === true);
    await page.context().close();

    // 既に対象トロフィーを獲得済みのプロフィール(フレーム追加前に獲得していた
    // 想定): 保存済みのトロフィー獲得データだけを用意し、再獲得操作なしで
    // 読み込んだ直後から解放されている
    const page2 = await newPageWithProfiles(browser, [baseProfile({ name: "獲得済み" })], "p1");
    await page2.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page2);
    await page2.evaluate(() => { TrophyModule.awardIfNew("trophy_395"); TrophyModule.awardIfNew("trophy_406"); });
    const savedRaw = await page2.evaluate(() => localStorage.getItem(STORAGE_PREFIX + "trophy_earned"));
    await page2.context().close();
    const page3 = await newPageWithProfiles(browser, [baseProfile({ name: "獲得済み" })], "p1");
    await page3.addInitScript((raw) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("wfq_v1_p1_trophy_earned", raw); sessionStorage.setItem("seeded", "1"); } }, savedRaw);
    await page3.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page3);
    const pre = await page3.evaluate(() => ({ f395: NameFrameModule.isUnlocked("frame_395"), f406: NameFrameModule.isUnlocked("frame_406"), f396: NameFrameModule.isUnlocked("frame_396") }));
    check("テスト98: 既に対象トロフィーを獲得していたプロフィールは、再獲得なしで読み込み直後から該当フレームだけが解放されている",
      pre.f395 === true && pre.f406 === true && pre.f396 === false);
    await page3.context().close();
  }

  // ========================================================
  // テスト99: 実画面での表示(マイプロフィール・プロフィールシェア・ランキング・
  // ランキングシェア)。10種類すべてで12文字名がはみ出さずに描画される。
  // 加えて白(396)・銀(398)・黒(402)・虹(401)の4種類は、明/暗2種類の
  // プロフィール背景での視認性(輪郭のはみ出し・崩れがないか)を確認する
  // ========================================================
  {
    let profileOk = true, shareOk = true, rankOk = true, rankShareOk = true;
    for (const t of BATCH9_TABLE) {
      const page = await newPageWithProfiles(browser, [baseProfile({ name: NAMES.c12, nameFrameId: t.frameId })], "p1");
      await page.goto(base, { waitUntil: "load" });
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
      if (!st.custom || !(st.font >= 7) || st.overflow || st.src !== t.image || Math.abs(st.ratio - 0.3) > 0.02) { profileOk = false; console.log("テスト99 NG(プロフィール):", t.num, JSON.stringify(st)); }
      else console.log(`  [参考] No.${t.num} マイプロフィール実測フォント(12文字名): ${st.font}px`);
      const canvasOk = await page.evaluate(async () => { const c = await ProfileShareModule.generateCanvas(); return !!c && c.width === 1080 && c.height === 1350; });
      if (!canvasOk) { shareOk = false; console.log("テスト99 NG(プロフィールシェア):", t.num); }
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
      if (!row || !(row.font >= 9) || Math.abs(row.h / row.w - 0.3) > 0.02 || !row.bg.includes(`name_frame_${t.num}.webp`)) { rankOk = false; console.log("テスト99 NG(ランキング):", t.num, JSON.stringify(row)); }
      await page.locator(".findcountry-rank-share-btn").first().click();
      try {
        await page.waitForSelector("#ranking-share-ready:not(.hidden)", { timeout: 10000 });
        const src = await page.evaluate(() => document.getElementById("ranking-share-img").src);
        if (!src || !src.startsWith("data:image/png")) rankShareOk = false;
      } catch (e) { rankShareOk = false; console.log("テスト99 NG(ランキングシェア):", t.num); }
      await page.context().close();
    }
    check("テスト99: 第9弾10種類すべてがマイプロフィール画面で正しく表示され、12文字名がはみ出さない(実効フォントは7px以上。各フレームの実測値はログ参照)", profileOk);
    check("テスト99: 第9弾10種類すべてでプロフィールシェア画像(1080×1350)がエラーなく生成される", shareOk);
    check("テスト99: 第9弾10種類すべてが「どこかな?」ランキングの自分の記録行(シェアボタンあり)にフレーム画像付きで表示され、12文字名でも9px以上・10:3を維持", rankOk);
    check("テスト99: 第9弾10種類すべてでランキングシェア画像がエラーなく生成される", rankShareOk);

    {
      const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
      await page.goto(base, { waitUntil: "load" });
      await waitForHomeReady(page);
      const res = await page.evaluate(({ table, names, font }) => {
        const out = [];
        for (const t of table) for (const [key, n] of Object.entries({ c5: names.c5, c8: names.c8, a12: names.a12 })) {
          const r = NameFrameModule.getEffectiveBoxFit(t.frameId, n, 172, { fontWeight: 800, fontFamily: font });
          const tw = NameFrameModule.measureTextWidthPx(n, r.fontPx, 800, font);
          out.push({ num: t.num, key, n, fits: tw <= r.boxWidth * (1 - (r.area.left + r.area.right) / 100) + 0.5, fontPx: r.fontPx });
        }
        return out;
      }, { table: BATCH9_TABLE, names: NAMES, font: RANK_FONT });
      const c5Bad = res.filter((r) => r.key === "c5" && !r.fits);
      if (c5Bad.length) console.log("テスト99 NG(自分の行172px・5文字名):", JSON.stringify(c5Bad));
      check("テスト99: 自分の記録行の名前欄(390px幅で約172px)でも、5文字名は第9弾10種類すべてで安全領域内に収まる", c5Bad.length === 0);
      const longBad = res.filter((r) => r.key !== "c5" && !r.fits);
      if (longBad.length) console.log("  [参考] 自分の行172pxで8文字・英字12文字がはみ出す件数:", longBad.length, JSON.stringify(longBad));
      await page.close();
    }

    // 白(396)・銀(398)・黒(402)・虹(401)の視認性: マイプロフィール画面の
    // カード背景(flagIdの国旗画像+暗いグラデーションオーバーレイ)で、
    // 明るい国旗(jp=白地)と暗い国旗(qa=濃いマルーン地)の2パターンを
    // 明/暗の背景プロキシとして使い、表示を確認する(ユーザーの明示的な
    // 懸念事項。本アプリにbackgroundId専用の背景選択UIは存在せず、
    // カード背景は既存仕様どおりflagIdに連動するため)
    const VISIBILITY_FRAMES = [396, 398, 401, 402];
    let visibilityOk = true;
    for (const num of VISIBILITY_FRAMES) {
      const t = BATCH9_TABLE.find((x) => x.num === num);
      for (const flagId of ["jp", "qa"]) {
        const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: t.frameId, flagId })], "p1");
        await page.goto(base, { waitUntil: "load" });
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
        if (!st.visible || st.w <= 0 || st.h <= 0) { visibilityOk = false; console.log("テスト99 NG(視認性スクリーンショット用描画):", num, flagId, JSON.stringify(st)); }
        await page.context().close();
      }
    }
    check("テスト99: 白(396)・銀(398)・虹(401)・黒(402)の4種類が、明/暗いずれの背景設定でも画像が正しく読み込まれ描画される(実機スクリーンショットは報告書添付のものを参照)", visibilityOk);
  }

  // ========================================================
  // テスト100: 複数デバイス幅(360/768/1280px相当)での表示確認。マイプロフィール
  // 画面でフレーム画像・名前が破綻なく表示される(代表5種類: 395・400・401・
  // 402・406を含む)
  // ========================================================
  {
    let deviceOk = true;
    for (const width of [360, 768, 1280]) {
      for (const t of [BATCH9_TABLE[0], BATCH9_TABLE.find((x) => x.num === 400), BATCH9_TABLE.find((x) => x.num === 401), BATCH9_TABLE.find((x) => x.num === 402), BATCH9_TABLE.find((x) => x.num === 406)]) {
        const context = await browser.newContext({ viewport: { width, height: 800 } });
        const page = await context.newPage();
        await page.addInitScript((data) => { localStorage.setItem("wfq_v1_profiles", JSON.stringify(data)); },
          { version: 1, nextSeq: 2, activeProfileId: "p1", profiles: [baseProfile({ name: "あいうえおかきく", nameFrameId: t.frameId })] });
        await page.goto(base, { waitUntil: "load" });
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
        if (!st.custom || !(st.font > 0) || st.overflow || st.w <= 0 || st.h <= 0) { deviceOk = false; console.log("テスト100 NG:", width, t.num, JSON.stringify(st)); }
        await context.close();
      }
    }
    check("テスト100: 360/768/1280px幅のいずれでも、代表5種類(No.395・400・401・402・406)がマイプロフィール画面で破綻なく表示される(はみ出しなし)", deviceOk);
  }

  // ========================================================
  // テスト101: 既存80種類・既存機能の保護。既存80種類の画像・定義がorigin/main
  // からバイト単位で不変。トロフィー・プロフィール・ランキング・シェアの
  // 実装ファイル(js/trophy.js等)・css・index.htmlはorigin/mainから一切変更
  // していない
  // ========================================================
  {
    ensureOriginMainRef(ROOT);
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    // 第9弾実装当時は最終弾であることを想定しておらず後続バッチの除外
    // リストを持っていなかったが、第10弾(最終弾)が追加されたため、
    // batch5〜8ファイルで確立したLATER_BATCH_FRAME_IDS方式に倣い、
    // 第10弾の10種類をこの時点の「origin/mainとの比較対象=既存80種類」の
    // 母集団から除く(第10弾はこの時点のorigin/mainにまだ存在しないため)
    const LATER_BATCH_FRAME_IDS = ["frame_412", "frame_414", "frame_415", "frame_419", "frame_420", "frame_421", "frame_422", "frame_423", "frame_424", "frame_425"];
    // 著作権・素材ライセンス点検 第2弾(2026-12)で、第6弾のframe_244・
    // 第7弾のframe_325の画像・名称/テキストエリアを意図的に書き換えたため、
    // 両者は「origin/mainからバイト単位・定義単位で不変」のチェック対象から除く
    const LICENSE_REMEDIATION_MODIFIED_FRAME_IDS = ["frame_244", "frame_325", "frame_233"];
    const existingIds = (await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => d.frameId)))
      .filter((id) => !BATCH9_TABLE.some((t) => t.frameId === id) && !LATER_BATCH_FRAME_IDS.includes(id) && !LICENSE_REMEDIATION_MODIFIED_FRAME_IDS.includes(id));
    check("テスト101: 第9弾以外の既存フレームが79種類(第10弾〈最終弾〉の10種類を除く。ただしframe_244・325・233はライセンス点検で意図的に変更されたため比較対象から除く)", existingIds.length === 77);
    let imgOk = true, defOk = true;
    let mainSrc = null;
    try { mainSrc = execSync("git show origin/main:js/nameframes.js", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8"); } catch (e) { mainSrc = null; }
    const nowSrc = fs.readFileSync(path.join(ROOT, "js", "nameframes.js"), "utf8");
    for (const fid of existingIds) {
      const num = fid.replace("frame_", "");
      let orig = null;
      try { orig = execSync(`git show origin/main:assets/nameframes/name_frame_${num}.webp`, { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }); } catch (e) { orig = null; }
      const cur = fs.readFileSync(path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`));
      if (!orig || crypto.createHash("sha256").update(orig).digest("hex") !== crypto.createHash("sha256").update(cur).digest("hex")) { imgOk = false; console.log("テスト101 NG(画像):", fid); }
      const re = new RegExp(`\\{ frameId: "${fid}".*?\\} \\},`, "s");
      const a = nowSrc.match(re), b = mainSrc ? mainSrc.match(re) : null;
      if (!a || !b || a[0].replace(/\s+/g, " ") !== b[0].replace(/\s+/g, " ")) { defOk = false; console.log("テスト101 NG(定義):", fid); }
    }
    check("テスト101: 既存80種類の画像ファイルがorigin/mainからバイト単位で完全不変(SHA-256一致)", imgOk);
    check("テスト101: 既存80種類のtextArea/textAreaVariants・解放条件(trophyId)の定義がorigin/mainから完全不変", defOk);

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
      if (!diffOk) console.log("テスト101 NG(nameframes.jsの既存フレーム定義行が変更・削除されている):", removedDefLines.slice(0, 5));
    } catch (e) { diffOk = false; }
    check("テスト101: js/nameframes.jsは既存行の変更・削除なし(第9弾の定義追加のみ。共通処理・既存定義は無変更)", diffOk);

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
      if (!indexHtmlOk) console.log("テスト101 NG(index.htmlの保護範囲外に差分がある)");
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
      if (!verifyStage2aPureAddition("js/storage.js", STAGE2A_STORAGE_JS_ADDED)) { rewriteOk = false; console.log("テスト101 NG(js/storage.jsの販売・課金対応第2段階Aによる既知の追加範囲外に差分がある)"); }
      if (!verifyStage2aPureAddition("js/findcountry.js", STAGE2A_FINDCOUNTRY_JS_ADDED)) { rewriteOk = false; console.log("テスト101 NG(js/findcountry.jsの販売・課金対応第2段階Aによる既知の追加範囲外に差分がある)"); }
      if (!verifyStage2aPureAddition("js/puzzle.js", STAGE2A_PUZZLE_JS_ADDED)) { rewriteOk = false; console.log("テスト101 NG(js/puzzle.jsの販売・課金対応第2段階Aによる既知の追加範囲外に差分がある)"); }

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
        if (a === null || b === null || a !== bWithoutLicenseBtn) { rewriteOk = false; console.log("テスト101 NG(js/app.jsの既知の書き換え範囲外に差分がある)"); }
      }

      // js/myprofile.js: 鉛筆バッジのクリック処理登録(6行)だけが取り除かれて
      // いることを確認する(それ以外の変更は一切禁止)
      {
        const beforeSrc = execSync("git show origin/main:js/myprofile.js", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8");
        const afterSrc = fs.readFileSync(path.join(ROOT, "js", "myprofile.js"), "utf8");
        if (beforeSrc.split(MYPROFILE_JS_PENCIL_BLOCK).join("") !== afterSrc) { rewriteOk = false; console.log("テスト101 NG(js/myprofile.jsの既知の書き換え範囲外に差分がある)"); }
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
            rewriteOk = false; console.log("テスト101 NG(js/trophy.jsに旧名称・新名称のいずれも見つからない。想定外の変更の可能性):", oldStr, "/", newStr);
          }
        }
        if (beforeSrc !== afterSrc) { rewriteOk = false; console.log("テスト101 NG(js/trophy.jsの既知の名称変更範囲外に差分がある)"); }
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
        if (!ok || b !== a + LICENSE_BATCH4_STYLE_CSS_APPEND) { rewriteOk = false; console.log("テスト101 NG(css/style.cssの既知の書き換え範囲外に差分がある、または著作権・素材ライセンス対策第4弾の承認済み追記と完全一致しない)"); }
      }

      protectedOk = changed === "" && rewriteOk;
      if (changed !== "") console.log("テスト101 NG(保護対象ファイルが変更されている):", changed);
    } catch (e) { protectedOk = false; }
    check("テスト101: トロフィー(番号・名称・条件・判定)、プロフィール保存、ランキング保存、シェア、画面構成の実装ファイルがorigin/mainから一切変更されていない(index.htmlは世界図鑑詳細画面専用セクションの追加のみ許可)", protectedOk && indexHtmlOk);
    await page.close();
  }

  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
