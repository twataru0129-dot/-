// ==========================================================
// 購入権利(entitlement)の共通管理モジュール
// 販売・課金対応 第2段階A(土台実装、課金プラグイン未統合)。
//
// 設計方針:
// ・Web版は常に全機能無料(window.Capacitorが存在しない=isNativeApp()はfalse)。
// ・ネイティブ版は、完全版購入済みの場合のみhasFullVersion()がtrueを返す。
// ・fail-closed: isNativeApp()の判定が曖昧な場合(window.Capacitorは存在する
//   がisNativePlatform()が未定義・例外を投げる等)は、native側に倒す(true)。
//   これは「Web版は常に無料」というhasFullVersion()側のショートカットが、
//   ネイティブ環境のブリッジ初期化異常時に誤って全機能解放されることを
//   防ぐため。window.Capacitorが存在しない(確実にWeb)場合のみfalseを返す。
//   isNativePlatformが関数として呼び出せて、かつ明示的にfalseを返した場合
//   だけは、Capacitorの正規のWebプラットフォーム判定として信頼し、falseの
//   まま扱う(これは曖昧な状態ではなく、Capacitor自身が「これはWeb実行
//   である」と明言しているケース)。
//   一方hasFullVersion()自身は、キャッシュの読み取り失敗時など判定不能な
//   場合は必ずfalse(未購入)を返す。この2つの組み合わせにより、どちらの
//   判定が失敗しても「誤って完全版を解放してしまう」方向には倒れない。
// ・window.__WFQ_APP_DISTRIBUTION__ === trueが設定されている場合は、
//   window.Capacitorの状態によらず常にnative扱いとする。これはアプリ配布物
//   (Capacitorのwww)側だけに注入する、ビルド時点での明示的な実行環境識別
//   フラグ用のフック。現時点ではこのフラグを実際にセットする仕組みは
//   claude/capacitor-app-prototypeブランチのapp/assemble_www.sh側の対応と
//   して別途必要(本PRのスコープ外、mainマージ後のCapacitorブランチ同期時に
//   対応予定)であり、今回はWeb版・ネイティブ版とも未設定のため、この分岐
//   は現時点では発火しない。
// ・本段階(2A)では実際の課金プラグインを統合しない。purchaseFullVersion()・
//   restorePurchases()・refreshFromStore()はモック実装で、実際の決済は
//   行わない。これら3関数は、現時点ではwriteEntitlementCache()を一切
//   呼び出さない(実際の解放経路がまだ存在しないことの確認)。
// ・writeEntitlementCache()は意図的に外部公開しない(下記returnを参照)。
//   本番コードから購入状態を直接書き換える経路は現時点で存在せず、将来
//   実際の購入処理を実装する際は、この関数と同じクロージャ内にある
//   purchaseFullVersion()・restorePurchases()からのみ呼び出す設計とする。
//   テスト側は、このモジュールの関数を一切経由せず、localStorageの
//   PURCHASE_ENTITLEMENT_KEYへ直接書き込むことで購入状態を注入しており
//   (tests/playwright_entitlement_gates.test.jsのseedEntitlement参照)、
//   本番の書き込み経路とテスト専用の注入経路は完全に分離されている。
// ==========================================================
const EntitlementModule = (() => {
  const SCHEMA_VERSION = 1;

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

  // 販売・課金対応 第3段階: 完全版の表示価格。現時点ではストアからの
  // 実価格取得を行わない(課金プラグイン未統合)ため暫定値を返すが、
  // 呼び出し側は必ずこの関数経由で表示することで、実際のストア実装時に
  // この関数の中身だけを差し替えれば全画面の表示が追従する構造にする。
  function getFullVersionPriceLabel() {
    return "¥400";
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
    } catch (e) {
      /* noop */
    }
  }

  // ==========================================================
  // 販売・課金対応 Stage3 追加修正(S3-01): 権利変更の検知と通知。
  // 購入・復元・失効のいずれでも、購入状態キャッシュ(localStorageの
  // PURCHASE_ENTITLEMENT_KEY)の実際の中身が変わったタイミングで、
  // 登録済みリスナー全員へ通知する。検知手段は3つ組み合わせる:
  // ①storageイベント(他タブでの変更。自タブでの変更では発火しない)
  // ②visibilitychange/focus(アプリ復帰・タブ復帰時に即座に再確認)
  // ③軽量なポーリング(1秒間隔。②を取りこぼした場合や、同一タブ内で
  //   テスト等がlocalStorageへ直接書き込んだ場合でも、storageイベントに
  //   依存せず変化を検知できるようにするための保険)
  // 呼び出し側(js/app.js)は、どの経路で検知されたかを意識せず
  // onEntitlementChange(cb)に登録するだけでよい
  // ==========================================================
  let lastKnownRawEntitlement = null;
  try {
    lastKnownRawEntitlement = localStorage.getItem(PURCHASE_ENTITLEMENT_KEY);
  } catch (e) {
    lastKnownRawEntitlement = null;
  }
  const entitlementChangeListeners = [];

  function onEntitlementChange(callback) {
    if (typeof callback === "function") entitlementChangeListeners.push(callback);
  }

  function checkForExternalEntitlementChange() {
    let raw = null;
    try {
      raw = localStorage.getItem(PURCHASE_ENTITLEMENT_KEY);
    } catch (e) {
      return;
    }
    if (raw === lastKnownRawEntitlement) return;
    lastKnownRawEntitlement = raw;
    entitlementChangeListeners.forEach((cb) => {
      try {
        cb();
      } catch (e) {
        /* noop: 1つのリスナーの例外で他のリスナー・検知処理を止めない */
      }
    });
  }

  try {
    if (typeof window !== "undefined") {
      window.addEventListener("storage", (e) => {
        if (e.key === PURCHASE_ENTITLEMENT_KEY) checkForExternalEntitlementChange();
      });
      window.addEventListener("focus", checkForExternalEntitlementChange);
      setInterval(checkForExternalEntitlementChange, 1000);
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") checkForExternalEntitlementChange();
      });
    }
  } catch (e) {
    /* noop: テスト環境等でwindow/documentが使えない場合は検知機構自体を省略する */
  }

  return {
    isNativeApp,
    hasFullVersion,
    isEncyclopediaCountryFreeAllowed,
    getFullVersionPriceLabel,
    refreshFromStore,
    purchaseFullVersion,
    restorePurchases,
    showLockedNotice,
    buildEntitlementRecord,
    readEntitlementCache,
    onEntitlementChange,
    // writeEntitlementCacheは意図的に公開しない。上記コメント参照。
  };
})();
