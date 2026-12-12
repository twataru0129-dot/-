// ネームフレーム第9弾(No.395-402・405・406、トロフィー累計コレクターランク
// 7種+三冠王+四天王)のtextArea/textAreaVariants候補探索。
// 使い方(リポジトリルートから): node tools/nameframe-textarea-pipeline/analyze-batch9.js
//
// 方針(batch8のanalyze-batch8.jsを踏襲。アルゴリズムの再実装はしない):
//  1. 候補の列挙: 左右対称探索(searchCandidates)を複数の基準行(anchorY)で
//     実行する。本弾の10種は全てデザインの装飾(星・メダル・王冠・宝石)が
//     上部中央にのみ存在し、下部・左右はリング(枠)のみで概ね開けている
//     ため、非対称探索(searchCandidatesAsymmetric)は今回は不要だったが、
//     念のため併用する。
//  2. 各候補を本番のjs/nameframes.js(ヘッドレスChromium)で評価し、1・5・8・12
//     文字の実際のフォントサイズを得る(計算式の二重実装はしない)。
//  3. 装飾(alpha>12)と重なる候補は除外(verifyNoOverlapで画素単位に再検証)。
//     追加の安全マージン(CLEAR_X/CLEAR_Y)を広げた矩形でも非重なりを要求する。
//  4. 基準textArea・short・longの3枠の組み合わせを選ぶ。実際の表示は3枠のうち
//     最大のフォントサイズになる候補が自動選択されるため、評価は「3枠の最大値」
//     で行う。優先順位は 8文字 > 5文字 > 12文字 > 1文字(batch8と同じ辞書式)。
//     本弾のユーザー最優先事項(名前領域の横幅を70-75%以上にする)を反映し、
//     フォントサイズが同点の候補間では「横幅(100-left-right)が広い方」を
//     優先するタイブレークに変更した(batch8はarea=width*heightでタイブレーク
//     していたが、本弾はユーザーの明示的な横幅重視指示のため横幅そのものを
//     優先する)。
const path = require("path");
const fs = require("fs");
const { loadAlphaImage, searchCandidates, searchCandidatesAsymmetric, verifyNoOverlap } = require("./lib/pixelSearch");
const { drawOverlay } = require("./lib/overlay");
const { FontEvaluator } = require("./lib/fontEval");

const FRAMES = ["395", "396", "397", "398", "399", "400", "401", "402", "405", "406"];
// No.400-402(エピック/レジェンド/ミシック)は、本スクリプトの自動選定(フォント
// サイズ優先)だと横幅60-61%・1/5/8文字16-20pxの候補が選ばれる。しかし
// この3件は採用デザインに中央装飾が一切なく(装飾との重なりは構造上発生
// しない)、本弾の最優先事項(横幅70-75%+)を満たすため、実際に
// js/nameframes.jsへ採用した値は、本スクリプトの出力(この`analysis_batch9.json`
// の値)とは別に、横幅75-76%で1/5/8/12文字がほぼ均一(14-15px)になる候補を
// 手動で選定し直した(1/5/8文字で約1-5px小さくなるが、横幅70%の目標を達成
// できることを優先した、明示的な方針判断)。詳細・実測比較はbatch9実装報告書
// 6.1節、js/nameframes.js該当箇所のコメントを参照。このファイルが出力する
// base値は「装飾との非重なりを保ったフォント最大の候補」の記録であり、
// 採用値そのものではない(No.394を手動選定したbatch8と同じ扱い)
const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");
fs.mkdirSync(OUT_DIR, { recursive: true });

const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };
const KEYS = ["c8", "c5", "c12", "c1"]; // 辞書式の優先順位(batch8と同じ)
const RANK_NAMES = ["あいうえおかきくけこさし", "天地玄黄宇宙洪荒日月盈昃", "ABCDEFGHIJKL"];
const RANK_FONT = '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';
const REF_BOX_W = 232, REF_BOX_H = 70; // 390px幅マイプロフィール実測値(calibrate_reference_box.jsの既存較正値を再利用)
const OPTS = { fontWeight: 800, fontFamily: "sans-serif" };
const CLEAR_X = Number(process.env.CLEAR_X || 1.5);
const CLEAR_Y = Number(process.env.CLEAR_Y || 1.5);
const WIDTH_TARGET_PCT = 70; // ユーザー最優先事項: 名前領域幅70-75%+

function widthPctOf(a) { return 100 - a.left - a.right; }
function areaOf(a) { return (100 - a.left - a.right) * (100 - a.top - a.bottom); }
function key(a) { return `${a.left}/${a.right}/${a.top}/${a.bottom}`; }

async function main() {
  const evaluator = new FontEvaluator();
  await evaluator.init();
  const evalAll = (frameId, areas) => evaluator.page.evaluate(({ frameId, areas, names, opts, w, h, rankNames, rankMaxW, rankFont }) => {
    const def = NameFrameModule.getDefinition(frameId);
    const original = def.textArea;
    const out = areas.map((area) => {
      def.textArea = area;
      const f = {};
      for (const [k, n] of Object.entries(names)) f[k] = NameFrameModule.fitSingleLineFontPx(n, frameId, w, h, opts);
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
    // 本弾の全10種は letterbox(上下18px)込みの720x216canvasで、装飾は
    // 上部中央のみ(400/401/402は装飾なし)。anchorYを広く走査して安全帯を探す。
    for (let anchorY = 20; anchorY <= 196; anchorY += 6) {
      const sym = searchCandidates(img, { alphaThreshold: 12, marginPct: 1.5, widthFloorPct: 16, stepPct: 0.5, anchorY });
      const asym = searchCandidatesAsymmetric(img, { alphaThreshold: 12, marginPct: 1.5, leftMinPct: 2, leftMaxPct: 45, rightMinPct: 2, rightMaxPct: 45, stepPct: 1, anchorY });
      for (const c of sym.concat(asym)) {
        const a = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
        if (a.left + a.right >= 90 || a.top + a.bottom >= 90) continue;
        if (!seen.has(key(a))) seen.set(key(a), { area: a, anchorY });
      }
    }
    const expand = (a) => ({ left: Math.max(0, a.left - CLEAR_X), right: Math.max(0, a.right - CLEAR_X), top: Math.max(0, a.top - CLEAR_Y), bottom: Math.max(0, a.bottom - CLEAR_Y) });
    const cands = Array.from(seen.values()).filter((c) => verifyNoOverlap(img, c.area, 12) && verifyNoOverlap(img, expand(c.area), 12));
    const fonts = await evalAll(frameId, cands.map((c) => c.area));
    cands.forEach((c, i) => { c.fonts = fonts[i]; c.widthPct = widthPctOf(c.area); });

    // font-first, width-second tiebreak (per this round's explicit width priority),
    // area as final tiebreak
    const better = (x, y, order) => {
      for (const k of order) { if (x.fonts[k] !== y.fonts[k]) return x.fonts[k] > y.fonts[k]; }
      if (x.widthPct !== y.widthPct) return x.widthPct > y.widthPct;
      return areaOf(x.area) > areaOf(y.area);
    };
    const pick = (order) => cands.reduce((best, c) => (!best || better(c, best, order) ? c : best), null);
    const rankOk = cands.filter((c) => c.fonts.rankFits);
    const baseFrom = rankOk.length ? rankOk : cands;
    const base = baseFrom.reduce((best, c) => (!best || better(c, best, ["c8", "c5", "c12", "c1"]) ? c : best), null);
    const short = pick(["c5", "c1", "c8", "c12"]);
    const long = pick(["c12", "c8", "c5", "c1"]);
    const eff = {};
    for (const k of KEYS) eff[k] = Math.max(base.fonts[k], short.fonts[k], long.fonts[k]);
    const useLong = KEYS.some((k) => long.fonts[k] > base.fonts[k]);
    const effWithout = {};
    for (const k of KEYS) effWithout[k] = Math.max(base.fonts[k], useLong ? long.fonts[k] : 0);
    const useShort = KEYS.some((k) => short.fonts[k] > effWithout[k]);

    // widest candidate that still achieves the SAME effective font tier as base
    // (diagnostic: does a wide ( >=70%) candidate exist without sacrificing font quality)
    const widestAtBaseFontTier = cands
      .filter((c) => KEYS.every((k) => c.fonts[k] >= base.fonts[k]))
      .reduce((best, c) => (!best || c.widthPct > best.widthPct ? c : best), null);

    const entry = {
      frameId, num, candidates: cands.length,
      base: { area: base.area, fonts: base.fonts, widthPct: base.widthPct },
      baseRankFits: base.fonts.rankFits, rankFitCandidates: rankOk.length,
      short: useShort ? { area: short.area, fonts: short.fonts, widthPct: short.widthPct } : null,
      long: useLong ? { area: long.area, fonts: long.fonts, widthPct: long.widthPct } : null,
      effective: eff,
      widthTargetMet: base.widthPct >= WIDTH_TARGET_PCT,
      widestPossibleAtSameFontTier: widestAtBaseFontTier ? widestAtBaseFontTier.widthPct : null,
    };
    results.push(entry);
    console.log(`No.${num}: 候補${cands.length}件 base=${JSON.stringify(base.area)} widthPct=${base.widthPct.toFixed(1)} ${JSON.stringify(base.fonts)}`
      + ` | short=${entry.short ? JSON.stringify(entry.short.area) + " w=" + entry.short.widthPct.toFixed(1) + JSON.stringify(entry.short.fonts) : "なし"}`
      + ` | long=${entry.long ? JSON.stringify(entry.long.area) + " w=" + entry.long.widthPct.toFixed(1) + JSON.stringify(entry.long.fonts) : "なし"} => 実効 ${JSON.stringify(eff)}`
      + ` | widthTarget(${WIDTH_TARGET_PCT}%)=${entry.widthTargetMet}`);
    await drawOverlay(imgPath, path.join(OUT_DIR, `overlay_batch9_${num}.png`), {
      existing: base.area, short: entry.short && entry.short.area, long: entry.long && entry.long.area,
      width: img.width, height: img.height,
    });
  }
  fs.writeFileSync(path.join(OUT_DIR, "analysis_batch9.json"), JSON.stringify(results, null, 2));
  await evaluator.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
