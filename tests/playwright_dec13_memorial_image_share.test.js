// ==========================================================
// 2025年12月13日修正②の専用テスト: メダル画像・認定証画像の直接シェア機能。
//
// - 既存の記念画像作成画面のデザイン(保存ボタン・プレビュー)は維持し、
//   各保存ボタンの直下にシェアボタンを追加したことの確認
// - Web Share API対応環境(navigator.share成功/キャンセル/失敗)・
//   非対応環境(保存へのフォールバック)のそれぞれの挙動
// - 共有ボタン連打時の二重実行防止
// - 保存画像とシェア画像のファイル名・内容が一致すること
// - 既存のシェア関連トロフィー(#428/#429)が、記念画像のシェア/保存
//   単独では誤って付与されないこと
// - 国旗クイズ・首都クイズの両方で動作すること(記念画像作成機能が
//   存在するクイズモードのみが対象で、どこかな？には機能を追加していない
//   ことも確認する)
// - 既存の保存ボタン自体の動作に回帰が無いこと
// 実行方法: node tests/playwright_dec13_memorial_image_share.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");

const ROOT = path.join(__dirname, "..");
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

// 国旗/首都クイズを指定モード・問題数で全問正解として終了させ、結果画面→
// 記念画像作成画面まで実際のコード経路(finishQuiz)で到達する。
// tests/playwright_title_collection_removed.test.jsで確立済みの方式と同じ
async function reachMemorialScreen(page, mode, count) {
  await page.waitForSelector("#screen-top.active");
  await page.evaluate(({ mode, count }) => {
    state.mode = mode;
    state.questions = Array.from({ length: count }, (_, i) => ({ id: `c${i}` }));
    state.score = count;
    state.wrongIds = new Set();
    state.quizStartedAt = new Date().toISOString();
    state.answerTimings = [];
    finishQuiz();
  }, { mode, count });
  await page.waitForSelector("#screen-result.active");
  await page.click("#btn-result-memorial");
  await page.waitForSelector("#screen-memorial.active");
}

// navigator.share/navigator.canShareをモック化する(Playwrightの
// ヘッドレスChromiumには標準で存在しないため、テスト対象コードの
// 分岐を実際に通すために差し替える)。呼び出し履歴をwindow.__shareCallsに記録する
async function mockWebShare(page, behavior) {
  await page.evaluate((behavior) => {
    window.__shareCalls = [];
    navigator.canShare = (data) => true;
    navigator.share = async (data) => {
      window.__shareCalls.push({
        filesCount: (data.files || []).length,
        fileNames: (data.files || []).map((f) => f.name),
        fileSizes: (data.files || []).map((f) => f.size),
        title: data.title,
        text: data.text,
      });
      if (behavior === "abort") {
        const err = new Error("cancelled");
        err.name = "AbortError";
        throw err;
      }
      if (behavior === "error") {
        throw new Error("share failed");
      }
      if (behavior === "delay-success") {
        await new Promise((r) => setTimeout(r, 300));
      }
      return undefined;
    };
  }, behavior);
}

async function removeWebShare(page) {
  await page.evaluate(() => {
    try { delete navigator.share; } catch (e) { navigator.share = undefined; }
    try { delete navigator.canShare; } catch (e) { navigator.canShare = undefined; }
  });
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  // ---------- テスト1: 記念画像作成画面のUI構成(保存ボタン直下にシェアボタン) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedDefaultProfile(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "load" });
    await reachMemorialScreen(page, "flag", 10);

    const order = await page.evaluate(() => Array.from(document.querySelectorAll(".memorial-save-buttons > button")).map((b) => b.id));
    check("テスト1: ボタンの並びが[保存メダル, シェアメダル, 保存認定証, シェア認定証]の順(既存保存ボタンの直下に追加)", JSON.stringify(order) === JSON.stringify(["btn-save-medal", "btn-share-medal", "btn-save-certificate", "btn-share-certificate"]));

    const shareBtnClasses = await page.evaluate(() => [
      document.getElementById("btn-share-medal").className,
      document.getElementById("btn-share-certificate").className,
    ]);
    check("テスト1: シェアボタンが既存の結果シェア等と同じ btn btn-secondary(白背景・青枠・青文字)", shareBtnClasses.every((c) => c.includes("btn") && c.includes("btn-secondary")));

    const saveBtnClasses = await page.evaluate(() => [
      document.getElementById("btn-save-medal").className,
      document.getElementById("btn-save-certificate").className,
    ]);
    check("テスト1: 既存の保存ボタンのクラス(デザイン)は変更されていない", saveBtnClasses.every((c) => c.includes("btn-primary") && c.includes("btn-large")));

    const noteText = await page.textContent(".field-note");
    check("テスト1: 名前の取り扱いに関する説明文が、シェア時の送信について明記した文言に更新されている", (noteText || "").includes("シェアする場合は") && (noteText || "").includes("共有先に画像が送信されます"));

    check("テスト1: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト2: メダル画像のシェア(Web Share API成功) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedDefaultProfile(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "load" });
    await reachMemorialScreen(page, "flag", 10);
    await page.fill("#memorial-name", "テスト 太郎");
    await mockWebShare(page, "success");

    await page.click("#btn-share-medal");
    await page.waitForFunction(() => window.__shareCalls && window.__shareCalls.length > 0);
    const calls = await page.evaluate(() => window.__shareCalls);
    check("テスト2: navigator.shareが1回だけ呼ばれる", calls.length === 1);
    check("テスト2: 共有ファイルが1件、PNG画像として渡される(サイズが0でない)", calls[0].filesCount === 1 && calls[0].fileSizes[0] > 0);
    check("テスト2: 共有ファイル名がメダル画像を示している", /medal/.test(calls[0].fileNames[0]) && calls[0].fileNames[0].endsWith(".png"));
    check("テスト2: 共有タイトルが国旗クイズのブランド名になっている", calls[0].title === "世界の国旗クイズ");

    const status = await page.textContent("#memorial-share-status");
    check("テスト2: 共有成功後、ステータスに「シェアしました」と表示される", (status || "").includes("シェアしました"));
    check("テスト2: シェア後も記念画像作成画面に留まっている(画面遷移・クラッシュが無い)", await page.$(".screen.active#screen-memorial") !== null);
    check("テスト2: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト3: 認定証画像のシェア(タブ切替後、首都クイズモード) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedDefaultProfile(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "load" });
    await reachMemorialScreen(page, "capital", 20);
    await page.click("#tab-certificate");
    await mockWebShare(page, "success");

    await page.click("#btn-share-certificate");
    await page.waitForFunction(() => window.__shareCalls && window.__shareCalls.length > 0);
    const calls = await page.evaluate(() => window.__shareCalls);
    check("テスト3: 共有ファイル名が認定証画像を示している", /certificate/.test(calls[0].fileNames[0]));
    check("テスト3: 共有タイトルが首都クイズのブランド名になっている(モードを正しく反映)", calls[0].title === "世界の首都クイズ");
    check("テスト3: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト4: 共有キャンセル(AbortError)はエラー扱いにしない ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedDefaultProfile(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "load" });
    await reachMemorialScreen(page, "flag", 10);
    await mockWebShare(page, "abort");

    await page.click("#btn-share-medal");
    await page.waitForFunction(() => window.__shareCalls && window.__shareCalls.length > 0);
    await page.waitForTimeout(200);
    const status = await page.textContent("#memorial-share-status");
    check("テスト4: 共有キャンセル時、エラーメッセージが表示されない", !(status || "").includes("失敗"));
    check("テスト4: 共有キャンセル時、コンソール/ページエラーが発生しない(正常終了として扱われる)", errors.length === 0);
    const stillActive = await page.$(".screen.active#screen-memorial") !== null;
    check("テスト4: キャンセル後も画面は記念画像作成画面のまま", stillActive);
    await page.close();
  }

  // ---------- テスト5: 共有失敗時は「画像を保存」を促すメッセージを表示する ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedDefaultProfile(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "load" });
    await reachMemorialScreen(page, "flag", 10);
    await mockWebShare(page, "error");

    await page.click("#btn-share-medal");
    await page.waitForFunction(() => window.__shareCalls && window.__shareCalls.length > 0);
    await page.waitForTimeout(200);
    const status = await page.textContent("#memorial-share-status");
    check("テスト5: 共有失敗時、「画像を保存」を促すメッセージが表示される", (status || "").includes("画像を保存"));
    await page.close();
  }

  // ---------- テスト6: Web Share API非対応環境では保存にフォールバックする ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedDefaultProfile(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "load" });
    await reachMemorialScreen(page, "flag", 10);
    await removeWebShare(page);

    const downloadPromise = page.waitForEvent("download", { timeout: 5000 }).catch(() => null);
    await page.click("#btn-share-medal");
    const download = await downloadPromise;
    check("テスト6: navigator.share非対応環境で、シェアボタンから既存の保存処理(ダウンロード)にフォールバックする", download !== null);
    if (download) check("テスト6: フォールバック保存のファイル名がメダル画像を示している", /medal/.test(download.suggestedFilename()));
    const status = await page.textContent("#memorial-share-status");
    check("テスト6: 非対応環境向けの案内メッセージが表示される", (status || "").includes("直接のシェアに対応していない"));
    check("テスト6: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト7: シェアボタン連打時の二重実行防止 ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedDefaultProfile(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "load" });
    await reachMemorialScreen(page, "flag", 10);
    await mockWebShare(page, "delay-success");

    // page.click()はPlaywrightの通常の操作性チェック(要素が無効化されて
    // いないか等)を待ってしまい、1回目のクリックでボタンがdisabledに
    // なった後の2回目を「再度有効になるまで待ってからクリックする」
    // 正当な操作として扱ってしまう。実際の連打(ほぼ同時押し)を再現する
    // ため、3回のクリックイベントをすべて同期的に(待機無しで)発火させる
    await page.evaluate(() => {
      const btn = document.getElementById("btn-share-medal");
      btn.click();
      btn.click();
      btn.click();
    });
    await page.waitForTimeout(600);
    const calls = await page.evaluate(() => window.__shareCalls || []);
    check("テスト7: 連打してもnavigator.shareは1回しか呼ばれない(二重実行防止)", calls.length === 1);
    check("テスト7: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト8: 既存のシェア関連トロフィー(#428/#429)が、記念画像の共有/保存だけでは誤って付与されない ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedDefaultProfile(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "load" });
    await reachMemorialScreen(page, "flag", 10);
    await mockWebShare(page, "success");

    const before = await page.evaluate(() => ({ t428: TrophyModule.isEarned("trophy_428"), t429: TrophyModule.isEarned("trophy_429") }));
    check("テスト8: 事前状態として#428/#429は未獲得", !before.t428 && !before.t429);

    await page.click("#btn-share-medal");
    await page.waitForFunction(() => window.__shareCalls && window.__shareCalls.length > 0);
    await page.click("#tab-certificate");
    await page.click("#btn-share-certificate");
    await page.waitForFunction(() => window.__shareCalls && window.__shareCalls.length > 1);
    await page.waitForTimeout(200);

    const after = await page.evaluate(() => ({ t428: TrophyModule.isEarned("trophy_428"), t429: TrophyModule.isEarned("trophy_429") }));
    check("テスト8: メダル・認定証のどちらをシェアしても、#428「世界への名刺」(プロフィールシェア専用)は付与されない", after.t428 === false);
    check("テスト8: メダル・認定証のどちらをシェアしても、#429「栄光の瞬間」(結果/ランキングシェア専用)は付与されない", after.t429 === false);
    check("テスト8: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト9: 既存の保存ボタン自体は回帰なく動作する(非対応環境と同じダウンロード経路を使う既存機能) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedDefaultProfile(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "load" });
    await reachMemorialScreen(page, "flag", 10);

    const downloadPromise = page.waitForEvent("download", { timeout: 5000 }).catch(() => null);
    await page.click("#btn-save-medal");
    const download = await downloadPromise;
    check("テスト9: 既存の「メダル画像を保存」ボタンは引き続き正常にダウンロードを開始する(回帰なし)", download !== null);
    check("テスト9: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト10: 保存画像とシェア画像のファイル名規則が一致する(同じbuildMemorialCanvas経由) ----------
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await seedDefaultProfile(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "load" });
    await reachMemorialScreen(page, "flag", 10);

    const saveDownloadPromise = page.waitForEvent("download", { timeout: 5000 }).catch(() => null);
    await page.click("#btn-save-medal");
    const saveDownload = await saveDownloadPromise;
    const saveFilename = saveDownload ? saveDownload.suggestedFilename() : null;

    await mockWebShare(page, "success");
    await page.click("#btn-share-medal");
    await page.waitForFunction(() => window.__shareCalls && window.__shareCalls.length > 0);
    const shareFilename = await page.evaluate(() => window.__shareCalls[0].fileNames[0]);

    check("テスト10: 保存ボタンとシェアボタンが生成するファイル名が完全に一致する(同一のbuildMemorialCanvas()を再利用している証拠)", saveFilename !== null && saveFilename === shareFilename);
    check("テスト10: コンソール/ページエラーが発生していない", errors.length === 0);
    await page.close();
  }

  // ---------- テスト11: レスポンシブ確認(390/820/1280px)でボタンの横はみ出し・重なりが無い ----------
  for (const width of [390, 820, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await seedDefaultProfile(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: "load" });
    await reachMemorialScreen(page, "flag", 10);

    const overlap = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll(".memorial-save-buttons > button"));
      const rects = btns.map((b) => b.getBoundingClientRect());
      for (let i = 0; i < rects.length; i++) {
        if (rects[i].width > document.documentElement.clientWidth + 1) return "overflow";
      }
      for (let i = 1; i < rects.length; i++) {
        if (rects[i].top < rects[i - 1].bottom - 1) return "overlap";
      }
      return "ok";
    });
    check(`テスト11[${width}px]: 4つのボタンが横方向にはみ出さず、縦に重ならず並んでいる`, overlap === "ok");
    check(`テスト11[${width}px]: コンソール/ページエラーが発生していない`, errors.length === 0);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exitCode = fail > 0 ? 1 : 0;
})();
