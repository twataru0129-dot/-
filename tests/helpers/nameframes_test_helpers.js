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

// css/style.cssの末尾に、著作権・素材ライセンス対策 第4弾で追記した、承認済みの
// ライセンス表示画面専用CSS(+ホーム画面「著作権・ライセンス」ボタンの折り返し
// 対策)。保護対象ファイルの差分検証では、単なる「末尾への追記」という緩い条件
// (startsWith)ではなく、この正確な文字列が1回だけ追記されていることを厳密に
// 要求する(任意の新規追記を無条件に許容しない)
const LICENSE_BATCH4_STYLE_CSS_APPEND = "\n/* ==========================================================\n   著作権・ライセンス表示画面(著作権・素材ライセンス対策 第4弾)。\n   .ency-wrap/.ency-topbar/.ency-title/.btn-backは既存の図鑑系\n   画面と共通の見た目のため再利用し、本画面専用のCSSは本文の\n   タイポグラフィ(見出し・段落・箇条書き・リンク・コード表記)の\n   みに限定する\n   ========================================================== */\n.ency-wrap.license-wrap { max-width: 760px; }\n.license-content {\n  font-size: 0.92rem;\n  line-height: 1.7;\n  color: var(--color-text-sub);\n  word-break: break-word;\n  overflow-wrap: break-word;\n}\n.license-content h2 {\n  font-size: 1.1rem;\n  font-weight: 700;\n  color: var(--color-text);\n  margin: 26px 0 10px;\n  padding-bottom: 6px;\n  border-bottom: 1px solid var(--color-border);\n}\n.license-content h2:first-child { margin-top: 0; }\n.license-content h3 { font-size: 1rem; font-weight: 700; color: var(--color-text); margin: 20px 0 8px; }\n.license-content h4 { font-size: 0.95rem; font-weight: 700; color: var(--color-text); margin: 16px 0 6px; }\n.license-content p { margin: 0 0 12px; }\n.license-content ul { margin: 0 0 12px; padding-left: 1.3em; }\n.license-content li { margin-bottom: 6px; }\n.license-content a { color: var(--color-primary); text-decoration: underline; overflow-wrap: anywhere; }\n.license-content code {\n  font-family: ui-monospace, \"SF Mono\", Menlo, monospace;\n  background: rgba(0, 0, 0, 0.05);\n  border-radius: 4px;\n  padding: 1px 5px;\n  font-size: 0.88em;\n  overflow-wrap: anywhere;\n}\n.license-status-text { text-align: center; color: var(--color-text-sub); padding: 24px 0; }\n.license-error { display: flex; flex-direction: column; align-items: center; gap: 12px; }\n.license-retry-btn { padding: 10px 24px; }\n\n/* ホーム画面最下部の「著作権・ライセンス」リンク(#btn-open-license)のみに\n   限定した折り返し対策。原因はモバイルブラウザが狭いブロック内の文字列に\n   対して自動でフォントサイズを拡大する仕組み(iOS Safari等のtext\n   autosizing)で、ヘッドレスChromiumでは再現しないが実機では末尾の1文字\n   だけ2行目に送られる現象として現れる。同じ.btn-link-smallを使う\n   #btn-reset-dataや他画面の共通スタイルには影響しない */\n#btn-open-license {\n  white-space: nowrap;\n  -webkit-text-size-adjust: 100%;\n  text-size-adjust: 100%;\n}\n\n/* ライセンス閲覧画面(#screen-license)の見出し「著作権・ライセンス」のみに\n   限定した折り返し対策。.ency-title/.ency-topbarは既存の図鑑系画面と共有\n   するクラスのため、ここを直接変更せず#screen-license配下に限定した上書き\n   ルールとして追加する。320px幅では.ency-topbar内の.btn-backとの共有幅が\n   見出しの自然な1行幅よりわずかに狭く、flexアイテムの既定の縮小により\n   末尾の「ス」だけが2行目に送られていた。white-space:nowrapで1行を強制し、\n   他の図鑑系画面(世界遺産詳細・復習リスト等)の見出し表示には影響しない */\n#screen-license .ency-title {\n  white-space: nowrap;\n}\n";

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
  ROOT, MIME, startServer, check, getSummary, LICENSE_BATCH4_STYLE_CSS_APPEND,
  waitForHomeReady, newPageWithProfiles, baseProfile,
  REFERENCE_TITLE_AWARD, awardTrophyForTest, ensureOriginMainRef,
  computeIndependentMaxFontPx, computeIndependentMaxFontPxFromAreas,
};
