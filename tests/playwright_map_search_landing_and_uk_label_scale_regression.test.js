// ==========================================================
// 世界地図モード限定: 検索着地位置の正確性(js/map.jsの
// drainResidualOrbitMomentum())と、英国4構成国ラベルの縮尺算出
// (projectLatLngToScreenForScale())の常設回帰テスト。
//
// 背景(販売前追加調査フォローアップ、PR #209参照):
// 1. 検索位置のずれ: 自動回転停止直後もOrbitControls(dampingFactor=0.1)
//    に残っていた慣性回転が、検索によるpointOfView()移動と重なり、
//    検索するたびに着地位置が数十px〜最大十数度単位でずれていた。
// 2. 英国構成国ラベルの巻き添え消失: スコットランド⇔イングランド間の
//    距離(wholeSpanPx、全体縮尺の判定用)の算出に画面外クリップ後の
//    座標を使っていたため、どちらか一方だけが画面外クリップでnullに
//    なると距離が0とみなされ、70px閾値に引っかかって他の実際に見えて
//    いる構成国のラベルまで巻き添えで非表示になっていた。
//
// このファイルは、前回のPR #209提出時に一回限りのスクリプトで検証した
// 内容を、常設の回帰テストとして固定したもの。検索着地は検索間の
// 相互一致だけでなく、自動回転を意図的に止めて残留慣性がほぼ無い状態で
// 取得した「正しい目標座標」とも一致することを検証する。英国ラベルは
// 境界の内側・外側(巻き添え発生条件)に加え、本当に縮尺が小さい場合・
// 全域が地球の裏側にある場合に正しく非表示のままであること(今回の
// 修正で壊れていないこと)も検証する。
//
// 既存の安全領域・アンカー許容範囲・3px基準(playwright_map_uk_constituents_ux_v2)・
// 70px閾値(js/map.js)は一切変更しない。このファイルはそれらの値を
// 読み取って検証するだけで、値そのものは変更しない。
//
// 実行方法: node tests/playwright_map_search_landing_and_uk_label_scale_regression.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".geojson": "application/json" };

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

// window.Globeへの代入をフックし、本番のjs/map.jsが内部で保持している
// globeInstanceそのものをwindow.__testGlobeInstanceとして取得できるように
// する。本番コードは一切変更しない(既存のplaywright_afghanistan_wakhan_gap_fix.test.js
// と同じ手法)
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

async function newPage(browser, consoleErrors, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 844 } });
  await installGlobeHook(page);
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

// 指定した値(getValuesが返す数値配列)を一定間隔で読み、連続して十分
// 小さい変化量に収まった時点で「収束した」とみなす。タイムアウトまでに
// 収束しなかった場合、非表示・欠落・古い座標のまま「収束済み」として
// 誤って扱わないよう、必ず例外を投げて明確な失敗とする
async function waitForStableValues(page, getValues, options) {
  const timeoutMs = (options && options.timeoutMs) || 6000;
  const intervalMs = (options && options.intervalMs) || 100;
  const stableChecks = (options && options.stableChecks) || 3;
  const epsilon = (options && options.epsilon) || 0.01;
  const label = (options && options.label) || "waitForStableValues";
  let prev = await page.evaluate(getValues);
  let stableCount = 0;
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    await page.waitForTimeout(intervalMs);
    const cur = await page.evaluate(getValues);
    const maxDelta = Math.max(...prev.map((v, i) => Math.abs(v - cur[i])));
    if (Number.isFinite(maxDelta) && maxDelta < epsilon) {
      stableCount += 1;
      if (stableCount >= stableChecks) return cur;
    } else {
      stableCount = 0;
    }
    prev = cur;
  }
  throw new Error(`${label}: ${timeoutMs}ms以内に収束しませんでした(最後の値: ${JSON.stringify(prev)})`);
}

function povArray() {
  const p = window.__testGlobeInstance.pointOfView();
  return [p.lat, p.lng];
}

async function openMap(page, base) {
  await page.goto(base, { waitUntil: "load" });
  await page.click("#btn-mode-map");
  await page.waitForSelector("#map-globe-container canvas", { timeout: 15000 });
}

// 検索結果をクリックしてから、pointOfView()アニメーション(1200ms)の
// 完了直後の固定時間で着地座標を読む。
// 重要: ここでwaitForStableValues(座標が変化しなくなるまで待つ)を
// 使ってはいけない。残留慣性による着地ずれはOrbitControlsの自然な
// 減衰(dampingFactor)によって時間をかければ徐々に0へ収束してしまう
// ため、収束を待ってから読むと、修正前のコードでも最終的には同じ値に
// 落ち着いてしまい、着地位置が実際にユーザーへ見えている(検索アニメー
// ション完了直後の)ずれを検出できなくなる。実際にユーザーの目に触れる
// タイミング(アニメーション完了直後)で固定的に読むことで、この症状を
// 正しく捉える
async function searchAndReadLanding(page, query) {
  await page.fill("#map-search-input", query);
  await page.waitForTimeout(250);
  await page.click("#map-search-results li, #map-search-results button");
  await page.waitForTimeout(1400); // pointOfViewアニメーション(1200ms)の完了直後
  return page.evaluate(povArray);
}

const TOL_DEG = 0.01;

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const consoleErrors = [];

  // ========================================================
  // Fix1: 検索着地位置の正確性
  // ========================================================
  {
    consoleErrors.length = 0;

    // 「正しい目標座標」の基準値: 地球儀構築直後にOrbitControlsの自動回転
    // そのものを止めてしまい(本番のdrainResidualOrbitMomentum()が対処
    // している残留慣性が、そもそも一切蓄積しない状態)、その状態でフランス
    // を検索した着地座標を基準(ground truth)とする。単なる検索同士の
    // 相互一致ではなく、この独立した基準との一致も検証する
    const gtPage = await newPage(browser, consoleErrors);
    await openMap(gtPage, base);
    await gtPage.evaluate(() => {
      const inst = window.__testGlobeInstance;
      if (inst && inst.controls) inst.controls().autoRotate = false;
    });
    const groundTruth = await searchAndReadLanding(gtPage, "フランス");
    check(
      "Fix1前提: 自動回転を止めた基準ページで、フランス検索の着地座標を取得できた",
      Number.isFinite(groundTruth[0]) && Number.isFinite(groundTruth[1])
    );
    await gtPage.close();

    // 通常どおり自動回転させたページで、(a)残留慣性が最も大きい早期検索、
    // (b)直後の再検索、(c)手動ドラッグ後の検索、の3パターンを行い、
    // いずれも基準値(groundTruth)と一致することを確認する
    const page = await newPage(browser, consoleErrors);
    await openMap(page, base);
    await page.waitForTimeout(400); // 自動回転の残留慣性がまだ大きいタイミング
    const earlySearch = await searchAndReadLanding(page, "フランス");
    await page.click("#map-card-close");
    await page.waitForTimeout(300);

    const repeatSearch = await searchAndReadLanding(page, "フランス");
    await page.click("#map-card-close");
    await page.waitForTimeout(300);

    // 手動ドラッグでカメラを大きく動かしてから再検索する。実際に
    // ブラウザへ連続したマウスイベントとして認識させるため、各ステップの
    // 間に実時間を置く(一括で送るとOrbitControls側に有効な角速度が
    // 乗らず、ドラッグによる残留慣性を再現できない)
    const canvas = await page.$("#map-globe-container canvas");
    const box = await canvas.boundingBox();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let i = 1; i <= 30; i++) {
      await page.mouse.move(cx + (300 * i) / 30, cy, { steps: 2 });
      await page.waitForTimeout(15);
    }
    await page.mouse.up();
    const dragSearch = await searchAndReadLanding(page, "フランス");

    function distDeg(a, b) {
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
    check(
      "Fix1: 早期検索の着地座標が、自動回転を止めた基準値と一致する(残留慣性の影響を受けない)",
      distDeg(earlySearch, groundTruth) < TOL_DEG
    );
    check(
      "Fix1: 直後の再検索の着地座標も、基準値と一致する",
      distDeg(repeatSearch, groundTruth) < TOL_DEG
    );
    check(
      "Fix1: 手動ドラッグ後の検索の着地座標も、基準値と一致する",
      distDeg(dragSearch, groundTruth) < TOL_DEG
    );
    // 検索間の相互一致(従来からの確認観点)も、基準値との一致とは別に維持する
    check(
      "Fix1: 早期検索・再検索・ドラッグ後検索の着地座標が互いに一致する(検索履歴に依存しない)",
      distDeg(earlySearch, repeatSearch) < TOL_DEG && distDeg(repeatSearch, dragSearch) < TOL_DEG
    );

    check("Fix1: ここまででコンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // Fix2: 英国4構成国ラベルの縮尺算出(wholeSpanPx)の正しさ
  // ========================================================
  {
    consoleErrors.length = 0;
    const page = await newPage(browser, consoleErrors);
    await openMap(page, base);
    await page.waitForTimeout(3200);
    await page.fill("#map-search-input", "イギリス");
    await page.waitForTimeout(300);
    await page.click("#map-search-results li, #map-search-results button");
    await page.waitForTimeout(2000);

    async function setPovAndMeasure(pov, label) {
      await page.evaluate((p) => { window.__testGlobeInstance.pointOfView(p, 0); }, pov);
      await page.waitForTimeout(400);
      return page.evaluate(() => {
        const labels = Array.from(document.querySelectorAll("#map-uk-region-labels .map-uk-region-label:not(.hidden)"));
        return { count: labels.length, keys: labels.map((el) => el.dataset.ukConstituentKey).sort() };
      });
    }

    // 境界の内側(イングランドの投影座標が画面外クリップの閾値内に収まる
    // 経度)。添付の追加調査報告書の再現条件と同一の値を使用する
    const BOUNDARY_LAT = 53.17429262347269;
    const BOUNDARY_ALTITUDE = 0.2512318863231844;
    const inside = await setPovAndMeasure({ lat: BOUNDARY_LAT, lng: -8.8, altitude: BOUNDARY_ALTITUDE }, "境界の内側");
    check("Fix2前提: 境界の内側では構成国のラベルが表示される(ベースライン)", inside.count > 0);

    // 境界の外側(イングランドだけが画面外クリップされる経度)。巻き添え
    // 消失が発生していた条件
    const outside = await setPovAndMeasure({ lat: BOUNDARY_LAT, lng: -9.2, altitude: BOUNDARY_ALTITUDE }, "境界の外側");
    check(
      "Fix2(最重要): 境界の外側(イングランドだけがクリップされる条件)でも、実際に見えている構成国のラベルが巻き添えで消えない",
      outside.count > 0
    );
    check(
      "Fix2: 境界の内側・外側で表示される構成国の集合が一致する(イングランドのクリップの有無で他の構成国の表示が揺れない)",
      JSON.stringify(inside.keys) === JSON.stringify(outside.keys)
    );

    // 縮小時(本当に縮尺が小さい、クリップではなく実際にスコットランド・
    // イングランドの画面上の距離が70px未満になる状態)。世界地図モードを
    // 開いた直後の初期ズーム(altitude=2.3)相当で、実測上スコットランド・
    // イングランド間が約25px(<70px)になることを別途確認済み。この場合は
    // 修正の前後を問わず正しく全ラベル非表示のままであるべき(今回の修正が
    // 本来の「本当に小さい」判定まで壊していないことの非退行確認)
    const smallScale = await setPovAndMeasure({ lat: 56.919214, lng: -3.977422, altitude: 2.3 }, "縮小時(本当に小縮尺)");
    check("Fix2: 本当に縮尺が小さい場合は、修正後も正しく全構成国のラベルが非表示のまま", smallScale.count === 0);

    // 全域非表示(スコットランド・イングランドの両方が地球の裏側にある状態、
    // 経度を180度ずらして裏側を見る)。背面カリングによる非表示は今回の
    // 修正で変更していない動作であることの非退行確認
    const backside = await setPovAndMeasure({ lat: 56.919214, lng: -3.977422 + 180, altitude: 0.5 }, "全域が地球の裏側");
    check("Fix2: 全域が地球の裏側にある場合は、修正後も正しく全構成国のラベルが非表示のまま", backside.count === 0);

    check("Fix2: ここまででコンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  await browser.close();
  server.close();

  console.log(`\nTotal: ${pass + fail}, Pass: ${pass}, Fail: ${fail}`);
  process.exit(fail > 0 ? 1 : 0);
})();
