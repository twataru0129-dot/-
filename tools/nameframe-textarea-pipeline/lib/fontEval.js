// 実際の本番コード(js/nameframes.js)をヘッドレスChromium上にそのまま
// 読み込み、実際のCanvas測定(ctx.measureText)・実際の計算式
// (fitSingleLineFontPx等)を使ってフォントサイズを評価する。
// 独自に計算式を再実装(ポーティング)していないため、本番ロジックとの
// 乖離(シミュレーションのズレ)が構造的に発生しない。
const { chromium } = require("playwright");
const path = require("path");

class FontEvaluator {
  async init() {
    this.browser = await chromium.launch();
    this.page = await this.browser.newPage();
    // nameframes.jsはTrophyModule/ProfileModule/showScreenをtypeof判定で
    // 安全に参照しているだけ(存在しなければ素通り)なので、空ページに単体で
    // 読み込める
    const nameframesPath = path.join(__dirname, "..", "..", "..", "js", "nameframes.js");
    await this.page.addScriptTag({ path: nameframesPath });
    const ok = await this.page.evaluate(() => typeof NameFrameModule !== "undefined");
    if (!ok) throw new Error("NameFrameModule did not load");
  }

  // 指定フレームの定義オブジェクトのtextAreaを「ページ内だけ」で一時的に
  // 書き換えてfitSingleLineFontPx/fitBoxToMaxWidthを呼び、直後に元へ戻す。
  // 実ファイル(nameframes.js)は一切変更しない(このブラウザページ内の
  // メモリ上のコピーだけを書き換える)
  async evalSingleLineFontPx(frameId, name, area, boxWidthPx, boxHeightPx, opts) {
    return this.page.evaluate(({ frameId, name, area, boxWidthPx, boxHeightPx, opts }) => {
      const def = NameFrameModule.getDefinition(frameId);
      const original = def.textArea;
      def.textArea = area;
      const fontPx = NameFrameModule.fitSingleLineFontPx(name, frameId, boxWidthPx, boxHeightPx, opts);
      def.textArea = original;
      return fontPx;
    }, { frameId, name, area, boxWidthPx, boxHeightPx, opts: opts || {} });
  }

  async evalBoxFit(frameId, name, area, maxWidthPx, opts) {
    return this.page.evaluate(({ frameId, name, area, maxWidthPx, opts }) => {
      const def = NameFrameModule.getDefinition(frameId);
      const original = def.textArea;
      def.textArea = area;
      const result = NameFrameModule.fitBoxToMaxWidth(name, frameId, maxWidthPx, opts);
      def.textArea = original;
      return result;
    }, { frameId, name, area, maxWidthPx, opts: opts || {} });
  }

  // 現行(def.textArea、未変更)でのフォントサイズ。比較の基準値として使う
  async evalExisting(frameId, name, boxWidthPx, boxHeightPx, opts) {
    return this.page.evaluate(({ frameId, name, boxWidthPx, boxHeightPx, opts }) => {
      return NameFrameModule.fitSingleLineFontPx(name, frameId, boxWidthPx, boxHeightPx, opts);
    }, { frameId, name, boxWidthPx, boxHeightPx, opts: opts || {} });
  }

  async close() {
    await this.browser.close();
  }
}

module.exports = { FontEvaluator };
