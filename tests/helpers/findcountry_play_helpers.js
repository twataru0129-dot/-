// ==========================================================
// 「世界の国どこかな？」を最後まで遊ぶテストの、操作と待ち方の共通処理
// (Stage 4B-5)。
//
// 回答・「次の問題へ」・獲得演出の「続ける」は、どれも画面の切り替えまでを
// 同期処理で終える(js/findcountry.js・js/app.js)。そのため「何ミリ秒待つ」
// ではなく、画面が実際に切り替わったことを確かめて先へ進む。切り替わらない
// 場合は例外になり、途中の状態のまま合格にはならない。
// 本番のコードは変更しない。
//
// 地球儀の描画中は、ページへの問い合わせ1回ごとに1枚分(約0.2秒)の描画を待つ。
// 問い合わせを細かく分けると、その回数だけ延びるため、操作と結果の確認は
// できるだけ1回のevaluateにまとめる。
// ==========================================================

const { installGlobeHook } = require("./globe_wait_helpers.js");

const STEP_TIMEOUT_MS = 15000;

// conditionを満たすまで待ち、後回しにされた処理(setTimeout(0))が終わってから、
// 表示中の画面のidを返す。満たさないまま時間切れになれば例外にする
async function waitForState(page, condition, { arg = null, timeoutMs = STEP_TIMEOUT_MS } = {}) {
  const state = await page.evaluate(async ({ source, arg, timeoutMs }) => {
    const condition = new Function(`return (${source})`)();
    const tick = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const start = performance.now();
    while (!condition(arg)) {
      if (performance.now() - start > timeoutMs) return { error: `${timeoutMs}ms以内に状態が変わらない: ${source}` };
      await tick(10);
    }
    await tick(0);
    await tick(0);
    return { active: document.querySelector(".screen.active").id };
  }, { source: condition.toString(), arg, timeoutMs });
  if (state.error) throw new Error(state.error);
  return state.active;
}

const activeScreenId = (page) => waitForState(page, () => true);

// 出題が始まるまで待つ。制限時間は地球儀のcanvasができてから動き始める
const waitForQuestion = (page) => waitForState(page, () => {
  const map = document.getElementById("screen-map").classList;
  return map.contains("active") && map.contains("findcountry-mode")
    && !!document.querySelector("#map-globe-container canvas")
    && document.getElementById("findcountry-quiz-next").classList.contains("hidden");
});

async function selectCount(page, questionCount) {
  await page.waitForSelector("#screen-findcountry-count.active");
  const cards = await page.$$("#findcountry-count-options .count-card");
  await cards[[5, 10, 20, 30].indexOf(questionCount)].click();
  await waitForQuestion(page);
}

// コースを始め、地球儀の小国のピンがすべて表示されるまで待つ。利用者が回答を
// 始められるのは、地球儀が表示された後になる。ピンの準備に失敗した場合は、
// ここで例外になる(js/map.jsのbootstrapPinClassesは、国の面の部品をピンの
// 部品と取り違えることがまれにあり、その後はピンが1つも表示されない)。
// difficultyIndex: 0=初級 1=中級 2=上級 3=PRO(DIFFICULTIES配列の順序どおり)
async function startCourse(page, base, difficultyIndex, questionCount) {
  await installGlobeHook(page);
  await page.goto(base, { waitUntil: "load" });
  await page.click("#btn-mode-findcountry");
  await page.waitForSelector("#screen-findcountry-difficulty.active");
  const cards = await page.$$("#findcountry-difficulty-options .difficulty-card");
  await cards[difficultyIndex].click();
  await selectCount(page, questionCount);
  await waitForState(page, () => {
    const pins = window.__testGlobeInstance ? window.__testGlobeInstance.objectsData() : [];
    return pins.length > 0 && pins.every((pin) => pin.pinGroup && pin.pinGroup.parent);
  });
}

// 結果画面の「もう一度」で、同じコースを始める。ページを開き直さないため、
// 地球儀の初期化(1回に数秒)がかからない
async function retryCourse(page) {
  await page.click("#btn-findcountry-result-retry");
  await waitForQuestion(page);
}

// 回答(answer)と、「次の問題へ」/「結果を見る」を押す操作(next)を、1回の
// 問い合わせで行う。後回しにされた処理まで終わった後の画面のidを返す。
// - answer: "correct" | "wrong" | null
// - next: trueなら、ボタンが画面の中に見えていて、押せる状態で、ほかの要素に
//   隠れていないことを確かめてから押し、次の問題か別の画面に変わるまで待つ。
//   満たさない場合や、変わらない場合は例外にする
async function step(page, { answer = null, next = false }) {
  const result = await page.evaluate(async ({ answer, next, timeoutMs }) => {
    const tick = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const active = () => document.querySelector(".screen.active").id;
    if (answer) {
      const correctId = FindCountryModule.getCurrentCountryId();
      FindCountryModule.simulateTapForTest(answer === "correct" ? correctId : correctId === "jp" ? "fr" : "jp");
      await tick(0);
      await tick(0);
      // 獲得演出などが地図を覆っていれば、先に進まず呼び出し元に任せる
      if (!next || active() !== "screen-map") return { active: active(), isAdvanced: false };
    }
    const button = document.getElementById("findcountry-quiz-next");
    const box = button.getBoundingClientRect();
    if (!box.width || !box.height || getComputedStyle(button).visibility !== "visible") return { error: "見えていない" };
    if (button.disabled) return { error: "押せない状態" };
    const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (!top || !button.contains(top)) return { error: `ほかの要素に隠れているか、画面の外にある(${top ? top.id || top.className : "なし"})` };
    button.click();
    const start = performance.now();
    while (active() === "screen-map" && !button.classList.contains("hidden")) {
      if (performance.now() - start > timeoutMs) return { error: "押しても次へ進まない" };
      await tick(10);
    }
    await tick(0);
    await tick(0);
    return { active: active(), isAdvanced: true };
  }, { answer, next, timeoutMs: STEP_TIMEOUT_MS });
  if (result.error) throw new Error(`「次の問題へ」を押せない: ${result.error}`);
  return result;
}

const tapCorrect = async (page) => (await step(page, { answer: "correct" })).active;
const tapWrong = async (page) => (await step(page, { answer: "wrong" })).active;

// 「次の問題へ」/「結果を見る」を押し、変わった後の画面のidを返す。本物のマウス
// 操作は、移動・押す・離すのそれぞれで描画を待つため、1回に約0.8秒かかる。
// ページごとの1回目だけを本物のクリックにし、2回目からはstepで押す
const clickedPages = new WeakSet();
async function clickNext(page) {
  if (clickedPages.has(page)) return (await step(page, { next: true })).active;
  await page.click("#findcountry-quiz-next");
  clickedPages.add(page);
  return waitForState(page, () => !document.getElementById("screen-map").classList.contains("active")
    || document.getElementById("findcountry-quiz-next").classList.contains("hidden"));
}

// 正解して次へ進む。途中で獲得演出が出たときは閉じてから進む
async function answerCorrectAndNext(page) {
  const isFirst = !clickedPages.has(page);
  const { active, isAdvanced } = await step(page, { answer: "correct", next: !isFirst });
  if (isAdvanced) return active;
  await drainTrophyAwardScreens(page, active);
  return clickNext(page);
}

// 誤答の後に「もう一度さがす」を押し、同じ問題に答えられる状態へ戻す
async function clickRetry(page) {
  await page.waitForSelector("#findcountry-quiz-retry:not(.hidden)", { timeout: 5000 });
  await page.click("#findcountry-quiz-retry");
  await waitForState(page, () => document.getElementById("findcountry-quiz-retry").classList.contains("hidden"));
}

// 獲得演出画面が出ていれば、無くなるまで閉じる。activeには、直前の操作が返した
// 画面のidを渡せる(省略時は問い合わせる)。閉じた後の画面のidを返す
async function drainTrophyAwardScreens(page, active) {
  let current = active || await activeScreenId(page);
  for (let i = 0; i < 30 && current === "screen-trophy-award"; i++) {
    await page.click("#btn-trophy-award-continue");
    current = await activeScreenId(page);
  }
  return current;
}

async function proceedPastNameEntryIfShown(page, active) {
  const current = active || await activeScreenId(page);
  if (current !== "screen-findcountry-rankin") return current;
  await page.click("#findcountry-rankin-continue");
  return waitForState(page, () => !document.getElementById("screen-findcountry-rankin").classList.contains("active"));
}

// 「終了する」から確認画面の「はい」を押し、プレイを中断する
async function abandonCourse(page) {
  await page.click("#findcountry-quiz-back");
  await page.click("#confirm-modal-yes", { timeout: 5000 });
  return waitForState(page, () => !document.getElementById("screen-map").classList.contains("active"));
}

module.exports = {
  waitForState, startCourse, selectCount, retryCourse, tapCorrect, tapWrong, clickRetry,
  clickNext, answerCorrectAndNext, drainTrophyAwardScreens, proceedPastNameEntryIfShown, abandonCourse,
};
