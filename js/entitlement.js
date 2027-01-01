// ==========================================================
// 購入権利(entitlement)の共通管理モジュール
// 販売・課金対応 第4段階A(iOS版StoreKit 2連携)。
//
// 設計方針:
// ・Web版は常に全機能無料(window.Capacitorが存在しない=isNativeApp()はfalse)。
// ・ネイティブ版は、ストアが検証した購入権利をネイティブ側から受け取った
//   場合のみhasFullVersion()がtrueを返す。権利はメモリ上のconfirmedStateに
//   だけ保持し、localStorageには保存も参照もしない(旧段階の
//   PURCHASE_ENTITLEMENT_KEYに何が書かれていても解放されない)。
//   起動のたびに問い合わせ直すが、StoreKitは端末内の署名付き取引から
//   判定するため、オフラインでも購入済みの利用者は解放される。
// ・「権利が無い」という回答と「確認できなかった」(通信エラー・応答なし・
//   不正な応答)を区別する。確認できなかっただけなら、このセッションで
//   検証済みの権利は取り消さず、未検証の権利を解放することもしない。
// ・応答と通知の前後が入れ替わっても、古い情報で新しい状態を上書きしない。
//   新旧はネイティブ側が付けた通し番号だけで判断する(「権利の反映順序」の項)。
// ・権利の状態と、購入・復元の操作の成否は別々に扱う。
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
  // 承認待ちの間、購入の再申請を止める時間。StoreKitの仕様ではなく、申請の
  // 重複を防ぐための独自の待ち時間。却下されてもアプリには何も届かない
  // (Apple "Testing Ask to Buy in Xcode")ため、永久には止めない
  const PENDING_HOLD_MS = 5 * 60 * 1000;
  // 購入・復元の応答がこの時間届かなければ、画面の操作だけを再び可能にする
  const OPERATION_STALL_MS = 5 * 60 * 1000;
  const LEGACY_PRICE_LABEL = "¥400";

  // ストアが検証した権利。applySnapshot()以外からは変更しない
  // "owned" | "none"(未購入) | "revoked"(返金・取消) | null(未確認)
  let confirmedState = null;
  // "web" | "unsupported" | "checking" | "owned" | "not_owned"
  // | "unverified"(購入情報はあるが検証できない) | "error"(確認できない)
  let entitlementStatus = "checking";
  // "idle" | "loading" | "ready" | "error"
  let productStatus = "idle";
  let product = null;
  // 実行中の購入・復元。{ name, startProductSeq } または null
  let activeOperation = null;
  let pendingSince = null;

  // ---- 権利の反映順序 ----
  // どの情報が新しいかを知っているのは、StoreKitの署名日時を読めるネイティブ側
  // だけ。ネイティブ側は判定のたびに通し番号(revision)を1ずつ増やして付ける。
  // ・通知・照会・購入・復元のどれで届いても、反映済みより大きい番号の判定だけを
  //   採用する。届いた順序や取引IDからは新旧を推測しない。
  // ・番号の無い判定や不正な判定は採用せず、いまの状態を保ったまま確認し直す。
  let appliedRevision = 0;
  // 通信が復旧した回数。復旧前に始めた照会の応答は使わず、照会し直す
  let reconnectCount = 0;
  let querySeq = 0;
  let refreshInFlight = null;
  let recheckQueued = false;
  // 反映しなかった判定の番号。実行中の照会でこれより新しい判定が得られなければ、
  // もう1回照会する
  let skippedRevision = 0;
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

  // StoreKitの取引ID(符号なし64ビット整数)の正規の10進表記。Xcodeのテスト環境
  // では"0"から始まる
  function isTransactionId(value) {
    return typeof value === "string" && /^(0|[1-9][0-9]{0,19})$/.test(value)
      && (value.length < 20 || value <= "18446744073709551615");
  }

  // ネイティブ側の判定結果を厳密に検査する。別の商品・矛盾・欠落がある
  // ものはnull(=確認できなかった)とし、解放にも失効にも使わない。
  // 署名の検証はStoreKitが行う。ここでの検査はその代わりではない
  function parseSnapshot(payload) {
    if (!payload || typeof payload !== "object") return null;
    if (payload.productId !== FULL_VERSION_PRODUCT_ID) return null;
    if (!Number.isSafeInteger(payload.revision) || payload.revision < 1) return null;
    if (typeof payload.hasUnverified !== "boolean") return null;
    const state = payload.reason;
    const owned = state === "owned";
    if (payload.entitled !== owned || payload.verified !== owned) return null;
    if (owned || state === "revoked") {
      if (!isTransactionId(payload.transactionId)) return null;
    } else if (state === "none" || state === "unverified") {
      if (payload.transactionId !== undefined) return null;
      // 未検証の購入があるのに「未購入」、無いのに「未検証」は矛盾している
      if (payload.hasUnverified !== (state === "unverified")) return null;
    } else {
      return null;
    }
    return { state, revision: payload.revision, hasUnverified: payload.hasUnverified };
  }

  const isOwned = () => confirmedState === "owned";

  function setEntitlementState(state, status) {
    const changed = confirmedState !== state || entitlementStatus !== status;
    confirmedState = state;
    entitlementStatus = status;
    if (changed) notify(entitlementChangeListeners);
  }

  // 検査済みの判定を反映する唯一の場所。反映済みより古い判定では何も変えない
  function applySnapshot(snapshot) {
    if (snapshot.revision <= appliedRevision) return;
    appliedRevision = snapshot.revision;
    if (snapshot.state === "unverified") {
      markCheckFailed("unverified");
      return;
    }
    retryCount = 0;
    clearTimeout(retryTimer);
    if (snapshot.state === "owned") {
      pendingSince = null;
      setEntitlementState("owned", "owned");
    } else {
      setEntitlementState(snapshot.state, snapshot.hasUnverified ? "unverified" : "not_owned");
    }
  }

  // 後から始めた照会がある、または通信の復旧前に始めた照会の判定。反映したらtrue。
  // 先に始めた照会でも、後から終われば、番号が大きい最新の判定になることがある。
  // ・失効は取りこぼさずに反映する。解放はせず、新しい照会で確かめる
  // ・復旧前に始めた照会の判定は、失効も含めて反映せず、新しい照会で確かめる
  function applyOvertakenSnapshot(snapshot, isReconnected) {
    if (snapshot.revision <= appliedRevision) return false;
    const { state } = snapshot;
    if (!isReconnected && (state === "revoked" || state === "none" || (state === "owned" && isOwned()))) {
      applySnapshot(snapshot);
      return true;
    }
    skippedRevision = Math.max(skippedRevision, snapshot.revision);
    if (!refreshInFlight) refreshFromStore();
    return false;
  }

  // 確認できなかった場合。検証済みの権利は維持し、回数を限って確認し直す
  function markCheckFailed(status) {
    if (!isOwned()) setEntitlementState(confirmedState, status || "error");
    if (retryCount >= RETRY_DELAYS_MS.length) return;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => { refreshFromStore(); }, RETRY_DELAYS_MS[retryCount]);
    retryCount += 1;
  }

  function hasFullVersion() {
    if (!isNativeApp()) return true;
    return isOwned();
  }

  function startEntitlementQuery(plugin) {
    querySeq += 1;
    const seq = querySeq;
    const startReconnectCount = reconnectCount;
    const isReconnected = () => startReconnectCount !== reconnectCount;
    const isCurrent = () => seq === querySeq && !isReconnected();
    let timedOut = false;
    const settled = invoke(plugin, "getEntitlement").then(
      (payload) => {
        const snapshot = parseSnapshot(payload);
        if (!isCurrent() && !(snapshot && applyOvertakenSnapshot(snapshot, isReconnected()))) {
          return { ok: false, reason: "superseded" };
        }
        if (snapshot) {
          applySnapshot(snapshot);
          return snapshot.state === "unverified" ? { ok: false, reason: "unverified" } : { ok: true };
        }
        if (!timedOut) markCheckFailed();
        return { ok: false, reason: "invalid_response" };
      },
      (err) => {
        if (!timedOut && isCurrent()) markCheckFailed();
        return { ok: false, reason: errorCode(err) };
      }
    );
    // 時間切れの後に届いた応答も、次の照会を始める前なら反映される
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
      if (reason === "unsupported_platform") setEntitlementState(confirmedState, "unsupported");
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
        const isUnresolved = skippedRevision > appliedRevision;
        skippedRevision = 0;
        if (recheckQueued || isUnresolved) refreshFromStore();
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

  const SUCCESS_STATUSES = { purchase: ["purchased", "already_owned"], restore: ["restored"] };
  const OTHER_STATUSES = {
    purchase: ["price_changed", "cancelled", "pending", "failed"],
    restore: ["nothing_to_restore", "cancelled", "failed"],
  };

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

  // 購入・復元の結果。権利の状態(entitlement)は他の経路と同じ規則で反映し、
  // 戻り値は「この操作がどう終わったか」だけを表す。別の経路で権利が確定して
  // いても、失敗した操作を成功とは報告しない
  function settleOperation(operation, result) {
    const status = result && typeof result === "object" ? result.status : null;
    const succeeded = SUCCESS_STATUSES[operation.name].includes(status);
    if (!succeeded && !OTHER_STATUSES[operation.name].includes(status)) {
      requestRecheck();
      return { ok: false, reason: "store_error" };
    }
    const snapshot = parseSnapshot(result.entitlement);
    const expected = succeeded ? ["owned"] : status === "nothing_to_restore" ? ["none", "revoked", "unverified"] : null;
    if (expected && !(snapshot && expected.includes(snapshot.state))) {
      // 操作の成否と権利の状態が食い違う、または欠けている
      requestRecheck();
      if (!isOwned()) setEntitlementState(confirmedState, "unverified");
      return { ok: false, reason: "verification_failed" };
    }
    if (snapshot) applySnapshot(snapshot);

    if (succeeded) {
      if (isOwned()) return { ok: true, status };
      // この結果より新しい判定で、権利が無いと分かっている
      requestRecheck();
      return { ok: false, reason: confirmedState === "revoked" ? "revoked" : "verification_failed" };
    }
    if (status === "nothing_to_restore") {
      if (snapshot.state === "unverified" || snapshot.hasUnverified) return { ok: false, reason: "verification_failed" };
      return { ok: false, reason: snapshot.state === "revoked" ? "revoked" : status };
    }
    if (status === "price_changed") return settlePriceChanged(operation, result);
    if (status === "pending") {
      // 承認待ちは、承認(権利の確定)か時間の経過でだけ終わる。別の操作の
      // 結果では解除しない
      if (!isOwned()) pendingSince = Date.now();
      return { ok: false, reason: status };
    }
    if (status === "cancelled") return { ok: false, reason: status };
    if (!snapshot) requestRecheck();
    return { ok: false, reason: errorCode(result) };
  }

  // 購入・復元の共通処理。同時に1つだけ実行し、解放は検証済みの権利が
  // 返ってきた場合にだけ行う
  function runStoreOperation(name, options) {
    const plugin = getStorePlugin();
    if (!plugin) return Promise.resolve({ ok: false, reason: missingPluginReason() });
    if (activeOperation) return Promise.resolve({ ok: false, reason: "in_progress" });
    const operation = { name, startProductSeq: productSeq };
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
    if (isOwned()) return Promise.resolve({ ok: true, status: "already_owned" });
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
    const snapshot = parseSnapshot(payload);
    if (snapshot) applySnapshot(snapshot);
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
      reconnectCount += 1;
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
