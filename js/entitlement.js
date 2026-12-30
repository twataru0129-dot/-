// ==========================================================
// 購入権利(entitlement)の共通管理モジュール
// 販売・課金対応 第2段階A(土台実装、課金プラグイン未統合)。
//
// 設計方針:
// ・Web版は常に全機能無料(window.Capacitorが存在しない=isNativeApp()はfalse)。
// ・ネイティブ版は、完全版購入済みの場合のみhasFullVersion()がtrueを返す。
// ・fail-closed: isNativeApp()の判定が曖昧な場合(window.Capacitorは存在する
//   がisNativePlatform()が例外を投げる等)は、native側に倒す(true)。これは
//   「Web版は常に無料」というhasFullVersion()側のショートカットが、ネイティブ
//   環境のブリッジ初期化異常時に誤って全機能解放されることを防ぐため。
//   一方hasFullVersion()自身は、キャッシュの読み取り失敗時など判定不能な
//   場合は必ずfalse(未購入)を返す。この2つの組み合わせにより、どちらの
//   判定が失敗しても「誤って完全版を解放してしまう」方向には倒れない。
// ・本段階(2A)では実際の課金プラグインを統合しない。purchaseFullVersion()・
//   restorePurchases()・refreshFromStore()はモック実装で、実際の決済は
//   行わない。
// ==========================================================
const EntitlementModule = (() => {
  const SCHEMA_VERSION = 1;

  function hasCapacitorGlobal() {
    try {
      return typeof window !== "undefined" && typeof window.Capacitor !== "undefined";
    } catch (e) {
      return false;
    }
  }

  function isNativeApp() {
    if (!hasCapacitorGlobal()) return false;
    try {
      return !!(
        window.Capacitor &&
        typeof window.Capacitor.isNativePlatform === "function" &&
        window.Capacitor.isNativePlatform()
      );
    } catch (e) {
      // window.Capacitorは存在するが判定に失敗した曖昧な状態。
      // Web(無料)側には倒さず、native(要判定)側として扱う。
      return true;
    }
  }

  function readEntitlementCache() {
    try {
      const raw = localStorage.getItem(PURCHASE_ENTITLEMENT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function writeEntitlementCache(data) {
    try {
      localStorage.setItem(PURCHASE_ENTITLEMENT_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  function hasFullVersion() {
    if (!isNativeApp()) return true;
    try {
      const cached = readEntitlementCache();
      return !!(cached && cached.unlocked === true);
    } catch (e) {
      return false; // fail-closed: 判定できない場合は未購入扱い
    }
  }

  function buildEntitlementRecord(unlocked, source, extra) {
    return Object.assign(
      {
        schemaVersion: SCHEMA_VERSION,
        unlocked: !!unlocked,
        source: source || "unknown",
        lastVerifiedAt: new Date().toISOString(),
        productId: null,
        transactionId: null,
      },
      extra || {}
    );
  }

  // --- 第2段階A: モック実装(課金プラグイン未統合) ---
  function refreshFromStore() {
    return Promise.resolve({ ok: true, mocked: true });
  }

  function purchaseFullVersion() {
    return Promise.resolve({ ok: false, reason: "not_implemented_yet", mocked: true });
  }

  function restorePurchases() {
    return Promise.resolve({ ok: false, reason: "not_implemented_yet", mocked: true });
  }

  function showLockedNotice(message) {
    try {
      const modal = document.getElementById("paywall-modal");
      if (!modal) return;
      const text = document.getElementById("paywall-modal-text");
      if (text && message) text.textContent = message;
      modal.classList.remove("hidden");
      const closeBtn = document.getElementById("paywall-modal-close");
      if (closeBtn) {
        const onClose = () => {
          modal.classList.add("hidden");
          closeBtn.removeEventListener("click", onClose);
        };
        closeBtn.addEventListener("click", onClose);
      }
    } catch (e) {
      /* noop */
    }
  }

  return {
    isNativeApp,
    hasFullVersion,
    refreshFromStore,
    purchaseFullVersion,
    restorePurchases,
    showLockedNotice,
    buildEntitlementRecord,
    readEntitlementCache,
    writeEntitlementCache,
  };
})();
