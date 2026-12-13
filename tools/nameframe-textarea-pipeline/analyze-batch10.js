// ネームフレーム第10弾(最終弾、No.412・414・415・419・420・421・422・423・
// 424・425)のtextArea/textAreaVariants候補探索。
// 使い方(リポジトリルートから): node tools/nameframe-textarea-pipeline/analyze-batch10.js
//
// 方針(batch8/9のanalyze-batchN.jsを踏襲。アルゴリズムの再実装はしない):
//  1. 候補の列挙: 左右対称探索(searchCandidates)・左右非対称探索
//     (searchCandidatesAsymmetric)を複数の基準行(anchorY)で実行する。
//     本弾の10種はいずれも上部中央に装飾(星・王冠・翼・砂時計等)があり、
//     左右にも固有の装飾(得点板/トロフィー、カレンダー/砂時計、
//     リュック/テント、旗/旗、ランドマーク等)が配置されているため、
//     非対称探索を必須で併用する。
//  2. 各候補を本番のjs/nameframes.js(ヘッドレスChromium)で評価し、1・5・8・12
//     文字の実際のフォントサイズを得る(計算式の二重実装はしない)。
//  3. 装飾(alpha>12)と重なる候補は除外(verifyNoOverlapで画素単位に再検証)。
//     追加の安全マージン(CLEAR_X/CLEAR_Y)を広げた矩形でも非重なりを要求する。
//  4. 基準textArea・short・longの3枠の組み合わせを選ぶ(フォントサイズ優先、
//     同点時は横幅優先のタイブレーク。batch9と同じ方針)。
const path = require("path");
const fs = require("fs");
const { loadAlphaImage, searchCandidates, searchCandidatesAsymmetric, verifyNoOverlap } = require("./lib/pixelSearch");
const { drawOverlay } = require("./lib/overlay");
const { FontEvaluator } = require("./lib/fontEval");

const FRAMES = (process.env.FRAMES ? process.env.FRAMES.split(",") : ["412", "414", "415", "419", "420", "421", "422", "423", "424", "425"]);
const HEIGHT_FLOOR_PCT = Number(process.env.HEIGHT_FLOOR_PCT || 18);
const ASSET_DIR = path.join(__dirname, "..", "..", "assets", "nameframes");
const OUT_DIR = path.join(__dirname, "out");
fs.mkdirSync(OUT_DIR, { recursive: true });

const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };
const KEYS = ["c8", "c5", "c12", "c1"];
const RANK_NAMES = ["あいうえおかきくけこさし", "天地玄黄宇宙洪荒日月盈昃", "ABCDEFGHIJKL"];
const RANK_FONT = '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';
const REF_BOX_W = 232, REF_BOX_H = 70;
const OPTS = { fontWeight: 800, fontFamily: "sans-serif" };
const CLEAR_X = Number(process.env.CLEAR_X || 1.5);
const CLEAR_Y = Number(process.env.CLEAR_Y || 1.5);
const WIDTH_TARGET_PCT = 60; // 本弾は装飾が多く豪華なため、既存全90種類の中央値程度を目安とする(70-75%必須ではない)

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
    const anchorLo = Number(process.env.ANCHOR_LO || 20);
    const anchorHi = Number(process.env.ANCHOR_HI || 196);
    for (let anchorY = anchorLo; anchorY <= anchorHi; anchorY += 4) {
      const sym = searchCandidates(img, { alphaThreshold: 12, marginPct: 1.5, widthFloorPct: 16, stepPct: 0.5, anchorY });
      const asym = searchCandidatesAsymmetric(img, { alphaThreshold: 12, marginPct: 1.5, leftMinPct: 2, leftMaxPct: 48, rightMinPct: 2, rightMaxPct: 48, stepPct: 1, anchorY });
      for (const c of sym.concat(asym)) {
        const a = { left: c.left, right: c.right, top: c.top, bottom: c.bottom };
        if (a.left + a.right >= 90 || a.top + a.bottom >= 90) continue;
        // 高さが極端に薄い(装飾の隙間を無理に突いただけの)帯は、横幅が
        // 広くても実用上の候補から除外する(widthFloorPctの縦方向版)。
        // 本弾は装飾(王冠・翼・ランドマーク等)が縦方向にも大きいデザインが
        // 多く、こうした極端な帯が数値上は「装飾と非重なり」を満たして
        // しまうため、実用性を欠く候補が自動選定されないようにする
        if (100 - a.top - a.bottom < HEIGHT_FLOOR_PCT) continue;
        if (!seen.has(key(a))) seen.set(key(a), { area: a, anchorY });
      }
    }
    const expand = (a) => ({ left: Math.max(0, a.left - CLEAR_X), right: Math.max(0, a.right - CLEAR_X), top: Math.max(0, a.top - CLEAR_Y), bottom: Math.max(0, a.bottom - CLEAR_Y) });
    const cands = Array.from(seen.values()).filter((c) => verifyNoOverlap(img, c.area, 12) && verifyNoOverlap(img, expand(c.area), 12));
    const fonts = await evalAll(frameId, cands.map((c) => c.area));
    cands.forEach((c, i) => { c.fonts = fonts[i]; c.widthPct = widthPctOf(c.area); });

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

    const entry = { frameId, num, candidates: cands.length };
    if (!base) {
      entry.base = null;
      console.log(`No.${num}: 候補0件(装飾と重ならない矩形が見つからなかった。手動調査が必要)`);
      results.push(entry);
      continue;
    }
    const useLong = long && KEYS.some((k) => long.fonts[k] > base.fonts[k]);
    const effWithout = {};
    for (const k of KEYS) effWithout[k] = Math.max(base.fonts[k], useLong && long ? long.fonts[k] : 0);
    const useShort = short && KEYS.some((k) => short.fonts[k] > effWithout[k]);

    entry.base = { area: base.area, fonts: base.fonts, widthPct: base.widthPct };
    entry.baseRankFits = base.fonts.rankFits;
    entry.rankFitCandidates = rankOk.length;
    entry.short = useShort ? { area: short.area, fonts: short.fonts, widthPct: short.widthPct } : null;
    entry.long = useLong ? { area: long.area, fonts: long.fonts, widthPct: long.widthPct } : null;
    entry.widthTargetMet = base.widthPct >= WIDTH_TARGET_PCT;
    results.push(entry);
    console.log(`No.${num}: 候補${cands.length}件 base=${JSON.stringify(base.area)} widthPct=${base.widthPct.toFixed(1)} ${JSON.stringify(base.fonts)}`
      + ` | short=${entry.short ? JSON.stringify(entry.short.area) + " w=" + entry.short.widthPct.toFixed(1) + JSON.stringify(entry.short.fonts) : "なし"}`
      + ` | long=${entry.long ? JSON.stringify(entry.long.area) + " w=" + entry.long.widthPct.toFixed(1) + JSON.stringify(entry.long.fonts) : "なし"}`
      + ` | widthTarget(${WIDTH_TARGET_PCT}%)=${entry.widthTargetMet}`);
    await drawOverlay(imgPath, path.join(OUT_DIR, `overlay_batch10_${num}.png`), {
      existing: base.area, short: entry.short && entry.short.area, long: entry.long && entry.long.area,
      width: img.width, height: img.height,
    });
  }
  fs.writeFileSync(path.join(OUT_DIR, "analysis_batch10.json"), JSON.stringify(results, null, 2));
  await evaluator.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
