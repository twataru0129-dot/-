// ==========================================================
// ネームフレーム専用テスト群(playwright_nameframes_*.test.js)の共通基盤。
// 元々は playwright_nameframes.test.js 単体の先頭に定義されていたものを、
// 100種類到達に向けたテストファイル分割(2026-12テスト基盤改善)の一環で
// 独立モジュール化した。各テストファイルは自分のプロセス内でこのモジュールを
// require するため、pass/fail のカウントはファイル(プロセス)ごとに独立する。
// ==========================================================
const http = require("http");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = path.join(__dirname, "..", "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]);
      if (p === "/") p = "/index.html";
      const full = path.join(ROOT, p);
      fs.readFile(full, (err, data) => {
        if (err) { res.writeHead(404); res.end("not found"); return; }
        res.writeHead(200, { "Content-Type": MIME[path.extname(full)] || "application/octet-stream" });
        res.end(data);
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

let pass = 0;
let fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name); }
}
function getSummary() { return { pass, fail }; }

// 独立フォントサイズ算出ヘルパー(既知のテスト課題5件修正の一環)。
// js/nameframes.jsのmeasureTextWidthPx/fitSingleLineFontPxForAreaを
// そのまま呼び出すのではなく、ここで別途canvasを生成しctx.measureTextを
// 直接呼ぶことで、本番の計測処理自体に実行環境依存のバグがあっても
// 機械的に自己正当化(循環)しないようにする。アルゴリズム自体
// (横幅制約・縦幅制約の両方を満たす最大フォントサイズを線形探索で
// 求める)はjs/nameframes.jsのコメントに明記された仕様どおりであり、
// 固定の正式textArea・textAreaVariants(候補領域、production定義)を
// NameFrameModule.getDefinition/getTextArea/isValidTextAreaCandidateで
// 取得する点は本番と共通(これらは計測を伴わない純粋なデータアクセサ・
// 検証関数であり、実行環境に依存しない)。
// 「11px」「12px」のような固定の期待値を書かず、実行時の実測文字幅から
// 都度正しい値を算出することで、フォントレンダリング環境が変わっても
// 正しく追従する
// variantKeys: どのtextAreaVariants候補(既定["short","long"])を既存
// textAreaに加えて考慮するか。B9テストで「このラウンドで新規追加された
// short候補を除いた、ラウンド開始前の挙動」を再現する際に["long"]を
// 渡すなど、過去の挙動を固定の数値を使わずその場で再計算するために使う
async function computeIndependentMaxFontPx(page, frameId, name, boxWidthPx, boxHeightPx, opts, variantKeys) {
  return page.evaluate(
    ({ frameId, name, boxWidthPx, boxHeightPx, opts, variantKeys }) => {
      const o = opts || {};
      const minFontPx = o.minFontPx || 7;
      const fontWeight = o.fontWeight || 800;
      const fontFamily = o.fontFamily || "sans-serif";
      const lineHeightFactor = o.lineHeightFactor || 1.15;
      const FRAME_ASPECT_HEIGHT_RATIO = 0.3;

      // 本番のmeasureTextWidthPxとは別に、このテスト専用のcanvasを作り
      // 直接ctx.measureTextを呼ぶ(本番の計測関数を経由しない独立計測)
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      function measureWidth(text, fontPx) {
        ctx.font = `${fontWeight} ${fontPx}px ${fontFamily}`;
        return ctx.measureText(text || "").width;
      }
      function requiredBoxWidth(area, fontPx) {
        const horizFrac = Math.max(0.05, 1 - (area.left + area.right) / 100);
        const vertFrac = Math.max(0.05, 1 - (area.top + area.bottom) / 100);
        const textW = measureWidth(name, fontPx);
        const neededByWidth = textW / horizFrac;
        const lineH = fontPx * lineHeightFactor;
        const neededByHeight = lineH / vertFrac / FRAME_ASPECT_HEIGHT_RATIO;
        return Math.max(neededByWidth, neededByHeight);
      }
      function maxFontPxForArea(area) {
        let fontPx = o.maxFontPx || Math.floor(boxHeightPx);
        if (fontPx < 1) fontPx = 1;
        while (fontPx > minFontPx && requiredBoxWidth(area, fontPx) > boxWidthPx) fontPx -= 1;
        while (fontPx > 1 && requiredBoxWidth(area, fontPx) > boxWidthPx) fontPx -= 1;
        return fontPx;
      }

      // 候補領域(固定の正式textArea本体+textAreaVariants.short/long)は
      // 本番の定義データをそのまま使う(これは計測ではなく、production
      // コード側で確定している仕様値の参照)
      const existingArea = NameFrameModule.getTextArea(frameId);
      const candidates = [existingArea];
      const def = NameFrameModule.getDefinition(frameId);
      const variants = (def && def.textAreaVariants) || {};
      for (const key of variantKeys || ["short", "long"]) {
        const c = variants[key];
        if (c && NameFrameModule.isValidTextAreaCandidate(c)) candidates.push(c);
      }
      let best = 0;
      for (const area of candidates) {
        const fp = maxFontPxForArea(area);
        if (fp > best) best = fp;
      }
      return best;
    },
    { frameId, name, boxWidthPx, boxHeightPx, opts, variantKeys }
  );
}

// 既知のテスト課題5件修正(追加ラウンド)で新設。computeIndependentMaxFontPx
// は候補領域(textArea/textAreaVariants)自体を本番のNameFrameModule.
// getDefinition/getTextArea/isValidTextAreaCandidate経由で取得していた
// ため、production側の領域選択処理そのものに何らかの不具合があっても、
// 同じ(誤った)データを参照する独立計測側も道連れで誤り、検証が機能しない
// 余地が残っていた。この関数は候補領域を呼び出し側(各テストファイルの
// *_EXPECTEDテーブルなど)から配列でそのまま受け取り、production側の
// 領域取得処理を一切呼び出さない。計測(ctx.measureText)自体はブラウザの
// 実レンダリングに依存せざるを得ないため、独立計測の対象から計測処理まで
// 完全に切り離すことはできないが、「どの領域を候補とするか」という
// production側のデータ取得・選択ロジックへの依存は、この関数を使う限り
// 完全に排除される
async function computeIndependentMaxFontPxFromAreas(page, areas, name, boxWidthPx, boxHeightPx, opts) {
  return page.evaluate(
    ({ areas, name, boxWidthPx, boxHeightPx, opts }) => {
      const o = opts || {};
      const minFontPx = o.minFontPx || 7;
      const fontWeight = o.fontWeight || 800;
      const fontFamily = o.fontFamily || "sans-serif";
      const lineHeightFactor = o.lineHeightFactor || 1.15;
      const FRAME_ASPECT_HEIGHT_RATIO = 0.3;

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      function measureWidth(text, fontPx) {
        ctx.font = `${fontWeight} ${fontPx}px ${fontFamily}`;
        return ctx.measureText(text || "").width;
      }
      function requiredBoxWidth(area, fontPx) {
        const horizFrac = Math.max(0.05, 1 - (area.left + area.right) / 100);
        const vertFrac = Math.max(0.05, 1 - (area.top + area.bottom) / 100);
        const textW = measureWidth(name, fontPx);
        const neededByWidth = textW / horizFrac;
        const lineH = fontPx * lineHeightFactor;
        const neededByHeight = lineH / vertFrac / FRAME_ASPECT_HEIGHT_RATIO;
        return Math.max(neededByWidth, neededByHeight);
      }
      function maxFontPxForArea(area) {
        let fontPx = o.maxFontPx || Math.floor(boxHeightPx);
        if (fontPx < 1) fontPx = 1;
        while (fontPx > minFontPx && requiredBoxWidth(area, fontPx) > boxWidthPx) fontPx -= 1;
        while (fontPx > 1 && requiredBoxWidth(area, fontPx) > boxWidthPx) fontPx -= 1;
        return fontPx;
      }

      let best = 0;
      for (const area of areas) {
        const fp = maxFontPxForArea(area);
        if (fp > best) best = fp;
      }
      return best;
    },
    { areas, name, boxWidthPx, boxHeightPx, opts }
  );
}

async function waitForHomeReady(page) {
  for (let i = 0; i < 5; i++) {
    const award = await page.$(".screen.active#screen-trophy-award");
    if (award) {
      await page.click("#btn-trophy-award-continue");
      await page.waitForTimeout(150);
      continue;
    }
    const top = await page.$(".screen.active#screen-top");
    if (top) return;
    await page.waitForTimeout(100);
  }
  await page.waitForSelector("#screen-top.active", { timeout: 5000 });
}

async function newPageWithProfiles(browser, profiles, activeId) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.addInitScript((data) => {
    if (localStorage.getItem("wfq_v1_profiles")) return;
    localStorage.setItem("wfq_v1_profiles", JSON.stringify(data));
  }, { version: 1, nextSeq: profiles.length + 1, activeProfileId: activeId, profiles });
  page.on("pageerror", (e) => console.log("PAGE ERROR:", e));
  return page;
}

function baseProfile(overrides) {
  return Object.assign({
    id: "p1", name: "テスト", flagId: "jp", createdAt: new Date().toISOString(), schemaVersion: 1,
    nameFrameId: null, backgroundId: null, favoriteTrophyIds: null, titleTrophyId: null,
    trophyEarnedCount: 0, trophyTotalCount: 0,
  }, overrides || {});
}

// trophy_106(国旗レジェンド)・trophy_112(首都レジェンド)は#101〜112の
// 「参照型」トロフィーで、TrophyModule.awardIfNew()では(二重保存防止のため
// 常に)獲得できず、既存の称号システム(Storage.awardTitleIfNew)経由でしか
// 獲得できない。テストから汎用的に「対応トロフィーを獲得させる」ための
// 共通ヘルパーとして、この2件だけ特別扱いする
const REFERENCE_TITLE_AWARD = {
  trophy_106: { titleId: "legend", mode: "flag" },
  trophy_112: { titleId: "cap_legend", mode: "capital" },
};
// pageのコンテキスト内でtrophyIdに対応する獲得操作を行う(参照型なら
// Storage.awardTitleIfNew、それ以外は通常どおりTrophyModule.awardIfNew)
async function awardTrophyForTest(page, trophyId) {
  const ref = REFERENCE_TITLE_AWARD[trophyId];
  if (ref) {
    await page.evaluate(({ titleId, mode }) => { Storage.awardTitleIfNew(titleId, mode); }, ref);
  } else {
    await page.evaluate((id) => { TrophyModule.awardIfNew(id); }, trophyId);
  }
}

// 一部のバッチ専用テストは、本ラウンド以前の画像・設定が変化していないことを
// `git show origin/main:<path>` で確認する。2026-12の単一ブランチ・フレッシュ
// クローンでの検証で、origin/mainが一切フェッチされていない環境(例:
// `git clone --single-branch`)ではこの参照が解決できず、本来パスする検証が
// 「originになし」として失敗することが判明した(過去のセッション内
// worktreeはmainの全履歴を共有していたため気づかれていなかった)。
// この関数は該当参照が無い場合にのみ1回だけ`git fetch`を試み、取得できない
// 環境(ネットワーク制限等)では例外を投げずに諦める(呼び出し側の既存の
// try/catchによる「originになし」判定はそのまま維持される)
let originMainEnsured = false;
function ensureOriginMainRef(root) {
  if (originMainEnsured) return;
  originMainEnsured = true;
  try {
    execSync("git rev-parse --verify origin/main", { cwd: root, stdio: "ignore" });
    return;
  } catch (e) { /* 未フェッチ、下で取得を試みる */ }
  try {
    // 単一ブランチクローンでは `git fetch origin main` だけではFETCH_HEADに
    // 入るのみでremote-trackingブランチ(origin/main)が作られない。明示的な
    // refspecで origin/main を作成する必要がある(実機で検証し確認済み)
    execSync("git fetch origin +main:refs/remotes/origin/main --quiet", { cwd: root, stdio: "ignore" });
  } catch (e) { /* フェッチ不可(ネットワーク制限等)。呼び出し側の既存の例外処理に委ねる */ }
}

module.exports = {
  ROOT, MIME, startServer, check, getSummary,
  waitForHomeReady, newPageWithProfiles, baseProfile,
  REFERENCE_TITLE_AWARD, awardTrophyForTest, ensureOriginMainRef,
  computeIndependentMaxFontPx, computeIndependentMaxFontPxFromAreas,
};
