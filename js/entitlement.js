// ==========================================================
// 購入権利(entitlement)の共通管理モジュール
// 販売・課金対応 第4段階A(iOS版StoreKit 2連携)。
//
// 設計方針:
// ・Web版は常に全機能無料(window.Capacitorが存在しない=isNativeApp()はfalse)。
// ・ネイティブ版は、ストアが検証した購入権利をネイティブ側から受け取った
//   場合のみhasFullVersion()がtrueを返す。権利はメモリ上のverifiedOwnedに
//   だけ保持し、localStorageには保存も参照もしない(旧段階の
//   PURCHASE_ENTITLEMENT_KEYに何が書かれていても解放されない)。
//   起動のたびに問い合わせ直すが、StoreKitは端末内の署名付き取引から
//   判定するため、オフラインでも購入済みの利用者は解放される。
// ・「権利が無い」という回答と「確認できなかった」(通信エラー・応答なし・
//   不正な応答)を区別する。確認できなかっただけなら、このセッションで
//   検証済みの権利は取り消さず、未検証の権利を解放することもしない。
// ・fail-closed: isNativeApp()の判定が曖昧な場合(window.Capacitorは存在する
//   がisNativePlatform()が未定義・例外を投げる等)は、native側に倒す(true)。
//   「Web版は常に無料」というショートカットが、ブリッジ初期化異常時に
//   全機能を誤って解放することを防ぐため。isNativePlatform()が明示的に
//   falseを返した場合だけは、Capacitor自身のWeb判定として信頼する。
// ・window.__WFQ_APP_DISTRIBUTION__ === true(app/assemble_www.shがアプリ
//   配布物にだけ注入する)の場合は、window.Capacitorの状態によらずnative扱い。
// ・課金プラグインが無いネイティブ環境(現時点のAndroid版)は未購入のまま
//   動作し、購入・復元はunsupported_platformを返す。
// ・本番コードにはモックの購入処理を置かない。テスト用の偽ブリッジは
//   tests/_storekit_bridge_stub.jsにだけ存在し、アプリには同梱されない。
// ==========================================================
const EntitlementModule = (() => {
  const FREE_ENCYCLOPEDIA_COUNTRY_IDS = [
    "jp", "cn", "kr", "in", "th", "fr", "gb", "de", "it", "es",
    "eg", "za", "ke", "ma", "mg", "us", "ca", "mx", "cu", "jm",
    "br", "ar", "cl", "pe", "co", "au", "nz", "fj", "pg", "ws",
  ];

  function isEncyclopediaCountryFreeAllowed(id) {
    return FREE_ENCYCLOPEDIA_COUNTRY_IDS.indexOf(id) !== -1;
  }

  function hasExplicitAppDistributionFlag() {
    try {
      return typeof window !== "undefined" && window.__WFQ_APP_DISTRIBUTION__ === true;
    } catch (e) {
      return false;
    }
  }

  function hasCapacitorGlobal() {
    try {
      return typeof window !== "undefined" && typeof window.Capacitor !== "undefined";
    } catch (e) {
      // window.Capacitorの読み取り自体が例外を投げる曖昧な状態。
      // 「存在しない(確実にWeb)」とは判定できないため、isNativeApp()が
      // Web側に倒れないよう、存在する(native側で要判定)として扱う。
      return true;
    }
  }

  function isNativeApp() {
    if (hasExplicitAppDistributionFlag()) return true;
    if (!hasCapacitorGlobal()) return false;
    try {
      if (typeof window.Capacitor.isNativePlatform !== "function") {
        // window.Capacitorは存在するがisNativePlatformが未定義・呼び出し
        // 不能。ブリッジが壊れている曖昧な状態であり、Web(無料)側には
        // 倒さずnative(要判定)側として扱う。
        return true;
      }
      // 販売・課金対応 第2段階A 独立点検対応: isNativePlatform()は本来
      // 厳密なbooleanを返す契約だが、ブリッジの実装次第ではundefined・null・
      // 0等の曖昧な値を返す余地がある。!!による型変換はこれらの値をすべて
      // falseに丸めてしまい(!!undefined===false)、window.Capacitorが存在する
      // =ネイティブ環境であるにもかかわらずWeb(全機能無料)側へ誤って
      // 解放してしまう。上記コメント(13〜16行目)が元々意図していた
      // 「明示的に厳密なfalseを返した場合だけをWebとして信頼する」契約に
      // 実装を合わせ、それ以外の戻り値(true・曖昧な値いずれも)はnative側
      // (要判定)として扱う
      const result = window.Capacitor.isNativePlatform();
      if (result === false) return false;
      return true;
    } catch (e) {
      // window.Capacitorは存在するが判定に失敗した曖昧な状態。
      // Web(無料)側には倒さず、native(要判定)側として扱う。
      return true;
    }
  }

  // ==========================================================
  // ストア連携(app/ios/App/App/WFQStoreKitPlugin.swift)
  // ==========================================================
  const STORE_PLUGIN_NAME = "WFQStoreKit";
  const QUERY_TIMEOUT_MS = 10000;
  const RETRY_DELAYS_MS = [2000, 10000, 30000];
  const LEGACY_PRICE_LABEL = "¥400";

  // ストアが検証した権利。applyEntitlement()以外からは変更しない
  let verifiedOwned = false;
  // "web" | "unsupported" | "checking" | "owned" | "not_owned" | "error"
  let entitlementStatus = "checking";
  // "idle" | "loading" | "ready" | "error"
  let productStatus = "idle";
  let product = null;
  // 実行中の操作。null | "purchase" | "restore"
  let activeOperation = null;
  // 新しい確定情報を反映するたびに増やす。問い合わせ開始時の値と違って
  // いれば、その応答は古い情報なので捨てる(購入完了の直後に、購入前に
  // 始めた問い合わせの「未購入」が届いて再ロックされることを防ぐ)
  let epoch = 0;
  let refreshInFlight = null;
  let retryCount = 0;
  let retryTimer = null;
  let productInFlight = null;

  const entitlementChangeListeners = [];
  const storeStateListeners = [];

  function onEntitlementChange(callback) {
    if (typeof callback === "function") entitlementChangeListeners.push(callback);
  }

  // 価格の取得状況や購入処理の進行状況など、権利以外の変化の通知
  function onStoreStateChange(callback) {
    if (typeof callback === "function") storeStateListeners.push(callback);
  }

  function notify(listeners) {
    listeners.forEach((cb) => {
      try {
        cb();
      } catch (e) {
        /* noop: 1つのリスナーの例外で他のリスナー・検知処理を止めない */
      }
    });
  }

  function getStorePlugin() {
    try {
      const plugin = window.Capacitor.Plugins[STORE_PLUGIN_NAME];
      return plugin && typeof plugin.getEntitlement === "function" ? plugin : null;
    } catch (e) {
      return null;
    }
  }

  function isIosPlatform() {
    try {
      return window.Capacitor.getPlatform() === "ios";
    } catch (e) {
      return false;
    }
  }

  function missingPluginReason() {
    return isIosPlatform() ? "bridge_unavailable" : "unsupported_platform";
  }

  function invoke(plugin, method, options) {
    try {
      return Promise.resolve(plugin[method](options || {}));
    } catch (e) {
      return Promise.reject(e);
    }
  }

  function errorCode(err) {
    return err && typeof err.code === "string" && err.code ? err.code : "store_error";
  }

  function withTimeout(promise, onTimeout) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(onTimeout()), QUERY_TIMEOUT_MS);
      promise.then((value) => {
        clearTimeout(timer);
        resolve(value);
      });
    });
  }

  // ネイティブ側の判定結果を厳密に検査する。形が違うものはnull
  // (=確認できなかった)とし、解放にも失効にも使わない
  function parseEntitlement(payload) {
    if (!payload || typeof payload !== "object") return null;
    if (payload.entitled === false) return { entitled: false };
    if (payload.entitled === true && payload.verified === true
      && typeof payload.productId === "string" && payload.productId
      && typeof payload.transactionId === "string" && payload.transactionId) {
      return { entitled: true };
    }
    return null;
  }

  function setEntitlementState(owned, status) {
    const changed = verifiedOwned !== owned || entitlementStatus !== status;
    verifiedOwned = owned;
    entitlementStatus = status;
    if (changed) notify(entitlementChangeListeners);
  }

  function applyEntitlement(entitled) {
    epoch += 1;
    retryCount = 0;
    clearTimeout(retryTimer);
    setEntitlementState(entitled, entitled ? "owned" : "not_owned");
  }

  function markCheckFailed() {
    if (!verifiedOwned) setEntitlementState(false, "error");
    if (retryCount >= RETRY_DELAYS_MS.length) return;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => { refreshFromStore(); }, RETRY_DELAYS_MS[retryCount]);
    retryCount += 1;
  }

  function hasFullVersion() {
    if (!isNativeApp()) return true;
    return verifiedOwned === true;
  }

  function startEntitlementQuery(plugin) {
    const startEpoch = epoch;
    const settled = invoke(plugin, "getEntitlement").then(
      (payload) => {
        if (startEpoch !== epoch) return { ok: true, superseded: true };
        const result = parseEntitlement(payload);
        if (!result) {
          markCheckFailed();
          return { ok: false, reason: "invalid_response" };
        }
        applyEntitlement(result.entitled);
        return { ok: true };
      },
      (err) => {
        if (startEpoch === epoch) markCheckFailed();
        return { ok: false, reason: errorCode(err) };
      }
    );
    // 時間切れの後に届いた応答も、情報が古くなっていなければ反映される
    return withTimeout(settled, () => {
      if (startEpoch === epoch) markCheckFailed();
      return { ok: false, reason: "timeout" };
    });
  }

  // 現在の購入権利をストアに問い合わせる。force=trueは、実行中の問い合わせの
  // 後で状態が変わった可能性がある場合(ネイティブからの再確認要求)に使う
  function refreshFromStore(force) {
    if (!isNativeApp()) return Promise.resolve({ ok: true });
    const plugin = getStorePlugin();
    if (!plugin) {
      const reason = missingPluginReason();
      setEntitlementState(verifiedOwned, reason === "unsupported_platform" ? "unsupported" : "error");
      return Promise.resolve({ ok: false, reason });
    }
    if (refreshInFlight && force !== true) return refreshInFlight;
    if (force === true) epoch += 1;
    const current = startEntitlementQuery(plugin).then((result) => {
      if (refreshInFlight === current) refreshInFlight = null;
      return result;
    });
    refreshInFlight = current;
    return current;
  }

  function parseProduct(payload) {
    if (!payload || typeof payload !== "object") return null;
    if (typeof payload.displayPrice !== "string" || !payload.displayPrice.trim()) return null;
    return { displayPrice: payload.displayPrice };
  }

  function setProduct(nextProduct, status) {
    product = nextProduct;
    productStatus = status;
    notify(storeStateListeners);
  }

  // 商品情報(表示価格)をストアから取得する。取得済みでも取り直し、
  // 失敗した場合は古い価格を残さない
  function loadProduct() {
    const plugin = isNativeApp() ? getStorePlugin() : null;
    if (!plugin) {
      if (isNativeApp() && isIosPlatform()) setProduct(null, "error");
      return Promise.resolve({ ok: false, reason: missingPluginReason() });
    }
    if (productInFlight) return productInFlight;
    if (!product) setProduct(null, "loading");
    let timedOut = false;
    const settled = invoke(plugin, "getProduct").then(
      (payload) => {
        const parsed = parseProduct(payload);
        if (timedOut && !parsed) return null;
        setProduct(parsed, parsed ? "ready" : "error");
        return parsed ? { ok: true } : { ok: false, reason: "invalid_response" };
      },
      (err) => {
        if (!timedOut) setProduct(null, "error");
        return { ok: false, reason: errorCode(err) };
      }
    );
    productInFlight = withTimeout(settled, () => {
      timedOut = true;
      setProduct(null, "error");
      return { ok: false, reason: "timeout" };
    }).then((result) => {
      productInFlight = null;
      return result;
    });
    return productInFlight;
  }

  // 購入・復元の共通処理。同時に1つだけ実行し、解放は検証済みの権利が
  // 返ってきた場合にだけ行う
  function runStoreOperation(name, options) {
    const plugin = getStorePlugin();
    if (!plugin) return Promise.resolve({ ok: false, reason: missingPluginReason() });
    if (activeOperation) return Promise.resolve({ ok: false, reason: "in_progress" });
    activeOperation = name;
    notify(storeStateListeners);
    return invoke(plugin, name, options).then(
      (result) => {
        const status = result && typeof result === "object" ? result.status : null;
        if (status === "purchased" || status === "already_owned" || status === "restored") {
          const entitlement = parseEntitlement(result.entitlement);
          if (!entitlement || !entitlement.entitled) return { ok: false, reason: "verification_failed" };
          applyEntitlement(true);
          return { ok: true, status };
        }
        if (status === "nothing_to_restore") {
          const entitlement = parseEntitlement(result.entitlement);
          if (entitlement && !entitlement.entitled) applyEntitlement(false);
          return { ok: false, reason: status };
        }
        if (status === "price_changed") {
          const parsed = parseProduct(result.product);
          setProduct(parsed, parsed ? "ready" : "error");
          return { ok: false, reason: status };
        }
        if (status === "cancelled" || status === "pending") return { ok: false, reason: status };
        return { ok: false, reason: status === "failed" ? errorCode(result) : "store_error" };
      },
      (err) => ({ ok: false, reason: errorCode(err) })
    ).then((outcome) => {
      activeOperation = null;
      notify(storeStateListeners);
      return outcome;
    });
  }

  function purchaseFullVersion() {
    if (!isNativeApp()) return Promise.resolve({ ok: false, reason: "web" });
    if (verifiedOwned) return Promise.resolve({ ok: true, status: "already_owned" });
    if (getStorePlugin() && !product) return Promise.resolve({ ok: false, reason: "price_unavailable" });
    return runStoreOperation("purchase", product ? { expectedDisplayPrice: product.displayPrice } : {});
  }

  function restorePurchases() {
    if (!isNativeApp()) return Promise.resolve({ ok: false, reason: "web" });
    return runStoreOperation("restore");
  }

  // 完全版の表示価格。ストア連携がある環境では、ストアから取得した価格だけを
  // 返す(未取得ならnull)。固定の価格を返すのは、購入処理が存在しない環境のみ
  function getFullVersionPriceLabel() {
    if (isNativeApp() && (getStorePlugin() || isIosPlatform())) {
      return product ? product.displayPrice : null;
    }
    return LEGACY_PRICE_LABEL;
  }

  function getStoreState() {
    return {
      entitlement: isNativeApp() ? entitlementStatus : "web",
      product: productStatus,
      operation: activeOperation,
    };
  }

  // マージ前UI修正: 以前はshowLockedNotice()が呼ばれるたびに
  // closeBtn/compareBtnへ新しいイベントリスナーを追加していたため、
  // 1回も閉じられないまま別の有料機能をタップしてこの関数が再度呼ばれる
  // (例: 謎解き→七不思議と連続でロック機能をタップする)と、同じボタンに
  // リスナーが際限なく蓄積していた。ボタンの開閉処理はモジュール読み込み
  // 時に一度だけ登録し、showLockedNotice()自体はメッセージの差し替えと
  // 表示(hidden解除)だけを行うようにする
  let paywallModalListenersReady = false;
  function ensurePaywallModalListeners() {
    if (paywallModalListenersReady) return;
    const modal = document.getElementById("paywall-modal");
    if (!modal) return;
    const closeBtn = document.getElementById("paywall-modal-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        modal.classList.add("hidden");
      });
    }
    // 販売・課金対応 第3段階: 「無料版と完全版の違いを見る」リンク。
    // 無料機能の利用中は本関数自体が呼ばれないため、ここに到達する
    // のは常に有料機能選択時のみ(強制表示にはならない)。
    const compareBtn = document.getElementById("paywall-modal-compare");
    if (compareBtn) {
      compareBtn.addEventListener("click", () => {
        modal.classList.add("hidden");
        if (typeof window.openPurchaseCompareScreen === "function") {
          window.openPurchaseCompareScreen();
        } else if (typeof window.showScreen === "function") {
          window.showScreen("screen-purchase-compare");
        }
      });
    }
    paywallModalListenersReady = true;
  }

  function showLockedNotice(message) {
    try {
      const modal = document.getElementById("paywall-modal");
      if (!modal) return;
      const text = document.getElementById("paywall-modal-text");
      if (text && message) text.textContent = message;
      ensurePaywallModalListeners();
      modal.classList.remove("hidden");
      // 起動直後の確認が終わっていない・失敗していた場合に備えて確認し直す。
      // 購入済みと分かれば、この案内は自動的に閉じる(js/app.js)
      refreshFromStore();
    } catch (e) {
      /* noop */
    }
  }

  // ==========================================================
  // 権利変化の検知。①ネイティブ側からの通知(承認待ち購入の承認・返金・
  // 別端末での購入・バックグラウンドからの復帰) ②画面の復帰 ③再接続
  // ==========================================================
  function handleNativeChange(payload) {
    const result = parseEntitlement(payload);
    if (result) applyEntitlement(result.entitled);
    else refreshFromStore(true);
  }

  function recheck() {
    retryCount = 0;
    refreshFromStore();
  }

  function startStoreSync() {
    if (!isNativeApp()) return;
    const plugin = getStorePlugin();
    if (plugin) {
      try {
        // 問い合わせより先に登録し、その間の変化を取りこぼさない
        plugin.addListener("entitlementChanged", handleNativeChange);
      } catch (e) {
        /* noop: 通知が使えなくても、復帰時の再確認で検知できる */
      }
    }
    refreshFromStore();
    loadProduct();
    if (!plugin) return;
    window.addEventListener("focus", recheck);
    window.addEventListener("online", () => {
      recheck();
      if (!product) loadProduct();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") recheck();
    });
  }

  try {
    startStoreSync();
  } catch (e) {
    /* noop: 確認を始められない場合は未購入のまま(解放方向には倒れない) */
  }

  return {
    isNativeApp,
    hasFullVersion,
    isEncyclopediaCountryFreeAllowed,
    getFullVersionPriceLabel,
    getStoreState,
    refreshFromStore,
    loadProduct,
    purchaseFullVersion,
    restorePurchases,
    showLockedNotice,
    onEntitlementChange,
    onStoreStateChange,
  };
})();
