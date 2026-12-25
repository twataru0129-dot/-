// ==========================================================
// 販売前総合品質点検 第6段階(謎解き・世界七不思議)専用テスト。
//
// PUZZLE-01(必須): js/app.jsの謎解き挑戦開始(通常カード・世界7不思議
//   カード・トロフィー詳細モーダルの複製ボタン・?puzzleDev=1の開発用入口)
//   は、別タブでのプロフィール切替・削除によってこのタブがstaleになった
//   後も、新しい挑戦の開始(PuzzleModule.open())を無条件に許可していた。
//   js/puzzle.jsのopen()自身にStorage.isActiveProfileStale()チェックを
//   追加し、既存のjs/findcountry.js(startQuiz)と同じ理由・同じ文言で
//   新規開始を中止するようにした。
//
// PUZZLE-02(必須): PuzzleModule.open()は、世界7不思議のロック中/別タブで
//   のプロフィール切替による拒否時にfalseを返すよう変更したが、従来の
//   呼び出し側はこの戻り値を見ずにshowScreen()を無条件に実行していたため、
//   拒否されたにもかかわらず直前の挑戦(別の問題文・選択状態)が残った
//   ままscreen-puzzle-flag-selectへ遷移してしまう不具合があった。全ての
//   呼び出し側で戻り値を確認し、trueの場合のみ画面遷移するよう修正した。
//
// PUZZLE-03(推奨): js/puzzle.jsのrenderAnswerBar()(回答チップ)は、
//   南極大陸・北キプロス・ソマリランド・シアチェン氷河の4件
//   (isFlagImage===false)についても一律で alt="◯◯の国旗" としていた。
//   既存のbuildFlagCard()・js/encyclopedia.js等と同じ分岐で「◯◯の
//   アイコン」に統一した。
//
// 実行方法: node tests/playwright_puzzle_stage6_fix.test.js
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

async function attachWatchers(page, errors, dialogs) {
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("dialog", (d) => { dialogs.push(d.message()); d.accept().catch(() => {}); });
}

async function createProfile(page, name, flagId) {
  await page.waitForSelector("#screen-profile-create.active");
  await page.fill("#profile-create-name-input", name);
  await page.click(`.profile-flag-grid-item[data-id="${flagId}"]`);
  await page.click("#profile-create-submit");
  await waitTop(page);
}

// 一覧カードの挑戦ボタンは、一覧が隠れていても(別画面表示中でも)
// JSのclick()自体は発火できる。実際のクリック操作に近い形で、既存テスト
// (playwright_puzzle_back_navigation.test.js等)と同じ経路を使う
async function clickChallengeButton(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    el.click();
    return true;
  }, selector);
}

async function unlockAllSevenWonders(page) {
  return page.evaluate(() => {
    const defs = TrophyModule.getAllDefinitions().filter((d) => d.category === "puzzle" && d.puzzleQuestionId);
    defs.forEach((d) => TrophyModule.evaluatePuzzleAnswer({ questionId: d.puzzleQuestionId, correct: true }));
    return TrophyModule.isSevenWondersUnlocked();
  });
}

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch();

  try {
    // ======================================================
    // シナリオ1(PUZZLE-01必須): 通常謎解きカードからの挑戦開始が、
    //   別タブでのプロフィール切替後(stale)は中止されること。
    //   対照として、非staleな状態では従来どおり開始できることも確認する
    // ======================================================
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const errors = [];
      const dialogsA = [];
      const dialogsB = [];
      const a = await context.newPage();
      const b = await context.newPage();
      await attachWatchers(a, errors, dialogsA);
      await attachWatchers(b, errors, dialogsB);

      await a.goto(base);
      await createProfile(a, "検証P1", "jp");
      await a.click("#btn-trophy-list");
      await a.waitForSelector("#screen-trophy-list.active");
      const def01 = await a.evaluate(() => TrophyModule.getAllDefinitions().find((d) => d.category === "puzzle" && d.puzzleQuestionId).id);

      // 対照: staleになる前は、通常カードから正常に挑戦開始できる
      const openedBefore = await clickChallengeButton(a, `#trophy-grid [data-trophy-id="${def01}"] .btn-puzzle-challenge`);
      check("対照: 非stale時は通常カードのクリックが届く", openedBefore === true);
      await a.waitForSelector("#screen-puzzle-flag-select.active", { timeout: 3000 });
      // 一覧へ戻しておく(次の検証のため)
      await a.click("#btn-puzzle-back");
      await a.waitForSelector("#screen-trophy-list.active");

      await b.goto(base);
      await waitTop(b);
      const createResult = await b.evaluate(() => ProfileModule.createProfile({ name: "検証P2", flagId: "fr" }));
      check("セットアップ: 検証P2(p2)の作成に成功する", createResult.ok === true);
      await b.reload();
      await waitTop(b);
      const staleState = await a.evaluate(() => Storage.isActiveProfileStale());
      check("PUZZLE-01前提: 他タブでの切替後、Aはstaleと検知される", staleState === true);

      const def02 = await a.evaluate((excludeId) => TrophyModule.getAllDefinitions().find((d) => d.category === "puzzle" && d.puzzleQuestionId && d.id !== excludeId).id, def01);
      dialogsA.length = 0;
      await clickChallengeButton(a, `#trophy-grid [data-trophy-id="${def02}"] .btn-puzzle-challenge`);
      await a.waitForTimeout(200);
      check("PUZZLE-01必須: staleタブでの通常カード挑戦開始時にアラートが表示される", dialogsA.some((m) => m.includes("再読み込み")));
      check("PUZZLE-01必須: staleタブでの通常カード挑戦開始は画面遷移しない(一覧のまま)", await a.evaluate(() => document.getElementById("screen-trophy-list").classList.contains("active")));
      check("PUZZLE-01必須: staleタブでの通常カード挑戦開始後もscreen-puzzle-flag-selectへは遷移していない", !(await a.evaluate(() => document.getElementById("screen-puzzle-flag-select").classList.contains("active"))));

      check("console/pageerrorが一切発生していない(シナリオ1)", errors.length === 0);
      await context.close();
    }

    // ======================================================
    // シナリオ2(PUZZLE-01必須・PUZZLE-02必須): 世界7不思議カードからの
    //   挑戦開始が、別タブでのプロフィール切替後(stale)は中止されること。
    //   さらに、同一プロフィール内で別タブが問題を不正解にして7日間ロック
    //   した場合も、古い問題文・選択状態を残したまま画面遷移しないこと
    //   (一覧カード自体も最新状態に再描画されること)を確認する
    // ======================================================
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const errors = [];
      const dialogsA = [];
      const a = await context.newPage();
      const b = await context.newPage();
      await attachWatchers(a, errors, dialogsA);
      await attachWatchers(b, errors, []);

      await a.goto(base);
      await createProfile(a, "検証Q1", "jp");
      const unlocked = await unlockAllSevenWonders(a);
      check("セットアップ: 通常126問正解で世界7不思議が解放される", unlocked === true);
      await a.reload();
      await waitTop(a);
      await a.click("#btn-trophy-list");
      await a.waitForSelector("#screen-trophy-list.active");

      const wonder386Earned = await a.evaluate(() => TrophyModule.isEarned("trophy_386"));
      check("前提: trophy_386は未獲得のまま(挑戦可能)", wonder386Earned === false);

      // --- PUZZLE-02: 別の世界7不思議の問題(trophy_387。通常126問は
      //     既にすべて正解済みのため使えない)へ一旦挑戦して選択状態を
      //     残したまま一覧画面に戻り(PuzzleModule内部の状態はリセット
      //     されずそのまま保持される)、その後、別タブでtrophy_386を
      //     7日間ロックしてから、一覧に残ったまま(再描画前)の
      //     trophy_386の「挑戦する」ボタンを押しても、古いtrophy_387の
      //     問題文・選択状態を表示したままscreen-puzzle-flag-selectへ
      //     遷移してしまわないこと(=一覧画面に留まること)を確認する ---
      const wonderQuestionId = await a.evaluate(() => TrophyModule.getAllDefinitions().find((d) => d.id === "trophy_386").puzzleQuestionId);
      await clickChallengeButton(a, `#trophy-grid [data-trophy-id="trophy_387"] .btn-sevenwonder-challenge`);
      await a.waitForSelector("#screen-puzzle-flag-select.active");
      const beforeQuestionText = await a.evaluate(() => document.getElementById("puzzle-question-text").textContent.trim());
      // 2件選択した状態(=残骸として残ってはいけない選択状態)を作る
      // (PUZZLE_FLAG_POOLはjs/puzzle.js内部のモジュール変数で外からは
      // 参照できないため、実際に描画されたカードから取得する)
      const somePool = await a.evaluate(() => Array.from(document.querySelectorAll(".puzzle-flag-card")).slice(0, 2).map((el) => el.dataset.id));
      for (const id of somePool) await a.click(`.puzzle-flag-card[data-id="${id}"]`);
      const beforeCount = await a.evaluate(() => document.getElementById("puzzle-answer-count").textContent.trim());
      check("セットアップ: 2件選択済みの状態を作る", beforeCount === "2 / 10");

      // trophy_387の画面を開いたまま一覧へ戻る(PuzzleModule内部の
      // currentQuestionId・選択状態はリセットされず保持されたまま、
      // 表示上は一覧画面に戻る。「戻る」ボタン自体の検証が目的ではない
      // ため、既存のshowScreen()を直接呼ぶ。この時点でtrophy_386の
      // カードは、一覧を最初に開いた時点の「挑戦可能」のまま再描画されていない)
      await a.evaluate(() => showScreen("screen-trophy-list"));
      await a.waitForSelector("#screen-trophy-list.active");

      // 別タブ(同一プロフィール、staleではない)でtrophy_386を不正解として
      // 7日間ロックする
      await b.goto(base);
      await waitTop(b);
      await b.evaluate((qid) => Storage.recordSevenWonderFailure(qid, Date.now()), wonderQuestionId);
      const stateAfterLock = await b.evaluate((qid) => TrophyModule.getSevenWonderState(qid), wonderQuestionId);
      check("セットアップ: 別タブでの不正解記録によりcooldownになる", stateAfterLock === "cooldown");

      // Aで、まだ「挑戦可能」として描画されたままの(再描画していない)
      // trophy_386のボタンを押す。open()はこの時点のライブな状態を
      // 読み直してfalseを返すはずで、showScreen()は呼ばれてはいけない
      const clicked = await clickChallengeButton(a, `#trophy-grid [data-trophy-id="trophy_386"] .btn-sevenwonder-challenge`);
      check("セットアップ: trophy_386の挑戦ボタンをクリックできた(押した時点ではまだ描画上は有効)", clicked === true);
      await a.waitForTimeout(200);
      check(
        "PUZZLE-02必須: ロック直後の挑戦は画面遷移せず、一覧画面に留まる(=古いtrophy_387の問題文・選択状態をscreen-puzzle-flag-selectへ表示してしまわない)",
        await a.evaluate(() => document.getElementById("screen-trophy-list").classList.contains("active") && !document.getElementById("screen-puzzle-flag-select").classList.contains("active"))
      );
      // 万一遷移してしまっていた場合に備え、PuzzleModule内部に残る
      // trophy_387の残骸(問題文・選択数)自体も変化していないことを確認する
      const afterQuestionText = await a.evaluate(() => document.getElementById("puzzle-question-text").textContent.trim());
      const afterCount = await a.evaluate(() => document.getElementById("puzzle-answer-count").textContent.trim());
      check("PUZZLE-02必須: 拒否によって古いtrophy_387の問題文自体も書き換わっていない", afterQuestionText === beforeQuestionText);
      check("PUZZLE-02必須: 拒否によって古いtrophy_387の選択状態自体も書き換わっていない(2件のまま)", afterCount === "2 / 10");

      // 拒否時に一覧(#trophy-grid)自体が最新状態に再描画され、
      // trophy_386がcooldown表示になっていること
      const card386Html = await a.evaluate(() => {
        const card = document.querySelector('.trophy-card[data-trophy-id="trophy_386"]');
        return card ? card.className : "";
      });
      check("PUZZLE-02必須: 拒否後、一覧カードがcooldown状態に再描画されている", card386Html.includes("trophy-card-sevenwonder-cooldown"));
      const challengeBtnGone = await a.evaluate(() => !document.querySelector('.trophy-card[data-trophy-id="trophy_386"] .btn-sevenwonder-challenge'));
      check("PUZZLE-02必須: 再描画後は「この謎に挑む」ボタン自体が消えている(クールダウン中のため)", challengeBtnGone === true);

      // --- PUZZLE-01: このAタブが、別タブでのプロフィール切替によって
      //     stale化した後も、同じ世界7不思議カードからの挑戦開始を拒否する ---
      await b.evaluate(() => ProfileModule.createProfile({ name: "検証Q2", flagId: "br" }));
      await b.reload();
      await waitTop(b);
      const staleNow = await a.evaluate(() => Storage.isActiveProfileStale());
      check("PUZZLE-01前提(シナリオ2): 他タブでのプロフィール作成後、Aはstaleと検知される", staleNow === true);
      dialogsA.length = 0;
      await clickChallengeButton(a, `#trophy-grid [data-trophy-id="trophy_387"] .btn-sevenwonder-challenge`);
      await a.waitForTimeout(200);
      check("PUZZLE-01必須: staleタブでの世界7不思議カード挑戦開始時にアラートが表示される", dialogsA.some((m) => m.includes("再読み込み")));
      check("PUZZLE-01必須: staleタブでの世界7不思議カード挑戦開始は画面遷移しない(一覧のまま)", await a.evaluate(() => document.getElementById("screen-trophy-list").classList.contains("active")));

      check("console/pageerrorが一切発生していない(シナリオ2)", errors.length === 0);
      await context.close();
    }

    // ======================================================
    // シナリオ3(PUZZLE-01必須): トロフィー詳細モーダルの複製された
    //   「この謎に挑む」ボタンからの挑戦開始も、staleタブでは中止される
    //   こと(モーダルは閉じるが、画面はトロフィー一覧のまま)
    // ======================================================
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const errors = [];
      const dialogsA = [];
      const a = await context.newPage();
      const b = await context.newPage();
      await attachWatchers(a, errors, dialogsA);
      await attachWatchers(b, errors, []);

      await a.goto(base);
      await createProfile(a, "検証R1", "jp");
      await a.click("#btn-trophy-list");
      await a.waitForSelector("#screen-trophy-list.active");
      const def01 = await a.evaluate(() => TrophyModule.getAllDefinitions().find((d) => d.category === "puzzle" && d.puzzleQuestionId).id);
      await a.evaluate((id) => document.querySelector(`#trophy-grid [data-trophy-id="${id}"]`).click(), def01);
      await a.waitForSelector("#trophy-detail-modal:not(.hidden)");
      const hasModalChallengeBtn = await a.evaluate(() => !!document.querySelector("#trophy-detail-body .btn-puzzle-challenge"));
      check("セットアップ: 詳細モーダルに複製された挑戦ボタンがある", hasModalChallengeBtn === true);

      await b.goto(base);
      await waitTop(b);
      await b.evaluate(() => ProfileModule.createProfile({ name: "検証R2", flagId: "de" }));
      await b.reload();
      await waitTop(b);
      const staleState = await a.evaluate(() => Storage.isActiveProfileStale());
      check("PUZZLE-01前提(シナリオ3): 他タブでの切替後、Aはstaleと検知される", staleState === true);

      dialogsA.length = 0;
      await a.click("#trophy-detail-body .btn-puzzle-challenge");
      await a.waitForTimeout(200);
      check("PUZZLE-01必須: staleタブでの詳細モーダル挑戦開始時にアラートが表示される", dialogsA.some((m) => m.includes("再読み込み")));
      check("PUZZLE-01必須: staleタブでの詳細モーダル挑戦開始後、モーダルは閉じている", await a.evaluate(() => document.getElementById("trophy-detail-modal").classList.contains("hidden")));
      check("PUZZLE-01必須: staleタブでの詳細モーダル挑戦開始は画面遷移しない(一覧のまま)", await a.evaluate(() => document.getElementById("screen-trophy-list").classList.contains("active")));

      check("console/pageerrorが一切発生していない(シナリオ3)", errors.length === 0);
      await context.close();
    }

    // ======================================================
    // シナリオ4(PUZZLE-01必須): ?puzzleDev=1の開発用入口からの挑戦開始も
    //   staleタブでは中止されること
    // ======================================================
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const errors = [];
      const dialogsA = [];
      const a = await context.newPage();
      const b = await context.newPage();
      await attachWatchers(a, errors, dialogsA);
      await attachWatchers(b, errors, []);

      await a.goto(`${base}?puzzleDev=1`);
      await createProfile(a, "検証S1", "jp");
      await a.click("#btn-trophy-list");
      await a.waitForSelector("#btn-dev-puzzle-entry:not(.hidden)");
      await a.click("#btn-dev-puzzle-entry");
      await a.waitForSelector('.puzzle-dev-question-btn[data-question-id="puzzle-01"]');

      await b.goto(base);
      await waitTop(b);
      await b.evaluate(() => ProfileModule.createProfile({ name: "検証S2", flagId: "it" }));
      await b.reload();
      await waitTop(b);
      const staleState = await a.evaluate(() => Storage.isActiveProfileStale());
      check("PUZZLE-01前提(シナリオ4): 他タブでの切替後、Aはstaleと検知される", staleState === true);

      dialogsA.length = 0;
      await a.click('.puzzle-dev-question-btn[data-question-id="puzzle-01"]');
      await a.waitForTimeout(200);
      check("PUZZLE-01必須: staleタブでの開発用入口からの挑戦開始時にアラートが表示される", dialogsA.some((m) => m.includes("再読み込み")));
      check("PUZZLE-01必須: staleタブでの開発用入口からの挑戦開始は画面遷移しない(一覧のまま)", await a.evaluate(() => document.getElementById("screen-trophy-list").classList.contains("active")));
      check("PUZZLE-01必須: staleタブでの開発用入口からの挑戦開始後もscreen-puzzle-flag-selectへは遷移していない", !(await a.evaluate(() => document.getElementById("screen-puzzle-flag-select").classList.contains("active"))));

      check("console/pageerrorが一切発生していない(シナリオ4)", errors.length === 0);
      await context.close();
    }

    // ======================================================
    // シナリオ5(PUZZLE-03推奨): 国旗ではない4件(南極大陸・北キプロス・
    //   ソマリランド・シアチェン氷河)を選択した際、回答チップのalt文言が
    //   「◯◯のアイコン」になっており、通常の国(例: 日本)は従来どおり
    //   「◯◯の国旗」のままであること
    // ======================================================
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const errors = [];
      const a = await context.newPage();
      await attachWatchers(a, errors, []);
      await a.goto(`${base}?puzzleDev=1`);
      await createProfile(a, "検証T1", "jp");
      await a.click("#btn-trophy-list");
      await a.waitForSelector("#btn-dev-puzzle-entry:not(.hidden)");
      await a.click("#btn-dev-puzzle-entry");
      await a.click('.puzzle-dev-question-btn[data-question-id="puzzle-01"]');
      await a.waitForSelector("#screen-puzzle-flag-select.active");

      // PUZZLE_FLAG_POOLはjs/puzzle.js内部のモジュール変数で外からは
      // 参照できないため、構成元のCOUNTRIES/MAP_ONLY_REGIONS(いずれも
      // グローバル公開)から同じ4件の情報を直接取得する
      const nonFlagIds = ["antarctica", "cyn", "sol", "kas"];
      for (const id of nonFlagIds) {
        await a.fill("#puzzle-search-input", "");
        const info = await a.evaluate((targetId) => {
          const c = MAP_ONLY_REGIONS.find((x) => x.id === targetId);
          return { name: c.name, isFlagImage: c.isFlagImage };
        }, id);
        check(`前提確認: ${id}はisFlagImage===false`, info.isFlagImage === false);
        await a.fill("#puzzle-search-input", info.name);
        await a.waitForTimeout(80);
        await a.click(`.puzzle-flag-card[data-id="${id}"]`);
        const chipAlt = await a.evaluate((targetId) => {
          const chips = Array.from(document.querySelectorAll(".puzzle-answer-chip"));
          const chip = chips[chips.length - 1];
          const img = chip.querySelector("img");
          return img.getAttribute("alt");
        }, id);
        check(`PUZZLE-03推奨: ${id}(${info.name})の回答チップaltが「のアイコン」になっている`, chipAlt === `${info.name}のアイコン`);
      }
      await a.click("#puzzle-answer-clear");

      // 対照: 通常の国(日本)は従来どおり「の国旗」のまま
      await a.fill("#puzzle-search-input", "日本");
      await a.waitForTimeout(80);
      await a.click('.puzzle-flag-card[data-id="jp"]');
      const jpAlt = await a.evaluate(() => {
        const chips = Array.from(document.querySelectorAll(".puzzle-answer-chip"));
        return chips[chips.length - 1].querySelector("img").getAttribute("alt");
      });
      check("対照: 日本の回答チップaltは従来どおり「日本の国旗」のまま", jpAlt === "日本の国旗");

      check("console/pageerrorが一切発生していない(シナリオ5)", errors.length === 0);
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\nTotal: ${pass + fail} Pass: ${pass} Fail: ${fail}`);
  process.exit(fail > 0 ? 1 : 0);
})();
