// ==========================================================
// 販売前総合点検 第8段階(シェア機能・画像保存・効果音)専用テスト。
//
// SHARE-01(必須): js/gameshare.js generateGameResultCanvas()が
//   gatherFindcountryResultData() || gatherFlagCapitalResultData()という
//   「どちらかがnullなら他方」のフォールバックを使っていたため、地図
//   モードをプレイした後に国旗/首都クイズをプレイして結果シェアを開くと、
//   地図の古い結果が優先され、国旗/首都クイズの共有画像に地図の成績が
//   混入していた。どちらのボタンから開いたかをpendingGameResultSourceに
//   明示的に記録し、フォールバックせず常にその値だけで判定するよう修正。
//
// SHARE-02(必須): js/certificate.js saveCanvasAsPNG()が、canvas.toBlob()
//   の非同期コールバックを待たずに同期的に{status:"download"}を返して
//   いたため、toBlob()がnullを返す環境でも「画像を保存しました」の成功
//   通知・共有トロフィー(428/429)の付与が行われていた。Promiseを返し、
//   実際に非空のBlobが生成されダウンロードが開始されたことを確認する
//   よう修正。
//
// SHARE-03(必須): js/sharecore.js createShareController()のhandleShareClick/
//   handleSaveClickに処理中ガードが一切なく、連打でnavigator.share()が
//   複数回呼ばれていた。共通のbusyフラグで排他制御するよう修正。
//
// SOUND-01(必須): 新規セッションで世界図鑑のみを閲覧して#158「世界の
//   叡智」を獲得した場合、効果音ONでも達成演出画面でAudioContextが一度も
//   初期化されずファンファーレが鳴らなかった(既存のSoundManager.unlock()
//   呼び出し箇所が国旗/首都クイズ開始時・謎解き挑戦開始時の2箇所のみで、
//   図鑑経由の到達ルートを一切カバーしていなかったため)。
//   renderLegendAwardScreen()内でunlock()を呼ぶよう修正。
//
// SHARE-04(推奨): js/sharecore.js handleCopyUrlClick()の旧方式(execCommand)
//   フォールバックで、一時textareaを除去した後にフォーカスがBODYへ抜けて
//   いた。実行前のフォーカスを記録し、モーダル内の安全な要素へ復帰する
//   よう修正。
//
// 上記修正後の独立検証で追加指摘された2件(シナリオ15・16で検証):
//
// 追加必須1(再指摘): 画像生成中(opts.generate())にモーダルを閉じ、生成
//   完了前に再表示すると、generatingフラグ(opts.generate()自体の
//   二重起動防止用)が旧世代の生成処理が終わるまでtrueのままだったため、
//   再表示後のopenPreview()がif (generating) return;に阻まれて何も
//   開始できず、かつ旧世代の生成が完了した時には既に世代が古いため結果が
//   捨てられ、モーダルがloading状態のまま永久に進まなくなっていた。
//   closePreview()でgeneratingをfalseに戻すよう修正し、再表示後に新しい
//   世代の生成を即座に開始できるようにした。
//
// 追加必須2(再指摘): モーダルを閉じて再表示すると、busyがopenPreview/
//   closePreview側で無条件にfalseへリセットされていたため、旧共有処理
//   (navigator.share())が未完了でも新しいnavigator.share()を呼び出せて
//   しまっていた。また、doShare()内のcanvasToFile()(画像変換。toBlob()を
//   含み時間がかかることがある)の完了を待っている間にモーダルが閉じられて
//   も、変換完了後にそのままnavigator.share()自体を呼び出してしまって
//   いた(古い世代のためにOSの共有シートを開始してしまう)。busyの解除を
//   handleShareClick/handleSaveClick自身の完了時のみに限定し(openPreview/
//   closePreviewでは解除しない)、かつnavigator.share()を実際に呼び出す
//   直前にも世代の古さを確認して古ければ処理自体を開始しないよう修正した。
//
// 実行方法: node tests/playwright_stage8_share_sound_fix.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const MIME = {
  ".html": "text/html", ".js": "application/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".webp": "image/webp", ".geojson": "application/json",
};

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

async function attachWatchers(page, errors) {
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
}

// 効果音の実発音・実音素材生成は一切行わず、制御フロー(AudioContext生成
// 回数・音源start/stop回数)だけを記録するモック。CLAUDE_CODE_PROMPT.txtの
// 検証要件「音の制御を模擬計測し実音確認と区別する」に従い、実音確認は
// 対象外であることを明記する
const AUDIO_MOCK_INIT_SCRIPT = () => {
  window.__audio = { contexts: 0, starts: 0, stops: 0, resumes: 0 };
  class MockAudioContext {
    constructor() { __audio.contexts += 1; this.state = "suspended"; this.currentTime = 0; this.destination = {}; }
    resume() { __audio.resumes += 1; this.state = "running"; return Promise.resolve(); }
    createBuffer() { return {}; }
    createBufferSource() { return { connect() {}, start() {} }; }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    createOscillator() { return { frequency: {}, connect() {}, start() { __audio.starts += 1; }, stop() { __audio.stops += 1; } }; }
  }
  Object.defineProperty(window, "AudioContext", { value: MockAudioContext, configurable: true });
  Object.defineProperty(window, "webkitAudioContext", { value: MockAudioContext, configurable: true });
};

async function newPage(browser, viewport) {
  const context = await browser.newContext({ viewport: viewport || { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage();
  await page.addInitScript(AUDIO_MOCK_INIT_SCRIPT);
  const errors = [];
  await attachWatchers(page, errors);
  page.errors = errors;
  return page;
}

async function createProfile(page, name, flagId) {
  await page.waitForSelector("#screen-profile-create.active", { timeout: 10000 }).catch(() => {});
  await page.fill("#profile-create-name-input", name);
  await page.click(`.profile-flag-grid-item[data-id=${flagId}]`);
  await page.click("#profile-create-submit");
  await page.waitForSelector("#screen-top.active", { timeout: 10000 });
}

async function setShareMode(page, mode) {
  await page.evaluate((mode) => {
    window.__shares = [];
    Object.defineProperty(navigator, "canShare", { value: () => mode !== "unsupported", configurable: true });
    Object.defineProperty(navigator, "share", {
      value: async (data) => {
        __shares.push({ file: data.files[0].name, size: data.files[0].size, type: data.files[0].type, text: data.text });
        if (mode === "abort") throw new DOMException("user canceled", "AbortError");
        if (mode === "error") throw new DOMException("injected error", "NotAllowedError");
        if (mode === "delay") await new Promise((r) => setTimeout(r, 400));
      },
      configurable: true,
    });
  }, mode);
}

async function profileShareState(page) {
  return page.evaluate(() => ({
    status: document.getElementById("profile-share-status").textContent,
    earned: TrophyModule.isEarned("trophy_428"),
    screen: document.querySelector(".screen.active").id,
  }));
}

(async () => {
  const server = await startServer();
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}/index.html`;
  const browser = await chromium.launch();

  try {
    // ======================================================
    // シナリオ1(SHARE-01必須): 地図モードを実際にプレイした直後に、
    // 国旗クイズの結果画面からシェアを開くと、今回の国旗クイズの結果が
    // 正しく表示され、地図の古い成績が混入しないことを、実際にcanvasへ
    // 描画された文字列で確認する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S1", "jp");

      // 「世界の国どこかな？」を実際に5問プレイし、FindCountryModule内に
      // lastPlayResultForShareを設定させる(評価用ZIPのsupplement.cjsと
      // 同じ手順。テスト専用の裏口は使わず、実際のプレイ経路のみを使う)
      await page.click("#btn-mode-findcountry");
      await page.locator("#findcountry-difficulty-options .difficulty-card").first().click();
      await page.locator("#findcountry-count-options .count-card").first().click();
      await page.waitForSelector("#map-globe-container canvas", { timeout: 15000 });
      await page.waitForTimeout(400);
      async function drain() {
        for (let i = 0; i < 30; i++) {
          if (await page.locator("#screen-trophy-award.active").count()) {
            await page.click("#btn-trophy-award-continue");
            await page.waitForTimeout(100);
          } else if (await page.locator("#screen-findcountry-rankin.active").count()) {
            await page.click("#findcountry-rankin-continue");
            await page.waitForTimeout(100);
          } else break;
        }
      }
      for (let i = 0; i < 5; i++) {
        await page.evaluate(() => FindCountryModule.simulateTapForTest(FindCountryModule.getCurrentCountryId()));
        await page.waitForTimeout(150);
        await drain();
        await page.click("#findcountry-quiz-next");
        await page.waitForTimeout(180);
        await drain();
      }
      await page.waitForSelector("#screen-findcountry-result.active", { timeout: 10000 });
      const mapResultExists = await page.evaluate(() => GameShareModule.gatherFindcountryResultDataForTest() !== null);
      check("セットアップ: 地図モードのlastPlayResultForShareが設定されている", mapResultExists);
      await page.click("#btn-findcountry-result-to-home");
      await drain();
      await page.waitForSelector("#screen-top.active", { timeout: 5000 });

      // 国旗クイズを実際にプレイし、意図的に7/10の結果を作る(finishQuiz()
      // 本番処理をそのまま呼ぶ。評価用ZIPのsupplement.cjsと同じ手法)
      await page.click("#btn-mode-flag");
      await page.locator("#count-options .count-card").first().click();
      await page.waitForSelector(".choice-btn", { timeout: 5000 });
      await page.evaluate(() => { state.score = 7; state.wrongIds = new Set(["jp", "fr", "de"]); finishQuiz(); });
      await page.waitForSelector("#screen-result.active", { timeout: 5000 });
      const resultText = await page.locator("#result-score-fraction").textContent();

      // 実際にcanvasへ描画された文字列を、fillTextをフックして収集する
      // (REPORT.mdの再現手法と同じ。表示されたimgのsrcではなく、実際の
      // 描画命令そのものを検証することで、見た目の加工による誤検知を防ぐ)
      await page.evaluate(() => {
        window.__texts = [];
        const orig = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (t, ...args) {
          if (this.canvas.width === 1080 && this.canvas.height === 1350) window.__texts.push(String(t));
          return orig.call(this, t, ...args);
        };
      });
      await page.click("#btn-result-share");
      await page.waitForSelector("#game-result-share-ready:not(.hidden)", { timeout: 10000 });
      const drawnTexts = await page.evaluate(() => window.__texts);

      check("SHARE-01必須: 国旗クイズの結果画面の表示自体は正しい(10問中7問正解)", resultText.includes("7") && resultText.includes("10"));
      check("SHARE-01必須: 共有画像に地図モードの文言(世界の国どこかな？)が混入していない", !drawnTexts.some((t) => t.includes("どこかな")));
      check("SHARE-01必須: 共有画像に国旗クイズの文言(国旗クイズ)が含まれている", drawnTexts.some((t) => t.includes("国旗クイズ")));
      check("SHARE-01必須: 共有画像に今回の正答率(70%)が描画されている", drawnTexts.some((t) => t.includes("70")));
      check("SHARE-01必須: 共有画像に地図モードのスコア(4,991点等)が描画されていない", !drawnTexts.some((t) => /\d,\d{3}点/.test(t)));

      check("console/pageerrorが一切発生していない(シナリオ1)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ2(SHARE-02必須): canvas.toBlob()がnullを返す環境を注入し、
    // プロフィールシェア画面の「画像を保存」で、成功通知・共有トロフィー
    // (428)が付与されないことを確認する。その後、正常なtoBlob()に戻して
    // 再試行すると正しく成功することも確認する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S2", "jp");
      await page.click("#btn-profile-open");
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });

      await page.evaluate(() => {
        window.__toBlobCalls = 0;
        window.__nativeToBlob = HTMLCanvasElement.prototype.toBlob; // 復元用に本来の実装を保持しておく
        HTMLCanvasElement.prototype.toBlob = function (cb) { window.__toBlobCalls += 1; setTimeout(() => cb(null), 20); };
      });
      const downloadPromiseFail = page.waitForEvent("download", { timeout: 2000 }).catch(() => null);
      await page.click("#btn-profile-share-save");
      await page.waitForTimeout(400);
      const dlFail = await downloadPromiseFail;
      const stateAfterNullBlob = await profileShareState(page);

      check("SHARE-02必須: toBlob(null)環境では実際のダウンロードイベントが発生しない", dlFail === null);
      check("SHARE-02必須: toBlob(null)環境では「保存しました」の成功通知が出ない", !stateAfterNullBlob.status.includes("保存しました"));
      check("SHARE-02必須: toBlob(null)環境では共有トロフィー(428)が付与されない", stateAfterNullBlob.earned === false);
      check("SHARE-02必須: toBlob(null)環境では失敗/再試行を促す文言が表示される", stateAfterNullBlob.status.includes("失敗") || stateAfterNullBlob.status.includes("もう一度"));

      // 正常なtoBlob()へ戻し、再試行で正しく成功することを確認する
      await page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = window.__nativeToBlob; });
      const downloadPromiseOk = page.waitForEvent("download", { timeout: 5000 }).catch(() => null);
      await page.click("#btn-profile-share-save");
      const dlOk = await downloadPromiseOk;
      await page.waitForTimeout(200);
      const stateAfterRetry = await profileShareState(page);
      let dlBytes = 0;
      let pngSignatureOk = false;
      if (dlOk) {
        const file = await dlOk.path();
        const buf = fs.readFileSync(file);
        dlBytes = buf.length;
        pngSignatureOk = buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
      }
      check("SHARE-02必須: 正常なtoBlob()に戻すと再試行で実際にダウンロードが発生する", !!dlOk && dlBytes > 0);
      check("SHARE-02必須: 再試行時のダウンロードは正しいPNG署名を持つ", pngSignatureOk);
      check("SHARE-02必須: 再試行成功後は「保存しました」の成功通知が出る", stateAfterRetry.status.includes("保存しました"));
      check("SHARE-02必須: 再試行成功後は共有トロフィー(428)が付与される", stateAfterRetry.earned === true);

      check("console/pageerrorが一切発生していない(シナリオ2)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ3(SHARE-02必須・記念画像): 記念画像(メダル)の保存でも
    // 同じtoBlob(null)注入で成功通知が出ないこと、記念画像には元々
    // 共有トロフィー(428/429)が付与されない仕様が維持されていることを
    // 確認する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S3", "jp");
      await page.evaluate(() => {
        state.mode = "flag"; state.selectedCount = 10;
        state.lastResult = { mode: "flag", total: 10, correct: 10, rate: 100, titleObj: getTitlesForMode("flag").find((x) => x.count === 10) || getTitlesForMode("flag")[0], wrongIds: [], newTrophyIds: [] };
        openMemorialScreen();
      });
      await page.fill("#memorial-name", "検証S3テスト");
      await page.evaluate(() => {
        HTMLCanvasElement.prototype.toBlob = function (cb) { setTimeout(() => cb(null), 20); };
      });
      const dlPromise = page.waitForEvent("download", { timeout: 2000 }).catch(() => null);
      await page.click("#btn-save-medal");
      await page.waitForTimeout(400);
      const dl = await dlPromise;
      const trophies = await page.evaluate(() => [428, 429].map((n) => TrophyModule.isEarned("trophy_" + n)));

      check("SHARE-02必須(記念画像): toBlob(null)環境ではメダル画像の実ダウンロードが発生しない", dl === null);
      check("保護: 記念画像の保存では共有トロフィー(428/429)がそもそも付与されない仕様が維持されている", trophies.every((v) => v === false));

      check("console/pageerrorが一切発生していない(シナリオ3)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ4(SHARE-03必須): プロフィールシェア画面の「送信」ボタンを
    // 連打した際、navigator.share()が1回しか呼ばれないことを確認する。
    // Playwrightのpage.click()は要素がdisabledだと自動的に有効化を待って
    // しまい、間隔が空いた「正当な2回の操作」になってしまうため、同一の
    // evaluate呼び出し内でDOMの.click()を間を置かず2回呼び、真に連続した
    // 連打(1回目の処理中に2回目が割り込む状況)を再現する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S4", "jp");
      await page.click("#btn-profile-open");
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
      await setShareMode(page, "delay");
      await page.evaluate(() => {
        const btn = document.getElementById("btn-profile-share-send");
        btn.click();
        btn.click();
      });
      await page.waitForTimeout(1200);
      const shareCalls = await page.evaluate(() => window.__shares.length);
      const finalState = await profileShareState(page);

      check("SHARE-03必須: 連打してもnavigator.share()は1回しか呼ばれない", shareCalls === 1);
      check("SHARE-03必須: 連打後も共有成功状態は正しく1回分のまま", finalState.status === "シェアしました" && finalState.earned === true);

      check("console/pageerrorが一切発生していない(シナリオ4)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ5(SHARE-03必須・回帰確認): 共有処理中に保存ボタンを押しても
    // 保存処理が割り込んで開始されないこと(busyフラグが共有・保存の両方を
    // 排他制御していることの確認)、処理完了後は通常どおり操作できること。
    //
    // 同段階 独立検証の追加指摘: 旧版はtoBlobのカウント開始が共有クリック後
    // (50ms待機・600ms待機を挟んだ後)だったため、割り込み試行そのものを
    // 計測できておらず、また実際に保存ボタンへ割り込みクリックを試みる
    // コードも存在しなかった(disabledであることの確認のみ)。
    // 共有自体もcanvasToFile()内部でtoBlob()を使ってWeb Share API用の
    // Fileを生成するため、toBlobの呼び出し回数だけでは「共有によるtoBlob」
    // と「割り込んだ保存によるtoBlob」を区別できない。そこで、保存処理の
    // 本体であるwindow.saveCanvasAsPNG()の呼び出し回数を共有クリックより
    // 前から監視し、disabled状態の保存ボタンへ実際にclick()を発火させる
    // 割り込み試行を行い、それでもsaveCanvasAsPNG()が一切起動しないことを
    // 時系列で確認する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S5", "jp");
      await page.click("#btn-profile-open");
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
      await setShareMode(page, "delay");

      const timeline = await page.evaluate(async () => {
        // 共有ボタンをクリックする"前"からsaveCanvasAsPNG()の呼び出し回数を監視する
        window.__saveCalls = 0;
        const origSave = window.saveCanvasAsPNG;
        window.saveCanvasAsPNG = function (...args) { window.__saveCalls += 1; return origSave.apply(this, args); };

        const sendBtn = document.getElementById("btn-profile-share-send");
        const saveBtn = document.getElementById("btn-profile-share-save");
        const statusEl = document.getElementById("profile-share-status");

        sendBtn.click(); // 共有開始(setShareMode("delay")により約400ms busy状態が続く)
        await new Promise((r) => setTimeout(r, 50));
        const disabledEarly = saveBtn.disabled;
        const saveCallsBeforeInterrupt = window.__saveCalls;
        const statusBeforeInterrupt = statusEl ? statusEl.textContent : "";

        // 実際に保存ボタンへ割り込みクリックを試みる(ネイティブ<button disabled>は
        // クリックイベント自体を発火させないが、念のためbusyガード自体が
        // 正しく機能していることまで確認するため、disabledを一時的に外して
        // ハンドラへ直接到達させる形でも試す)
        saveBtn.click();
        saveBtn.disabled = false; // 仮にdisabled属性を迂回されても、busyフラグ自体で止まることを確認する
        saveBtn.click();
        saveBtn.disabled = true;
        await new Promise((r) => setTimeout(r, 50));
        const saveCallsAfterInterrupt = window.__saveCalls;
        const statusAfterInterrupt = statusEl ? statusEl.textContent : "";

        await new Promise((r) => setTimeout(r, 700)); // 共有(delay)完了を待つ
        const saveCallsAfterShareDone = window.__saveCalls;
        const statusAfterShareDone = statusEl ? statusEl.textContent : "";
        const disabledAfterShareDone = saveBtn.disabled;

        return {
          disabledEarly, saveCallsBeforeInterrupt, statusBeforeInterrupt,
          saveCallsAfterInterrupt, statusAfterInterrupt,
          saveCallsAfterShareDone, statusAfterShareDone, disabledAfterShareDone,
        };
      });
      const shareCallsAfterInterrupt = await page.evaluate(() => window.__shares.length);
      const earnedAfterShare = await profileShareState(page);

      check("SHARE-03必須: 共有処理中は保存ボタンがdisabledになっている(保存の割り込みを防ぐ)", timeline.disabledEarly === true);
      check("SHARE-03必須: 共有処理中は割り込み前からsaveCanvasAsPNG()が起動していない", timeline.saveCallsBeforeInterrupt === 0);
      check("SHARE-03必須: 保存ボタンへ実際に割り込みクリックしてもsaveCanvasAsPNG()(保存処理)が起動しない", timeline.saveCallsAfterInterrupt === 0);
      check("SHARE-03必須: 割り込みクリック後も共有処理中のステータス表示が保存成功文言に書き換わらない", !timeline.statusAfterInterrupt.includes("保存しました"));
      check("SHARE-03必須: 共有(delay)完了まで一度もsaveCanvasAsPNG()が呼ばれていない(共有成功時は保存にフォールバックしない)", timeline.saveCallsAfterShareDone === 0);
      check("SHARE-03必須: 割り込み試行があってもnavigator.share()は1回しか呼ばれない", shareCallsAfterInterrupt === 1);
      check("SHARE-03必須: 割り込み試行後も共有は正常に1回分だけ成功している", earnedAfterShare.status === "シェアしました" && earnedAfterShare.earned === true);
      check("SHARE-03回帰確認: 共有完了後は保存ボタンのdisabledが解除される(正当な操作を阻害しない)", timeline.disabledAfterShareDone === false);

      // 処理完了後は通常どおり保存できることを確認する(正当な操作を阻害しない)
      const dlPromise = page.waitForEvent("download", { timeout: 5000 }).catch(() => null);
      await page.click("#btn-profile-share-save");
      const dl = await dlPromise;
      const saveCallsAfterRealSave = await page.evaluate(() => window.__saveCalls);
      check("SHARE-03回帰確認: 共有処理完了後は保存ボタンが再び正常に機能する", !!dl);
      check("SHARE-03回帰確認: 実際の保存操作では1回だけsaveCanvasAsPNG()が呼ばれる", saveCallsAfterRealSave === 1);

      check("console/pageerrorが一切発生していない(シナリオ5)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ6(SOUND-01必須): 新規セッションで世界図鑑のみを閲覧し、
    // 198件目(日本)を開いて#158「世界の叡智」を獲得した場合、効果音ON
    // でも達成演出画面でAudioContextが一度も初期化されずファンファーレが
    // 鳴らない不具合の修正確認。既存のSoundManager.unlock()呼び出し箇所
    // (国旗/首都クイズ開始・謎解き挑戦開始)を一切経由していないことも
    // あわせて確認する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S6", "jp");
      await page.evaluate(() => { for (const c of COUNTRIES) if (c.id !== "jp") Storage.recordEncyclopediaVisit(c.id); });
      const audioBeforeAnyClick = await page.evaluate(() => ({ contexts: __audio.contexts, starts: __audio.starts }));
      await page.click("#btn-mode-encyclopedia");
      await page.locator(".ency-card[data-id=jp]").click();
      await page.waitForSelector("#screen-trophy-award.active", { timeout: 10000 });
      const earned158 = await page.evaluate(() => TrophyModule.isEarned("trophy_158"));
      await page.click("#btn-trophy-award-continue");
      await page.waitForSelector("#screen-trophy-legend.active", { timeout: 10000 });
      await page.waitForTimeout(150);
      const audioAtLegend = await page.evaluate(() => ({ enabled: SoundManager.isEnabled(), ...__audio }));
      await page.click("#btn-trophy-legend-continue");
      const afterContinueScreen = await page.evaluate(() => document.querySelector(".screen.active").id);

      check("セットアップ: 図鑑経由のクイズ未プレイ・謎解き未挑戦でunlock()が一切呼ばれていない(修正前の状態の確認)", audioBeforeAnyClick.contexts === 0 && audioBeforeAnyClick.starts === 0);
      check("SOUND-01必須: #158「世界の叡智」を図鑑経由で新規獲得している", earned158 === true);
      check("SOUND-01必須: 効果音ONの状態で達成演出画面に到達している", audioAtLegend.enabled === true);
      check("SOUND-01必須: 達成演出画面でAudioContextが初期化される(contexts>=1)", audioAtLegend.contexts >= 1);
      check("SOUND-01必須: 達成演出画面でファンファーレの音源が実際に開始される(starts>0)", audioAtLegend.starts > 0);
      check("SOUND-01回帰確認: 続行後は図鑑詳細画面へ正しく復帰する", afterContinueScreen === "screen-encyclopedia-detail");

      check("console/pageerrorが一切発生していない(シナリオ6)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ7(SOUND-01回帰確認): 効果音OFFの場合は、達成演出画面で
    // unlock()を呼んでも無音のまま進行できること(安全な無音進行の確認)
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S7", "jp");
      await page.click("#btn-sound-toggle");
      await page.evaluate(() => { for (const c of COUNTRIES) if (c.id !== "jp") Storage.recordEncyclopediaVisit(c.id); });
      await page.click("#btn-mode-encyclopedia");
      await page.locator(".ency-card[data-id=jp]").click();
      await page.waitForSelector("#screen-trophy-award.active", { timeout: 10000 });
      await page.click("#btn-trophy-award-continue");
      await page.waitForSelector("#screen-trophy-legend.active", { timeout: 10000 });
      await page.waitForTimeout(150);
      const audioOff = await page.evaluate(() => ({ enabled: SoundManager.isEnabled(), starts: __audio.starts }));

      check("SOUND-01回帰確認: 効果音OFFでも達成演出画面へ正常に到達する(エラーで止まらない)", true);
      check("SOUND-01回帰確認: 効果音OFFの場合、ファンファーレの音源は開始されない(無音のまま進行)", audioOff.enabled === false && audioOff.starts === 0);

      check("console/pageerrorが一切発生していない(シナリオ7)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ8(SOUND-01必須・初期化失敗時の回帰確認): AudioContextの
    // 生成自体が失敗する環境でも、達成演出画面の「続ける」ボタンが機能
    // し続けること(既存のtry/catchによる安全進行の維持を確認)
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S8", "jp");
      await page.evaluate(() => {
        for (const c of COUNTRIES) if (c.id !== "jp") Storage.recordEncyclopediaVisit(c.id);
        class FailingAC { constructor() { throw new Error("injected audio init failure"); } }
        Object.defineProperty(window, "AudioContext", { value: FailingAC, configurable: true });
        Object.defineProperty(window, "webkitAudioContext", { value: FailingAC, configurable: true });
      });
      await page.click("#btn-mode-encyclopedia");
      await page.locator(".ency-card[data-id=jp]").click();
      await page.waitForSelector("#screen-trophy-award.active", { timeout: 10000 });
      await page.click("#btn-trophy-award-continue");
      await page.waitForSelector("#screen-trophy-legend.active", { timeout: 10000 });
      await page.click("#btn-trophy-legend-continue");
      const screenAfter = await page.evaluate(() => document.querySelector(".screen.active").id);

      check("SOUND-01必須: AudioContext初期化が失敗する環境でも「続ける」ボタンは機能し続ける", screenAfter === "screen-encyclopedia-detail");

      check("console/pageerrorが一切発生していない(シナリオ8)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ9(SHARE-04推奨): URLコピーの旧方式フォールバック
    // (execCommand未対応環境を模擬)でコピーした後、フォーカスがBODYへ
    // 抜けず、モーダル内の要素(コピーボタン自身)へ復帰することを確認する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S9", "jp");
      await page.click("#btn-profile-open");
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
        document.execCommand = function () { return true; };
      });
      await page.click("#btn-profile-share-copy");
      await page.waitForTimeout(150);
      const focusInfo = await page.evaluate(() => ({
        tag: document.activeElement ? document.activeElement.tagName : null,
        id: document.activeElement ? document.activeElement.id : null,
        insideOpenModal: !!(document.activeElement && document.activeElement.closest(".modal:not(.hidden)")),
      }));
      const statusText = await page.evaluate(() => document.getElementById("profile-share-status").textContent);

      check("SHARE-04推奨: URLコピー成功の通知が表示される", statusText.includes("コピーしました"));
      check("SHARE-04推奨: コピー後、フォーカスがBODYへ抜けていない", focusInfo.tag !== "BODY");
      check("SHARE-04推奨: コピー後、フォーカスは開いたままのモーダル内に留まっている", focusInfo.insideOpenModal === true);
      check("SHARE-04推奨: コピー後のフォーカス先はコピーボタン自身になっている", focusInfo.id === "btn-profile-share-copy");

      check("console/pageerrorが一切発生していない(シナリオ9)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ10(SHARE-04推奨・失敗時の回帰確認): execCommandが失敗
    // (falseを返す)場合も、同様にフォーカスがBODYへ抜けないことを確認する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S10", "jp");
      await page.click("#btn-profile-open");
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
        document.execCommand = function () { return false; };
      });
      await page.click("#btn-profile-share-copy");
      await page.waitForTimeout(150);
      const focusInfo = await page.evaluate(() => ({
        tag: document.activeElement ? document.activeElement.tagName : null,
        insideOpenModal: !!(document.activeElement && document.activeElement.closest(".modal:not(.hidden)")),
      }));
      const statusText = await page.evaluate(() => document.getElementById("profile-share-status").textContent);

      check("SHARE-04推奨: コピー失敗時は失敗文言が表示される", statusText.includes("失敗"));
      check("SHARE-04推奨: コピー失敗時もフォーカスがBODYへ抜けない", focusInfo.tag !== "BODY" && focusInfo.insideOpenModal === true);

      check("console/pageerrorが一切発生していない(シナリオ10)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ11(PR#206独立検証の追加指摘・必須1): js/certificate.js
    // saveCanvasAsPNG()が、toBlob(null)だけでなく、サイズ0のBlob・
    // PNG以外のMIME型のBlob・iOS側の無効なdata URL("data:,"のような
    // 空文字列)も、それぞれ単独で成功として扱わないことを確認する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S11", "jp");
      await page.click("#btn-profile-open");
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });

      // (a) サイズ0のBlob
      await page.evaluate(() => {
        window.__nativeToBlob = HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob = function (cb) { setTimeout(() => cb(new Blob([], { type: "image/png" })), 10); };
      });
      let dlPromise = page.waitForEvent("download", { timeout: 1500 }).catch(() => null);
      await page.click("#btn-profile-share-save");
      await page.waitForTimeout(300);
      let dl = await dlPromise;
      let state = await profileShareState(page);
      check("追加必須1: サイズ0のBlobは実際のダウンロードを発生させない", dl === null);
      check("追加必須1: サイズ0のBlobでは「保存しました」が表示されない", !state.status.includes("保存しました"));
      check("追加必須1: サイズ0のBlobでは失敗/再試行を促す文言が表示される", state.status.includes("失敗") || state.status.includes("もう一度"));
      check("追加必須1: サイズ0のBlobではトロフィー(428)が付与されない", state.earned === false);

      // (b) PNG以外のMIME型のBlob
      await page.evaluate(() => {
        HTMLCanvasElement.prototype.toBlob = function (cb) { setTimeout(() => cb(new Blob(["not a png"], { type: "text/plain" })), 10); };
      });
      dlPromise = page.waitForEvent("download", { timeout: 1500 }).catch(() => null);
      await page.click("#btn-profile-share-save");
      await page.waitForTimeout(300);
      dl = await dlPromise;
      state = await profileShareState(page);
      check("追加必須1: PNG以外のMIME型のBlobは実際のダウンロードを発生させない", dl === null);
      check("追加必須1: PNG以外のMIME型のBlobでは「保存しました」が表示されない", !state.status.includes("保存しました"));
      check("追加必須1: PNG以外のMIME型のBlobではトロフィー(428)が付与されない", state.earned === false);

      // (c) iOS側の無効なdata URL(ブラウザが"data:,"のような空文字列を返す場合)
      await page.evaluate(() => {
        HTMLCanvasElement.prototype.toBlob = window.__nativeToBlob;
        Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", configurable: true });
        HTMLCanvasElement.prototype.toDataURL = function () { return "data:,"; };
      });
      await page.click("#btn-profile-share-save");
      await page.waitForTimeout(300);
      state = await profileShareState(page);
      const iosHintHidden = await page.evaluate(() => document.getElementById("profile-share-ios-hint").classList.contains("hidden"));
      check("追加必須1: iOSの無効なdata URL(\"data:,\")では「長押しして保存」の成功案内が出ない", !state.status.includes("長押し"));
      check("追加必須1: iOSの無効なdata URLではiOS用の長押しヒントも表示されたままにならない", iosHintHidden === true);
      check("追加必須1: iOSの無効なdata URLでは失敗/再試行を促す文言が表示される", state.status.includes("失敗") || state.status.includes("もう一度"));
      check("追加必須1: iOSの無効なdata URLではトロフィー(428)が付与されない", state.earned === false);

      check("console/pageerrorが一切発生していない(シナリオ11)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ12(PR#206独立検証の追加指摘・必須3): 共有処理中にモーダルを
    // 閉じて再度開き直した場合、古い(取り消されたはずの)処理が後から
    // 完了しても、新しいモーダル(新しい世代)の表示・ボタン・トロフィー
    // 付与に一切影響しないことを確認する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S12", "jp");
      await page.click("#btn-profile-open");
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
      await setShareMode(page, "delay"); // navigator.share()が約400ms待ってから解決する

      // 1回目の共有サイクル: 共有ボタンを押した直後(処理中)にモーダルを
      // 閉じて、古い世代のcanvasのまま裏で共有処理が進行する状態を作る
      await page.click("#btn-profile-share-send");
      // 販売・課金対応 第2段階A 独立点検対応(テスト基盤改善): 固定の
      // 30ms待機では、CI環境が高負荷の場合にbusy化(送信ボタンのdisabled)
      // が間に合わず、モーダルを閉じる操作が先に実行されてしまいうる
      // (本テストが検証したい「処理中にモーダルを閉じる」状況を
      // 再現できず、タイミング依存で見かけ上失敗する恐れがある)。
      // js/sharecore.jsのsetBusy()はhandleShareClick()の最初の
      // await直前で同期的に送信ボタンをdisabledにするため、固定時間を
      // 待つのではなく、その実際のDOM状態変化を直接待つ
      await page.waitForFunction(() => {
        const btn = document.getElementById("btn-profile-share-send");
        return !!(btn && btn.disabled);
      }, { timeout: 5000 });
      await page.click("#profile-share-close-x");
      await page.waitForSelector("#profile-share-modal.hidden", { state: "attached", timeout: 5000 });

      // 2回目の共有サイクル: 新しいモーダルを開き直す(新しい世代・新しいcanvas)。
      // 1回目のnavigator.share()はこの間も裏で進行中(400ms delay)
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
      const statusRightAfterReopen = await page.evaluate(() => document.getElementById("profile-share-status").textContent);
      const earnedRightAfterReopen = await page.evaluate(() => TrophyModule.isEarned("trophy_428"));

      // 1回目のnavigator.share()が裏で解決し終わるまで待つ(400ms + 余裕)。
      // ここでold世代側のdoShare()がsetStatus/onShareSuccessを呼んでいないか確認する
      await page.waitForTimeout(600);
      const stateAfterStaleResolution = await profileShareState(page);
      const shareCallsTotal = await page.evaluate(() => window.__shares.length);
      const sendBtnDisabledAfterStale = await page.evaluate(() => document.getElementById("btn-profile-share-send").disabled);

      check("追加必須3: 旧世代のモーダルを閉じた直後は新しいモーダルの表示に成功の文言が出ていない", statusRightAfterReopen === "" || !statusRightAfterReopen.includes("シェアしました"));
      check("追加必須3: 旧世代のモーダルを閉じた直後はトロフィー(428)がまだ付与されていない", earnedRightAfterReopen === false);
      check("追加必須3: 旧世代のnavigator.share()が裏で解決しても、新しいモーダルの表示に反映されない(未操作のまま)", stateAfterStaleResolution.status === "" || !stateAfterStaleResolution.status.includes("シェアしました"));
      check("追加必須3: 旧世代の共有が裏で解決してもトロフィー(428)が誤って付与されない", stateAfterStaleResolution.earned === false);
      check("追加必須3: 旧世代の結果が反映されても新しいモーダルの送信ボタンがdisabledのまま固着しない", sendBtnDisabledAfterStale === false);
      check("追加必須3: navigator.share()自体は1回目の分として実際に1回呼ばれている(旧世代の処理自体は最後まで実行される)", shareCallsTotal === 1);

      // 新しいモーダル(新しい世代)で改めて共有すると、正しく成功として反映されることを確認する(正当な操作を阻害しない)
      await setShareMode(page, "ok");
      await page.click("#btn-profile-share-send");
      await page.waitForTimeout(200);
      const stateAfterFreshShare = await profileShareState(page);
      check("追加必須3回帰確認: 新しい世代で改めて共有すると正常に成功として反映される", stateAfterFreshShare.status === "シェアしました" && stateAfterFreshShare.earned === true);

      check("console/pageerrorが一切発生していない(シナリオ12)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ13(PR#206独立検証の追加指摘・必須2/必須4): 記念画像の保存が
    // 失敗した場合に失敗通知が表示され、busyが解除されて再試行できること。
    // また、同じ種別(メダル)の保存中は、その種別の共有ボタンも
    // 共通のbusyガードでdisabledになり、同時実行が防止されることを確認する
    // (メダルと認定証は別の画像のため、互いをブロックしないことも確認する)
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S13", "jp");
      await page.evaluate(() => {
        state.mode = "flag"; state.selectedCount = 10;
        state.lastResult = { mode: "flag", total: 10, correct: 10, rate: 100, titleObj: getTitlesForMode("flag").find((x) => x.count === 10) || getTitlesForMode("flag")[0], wrongIds: [], newTrophyIds: [] };
        openMemorialScreen();
      });
      await page.fill("#memorial-name", "検証S13テスト");

      // (1) toBlob(null)注入でメダル保存を失敗させ、失敗通知と再試行可否を確認する
      await page.evaluate(() => {
        window.__nativeToBlob = HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob = function (cb) { setTimeout(() => cb(null), 20); };
      });
      const dlFailPromise = page.waitForEvent("download", { timeout: 1500 }).catch(() => null);
      const disabledDuringSave = await page.evaluate(async () => {
        document.getElementById("btn-save-medal").click();
        await new Promise((r) => setTimeout(r, 5));
        return {
          save: document.getElementById("btn-save-medal").disabled,
          share: document.getElementById("btn-share-medal").disabled,
          certShare: document.getElementById("btn-share-certificate").disabled,
        };
      });
      const dlFail = await dlFailPromise;
      await page.waitForTimeout(200);
      const statusAfterFail = await page.evaluate(() => document.getElementById("memorial-share-status").textContent);
      const disabledAfterFail = await page.evaluate(() => document.getElementById("btn-save-medal").disabled);

      check("追加必須4: メダル保存中は同じ種別のシェアボタンもdisabledになる(共通busyガード)", disabledDuringSave.save === true && disabledDuringSave.share === true);
      check("追加必須4: メダル保存中でも別種別(認定証)のシェアボタンはブロックされない", disabledDuringSave.certShare === false);
      check("追加必須2: メダル保存が失敗(toBlob null)した場合、実際のダウンロードは発生しない", dlFail === null);
      check("追加必須2: メダル保存失敗時に失敗通知が表示される", statusAfterFail.includes("失敗") || statusAfterFail.includes("もう一度"));
      check("追加必須2: メダル保存失敗後はbusyが解除され、ボタンが再度有効になる(再試行できる)", disabledAfterFail === false);

      // (2) 正常なtoBlob()に戻し、失敗後そのまま再試行すると成功することを確認する
      await page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = window.__nativeToBlob; });
      const dlOkPromise = page.waitForEvent("download", { timeout: 3000 }).catch(() => null);
      await page.click("#btn-save-medal");
      const dlOk = await dlOkPromise;
      await page.waitForTimeout(100);
      const statusAfterRetry = await page.evaluate(() => document.getElementById("memorial-share-status").textContent);
      check("追加必須2回帰確認: 失敗後の再試行では実際にダウンロードが成功する", !!dlOk);
      check("追加必須2回帰確認: 再試行成功後は失敗文言が残っていない", !statusAfterRetry.includes("失敗"));

      check("console/pageerrorが一切発生していない(シナリオ13)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ14(PR#206独立検証の追加指摘・推奨6/推奨7の例外経路確認):
    // URLコピーのexecCommandが例外を投げた場合でも一時textareaが残らず
    // フォーカスが正しく復帰すること、ダウンロード用アンカーのクリックで
    // 例外が発生してもDOMに一時要素が残らないことを確認する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S14", "jp");
      await page.click("#btn-profile-open");
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });

      // (a) execCommandが例外を投げる環境を注入する
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
        document.execCommand = function () { throw new Error("injected execCommand failure"); };
      });
      await page.click("#btn-profile-share-copy");
      await page.waitForTimeout(150);
      const afterThrowCopy = await page.evaluate(() => ({
        // id="map-tap-debug-log"は地図モードのデバッグ用に元々マークアップに
        // 存在する既存textareaのため、一時コピー用textareaの残留検知からは除外する
        leakedTextarea: document.querySelectorAll("textarea:not(#map-tap-debug-log)").length,
        tag: document.activeElement ? document.activeElement.tagName : null,
        insideOpenModal: !!(document.activeElement && document.activeElement.closest(".modal:not(.hidden)")),
        status: document.getElementById("profile-share-status").textContent,
      }));
      check("推奨6: execCommandが例外を投げても一時textareaがDOMに残らない", afterThrowCopy.leakedTextarea === 0);
      check("推奨6: execCommandが例外を投げてもフォーカスがBODYへ抜けない", afterThrowCopy.tag !== "BODY" && afterThrowCopy.insideOpenModal === true);
      check("推奨6: execCommandが例外を投げた場合は失敗文言が表示される", afterThrowCopy.status.includes("失敗"));

      // (b) ダウンロード用アンカーのクリックで例外が発生する環境を注入する
      await page.evaluate(() => {
        window.__origAnchorClick = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function () { throw new Error("injected anchor click failure"); };
      });
      await page.click("#btn-profile-share-save");
      await page.waitForTimeout(300);
      const afterThrowSave = await page.evaluate(() => ({
        leakedAnchor: Array.from(document.querySelectorAll("a")).filter((a) => a.download).length,
        status: document.getElementById("profile-share-status").textContent,
      }));
      await page.evaluate(() => { HTMLAnchorElement.prototype.click = window.__origAnchorClick; });
      check("推奨7: アンカーのクリックで例外が発生しても一時アンカー要素がDOMに残らない", afterThrowSave.leakedAnchor === 0);
      check("推奨7: アンカーのクリックで例外が発生した場合は保存失敗として扱われる", afterThrowSave.status.includes("失敗") || afterThrowSave.status.includes("もう一度"));

      // このシナリオでは意図的に例外を注入しており、既存のcatch(e)ブロックが
      // それをconsole.errorへ記録すること自体が正しい挙動のため、他シナリオ
      // と異なり「console/pageerrorが一切発生していない」ことは検証しない。
      // 代わりに、注入した2件の例外に由来するconsole.error以外の
      // 予期しないpageerror(JS例外の握り潰し漏れ等)が発生していないことを確認する
      const unexpectedErrors = page.errors.filter((e) => !e.includes("injected execCommand failure") && !e.includes("injected anchor click failure") && !e.includes("URLのコピーに失敗しました") && !e.includes("画像の保存に失敗しました"));
      check("推奨6/推奨7: 注入した2件の例外以外に予期しないpageerror/console.errorが発生していない(シナリオ14)", unexpectedErrors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ15(PR#206独立検証の再指摘・追加必須1): 画像生成(opts.generate())
    // の途中でモーダルを閉じ、生成完了前に再表示した場合、再表示後の生成が
    // loading状態で固着せず正常にready状態まで完了することを確認する。
    //
    // HTMLImageElement.prototype.decode()にフラグ制御の遅延を注入し、
    // 1回目の生成(旧世代)をわざと遅くした状態でモーダルを閉じる。
    // 2回目の生成(新世代)は遅延を解除して速く完了させ、短いタイムアウトで
    // ready状態に到達することを確認する(修正前はgeneratingフラグが
    // trueのまま残り、2回目の生成自体が開始されず、1回目の生成が
    // 完了した時点でも世代が古いため結果が捨てられ、無限にloadingのまま
    // 固着していた)。名前を変更してから2回目を開くことで、実際に新しい
    // 世代のcanvasが反映されていることも描画文字列から確認する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S15A", "jp");
      await page.evaluate(() => {
        window.__slowImageLoad = false;
        const origDecode = HTMLImageElement.prototype.decode;
        HTMLImageElement.prototype.decode = function (...args) {
          if (window.__slowImageLoad) {
            return new Promise((resolve, reject) => {
              origDecode.apply(this, args).then(() => setTimeout(resolve, 600)).catch(reject);
            });
          }
          return origDecode.apply(this, args);
        };
        window.__texts15 = [];
        const origFillText = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (t, ...args) {
          if (this.canvas.width === 1080 && this.canvas.height === 1350) window.__texts15.push(String(t));
          return origFillText.call(this, t, ...args);
        };
      });

      await page.click("#btn-profile-open");
      await page.evaluate(() => { window.__slowImageLoad = true; });
      await page.click("#btn-myprofile-share"); // 1回目(旧世代)の生成開始。約600ms+かかる
      await page.waitForTimeout(80); // まだloading状態のはず
      const stillLoading = await page.evaluate(() => !document.getElementById("profile-share-loading").classList.contains("hidden"));
      await page.click("#profile-share-close-x"); // 完了前にモーダルを閉じる

      await page.evaluate(() => { window.__slowImageLoad = false; });
      await page.evaluate(() => {
        const active = ProfileModule.getActiveProfile();
        ProfileModule.renameProfile(active.id, "検証S15B");
      });
      await page.click("#btn-myprofile-share"); // 2回目(新世代)の生成開始。速く完了するはず
      // 修正前はgeneratingフラグに阻まれて2回目の生成が一切始まらず、
      // 1回目の生成が後から完了しても世代が古いため結果が捨てられ、
      // ここで必ずタイムアウトしてしまう
      let reachedReady = true;
      try {
        await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 1500 });
      } catch (e) {
        reachedReady = false;
      }
      const textsAfterReopen = reachedReady ? await page.evaluate(() => window.__texts15.slice()) : [];
      // 独立検証の再々指摘を受けた自己点検: opts.generate()自体はcanvas描画を
      // 伴う純粋な処理であり、呼び出し自体はgeneration判定より前に行われる
      // ため、旧世代(A)のfillText呼び出し自体は(画面に表示されなくても)
      // 裏で実行され得る。そのため「検証S15Aという文字列が一切描画されない
      // こと」ではなく、「実際に画面へ反映される画像(img.src)がAによって
      // 上書きされないこと」を検証対象とする
      const srcAfterReady = reachedReady ? await page.evaluate(() => document.getElementById("profile-share-img").src) : null;

      check("追加必須1: 1回目の生成中はloading状態になっている(セットアップ確認)", stillLoading === true);
      check("追加必須1: 再表示後の生成が旧世代に阻まれず、短時間でready状態まで完了する(loading固着の修正確認)", reachedReady === true);
      check("追加必須1: ready到達時点で表示されているのは新世代(検証S15B)の内容である", textsAfterReopen.some((t) => t.includes("検証S15B")));

      // 1回目(旧世代)の生成が後から裏で完了しても、新世代の表示を上書きしないことも確認する
      await page.waitForTimeout(700);
      const stateAfterOldResolves = await page.evaluate(() => ({
        stillReady: !document.getElementById("profile-share-ready").classList.contains("hidden"),
        src: document.getElementById("profile-share-img").src,
      }));
      check("追加必須1回帰確認: 旧世代の生成が後から完了しても画面はready状態のまま崩れない", stateAfterOldResolves.stillReady === true);
      check("追加必須1回帰確認: 旧世代の生成結果が後から画面の表示画像(img.src)を上書きしていない", stateAfterOldResolves.src === srcAfterReady);

      check("console/pageerrorが一切発生していない(シナリオ15)", page.errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ16(PR#206独立検証の再指摘・追加必須2): モーダルを閉じて
    // 再表示しても、旧世代の共有処理(navigator.share())が未完了のうちは
    // 新しい共有を開始できないこと(busyによる真の排他制御)、および
    // 画像変換(canvasToFile内のtoBlob())が完了する前にモーダルが閉じられた
    // 場合、変換完了後も古い世代のためにnavigator.share()自体が
    // 呼び出されないことを確認する
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S16", "jp");
      await page.click("#btn-profile-open");
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });

      // --- (a) 旧共有処理が未完了のまま、閉じて再表示しても新しい共有を開始できない ---
      // 販売前独立最終回帰検証での再指摘: setShareMode(page, "delay")の固定
      // 約400ms待機では、テスト実行環境の速度によって「再表示→ready到達
      // (canvas再生成を伴う)」自体に400ms以上かかる場合があり、その間に
      // 共有A自身が先に解決してしまい、以降の「共有Aが未解決のうちは」を
      // 前提にした検査が本来の状況を検証できなくなることを実測で確認した
      // (添付の独立検証ログでも、再表示完了より前に共有Aが解決した実行例が
      // あった)。navigator.share()を「呼ばれた時点で保留し、テストが明示的に
      // resolve()するまで絶対に解決しない」Promiseに差し替え、経過時間では
      // なく処理の保留・解決そのものを直接制御するようにした
      await page.evaluate(() => {
        window.__shares = [];
        window.__shareResolvers = [];
        Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true });
        Object.defineProperty(navigator, "share", {
          value: (data) => new Promise((resolve) => {
            window.__shares.push({ file: data.files[0].name, size: data.files[0].size, type: data.files[0].type, text: data.text });
            window.__shareResolvers.push(resolve);
          }),
          configurable: true,
        });
      });
      await page.click("#btn-profile-share-send"); // 共有A開始(busy=true)。navigator.share()はテストが明示的に解決するまで保留される
      await page.waitForFunction(() => window.__shares.length === 1); // 共有Aが実際に呼ばれた(かつ保留中である)ことを時間に頼らず確認する
      const sendDisabledBeforeClose = await page.evaluate(() => document.getElementById("btn-profile-share-send").disabled);
      await page.click("#profile-share-close-x"); // モーダルを閉じる(共有Aは保留されたまま)
      const sendDisabledAfterClose = await page.evaluate(() => document.getElementById("btn-profile-share-send").disabled);

      await page.click("#btn-myprofile-share"); // 再表示(新世代の生成が走る。どれだけ時間がかかっても共有Aは保留されたままなので解決し得ない)
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
      const sendDisabledAfterReopen = await page.evaluate(() => document.getElementById("btn-profile-share-send").disabled);
      // navigator.share()が呼ばれた"時点"で同期的に__sharesへ記録する
      // (実際の解決を待たない)ため、この時点で既に共有A自身の1件が
      // 記録されているのが正しい状態。
      // 修正前はここでbusyがfalseへリセットされてしまい、共有Aが未解決のまま
      // 共有Bを開始できてしまっていた
      const sharesBeforeInterrupt = await page.evaluate(() => window.__shares.length);
      await page.evaluate(() => { document.getElementById("btn-profile-share-send").click(); }); // 共有Bを試みる(disabledのため本来は無視されるはず)
      await page.waitForTimeout(50);
      const sharesAfterInterruptAttempt = await page.evaluate(() => window.__shares.length);

      await page.evaluate(() => window.__shareResolvers[0]()); // ここで初めて共有Aを明示的に解決する(それまで一切解決させていない)
      // busyの解除を固定時間待機ではなく実際の状態変化で待つ。
      // ただし、割り込み(共有B)が誤って通ってしまっていた場合、Bの
      // navigator.share()はテストが明示的に解決しない限り永久に保留された
      // ままとなり、disabledも永久に解除されない。その場合はタイムアウトを
      // 「disabledが解除されなかった」という結果として扱い、テスト自体が
      // ハングしたり異常終了したりしないようにする
      try {
        // page.waitForFunction(pageFunction, arg, options)の第2引数はpageFunctionへ
        // 渡す引数であり、オプションではない。{ timeout: 3000 }をそのまま第2引数に
        // 渡すとpageFunction(引数を取らない)に無視して渡されるだけでタイムアウトが
        // 有効にならず、既定の30秒が使われてしまう。第2引数にundefinedを明示し、
        // 第3引数にオプションを渡す
        await page.waitForFunction(() => !document.getElementById("btn-profile-share-send").disabled, undefined, { timeout: 3000 });
      } catch (e) { /* タイムアウト(3秒) = disabledが解除されなかった(修正前の不具合の場合はここに来る) */ }
      const sharesAfterAResolved = await page.evaluate(() => window.__shares.length);
      const sendDisabledAfterAResolved = await page.evaluate(() => document.getElementById("btn-profile-share-send").disabled);
      const stateAfterAResolved = await profileShareState(page);

      check("追加必須2: 共有処理中は送信ボタンがdisabledになっている(セットアップ確認)", sendDisabledBeforeClose === true);
      check("追加必須2: 共有A自身は呼び出し時点で正しく1件記録されている(セットアップ確認)", sharesBeforeInterrupt === 1);
      check("追加必須2: モーダルを閉じても、共有Aが未解決のうちは送信ボタンのdisabledが解除されない", sendDisabledAfterClose === true);
      check("追加必須2: 再表示後も、共有Aが未解決のうちは送信ボタンのdisabledが解除されない(busyがモーダル開閉で勝手にリセットされない)", sendDisabledAfterReopen === true);
      check("追加必須2: 共有Aが未解決のうちに共有Bを試みてもnavigator.share()は呼ばれない(呼び出し総数が増えない)", sharesAfterInterruptAttempt === sharesBeforeInterrupt);
      check("追加必須2: 共有Aが裏で解決した後も、割り込みが一切通らなかったためnavigator.share()の呼び出し総数は1件のままである", sharesAfterAResolved === 1);
      // 共有Aは閉じる前に開始した旧世代の処理であり、解決した時点では
      // 再表示によって既に世代が進んでいる(追加必須3と同じ仕様)。
      // そのためOSの共有シート自体は正常に呼び出されたが(sharesAfterAResolved
      // で確認済み)、古い世代の処理として画面への反映・トロフィー付与は
      // 行われないのが正しい挙動である
      check("追加必須2: 共有Aは閉じた後の旧世代の処理のため、再表示後の画面にトロフィー付与や成功文言を反映しない(古い処理の影響排除)", stateAfterAResolved.status !== "シェアしました" && stateAfterAResolved.earned === false);
      check("追加必須2回帰確認: 共有Aの解決後は送信ボタンのdisabledが解除される(排他制御の一時的な効果であることを確認)", sendDisabledAfterAResolved === false);

      // 解除後、改めて共有すると正常に成功することを確認する(正当な操作を阻害しない)
      await setShareMode(page, "ok");
      await page.click("#btn-profile-share-send");
      await page.waitForTimeout(200);
      const stateAfterFreshShare = await profileShareState(page);
      check("追加必須2回帰確認: busy解除後に改めて共有すると正常に成功として反映される", stateAfterFreshShare.status === "シェアしました" && stateAfterFreshShare.earned === true);

      check("console/pageerrorが一切発生していない(シナリオ16a)", page.errors.length === 0);
      await page.close();
    }

    // --- (b) 画像変換(toBlob)が完了する前にモーダルを閉じた場合、変換完了後もnavigator.share()自体を呼び出さない ---
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S16B", "jp");
      await page.click("#btn-profile-open");
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
      await setShareMode(page, "ok"); // 共有自体は即座に成功する設定(toBlobの遅延だけを検証したいため)

      await page.evaluate(() => {
        window.__slowToBlob = false;
        const origToBlob = HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob = function (cb, ...rest) {
          if (window.__slowToBlob) {
            setTimeout(() => origToBlob.call(this, cb, ...rest), 500);
          } else {
            origToBlob.call(this, cb, ...rest);
          }
        };
      });
      await page.evaluate(() => { window.__slowToBlob = true; });
      await page.click("#btn-profile-share-send"); // 共有開始。canvasToFile()内のtoBlob()が約500ms遅延する
      await page.waitForTimeout(80); // まだtoBlob()の変換待ちのはず(navigator.share()はまだ呼ばれていない)
      const sharesWhileConverting = await page.evaluate(() => window.__shares.length);
      await page.click("#profile-share-close-x"); // 変換完了前にモーダルを閉じる(世代が古くなる)
      await page.evaluate(() => { window.__slowToBlob = false; }); // 次回以降の操作に影響させないため戻す(進行中の変換自体はこれより前に遅延が確定済み)

      await page.waitForTimeout(700); // toBlob()の遅延(500ms)が解決するのに十分な時間待つ
      const sharesAfterStaleConversionResolved = await page.evaluate(() => window.__shares.length);

      check("追加必須2: toBlob()変換中はまだnavigator.share()が呼ばれていない(セットアップ確認)", sharesWhileConverting === 0);
      check("追加必須2: 変換完了前にモーダルを閉じた場合、変換完了後も古い世代のためnavigator.share()自体が呼び出されない", sharesAfterStaleConversionResolved === 0);

      // busyも正しく解除され、正常な操作が引き続き行えることを確認する(正当な操作を阻害しない)
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
      await page.click("#btn-profile-share-send");
      await page.waitForTimeout(200);
      const stateAfterFreshShare = await profileShareState(page);
      check("追加必須2回帰確認: 変換中断後もbusyが解除され、改めて共有すると正常に成功として反映される", stateAfterFreshShare.status === "シェアしました" && stateAfterFreshShare.earned === true);

      check("console/pageerrorが一切発生していない(シナリオ16)", page.errors.length === 0);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\nTotal: ${pass + fail} Pass: ${pass} Fail: ${fail}`);
  process.exit(fail > 0 ? 1 : 0);
})();
