// ==========================================================
// 販売前総合点検 第7段階(UI・操作性)専用テスト。
//
// UI-01(必須): index.htmlの各.modal(全10種類)は、表示中もCSSで覆う
//   だけで、Tab/Shift+Tabの閉じ込め・背後の操作抑止が実装されていな
//   かったため、Tabキーだけで背後の画面のボタンまで到達でき、Enterで
//   背後の操作(国旗クイズへの遷移等)が実行されてしまっていた。
//   js/app.jsのinitModalA11y()(MutationObserverで各.modal要素自身の
//   class属性だけを監視する共通処理)を追加し、表示中は背後をinert化・
//   Tab/Shift+Tabをモーダル内だけで循環・安全側への初期焦点・閉じた際の
//   焦点復元を行うようにした。各モーダル固有の開閉処理(classList呼び出し)
//   自体は一切変更していない。
//
// UI-01追加修正: 名前変更モーダルをキャンセルすると、フォーカスが開く前の
//   トリガーボタンではなくBODYへ抜けていた。原因はMutationObserverの
//   コールバックが非同期(マイクロタスク)実行のため、既存コードが
//   同期的にinput.focus()した「後」のdocument.activeElementを誤って
//   「開く前の焦点」として記録してしまっていたこと。モーダルの外側で
//   発生したfocusinだけを継続的に記録するトラッカー(lastExternalFocus)
//   を追加し、これを使うよう修正した。
//
// UI-02(推奨)+追加修正: お気に入りトロフィー画面(#screen-favorite-select)の
//   見出し「お気に入りトロフィー」が、戻るボタンの文言が他画面より長い
//   「キャンセル」であることと組み合わさり、361px以上で中途半端に省略
//   されていた。この画面に限定したメディアクエリ(.favorite-select-
//   screen)で、360px以下と同じ縮小(戻るボタンのラベル非表示・スペーサー
//   縮小)を適用して全文表示されるようにした。当初の上限(430px)では
//   431〜447pxで省略が再発することが判明したため、上限を460pxへ広げた。
//
// 実行方法: node tests/playwright_stage7_ui_fix.test.js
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

async function waitTop(page) {
  return page.waitForSelector("#screen-top.active", { timeout: 15000 });
}

async function attachWatchers(page, errors) {
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
}

async function createProfile(page, name, flagId) {
  await page.waitForSelector("#screen-profile-create.active");
  await page.fill("#profile-create-name-input", name);
  await page.click(`.profile-flag-grid-item[data-id="${flagId}"]`);
  await page.click("#profile-create-submit");
  await waitTop(page);
}

async function activeElementInfo(page) {
  return page.evaluate(() => ({
    id: document.activeElement.id,
    insideOpenModal: !!document.activeElement.closest(".modal:not(.hidden)"),
  }));
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch();

  try {
    // ======================================================
    // シナリオ1(UI-01必須): データリセット確認モーダル(2段階)。
    //   評価用ZIPの実測repro(home→#btn-reset-data→Tab連打→btn-mode-flag
    //   到達→Enter→screen-selectへ遷移)と同じ手順を使う
    // ======================================================
    {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      const errors = [];
      await attachWatchers(page, errors);
      await page.goto(base);
      await createProfile(page, "検証U1", "jp");

      // 評価用ZIPの手順再現: 国旗クイズの問題数選択画面を経由してからホームへ戻る
      await page.click('.mode-card[data-mode="flag"]');
      await page.waitForSelector("#screen-select.active");
      await page.click("#screen-select .btn-back");
      await waitTop(page);

      await page.click("#btn-reset-data");
      await page.waitForSelector("#reset-confirm-modal:not(.hidden)");
      await page.waitForTimeout(100);

      const bgInert = await page.evaluate(() => {
        const card = document.querySelector('.mode-card[data-mode="flag"]');
        return card ? (card.closest("[inert]") !== null) : null;
      });
      check("UI-01必須: モーダル表示中は背後の国旗クイズカードがinert化される", bgInert === true);

      let escaped = false;
      let escapedAt = null;
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press("Tab");
        const st = await activeElementInfo(page);
        if (!st.insideOpenModal) { escaped = true; escapedAt = { i, st }; break; }
      }
      check("UI-01必須: Tabを25回押してもモーダル外(背後)へ焦点が抜けない", !escaped);
      if (escaped) console.log("  escaped detail:", JSON.stringify(escapedAt));

      let escapedShift = false;
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press("Shift+Tab");
        const st = await activeElementInfo(page);
        if (!st.insideOpenModal) { escapedShift = true; break; }
      }
      check("UI-01必須: Shift+Tabを25回押してもモーダル外(背後)へ焦点が抜けない", !escapedShift);

      // 背後要素への直接クリックも抑止されていること(evidence repro: Enterでの
      // 誤操作の根本原因=背後要素がそもそも操作可能だったこと、の別経路での確認)
      let bgClickBlocked = true;
      try {
        await page.click('.mode-card[data-mode="flag"]', { timeout: 1000 });
        bgClickBlocked = false;
      } catch (e) { /* タイムアウト=操作できず正常 */ }
      check("UI-01必須: モーダル表示中は背後カードへのクリックも抑止される", bgClickBlocked);

      // モーダル内のキャンセルボタンにフォーカスし、Enterで安全に閉じられる
      // こと(評価用ZIPの手順どおり、まずTabでキャンセル側に戻してから確認)
      await page.evaluate(() => document.getElementById("reset-confirm-cancel").focus());
      const beforeDataCount = await page.evaluate(() => Object.keys(localStorage).length);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(150);
      const afterCancelEnter = await page.evaluate(() => ({
        modalHidden: document.getElementById("reset-confirm-modal").classList.contains("hidden"),
        screen: document.querySelector(".screen.active").id,
        focus: document.activeElement.id,
      }));
      check("UI-01必須: キャンセル側へ焦点がある状態でEnterを押すと、モーダルが安全に閉じる(危険な削除は実行されない)", afterCancelEnter.modalHidden === true);
      check("UI-01必須: キャンセルEnter後も画面はホームのまま(screen-selectへ誤遷移しない)", afterCancelEnter.screen === "screen-top");
      const afterDataCount = await page.evaluate(() => Object.keys(localStorage).length);
      check("UI-01必須: キャンセルによってデータは削除されていない(保存キー件数が減っていない)", afterDataCount >= beforeDataCount);
      check("UI-01必須: モーダルを閉じた後、直前にモーダルを開いた#btn-reset-dataへ焦点が復元される", afterCancelEnter.focus === "btn-reset-data");

      check("console/pageerrorが一切発生していない(シナリオ1)", errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ2(UI-01必須): 連続開閉(reset-confirm-modalの2段階確認)で、
    //   1段階目を閉じてから2段階目を開くまでの間に背後が一瞬でも
    //   操作可能にならないこと。危険な実行側(「すべて削除する」)に
    //   フォーカスがある状態でも、意図せず削除が進まないこと自体は
    //   既存のモーダル自身の確認フロー(2段階)で保護されていることを確認
    // ======================================================
    {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      const errors = [];
      await attachWatchers(page, errors);
      await page.goto(base);
      await createProfile(page, "検証U2", "jp");
      await page.click("#btn-reset-data");
      await page.waitForSelector("#reset-confirm-modal:not(.hidden)");
      const step1Text = await page.evaluate(() => document.getElementById("reset-confirm-text").textContent);
      check("セットアップ: 1段階目の確認文言が表示される", step1Text.includes("削除しますか"));

      // 1段階目で「すべて削除する」を押すと、2段階目の確認(同じモーダル要素の
      // 再利用)が表示される。この遷移の間に背後が有効化されないことを、
      // 2段階目が表示された直後の時点でも背後がinertのままであることで確認する
      await page.click("#reset-confirm-yes");
      await page.waitForTimeout(50);
      const step2Text = await page.evaluate(() => document.getElementById("reset-confirm-text").textContent);
      check("UI-01必須: 2段階目(本当にリセットしますか)へ正しく進む", step2Text.includes("本当にリセット"));
      const bgInertDuringStep2 = await page.evaluate(() => {
        const card = document.querySelector('.mode-card[data-mode="flag"]');
        return card ? (card.closest("[inert]") !== null) : null;
      });
      check("UI-01必須: 1→2段階目の遷移後も背後は引き続きinertのまま(一瞬も有効化されない)", bgInertDuringStep2 === true);

      // 2段階目はキャンセル(いいえ)で安全に抜ける
      await page.click("#reset-confirm-cancel");
      await page.waitForTimeout(100);
      const dataIntact = await page.evaluate(() => {
        const reg = JSON.parse(localStorage.getItem("wfq_v1_profiles") || "{}");
        return Array.isArray(reg.profiles) && reg.profiles.length === 1;
      });
      check("UI-01必須: 2段階目でキャンセルした場合、プロフィールデータは維持される", dataIntact === true);
      const bgInertAfterClose = await page.evaluate(() => {
        const card = document.querySelector('.mode-card[data-mode="flag"]');
        return card ? (card.closest("[inert]") !== null) : null;
      });
      check("UI-01必須: モーダルを閉じた後は背後のinertが解除される", bgInertAfterClose === false);

      check("console/pageerrorが一切発生していない(シナリオ2)", errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ3(UI-01必須): クイズ終了確認モーダル(#confirm-modal)。
    //   このモーダルだけはDOM順で危険な「終了する」ボタンが先頭にあるため、
    //   安全側の「続ける」に初期焦点が置かれ、Enterで誤って終了しないこと
    // ======================================================
    {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      const errors = [];
      await attachWatchers(page, errors);
      await page.goto(base);
      await createProfile(page, "検証U3", "jp");
      await page.click('.mode-card[data-mode="flag"]');
      await page.waitForSelector("#screen-select.active");
      await page.click("#count-options .count-card");
      await page.waitForSelector("#screen-quiz.active");
      await page.click("#btn-quiz-exit");
      await page.waitForSelector("#confirm-modal:not(.hidden)");
      await page.waitForTimeout(100);
      const initialFocus = await page.evaluate(() => document.activeElement.id);
      check("UI-01必須: クイズ終了確認モーダルの初期焦点は安全側(続ける)になっている(DOM順は危険側が先頭のため)", initialFocus === "confirm-modal-no");

      await page.keyboard.press("Enter");
      await page.waitForTimeout(100);
      const afterEnter = await page.evaluate(() => ({
        screen: document.querySelector(".screen.active").id,
        modalHidden: document.getElementById("confirm-modal").classList.contains("hidden"),
      }));
      check("UI-01必須: 安全側へ初期焦点がある状態でEnterを押しても、クイズは終了しない(screen-quizのまま)", afterEnter.screen === "screen-quiz");
      check("UI-01必須: モーダルは正常に閉じる", afterEnter.modalHidden === true);

      check("console/pageerrorが一切発生していない(シナリオ3)", errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ4(UI-01必須): プロフィール名変更モーダル。既存どおり入力欄へ
    //   初期焦点が置かれたまま(変更なし)、Tab/Shift+Tabの閉じ込めが
    //   新たに機能し、保存・キャンセルの両経路が従来どおり動作すること
    // ======================================================
    {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      const errors = [];
      await attachWatchers(page, errors);
      await page.goto(base);
      await createProfile(page, "検証U4", "jp");
      await page.click("#btn-profile-open");
      await page.waitForSelector("#screen-profile-myprofile.active");
      await page.click("#btn-myprofile-switch");
      await page.waitForSelector("#screen-profile-select.active");
      await page.click("#btn-profile-manage-open");
      await page.waitForSelector("#screen-profile-manage.active");
      await page.click("#btn-profile-rename");
      await page.waitForSelector("#profile-rename-modal:not(.hidden)");
      await page.waitForTimeout(100);
      const initialFocus = await page.evaluate(() => document.activeElement.id);
      check("UI-01回帰確認: 名前変更モーダルの初期焦点は既存どおり入力欄のまま(既存のinput.focus()を上書きしない)", initialFocus === "profile-rename-input");

      let escaped = false;
      for (let i = 0; i < 15; i++) {
        await page.keyboard.press("Tab");
        const st = await activeElementInfo(page);
        if (!st.insideOpenModal) { escaped = true; break; }
      }
      check("UI-01必須: 名前変更モーダルもTabで背後へ焦点が抜けない", !escaped);

      await page.fill("#profile-rename-input", "変更後の名前");
      await page.click("#profile-rename-save");
      await page.waitForTimeout(100);
      const afterSave = await page.evaluate(() => ({
        modalHidden: document.getElementById("profile-rename-modal").classList.contains("hidden"),
        name: ProfileModule.getActiveProfile().name,
      }));
      check("UI-01回帰確認: 名前変更の保存は従来どおり機能する", afterSave.modalHidden === true && afterSave.name === "変更後の名前");

      check("console/pageerrorが一切発生していない(シナリオ4)", errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ4b(UI-01追加修正): 名前変更モーダルをキャンセルした際、
    //   MutationObserverのコールバックが非同期(マイクロタスク)で実行
    //   されるため、既存コードが同期的にinput.focus()した後の
    //   document.activeElementを「開く前の焦点」として誤って記録して
    //   しまい、キャンセル後にフォーカスがBODYへ抜けていた不具合の修正
    //   確認。320/390/820/1280pxおよび844x390(横向き相当)で検証する
    // ======================================================
    {
      const viewports = [
        { w: 320, h: 844 },
        { w: 390, h: 844 },
        { w: 820, h: 1180 },
        { w: 1280, h: 900 },
        { w: 844, h: 390 },
      ];
      for (const vp of viewports) {
        const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
        const errors = [];
        await attachWatchers(page, errors);
        await page.goto(base);
        await createProfile(page, "検証U4b", "jp");
        await page.click("#btn-profile-open");
        await page.waitForSelector("#screen-profile-myprofile.active");
        await page.click("#btn-myprofile-switch");
        await page.waitForSelector("#screen-profile-select.active");
        await page.click("#btn-profile-manage-open");
        await page.waitForSelector("#screen-profile-manage.active");
        await page.click("#btn-profile-rename");
        await page.waitForSelector("#profile-rename-modal:not(.hidden)");
        await page.waitForTimeout(100);
        await page.click("#profile-rename-cancel");
        await page.waitForTimeout(150);
        const afterCancel = await page.evaluate(() => ({
          modalHidden: document.getElementById("profile-rename-modal").classList.contains("hidden"),
          focusId: document.activeElement ? document.activeElement.id : null,
        }));
        check(`UI-01追加修正: ${vp.w}x${vp.h}でキャンセル後、モーダルは正常に閉じる`, afterCancel.modalHidden === true);
        check(`UI-01追加修正: ${vp.w}x${vp.h}でキャンセル後、フォーカスはBODYではなく開く前のトリガーボタン(#btn-profile-rename)へ復元される`, afterCancel.focusId === "btn-profile-rename");
        check(`console/pageerrorが一切発生していない(シナリオ4b-${vp.w}x${vp.h})`, errors.length === 0);
        await page.close();
      }
    }

    // ======================================================
    // シナリオ5(UI-01必須): トロフィー詳細モーダル。既存のrole/aria-modal
    //   指定(.modal-box側)を壊さず、Tab閉じ込め・閉じるボタンでの復元も
    //   機能すること
    // ======================================================
    {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      const errors = [];
      await attachWatchers(page, errors);
      await page.goto(base);
      await createProfile(page, "検証U5", "jp");
      await page.click("#btn-trophy-list");
      await page.waitForSelector("#screen-trophy-list.active");
      await page.click("#trophy-grid .trophy-card");
      await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
      await page.waitForTimeout(100);

      const attrs = await page.evaluate(() => {
        const modal = document.getElementById("trophy-detail-modal");
        return { role: modal.getAttribute("role"), ariaModal: modal.getAttribute("aria-modal") };
      });
      check("UI-01必須: トロフィー詳細モーダルにrole=dialog/aria-modal=trueが設定される", attrs.role === "dialog" && attrs.ariaModal === "true");

      let escaped = false;
      for (let i = 0; i < 15; i++) {
        await page.keyboard.press("Tab");
        const st = await activeElementInfo(page);
        if (!st.insideOpenModal) { escaped = true; break; }
      }
      check("UI-01必須: トロフィー詳細モーダルもTabで背後へ焦点が抜けない", !escaped);

      await page.click("#trophy-detail-close");
      await page.waitForTimeout(100);
      const afterClose = await page.evaluate(() => document.getElementById("trophy-detail-modal").classList.contains("hidden"));
      check("UI-01回帰確認: 詳細モーダルは従来どおり閉じるボタンで閉じる", afterClose === true);

      check("console/pageerrorが一切発生していない(シナリオ5)", errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ6(UI-02推奨・追加修正): お気に入りトロフィー画面の見出しが
    //   320〜500pxの全幅(1px刻み、機械検証)で省略されないこと。
    //   当初のメディアクエリ上限(430px)では431〜447pxで省略が再発して
    //   いたことが判明したため、上限を460pxへ広げて修正した。
    //   既存の820・1280pxでの表示も維持されていることを確認する
    // ======================================================
    {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      const errors = [];
      await attachWatchers(page, errors);
      await page.goto(base);
      await createProfile(page, "検証U6", "jp");
      await page.click("#btn-profile-open");
      await page.waitForSelector("#screen-profile-myprofile.active");
      await page.click(".myprofile-favorite-slot");
      await page.waitForSelector("#screen-favorite-select.active");

      const sweep = [];
      for (let w = 320; w <= 500; w += 1) {
        await page.setViewportSize({ width: w, height: 844 });
        const info = await page.evaluate(() => {
          const title = document.querySelector("#screen-favorite-select .profile-screen-title");
          const docOverflow = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
          const back = document.querySelector("#screen-favorite-select .profile-screen-back");
          const backRect = back.getBoundingClientRect();
          const titleRect = title.getBoundingClientRect();
          return {
            text: title.textContent.trim(),
            truncated: title.scrollWidth > title.clientWidth + 1,
            docOverflow,
            overlap: backRect.right > titleRect.left + 1,
          };
        });
        sweep.push({ w, ...info });
      }
      const truncatedAt = sweep.filter((r) => r.truncated).map((r) => r.w);
      const overlapAt = sweep.filter((r) => r.overlap).map((r) => r.w);
      const overflowAt = sweep.filter((r) => r.docOverflow).map((r) => r.w);
      const wrongTextAt = sweep.filter((r) => r.text !== "お気に入りトロフィー").map((r) => r.w);
      check(`UI-02必須条件: 320〜500pxの全181幅で見出し省略が発生しない(機械検証。発生幅: ${truncatedAt.join(",") || "なし"})`, truncatedAt.length === 0);
      check(`UI-02必須条件: 320〜500pxの全181幅で戻るボタンと見出しが重ならない(発生幅: ${overlapAt.join(",") || "なし"})`, overlapAt.length === 0);
      check(`UI-02必須条件: 320〜500pxの全181幅で文書全体の横溢れが発生しない(発生幅: ${overflowAt.join(",") || "なし"})`, overflowAt.length === 0);
      check(`UI-02必須条件: 320〜500pxの全181幅で見出し文言が変化しない(異常幅: ${wrongTextAt.join(",") || "なし"})`, wrongTextAt.length === 0);

      for (const w of [820, 1280]) {
        await page.setViewportSize({ width: w, height: 844 });
        const info = await page.evaluate(() => {
          const title = document.querySelector("#screen-favorite-select .profile-screen-title");
          return { text: title.textContent.trim(), truncated: title.scrollWidth > title.clientWidth + 1 };
        });
        check(`UI-02回帰確認: ${w}px幅でも見出しは全文表示されたまま(省略されない)`, !info.truncated && info.text === "お気に入りトロフィー");
      }

      check("console/pageerrorが一切発生していない(シナリオ6)", errors.length === 0);
      await page.close();
    }

    // ======================================================
    // シナリオ7(UI-02回帰確認): 他のプロフィール画面(プロフィール選択・
    //   プロフィール管理・称号選択)の見出し表示が、390pxで変化していない
    //   (.favorite-select-screen限定のCSSのため影響しないはず)
    // ======================================================
    {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      const errors = [];
      await attachWatchers(page, errors);
      await page.goto(base);
      await createProfile(page, "検証U7", "jp");

      await page.click("#btn-profile-open");
      await page.waitForSelector("#screen-profile-myprofile.active");
      const myProfileBack = await page.evaluate(() => {
        const label = document.querySelector("#screen-profile-myprofile .profile-screen-back-label");
        return label ? getComputedStyle(label).display : null;
      });
      check("UI-02回帰確認: マイプロフィール画面の戻るボタンラベル表示は変化していない(390pxでは表示されたまま)", myProfileBack !== "none");

      await page.click("#btn-myprofile-switch");
      await page.waitForSelector("#screen-profile-select.active");
      const selectTitleInfo = await page.evaluate(() => {
        const title = document.querySelector("#screen-profile-select .profile-screen-title");
        return { text: title.textContent.trim(), truncated: title.scrollWidth > title.clientWidth + 1 };
      });
      check("UI-02回帰確認: プロフィール選択画面の見出し表示(390px)は維持されている", selectTitleInfo.text === "プロフィール選択" && !selectTitleInfo.truncated);

      await page.click("#btn-profile-manage-open");
      await page.waitForSelector("#screen-profile-manage.active");
      const manageTitleInfo = await page.evaluate(() => {
        const title = document.querySelector("#screen-profile-manage .profile-screen-title");
        return { text: title.textContent.trim(), truncated: title.scrollWidth > title.clientWidth + 1 };
      });
      check("UI-02回帰確認: プロフィール管理画面の見出し表示(390px)は維持されている", manageTitleInfo.text === "プロフィール管理" && !manageTitleInfo.truncated);

      check("console/pageerrorが一切発生していない(シナリオ7)", errors.length === 0);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\nTotal: ${pass + fail} Pass: ${pass} Fail: ${fail}`);
  process.exit(fail > 0 ? 1 : 0);
})();
