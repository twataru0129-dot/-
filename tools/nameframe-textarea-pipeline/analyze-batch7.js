// ネームフレーム第7弾(No.249・250・251・256・262・274・299・302・325・328)の
// textArea/textAreaVariants候補比較。
// 使い方(リポジトリルートから): node tools/nameframe-textarea-pipeline/analyze-batch7.js
//
// 方針(PR#146以降の3候補方式・PR#150/151の候補比較方式を踏襲):
//  1. 候補の列挙: 左右対称探索(searchCandidates)+左右独立探索
//     (searchCandidatesAsymmetric)を、複数の基準行(anchorY)で実行する。
//     No.262・274・299・302・325・328(いずれも上部中央にエンブレム)のように装飾が上に張り出す
//     フレームは、名前領域の縦の中心が画像の中心行と一致しないため。
//  2. 各候補を本番のjs/nameframes.js(ヘッドレスChromium)で評価し、1・5・8・12
//     文字の実際のフォントサイズを得る(計算式の二重実装はしない)。
//  3. 装飾(alpha>12)と重なる候補は除外(verifyNoOverlapで画素単位に再検証)。
//  4. 基準textArea・short・longの3枠の組み合わせを選ぶ。実際の表示は3枠のうち
//     最大のフォントサイズになる候補が自動選択されるため、評価は「3枠の最大値」
//     で行う。優先順位は 12文字 > 8文字 > 5文字 > 1文字(辞書式)で、同点時は
//     安全領域の面積が大きい(=上下左右の余白が均等に取れる)候補を優先する。
//     基準textAreaは8文字名で最大となる候補(短い名前でも長い名前でも中庸に
//     使えるフォールバック)、shortは5文字名、longは12文字名で最大となる候補
//     とし、基準と同点しか出せない枠は追加しない(不要な候補を増やさない)。
const path = require("path");
const fs = require("fs");
const { loadAlphaImage, searchCandidates, searchCandidatesAsymmetric, verifyNoOverlap } = require("./lib/pixelSearch");
const { drawOverlay } = require("./lib/overlay");
const { FontEvaluator } = require("./lib/fontEval");

const FRAMES = ["249", "250", "251", "256", "262", "274", "299", "302", "325", "328"];
const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");
fs.mkdirSync(OUT_DIR, { recursive: true });

const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };
const KEYS = ["c12", "c8", "c5", "c1"]; // 辞書式の優先順位
const RANK_NAMES = ["あいうえおかきくけこさし", "天地玄黄宇宙洪荒日月盈昃", "ABCDEFGHIJKL"];
const RANK_FONT = '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';
const REF_BOX_W = 232, REF_BOX_H = 70; // 390px幅マイプロフィール実測値(calibrate_reference_box.js)
const OPTS = { fontWeight: 800, fontFamily: "sans-serif" };
const CLEAR_X = Number(process.env.CLEAR_X || 1.5); // 追加の横余白(%)
const CLEAR_Y = Number(process.env.CLEAR_Y || 1.5); // 追加の縦余白(%)
const SUFFIX = process.env.SUFFIX || "";

function areaOf(a) { return (100 - a.left - a.right) * (100 - a.top - a.bottom); }
function key(a) { return `${a.left}/${a.right}/${a.top}/${a.bottom}`; }

async function main() {
  const evaluator = new FontEvaluator();
  await evaluator.init();
  // 全名前の評価をページ内でまとめて行う(候補数が多いため)
  const evalAll = (frameId, areas) => evaluator.page.evaluate(({ frameId, areas, names, opts, w, h, rankNames, rankMaxW, rankFont }) => {
    const def = NameFrameModule.getDefinition(frameId);
    const original = def.textArea;
    const out = areas.map((area) => {
      def.textArea = area;
      const f = {};
      for (const [k, n] of Object.entries(names)) f[k] = NameFrameModule.fitSingleLineFontPx(n, frameId, w, h, opts);
      // ランキング画面(390px幅で名前欄の上限が約216px、最小10px)で、12文字の
      // 名前(かな・全角漢字・英大文字)が安全領域の幅に収まるか。ランキングは
      // 全候補が最小フォントで同点になると基準textAreaが選ばれる(既存の
      // タイブレーク仕様)ため、基準textArea自体がこれを満たすかを確認する
      f.rankFits = rankNames.every((n) => {
        const r = NameFrameModule.fitBoxToMaxWidth(n, frameId, rankMaxW, { fontWeight: 800, fontFamily: rankFont });
        const tw = NameFrameModule.measureTextWidthPx(n, r.fontPx, 800, rankFont);
        return tw <= r.boxWidth * (1 - (area.left + area.right) / 100) + 0.5;
      });
      return f;
    });
    def.textArea = original;
    return out;
  }, { frameId, areas, names: NAMES, opts: OPTS, w: REF_BOX_W, h: REF_BOX_H, rankNames: RANK_NAMES, rankMaxW: 216, rankFont: RANK_FONT });

  const results = [];
  for (const num of FRAMES) {
    const frameId = `frame_${num}`;
    const imgPath = path.join(ASSET_DIR, `name_frame_${num}.webp`);
    const img = await loadAlphaImage(imgPath);
    const seen = new Map();
    for (let anchorY = 80; anchorY <= 150; anchorY += 5) {
      const sym = searchCandidates(img, { alphaThreshold: 12, marginPct: 1.5, widthFloorPct: 20, stepPct: 0.5, anchorY });
      const asym = searchCandidatesAsymmetric(img, { alphaThreshold: 12, marginPct: 1.5, leftMinPct: 2, leftMaxPct: 45, rightMinPct: 2, rightMaxPct: 45, stepPct: 1, anchorY });
      for (const c of sym.concat(asym)) {
        const a = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
        if (a.left + a.right >= 90 || a.top + a.bottom >= 90) continue;
        if (!seen.has(key(a))) seen.set(key(a), { area: a, sym: c.Rpct === undefined, anchorY });
      }
    }
    // 安全確認: 候補そのものに加え、上下左右に追加の余白(CLEAR_X/CLEAR_Y、%)を
    // 広げた矩形でも装飾と重ならないことを要求する。探索時の1.5%マージンだけ
    // では12文字名が装飾のすぐ際まで来るため、横方向・縦方向の余白を確保する
    // (「重ならないだけでは合格としない」要件)
    const expand = (a) => ({ left: Math.max(0, a.left - CLEAR_X), right: Math.max(0, a.right - CLEAR_X), top: Math.max(0, a.top - CLEAR_Y), bottom: Math.max(0, a.bottom - CLEAR_Y) });
    const cands = Array.from(seen.values()).filter((c) => verifyNoOverlap(img, c.area, 12) && verifyNoOverlap(img, expand(c.area), 12));
    const fonts = await evalAll(frameId, cands.map((c) => c.area));
    cands.forEach((c, i) => { c.fonts = fonts[i]; });

    const better = (x, y, order) => { // x が y より良いか(辞書式→面積)
      for (const k of order) { if (x.fonts[k] !== y.fonts[k]) return x.fonts[k] > y.fonts[k]; }
      return areaOf(x.area) > areaOf(y.area);
    };
    const pick = (order) => cands.reduce((best, c) => (!best || better(c, best, order) ? c : best), null);
    // 基準textAreaは、ランキングで12文字名が収まる候補があればその中から選ぶ
    const rankOk = cands.filter((c) => c.fonts.rankFits);
    const baseFrom = rankOk.length ? rankOk : cands;
    const base = baseFrom.reduce((best, c) => (!best || better(c, best, ["c8", "c5", "c12", "c1"]) ? c : best), null);
    const short = pick(["c5", "c1", "c8", "c12"]);
    const long = pick(["c12", "c8", "c5", "c1"]);
    const eff = {};
    for (const k of KEYS) eff[k] = Math.max(base.fonts[k], short.fonts[k], long.fonts[k]);
    const baseOnly = base.fonts;
    const useShort = ["c1", "c5"].some((k) => short.fonts[k] > Math.max(base.fonts[k], long.fonts[k])) || KEYS.some((k) => short.fonts[k] > Math.max(base.fonts[k], long.fonts[k]));
    const useLong = KEYS.some((k) => long.fonts[k] > base.fonts[k]);
    // shortを入れない場合でも最大値が変わらないか確認(不要な候補を増やさない)
    const effWithout = {};
    for (const k of KEYS) effWithout[k] = Math.max(base.fonts[k], useLong ? long.fonts[k] : 0);
    const shortNeeded = KEYS.some((k) => eff[k] > effWithout[k]);

    const entry = {
      frameId, num, candidates: cands.length,
      base: { area: base.area, fonts: base.fonts }, baseRankFits: base.fonts.rankFits, rankFitCandidates: rankOk.length,
      short: shortNeeded && useShort ? { area: short.area, fonts: short.fonts } : null,
      long: useLong ? { area: long.area, fonts: long.fonts } : null,
      effective: eff, baseOnly,
    };
    results.push(entry);
    console.log(`No.${num}: 候補${cands.length}件 base=${JSON.stringify(base.area)} ${JSON.stringify(base.fonts)}`
      + ` | short=${entry.short ? JSON.stringify(entry.short.area) + JSON.stringify(entry.short.fonts) : "なし"}`
      + ` | long=${entry.long ? JSON.stringify(entry.long.area) + JSON.stringify(entry.long.fonts) : "なし"} => 実効 ${JSON.stringify(eff)}`);
    await drawOverlay(imgPath, path.join(OUT_DIR, `overlay_batch7${SUFFIX}_${num}.png`), {
      existing: base.area, short: entry.short && entry.short.area, long: entry.long && entry.long.area,
      width: img.width, height: img.height,
    });
  }
  fs.writeFileSync(path.join(OUT_DIR, `analysis_batch7${SUFFIX}.json`), JSON.stringify(results, null, 2));
  await evaluator.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
