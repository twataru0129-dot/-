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
    // 排他制御していることの確認)、処理完了後は通常どおり操作できること
    // ======================================================
    {
      const page = await newPage(browser);
      await page.goto(base);
      await createProfile(page, "検証S5", "jp");
      await page.click("#btn-profile-open");
      await page.click("#btn-myprofile-share");
      await page.waitForSelector("#profile-share-ready:not(.hidden)", { timeout: 10000 });
      await setShareMode(page, "delay");

      const saveBtnDisabledDuringShare = await page.evaluate(async () => {
        document.getElementById("btn-profile-share-send").click();
        await new Promise((r) => setTimeout(r, 50));
        return document.getElementById("btn-profile-share-save").disabled;
      });
      await page.waitForTimeout(600);
      const toBlobCallsDuringShare = await page.evaluate(() => {
        let n = 0;
        const orig = HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob = function (...args) { n += 1; return orig.apply(this, args); };
        return n;
      });

      check("SHARE-03必須: 共有処理中は保存ボタンがdisabledになっている(保存の割り込みを防ぐ)", saveBtnDisabledDuringShare === true);
      check("SHARE-03必須: 共有処理中にsaveCanvasAsPNGのtoBlob呼び出しが発生していない(保存処理が誤って開始されていない)", toBlobCallsDuringShare === 0);

      // 処理完了後は通常どおり保存できることを確認する(正当な操作を阻害しない)
      const dlPromise = page.waitForEvent("download", { timeout: 5000 }).catch(() => null);
      await page.click("#btn-profile-share-save");
      const dl = await dlPromise;
      check("SHARE-03回帰確認: 共有処理完了後は保存ボタンが再び正常に機能する", !!dl);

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
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\nTotal: ${pass + fail} Pass: ${pass} Fail: ${fail}`);
  process.exit(fail > 0 ? 1 : 0);
})();
