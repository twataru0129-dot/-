// ==========================================================
// 地球儀(js/map.js)を使うテストの、待ち方と操作の共通処理(Stage 4B-4)。
//
// テスト環境では地球儀をCPUだけで描画するため、1枚の描画に100ミリ秒以上
// かかる。「何秒待つ」では、速い環境では待ちすぎ、負荷が高いと足りない。
// ここでは、準備の完了や、カメラが実際に止まったことを確かめて先へ進む。
// 本番のコードは変更せず、地球儀のインスタンスを参照するだけにする。
// ==========================================================

// 本番のコードが作る地球儀を、window.__testGlobeInstanceから参照できるようにする。
// ページを開く前に呼ぶ
async function installGlobeHook(page) {
  await page.addInitScript(() => {
    let realCtor = null;
    Object.defineProperty(window, "Globe", {
      configurable: true,
      get() {
        if (!realCtor) return undefined;
        const wrapped = function (...args) {
          const instance = new realCtor(...args);
          window.__testGlobeInstance = instance;
          return instance;
        };
        wrapped.prototype = realCtor.prototype;
        return wrapped;
      },
      set(v) { realCtor = v; },
    });
  });
}

// 地球儀が使えるようになるまで待つ。自動回転は、js/map.jsのonGlobeReadyの
// 中で始まるため、準備が終わった合図になる
async function waitForGlobeReady(page) {
  await page.waitForSelector("#map-globe-container canvas", { timeout: 15000 });
  await page.waitForFunction(() => {
    const globe = window.__testGlobeInstance;
    return !!globe && globe.controls().autoRotate === true;
  }, null, { timeout: 15000 });
}

// カメラの動きが、連続する描画の間で3回続けてtolerance以下になるまで待つ
// (単位は地球儀の半径を100とした長さ。0なら完全に静止)。時間ではなく描画の
// 回数で数えるため、負荷が高くても、動いている途中を静止と取り違えない。
// 止まらなければ、途中の状態で判定を続けず、例外で失敗にする
async function waitForCameraStill(page, { tolerance = 0.02, timeoutMs = 15000 } = {}) {
  const error = await page.evaluate(({ tolerance, timeoutMs }) => new Promise((resolve) => {
    const start = performance.now();
    let previous = null;
    let still = 0;
    const tick = () => {
      const { x, y, z } = window.__testGlobeInstance.camera().position;
      const moved = previous ? Math.hypot(x - previous[0], y - previous[1], z - previous[2]) : Infinity;
      previous = [x, y, z];
      still = moved <= tolerance ? still + 1 : 0;
      if (still >= 3) resolve(null);
      else if (performance.now() - start > timeoutMs) resolve(`${timeoutMs}ms以内にカメラが止まらない(最後の移動量: ${moved})`);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), { tolerance, timeoutMs });
  if (error) throw new Error(`waitForCameraStill: ${error}`);
}

// 情報カードの開閉の動きが終わり、その位置で地球儀がもう一度描画されるまで待つ
async function waitForInfoCard(page, open) {
  await page.waitForFunction((open) => document.getElementById("map-info-card").classList.contains("open") === open, open, { timeout: 5000 });
  await page.evaluate(async () => {
    await Promise.all(document.getElementById("map-info-card").getAnimations().map((a) => a.finished.catch(() => {})));
    for (let i = 0; i < 2; i += 1) await new Promise((r) => requestAnimationFrame(r));
  });
}

// 検索から国を選び、カメラの移動と情報カードの表示が終わるまで待つ
async function selectCountryBySearch(page, name) {
  await page.fill("#map-search-input", name);
  await page.click("#map-search-results li, #map-search-results button");
  await page.waitForFunction((name) => document.getElementById("map-card-name").textContent.trim() === name, name, { timeout: 5000 });
  await waitForInfoCard(page, true);
  await waitForCameraStill(page, { tolerance: 0 });
}

// 地球儀をドラッグする。回転量は移動の合計で決まり、刻みの数では変わらない
// (100回・20回・10回で、止まった後の向きが一致することを確認済み)。
// 1回動かすたびに描画を待つため、刻みを増やすと時間だけが延びる。
// yOffsetは、情報カードに重ならない高さで始めるためのもの
async function dragGlobe(page, dx, dy, { steps = 10, yOffset = 0, onReleased } = {}) {
  const box = await page.locator("#map-globe-container canvas").boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2 + yOffset;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + dx, cy + dy, { steps });
  await page.mouse.up();
  if (onReleased) await onReleased();
  await waitForCameraStill(page);
}

module.exports = { installGlobeHook, waitForGlobeReady, waitForCameraStill, waitForInfoCard, selectCountryBySearch, dragGlobe };
