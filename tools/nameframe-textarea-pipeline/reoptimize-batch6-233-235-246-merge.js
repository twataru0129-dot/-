// reoptimize-batch6-233-235-246.jsの探索結果(reoptimize_batch6_233_235_246.json)
// を読み込み、short/longそれぞれのスロットについて「既存の候補」と
// 「新たに見つけた候補」のうち実際に優れている方を選んで最終候補を決定する。
// (新しい候補で単純に置き換えると、短い名前向けの既存short候補が
// 長い名前向けに最適化された新候補に上書きされ、短い名前の表示が
// 悪化してしまうため。スロットごとの比較が必要)
const path = require("path");
const fs = require("fs");
const { FontEvaluator } = require("./lib/fontEval");

const OUT_DIR = path.join(__dirname, "out");
const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };
const REF_BOX_W = 232, REF_BOX_H = 70;
const OPTS = { fontWeight: 800, fontFamily: "sans-serif" };

const CURRENT = {
  233: { textArea: { left: 14.5, right: 29.5, top: 33.4, bottom: 33.9 }, variants: { short: { left: 17.5, right: 32.5, top: 32.1, bottom: 28.4 }, long: { left: 13.5, right: 29.5, top: 35.3, bottom: 33.9 } } },
  235: { textArea: { left: 15.5, right: 28.5, top: 41.8, bottom: 21.9 }, variants: { short: { left: 17.5, right: 31.5, top: 41.8, bottom: 18.2 }, long: { left: 14.5, right: 28.5, top: 44.6, bottom: 23.3 } } },
  246: { textArea: { left: 13.5, right: 30.5, top: 36.2, bottom: 39.5 }, variants: { short: { left: 16.5, right: 35.5, top: 31.6, bottom: 29.7 }, long: { left: 12.5, right: 30.5, top: 38.5, bottom: 39.5 } } },
};

function areaOf(a) { return (100 - a.left - a.right) * (100 - a.top - a.bottom); }

async function main() {
  const data = JSON.parse(fs.readFileSync(path.join(OUT_DIR, "reoptimize_batch6_233_235_246.json"), "utf8"));
  const evaluator = new FontEvaluator();
  await evaluator.init();

  const evalEffective = (frameId, candidateAreas) => evaluator.page.evaluate(({ frameId, candidateAreas, names, opts, w, h }) => {
    const def = NameFrameModule.getDefinition(frameId);
    const originalArea = def.textArea;
    const originalVariants = def.textAreaVariants;
    const out = {};
    def.textArea = candidateAreas.existing;
    def.textAreaVariants = candidateAreas.variants;
    for (const [k, n] of Object.entries(names)) {
      const r = NameFrameModule.getEffectiveTextArea(frameId, n, w, h, opts);
      out[k] = { fontPx: r.fontPx, variant: r.variant };
    }
    def.textArea = originalArea;
    def.textAreaVariants = originalVariants;
    return out;
  }, { frameId, candidateAreas, names: NAMES, opts: OPTS, w: REF_BOX_W, h: REF_BOX_H });

  // 「短い名前用のshort候補」単体のc1/c5/c8の良さだけで新旧を比較すると、
  // short単体ではc1しか改善しないのに他の文字数を犠牲にする候補を誤って
  // 採用してしまう(そのスロット単体の値は、最終的にgetEffectiveTextAreaが
  // existing/short/longの最大値を取るため、必ずしも採用の是非を決めない)。
  // 正しい判定は「short/longの採用パターン(4通り)でeffectiveを実際に計算し、
  // 既存(before)に対してc1/c5/c8/c12のどれも退行させず、
  // かつc12が改善するパターンを選ぶ」こと。
  const KEYS = ["c1", "c5", "c8", "c12"];
  const finalResults = {};
  for (const num of Object.keys(CURRENT)) {
    const frameId = `frame_${num}`;
    const cur = CURRENT[num];
    const d = data[num];
    const newShort = d.bestShortCandidate;
    const newLong = d.bestLongCandidate;

    const beforeEff = await evalEffective(frameId, { existing: cur.textArea, variants: cur.variants });

    const combos = [
      { label: "既存short+既存long", short: { area: cur.variants.short, source: "既存" }, long: { area: cur.variants.long, source: "既存" } },
    ];
    if (newShort) combos.push({ label: "新規short+既存long", short: { area: newShort.area, source: "新規" }, long: { area: cur.variants.long, source: "既存" } });
    if (newLong) combos.push({ label: "既存short+新規long", short: { area: cur.variants.short, source: "既存" }, long: { area: newLong.area, source: "新規" } });
    if (newShort && newLong) combos.push({ label: "新規short+新規long", short: { area: newShort.area, source: "新規" }, long: { area: newLong.area, source: "新規" } });

    const evaluated = [];
    for (const c of combos) {
      const eff = await evalEffective(frameId, { existing: cur.textArea, variants: { short: c.short.area, long: c.long.area } });
      const anyRegression = KEYS.some((k) => eff[k].fontPx < beforeEff[k].fontPx);
      evaluated.push({ ...c, eff, anyRegression, c12: eff.c12.fontPx });
    }

    // 退行のない候補の中から、c12最大 → 変更スロット数最小(既存維持を優先)の順で選ぶ
    const safe = evaluated.filter((e) => !e.anyRegression);
    safe.sort((a, b) => {
      if (b.c12 !== a.c12) return b.c12 - a.c12;
      const changesA = (a.short.source === "新規" ? 1 : 0) + (a.long.source === "新規" ? 1 : 0);
      const changesB = (b.short.source === "新規" ? 1 : 0) + (b.long.source === "新規" ? 1 : 0);
      return changesA - changesB;
    });
    const chosen = safe[0]; // 既存+既存は必ずanyRegression=falseなので安全側フォールバックとして常に存在

    const finalShort = { area: chosen.short.area, source: chosen.short.source };
    const finalLong = { area: chosen.long.area, source: chosen.long.source };

    finalResults[num] = {
      textArea: cur.textArea, // 変更しない
      finalShort, finalLong,
      beforeEffective: beforeEff,
      afterEffective: chosen.eff,
      allCombos: evaluated.map((e) => ({ label: e.label, eff: e.eff, anyRegression: e.anyRegression })),
      improved: chosen.eff.c12.fontPx > beforeEff.c12.fontPx,
      anyRegression: chosen.anyRegression,
    };
    console.log(`\n=== No.${num} 最終判定 (${chosen.label}) ===`);
    for (const e of evaluated) {
      console.log(`  [${e.anyRegression ? "退行あり" : "安全"}] ${e.label}: ${JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, e.eff[k].fontPx])))}`);
    }
    console.log("  short:", finalShort.source, JSON.stringify(finalShort.area));
    console.log("  long:", finalLong.source, JSON.stringify(finalLong.area));
    console.log("  before:", JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, beforeEff[k].fontPx]))));
    console.log("  after :", JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, chosen.eff[k].fontPx]))));
    console.log("  c12改善:", finalResults[num].improved, " / 退行あり:", finalResults[num].anyRegression);
  }

  fs.writeFileSync(path.join(OUT_DIR, "reoptimize_batch6_233_235_246_final.json"), JSON.stringify(finalResults, null, 2));
  await evaluator.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
