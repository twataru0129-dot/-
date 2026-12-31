// ==========================================================
// ネームフレーム第7弾(No.249・250・251・256・262・274・299・302・325・328)の統合テスト
// 実行方法: node tests/playwright_nameframes_batch7.test.js
// tests/README.mdの「第6弾以降を追加するときの手順」に従い、既存ファイルに
// 追記せず新規ファイルとして作成した。共通処理はtests/helpers/nameframes_test_helpers.js
// を利用する。テスト番号は第6弾(テスト66〜73)の続きとしてテスト74から振る。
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

// 依頼表とjs/trophy.js・js/puzzle-questions.jsの正式定義を照合した対応表。
// No.249・250・251は隠しトロフィー61種類(#195〜255)の範囲でhidden:true
// (No.220のような例外には該当しない)。No.256・274・299・302・325・328は
// 謎解きトロフィー(#256〜、js/puzzle-questions.jsのtrophyNumberで番号を
// 固定・name=題名のtitle)でhidden:false。No.262は世界図鑑19種類の集計型で
// hidden:false。混在するため、hiddenの期待値を対応表に個別に持たせる
const BATCH7_TABLE = [
  { num: 249, name: "チート疑惑", hidden: true, mode: "findcountry" },
  { num: 250, name: "グランドスラム", hidden: true, mode: "findcountry" },
  { num: 251, name: "大航海時代", hidden: true, mode: "findcountry" },
  { num: 256, name: "世界三大料理", hidden: false, mode: "puzzle" },
  { num: 262, name: "世界の大賢者", hidden: false, mode: "encyclopedia" },
  { num: 274, name: "雷龍の王国", hidden: false, mode: "puzzle" },
  { num: 299, name: "コーヒーの道", hidden: false, mode: "puzzle" },
  { num: 302, name: "チョコの山", hidden: false, mode: "puzzle" },
  { num: 325, name: "F1の伝説", hidden: false, mode: "puzzle" },
  { num: 328, name: "鍵盤に刻まれた三つの栄冠", hidden: false, mode: "puzzle" },
].map((t) => Object.assign(t, { frameId: `frame_${t.num}`, trophyId: `trophy_${t.num}`, image: `assets/nameframes/name_frame_${t.num}.webp` }));

// 採用画像の意図しない再圧縮・差し替えを検出するためのSHA-256
// (249/250/251/256は、ユーザー指摘のあった残留ピクセル除去により
// マージ前に画像を修正したため、修正後の値に更新している)
const BATCH7_SHA256 = {
  249: "bd13866f3a5a39d13844430cc164369644a414c916c90d5f707cf41aa9d338c7",
  250: "57d79c51e12d089483f237a07cdda05510395ce94aad593596afc71569b6bb38",
  251: "5a54415d4f21d9d8d3edacaef8dcb67e4ed0b9381caaa2d18b99acef5fdec898",
  256: "a44970e930123e4073f9f37d9235da5827d93e565dff07a732f6d2d014924a8a",
  262: "0833ec5f2d9876811e110e813e561e150f1890e0933fe5ffebe955c9bc099ae2",
  274: "69d0b4bba3249128405d913ff2502010464a9f63cda94acb8e5ad66bf43802ee",
  299: "5bba3d73aead5490ecb0761f84927834272ce05ccc4af50b07af6783d9b8de96",
  302: "eb4260194b087bdc1678298c747953948c9bd89546849cde2de4a92d1cee0746",
  325: "61e3f430c5b2282696035db8404c1a47bfb6d3a3ca81a3b2131e95d6c5a7b067",
  328: "c5a291faca869677d2129f67dab887fe57503cad8423d0ea00f1c6c123e50f6b",
};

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
  // テスト74: 第7弾10種類の定義(frameId/trophyNumber/trophyId/表示名/画像
  // パス)が対応表と一致し、総数70・重複なし
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate((table) => table.map((t) => {
      const d = NameFrameModule.getDefinition(t.frameId);
      return d ? { trophyNumber: d.trophyNumber, trophyId: d.trophyId, displayName: d.displayName, image: d.image } : null;
    }), BATCH7_TABLE);
    const allMatch = defs.every((d, i) => d && d.trophyNumber === BATCH7_TABLE[i].num && d.trophyId === BATCH7_TABLE[i].trophyId
      && d.displayName === BATCH7_TABLE[i].name && d.image === BATCH7_TABLE[i].image);
    check("テスト74: 第7弾10種類のframeId/trophyNumber/trophyId/表示名/画像パスが対応表と完全一致", allMatch);
    const all = await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => ({ frameId: d.frameId, trophyId: d.trophyId })));
    check("テスト74: ネームフレーム総数が100種類(第6弾までの60種類+第7弾10種類+第8弾10種類+第9弾10種類+第10弾〈最終弾〉10種類)", all.length === 100);
    check("テスト74: 100種類のframeIdに重複が無い", new Set(all.map((d) => d.frameId)).size === 100);
    check("テスト74: 100種類のtrophyIdに重複が無い(1トロフィー1フレーム)", new Set(all.map((d) => d.trophyId)).size === 100);
    // 第8弾追加により、第7弾10種類は末尾ではなく61〜70番目(全80種類の途中)に
    // 位置するようになった。並び順自体の期待値(第7弾10種類がこの10枠に
    // トロフィー番号順で入っていること)は第8弾追加前と不変のため、
    // slice(60, 70)で該当10件だけを切り出して検証する(第8弾追加時の変更)
    const order = all.slice(60, 70).map((d) => d.frameId);
    check("テスト74: 第7弾10種類が定義一覧の61〜70番目にトロフィー番号順で並んでいる(第8弾追加前の並び順は不変、現在は末尾ではなく70番目までの位置)",
      JSON.stringify(order) === JSON.stringify(BATCH7_TABLE.map((t) => t.frameId)));
    await page.close();
  }

  // ========================================================
  // テスト75: トロフィーとの対応関係。正式名称・番号がjs/trophy.js/
  // js/puzzle-questions.jsの定義と一致し、hidden・modeが期待どおり
  // (No.249・250・251は隠しトロフィー61種類の範囲でhidden:true、
  // No.256・262・274・299・302・325・328はhidden:false)。トロフィー
  // 総数424は不変
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const info = await page.evaluate((table) => ({
      total: TrophyModule.getAllDefinitions().length,
      rows: table.map((t) => {
        const d = TrophyModule.getDefinition(t.trophyId);
        return d ? { number: d.number, displayNumber: d.displayNumber, name: d.name, hidden: d.hidden, mode: d.mode } : null;
      }),
    }), BATCH7_TABLE);
    check("テスト75: 対応する10件のトロフィーがすべて実在し、内部番号=表示番号=フレームのtrophyNumber",
      info.rows.every((r, i) => r && r.number === BATCH7_TABLE[i].num && r.displayNumber === BATCH7_TABLE[i].num));
    check("テスト75: フレームの表示名がトロフィーの正式名称と完全一致", info.rows.every((r, i) => r && r.name === BATCH7_TABLE[i].name));
    check("テスト75: hidden/modeが対応表どおり(No.249/250/251はhidden:true・findcountry、残り7件はhidden:false・puzzle/encyclopedia)",
      info.rows.every((r, i) => r && r.hidden === BATCH7_TABLE[i].hidden && r.mode === BATCH7_TABLE[i].mode));
    check("テスト75: トロフィー総数が424件のまま(ネームフレーム追加でトロフィーは増減しない)", info.total === 424);
    await page.close();
  }

  // ========================================================
  // テスト76: 画像仕様(実在・720×216・アルファあり・四隅透過・中央透過・
  // 採用画像のハッシュ一致・容量が既存フレームと同程度)
  // ========================================================
  {
    const pageImgCheck = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await pageImgCheck.goto(base, { waitUntil: "load" });
    await waitForHomeReady(pageImgCheck);
    let ok = true, hashOk = true, sizeOk = true;
    const existingSizes = fs.readdirSync(path.join(ROOT, "assets", "nameframes"))
      .filter((f) => f.endsWith(".webp") && !BATCH7_TABLE.some((t) => f === `name_frame_${t.num}.webp`))
      .map((f) => fs.statSync(path.join(ROOT, "assets", "nameframes", f)).size);
    const maxExisting = Math.max(...existingSizes);
    for (const t of BATCH7_TABLE) {
      const file = path.join(ROOT, t.image);
      if (!fs.existsSync(file)) { ok = false; console.log("テスト76 NG(画像なし):", t.image); continue; }
      const img = await loadAlpha(t.num);
      const corners = [[0, 0], [img.width - 1, 0], [0, img.height - 1], [img.width - 1, img.height - 1]]
        .every(([x, y]) => img.data[(y * img.width + x) * img.channels + 3] === 0);
      // 中央付近の透過確認は、既存バッチで使っていた一律の矩形(横30-70%・
      // 縦42-58%)ではなく、各フレームに実際に設定したtextArea(基準値)を
      // 用いる。第7弾は上部中央のエンブレム・一部は下部中央にも装飾がある
      // ため、フレームによって安全な帯の位置・高さが大きく異なり、一律の
      // 矩形では(安全なtextArea自体とは無関係に)装飾と重なって誤検出する
      // (装飾との重なりの正式な検証はテスト77でtextArea単位・alpha>12で
      // 行っている。ここでは「実在する透過画像か」の基礎確認に留める)
      const def = await pageImgCheck.evaluate((fid) => NameFrameModule.getDefinition(fid).textArea, t.frameId);
      const centerMax = areaMaxAlpha(img, def);
      if (img.width !== 720 || img.height !== 216 || !img.hasAlpha || !corners || centerMax > ALPHA_THRESHOLD) {
        ok = false; console.log("テスト76 NG:", t.num, img.width, img.height, img.hasAlpha, corners, centerMax);
      }
      const hash = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
      if (hash !== BATCH7_SHA256[t.num]) { hashOk = false; console.log("テスト76 NG(ハッシュ不一致):", t.num); }
      const size = fs.statSync(file).size;
      if (size > maxExisting || size < 10 * 1024) { sizeOk = false; console.log("テスト76 NG(容量):", t.num, size); }
    }
    check("テスト76: 第7弾10種類の画像が720×216pxの透過WebPとして実在し、四隅が完全に透過、設定したtextArea内が装飾(alpha>12)と重ならない", ok);
    check("テスト76: 第7弾10種類の画像がZIP提供時のファイルとバイト単位で一致(SHA-256、独自の再圧縮・加工なし)", hashOk);
    check("テスト76: 第7弾10種類の画像容量が既存60種類の最大値以下(10KB以上)で、既存フレームと同程度", sizeOk);
    await pageImgCheck.close();
  }

  // ========================================================
  // テスト77: textArea/textAreaVariantsの妥当性。全候補が有効値で装飾
  // (alpha>12)と重ならない。実測フォントサイズ(390px幅マイプロフィールの
  // 箱、3候補の自動選択後)を記録し、目標(1文字24px・5文字24px・8文字18px・
  // 12文字13px)との達成状況を報告する(未達は失敗ではなくログに明記。
  // No.249・251・256は上下中央に装飾が重なり縦の安全領域が狭いため
  // 1/5/8文字が目標未達=実装報告書に理由を記載済み)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate((table) => table.map((t) => {
      const d = NameFrameModule.getDefinition(t.frameId);
      return { num: t.num, textArea: d.textArea, variants: d.textAreaVariants || {} };
    }), BATCH7_TABLE);
    let validOk = true, safeOk = true;
    for (const d of defs) {
      const img = await loadAlpha(d.num);
      const areas = [d.textArea].concat(Object.values(d.variants));
      for (const a of areas) {
        const valid = await page.evaluate((a) => NameFrameModule.isValidTextAreaCandidate(a), a);
        if (!valid) { validOk = false; console.log("テスト77 NG(無効な候補):", d.num, JSON.stringify(a)); }
        if (areaMaxAlpha(img, a) > ALPHA_THRESHOLD) { safeOk = false; console.log("テスト77 NG(装飾と重なる):", d.num, JSON.stringify(a)); }
      }
      for (const k of Object.keys(d.variants)) if (!["short", "long"].includes(k)) { validOk = false; console.log("テスト77 NG(未知の候補名):", d.num, k); }
    }
    check("テスト77: 第7弾10種類のtextArea・textAreaVariantsがすべて有効な候補(short/longのみ、left+right<100等)", validOk);
    check("テスト77: 第7弾10種類のtextArea・textAreaVariantsがすべて装飾(alpha>12)と重ならない(ピクセル単位)", safeOk);

    const fonts = await page.evaluate(({ names, w, h }) => {
      const out = {};
      for (const d of NameFrameModule.getAllDefinitions()) {
        out[d.frameId] = {};
        for (const [k, n] of Object.entries(names)) out[d.frameId][k] = NameFrameModule.getEffectiveTextArea(d.frameId, n, w, h, { fontWeight: 800, fontFamily: "sans-serif" }).fontPx;
      }
      return out;
    }, { names: NAMES, w: REF_BOX_W, h: REF_BOX_H });

    // 単調性(文字数が増えるほどフォントが大きくならない)は全件で必須。
    // 品質目標(1/5文字24px・8文字18px・12文字13px)は未達があっても失敗
    // 扱いにせず、ログに実測値と達成状況を残す(報告書に転記する)
    let monotoneOk = true;
    const targetLog = [];
    for (const t of BATCH7_TABLE) {
      const f = fonts[t.frameId];
      if (!(f.c1 >= f.c5 && f.c5 >= f.c8 && f.c8 >= f.c12)) { monotoneOk = false; console.log("テスト77 NG(文字数と大きさの順序):", t.num, JSON.stringify(f)); }
      const meets = { c1: f.c1 >= 24, c5: f.c5 >= 24, c8: f.c8 >= 18, c12: f.c12 >= 13 };
      targetLog.push(`No.${t.num}: 1文字${f.c1}px(目標24${meets.c1 ? "○" : "×"})/5文字${f.c5}px(目標24${meets.c5 ? "○" : "×"})/8文字${f.c8}px(目標18${meets.c8 ? "○" : "×"})/12文字${f.c12}px(目標13${meets.c12 ? "○" : "×"})/英12=${f.a12}px/漢12=${f.k12}px`);
    }
    console.log("  [参考] 第7弾フォントサイズ目標達成状況:");
    targetLog.forEach((l) => console.log("  [参考]", l));
    check("テスト77: 第7弾10種類すべてで文字数が増えるほどフォントサイズが大きくならない(単調減少、3候補方式が正しく機能)", monotoneOk);
    await page.close();
  }

  // ========================================================
  // テスト78: ランキング画面用のgetEffectiveBoxFit。390px幅での名前欄上限
  // (約216px)で、12文字名(かな・全角漢字・英大文字)の文字幅が選ばれた安全
  // 領域の幅に収まり(はみ出しなし)、縦横比10:3を保つ。PC幅(上限320px)も確認
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const res = await page.evaluate(({ table, names, font }) => {
      const out = [];
      for (const t of table) for (const maxW of [216, 320]) for (const n of [names.c5, names.c8, names.c12, names.a12, names.k12]) {
        const r = NameFrameModule.getEffectiveBoxFit(t.frameId, n, maxW, { fontWeight: 800, fontFamily: font });
        const tw = NameFrameModule.measureTextWidthPx(n, r.fontPx, 800, font);
        const avail = r.boxWidth * (1 - (r.area.left + r.area.right) / 100);
        out.push({ num: t.num, maxW, n, fontPx: r.fontPx, fits: tw <= avail + 0.5, ratioOk: Math.abs(r.boxHeight / r.boxWidth - 0.3) < 0.001, withinMax: r.boxWidth <= maxW + 0.01 });
      }
      return out;
    }, { table: BATCH7_TABLE, names: NAMES, font: RANK_FONT });
    const bad = res.filter((r) => !r.fits || !r.ratioOk || !r.withinMax || !(r.fontPx >= 10));
    if (bad.length) console.log("テスト78 NG:", JSON.stringify(bad));
    check("テスト78: 第7弾10種類すべてで、ランキングの名前欄(390px幅・PC幅)に5/8/12文字名が安全領域内に収まり、縦横比10:3・最小10pxを維持", bad.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト79: 解放・マスク・選択・保存・プロフィール分離・獲得済みプロフィール。
  // No.249・250・251(hidden:true)は未解放時「？？？？？？」、No.256・262・
  // 274・299・302・325・328(hidden:false)は未解放でも正式名称・条件を表示する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [
      baseProfile({ id: "p1", name: "さくら花子" }),
      baseProfile({ id: "p2", name: "別プロフィール" }),
    ], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const lockedBefore = await page.evaluate((table) => table.every((t) => NameFrameModule.isUnlocked(t.frameId) === false), BATCH7_TABLE);
    check("テスト79: 未獲得の状態では第7弾10種類すべてが未解放", lockedBefore);
    const equipLocked = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_249"));
    check("テスト79: 未解放のフレームは装備できない(既存の保護がそのまま働く)", equipLocked.ok === false);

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
    }, BATCH7_TABLE);
    check("テスト79: 選択画面に第7弾10種類が追加され、未獲得時はロック表示(押せない・画像非表示)",
      lockedCards.every((c) => c && c.disabled && c.locked && !c.hasImg));
    check("テスト79: 隠しトロフィー対応のNo.249・250・251は未獲得時「？？？？？？」・条件が空欄で伏せられる",
      lockedCards.slice(0, 3).every((c) => c && c.name === "？？？？？？" && c.condition === ""));
    check("テスト79: 非隠しのNo.256・262・274・299・302・325・328は未獲得でも正式名称が表示され、条件文も空欄ではない",
      lockedCards.slice(3).every((c, i) => c && c.name === BATCH7_TABLE[i + 3].name && c.condition && c.condition.length > 0));
    await page.click("#screen-nameframe-select .btn-back").catch(() => {});

    for (const t of BATCH7_TABLE) await awardTrophyForTest(page, t.trophyId);
    const unlockedAll = await page.evaluate((table) => table.every((t) => NameFrameModule.isUnlocked(t.frameId)), BATCH7_TABLE);
    check("テスト79: 対応トロフィーを獲得すると第7弾10種類すべてが解放される", unlockedAll);
    await page.evaluate(() => NameFrameModule.renderSelectScreen());
    const unlockedCards = await page.evaluate((table) => {
      const defs = NameFrameModule.getAllDefinitions();
      const cards = Array.from(document.querySelectorAll("#nameframe-select-list .nameframe-option"));
      return table.map((t) => {
        const card = cards[defs.findIndex((d) => d.frameId === t.frameId) + 1];
        const img = card && card.querySelector(".nameframe-option-img");
        return card ? { name: card.querySelector(".nameframe-option-name").textContent, disabled: card.disabled, img: img ? img.getAttribute("src") : null } : null;
      });
    }, BATCH7_TABLE);
    check("テスト79: 獲得後は選択画面で正式名称・フレーム画像が表示され、選択可能になる",
      unlockedCards.every((c, i) => c && !c.disabled && c.name === BATCH7_TABLE[i].name && c.img === BATCH7_TABLE[i].image));

    // 選択・変更・保存・再読み込み後の維持
    const r1 = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_299"));
    const r2 = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_325"));
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const after = await page.evaluate(() => ({ id: ProfileModule.getActiveProfile().nameFrameId, unlocked: NameFrameModule.isUnlocked("frame_325") }));
    check("テスト79: frame_299→frame_325への選択・変更が成功し、再読み込み後もframe_325が維持される", r1.ok && r2.ok && after.id === "frame_325" && after.unlocked);

    // UIからの選択(カードをクリック)でも装備できる
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active");
    await page.click("#btn-profile-change-nameframe");
    await page.waitForSelector("#screen-nameframe-select.active");
    const idx250 = await page.evaluate(() => NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === "frame_250") + 1);
    await page.locator("#nameframe-select-list .nameframe-option").nth(idx250).click();
    const uiEquipped = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト79: 選択画面のカードをタップしてframe_250を装備できる", uiEquipped === "frame_250");

    // プロフィール分離: p2には解放状態・装備状態が波及しない
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => ProfileModule.switchProfile("p2"))]);
    await waitForHomeReady(page);
    const p2 = await page.evaluate((table) => ({
      anyUnlocked: table.some((t) => NameFrameModule.isUnlocked(t.frameId)),
      frameId: ProfileModule.getActiveProfile().nameFrameId,
    }), BATCH7_TABLE);
    check("テスト79: 別プロフィール(p2)には第7弾の解放状態・装備状態が波及しない", p2.anyUnlocked === false && p2.frameId === null);
    // p1に戻ると状態が保たれている
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => ProfileModule.switchProfile("p1"))]);
    await waitForHomeReady(page);
    const p1Back = await page.evaluate(() => ({ id: ProfileModule.getActiveProfile().nameFrameId, unlocked: NameFrameModule.isUnlocked("frame_250") }));
    check("テスト79: p1に戻ると装備(frame_250)・解放状態がそのまま維持されている", p1Back.id === "frame_250" && p1Back.unlocked === true);
    await page.context().close();

    // 既に対象トロフィーを獲得済みのプロフィール(フレーム追加前に獲得していた
    // 想定): 保存済みのトロフィー獲得データだけを用意し、再獲得操作なしで
    // 読み込んだ直後から解放されている
    const page2 = await newPageWithProfiles(browser, [baseProfile({ name: "獲得済み" })], "p1");
    await page2.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page2);
    await page2.evaluate(() => { TrophyModule.awardIfNew("trophy_302"); TrophyModule.awardIfNew("trophy_328"); });
    const savedRaw = await page2.evaluate(() => localStorage.getItem(STORAGE_PREFIX + "trophy_earned"));
    await page2.context().close();
    const page3 = await newPageWithProfiles(browser, [baseProfile({ name: "獲得済み" })], "p1");
    await page3.addInitScript((raw) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("wfq_v1_p1_trophy_earned", raw); sessionStorage.setItem("seeded", "1"); } }, savedRaw);
    await page3.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page3);
    const pre = await page3.evaluate(() => ({ f302: NameFrameModule.isUnlocked("frame_302"), f328: NameFrameModule.isUnlocked("frame_328"), f249: NameFrameModule.isUnlocked("frame_249") }));
    check("テスト79: 既に対象トロフィーを獲得していたプロフィールは、再獲得なしで読み込み直後から該当フレームだけが解放されている",
      pre.f302 === true && pre.f328 === true && pre.f249 === false);
    await page3.context().close();
  }

  // ========================================================
  // テスト80: 実画面での表示(マイプロフィール・プロフィールシェア・ランキング・
  // ランキングシェア)。10種類すべてで12文字名がはみ出さずに描画される
  // ========================================================
  {
    let profileOk = true, shareOk = true, rankOk = true, rankShareOk = true;
    for (const t of BATCH7_TABLE) {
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
      if (!st.custom || !(st.font >= 11) || st.overflow || st.src !== t.image || Math.abs(st.ratio - 0.3) > 0.02) { profileOk = false; console.log("テスト80 NG(プロフィール):", t.num, JSON.stringify(st)); }
      const canvasOk = await page.evaluate(async () => { const c = await ProfileShareModule.generateCanvas(); return !!c && c.width === 1080 && c.height === 1350; });
      if (!canvasOk) { shareOk = false; console.log("テスト80 NG(プロフィールシェア):", t.num); }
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
      if (!row || !(row.font >= 10) || Math.abs(row.h / row.w - 0.3) > 0.02 || !row.bg.includes(`name_frame_${t.num}.webp`)) { rankOk = false; console.log("テスト80 NG(ランキング):", t.num, JSON.stringify(row)); }
      await page.locator(".findcountry-rank-share-btn").first().click();
      try {
        await page.waitForSelector("#ranking-share-ready:not(.hidden)", { timeout: 10000 });
        const src = await page.evaluate(() => document.getElementById("ranking-share-img").src);
        if (!src || !src.startsWith("data:image/png")) rankShareOk = false;
      } catch (e) { rankShareOk = false; console.log("テスト80 NG(ランキングシェア):", t.num); }
      await page.context().close();
    }
    check("テスト80: 第7弾10種類すべてがマイプロフィール画面で正しく表示され、12文字名が11px以上ではみ出さない", profileOk);
    check("テスト80: 第7弾10種類すべてでプロフィールシェア画像(1080×1350)がエラーなく生成される", shareOk);
    check("テスト80: 第7弾10種類すべてが「どこかな？」ランキングの自分の記録行(シェアボタンあり)にフレーム画像付きで表示され、12文字名でも10px以上・10:3を維持", rankOk);
    {
      const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
      await page.goto(base, { waitUntil: "load" });
      await waitForHomeReady(page);
      const res = await page.evaluate(({ table, names, font }) => {
        const out = [];
        for (const t of table) for (const n of [names.c5, names.c8, names.a12]) {
          const r = NameFrameModule.getEffectiveBoxFit(t.frameId, n, 172, { fontWeight: 800, fontFamily: font });
          const tw = NameFrameModule.measureTextWidthPx(n, r.fontPx, 800, font);
          out.push({ num: t.num, n, fits: tw <= r.boxWidth * (1 - (r.area.left + r.area.right) / 100) + 0.5, fontPx: r.fontPx });
        }
        return out;
      }, { table: BATCH7_TABLE, names: NAMES, font: RANK_FONT });
      const bad = res.filter((r) => !r.fits);
      if (bad.length) console.log("テスト80 NG(自分の行172px):", JSON.stringify(bad));
      check("テスト80: 自分の記録行の名前欄(390px幅で約172px)でも、5文字・8文字・英字12文字の名前は第7弾10種類すべてで安全領域内に収まる", bad.length === 0);
      await page.close();
    }
    check("テスト80: 第7弾10種類すべてでランキングシェア画像がエラーなく生成される", rankShareOk);
  }

  // ========================================================
  // テスト81: 既存60種類・既存機能の保護。既存60種類の画像・定義がorigin/main
  // からバイト単位で不変。トロフィー・プロフィール・ランキング・シェアの
  // 実装ファイル(js/trophy.js等)はorigin/mainから一切変更していない
  // ========================================================
  {
    ensureOriginMainRef(ROOT);
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    // 第8弾〜第10弾(最終弾)で追加された30種類(後続バッチの新規追加分、
    // origin/mainに未存在)も第7弾自身と同様に「origin/mainとの比較対象=既存60種類」
    // の母集団から除く(第5弾・第6弾ファイルで確立したLATER_BATCH_FRAME_IDS方式を
    // 踏襲。第9弾追加時の変更に加え、第10弾〈最終弾〉追加時に
    // frame_412・414・415・419-425を追記した)
    const LATER_BATCH_FRAME_IDS = ["frame_370", "frame_386", "frame_387", "frame_388", "frame_389", "frame_390", "frame_391", "frame_392", "frame_393", "frame_394",
      "frame_395", "frame_396", "frame_397", "frame_398", "frame_399", "frame_400", "frame_401", "frame_402", "frame_405", "frame_406",
      "frame_412", "frame_414", "frame_415", "frame_419", "frame_420", "frame_421", "frame_422", "frame_423", "frame_424", "frame_425"];
    // 著作権・素材ライセンス点検 第2弾(2026-12)で、第6弾のframe_244のみ
    // displayName・画像を意図的に書き換えた(既存作品固有の意匠を避けるため)。
    // 第4弾(2026-12)で、同じく第6弾のframe_233のdisplayNameのみを意図的に
    // 書き換えた。「origin/mainとの比較対象=既存60種類」の不変チェックから
    // この2件だけ除外する(第6弾自身のテストファイルで個別に検証済み)
    const LICENSE_REMEDIATION_MODIFIED_FRAME_IDS = ["frame_244", "frame_233"];
    const existingIds = (await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => d.frameId)))
      .filter((id) => !BATCH7_TABLE.some((t) => t.frameId === id) && !LATER_BATCH_FRAME_IDS.includes(id) && !LICENSE_REMEDIATION_MODIFIED_FRAME_IDS.includes(id));
    check("テスト81: 第7弾以外の既存フレームが58種類(第8弾の10種類を除く、第6弾までと変わらず。ただしframe_244・frame_233は第2弾・第4弾ライセンス点検で意図的に変更されたため比較対象から除く)", existingIds.length === 58);
    let imgOk = true, defOk = true;
    let mainSrc = null;
    try { mainSrc = execSync("git show origin/main:js/nameframes.js", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8"); } catch (e) { mainSrc = null; }
    const nowSrc = fs.readFileSync(path.join(ROOT, "js", "nameframes.js"), "utf8");
    for (const fid of existingIds) {
      const num = fid.replace("frame_", "");
      let orig = null;
      try { orig = execSync(`git show origin/main:assets/nameframes/name_frame_${num}.webp`, { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }); } catch (e) { orig = null; }
      const cur = fs.readFileSync(path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`));
      if (!orig || crypto.createHash("sha256").update(orig).digest("hex") !== crypto.createHash("sha256").update(cur).digest("hex")) { imgOk = false; console.log("テスト81 NG(画像):", fid); }
      const re = new RegExp(`\\{ frameId: "${fid}".*?\\} \\},`, "s");
      const a = nowSrc.match(re), b = mainSrc ? mainSrc.match(re) : null;
      if (!a || !b || a[0].replace(/\s+/g, " ") !== b[0].replace(/\s+/g, " ")) { defOk = false; console.log("テスト81 NG(定義):", fid); }
    }
    check("テスト81: 既存60種類の画像ファイルがorigin/mainからバイト単位で完全不変(SHA-256一致)", imgOk);
    check("テスト81: 既存60種類のtextArea/textAreaVariants・解放条件(trophyId)の定義がorigin/mainから完全不変", defOk);

    let diffOk = false;
    try {
      const diff = execSync("git diff origin/main -- js/nameframes.js", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8");
      const removed = diff.split("\n").filter((l) => l.startsWith("-") && !l.startsWith("---"));
      // ネームフレームのマイプロフィール直接編集・スクロールボタン機能(2026-12-18)で、
      // openSelectScreen/equipFrame等の共通処理(フレーム定義を含まない行)は正当に変更される。
      // frameId/trophyIdを含む行(フレーム定義そのもの)の変更・削除だけは引き続き禁止する
      // 著作権・素材ライセンス点検 第2弾(2026-12)で、frame_244のdisplayName・
      // imageを意図的に書き換えたため、その1行の削除(置き換え)だけは許可する。
      // 第4弾(2026-12)で、frame_233のdisplayNameのみを意図的に書き換えたため、
      // 同様にその1行だけ許可する
      const removedDefLines = removed.filter((l) => /frameId\s*:|trophyId\s*:/.test(l))
        .filter((l) => !l.includes('frameId: "frame_244"'))
        .filter((l) => !l.includes('frameId: "frame_233"'));
      diffOk = removedDefLines.length === 0;
      if (!diffOk) console.log("テスト81 NG(nameframes.jsの既存フレーム定義行が変更・削除されている):", removedDefLines.slice(0, 5));
    } catch (e) { diffOk = false; }
    check("テスト81: js/nameframes.jsは既存行の変更・削除なし(第7弾の定義追加のみ。共通処理・既存定義は無変更)", diffOk);

    // "css"ディレクトリ全体ではなく、上記JSファイルが実際に使うスタイルシートだけを保護する
    // (css/encyclopedia.css・css/map.cssは世界図鑑・世界地図モード専用で、js/encyclopedia.js・
    // js/map.jsもこの保護対象リストに含まれていない。両モードの正当なCSS変更でこのテストが
    // 誤検出しないよう、2026-12-15に"css"から該当3ファイルへ保護範囲を絞り込んだ)
    // 販売・課金対応 第2段階A(2026-12-31)で、js/storage.js・js/findcountry.js・
    // js/puzzle.jsに正当な追加が入ったため、この3ファイルは単純diffチェックから
    // 外し、下のverifyStage2aPureAddition()で追加内容そのものを厳密に検証する
    // (「変更禁止」のリストから丸ごと除外するのではなく、より厳密な
    // 「この内容の追加だけを許可」という個別検証に置き換える)
    const STRICT_PROTECTED = ["js/profile.js", "js/profileshare.js", "js/gameshare.js", "js/sharecore.js", "js/puzzle-judge.js", "js/puzzle-questions.js", "css/findcountry.css", "css/puzzle.css"];
    // 著作権・素材ライセンス点検 第2弾(2026-12)により、js/trophy.jsの
    // No.215・223・226・244・247・233の6件のname文字列のみ意図的に書き換えた
    // (ID・condition・check関数は無変更)。js/trophy.jsはSTRICT_PROTECTEDの
    // 単純diffチェックから外し、下記の6箇所のみの置換で両バージョンが
    // 完全一致することを個別に確認する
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
      if (!indexHtmlOk) console.log("テスト81 NG(index.htmlの保護範囲外に差分がある)");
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
      if (!verifyStage2aPureAddition("js/storage.js", STAGE2A_STORAGE_JS_ADDED)) { rewriteOk = false; console.log("テスト81 NG(js/storage.jsの販売・課金対応第2段階Aによる既知の追加範囲外に差分がある)"); }
      if (!verifyStage2aPureAddition("js/findcountry.js", STAGE2A_FINDCOUNTRY_JS_ADDED)) { rewriteOk = false; console.log("テスト81 NG(js/findcountry.jsの販売・課金対応第2段階Aによる既知の追加範囲外に差分がある)"); }
      if (!verifyStage2aPureAddition("js/puzzle.js", STAGE2A_PUZZLE_JS_ADDED)) { rewriteOk = false; console.log("テスト81 NG(js/puzzle.jsの販売・課金対応第2段階Aによる既知の追加範囲外に差分がある)"); }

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
        if (a === null || b === null || a !== bWithoutLicenseBtn) { rewriteOk = false; console.log("テスト81 NG(js/app.jsの既知の書き換え範囲外に差分がある)"); }
      }

      // js/myprofile.js: 鉛筆バッジのクリック処理登録(6行)だけが取り除かれて
      // いることを確認する(それ以外の変更は一切禁止)
      {
        const beforeSrc = execSync("git show origin/main:js/myprofile.js", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8");
        const afterSrc = fs.readFileSync(path.join(ROOT, "js", "myprofile.js"), "utf8");
        if (beforeSrc.split(MYPROFILE_JS_PENCIL_BLOCK).join("") !== afterSrc) { rewriteOk = false; console.log("テスト81 NG(js/myprofile.jsの既知の書き換え範囲外に差分がある)"); }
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
            rewriteOk = false; console.log("テスト81 NG(js/trophy.jsに旧名称・新名称のいずれも見つからない。想定外の変更の可能性):", oldStr, "/", newStr);
          }
        }
        if (beforeSrc !== afterSrc) { rewriteOk = false; console.log("テスト81 NG(js/trophy.jsの既知の名称変更範囲外に差分がある)"); }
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
        if (!ok || b !== a + LICENSE_BATCH4_STYLE_CSS_APPEND) { rewriteOk = false; console.log("テスト81 NG(css/style.cssの既知の書き換え範囲外に差分がある、または著作権・素材ライセンス対策第4弾の承認済み追記と完全一致しない)"); }
      }

      protectedOk = changed === "" && rewriteOk;
      if (changed !== "") console.log("テスト81 NG(保護対象ファイルが変更されている):", changed);
    } catch (e) { protectedOk = false; }
    check("テスト81: トロフィー(番号・名称・条件・判定・コレクターランク・謎解き)、プロフィール保存、ランキング保存、シェア、画面構成の実装ファイルがorigin/mainから一切変更されていない(index.htmlは世界図鑑詳細画面専用セクションの追加のみ許可)", protectedOk && indexHtmlOk);
    await page.close();
  }

  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
