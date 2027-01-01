// StoreKitブリッジ(app/ios/App/App/WFQStoreKitPlugin.swift)のテスト用の代役。
// アプリ配布物(app/assemble_www.sh)には含まれない、tests/専用のファイル。
//
// 2種類の代役を用意する:
// ・installOwnershipBridge: 既存テスト用。「ストア側の購入記録」を
//   localStorageの"<prefix>purchase_entitlement"に置き、変化をネイティブからの
//   通知としてアプリへ伝える。アプリ本体はこのキーを読まないため、解放・失効は
//   すべてブリッジの応答を通って起きる。
// ・installScriptedBridge: 第4段階Aの専用テスト用。各メソッドの応答・遅延・
//   失敗をテスト側から制御する(window.__store)。
//
// 本物と同じく、権利の判定には作った順に通し番号(revision)が付く。古い判定が
// 遅れて届く状況は、先に作っておいた判定を後から渡して再現する。
"use strict";

// 先にwindow.Capacitorを作っておくこと
async function installOwnershipBridge(page) {
  await page.addInitScript(() => {
    const prefix = typeof window.__WFQ_LAB_STORAGE_PREFIX__ === "string" && window.__WFQ_LAB_STORAGE_PREFIX__
      ? window.__WFQ_LAB_STORAGE_PREFIX__ : "wfq_v1_";
    const KEY = prefix + "purchase_entitlement";
    const listeners = [];
    const readOwned = () => {
      try { return JSON.parse(localStorage.getItem(KEY)).unlocked === true; } catch (e) { return false; }
    };
    let revision = 0;
    const payload = () => (readOwned()
      ? { revision: (revision += 1), hasUnverified: false, entitled: true, verified: true, reason: "owned", productId: "com.prototype.wfqapp.fullversion", transactionId: "1" }
      : { revision: (revision += 1), hasUnverified: false, entitled: false, verified: false, reason: "none", productId: "com.prototype.wfqapp.fullversion" });
    const emit = () => listeners.forEach((cb) => cb(payload()));

    window.Capacitor.Plugins = {
      WFQStoreKit: {
        addListener: (name, cb) => { listeners.push(cb); return Promise.resolve({ remove() {} }); },
        getEntitlement: () => Promise.resolve(payload()),
        getProduct: () => Promise.resolve({ productId: "com.prototype.wfqapp.fullversion", displayName: "完全版", displayPrice: "¥400" }),
        purchase: () => Promise.resolve({ status: "cancelled" }),
        restore: () => Promise.resolve({ status: "nothing_to_restore", entitlement: payload() }),
      },
    };
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      originalSetItem.call(this, key, value);
      if (key === KEY) emit();
    };
    window.addEventListener("storage", (e) => { if (e.key === KEY) emit(); });
  });
}

// options: { owned, price, platform, offlineProduct }
async function installScriptedBridge(page, options) {
  await page.addInitScript((options) => {
    const SESSION_KEY = "__test_store_owned"; // 再読み込み後もストア側の購入記録を保つ
    const listeners = [];
    const saved = sessionStorage.getItem(SESSION_KEY);
    let revision = 0;
    const store = {
      owned: saved === null ? !!options.owned : saved === "1",
      price: options.price || "¥400",
      calls: { getEntitlement: 0, getProduct: 0, purchase: 0, restore: 0 },
      lastPurchaseOptions: null,
      // メソッド名 → 応答を差し替える関数。未設定なら通常の応答
      handlers: {},
      setOwned(owned) { store.owned = owned; sessionStorage.setItem(SESSION_KEY, owned ? "1" : "0"); },
      entitlement(owned) {
        return (owned === undefined ? store.owned : owned)
          ? { revision: (revision += 1), hasUnverified: false, entitled: true, verified: true, reason: "owned", productId: "com.prototype.wfqapp.fullversion", transactionId: "1001" }
          : { revision: (revision += 1), hasUnverified: false, entitled: false, verified: false, reason: "none", productId: "com.prototype.wfqapp.fullversion" };
      },
      // 手書きの判定に、いま作ったものとして通し番号を付ける
      stamp(payload) {
        if (!payload || typeof payload !== "object") return payload;
        revision += 1;
        return { revision, hasUnverified: false, ...payload };
      },
      product() { return { productId: "com.prototype.wfqapp.fullversion", displayName: "完全版", displayPrice: store.price }; },
      emit(data) { listeners.forEach((cb) => cb(data)); },
      // 応答のタイミングをテスト側が決めるための保留
      defer() {
        const d = {};
        d.promise = new Promise((resolve, reject) => { d.resolve = resolve; d.reject = reject; });
        return d;
      },
      reject(code) { const e = new Error(code); e.code = code; return Promise.reject(e); },
    };
    if (options.offlineProduct) store.handlers.getProduct = () => store.reject("network");
    const call = (name, fallback) => (arg) => {
      store.calls[name] += 1;
      if (name === "purchase") store.lastPurchaseOptions = arg;
      return store.handlers[name] ? store.handlers[name](arg) : Promise.resolve(fallback(arg));
    };
    window.__store = store;
    window.Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => options.platform || "ios",
      Plugins: {
        WFQStoreKit: {
          addListener: (name, cb) => { if (name === "entitlementChanged") listeners.push(cb); return Promise.resolve({ remove() {} }); },
          getEntitlement: call("getEntitlement", () => store.entitlement()),
          getProduct: call("getProduct", () => store.product()),
          purchase: call("purchase", () => {
            store.setOwned(true);
            return { status: "purchased", entitlement: store.entitlement() };
          }),
          restore: call("restore", () => (store.owned
            ? { status: "restored", entitlement: store.entitlement() }
            : { status: "nothing_to_restore", entitlement: store.entitlement() })),
        },
      },
    };
  }, options || {});
}

module.exports = { installOwnershipBridge, installScriptedBridge };
