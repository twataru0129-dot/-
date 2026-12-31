// ==========================================================
// 謎への挑戦: 国旗選択画面
// (第1段階の画面操作 + 第2段階の正解判定連携 + 第3段階のトロフィー連携)
//
// 今後実装予定の「世界図鑑×謎解きトロフィー」(企画段階では32問としているが、
// これは現時点の目安であり、将来40問・50問・100問以上に増える可能性がある)
// で共通利用する、国旗選択専用のUI。
//
// このファイルが担うのは「国旗を選ぶ・選択を管理する・回答を送信し、正解
// 時にトロフィー獲得処理を呼ぶ」ところまでで、以下はこのファイルの責務に
// 含めない(別のファイルに分離)。
//   - 問題データそのもの(問題文・正解条件・解説文): js/puzzle-questions.js
//   - 正解判定処理(順番指定/順不同): js/puzzle-judge.js
//   - トロフィーの獲得条件・定義・保存・一覧表示: js/trophy.js
//   - トロフィー獲得演出画面の表示: js/app.js(showPuzzleTrophyAward())
// awardTrophyIfNew()は、TrophyModule.evaluatePuzzleAnswer()という1箇所の
// 呼び出しに判定・保存を完全に委譲し、新規獲得があった場合だけjs/app.jsの
// 演出表示関数を呼ぶだけの薄い接続点にしている。
//
// 問題数が何問に増えても、この画面自体は一切修正が不要であるように設計する。
//   - 問題はopen({questionId, questionText})のように「id」で受け取り、
//     判定もjs/puzzle-judge.jsのjudge(questionId, 選択id配列)に、挑戦中の
//     questionIdをそのまま渡すだけ。32問(以上)固定の配列やswitch文を
//     このファイルの中に持たない。
//   - 選択結果は国・地域の安定したid(js/countries.jsのCOUNTRIES[].id)の
//     配列として保持する。同じidが複数回含まれてよい(「10種類」ではなく
//     「10回」選べる仕様のため)。
//   - 国旗一覧はjs/countries.js(COUNTRIES、198件)とjs/map-regions.js
//     (MAP_ONLY_REGIONS、18件、世界図鑑専用の地域)を合わせた計216件
//     (PUZZLE_FLAG_POOL)をそのまま参照するだけで、別データを複製しない
//     (謎解きトロフィー118問追加分、グリーンランド等を正解とする問題に
//     対応するための拡張。既存の国旗・首都クイズの出題対象(COUNTRIES、
//     198件のみ)には一切手を加えない)。読み仮名データ
//     (js/encyclopedia-data.js、COUNTRIES+MAP_ONLY_REGIONSの216件分が
//     既存)にも手を加えない。
// ==========================================================

const PuzzleModule = (() => {
  // ============ 開発用・一時的な設定(本番非公開) ============
  // この画面はまだ正式な入口(各謎解きトロフィーの詳細画面の「この謎に挑む」
  // ボタン)を持たない。開発確認用の仮ボタン(#btn-dev-puzzle-entry)は、
  // 一般利用者には常に非表示にしつつ、開発・動作確認のときだけ安全に
  // 表示できるよう、この定数ではなくURLのクエリパラメータで制御する
  // (isPuzzleDevEntryRequested()参照)。
  // 正式な入口を実装したら、この定数・isPuzzleDevEntryRequested()・
  // ボタンのHTML(index.html内の該当コメント参照)をまとめて削除してよい。
  const PUZZLE_DEV_ENTRY_ENABLED = false;

  // 通常のURL(クエリパラメータなし)でアクセスした一般利用者には、
  // 開発用ボタンを絶対に表示しない。開発・動作確認時だけ、URLの末尾に
  // "?puzzleDev=1" を付けてアクセスすることで、そのページ表示に限り
  // 開発用ボタンを表示できる(コードの変更・再公開は不要)。
  function isPuzzleDevEntryRequested() {
    try {
      return new URLSearchParams(window.location.search).get("puzzleDev") === "1";
    } catch (e) {
      return false;
    }
  }

  // 1問あたりの国旗選択数の上限。将来15回・20回等に変更する場合は
  // この定数だけを変更すればよい
  const MAX_SELECTIONS = 10;

  // 問題IDが指定されなかったときに表示するダミーの問題文(open()を
  // questionId省略で呼んだ場合の保険。現在の開発確認用の仮入口は、
  // 必ずPUZZLE_QUESTIONSの中から問題を選んでから開くため、通常は
  // 使われない)
  const DEFAULT_QUESTION_TEXT =
    "(これはテスト用の仮の問題文です) むかしむかし、世界のどこかに伝わる言い伝えによると、" +
    "ある4つの国の国旗には、決して忘れてはならない秘密の順番が隠されているという。" +
    "地図を頼りに、その国旗を選んだ順番どおりに並べ、謎を解き明かせ。";

  // 地域フィルターのタブ。js/countries.js(COUNTRIES)のregion値をそのまま
  // キーに使う(独自の分類を新たに作らない)。表示ラベルだけ、タブ1つ分の
  // 横幅に収まるよう短い表記にしている(「北米」「南米」は仕様の指定表記)
  const REGION_TABS = [
    { region: "all", label: "すべて" },
    { region: "asia", label: "アジア" },
    { region: "europe", label: "ヨーロッパ" },
    { region: "africa", label: "アフリカ" },
    { region: "namerica", label: "北米" },
    { region: "samerica", label: "南米" },
    { region: "oceania", label: "オセアニア" },
  ];

  // ---------- 状態(すべてこの画面を開いている間だけの一時的なもの。
  // 永続保存は行わない。問題と連動する正解判定・トロフィー獲得が
  // 実装されるまで、保存すべき対象がそもそも存在しないため) ----------
  let currentQuestionId = null;
  let currentQuestionText = DEFAULT_QUESTION_TEXT;
  let selectedIds = []; // 選択順そのまま。同じidが複数回入ってよい
  let searchQuery = "";
  let regionFilter = "all";
  let initialized = false;

  function $(id) { return document.getElementById(id); }

  // ---------- 検索の表記ゆれ吸収(js/encyclopedia.jsと同じ考え方を
  // この画面専用に複製したもの。モジュール間の依存を増やさないため) ----------
  function toHiragana(str) {
    return str.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
  }
  function normalizeForSearch(str) {
    return toHiragana(String(str).normalize("NFKC")).toLowerCase();
  }

  const collator = new Intl.Collator("ja");
  function getYomigana(id) {
    return (typeof ENCYCLOPEDIA_YOMIGANA !== "undefined" && ENCYCLOPEDIA_YOMIGANA[id]) || "";
  }

  const haystackCache = new Map();
  function haystackFor(country) {
    if (haystackCache.has(country.id)) return haystackCache.get(country.id);
    const parts = [country.name, country.englishName, getYomigana(country.id)];
    if (country.aliases) parts.push(...country.aliases);
    const haystack = normalizeForSearch(parts.filter(Boolean).join(" "));
    haystackCache.set(country.id, haystack);
    return haystack;
  }

  // 謎解きトロフィー118問追加分: 正解にMAP_ONLY_REGIONS(地図専用18地域、
  // グリーンランド・ニューカレドニア・西サハラ・ニウエ等)を含む問題が
  // あるため、この画面の選択対象をCOUNTRIES(198件)単独から、世界図鑑と
  // 同じCOUNTRIES+MAP_ONLY_REGIONS(計216件)に拡張する。対象を拡張する
  // のはこの謎解き専用画面だけで、国旗クイズ・首都クイズ(どちらも
  // COUNTRIES単独)には一切手を加えない
  const PUZZLE_FLAG_POOL = COUNTRIES.concat(typeof MAP_ONLY_REGIONS !== "undefined" ? MAP_ONLY_REGIONS : []);

  // 216件を、現在の検索語・地域フィルターで絞り込み、既存の図鑑と同じ
  // 読み仮名基準の五十音順(Intl.Collator("ja"))で並べて返す
  function computeList() {
    const normalizedQuery = searchQuery ? normalizeForSearch(searchQuery) : "";
    return PUZZLE_FLAG_POOL.filter(
      (c) =>
        (regionFilter === "all" || c.region === regionFilter) &&
        (!normalizedQuery || haystackFor(c).includes(normalizedQuery))
    ).sort((a, b) => collator.compare(getYomigana(a.id), getYomigana(b.id)));
  }

  // ---------- 問題文表示エリア ----------
  function renderQuestionText() {
    const textEl = $("puzzle-question-text");
    const toggleEl = $("puzzle-question-toggle");
    if (!textEl || !toggleEl) return;
    textEl.textContent = currentQuestionText;
    textEl.classList.remove("expanded");
    toggleEl.textContent = "続きを読む";
    // 折りたたみが必要なほど長い文章かどうかは、実際にクランプされて
    // scrollHeightがclientHeightを超えているかで判定する(文字数の
    // 固定しきい値に頼らない)
    requestAnimationFrame(() => {
      const needsToggle = textEl.scrollHeight - textEl.clientHeight > 2;
      toggleEl.classList.toggle("hidden", !needsToggle);
    });
  }
  function toggleQuestionText() {
    const textEl = $("puzzle-question-text");
    const toggleEl = $("puzzle-question-toggle");
    const expanded = textEl.classList.toggle("expanded");
    toggleEl.textContent = expanded ? "閉じる" : "続きを読む";
  }

  // ---------- 地域フィルタータブ ----------
  function renderRegionTabs() {
    const wrap = $("puzzle-region-tabs");
    if (!wrap) return;
    wrap.innerHTML = "";
    REGION_TABS.forEach((tab) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "puzzle-region-tab" + (tab.region === regionFilter ? " active" : "");
      btn.textContent = tab.label;
      btn.dataset.region = tab.region;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(tab.region === regionFilter));
      btn.addEventListener("click", () => {
        if (regionFilter === tab.region) return;
        regionFilter = tab.region;
        renderRegionTabs();
        renderGrid();
      });
      wrap.appendChild(btn);
    });
  }

  // ---------- 国旗一覧(スクロールするのはこのグリッドだけ) ----------
  function buildFlagCard(country) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "puzzle-flag-card";
    card.dataset.id = country.id;
    card.setAttribute("aria-label", `${country.name}を選ぶ`);
    // MAP_ONLY_REGIONSの一部(南極大陸・北キプロス・ソマリランド・シアチェン
    // 氷河)は国旗ではなくアイコン画像のため、既存の世界図鑑(js/encyclopedia.js)
    // と同じくisFlagImage===falseの場合だけalt文言を変える
    const alt = country.isFlagImage === false ? `${country.name}のアイコン` : `${country.name}の国旗`;
    card.innerHTML = `
      <img class="puzzle-flag-img" src="${country.flag}" alt="${alt}" loading="lazy">
      <span class="puzzle-flag-name">${country.name}</span>
    `;
    // 選択済みでも無効化しない(同じ国旗を何度でも選べる仕様のため)
    card.addEventListener("click", () => addSelection(country.id));
    return card;
  }

  function renderGrid() {
    const grid = $("puzzle-grid");
    const empty = $("puzzle-empty");
    const countEl = $("puzzle-result-count");
    if (!grid) return;
    const list = computeList();
    grid.innerHTML = "";
    const frag = document.createDocumentFragment();
    list.forEach((c) => frag.appendChild(buildFlagCard(c)));
    grid.appendChild(frag);
    if (empty) empty.classList.toggle("hidden", list.length > 0);
    if (countEl) countEl.textContent = `${list.length}件`;
  }

  // ---------- 選択済み国旗(画面下部に固定) ----------
  function addSelection(id) {
    if (selectedIds.length >= MAX_SELECTIONS) return;
    selectedIds.push(id);
    renderAnswerBar();
  }
  function removeSelectionAt(index) {
    if (index < 0 || index >= selectedIds.length) return;
    selectedIds.splice(index, 1);
    renderAnswerBar();
  }
  function clearSelections() {
    if (!selectedIds.length) return;
    selectedIds = [];
    renderAnswerBar();
  }

  function countryById(id) {
    return PUZZLE_FLAG_POOL.find((c) => c.id === id);
  }

  function renderAnswerBar() {
    const listEl = $("puzzle-answer-list");
    const countEl = $("puzzle-answer-count");
    const submitBtn = $("puzzle-answer-submit");
    const clearBtn = $("puzzle-answer-clear");
    if (!listEl || !countEl || !submitBtn) return;

    countEl.textContent = `${selectedIds.length} / ${MAX_SELECTIONS}`;

    listEl.innerHTML = "";
    if (!selectedIds.length) {
      const hint = document.createElement("p");
      hint.className = "puzzle-answer-empty-hint";
      hint.textContent = "国旗をタップして選んでください";
      listEl.appendChild(hint);
    } else {
      const frag = document.createDocumentFragment();
      selectedIds.forEach((id, index) => {
        const country = countryById(id);
        if (!country) return; // 万一idが見つからない場合は描画をスキップする(データ不整合時の保険)
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "puzzle-answer-chip";
        chip.setAttribute("aria-label", `${index + 1}番目に選んだ${country.name}を削除`);
        // PUZZLE-03: buildFlagCard()と同じくisFlagImage===falseの場合だけ
        // alt文言を変える(南極大陸・北キプロス・ソマリランド・シアチェン
        // 氷河の4件は国旗画像ではないため、選択チップ側だけ「国旗」の
        // まま取り残されないようにする)
        const chipAlt = country.isFlagImage === false ? `${country.name}のアイコン` : `${country.name}の国旗`;
        chip.innerHTML = `
          <span class="puzzle-answer-chip-num">${index + 1}</span>
          <img class="puzzle-answer-chip-flag" src="${country.flag}" alt="${chipAlt}">
        `;
        chip.addEventListener("click", () => removeSelectionAt(index));
        frag.appendChild(chip);
      });
      listEl.appendChild(frag);
    }

    if (clearBtn) clearBtn.disabled = selectedIds.length === 0;
    submitBtn.disabled = selectedIds.length === 0;

    // 選択内容が変わったら、直前の回答メッセージ(テスト表示)は消す
    hideAnswerMessage();
  }

  // ---------- 回答確定 ----------
  // 判定そのもの(js/puzzle-judge.js)には依存を持たず、ここでは
  // 「挑戦中の問題ID(currentQuestionId)と選択中の回答をまとめて判定
  // モジュールに渡し、結果に応じた表示を行う」ことだけを行う。
  // currentQuestionIdだけを渡すことで、他の問題の正解条件と混ざることは
  // 構造上発生しない(js/puzzle-judge.jsが挑戦中の問題だけを見て判定する)。
  function judgeAnswer(questionId, answerIds) {
    if (typeof PuzzleJudgeModule === "undefined") {
      // 判定モジュールが読み込まれていない場合の保険(通常は発生しない)
      return { correct: false };
    }
    return PuzzleJudgeModule.judge(questionId, answerIds);
  }

  // 世界7不思議: 挑戦中の問題がSEVEN_WONDERS_QUESTIONS(js/seven-wonders-
  // questions.js)側のものかどうか。この画面(国旗選択UI・判定の呼び出し
  // 経路)自体は通常謎解きと完全に共有するが、正解時のトロフィー獲得先
  // (evaluatePuzzleAnswer/evaluateSevenWonderAnswer)と、不正解時の確認
  // ダイアログ・7日間ロックの有無だけが分岐する
  function isSevenWonderQuestion(questionId) {
    return typeof SEVEN_WONDERS_QUESTIONS_BY_ID !== "undefined" && !!SEVEN_WONDERS_QUESTIONS_BY_ID[questionId];
  }

  // 販売・課金対応 第2段階A: 謎解きの無料範囲(既存配列先頭10問、確定仕様)。
  // trophyNumber 256,257,258,263,264,265,266,267,268,269。js/puzzle-questions.js
  // のidの文字列パターンは不規則(puzzle-01,02,04,002,004,006,007,008,009,010)
  // なため、必ずPUZZLE_QUESTIONS_BY_ID経由でtrophyNumberを引いて判定する
  const FREE_PUZZLE_TROPHY_NUMBERS = [256, 257, 258, 263, 264, 265, 266, 267, 268, 269];
  function isPuzzleQuestionFreeAllowed(questionId) {
    const def = (typeof PUZZLE_QUESTIONS_BY_ID !== "undefined") ? PUZZLE_QUESTIONS_BY_ID[questionId] : null;
    return !!(def && FREE_PUZZLE_TROPHY_NUMBERS.indexOf(def.trophyNumber) !== -1);
  }

  // 正解時のトロフィー獲得処理(第3段階)。js/trophy.jsのevaluatePuzzleAnswer()
  // に、挑戦中のquestionIdだけを渡す(他の問題のトロフィーが誤って獲得
  // されることは構造上発生しない)。新規に獲得したトロフィーがあった場合
  // (初回正解時だけ)に限り、js/app.jsの専用演出画面を呼ぶ。2回目以降の
  // 正解(既に獲得済み)はawardedIdsが常に空になるため、演出は再実行されない。
  // 世界7不思議: 通常謎解きの最後の1問に正解した場合、同じawardedIds配列に
  // ミステリーハンター(#393)のidも入ることがある(js/trophy.jsの
  // evaluatePuzzleAnswer()参照)。その場合は、まずこの問題自身の獲得演出を
  // 表示し、閉じた後に世界7不思議の解放演出へ続ける(showPuzzleTrophyAward()
  // のオプションで伝える)
  function awardTrophyIfNew(questionId) {
    if (typeof TrophyModule === "undefined" || typeof TrophyModule.evaluatePuzzleAnswer !== "function") return;
    // 販売・課金対応 第2段階A 独立点検対応: この関数はcurrentQuestionId(正規の
    // open()経由でのみ設定される)を前提に呼ばれているが、仮にこの関数自体が
    // open()の権限チェックを経ずに(直接)呼び出された場合でも、無料対象外の
    // 問題であれば完全版所持を付与直前にもう一度確認する。js/trophy.js側は
    // 意図的にEntitlementModuleに依存させない設計のため、ここ(呼び出し元)で
    // 確認する。なお、これはこの関数自身の呼び出し経路を保護するものであり、
    // TrophyModule.evaluatePuzzleAnswer()を本関数を経由せず直接呼び出す
    // (devtools等からの任意のJS実行)経路までは保護できない
    if (!isPuzzleQuestionFreeAllowed(questionId) && !EntitlementModule.hasFullVersion()) return;
    const result = TrophyModule.evaluatePuzzleAnswer({ questionId, correct: true });
    const ids = (result && result.awardedIds) || [];
    const mysteryHunterId = typeof TrophyModule.MYSTERY_HUNTER_NUMBER === "number"
      ? `trophy_${TrophyModule.MYSTERY_HUNTER_NUMBER}` : null;
    const unlockedSevenWondersAfter = !!mysteryHunterId && ids.includes(mysteryHunterId);
    const awardedId = ids.find((id) => id !== mysteryHunterId);
    // 販売前総合品質点検 第4段階(TR-03)修正: この画面の専用演出は常に
    // 最大1件(+ミステリーハンター解放演出)しか表示できない前提だが、
    // 共通トロフィーの連鎖解放等により、同じ瞬間にawardedId・
    // mysteryHunterId以外のidがさらに含まれることがある(両方とも
    // 既にawardIfNew()で保存済み)。これらを黙って捨てず、既存の通知保留
    // キュー(TrophyModule.queuePendingTrophyNotification、結果画面を
    // 経由しない経路向けに既にある仕組み)に積んで、取りこぼしなく
    // 後で(トップ画面到達時に)通知する
    const remainingIds = ids.filter((id) => id !== awardedId && id !== mysteryHunterId);
    if (remainingIds.length && typeof TrophyModule.queuePendingTrophyNotification === "function") {
      TrophyModule.queuePendingTrophyNotification(remainingIds);
    }
    if (!awardedId) return;
    const def = TrophyModule.getDefinition(awardedId);
    if (def && typeof showPuzzleTrophyAward === "function") {
      showPuzzleTrophyAward(def, { unlockedSevenWondersAfter });
    }
  }

  // 世界7不思議: 正解時のトロフィー獲得処理。evaluateSevenWonderAnswer()の
  // 戻り値には、この問題自身のトロフィーidと(7問目を解いた場合のみ)
  // 全知全能の神(#394)のidが同時に入ることがある。awardTrophyIfNew()と同じ
  // 「初回正解時だけ演出を出す」設計を、世界7不思議専用に分けて実装する
  // (通常謎解きの判定経路(evaluatePuzzleAnswer)に一切混ざらないようにする)
  function awardSevenWonderTrophyIfNew(questionId) {
    if (typeof TrophyModule === "undefined" || typeof TrophyModule.evaluateSevenWonderAnswer !== "function") return;
    // 販売・課金対応 第2段階A 独立点検対応: awardTrophyIfNew()と同じ理由で、
    // 世界7不思議(常に完全版限定、無料対象なし)は付与直前にも完全版所持を
    // 再確認する。TrophyModule.evaluateSevenWonderAnswer()を本関数を経由
    // せず直接呼び出す経路までは保護できない(js/puzzle.js側の限界)
    if (!EntitlementModule.hasFullVersion()) return;
    const result = TrophyModule.evaluateSevenWonderAnswer({ questionId, correct: true });
    const ids = (result && result.awardedIds) || [];
    const omniscientId = typeof TrophyModule.OMNISCIENT_GOD_NUMBER === "number"
      ? `trophy_${TrophyModule.OMNISCIENT_GOD_NUMBER}` : null;
    const omniscientAfter = !!omniscientId && ids.includes(omniscientId);
    const awardedId = ids.find((id) => id !== omniscientId);
    // 販売前総合品質点検 第4段階(TR-03)修正: awardTrophyIfNew()と同じ理由で、
    // 共通トロフィーの連鎖解放(#422「全知の探究者」→#425「世界の真理」等)で
    // 同時に発生したその他のidを取りこぼさず通知保留キューに積む
    const remainingIds = ids.filter((id) => id !== awardedId && id !== omniscientId);
    if (remainingIds.length && typeof TrophyModule.queuePendingTrophyNotification === "function") {
      TrophyModule.queuePendingTrophyNotification(remainingIds);
    }
    if (!awardedId) return;
    const def = TrophyModule.getDefinition(awardedId);
    if (def && typeof showPuzzleTrophyAward === "function") {
      showPuzzleTrophyAward(def, { isSevenWonder: true, omniscientAfter });
    }
  }

  // 世界7不思議: 不正解確定前の二重タップ防止用フラグ。確認ダイアログを
  // 表示している間(Promise待ち)に連打されても、2つ目以降の呼び出しは
  // 無視する(ダイアログ自体の確定ボタンにも別途ガードがある、二重の安全策)
  let sevenWonderConfirmPending = false;

  // 世界7不思議: 挑戦中の問題の「解放状態」を、常にStorage(js/trophy.jsの
  // getSevenWonderState())から読み直すためのヘルパー。currentQuestionIdや
  // selectedIdsのような、この画面が保持する一時的な状態を一切信用せず、
  // 判定の直前に必ずここを通すことで、
  //   - 不正解確定(7日間ロック)の直後に、同じ画面で正解の国旗へ選び
  //     直して再送信する
  //   - 確認ダイアログの確定処理中に二重タップする
  //   - ロック中にブラウザの戻る操作・再読み込み・画面の再表示をする
  // といった経路のどれを使っても、ロック中/未解放/獲得済みの問題で
  // トロフィーを取得できないようにする(UI側の見た目の無効化だけに
  // 頼らない、判定ロジック自体のガード)
  function getLiveSevenWonderState(questionId) {
    return (typeof TrophyModule !== "undefined" && typeof TrophyModule.getSevenWonderState === "function")
      ? TrophyModule.getSevenWonderState(questionId)
      : "locked";
  }

  // 世界7不思議: Storage.recordSevenWonderFailure()(ロック日時の保存)が
  // 失敗した場合の保険。保存できていない以上、Storage側はまだ
  // "available"のままになってしまうため、このセッション内だけは
  // 問題id単位でここに覚えておき、再読み込みされるまでの間は
  // 「保存できていないのにプレイを継続できてしまう」ことを防ぐ
  const sessionBlockedSevenWonderIds = new Set();

  function showSevenWonderReturnLink() {
    const btn = $("puzzle-seven-wonder-return");
    if (btn) btn.classList.remove("hidden");
  }
  function hideSevenWonderReturnLink() {
    const btn = $("puzzle-seven-wonder-return");
    if (btn) btn.classList.add("hidden");
  }

  // 世界7不思議: 判定を行わず、状態に応じた案内だけを表示する(トロフィー
  // 一覧へ安全に戻るためのリンクも併せて表示する)
  function showSevenWonderUnavailableMessage(state) {
    let message;
    if (state === "cooldown") {
      message = "しかし、何も起こらなかった……この謎は7日間、再挑戦できない。";
    } else if (state === "completed") {
      message = "この謎はすでに解き明かされている。";
    } else if (state === "save-failed") {
      message = "記録の保存に失敗したため、安全のためこの謎への挑戦を一時中断する。通信状態を確認し、トロフィー一覧から開き直してください。";
    } else {
      message = "この謎には今挑戦できない。";
    }
    showAnswerMessage(message, "wrong");
    showSevenWonderReturnLink();
  }

  function handleSubmit() {
    if (!selectedIds.length) return;
    // 【PR #81追加修正】既存のjs/app.js(モード選択ボタン)と同じく、ユーザー
    // 操作(このボタンのクリック)の中でSoundManager.unlock()を呼ぶ。
    // 「国旗/首都クイズを一度も選んでいない」経路(トロフィー一覧→この謎に
    // 挑む、で直接ここへ来た場合)でもAudioContextが未初期化のままだと、
    // 効果音ONでも謎解きトロフィー獲得時のファンファーレ(SoundManager.
    // playFanfare())が音として鳴らない。unlock()自体は毎回呼んでも安全
    // (生成済みなら何もせず、suspendedならresumeを試みるだけ)で、
    // 正解・不正解のどちらでも呼んで構わない(既存のunlock()呼び出しと
    // 同じく、効果音のON/OFF自体はSoundManager側(safePlay()の
    // enabledチェック)が判定するため、ここで二重に判定しない)
    SoundManager.unlock();
    const isWonder = isSevenWonderQuestion(currentQuestionId);
    // 世界7不思議: 判定(judgeAnswer)より前に、必ず最新の解放状態を
    // 再検証する。ロック中/未解放/獲得済みであれば、正解の国旗が選ばれて
    // いても一切判定せず、トロフィー獲得処理(awardSevenWonderTrophyIfNew)
    // には絶対に到達しない
    if (isWonder) {
      const state = getLiveSevenWonderState(currentQuestionId);
      const sessionBlocked = sessionBlockedSevenWonderIds.has(currentQuestionId);
      if (state !== "available" || sessionBlocked) {
        showSevenWonderUnavailableMessage(sessionBlocked && state === "available" ? "save-failed" : state);
        return;
      }
    }
    // 販売・課金対応 第2段階A 追加修正: 正誤判定(judgeAnswer)の直前に、必ず
    // 最新の購入権利を再確認する。open()時点では購入済みだったとしても、
    // 国旗を選んでいる間(挑戦の途中)に購入権利が失効する(例: 復元処理の
    // 失敗、ネイティブ側からの取消通知)ことがあり得るため、open()側の
    // チェックだけに頼らない。無料対象(先頭10問)以外の通常謎解き・世界7
    // 不思議(常に完全版限定)で購入権利が失われている場合は、judgeAnswer()
    // 自体を一切呼ばない(採点・正解表示・解説表示・トロフィー付与のどれも
    // 行わない)。選択内容は変更しないため、完全版の購入・復元後はそのまま
    // 送信ボタンを押し直すだけで正常に再挑戦できる
    if (isWonder) {
      if (!EntitlementModule.hasFullVersion()) {
        EntitlementModule.showLockedNotice("世界七不思議は完全版でご利用いただけます。");
        return;
      }
    } else if (!isPuzzleQuestionFreeAllowed(currentQuestionId) && !EntitlementModule.hasFullVersion()) {
      EntitlementModule.showLockedNotice("この謎解きは完全版でご利用いただけます。");
      return;
    }
    const result = judgeAnswer(currentQuestionId, selectedIds.slice());
    if (result.correct) {
      showAnswerMessage(`「${result.title}」\n${result.explanationText}`, "correct");
      if (isWonder) awardSevenWonderTrophyIfNew(currentQuestionId); else awardTrophyIfNew(currentQuestionId);
      return;
    }
    // 不正解でも選択内容は一切変更しない(保持したまま修正・再挑戦できる)
    if (!isWonder || sevenWonderConfirmPending) {
      showAnswerMessage("しかし、何も起こらなかった……", "wrong");
      return;
    }
    // 世界7不思議専用: 不正解を確定する前に、7日間ロックされる旨の確認
    // ダイアログを挟む。キャンセルした場合は選択内容・ロック状態のどちらも
    // 一切変化しない(ここでまだ何も保存していない)。確定後にのみ
    // Storage.recordSevenWonderFailure()を呼び、実際にロックする
    if (typeof showSevenWonderConfirm !== "function") {
      // 保険(通常は発生しない): ダイアログ関数が無い場合は従来表示のみ
      showAnswerMessage("しかし、何も起こらなかった……", "wrong");
      return;
    }
    sevenWonderConfirmPending = true;
    // 販売・課金対応 第2段階A 追加修正: この確認ダイアログはユーザー操作を
    // 待つ非同期処理(Promise)のため、確定時点でcurrentQuestionId(可変の
    // モジュール状態)を暗黙に信用せず、ダイアログを開く直前の対象問題IDを
    // ここで固定しておく
    const questionIdAtConfirm = currentQuestionId;
    showSevenWonderConfirm().then((confirmed) => {
      sevenWonderConfirmPending = false;
      if (!confirmed) return; // キャンセル: 何も確定しない
      // 販売・課金対応 第2段階A 追加修正: ダイアログを表示している間に購入
      // 権利が失効した場合(例: 復元処理の失敗、ネイティブ側からの取消通知)
      // に備え、7日間ロックを確定する直前にも、対象問題(questionIdAtConfirm)
      // に対する現在の購入権利をもう一度確認する。世界7不思議は確定仕様で
      // 常に完全版限定のため、ここで購入権利が失われていれば、7日間の
      // 再挑戦制限は新たに保存せず(Storage.recordSevenWonderFailure()を
      // 呼ばない)、完全版の案内だけを表示する。既に正当に保存済みの
      // トロフィー・制限記録はどちらも一切変更しない
      if (!EntitlementModule.hasFullVersion()) {
        EntitlementModule.showLockedNotice("世界七不思議は完全版でご利用いただけます。");
        return;
      }
      // 確認ダイアログを表示している間に状態が変わっている可能性
      // (別タブでの操作等)に備え、ロックを確定する直前にもう一度だけ
      // 再検証する。例えば既に獲得済みになっていた問題を誤ってロック
      // することがないようにする
      const stateBeforeLock = getLiveSevenWonderState(questionIdAtConfirm);
      if (stateBeforeLock !== "available") {
        showSevenWonderUnavailableMessage(stateBeforeLock);
        return;
      }
      const failedAtMs = Date.now();
      let saved = false;
      if (typeof Storage !== "undefined" && typeof Storage.recordSevenWonderFailure === "function") {
        saved = Storage.recordSevenWonderFailure(questionIdAtConfirm, failedAtMs);
      }
      if (!saved) {
        // ロック日時を保存できなかった場合、「7日間ロックされた」と
        // 偽って表示することも、何も起きなかったかのようにプレイを
        // 続けさせることもしない。安全側に倒し、このセッションの間は
        // この問題への回答を止める
        sessionBlockedSevenWonderIds.add(questionIdAtConfirm);
        showSevenWonderUnavailableMessage("save-failed");
        return;
      }
      // 不正解確定直後から、この問題は即座に回答無効化の対象になる
      // (getLiveSevenWonderState()がStorageの保存値を読み、次にこの
      // 画面でhandleSubmit()が呼ばれた瞬間に"cooldown"を返すため、
      // 改めてフラグを立てる必要はない)
      showSevenWonderUnavailableMessage("cooldown");
    });
  }
  function showAnswerMessage(message, variant) {
    const el = $("puzzle-answer-message");
    if (!el) return;
    el.textContent = message;
    el.classList.remove("hidden", "puzzle-answer-message--correct", "puzzle-answer-message--wrong");
    if (variant === "correct") el.classList.add("puzzle-answer-message--correct");
    if (variant === "wrong") el.classList.add("puzzle-answer-message--wrong");
  }
  function hideAnswerMessage() {
    const el = $("puzzle-answer-message");
    if (!el) return;
    el.classList.add("hidden");
    el.classList.remove("puzzle-answer-message--correct", "puzzle-answer-message--wrong");
    hideSevenWonderReturnLink();
  }

  // ---------- 検索 ----------
  function handleSearchInput(value) {
    searchQuery = value;
    $("puzzle-search-clear").classList.toggle("hidden", !value);
    renderGrid();
  }
  function clearSearch() {
    $("puzzle-search-input").value = "";
    handleSearchInput("");
    $("puzzle-search-input").focus();
  }

  // ---------- 初期化・画面を開く ----------
  function initEvents() {
    if (initialized) return;
    initialized = true;

    $("puzzle-search-input").addEventListener("input", (e) => handleSearchInput(e.target.value));
    $("puzzle-search-clear").addEventListener("click", clearSearch);
    $("puzzle-question-toggle").addEventListener("click", toggleQuestionText);
    $("puzzle-answer-clear").addEventListener("click", clearSelections);
    $("puzzle-answer-submit").addEventListener("click", handleSubmit);
    // 世界7不思議: 不正解確定(7日間ロック)・既に獲得済み等で回答できなく
    // なった際に表示する、トロフィー一覧への案内リンク
    const returnBtn = $("puzzle-seven-wonder-return");
    if (returnBtn) {
      returnBtn.addEventListener("click", () => {
        hideSevenWonderReturnLink();
        if (typeof showScreen === "function") showScreen("screen-trophy-list");
      });
    }

    // ============ 開発用・一時的な入口(本番非公開) ============
    // ボタンを押すと、PUZZLE_QUESTIONS(js/puzzle-questions.js)に登録されて
    // いる問題から1つを選べる一覧を表示する。一覧はデータから動的に
    // 生成するため、問題が何件に増えても(3問専用のif文を増やさずに)
    // そのまま対応できる
    const devEntryBtn = $("btn-dev-puzzle-entry");
    const devPicker = $("puzzle-dev-question-picker");
    if (devEntryBtn && (PUZZLE_DEV_ENTRY_ENABLED || isPuzzleDevEntryRequested())) {
      devEntryBtn.classList.remove("hidden");
      renderDevQuestionPicker(devPicker);
      devEntryBtn.addEventListener("click", () => {
        if (devPicker) devPicker.classList.toggle("hidden");
      });
    }
  }

  function renderDevQuestionPicker(container) {
    if (!container) return;
    container.innerHTML = "";
    if (typeof PUZZLE_QUESTIONS === "undefined") return;
    PUZZLE_QUESTIONS.forEach((q) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "puzzle-dev-question-btn";
      btn.dataset.questionId = q.id;
      btn.textContent = `No.${String(q.number).padStart(2, "0")} ${q.title}`;
      btn.addEventListener("click", () => {
        container.classList.add("hidden");
        // PUZZLE-02: open()がfalseを返した場合(別タブでのプロフィール
        // 切替・削除、または世界7不思議のロック中)は、古い問題文・選択
        // 状態が残ったままscreen-puzzle-flag-selectへ遷移してしまわない
        // よう、画面遷移自体を行わない
        const opened = open({ questionId: q.id, questionText: q.questionText });
        if (!opened) return;
        if (typeof showScreen === "function") showScreen("screen-puzzle-flag-select");
      });
      container.appendChild(btn);
    });
  }

  // options.questionId / options.questionText: 将来、各謎解きトロフィーの
  // 詳細画面の「この謎に挑む」ボタンから、挑戦する問題のidと問題文を渡して
  // 開く想定(今回は未連動なので、呼び出し側は省略してよい)。
  // 開くたびに選択状態・検索・地域フィルターを初期状態にリセットする
  // (1回の挑戦ごとに新しい回答をゼロから作るのが自然な挙動のため)
  //
  // 戻り値: 実際に新しい挑戦を開いた場合はtrue、何らかの理由で拒否した
  // 場合はfalse。呼び出し側(js/app.jsの各カード・詳細モーダル・開発用
  // 入口)は、この戻り値がtrueの場合に限ってshowScreen()で画面遷移すること。
  // falseの場合にshowScreen()してしまうと、拒否前の古い問題文・選択状態
  // (前回挑戦分の残骸)がscreen-puzzle-flag-select上に見えてしまう
  // (2026-12 総合品質点検第6段階 PUZZLE-02での既知の不具合)
  function open(options) {
    const opts = options || {};
    // 2026-12 総合品質点検第6段階(PUZZLE-01)修正: 別のタブでプロフィール
    // が切り替わった/削除された後のこのタブ(保存先は固定済み)で新しい
    // 挑戦を開始すると、正解時の獲得先(TrophyModuleの書き込み先=このタブに
    // 固定された保存先)と、実際に操作しているプレイヤー(別タブで切替後の
    // プロフィール)が食い違う。既存のjs/findcountry.js(startQuiz)と同じ
    // パターンで、新規の挑戦開始そのものを安全に中止する(既に開始済みの
    // 挑戦の続行・正誤判定には一切影響しない)
    if (typeof Storage !== "undefined" && typeof Storage.isActiveProfileStale === "function" && Storage.isActiveProfileStale()) {
      console.warn("謎解き: 別のタブでプロフィールが切り替わったため、新しい挑戦の開始を中止しました");
      alert(
        "別のタブでプロフィールが切り替わったか削除されたため、このタブでの操作を安全のため中止しました。\n" +
        "ページを再読み込みしてから、もう一度お試しください。"
      );
      return false;
    }
    // 世界7不思議: 直接アクセス(開発用問題選択・ブックマーク等)によって
    // ロック中/解放前/クールダウン中の問題へ入室してしまうことを防ぐ、
    // 最終防衛線。一覧カード側(js/app.js)が既にボタンを出さないように
    // しているため、通常操作ではこの分岐には入らない
    if (opts.questionId && isSevenWonderQuestion(opts.questionId)) {
      const state = (typeof TrophyModule !== "undefined" && typeof TrophyModule.getSevenWonderState === "function")
        ? TrophyModule.getSevenWonderState(opts.questionId)
        : "locked";
      if (state !== "available") return false;
      // 販売・課金対応 第2段階A: 世界七不思議は完全版限定(確定仕様)。
      // 既存の解放条件(全謎解き制覇等)は上の判定で維持したまま、
      // 完全版判定を追加する
      if (!EntitlementModule.hasFullVersion()) {
        EntitlementModule.showLockedNotice("世界七不思議は完全版でご利用いただけます。");
        return false;
      }
    } else if (opts.questionId && !isPuzzleQuestionFreeAllowed(opts.questionId) && !EntitlementModule.hasFullVersion()) {
      // 販売・課金対応 第2段階A: 無料範囲(先頭10問)以外の通常謎解きは
      // 完全版が前提(確定仕様)
      EntitlementModule.showLockedNotice("この謎解きは完全版でご利用いただけます。");
      return false;
    }
    currentQuestionId = opts.questionId || null;
    currentQuestionText = opts.questionText || DEFAULT_QUESTION_TEXT;
    selectedIds = [];
    searchQuery = "";
    regionFilter = "all";
    const searchInput = $("puzzle-search-input");
    if (searchInput) searchInput.value = "";
    const searchClear = $("puzzle-search-clear");
    if (searchClear) searchClear.classList.add("hidden");

    renderQuestionText();
    renderRegionTabs();
    renderGrid();
    renderAnswerBar();
    return true;
  }

  return { initEvents, open, MAX_SELECTIONS };
})();
