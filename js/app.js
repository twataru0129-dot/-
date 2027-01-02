// ==========================================================
// アプリ全体の制御(画面遷移・状態管理)
// 状態遷移:
// START -> SELECT_COUNT -> QUIZ_THINKING -> QUIZ_COUNTDOWN
//   -> ANSWER_RESULT -> NEXT_QUESTION -> RESULT -> TITLE_AWARD
// ==========================================================

// 本番では必ず false にする(開発時のみ称号テスト用にtrueにできる)
const DEBUG_MODE = false;

console.assert(COUNTRIES.length === 198, `countriesデータが198件ではありません: ${COUNTRIES.length}`);
(function validateCountries() {
  const ids = new Set();
  const codes = new Set();
  const flags = new Set();
  let dup = false;
  let missingCapital = 0;
  COUNTRIES.forEach((c) => {
    if (ids.has(c.id) || codes.has(c.code) || flags.has(c.flag)) dup = true;
    ids.add(c.id); codes.add(c.code); flags.add(c.flag);
    if (!c.capital) missingCapital++;
  });
  console.assert(!dup, "countriesデータにid/code/flagの重複があります");
  console.assert(missingCapital === 0, `首都(capital)が未設定の国が${missingCapital}件あります`);
})();

const QUESTION_COUNTS = [10, 20, 30, 50, 100, 198];

// アプリ全体の状態
const state = {
  screenStack: ["screen-top"],
  mode: "flag", // "flag"(国旗クイズ) | "capital"(首都クイズ)
  selectedCount: 20,
  questions: [],
  currentQuestionIndex: 0,
  score: 0,
  answered: false,
  timer: null,
  nextQuestionTimeoutId: null, // 正誤判定後、次の問題に進むまでの1.5秒待ち(setTimeout)
  nextQuestionRemainingMs: null, // 終了確認モーダルを開いている間、上記待ちを一時停止するための残り時間
  nextQuestionScheduledAt: null, // 上記待ちを開始/再開したperformance.now()
  questionGeneration: 0, // 問題ごと・終了ごとに増やす世代番号。古い問題(または終了後)の画像読み込みイベントが現在のタイマーに影響しないようにする
  imageLoaded: false, // 現在の問題の画像読み込みが完了したか(onload/completeの二重発火を1回にまとめる・回答ボタン制御に使う)
  timerStarted: false, // 現在の問題でQuestionTimer.start()を既に呼んだか(二重開始防止)
  lastCountdownSecond: null, // カウントダウン効果音を秒が変わった瞬間だけ鳴らすための記録用
  lastResult: null, // { correct, total, rate, titleObj, isNewTitle, mode, wrongIds }
  // 間違えた問題の「正解だった国・地域」のidを記録する(第3段階A案:
  // 世界図鑑での復習機能)。選んだ誤答の国ではなく、出題された問題自体の
  // 正解国のidを入れる。Setにしているのは同一問題の二重記録を防ぐため
  // (1回のクイズでは同じ国が2回出題されないため実際には起きないが、
  // 念のための安全策)。永続保存はしない(ページ再読み込みで消える)
  wrongIds: new Set(),
  memorialType: "medal",
  memorialName: "",
  // トロフィー刷新 Stage C: そのプレイの開始時刻(ISO文字列、#64・70の
  // 開始時刻判定用データ)と、各問題の回答時間(#20〜29・69の回答時間
  // 判定用データ)。いずれも永続保存はせず、finishQuiz()でトロフィー用の
  // contextに渡すためだけのプレイ中限定の記録(startQuiz()でリセットする)
  quizStartedAt: null,
  answerTimings: [],
  // トロフィー一覧画面のカテゴリ・獲得状況・検索語・表示形式(グリッド/一覧)の
  // 絞り込み状態。画面を離れても値は保持し、次に開いたときに同じ絞り込みを
  // 再現する(永続保存はしない。ページ再読み込みでリセットされてよい表示上の
  // 状態のため)
  trophyListFilter: { topBucket: "all", category: "all", status: "all", search: "" },
  // 【PR #89 第4回】トロフィー一覧→謎解き挑戦画面へ遷移した際、挑戦画面の
  // 「戻る」でどのカード・スクロール位置に戻ればよいかを覚えておくための
  // 一時的な記録。trophyListFilterとは異なり画面をまたいで保持する必要が
  // 無いため、挑戦が終わって一覧に戻った時点で必ずnullへ戻す(保存データ・
  // localStorageには一切書き込まない、純粋なメモリ上の状態)
  puzzleReturnContext: null,
  // マージ前UI修正: 無料版/完全版比較画面(screen-purchase-compare)を
  // 開く直前にいた画面のid。この画面専用の「戻る」が、常にホーム画面
  // ではなく元の画面へ戻れるようにするための一時的な記録(永続保存はしない)
  purchaseCompareReturnScreen: null,
  // 販売・課金対応 Stage3 追加修正(S3-05): 上記と同時に記録する、比較
  // 画面を開く直前のスクロール位置(window.scrollY)。showScreen()は
  // 呼び出すたびに必ずwindow.scrollTo(0,0)するため、「戻る」ではその後に
  // この値へ改めて復元する(トロフィー一覧の深いスクロール位置・謎解き
  // からの既存の戻り処理とは別経路なので、そちらには影響しない)
  purchaseCompareReturnScroll: 0,
  // 販売・課金対応 Stage3 追加修正(S3-05): 上記と同時に記録する、比較画面を
  // 開く直前にビューポート上端付近に見えていたトロフィーカードの手がかり
  // ({ trophyId, offsetTop } または null)。戻る際はまずこちらでの位置
  // 復元を優先し、見つからない場合のみ絶対スクロール座標へフォールバックする
  purchaseCompareReturnAnchor: null,
};

// 共通トロフィー(四つの扉・#403)用: 世界地図モードの画面を実際に表示した
// 時点で「世界地図を使用する」事実を記録する(recordCommonModeUsed自体は
// 事実を保存するだけで判定は行わない)。販売前総合品質点検 第4段階(TR-02)
// 修正: この利用記録が「四つの扉」の最後の1条件になった場合、他の
// クイズ完走・図鑑閲覧等の別の判定が走るまで獲得が遅延していた。地図を
// 使った「その時点」で共通トロフィーの連鎖判定を1回だけ呼び、新規獲得が
// あれば既存の通知保留キューに積む(地図を開いた直後に通知演出で遮らない
// ため、表示自体はトップ画面へ戻った際の既存の安全策(showScreen側)に委ねる)。
// クイズを中断した場合の共通トロフィー判定(evaluate()の他の呼び出し経路)
// には一切触れない
function recordCommonMapUsedAndEvaluate() {
  try {
    if (typeof TrophyModule === "undefined" || typeof TrophyModule.recordCommonModeUsed !== "function") return;
    // 2026-12 総合品質点検第5段階 追加修正(PROFILE-01B関連): 世界地図
    // (自由探索)は閲覧のみでスコア・ランキングを伴わないため、別タブでの
    // 切替・削除中(stale)でも画面自体は従来どおり開ける。ただし
    // recordCommonModeUsed("map")はこのタブに固定された保存先
    // (common_progress)へ書き込むため、staleな間(特に自分自身が
    // 削除済みの間)はこの記録だけを静かに省略し、削除済みプロフィールの
    // キーが書き込みで復活しないようにする(画面の中断・警告表示は行わない)
    if (typeof Storage !== "undefined" && typeof Storage.isActiveProfileStale === "function" && Storage.isActiveProfileStale()) {
      return;
    }
    TrophyModule.recordCommonModeUsed("map");
    if (typeof TrophyModule.evaluateCommonTrophiesChain === "function" && typeof TrophyModule.queuePendingTrophyNotification === "function") {
      const newlyAwarded = TrophyModule.evaluateCommonTrophiesChain();
      if (Array.isArray(newlyAwarded) && newlyAwarded.length) {
        TrophyModule.queuePendingTrophyNotification(newlyAwarded);
      }
    }
  } catch (e) { /* noop */ }
}

// 2026-12 総合品質点検第5段階(PROFILE-01)修正: 他のタブでプロフィールが
// 切り替わった/削除された後、このタブ(保存先はStorage.OWN_PROFILE_ID_AT_LOAD
// に固定されたまま)でデータリセット・新規プレイ開始など「保存先に書き込む
// 操作」を続行すると、確認文・ランキング登録先(常にレジストリを都度
// 読み直す動的な値)と、実際に読み書きされる個人データ(このタブ起動時に
// 固定された保存先)が食い違う。安全のため、このような操作の直前に必ず
// 呼び、trueが返った場合は操作を中止して再読み込みを案内する
// (呼び出し側は既に開始した処理を続行しないこと)
function warnAndAbortIfStaleProfileTab() {
  try {
    if (typeof Storage === "undefined" || typeof Storage.isActiveProfileStale !== "function") return false;
    if (!Storage.isActiveProfileStale()) return false;
  } catch (e) {
    return false;
  }
  alert(
    "別のタブでプロフィールが切り替わったか削除されたため、このタブでの操作を安全のため中止しました。\n" +
    "ページを再読み込みしてから、もう一度お試しください。"
  );
  return true;
}

function modeEmoji(mode) {
  return mode === "capital" ? "🏙️" : "🌍";
}

function prefersReducedMotion() {
  return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

function $(id) { return document.getElementById(id); }

// ==========================================================
// 販売前総合点検 第7段階(UI-01必須): 全モーダル共通のアクセシビリティ
// 保護(背後の画面がキーボードで操作できてしまう不具合の修正)。
//
// 問題: index.htmlの各.modal(#profile-rename-modal、#trophy-detail-modal、
// #confirm-modal、#reset-confirm-modal等10件)は、表示中もbody直下に
// 他の画面と並んで存在し続け、CSSで覆っているだけだった。各モーダルの
// 開閉処理(classList.remove/add("hidden"))自体には、Tab/Shift+Tabを
// モーダル内に閉じ込める処理も、背後の要素への入力を抑止する処理も
// 実装されていなかったため、モーダルを開いた状態のままTabキーだけで
// 背後の画面のボタンまで到達でき、Enterキーでその場所の操作(国旗クイズ
// への遷移等)が実行されてしまっていた。
//
// 修正方針: 個々のモーダルの開閉処理(10箇所以上に散らばる既存の
// classList呼び出し)には一切手を入れず、MutationObserverで各.modal
// 要素自身のclass属性(hiddenの付け外し)だけを監視し、この1箇所の
// 共通処理だけで全モーダルに同じ保護を適用する。
//   - 表示時: 背後(このモーダル以外のbody直下の要素)をinert化して
//     キーボード・マウス操作の両方を無効にする/role=dialog・
//     aria-modal=trueと見出しの関連付けを補う(未設定の場合のみ)/
//     Tab・Shift+Tabをモーダル内の要素だけで循環させる/
//     初期焦点を安全側に設定する(既に何らかの要素へフォーカス済みなら
//     それを優先し、上書きしない)
//   - 閉鎖時: 背後のinertを解除する/直前にフォーカスされていた要素へ
//     安全に復元する(消えていれば無理に戻さない)
//
// 危険な操作(削除確定等)では、キャンセル側のボタンへ初期焦点を置く。
// 既存のDOM順(#reset-confirm-modal・#seven-wonder-confirm-modal)は
// 既にキャンセル側が先頭にあるため追加対応は不要だが、#confirm-modal
// (クイズ終了確認)だけは「終了する」(危険)が先頭にあるため、安全側の
// 「続ける」ボタンにdata-modal-initial-focus属性を付与し、この属性が
// あればDOM順より優先するようにする。
//
// 各モーダル固有の確認/キャンセル・二段階削除・クイズタイマー・
// プロフィール分離・7日間ロック・シェア処理は一切変更しない。
// ==========================================================
const MODAL_A11Y_STATE = new WeakMap();

// 追加修正: MutationObserverのコールバックは非同期(マイクロタスク)で
// 実行されるため、名前変更モーダルのように「hiddenを外す」直後に
// 同期的に自前でinput.focus()するモーダルでは、本処理が動く時点で
// document.activeElementが既にモーダル内の入力欄に変わってしまい、
// 開く直前にフォーカスされていたトリガーボタンを記録できなかった
// (キャンセル後にフォーカスがBODYへ抜けてしまう不具合の原因)。
// 対策として、モーダルの外側で発生したfocusinだけを継続的に記録する
// トラッカーを設け、各モーダルを開いた瞬間はこの記録値を使う。
let lastExternalFocus = null;
function isInsideOpenModal(el) {
  if (!(el instanceof Element)) return false;
  const modal = el.closest(".modal");
  return !!(modal && !modal.classList.contains("hidden"));
}
document.addEventListener("focusin", (e) => {
  if (!isInsideOpenModal(e.target)) lastExternalFocus = e.target;
}, true);

function getModalFocusableElements(modal) {
  const selector = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(modal.querySelectorAll(selector)).filter((el) => el.offsetParent !== null);
}

function onModalA11yKeydown(e) {
  if (e.key !== "Tab") return;
  const modal = e.currentTarget;
  const focusable = getModalFocusableElements(modal);
  if (!focusable.length) { e.preventDefault(); return; }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const activeInside = modal.contains(document.activeElement);
  if (e.shiftKey) {
    if (!activeInside || document.activeElement === first) {
      e.preventDefault();
      last.focus();
    }
  } else if (!activeInside || document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

function openModalA11y(modal) {
  if (MODAL_A11Y_STATE.has(modal)) return;
  // 他のモーダルの背後抑止によって、たまたまこのモーダル自身が
  // inert化されたまま残っていないことを念のため保証する
  if ("inert" in modal) modal.inert = false;
  if (!modal.hasAttribute("role")) modal.setAttribute("role", "dialog");
  if (!modal.getAttribute("aria-modal")) modal.setAttribute("aria-modal", "true");
  if (!modal.hasAttribute("aria-label") && !modal.hasAttribute("aria-labelledby")) {
    const heading = modal.querySelector(".modal-text");
    if (heading) {
      if (!heading.id) heading.id = `${modal.id}-heading`;
      modal.setAttribute("aria-labelledby", heading.id);
    }
  }

  const lastFocused = lastExternalFocus;
  const inertedSiblings = [];
  Array.from(document.body.children).forEach((el) => {
    if (el === modal) return;
    if (!("inert" in el) || el.inert) return;
    el.inert = true;
    inertedSiblings.push(el);
  });
  modal.addEventListener("keydown", onModalA11yKeydown);
  MODAL_A11Y_STATE.set(modal, { lastFocused, inertedSiblings });

  // 初期焦点: 開いた時点で既にモーダル内の要素へフォーカスが移っている
  // 場合(例: 名前変更モーダルの入力欄)はそれを優先し、上書きしない
  requestAnimationFrame(() => {
    if (modal.classList.contains("hidden")) return; // 既に閉じていたら何もしない
    if (modal.contains(document.activeElement)) return;
    const preferred = modal.querySelector("[data-modal-initial-focus]");
    const focusable = getModalFocusableElements(modal);
    if (preferred && focusable.includes(preferred)) {
      preferred.focus();
    } else if (focusable.length) {
      focusable[0].focus();
    }
  });
}

function closeModalA11y(modal) {
  const state = MODAL_A11Y_STATE.get(modal);
  if (!state) return;
  modal.removeEventListener("keydown", onModalA11yKeydown);
  state.inertedSiblings.forEach((el) => { el.inert = false; });
  MODAL_A11Y_STATE.delete(modal);
  const toRestore = state.lastFocused;
  if (toRestore && document.contains(toRestore) && typeof toRestore.focus === "function" && !toRestore.disabled) {
    try { toRestore.focus(); } catch (e) { /* noop */ }
  }
}

function initModalA11y() {
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((m) => {
      const target = m.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.classList.contains("hidden")) closeModalA11y(target);
      else openModalA11y(target);
    });
  });
  document.querySelectorAll(".modal").forEach((modal) => {
    observer.observe(modal, { attributes: true, attributeFilter: ["class"] });
    if (!modal.classList.contains("hidden")) openModalA11y(modal);
  });
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((el) => el.classList.remove("active"));
  const target = $(id);
  if (target) target.classList.add("active");
  window.scrollTo(0, 0);
  // 全クイズモードのトロフィー通知タイミング統一(2026年追加): プレイ中に
  // 即時付与されたが通知を保留していたトロフィー(TrophyModule側の永続
  // キュー)が、何らかの理由で各クイズモード側の保留解除処理(結果画面
  // 表示時・結果画面を経由しない終了時)を経由せずに残ってしまった場合の
  // 最終的な安全策。トップ画面に到達した時点で必ず確認する(ここで既に
  // 空であれば何もしない。既存の通知キュー・重複防止はnotifyNonQuizTrophy
  // Award側にそのまま委譲するため、二重表示や無限ループは発生しない)
  if (id === "screen-top") {
    try {
      if (typeof TrophyModule !== "undefined" && typeof TrophyModule.drainPendingTrophyNotifications === "function") {
        const pendingIds = TrophyModule.drainPendingTrophyNotifications();
        if (pendingIds.length) notifyNonQuizTrophyAward(pendingIds);
      }
    } catch (e) { /* noop */ }
    // 販売・課金対応 第3段階: ホーム画面に戻るたびに、購入状態の変化
    // (購入・復元・失効)を反映する。起動時に強制表示することはなく、
    // あくまでホーム画面の通常表示に付随する(updateHomeFreeVersionBanner
    // 自体はEntitlementModule.isNativeApp()&&!hasFullVersion()の場合のみ
    // バナーのhiddenを解除する)
    if (typeof updateHomeFreeVersionBanner === "function") updateHomeFreeVersionBanner();
  }

  // 販売・課金対応 Stage3 マージ前最終点検(Codex指摘S3-03再点検/S3-01
  // 追加修正): refreshEntitlementDependentUI()は従来、権利変更(購入・
  // 復元・失効)を検知した「その瞬間」にアクティブだった画面にしか
  // 効果が及ばなかった。トロフィー獲得通知(screen-trophy-award)の表示中に
  // 失効した場合、EntitlementModule側は検知済み(内部の「前回値」が
  // 更新済み)として扱うため、通知を閉じて元の図鑑詳細画面(または
  // 他のどの画面)へ戻っても、この関数が再度呼ばれることはなく、戻った
  // 先の画面が古いロック状態・バッジのまま追従しなかった。showScreen()
  // で画面が切り替わるたび必ずこの共通更新処理を呼ぶことで、検知した
  // タイミングに関わらず「表示されるたびに常に最新状態へ揃う」設計にし、
  // 個々の画面・通知経路ごとに専用の再チェックを増やさずに済むようにする
  if (typeof refreshEntitlementDependentUI === "function") refreshEntitlementDependentUI();
}

// ==========================================================
// トップ画面
// ==========================================================
function initTopScreen() {
  updateSoundButton();

  // 🌍国旗クイズ / 🏙️首都クイズ / 🌐世界地図、どちらのモードで始めるかをここで決める
  document.querySelectorAll(".mode-card").forEach((card) => {
    card.addEventListener("click", () => {
      const mode = card.dataset.mode;
      state.mode = mode;

      // 世界地図・世界図鑑はクイズではないので、問題数選択を経由せず直接開く。
      // 得点・タイマーを使わないため効果音の有効化も行わない。
      if (mode === "map") {
        showScreen("screen-map");
        MapModule.open();
        // 共通トロフィー(四つの扉): 世界地図モードの画面を実際に表示した
        // 時点で「世界地図を使用する」条件を満たす
        recordCommonMapUsedAndEvaluate();
        return;
      }
      if (mode === "encyclopedia") {
        showScreen("screen-encyclopedia-list");
        EncyclopediaModule.open();
        return;
      }
      // 第4段階「世界の国どこかな？」(第2段階: 基本画面のみ)。
      // 既存の国旗/首都クイズのstate(questions/score/wrongIds等)とは
      // 完全に分離しており、ここではstate.modeをこれ以上使わない
      if (mode === "findcountry") {
        FindCountryModule.openDifficultyScreen();
        return;
      }

      SoundManager.unlock(); // 最初のユーザー操作でAudioContextを有効化
      renderSelectScreen();
      showScreen("screen-select");
    });
  });

  $("btn-trophy-list").addEventListener("click", () => {
    renderTrophyListScreen();
    showScreen("screen-trophy-list");
  });

  $("btn-sound-toggle").addEventListener("click", () => {
    SoundManager.setEnabled(!SoundManager.isEnabled());
    updateSoundButton();
  });

  $("btn-reset-data").addEventListener("click", handleResetDataClick);

  $("btn-open-license").addEventListener("click", () => {
    showScreen("screen-license");
    if (typeof LicenseViewModule !== "undefined") LicenseViewModule.render($("license-content"));
  });

  if (typeof ProfileModule !== "undefined") ProfileModule.initUI();
  if (typeof NameFrameModule !== "undefined") NameFrameModule.initUI();
  if (typeof MyProfileModule !== "undefined") MyProfileModule.initUI();
  if (typeof ProfileShareModule !== "undefined") ProfileShareModule.initUI();
  if (typeof GameShareModule !== "undefined") GameShareModule.initUI();
  if (typeof AppInfoModule !== "undefined") AppInfoModule.initUI();
  if (typeof FavoriteSelectModule !== "undefined") FavoriteSelectModule.initUI();
  if (typeof TitleSelectModule !== "undefined") TitleSelectModule.initUI();
  initMonetizationUI();
  updateHomeFreeVersionBanner();

  document.querySelectorAll("[data-back]").forEach((btn) => {
    btn.addEventListener("click", () => {
      // 難易度選択画面へ戻る場合だけは、PRO解放状況(第6段階)が画面を
      // 離れている間に変わっている可能性があるため、必ず再描画してから表示する
      if (btn.dataset.back === "screen-findcountry-difficulty") {
        FindCountryModule.openDifficultyScreen();
        return;
      }
      // 【PR #89 第4回】謎解き挑戦画面(screen-puzzle-flag-select)の
      // 「戻る」: トロフィー一覧のカード・詳細モーダルから挑戦した場合
      // (state.puzzleReturnContextが設定されている場合)だけ、一覧の
      // 元の絞り込み・スクロール位置へ戻す。世界7不思議の専用挑戦画面・
      // 開発用入口から入った場合はこのcontextが設定されないため、
      // 従来どおりbtn.dataset.back(screen-top)への遷移のまま変更しない
      if (btn.id === "btn-puzzle-back" && state.puzzleReturnContext) {
        returnToTrophyListFromPuzzleBack();
        return;
      }
      // ネームフレーム選択画面(screen-nameframe-select)の「戻る」:
      // プロフィール編集画面・マイプロフィール画面のどちらから開いたかで
      // 戻り先が変わるため(NameFrameModule.openSelectScreenのreturnTo)、
      // data-backの静的な値(screen-profile-manage、フォールバック用)
      // ではなく、NameFrameModule.closeSelectScreen()に戻り先の判断を
      // 委ねる
      if (btn.id === "btn-nameframe-select-back" && typeof NameFrameModule !== "undefined" && typeof NameFrameModule.closeSelectScreen === "function") {
        NameFrameModule.closeSelectScreen();
        return;
      }
      // マージ前UI修正: 無料版/完全版比較画面(screen-purchase-compare)の
      // 「戻る」。有料機能の案内モーダルから開いた場合は、常にホーム画面
      // (data-back既定値)ではなく、比較画面を開く直前にいた画面へ戻す
      if (btn.id === "btn-purchase-compare-back") {
        // 販売・課金対応 Stage3 追加修正(S3-01/S3-05): 比較画面を見ている
        // 間に権利が変化している可能性があるため、戻る直前に必ず最新状態へ
        // 更新する。showScreen()はwindow.scrollTo(0,0)を必ず行うため、戻り先
        // 画面の描画が終わった後のrequestAnimationFrameで、比較画面を開く
        // 直前のスクロール位置を改めて復元する(トロフィー一覧の深いスクロール
        // 位置が先頭へ飛んでしまう不具合の修正。puzzleReturnContext経由の
        // 既存の戻り処理とは別経路のため、そちらの動作は変えない)
        const targetScreen = state.purchaseCompareReturnScreen || btn.dataset.back;
        const targetScroll = state.purchaseCompareReturnScroll || 0;
        const targetAnchor = state.purchaseCompareReturnAnchor;
        showScreen(targetScreen);
        refreshEntitlementDependentUI();
        requestAnimationFrame(() => {
          // 販売・課金対応 Stage3 追加修正(S3-05): まず記録しておいたカードの
          // trophyIdで再検索し、同じ相対位置に合わせ直す。見つからない場合
          // (一覧の絞り込み条件が変わった等)は、従来どおり絶対スクロール
          // 座標へフォールバックする
          if (!locateTrophyCardAnchor(targetAnchor)) {
            window.scrollTo({ top: targetScroll, behavior: "auto" });
          }
        });
        return;
      }
      showScreen(btn.dataset.back);
    });
  });
}

// ==========================================================
// 販売・課金対応 第3段階: 無料版/完全版の案内画面・UI整備
// ==========================================================
// ホーム画面footerの「無料版と完全版の違いを見る」バナー。アプリ版・
// 未購入時のみ表示する(Web版・購入済みでは常にhiddenのまま)。起動時に
// 強制表示することはなく、showScreen("screen-top")からの通常表示経路の
// 一部として、現在の購入状態を反映するだけ
function updateHomeFreeVersionBanner() {
  const banner = $("home-free-version-banner");
  if (!banner) return;
  const shouldShow = typeof EntitlementModule !== "undefined"
    && EntitlementModule.isNativeApp()
    && !EntitlementModule.hasFullVersion()
    // 起動直後の確認中は、購入済みの利用者に一瞬表示されないよう待つ
    && EntitlementModule.getStoreState().entitlement !== "checking";
  banner.classList.toggle("hidden", !shouldShow);

  // 設定画面に相当する「購入情報」へのアクセス自体は、未購入・購入済みに
  // 関わらずアプリ版なら常に表示する(Web版では常にhidden)
  const statusBtn = $("btn-purchase-status");
  if (statusBtn) {
    const isNative = typeof EntitlementModule !== "undefined" && EntitlementModule.isNativeApp();
    statusBtn.classList.toggle("hidden", !isNative);
  }
}

// 購入・復元の結果として表示する文言。比較画面と購入情報モーダルで共用し、
// 再描画で消えないように保持する。どちらかを開き直すと消える
let purchaseNotice = "";

// 承認が必要な購入(Ask to Buy)は、拒否されてもアプリには何も届かない。
// 「承認待ち」を表示し続けると、拒否の後も残ってしまうため、承認待ちとは
// 断定せず、短い案内を一度だけ出して消す(Appleの「Testing Ask to Buy in the
// sandbox environment」も、承認待ちの状態を画面に表示しないよう求めている)
const TEMPORARY_PURCHASE_REASONS = ["pending", "pending_hold"];
const TEMPORARY_PURCHASE_NOTICE_MS = 10000;
let temporaryNoticeTimer = null;

function clearTemporaryPurchaseNotice() {
  clearTimeout(temporaryNoticeTimer);
  if (!TEMPORARY_PURCHASE_REASONS.some((reason) => purchaseNotice === PURCHASE_RESULT_MESSAGES[reason])) return;
  purchaseNotice = "";
  renderPurchaseUI();
}

const PURCHASE_RESULT_MESSAGES = {
  cancelled: "購入手続きをキャンセルしました。料金は発生していません。",
  pending: "購入はまだ完了していません。承認が必要な場合は、承認された後、自動的に完全版が使えるようになります。",
  pending_hold: "先ほど購入の手続きをしています。もう一度手続きをする場合は、5分ほどたってからお試しください。",
  in_progress: "前の処理が終わっていません。しばらくたっても変わらない場合は、アプリを再起動してください。",
  no_response: "処理の完了を確認できませんでした。購入が完了していれば、自動的に完全版が解放されます。",
  network: "ストアに接続できませんでした。通信状況を確認して、もう一度お試しください。",
  price_unavailable: "価格を取得できませんでした。通信状況を確認して、もう一度お試しください。",
  price_changed: "価格が更新されました。表示中の価格を確認して、もう一度お試しください。",
  product_unavailable: "現在、この商品を購入できません。時間をおいてお試しください。",
  payments_not_allowed: "この端末では購入が制限されています。端末の設定をご確認ください。",
  verification_failed: "購入情報を確認できませんでした。時間をおいて「購入を復元する」をお試しください。",
  revoked: "この購入は返金または取り消しされているため、完全版を利用できません。",
  nothing_to_restore: "復元できる購入が見つかりませんでした。購入時と同じアカウントかご確認ください。",
};

function purchaseResultMessage(operation, result) {
  if (result.ok) {
    if (operation === "restore") return "購入を復元しました。";
    return result.status === "already_owned" ? "すでに購入済みです。" : "購入が完了しました。";
  }
  if (result.reason === "unsupported_platform") {
    return operation === "restore"
      ? "現在、購入の復元機能は準備中です。しばらくお待ちください。"
      : "現在、ストアでの購入処理は準備中です。しばらくお待ちください。";
  }
  if (operation === "restore" && result.reason === "cancelled") return "購入の復元をキャンセルしました。";
  return PURCHASE_RESULT_MESSAGES[result.reason]
    || "処理を完了できませんでした。時間をおいて、もう一度お試しください。";
}

function purchaseStatusText() {
  if (EntitlementModule.hasFullVersion()) return purchaseNotice + "✓ 完全版をご利用中です。";
  if (purchaseNotice) return purchaseNotice;
  const status = EntitlementModule.getStoreState().entitlement;
  if (status === "checking") return "購入状態を確認しています…";
  if (status === "unverified") return PURCHASE_RESULT_MESSAGES.verification_failed;
  if (status === "error") return "購入状態を確認できませんでした。通信状況を確認して、もう一度お試しください。";
  return "現在は無料版をご利用中です。";
}

// 購入情報モーダルの文言とボタンを、現在の状態に合わせる
function renderPurchaseStatusModal() {
  const currentEl = $("purchase-status-current");
  if (currentEl) currentEl.textContent = purchaseStatusText();
  const restoreBtn = $("btn-purchase-status-restore");
  if (restoreBtn) restoreBtn.disabled = EntitlementModule.getStoreState().operation !== null;
}

// 比較画面(#screen-purchase-compare)の表示内容を、現在の購入状態・価格の
// 取得状況に合わせて更新する。Web版・購入済みでは、完全版解放・購入復元
// ボタン自体を隠し、案内文だけを表示する。価格は必ず
// getFullVersionPriceLabel()の値を使い、取得できていない間は金額を出さない
function renderPurchaseCompareScreen() {
  const store = EntitlementModule.getStoreState();
  const isNative = EntitlementModule.isNativeApp();
  const hasFull = EntitlementModule.hasFullVersion();
  const priceLabel = EntitlementModule.getFullVersionPriceLabel();

  const priceCell = $("purchase-compare-price-cell");
  if (priceCell) {
    if (priceLabel) priceCell.textContent = priceLabel + "(買い切り)";
    else if (hasFull) priceCell.textContent = "買い切り";
    else priceCell.textContent = store.product === "error" ? "価格を取得できません" : "価格を確認中…";
  }
  const unlockPrice = $("purchase-compare-unlock-price");
  if (unlockPrice) unlockPrice.textContent = priceLabel || "";

  const unlockBtn = $("btn-purchase-unlock");
  // 価格の取得に失敗した場合は、押すと取得し直せるように有効のままにする
  if (unlockBtn) unlockBtn.disabled = store.operation !== null || store.product === "loading";
  const restoreBtn = $("btn-purchase-restore");
  if (restoreBtn) restoreBtn.disabled = store.operation !== null;

  const statusEl = $("purchase-compare-status");
  const cta = document.querySelector(".purchase-compare-cta");
  let text = "";
  if (!isNative) text = "Web版は現在、すべての機能を無料でご利用いただけます。";
  else if (hasFull) text = purchaseStatusText();
  else if (store.operation === "purchase") text = "購入手続きを進めています…";
  else if (store.operation === "restore") text = "購入を確認しています…";
  else if (purchaseNotice || store.entitlement === "error" || store.entitlement === "unverified") text = purchaseStatusText();
  if (statusEl) statusEl.textContent = text;
  if (cta) cta.classList.toggle("hidden", !isNative || hasFull);
}

// 販売・課金対応 Stage3 マージ前最終点検(Codex指摘S3-05): トロフィー一覧を
// 比較画面経由で離れて戻る際、絶対スクロール座標だけでは、離れている間の
// 権利変化で一覧の各カードの有料バッジ有無が変わり合計の高さがずれた場合に
// 正しい位置へ戻せない。離れる直前に画面上端付近に見えていたカードの
// trophyIdと、その時点でのビューポート内の相対位置を記録しておき、戻る際に
// 同じカードを再検索して同じ相対位置に合わせ直す(見つかった最初の1枚で十分。
// 複数カードに分割されたNo.1〜19のデュアル表示はtrophyIdが重複するが、
// どちらに着地しても見た目上はほぼ同じ位置になるため実害はない)
function findNearestTrophyCardAnchor() {
  const grid = $("trophy-grid");
  if (!grid) return null;
  const cards = Array.from(grid.querySelectorAll(".trophy-card")).filter((c) => c.offsetParent !== null);
  for (const card of cards) {
    const rect = card.getBoundingClientRect();
    // 画面上端より下に一部でも見えている、最初に見つかったカードを基準にする
    if (rect.bottom > 0 && card.dataset.trophyId) {
      return { trophyId: card.dataset.trophyId, offsetTop: rect.top };
    }
  }
  return null;
}

// 戻った先で同じtrophyIdのカードを再検索し、記録しておいた相対位置に
// scrollToで合わせ直す。見つからない場合(フィルター変更等で一覧から
// 消えた等)はfalseを返し、呼び出し元が従来の絶対座標へフォールバックする
function locateTrophyCardAnchor(anchor) {
  if (!anchor || !anchor.trophyId) return false;
  const grid = $("trophy-grid");
  if (!grid) return false;
  const card = grid.querySelector(`.trophy-card[data-trophy-id="${CSS.escape(anchor.trophyId)}"]`);
  if (!card) return false;
  const rect = card.getBoundingClientRect();
  window.scrollTo({ top: window.scrollY + (rect.top - anchor.offsetTop), behavior: "auto" });
  return true;
}

function openPurchaseCompareScreen() {
  // マージ前UI修正: Web版では、この画面自体への遷移を行わない
  // (価格・購入導線はネイティブ版専用のため、ボタン非表示だけでなく
  // 画面遷移そのものをここで止める。通常のWeb版UI上にはこの画面を開く
  // 経路が無いため、本来は到達しない防御的なガード)
  if (typeof EntitlementModule !== "undefined" && !EntitlementModule.isNativeApp()) return;
  const activeScreen = document.querySelector(".screen.active");
  const activeId = activeScreen ? activeScreen.id : null;
  state.purchaseCompareReturnScreen = (activeId && activeId !== "screen-purchase-compare") ? activeId : "screen-top";
  // 販売・課金対応 Stage3 追加修正(S3-05): 既に比較画面にいる状態から
  // 再度この関数が呼ばれた場合(通常は起こらない)は、直前に記録した
  // スクロール位置を不用意に0へ上書きしないよう、そのままにする
  if (activeId !== "screen-purchase-compare") {
    state.purchaseCompareReturnScroll = window.scrollY;
    state.purchaseCompareReturnAnchor = (activeId === "screen-trophy-list") ? findNearestTrophyCardAnchor() : null;
  }
  purchaseNotice = "";
  renderPurchaseCompareScreen();
  showScreen("screen-purchase-compare");
  // 表示価格と購入状態を最新にする(失敗していた場合の再試行も兼ねる)
  EntitlementModule.loadProduct();
  EntitlementModule.refreshFromStore();
}

// 販売・課金対応 Stage3 追加修正(S3-01): 権利が変化した(購入・復元・
// 失効のいずれか)タイミングで、現在アクティブな画面に関係するUIだけを
// その場で更新する共通処理。EntitlementModule.onEntitlementChange()に
// 登録され、購入・復元の完了、ネイティブ側からの通知、アプリ復帰時の
// 再確認のいずれで変化した場合でも同じこの関数が呼ばれる(呼び出し元は
// 検知経路を意識しない)
function refreshEntitlementDependentUI() {
  // ホーム画面のバナー・「購入情報」ボタンの表示切替は、画面を問わず
  // 常に最新化しておく(次にホームへ戻った時に古い表示が一瞬でも
  // 見えないようにするため)
  updateHomeFreeVersionBanner();

  const activeScreen = document.querySelector(".screen.active");
  const activeId = activeScreen ? activeScreen.id : null;

  // 購入情報モーダルを開いたままの場合、文言をその場で更新する
  const statusModal = $("purchase-status-modal");
  if (statusModal && !statusModal.classList.contains("hidden")) {
    renderPurchaseStatusModal();
  }

  // 販売・課金対応 Stage3 マージ前最終点検(Codex指摘S3-01): 有料機能選択時
  // の案内モーダル(#paywall-modal、EntitlementModule.showLockedNotice())を
  // 開いたまま権利が復元された場合、案内自体が不要になったことを自動で
  // 反映する。閉じる操作は既存のhiddenクラス付け外し共通処理
  // (js/app.jsのinitModalA11y、MutationObserverでclass属性を監視)に
  // そのまま委ねるため、ここではclassList.add("hidden")するだけでよく、
  // 直前にフォーカスされていた操作対象への復元も自動的に行われる
  const paywallModal = $("paywall-modal");
  if (paywallModal && !paywallModal.classList.contains("hidden")
    && typeof EntitlementModule !== "undefined" && EntitlementModule.hasFullVersion()) {
    paywallModal.classList.add("hidden");
  }

  // 販売・課金対応 Stage3 マージ前最終点検(Codex指摘S3-01): トロフィー
  // 詳細モーダル(#trophy-detail-modal)は、openTrophyDetailModal()が開いた
  // 瞬間の一覧カードをcloneNode()した「スナップショット」のため、
  // refreshTrophyMonetizationBadges()(一覧側のみ対象)では追従しない。
  // 開いたままのクローン側にも同じ要領でバッジを付け直す(カード自体は
  // 作り直さない。挑戦ボタンの実際の可否は押下時にPuzzleModule.open()が
  // 別途再判定するため、ここは表示の追従のみを担う)
  const trophyDetailModal = $("trophy-detail-modal");
  if (trophyDetailModal && !trophyDetailModal.classList.contains("hidden")) {
    const detailClone = $("trophy-detail-body").querySelector(".trophy-card");
    if (detailClone) {
      detailClone.querySelectorAll(".trophy-monetization-badge").forEach((badge) => badge.remove());
      if (typeof EntitlementModule !== "undefined"
        && EntitlementModule.isNativeApp() && !EntitlementModule.hasFullVersion()) {
        applyMonetizationBadgeToTrophyElement(detailClone);
      }
    }
  }

  if (activeId === "screen-purchase-compare") {
    renderPurchaseCompareScreen();
  } else if (activeId === "screen-select") {
    // 販売・課金対応 Stage3 追加修正(Codex指摘S3-01 フォーカス復帰): 以前は
    // 既存のrenderSelectScreen()(グリッドの作り直し)をそのまま再利用して
    // いたが、この権利変化での再描画のタイミングでは、直前に開いていた
    // 案内モーダル(#paywall-modal)の自動クローズ直後にフォーカスを元の
    // ボタンへ戻す既存の共通処理(closeModalA11y)が働く前に、そのボタンが
    // 作り直されてDOMから切り離されてしまい、フォーカスがBODYへ落ちる
    // (キーボード操作者が続けて開始できなくなる)。ここではボタン要素自体は
    // 維持したまま、バッジの表示だけを差し替える
    if (typeof refreshSelectScreenMonetizationBadges === "function") refreshSelectScreenMonetizationBadges();
  } else if (activeId === "screen-trophy-list") {
    refreshTrophyMonetizationBadges();
  }

  if (typeof FindCountryModule !== "undefined" && typeof FindCountryModule.refreshMonetizationBadges === "function") {
    FindCountryModule.refreshMonetizationBadges(activeId);
  }
  if (typeof EncyclopediaModule !== "undefined" && typeof EncyclopediaModule.refreshEntitlementUI === "function") {
    EncyclopediaModule.refreshEntitlementUI(activeId);
  }
}

// 購入・復元・価格の表示がある2か所だけを更新する
function renderPurchaseUI() {
  const active = document.querySelector(".screen.active");
  if (active && active.id === "screen-purchase-compare") renderPurchaseCompareScreen();
  const statusModal = $("purchase-status-modal");
  if (statusModal && !statusModal.classList.contains("hidden")) renderPurchaseStatusModal();
}

function showPurchaseResult(operation, result) {
  // 権利の状態と操作の成否は別のもの。操作が失敗しても、別の経路で完全版が
  // 有効になっていれば、失敗も成功も案内せず「ご利用中」とだけ表示する
  const hasFull = EntitlementModule.hasFullVersion();
  if (result.ok && !hasFull) result = { ok: false, reason: "verification_failed" };
  purchaseNotice = hasFull && !result.ok ? "" : purchaseResultMessage(operation, result);
  clearTimeout(temporaryNoticeTimer);
  if (!hasFull && TEMPORARY_PURCHASE_REASONS.includes(result.reason)) {
    temporaryNoticeTimer = setTimeout(clearTemporaryPurchaseNotice, TEMPORARY_PURCHASE_NOTICE_MS);
  }
  renderPurchaseUI();
}

function restorePurchasesFromUI() {
  EntitlementModule.restorePurchases().then((result) => showPurchaseResult("restore", result));
}

function initMonetizationUI() {
  if (typeof EntitlementModule !== "undefined" && typeof EntitlementModule.onEntitlementChange === "function") {
    let hadFullVersion = EntitlementModule.hasFullVersion();
    EntitlementModule.onEntitlementChange(() => {
      const hasFull = EntitlementModule.hasFullVersion();
      // 購入済み⇔未購入が切り替わったら、切り替わる前の結果文言は消す
      if (hasFull !== hadFullVersion) purchaseNotice = "";
      hadFullVersion = hasFull;
      refreshEntitlementDependentUI();
    });
    EntitlementModule.onStoreStateChange(() => {
      // 遅れて価格を取得できたら、「取得できませんでした」の案内は消す
      if (purchaseNotice === PURCHASE_RESULT_MESSAGES.price_unavailable
        && EntitlementModule.getFullVersionPriceLabel() !== null) purchaseNotice = "";
      renderPurchaseUI();
    });
  }

  // アプリを離れている間に承認・拒否されることがあるため、戻ったときに残さない
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") clearTemporaryPurchaseNotice();
  });

  const banner = $("home-free-version-banner");
  if (banner) {
    banner.addEventListener("click", () => {
      openPurchaseCompareScreen();
    });
  }

  const unlockBtn = $("btn-purchase-unlock");
  if (unlockBtn) {
    unlockBtn.addEventListener("click", () => {
      // 比較画面を開いたまま権利が解放されていた場合は、購入を始めずに
      // 画面を更新するだけにする(二重購入の確認画面を出さない)
      if (EntitlementModule.hasFullVersion()) {
        refreshEntitlementDependentUI();
        return;
      }
      // 金額が画面に出ていない状態では購入を始めない。価格を取得し直し、
      // 表示された金額を確認してから、もう一度押してもらう
      if (EntitlementModule.getFullVersionPriceLabel() === null) {
        purchaseNotice = "";
        EntitlementModule.loadProduct().then(() => {
          // 待っている間に別の取得で価格が出ていれば、失敗とは案内しない
          if (EntitlementModule.getStoreState().product === "error") showPurchaseResult("purchase", { ok: false, reason: "price_unavailable" });
        });
        return;
      }
      EntitlementModule.purchaseFullVersion().then((result) => showPurchaseResult("purchase", result));
    });
  }
  const restoreBtn = $("btn-purchase-restore");
  if (restoreBtn) restoreBtn.addEventListener("click", restorePurchasesFromUI);

  // 「購入情報」(設定画面に相当): 購入状態の確認・購入復元への導線。
  // アプリ版なら未購入・購入済みどちらでも開ける(Web版ではボタン自体が
  // 常にhidden、updateHomeFreeVersionBanner参照)
  const statusModal = $("purchase-status-modal");
  const statusBtn = $("btn-purchase-status");
  if (statusBtn && statusModal) {
    statusBtn.addEventListener("click", () => {
      // マージ前UI修正: Web版ではこのモーダル自体を開かない(ボタンは
      // updateHomeFreeVersionBannerで既に常時hiddenのため、本来は
      // 到達しない防御的なガード)
      if (typeof EntitlementModule !== "undefined" && !EntitlementModule.isNativeApp()) return;
      purchaseNotice = "";
      renderPurchaseStatusModal();
      statusModal.classList.remove("hidden");
      EntitlementModule.refreshFromStore();
    });
  }
  const statusCloseBtn = $("btn-purchase-status-close");
  if (statusCloseBtn && statusModal) {
    statusCloseBtn.addEventListener("click", () => {
      statusModal.classList.add("hidden");
    });
  }
  const statusCompareBtn = $("btn-purchase-status-compare");
  if (statusCompareBtn && statusModal) {
    statusCompareBtn.addEventListener("click", () => {
      statusModal.classList.add("hidden");
      openPurchaseCompareScreen();
    });
  }
  const statusRestoreBtn = $("btn-purchase-status-restore");
  if (statusRestoreBtn) statusRestoreBtn.addEventListener("click", restorePurchasesFromUI);
}

function updateSoundButton() {
  const enabled = SoundManager.isEnabled();
  $("btn-sound-toggle").setAttribute("aria-pressed", String(enabled));
  $("sound-icon").textContent = enabled ? "🔊" : "🔇";
  $("sound-label").textContent = enabled ? "効果音 ON" : "効果音 OFF";
}

// ==========================================================
// 問題数選択画面
// ==========================================================
// 国旗クイズ/首都クイズどちらのモードで来たかによって198問カードの
// 文言だけを変える。呼び出しごとに作り直すので、モード選択のたびに
// 正しい文言になる。
function renderSelectScreen() {
  const grid = $("count-options");
  grid.innerHTML = "";
  const isCapital = state.mode === "capital";
  // 販売・課金対応 第3段階: アプリ版・未購入時のみ、10問コースに「無料」、
  // それ以外のコースに鍵マークを表示する(クリック時の挙動・既存の
  // startQuiz(count)によるゲート処理は変更しない。表示を追加するのみ)
  const showMonetizationBadge = typeof EntitlementModule !== "undefined"
    && EntitlementModule.isNativeApp() && !EntitlementModule.hasFullVersion();
  QUESTION_COUNTS.forEach((count) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "count-card" + (count === 198 ? " special" : "");
    const badgeHtml = showMonetizationBadge
      ? (count === 10
        ? `<span class="count-monetization-badge count-monetization-badge-free">無料</span>`
        : `<span class="count-monetization-badge count-monetization-badge-paid">🔒完全版</span>`)
      : "";
    if (count === 198) {
      const completeLabel = isCapital ? "WORLD CAPITAL COMPLETE 全ての首都" : "WORLD COMPLETE 全ての国旗";
      card.innerHTML = `${badgeHtml}<div class="count-crown">👑</div><div class="count-num">198問</div><div class="count-complete">${completeLabel}</div>`;
    } else {
      card.innerHTML = `${badgeHtml}<div class="count-num">${count}</div><div class="count-unit">問</div>`;
    }
    card.addEventListener("click", () => {
      state.selectedCount = count;
      startQuiz(count);
    });
    grid.appendChild(card);
  });
}

// 販売・課金対応 Stage3 追加修正(Codex指摘S3-01 フォーカス復帰): 権利変化
// (購入・復元・失効)のたびに呼ばれる更新専用の関数。renderSelectScreen()と
// 異なり既存のボタン要素は一切作り直さず、各カード内のバッジ(無料/
// 🔒完全版)だけを付け外しする。このため、ちょうどこのタイミングで
// キーボード操作でフォーカスが当たっていたカードがあっても、要素自体が
// 生き続けるため閉じたモーダルからのフォーカス復元(closeModalA11y)が
// そのまま機能する。198問カードの文言(国旗/首都)は画面表示中に変わる
// ことがないため、ここでは更新しない
function refreshSelectScreenMonetizationBadges() {
  const grid = $("count-options");
  if (!grid) return;
  const showMonetizationBadge = typeof EntitlementModule !== "undefined"
    && EntitlementModule.isNativeApp() && !EntitlementModule.hasFullVersion();
  const cards = Array.from(grid.querySelectorAll(".count-card"));
  cards.forEach((card, i) => {
    const count = QUESTION_COUNTS[i];
    if (count === undefined) return;
    const existingBadge = card.querySelector(".count-monetization-badge");
    if (existingBadge) existingBadge.remove();
    if (!showMonetizationBadge) return;
    const badge = document.createElement("span");
    badge.className = count === 10
      ? "count-monetization-badge count-monetization-badge-free"
      : "count-monetization-badge count-monetization-badge-paid";
    badge.textContent = count === 10 ? "無料" : "🔒完全版";
    card.appendChild(badge);
  });
}

// ==========================================================
// クイズ画面
// ==========================================================
function startQuiz(count) {
  // 2026-12 総合品質点検第5段階 追加修正(PROFILE-01B): 別タブでの
  // プロフィール切替・削除によりこのタブがstaleな間は、新規の国旗/首都
  // クイズの開始自体を中止する(第1弾のfindcountry.js側の修正と同じ
  // パターンを、同じ理由で未対応だったこちらの入口にも適用する)。
  // 既に開始済みのプレイの完了・リトライ自体を妨げる仕様変更ではない
  // (このチェックは「新しく開始する」呼び出しの冒頭でのみ働く)
  if (warnAndAbortIfStaleProfileTab()) return;
  // 販売・課金対応 第2段階A: 無料範囲は10問コースのみ(確定仕様)。
  // Web版はEntitlementModule.hasFullVersion()が常にtrueのため、
  // この分岐はネイティブ版の未購入状態でのみ働く。
  if (count !== 10 && !EntitlementModule.hasFullVersion()) {
    EntitlementModule.showLockedNotice("この問題数のコースは完全版でご利用いただけます。");
    return;
  }
  state.questions = QuizEngine.buildQuestionSet(count);
  state.currentQuestionIndex = 0;
  state.score = 0;
  state.wrongIds = new Set(); // 前回の復習対象をクリアする(第3段階A案)
  // トロフィー刷新 Stage C: このプレイの開始時刻と回答時間記録をリセットする
  state.quizStartedAt = new Date().toISOString();
  state.answerTimings = [];
  // 共通トロフィー(四つの扉): 実際に問題を開始した時点(設定画面を開くだけ
  // では呼ばれない)で、国旗/首都クイズを使用したことを記録する
  try {
    if (typeof TrophyModule !== "undefined" && typeof TrophyModule.recordCommonModeUsed === "function") {
      TrophyModule.recordCommonModeUsed(state.mode);
    }
  } catch (e) { /* noop */ }
  showScreen("screen-quiz");
  renderQuestion();
}

// 首都クイズの問題文を作る。南アフリカ・ボリビア・ナウルのように、単純な
// 「○○の首都は？」では不正確・分かりにくくなる国は、countries.js側に
// capitalQuestionText(任意プロパティ)を設定しておけばそれを使う。
// 特定の国だけをidで判定する分岐を増やさずに済むため、今後同様の国が
// 増えてもここのコードを変更せずデータ追加だけで対応できる
function getCapitalQuestionText(country) {
  if (country.capitalQuestionText) return country.capitalQuestionText;
  return `${country.name}の首都は？`;
}

// 正誤判定後、次の問題に進むまでの1.5秒待ちを管理する。終了確認モーダルを
// 開いている間はこの待ちも一時停止し、「続ける」で残り時間から再開する
// (QuestionTimer.pause()/resume()と同じ考え方)
function scheduleNextQuestion(delayMs) {
  state.nextQuestionRemainingMs = delayMs;
  state.nextQuestionScheduledAt = performance.now();
  state.nextQuestionTimeoutId = setTimeout(() => {
    state.nextQuestionTimeoutId = null;
    state.nextQuestionRemainingMs = null;
    goToNextQuestion();
  }, delayMs);
}
function pausePendingNextQuestion() {
  if (state.nextQuestionTimeoutId === null) return;
  clearTimeout(state.nextQuestionTimeoutId);
  state.nextQuestionTimeoutId = null;
  const elapsed = performance.now() - state.nextQuestionScheduledAt;
  state.nextQuestionRemainingMs = Math.max(0, state.nextQuestionRemainingMs - elapsed);
}
function resumePendingNextQuestion() {
  if (state.nextQuestionRemainingMs === null || state.nextQuestionTimeoutId !== null) return;
  state.nextQuestionScheduledAt = performance.now();
  state.nextQuestionTimeoutId = setTimeout(() => {
    state.nextQuestionTimeoutId = null;
    state.nextQuestionRemainingMs = null;
    goToNextQuestion();
  }, state.nextQuestionRemainingMs);
}
// 問題切り替え・途中終了などで、次の問題への遷移が残らないようにする
function clearPendingNextQuestion() {
  if (state.nextQuestionTimeoutId !== null) {
    clearTimeout(state.nextQuestionTimeoutId);
    state.nextQuestionTimeoutId = null;
  }
  state.nextQuestionRemainingMs = null;
}

// 回答ボタンの有効/無効をまとめて切り替える。画像が読み込み終わる前は
// 操作できないようにし(読み込み完了後に有効化)、正誤判定後はhandleAnswer側で
// 個別に無効化する(そちらは変更しない)
function setChoicesEnabled(enabled) {
  document.querySelectorAll("#choices-grid .choice-btn").forEach((b) => {
    b.disabled = !enabled;
  });
}

// 画像読み込み完了後のタイマー開始を1本化する。state.timerStartedで
// 同一問題につき1回だけに制限し(onload/completeの二重発火、
// 終了確認「続ける」からの呼び出しの両方から安全に呼べる)
function beginCountdownNow() {
  if (state.timerStarted) return;
  state.timerStarted = true;
  $("thinking-message").classList.remove("hidden"); // 「よく見て考えよう！」をここで表示する
  state.timer.start();
}

function renderQuestion() {
  state.answered = false;
  clearPendingNextQuestion(); // 前の問題の「次へ」待ちが万一残っていても確実に解除する
  const idx = state.currentQuestionIndex;
  const total = state.questions.length;
  const country = state.questions[idx];
  const isCapitalMode = state.mode === "capital";
  // この問題専用の世代番号。画像の読み込みが遅れている間に(戻る/進む等で)
  // 別の問題に切り替わった場合、古い問題のonload/onerrorがその時点の
  // 「現在の問題」のタイマーを誤って開始させないようにするためのガード
  state.questionGeneration += 1;
  const generation = state.questionGeneration;
  state.imageLoaded = false;
  state.timerStarted = false;

  $("quiz-progress-text").textContent = `${modeEmoji(state.mode)} 問題 ${idx + 1} / ${total}`;
  $("quiz-score-text").textContent = `正解 ${state.score}`;
  $("progress-bar-inner").style.width = `${Math.round((idx / total) * 100)}%`;

  const countryNameEl = $("quiz-country-name");
  if (isCapitalMode) {
    countryNameEl.textContent = country.name;
    countryNameEl.classList.remove("hidden");
    $("quiz-instruction").textContent = getCapitalQuestionText(country);
  } else {
    countryNameEl.classList.add("hidden");
    $("quiz-instruction").textContent = "この国旗はどこの国？";
  }

  // 「よく見て考えよう！」とカウントダウンは同じ表示エリアを共有する。
  // どちらも画像の読み込み完了(=タイマー開始)まではいったん非表示にし、
  // 「考える時間」のつもりで表示されたまま画像がまだ見えていない、という
  // 状態を避ける(タイマー開始時にstartTimerIfCurrent()内で表示する)
  $("thinking-message").classList.add("hidden");
  const countdownDisplay = $("countdown-display");
  countdownDisplay.classList.add("hidden");
  countdownDisplay.classList.remove("warn-3", "warn-2", "warn-1");

  $("result-overlay").classList.add("hidden");
  $("result-note").classList.add("hidden");
  state.lastCountdownSecond = null; // カウントダウン効果音の重複再生防止用カウンタをリセット

  // 誤答候補はcountries全198件(現在の正解国のみ除外)から選ぶ。
  // このゲームで出題される他の国を除外しない(198問モードで
  // 誤答候補が0件になっていた不具合の原因だったため)。
  const question = isCapitalMode
    ? QuizEngine.buildCapitalQuestion(country)
    : QuizEngine.buildQuestion(country);
  renderChoices(question.choices, country); // ボタンは読み込み中は無効(renderChoices内でdisabled=true)

  if (state.timer) state.timer.stop();
  state.timer = new QuestionTimer({
    onTick: (phase, secondsLeft) => handleTimerTick(phase, secondsLeft),
    onTimeout: () => {
      // カウントダウンが0になった瞬間の合図音(ゲーム進行そのものには影響しない演出音)
      SoundManager.playCountdownEnd();
      handleAnswer(null);
    },
  });

  // 国旗画像の読み込みが完了するまで「考える3秒+カウントダウン5秒」を
  // 開始しない(通信が遅い環境で、画像が表示される前に時間が減っていくのを
  // 防ぐため)。すでにキャッシュされている画像はimg.completeが直後にtrueに
  // なるので待たせない。generationが変わっていたら(=既に別の問題に進んでいる)
  // この問題のタイマーを開始しない
  const img = $("quiz-flag-img");
  const loadingEl = $("flag-loading");
  const errorEl = $("flag-error");
  img.classList.remove("hidden");
  loadingEl.classList.add("hidden");
  errorEl.classList.add("hidden");
  img.onload = null;
  img.onerror = null;
  img.alt = isCapitalMode ? `${country.name}の国旗` : "国旗クイズ(国名は選択肢から選んでください)";

  function startTimerIfCurrent() {
    if (generation !== state.questionGeneration) return; // 古い問題(または終了後)の読み込み完了は無視
    if (state.imageLoaded) return; // img.onloadとimg.completeの両方から呼ばれても1回だけ処理する
    state.imageLoaded = true;
    loadingEl.classList.add("hidden");
    setChoicesEnabled(true); // 画像が見える状態になってから回答できるようにする
    if (quizExitConfirmOpen) return; // 終了確認中はタイマーを開始しない。「続ける」を選んだ時にinitQuizExit側で開始する
    beginCountdownNow();
  }

  img.onload = startTimerIfCurrent;
  img.onerror = () => {
    if (generation !== state.questionGeneration) return;
    loadingEl.classList.add("hidden");
    img.classList.add("hidden");
    errorEl.classList.remove("hidden");
    // 読み込みに失敗した場合はタイマーを開始しない(時間切れにしない)。
    // 「再読み込み」ボタン(initFlagRetry参照)で同じ問題のまま再試行できる
  };
  img.src = country.flag;

  if (img.complete && img.naturalWidth > 0) {
    // 既にブラウザキャッシュにある場合はonloadが発火しないことがあるため、
    // 直後に同期的にcompleteをチェックして即座に開始する
    startTimerIfCurrent();
  } else {
    loadingEl.classList.remove("hidden");
  }
}

function handleTimerTick(phase, secondsLeft) {
  // 「よく見て考えよう！」とカウントダウンは同じtimer-area内の
  // 同じ位置で表示を切り替えるだけで、エリアの高さ自体は変えない
  const thinking = $("thinking-message");
  const countdownDisplay = $("countdown-display");
  if (phase === "thinking") {
    thinking.classList.remove("hidden");
    countdownDisplay.classList.add("hidden");
  } else {
    thinking.classList.add("hidden");
    countdownDisplay.classList.remove("hidden");
    $("countdown-label").textContent = `残り${secondsLeft}秒！`;
    $("countdown-number").textContent = secondsLeft;
    countdownDisplay.classList.remove("warn-3", "warn-2", "warn-1");
    if (secondsLeft <= 1) countdownDisplay.classList.add("warn-1");
    else if (secondsLeft <= 2) countdownDisplay.classList.add("warn-2");
    else if (secondsLeft <= 3) countdownDisplay.classList.add("warn-3");

    // 数字が切り替わった瞬間だけ効果音を鳴らす(既存のタイマー構造は変更しない)
    if (state.lastCountdownSecond !== secondsLeft) {
      state.lastCountdownSecond = secondsLeft;
      if (secondsLeft >= 4) SoundManager.playCountdownLow();
      else SoundManager.playCountdownHigh();
    }
  }
}

function renderChoices(choices, correctCountry) {
  const grid = $("choices-grid");
  grid.innerHTML = "";
  const isCapitalMode = state.mode === "capital";
  choices.forEach((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "choice-btn";
    btn.textContent = isCapitalMode ? c.capital : c.name;
    btn.dataset.id = c.id;
    btn.disabled = true; // 画像の読み込みが終わるまでは回答できない(startTimerIfCurrentで有効化)
    btn.addEventListener("click", () => handleAnswer(c.id));
    grid.appendChild(btn);
  });
}

function handleAnswer(selectedId) {
  if (state.answered) return; // 高速連打・複数回答防止
  state.answered = true;

  if (state.timer) state.timer.stop(); // 回答時にタイマーを解除

  // すべての回答ボタンを無効化する
  const buttons = Array.from(document.querySelectorAll("#choices-grid .choice-btn"));
  buttons.forEach((b) => (b.disabled = true));

  const idx = state.currentQuestionIndex;
  const correctCountry = state.questions[idx];
  const isTimeout = selectedId === null;
  const isCorrect = !isTimeout && selectedId === correctCountry.id;
  const isCapitalMode = state.mode === "capital";
  const correctText = isCapitalMode ? correctCountry.capital : correctCountry.name;

  // トロフィー刷新 Stage C: この問題の回答時間(秒)を記録する(#20〜29・69の
  // 回答時間判定用データ)。timer.startTime はQuestionTimer.start()が
  // beginCountdownNow()から呼ばれた時点(画像読み込み完了・回答可能になった
  // 瞬間)のperformance.now()で、pause()/resume()時にも一時停止分を除いて
  // 補正されるため、そのまま「出題から回答までの経過時間」として使える。
  // 時間切れ(isTimeout)の回答も、約8秒(QuizEngine.TOTAL_SECONDS)として
  // そのまま記録する(不正解として扱われるため、どのみち速さの判定対象には
  // ならない)。永続保存はせず、このプレイのstate.answerTimingsに積むだけ
  if (state.timer && Number.isFinite(state.timer.startTime)) {
    const elapsedSeconds = (performance.now() - state.timer.startTime) / 1000;
    state.answerTimings.push({ countryId: correctCountry.id, correct: isCorrect, elapsedSeconds });
  }

  // 共通トロフィー(累積がんばり系): 回答確定時に記録し、中断しても
  // この問題までの正解・誤答は保持する。時間切れはパスと同じく誤答に
  // 数えない(企画書の指示どおり)
  try {
    if (typeof TrophyModule !== "undefined" && typeof TrophyModule.recordCommonTally === "function") {
      TrophyModule.recordCommonTally(state.mode, isCorrect ? "correct" : (isTimeout ? null : "wrong"));
    }
  } catch (e) { /* noop */ }

  buttons.forEach((b) => {
    if (b.dataset.id === correctCountry.id) {
      b.classList.add("is-correct");
    } else if (b.dataset.id === selectedId) {
      b.classList.add("is-wrong");
    } else {
      b.classList.add("is-dimmed");
    }
  });

  const overlay = $("result-overlay");
  overlay.classList.remove("hidden", "correct", "wrong");

  if (isCorrect) {
    state.score += 1;
    overlay.classList.add("correct");
    $("result-mark").textContent = "○";
    $("result-text").textContent = "正解！";
    $("result-answer").textContent = "";
    SoundManager.playCorrect();
  } else {
    // 不正解・時間切れのどちらも復習対象にする。選んだ誤答の国ではなく、
    // 問題として出題された正解国のidを記録する(第3段階A案)
    state.wrongIds.add(correctCountry.id);
    overlay.classList.add("wrong");
    $("result-mark").textContent = "×";
    $("result-text").textContent = isTimeout ? "時間切れ！" : "不正解！";
    $("result-answer").textContent = `正解は『${correctText}』です`;
    SoundManager.playWrong();
  }

  // 首都に特殊事情がある国は、正解・不正解に関わらず小さく補足を表示する
  // (例: 南アフリカは首都機能が複数都市に分かれている)
  const noteEl = $("result-note");
  const hasNote = isCapitalMode && !!correctCountry.capitalNote;
  if (hasNote) {
    noteEl.textContent = correctCountry.capitalNote;
    noteEl.classList.remove("hidden");
  } else {
    noteEl.classList.add("hidden");
  }

  $("quiz-score-text").textContent = `正解 ${state.score}`;

  // 補足説明(capitalNote)が無い通常の問題は従来どおり1.5秒。補足説明がある
  // 問題は読む時間を確保するため約4秒(長い説明は最大5秒まで)に延長する
  scheduleNextQuestion(hasNote ? computeNoteDisplayMs(correctCountry.capitalNote) : 1500);
}

// 補足説明(capitalNote)を読み終えるのに必要なおおよその時間を見積もる。
// 短い説明は一律4秒、長い説明(40文字超)はその分だけ延長し、5秒を上限にする
function computeNoteDisplayMs(note) {
  const BASE_MS = 4000;
  const MAX_MS = 5000;
  const READABLE_LENGTH = 40; // この文字数までは基準の4秒で読み切れると想定
  const MS_PER_EXTRA_CHAR = 15;
  const extra = Math.max(0, note.length - READABLE_LENGTH) * MS_PER_EXTRA_CHAR;
  return Math.min(MAX_MS, BASE_MS + extra);
}

function goToNextQuestion() {
  state.currentQuestionIndex += 1;
  if (state.currentQuestionIndex >= state.questions.length) {
    finishQuiz();
  } else {
    renderQuestion();
  }
}

let quizExitConfirmOpen = false; // 確認モーダルが開いている間、連打で二重に開かないようにする
// 国旗画像の読み込みに失敗したとき、同じ問題のまま再試行する。
// キャッシュに失敗状態が残っている場合に備え、クエリ文字列を付けて
// 強制的に再リクエストする(同一オリジンのローカル画像のみなのでCORSの問題はない)
function initFlagRetry() {
  $("flag-error-retry").addEventListener("click", () => {
    const country = state.questions[state.currentQuestionIndex];
    if (!country) return;
    const img = $("quiz-flag-img");
    const loadingEl = $("flag-loading");
    const errorEl = $("flag-error");
    errorEl.classList.add("hidden");
    img.classList.remove("hidden");
    loadingEl.classList.remove("hidden");
    img.src = `${country.flag}${country.flag.includes("?") ? "&" : "?"}retry=${Date.now()}`;
  });
}

function initQuizExit() {
  $("btn-quiz-exit").addEventListener("click", async () => {
    if (quizExitConfirmOpen) return;
    quizExitConfirmOpen = true;
    // 終了するか考えている間は、問題の進行(タイマー・正誤判定後の次問題への
    // 遷移)を一時停止する。state.timerが無い(=既にタイマーが無い)場合や、
    // 既にstop()済みの場合はpause()が何もしない安全な実装になっている
    if (state.timer) state.timer.pause();
    pausePendingNextQuestion();
    const ok = await showConfirm("クイズを終了しますか？");
    quizExitConfirmOpen = false;
    if (ok) {
      if (state.timer) state.timer.stop();
      clearPendingNextQuestion();
      // 世代番号を進めて、保留中(終了確認中に届いた/これから届く)の
      // img.onload・onerrorを「古い問題」として無効化する。これにより
      // 終了後に画像読み込みが完了してもタイマーが開始されない
      state.questionGeneration += 1;
      showScreen("screen-top");
    } else if (state.timer && state.timer.paused) {
      // タイマーが既に開始済み(=読み込み完了後に開いた)だった場合は、
      // 一時停止していた残り時間から再開する
      state.timer.resume();
      resumePendingNextQuestion();
    } else {
      // タイマー未開始のまま終了確認を開いていた場合。画像読み込みが
      // 確認中に完了していれば今ここで開始し(要件: 8秒から開始)、
      // まだ読み込み中なら何もせず、読み込み完了時のstartTimerIfCurrentが
      // (quizExitConfirmOpenが既にfalseなので)開始する
      if (state.imageLoaded) beginCountdownNow();
      resumePendingNextQuestion();
    }
  });
}

// ==========================================================
// 結果画面
// ==========================================================
function finishQuiz() {
  if (state.timer) state.timer.stop();
  const total = state.questions.length;
  const correct = state.score;
  const rate = Math.round((correct / total) * 100);
  const mode = state.mode;

  // 国旗クイズ・首都クイズの記録は完全に別のlocalStorageキーに保存されるため混同しない
  Storage.incrementAttempts(mode);
  Storage.updateBestRate(rate, mode);
  const best = Storage.updateBestRecord(total, correct, total, mode);

  const perfect = correct === total;
  const titleObj = perfect ? getTitleByCount(total, mode) : null;
  let isNewTitle = false;
  if (titleObj) {
    isNewTitle = Storage.awardTitleIfNew(titleObj.id, mode);
  }

  // トロフィー刷新 第2段階〜Stage B: 既存のスコア・称号判定がすべて確定した
  // 後、新トロフィーシステム(js/trophy.js)の判定を呼ぶ。Stage Bで既存
  // データのみで判定できる79件が確定しているため、条件を満たせばここで
  // 実際に獲得される。例外が起きても既存のクイズ結果には一切影響しないよう
  // 必ずtry/catchで囲む
  const trophyContext = {
    mode,
    total,
    correct,
    rate,
    perfect,
    wrongIds: Array.from(state.wrongIds),
    correctIds: state.questions.filter((q) => !state.wrongIds.has(q.id)).map((q) => q.id),
    questionIds: state.questions.map((q) => q.id),
    // トロフィー刷新 Stage C: 判定エンジン(evaluateQuizFinish)自体は
    // まだこの2項目を使わない(#64・70・20〜29・69のcheck関数は未登録の
    // ため)が、統計記録(recordQuizStats)で使うのでここで一度だけ作る
    startedAt: state.quizStartedAt,
    answerTimings: state.answerTimings.slice(),
  };
  // トロフィー刷新 Stage E: 今回のプレイで新規に獲得したトロフィーidを
  // 結果画面・獲得演出画面で使うために受け取る。evaluateQuizFinish()は
  // 既に獲得済みのトロフィーをawardedIdsに含めない(isEarned()チェック済み)
  // ため、ここで二重表示・再表示の心配をする必要はない
  let newTrophyIds = [];
  try {
    if (typeof TrophyModule !== "undefined") {
      const trophyResult = TrophyModule.evaluateQuizFinish(trophyContext);
      if (trophyResult && Array.isArray(trophyResult.awardedIds)) {
        newTrophyIds = trophyResult.awardedIds;
      }
    }
  } catch (e) {
    console.warn("トロフィー判定に失敗しました(クイズ結果には影響しません)", e);
  }
  // トロフィー刷新 Stage C: 判定(上記)が確定した後、統計・履歴
  // (wfq_v1_trophy_stats)を記録する。獲得可否の判定は一切行わない。
  // 判定と記録を別のtry/catchに分けているのは、片方で例外が起きても
  // もう片方(および既存のクイズ結果)に影響しないようにするため
  try {
    if (typeof TrophyModule !== "undefined" && typeof TrophyModule.recordQuizStats === "function") {
      TrophyModule.recordQuizStats(trophyContext);
    }
  } catch (e) {
    console.warn("トロフィー統計の記録に失敗しました(クイズ結果には影響しません)", e);
  }

  // 完了したクイズの復習対象として、このクイズ中に記録した不正解idの
  // スナップショットを持たせる(配列に変換。以後state.wrongIdsが新しい
  // クイズでリセットされても、この結果画面用のコピーには影響しない)
  state.lastResult = { correct, total, rate, titleObj, isNewTitle, best, mode, wrongIds: Array.from(state.wrongIds), newTrophyIds };
  renderResultScreen();
  showScreen("screen-result");
}

function renderResultScreen() {
  // プロフィール背景活用拡張: アクティブなプロフィールの国別背景(無ければ
  // 既定の地球背景)を、既存のスコア・メッセージ等と同じこの描画関数内で
  // 再描画する(通常終了・途中終了・問題数変更後の再挑戦など、この結果
  // 画面に到達するすべての経路がrenderResultScreen()を経由するため、
  // 個別の終了パターンごとに呼び出しを追加する必要はない)。クイズ中の
  // 画面(#screen-quiz)の背景は一切変更しない
  if (typeof ProfileModule !== "undefined" && typeof ProfileModule.applyActiveCountryBackgroundLayer === "function") {
    ProfileModule.applyActiveCountryBackgroundLayer($("result-visual-bg"));
  }
  const { correct, total, rate, titleObj, best, wrongIds, newTrophyIds } = state.lastResult;
  $("result-score-fraction").textContent = `${total}問中${correct}問正解！`;
  $("result-score-rate").textContent = `正答率 ${rate}％`;

  let message;
  if (rate === 100) message = "パーフェクト！";
  else if (rate >= 80) message = "すごい！";
  else if (rate >= 60) message = "あと少し！";
  else message = "もう一度挑戦してみよう！";
  $("result-message").textContent = message;

  $("result-best-record").textContent = best ? `${total}問モードの最高記録：${best.correct} / ${best.total}` : "";

  const viewTitleBtn = $("btn-result-view-title");
  const memorialBtn = $("btn-result-memorial");
  if (titleObj) {
    viewTitleBtn.classList.remove("hidden");
    memorialBtn.classList.remove("hidden");
  } else {
    viewTitleBtn.classList.add("hidden");
    memorialBtn.classList.add("hidden");
  }

  // 間違いが1問も無ければ(全問正解)復習ボタンは表示しない(第3段階A案)
  const reviewBtn = $("btn-result-review");
  const wrongCount = (wrongIds && wrongIds.length) || 0;
  if (wrongCount > 0) {
    reviewBtn.textContent = `📖 間違えた${wrongCount}問を復習`;
    reviewBtn.classList.remove("hidden");
  } else {
    reviewBtn.classList.add("hidden");
  }

  // トロフィー刷新 Stage E: 今回新規に獲得したトロフィーがあれば、既存の
  // 「🏅 称号を見る」ボタン(古い12称号用、挙動は一切変更しない)とは別の
  // ボタンで新しいトロフィー獲得演出への入口を出す
  const trophyBtn = $("btn-result-view-trophies");
  const newTrophyCount = (newTrophyIds && newTrophyIds.length) || 0;
  if (newTrophyCount > 0) {
    trophyBtn.textContent = `🏆 新しいトロフィー(${newTrophyCount}件)`;
    trophyBtn.classList.remove("hidden");
  } else {
    trophyBtn.classList.add("hidden");
  }
}

function initResultScreen() {
  $("btn-result-review").addEventListener("click", () => {
    const { wrongIds, mode } = state.lastResult;
    ReviewModule.open(wrongIds, mode);
  });
  $("btn-result-retry").addEventListener("click", () => startQuiz(state.selectedCount));
  $("btn-result-change-count").addEventListener("click", () => {
    renderSelectScreen();
    showScreen("screen-select");
  });
  $("btn-result-top").addEventListener("click", () => showScreen("screen-top"));
  $("btn-result-view-title").addEventListener("click", () => {
    renderTitleAwardScreen();
    showScreen("screen-title-award");
  });
  $("btn-result-view-trophies").addEventListener("click", () => {
    renderTrophyAwardScreen();
    showScreen("screen-trophy-award");
  });
  $("btn-result-memorial").addEventListener("click", () => {
    openMemorialScreen();
  });
}

// ==========================================================
// 称号獲得画面
// ==========================================================
function renderTitleAwardScreen() {
  const { titleObj, isNewTitle, total } = state.lastResult;
  if (!titleObj) return;

  $("award-new-badge").classList.toggle("hidden", !isNewTitle);
  $("award-medal").className = `medal medal-lg ${titleObj.medalClass}`;
  $("award-title-name").textContent = titleObj.name;
  $("award-title-desc").textContent = titleObj.condition;

  const confettiWrap = $("confetti-canvas-wrap");
  confettiWrap.innerHTML = "";
  if (total === 198) {
    SoundManager.playFanfare();
    runConfetti(confettiWrap);
  }
}

function initTitleAwardScreen() {
  $("btn-award-memorial").addEventListener("click", () => openMemorialScreen());
  $("btn-award-continue").addEventListener("click", () => showScreen("screen-result"));
}

// 依存ライブラリなしの軽量な紙吹雪演出(198問全問正解時のみ)
function runConfetti(container) {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  container.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const colors = ["#ffd76a", "#d4a017", "#2f6fed", "#ff9800", "#1fa64c", "#e5384d"];
  const pieces = Array.from({ length: 120 }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * canvas.height * 0.5,
    size: 5 + Math.random() * 6,
    speed: 2 + Math.random() * 3,
    drift: (Math.random() - 0.5) * 2,
    color: colors[Math.floor(Math.random() * colors.length)],
    rotation: Math.random() * 360,
    rotSpeed: (Math.random() - 0.5) * 10,
  }));
  let frame = 0;
  const maxFrames = 240;
  function draw() {
    frame++;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach((p) => {
      p.y += p.speed;
      p.x += p.drift;
      p.rotation += p.rotSpeed;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    });
    if (frame < maxFrames) {
      requestAnimationFrame(draw);
    } else {
      container.innerHTML = "";
    }
  }
  draw();
}

// 謎解きトロフィー専用の獲得演出(screen-puzzle-trophy-award、第3段階)で
// 使う、金色の光が画面中央に集まるCanvas 2Dエフェクト。runConfetti()
// (上から降る紙吹雪)とは見た目も用途も異なるため複製せず新規に用意したが、
// 実装方針(軽量なCanvas描画、prefers-reduced-motionなら即return、
// 一定フレーム数で自動的に消える)は完全に揃えている
function runGoldConverge(container) {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  container.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const colors = ["#ffd76a", "#ffe9a8", "#d4a017", "#fff6d6"];
  const cx = canvas.width / 2;
  const cy = canvas.height * 0.4; // アイコンの中心付近に収束させる
  const pieces = Array.from({ length: 70 }, () => {
    const angle = Math.random() * Math.PI * 2;
    const dist = 120 + Math.random() * Math.max(canvas.width, canvas.height) * 0.4;
    return {
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      size: 2 + Math.random() * 4,
      speed: 0.02 + Math.random() * 0.02, // 収束の進み具合(0〜1の補間係数)
      t: 0,
      startX: cx + Math.cos(angle) * dist,
      startY: cy + Math.sin(angle) * dist,
      color: colors[Math.floor(Math.random() * colors.length)],
    };
  });
  let frame = 0;
  const maxFrames = 90;
  function draw() {
    frame++;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach((p) => {
      p.t = Math.min(1, p.t + p.speed);
      p.x = p.startX + (cx - p.startX) * p.t;
      p.y = p.startY + (cy - p.startY) * p.t;
      const fade = 1 - p.t * 0.7;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    if (frame < maxFrames) {
      requestAnimationFrame(draw);
    } else {
      container.innerHTML = "";
    }
  }
  draw();
}

// ==========================================================
// トロフィー刷新 Stage E: 新トロフィー獲得演出画面
// 既存の「称号獲得画面」(screen-title-award、古い12称号専用)とは完全に
// 別の画面・別の状態(state.lastResult.newTrophyIds)を使うため、古い画面の
// 挙動には一切影響しない。1プレイで複数件同時獲得した場合も、ここで全件
// まとめて表示する(1件ずつの連続表示にはしない。スクロールで全件確認できる)
// ==========================================================

// 特別な隠しトロフィー#142「都の神話」専用アイコン(金色の王冠+地球儀)。
// 外部画像・追加アセットを使わず、インラインSVGのみで表現する(viewBoxで
// 拡縮するため、一覧カードの小さい丸アイコン・獲得演出画面の大きいアイコンの
// どちらにも同じマークアップを使い回せる)
const LEGEND_TROPHY_NUMBER = 142;
const LEGEND_ICON_SVG = `<svg viewBox="0 0 100 100" class="legend-svg" aria-hidden="true" focusable="false">
  <circle cx="50" cy="58" r="32" class="legend-globe-outline"></circle>
  <ellipse cx="50" cy="58" rx="32" ry="13" class="legend-globe-outline"></ellipse>
  <ellipse cx="50" cy="58" rx="13" ry="32" class="legend-globe-outline"></ellipse>
  <line x1="18" y1="58" x2="82" y2="58" class="legend-globe-outline"></line>
  <path d="M27 32 L33 15 L41 28 L50 12 L59 28 L67 15 L73 32 Z" class="legend-crown"></path>
  <circle cx="33" cy="15" r="2.6" class="legend-crown-jewel"></circle>
  <circle cx="50" cy="12" r="2.8" class="legend-crown-jewel"></circle>
  <circle cx="67" cy="15" r="2.6" class="legend-crown-jewel"></circle>
</svg>`;

// 世界図鑑トロフィー#158「世界の叡智」専用アイコン(開いた黄金の書物+
// そこから浮かび上がる世界地図)。#142と同じく外部画像を使わずインライン
// SVGのみで表現する。#142の演出・判定には一切触れず、新しいアイコンを
// 追加するだけ
const GREAT_LEGEND_TROPHY_NUMBER = 158;
const GREAT_LEGEND_ICON_SVG = `<svg viewBox="0 0 100 100" class="legend-svg legend-svg-great" aria-hidden="true" focusable="false">
  <path d="M50 32 L50 80 Q31 72 13 78 L13 36 Q31 28 50 32 Z" class="great-legend-page-left"></path>
  <path d="M50 32 L50 80 Q69 72 87 78 L87 36 Q69 28 50 32 Z" class="great-legend-page-right"></path>
  <line x1="50" y1="32" x2="50" y2="80" class="great-legend-spine"></line>
  <circle cx="50" cy="27" r="15" class="great-legend-globe"></circle>
  <ellipse cx="50" cy="27" rx="15" ry="6" class="great-legend-globe-line"></ellipse>
  <ellipse cx="50" cy="27" rx="6" ry="15" class="great-legend-globe-line"></ellipse>
  <line x1="35" y1="27" x2="65" y2="27" class="great-legend-globe-line"></line>
  <g class="great-legend-sparkle">
    <circle cx="22" cy="18" r="1.8"></circle>
    <circle cx="78" cy="20" r="1.4"></circle>
    <circle cx="68" cy="8" r="1.2"></circle>
    <circle cx="30" cy="8" r="1.1"></circle>
  </g>
</svg>`;

// 共通トロフィー#425「世界の真理 ～アカシック・レコード～」専用アイコン
// (全トロフィーの頂点=宇宙・星・黄金の光をテーマに、八条の光を放つ星+
// その中心に地球儀)。#142・#158の演出・判定・アイコンには一切触れず、
// 対象が#425の時だけ新しいアイコンに切り替える(新しい画像・音声アセットは
// 追加せず、既存と同じインラインSVG+既存のfanfare/confettiのみで表現する)
const TRUTH_TROPHY_NUMBER = 425;
const TRUTH_ICON_SVG = `<svg viewBox="0 0 100 100" class="legend-svg legend-svg-truth" aria-hidden="true" focusable="false">
  <g class="truth-rays">
    <line x1="50" y1="2" x2="50" y2="18"></line>
    <line x1="50" y1="98" x2="50" y2="82"></line>
    <line x1="2" y1="50" x2="18" y2="50"></line>
    <line x1="98" y1="50" x2="82" y2="50"></line>
    <line x1="15" y1="15" x2="26" y2="26"></line>
    <line x1="85" y1="85" x2="74" y2="74"></line>
    <line x1="85" y1="15" x2="74" y2="26"></line>
    <line x1="15" y1="85" x2="26" y2="74"></line>
  </g>
  <circle cx="50" cy="50" r="24" class="truth-globe"></circle>
  <ellipse cx="50" cy="50" rx="24" ry="10" class="truth-globe-line"></ellipse>
  <ellipse cx="50" cy="50" rx="10" ry="24" class="truth-globe-line"></ellipse>
  <line x1="26" y1="50" x2="74" y2="50" class="truth-globe-line"></line>
  <g class="truth-stars">
    <circle cx="20" cy="30" r="1.6"></circle>
    <circle cx="80" cy="28" r="1.3"></circle>
    <circle cx="78" cy="72" r="1.5"></circle>
    <circle cx="22" cy="74" r="1.2"></circle>
  </g>
</svg>`;

// #142「都の神話」・#158「世界の叡智」・#425「世界の真理」はいずれも
// 最高級デザイン(専用アイコン+専用の達成演出画面screen-trophy-legend)を
// 使う特別なトロフィーのため、ここで3件を対象として扱う。#142・#158単体の
// 表示・判定は一切変更していない(対象をもう1件増やしただけ)
function isLegendTrophyId(id) {
  return id === `trophy_${LEGEND_TROPHY_NUMBER}` || id === `trophy_${GREAT_LEGEND_TROPHY_NUMBER}` || id === `trophy_${TRUTH_TROPHY_NUMBER}`;
}
function isLegendTrophyNumber(number) {
  return number === LEGEND_TROPHY_NUMBER || number === GREAT_LEGEND_TROPHY_NUMBER || number === TRUTH_TROPHY_NUMBER;
}
function legendIconSvgForNumber(number) {
  if (number === TRUTH_TROPHY_NUMBER) return TRUTH_ICON_SVG;
  return number === GREAT_LEGEND_TROPHY_NUMBER ? GREAT_LEGEND_ICON_SVG : LEGEND_ICON_SVG;
}

function trophyModeIcon(mode) {
  if (mode === "flag" || mode === "flag_only") return "🌍";
  if (mode === "capital" || mode === "capital_only") return "🏙️";
  if (mode === "findcountry") return "🧭"; // ホーム画面の「世界の国どこかな？」モードカードと同じアイコン
  return "🏆";
}

// 共通トロフィー31種類(#395〜425)用: 種類・達成難易度に応じたアイコン。
// #425「世界の真理」は専用の演出画面・専用アイコン(COMMON_TRUTH_ICON_SVG)を
// 別途使うため、ここでは一覧カードの小アイコンとしてのみ✨を割り当てる
function commonTrophyIcon(number) {
  if (number >= 395 && number <= 402) return "🏅"; // 累計獲得数系
  if (number >= 403 && number <= 406) return "🔑"; // モード横断系
  if (number >= 407 && number <= 418) return "⏳"; // 累積プレイ・努力系
  if (number >= 419 && number <= 422) return "👑"; // 各モード完全制覇
  if (number === 423 || number === 424) return "🌌"; // 最終到達(90%/95%)
  if (number === 425) return "✨"; // 世界の真理(最高難易度)
  return "🏆";
}

// 共通トロフィー第11弾の特別仕様6種類(No.412・421〜425、2026年追加)。
// 世界7不思議の特別トロフィー(第9弾)と同じく、名称プレート入りの横長の
// 特別画像(丸型フレームではない)を使うため、この6種類だけ
// trophy-mark-landscape修飾クラスを付けて円形マスク・固定正方形サイズを
// 解除する(CSS側のルールは第9弾で追加済みのものをそのまま再利用し、
// 新規のCSSは追加していない)
// #262「世界の大賢者」(世界図鑑トロフィーの最上位、第14弾)も同じ理由で
// 追加。このSetは名前に反して「common」カテゴリーに限らず、呼び出し元の
// 非dual・非legendの汎用分岐(buildTrophyCardElement・
// renderTrophyAwardScreen)でカテゴリーを問わず参照される
const COMMON_LANDSCAPE_NUMBERS = new Set([412, 421, 422, 423, 424, 425, 262]);

// 「世界の国どこかな？」専用トロフィー36種類(#159〜194)用のレア度表示
// ラベル。rarityが未設定(既存の#1〜158)の場合はnullを返し、呼び出し側で
// バッジ自体を出さない
function trophyRarityLabel(rarity) {
  if (rarity === "normal") return "普通";
  if (rarity === "rare") return "レア";
  if (rarity === "super_rare") return "スーパーレア";
  return null;
}

// 首都トリビア(#113〜141)用: def.countries(国idの配列)から
// 「国名(首都名)・国名(首都名)」形式の表示文字列を作る。COUNTRIESに
// 存在しないidが混ざっていた場合は安全側に倒してnullを返す(推測で
// 補わない)
function trophyCountryPairLabel(countryIds) {
  if (!Array.isArray(countryIds) || countryIds.length === 0) return null;
  const labels = countryIds.map((id) => {
    const c = COUNTRIES.find((entry) => entry.id === id);
    return c ? `${c.name}(${c.capital})` : null;
  });
  if (labels.some((l) => !l)) return null;
  return labels.join("・");
}

// 直近にこの画面へ表示したトロフィーid一覧。クイズ経由(state.lastResult)・
// 図鑑経由(notifyNonQuizTrophyAward、state.lastResultを持たない)の
// どちらからでも、この画面を閉じる時に「今回どれを表示したか」を同じ場所
// から参照できるようにするための保持(state.lastResultが無い図鑑経由の
// 呼び出しで参照エラーにならないようにする)
let lastTrophyAwardIds = [];
// 図鑑(js/encyclopedia.js・地図連携)経由でこの画面を表示した場合のみ
// 設定する、「閉じた後に戻る画面」を表すコールバック。nullなら既定
// (クイズ経由、結果画面へ戻る)の挙動を使う
let trophyAwardOnContinue = null;

// 図鑑経由の通知のキュー管理。短時間に複数の獲得イベント(例: 詳細ページを
// 開いた直後に地図連携も成立した等)が発生しても、古い通知を破棄せず
// 1件ずつ順番に表示するためのもの。
// - nonQuizAwardQueue: まだ表示していないバッチ(1回のnotifyNonQuizTrophyAward
//   呼び出し=1バッチ、複数idを含むことがある)の配列
// - nonQuizAwardShownIds: 今回のキュー処理(最初の1件を表示し始めてから、
//   キューが完全に空になるまで)で表示済み・表示予定のid集合。同じidが
//   複数のイベントから二重に届いても、ここで重複を検出して無視する
//   (awardIfNew()の仕組み上、同じidが2回新規獲得として届くことは本来
//   無いはずだが、念のための安全策)
// - nonQuizAwardReturnScreenId: このキュー処理が始まる直前(=何も表示・
//   待機していない状態)にいた画面。キュー内の全バッチを表示し終えたら
//   最後にこの画面へ戻る
// - nonQuizTrophyAwardShowing: 現在screen-trophy-award(または専用演出の
//   screen-trophy-legend)を表示中かどうか
let nonQuizAwardQueue = [];
let nonQuizAwardShownIds = new Set();
let nonQuizAwardReturnScreenId = null;
let nonQuizTrophyAwardShowing = false;

// 世界図鑑(js/encyclopedia.js)の詳細ページ表示・地図連携・復習画面からの
// 表示など、クイズの結果画面を経由しないトロフィー獲得をここで通知する。
// state.lastResultには一切触れない(クイズ専用の情報を前提にしない)ため、
// 図鑑側のコードが「クイズの結果情報が存在する」という誤った前提で
// エラーになることはない。表示中に新たな獲得が発生した場合は破棄せず
// キューに積み、現在の通知(・専用演出)を閉じた後に順番に表示する
function notifyNonQuizTrophyAward(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return;
  // このキュー処理中に既に表示済み・表示予定のidは除外する(重複通知防止)
  const newIds = ids.filter((id) => !nonQuizAwardShownIds.has(id));
  if (newIds.length === 0) return;
  newIds.forEach((id) => nonQuizAwardShownIds.add(id));

  if (!nonQuizTrophyAwardShowing && nonQuizAwardQueue.length === 0) {
    // 何も表示中・待機中でもない状態からの最初のバッチの場合のみ、
    // 戻り先の画面をここで確定する(2件目以降の呼び出し時点では、
    // 既にscreen-trophy-awardが表示されているため、ここで戻り先を
    // 取り直すと戻り先を取り違えてしまう)
    const activeScreen = document.querySelector(".screen.active");
    nonQuizAwardReturnScreenId = activeScreen ? activeScreen.id : "screen-encyclopedia-list";
  }
  nonQuizAwardQueue.push(newIds);
  if (!nonQuizTrophyAwardShowing) {
    showNextNonQuizTrophyAward();
  }
}

// キューの先頭を1件表示する。キューが空になったら、このキュー処理が
// 始まる前にいた画面へ戻り、状態を次回の呼び出しのためにリセットする
function showNextNonQuizTrophyAward() {
  if (nonQuizAwardQueue.length === 0) {
    nonQuizTrophyAwardShowing = false;
    const returnScreenId = nonQuizAwardReturnScreenId || "screen-encyclopedia-list";
    nonQuizAwardReturnScreenId = null;
    nonQuizAwardShownIds = new Set();
    // このキュー処理自体が終わったら必ずnullに戻す。そのままにすると、
    // この後に別途(クイズ経由で)結果画面から通知画面を開いた際、
    // trophyAwardOnContinueが残っていることが原因で「結果画面へ」の
    // 代わりに誤って図鑑側の戻り先へ遷移してしまう
    trophyAwardOnContinue = null;
    showScreen(returnScreenId);
    return;
  }
  nonQuizTrophyAwardShowing = true;
  const ids = nonQuizAwardQueue.shift();
  trophyAwardOnContinue = showNextNonQuizTrophyAward;
  renderTrophyAwardScreen({ newTrophyIds: ids, mode: null, total: null, correct: null });
  showScreen("screen-trophy-award");
}

// overrideDataを渡した場合はそれを使い、省略時はクイズ結果
// (state.lastResult)を使う。図鑑経由(notifyNonQuizTrophyAward)は
// mode/total/correctを持たないoverrideDataを渡すため、198問満点演出の
// 条件(total===198 && correct===total)はnull同士の比較になり安全にfalseに
// なる(クイズ専用の演出が図鑑経由で誤発火することはない)
function renderTrophyAwardScreen(overrideData) {
  const { newTrophyIds, mode, total, correct } = overrideData || state.lastResult;
  const ids = newTrophyIds || [];
  lastTrophyAwardIds = ids;
  const list = $("trophy-award-list");
  list.innerHTML = "";
  let hasSecret = false;

  ids.forEach((id) => {
    const def = TrophyModule.getDefinition(id);
    if (!def) return; // 不正なid・定義が無いidは安全側に倒して何も表示しない
    const isSecret = !!def.hidden; // 隠しトロフィーを今回初めて発見したかどうか
    if (isSecret) hasSecret = true;
    const isLegend = isLegendTrophyId(id); // #142「都の神話」のみ最高級デザインを追加で重ねる
    const item = document.createElement("div");
    item.className = "trophy-award-item" + (isSecret ? " trophy-award-item-secret" : "") + (isLegend ? " trophy-award-item-legend" : "");
    // modeが"both"(デュアル)のトロフィーは、このプレイがどちら側
    // (国旗/首都)の達成かをcontextのmodeで表す(evaluate()はcontext.modeに
    // 対応する側しか判定しないため、このプレイで新規獲得できるのは必ず
    // mode(今回プレイしたモード)側のみ)
    const fallbackMarkIcon = isLegend
      ? legendIconSvgForNumber(def.number)
      : (def.category === "common" ? commonTrophyIcon(def.number) : (def.mode === "both" ? trophyModeIcon(mode) : trophyModeIcon(def.mode)));
    // このリストは今回新規獲得したトロフィーのみを表示するため、常にearned
    // (=画像を見せてよい)。国旗/首都分割トロフィーは、このプレイで実際に
    // 達成した側(mode)の画像キーを使う
    const awardSide = def.mode === "both" ? (mode === "capital" ? "capital" : "flag") : null;
    const markIcon = trophyHeroImageHtml(trophyImageKey(def.number, awardSide), def.number, fallbackMarkIcon, "(min-width: 900px) 120px, (min-width: 600px) 108px, 96px");
    const markLabel = def.mode === "both" ? (mode === "capital" ? "首都クイズで達成" : "国旗クイズで達成") : "";
    // 共通トロフィー第11弾の特別仕様6種類(No.412・421〜425)は、丸型では
    // なく名称プレート入りの横長の特別画像を使うため、この通知リストでも
    // 円形マスクを解除する(#425は直後にscreen-trophy-legend専用演出へ
    // 遷移するが、遷移前の一瞬だけこのリストにも表示されるため)
    const isLandscapeAward = COMMON_LANDSCAPE_NUMBERS.has(def.number);
    // 隠しトロフィーの発見演出: 鍵アイコンが外れて本来のトロフィーアイコンが
    // 現れるアニメーション(CSS側の@keyframesで表現、過度な点滅・長時間化は避ける)
    const markHtml = isSecret
      ? `<div class="trophy-award-mark trophy-award-mark-secret${isLegend ? " trophy-award-mark-legend" : ""}"><span class="trophy-award-mark-lock">🔓</span><span class="trophy-award-mark-icon">${markIcon}</span></div>`
      : `<div class="trophy-award-mark${isLandscapeAward ? " trophy-award-mark-landscape" : ""}">${markIcon}</div>`;
    // 首都トリビア(#113〜141)・#142「都の神話」のみ、対象2か国+首都または
    // 正式解説文を追加表示する(def.descriptionが無い他のトロフィーには
    // 一切影響しない)
    const pairLabel = trophyCountryPairLabel(def.countries);
    const descHtml = def.description
      ? `
        ${pairLabel ? `<p class="trophy-award-pair">${pairLabel}</p>` : ""}
        <p class="trophy-award-description${isLegend ? " trophy-award-description-legend" : ""}">${def.description}</p>`
      : "";
    item.innerHTML = `
      ${markHtml}
      <div class="trophy-award-info">
        ${isSecret ? `<p class="trophy-award-secret-label">${isLegend ? "👑 特別な隠しトロフィー発見！" : "🔓 隠しトロフィー発見！"}</p>` : ""}
        <p class="trophy-award-number">No.${def.displayNumber}</p>
        <p class="trophy-award-name">${def.name}</p>
        <p class="trophy-award-cond">${def.condition}</p>
        ${markLabel ? `<p class="trophy-award-sub">${markLabel}</p>` : ""}
        ${descHtml}
      </div>`;
    list.appendChild(item);
  });

  const secretBanner = $("trophy-award-secret-banner");
  secretBanner.classList.toggle("hidden", !hasSecret);

  $("trophy-award-count").textContent = ids.length > 0 ? `${ids.length}件のトロフィーを獲得しました！` : "";
  // 図鑑経由(overrideData指定時)は結果画面に戻らないため、ボタンの
  // 文言もそれに合わせて変える(クイズ経由の見た目・文言は変更しない)
  $("btn-trophy-award-continue").textContent = overrideData ? "戻る" : "結果画面へ";

  // 198問満点時の特別演出(既存のSoundManager.playFanfare()・runConfetti()を
  // そのまま再利用する。正式仕様の「198問満点時の特別演出」を、古い称号
  // 画面と同じ条件(total===198かつ満点)でここにも適用する)
  const confettiWrap = $("trophy-award-confetti-wrap");
  confettiWrap.innerHTML = "";
  if (ids.length > 0 && total === 198 && correct === total) {
    SoundManager.playFanfare();
    runConfetti(confettiWrap);
  }
}

function initTrophyAwardScreen() {
  // #142「都の神話」・#158「世界の叡智」のいずれかが今回新規に含まれていた
  // 場合のみ、戻る前に専用の達成演出画面(screen-trophy-legend)を1度だけ
  // 経由する。既存の獲得通知(このトロフィー一覧そのもの)・遷移先の決定は
  // 変更しない(間に専用演出を挟むだけ)。newTrophyIdsに含まれるのは1回限り
  // (awardIfNew()の重複防止により同じトロフィーは二度と新規獲得されない)
  // ため、演出の多重起動は構造的に発生しない。
  // 戻り先は、図鑑経由(notifyNonQuizTrophyAward)ならtrophyAwardOnContinueが
  // 設定されているためそれを使い、クイズ経由(null)なら既定の結果画面に戻る
  $("btn-trophy-award-continue").addEventListener("click", () => {
    const ids = lastTrophyAwardIds;
    const legendId = ids.find((id) => isLegendTrophyId(id));
    if (legendId) {
      renderLegendAwardScreen(Number(legendId.replace("trophy_", "")));
      showScreen("screen-trophy-legend");
    } else if (trophyAwardOnContinue) {
      trophyAwardOnContinue();
    } else {
      showScreen("screen-result");
    }
  });
}

// #142「都の神話」・#158「世界の叡智」共通の達成演出画面。トロフィー獲得
// 通知(screen-trophy-award)の「続ける」から、いずれかを新規獲得した場合
// のみ遷移する(過去データの救済処理(js/trophy.js側、起動時に静かに獲得
// 登録)はevaluate()を経由しないため、ここには一切出てこない=アプリ起動
// のたびに演出を繰り返さない)。numberで対象を切り替えるだけで、#142自身の
// 見た目・文言・判定には一切手を加えていない
function renderLegendAwardScreen(number) {
  const n = number || LEGEND_TROPHY_NUMBER;
  const isGreat = n === GREAT_LEGEND_TROPHY_NUMBER;
  const isTruth = n === TRUTH_TROPHY_NUMBER; // #425「世界の真理」(トロフィー機能の最終到達点)
  const def = TrophyModule.getDefinition(`trophy_${n}`);
  // #425のみ、正式名称を大きく掲げたうえで、最終獲得数・達成率の表示を
  // 解説文の下に追加する。達成率はrenderTrophyHero()と全く同じ
  // TrophyModule.truncatedPercent()(切り捨て方式)を使い、割合を決め打ちで
  // 書かない。本来この演出は全トロフィー獲得(=必ず100.0%)の瞬間にしか
  // 表示されないが、万一の表示ズレを防ぐため、ここでも既存の正しい集計処理
  // (getProgressSummary())から実際に計算する
  let descriptionHtml = def ? def.description : "";
  if (isTruth) {
    const summary = TrophyModule.getProgressSummary();
    const percent = TrophyModule.truncatedPercent(summary.earnedCount, summary.totalCount);
    descriptionHtml += `<br><br><strong>最終獲得数: ${summary.earnedCount} / ${summary.totalCount}(${percent.toFixed(1)}%)</strong>`;
  }
  $("trophy-legend-description").innerHTML = descriptionHtml;
  $("trophy-legend-heading").textContent = isTruth ? "全トロフィー コンプリート！" : (isGreat ? "世界図鑑 完全制覇！" : "首都トリビア完全制覇！");
  $("trophy-legend-subheading").innerHTML = isTruth
    ? "その名は――<strong>世界の真理 ～アカシック・レコード～</strong>。"
    : (isGreat ? "その名は――<strong>世界の叡智</strong>。" : "その名は――<strong>都の神話</strong>。");
  // レジェンド3種(#142/#158/#425)専用の固有画像が将来登録された場合は
  // それを使い、未登録の間は既存の専用SVG(王冠+地球儀 等)のまま変わらない
  $("legend-icon-wrap").innerHTML = trophyHeroImageHtml(trophyImageKey(n), n, legendIconSvgForNumber(n), "(max-width: 420px) 200px, 240px");
  const panel = $("screen-trophy-legend").querySelector(".legend-panel");
  panel.classList.toggle("legend-panel-great", isGreat);
  panel.classList.toggle("legend-panel-truth", isTruth);
  // 図鑑経由(trophyAwardOnContinueが設定されている)は結果画面に戻らないため、
  // ボタンの文言もそれに合わせて変える(クイズ経由=#142の既存文言は変更しない)
  $("btn-trophy-legend-continue").textContent = trophyAwardOnContinue ? "図鑑に戻る" : "結果画面へ";
  // 既存の紙吹雪・ファンファーレをそのまま再利用する(新しい音声・画像アセットは追加しない)。
  // データ(獲得状態)の保存はこの演出より前に完了済みのため、万一ここで例外が
  // 発生しても獲得データ自体が失われることはないが、画面操作不能を避けるため
  // try/catchで囲み、失敗時も「続ける」ボタンは必ず機能する状態を保つ
  const confettiWrap = $("trophy-legend-confetti-wrap");
  confettiWrap.innerHTML = "";
  try {
    // 販売前総合点検 第8段階(SOUND-01必須修正): この達成演出画面は
    // 図鑑経由(#158「世界の叡智」)・地図/「世界の国どこかな？」経由等、
    // 既存のSoundManager.unlock()呼び出し箇所(国旗/首都クイズ開始時・
    // 謎解き挑戦開始時の2箇所のみ)を一切経由しないルートからも到達できる。
    // そのため効果音ONでもAudioContextが未初期化のままでファンファーレが
    // 無音になっていた。renderLegendAwardScreen()自体が実ユーザー操作
    // (「続ける」ボタンのクリックハンドラ)から同期的に呼ばれているため、
    // ここでunlock()しても自動再生制限には抵触しない。OFF・初期化失敗時は
    // 既存のとおり無音のまま進行する(新しい音素材・演出は追加しない)
    SoundManager.unlock();
    SoundManager.playFanfare();
    runConfetti(confettiWrap);
  } catch (e) {
    console.warn("達成演出(紙吹雪/ファンファーレ)の再生に失敗しました", e);
  }
}

function initLegendAwardScreen() {
  $("btn-trophy-legend-continue").addEventListener("click", () => {
    if (trophyAwardOnContinue) {
      trophyAwardOnContinue();
    } else {
      showScreen("screen-result");
    }
  });
}

// ==========================================================
// 謎解きトロフィー専用の獲得演出画面(screen-puzzle-trophy-award、第3段階)。
// 既存のscreen-trophy-award(複数件対応の通知キュー、notifyNonQuizTrophyAward)・
// screen-trophy-legend(#142「都の神話」等専用)のどちらにも接続しない、
// 完全に独立した画面。謎解き1問の正解で獲得できるトロフィーは常に最大1件
// のため、複数件を順番に表示するキュー機構は持たない。js/puzzle.jsの
// handleSubmit()が、初めて正解した瞬間だけshowPuzzleTrophyAward()を呼ぶ
// ==========================================================
let puzzleAwardReturnScreenId = "screen-puzzle-flag-select";
let lastPuzzleAwardTrophyId = null;
// 世界7不思議: このトロフィー獲得演出を閉じた直後に、解放演出・全制覇演出
// へ続けるべきかどうかのフラグ(js/puzzle.jsのawardTrophyIfNew()・
// awardSevenWonderTrophyIfNew()が、showPuzzleTrophyAward()のoptionsを
// 経由して設定する)
let pendingSevenWondersUnlockAfterAward = false;
let pendingOmniscientGodAfterAward = false;

function renderPuzzleTrophyAwardScreen(def, options) {
  const opts = options || {};
  lastPuzzleAwardTrophyId = def.id;
  $("puzzle-award-name").textContent = def.name;
  $("puzzle-award-description").textContent = def.description || "";
  // 世界7不思議本体7問(#386〜392)+隠し特別2種(#393ミステリーハンター・
  // #394全知全能の神)は、丸型ではなく横長の特別画像(名称プレート入り)を
  // 使うため、アイコン枠にだけ横長表示用の修飾クラスを付ける(画像登録・
  // 秘匿ゲート自体は他の謎解きトロフィーと完全に同じ)
  const isSevenWondersFamily = typeof TrophyModule !== "undefined"
    && Array.isArray(TrophyModule.SEVEN_WONDERS_TROPHY_NUMBERS)
    && (TrophyModule.SEVEN_WONDERS_TROPHY_NUMBERS.includes(def.number)
      || def.number === TrophyModule.MYSTERY_HUNTER_NUMBER
      || def.number === TrophyModule.OMNISCIENT_GOD_NUMBER);
  const iconWrap = $("puzzle-award-icon-wrap");
  iconWrap.classList.toggle("puzzle-award-icon-wrap-landscape", isSevenWondersFamily);
  // 謎解き・世界7不思議専用の固有画像が将来登録された場合はそれを使い、
  // 未登録の間は既存の🏆のまま変わらない。この演出は正解直後(=獲得済み)
  // にのみ表示されるため、常に画像を見せてよい
  iconWrap.innerHTML = trophyHeroImageHtml(trophyImageKey(def.number), def.number, "🏆", "112px");
  const screenEl = $("screen-puzzle-trophy-award");
  const panel = screenEl.querySelector(".puzzle-award-panel");
  panel.classList.remove("puzzle-award-skip"); // 前回表示時のスキップ状態を引き継がない
  // 世界7不思議の問題は、既存の謎解き獲得演出より一段豪華な専用デザイン
  // (黒曜石・金)を追加で重ねる(構造・ボタン・動作はすべて共通のまま)
  screenEl.classList.toggle("screen-puzzle-trophy-award-wonder", !!opts.isSevenWonder);
  panel.classList.toggle("puzzle-award-panel-wonder", !!opts.isSevenWonder);
  const confettiWrap = $("puzzle-award-confetti-wrap");
  confettiWrap.innerHTML = "";
  runGoldConverge(confettiWrap);
  SoundManager.playFanfare();
}

// 謎解きの正解判定(js/puzzle.js)が初回獲得を検知した時だけ呼ぶ。
// 開く直前にいた画面(常にscreen-puzzle-flag-select)を記憶しておき、
// 「閉じる」はそこへ戻る。
// options.unlockedSevenWondersAfter: 通常謎解きの最後の1問に正解し、同じ
// 瞬間にミステリーハンターも新規獲得した場合にtrue。
// options.isSevenWonder/options.omniscientAfter: 世界7不思議の問題に
// 正解した場合、および同じ瞬間に全知全能の神も新規獲得した場合にtrue
function showPuzzleTrophyAward(def, options) {
  const opts = options || {};
  const activeScreen = document.querySelector(".screen.active");
  puzzleAwardReturnScreenId = activeScreen ? activeScreen.id : "screen-puzzle-flag-select";
  pendingSevenWondersUnlockAfterAward = !!opts.unlockedSevenWondersAfter;
  pendingOmniscientGodAfterAward = !!opts.omniscientAfter;
  renderPuzzleTrophyAwardScreen(def, opts);
  showScreen("screen-puzzle-trophy-award");
}

// この演出画面の「閉じる」「トロフィーを見る」どちらのボタンからも、
// 世界7不思議の解放演出・全制覇演出をはさむ必要があれば先にそちらを表示し、
// 無ければそのまま本来の行き先(nextFn)へ進む。該当する演出は最大1つ
// (解放と全制覇が同時に発生することは構造上無い: 解放はミステリーハンター
// =通常謎解き完了、全制覇は全知全能の神=世界7不思議7問完了で、互いに
// 排他的な条件のため)
function proceedAfterPuzzleTrophyAward(nextFn) {
  if (pendingOmniscientGodAfterAward) {
    pendingOmniscientGodAfterAward = false;
    showSevenWondersOmniscientScreen(nextFn);
    return;
  }
  if (pendingSevenWondersUnlockAfterAward) {
    pendingSevenWondersUnlockAfterAward = false;
    showSevenWondersUnlockScreen(nextFn);
    return;
  }
  nextFn();
}

// トロフィー一覧を開き、今回獲得したカードまでスクロールして一時的に
// ハイライトする。獲得直後は絞り込みフィルターの影響で対象カードが
// 非表示になっている可能性があるため、「すべて」に戻してから開く
// (ユーザーが戻った後に再び絞り込みたい場合は、一覧画面側で改めて
// タブを選べばよい。この画面遷移専用の一時的な初期化)
function openTrophyListAndHighlight(trophyId) {
  // 【PR #89 第4回】この経路(「トロフィーを見る」)で既にトロフィー一覧へ
  // 到達するため、挑戦開始時に記録した戻り先情報は役目を終えている。
  // 残したままだと、この後に世界7不思議などの別の挑戦を始めて
  // #btn-puzzle-backを押した際、古い戻り先情報が誤って使われてしまうため、
  // ここで必ず破棄する
  state.puzzleReturnContext = null;
  state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
  renderTrophyListScreen();
  showScreen("screen-trophy-list");
  requestAnimationFrame(() => {
    const card = document.querySelector(`#trophy-grid [data-trophy-id="${trophyId}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.add("trophy-card-highlight");
    setTimeout(() => card.classList.remove("trophy-card-highlight"), 2200);
  });
}

// 【PR #89 第4回】④謎解き挑戦画面からトロフィー一覧への戻り導線。
// トロフィー一覧のカード、または詳細モーダルの「この謎に挑む」から挑戦
// した場合に限り(state.puzzleReturnContextが設定されている場合のみ)、
// #btn-puzzle-backのクリックをここで横取りする。
// - state.trophyListFilter(カテゴリー・絞り込み・検索語)は
//   挑戦中も一切変更していないため、そのままrenderTrophyListScreen()を
//   呼ぶだけで元の絞り込み状態がそのまま再現される
// - 正解・不正解・未回答(途中で戻る)のいずれの場合でもこの1つの経路に
//   まとまる(不正解時はscreen-puzzle-flag-selectに留まったまま再挑戦
//   でき、正解時は演出画面の「閉じる」でscreen-puzzle-flag-selectに
//   戻ってから、どちらも最終的にこのボタンを押して初めて一覧へ戻るため)
// - renderTrophyGrid()はTrophyModule.getEarned()を毎回読み直すため、
//   今回新しく獲得したトロフィーの状態・カテゴリー進捗も自動的に反映される
// - 挑戦直後の絞り込みで対象カードが非表示になっている場合(例:
//   「未獲得」フィルター中に正解した等)は、無理に表示させず、挑戦前の
//   おおよそのスクロール位置に戻すだけに留める
function returnToTrophyListFromPuzzleBack() {
  const ctx = state.puzzleReturnContext;
  state.puzzleReturnContext = null;
  closeTrophyDetailModal();
  renderTrophyListScreen();
  showScreen("screen-trophy-list");
  requestAnimationFrame(() => {
    const card = ctx && ctx.trophyId
      ? document.querySelector(`#trophy-grid [data-trophy-id="${ctx.trophyId}"]`)
      : null;
    if (card && !card.classList.contains("hidden")) {
      card.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
      card.classList.add("trophy-card-highlight");
      setTimeout(() => card.classList.remove("trophy-card-highlight"), 2200);
    } else if (ctx) {
      window.scrollTo({ top: ctx.scrollY, behavior: "auto" });
    }
  });
}

function initPuzzleTrophyAwardScreen() {
  const panel = document.querySelector("#screen-puzzle-trophy-award .puzzle-award-panel");
  // 演出中に画面(ボタン以外)をタップすると、段階的な表示アニメーションを
  // 即座に完了させる(「タップでスキップ可能」の実装。ボタン自体のタップは
  // 通常のクリック動作を優先するため対象外にする)
  panel.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    panel.classList.add("puzzle-award-skip");
  });
  $("btn-puzzle-award-view").addEventListener("click", () => {
    proceedAfterPuzzleTrophyAward(() => openTrophyListAndHighlight(lastPuzzleAwardTrophyId));
  });
  $("btn-puzzle-award-close").addEventListener("click", () => {
    proceedAfterPuzzleTrophyAward(() => showScreen(puzzleAwardReturnScreenId));
  });
}

// ==========================================================
// 世界7不思議: 解放演出・全制覇演出(第5段階)
// どちらも「続ける」ボタン1つだけの単純な画面で、渡されたafterFn()を
// 呼ぶだけで元の行き先(トロフィー一覧ハイライト、または元の画面)へ戻る。
// prefers-reduced-motionはCSS側(.seven-wonders-seal等のanimation)で
// 対応するため、ここでは演出の有無を分岐しない(表示されるマークアップ自体は
// 同じで、アニメーションだけがCSSのメディアクエリで無効化される)
// ==========================================================
let afterSevenWondersUnlockScreen = null;
let afterSevenWondersOmniscientScreen = null;

function showSevenWondersUnlockScreen(afterFn) {
  afterSevenWondersUnlockScreen = typeof afterFn === "function" ? afterFn : null;
  const def = typeof TrophyModule !== "undefined" && typeof TrophyModule.MYSTERY_HUNTER_NUMBER === "number"
    ? TrophyModule.getDefinition(`trophy_${TrophyModule.MYSTERY_HUNTER_NUMBER}`)
    : null;
  $("seven-wonders-unlock-description").textContent = def ? (def.description || "") : "";
  // この演出は#393「ミステリーハンター」を新規獲得した瞬間にのみ呼ばれる
  // (=常に獲得済み)ため、固有画像を見せてよい。画像が未登録の間は空のまま
  // (既存の封印演出のみ)で、登録済みの場合だけ横長の専用画像を追加表示する
  $("seven-wonders-unlock-icon-wrap").innerHTML = def
    ? trophyHeroImageHtml(trophyImageKey(def.number), def.number, "", "(min-width: 600px) 420px, 92vw")
    : "";
  showScreen("screen-seven-wonders-unlock");
}

function showSevenWondersOmniscientScreen(afterFn) {
  afterSevenWondersOmniscientScreen = typeof afterFn === "function" ? afterFn : null;
  const def = typeof TrophyModule !== "undefined" && typeof TrophyModule.OMNISCIENT_GOD_NUMBER === "number"
    ? TrophyModule.getDefinition(`trophy_${TrophyModule.OMNISCIENT_GOD_NUMBER}`)
    : null;
  $("seven-wonders-omniscient-description").textContent = def ? (def.description || "") : "";
  // 同上。#394「全知全能の神」を新規獲得した瞬間にのみ呼ばれるため、
  // 固有画像を見せてよい
  $("seven-wonders-omniscient-icon-wrap").innerHTML = def
    ? trophyHeroImageHtml(trophyImageKey(def.number), def.number, "", "(min-width: 600px) 420px, 92vw")
    : "";
  const confettiWrap = $("seven-wonders-omniscient-confetti-wrap");
  confettiWrap.innerHTML = "";
  runConfetti(confettiWrap);
  SoundManager.playFanfare();
  showScreen("screen-seven-wonders-omniscient");
}

function initSevenWondersCinematicScreens() {
  $("btn-seven-wonders-unlock-continue").addEventListener("click", () => {
    const fn = afterSevenWondersUnlockScreen;
    afterSevenWondersUnlockScreen = null;
    if (fn) fn(); else showScreen("screen-trophy-list");
  });
  $("btn-seven-wonders-omniscient-continue").addEventListener("click", () => {
    const fn = afterSevenWondersOmniscientScreen;
    afterSevenWondersOmniscientScreen = null;
    if (fn) fn(); else showScreen("screen-trophy-list");
  });
}

// アプリ起動時に1回だけ呼ぶ、追いつき判定(本更新より前からすでに通常
// 謎解き126問を全問獲得済みだった利用者の解放)。新規に解放された場合のみ
// trueを返す(呼び出し元のinitApp()が、その場合だけ解放演出を初期表示に
// 差し込む)
function runSevenWondersStartupCatchUp() {
  if (typeof TrophyModule === "undefined" || typeof TrophyModule.evaluateSevenWondersCatchUp !== "function") return false;
  const result = TrophyModule.evaluateSevenWondersCatchUp();
  const mysteryHunterId = typeof TrophyModule.MYSTERY_HUNTER_NUMBER === "number"
    ? `trophy_${TrophyModule.MYSTERY_HUNTER_NUMBER}` : null;
  return !!mysteryHunterId && result.awardedIds.includes(mysteryHunterId);
}

// ==========================================================
// 世界7不思議: 不正解確定前の確認モーダル・ロック中タップ案内モーダル
// ==========================================================
let sevenWonderConfirmYesBusy = false;
function showSevenWonderConfirm() {
  return new Promise((resolve) => {
    const modal = $("seven-wonder-confirm-modal");
    const yesBtn = $("seven-wonder-confirm-yes");
    const noBtn = $("seven-wonder-confirm-cancel");
    sevenWonderConfirmYesBusy = false;
    modal.classList.remove("hidden");
    function cleanup(result) {
      modal.classList.add("hidden");
      yesBtn.removeEventListener("click", onYes);
      noBtn.removeEventListener("click", onNo);
      resolve(result);
    }
    function onYes() {
      // ボタンを押した瞬間に自分自身を無効化し、二重タップでの多重処理
      // (7日間ロックの二重記録等)を防ぐ
      if (sevenWonderConfirmYesBusy) return;
      sevenWonderConfirmYesBusy = true;
      cleanup(true);
    }
    function onNo() { cleanup(false); }
    yesBtn.addEventListener("click", onYes);
    noBtn.addEventListener("click", onNo);
  });
}

function showSevenWonderLockedModal() {
  const modal = $("seven-wonder-locked-modal");
  modal.classList.remove("hidden");
  const closeBtn = $("seven-wonder-locked-close");
  function onClose() {
    modal.classList.add("hidden");
    closeBtn.removeEventListener("click", onClose);
  }
  closeBtn.addEventListener("click", onClose);
}

// ==========================================================
// トロフィー刷新 Stage E: トロフィー一覧画面(新規・既存の「称号コレクション」
// 画面とは別画面)。107件すべてをカテゴリ別・獲得状況で絞り込んで表示する。
// 性能のため、カードは画面を開くたびに一度だけ全件分DOM生成し、以降の
// 絞り込み切り替えはCSSクラスの切り替え(表示/非表示)のみで行う
// (107件程度ならinnerHTML再構築でも十分軽いが、絞り込み操作のたびに
// 107枚分のDOMを作り直さない方が明らかに無駄が無いため)
// ==========================================================
function trophyEarnedState(def, earnedEntry) {
  if (def.mode === "both") {
    return {
      dual: true,
      flagEarned: !!(earnedEntry && earnedEntry.flag),
      capitalEarned: !!(earnedEntry && earnedEntry.capital),
      flagEarnedAt: earnedEntry && earnedEntry.flag ? earnedEntry.flag.earnedAt : null,
      capitalEarnedAt: earnedEntry && earnedEntry.capital ? earnedEntry.capital.earnedAt : null,
    };
  }
  return {
    dual: false,
    earned: !!(earnedEntry && earnedEntry.earnedAt),
    earnedAt: earnedEntry ? earnedEntry.earnedAt : null,
  };
}

// 後方互換: 番号をキーに画像URLを1件登録すると、一覧・詳細画面の丸
// アイコンがその画像に差し替わる(現時点ではどの番号も未登録のため、
// 既存の絵文字アイコン表示は一切変わらない)。保存データ・判定ロジック
// (js/trophy.js)には関与しない、表示専用のマッピング
const TROPHY_ICON_IMAGE_URLS = {};

// ============================================================
// トロフィー固有画像 表示機構
// ------------------------------------------------------------
// 「画像制作専用キー」(トロフィー画像制作事前調査で定義した単位。
// 通常は trophy_<表示番号>、国旗/首都で独立に獲得する32種類
// (TrophyModule.isDualSplitCardNumber()対象)は trophy_<表示番号>_flag /
// trophy_<表示番号>_capital)ごとに、128/256/512pxのWebP画像パスを
// 登録する。ここに追加するだけで一覧・詳細・各種獲得演出の丸アイコンが
// 自動的に画像表示へ切り替わる。未登録の番号・カテゴリーは既存の絵文字/
// SVG表示のまま変わらない。判定・保存データ・獲得条件には一切関与しない、
// 表示専用の対応表(将来452件分をここに追記していく)
const TROPHY_IMAGE_ASSETS = {
  trophy_1_flag: { 128: "assets/trophies/128/trophy_1_flag.webp", 256: "assets/trophies/256/trophy_1_flag.webp", 512: "assets/trophies/512/trophy_1_flag.webp" },
  trophy_2_flag: { 128: "assets/trophies/128/trophy_2_flag.webp", 256: "assets/trophies/256/trophy_2_flag.webp", 512: "assets/trophies/512/trophy_2_flag.webp" },
  trophy_3_flag: { 128: "assets/trophies/128/trophy_3_flag.webp", 256: "assets/trophies/256/trophy_3_flag.webp", 512: "assets/trophies/512/trophy_3_flag.webp" },
  trophy_4_flag: { 128: "assets/trophies/128/trophy_4_flag.webp", 256: "assets/trophies/256/trophy_4_flag.webp", 512: "assets/trophies/512/trophy_4_flag.webp" },
  trophy_5_flag: { 128: "assets/trophies/128/trophy_5_flag.webp", 256: "assets/trophies/256/trophy_5_flag.webp", 512: "assets/trophies/512/trophy_5_flag.webp" },
  trophy_6_flag: { 128: "assets/trophies/128/trophy_6_flag.webp", 256: "assets/trophies/256/trophy_6_flag.webp", 512: "assets/trophies/512/trophy_6_flag.webp" },
  trophy_7_flag: { 128: "assets/trophies/128/trophy_7_flag.webp", 256: "assets/trophies/256/trophy_7_flag.webp", 512: "assets/trophies/512/trophy_7_flag.webp" },
  trophy_8_flag: { 128: "assets/trophies/128/trophy_8_flag.webp", 256: "assets/trophies/256/trophy_8_flag.webp", 512: "assets/trophies/512/trophy_8_flag.webp" },
  trophy_9_flag: { 128: "assets/trophies/128/trophy_9_flag.webp", 256: "assets/trophies/256/trophy_9_flag.webp", 512: "assets/trophies/512/trophy_9_flag.webp" },
  trophy_10_flag: { 128: "assets/trophies/128/trophy_10_flag.webp", 256: "assets/trophies/256/trophy_10_flag.webp", 512: "assets/trophies/512/trophy_10_flag.webp" },
  trophy_11_flag: { 128: "assets/trophies/128/trophy_11_flag.webp", 256: "assets/trophies/256/trophy_11_flag.webp", 512: "assets/trophies/512/trophy_11_flag.webp" },
  trophy_12_flag: { 128: "assets/trophies/128/trophy_12_flag.webp", 256: "assets/trophies/256/trophy_12_flag.webp", 512: "assets/trophies/512/trophy_12_flag.webp" },
  trophy_13_flag: { 128: "assets/trophies/128/trophy_13_flag.webp", 256: "assets/trophies/256/trophy_13_flag.webp", 512: "assets/trophies/512/trophy_13_flag.webp" },
  trophy_14_flag: { 128: "assets/trophies/128/trophy_14_flag.webp", 256: "assets/trophies/256/trophy_14_flag.webp", 512: "assets/trophies/512/trophy_14_flag.webp" },
  trophy_15_flag: { 128: "assets/trophies/128/trophy_15_flag.webp", 256: "assets/trophies/256/trophy_15_flag.webp", 512: "assets/trophies/512/trophy_15_flag.webp" },
  trophy_16_flag: { 128: "assets/trophies/128/trophy_16_flag.webp", 256: "assets/trophies/256/trophy_16_flag.webp", 512: "assets/trophies/512/trophy_16_flag.webp" },
  trophy_17_flag: { 128: "assets/trophies/128/trophy_17_flag.webp", 256: "assets/trophies/256/trophy_17_flag.webp", 512: "assets/trophies/512/trophy_17_flag.webp" },
  trophy_18_flag: { 128: "assets/trophies/128/trophy_18_flag.webp", 256: "assets/trophies/256/trophy_18_flag.webp", 512: "assets/trophies/512/trophy_18_flag.webp" },
  trophy_19_flag: { 128: "assets/trophies/128/trophy_19_flag.webp", 256: "assets/trophies/256/trophy_19_flag.webp", 512: "assets/trophies/512/trophy_19_flag.webp" },
  trophy_21_flag: { 128: "assets/trophies/128/trophy_21_flag.webp", 256: "assets/trophies/256/trophy_21_flag.webp", 512: "assets/trophies/512/trophy_21_flag.webp" },
  trophy_26_flag: { 128: "assets/trophies/128/trophy_26_flag.webp", 256: "assets/trophies/256/trophy_26_flag.webp", 512: "assets/trophies/512/trophy_26_flag.webp" },
  trophy_27_flag: { 128: "assets/trophies/128/trophy_27_flag.webp", 256: "assets/trophies/256/trophy_27_flag.webp", 512: "assets/trophies/512/trophy_27_flag.webp" },
  trophy_30_flag: { 128: "assets/trophies/128/trophy_30_flag.webp", 256: "assets/trophies/256/trophy_30_flag.webp", 512: "assets/trophies/512/trophy_30_flag.webp" },
  trophy_31_flag: { 128: "assets/trophies/128/trophy_31_flag.webp", 256: "assets/trophies/256/trophy_31_flag.webp", 512: "assets/trophies/512/trophy_31_flag.webp" },
  trophy_32_flag: { 128: "assets/trophies/128/trophy_32_flag.webp", 256: "assets/trophies/256/trophy_32_flag.webp", 512: "assets/trophies/512/trophy_32_flag.webp" },
  trophy_33_flag: { 128: "assets/trophies/128/trophy_33_flag.webp", 256: "assets/trophies/256/trophy_33_flag.webp", 512: "assets/trophies/512/trophy_33_flag.webp" },
  trophy_34_flag: { 128: "assets/trophies/128/trophy_34_flag.webp", 256: "assets/trophies/256/trophy_34_flag.webp", 512: "assets/trophies/512/trophy_34_flag.webp" },
  trophy_35_flag: { 128: "assets/trophies/128/trophy_35_flag.webp", 256: "assets/trophies/256/trophy_35_flag.webp", 512: "assets/trophies/512/trophy_35_flag.webp" },
  trophy_36_flag: { 128: "assets/trophies/128/trophy_36_flag.webp", 256: "assets/trophies/256/trophy_36_flag.webp", 512: "assets/trophies/512/trophy_36_flag.webp" },
  trophy_37_flag: { 128: "assets/trophies/128/trophy_37_flag.webp", 256: "assets/trophies/256/trophy_37_flag.webp", 512: "assets/trophies/512/trophy_37_flag.webp" },
  trophy_38_flag: { 128: "assets/trophies/128/trophy_38_flag.webp", 256: "assets/trophies/256/trophy_38_flag.webp", 512: "assets/trophies/512/trophy_38_flag.webp" },
  trophy_39_flag: { 128: "assets/trophies/128/trophy_39_flag.webp", 256: "assets/trophies/256/trophy_39_flag.webp", 512: "assets/trophies/512/trophy_39_flag.webp" },
  trophy_1_capital: { 128: "assets/trophies/128/trophy_1_capital.webp", 256: "assets/trophies/256/trophy_1_capital.webp", 512: "assets/trophies/512/trophy_1_capital.webp" },
  trophy_2_capital: { 128: "assets/trophies/128/trophy_2_capital.webp", 256: "assets/trophies/256/trophy_2_capital.webp", 512: "assets/trophies/512/trophy_2_capital.webp" },
  trophy_3_capital: { 128: "assets/trophies/128/trophy_3_capital.webp", 256: "assets/trophies/256/trophy_3_capital.webp", 512: "assets/trophies/512/trophy_3_capital.webp" },
  trophy_4_capital: { 128: "assets/trophies/128/trophy_4_capital.webp", 256: "assets/trophies/256/trophy_4_capital.webp", 512: "assets/trophies/512/trophy_4_capital.webp" },
  trophy_5_capital: { 128: "assets/trophies/128/trophy_5_capital.webp", 256: "assets/trophies/256/trophy_5_capital.webp", 512: "assets/trophies/512/trophy_5_capital.webp" },
  trophy_6_capital: { 128: "assets/trophies/128/trophy_6_capital.webp", 256: "assets/trophies/256/trophy_6_capital.webp", 512: "assets/trophies/512/trophy_6_capital.webp" },
  trophy_7_capital: { 128: "assets/trophies/128/trophy_7_capital.webp", 256: "assets/trophies/256/trophy_7_capital.webp", 512: "assets/trophies/512/trophy_7_capital.webp" },
  trophy_8_capital: { 128: "assets/trophies/128/trophy_8_capital.webp", 256: "assets/trophies/256/trophy_8_capital.webp", 512: "assets/trophies/512/trophy_8_capital.webp" },
  trophy_9_capital: { 128: "assets/trophies/128/trophy_9_capital.webp", 256: "assets/trophies/256/trophy_9_capital.webp", 512: "assets/trophies/512/trophy_9_capital.webp" },
  trophy_10_capital: { 128: "assets/trophies/128/trophy_10_capital.webp", 256: "assets/trophies/256/trophy_10_capital.webp", 512: "assets/trophies/512/trophy_10_capital.webp" },
  trophy_11_capital: { 128: "assets/trophies/128/trophy_11_capital.webp", 256: "assets/trophies/256/trophy_11_capital.webp", 512: "assets/trophies/512/trophy_11_capital.webp" },
  trophy_12_capital: { 128: "assets/trophies/128/trophy_12_capital.webp", 256: "assets/trophies/256/trophy_12_capital.webp", 512: "assets/trophies/512/trophy_12_capital.webp" },
  trophy_13_capital: { 128: "assets/trophies/128/trophy_13_capital.webp", 256: "assets/trophies/256/trophy_13_capital.webp", 512: "assets/trophies/512/trophy_13_capital.webp" },
  trophy_14_capital: { 128: "assets/trophies/128/trophy_14_capital.webp", 256: "assets/trophies/256/trophy_14_capital.webp", 512: "assets/trophies/512/trophy_14_capital.webp" },
  trophy_15_capital: { 128: "assets/trophies/128/trophy_15_capital.webp", 256: "assets/trophies/256/trophy_15_capital.webp", 512: "assets/trophies/512/trophy_15_capital.webp" },
  trophy_16_capital: { 128: "assets/trophies/128/trophy_16_capital.webp", 256: "assets/trophies/256/trophy_16_capital.webp", 512: "assets/trophies/512/trophy_16_capital.webp" },
  trophy_17_capital: { 128: "assets/trophies/128/trophy_17_capital.webp", 256: "assets/trophies/256/trophy_17_capital.webp", 512: "assets/trophies/512/trophy_17_capital.webp" },
  trophy_18_capital: { 128: "assets/trophies/128/trophy_18_capital.webp", 256: "assets/trophies/256/trophy_18_capital.webp", 512: "assets/trophies/512/trophy_18_capital.webp" },
  trophy_19_capital: { 128: "assets/trophies/128/trophy_19_capital.webp", 256: "assets/trophies/256/trophy_19_capital.webp", 512: "assets/trophies/512/trophy_19_capital.webp" },
  trophy_21_capital: { 128: "assets/trophies/128/trophy_21_capital.webp", 256: "assets/trophies/256/trophy_21_capital.webp", 512: "assets/trophies/512/trophy_21_capital.webp" },
  trophy_26_capital: { 128: "assets/trophies/128/trophy_26_capital.webp", 256: "assets/trophies/256/trophy_26_capital.webp", 512: "assets/trophies/512/trophy_26_capital.webp" },
  trophy_27_capital: { 128: "assets/trophies/128/trophy_27_capital.webp", 256: "assets/trophies/256/trophy_27_capital.webp", 512: "assets/trophies/512/trophy_27_capital.webp" },
  trophy_30_capital: { 128: "assets/trophies/128/trophy_30_capital.webp", 256: "assets/trophies/256/trophy_30_capital.webp", 512: "assets/trophies/512/trophy_30_capital.webp" },
  trophy_31_capital: { 128: "assets/trophies/128/trophy_31_capital.webp", 256: "assets/trophies/256/trophy_31_capital.webp", 512: "assets/trophies/512/trophy_31_capital.webp" },
  trophy_32_capital: { 128: "assets/trophies/128/trophy_32_capital.webp", 256: "assets/trophies/256/trophy_32_capital.webp", 512: "assets/trophies/512/trophy_32_capital.webp" },
  trophy_33_capital: { 128: "assets/trophies/128/trophy_33_capital.webp", 256: "assets/trophies/256/trophy_33_capital.webp", 512: "assets/trophies/512/trophy_33_capital.webp" },
  trophy_34_capital: { 128: "assets/trophies/128/trophy_34_capital.webp", 256: "assets/trophies/256/trophy_34_capital.webp", 512: "assets/trophies/512/trophy_34_capital.webp" },
  trophy_35_capital: { 128: "assets/trophies/128/trophy_35_capital.webp", 256: "assets/trophies/256/trophy_35_capital.webp", 512: "assets/trophies/512/trophy_35_capital.webp" },
  trophy_36_capital: { 128: "assets/trophies/128/trophy_36_capital.webp", 256: "assets/trophies/256/trophy_36_capital.webp", 512: "assets/trophies/512/trophy_36_capital.webp" },
  trophy_37_capital: { 128: "assets/trophies/128/trophy_37_capital.webp", 256: "assets/trophies/256/trophy_37_capital.webp", 512: "assets/trophies/512/trophy_37_capital.webp" },
  trophy_38_capital: { 128: "assets/trophies/128/trophy_38_capital.webp", 256: "assets/trophies/256/trophy_38_capital.webp", 512: "assets/trophies/512/trophy_38_capital.webp" },
  trophy_39_capital: { 128: "assets/trophies/128/trophy_39_capital.webp", 256: "assets/trophies/256/trophy_39_capital.webp", 512: "assets/trophies/512/trophy_39_capital.webp" },
  trophy_20: { 128: "assets/trophies/128/trophy_20.webp", 256: "assets/trophies/256/trophy_20.webp", 512: "assets/trophies/512/trophy_20.webp" },
  trophy_22: { 128: "assets/trophies/128/trophy_22.webp", 256: "assets/trophies/256/trophy_22.webp", 512: "assets/trophies/512/trophy_22.webp" },
  trophy_23: { 128: "assets/trophies/128/trophy_23.webp", 256: "assets/trophies/256/trophy_23.webp", 512: "assets/trophies/512/trophy_23.webp" },
  trophy_24: { 128: "assets/trophies/128/trophy_24.webp", 256: "assets/trophies/256/trophy_24.webp", 512: "assets/trophies/512/trophy_24.webp" },
  trophy_25: { 128: "assets/trophies/128/trophy_25.webp", 256: "assets/trophies/256/trophy_25.webp", 512: "assets/trophies/512/trophy_25.webp" },
  trophy_28: { 128: "assets/trophies/128/trophy_28.webp", 256: "assets/trophies/256/trophy_28.webp", 512: "assets/trophies/512/trophy_28.webp" },
  trophy_29: { 128: "assets/trophies/128/trophy_29.webp", 256: "assets/trophies/256/trophy_29.webp", 512: "assets/trophies/512/trophy_29.webp" },
  trophy_40: { 128: "assets/trophies/128/trophy_40.webp", 256: "assets/trophies/256/trophy_40.webp", 512: "assets/trophies/512/trophy_40.webp" },
  trophy_41: { 128: "assets/trophies/128/trophy_41.webp", 256: "assets/trophies/256/trophy_41.webp", 512: "assets/trophies/512/trophy_41.webp" },
  trophy_42: { 128: "assets/trophies/128/trophy_42.webp", 256: "assets/trophies/256/trophy_42.webp", 512: "assets/trophies/512/trophy_42.webp" },
  trophy_43: { 128: "assets/trophies/128/trophy_43.webp", 256: "assets/trophies/256/trophy_43.webp", 512: "assets/trophies/512/trophy_43.webp" },
  trophy_44: { 128: "assets/trophies/128/trophy_44.webp", 256: "assets/trophies/256/trophy_44.webp", 512: "assets/trophies/512/trophy_44.webp" },
  trophy_45: { 128: "assets/trophies/128/trophy_45.webp", 256: "assets/trophies/256/trophy_45.webp", 512: "assets/trophies/512/trophy_45.webp" },
  trophy_46: { 128: "assets/trophies/128/trophy_46.webp", 256: "assets/trophies/256/trophy_46.webp", 512: "assets/trophies/512/trophy_46.webp" },
  trophy_47: { 128: "assets/trophies/128/trophy_47.webp", 256: "assets/trophies/256/trophy_47.webp", 512: "assets/trophies/512/trophy_47.webp" },
  trophy_48: { 128: "assets/trophies/128/trophy_48.webp", 256: "assets/trophies/256/trophy_48.webp", 512: "assets/trophies/512/trophy_48.webp" },
  trophy_49: { 128: "assets/trophies/128/trophy_49.webp", 256: "assets/trophies/256/trophy_49.webp", 512: "assets/trophies/512/trophy_49.webp" },
  trophy_51: { 128: "assets/trophies/128/trophy_51.webp", 256: "assets/trophies/256/trophy_51.webp", 512: "assets/trophies/512/trophy_51.webp" },
  trophy_52: { 128: "assets/trophies/128/trophy_52.webp", 256: "assets/trophies/256/trophy_52.webp", 512: "assets/trophies/512/trophy_52.webp" },
  trophy_53: { 128: "assets/trophies/128/trophy_53.webp", 256: "assets/trophies/256/trophy_53.webp", 512: "assets/trophies/512/trophy_53.webp" },
  trophy_54: { 128: "assets/trophies/128/trophy_54.webp", 256: "assets/trophies/256/trophy_54.webp", 512: "assets/trophies/512/trophy_54.webp" },
  trophy_58: { 128: "assets/trophies/128/trophy_58.webp", 256: "assets/trophies/256/trophy_58.webp", 512: "assets/trophies/512/trophy_58.webp" },
  trophy_59: { 128: "assets/trophies/128/trophy_59.webp", 256: "assets/trophies/256/trophy_59.webp", 512: "assets/trophies/512/trophy_59.webp" },
  trophy_60: { 128: "assets/trophies/128/trophy_60.webp", 256: "assets/trophies/256/trophy_60.webp", 512: "assets/trophies/512/trophy_60.webp" },
  trophy_61: { 128: "assets/trophies/128/trophy_61.webp", 256: "assets/trophies/256/trophy_61.webp", 512: "assets/trophies/512/trophy_61.webp" },
  trophy_62: { 128: "assets/trophies/128/trophy_62.webp", 256: "assets/trophies/256/trophy_62.webp", 512: "assets/trophies/512/trophy_62.webp" },
  trophy_63: { 128: "assets/trophies/128/trophy_63.webp", 256: "assets/trophies/256/trophy_63.webp", 512: "assets/trophies/512/trophy_63.webp" },
  trophy_64: { 128: "assets/trophies/128/trophy_64.webp", 256: "assets/trophies/256/trophy_64.webp", 512: "assets/trophies/512/trophy_64.webp" },
  trophy_65: { 128: "assets/trophies/128/trophy_65.webp", 256: "assets/trophies/256/trophy_65.webp", 512: "assets/trophies/512/trophy_65.webp" },
  trophy_66: { 128: "assets/trophies/128/trophy_66.webp", 256: "assets/trophies/256/trophy_66.webp", 512: "assets/trophies/512/trophy_66.webp" },
  trophy_67: { 128: "assets/trophies/128/trophy_67.webp", 256: "assets/trophies/256/trophy_67.webp", 512: "assets/trophies/512/trophy_67.webp" },
  trophy_68: { 128: "assets/trophies/128/trophy_68.webp", 256: "assets/trophies/256/trophy_68.webp", 512: "assets/trophies/512/trophy_68.webp" },
  trophy_69: { 128: "assets/trophies/128/trophy_69.webp", 256: "assets/trophies/256/trophy_69.webp", 512: "assets/trophies/512/trophy_69.webp" },
  trophy_70: { 128: "assets/trophies/128/trophy_70.webp", 256: "assets/trophies/256/trophy_70.webp", 512: "assets/trophies/512/trophy_70.webp" },
  trophy_71: { 128: "assets/trophies/128/trophy_71.webp", 256: "assets/trophies/256/trophy_71.webp", 512: "assets/trophies/512/trophy_71.webp" },
  trophy_72: { 128: "assets/trophies/128/trophy_72.webp", 256: "assets/trophies/256/trophy_72.webp", 512: "assets/trophies/512/trophy_72.webp" },
  trophy_73: { 128: "assets/trophies/128/trophy_73.webp", 256: "assets/trophies/256/trophy_73.webp", 512: "assets/trophies/512/trophy_73.webp" },
  trophy_74: { 128: "assets/trophies/128/trophy_74.webp", 256: "assets/trophies/256/trophy_74.webp", 512: "assets/trophies/512/trophy_74.webp" },
  trophy_75: { 128: "assets/trophies/128/trophy_75.webp", 256: "assets/trophies/256/trophy_75.webp", 512: "assets/trophies/512/trophy_75.webp" },
  trophy_76: { 128: "assets/trophies/128/trophy_76.webp", 256: "assets/trophies/256/trophy_76.webp", 512: "assets/trophies/512/trophy_76.webp" },
  trophy_77: { 128: "assets/trophies/128/trophy_77.webp", 256: "assets/trophies/256/trophy_77.webp", 512: "assets/trophies/512/trophy_77.webp" },
  trophy_78: { 128: "assets/trophies/128/trophy_78.webp", 256: "assets/trophies/256/trophy_78.webp", 512: "assets/trophies/512/trophy_78.webp" },
  trophy_79: { 128: "assets/trophies/128/trophy_79.webp", 256: "assets/trophies/256/trophy_79.webp", 512: "assets/trophies/512/trophy_79.webp" },
  trophy_80: { 128: "assets/trophies/128/trophy_80.webp", 256: "assets/trophies/256/trophy_80.webp", 512: "assets/trophies/512/trophy_80.webp" },
  trophy_81: { 128: "assets/trophies/128/trophy_81.webp", 256: "assets/trophies/256/trophy_81.webp", 512: "assets/trophies/512/trophy_81.webp" },
  trophy_82: { 128: "assets/trophies/128/trophy_82.webp", 256: "assets/trophies/256/trophy_82.webp", 512: "assets/trophies/512/trophy_82.webp" },
  trophy_83: { 128: "assets/trophies/128/trophy_83.webp", 256: "assets/trophies/256/trophy_83.webp", 512: "assets/trophies/512/trophy_83.webp" },
  trophy_84: { 128: "assets/trophies/128/trophy_84.webp", 256: "assets/trophies/256/trophy_84.webp", 512: "assets/trophies/512/trophy_84.webp" },
  trophy_85: { 128: "assets/trophies/128/trophy_85.webp", 256: "assets/trophies/256/trophy_85.webp", 512: "assets/trophies/512/trophy_85.webp" },
  trophy_86: { 128: "assets/trophies/128/trophy_86.webp", 256: "assets/trophies/256/trophy_86.webp", 512: "assets/trophies/512/trophy_86.webp" },
  trophy_87: { 128: "assets/trophies/128/trophy_87.webp", 256: "assets/trophies/256/trophy_87.webp", 512: "assets/trophies/512/trophy_87.webp" },
  trophy_88: { 128: "assets/trophies/128/trophy_88.webp", 256: "assets/trophies/256/trophy_88.webp", 512: "assets/trophies/512/trophy_88.webp" },
  trophy_89: { 128: "assets/trophies/128/trophy_89.webp", 256: "assets/trophies/256/trophy_89.webp", 512: "assets/trophies/512/trophy_89.webp" },
  trophy_91: { 128: "assets/trophies/128/trophy_91.webp", 256: "assets/trophies/256/trophy_91.webp", 512: "assets/trophies/512/trophy_91.webp" },
  trophy_92: { 128: "assets/trophies/128/trophy_92.webp", 256: "assets/trophies/256/trophy_92.webp", 512: "assets/trophies/512/trophy_92.webp" },
  trophy_93: { 128: "assets/trophies/128/trophy_93.webp", 256: "assets/trophies/256/trophy_93.webp", 512: "assets/trophies/512/trophy_93.webp" },
  trophy_94: { 128: "assets/trophies/128/trophy_94.webp", 256: "assets/trophies/256/trophy_94.webp", 512: "assets/trophies/512/trophy_94.webp" },
  trophy_95: { 128: "assets/trophies/128/trophy_95.webp", 256: "assets/trophies/256/trophy_95.webp", 512: "assets/trophies/512/trophy_95.webp" },
  trophy_96: { 128: "assets/trophies/128/trophy_96.webp", 256: "assets/trophies/256/trophy_96.webp", 512: "assets/trophies/512/trophy_96.webp" },
  trophy_97: { 128: "assets/trophies/128/trophy_97.webp", 256: "assets/trophies/256/trophy_97.webp", 512: "assets/trophies/512/trophy_97.webp" },
  trophy_98: { 128: "assets/trophies/128/trophy_98.webp", 256: "assets/trophies/256/trophy_98.webp", 512: "assets/trophies/512/trophy_98.webp" },
  trophy_99: { 128: "assets/trophies/128/trophy_99.webp", 256: "assets/trophies/256/trophy_99.webp", 512: "assets/trophies/512/trophy_99.webp" },
  trophy_100: { 128: "assets/trophies/128/trophy_100.webp", 256: "assets/trophies/256/trophy_100.webp", 512: "assets/trophies/512/trophy_100.webp" },
  trophy_101: { 128: "assets/trophies/128/trophy_101.webp", 256: "assets/trophies/256/trophy_101.webp", 512: "assets/trophies/512/trophy_101.webp" },
  trophy_102: { 128: "assets/trophies/128/trophy_102.webp", 256: "assets/trophies/256/trophy_102.webp", 512: "assets/trophies/512/trophy_102.webp" },
  trophy_103: { 128: "assets/trophies/128/trophy_103.webp", 256: "assets/trophies/256/trophy_103.webp", 512: "assets/trophies/512/trophy_103.webp" },
  trophy_104: { 128: "assets/trophies/128/trophy_104.webp", 256: "assets/trophies/256/trophy_104.webp", 512: "assets/trophies/512/trophy_104.webp" },
  trophy_105: { 128: "assets/trophies/128/trophy_105.webp", 256: "assets/trophies/256/trophy_105.webp", 512: "assets/trophies/512/trophy_105.webp" },
  trophy_106: { 128: "assets/trophies/128/trophy_106.webp", 256: "assets/trophies/256/trophy_106.webp", 512: "assets/trophies/512/trophy_106.webp" },
  trophy_107: { 128: "assets/trophies/128/trophy_107.webp", 256: "assets/trophies/256/trophy_107.webp", 512: "assets/trophies/512/trophy_107.webp" },
  trophy_108: { 128: "assets/trophies/128/trophy_108.webp", 256: "assets/trophies/256/trophy_108.webp", 512: "assets/trophies/512/trophy_108.webp" },
  trophy_109: { 128: "assets/trophies/128/trophy_109.webp", 256: "assets/trophies/256/trophy_109.webp", 512: "assets/trophies/512/trophy_109.webp" },
  trophy_110: { 128: "assets/trophies/128/trophy_110.webp", 256: "assets/trophies/256/trophy_110.webp", 512: "assets/trophies/512/trophy_110.webp" },
  trophy_111: { 128: "assets/trophies/128/trophy_111.webp", 256: "assets/trophies/256/trophy_111.webp", 512: "assets/trophies/512/trophy_111.webp" },
  trophy_112: { 128: "assets/trophies/128/trophy_112.webp", 256: "assets/trophies/256/trophy_112.webp", 512: "assets/trophies/512/trophy_112.webp" },
  trophy_113: { 128: "assets/trophies/128/trophy_113.webp", 256: "assets/trophies/256/trophy_113.webp", 512: "assets/trophies/512/trophy_113.webp" },
  trophy_114: { 128: "assets/trophies/128/trophy_114.webp", 256: "assets/trophies/256/trophy_114.webp", 512: "assets/trophies/512/trophy_114.webp" },
  trophy_115: { 128: "assets/trophies/128/trophy_115.webp", 256: "assets/trophies/256/trophy_115.webp", 512: "assets/trophies/512/trophy_115.webp" },
  trophy_116: { 128: "assets/trophies/128/trophy_116.webp", 256: "assets/trophies/256/trophy_116.webp", 512: "assets/trophies/512/trophy_116.webp" },
  trophy_117: { 128: "assets/trophies/128/trophy_117.webp", 256: "assets/trophies/256/trophy_117.webp", 512: "assets/trophies/512/trophy_117.webp" },
  trophy_118: { 128: "assets/trophies/128/trophy_118.webp", 256: "assets/trophies/256/trophy_118.webp", 512: "assets/trophies/512/trophy_118.webp" },
  trophy_119: { 128: "assets/trophies/128/trophy_119.webp", 256: "assets/trophies/256/trophy_119.webp", 512: "assets/trophies/512/trophy_119.webp" },
  trophy_120: { 128: "assets/trophies/128/trophy_120.webp", 256: "assets/trophies/256/trophy_120.webp", 512: "assets/trophies/512/trophy_120.webp" },
  trophy_121: { 128: "assets/trophies/128/trophy_121.webp", 256: "assets/trophies/256/trophy_121.webp", 512: "assets/trophies/512/trophy_121.webp" },
  trophy_122: { 128: "assets/trophies/128/trophy_122.webp", 256: "assets/trophies/256/trophy_122.webp", 512: "assets/trophies/512/trophy_122.webp" },
  trophy_123: { 128: "assets/trophies/128/trophy_123.webp", 256: "assets/trophies/256/trophy_123.webp", 512: "assets/trophies/512/trophy_123.webp" },
  trophy_124: { 128: "assets/trophies/128/trophy_124.webp", 256: "assets/trophies/256/trophy_124.webp", 512: "assets/trophies/512/trophy_124.webp" },
  trophy_125: { 128: "assets/trophies/128/trophy_125.webp", 256: "assets/trophies/256/trophy_125.webp", 512: "assets/trophies/512/trophy_125.webp" },
  trophy_126: { 128: "assets/trophies/128/trophy_126.webp", 256: "assets/trophies/256/trophy_126.webp", 512: "assets/trophies/512/trophy_126.webp" },
  trophy_127: { 128: "assets/trophies/128/trophy_127.webp", 256: "assets/trophies/256/trophy_127.webp", 512: "assets/trophies/512/trophy_127.webp" },
  trophy_128: { 128: "assets/trophies/128/trophy_128.webp", 256: "assets/trophies/256/trophy_128.webp", 512: "assets/trophies/512/trophy_128.webp" },
  trophy_129: { 128: "assets/trophies/128/trophy_129.webp", 256: "assets/trophies/256/trophy_129.webp", 512: "assets/trophies/512/trophy_129.webp" },
  trophy_130: { 128: "assets/trophies/128/trophy_130.webp", 256: "assets/trophies/256/trophy_130.webp", 512: "assets/trophies/512/trophy_130.webp" },
  trophy_131: { 128: "assets/trophies/128/trophy_131.webp", 256: "assets/trophies/256/trophy_131.webp", 512: "assets/trophies/512/trophy_131.webp" },
  trophy_132: { 128: "assets/trophies/128/trophy_132.webp", 256: "assets/trophies/256/trophy_132.webp", 512: "assets/trophies/512/trophy_132.webp" },
  trophy_133: { 128: "assets/trophies/128/trophy_133.webp", 256: "assets/trophies/256/trophy_133.webp", 512: "assets/trophies/512/trophy_133.webp" },
  trophy_134: { 128: "assets/trophies/128/trophy_134.webp", 256: "assets/trophies/256/trophy_134.webp", 512: "assets/trophies/512/trophy_134.webp" },
  trophy_135: { 128: "assets/trophies/128/trophy_135.webp", 256: "assets/trophies/256/trophy_135.webp", 512: "assets/trophies/512/trophy_135.webp" },
  trophy_136: { 128: "assets/trophies/128/trophy_136.webp", 256: "assets/trophies/256/trophy_136.webp", 512: "assets/trophies/512/trophy_136.webp" },
  trophy_137: { 128: "assets/trophies/128/trophy_137.webp", 256: "assets/trophies/256/trophy_137.webp", 512: "assets/trophies/512/trophy_137.webp" },
  trophy_138: { 128: "assets/trophies/128/trophy_138.webp", 256: "assets/trophies/256/trophy_138.webp", 512: "assets/trophies/512/trophy_138.webp" },
  trophy_139: { 128: "assets/trophies/128/trophy_139.webp", 256: "assets/trophies/256/trophy_139.webp", 512: "assets/trophies/512/trophy_139.webp" },
  trophy_140: { 128: "assets/trophies/128/trophy_140.webp", 256: "assets/trophies/256/trophy_140.webp", 512: "assets/trophies/512/trophy_140.webp" },
  trophy_141: { 128: "assets/trophies/128/trophy_141.webp", 256: "assets/trophies/256/trophy_141.webp", 512: "assets/trophies/512/trophy_141.webp" },
  trophy_142: { 128: "assets/trophies/128/trophy_142.webp", 256: "assets/trophies/256/trophy_142.webp", 512: "assets/trophies/512/trophy_142.webp" },
  trophy_143: { 128: "assets/trophies/128/trophy_143.webp", 256: "assets/trophies/256/trophy_143.webp", 512: "assets/trophies/512/trophy_143.webp" },
  trophy_144: { 128: "assets/trophies/128/trophy_144.webp", 256: "assets/trophies/256/trophy_144.webp", 512: "assets/trophies/512/trophy_144.webp" },
  trophy_145: { 128: "assets/trophies/128/trophy_145.webp", 256: "assets/trophies/256/trophy_145.webp", 512: "assets/trophies/512/trophy_145.webp" },
  trophy_146: { 128: "assets/trophies/128/trophy_146.webp", 256: "assets/trophies/256/trophy_146.webp", 512: "assets/trophies/512/trophy_146.webp" },
  trophy_147: { 128: "assets/trophies/128/trophy_147.webp", 256: "assets/trophies/256/trophy_147.webp", 512: "assets/trophies/512/trophy_147.webp" },
  trophy_148: { 128: "assets/trophies/128/trophy_148.webp", 256: "assets/trophies/256/trophy_148.webp", 512: "assets/trophies/512/trophy_148.webp" },
  trophy_149: { 128: "assets/trophies/128/trophy_149.webp", 256: "assets/trophies/256/trophy_149.webp", 512: "assets/trophies/512/trophy_149.webp" },
  trophy_150: { 128: "assets/trophies/128/trophy_150.webp", 256: "assets/trophies/256/trophy_150.webp", 512: "assets/trophies/512/trophy_150.webp" },
  trophy_151: { 128: "assets/trophies/128/trophy_151.webp", 256: "assets/trophies/256/trophy_151.webp", 512: "assets/trophies/512/trophy_151.webp" },
  trophy_152: { 128: "assets/trophies/128/trophy_152.webp", 256: "assets/trophies/256/trophy_152.webp", 512: "assets/trophies/512/trophy_152.webp" },
  trophy_153: { 128: "assets/trophies/128/trophy_153.webp", 256: "assets/trophies/256/trophy_153.webp", 512: "assets/trophies/512/trophy_153.webp" },
  trophy_154: { 128: "assets/trophies/128/trophy_154.webp", 256: "assets/trophies/256/trophy_154.webp", 512: "assets/trophies/512/trophy_154.webp" },
  trophy_155: { 128: "assets/trophies/128/trophy_155.webp", 256: "assets/trophies/256/trophy_155.webp", 512: "assets/trophies/512/trophy_155.webp" },
  trophy_156: { 128: "assets/trophies/128/trophy_156.webp", 256: "assets/trophies/256/trophy_156.webp", 512: "assets/trophies/512/trophy_156.webp" },
  trophy_157: { 128: "assets/trophies/128/trophy_157.webp", 256: "assets/trophies/256/trophy_157.webp", 512: "assets/trophies/512/trophy_157.webp" },
  trophy_158: { 128: "assets/trophies/128/trophy_158.webp", 256: "assets/trophies/256/trophy_158.webp", 512: "assets/trophies/512/trophy_158.webp" },
  // 「世界の国どこかな？」第1弾(No.159〜174、2026年追加)
  trophy_159: { 128: "assets/trophies/128/trophy_159.webp", 256: "assets/trophies/256/trophy_159.webp", 512: "assets/trophies/512/trophy_159.webp" },
  trophy_160: { 128: "assets/trophies/128/trophy_160.webp", 256: "assets/trophies/256/trophy_160.webp", 512: "assets/trophies/512/trophy_160.webp" },
  trophy_161: { 128: "assets/trophies/128/trophy_161.webp", 256: "assets/trophies/256/trophy_161.webp", 512: "assets/trophies/512/trophy_161.webp" },
  trophy_162: { 128: "assets/trophies/128/trophy_162.webp", 256: "assets/trophies/256/trophy_162.webp", 512: "assets/trophies/512/trophy_162.webp" },
  trophy_163: { 128: "assets/trophies/128/trophy_163.webp", 256: "assets/trophies/256/trophy_163.webp", 512: "assets/trophies/512/trophy_163.webp" },
  trophy_164: { 128: "assets/trophies/128/trophy_164.webp", 256: "assets/trophies/256/trophy_164.webp", 512: "assets/trophies/512/trophy_164.webp" },
  trophy_165: { 128: "assets/trophies/128/trophy_165.webp", 256: "assets/trophies/256/trophy_165.webp", 512: "assets/trophies/512/trophy_165.webp" },
  trophy_166: { 128: "assets/trophies/128/trophy_166.webp", 256: "assets/trophies/256/trophy_166.webp", 512: "assets/trophies/512/trophy_166.webp" },
  trophy_167: { 128: "assets/trophies/128/trophy_167.webp", 256: "assets/trophies/256/trophy_167.webp", 512: "assets/trophies/512/trophy_167.webp" },
  trophy_168: { 128: "assets/trophies/128/trophy_168.webp", 256: "assets/trophies/256/trophy_168.webp", 512: "assets/trophies/512/trophy_168.webp" },
  trophy_169: { 128: "assets/trophies/128/trophy_169.webp", 256: "assets/trophies/256/trophy_169.webp", 512: "assets/trophies/512/trophy_169.webp" },
  trophy_170: { 128: "assets/trophies/128/trophy_170.webp", 256: "assets/trophies/256/trophy_170.webp", 512: "assets/trophies/512/trophy_170.webp" },
  trophy_171: { 128: "assets/trophies/128/trophy_171.webp", 256: "assets/trophies/256/trophy_171.webp", 512: "assets/trophies/512/trophy_171.webp" },
  trophy_172: { 128: "assets/trophies/128/trophy_172.webp", 256: "assets/trophies/256/trophy_172.webp", 512: "assets/trophies/512/trophy_172.webp" },
  trophy_173: { 128: "assets/trophies/128/trophy_173.webp", 256: "assets/trophies/256/trophy_173.webp", 512: "assets/trophies/512/trophy_173.webp" },
  trophy_174: { 128: "assets/trophies/128/trophy_174.webp", 256: "assets/trophies/256/trophy_174.webp", 512: "assets/trophies/512/trophy_174.webp" },
  // 「世界の国どこかな？」第2弾(No.175〜190、2026年追加)
  trophy_175: { 128: "assets/trophies/128/trophy_175.webp", 256: "assets/trophies/256/trophy_175.webp", 512: "assets/trophies/512/trophy_175.webp" },
  trophy_176: { 128: "assets/trophies/128/trophy_176.webp", 256: "assets/trophies/256/trophy_176.webp", 512: "assets/trophies/512/trophy_176.webp" },
  trophy_177: { 128: "assets/trophies/128/trophy_177.webp", 256: "assets/trophies/256/trophy_177.webp", 512: "assets/trophies/512/trophy_177.webp" },
  trophy_178: { 128: "assets/trophies/128/trophy_178.webp", 256: "assets/trophies/256/trophy_178.webp", 512: "assets/trophies/512/trophy_178.webp" },
  trophy_179: { 128: "assets/trophies/128/trophy_179.webp", 256: "assets/trophies/256/trophy_179.webp", 512: "assets/trophies/512/trophy_179.webp" },
  trophy_180: { 128: "assets/trophies/128/trophy_180.webp", 256: "assets/trophies/256/trophy_180.webp", 512: "assets/trophies/512/trophy_180.webp" },
  trophy_181: { 128: "assets/trophies/128/trophy_181.webp", 256: "assets/trophies/256/trophy_181.webp", 512: "assets/trophies/512/trophy_181.webp" },
  trophy_182: { 128: "assets/trophies/128/trophy_182.webp", 256: "assets/trophies/256/trophy_182.webp", 512: "assets/trophies/512/trophy_182.webp" },
  trophy_183: { 128: "assets/trophies/128/trophy_183.webp", 256: "assets/trophies/256/trophy_183.webp", 512: "assets/trophies/512/trophy_183.webp" },
  trophy_184: { 128: "assets/trophies/128/trophy_184.webp", 256: "assets/trophies/256/trophy_184.webp", 512: "assets/trophies/512/trophy_184.webp" },
  trophy_185: { 128: "assets/trophies/128/trophy_185.webp", 256: "assets/trophies/256/trophy_185.webp", 512: "assets/trophies/512/trophy_185.webp" },
  trophy_186: { 128: "assets/trophies/128/trophy_186.webp", 256: "assets/trophies/256/trophy_186.webp", 512: "assets/trophies/512/trophy_186.webp" },
  trophy_187: { 128: "assets/trophies/128/trophy_187.webp", 256: "assets/trophies/256/trophy_187.webp", 512: "assets/trophies/512/trophy_187.webp" },
  trophy_188: { 128: "assets/trophies/128/trophy_188.webp", 256: "assets/trophies/256/trophy_188.webp", 512: "assets/trophies/512/trophy_188.webp" },
  trophy_189: { 128: "assets/trophies/128/trophy_189.webp", 256: "assets/trophies/256/trophy_189.webp", 512: "assets/trophies/512/trophy_189.webp" },
  trophy_190: { 128: "assets/trophies/128/trophy_190.webp", 256: "assets/trophies/256/trophy_190.webp", 512: "assets/trophies/512/trophy_190.webp" },
  // 「世界の国どこかな？」第3弾(No.191〜206、2026年追加。No.195〜206は
  // 隠しトロフィー(stage==="hidden61")のため、未獲得時は既存のsecretLocked
  // 分岐により画像キー自体が渡されず表示されない)
  trophy_191: { 128: "assets/trophies/128/trophy_191.webp", 256: "assets/trophies/256/trophy_191.webp", 512: "assets/trophies/512/trophy_191.webp" },
  trophy_192: { 128: "assets/trophies/128/trophy_192.webp", 256: "assets/trophies/256/trophy_192.webp", 512: "assets/trophies/512/trophy_192.webp" },
  trophy_193: { 128: "assets/trophies/128/trophy_193.webp", 256: "assets/trophies/256/trophy_193.webp", 512: "assets/trophies/512/trophy_193.webp" },
  trophy_194: { 128: "assets/trophies/128/trophy_194.webp", 256: "assets/trophies/256/trophy_194.webp", 512: "assets/trophies/512/trophy_194.webp" },
  trophy_195: { 128: "assets/trophies/128/trophy_195.webp", 256: "assets/trophies/256/trophy_195.webp", 512: "assets/trophies/512/trophy_195.webp" },
  trophy_196: { 128: "assets/trophies/128/trophy_196.webp", 256: "assets/trophies/256/trophy_196.webp", 512: "assets/trophies/512/trophy_196.webp" },
  trophy_197: { 128: "assets/trophies/128/trophy_197.webp", 256: "assets/trophies/256/trophy_197.webp", 512: "assets/trophies/512/trophy_197.webp" },
  trophy_198: { 128: "assets/trophies/128/trophy_198.webp", 256: "assets/trophies/256/trophy_198.webp", 512: "assets/trophies/512/trophy_198.webp" },
  trophy_199: { 128: "assets/trophies/128/trophy_199.webp", 256: "assets/trophies/256/trophy_199.webp", 512: "assets/trophies/512/trophy_199.webp" },
  trophy_200: { 128: "assets/trophies/128/trophy_200.webp", 256: "assets/trophies/256/trophy_200.webp", 512: "assets/trophies/512/trophy_200.webp" },
  trophy_201: { 128: "assets/trophies/128/trophy_201.webp", 256: "assets/trophies/256/trophy_201.webp", 512: "assets/trophies/512/trophy_201.webp" },
  trophy_202: { 128: "assets/trophies/128/trophy_202.webp", 256: "assets/trophies/256/trophy_202.webp", 512: "assets/trophies/512/trophy_202.webp" },
  trophy_203: { 128: "assets/trophies/128/trophy_203.webp", 256: "assets/trophies/256/trophy_203.webp", 512: "assets/trophies/512/trophy_203.webp" },
  trophy_204: { 128: "assets/trophies/128/trophy_204.webp", 256: "assets/trophies/256/trophy_204.webp", 512: "assets/trophies/512/trophy_204.webp" },
  trophy_205: { 128: "assets/trophies/128/trophy_205.webp", 256: "assets/trophies/256/trophy_205.webp", 512: "assets/trophies/512/trophy_205.webp" },
  trophy_206: { 128: "assets/trophies/128/trophy_206.webp", 256: "assets/trophies/256/trophy_206.webp", 512: "assets/trophies/512/trophy_206.webp" },
  // 「世界の国どこかな？」第4弾(No.207〜222、2026年追加)。No.220以外は
  // 隠しトロフィー(stage==="hidden61")のため、未獲得時は既存のsecretLocked
  // 分岐により画像キー自体が渡されず表示されない。No.220は既存仕様通り
  // hidden:falseのため未獲得でも画像が表示される
  trophy_207: { 128: "assets/trophies/128/trophy_207.webp", 256: "assets/trophies/256/trophy_207.webp", 512: "assets/trophies/512/trophy_207.webp" },
  trophy_208: { 128: "assets/trophies/128/trophy_208.webp", 256: "assets/trophies/256/trophy_208.webp", 512: "assets/trophies/512/trophy_208.webp" },
  trophy_209: { 128: "assets/trophies/128/trophy_209.webp", 256: "assets/trophies/256/trophy_209.webp", 512: "assets/trophies/512/trophy_209.webp" },
  trophy_210: { 128: "assets/trophies/128/trophy_210.webp", 256: "assets/trophies/256/trophy_210.webp", 512: "assets/trophies/512/trophy_210.webp" },
  trophy_211: { 128: "assets/trophies/128/trophy_211.webp", 256: "assets/trophies/256/trophy_211.webp", 512: "assets/trophies/512/trophy_211.webp" },
  trophy_212: { 128: "assets/trophies/128/trophy_212.webp", 256: "assets/trophies/256/trophy_212.webp", 512: "assets/trophies/512/trophy_212.webp" },
  trophy_213: { 128: "assets/trophies/128/trophy_213.webp", 256: "assets/trophies/256/trophy_213.webp", 512: "assets/trophies/512/trophy_213.webp" },
  trophy_214: { 128: "assets/trophies/128/trophy_214.webp", 256: "assets/trophies/256/trophy_214.webp", 512: "assets/trophies/512/trophy_214.webp" },
  trophy_215: { 128: "assets/trophies/128/trophy_215.webp", 256: "assets/trophies/256/trophy_215.webp", 512: "assets/trophies/512/trophy_215.webp" },
  trophy_216: { 128: "assets/trophies/128/trophy_216.webp", 256: "assets/trophies/256/trophy_216.webp", 512: "assets/trophies/512/trophy_216.webp" },
  trophy_217: { 128: "assets/trophies/128/trophy_217.webp", 256: "assets/trophies/256/trophy_217.webp", 512: "assets/trophies/512/trophy_217.webp" },
  trophy_218: { 128: "assets/trophies/128/trophy_218.webp", 256: "assets/trophies/256/trophy_218.webp", 512: "assets/trophies/512/trophy_218.webp" },
  trophy_219: { 128: "assets/trophies/128/trophy_219.webp", 256: "assets/trophies/256/trophy_219.webp", 512: "assets/trophies/512/trophy_219.webp" },
  trophy_220: { 128: "assets/trophies/128/trophy_220.webp", 256: "assets/trophies/256/trophy_220.webp", 512: "assets/trophies/512/trophy_220.webp" },
  trophy_221: { 128: "assets/trophies/128/trophy_221.webp", 256: "assets/trophies/256/trophy_221.webp", 512: "assets/trophies/512/trophy_221.webp" },
  trophy_222: { 128: "assets/trophies/128/trophy_222.webp", 256: "assets/trophies/256/trophy_222.webp", 512: "assets/trophies/512/trophy_222.webp" },
  // 「世界の国どこかな？」第5弾(No.223〜238、2026年追加)。全件隠しトロフィー
  // (stage==="hidden61"、hidden:true)のため、未獲得時は既存のsecretLocked
  // 分岐により画像キー自体が渡されず表示されない
  trophy_223: { 128: "assets/trophies/128/trophy_223.webp", 256: "assets/trophies/256/trophy_223.webp", 512: "assets/trophies/512/trophy_223.webp" },
  trophy_224: { 128: "assets/trophies/128/trophy_224.webp", 256: "assets/trophies/256/trophy_224.webp", 512: "assets/trophies/512/trophy_224.webp" },
  trophy_225: { 128: "assets/trophies/128/trophy_225.webp", 256: "assets/trophies/256/trophy_225.webp", 512: "assets/trophies/512/trophy_225.webp" },
  trophy_226: { 128: "assets/trophies/128/trophy_226.webp", 256: "assets/trophies/256/trophy_226.webp", 512: "assets/trophies/512/trophy_226.webp" },
  trophy_227: { 128: "assets/trophies/128/trophy_227.webp", 256: "assets/trophies/256/trophy_227.webp", 512: "assets/trophies/512/trophy_227.webp" },
  trophy_228: { 128: "assets/trophies/128/trophy_228.webp", 256: "assets/trophies/256/trophy_228.webp", 512: "assets/trophies/512/trophy_228.webp" },
  trophy_229: { 128: "assets/trophies/128/trophy_229.webp", 256: "assets/trophies/256/trophy_229.webp", 512: "assets/trophies/512/trophy_229.webp" },
  trophy_230: { 128: "assets/trophies/128/trophy_230.webp", 256: "assets/trophies/256/trophy_230.webp", 512: "assets/trophies/512/trophy_230.webp" },
  trophy_231: { 128: "assets/trophies/128/trophy_231.webp", 256: "assets/trophies/256/trophy_231.webp", 512: "assets/trophies/512/trophy_231.webp" },
  trophy_232: { 128: "assets/trophies/128/trophy_232.webp", 256: "assets/trophies/256/trophy_232.webp", 512: "assets/trophies/512/trophy_232.webp" },
  trophy_233: { 128: "assets/trophies/128/trophy_233.webp", 256: "assets/trophies/256/trophy_233.webp", 512: "assets/trophies/512/trophy_233.webp" },
  trophy_234: { 128: "assets/trophies/128/trophy_234.webp", 256: "assets/trophies/256/trophy_234.webp", 512: "assets/trophies/512/trophy_234.webp" },
  trophy_235: { 128: "assets/trophies/128/trophy_235.webp", 256: "assets/trophies/256/trophy_235.webp", 512: "assets/trophies/512/trophy_235.webp" },
  trophy_236: { 128: "assets/trophies/128/trophy_236.webp", 256: "assets/trophies/256/trophy_236.webp", 512: "assets/trophies/512/trophy_236.webp" },
  trophy_237: { 128: "assets/trophies/128/trophy_237.webp", 256: "assets/trophies/256/trophy_237.webp", 512: "assets/trophies/512/trophy_237.webp" },
  trophy_238: { 128: "assets/trophies/128/trophy_238.webp", 256: "assets/trophies/256/trophy_238.webp", 512: "assets/trophies/512/trophy_238.webp" },
  // 「世界の国どこかな？」第6弾(No.239〜254、2026年追加)。全件隠しトロフィー
  // (stage==="hidden61"、hidden:true)のため、未獲得時は既存のsecretLocked
  // 分岐により画像キー自体が渡されず表示されない
  trophy_239: { 128: "assets/trophies/128/trophy_239.webp", 256: "assets/trophies/256/trophy_239.webp", 512: "assets/trophies/512/trophy_239.webp" },
  trophy_240: { 128: "assets/trophies/128/trophy_240.webp", 256: "assets/trophies/256/trophy_240.webp", 512: "assets/trophies/512/trophy_240.webp" },
  trophy_241: { 128: "assets/trophies/128/trophy_241.webp", 256: "assets/trophies/256/trophy_241.webp", 512: "assets/trophies/512/trophy_241.webp" },
  trophy_242: { 128: "assets/trophies/128/trophy_242.webp", 256: "assets/trophies/256/trophy_242.webp", 512: "assets/trophies/512/trophy_242.webp" },
  trophy_243: { 128: "assets/trophies/128/trophy_243.webp", 256: "assets/trophies/256/trophy_243.webp", 512: "assets/trophies/512/trophy_243.webp" },
  trophy_244: { 128: "assets/trophies/128/trophy_244.webp", 256: "assets/trophies/256/trophy_244.webp", 512: "assets/trophies/512/trophy_244.webp" },
  trophy_245: { 128: "assets/trophies/128/trophy_245.webp", 256: "assets/trophies/256/trophy_245.webp", 512: "assets/trophies/512/trophy_245.webp" },
  trophy_246: { 128: "assets/trophies/128/trophy_246.webp", 256: "assets/trophies/256/trophy_246.webp", 512: "assets/trophies/512/trophy_246.webp" },
  trophy_247: { 128: "assets/trophies/128/trophy_247.webp", 256: "assets/trophies/256/trophy_247.webp", 512: "assets/trophies/512/trophy_247.webp" },
  trophy_248: { 128: "assets/trophies/128/trophy_248.webp", 256: "assets/trophies/256/trophy_248.webp", 512: "assets/trophies/512/trophy_248.webp" },
  trophy_249: { 128: "assets/trophies/128/trophy_249.webp", 256: "assets/trophies/256/trophy_249.webp", 512: "assets/trophies/512/trophy_249.webp" },
  trophy_250: { 128: "assets/trophies/128/trophy_250.webp", 256: "assets/trophies/256/trophy_250.webp", 512: "assets/trophies/512/trophy_250.webp" },
  trophy_251: { 128: "assets/trophies/128/trophy_251.webp", 256: "assets/trophies/256/trophy_251.webp", 512: "assets/trophies/512/trophy_251.webp" },
  trophy_252: { 128: "assets/trophies/128/trophy_252.webp", 256: "assets/trophies/256/trophy_252.webp", 512: "assets/trophies/512/trophy_252.webp" },
  trophy_253: { 128: "assets/trophies/128/trophy_253.webp", 256: "assets/trophies/256/trophy_253.webp", 512: "assets/trophies/512/trophy_253.webp" },
  trophy_254: { 128: "assets/trophies/128/trophy_254.webp", 256: "assets/trophies/256/trophy_254.webp", 512: "assets/trophies/512/trophy_254.webp" },
  // 「世界の国どこかな？」第7弾・最終バッチ(No.255、2026年追加)。
  // 隠しトロフィー(stage==="hidden61"、hidden:true)のため、未獲得時は
  // 既存のsecretLocked分岐により画像キー自体が渡されず表示されない。
  // これで「世界の国どこかな？」(No.159〜255)の画像実装が完了する
  trophy_255: { 128: "assets/trophies/128/trophy_255.webp", 256: "assets/trophies/256/trophy_255.webp", 512: "assets/trophies/512/trophy_255.webp" },
  // 謎解きトロフィー第1弾(No.256〜258・263〜275、2026年追加)。
  // buildPuzzleTrophyCardElement()がbuildTrophyMarkHtml()を既存の
  // findcountry隠しトロフィーと全く同じ経路で呼んでおり、imageKeyは
  // 「earned && typeof number === "number"」の場合にのみ解決される
  // (js/app.jsの既存仕様、呼び出し元を問わない共通ゲート)。そのため
  // 未解決時は自動的にパズルピースアイコン(🧩)のまま、画像キー自体が
  // 一切渡されないため、正解の手がかりになる固有画像が露出することはない
  trophy_256: { 128: "assets/trophies/128/trophy_256.webp", 256: "assets/trophies/256/trophy_256.webp", 512: "assets/trophies/512/trophy_256.webp" },
  trophy_257: { 128: "assets/trophies/128/trophy_257.webp", 256: "assets/trophies/256/trophy_257.webp", 512: "assets/trophies/512/trophy_257.webp" },
  trophy_258: { 128: "assets/trophies/128/trophy_258.webp", 256: "assets/trophies/256/trophy_258.webp", 512: "assets/trophies/512/trophy_258.webp" },
  trophy_259: { 128: "assets/trophies/128/trophy_259.webp", 256: "assets/trophies/256/trophy_259.webp", 512: "assets/trophies/512/trophy_259.webp" },
  trophy_260: { 128: "assets/trophies/128/trophy_260.webp", 256: "assets/trophies/256/trophy_260.webp", 512: "assets/trophies/512/trophy_260.webp" },
  trophy_261: { 128: "assets/trophies/128/trophy_261.webp", 256: "assets/trophies/256/trophy_261.webp", 512: "assets/trophies/512/trophy_261.webp" },
  trophy_262: { 128: "assets/trophies/128/trophy_262.webp", 256: "assets/trophies/256/trophy_262.webp", 512: "assets/trophies/512/trophy_262.webp" },
  trophy_263: { 128: "assets/trophies/128/trophy_263.webp", 256: "assets/trophies/256/trophy_263.webp", 512: "assets/trophies/512/trophy_263.webp" },
  trophy_264: { 128: "assets/trophies/128/trophy_264.webp", 256: "assets/trophies/256/trophy_264.webp", 512: "assets/trophies/512/trophy_264.webp" },
  trophy_265: { 128: "assets/trophies/128/trophy_265.webp", 256: "assets/trophies/256/trophy_265.webp", 512: "assets/trophies/512/trophy_265.webp" },
  trophy_266: { 128: "assets/trophies/128/trophy_266.webp", 256: "assets/trophies/256/trophy_266.webp", 512: "assets/trophies/512/trophy_266.webp" },
  trophy_267: { 128: "assets/trophies/128/trophy_267.webp", 256: "assets/trophies/256/trophy_267.webp", 512: "assets/trophies/512/trophy_267.webp" },
  trophy_268: { 128: "assets/trophies/128/trophy_268.webp", 256: "assets/trophies/256/trophy_268.webp", 512: "assets/trophies/512/trophy_268.webp" },
  trophy_269: { 128: "assets/trophies/128/trophy_269.webp", 256: "assets/trophies/256/trophy_269.webp", 512: "assets/trophies/512/trophy_269.webp" },
  trophy_270: { 128: "assets/trophies/128/trophy_270.webp", 256: "assets/trophies/256/trophy_270.webp", 512: "assets/trophies/512/trophy_270.webp" },
  trophy_271: { 128: "assets/trophies/128/trophy_271.webp", 256: "assets/trophies/256/trophy_271.webp", 512: "assets/trophies/512/trophy_271.webp" },
  trophy_272: { 128: "assets/trophies/128/trophy_272.webp", 256: "assets/trophies/256/trophy_272.webp", 512: "assets/trophies/512/trophy_272.webp" },
  trophy_273: { 128: "assets/trophies/128/trophy_273.webp", 256: "assets/trophies/256/trophy_273.webp", 512: "assets/trophies/512/trophy_273.webp" },
  trophy_274: { 128: "assets/trophies/128/trophy_274.webp", 256: "assets/trophies/256/trophy_274.webp", 512: "assets/trophies/512/trophy_274.webp" },
  trophy_275: { 128: "assets/trophies/128/trophy_275.webp", 256: "assets/trophies/256/trophy_275.webp", 512: "assets/trophies/512/trophy_275.webp" },
  // 謎解きトロフィー第2弾(No.276〜291、2026年追加)。第1弾と同じ
  // buildTrophyMarkHtml()の共通ゲート(imageKeyはearned && typeof
  // number === "number"の場合のみ解決)により、未正解時は画像キー自体
  // 渡されずパズルピースアイコン(🧩)のままとなる
  trophy_276: { 128: "assets/trophies/128/trophy_276.webp", 256: "assets/trophies/256/trophy_276.webp", 512: "assets/trophies/512/trophy_276.webp" },
  trophy_277: { 128: "assets/trophies/128/trophy_277.webp", 256: "assets/trophies/256/trophy_277.webp", 512: "assets/trophies/512/trophy_277.webp" },
  trophy_278: { 128: "assets/trophies/128/trophy_278.webp", 256: "assets/trophies/256/trophy_278.webp", 512: "assets/trophies/512/trophy_278.webp" },
  trophy_279: { 128: "assets/trophies/128/trophy_279.webp", 256: "assets/trophies/256/trophy_279.webp", 512: "assets/trophies/512/trophy_279.webp" },
  trophy_280: { 128: "assets/trophies/128/trophy_280.webp", 256: "assets/trophies/256/trophy_280.webp", 512: "assets/trophies/512/trophy_280.webp" },
  trophy_281: { 128: "assets/trophies/128/trophy_281.webp", 256: "assets/trophies/256/trophy_281.webp", 512: "assets/trophies/512/trophy_281.webp" },
  trophy_282: { 128: "assets/trophies/128/trophy_282.webp", 256: "assets/trophies/256/trophy_282.webp", 512: "assets/trophies/512/trophy_282.webp" },
  trophy_283: { 128: "assets/trophies/128/trophy_283.webp", 256: "assets/trophies/256/trophy_283.webp", 512: "assets/trophies/512/trophy_283.webp" },
  trophy_284: { 128: "assets/trophies/128/trophy_284.webp", 256: "assets/trophies/256/trophy_284.webp", 512: "assets/trophies/512/trophy_284.webp" },
  trophy_285: { 128: "assets/trophies/128/trophy_285.webp", 256: "assets/trophies/256/trophy_285.webp", 512: "assets/trophies/512/trophy_285.webp" },
  trophy_286: { 128: "assets/trophies/128/trophy_286.webp", 256: "assets/trophies/256/trophy_286.webp", 512: "assets/trophies/512/trophy_286.webp" },
  trophy_287: { 128: "assets/trophies/128/trophy_287.webp", 256: "assets/trophies/256/trophy_287.webp", 512: "assets/trophies/512/trophy_287.webp" },
  trophy_288: { 128: "assets/trophies/128/trophy_288.webp", 256: "assets/trophies/256/trophy_288.webp", 512: "assets/trophies/512/trophy_288.webp" },
  trophy_289: { 128: "assets/trophies/128/trophy_289.webp", 256: "assets/trophies/256/trophy_289.webp", 512: "assets/trophies/512/trophy_289.webp" },
  trophy_290: { 128: "assets/trophies/128/trophy_290.webp", 256: "assets/trophies/256/trophy_290.webp", 512: "assets/trophies/512/trophy_290.webp" },
  trophy_291: { 128: "assets/trophies/128/trophy_291.webp", 256: "assets/trophies/256/trophy_291.webp", 512: "assets/trophies/512/trophy_291.webp" },
  // 謎解きトロフィー第3弾(No.292〜307、2026年追加)。第1弾・第2弾と同じ
  // buildTrophyMarkHtml()の共通ゲート(imageKeyはearned && typeof
  // number === "number"の場合のみ解決)により、未正解時は画像キー自体
  // 渡されずパズルピースアイコン(🧩)のままとなる
  trophy_292: { 128: "assets/trophies/128/trophy_292.webp", 256: "assets/trophies/256/trophy_292.webp", 512: "assets/trophies/512/trophy_292.webp" },
  trophy_293: { 128: "assets/trophies/128/trophy_293.webp", 256: "assets/trophies/256/trophy_293.webp", 512: "assets/trophies/512/trophy_293.webp" },
  trophy_294: { 128: "assets/trophies/128/trophy_294.webp", 256: "assets/trophies/256/trophy_294.webp", 512: "assets/trophies/512/trophy_294.webp" },
  trophy_295: { 128: "assets/trophies/128/trophy_295.webp", 256: "assets/trophies/256/trophy_295.webp", 512: "assets/trophies/512/trophy_295.webp" },
  trophy_296: { 128: "assets/trophies/128/trophy_296.webp", 256: "assets/trophies/256/trophy_296.webp", 512: "assets/trophies/512/trophy_296.webp" },
  trophy_297: { 128: "assets/trophies/128/trophy_297.webp", 256: "assets/trophies/256/trophy_297.webp", 512: "assets/trophies/512/trophy_297.webp" },
  trophy_298: { 128: "assets/trophies/128/trophy_298.webp", 256: "assets/trophies/256/trophy_298.webp", 512: "assets/trophies/512/trophy_298.webp" },
  trophy_299: { 128: "assets/trophies/128/trophy_299.webp", 256: "assets/trophies/256/trophy_299.webp", 512: "assets/trophies/512/trophy_299.webp" },
  trophy_300: { 128: "assets/trophies/128/trophy_300.webp", 256: "assets/trophies/256/trophy_300.webp", 512: "assets/trophies/512/trophy_300.webp" },
  trophy_301: { 128: "assets/trophies/128/trophy_301.webp", 256: "assets/trophies/256/trophy_301.webp", 512: "assets/trophies/512/trophy_301.webp" },
  trophy_302: { 128: "assets/trophies/128/trophy_302.webp", 256: "assets/trophies/256/trophy_302.webp", 512: "assets/trophies/512/trophy_302.webp" },
  trophy_303: { 128: "assets/trophies/128/trophy_303.webp", 256: "assets/trophies/256/trophy_303.webp", 512: "assets/trophies/512/trophy_303.webp" },
  trophy_304: { 128: "assets/trophies/128/trophy_304.webp", 256: "assets/trophies/256/trophy_304.webp", 512: "assets/trophies/512/trophy_304.webp" },
  trophy_305: { 128: "assets/trophies/128/trophy_305.webp", 256: "assets/trophies/256/trophy_305.webp", 512: "assets/trophies/512/trophy_305.webp" },
  trophy_306: { 128: "assets/trophies/128/trophy_306.webp", 256: "assets/trophies/256/trophy_306.webp", 512: "assets/trophies/512/trophy_306.webp" },
  trophy_307: { 128: "assets/trophies/128/trophy_307.webp", 256: "assets/trophies/256/trophy_307.webp", 512: "assets/trophies/512/trophy_307.webp" },
  // 謎解きトロフィー第4弾(No.308〜323、2026年追加)。第1弾〜第3弾と同じ
  // buildTrophyMarkHtml()の共通ゲート(imageKeyはearned && typeof
  // number === "number"の場合のみ解決)により、未正解時は画像キー自体
  // 渡されずパズルピースアイコン(🧩)のままとなる
  trophy_308: { 128: "assets/trophies/128/trophy_308.webp", 256: "assets/trophies/256/trophy_308.webp", 512: "assets/trophies/512/trophy_308.webp" },
  trophy_309: { 128: "assets/trophies/128/trophy_309.webp", 256: "assets/trophies/256/trophy_309.webp", 512: "assets/trophies/512/trophy_309.webp" },
  trophy_310: { 128: "assets/trophies/128/trophy_310.webp", 256: "assets/trophies/256/trophy_310.webp", 512: "assets/trophies/512/trophy_310.webp" },
  trophy_311: { 128: "assets/trophies/128/trophy_311.webp", 256: "assets/trophies/256/trophy_311.webp", 512: "assets/trophies/512/trophy_311.webp" },
  trophy_312: { 128: "assets/trophies/128/trophy_312.webp", 256: "assets/trophies/256/trophy_312.webp", 512: "assets/trophies/512/trophy_312.webp" },
  trophy_313: { 128: "assets/trophies/128/trophy_313.webp", 256: "assets/trophies/256/trophy_313.webp", 512: "assets/trophies/512/trophy_313.webp" },
  trophy_314: { 128: "assets/trophies/128/trophy_314.webp", 256: "assets/trophies/256/trophy_314.webp", 512: "assets/trophies/512/trophy_314.webp" },
  trophy_315: { 128: "assets/trophies/128/trophy_315.webp", 256: "assets/trophies/256/trophy_315.webp", 512: "assets/trophies/512/trophy_315.webp" },
  trophy_316: { 128: "assets/trophies/128/trophy_316.webp", 256: "assets/trophies/256/trophy_316.webp", 512: "assets/trophies/512/trophy_316.webp" },
  trophy_317: { 128: "assets/trophies/128/trophy_317.webp", 256: "assets/trophies/256/trophy_317.webp", 512: "assets/trophies/512/trophy_317.webp" },
  trophy_318: { 128: "assets/trophies/128/trophy_318.webp", 256: "assets/trophies/256/trophy_318.webp", 512: "assets/trophies/512/trophy_318.webp" },
  trophy_319: { 128: "assets/trophies/128/trophy_319.webp", 256: "assets/trophies/256/trophy_319.webp", 512: "assets/trophies/512/trophy_319.webp" },
  trophy_320: { 128: "assets/trophies/128/trophy_320.webp", 256: "assets/trophies/256/trophy_320.webp", 512: "assets/trophies/512/trophy_320.webp" },
  trophy_321: { 128: "assets/trophies/128/trophy_321.webp", 256: "assets/trophies/256/trophy_321.webp", 512: "assets/trophies/512/trophy_321.webp" },
  trophy_322: { 128: "assets/trophies/128/trophy_322.webp", 256: "assets/trophies/256/trophy_322.webp", 512: "assets/trophies/512/trophy_322.webp" },
  trophy_323: { 128: "assets/trophies/128/trophy_323.webp", 256: "assets/trophies/256/trophy_323.webp", 512: "assets/trophies/512/trophy_323.webp" },
  // 謎解きトロフィー第5弾(No.324〜339、2026年追加)。第1弾〜第4弾と同じ
  // buildTrophyMarkHtml()の共通ゲート(imageKeyはearned && typeof
  // number === "number"の場合のみ解決)により、未正解時は画像キー自体
  // 渡されずパズルピースアイコン(🧩)のままとなる
  trophy_324: { 128: "assets/trophies/128/trophy_324.webp", 256: "assets/trophies/256/trophy_324.webp", 512: "assets/trophies/512/trophy_324.webp" },
  trophy_325: { 128: "assets/trophies/128/trophy_325.webp", 256: "assets/trophies/256/trophy_325.webp", 512: "assets/trophies/512/trophy_325.webp" },
  trophy_326: { 128: "assets/trophies/128/trophy_326.webp", 256: "assets/trophies/256/trophy_326.webp", 512: "assets/trophies/512/trophy_326.webp" },
  trophy_327: { 128: "assets/trophies/128/trophy_327.webp", 256: "assets/trophies/256/trophy_327.webp", 512: "assets/trophies/512/trophy_327.webp" },
  trophy_328: { 128: "assets/trophies/128/trophy_328.webp", 256: "assets/trophies/256/trophy_328.webp", 512: "assets/trophies/512/trophy_328.webp" },
  trophy_329: { 128: "assets/trophies/128/trophy_329.webp", 256: "assets/trophies/256/trophy_329.webp", 512: "assets/trophies/512/trophy_329.webp" },
  trophy_330: { 128: "assets/trophies/128/trophy_330.webp", 256: "assets/trophies/256/trophy_330.webp", 512: "assets/trophies/512/trophy_330.webp" },
  trophy_331: { 128: "assets/trophies/128/trophy_331.webp", 256: "assets/trophies/256/trophy_331.webp", 512: "assets/trophies/512/trophy_331.webp" },
  trophy_332: { 128: "assets/trophies/128/trophy_332.webp", 256: "assets/trophies/256/trophy_332.webp", 512: "assets/trophies/512/trophy_332.webp" },
  trophy_333: { 128: "assets/trophies/128/trophy_333.webp", 256: "assets/trophies/256/trophy_333.webp", 512: "assets/trophies/512/trophy_333.webp" },
  trophy_334: { 128: "assets/trophies/128/trophy_334.webp", 256: "assets/trophies/256/trophy_334.webp", 512: "assets/trophies/512/trophy_334.webp" },
  trophy_335: { 128: "assets/trophies/128/trophy_335.webp", 256: "assets/trophies/256/trophy_335.webp", 512: "assets/trophies/512/trophy_335.webp" },
  trophy_336: { 128: "assets/trophies/128/trophy_336.webp", 256: "assets/trophies/256/trophy_336.webp", 512: "assets/trophies/512/trophy_336.webp" },
  trophy_337: { 128: "assets/trophies/128/trophy_337.webp", 256: "assets/trophies/256/trophy_337.webp", 512: "assets/trophies/512/trophy_337.webp" },
  trophy_338: { 128: "assets/trophies/128/trophy_338.webp", 256: "assets/trophies/256/trophy_338.webp", 512: "assets/trophies/512/trophy_338.webp" },
  trophy_339: { 128: "assets/trophies/128/trophy_339.webp", 256: "assets/trophies/256/trophy_339.webp", 512: "assets/trophies/512/trophy_339.webp" },
  // 謎解きトロフィー第6弾(No.340〜355、2026年追加)。第1弾〜第5弾と同じ
  // buildTrophyMarkHtml()の共通ゲート(imageKeyはearned && typeof
  // number === "number"の場合のみ解決)により、未正解時は画像キー自体
  // 渡されずパズルピースアイコン(🧩)のままとなる
  trophy_340: { 128: "assets/trophies/128/trophy_340.webp", 256: "assets/trophies/256/trophy_340.webp", 512: "assets/trophies/512/trophy_340.webp" },
  trophy_341: { 128: "assets/trophies/128/trophy_341.webp", 256: "assets/trophies/256/trophy_341.webp", 512: "assets/trophies/512/trophy_341.webp" },
  trophy_342: { 128: "assets/trophies/128/trophy_342.webp", 256: "assets/trophies/256/trophy_342.webp", 512: "assets/trophies/512/trophy_342.webp" },
  trophy_343: { 128: "assets/trophies/128/trophy_343.webp", 256: "assets/trophies/256/trophy_343.webp", 512: "assets/trophies/512/trophy_343.webp" },
  trophy_344: { 128: "assets/trophies/128/trophy_344.webp", 256: "assets/trophies/256/trophy_344.webp", 512: "assets/trophies/512/trophy_344.webp" },
  trophy_345: { 128: "assets/trophies/128/trophy_345.webp", 256: "assets/trophies/256/trophy_345.webp", 512: "assets/trophies/512/trophy_345.webp" },
  trophy_346: { 128: "assets/trophies/128/trophy_346.webp", 256: "assets/trophies/256/trophy_346.webp", 512: "assets/trophies/512/trophy_346.webp" },
  trophy_347: { 128: "assets/trophies/128/trophy_347.webp", 256: "assets/trophies/256/trophy_347.webp", 512: "assets/trophies/512/trophy_347.webp" },
  trophy_348: { 128: "assets/trophies/128/trophy_348.webp", 256: "assets/trophies/256/trophy_348.webp", 512: "assets/trophies/512/trophy_348.webp" },
  trophy_349: { 128: "assets/trophies/128/trophy_349.webp", 256: "assets/trophies/256/trophy_349.webp", 512: "assets/trophies/512/trophy_349.webp" },
  trophy_350: { 128: "assets/trophies/128/trophy_350.webp", 256: "assets/trophies/256/trophy_350.webp", 512: "assets/trophies/512/trophy_350.webp" },
  trophy_351: { 128: "assets/trophies/128/trophy_351.webp", 256: "assets/trophies/256/trophy_351.webp", 512: "assets/trophies/512/trophy_351.webp" },
  trophy_352: { 128: "assets/trophies/128/trophy_352.webp", 256: "assets/trophies/256/trophy_352.webp", 512: "assets/trophies/512/trophy_352.webp" },
  trophy_353: { 128: "assets/trophies/128/trophy_353.webp", 256: "assets/trophies/256/trophy_353.webp", 512: "assets/trophies/512/trophy_353.webp" },
  trophy_354: { 128: "assets/trophies/128/trophy_354.webp", 256: "assets/trophies/256/trophy_354.webp", 512: "assets/trophies/512/trophy_354.webp" },
  trophy_355: { 128: "assets/trophies/128/trophy_355.webp", 256: "assets/trophies/256/trophy_355.webp", 512: "assets/trophies/512/trophy_355.webp" },
  // 謎解きトロフィー第7弾(No.356〜371、2026年追加)。第1弾〜第6弾と同じ
  // buildTrophyMarkHtml()の共通ゲート(imageKeyはearned && typeof
  // number === "number"の場合のみ解決)により、未正解時は画像キー自体
  // 渡されずパズルピースアイコン(🧩)のままとなる
  trophy_356: { 128: "assets/trophies/128/trophy_356.webp", 256: "assets/trophies/256/trophy_356.webp", 512: "assets/trophies/512/trophy_356.webp" },
  trophy_357: { 128: "assets/trophies/128/trophy_357.webp", 256: "assets/trophies/256/trophy_357.webp", 512: "assets/trophies/512/trophy_357.webp" },
  trophy_358: { 128: "assets/trophies/128/trophy_358.webp", 256: "assets/trophies/256/trophy_358.webp", 512: "assets/trophies/512/trophy_358.webp" },
  trophy_359: { 128: "assets/trophies/128/trophy_359.webp", 256: "assets/trophies/256/trophy_359.webp", 512: "assets/trophies/512/trophy_359.webp" },
  trophy_360: { 128: "assets/trophies/128/trophy_360.webp", 256: "assets/trophies/256/trophy_360.webp", 512: "assets/trophies/512/trophy_360.webp" },
  trophy_361: { 128: "assets/trophies/128/trophy_361.webp", 256: "assets/trophies/256/trophy_361.webp", 512: "assets/trophies/512/trophy_361.webp" },
  trophy_362: { 128: "assets/trophies/128/trophy_362.webp", 256: "assets/trophies/256/trophy_362.webp", 512: "assets/trophies/512/trophy_362.webp" },
  trophy_363: { 128: "assets/trophies/128/trophy_363.webp", 256: "assets/trophies/256/trophy_363.webp", 512: "assets/trophies/512/trophy_363.webp" },
  trophy_364: { 128: "assets/trophies/128/trophy_364.webp", 256: "assets/trophies/256/trophy_364.webp", 512: "assets/trophies/512/trophy_364.webp" },
  trophy_365: { 128: "assets/trophies/128/trophy_365.webp", 256: "assets/trophies/256/trophy_365.webp", 512: "assets/trophies/512/trophy_365.webp" },
  trophy_366: { 128: "assets/trophies/128/trophy_366.webp", 256: "assets/trophies/256/trophy_366.webp", 512: "assets/trophies/512/trophy_366.webp" },
  trophy_367: { 128: "assets/trophies/128/trophy_367.webp", 256: "assets/trophies/256/trophy_367.webp", 512: "assets/trophies/512/trophy_367.webp" },
  trophy_368: { 128: "assets/trophies/128/trophy_368.webp", 256: "assets/trophies/256/trophy_368.webp", 512: "assets/trophies/512/trophy_368.webp" },
  trophy_369: { 128: "assets/trophies/128/trophy_369.webp", 256: "assets/trophies/256/trophy_369.webp", 512: "assets/trophies/512/trophy_369.webp" },
  trophy_370: { 128: "assets/trophies/128/trophy_370.webp", 256: "assets/trophies/256/trophy_370.webp", 512: "assets/trophies/512/trophy_370.webp" },
  trophy_371: { 128: "assets/trophies/128/trophy_371.webp", 256: "assets/trophies/256/trophy_371.webp", 512: "assets/trophies/512/trophy_371.webp" },
  // 謎解きトロフィー第8弾(No.372〜385、通常9種類+激ムズ5種類、
  // 2026年追加)。第1弾〜第7弾と同じbuildTrophyMarkHtml()の共通ゲート
  // (imageKeyはearned && typeof number === "number"の場合のみ解決)
  // により、未正解時は画像キー自体渡されずパズルピースアイコン(🧩)の
  // ままとなる。激ムズ5種類(No.381〜385)も通常謎解きと同じ画像管理
  // 方式・同じ秘匿ゲートを使い、専用の分岐は追加していない
  trophy_372: { 128: "assets/trophies/128/trophy_372.webp", 256: "assets/trophies/256/trophy_372.webp", 512: "assets/trophies/512/trophy_372.webp" },
  trophy_373: { 128: "assets/trophies/128/trophy_373.webp", 256: "assets/trophies/256/trophy_373.webp", 512: "assets/trophies/512/trophy_373.webp" },
  trophy_374: { 128: "assets/trophies/128/trophy_374.webp", 256: "assets/trophies/256/trophy_374.webp", 512: "assets/trophies/512/trophy_374.webp" },
  trophy_375: { 128: "assets/trophies/128/trophy_375.webp", 256: "assets/trophies/256/trophy_375.webp", 512: "assets/trophies/512/trophy_375.webp" },
  trophy_376: { 128: "assets/trophies/128/trophy_376.webp", 256: "assets/trophies/256/trophy_376.webp", 512: "assets/trophies/512/trophy_376.webp" },
  trophy_377: { 128: "assets/trophies/128/trophy_377.webp", 256: "assets/trophies/256/trophy_377.webp", 512: "assets/trophies/512/trophy_377.webp" },
  trophy_378: { 128: "assets/trophies/128/trophy_378.webp", 256: "assets/trophies/256/trophy_378.webp", 512: "assets/trophies/512/trophy_378.webp" },
  trophy_379: { 128: "assets/trophies/128/trophy_379.webp", 256: "assets/trophies/256/trophy_379.webp", 512: "assets/trophies/512/trophy_379.webp" },
  trophy_380: { 128: "assets/trophies/128/trophy_380.webp", 256: "assets/trophies/256/trophy_380.webp", 512: "assets/trophies/512/trophy_380.webp" },
  trophy_381: { 128: "assets/trophies/128/trophy_381.webp", 256: "assets/trophies/256/trophy_381.webp", 512: "assets/trophies/512/trophy_381.webp" },
  trophy_382: { 128: "assets/trophies/128/trophy_382.webp", 256: "assets/trophies/256/trophy_382.webp", 512: "assets/trophies/512/trophy_382.webp" },
  trophy_383: { 128: "assets/trophies/128/trophy_383.webp", 256: "assets/trophies/256/trophy_383.webp", 512: "assets/trophies/512/trophy_383.webp" },
  trophy_384: { 128: "assets/trophies/128/trophy_384.webp", 256: "assets/trophies/256/trophy_384.webp", 512: "assets/trophies/512/trophy_384.webp" },
  trophy_385: { 128: "assets/trophies/128/trophy_385.webp", 256: "assets/trophies/256/trophy_385.webp", 512: "assets/trophies/512/trophy_385.webp" },
  // 世界7不思議本体7問(#386〜392)+隠し特別2種(#393ミステリーハンター・
  // #394全知全能の神、2026年追加)。この9種類だけは丸型の円形フレーム
  // ではなく、名称プレート入りの横長の特別画像(背景も含め非透過・無加工)
  // を使う。buildTrophyMarkHtml()の既存の共通秘匿ゲート(imageKeyは
  // earned && typeof number === "number"の場合のみ解決)はそのまま適用され、
  // 未獲得・未発見の間は画像キー自体が渡されない点は他のトロフィーと同じ。
  // 丸型マスクの解除はCSS側のtrophy-mark-landscape修飾クラスのみで行い、
  // 画像管理の仕組み自体(このオブジェクトの構造)は変更していない
  trophy_386: { 128: "assets/trophies/128/trophy_386.webp", 256: "assets/trophies/256/trophy_386.webp", 512: "assets/trophies/512/trophy_386.webp" },
  trophy_387: { 128: "assets/trophies/128/trophy_387.webp", 256: "assets/trophies/256/trophy_387.webp", 512: "assets/trophies/512/trophy_387.webp" },
  trophy_388: { 128: "assets/trophies/128/trophy_388.webp", 256: "assets/trophies/256/trophy_388.webp", 512: "assets/trophies/512/trophy_388.webp" },
  trophy_389: { 128: "assets/trophies/128/trophy_389.webp", 256: "assets/trophies/256/trophy_389.webp", 512: "assets/trophies/512/trophy_389.webp" },
  trophy_390: { 128: "assets/trophies/128/trophy_390.webp", 256: "assets/trophies/256/trophy_390.webp", 512: "assets/trophies/512/trophy_390.webp" },
  trophy_391: { 128: "assets/trophies/128/trophy_391.webp", 256: "assets/trophies/256/trophy_391.webp", 512: "assets/trophies/512/trophy_391.webp" },
  trophy_392: { 128: "assets/trophies/128/trophy_392.webp", 256: "assets/trophies/256/trophy_392.webp", 512: "assets/trophies/512/trophy_392.webp" },
  trophy_393: { 128: "assets/trophies/128/trophy_393.webp", 256: "assets/trophies/256/trophy_393.webp", 512: "assets/trophies/512/trophy_393.webp" },
  trophy_394: { 128: "assets/trophies/128/trophy_394.webp", 256: "assets/trophies/256/trophy_394.webp", 512: "assets/trophies/512/trophy_394.webp" },
  // 共通トロフィー第10弾(No.395〜410、2026年追加)。他のトロフィーと同じ
  // buildTrophyMarkHtml()の共通ゲート(imageKeyはearned && typeof
  // number === "number"の場合のみ解決)により、未獲得時は画像キー自体
  // 渡されず絵文字アイコン(commonTrophyIcon())のままとなる。共通トロフィー
  // は未獲得でも名称・条件を表示する公開仕様だが、画像の秘匿自体は他の
  // トロフィーと変わらない
  trophy_395: { 128: "assets/trophies/128/trophy_395.webp", 256: "assets/trophies/256/trophy_395.webp", 512: "assets/trophies/512/trophy_395.webp" },
  trophy_396: { 128: "assets/trophies/128/trophy_396.webp", 256: "assets/trophies/256/trophy_396.webp", 512: "assets/trophies/512/trophy_396.webp" },
  trophy_397: { 128: "assets/trophies/128/trophy_397.webp", 256: "assets/trophies/256/trophy_397.webp", 512: "assets/trophies/512/trophy_397.webp" },
  trophy_398: { 128: "assets/trophies/128/trophy_398.webp", 256: "assets/trophies/256/trophy_398.webp", 512: "assets/trophies/512/trophy_398.webp" },
  trophy_399: { 128: "assets/trophies/128/trophy_399.webp", 256: "assets/trophies/256/trophy_399.webp", 512: "assets/trophies/512/trophy_399.webp" },
  trophy_400: { 128: "assets/trophies/128/trophy_400.webp", 256: "assets/trophies/256/trophy_400.webp", 512: "assets/trophies/512/trophy_400.webp" },
  trophy_401: { 128: "assets/trophies/128/trophy_401.webp", 256: "assets/trophies/256/trophy_401.webp", 512: "assets/trophies/512/trophy_401.webp" },
  trophy_402: { 128: "assets/trophies/128/trophy_402.webp", 256: "assets/trophies/256/trophy_402.webp", 512: "assets/trophies/512/trophy_402.webp" },
  trophy_403: { 128: "assets/trophies/128/trophy_403.webp", 256: "assets/trophies/256/trophy_403.webp", 512: "assets/trophies/512/trophy_403.webp" },
  trophy_404: { 128: "assets/trophies/128/trophy_404.webp", 256: "assets/trophies/256/trophy_404.webp", 512: "assets/trophies/512/trophy_404.webp" },
  trophy_405: { 128: "assets/trophies/128/trophy_405.webp", 256: "assets/trophies/256/trophy_405.webp", 512: "assets/trophies/512/trophy_405.webp" },
  trophy_406: { 128: "assets/trophies/128/trophy_406.webp", 256: "assets/trophies/256/trophy_406.webp", 512: "assets/trophies/512/trophy_406.webp" },
  trophy_407: { 128: "assets/trophies/128/trophy_407.webp", 256: "assets/trophies/256/trophy_407.webp", 512: "assets/trophies/512/trophy_407.webp" },
  trophy_408: { 128: "assets/trophies/128/trophy_408.webp", 256: "assets/trophies/256/trophy_408.webp", 512: "assets/trophies/512/trophy_408.webp" },
  trophy_409: { 128: "assets/trophies/128/trophy_409.webp", 256: "assets/trophies/256/trophy_409.webp", 512: "assets/trophies/512/trophy_409.webp" },
  trophy_410: { 128: "assets/trophies/128/trophy_410.webp", 256: "assets/trophies/256/trophy_410.webp", 512: "assets/trophies/512/trophy_410.webp" },
  // 共通トロフィー第11弾(No.411〜425、通常9種類+特別6種類、2026年追加)。
  // 通常9種類(No.411・413〜420)は他の共通トロフィー(第10弾)と同じ
  // 丸型・透過画像で、buildTrophyMarkHtml()の共通ゲート(imageKeyは
  // earned && typeof number === "number"の場合のみ解決)がそのまま適用
  // される。特別6種類(No.412・421〜425)は世界7不思議の特別トロフィー
  // (第9弾)と同じく、名称プレート入りの横長の特別画像(背景も含め
  // 非透過・無加工)で、カード生成側(buildTrophyCardElement)で
  // trophy-mark-landscape修飾クラスを付与し丸型マスクを解除する
  trophy_411: { 128: "assets/trophies/128/trophy_411.webp", 256: "assets/trophies/256/trophy_411.webp", 512: "assets/trophies/512/trophy_411.webp" },
  trophy_412: { 128: "assets/trophies/128/trophy_412.webp", 256: "assets/trophies/256/trophy_412.webp", 512: "assets/trophies/512/trophy_412.webp" },
  trophy_413: { 128: "assets/trophies/128/trophy_413.webp", 256: "assets/trophies/256/trophy_413.webp", 512: "assets/trophies/512/trophy_413.webp" },
  trophy_414: { 128: "assets/trophies/128/trophy_414.webp", 256: "assets/trophies/256/trophy_414.webp", 512: "assets/trophies/512/trophy_414.webp" },
  trophy_415: { 128: "assets/trophies/128/trophy_415.webp", 256: "assets/trophies/256/trophy_415.webp", 512: "assets/trophies/512/trophy_415.webp" },
  trophy_416: { 128: "assets/trophies/128/trophy_416.webp", 256: "assets/trophies/256/trophy_416.webp", 512: "assets/trophies/512/trophy_416.webp" },
  trophy_417: { 128: "assets/trophies/128/trophy_417.webp", 256: "assets/trophies/256/trophy_417.webp", 512: "assets/trophies/512/trophy_417.webp" },
  trophy_418: { 128: "assets/trophies/128/trophy_418.webp", 256: "assets/trophies/256/trophy_418.webp", 512: "assets/trophies/512/trophy_418.webp" },
  trophy_419: { 128: "assets/trophies/128/trophy_419.webp", 256: "assets/trophies/256/trophy_419.webp", 512: "assets/trophies/512/trophy_419.webp" },
  trophy_420: { 128: "assets/trophies/128/trophy_420.webp", 256: "assets/trophies/256/trophy_420.webp", 512: "assets/trophies/512/trophy_420.webp" },
  trophy_421: { 128: "assets/trophies/128/trophy_421.webp", 256: "assets/trophies/256/trophy_421.webp", 512: "assets/trophies/512/trophy_421.webp" },
  trophy_422: { 128: "assets/trophies/128/trophy_422.webp", 256: "assets/trophies/256/trophy_422.webp", 512: "assets/trophies/512/trophy_422.webp" },
  trophy_423: { 128: "assets/trophies/128/trophy_423.webp", 256: "assets/trophies/256/trophy_423.webp", 512: "assets/trophies/512/trophy_423.webp" },
  trophy_424: { 128: "assets/trophies/128/trophy_424.webp", 256: "assets/trophies/256/trophy_424.webp", 512: "assets/trophies/512/trophy_424.webp" },
  trophy_425: { 128: "assets/trophies/128/trophy_425.webp", 256: "assets/trophies/256/trophy_425.webp", 512: "assets/trophies/512/trophy_425.webp" },
  trophy_426: { 128: "assets/trophies/128/trophy_426.webp", 256: "assets/trophies/256/trophy_426.webp", 512: "assets/trophies/512/trophy_426.webp" },
  trophy_427: { 128: "assets/trophies/128/trophy_427.webp", 256: "assets/trophies/256/trophy_427.webp", 512: "assets/trophies/512/trophy_427.webp" },
  trophy_428: { 128: "assets/trophies/128/trophy_428.webp", 256: "assets/trophies/256/trophy_428.webp", 512: "assets/trophies/512/trophy_428.webp" },
  trophy_429: { 128: "assets/trophies/128/trophy_429.webp", 256: "assets/trophies/256/trophy_429.webp", 512: "assets/trophies/512/trophy_429.webp" },
};

// 国旗/首都で独立に獲得する32種類は、side("flag"|"capital")を渡すと
// 専用キーになる。それ以外(side省略)は表示番号のみのキー
function trophyImageKey(number, side) {
  return side ? `trophy_${number}_${side}` : `trophy_${number}`;
}

// 画像セット({128,256,512}のURL)を解決する。新方式(キー指定)を優先し、
// 見つからない場合のみ既存のTROPHY_ICON_IMAGE_URLS(番号→単一URL文字列)
// にフォールバックする(後方互換。単一URLは3解像度すべてに同じものを使う)
function resolveTrophyImageAssets(key, legacyNumber) {
  if (key && TROPHY_IMAGE_ASSETS[key]) return TROPHY_IMAGE_ASSETS[key];
  if (typeof legacyNumber === "number" && TROPHY_ICON_IMAGE_URLS[legacyNumber]) {
    const url = TROPHY_ICON_IMAGE_URLS[legacyNumber];
    return { 128: url, 256: url, 512: url };
  }
  return null;
}

// 一覧・獲得演出の丸アイコン用(基本解像度128px)。detail-src-256/512を
// data属性に持たせておき、詳細モーダル表示時により高い解像度へ差し替える
// (trophyUpgradeImageForDetail参照)。画像読み込み失敗時は、documentに
// 仕込んだ単一のcaptureフェーズerrorリスナー(initTrophyImageFallback)が
// 自動的にこのemojiへフォールバックする
//
// 呼び出し側の責務: key/legacyNumberは「今この場で画像を見せてよい」と
// 判断した場合のみ渡すこと(未獲得・未発見・未解決の間は必ずnull/undefined
// を渡す)。buildTrophyMarkHtml経由の呼び出しは既にearnedでゲートされている
function trophyIconGlyphHtml(emoji, key, legacyNumber) {
  const assets = resolveTrophyImageAssets(key, legacyNumber);
  if (!assets) return `<span class="trophy-mark-icon">${emoji}</span>`;
  const src128 = assets[128] || assets[256] || assets[512];
  const src256 = assets[256] || src128;
  const src512 = assets[512] || src256;
  return `<img src="${src128}" data-src256="${src256}" data-src512="${src512}" data-fallback-emoji="${emoji}" alt="" class="trophy-mark-image" loading="lazy" decoding="async">`;
}

// 詳細画面・各種獲得演出(通常/レジェンド/謎解き)など、一覧よりも大きく
// 表示する場面向け。512pxを基本の情報源としつつ、srcsetで端末解像度に
// 応じて256pxも選べる構造にする。assetsが無ければfallbackHtml(既存の
// 絵文字/SVG文字列)をそのまま返す(=今回画像登録の無いカテゴリーは
// 従来表示のまま)
function trophyHeroImageHtml(key, legacyNumber, fallbackHtml, sizeHint) {
  const assets = resolveTrophyImageAssets(key, legacyNumber);
  if (!assets) return fallbackHtml;
  const src256 = assets[256] || assets[512] || assets[128];
  const src512 = assets[512] || assets[256] || assets[128];
  const sizes = sizeHint || "104px";
  return `<img src="${src512}" srcset="${src256} 256w, ${src512} 512w" sizes="${sizes}" data-fallback-emoji="" alt="" class="trophy-mark-image" loading="lazy" decoding="async">`;
}

// トロフィー詳細モーダル用: 一覧カードをcloneNode()した直後に呼び、
// 128px基本のimgをdata-src256/512を使って512px基本(srcset付き)に
// 差し替える。画像が登録されていないカードには.trophy-mark-imageが
// 存在しないため何もしない
function upgradeTrophyImagesForDetail(root) {
  root.querySelectorAll(".trophy-mark-image[data-src512]").forEach((img) => {
    const src256 = img.dataset.src256 || img.dataset.src512;
    const src512 = img.dataset.src512;
    img.srcset = `${src256} 256w, ${src512} 512w`;
    img.sizes = "(max-width: 380px) 180px, 220px";
    img.src = src512;
    img.loading = "eager";
  });
}

// 画像読み込み失敗時のフォールバック。imgのerrorイベントはバブリングしない
// ため、documentへのcaptureフェーズリスナー1つだけで全画面・全アイコンを
// カバーする(initApp()から1回だけ呼ぶ)
function initTrophyImageFallback() {
  document.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || !img.classList.contains("trophy-mark-image")) return;
      const emoji = img.dataset.fallbackEmoji || "🏆";
      const span = document.createElement("span");
      span.className = "trophy-mark-icon";
      span.textContent = emoji;
      img.replaceWith(span);
    },
    true
  );
}

// isSecretLocked: このトロフィー全体が隠し(hidden:true)かつ未獲得の間、
// マーク自体も鍵アイコン・「未発見」表記にする(名称・条件を伏せるのと揃える)。
// number/sideは常に渡してよい(獲得済み(earned)の場合のみ画像解決を
// 行うため、未獲得・未発見のトロフィーの画像が誤って表示されることはない)
// landscape: 世界7不思議本体7問(#386〜392)+隠し特別2種(#393ミステリー
// ハンター・#394全知全能の神)専用。この9種類だけ丸型フレームではなく
// 横長の特別画像(名称プレート入り)を使うため、.trophy-markに
// trophy-mark-landscape修飾クラスを付け、CSS側で円形マスク・固定正方形
// サイズを解除する(画像登録・秘匿ゲート自体は他のトロフィーと同じ)
// 横長の特別画像(trophy-mark-landscape)は丸型の小アイコン(80〜96px)とは
// 異なり、カード幅いっぱい(おおむね220〜90vw)まで拡大して表示されるため、
// 丸型と同じ128px固定ソースのままだと表示サイズに対して解像度が不足し
// 粗く見える。既存のtrophyHeroImageHtml()(詳細画面・各種獲得演出で
// 既に使われている、256/512pxのsrcset付きの高解像度版)をここでも使い、
// ブラウザが実際の表示幅・端末の画素密度に応じて最適な解像度を選べる
// ようにする。丸型トロフィー(400件超)の表示・読み込み方式
// (trophyIconGlyphHtml、128px固定)には一切手を加えていない
const TROPHY_MARK_LANDSCAPE_SIZES = "(min-width: 900px) 260px, (min-width: 560px) 45vw, 88vw";
function buildTrophyMarkHtml(iconEarned, iconLocked, earned, dateStr, label, isSecretLocked, number, side, landscape) {
  const icon = earned ? iconEarned : (isSecretLocked ? "🔒" : iconLocked);
  const lockedText = isSecretLocked ? "未発見" : "未獲得";
  const imageKey = earned && typeof number === "number" ? trophyImageKey(number, side) : null;
  const legacyNumber = earned ? number : null;
  const markClass = "trophy-mark" + (earned ? " earned" : " locked") + (landscape ? " trophy-mark-landscape" : "");
  const glyphHtml = landscape
    ? trophyHeroImageHtml(imageKey, legacyNumber, `<span class="trophy-mark-icon">${icon}</span>`, TROPHY_MARK_LANDSCAPE_SIZES)
    : trophyIconGlyphHtml(icon, imageKey, legacyNumber);
  return `
    <div class="${markClass}" title="${label}">
      ${glyphHtml}
    </div>
    <p class="trophy-mark-date">${earned ? `${dateStr} 取得` : lockedText}</p>`;
}

// トロフィー一覧の集計方式A案: No.1〜19は国旗/首都を独立した2枠として
// 数えるため、一覧の表示もこの2枠を完全に独立した2枚のカードに分割する
// (従来の和暦表示「2026年11月16日」は半分幅のカードには長すぎるため、
// 分割カードだけYYYY.MM.DD形式のコンパクトな日付表示にする)
function formatCompactDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}.${m}.${d}`;
}

// No.1〜19専用: 国旗クイズ側/首都クイズ側いずれか一方だけの獲得状態を持つ、
// 単一モードのミニカードを1枚作る
function buildTrophySplitSideCard(def, modeLabel, icon, earned, earnedAt, side) {
  const card = document.createElement("div");
  card.className = "trophy-card trophy-card-split" + (earned ? "" : " locked");
  card.dataset.category = def.category;
  card.dataset.earned = String(earned);
  card.dataset.hidden = "false";
  card.dataset.trophyId = def.id;
  card.dataset.splitMode = modeLabel;
  card.dataset.trophyMode = def.mode || "";
  const dateStr = earnedAt ? formatCompactDate(new Date(earnedAt)) : "";
  card.innerHTML = `
    <div class="trophy-card-top">
      <span class="trophy-number">No.${def.displayNumber}</span>
      <span class="trophy-split-mode-badge">${modeLabel}</span>
    </div>
    <div class="trophy-marks">
      <div class="trophy-mark-col">
        ${buildTrophyMarkHtml(icon, icon, earned, dateStr, modeLabel, false, def.number, side)}
      </div>
    </div>
    <p class="trophy-name">${def.name}</p>
    <p class="trophy-cond">${def.condition}</p>`;
  return card;
}

// No.1〜19専用: 同じ番号の国旗クイズカード・首都クイズカードを、それぞれ
// 完全に独立したdata-earned/data-categoryを持つ.trophy-card要素として
// 作り、2枚まとめて1つの.trophy-dual-pair(トロフィー一覧グリッドの
// 1マス分)に収める。獲得判定・獲得日時の取得(trophyEarnedState)自体は
// 既存のデュアル処理をそのまま使い、変更していない
function buildDualSplitCardPair(def, earnedEntry) {
  const st = trophyEarnedState(def, earnedEntry);
  const wrap = document.createElement("div");
  wrap.className = "trophy-dual-pair";
  wrap.appendChild(buildTrophySplitSideCard(def, "国旗クイズ", "🌍", st.flagEarned, st.flagEarnedAt, "flag"));
  wrap.appendChild(buildTrophySplitSideCard(def, "首都クイズ", "🏙️", st.capitalEarned, st.capitalEarnedAt, "capital"));
  return wrap;
}

// ========================================================
// 謎解きトロフィー(def.category === "puzzle"、#256〜、第3段階)専用のカード。
// 既存のbuildTrophyCardElement()(隠しトロフィーのsecretLocked処理等)は
// 一切変更せず、renderTrophyGrid()がcategoryで分岐してこの関数を呼ぶ。
//
// 既存の隠しトロフィー仕様(secretLocked: 名称・条件の両方を伏せる)とは
// 異なり、謎解きトロフィーは未獲得でも問題文(def.condition=PUZZLE_
// QUESTIONS[].questionText)を常に見せ、「この謎に挑む」ボタンから
// 専用の国旗選択画面(js/puzzle.js)を開けるようにする。正式名称だけを
// 「？？？？？」で伏せ、獲得後にのみ解説文(def.description=
// PUZZLE_QUESTIONS[].explanationText)を表示する
// ========================================================
function buildPuzzleTrophyCardElement(def, earnedEntry) {
  const st = trophyEarnedState(def, earnedEntry);
  const card = document.createElement("div");
  card.className = "trophy-card trophy-card-puzzle" + (st.earned ? "" : " locked");
  card.dataset.category = def.category;
  card.dataset.earned = String(st.earned);
  card.dataset.hidden = "false";
  card.dataset.trophyMode = def.mode || "";
  // 「トロフィーを見る」(screen-puzzle-trophy-award)からこのカードへ
  // スクロール・ハイライトするための識別子
  card.dataset.trophyId = def.id;

  const question = (typeof PUZZLE_QUESTIONS_BY_ID !== "undefined" && def.puzzleQuestionId)
    ? PUZZLE_QUESTIONS_BY_ID[def.puzzleQuestionId]
    : null;
  const questionText = question ? question.questionText : (def.condition || "");
  const dateStr = st.earnedAt ? formatJapaneseDate(new Date(st.earnedAt)) : "";
  const categoryLabel = TROPHY_CATEGORY_LABELS[def.category] || "";
  const nameHtml = st.earned ? def.name : "？？？？？";
  const descHtml = st.earned && def.description ? `<p class="trophy-description">${def.description}</p>` : "";
  // 【PR #81最終調整】出典・注釈(descriptionNote)は、解説文とは別の要素
  // として、指定がある場合だけ表示する(未指定の問題では何も出力しない。
  // 空の<p>やラベルも出さない)
  const noteHtml = st.earned && def.descriptionNote ? `<p class="trophy-note">${def.descriptionNote}</p>` : "";
  const actionHtml = st.earned
    ? ""
    : `<button type="button" class="btn-puzzle-challenge" data-question-id="${def.puzzleQuestionId}">この謎に挑む</button>`;

  card.innerHTML = `
    <div class="trophy-card-top">
      <span class="trophy-number">No.${def.displayNumber}</span>
      <div class="trophy-card-badges">
        <span class="trophy-category-badge">${categoryLabel}</span>
      </div>
    </div>
    <div class="trophy-marks">
      <div class="trophy-mark-col">
        ${buildTrophyMarkHtml("🧩", "🧩", st.earned, dateStr, "獲得マーク", false, def.number)}
      </div>
    </div>
    <p class="trophy-name">${nameHtml}</p>
    <p class="trophy-cond trophy-puzzle-question">${questionText}</p>
    ${descHtml}
    ${noteHtml}
    ${actionHtml}`;

  if (!st.earned) {
    card.querySelector(".btn-puzzle-challenge").addEventListener("click", (e) => {
      e.stopPropagation();
      // 【PR #89 第4回】トロフィー一覧のカードから挑戦したので、「戻る」で
      // この一覧(絞り込み・スクロール位置込み)へ戻れるよう記録しておく
      state.puzzleReturnContext = { trophyId: def.id, scrollY: window.scrollY };
      // 2026-12 総合品質点検第6段階(PUZZLE-01/02)修正: open()が別タブでの
      // プロフィール切替・削除を理由にfalseを返した場合、古い問題文・選択
      // 状態が残ったままscreen-puzzle-flag-selectへ遷移しない。戻り先情報も
      // 使われないため破棄し、一覧はそのまま(このカード自体の表示は
      // 挑戦可否と無関係に変化しないため再描画不要)
      const opened = PuzzleModule.open({ questionId: def.puzzleQuestionId, questionText });
      if (!opened) {
        state.puzzleReturnContext = null;
        return;
      }
      showScreen("screen-puzzle-flag-select");
    });
  }
  return card;
}

// ========================================================
// 世界7不思議(7問本体+隠し特別2種、#386〜394)専用のカード。
// 既存のbuildPuzzleTrophyCardElement()・buildTrophyCardElement()は一切
// 変更せず、renderTrophyGrid()がdef.stage/def.categoryで分岐してこの関数を
// 呼ぶ(【トロフィーカテゴリー修正】隠し特別2種はdef.stage ===
// "sevenWondersSpecial"で判定するため、#393のdef.categoryが「謎解き
// トロフィー」に変わっても、このカードの判定自体には影響しない)。
// 既存の謎解き・隠しトロフィーのどちらとも異なる、黒曜石・金を基調にした
// 専用デザイン(CSS側、trophy-card-sevenwonder系クラス)を使う。
//
// def.puzzleQuestionId(SEVEN_WONDERS_QUESTIONS[].id)がある方=7問自体、
// 無い方=隠し特別2種(ミステリーハンター・全知全能の神)として分岐する
// ========================================================
function formatSevenWonderDateTime(ms) {
  try {
    return new Intl.DateTimeFormat("ja-JP", {
      year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
    }).format(new Date(ms));
  } catch (e) {
    const d = new Date(ms);
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
}
function formatSevenWonderRemaining(remainingMs) {
  const totalMinutes = Math.max(0, Math.ceil(remainingMs / 60000));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  const parts = [];
  if (days > 0) parts.push(`${days}日`);
  if (hours > 0 || days > 0) parts.push(`${hours}時間`);
  parts.push(`${minutes}分`);
  return parts.join("");
}

function buildSevenWonderPuzzleCard(card, def, st) {
  const question = (typeof SEVEN_WONDERS_QUESTIONS_BY_ID !== "undefined" && def.puzzleQuestionId)
    ? SEVEN_WONDERS_QUESTIONS_BY_ID[def.puzzleQuestionId]
    : null;
  const state = typeof TrophyModule.getSevenWonderState === "function"
    ? TrophyModule.getSevenWonderState(def.puzzleQuestionId)
    : (st.earned ? "completed" : "locked");
  card.classList.add(`trophy-card-sevenwonder-${state}`);
  card.dataset.earned = String(state === "completed");

  if (state === "locked") {
    card.innerHTML = `
      <div class="trophy-card-top">
        <span class="trophy-number">No.${def.displayNumber}</span>
        <div class="trophy-card-badges"><span class="trophy-category-badge">世界7不思議</span></div>
      </div>
      <div class="seven-wonder-card-seal" aria-hidden="true">🔒</div>
      <p class="trophy-name">？？？？？？</p>`;
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-label", "ロックされた謎");
    const openLockedModal = () => { if (typeof showSevenWonderLockedModal === "function") showSevenWonderLockedModal(); };
    card.addEventListener("click", openLockedModal);
    card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLockedModal(); } });
    return;
  }

  const questionText = question ? question.questionText : (def.condition || "");
  const nameHtml = state === "locked" ? "？？？？？？" : def.name;
  const descHtml = state === "completed" && def.description ? `<p class="trophy-description">${def.description}</p>` : "";
  let actionHtml = "";
  if (state === "available") {
    actionHtml = `<button type="button" class="btn-puzzle-challenge btn-sevenwonder-challenge" data-question-id="${def.puzzleQuestionId}">この謎に挑む</button>`;
  } else if (state === "cooldown") {
    const unlockAt = typeof TrophyModule.getSevenWonderUnlockAt === "function"
      ? TrophyModule.getSevenWonderUnlockAt(def.puzzleQuestionId)
      : null;
    const remainingText = unlockAt ? formatSevenWonderRemaining(unlockAt - Date.now()) : "";
    const atText = unlockAt ? formatSevenWonderDateTime(unlockAt) : "";
    actionHtml = `
      <p class="seven-wonder-cooldown-text">この謎は7日間、再挑戦できない。<br>
      あと${remainingText}で再挑戦できる(${atText}〜)</p>`;
  }

  card.innerHTML = `
    <div class="trophy-card-top">
      <span class="trophy-number">No.${def.displayNumber}</span>
      <div class="trophy-card-badges"><span class="trophy-category-badge">世界7不思議</span></div>
    </div>
    <div class="trophy-marks">
      <div class="trophy-mark-col${state === "completed" ? " trophy-mark-col-landscape" : ""}">
        ${buildTrophyMarkHtml("🗝️", "🗝️", state === "completed", st.earnedAt ? formatJapaneseDate(new Date(st.earnedAt)) : "", "獲得マーク", false, def.number, undefined, state === "completed")}
      </div>
    </div>
    <p class="trophy-name">${nameHtml}</p>
    <p class="trophy-cond trophy-puzzle-question">${questionText}</p>
    ${descHtml}
    ${actionHtml}`;

  if (state === "available") {
    card.querySelector(".btn-sevenwonder-challenge").addEventListener("click", (e) => {
      e.stopPropagation();
      // 2026-12 総合品質点検第6段階(PUZZLE-01/02)修正: このカードは
      // クリック時点では「挑戦可能」として描画されていても、実際の
      // 7日間ロック状態はopen()内部で都度読み直すTrophyModule側の値が
      // 正である。別タブでの不正解によって、このカードを描画した後に
      // ロックされた場合や、別タブでのプロフィール切替・削除によって
      // 新規開始が拒否された場合、open()はfalseを返す。その場合は古い
      // 問題文・選択状態のまま画面遷移せず、このトロフィー一覧を再描画
      // して現在の状態(ロック中・クールダウン残り時間等)を反映する
      const opened = PuzzleModule.open({ questionId: def.puzzleQuestionId, questionText });
      if (!opened) {
        renderTrophyListScreen();
        return;
      }
      showScreen("screen-puzzle-flag-select");
    });
  }
}

function buildSevenWonderSpecialCard(card, def, st) {
  const secretLocked = !st.earned; // ミステリーハンター・全知全能の神は、獲得前は常に伏せる
  card.dataset.earned = String(st.earned);
  card.classList.add("trophy-card-sevenwonder-special");
  if (secretLocked) card.classList.add("trophy-card-secret");
  const nameHtml = secretLocked ? "？？？？？？" : def.name;
  const condHtml = secretLocked ? "" : `<p class="trophy-cond">${def.condition}</p>`;
  const descHtml = !secretLocked && def.description ? `<p class="trophy-description">${def.description}</p>` : "";
  const dateStr = st.earnedAt ? formatJapaneseDate(new Date(st.earnedAt)) : "";
  // 【トロフィーカテゴリー修正】カード上部のカテゴリーバッジは、従来の
  // 固定文字列「世界7不思議」ではなく、def.category(表示用タブ分類)に
  // 対応する実際のラベルを表示する。これにより、#393「ミステリーハンター」
  // (category: "puzzle")は「謎解きトロフィー」、#394「全知全能の神」
  // (category: "sevenWonders")は従来どおり「世界7不思議」と表示され、
  // バッジの見た目と一覧タブでの絞り込み結果が常に一致する
  const categoryBadgeLabel = TROPHY_CATEGORY_LABELS[def.category] || "世界7不思議";
  card.innerHTML = `
    <div class="trophy-card-top">
      <span class="trophy-number">No.${def.displayNumber}</span>
      <div class="trophy-card-badges"><span class="trophy-category-badge">${categoryBadgeLabel}</span></div>
    </div>
    <div class="trophy-marks">
      <div class="trophy-mark-col${st.earned ? " trophy-mark-col-landscape" : ""}">
        ${buildTrophyMarkHtml("👑", "🔒", st.earned, dateStr, secretLocked ? "未発見のトロフィー" : "獲得マーク", secretLocked, def.number, undefined, st.earned)}
      </div>
    </div>
    <p class="trophy-name">${nameHtml}</p>
    ${condHtml}
    ${descHtml}`;
}

function buildSevenWonderCardElement(def, earnedEntry) {
  const st = trophyEarnedState(def, earnedEntry);
  const card = document.createElement("div");
  card.className = "trophy-card trophy-card-sevenwonder" + (st.earned ? "" : " locked");
  card.dataset.category = def.category;
  card.dataset.hidden = "false";
  card.dataset.trophyId = def.id;
  card.dataset.trophyMode = def.mode || "";
  if (def.puzzleQuestionId) {
    buildSevenWonderPuzzleCard(card, def, st);
  } else {
    buildSevenWonderSpecialCard(card, def, st);
  }
  return card;
}

// 隠しトロフィー(def.hidden)の未獲得時は、正式名称・獲得条件を一切DOMに
// 出さない(HTML属性・ツールチップ等からも条件が漏れないようにする)。
// 獲得後は通常のトロフィーと全く同じ表示に戻る。番号・カテゴリは隠しでも表示する
function buildTrophyCardElement(def, earnedEntry) {
  const st = trophyEarnedState(def, earnedEntry);
  const card = document.createElement("div");
  const earnedOverall = st.dual ? (st.flagEarned || st.capitalEarned) : st.earned;
  const secretLocked = !!def.hidden && !earnedOverall; // 隠しトロフィーでまだ誰も(国旗/首都どちらも)獲得していない状態
  const isLegend = isLegendTrophyNumber(def.number); // #142「都の神話」・#158「世界の叡智」のみ最高級デザインを追加で重ねる
  card.className = "trophy-card" + (earnedOverall ? "" : " locked") + (secretLocked ? " trophy-card-secret" : "") + (isLegend && earnedOverall ? " trophy-card-legend" : "");
  card.dataset.category = def.category;
  card.dataset.earned = String(earnedOverall);
  card.dataset.hidden = String(!!def.hidden);
  card.dataset.trophyId = def.id;
  card.dataset.trophyMode = def.mode || "";

  let marksHtml;
  if (isLegend) {
    // #142・#158は既存の隠しトロフィー表示(secretLocked時は🔒・「未発見」)を
    // そのまま再利用する。獲得後は、固有の加工済み画像(TROPHY_IMAGE_ASSETS)が
    // 登録されていればそれを表示し、未登録の場合のみ従来どおり専用SVG
    // (王冠+地球儀、または黄金の書物+世界地図)にフォールバックする
    const dateStr = st.earnedAt ? formatJapaneseDate(new Date(st.earnedAt)) : "";
    // #425「世界の真理」のみ、丸型フレームではなく名称プレート入りの
    // 横長の特別画像(第11弾で登録)を使うため、画像がある場合に限り
    // 円形マスクを解除する(#142・#158は従来どおり丸型のまま変更しない)
    const isLandscape = st.earned && COMMON_LANDSCAPE_NUMBERS.has(def.number);
    let iconHtml;
    if (st.earned) {
      if (isLandscape) {
        // #425はカード幅いっぱいまで拡大して表示されるため、他の丸型
        // レジェンド(#142・#158)と同じ128px固定ソースではなく、srcset付き
        // の高解像度版(trophyHeroImageHtml、詳細画面・各種獲得演出と同じ
        // 仕組み)を使う
        iconHtml = trophyHeroImageHtml(trophyImageKey(def.number), def.number, `<span class="trophy-mark-icon">${legendIconSvgForNumber(def.number)}</span>`, TROPHY_MARK_LANDSCAPE_SIZES);
      } else {
        const assets = resolveTrophyImageAssets(trophyImageKey(def.number), def.number);
        iconHtml = assets
          ? `<img src="${assets[128] || assets[256] || assets[512]}" data-src256="${assets[256] || assets[128] || assets[512]}" data-src512="${assets[512] || assets[256] || assets[128]}" data-fallback-emoji="" alt="" class="trophy-mark-image" loading="lazy" decoding="async">`
          : `<span class="trophy-mark-icon">${legendIconSvgForNumber(def.number)}</span>`;
      }
    } else {
      iconHtml = `<span class="trophy-mark-icon">🔒</span>`;
    }
    marksHtml = `
      <div class="trophy-marks">
        <div class="trophy-mark-col${isLandscape ? " trophy-mark-col-landscape" : ""}">
          <div class="trophy-mark ${st.earned ? "earned trophy-mark-legend" : "locked"}${isLandscape ? " trophy-mark-landscape" : ""}" title="${secretLocked ? "未発見のトロフィー" : "獲得マーク"}">
            ${iconHtml}
          </div>
          <p class="trophy-mark-date">${st.earned ? `${dateStr} 取得` : "未発見"}</p>
        </div>
      </div>`;
  } else if (st.dual) {
    // 画像は獲得済み(flagEarned/capitalEarned)の側だけbuildTrophyMarkHtml内部で
    // 解決される(未獲得の間はnumberを渡しても🔒のまま変わらない)ため、
    // secretLockedによる個別のゲートは不要
    marksHtml = `
      <div class="trophy-marks trophy-marks-dual">
        <div class="trophy-mark-col">
          ${buildTrophyMarkHtml("🌍", "🌍", st.flagEarned, st.flagEarnedAt ? formatJapaneseDate(new Date(st.flagEarnedAt)) : "", "国旗クイズ", secretLocked, def.number, "flag")}
        </div>
        <div class="trophy-mark-col">
          ${buildTrophyMarkHtml("🏙️", "🏙️", st.capitalEarned, st.capitalEarnedAt ? formatJapaneseDate(new Date(st.capitalEarnedAt)) : "", "首都クイズ", secretLocked, def.number, "capital")}
        </div>
      </div>`;
  } else {
    const icon = def.category === "common" ? commonTrophyIcon(def.number) : trophyModeIcon(def.mode);
    const isLandscape = st.earned && COMMON_LANDSCAPE_NUMBERS.has(def.number);
    marksHtml = `
      <div class="trophy-marks">
        <div class="trophy-mark-col${isLandscape ? " trophy-mark-col-landscape" : ""}">
          ${buildTrophyMarkHtml(icon, icon, st.earned, st.earnedAt ? formatJapaneseDate(new Date(st.earnedAt)) : "", secretLocked ? "未発見のトロフィー" : "獲得マーク", secretLocked, def.number, undefined, isLandscape)}
        </div>
      </div>`;
  }

  const categoryDef = TROPHY_CATEGORY_LABELS[def.category] || "";
  // 「世界の国どこかな？」専用トロフィー36種類(#159〜194)用のレア度バッジ。
  // 既存の#1〜158はdef.rarityが無いため何も表示しない(既存カードの見た目は
  // 一切変更しない)。36種は全て非隠し(hidden:false)のため、secretLockedで
  // 隠す必要がない
  const rarityLabel = trophyRarityLabel(def.rarity);
  const rarityBadgeHtml = rarityLabel
    ? `<span class="trophy-rarity-badge trophy-rarity-${def.rarity}">${rarityLabel}</span>`
    : "";
  const nameHtml = secretLocked ? "？？？？？？" : def.name;
  const condHtml = secretLocked ? "" : `<p class="trophy-cond">${def.condition}</p>`;
  // 首都トリビア(#113〜141)・#142「都の神話」の正式解説文は、獲得済みの
  // 場合のみ読めるようにする(未獲得時は既存の公開ルール通り、名称・条件
  // のみ表示して解説文は出さない)
  const pairLabel = earnedOverall && !secretLocked ? trophyCountryPairLabel(def.countries) : null;
  const descHtml = earnedOverall && !secretLocked && def.description
    ? `
      ${pairLabel ? `<p class="trophy-pair">${pairLabel}</p>` : ""}
      <p class="trophy-description${isLegend ? " trophy-description-legend" : ""}">${def.description}</p>`
    : "";
  // 共通トロフィー31種類(#395〜425)は未獲得でも名称・条件を表示する公開仕様
  // のため、達成状況の数値進捗もここで未獲得時のみ追加表示する(獲得済みは
  // 他のトロフィーと同じ「獲得マーク+日付」のみで十分なため省略する)
  const progressHtml = !earnedOverall && def.category === "common" ? buildCommonTrophyProgressHtml(def.number) : "";
  card.innerHTML = `
    <div class="trophy-card-top">
      <span class="trophy-number">No.${def.displayNumber}</span>
      <div class="trophy-card-badges">
        <span class="trophy-category-badge">${categoryDef}</span>
        ${rarityBadgeHtml}
      </div>
    </div>
    ${marksHtml}
    <p class="trophy-name">${nameHtml}</p>
    ${condHtml}
    ${progressHtml}
    ${descHtml}`;
  return card;
}

// 共通トロフィー31種類用の進捗表示HTML。TrophyModule.getCommonTrophyProgress()
// が返す形(単一current/total、または複数条件のparts配列、percent付き)の
// いずれにも対応する。対象外・取得失敗時は何も表示しない(推測で埋めない)
function buildCommonTrophyProgressHtml(number) {
  let p = null;
  try { p = TrophyModule.getCommonTrophyProgress(number); } catch (e) { p = null; }
  if (!p) return "";
  const rows = [];
  if (Array.isArray(p.parts)) {
    p.parts.forEach((part) => {
      if (typeof part.current === "number" && typeof part.total === "number") {
        rows.push(`<p class="trophy-common-progress-row">${part.label}: ${part.current}/${part.total}</p>`);
      } else {
        rows.push(`<p class="trophy-common-progress-row">${part.label}: ${part.done ? "達成" : "未達成"}</p>`);
      }
    });
  } else if (typeof p.current === "number" && typeof p.total === "number") {
    const unit = p.unit || "";
    const text = typeof p.percent === "number"
      ? `現在${p.percent.toFixed(1)}%(${p.current}/${p.total}${unit})`
      : `${p.current}/${p.total}${unit}`;
    rows.push(`<p class="trophy-common-progress-row">${text}</p>`);
  }
  if (rows.length === 0) return "";
  return `<div class="trophy-common-progress">${rows.join("")}</div>`;
}

let TROPHY_CATEGORY_LABELS = {};

// 上位8分類(表示専用)。プレイヤーが home 画面で認識するモード単位に
// まとめ直した分類で、TrophyModule側のcategory(15分類、判定・絞り込みに
// 実際に使われるid)は一切変更しない。既存の15分類は「下位カテゴリー」
// として、この8分類の中からさらに絞り込める(renderTrophySubCategoryRow)
const TOP_BUCKETS = [
  { id: "all", label: "すべて", icon: "🏆" },
  { id: "flag", label: "国旗", icon: "🌍" },
  { id: "capital", label: "首都", icon: "🏙️" },
  { id: "findcountry", label: "どこかな？", icon: "🧭" },
  { id: "encyclopedia", label: "世界図鑑", icon: "📖" },
  { id: "puzzle", label: "謎解き", icon: "🧩" },
  { id: "sevenWonders", label: "世界7不思議", icon: "🏔️" },
  { id: "common", label: "共通", icon: "👑" },
];
// 「共通」上位分類だけ、下位カテゴリーを既存の15分類からではなく、
// 以下の2つの合成グループで表示する("cross_mode_common"は既存の
// category idには存在しない、このバケット内だけで使う表示専用の値)
const COMMON_BUCKET_SUBGROUPS = [
  { id: "cross_mode_common", label: "国旗・首都共通" },
  { id: "common", label: "全体共通" },
];

// カテゴリー別進捗カード用の表示アイコン(純粋に見た目だけの対応表。
// 判定・分類そのものはTrophyModule.getCategories()のidを一切変更せず
// そのまま使うため、新しいカテゴリーが増えても未対応のidは🏅で表示される
// だけで、絞り込み自体は壊れない)
const TROPHY_CATEGORY_ICONS = {
  progress: "🚩", speed: "⚡", region: "🗺️", double: "🌐", special: "⭐",
  trivia: "🌍", legacy: "🎖️", capital_trivia: "🏛️", encyclopedia: "📖",
  findcountry: "🧭", findcountry_hidden: "🕵️", puzzle: "🧩",
  sevenWonders: "🏔️", common: "👑",
};

function renderTrophyFilterControls() {
  const categories = TrophyModule.getCategories();
  TROPHY_CATEGORY_LABELS = {};
  categories.forEach((c) => { TROPHY_CATEGORY_LABELS[c.id] = c.label; });

  document.querySelectorAll("#trophy-status-filter .trophy-status-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.trophyListFilter.status = btn.dataset.status;
      applyTrophyFilters();
    });
  });
}

// 表示専用の上位分類判定(mode/categoryから8分類のどれに属するかを決める
// だけの純粋関数。TrophyModule側のcategory・mode定義そのものは一切
// 変更しない)。国旗・首都どちらのプレイでも共通に達成できるトロフィー
// (スピードチャレンジ・国旗/首都制覇・特別チャレンジの一部、34件)は、
// データ上どちらか一方に決め打ちできないため「共通」に含める
function classifyTopBucket(mode, category) {
  if (category === "findcountry" || category === "findcountry_hidden") return "findcountry";
  if (category === "puzzle") return "puzzle";
  if (category === "sevenWonders") return "sevenWonders";
  if (mode === "flag" || mode === "flag_only") return "flag";
  if (mode === "capital" || mode === "capital_only" || mode === "legend") return "capital";
  if (mode === "encyclopedia") return "encyclopedia";
  return "common"; // commonTrophy(#395〜425)・common(モード横断34件)・想定外の値はすべて「共通」に含める
}

// 描画済みカード1枚がどの上位分類に属するかを、カードのdataset
// (category・trophyMode・splitMode、いずれも表示専用の追加属性)から
// 判定する。国旗/首都分割カードは、どちらの半分かをすでに持っている
// splitModeで直接判定する(mode="both"を再解釈する必要がない)
function cardTopBucket(card) {
  const splitMode = card.dataset.splitMode;
  if (splitMode === "国旗クイズ") return "flag";
  if (splitMode === "首都クイズ") return "capital";
  return classifyTopBucket(card.dataset.trophyMode, card.dataset.category);
}

// 上位8分類・下位カテゴリーそれぞれの獲得数/総数を、TrophyModuleの
// 既存公開API(getAllDefinitions/getEarned/isDualSplitCardNumber)だけから
// 1回の走査で算出する。国旗/首都分割カードは2枠として数える(集計方式A案と
// 同じ考え方)ため、二重計上や全体452件とのずれは生じない
function computeBucketProgress() {
  const defs = TrophyModule.getAllDefinitions();
  const earned = TrophyModule.getEarned();
  const buckets = {};
  const subcats = {}; // bucketId -> { subId -> {earnedCount,totalCount} }
  function bump(bucketId, subId, isEarned) {
    if (!buckets[bucketId]) buckets[bucketId] = { earnedCount: 0, totalCount: 0 };
    buckets[bucketId].totalCount += 1;
    if (isEarned) buckets[bucketId].earnedCount += 1;
    if (!subcats[bucketId]) subcats[bucketId] = {};
    if (!subcats[bucketId][subId]) subcats[bucketId][subId] = { earnedCount: 0, totalCount: 0 };
    subcats[bucketId][subId].totalCount += 1;
    if (isEarned) subcats[bucketId][subId].earnedCount += 1;
  }
  defs.forEach((def) => {
    if (TrophyModule.isDualSplitCardNumber(def.number)) {
      const entry = earned[def.id];
      bump("flag", def.category, !!(entry && entry.flag));
      bump("capital", def.category, !!(entry && entry.capital));
      return;
    }
    const bucketId = classifyTopBucket(def.mode, def.category);
    const subId = (bucketId === "common" && def.category !== "common") ? "cross_mode_common" : def.category;
    bump(bucketId, subId, !!earned[def.id]);
  });
  return { buckets, subcats };
}

// 「次の目標」用: 共通トロフィー31種類(#395〜425、常に非隠しで名称・条件を
// 公開している)のうち、TrophyModule.getCommonTrophyProgress()が返す数値
// 進捗(current/total)を持つ未獲得のものから、最も達成率が高い1件を選ぶ。
// 対象が無ければnullを返し、呼び出し側(renderTrophyHero)は「次の目標」
// 欄自体を表示しない(実績が無い場合に推測で埋めることはしない)
function computeNextGoal() {
  if (typeof TrophyModule.getCommonTrophyProgress !== "function") return null;
  const defs = TrophyModule.getAllDefinitions().filter((d) => d.category === "common");
  let best = null;
  defs.forEach((def) => {
    if (TrophyModule.isEarned(def.id)) return;
    let p = null;
    try { p = TrophyModule.getCommonTrophyProgress(def.number); } catch (e) { p = null; }
    if (!p || typeof p.current !== "number" || typeof p.total !== "number" || p.total <= 0) return;
    const remaining = p.total - p.current;
    if (remaining <= 0) return;
    const ratio = p.current / p.total;
    if (!best || ratio > best.ratio) best = { def, remaining, unit: p.unit || "", ratio };
  });
  return best;
}

function renderTrophyHero() {
  const summary = TrophyModule.getProgressSummary();
  // 表示用の達成率は、切り捨て方式(TrophyModule.truncatedPercent)に統一する
  // (総点検レポートD-1。全獲得時は必ず厳密に100.0%になることが保証される)
  const percent = TrophyModule.truncatedPercent(summary.earnedCount, summary.totalCount);
  $("trophy-hero-earned").textContent = String(summary.earnedCount);
  $("trophy-hero-total").textContent = String(summary.totalCount);
  $("trophy-hero-percent").textContent = `${percent.toFixed(1)}%`;
  $("trophy-hero-bar-fill").style.width = `${Math.min(100, percent)}%`;

  // 円形プログレス: r=52のSVG円(index.html)に合わせた円周を基準に、
  // 達成率に応じてstroke-dashoffsetを動かすだけの純粋な表示計算
  const ringCircumference = 2 * Math.PI * 52;
  const ringFill = $("trophy-ring-fill");
  ringFill.style.strokeDasharray = `${ringCircumference}`;
  ringFill.style.strokeDashoffset = `${ringCircumference * (1 - Math.min(1, percent / 100))}`;

  const nextGoal = computeNextGoal();
  const nextWrap = $("trophy-hero-next");
  if (nextGoal) {
    nextWrap.classList.remove("hidden");
    $("trophy-hero-next-name").textContent = nextGoal.def.name;
    $("trophy-hero-next-sub").textContent = `あと${nextGoal.remaining}${nextGoal.unit}で獲得`;
    nextWrap.dataset.trophyId = nextGoal.def.id;
  } else {
    nextWrap.classList.add("hidden");
    delete nextWrap.dataset.trophyId;
  }
}

function updateBucketChipActiveState() {
  document.querySelectorAll("#trophy-bucket-grid .trophy-category-chip").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.bucket === state.trophyListFilter.topBucket);
  });
  document.querySelectorAll("#trophy-subcategory-row .trophy-subcategory-chip").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.category === state.trophyListFilter.category);
  });
}

function buildBucketOrCategoryChip(className, datasetKey, id, label, icon, earnedCount, totalCount, onClick) {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = className;
  chip.dataset[datasetKey] = id;
  const percent = totalCount > 0 ? Math.min(100, Math.round((earnedCount / totalCount) * 100)) : 0;
  const iconHtml = icon ? `<span class="trophy-category-chip-icon" aria-hidden="true">${icon}</span>` : "";
  chip.innerHTML = `
    ${iconHtml}
    <span class="trophy-category-chip-label">${label}</span>
    <span class="trophy-category-chip-count">${earnedCount} / ${totalCount}</span>
    <span class="trophy-category-chip-bar-track"><span class="trophy-category-chip-bar-fill" style="width:${percent}%"></span></span>`;
  chip.addEventListener("click", onClick);
  return chip;
}

// 上位8分類(国旗/首都/どこかな？/世界図鑑/謎解き/世界7不思議/共通+すべて)の
// チップを描画する。分類をクリックすると、下位カテゴリーの絞り込み
// (state.trophyListFilter.category)は「すべて」にリセットしたうえで、
// renderTrophySubCategoryRow()でその分類専用の下位カテゴリー行を表示する
function renderTrophyBucketGrid() {
  const { buckets } = computeBucketProgress();
  const grid = $("trophy-bucket-grid");
  grid.innerHTML = "";

  const overall = TrophyModule.getProgressSummary();
  TOP_BUCKETS.forEach((b) => {
    const p = b.id === "all" ? overall : (buckets[b.id] || { earnedCount: 0, totalCount: 0 });
    const chip = buildBucketOrCategoryChip("trophy-category-chip", "bucket", b.id, b.label, b.icon, p.earnedCount, p.totalCount, () => {
      state.trophyListFilter.topBucket = b.id;
      state.trophyListFilter.category = "all";
      renderTrophySubCategoryRow();
      applyTrophyFilters();
    });
    grid.appendChild(chip);
  });

  updateBucketChipActiveState();
}

// 下位カテゴリー行(上位分類を選んだときだけ表示)。「共通」分類だけは
// 既存の15分類ではなく、国旗・首都共通34件/全体共通31件の2グループで
// 表示する(ユーザー指定の表示専用の分け方。内部categoryは変更しない)
function renderTrophySubCategoryRow() {
  const row = $("trophy-subcategory-row");
  const bucketId = state.trophyListFilter.topBucket;
  if (bucketId === "all") {
    row.classList.add("hidden");
    row.innerHTML = "";
    return;
  }
  const { subcats } = computeBucketProgress();
  const bucketSubcats = subcats[bucketId] || {};

  const subDefs = bucketId === "common"
    ? COMMON_BUCKET_SUBGROUPS
    : Object.keys(bucketSubcats).map((id) => ({ id, label: TROPHY_CATEGORY_LABELS[id] || id }));
  // 「すべて」は下位カテゴリーの種類数に含めない共通ルール。実質的な
  // 下位カテゴリー(1件以上のトロフィーを持つもの)が1種類以下の場合、
  // どちらを選んでも表示内容が同じになり選択欄自体が不要なため、
  // カテゴリーの種類を問わず共通で非表示にする(謎解き・世界7不思議など
  // 個別対応はしない)
  const realSubDefs = subDefs.filter((s) => (bucketSubcats[s.id] || { totalCount: 0 }).totalCount > 0);
  if (realSubDefs.length <= 1) {
    row.classList.add("hidden");
    row.innerHTML = "";
    // 選択欄を隠した場合、以前選択していた下位カテゴリーの絞り込みが
    // 残って表示件数が不正にならないよう、「すべて」に戻す
    if (state.trophyListFilter.category !== "all") {
      state.trophyListFilter.category = "all";
      applyTrophyFilters();
    }
    return;
  }

  row.innerHTML = "";
  const bucketMeta = TOP_BUCKETS.find((b) => b.id === bucketId);
  const bucketTotal = Object.values(bucketSubcats).reduce(
    (acc, p) => ({ earnedCount: acc.earnedCount + p.earnedCount, totalCount: acc.totalCount + p.totalCount }),
    { earnedCount: 0, totalCount: 0 }
  );
  row.appendChild(buildBucketOrCategoryChip("trophy-subcategory-chip", "category", "all", `すべて(${bucketMeta ? bucketMeta.label : ""})`, "", bucketTotal.earnedCount, bucketTotal.totalCount, () => {
    state.trophyListFilter.category = "all";
    applyTrophyFilters();
  }));

  realSubDefs.forEach((s) => {
    const p = bucketSubcats[s.id] || { earnedCount: 0, totalCount: 0 };
    row.appendChild(buildBucketOrCategoryChip("trophy-subcategory-chip", "category", s.id, s.label, "", p.earnedCount, p.totalCount, () => {
      state.trophyListFilter.category = s.id;
      applyTrophyFilters();
    }));
  });

  row.classList.remove("hidden");
  updateBucketChipActiveState();
}

// 販売・課金対応 第3段階: トロフィー一覧の各カードに、無料版/完全版の
// 区別バッジを付ける。Web版(EntitlementModule.isNativeApp()===false)・
// アプリ版購入済み(hasFullVersion()===true)では一切付けない(既存の
// 未獲得表示=通常のロック表現と、課金による制限表示を混同しないため、
// 既に獲得済みのトロフィーにもバッジは付けない。隠しトロフィー・謎解きの
// 未正解時の「？？？？？？」表示自体は変更しない=名称・条件は一切漏れない)。
// elはgrid.appendChild()した直後の要素で、単体の.trophy-card、または
// .trophy-dual-pair(内部に2枚の.trophy-card-split)のどちらもありうる
function applyMonetizationBadgeToTrophyElement(el) {
  try {
    if (typeof EntitlementModule === "undefined") return;
    if (!EntitlementModule.isNativeApp() || EntitlementModule.hasFullVersion()) return;
    const cards = el.classList && el.classList.contains("trophy-card") ? [el] : Array.from(el.querySelectorAll(".trophy-card"));
    cards.forEach((card) => {
      if (card.dataset.earned === "true") return;
      const trophyId = card.dataset.trophyId || "";
      const match = /^trophy_(\d+)$/.exec(trophyId);
      if (!match) return;
      // 販売・課金対応 Stage3 追加修正(S3-02): 以前は.trophy-card-top
      // (折り返しを許さないflex行)へ直接追加しており、番号・既存の
      // カテゴリー/レア度バッジと合わせて1行に収まりきらない組み合わせで
      // 横はみ出しが発生していた。.trophy-card-badges(既存のカテゴリー/
      // レア度バッジと同じ、flex-wrapを持つ入れ物)に入れることで、収まら
      // ない場合は自然に折り返す(内容を隠さず、番号・カテゴリー・レア度・
      // 名称・獲得条件のいずれも引き続き表示されたままになる)
      const badgesBox = card.querySelector(".trophy-card-badges") || card.querySelector(".trophy-card-top");
      if (!badgesBox) return;
      const number = parseInt(match[1], 10);
      const badge = document.createElement("span");
      if (typeof TrophyModule !== "undefined" && TrophyModule.isTrophyPaidRequired(number)) {
        badge.className = "trophy-monetization-badge trophy-monetization-badge-paid";
        badge.textContent = "🔒完全版";
      } else {
        badge.className = "trophy-monetization-badge trophy-monetization-badge-free";
        badge.textContent = "無料";
      }
      badgesBox.appendChild(badge);
    });
  } catch (e) {
    /* noop */
  }
}

// 販売・課金対応 Stage3 追加修正(S3-01): 権利変更時の共通UI更新機構
// (refreshEntitlementDependentUI)から、トロフィー一覧表示中にのみ呼ばれる。
// renderTrophyListScreen()(グリッド全体の再構築)を呼び直すとスクロール
// 位置が保てないため、既存のバッジだけを全て外してから現在の権利状態で
// 付け直す、軽量な差し替えに留める(カード自体のDOM要素は一切作り直さない)
function refreshTrophyMonetizationBadges() {
  const grid = $("trophy-grid");
  if (!grid) return;
  grid.querySelectorAll(".trophy-monetization-badge").forEach((badge) => badge.remove());
  if (typeof EntitlementModule === "undefined") return;
  if (!EntitlementModule.isNativeApp() || EntitlementModule.hasFullVersion()) return;
  grid.querySelectorAll(".trophy-card").forEach((card) => applyMonetizationBadgeToTrophyElement(card));
}

function renderTrophyGrid() {
  const grid = $("trophy-grid");
  grid.innerHTML = "";
  // 隠しトロフィー61種類(#195〜255)は、既存の隠しトロフィー(def.hidden)と
  // 同じ表示仕様(buildTrophyCardElement内のsecretLocked処理)で一覧に表示する。
  // 未獲得時は正式名称・条件を伏せ、獲得後は通常のトロフィーと同じ表示になる
  // 表示順は内部番号(def.number)の昇順ではなく、表示番号(displayNumber)の
  // 昇順で描画する。既存420種類は内部番号の昇順=表示番号の昇順が一致して
  // いたため従来は違いが出なかったが、プロフィール・シェア関連トロフィー
  // 4種類(内部番号426〜429、表示番号56〜59)は欠番だった表示枠に割り当てた
  // ため、内部番号順のままだと一覧の末尾に表示されてしまう
  // (displayNumberの一意性はvalidateTrophyDefinitions()の自己検証で保証済み)
  const defs = TrophyModule.getAllDefinitions().slice().sort((a, b) => a.displayNumber - b.displayNumber);
  const earned = TrophyModule.getEarned();
  defs.forEach((def) => {
    // 世界7不思議 隠し特別2種(ミステリーハンター・全知全能の神、
    // def.stage === "sevenWondersSpecial")は、他のどの分岐よりも先に
    // 専用カード(buildSevenWonderCardElement→buildSevenWonderSpecialCard、
    // 未発見時は？？？？？？で完全に伏せる既存仕様)で描画する。
    // 【トロフィーカテゴリー修正】#393は一覧の表示用タブ分類(def.category)
    // こそ「謎解きトロフィー」に変わったが、カードの見た目・未発見時の
    // 伏せ方・獲得演出は従来の世界7不思議専用デザインのまま変更しない
    // ため、この判定はdef.categoryではなくdef.stage(カテゴリー変更の
    // 影響を受けない内部分類)を見て行う
    if (def.stage === "sevenWondersSpecial") {
      const el = buildSevenWonderCardElement(def, earned[def.id]);
      grid.appendChild(el);
      applyMonetizationBadgeToTrophyElement(el);
      return;
    }
    // 謎解きトロフィー(#256〜、第3段階)は、隠しトロフィーのsecretLocked
    // 処理とは異なる専用の表示(未獲得でも問題文を見せる)が必要なため、
    // 他のどの分岐よりも先にbuildPuzzleTrophyCardElement()へ回す
    if (def.category === "puzzle") {
      const el = buildPuzzleTrophyCardElement(def, earned[def.id]);
      grid.appendChild(el);
      applyMonetizationBadgeToTrophyElement(el);
      return;
    }
    // 世界7不思議7問(#386〜392)+#394は、通常の謎解き・隠しトロフィーの
    // どちらとも異なる専用カードで描画する
    if (def.category === "sevenWonders") {
      const el = buildSevenWonderCardElement(def, earned[def.id]);
      grid.appendChild(el);
      applyMonetizationBadgeToTrophyElement(el);
      return;
    }
    // 集計方式A案: No.1〜19のみ、国旗クイズ・首都クイズの2枚の独立カードに
    // 分割する。No.20以降(他のmode==="both"のデュアルトロフィーを含む)は
    // 既存どおり1枚のカードに2つの達成マークを並べる表示のまま変更しない
    if (TrophyModule.isDualSplitCardNumber(def.number)) {
      const el = buildDualSplitCardPair(def, earned[def.id]);
      grid.appendChild(el);
      applyMonetizationBadgeToTrophyElement(el);
    } else {
      const el = buildTrophyCardElement(def, earned[def.id]);
      grid.appendChild(el);
      applyMonetizationBadgeToTrophyElement(el);
    }
  });
}

// 検索: TrophyModule側のdef.name/def.conditionを直接見るのではなく、
// 実際に画面へ描画された文字(.trophy-name/.trophy-number)だけを対象に
// する。隠しトロフィー・未正解の謎解きカードは「？？？？？？」のまま
// 描画されているため、本物の名称で検索しても一致せず、番号や既に公開
// されている文字列でしか見つからない(検索機能を経由した情報漏れを防ぐ)
function cardMatchesSearch(card, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const nameEl = card.querySelector(".trophy-name");
  const numberEl = card.querySelector(".trophy-number");
  const haystack = `${nameEl ? nameEl.textContent : ""} ${numberEl ? numberEl.textContent : ""}`.toLowerCase();
  return haystack.includes(q);
}

function applyTrophyFilters() {
  const filter = state.trophyListFilter;
  const cards = document.querySelectorAll("#trophy-grid .trophy-card");
  let visibleCount = 0;
  cards.forEach((card) => {
    const matchBucket = filter.topBucket === "all" || cardTopBucket(card) === filter.topBucket;
    const matchCategory = filter.category === "all"
      || (filter.category === "cross_mode_common"
        ? (cardTopBucket(card) === "common" && card.dataset.category !== "common")
        : card.dataset.category === filter.category);
    const earnedOverall = card.dataset.earned === "true";
    const isHiddenTrophy = card.dataset.hidden === "true";
    const matchStatus = filter.status === "all"
      || (filter.status === "earned" && earnedOverall)
      || (filter.status === "locked" && !earnedOverall)
      || (filter.status === "hidden" && isHiddenTrophy);
    const matchSearch = cardMatchesSearch(card, filter.search || "");
    const visible = matchBucket && matchCategory && matchStatus && matchSearch;
    card.classList.toggle("hidden", !visible);
    if (visible) visibleCount++;
  });

  // 国旗・首都の分割カード: 2枚とも絞り込みで非表示になったペアだけ、
  // 外側の.trophy-dual-pairラッパーも非表示にして不自然な空白を
  // グリッドに残さない。片方だけ表示される場合はラッパー自体は
  // 表示したままにし、CSS側で残った1枚の幅を2枚表示時と同じ固定幅に
  // 保つ(flex-grow: 0)ため、幅いっぱいへは広がらず右半分は空白のまま
  // 国旗(flag)・首都(capital)いずれかのモードに絞り込んでいる間は、
  // そのモードに属さない側のカードは今後もこの絞り込み中は二度と
  // 表示されない(モードが変わらない限りペアが揃うことはない)ため、
  // 残った1枚を2枚分の幅いっぱいまで広げ、他の(分割されていない)
  // カードと幅を揃える。「すべて」や獲得状況での絞り込みで片方だけ
  // 一時的に隠れている場合は、ペア表示に戻った時の見た目を保つため
  // 従来どおり固定幅(空白あり)のままにする
  const isSingleModeBucket = filter.topBucket === "flag" || filter.topBucket === "capital";
  document.querySelectorAll("#trophy-grid .trophy-dual-pair").forEach((pair) => {
    const anyVisible = !!pair.querySelector(".trophy-card:not(.hidden)");
    pair.classList.toggle("hidden", !anyVisible);
    pair.classList.toggle("trophy-dual-pair-single-mode", isSingleModeBucket);
  });

  $("trophy-result-count").textContent = `${visibleCount}件を表示中`;
  $("trophy-empty-message").classList.toggle("hidden", visibleCount > 0);

  updateBucketChipActiveState();
  document.querySelectorAll("#trophy-status-filter .trophy-status-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.status === filter.status);
  });
  // 絞り込み・検索結果によって表示件数(=スクロール可能な高さ)が変わる
  // ため、スクロール移動ボタンの表示/非表示もここで再計算する
  updateTrophyScrollButtons();
}

// ==========================================================
// トロフィー一覧: スクロール移動ボタン(PR #89 第4回⑤→PR #187で
// ネームフレーム選択画面(PR #186)と統一した4ボタン方式に変更)。
// 452件規模の一覧を素早く移動できるよう、画面右下に固定の「最上部へ」
// 「1画面上へ」「1画面下へ」「最下部へ」ボタンを表示する。既存の
// カテゴリー・検索・絞り込み・表示形式(グリッド/一覧)の挙動には一切
// 手を加えず、スクロール位置の監視と移動だけを行う一般的な機能
// (謎解き専用ではない)
// ==========================================================
const TROPHY_SCROLL_EDGE_EPSILON_PX = 1.5; // この距離以内ならその端に到達したとみなす(ネームフレーム側と統一)
const TROPHY_SCROLL_MIN_RANGE_PX = 240; // スクロール可能な範囲がこれ未満ならボタンごと隠す(表示件数が少ない・検索結果0件の場合)

function trophyScrollMetrics() {
  const doc = document.documentElement;
  const viewportH = window.innerHeight;
  const maxScroll = Math.max(0, doc.scrollHeight - viewportH);
  return { scrollY: window.scrollY, maxScroll, viewportHeight: viewportH };
}

// .trophy-grid.has-scroll-nav(css/style.css)がmargin-bottomに追加している
// 予約分(クラスなし時の既定値20pxを上回る分)。表示判定(後述)では、
// 現在すでにこのクラスが付いている状態でscrollHeightを測ると、前回分の
// 余白がそのまま今回の「実際のコンテンツ量」に混入してしまい、件数が
// 大きく減った直後の非表示判定を誤る。かといって判定のたびにクラスを
// 外してから測り直すと、スクロール中に毎フレームDOMを書き換えて強制
// 同期レイアウトを発生させてしまう(スムーズスクロール中に画面が一瞬
// 縮んで戻るちらつきの原因にもなる)。そのため、DOMは書き換えずに
// CSS側のブレークポイント(700px)に合わせた既知の定数を差し引くだけで
// 「余白を含まない実際のコンテンツ量」を算出する
function trophyGridScrollNavReservePx() {
  return (window.innerWidth >= 700 ? 246 : 230) - 20;
}

// 1画面分の移動距離。固定ヘッダー(.trophy-list-header)はスクロール後も
// sticky表示のまま画面上部を占有し続けるため、実際に新しく見える領域は
// viewportHeightからヘッダーの実測高さ(セーフエリアの影響で端末ごとに
// 変動する)を引いた範囲になる。スマートフォン横向きや縦方向に低い画面では
// ヘッダーが占める割合が無視できなくなるため、都度実測して差し引いたうえで
// ネームフレーム側と同じ重複比率(82%・見えている範囲の18%は必ず重複させる)
// を適用し、カードの見落としを防ぐ
function getTrophyScrollStep(viewportHeight) {
  const header = document.querySelector(".trophy-list-header");
  const headerHeight = header ? header.getBoundingClientRect().height : 0;
  const visibleArea = Math.max(0, viewportHeight - headerHeight);
  return Math.max(120, Math.round(visibleArea * 0.82));
}

// トロフィー一覧画面がアクティブでない場合・詳細モーダル表示中は常に
// 非表示にする(詳細モーダルは#screen-trophy-listの外にある別要素の
// オーバーレイのため、画面自体はアクティブなままなので個別に判定する)
// screen-trophy-listがアクティブかどうかはここでは判定しない。一覧を
// 開く処理の多く(renderTrophyListScreen()等)がrender→showScreen()の
// 順で呼ばれ、showScreen()前の時点ではまだ画面がアクティブになっていない
// ため、ここで判定すると常に非表示になってしまう。非アクティブな画面に
// 属する間はCSS側(.screen:not(.active){display:none})が祖先ごと確実に
// 隠すため、JS側では詳細モーダルの開閉状態だけを見ればよい
function updateTrophyScrollButtons() {
  // renderTrophyListScreen()等はrender→showScreen()の順で呼ばれるため、
  // この関数が呼ばれた時点ではまだ#screen-trophy-listにactiveが付いて
  // おらず(display:none)、document.documentElement.scrollHeightが
  // 一覧の内容を含まない誤った(小さすぎる)値になることがある。
  // 次の描画フレームまで計算を遅延させることで、呼び出し元がrender→
  // showScreen()のどちらの順でも、確定した高さで正しく判定できるようにする
  requestAnimationFrame(() => {
    const wrap = $("trophy-scroll-nav");
    const grid = $("trophy-grid");
    if (!wrap) return;
    const modalOpen = !$("trophy-detail-modal").classList.contains("hidden");
    if (modalOpen) {
      // ボタン自体は隠すが、grid側のhas-scroll-nav(余白確保)クラスは
      // 触らない。ここでclassList.remove()すると一覧の下端余白が
      // 消えてdocument.documentElement.scrollHeightが縮み、特に
      // 一覧最下部付近でモーダルを開閉した際にscrollYがクランプされて
      // 元のスクロール位置・検索条件・絞り込み条件の表示が崩れる
      // (値自体は保持されるが、スクロール位置が変わって見える)ため
      wrap.classList.add("hidden");
      return;
    }
    const { scrollY, maxScroll: rawMaxScroll } = trophyScrollMetrics();
    // 表示/非表示の判定だけは、現在すでに付いているかもしれない
    // has-scroll-navの余白分を除いた「実際のコンテンツ量」で行う
    const hasReserve = !!grid && grid.classList.contains("has-scroll-nav");
    const contentMaxScroll = Math.max(0, rawMaxScroll - (hasReserve ? trophyGridScrollNavReservePx() : 0));
    if (contentMaxScroll < TROPHY_SCROLL_MIN_RANGE_PX) {
      wrap.classList.add("hidden");
      if (grid) grid.classList.remove("has-scroll-nav");
      return;
    }
    wrap.classList.remove("hidden");
    if (grid) grid.classList.add("has-scroll-nav");
    // ボタンの無効化判定・スクロール先の計算には、実際に今スクロール
    // できる範囲(rawMaxScroll)を使う(上のcontentMaxScrollは表示判定専用)
    const atTop = scrollY <= TROPHY_SCROLL_EDGE_EPSILON_PX;
    const atBottom = scrollY >= rawMaxScroll - TROPHY_SCROLL_EDGE_EPSILON_PX;
    $("trophy-scroll-top-btn").disabled = atTop;
    $("trophy-scroll-up-btn").disabled = atTop;
    $("trophy-scroll-down-btn").disabled = atBottom;
    $("trophy-scroll-bottom-btn").disabled = atBottom;
  });
}

// 非常に長い一覧(452件規模)では、先頭↔末尾間のsmoothスクロールが
// 何秒もかかって逆に使いづらくなるため、移動距離が大きい場合は瞬間移動に
// 切り替える(ユーザー指定の「非常に長い一覧では瞬間移動も許容する」仕様。
// 1画面分だけ移動するscrollTrophyListByStep()は距離が短く該当しない)
const TROPHY_SCROLL_INSTANT_DISTANCE_PX = 4000;

function scrollTrophyListToEdge(edge) {
  const { scrollY, maxScroll } = trophyScrollMetrics();
  const top = edge === "top" ? 0 : maxScroll;
  const distance = Math.abs(top - scrollY);
  const instant = prefersReducedMotion() || distance > TROPHY_SCROLL_INSTANT_DISTANCE_PX;
  window.scrollTo({ top, behavior: instant ? "auto" : "smooth" });
}

function scrollTrophyListByStep(direction) {
  const { scrollY, maxScroll, viewportHeight } = trophyScrollMetrics();
  const step = getTrophyScrollStep(viewportHeight);
  const top = direction === "up" ? Math.max(0, scrollY - step) : Math.min(maxScroll, scrollY + step);
  window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

function initTrophyScrollButtons() {
  $("trophy-scroll-top-btn").addEventListener("click", () => scrollTrophyListToEdge("top"));
  $("trophy-scroll-up-btn").addEventListener("click", () => scrollTrophyListByStep("up"));
  $("trophy-scroll-down-btn").addEventListener("click", () => scrollTrophyListByStep("down"));
  $("trophy-scroll-bottom-btn").addEventListener("click", () => scrollTrophyListToEdge("bottom"));
  const handler = () => {
    if ($("screen-trophy-list").classList.contains("active")) updateTrophyScrollButtons();
  };
  window.addEventListener("scroll", handler, { passive: true });
  window.addEventListener("resize", handler);
}

// ==========================================================
// トロフィー詳細モーダル(新規)。
// 各カード生成関数(標準/分割/謎解き)が既に正しく計算した「今表示して
// よい情報」をそのままDOM複製して大きく見せるだけで、新たに情報を
// 復元・推測することは一切しない。
// 世界7不思議(.trophy-card-sevenwonder、隠し特別2種を含む)は、
// ロック中タップの案内モーダル・7日間クールダウン表示・挑戦フローという
// 既存の専用インタラクションをそのまま使うため、このモーダルの対象外と
// する(それらの画面・演出には一切手を加えない)
// ==========================================================
function isTrophyDetailEligible(card) {
  return !!card && card.classList.contains("trophy-card") && !card.classList.contains("trophy-card-sevenwonder");
}

function closeTrophyDetailModal() {
  $("trophy-detail-modal").classList.add("hidden");
  $("trophy-detail-body").innerHTML = "";
  // モーダルが閉じたので、スクロール移動ボタンを再表示してよいか判定し直す
  updateTrophyScrollButtons();
}

// 一覧カードの既存の子要素(number/category/rarityバッジ・アイコン・名前・
// 獲得条件・説明文・注釈・共通トロフィー進捗・謎解き挑戦ボタン等)を
// そのまま"移動"して、独立した展示レイアウト(上部バー/メインビジュアル/
// 詳細情報/操作ボタン)に組み替える。新しいテキストや情報は一切生成せず、
// querySelector(All)で見つかった既存ノードをappendChildで配置し直すだけ
// なので、カードに存在しない情報(未発見の隠しトロフィーの条件文など)は
// 元々DOMに無く、そのままモーダルにも出てこない。クローンのルート要素
// (card自身)が持つ修飾クラス(trophy-card-legend/trophy-card-secret/
// trophy-card-puzzle/trophy-card-split等)はそのまま残るため、既存の
// カテゴリー別専用デザイン(CSS側の子孫セレクター)は変更なく適用される
function openTrophyDetailModal(card) {
  if (!isTrophyDetailEligible(card)) return;
  const body = $("trophy-detail-body");
  body.innerHTML = "";

  const clone = card.cloneNode(true);
  clone.classList.add("trophy-detail-content");
  // 一覧の128px基本画像を、詳細表示に見合う解像度(512px基本、端末解像度に
  // 応じ256pxも選べるsrcset)へ差し替える
  upgradeTrophyImagesForDetail(clone);

  // 上部: トロフィー番号・カテゴリー(+レア度)バッジ(閉じるボタンは
  // #trophy-detail-bodyの外にある既存の#trophy-detail-closeをそのまま使う)
  const topbar = document.createElement("div");
  topbar.className = "trophy-detail-topbar";
  const topEl = clone.querySelector(".trophy-card-top");
  if (topEl) topbar.appendChild(topEl);

  // メインビジュアル: アイコン(将来の固有画像含む)・トロフィー名・
  // 獲得済み/未獲得/未発見の状態表示(アイコン直下の既存キャプションが兼ねる)
  const hero = document.createElement("div");
  hero.className = "trophy-detail-hero";
  const marksEl = clone.querySelector(".trophy-marks");
  if (marksEl) hero.appendChild(marksEl);
  const nameEl = clone.querySelector(".trophy-name");
  if (nameEl) hero.appendChild(nameEl);

  // 詳細情報: 獲得条件・謎解きの問題文・説明文(解説)・注釈・共通トロフィー
  // の数値進捗。存在しないものはそもそもクローンにノードが無いため自動的に省略される
  const info = document.createElement("div");
  info.className = "trophy-detail-info";
  clone.querySelectorAll(".trophy-cond, .trophy-pair, .trophy-description, .trophy-note, .trophy-common-progress")
    .forEach((el) => info.appendChild(el));

  // cloneNode()はイベントリスナーを複製しないため、謎解きトロフィーの
  // 「この謎に挑む」ボタンだけ、既存ハンドラ(PuzzleModule.open→
  // screen-puzzle-flag-select)と同じ処理を付け直す。モーダルは別画面へ
  // 遷移する前に必ず閉じる(開いたまま裏に残らないようにする)
  const challengeBtn = clone.querySelector(".btn-puzzle-challenge");

  if (topbar.children.length > 0) clone.appendChild(topbar);
  if (hero.children.length > 0) clone.appendChild(hero);
  if (info.children.length > 0) clone.appendChild(info);
  if (challengeBtn) {
    clone.appendChild(challengeBtn);
    const questionId = challengeBtn.dataset.questionId;
    const questionTextEl = info.querySelector(".trophy-puzzle-question");
    const questionText = questionTextEl ? questionTextEl.textContent : "";
    challengeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      // 【PR #89 第4回】詳細モーダル経由で挑戦したので、「戻る」で
      // この一覧(絞り込み・スクロール位置込み)へ戻れるよう記録しておく
      state.puzzleReturnContext = { trophyId: card.dataset.trophyId, scrollY: window.scrollY };
      closeTrophyDetailModal();
      // 2026-12 総合品質点検第6段階(PUZZLE-01/02)修正: open()がfalseを
      // 返した場合(別タブでのプロフィール切替・削除、または世界7不思議の
      // ロック中)は、古い問題文・選択状態のまま画面遷移しない。モーダルは
      // 既に閉じているため、背後のトロフィー一覧を最新状態に再描画する
      const opened = PuzzleModule.open({ questionId, questionText });
      if (!opened) {
        state.puzzleReturnContext = null;
        renderTrophyListScreen();
        return;
      }
      showScreen("screen-puzzle-flag-select");
    });
  }

  body.appendChild(clone);
  $("trophy-detail-modal").classList.remove("hidden");
  // モーダル表示中はスクロール移動ボタンを隠す
  updateTrophyScrollButtons();
}

function initTrophyDetailModal() {
  $("trophy-detail-close").addEventListener("click", closeTrophyDetailModal);
  $("trophy-detail-modal").addEventListener("click", (e) => {
    if (e.target.id === "trophy-detail-modal") closeTrophyDetailModal(); // 背景タップでも閉じる
  });
  $("trophy-grid").addEventListener("click", (e) => {
    const card = e.target.closest(".trophy-card");
    if (card) openTrophyDetailModal(card);
  });
}

function renderTrophyListScreen() {
  renderTrophyHero();
  renderTrophyBucketGrid();
  renderTrophySubCategoryRow();
  renderTrophyGrid();
  $("trophy-search-input").value = state.trophyListFilter.search || "";
  applyTrophyFilters();
}

function initTrophyListScreen() {
  renderTrophyFilterControls();
  initTrophyDetailModal();
  initTrophyScrollButtons();

  $("trophy-search-input").addEventListener("input", (e) => {
    state.trophyListFilter.search = e.target.value;
    applyTrophyFilters();
  });

  // ヒーローカードの「目標の詳細」: 絞り込みを一旦リセットしてから
  // (非表示状態のカードを開けないようにするため)該当カードの詳細を開く
  $("trophy-hero-next-btn").addEventListener("click", () => {
    const trophyId = $("trophy-hero-next").dataset.trophyId;
    if (!trophyId) return;
    state.trophyListFilter.topBucket = "all";
    state.trophyListFilter.category = "all";
    state.trophyListFilter.status = "all";
    state.trophyListFilter.search = "";
    renderTrophyListScreen();
    requestAnimationFrame(() => {
      const card = document.querySelector(`#trophy-grid [data-trophy-id="${trophyId}"]`);
      if (card) openTrophyDetailModal(card);
    });
  });
}

// ==========================================================
// メダル・賞状作成画面
// ==========================================================
function openMemorialScreen() {
  const nameInput = $("memorial-name");
  nameInput.value = state.memorialName;
  updateMemorialPreview();
  $("ios-save-hint").classList.add("hidden");
  $("image-preview-modal").classList.add("hidden");
  showScreen("screen-memorial");
}

function currentMemorialData() {
  const { titleObj, total, mode } = state.lastResult || {};
  const name = $("memorial-name").value.trim();
  state.memorialName = name;
  const dateObj = new Date();
  const resolvedMode = mode || state.mode || "flag";
  return {
    titleObj: titleObj || getTitlesForMode(resolvedMode)[0],
    total: total || state.selectedCount,
    name,
    dateObj,
    mode: resolvedMode,
  };
}

function updateMemorialPreview() {
  const { titleObj, total, name, dateObj, mode } = currentMemorialData();
  const dateStr = formatJapaneseDate(dateObj);
  const brand = mode === "capital" ? "WORLD CAPITAL QUIZ" : "WORLD FLAG QUIZ";

  $("mc-brand").textContent = brand;
  $("mc-medal").className = `medal medal-lg ${titleObj.medalClass}`;
  $("mc-title").textContent = titleObj.name;
  $("mc-name").textContent = `${name || "挑戦者"} さん`;
  $("mc-count").innerHTML = `${total}問 <span class="mc-perfect">PERFECT!</span>`;
  $("mc-date").textContent = dateStr.replace(/年|月/g, ".").replace("日", "");

  const isLegend = total === 198;
  $("cert-title").textContent = isLegend ? "特別認定証" : "認定証";
  const lines = buildCertificateBodyLines(titleObj, total, name, mode);
  $("cert-body").textContent = lines.join("\n");
  $("cert-date").textContent = dateStr;
  $("cert-brand").textContent = mode === "capital" ? "世界の首都クイズ" : "世界の国旗クイズ";
}

// メダル/認定証のCanvasとファイル名を作る(保存ボタンがどちらでも
// 名前入力は共通のcurrentMemorialData()を使うので入力し直す必要はない)
function buildMemorialCanvas(type) {
  const { titleObj, total, name, dateObj, mode } = currentMemorialData();
  const dateStr = formatJapaneseDate(dateObj);
  const brand = mode === "capital" ? "WORLD CAPITAL QUIZ" : "WORLD FLAG QUIZ";
  const appPrefix = mode === "capital" ? "world-capital-quiz" : "world-flag-quiz";
  if (type === "medal") {
    const canvas = renderMedalCanvas({
      titleName: titleObj.name,
      medalClass: titleObj.medalClass,
      name,
      questionCount: total,
      dateStr: dateStr.replace(/年|月/g, ".").replace("日", ""),
      brand,
    });
    // ファイル名は端末やブラウザによって日本語が正しく扱われない場合があるためASCIIにする
    return { canvas, filename: `${appPrefix}_medal_${titleObj.id}.png` };
  }
  const isLegend = total === 198;
  const canvas = renderCertificateCanvas({
    certTitle: isLegend ? "特別認定証" : "認定証",
    bodyLines: buildCertificateBodyLines(titleObj, total, name, mode),
    dateStr,
    appName: mode === "capital" ? "世界の首都クイズ" : "世界の国旗クイズ",
  });
  return { canvas, filename: `${appPrefix}_certificate_${titleObj.id}.png` };
}

// 販売前総合点検 第8段階 追加修正(必須2/必須4): メダル・認定証それぞれの
// 「保存」「シェア」は同じcanvas・同じ出力先(ファイルダウンロード/
// OS共有シート)を対象にした排他的な操作のため、種別ごとに1個の処理中
// フラグで両方のボタンを一括排他制御する。メダルと認定証は別の画像なので
// 互いをブロックしない(「画面は閉じず、続けてもう片方の画像も保存
// できる」という既存仕様は維持する)
const memorialBusy = { medal: false, certificate: false };

function setMemorialBusy(type, value) {
  memorialBusy[type] = value;
  const saveBtn = $(type === "medal" ? "btn-save-medal" : "btn-save-certificate");
  const shareBtn = $(type === "medal" ? "btn-share-medal" : "btn-share-certificate");
  if (saveBtn) saveBtn.disabled = value;
  if (shareBtn) shareBtn.disabled = value;
}

// 保存ボタン共通処理。iOSでは新しいタブを開かず、アプリ内モーダルに
// 画像を表示する(window.open()がブロックされた場合にアプリ画面が
// 丸ごと画像に置き換わり、戻れなくなる不具合を避けるため)。
// これにより画面は閉じず、続けてもう片方の画像も保存できる。
//
// 販売前総合点検 第8段階(SHARE-02/03修正): saveCanvasAsPNG()がPNG Blobの
// 非同期生成完了を待つPromiseを返すよう修正されたためawaitする(修正前は
// 戻り値を同期的に扱っており、PNG生成失敗時も常に"ios"判定以外は無視される
// だけで、呼び出し元は何も検知できなかった)。
//
// 同段階 追加修正(必須2): 保存失敗時に何も表示されず、利用者が失敗した
// ことに気づけなかった。共有側と同じ#memorial-share-statusへ失敗文言を
// 表示し、busyが解除されるため同じボタンを押せばそのまま再試行できる
async function saveMemorialImage(type, triggerBtn) {
  if (memorialBusy[type]) return;
  const statusEl = $("memorial-share-status");
  setMemorialBusy(type, true);
  try {
    const { canvas, filename } = buildMemorialCanvas(type);
    const result = await saveCanvasAsPNG(canvas, filename);
    if (result.status === "ios") {
      $("image-preview-img").src = result.dataUrl;
      $("image-preview-modal").classList.remove("hidden");
      $("ios-save-hint").classList.remove("hidden");
      if (statusEl) statusEl.textContent = "";
    } else if (result.status === "download") {
      if (statusEl) statusEl.textContent = "";
    } else {
      if (statusEl) statusEl.textContent = "画像の保存に失敗しました。もう一度お試しください。";
    }
  } catch (e) {
    console.error("記念画像の保存に失敗しました", e);
    if (statusEl) statusEl.textContent = "画像の保存に失敗しました。もう一度お試しください。";
  } finally {
    setMemorialBusy(type, false);
  }
}

// 2025年12月13日修正②: メダル/認定証画像の直接シェア。
// 既存のbuildMemorialCanvas()(保存ボタンと全く同じ、現在のプレビュー内容
// =名前・称号・問題数・達成記録・日付を反映したcanvas生成処理)をそのまま
// 再利用し、新しい画像生成経路は作らない。共有の可否判定・File生成・
// キャンセル処理・非対応時の保存フォールバックはjs/sharecore.jsの
// ShareCore.shareOrSaveCanvas()(既存のプロフィール/結果/ランキングシェアと
// 同じ判断ロジックを切り出したもの)にそのまま委譲する。
// ここではトロフィー付与コールバック(onShareSuccess)を一切渡さない。
// 既存のNo.428「世界への名刺」(プロフィールシェア専用)・No.429
// 「栄光の瞬間」(ゲーム結果・ランキングシェア専用)は、いずれも条件文言・
// 実装ともに対象をそれぞれのシェア機能に限定しており、記念画像のシェア/
// 保存はどちらの条件にも含まれない。この関数からTrophyModuleを一切
// 呼ばないことで、意図しない獲得や重複カウントを確実に防いでいる
// 同段階 追加修正(必須4): saveMemorialImage()と同じmemorialBusyガードを
// 使い、同じ種別の保存・シェアが同時に実行されないようにする
function shareMemorialImage(type, triggerBtn) {
  if (memorialBusy[type]) return;
  const { canvas, filename } = buildMemorialCanvas(type);
  const { mode } = currentMemorialData();
  const shareTitle = mode === "capital" ? "世界の首都クイズ" : "世界の国旗クイズ";
  const statusEl = $("memorial-share-status");
  setMemorialBusy(type, true);
  Promise.resolve(ShareCore.shareOrSaveCanvas(canvas, {
    filename,
    shareTitle,
    onStatus: (text) => { if (statusEl) statusEl.textContent = text || ""; },
  })).then((result) => {
    if (result && result.status === "saved-ios" && result.dataUrl) {
      $("image-preview-img").src = result.dataUrl;
      $("image-preview-modal").classList.remove("hidden");
      $("ios-save-hint").classList.remove("hidden");
    }
  }).catch((e) => {
    console.error("記念画像のシェアに失敗しました", e);
    if (statusEl) statusEl.textContent = "画像の保存に失敗しました。もう一度お試しください。";
  }).finally(() => {
    setMemorialBusy(type, false);
  });
}

function initMemorialScreen() {
  $("memorial-name").addEventListener("input", updateMemorialPreview);

  document.querySelectorAll(".type-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".type-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      state.memorialType = tab.dataset.type;
      $("memorial-medal-card").classList.toggle("hidden", state.memorialType !== "medal");
      $("memorial-cert-card").classList.toggle("hidden", state.memorialType !== "certificate");
    });
  });

  // メダル・認定証はそれぞれ専用ボタンで、プレビュータブの選択状態に関わらず保存できる
  $("btn-save-medal").addEventListener("click", (e) => saveMemorialImage("medal", e.currentTarget));
  $("btn-save-certificate").addEventListener("click", (e) => saveMemorialImage("certificate", e.currentTarget));
  $("btn-share-medal").addEventListener("click", (e) => shareMemorialImage("medal", e.currentTarget));
  $("btn-share-certificate").addEventListener("click", (e) => shareMemorialImage("certificate", e.currentTarget));

  $("image-preview-close").addEventListener("click", () => {
    $("image-preview-modal").classList.add("hidden");
  });

  // 記念画像作成画面がどのボタンからも行き止まりにならないようにする
  $("btn-memorial-retry").addEventListener("click", () => {
    $("image-preview-modal").classList.add("hidden");
    startQuiz(state.selectedCount);
  });
  $("btn-memorial-back-result").addEventListener("click", () => {
    $("image-preview-modal").classList.add("hidden");
    showScreen("screen-result");
  });
  $("btn-memorial-top").addEventListener("click", () => {
    $("image-preview-modal").classList.add("hidden");
    showScreen("screen-top");
  });
}

// ==========================================================
// データリセット: 2段階確認(第6段階確定仕様)
// 既存の#confirm-modal(クイズ終了・「世界の国どこかな？」終了)は一切
// 変更せず、完全に別の専用モーダル(#reset-confirm-modal)を使う。
// 「キャンセル/いいえ」ボタンを押すか、ダイアログの外側(暗い背景)を
// タップした場合は必ず安全側(未削除)に倒す。第2段階の「はい」を押すまでは
// いかなる保存データも削除しない
//
// マージ前UI修正: subtextは文字列1本(従来どおり、1つの説明文を1段落で
// 表示)、または文字列の配列を受け付ける。配列の場合、各要素は通常の
// 1段落として表示されるが、"• "で始まる要素は連続してひとつの箇条書き
// (<ul>)としてまとめられる(削除対象を箇条書きで整理するため)。
// どの要素も利用者が入力した文字列ではなく、呼び出し元がこのファイル内に
// 直接記述した固定の案内文だけのため、textContentでの安全な差し込みのみを
// 使う(HTMLとしては一切解釈しない)
// ==========================================================
function showResetConfirmStep(text, subtext, yesLabel, noLabel) {
  return new Promise((resolve) => {
    const modal = $("reset-confirm-modal");
    $("reset-confirm-text").textContent = text;
    const subtextWrap = $("reset-confirm-subtext");
    subtextWrap.innerHTML = "";
    const lines = Array.isArray(subtext) ? subtext : [subtext];
    let currentList = null;
    lines.forEach((line) => {
      if (typeof line === "string" && line.indexOf("• ") === 0) {
        if (!currentList) {
          currentList = document.createElement("ul");
          currentList.className = "modal-subtext-list";
          subtextWrap.appendChild(currentList);
        }
        const li = document.createElement("li");
        li.textContent = line.slice(2);
        currentList.appendChild(li);
      } else {
        currentList = null;
        const p = document.createElement("p");
        p.className = "modal-subtext-line";
        p.textContent = line;
        subtextWrap.appendChild(p);
      }
    });
    const yesBtn = $("reset-confirm-yes");
    const noBtn = $("reset-confirm-cancel");
    yesBtn.textContent = yesLabel;
    noBtn.textContent = noLabel;
    modal.classList.remove("hidden");
    function cleanup(result) {
      modal.classList.add("hidden");
      yesBtn.removeEventListener("click", onYes);
      noBtn.removeEventListener("click", onNo);
      modal.removeEventListener("click", onOverlay);
      resolve(result);
    }
    function onYes() { cleanup(true); }
    function onNo() { cleanup(false); }
    // ダイアログの外側(.modal-box の外、暗い背景部分)をタップした場合も
    // 安全側(キャンセル扱い)に倒す
    function onOverlay(e) { if (e.target === modal) cleanup(false); }
    yesBtn.addEventListener("click", onYes);
    noBtn.addEventListener("click", onNo);
    modal.addEventListener("click", onOverlay);
  });
}

// resetConfirmBusyは、「データをリセット」ボタンの連打でこのフロー自体が
// 多重に起動し、削除処理が重複実行されることを防ぐためのガード
let resetConfirmBusy = false;
async function handleResetDataClick() {
  if (resetConfirmBusy) return;
  resetConfirmBusy = true;
  try {
    // 2026-12 総合品質点検第5段階(PROFILE-01): 確認を始める前に、まず
    // このタブが別タブでのプロフィール切替・削除によって既に古くなって
    // いないかを確認する。古い場合は確認文を表示する意味自体がないため
    // ここで中止する
    if (warnAndAbortIfStaleProfileTab()) return;

    const activeProfile = (typeof ProfileModule !== "undefined") ? ProfileModule.getActiveProfile() : null;
    const profileLabel = activeProfile ? `「${activeProfile.name}」の` : "";
    // プロフィール機能 第2段階(セクション11)確定仕様: これまでは
    // 「世界の国どこかな？」の端末内共有ランキングはデータリセットの
    // 対象外としていたが、プロフィール連携の導入にあわせ、現在使用中の
    // プロフィールに紐付くランキング記録(新形式のみ)もリセット対象に
    // 含める方針に変更する。他のプロフィールの記録・名前入力方式の
    // 旧形式の記録・端末内共有ランキングの構造自体には一切影響しない
    const step1 = await showResetConfirmStep(
      `${profileLabel}保存データをすべて削除しますか？`,
      [
        "以下のデータが削除されます。",
        "• 称号・トロフィー・記録・コレクション",
        "• 世界図鑑の探索記録(閲覧・地図連携・復習)",
        "• 「世界の国どこかな？」ランキングに登録されているこのプロフィールの記録",
        "他のプロフィールの記録や、名前入力方式の旧ランキング記録には影響しません。この操作は取り消せません。",
      ],
      "すべて削除する",
      "キャンセル"
    );
    if (!step1) return; // キャンセル: 何も削除しない

    // 2026-12 総合品質点検第5段階(PROFILE-01): 1段階目の確認を表示して
    // いる間に、別タブでの切替・削除が起きた可能性があるため再チェックする
    if (warnAndAbortIfStaleProfileTab()) return;

    const step2 = await showResetConfirmStep(
      "本当にリセットしますか？",
      "削除したデータは元に戻せません。",
      "はい",
      "いいえ"
    );
    if (!step2) return; // いいえ: 何も削除しない

    // 2026-12 総合品質点検第5段階(PROFILE-01): 実際の削除処理を実行する
    // 直前にもう一度だけ確認する(2段階目の確認を表示している間に切替・
    // 削除が起きた場合への対処。これが実質的に最後の砦であり、ここを
    // 通過した場合のみStorage.resetAll()(=このタブに固定された保存先への
    // 削除)を実行する)
    if (warnAndAbortIfStaleProfileTab()) return;

    // 第2段階の「はい」を押した場合だけ、ここで初めて全削除処理を実行する。
    // 既存のStorage.resetAll()をそのまま再利用し、削除対象を独自に増減
    // させない(「世界の国どこかな？」の12コースクリア記録・PRO解放状態も
    // Storage.resetAll()側に既に含めているため、ここでは何も追加しない)
    Storage.resetAll();
    // 現在使用中のプロフィールに紐付く新形式のランキング記録だけを削除する。
    // resetAll()とは別のキー(端末内共有)のため、ここで明示的に呼ぶ必要がある
    if (activeProfile && typeof Storage.removeFindCountryRankingRecordsForProfile === "function") {
      try {
        Storage.removeFindCountryRankingRecordsForProfile(activeProfile.id);
      } catch (e) {
        console.warn("データリセットに伴うランキング記録の削除に失敗しました", e);
      }
    }
    // リセット直後、プロフィール登録簿上のトロフィー獲得数キャッシュが
    // 古い(リセット前の)値のまま残らないよう、ここで即座に補正する
    if (typeof ProfileModule !== "undefined" && typeof ProfileModule.refreshActiveProfileTrophyCache === "function") {
      ProfileModule.refreshActiveProfileTrophyCache();
    }
    alert("データをリセットしました");
  } finally {
    resetConfirmBusy = false;
  }
}

// ==========================================================
// 確認モーダル(共通)
// ==========================================================
function showConfirm(text) {
  return new Promise((resolve) => {
    $("confirm-modal-text").textContent = text;
    $("confirm-modal").classList.remove("hidden");
    const yesBtn = $("confirm-modal-yes");
    const noBtn = $("confirm-modal-no");
    function cleanup(result) {
      $("confirm-modal").classList.add("hidden");
      yesBtn.removeEventListener("click", onYes);
      noBtn.removeEventListener("click", onNo);
      resolve(result);
    }
    function onYes() { cleanup(true); }
    function onNo() { cleanup(false); }
    yesBtn.addEventListener("click", onYes);
    noBtn.addEventListener("click", onNo);
  });
}

// ==========================================================
// 世界図鑑 ⇔ 世界地図 連携(第2段階)
// 両モジュールは互いの内部状態を直接書き換えず、カスタムイベントと
// それぞれの公開API(MapModule.open()/EncyclopediaModule.openDetailById())
// だけを介してやり取りする。この関数だけがその橋渡しを行う。
//
// 画面遷移の管理(PR #39レビュー対応): 🌍/📖ボタンで地図⇔図鑑詳細を
// 行き来するたびに、現在表示している画面を「次に戻ってきたら再表示する
// もの」として1件だけpushし、戻るボタンが押されるたびに1件popして
// 再表示する小さなスタック(mapEncyclopediaNavStack)で管理する。
// 以前は「戻り先」を単一の変数(backLabel/onBack)に無条件上書きしていたため、
// 地図→図鑑→地図→図鑑…と行き来するうちに、2つの画面同士が互いを
// 指し合ったまま、それより前にいた画面(トップや元の詳細画面)へ
// 戻る手段を失うことがあった。スタック化することで、戻るボタンを
// 押した回数だけ、実際に辿ってきた経路を逆順に戻れるようになり、
// 必ずどこかでスタックが空になってトップ(または図鑑一覧)へ natural に
// 戻り着く。往復(push→pop)のたびに正味の増減は無いため、同じ操作を
// 何度繰り返しても履歴が際限なく増え続けることはない。万一を考慮し、
// 想定を超えて深くなった場合のためだけに上限も設けておく
let mapEncyclopediaNavStack = [];
const MAP_ENCYCLOPEDIA_NAV_MAX_DEPTH = 8;

function pushMapEncyclopediaNav(entry) {
  mapEncyclopediaNavStack.push(entry);
  // 通常の利用では到達しない安全策(極端に深くpushし続けた場合のみ、
  // 一番古いものから捨てて際限のない増加を防ぐ)
  if (mapEncyclopediaNavStack.length > MAP_ENCYCLOPEDIA_NAV_MAX_DEPTH) {
    mapEncyclopediaNavStack.shift();
  }
}

// 今まさに表示しようとしている地図画面の戻るボタンの表記・動作を、
// スタックの最上位(=この後ろにある画面)に応じて決める
function mapOpenOptionsFromStack(selectId) {
  const top = mapEncyclopediaNavStack[mapEncyclopediaNavStack.length - 1];
  if (top && top.screen === "encyclopedia-detail") {
    return {
      selectId,
      backLabel: "← 図鑑に戻る",
      onBack: () => {
        mapEncyclopediaNavStack.pop();
        const opts = encyclopediaBackOptionsFromStack();
        // listIds(詳細画面を開いた時点のdetailListIdsのスナップショット)が
        // あれば、それをそのまま使って再表示する。復習リストから開いた
        // 詳細画面は復習対象だけのlistIdsを持つため、通常の図鑑一覧の
        // 範囲(openDetailByIdが内部で再計算する範囲)とは混ざらない。
        // 通常の図鑑から開いた場合もlistIdsは常に渡るが、内容は
        // openDetailByIdの再計算結果と同じになるため挙動は変わらない
        if (top.listIds && top.listIds.length) {
          // 世界図鑑トロフィー(No.156・157「復習」)用: 復習画面から地図を
          // 経由してこの詳細画面に戻ってきた場合も、積んでおいたisReviewを
          // そのまま引き継いでreviewSessionとして渡す。これにより「復習→
          // 地図→元の国に戻る」は復習記録のまま、「復習→地図→別の国を開く」
          // (この分岐を通らずopenDetailByIdの方を通る)は復習扱いしない
          EncyclopediaModule.openDetailWithList(top.id, top.listIds, Object.assign({}, opts, { reviewSession: !!top.isReview }));
        } else {
          EncyclopediaModule.openDetailById(top.id, opts);
        }
      },
    };
  }
  return { selectId, backLabel: "← トップへ戻る", onBack: () => showScreen("screen-top") };
}

// 今まさに表示しようとしている図鑑詳細画面の戻るボタンの表記・動作を、
// スタックの最上位(=この後ろにある画面)に応じて決める
function encyclopediaBackOptionsFromStack() {
  const top = mapEncyclopediaNavStack[mapEncyclopediaNavStack.length - 1];
  if (top && top.screen === "map") {
    return {
      backLabel: "← 地図に戻る",
      onBack: () => {
        mapEncyclopediaNavStack.pop();
        showScreen("screen-map");
        MapModule.open(mapOpenOptionsFromStack());
      },
    };
  }
  // 第3段階A案: クイズ結果画面の復習リストから詳細画面を開いた場合、
  // 地図を経由して戻ってきても復習リストへ正しく戻れるようにする
  if (top && top.screen === "review-list") {
    return {
      backLabel: "← 復習リストに戻る",
      onBack: () => {
        mapEncyclopediaNavStack.pop();
        ReviewModule.showList();
      },
    };
  }
  // 第5段階後半: 「世界の国どこかな？」コレクションから獲得済みの国・地域を
  // 開いた場合、地図を経由して戻ってきてもコレクションへ正しく戻れるようにする
  if (top && top.screen === "findcountry-collection") {
    return {
      backLabel: "← コレクションに戻る",
      onBack: () => {
        mapEncyclopediaNavStack.pop();
        FindCountryModule.showCollectionScreen();
      },
    };
  }
  return { backLabel: "← 図鑑一覧に戻る", onBack: null };
}

function initMapEncyclopediaLink() {
  // 図鑑の詳細画面「🌍 地図で場所を見る」→ 地図でその国・地域を選択表示する
  document.addEventListener("encyclopediamodule:view-on-map", (e) => {
    const id = e.detail && e.detail.id;
    if (!id) return;
    // 今表示している図鑑詳細画面(id)と、その前へ/次へ移動範囲
    // (listIds。通常の図鑑一覧の範囲、または復習リストの範囲)を、
    // 地図から戻ってきたときの再表示対象としてスタックに積む
    pushMapEncyclopediaNav({
      screen: "encyclopedia-detail",
      id,
      listIds: (e.detail && e.detail.listIds) || null,
      // 世界図鑑トロフィー(No.156・157「復習」)用: 復習画面から開いていた
      // 詳細画面かどうかを、地図との往復をまたいでここに保持しておく
      isReview: !!(e.detail && e.detail.isReview),
    });
    showScreen("screen-map");
    MapModule.open(mapOpenOptionsFromStack(id));
    // 共通トロフィー(四つの扉): 世界図鑑の詳細画面からの地図連携でも、
    // ホーム画面の「世界地図」カードから開いた場合と同じく、地図画面を
    // 実際に表示した時点で「世界地図を使用する」条件を満たす
    recordCommonMapUsedAndEvaluate();
  });

  // 世界図鑑トロフィー(No.154・155「地図連携」)用: 図鑑の詳細画面から
  // 「🌍 地図で場所を見る」を実際に使って地図上でその国が選択表示された
  // 瞬間だけ発火する(js/map.jsのselectCountryByIdInternal参照。検索・
  // ランダム・タップ・クイズでの選択からは発火しない)。idがMAP_ONLY_REGIONS
  // (地図専用地域)の場合はStorage側で記録自体が行われずchangedがfalseの
  // ままになるため、ここでカテゴリー判定をする必要はない
  document.addEventListener("mapmodule:encyclopedia-link-selected", (e) => {
    const id = e.detail && e.detail.id;
    if (!id || typeof Storage === "undefined") return;
    // 販売・課金対応 第2段階A: 完全版未購入(ネイティブ版)で無料対象外の
    // 国・地域の場合は、地図への移動自体(上のencyclopediamodule:view-on-map
    // リスナーおよび世界地図共通トロフィー)は妨げないが、「その図鑑を
    // 実際に閲覧した」扱いとなる本記録・図鑑トロフィー判定だけは行わない
    if (
      typeof EntitlementModule !== "undefined" &&
      !EntitlementModule.hasFullVersion() &&
      !EntitlementModule.isEncyclopediaCountryFreeAllowed(id)
    ) {
      return;
    }
    let changed = false;
    try {
      changed = Storage.recordEncyclopediaMapChecked(id);
    } catch (err) {
      console.warn("世界図鑑の地図連携記録に失敗しました", err);
    }
    if (!changed) return;
    try {
      if (typeof TrophyModule === "undefined" || typeof TrophyModule.evaluateEncyclopediaVisit !== "function") return;
      const result = TrophyModule.evaluateEncyclopediaVisit();
      if (result && Array.isArray(result.awardedIds) && result.awardedIds.length) {
        notifyNonQuizTrophyAward(result.awardedIds);
      }
    } catch (err) {
      console.warn("世界図鑑トロフィーの判定に失敗しました", err);
    }
  });

  // 世界図鑑(js/encyclopedia.js)の詳細ページを開いた瞬間・復習画面から
  // 開いた瞬間に、図鑑トロフィーが新規に成立した場合はここで通知する
  // (js/encyclopedia.js側はstate.lastResult等のクイズ専用の状態を一切
  // 前提にできないため、このイベント経由で通知だけをapp.js側に依頼する)
  document.addEventListener("trophymodule:non-quiz-award", (e) => {
    const ids = e.detail && e.detail.ids;
    if (Array.isArray(ids) && ids.length) notifyNonQuizTrophyAward(ids);
  });

  // 地図の情報カード「📖 世界図鑑で見る」→ 図鑑の詳細画面をそのidで開く
  document.addEventListener("mapmodule:view-in-encyclopedia", (e) => {
    const id = e.detail && e.detail.id;
    if (!id) return;
    // 今表示している地図画面を、図鑑から戻ってきたときの再表示対象として
    // スタックに積む(地図自体は選択中の国・視点を保持したまま表示する
    // だけなので、idは不要)。地図上で直接選んだ国は復習対象かどうかに
    // 関わらず常に通常の図鑑の範囲(openDetailById)で開く
    pushMapEncyclopediaNav({ screen: "map" });
    MapModule.close();
    EncyclopediaModule.openDetailById(id, encyclopediaBackOptionsFromStack());
  });
}

// ==========================================================
// 初期化
// ==========================================================
function initApp() {
  // 販売前総合点検 第7段階(UI-01): 全モーダル共通のフォーカス保護。
  // プロフィール作成前の強制画面でも既存の.modal要素自体はDOMに存在する
  // ため、プロフィール有無の分岐より前に必ず呼ぶ
  initModalA11y();
  initTrophyImageFallback();
  initTopScreen();
  renderSelectScreen();
  initFlagRetry();
  initQuizExit();
  initResultScreen();
  initTitleAwardScreen();
  initTrophyAwardScreen();
  initLegendAwardScreen();
  initPuzzleTrophyAwardScreen();
  initSevenWondersCinematicScreens();
  initTrophyListScreen();
  initMemorialScreen();
  initMapEncyclopediaLink();
  FindCountryModule.initEvents();
  PuzzleModule.initEvents();

  // トップ画面(および、その先のすべての画面)へ進む処理。プロフィール機能
  // (第1段階)導入により、この時点で必ずアクティブなプロフィールが1件
  // 存在することが保証されてから呼ぶ(下のガード参照)。世界7不思議・
  // 共通トロフィーの起動時評価はいずれもStorage/TrophyModuleへの書き込みを
  // 伴うため、プロフィール未確定のまま実行しない
  function proceedPastProfileGate() {
    if (typeof ProfileModule !== "undefined") ProfileModule.renderHomeProfileButton();
    // 世界7不思議: 本更新より前からすでに通常謎解き126問を全問獲得済みだった
    // 利用者を、次回起動時に静かに解放する。新規に解放された場合のみ、
    // トップ画面の代わりに解放演出を初期表示する(「続ける」でトップ画面へ)
    if (runSevenWondersStartupCatchUp()) {
      showSevenWondersUnlockScreen(() => showScreen("screen-top"));
    } else {
      showScreen("screen-top");
    }
    // 共通トロフィー31種類: 本更新より前からすでに条件を満たしていた利用者
    // (累計獲得数・各モード完全制覇・四天王・世界一周の旅・最終到達3種)を、
    // 次回起動時に静かに評価・付与する。画面がまだ何も表示されていない
    // 状態から直接演出を出すとレイアウトが崩れるため、screen-top(または
    // 世界7不思議の解放演出)の表示が確定した直後に呼ぶ
    try {
      if (typeof TrophyModule !== "undefined" && typeof TrophyModule.evaluateCommonTrophiesCatchUp === "function") {
        const commonCatchUpResult = TrophyModule.evaluateCommonTrophiesCatchUp();
        if (commonCatchUpResult && Array.isArray(commonCatchUpResult) && commonCatchUpResult.length) {
          notifyNonQuizTrophyAward(commonCatchUpResult);
        }
      }
    } catch (e) {
      console.warn("共通トロフィーの起動時評価に失敗しました", e);
    }
    // プロフィール選択画面を一度も開いていなくても、プロフィール登録簿上の
    // トロフィー獲得数キャッシュが起動のたびに必ず最新化されるようにする。
    // (作成直後・切り替え直後・移行直後は、保存キー接頭辞がスクリプト
    // 読み込み時に確定する関係で、再読み込み前の集計値が不正確なままに
    // なり得るため、再読み込み後のこのタイミングで必ず補正する)
    if (typeof ProfileModule !== "undefined" && typeof ProfileModule.refreshActiveProfileTrophyCache === "function") {
      ProfileModule.refreshActiveProfileTrophyCache();
    }
  }

  // プロフィール機能(第1段階): プロフィールが1件も存在しない場合
  // (真の初回起動、または本更新より前からのユーザーの初回起動)は、
  // プロフィール作成画面を強制表示し、作成完了までゲームへ進めない。
  // ProfileModule.createProfile()が、初回作成時に限り既存(移行前)の
  // 保存データを新しいプロフィールへ安全に移行する
  if (typeof ProfileModule !== "undefined" && !ProfileModule.hasAnyProfile()) {
    // 作成が成功すると必ずページが再読み込みされ、このinitApp()が最初から
    // 再実行される(その時点ではhasAnyProfile()===trueになっているため、
    // 下のproceedPastProfileGate()へ自然に進む)。そのためここでは
    // 完了後のコールバックを渡さず、画面を表示するだけでよい
    ProfileModule.showForcedCreateScreen();
  } else {
    proceedPastProfileGate();
  }
}

document.addEventListener("DOMContentLoaded", initApp);
