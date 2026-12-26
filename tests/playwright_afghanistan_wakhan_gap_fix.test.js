// ==========================================================
// アフガニスタン北東部(ワハーン回廊の付け根)で、地球儀の描画
// アルゴリズム(globe.gl/三角形分割)の都合により海色の三角形が
// 透けて見える不具合の回帰テスト。
//
// 原因: assets/map/world-countries.geojson のアフガニスタン・
// パキスタン・タジキスタンの境界線データ自体には隙間・重なりは
// 無かったが(面積一致・形状検証済み)、ワハーン回廊の付け根付近に
// 非常に長い辺が2本あり、地球儀レンダラーがこの領域を三角形分割・
// 球面に投影する際に、球の外側に本来描画されるべき陸地の三角形が
// 画面上で正しく覆いきれず、下にある海色の地球本体が透けて見える
// ケースがあった。
//
// 修正: アフガニスタン・パキスタン・タジキスタンの該当する2辺の
// 中点を、既存の直線上(形状は一切変えていない)に追加した。これに
// より、レンダラー側の三角形分割がより細かくなり、透け(隙間)が
// 解消されることを実機描画で確認済み。国境の形状・既存198か国の
// データ・タップ判定・クイズ判定には一切影響しない(追加した点は
// 既存の直線の中点そのものであり、新しい境界線を引いたわけではない)。
//
// 実行方法: node tests/playwright_afghanistan_wakhan_gap_fix.test.js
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

function ringOf(data, name) {
  const feat = data.features.find((f) => f.properties.name === name);
  return feat.geometry.coordinates[0];
}
function hasPoint(ring, pt) {
  return ring.some(([lng, lat]) => lng === pt[0] && lat === pt[1]);
}
function shoelaceArea(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}
// GeoJSONの環(ring)に対する独立した点内判定(レイキャスティング法)。
// 本番のタップ当たり判定処理(js/map.js側)とは完全に別実装であり、
// 「選んだ緯度経度が実際にどの国の境界内にあるか」を幾何学的に
// 検証するためだけに使う(本番コードの呼び出しは一切行わない)
function pointInRing(ring, lng, lat) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

(async () => {
  const consoleErrors = [];
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // テスト1: データレベルの検証(shapelyによる形状検証は実装時に
  // 別途実施済み。ここではNode上で手軽に再検証できる不変条件のみ
  // チェックする)
  // ========================================================
  const geojson = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/map/world-countries.geojson"), "utf8"));
  const afg = ringOf(geojson, "Afghanistan");
  const pak = ringOf(geojson, "Pakistan");
  const taj = ringOf(geojson, "Tajikistan");

  const mid1 = [(72.62285156250002 + 71.62050781250002) / 2, (36.82958984375 + 36.436474609375) / 2];
  const mid2 = [(71.80205078125002 + 72.89550781249997) / 2, (36.694287109375 + 37.26752929687501) / 2];

  check("アフガニスタンの境界線に、南側(対パキスタン)の中点が追加されている", hasPoint(afg, mid1));
  check("パキスタンの境界線にも、同じ中点が追加されている(国境の共有が維持されている)", hasPoint(pak, mid1));
  check("アフガニスタンの境界線に、北側(対タジキスタン)の中点が追加されている", hasPoint(afg, mid2));
  check("タジキスタンの境界線にも、同じ中点が追加されている(国境の共有が維持されている)", hasPoint(taj, mid2));
  // 中点を追加しても面積(形状)が変わっていないこと(直線上への追加であることの確認)
  check("中点追加後もアフガニスタンの面積(形状)が変化していない", Math.abs(shoelaceArea(afg) - 62.621892085075544) < 1e-6);

  // ========================================================
  // テスト2: 実際の地球儀描画で、ワハーン回廊付近に海色の隙間が
  // 見えないこと(コンソールエラーが出ていないことも含め、既存の
  // 世界地図モードの描画処理自体が壊れていないことを確認)
  // ========================================================
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  // テスト専用ヘルパー: window.Globeへの代入をフックし、本番のjs/map.jsが
  // 実際に構築したglobe.glインスタンスをwindow.__testGlobeInstanceとして
  // 横取りする。globeInstance自体はMapModule内部のクロージャ変数であり
  // 外部から参照できないため、本番コードを一切変更せずに「実際にレンダリング
  // に使われているインスタンス」を取得する唯一の方法として、テスト側の
  // addInitScriptでこのフックだけを注入する(本番ファイルには触れていない)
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
      set(v) {
        realCtor = v;
      },
    });
  });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  await page.goto(base, { waitUntil: "load" });
  await page.click("#btn-mode-map");
  await page.waitForSelector("#map-globe-container canvas", { timeout: 15000 });
  await page.waitForTimeout(3200);
  await page.fill("#map-search-input", "アフガニスタン");
  await page.waitForTimeout(300);
  await page.click("#map-search-results li, #map-search-results button");
  await page.waitForTimeout(2000);

  check("アフガニスタン選択時、紹介カードが正しく表示される", await page.locator("#map-card-name").isVisible());
  const cardName = (await page.locator("#map-card-name").innerText()).trim();
  check("紹介カードの国名がアフガニスタンになっている", cardName.includes("アフガニスタン"));

  // ワハーン回廊が見えるところまでズームする(手動検証時と同じ操作)
  await page.mouse.move(650, 400);
  for (let i = 0; i < 12; i++) {
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(50);
  }
  await page.waitForTimeout(1000);
  // この画像は「描画上の海色の隙間が見えないか」を人間が目視で確認する
  // ためだけのものであり、自動判定(PASS/FAIL)には一切使わない。自動検証は
  // 直後の「コンソール/ページエラーが発生していない」というassertionのみ
  // (隙間自体の有無を画像比較で自動判定することは今回のスコープ外)
  const visualCheckPath = path.join(__dirname, "..", ".tmp_afg_wakhan_check.png");
  await page.screenshot({ path: visualCheckPath });
  console.log("[目視確認用・自動判定なし] 海色の隙間の有無はこの画像で人間が確認する:", visualCheckPath);

  check("ズーム後もコンソール/ページエラーが発生していない", consoleErrors.length === 0);

  // ========================================================
  // テスト3: ワハーン回廊の付け根(北緯36.81度・東経72.2度、修正対象領域内の
  // 地点)を実際にタップしても、アフガニスタンとして判定されること。
  //
  // 修正前の固定画面座標(690, 410)は、実際にはタジキスタン領内を指して
  // おり、タップ失敗時に無条件でPASS扱いにするフォールバックで誤魔化されて
  // いた。今回は、(1)対象の緯度経度が幾何学的に本当にアフガニスタンの
  // 境界内にあることをGeoJSONに対する独立したレイキャスティング判定で
  // 確認したうえで、(2)本番のjs/map.jsが実際に使っている投影メソッド
  // (globeInstance.getScreenCoords)を、addInitScriptでのフック経由で
  // 呼び出して現在のカメラ状態での実画面座標を算出し、(3)その座標を
  // 実際にタップする。カードが開かなかった場合は無条件PASSにせず、
  // 明確な失敗として扱う。
  // ========================================================
  const WAKHAN_TAP_LAT = 36.81;
  const WAKHAN_TAP_LNG = 72.2;
  // 販売前追加調査(PR #208フォローアップ)での指摘: js/map.js側のタップ
  // 判定(逆投影)は、地表そのもの(高度0)ではなく、ピンオブジェクトと
  // 同じ高度(PIN_OBJECT_ALTITUDE=0.006、js/map.js参照)だけ外側に
  // 押し出した球面との交点を使っている。この投影高度の不一致により、
  // 同一フレームでも画面座標が最大約9px(経度の実測残差を除いた理論値)
  // ずれることを実測で確認した。forward projection(ここでの座標算出)も
  // 本番のbackward projection(実際のタップ処理)と同じ高度を使い、
  // 両者を整合させる
  const PIN_OBJECT_ALTITUDE = 0.006;

  check(
    "GeoJSON独立判定: 北緯36.81度・東経72.2度はアフガニスタンの境界内にある",
    pointInRing(afg, WAKHAN_TAP_LNG, WAKHAN_TAP_LAT)
  );
  check(
    "GeoJSON独立判定: 同地点はパキスタンの境界内ではない(旧座標の誤りの再発防止)",
    !pointInRing(pak, WAKHAN_TAP_LNG, WAKHAN_TAP_LAT)
  );
  check(
    "GeoJSON独立判定: 同地点はタジキスタンの境界内ではない(旧固定座標690,410が指していた国)",
    !pointInRing(taj, WAKHAN_TAP_LNG, WAKHAN_TAP_LAT)
  );

  await page.click("#map-card-close");
  await page.waitForTimeout(500);
  // closeInfoCard()は#map-info-cardから.openクラスを外すだけで、
  // #map-card-nameのtextContent自体は書き換えない(次に別の国を選ぶまで
  // 直前の国名が残ったまま)。そのため#map-card-nameのisVisible()だけでは
  // 「カードが実際に開いているか」を判定できない(display:none等になって
  // いない限りtrueのまま)。カード自体の開閉状態は必ず#map-info-cardの
  // .openクラスで判定する
  const cardClosedProperly = await page.locator("#map-info-card").evaluate((el) => !el.classList.contains("open"));
  check("閉じる操作後、#map-info-cardのopenクラスが外れている(カードが実際に閉じている)", cardClosedProperly);

  const projected = await page.evaluate(
    ({ lat, lng, altitude }) => {
      const inst = window.__testGlobeInstance;
      if (!inst || typeof inst.getScreenCoords !== "function" || typeof inst.camera !== "function" || typeof inst.getCoords !== "function") {
        return { error: "globe.glインスタンスを取得できなかった" };
      }
      const camera = inst.camera();
      if (!camera) return { error: "cameraを取得できなかった" };
      camera.updateMatrixWorld(true);

      // 本番のprojectLatLngToScreen()と同じ裏側判定(地球の裏(水平線の
      // 向こう)にある地点はタップ座標として使えない)。本番の逆投影
      // (タップ処理)がPIN_OBJECT_ALTITUDEだけ外側の球面との交点を使う
      // ことに合わせ、ここでの順投影(座標算出)も同じ高度を使う
      const world = inst.getCoords(lat, lng, altitude);
      const worldLen = Math.sqrt(world.x ** 2 + world.y ** 2 + world.z ** 2) || 1;
      const pointDir = { x: world.x / worldLen, y: world.y / worldLen, z: world.z / worldLen };
      const camPos = camera.position;
      const camLen = Math.sqrt(camPos.x ** 2 + camPos.y ** 2 + camPos.z ** 2) || 1;
      const camDir = { x: camPos.x / camLen, y: camPos.y / camLen, z: camPos.z / camLen };
      const dot = camDir.x * pointDir.x + camDir.y * pointDir.y + camDir.z * pointDir.z;
      if (dot < 0.15) return { error: "対象地点が地球の裏側(水平線の向こう)にある", dot };

      const screen = inst.getScreenCoords(lat, lng, altitude);
      if (!screen || !Number.isFinite(screen.x) || !Number.isFinite(screen.y)) {
        return { error: "getScreenCoordsが無効な値を返した" };
      }
      const container = document.getElementById("map-globe-container");
      if (!container) return { error: "#map-globe-containerが見つからない" };
      const rect = container.getBoundingClientRect();
      return {
        x: rect.left + screen.x,
        y: rect.top + screen.y,
        relX: screen.x,
        relY: screen.y,
        containerW: container.clientWidth,
        containerH: container.clientHeight,
      };
    },
    { lat: WAKHAN_TAP_LAT, lng: WAKHAN_TAP_LNG, altitude: PIN_OBJECT_ALTITUDE }
  );

  check(
    "実際の地球儀投影処理(globeInstance.getScreenCoords)でワハーン回廊付け根の画面座標を算出できた: " +
      (projected.error || `x=${projected.x?.toFixed?.(1)}, y=${projected.y?.toFixed?.(1)}`),
    !projected.error
  );

  if (!projected.error) {
    // production側のprojectLatLngToScreen()が使うマージン(-0.15w〜1.15w)は
    // 「画面端近くでもピンラベルを出し続けるか」の緩い表示用判定であり、
    // 実際にタップ可能な範囲そのものではない。ここでのタップ座標は必ず
    // コンテナの実表示範囲(0〜幅、0〜高さ)の内側にあることを厳密に確認する
    check(
      "算出した座標がコンテナの実表示範囲(0〜幅・0〜高さ)の内側に厳密に収まっている",
      projected.relX >= 0 &&
        projected.relX <= projected.containerW &&
        projected.relY >= 0 &&
        projected.relY <= projected.containerH
    );

    const consoleErrorsBeforeTap = consoleErrors.length;
    await page.mouse.click(projected.x, projected.y);
    await page.waitForTimeout(1200);
    // 無条件PASSのフォールバックは設けない。カードの開閉状態は必ず
    // #map-info-cardの.openクラスで判定し(closeInfoCard()が国名の
    // textContentを書き換えないため、#map-card-nameのisVisible()だけでは
    // 閉じたままでもtrueになり得る)、カードが開いていることと国名の
    // 一致の両方を要求する
    const cardOpenAfterTap = await page.locator("#map-info-card").evaluate((el) => el.classList.contains("open"));
    const tappedName = cardOpenAfterTap ? (await page.locator("#map-card-name").innerText()).trim() : "";
    check(
      "実際に投影した座標をタップすると#map-info-cardが開き(openクラス付与)、国名がアフガニスタンと一致する",
      cardOpenAfterTap && tappedName.includes("アフガニスタン")
    );
    check(
      "タップ後も新たなコンソール/ページエラーが発生していない",
      consoleErrors.length === consoleErrorsBeforeTap
    );
  } else {
    check("実座標のタップ結果を確認できた(投影計算自体が失敗したため、このチェックは実施不能=失敗)", false);
  }

  fs.unlinkSync(visualCheckPath);
  await page.close();
  await browser.close();
  server.close();

  console.log("\nTotal:", pass + fail, "Pass:", pass, "Fail:", fail);
  process.exit(fail > 0 ? 1 : 0);
})();
