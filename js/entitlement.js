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
// ・応答と通知の前後が入れ替わっても、古い情報で新しい状態を上書きしない。
//   順序の規則は「権利の反映順序」の項を参照。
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
  // Info.plistのWFQFullVersionProductIDと同じ値にする(一致は専用テストで検査)
  const FULL_VERSION_PRODUCT_ID = "com.prototype.wfqapp.fullversion";
  const QUERY_TIMEOUT_MS = 10000;
  const RETRY_DELAYS_MS = [2000, 10000, 30000];
  // 承認待ちの間、購入の再申請を止める時間。却下はStoreKitから通知されない
  // ため、永久には止めない
  const PENDING_HOLD_MS = 5 * 60 * 1000;
  // 購入・復元の応答がこの時間届かなければ、画面の操作だけを再び可能にする
  const OPERATION_STALL_MS = 5 * 60 * 1000;
  const LEGACY_PRICE_LABEL = "¥400";

  // ストアが検証した権利。applyEvidence()以外からは変更しない
  let verifiedOwned = false;
  let ownedTransactionId = null;
  // "web" | "unsupported" | "checking" | "owned" | "not_owned"
  // | "unverified"(購入情報はあるが検証できない) | "error"(確認できない)
  let entitlementStatus = "checking";
  // "idle" | "loading" | "ready" | "error"
  let productStatus = "idle";
  let product = null;
  // 実行中の購入・復元。{ name, 開始時点の各番号 } または null
  let activeOperation = null;
  let pendingSince = null;

  // ---- 権利の反映順序 ----
  // ・確定情報(所有・未購入・取消)を反映するたびにevidenceVersionを進める。
  // ・問い合わせの応答は、自分が最後に始めた問い合わせで、かつ開始後に別の
  //   確定情報が反映されていない場合だけ使う。
  // ・購入・復元の結果は、開始後に届いた確定情報と照合する。同じ取引の取消は
  //   所有より優先し、取引を特定しない「未購入」は検証済みの取引を覆さない。
  //   食い違いがあれば、最新の状態を問い合わせ直す。
  let evidenceVersion = 0;
  let ownedVersion = 0;
  const revokedVersions = new Map(); // 取引ID → 取消を反映した時点の番号
  let querySeq = 0;
  let refreshInFlight = null;
  let recheckQueued = false;
  let retryCount = 0;
  let retryTimer = null;
  let productSeq = 0;
  let productInFlight = null;
  let subscribedPlugin = null;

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

  const isNonEmptyString = (value) => typeof value === "string" && value.trim() !== "";

  // ネイティブ側の判定結果を厳密に検査する。別の商品・矛盾・欠落がある
  // ものはnull(=確認できなかった)とし、解放にも失効にも使わない。
  // 署名の検証はStoreKitが行う。ここでの検査はその代わりではない
  function parseEntitlement(payload) {
    if (!payload || typeof payload !== "object") return null;
    if (payload.productId !== FULL_VERSION_PRODUCT_ID) return null;
    const hasTransaction = isNonEmptyString(payload.transactionId);
    const transactionId = hasTransaction ? payload.transactionId : null;
    if (payload.entitled === true && payload.verified === true) {
      return payload.reason === "owned" && hasTransaction ? { state: "owned", transactionId } : null;
    }
    if (payload.entitled !== false || payload.verified !== false) return null;
    if (payload.reason === "none") return hasTransaction ? null : { state: "none", transactionId };
    if (payload.reason === "revoked") return hasTransaction ? { state: "revoked", transactionId } : null;
    if (payload.reason === "unverified") return { state: "unverified", transactionId };
    return null;
  }

  function setEntitlementState(owned, status) {
    const changed = verifiedOwned !== owned || entitlementStatus !== status;
    verifiedOwned = owned;
    entitlementStatus = status;
    if (changed) notify(entitlementChangeListeners);
  }

  // 確定情報(owned / none / revoked)を反映する唯一の場所
  function applyEvidence(evidence) {
    const owned = evidence.state === "owned";
    evidenceVersion += 1;
    if (owned) {
      ownedVersion = evidenceVersion;
      revokedVersions.delete(evidence.transactionId);
      pendingSince = null;
    } else if (evidence.state === "revoked") {
      revokedVersions.set(evidence.transactionId, evidenceVersion);
    }
    ownedTransactionId = owned ? evidence.transactionId : null;
    retryCount = 0;
    clearTimeout(retryTimer);
    setEntitlementState(owned, owned ? "owned" : "not_owned");
  }

  // 確認できなかった場合。検証済みの権利は維持し、回数を限って確認し直す
  function markCheckFailed(status) {
    if (!verifiedOwned) setEntitlementState(false, status || "error");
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
    querySeq += 1;
    const seq = querySeq;
    const startVersion = evidenceVersion;
    const isCurrent = () => seq === querySeq && startVersion === evidenceVersion;
    let timedOut = false;
    const settled = invoke(plugin, "getEntitlement").then(
      (payload) => {
        if (!isCurrent()) return { ok: true, superseded: true };
        const evidence = parseEntitlement(payload);
        if (evidence && evidence.state !== "unverified") {
          applyEvidence(evidence);
          return { ok: true };
        }
        if (!timedOut) markCheckFailed(evidence ? "unverified" : "error");
        return { ok: false, reason: evidence ? "unverified" : "invalid_response" };
      },
      (err) => {
        if (!timedOut && isCurrent()) markCheckFailed();
        return { ok: false, reason: errorCode(err) };
      }
    );
    // 時間切れの後に届いた応答も、次の問い合わせを始める前で、情報が古く
    // なっていなければ反映される
    return withTimeout(settled, () => {
      timedOut = true;
      if (isCurrent()) markCheckFailed();
      return { ok: false, reason: "timeout" };
    });
  }

  // 現在の購入権利をストアに問い合わせる。force=trueは、実行中の問い合わせを
  // 無効にして始め直す(ネイティブからの再確認要求など)
  function refreshFromStore(force) {
    if (!isNativeApp()) return Promise.resolve({ ok: true });
    const plugin = getStorePlugin();
    if (!plugin) {
      const reason = missingPluginReason();
      if (reason === "unsupported_platform") setEntitlementState(verifiedOwned, "unsupported");
      else markCheckFailed();
      return Promise.resolve({ ok: false, reason });
    }
    subscribeToChanges(plugin);
    if (refreshInFlight && force !== true) return refreshInFlight;
    // これから始める問い合わせは、予約済みの再確認を兼ねる
    recheckQueued = false;
    const current = startEntitlementQuery(plugin).then((result) => {
      if (refreshInFlight === current) {
        refreshInFlight = null;
        if (recheckQueued) refreshFromStore();
      }
      return result;
    });
    refreshInFlight = current;
    return current;
  }

  // 「いまの状態」を確認し直す。問い合わせの実行中なら、その応答は要求より
  // 前の状態かもしれないため、終わった後に1回だけ確認する(要求が重なっても1回)
  function requestRecheck() {
    if (refreshInFlight) recheckQueued = true;
    else refreshFromStore();
  }

  function parseProduct(payload) {
    if (!payload || typeof payload !== "object") return null;
    if (payload.productId !== FULL_VERSION_PRODUCT_ID) return null;
    if (!isNonEmptyString(payload.displayPrice)) return null;
    return { displayPrice: payload.displayPrice };
  }

  function setProduct(nextProduct, status) {
    product = nextProduct;
    productStatus = status;
    notify(storeStateListeners);
  }

  // 商品情報(表示価格)をストアから取得する。取得済みでも取り直し、
  // 失敗した場合は古い価格を残さない。後から始めた取得がある場合、
  // 先に始めた取得の応答は(届く順序によらず)使わない
  function loadProduct(force) {
    const plugin = isNativeApp() ? getStorePlugin() : null;
    if (!plugin) {
      if (isNativeApp() && isIosPlatform()) setProduct(null, "error");
      return Promise.resolve({ ok: false, reason: missingPluginReason() });
    }
    if (productInFlight && force !== true) return productInFlight;
    productSeq += 1;
    const seq = productSeq;
    if (!product) setProduct(null, "loading");
    let timedOut = false;
    const settled = invoke(plugin, "getProduct").then(
      (payload) => {
        if (seq !== productSeq) return { ok: false, reason: "superseded" };
        const parsed = parseProduct(payload);
        if (parsed || !timedOut) setProduct(parsed, parsed ? "ready" : "error");
        return parsed ? { ok: true } : { ok: false, reason: "invalid_response" };
      },
      (err) => {
        if (!timedOut && seq === productSeq) setProduct(null, "error");
        return { ok: false, reason: errorCode(err) };
      }
    );
    const current = withTimeout(settled, () => {
      timedOut = true;
      if (seq === productSeq) setProduct(null, "error");
      return { ok: false, reason: "timeout" };
    }).then((result) => {
      if (productInFlight === current) productInFlight = null;
      return result;
    });
    productInFlight = current;
    return current;
  }

  // 購入・復元が「権利あり」を返した場合
  function settleOwnedResult(operation, result) {
    const evidence = parseEntitlement(result.entitlement);
    if (!evidence || evidence.state !== "owned") {
      requestRecheck();
      return { ok: false, reason: "verification_failed" };
    }
    if ((revokedVersions.get(evidence.transactionId) || 0) > operation.startVersion) {
      // 処理中に同じ取引の取消が届いている。この結果は取消より前のもの
      requestRecheck();
      return { ok: false, reason: "revoked" };
    }
    const conflicted = evidenceVersion !== operation.startVersion && !verifiedOwned;
    applyEvidence(evidence);
    if (conflicted) requestRecheck();
    return { ok: true, status: result.status };
  }

  // 復元が「権利なし」を返した場合
  function settleNothingToRestore(operation, result) {
    const evidence = parseEntitlement(result.entitlement);
    if (!evidence || evidence.state === "owned" || evidence.state === "unverified") {
      // 応答が不正、または検証できない。未購入とは断定しない
      if (!verifiedOwned) setEntitlementState(false, "unverified");
      requestRecheck();
      return { ok: false, reason: "verification_failed" };
    }
    const reason = evidence.state === "revoked" ? "revoked" : "nothing_to_restore";
    const ownedDuringOperation = verifiedOwned && ownedVersion > operation.startVersion;
    const sameTransaction = evidence.state === "revoked" && evidence.transactionId === ownedTransactionId;
    if (ownedDuringOperation && !sameTransaction) {
      requestRecheck();
      return { ok: false, reason };
    }
    applyEvidence(evidence);
    return { ok: false, reason };
  }

  function settlePriceChanged(operation, result) {
    const parsed = parseProduct(result.product);
    if (productSeq === operation.startProductSeq && parsed) {
      productSeq += 1; // 取得中の古い価格を無効にする
      productInFlight = null;
      setProduct(parsed, "ready");
    } else {
      // 処理中に価格を取得し直しているため、どちらが新しいか分からない
      loadProduct(true);
    }
    return { ok: false, reason: "price_changed" };
  }

  function settleOperation(operation, result) {
    const status = result && typeof result === "object" ? result.status : null;
    let outcome;
    if (status === "purchased" || status === "already_owned" || status === "restored") {
      outcome = settleOwnedResult(operation, result);
    } else if (status === "nothing_to_restore") {
      outcome = settleNothingToRestore(operation, result);
    } else if (status === "price_changed") {
      outcome = settlePriceChanged(operation, result);
    } else if (status === "cancelled" || status === "pending") {
      outcome = { ok: false, reason: status };
    } else {
      outcome = { ok: false, reason: status === "failed" ? errorCode(result) : "store_error" };
      if (outcome.reason === "verification_failed" || outcome.reason === "revoked") requestRecheck();
    }
    // 処理中に別の経路(承認の通知など)で購入済みと確定していれば、遅れて
    // 届いた「キャンセル」「対象なし」などの結果は案内しない
    if (!outcome.ok && verifiedOwned && ownedVersion > operation.startVersion) {
      outcome = { ok: true, status: operation.name === "restore" ? "restored" : "already_owned" };
    }
    if (operation.name === "purchase") pendingSince = outcome.reason === "pending" ? Date.now() : null;
    return outcome;
  }

  // 購入・復元の共通処理。同時に1つだけ実行し、解放は検証済みの権利が
  // 返ってきた場合にだけ行う
  function runStoreOperation(name, options) {
    const plugin = getStorePlugin();
    if (!plugin) return Promise.resolve({ ok: false, reason: missingPluginReason() });
    if (activeOperation) return Promise.resolve({ ok: false, reason: "in_progress" });
    const operation = { name, startVersion: evidenceVersion, startProductSeq: productSeq };
    activeOperation = operation;
    notify(storeStateListeners);
    const release = () => {
      if (activeOperation !== operation) return;
      activeOperation = null;
      notify(storeStateListeners);
    };
    return new Promise((resolve) => {
      // 応答が無いまま操作不能になることを防ぐ。ネイティブ側の処理は止めず
      // (二重実行はネイティブ側でも拒否される)、遅れて届いた結果は反映する
      const stallTimer = setTimeout(() => {
        release();
        requestRecheck();
        resolve({ ok: false, reason: "no_response" });
      }, OPERATION_STALL_MS);
      invoke(plugin, name, options).then(
        (result) => settleOperation(operation, result),
        (err) => settleOperation(operation, { status: "failed", code: errorCode(err) })
      ).then((outcome) => {
        clearTimeout(stallTimer);
        release();
        resolve(outcome);
      });
    });
  }

  function isPurchasePending() {
    if (pendingSince === null) return false;
    const elapsed = Date.now() - pendingSince;
    return elapsed >= 0 && elapsed < PENDING_HOLD_MS;
  }

  function purchaseFullVersion() {
    if (!isNativeApp()) return Promise.resolve({ ok: false, reason: "web" });
    if (verifiedOwned) return Promise.resolve({ ok: true, status: "already_owned" });
    if (isPurchasePending()) {
      // 承認待ちの申請を重ねない。承認済みなら、この確認で解放される
      requestRecheck();
      return Promise.resolve({ ok: false, reason: "pending_hold" });
    }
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
      operation: activeOperation ? activeOperation.name : null,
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
    const evidence = parseEntitlement(payload);
    if (evidence && evidence.state !== "unverified") applyEvidence(evidence);
    else refreshFromStore(true);
  }

  function subscribeToChanges(plugin) {
    if (subscribedPlugin === plugin) return;
    subscribedPlugin = plugin;
    try {
      plugin.addListener("entitlementChanged", handleNativeChange);
    } catch (e) {
      /* noop: 通知が使えなくても、復帰時の再確認で検知できる */
    }
  }

  function recheck() {
    retryCount = 0;
    requestRecheck();
  }

  function startStoreSync() {
    if (!isNativeApp()) return;
    // 問い合わせより先に通知を登録し、その間の変化を取りこぼさない
    refreshFromStore();
    loadProduct();
    // iOSでプラグインの準備が遅れた場合も、再試行や復帰時に回復できるように
    // する。課金プラグインが無い環境(Android版)では監視しない
    if (!getStorePlugin() && !isIosPlatform()) return;
    window.addEventListener("focus", recheck);
    window.addEventListener("online", () => {
      recheck();
      if (!product) loadProduct(true);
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
