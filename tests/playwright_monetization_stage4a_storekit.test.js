// 販売・課金対応 第4段階A: iOS版StoreKit 2連携の専用テスト。
//
// StoreKit本体はブラウザでは動かないため、ネイティブ側の応答を
// tests/_storekit_bridge_stub.jsのinstallScriptedBridgeで再現し、
// js/entitlement.js・js/app.jsの判定と表示を検証する。
// 実際のStoreKitとの通信・購入画面は、Mac+Xcodeでの手動確認が必要。
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { seedDefaultProfile } = require("./_profile_test_helper.js");
const { installScriptedBridge } = require("./_storekit_bridge_stub.js");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
// 通し番号は、使うときにwindow.__store.stamp()で付ける
const GOOD = { entitled: true, verified: true, reason: "owned", productId: "com.prototype.wfqapp.fullversion", transactionId: "1" };
const PURCHASE_KEY = "wfq_v1_purchase_entitlement";

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name, detail === undefined ? "" : JSON.stringify(detail)); }
}

function startServer() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split("?")[0]);
    const file = path.join(ROOT, rel === "/" ? "index.html" : rel);
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

const text = (page, sel) => page.$eval(sel, (el) => el.textContent.trim());
const isHidden = (page, sel) => page.$eval(sel, (el) => el.classList.contains("hidden"));
const hasFull = (page) => page.evaluate(() => EntitlementModule.hasFullVersion());
const storeState = (page) => page.evaluate(() => EntitlementModule.getStoreState());
const calls = (page) => page.evaluate(() => window.__store.calls);
const waitFull = (page, expected) => page.waitForFunction(
  (v) => EntitlementModule.hasFullVersion() === v, expected, { timeout: 5000 }
);
const waitText = (page, sel, part) => page.waitForFunction(
  ([s, p]) => document.querySelector(s).textContent.includes(p), [sel, part], { timeout: 5000 }
);

// プロフィール別に保存される獲得済みトロフィー(キーの末尾がtrophy_earned)
const earnedTrophies = (page) => page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.endsWith("trophy_earned"));
  return key ? localStorage.getItem(key) : "";
});

async function dismissAwards(page) {
  for (let i = 0; i < 10; i += 1) {
    const id = await page.$eval(".screen.active", (el) => el.id);
    if (id === "screen-trophy-award") await page.click("#btn-trophy-award-continue");
    else if (id === "screen-trophy-legend") await page.click("#btn-trophy-legend-continue");
    else break;
    await page.waitForTimeout(80);
  }
}

async function openCompare(page) {
  await page.evaluate(() => window.openPurchaseCompareScreen());
  await page.waitForSelector("#screen-purchase-compare.active", { timeout: 5000 });
}

const scenarios = [];
function scenario(name, options, run) { scenarios.push({ name, options, run }); }

// ------------------------------------------------------------
scenario("1 未購入", { owned: false }, async (page) => {
  check("1-1 未購入ではhasFullVersion()がfalse", await hasFull(page) === false);
  check("1-2 確認済みの未購入(not_owned)として扱う", (await storeState(page)).entitlement === "not_owned");
  check("1-3 ホームに無料版の案内が出る", await isHidden(page, "#home-free-version-banner") === false);
  await openCompare(page);
  check("1-4 価格はストアの表示価格", await text(page, "#purchase-compare-price-cell") === "¥400(買い切り)");
});

scenario("2 正常購入", { owned: false }, async (page) => {
  await openCompare(page);
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "購入が完了しました");
  check("2-1 購入後にhasFullVersion()がtrue", await hasFull(page) === true);
  check("2-2 購入・復元ボタンが隠れ、利用中と表示される",
    await isHidden(page, ".purchase-compare-cta") && (await text(page, "#purchase-compare-status")).includes("完全版をご利用中"));
  check("2-3 表示していた価格をネイティブへ渡している",
    await page.evaluate(() => window.__store.lastPurchaseOptions.expectedDisplayPrice) === "¥400");
  check("2-4 購入してもlocalStorageに購入記録を保存しない",
    await page.evaluate((k) => localStorage.getItem(k), PURCHASE_KEY) === null);
  await page.evaluate(() => showScreen("screen-top"));
  check("2-5 ホームの無料版案内が消える", await isHidden(page, "#home-free-version-banner"));
});

scenario("3 購入キャンセル・失敗", { owned: false }, async (page) => {
  await openCompare(page);
  const cases = [
    ["キャンセル", { status: "cancelled" }, "キャンセルしました"],
    ["通信エラー", { status: "failed", code: "network" }, "ストアに接続できませんでした"],
    ["端末の購入制限", { status: "failed", code: "payments_not_allowed" }, "購入が制限されています"],
    ["署名の検証失敗", { status: "failed", code: "verification_failed" }, "購入情報を確認できませんでした"],
    ["未知のエラー", { status: "failed", code: "something_new" }, "処理を完了できませんでした"],
    ["権利の無い「購入完了」応答", { status: "purchased" }, "購入情報を確認できませんでした"],
    ["未検証の「購入完了」応答", { status: "purchased", entitlement: { entitled: true, verified: false, productId: "com.prototype.wfqapp.fullversion", transactionId: "1" } }, "購入情報を確認できませんでした"],
  ];
  for (const [label, response, message] of cases) {
    await page.evaluate((r) => { window.__store.handlers.purchase = () => Promise.resolve(r); }, response);
    await page.click("#btn-purchase-unlock");
    await waitText(page, "#purchase-compare-status", message).catch(() => {});
    check(`3 ${label}: 理由を表示し、解放しない`,
      (await text(page, "#purchase-compare-status")).includes(message) && await hasFull(page) === false,
      await text(page, "#purchase-compare-status"));
    check(`3 ${label}: もう一度購入できる`, await page.$eval("#btn-purchase-unlock", (b) => !b.disabled));
  }
  await page.evaluate(() => { window.__store.handlers.purchase = () => window.__store.reject("misconfigured"); });
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "処理を完了できませんでした");
  check("3 ブリッジの例外でも操作不能にならない",
    (await storeState(page)).operation === null && await hasFull(page) === false);
});

scenario("4 保留中の購入が後から承認される", { owned: false }, async (page) => {
  await openCompare(page);
  await page.evaluate(() => { window.__store.handlers.purchase = () => Promise.resolve({ status: "pending" }); });
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "承認待ち");
  check("4-0 保留では解放しない", await hasFull(page) === false);
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "承認待ちの購入があります");
  check("4-0b 承認待ちの間は、購入の申請を重ねない", (await calls(page)).purchase === 1);
  check("4-0c 承認待ちの間もボタンは操作できる", await page.$eval("#btn-purchase-unlock", (b) => !b.disabled));
  await page.evaluate(() => { window.__store.setOwned(true); window.__store.emit(window.__store.entitlement()); });
  check("4-1 承認の通知で、操作なしに解放される", await hasFull(page) === true);
  const t = await text(page, "#purchase-compare-status");
  check("4-2 「承認待ち」の表示が残らない", t.includes("完全版をご利用中") && !t.includes("承認待ち"), t);
});

scenario("4b 承認待ちのまま・承認の拒否", { owned: false }, async (page) => {
  await openCompare(page);
  await page.evaluate(() => {
    window.__store.handlers.purchase = () => Promise.resolve({ status: "pending", entitlement: window.__store.entitlement(false) });
  });
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "承認待ち");
  // アプリへの復帰・起動中の変化で何度確認し直しても、権利が無ければ無料版のまま
  for (let i = 0; i < 3; i += 1) {
    const before = (await calls(page)).getEntitlement;
    await page.evaluate(() => window.__store.emit({ recheck: true }));
    await page.waitForFunction((n) => window.__store.calls.getEntitlement > n, before, { timeout: 5000 });
    await page.waitForTimeout(50);
  }
  check("4b-1 確認し直しても、承認待ちのままなら解放しない", await hasFull(page) === false);
  await page.evaluate(() => { showScreen("screen-top"); startModeSelectForTest(); });
  await page.click("#count-options .count-card:has(.count-monetization-badge-paid) >> nth=0");
  check("4b-2 国旗クイズ20問は購入の案内が出て、始まらない", await isHidden(page, "#paywall-modal") === false
    && !await page.$eval("#screen-quiz", (el) => el.classList.contains("active")));
  // 拒否しても取引は届かない(Appleの文書どおり)。起動し直しても無料版のまま
  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(() => EntitlementModule.getStoreState().entitlement === "not_owned", null, { timeout: 5000 });
  check("4b-3 拒否された後に起動し直しても無料版のまま", await hasFull(page) === false);
});

scenario("5 二重購入の防止", { owned: false }, async (page) => {
  await openCompare(page);
  await page.evaluate(() => {
    window.__gate = window.__store.defer();
    window.__store.handlers.purchase = () => window.__gate.promise;
  });
  await page.click("#btn-purchase-unlock");
  check("5-1 処理中は購入・復元ボタンが無効になる", await page.evaluate(() =>
    document.getElementById("btn-purchase-unlock").disabled && document.getElementById("btn-purchase-restore").disabled));
  const second = await page.evaluate(() => {
    const limit = (p) => Promise.race([p, new Promise((r) => setTimeout(() => r({ reason: "no_response" }), 1000))]);
    return Promise.all([limit(EntitlementModule.purchaseFullVersion()), limit(EntitlementModule.restorePurchases())]);
  });
  check("5-2 処理中に直接呼んでも、2つ目の購入・復元は始まらない",
    second.every((r) => r.ok === false && r.reason === "in_progress"), second);
  const c = await calls(page);
  check("5-3 ネイティブの購入呼び出しは1回だけ", c.purchase === 1 && c.restore === 0, c);
  await page.evaluate(() => { window.__store.setOwned(true); window.__gate.resolve({ status: "purchased", entitlement: window.__store.entitlement() }); });
  await waitFull(page, true);
  const again = await page.evaluate(() => EntitlementModule.purchaseFullVersion());
  check("5-4 購入済みなら購入処理を呼ばない", again.status === "already_owned" && (await calls(page)).purchase === 1, again);
});

scenario("6 別の端末で購入済み(already_owned)", { owned: false }, async (page) => {
  await openCompare(page);
  await page.evaluate(() => {
    window.__store.handlers.purchase = () => Promise.resolve({ status: "already_owned", entitlement: window.__store.entitlement(true) });
  });
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "すでに購入済み");
  check("6-1 追加請求なしで解放される", await hasFull(page) === true);
});

scenario("7 購入の復元", { owned: false }, async (page) => {
  await openCompare(page);
  await page.click("#btn-purchase-restore");
  await waitText(page, "#purchase-compare-status", "復元できる購入が見つかりませんでした");
  check("7-1 購入が無ければ解放しない", await hasFull(page) === false);
  await page.evaluate(() => { window.__store.handlers.restore = () => Promise.resolve({ status: "cancelled" }); });
  await page.click("#btn-purchase-restore");
  await waitText(page, "#purchase-compare-status", "復元をキャンセル");
  check("7-2 復元のキャンセルで解放しない", await hasFull(page) === false);
  await page.evaluate(() => showScreen("screen-top"));
  await page.click("#btn-purchase-status");
  await page.evaluate(() => { delete window.__store.handlers.restore; window.__store.setOwned(true); });
  await page.click("#btn-purchase-status-restore");
  await waitText(page, "#purchase-status-current", "購入を復元しました");
  check("7-3 購入情報モーダルからの復元で解放される", await hasFull(page) === true);
  check("7-4 復元後、ホームの無料版案内が消える", await isHidden(page, "#home-free-version-banner"));
});

scenario("8 再起動後の権利保持", { owned: false }, async (page) => {
  await openCompare(page);
  await page.click("#btn-purchase-unlock");
  await waitFull(page, true);
  await page.reload({ waitUntil: "load" });
  await waitFull(page, true);
  check("8-1 再起動後、ストアへの確認だけで解放される", (await calls(page)).purchase === 0);
  check("8-2 購入済みの利用者に無料版案内が出ない", await isHidden(page, "#home-free-version-banner"));
});

scenario("9 返金・権利失効", { owned: true }, async (page) => {
  await waitFull(page, true);
  await page.evaluate(() => startModeSelectForTest());
  check("9-1 購入済みでは鍵マークが無い", await page.$$eval("#screen-select .count-monetization-badge-paid", (e) => e.length) === 0);
  await page.evaluate(() => { window.__store.setOwned(false); window.__store.emit(window.__store.entitlement()); });
  check("9-2 返金の通知で即座に失効する", await hasFull(page) === false);
  check("9-3 表示中の画面に鍵マークが戻る", await page.$$eval("#screen-select .count-monetization-badge-paid", (e) => e.length) > 0);
  await page.evaluate(() => { window.__store.setOwned(true); window.__store.emit({ recheck: true }); });
  await waitFull(page, true);
  check("9-4 内容の無い通知は、ストアへの再確認につながる", true);
  await page.evaluate(() => { window.__store.setOwned(false); window.dispatchEvent(new Event("focus")); });
  await waitFull(page, false);
  check("9-5 通知を取りこぼしても、アプリ復帰時の確認で失効を検知する", true);
});

scenario("10 オフライン: 購入済み", { owned: true, offlineProduct: true }, async (page) => {
  await waitFull(page, true);
  check("10-1 価格を取得できなくても、購入済みなら解放される", await hasFull(page) === true);
  await page.evaluate(() => {
    window.__store.handlers.getEntitlement = () => window.__store.reject("network");
    window.dispatchEvent(new Event("focus"));
  });
  await page.waitForFunction(() => window.__store.calls.getEntitlement >= 2);
  await page.waitForTimeout(50);
  check("10-2 確認に失敗しても、検証済みの権利を取り消さない",
    await hasFull(page) === true && (await storeState(page)).entitlement === "owned");
  const denied = { entitled: false, verified: false, productId: GOOD.productId };
  for (const bad of [null, {}, { entitled: "false" }, { entitled: 0 }, { entitled: false },
    { ...denied, reason: "none", productId: "other" }, { ...denied, reason: "revoked" }, { ...denied, reason: "unverified" }]) {
    const r = await page.evaluate((b) => {
      window.__store.handlers.getEntitlement = () => Promise.resolve(window.__store.stamp(b));
      return EntitlementModule.refreshFromStore(true);
    }, bad);
    check(`10-3 不正な応答(${JSON.stringify(bad)})は失効として扱わない`, r.ok === false && await hasFull(page) === true);
  }
});

scenario("11 オフライン起動と再接続: 未確認", { owned: true, offlineProduct: true, failFirst: true }, async (page) => {
  await page.waitForFunction(() => EntitlementModule.getStoreState().entitlement === "error");
  check("11-1 確認できない間は解放しない", await hasFull(page) === false);
  await page.evaluate(() => { document.getElementById("btn-purchase-status").click(); });
  check("11-2 「未購入」ではなく「確認できない」と表示する", (await text(page, "#purchase-status-current")).includes("確認できませんでした"));
  await page.evaluate(() => { window.__store.handlers = {}; window.dispatchEvent(new Event("online")); });
  await waitFull(page, true);
  check("11-3 再接続で自動的に解放される", true);
  check("11-4 再接続で価格も取得される", await page.evaluate(() => EntitlementModule.getFullVersionPriceLabel()) === "¥400");
});

scenario("12 確認失敗後の自動再試行", { owned: true, failFirst: true }, async (page) => {
  await page.evaluate(() => { window.__store.handlers = {}; });
  await waitFull(page, true);
  check("12-1 利用者の操作が無くても、数秒後の再試行で解放される", true);
});

scenario("13 応答が前後した場合", { owned: false }, async (page) => {
  await openCompare(page);
  const result = await page.evaluate(async () => {
    const s = window.__store;
    const slow = s.defer();
    s.handlers.getEntitlement = () => slow.promise;
    const outdated = s.entitlement(false);
    const query = EntitlementModule.refreshFromStore(true);
    await EntitlementModule.purchaseFullVersion();
    const afterPurchase = EntitlementModule.hasFullVersion();
    slow.resolve(outdated); // 購入前に始めた問い合わせの古い応答
    await query;
    return { afterPurchase, afterStale: EntitlementModule.hasFullVersion() };
  });
  check("13-1 購入直後に届いた古い「未購入」で再ロックしない", result.afterPurchase && result.afterStale, result);
  const revoked = await page.evaluate(async () => {
    const s = window.__store;
    const slow = s.defer();
    s.handlers.getEntitlement = () => slow.promise;
    const outdated = s.entitlement(true);
    const query = EntitlementModule.refreshFromStore(true);
    s.emit(s.entitlement(false));
    slow.resolve(outdated); // 失効前に始めた問い合わせの古い応答
    await query;
    return EntitlementModule.hasFullVersion();
  });
  check("13-2 失効直後に届いた古い「購入済み」で解放しない", revoked === false);
});

scenario("14 改ざん・偽の購入記録", { owned: false }, async (page) => {
  for (const value of [
    JSON.stringify({ schemaVersion: 1, unlocked: true, source: "store", productId: "test.full", transactionId: "1" }),
    JSON.stringify({ entitled: true, verified: true, productId: "test.full", transactionId: "1" }),
    "true",
  ]) {
    await page.evaluate(([k, v]) => {
      localStorage.setItem(k, v);
      window.dispatchEvent(new StorageEvent("storage", { key: k, newValue: v }));
      window.dispatchEvent(new Event("focus"));
    }, [PURCHASE_KEY, value]);
    await page.waitForTimeout(50);
    check("14-1 localStorageを書き換えても解放されない", await hasFull(page) === false);
  }
  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(() => EntitlementModule.getStoreState().entitlement === "not_owned");
  check("14-2 書き換えたまま再起動しても解放されない", await hasFull(page) === false);
  for (const bad of [
    { entitled: true }, { ...GOOD, verified: false }, { ...GOOD, productId: "" }, { ...GOOD, productId: "other" },
    { ...GOOD, transactionId: undefined }, { ...GOOD, transactionId: 1 }, { ...GOOD, entitled: 1 },
    { ...GOOD, reason: "revoked" }, { ...GOOD, reason: undefined }, { ...GOOD, transactionId: "bad" }, { ...GOOD, revision: null }, "owned",
  ]) {
    const r = await page.evaluate((b) => {
      window.__store.handlers.getEntitlement = () => Promise.resolve(window.__store.stamp(b));
      window.__store.emit(window.__store.stamp(b));
      return EntitlementModule.refreshFromStore(true).then(() => EntitlementModule.hasFullVersion());
    }, bad);
    check(`14-3 検証情報の欠けた応答(${JSON.stringify(bad)})では解放しない`, r === false);
  }
  check("14-3b 対照: 欠けの無い応答なら解放する", await page.evaluate((g) => {
    window.__store.emit(window.__store.stamp(g));
    return EntitlementModule.hasFullVersion();
  }, GOOD) === true);
  const api = await page.evaluate(() => Object.keys(EntitlementModule).filter((k) => /write|set|unlock|mock|cache/i.test(k)));
  check("14-4 権利を直接書き換える公開関数が無い", api.length === 0, api);
});

scenario("15 価格表示", { owned: false, offlineProduct: true }, async (page) => {
  await page.waitForFunction(() => EntitlementModule.getStoreState().product === "error");
  await openCompare(page);
  await page.waitForFunction(() => !document.getElementById("btn-purchase-unlock").disabled);
  check("15-1 価格を取得できないとき、固定の金額を表示しない", await page.evaluate(() =>
    !/¥|円|\d/.test(document.getElementById("purchase-compare-price-cell").textContent + document.getElementById("purchase-compare-unlock-price").textContent)));
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "価格を取得できませんでした");
  check("15-2 金額が出ていない状態では購入を始めない", (await calls(page)).purchase === 0);
  await page.evaluate(() => { window.__store.price = "¥500"; window.__store.handlers = {}; });
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-unlock-price", "¥500");
  check("15-3 再取得した価格を表示し、まだ購入は始めない",
    await text(page, "#purchase-compare-price-cell") === "¥500(買い切り)" && (await calls(page)).purchase === 0);
  await page.evaluate(() => {
    window.__store.price = "¥600";
    window.__store.handlers.purchase = () => Promise.resolve({ status: "price_changed", product: window.__store.product() });
  });
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "価格が更新されました");
  check("15-4 表示後に価格が変わった場合は、購入せず新しい価格を表示する",
    await text(page, "#purchase-compare-unlock-price") === "¥600" && await hasFull(page) === false);
});

scenario("16 確認中の表示", { owned: true, hold: true }, async (page) => {
  check("16-1 確認中は解放も無料版案内もしない",
    await hasFull(page) === false && await isHidden(page, "#home-free-version-banner"));
  await page.evaluate(() => { EntitlementModule.showLockedNotice("テスト"); });
  check("16-2 前提: 案内が開いている", await isHidden(page, "#paywall-modal") === false);
  await page.evaluate(() => { window.__hold.resolve(window.__store.entitlement()); });
  await waitFull(page, true);
  check("16-3 購入済みと確認できたら、案内が自動で閉じる", await isHidden(page, "#paywall-modal"));
});

scenario("17 トロフィー通知中の権利変化", { owned: true }, async (page) => {
  await waitFull(page, true);
  await page.evaluate(() => EncyclopediaModule.openDetailById("ru", {}));
  await page.waitForSelector("#screen-trophy-award.active", { timeout: 5000 });
  const before = await earnedTrophies(page);
  check("17-0 前提: 通知の時点でトロフィーが保存されている", before.length > 2, before);
  await page.evaluate(() => { window.__store.setOwned(false); window.__store.emit(window.__store.entitlement()); });
  await dismissAwards(page);
  await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
  check("17-1 通知を閉じた後、有料の本文は表示されない", await isHidden(page, "#ency-detail-richcontent"));
  check("17-2 ロックの案内が表示される", await isHidden(page, "#ency-detail-lockpanel") === false);
  check("17-3 獲得済みトロフィーは失効後も残る", await earnedTrophies(page) === before);
});

scenario("18 保存データの維持", { owned: false }, async (page) => {
  const snapshot = () => page.evaluate((k) => JSON.stringify(
    Object.keys(localStorage).filter((x) => x !== k).sort().map((x) => [x, localStorage.getItem(x)])), PURCHASE_KEY);
  // 無料範囲の図鑑を実際に開き、閲覧記録とトロフィーを作っておく
  await page.evaluate(() => EncyclopediaModule.openDetailById("jp", {}));
  await page.waitForSelector("#screen-trophy-award.active", { timeout: 5000 });
  await dismissAwards(page);
  const before = await snapshot();
  check("18-1 前提: プロフィール・閲覧記録・トロフィーが保存されている",
    ["profiles", "encyclopedia_visited", "trophy_earned"].every((k) => before.includes(k)));
  await openCompare(page);
  await page.click("#btn-purchase-unlock");
  await waitFull(page, true);
  check("18-2 購入で保存データが変わらない", await snapshot() === before);
  await page.evaluate(() => { window.__store.setOwned(false); window.__store.emit(window.__store.entitlement()); });
  await page.click("#btn-purchase-restore");
  await waitText(page, "#purchase-compare-status", "見つかりませんでした");
  check("18-3 失効・復元でも保存データが変わらない", await snapshot() === before);
});

scenario("19 Web版", { web: true }, async (page) => {
  check("19-1 Web版は全機能無料", await hasFull(page) === true && (await storeState(page)).entitlement === "web");
  check("19-2 購入の案内・購入情報ボタンが出ない",
    await isHidden(page, "#home-free-version-banner") && await isHidden(page, "#btn-purchase-status"));
  const r = await page.evaluate(async () => [await EntitlementModule.purchaseFullVersion(), await EntitlementModule.restorePurchases()]);
  check("19-3 購入・復元の処理は始まらない", r.every((x) => x.ok === false && x.reason === "web"), r);
});

scenario("20 Android版(課金プラグインなし)", { android: true }, async (page) => {
  check("20-1 無料体験版として動作する", await hasFull(page) === false && (await storeState(page)).entitlement === "unsupported");
  check("20-2 無料版案内が出る", await isHidden(page, "#home-free-version-banner") === false);
  await openCompare(page);
  check("20-3 価格表示は従来どおり", await text(page, "#purchase-compare-price-cell") === "¥400(買い切り)");
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "準備中");
  await page.evaluate((k) => localStorage.setItem(k, '{"unlocked":true}'), PURCHASE_KEY);
  await page.reload({ waitUntil: "load" });
  check("20-4 localStorageの記録では解放されない", await hasFull(page) === false);
});

scenario("21 iOSでプラグインが読み込めない", { iosNoPlugin: true }, async (page) => {
  check("21-1 解放せず、確認できない状態として扱う", await hasFull(page) === false && (await storeState(page)).entitlement === "error");
  await openCompare(page);
  check("21-2 固定の金額を表示しない", !(await text(page, "#purchase-compare-price-cell")).includes("400"));
});

scenario("22 横向きの小さい画面での結果表示", { owned: false, viewport: { width: 568, height: 320 } }, async (page) => {
  await page.click("#btn-purchase-status");
  for (const response of [{ status: "nothing_to_restore", entitlement: null }, { status: "failed", code: "verification_failed" }]) {
    await page.evaluate((r) => { window.__store.handlers.restore = () => Promise.resolve(r); }, response);
    await page.click("#btn-purchase-status-restore");
    await page.waitForFunction(() => EntitlementModule.getStoreState().operation === null
      && document.getElementById("purchase-status-current").textContent.length > 20);
    const ok = await page.evaluate(() => {
      const box = document.querySelector("#purchase-status-modal .modal-box").getBoundingClientRect();
      return box.top >= -1 && box.bottom <= window.innerHeight + 1
        && [...document.querySelectorAll("#purchase-status-modal .btn")].every((b) => {
          const r = b.getBoundingClientRect();
          return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        });
    });
    check(`22 長い文言(${response.status})でも、モーダルと全ボタンが画面内に収まる`, ok);
  }
});

scenario("23 購入後に元の画面へ戻る", { owned: false }, async (page) => {
  const buyAndReturn = async () => {
    await openCompare(page);
    await page.click("#btn-purchase-unlock");
    await waitFull(page, true);
    await page.click("#btn-purchase-compare-back");
    await dismissAwards(page);
  };
  const refund = () => page.evaluate(() => { window.__store.setOwned(false); window.__store.emit(window.__store.entitlement()); });
  const paidBadges = (sel) => page.$$eval(sel, (els) => els.length);

  await page.click("#btn-mode-flag");
  check("23-0 前提: 未購入では鍵マークがある", await paidBadges("#screen-select .count-monetization-badge-paid") > 0);
  await buyAndReturn();
  check("23-1 問題数選択画面に戻ると鍵マークが無い",
    await page.$eval("#screen-select", (e) => e.classList.contains("active")) && await paidBadges("#screen-select .count-monetization-badge") === 0);
  await refund();
  await page.evaluate(() => showScreen("screen-top"));
  await page.click("#btn-trophy-list");
  await buyAndReturn();
  check("23-2 トロフィー一覧に戻ると有料バッジが無い",
    await page.$eval("#screen-trophy-list", (e) => e.classList.contains("active")) && await paidBadges("#trophy-grid .trophy-monetization-badge") === 0);
  await refund();
  await page.evaluate(() => EncyclopediaModule.openDetailById("ru", {}));
  await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
  check("23-3 前提: 未購入では図鑑の本文がロックされる", await isHidden(page, "#ency-detail-richcontent"));
  await buyAndReturn();
  await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
  check("23-4 図鑑に戻ると本文が表示される",
    await isHidden(page, "#ency-detail-richcontent") === false && await isHidden(page, "#ency-detail-lockpanel"));
});

// 古い応答が後から届いた場合の画面表示。判定そのものの順序は
// tests/entitlement_ordering_logic.test.jsで網羅する
scenario("24 遅れて届いた購入・復元の結果", { owned: false }, async (page) => {
  await openCompare(page);
  const hold = (name) => page.evaluate((n) => {
    window.__late = window.__store.defer();
    window.__store.handlers[n] = () => window.__late.promise;
  }, name);
  const denied = { entitled: false, verified: false, productId: GOOD.productId };
  const refund = { ...denied, reason: "revoked", transactionId: "1" };
  // 同じ取引・別の取引の、古い購入成功(R2)。その後の確認は通信エラーで失敗する
  for (const id of ["1", "2"]) {
    await hold("purchase");
    await page.click("#btn-purchase-unlock");
    await page.evaluate(([r, g]) => {
      const s = window.__store;
      window.__unlocked = false;
      EntitlementModule.onEntitlementChange(() => { window.__unlocked = window.__unlocked || EntitlementModule.hasFullVersion(); });
      const outdated = s.stamp(g);
      s.handlers.getEntitlement = () => s.reject("network");
      s.emit(s.stamp(r));
      window.__late.resolve({ status: "purchased", entitlement: outdated });
    }, [{ ...refund, transactionId: id }, GOOD]);
    await waitText(page, "#purchase-compare-status", "返金または取り消し");
    await page.waitForTimeout(50);
    check(`24-1 取引${id}の取消の後に届いた取引1の古い購入成功で、一瞬も解放せず、成功とも案内しない`,
      await hasFull(page) === false && await page.evaluate(() => window.__unlocked) === false
      && !(await text(page, "#purchase-compare-status")).includes("完了しました"));
  }

  // 所有の後に届いた、古い取消と「対象なし」(R1)
  for (const [label, late] of [["対象なし", { ...denied, reason: "none" }], ["取消", refund]]) {
    await hold("restore");
    await page.click("#btn-purchase-restore");
    await page.evaluate(([g, l]) => {
      const s = window.__store;
      window.__outdated = s.stamp(l);
      s.setOwned(true);
      s.emit(s.stamp(g));
    }, [GOOD, late]);
    check(`24-2 ${label}) 復元の途中で購入済みと分かれば、すぐに利用中と表示する`, (await text(page, "#purchase-compare-status")).includes("完全版をご利用中"));
    await page.evaluate(() => window.__late.resolve({ status: "nothing_to_restore", entitlement: window.__outdated }));
    await page.waitForFunction(() => EntitlementModule.getStoreState().operation === null);
    await page.waitForTimeout(50);
    const shown = await text(page, "#purchase-compare-status");
    check(`24-3 ${label}) 遅れて届いた古い結果で再ロックせず、利用中とだけ表示する`, await hasFull(page) === true && shown === "✓ 完全版をご利用中です。", shown);
    await page.evaluate((r) => { window.__store.setOwned(false); window.__store.emit(window.__store.stamp(r)); }, refund);
  }

  // 復元は通信エラーで失敗し、権利は別の経路で確定した(R25)
  await hold("restore");
  await page.click("#btn-purchase-restore");
  await page.evaluate((g) => {
    window.__store.setOwned(true);
    window.__store.emit(window.__store.stamp(g));
    window.__late.resolve({ status: "failed", code: "network" });
  }, GOOD);
  await page.waitForFunction(() => EntitlementModule.getStoreState().operation === null);
  await page.waitForTimeout(50);
  const afterFailure = await text(page, "#purchase-compare-status");
  check("24-5 失敗した復元を「復元しました」と案内せず、利用中とだけ表示する", afterFailure === "✓ 完全版をご利用中です。", afterFailure);

  // 成功の直後、案内を出す前に再確認で失効した場合
  await page.evaluate((r) => { window.__store.setOwned(false); window.__store.emit(window.__store.stamp(r)); }, refund);
  await page.evaluate(([r, g]) => {
    const s = window.__store;
    s.handlers.restore = () => {
      const restored = s.stamp({ ...g, transactionId: "2" });
      const lost = s.stamp({ ...r, reason: "none", transactionId: undefined });
      // 復元の結果を反映してから案内を出すまでの間に、失効の通知が届く
      const remove = () => { if (EntitlementModule.hasFullVersion()) queueMicrotask(() => s.emit(lost)); };
      EntitlementModule.onEntitlementChange(remove);
      return Promise.resolve({ status: "restored", entitlement: restored });
    };
  }, [refund, GOOD]);
  await page.click("#btn-purchase-restore");
  await page.waitForFunction(() => EntitlementModule.getStoreState().operation === null);
  await page.waitForTimeout(100);
  const shown = await text(page, "#purchase-compare-status");
  check("24-4 案内を出す前に失効していれば、「復元しました」と案内しない",
    await hasFull(page) === false && !shown.includes("復元しました") && shown.includes("確認できませんでした"), shown);
});

scenario("25 復元結果の区別", { owned: false }, async (page) => {
  await openCompare(page);
  const denied = { entitled: false, verified: false, productId: GOOD.productId };
  for (const [label, entitlement, message] of [
    ["検証できない購入", { ...denied, reason: "unverified" }, "購入情報を確認できませんでした"],
    ["返金済み", { ...denied, reason: "revoked", transactionId: "1" }, "返金または取り消し"],
    ["対象なし", { ...denied, reason: "none" }, "復元できる購入が見つかりませんでした"],
    ["通信エラー", null, "ストアに接続できませんでした"],
  ]) {
    await page.evaluate((e) => {
      window.__store.handlers.restore = () => (e
        ? Promise.resolve({ status: "nothing_to_restore", entitlement: window.__store.stamp(e) }) : window.__store.reject("network"));
    }, entitlement);
    await page.click("#btn-purchase-restore");
    await waitText(page, "#purchase-compare-status", message).catch(() => {});
    const shown = await text(page, "#purchase-compare-status");
    check(`25 ${label}: 理由を区別して案内し、解放しない`, shown.includes(message) && await hasFull(page) === false, shown);
  }
});

scenario("26 古い価格", { owned: false }, async (page) => {
  await openCompare(page);
  await page.waitForFunction(() => EntitlementModule.getStoreState().product === "ready");
  await page.evaluate(async () => {
    const s = window.__store;
    const old = s.defer();
    const oldProduct = s.product();
    s.handlers.getProduct = () => old.promise;
    EntitlementModule.loadProduct(true);
    s.price = "¥500";
    s.handlers = {};
    await EntitlementModule.loadProduct(true);
    old.resolve(oldProduct);
    await old.promise;
  });
  await page.waitForTimeout(50);
  check("26-1 古い価格が後から届いても、比較表とボタンは最新の価格のまま",
    (await text(page, "#purchase-compare-price-cell")).startsWith("¥500") && await text(page, "#purchase-compare-unlock-price") === "¥500");
  await page.click("#btn-purchase-unlock");
  await waitFull(page, true);
  check("26-2 表示中の価格で購入を依頼する", await page.evaluate(() => window.__store.lastPurchaseOptions.expectedDisplayPrice) === "¥500");
});

scenario("27 遅れて取得できた価格", { owned: false }, async (page) => {
  await openCompare(page);
  await page.evaluate(() => {
    const s = window.__store;
    s.handlers.getProduct = () => s.reject("network");
    return EntitlementModule.loadProduct(true);
  });
  await page.evaluate(() => {
    const s = window.__store;
    window.__price = s.defer();
    s.handlers.getProduct = () => window.__price.promise;
    // 10秒の時間切れだけを短くする
    const original = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...args) => original(fn, ms === 10000 ? 100 : ms, ...args);
  });
  await page.click("#btn-purchase-unlock");
  await waitText(page, "#purchase-compare-status", "価格を取得できませんでした");
  check("27-1 時間切れでは、価格を取得できなかったと案内する", await page.evaluate(() => EntitlementModule.getFullVersionPriceLabel()) === null);
  await page.evaluate(() => window.__price.resolve(window.__store.product()));
  await page.waitForFunction(() => EntitlementModule.getFullVersionPriceLabel() === "¥400");
  const shown = await text(page, "#purchase-compare-status");
  check("27-2 同じ取得が遅れて成功したら、古い失敗案内を消す(R27)",
    !shown.includes("価格を取得できませんでした") && (await text(page, "#purchase-compare-price-cell")).startsWith("¥400"), shown);
  check("27-3 購入ボタンを押せる", await page.$eval("#btn-purchase-unlock", (b) => !b.disabled));
});

// ------------------------------------------------------------
// ネイティブ側ファイルの整合(ブラウザ不要)
function checkNativeFiles() {
  const ios = path.join(ROOT, "app/ios/App");
  const read = (p) => fs.readFileSync(path.join(ios, p), "utf8");
  const plist = read("App/Info.plist");
  const productId = (plist.match(/<key>WFQFullVersionProductID<\/key>\s*<string>([^<]+)<\/string>/) || [])[1];
  const storekit = JSON.parse(read("WFQStoreKitTest.storekit"));
  const product = storekit.products[0];
  check("N-1 商品IDがInfo.plist・.storekit・js/entitlement.jsで一致する", !!productId && storekit.products.length === 1 && product.productID === productId
    && fs.readFileSync(path.join(ROOT, "js/entitlement.js"), "utf8").includes(`FULL_VERSION_PRODUCT_ID = "${productId}"`));
  const manager = fs.readFileSync(path.join(ROOT, "app/ios/App/App/WFQStoreManager.swift"), "utf8");
  const ledger = read("App/WFQEntitlementLedger.swift");
  check("N-1b Swift側で商品ID・商品の種類・取り消しを確認する(静的確認。判定の動作はtests/swift/で検証する)",
    /productID == productID && transaction\.productType == \.nonConsumable/.test(manager)
    && (manager.match(/Self\.fact\(from: transaction\)/g) || []).length === 4
    && manager.includes("isRevoked: transaction.revocationDate != nil") && manager.includes("signedDate: transaction.signedDate"));
  check("N-1c 権利の判定は台帳だけで行い、記録を一括消去しない(静的確認)",
    !/removeAll|ledger = WFQEntitlementLedger\(\)[\s\S]*ledger = WFQEntitlementLedger\(\)/.test(manager) && !/import StoreKit|removeAll|removeValue/.test(ledger));
  const pbxText = read("App.xcodeproj/project.pbxproj");
  const sources = pbxText.slice(pbxText.indexOf("isa = PBXSourcesBuildPhase"), pbxText.indexOf("End PBXSourcesBuildPhase"));
  check("N-1d 課金処理のSwiftファイル3つが、すべてビルド対象に入っている",
    ["WFQEntitlementLedger", "WFQStoreManager", "WFQStoreKitPlugin"].every((f) => sources.includes(`${f}.swift in Sources`)));
  check("N-1e 一覧に無い取引は、取り消しの検出と既知の購入の確認にだけ使う(静的確認)",
    /listed: listed, latest: latest, sawUnverified/.test(manager)
    && /latest\.isRevoked \|\| entries\[latest\.originalID\]\?\.fact\.isRevoked == false/.test(ledger));
  const describe = manager.slice(manager.indexOf("private static func describe"));
  check("N-1f 診断ログは開発用ビルドだけで、個人に関わる値を出さない(静的確認)",
    (manager.match(/print\(/g) || []).length === 1 && /#if DEBUG\s+print\([^\n]+\s+#endif/.test(manager)
    && describe.includes(".keys.sorted()") && !/appAccountToken|appTransactionID|deviceVerification|jwsRepresentation/.test(describe));
  check("N-1g .storekitに手元のテスト設定(Ask to Buyや開発チーム)が混ざっていない",
    Object.keys(storekit.settings).sort().join() === "_locale,_storefront");
  check("N-2 非消費型・¥400", product.type === "NonConsumable" && product.displayPrice === "400");
  const plugin = read("App/WFQStoreKitPlugin.swift");
  const js = fs.readFileSync(path.join(ROOT, "js/entitlement.js"), "utf8");
  const jsName = plugin.match(/jsName = "([^"]+)"/)[1];
  check("N-3 プラグイン名がSwiftとJSで一致する", js.includes(`STORE_PLUGIN_NAME = "${jsName}"`));
  const methods = [...plugin.matchAll(/CAPPluginMethod\(name: "([^"]+)"/g)].map((m) => m[1]).sort();
  check("N-4 公開メソッドは4つだけで、権利を書き込むものが無い",
    methods.join() === "getEntitlement,getProduct,purchase,restore" && methods.every((m) => plugin.includes(`@objc func ${m}(_ call: CAPPluginCall)`)), methods);
  const pbx = read("App.xcodeproj/project.pbxproj");
  const resources = pbx.slice(pbx.indexOf("isa = PBXResourcesBuildPhase"), pbx.indexOf("End PBXResourcesBuildPhase"));
  check("N-5 テスト用の.storekitをアプリに同梱しない", !resources.includes("storekit"));
  check("N-6 Bundle IDと署名方式が変わっていない",
    (pbx.match(/PRODUCT_BUNDLE_IDENTIFIER = com\.prototype\.wfqapp;/g) || []).length === 2 && !pbx.includes("DEVELOPMENT_TEAM"));
  check("N-7 本番JSにモックの購入処理が無い", !/mock/i.test(js) && !/localStorage\s*\./.test(js));
}

(async () => {
  checkNativeFiles();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  async function runScenario({ name, options, run }) {
    const errors = [];
    const context = await browser.newContext({ viewport: options.viewport || { width: 390, height: 844 } });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    try {
      if (options.android || options.iosNoPlugin) {
        await page.addInitScript((platform) => {
          window.Capacitor = { isNativePlatform: () => true, getPlatform: () => platform, Plugins: {} };
        }, options.android ? "android" : "ios");
      } else if (!options.web) {
        await installScriptedBridge(page, options);
      }
      if (options.failFirst) await page.addInitScript(() => { window.__store.handlers.getEntitlement = () => window.__store.reject("network"); });
      if (options.hold) await page.addInitScript(() => { window.__hold = window.__store.defer(); window.__store.handlers.getEntitlement = () => window.__hold.promise; });
      await seedDefaultProfile(page);
      await page.addInitScript(() => {
        window.startModeSelectForTest = () => document.getElementById("btn-mode-flag").click();
      });
      await page.goto(base, { waitUntil: "load" });
      await Promise.race([run(page), new Promise((_, reject) => {
        setTimeout(() => reject(new Error("30秒以内に終わらなかった")), 30000).unref();
      })]);
      check(`${name}: コンソール/ページエラーが無い`, errors.length === 0, errors);
    } catch (e) {
      check(`${name}: 最後まで実行できた`, false, String(e).split("\n")[0]);
    } finally {
      await context.close();
    }
  }

  const only = process.env.STAGE4A_ONLY;
  const queue = scenarios.filter((s) => !only || only.split(",").includes(s.name.split(" ")[0]));
  if (queue.length === 0) check(`STAGE4A_ONLY=${only} に当てはまるシナリオがある`, false);
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (queue.length) await runScenario(queue.shift());
  }));

  await browser.close();
  server.close();
  console.log(`\n合計: ${pass + fail}件 / 成功 ${pass}件 / 失敗 ${fail}件`);
  process.exit(fail === 0 ? 0 : 1);
})();
