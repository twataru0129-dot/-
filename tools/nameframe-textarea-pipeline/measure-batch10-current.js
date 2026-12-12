// 現状(修正前)のNo.412/414/415/419/420/421/422/423/424/425の、1/5/8/12文字
// 名での実際のフォントサイズを、本番コード(js/nameframes.js)をヘッドレス
// Chromiumで評価して確認する(ユーザー報告の現状値の裏取り・before値の記録)。
const path = require("path");
const fs = require("fs");
const { FontEvaluator } = require("./lib/fontEval");

const FRAMES = ["412", "414", "415", "419", "420", "421", "422", "423", "424", "425"];
const NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };
const REF_BOX_W = 232, REF_BOX_H = 70;
const OPTS = { fontWeight: 800, fontFamily: "sans-serif" };

async function main() {
  const evaluator = new FontEvaluator();
  await evaluator.init();
  const results = {};
  for (const num of FRAMES) {
    const frameId = `frame_${num}`;
    const f = {};
    const variants = {};
    for (const [k, n] of Object.entries(NAMES)) {
      // 実際の画面(マイプロフィール)が使うのと同じgetEffectiveTextArea
      // (既存+short/long候補のうちフォントサイズが最大のもの)で評価する。
      // fitSingleLineFontPx(=既存textAreaのみ)ではなく、実際に画面に出る値
      const r = await evaluator.page.evaluate(({ frameId, name, w, h, opts }) => {
        return NameFrameModule.getEffectiveTextArea(frameId, name, w, h, opts);
      }, { frameId, name: n, w: REF_BOX_W, h: REF_BOX_H, opts: OPTS });
      f[k] = r.fontPx;
      variants[k] = r.variant;
    }
    results[num] = { fonts: f, variants };
    console.log(`No.${num}: 1字=${f.c1}px(${variants.c1}) 5字=${f.c5}px(${variants.c5}) 8字=${f.c8}px(${variants.c8}) 12字=${f.c12}px(${variants.c12})`);
  }
  fs.writeFileSync(path.join(__dirname, "out", "current_fonts_batch10.json"), JSON.stringify(results, null, 2));
  await evaluator.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
