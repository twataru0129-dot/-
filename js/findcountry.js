// ==========================================================
// 第4段階「世界の国どこかな？」第4段階: 得点・ライフ・タイマー・ゲームオーバー
// (第4段階追加修正で得点計算式・回答時間計測・PRO専用ライフルールを確定)
//
// 制限時間のカウントダウン・ライフ管理・誤答/パス/時間切れの処理・
// ゲームオーバー・現在/最大連続正解数・一時停止/画面離脱/バックグラウンド
// 移行時のタイマー整合性・結果画面の拡張に加えて、以下の確定仕様を実装する。
//
// 得点計算(computeScore): 1問最高1,000点。3.00秒以内に正解で満点、
// 3.00秒を超えた分は1秒につき30点減点(下限0点)。不正解・パス・時間切れは
// 常に0点。時間ボーナス・連続正解倍率・難易度倍率は付けない。回答時間
// (elapsedSeconds)は0.01秒単位で扱い、一時停止中・地球儀の初回読み込み
// 待ち中の時間は含めない(FindCountryTimerが元々それらの時間を計測に
// 含めない設計のため、残り時間からの引き算だけで自然に満たせる)。
//
// PROはライフ1(1ミスで即ゲームオーバー)。通常コース(初級/中級/上級)は
// 難易度ごとに異なる最大ライフ(初級5/中級4/上級3)をDIFFICULTIESで一元管理する。
// それ以外のPRO専用の開始条件・特別な演出・称号は今回追加しない
// (パス不可・216件1回ずつ出題は第3段階までで実装済み)。
//
// 3D地球儀はPR #43で地図モードが使っているものをそのまま再利用する。
// 別の地球儀インスタンスを作らず、既存の#map-globe-container/#screen-map
// をクイズ画面としても使い回し、MapModuleの新APIだけを呼び出す。
// ==========================================================

const FindCountryModule = (() => {
  function $(id) { return document.getElementById(id); }

  // ---------- 難易度・コース定義 ----------
  // 難易度ごとの最大ライフ数(maxLives)もここで一元管理する。新しいゲーム
  // 開始時(startQuiz)にmaxLivesFor()で参照し、その値をquizState.livesの
  // 初期値として設定する。PROはパス不可・1ミスで即ゲームオーバーの確定仕様の
  // ためライフ1のまま変更しない
  const DIFFICULTIES = [
    { id: "beginner", label: "初級", count: 100, seconds: 30, icon: "🌱", maxLives: 5 },
    { id: "intermediate", label: "中級", count: 198, seconds: 25, icon: "⭐", maxLives: 4 },
    { id: "advanced", label: "上級", count: 212, seconds: 20, icon: "🔥", maxLives: 3 },
    { id: "pro", label: "PRO", count: 216, seconds: 15, icon: "👑", special: true, maxLives: 1 },
  ];
  const QUESTION_COUNTS = [5, 10, 20, 30];
  const PRO_DIFFICULTY_ID = "pro";
  // 販売・課金対応 第2段階A: 無料範囲は初級(beginner)の5問・10問のみ(確定仕様)
  const FREE_DIFFICULTY_ID = "beginner";
  const FREE_QUESTION_COUNTS = [5, 10];
  function isFindCountryFreeAllowed(difficultyId, questionCount) {
    return difficultyId === FREE_DIFFICULTY_ID && FREE_QUESTION_COUNTS.indexOf(questionCount) !== -1;
  }
  function maxLivesFor(difficultyId) {
    return difficultyById(difficultyId).maxLives;
  }
  // パスは、不正解確認中(再挑戦待ち)かどうかに関わらず、残りライフが2個以上の
  // ときだけ表示・実行できる。ライフ1個でパスを許すとパスだけでライフ0=
  // ゲームオーバーになり得るため、ライフ1個は「もう一度さがす」でのみ
  // 粘れるようにする(PROはライフ1固定・パス不可の既存仕様のまま)
  const MIN_LIVES_TO_PASS = 2;
  function isPassAllowed() {
    return quizState.difficultyId !== PRO_DIFFICULTY_ID && quizState.lives >= MIN_LIVES_TO_PASS;
  }
  // 残り時間の警告しきい値(秒)。難易度(15〜30秒)によらず固定の絶対値を使う。
  // 具体的な秒数の確定仕様は見当たらなかったため、既存の国旗/首都クイズの
  // 5秒カウントダウン(warn-3/warn-2/warn-1)と同じ「色・文字の両方で警告する」
  // 考え方だけを踏襲し、このモード向けの妥当な値として独自に決めている
  const TIMER_WARNING_SECONDS = 10;
  const TIMER_CRITICAL_SECONDS = 5;

  // 不正解時の再挑戦(第5段階後半2回目の確定仕様)。通常コース(初級/中級/上級)は
  // ライフが残っている限り同じ問題に再挑戦できる(PROはライフ1のため、この
  // 再挑戦には入らず従来どおり即終了する)。間違えて選んだ国・地域は赤色で
  // 強調し、「もう一度さがす」ボタンを利用者が押すまで表示を保持する
  // (自動的な時間経過での再開は行わない。手動再挑戦方式)

  function difficultyById(id) {
    return DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES[0];
  }

  // 上級(212)は、PRO(216)からこの4地域(国家としての地位が定まっていない、
  // または国ではない地域。js/map-regions.jsでrandomEligible:falseが
  // 付いている4件と同じ)を除いた件数。既存のrandomEligible自体は
  // 「ランダムな国へ」専用のフラグのため一切変更せず、ここでは出題対象の
  // 除外だけを別途このID一覧で行う
  const ADVANCED_EXCLUDED_IDS = ["antarctica", "cyn", "sol", "kas"];

  // 初級100件の確定リスト。このタスク開始前の調査時点でリポジトリ内には
  // 実データとして存在しなかったため新規に選び直すことはせず、過去の会話で
  // 利用者自身が明示的に提示し、全件が既存countries.jsのidと一致し重複・
  // 欠落も無いことを確認済みの、この100件をそのまま確定リストとして使う
  // (地域内訳: アジア28/ヨーロッパ25/アフリカ24/アメリカ19/オセアニア4)
  const BEGINNER_100_IDS = [
    "jp", "cn", "kr", "kp", "mn", "tw", "in", "pk", "bd", "np",
    "af", "ir", "iq", "sa", "tr", "il", "jo", "kz", "uz", "th",
    "vn", "kh", "mm", "my", "id", "ph", "lk", "la",
    "gb", "ie", "fr", "de", "es", "pt", "it", "ch", "at", "be",
    "nl", "dk", "no", "se", "fi", "is", "pl", "cz", "hu", "gr",
    "ua", "ro", "bg", "rs", "ru",
    "eg", "ly", "dz", "ma", "tn", "sd", "et", "ke", "tz", "so",
    "ng", "gh", "ci", "ml", "ne", "td", "cm", "cd", "ao", "na",
    "za", "mg", "mz", "zm",
    "us", "ca", "mx", "gt", "ni", "pa", "cu", "cr", "br", "ar",
    "cl", "pe", "co", "ve", "bo", "ec", "py", "uy", "do",
    "au", "nz", "pg", "fj",
  ];

  // ---------- 出題対象プールの構築 ----------
  // COUNTRIES(198件、quiz.js/encyclopedia.jsと同じ国旗/首都クイズ対象)と
  // MAP_ONLY_REGIONS(18件、地図専用地域)の合算パターンは、既存の
  // encyclopedia.js/map.jsが使っているものと同じ動的な合算にする
  // (新モード専用に198件を複製しない)
  function allMapIdCountries() {
    return COUNTRIES.concat(typeof MAP_ONLY_REGIONS !== "undefined" ? MAP_ONLY_REGIONS : []);
  }

  function buildPoolIds(difficultyId) {
    const allIds = allMapIdCountries().map((c) => c.id);
    switch (difficultyId) {
      case "beginner":
        return BEGINNER_100_IDS.slice();
      case "intermediate":
        return COUNTRIES.map((c) => c.id);
      case "advanced":
        return allIds.filter((id) => !ADVANCED_EXCLUDED_IDS.includes(id));
      case "pro":
        return allIds;
      default:
        return COUNTRIES.map((c) => c.id);
    }
  }

  function buildPoolCountries(difficultyId) {
    const byId = new Map(allMapIdCountries().map((c) => [c.id, c]));
    return buildPoolIds(difficultyId)
      .map((id) => byId.get(id))
      .filter(Boolean);
  }

  // ---------- 出題対象データの自己検証(既存のjs/app.js冒頭にある
  // console.assertベースの検証パターンを踏襲)。問題が無ければ何も出力しない ----------
  function validatePools() {
    const all = allMapIdCountries();
    const allIds = new Set(all.map((c) => c.id));
    console.assert(all.length === 216, `世界の国どこかな？: 出題対象の全件数が216件ではありません(実際: ${all.length}件)`);
    console.assert(allIds.size === all.length, "世界の国どこかな？: 全216件のIDに重複があります");

    DIFFICULTIES.forEach((d) => {
      const ids = buildPoolIds(d.id);
      console.assert(ids.length === d.count, `世界の国どこかな？: 難易度「${d.label}」の出題対象数が${d.count}件ではありません(実際: ${ids.length}件)`);
      console.assert(new Set(ids).size === ids.length, `世界の国どこかな？: 難易度「${d.label}」の出題対象にID重複があります`);
      const invalidIds = ids.filter((id) => !allIds.has(id));
      console.assert(invalidIds.length === 0, `世界の国どこかな？: 難易度「${d.label}」の出題対象に不正なIDがあります: ${invalidIds.join(", ")}`);
    });

    const advancedIds = new Set(buildPoolIds("advanced"));
    const wronglyIncluded = ADVANCED_EXCLUDED_IDS.filter((id) => advancedIds.has(id));
    console.assert(wronglyIncluded.length === 0, `世界の国どこかな？: 上級に除外対象の地域が含まれています: ${wronglyIncluded.join(", ")}`);

    const proIds = new Set(buildPoolIds("pro"));
    const missingFromPro = ADVANCED_EXCLUDED_IDS.filter((id) => !proIds.has(id));
    console.assert(missingFromPro.length === 0, `世界の国どこかな？: PROに南極大陸・北キプロス・ソマリランド・シアチェン氷河が含まれていません: ${missingFromPro.join(", ")}`);
  }
  validatePools();

  // ---------- 制限時間タイマー ----------
  // js/quiz.jsのQuestionTimerと同じ設計方針(performance.now()基準で経過時間
  // から残り時間を計算し、setIntervalの回数を数える方式は使わない。
  // pause()/resume()はstartTimeを一時停止していた分だけ後ろにずらすことで、
  // 一時停止中の経過時間を残り時間の計算に含めない)を踏襲する。
  // QuestionTimerはQuizEngine.TOTAL_SECONDS固定・thinking/countdownの
  // 2フェーズ専用で国旗/首都クイズ専用の作りのため複製・流用はせず、
  // 任意の秒数を受け取れる汎用クラスとしてこのモード専用に新規定義する
  // (js/quiz.js自体は一切変更しない)。
  class FindCountryTimer {
    constructor(totalSeconds, callbacks) {
      // callbacks: { onTick(secondsLeftFloat), onTimeout() }
      this.totalSeconds = totalSeconds;
      this.callbacks = callbacks;
      this.rafId = null;
      this.startTime = null;
      this.stopped = true;
      this.paused = false;
      this.pausedAt = null;
      this.loop = this.loop.bind(this);
    }

    start() {
      this.stop(); // 二重起動防止。既存のタイマーが残っていれば必ず先に止める
      this.stopped = false;
      this.paused = false;
      this.pausedAt = null;
      this.startTime = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }

    loop(now) {
      if (this.stopped || this.paused) return;
      const elapsed = (now - this.startTime) / 1000;
      const remaining = this.totalSeconds - elapsed;
      if (remaining <= 0) {
        this.stop();
        this.callbacks.onTimeout();
        return;
      }
      this.callbacks.onTick(remaining);
      this.rafId = requestAnimationFrame(this.loop);
    }

    // 一時停止・画面離脱・バックグラウンド移行時に呼ぶ。resume()で
    // 続きから再開できる(stop()と違い、経過時間を保持したまま止める)
    pause() {
      if (this.stopped || this.paused) return; // 連打・多重呼び出しに対する安全策
      this.paused = true;
      this.pausedAt = performance.now();
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    resume() {
      if (this.stopped || !this.paused) return;
      const pausedDuration = performance.now() - this.pausedAt;
      this.startTime += pausedDuration;
      this.paused = false;
      this.pausedAt = null;
      this.rafId = requestAnimationFrame(this.loop);
    }

    // 回答確定時・時間切れ時・問題切替時・ゲーム終了時・画面離脱時に必ず呼ぶ
    stop() {
      this.stopped = true;
      this.paused = false;
      this.pausedAt = null;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    // 一時停止中でも(freezeされた時点の値のまま)安全に読める残り秒数。
    // バックグラウンド移行時、rAFが止まっていても実際の経過時間を
    // 確認するために使う(handleVisibilityChange参照)
    remainingSeconds() {
      if (this.stopped) return 0;
      const now = this.paused ? this.pausedAt : performance.now();
      return Math.max(0, this.totalSeconds - (now - this.startTime) / 1000);
    }
  }

  // ---------- 得点計算(確定仕様) ----------
  // 1問の最高得点は1,000点。3.00秒以内に正解で1,000点、3.00秒を超えた分は
  // 1秒につき30点減点(下限0点)。不正解・パス・時間切れは0点。
  // 時間ボーナス・連続正解倍率・難易度倍率は付けない(確定仕様外のため)。
  // elapsedSecondsは呼び出し元(finalizeAnswer)がタイマーの残り時間から
  // 0.01秒単位で算出して渡す(一時停止中・地球儀読み込み待ち中の時間は
  // タイマー自体が計測しないため、ここでも含まれない)
  function round2(value) {
    return Math.round(value * 100) / 100;
  }

  function computeScore(context) {
    // context: { result, elapsedSeconds }
    if (context.result !== "correct") return 0;
    const overSeconds = Math.max(0, context.elapsedSeconds - 3);
    return Math.max(0, Math.round(1000 - overSeconds * 30));
  }

  // ---------- PRO完全制覇の判定(純粋関数として分離し、結果画面の表示
  // ロジックとテストの両方から同じ条件式を参照できるようにする) ----------
  // PROはパス不可・1ミスで即ゲームオーバーの確定仕様のため、「ゲームオーバー
  // にならず、予定していた全問(totalCount)に回答し、その全問が正解」は
  // 「1問も間違えずに全問走りきった」ことと同値になる
  function isProCompleteRun(context) {
    // context: { difficultyId, gameOver, answered, correctCount, totalCount }
    return (
      context.difficultyId === PRO_DIFFICULTY_ID &&
      !context.gameOver &&
      context.answered === context.totalCount &&
      context.correctCount === context.totalCount
    );
  }

  // ---------- 通常コース(初級/中級/上級)のクリア判定(追加修正で確定仕様を変更) ----------
  // 「クリア」は出題数ではなく正解数で判定する: ゲームオーバーにならず、
  // 正解数(correctCount)が目標の正解数(targetCorrectCount、選んだ問題数
  // 5/10/20/30)に到達していればクリア。パス・時間切れ・不正解があっても、
  // その分は正解数に数えず別の国・地域が追加出題されるだけで、クリアの
  // 妨げにはならない(全問正解・出題数の一致は条件にしない)。
  // 出題対象を使い切って(pool枯渇)目標に届かなかった場合もここでfalseになる。
  // 途中でゲームをやめた場合は常にshowResult()自体が呼ばれないため、ここでは
  // 判定しない(backToCourseSelect経由であり、この関数に到達しない)。
  // PRO解放条件(12コースクリア)の判定にもこの関数をそのまま使い、結果画面の
  // 表示文言から判定を逆算する形にはしない
  function isNormalCourseClear(context) {
    // context: { difficultyId, gameOver, correctCount, targetCorrectCount }
    return (
      context.difficultyId !== PRO_DIFFICULTY_ID &&
      !context.gameOver &&
      context.correctCount >= context.targetCorrectCount
    );
  }

  // ---------- 画面遷移をまたいで保持するコース選択(成績としては保存しない) ----------
  const selection = {
    difficultyId: null,
    questionCount: null,
  };

  // ---------- 今回のプレイ中だけメモリ上で保持するクイズの進行状態 ----------
  // 成績としてlocalStorageへは一切保存しない(仕様どおり、今回のプレイ限り)
  const quizState = {
    difficultyId: null,
    pool: [], // 追加修正: まだ出題していない国・地域(シャッフル済み、pop()で1件ずつ引く)
    targetCorrectCount: 0, // 追加修正: クリアに必要な正解数(通常は選んだ問題数、PROはpool全件)
    correctCount: 0, // 追加修正: これまでの正解数(再挑戦の末の正解も含む。パス・時間切れ・
    // 不正解は含まない)。isNormalCourseClear/進捗表示/PRO完全制覇判定がこの値を見る
    sequence: [], // 実際に出題した国・地域オブジェクトの配列(出題順。同一プレイ中は重複しない。
    // パス・時間切れのたびに追加出題するため、長さはtargetCorrectCountと一致するとは限らない)
    currentIndex: 0, // 0始まり(sequence内の現在の問題の位置)
    currentCountry: null,
    answered: false, // 今の問題について既に回答確定済み(タップ・パス・時間切れ、または
    // 「もう一度さがす」ボタンを待っている間)で、追加のタップ・パスを受け付けない状態かどうか
    hasMistakeThisQuestion: false, // この問題で一度でも不正解タップがあったか(再挑戦後に
    // 正解しても連続正解には加算しない判定・既にリセット済みの連続正解の多重リセット防止に使う)
    wrongAttemptsThisQuestion: 0, // トロフィー専用プレイ記録: この問題での誤答タップ回数(renderQuestionでリセット)
    canAdvance: false, // この問題の最終結果が確定し、「次の問題へ」/「結果を見る」ボタンで
    // 進んでよい状態かどうか(answeredは「もう一度さがす」を待っている間もtrueになるため別管理する)
    results: [], // {questionNumber, countryId, answeredId, result, elapsedSeconds, secondsLeft, points, livesAfter, streakAfter}
    lives: maxLivesFor(DIFFICULTIES[0].id), // 実際の値はstartQuiz()で必ず上書きされる仮の初期値
    currentStreak: 0,
    maxStreak: 0,
    gameOver: false, // ライフ0で終了したか(結果画面の表示分岐・終了判定に使う)
    resultShown: false, // showResult()の処理(クリア記録・ランキング判定)を既に実行したか
    // (「結果を見る」の連打等による二重処理防止。showResult()の先頭で必ず確認する)
    lastRank: null, // 送信した記録がTOP5に入った順位(1〜5)。入らなければnull
    // プロフィール機能 第2段階: このプレイを開始した時点でアクティブだった
    // プロフィールのID。showResult()では必ずこの値を使い、その場で改めて
    // ProfileModule.getActiveProfile()を呼び直さない。別タブでアクティブ
    // プロフィールが切り替えられても、このタブのJS変数(STORAGE_PREFIX等)は
    // ページを再読み込みするまで変化しないが、ProfileModule.getActiveProfile()
    // はレジストリを都度読み直すため、呼び直すとそちらの変更を拾ってしまい、
    // 実際にプレイしていない別のプロフィールにランキング記録が登録される
    // 事故につながる。それを避けるため、開始時点のプロフィールIDをここに
    // 固定して保持する
    ownerProfileId: null,
    // ノーミス正式判定用: このプレイ中に一度でもライフが減ったか(handleWrongTapの
    // 不正解タップ、finalizeAnswerのパス・時間切れの両方で立てる)。再挑戦して
    // 正解してもライフは回復しないため、一度trueになったら同じプレイ中は
    // 二度とfalseに戻さない(=ノーミスの正式定義「開始から終了まで一度も
    // ライフが減らない」をresults[]の見た目に依存せず直接表す)
    lifeLostThisPlay: false,
    // トロフィー専用プレイ記録: ライフが1になった瞬間の情報(questionNumber,
    // countryId)。1になるたびに上書きする(最後にライフ1になった時点の記録)
    lifeAtOneMoment: null,
    // 隠しトロフィー61種類実装(第1段階の追加修正): このプレイ中にライフが
    // 減った出来事を、起きた順序どおりに積み重ねる履歴。{order, questionNumber,
    // countryId, kind("wrong"|"pass"|"timeout"), livesAfter}。同じ問題で
    // 複数回誤答した場合もそれぞれ独立した要素として積み、誤答後に再挑戦して
    // 正解してもこの履歴からは一切削除しない(recordMistakeEvent参照)。
    // results[]とは別の配列のため、results[]の意味(1問1件、最終結果のみ)は
    // 変更しない
    mistakeEvents: [],
    // 隠しトロフィー61種類実装(第2段階): このプレイ中に新規獲得した隠し
    // トロフィーのid(通知・演出には使わない取得専用の記録)
    hiddenAwardedIdsThisPlay: [],
  };

  // 現在アクティブな制限時間タイマー(問題ごとに作り直す。1問につき1個だけ
  // 存在し、次の問題・画面離脱の際に必ずstop()してから作り直す/破棄する)
  let timer = null;
  // renderQuestion()を呼ぶたびに増やす。地球儀(globe.gl、1.9MB)の初回読み込み中に
  // タイマー開始を遅延させている間に、利用者が次の問題へ進んだり画面を離れたり
  // した場合、古い遅延開始コールバックが誤って新しいタイマーを起動しないようにする
  let renderToken = 0;

  // 不正解で選んだ国・地域を赤色で確認し、「もう一度さがす」ボタンを待っている間か
  // どうか。利用者がボタンを押すまで(自動的な時間経過では)解除しない。
  // 一時停止オーバーレイとは別の「一時停止したい理由」として扱い、どちらか片方でも
  // 真であればタイマーは止めたままにする(applyTimerPauseState参照)
  let retryFeedbackActive = false;

  // 2026-12 総合品質点検第3段階(MAP-02)追加: 終了確認モーダル
  // (handleQuizBackClick)を表示している間かどうか。一時停止オーバーレイ・
  // 再挑戦待ちとは別の「一時停止したい理由」として扱い、いずれか1つでも
  // 真であればapplyTimerPauseStateがタイマーを止める(国旗・首都クイズの
  // 終了確認(js/app.js initQuizExit)と同じ考え方)。連打防止も兼ねる
  let quizBackConfirmOpen = false;

  // テスト専用(本番コードからは一切呼ばれない): showResult()が最後に計算した
  // ノーミス/ノーミスクリア/満点クリア等の判定結果のスナップショット
  let lastPlayRecordForTest = null;
  // ゲーム結果シェア(第2弾)用。showResult()が最後に計算した、今回の
  // プレイ結果のスナップショット(過去の自己ベストや他のプレイとは
  // 混同しない)
  let lastPlayResultForShare = null;

  // 一時停止オーバーレイの表示中・再挑戦待ちのどちらかであればタイマーを
  // 一時停止し、両方とも解消していれば再開する。呼び出し元がどちらの状態を
  // 変更した場合も、このまとめた判定だけを呼べば整合性が保てる
  function applyTimerPauseState() {
    if (!timer) return;
    const overlayOpen = !$("findcountry-pause-overlay").classList.contains("hidden");
    if (overlayOpen || retryFeedbackActive || quizBackConfirmOpen) {
      timer.pause();
    } else {
      timer.resume();
    }
  }

  // 問題の切り替え・クイズからの離脱時に、前の問題の再挑戦待ち状態
  // (赤色ハイライト・「もう一度さがす」ボタン)を確実に解消する。この関数自体は
  // タイマーの一時停止状態を変更しない(renderQuestion/leaveFindCountryMapMode側で
  // 別途タイマー自体を止める・作り直すため、ここではUI状態の後始末だけを行う)
  function cancelRetryFeedback() {
    retryFeedbackActive = false;
    $("findcountry-quiz-retry").classList.add("hidden");
    $("findcountry-quiz-retry").disabled = false;
  }

  // ---------- 難易度選択画面 ----------
  // PRO解放に必要な12コース(初級/中級/上級×5/10/20/30問)のクリア状況を
  // 毎回localStorageから読み直す(この画面が表示されるたびに最新の状態を
  // 反映するため、キャッシュしない)
  function renderDifficultyScreen() {
    const grid = $("findcountry-difficulty-options");
    grid.innerHTML = "";
    const proStatus = Storage.getFindCountryProUnlockProgress(); // {clearedCount, total, unlocked}
    // 販売・課金対応 第3段階: アプリ版・未購入時のみ、難易度カードに
    // 無料/完全版の区別バッジを付ける。PROの既存の実績解放ロック(🔒+進捗)
    // とは見た目を変え(バッジは別要素として追加するのみで、既存の
    // headIcon/progressLineは一切変更しない)、達成条件による制限と
    // 課金による制限を混同しないようにする。初級は5/10問が無料のため
    // バッジなし(問題数選択画面側で区別する)、中級・上級は全問題数が
    // 課金対象のため「🔒完全版」バッジを付ける
    const showMonetizationBadge = typeof EntitlementModule !== "undefined"
      && EntitlementModule.isNativeApp() && !EntitlementModule.hasFullVersion();
    DIFFICULTIES.forEach((d) => {
      const card = document.createElement("button");
      card.type = "button";
      const isPro = d.id === PRO_DIFFICULTY_ID;
      const locked = isPro && !proStatus.unlocked;
      card.className = "count-card difficulty-card" + (d.special ? " special" : "") + (locked ? " locked" : "");
      // 第6段階確定仕様: 初級/中級/上級/PROを同じ基本サイズの2列×2行にし、
      // カードごとに「国・地域数」「制限時間」「ライフ(♡)」を独立した3行で
      // 表示する(PROが未解放の場合は♡の行の代わりに進捗を表示する)
      const headIcon = locked ? "🔒" : d.icon;
      // 第6段階追加修正: ♡の行は未解放・解放済みに関わらず必ず表示し、
      // 未解放の場合はその下に小さくクリア進捗を追加する(♡の行自体は置き換えない)
      const livesLine = `<div class="difficulty-card-line difficulty-card-lives">♡ ${d.maxLives}</div>`;
      const progressLine = locked
        ? `<div class="difficulty-card-line difficulty-card-progress">クリア済み ${proStatus.clearedCount} / ${proStatus.total}コース</div>`
        : "";
      const monetizationBadgeHtml = (showMonetizationBadge && d.id !== FREE_DIFFICULTY_ID)
        ? `<span class="count-monetization-badge count-monetization-badge-paid">🔒完全版</span>`
        : "";
      card.innerHTML =
        monetizationBadgeHtml +
        `<div class="difficulty-card-head">${headIcon} ${d.label}</div>` +
        `<div class="difficulty-card-line">${d.count}の国と地域</div>` +
        `<div class="difficulty-card-line">制限時間${d.seconds}秒</div>` +
        livesLine +
        progressLine;
      card.addEventListener("click", () => {
        if (locked) {
          // 画面上の無効化だけでなく分かりやすい案内も出す(タップ自体は
          // 妨げないが、この中でstartQuiz()を呼ばないため開始はしない)
          alert(`🔒 PROは12コースすべてをクリアすると解放されます(クリア済み ${proStatus.clearedCount} / ${proStatus.total}コース)`);
          return;
        }
        selection.difficultyId = d.id;
        if (d.id === PRO_DIFFICULTY_ID) {
          // PROは問題数選択を経由しない別枠。216件を1回ずつ出題する
          selection.questionCount = null;
          startQuiz(d.id, null);
          return;
        }
        selection.questionCount = null;
        renderCountScreen(d.id);
        showScreen("screen-findcountry-count");
      });
      grid.appendChild(card);
    });
  }

  // ---------- 問題数選択画面 ----------
  function renderCountScreen(difficultyId) {
    const d = difficultyById(difficultyId);
    $("findcountry-count-lead").textContent = `${d.icon} ${d.label}(${d.count}の国・地域)`;
    const grid = $("findcountry-count-options");
    grid.innerHTML = "";
    // 販売・課金対応 第3段階: アプリ版・未購入時のみ、既存のisFindCountry
    // FreeAllowed()(初級の5/10問のみtrue)に基づいて無料/鍵マークを表示する。
    // このバッジは表示専用で、実際の開始可否はstartQuiz内の既存ゲートが
    // 引き続き判定する(このバッジの有無で挙動は変えない)
    const showMonetizationBadge = typeof EntitlementModule !== "undefined"
      && EntitlementModule.isNativeApp() && !EntitlementModule.hasFullVersion();
    QUESTION_COUNTS.forEach((count) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "count-card";
      const badgeHtml = showMonetizationBadge
        ? (isFindCountryFreeAllowed(difficultyId, count)
          ? `<span class="count-monetization-badge count-monetization-badge-free">無料</span>`
          : `<span class="count-monetization-badge count-monetization-badge-paid">🔒完全版</span>`)
        : "";
      card.innerHTML = `${badgeHtml}<div class="count-num">${count}</div><div class="count-unit">問</div>`;
      card.addEventListener("click", () => {
        selection.questionCount = count;
        startQuiz(difficultyId, count);
      });
      grid.appendChild(card);
    });
  }

  // 販売・課金対応 Stage3 追加修正(Codex指摘S3-01 フォーカス復帰): 以前は
  // 難易度・問題数選択画面のグリッドをrenderDifficultyScreen()/
  // renderCountScreen()で作り直していたが、この権利変化での再描画の
  // タイミングでは、直前に開いていた購入案内モーダル(#paywall-modal)が
  // 自動的に閉じた直後にフォーカスを元のボタンへ戻す共通処理
  // (js/app.jsのcloseModalA11y)より先にグリッドが作り直されてしまい、
  // 戻すべきボタン自体がDOMから切り離されてフォーカスが失われる
  // (キーボード操作者が続けて開始できなくなる)。ここでは既存のボタン
  // 要素はそのまま維持し、バッジ(無料/🔒完全版)の表示だけを差し替える
  // (ロック表示・クリア進捗・クリック挙動には一切触れない)
  function refreshDifficultyScreenMonetizationBadges() {
    const grid = $("findcountry-difficulty-options");
    if (!grid) return;
    const showMonetizationBadge = typeof EntitlementModule !== "undefined"
      && EntitlementModule.isNativeApp() && !EntitlementModule.hasFullVersion();
    const cards = Array.from(grid.querySelectorAll(".difficulty-card"));
    cards.forEach((card, i) => {
      const d = DIFFICULTIES[i];
      if (!d) return;
      const existingBadge = card.querySelector(".count-monetization-badge");
      if (existingBadge) existingBadge.remove();
      if (!showMonetizationBadge || d.id === FREE_DIFFICULTY_ID) return;
      const badge = document.createElement("span");
      badge.className = "count-monetization-badge count-monetization-badge-paid";
      badge.textContent = "🔒完全版";
      card.appendChild(badge);
    });
  }

  function refreshCountScreenMonetizationBadges() {
    const grid = $("findcountry-count-options");
    if (!grid || !selection.difficultyId) return;
    const showMonetizationBadge = typeof EntitlementModule !== "undefined"
      && EntitlementModule.isNativeApp() && !EntitlementModule.hasFullVersion();
    const cards = Array.from(grid.querySelectorAll(".count-card"));
    cards.forEach((card, i) => {
      const count = QUESTION_COUNTS[i];
      if (count === undefined) return;
      const existingBadge = card.querySelector(".count-monetization-badge");
      if (existingBadge) existingBadge.remove();
      if (!showMonetizationBadge) return;
      const free = isFindCountryFreeAllowed(selection.difficultyId, count);
      const badge = document.createElement("span");
      badge.className = free
        ? "count-monetization-badge count-monetization-badge-free"
        : "count-monetization-badge count-monetization-badge-paid";
      badge.textContent = free ? "無料" : "🔒完全版";
      card.appendChild(badge);
    });
  }

  // 権利変更時の共通UI更新機構(js/app.js)から、現在アクティブな画面idを
  // 渡して呼ばれる。難易度・問題数選択画面を表示中の場合だけ、上記の
  // バッジ専用更新を行う
  function refreshMonetizationBadges(activeScreenId) {
    if (activeScreenId === "screen-findcountry-difficulty") {
      refreshDifficultyScreenMonetizationBadges();
    } else if (activeScreenId === "screen-findcountry-count" && selection.difficultyId) {
      refreshCountScreenMonetizationBadges();
    }
  }

  // ---------- 出題プールの構築(追加修正: 正解数ベースのクリア条件) ----------
  // Fisher-Yatesシャッフル(js/quiz.jsの既存のshuffleArray、QuizEngineの
  // 外にある素のグローバル関数)を再利用し、新たに別のシャッフル処理は
  // 実装しない。以前は選んだ問題数ぶんだけ配列を事前に切り出していたが、
  // パス・時間切れのたびに別の国・地域を追加出題できるよう、難易度の
  // 出題対象全件をシャッフルした「プール」をそのまま保持し、1問ごとに
  // pool.pop()で1件ずつ引き出す方式に変更する(PROも従来どおり216件全件が
  // プールになるため、動作は変わらない)。シャッフル元の配列には同じidが
  // 一度ずつしか含まれないため(buildPoolCountries参照)、同一プレイ中に
  // 重複出題が起きることはない
  function buildPool(difficultyId) {
    return shuffleArray(buildPoolCountries(difficultyId));
  }

  // ---------- クイズ画面(既存の#screen-map/3D地球儀を再利用) ----------
  function startQuiz(difficultyId, questionCount) {
    // 2026-12 総合品質点検第5段階(PROFILE-01)修正: 別のタブでプロフィール
    // が切り替わった/削除された後のこのタブ(STORAGE_PREFIXは固定済み)で
    // 新しいプレイを開始すると、quizState.ownerProfileId(下で設定、
    // ProfileModule.getActiveProfile()を都度読み直す「動的」な値)は
    // 切替後の現在のプロフィールを指すが、個人の進捗データ(このタブに
    // 固定された保存先)は切替前のまま。その結果、このタブで実際に
    // プレイした記録(ランキング含む)の帰属先が実際のプレイヤーと食い違う。
    // 新規プレイの開始そのものを安全に中止し、再読み込みを案内する
    // (既に開始済みのプレイの所有者を書き換える仕様変更ではない)
    if (typeof Storage !== "undefined" && typeof Storage.isActiveProfileStale === "function" && Storage.isActiveProfileStale()) {
      console.warn("世界の国どこかな？: 別のタブでプロフィールが切り替わったため、新しいプレイの開始を中止しました");
      alert(
        "別のタブでプロフィールが切り替わったか削除されたため、このタブでの操作を安全のため中止しました。\n" +
        "ページを再読み込みしてから、もう一度お試しください。"
      );
      return;
    }
    // 画面上の無効化(renderDifficultyScreenのロック表示)だけでなく、
    // この開始処理そのものでも未解放のPROを拒否する(内部関数の直接呼び出しや
    // 画面遷移の抜け道からPROが始まらないようにするための第6段階確定仕様)
    if (difficultyId === PRO_DIFFICULTY_ID && !Storage.isFindCountryProUnlocked()) {
      console.warn("世界の国どこかな？: PROは未解放のため開始できません");
      return;
    }
    // 販売・課金対応 第2段階A: 無料範囲(初級5問・10問)以外は完全版が前提
    // (確定仕様)。PROの解放判定(上)とは独立に、完全版判定を行う。
    if (!isFindCountryFreeAllowed(difficultyId, questionCount) && !EntitlementModule.hasFullVersion()) {
      EntitlementModule.showLockedNotice("この難易度・問題数は完全版でご利用いただけます。");
      return;
    }
    const d = difficultyById(difficultyId);
    quizState.difficultyId = difficultyId;
    // 共通トロフィー(四つの扉): 実際に問題を開始した時点(設定画面を
    // 開くだけでは呼ばれない)で、「世界の国どこかな？」を使用したことを
    // 記録する
    try {
      if (typeof TrophyModule !== "undefined" && typeof TrophyModule.recordCommonModeUsed === "function") {
        TrophyModule.recordCommonModeUsed("findcountry");
      }
    } catch (e) { /* noop */ }
    quizState.pool = buildPool(difficultyId);
    // 追加修正: クリアに必要な正解数。通常コースは選んだ問題数(5/10/20/30)、
    // PROは既存仕様どおり全件(d.count、pool.lengthと常に一致する)
    quizState.targetCorrectCount = difficultyId === PRO_DIFFICULTY_ID ? d.count : questionCount;
    quizState.correctCount = 0;
    quizState.sequence = [];
    quizState.currentIndex = -1;
    quizState.results = [];
    quizState.answered = false;
    quizState.lives = maxLivesFor(difficultyId);
    quizState.currentStreak = 0;
    quizState.maxStreak = 0;
    quizState.gameOver = false;
    quizState.resultShown = false;
    quizState.lastRank = null;
    // プロフィール機能 第2段階: プレイ開始時点のアクティブプロフィールIDを
    // 固定して保持する(詳細はquizState.ownerProfileIdの定義コメント参照)。
    // ProfileModuleが未定義(テストラボ等の想定外の読み込み順)の場合に
    // 備えてtry/catchで囲み、クイズの開始自体は妨げない
    try {
      quizState.ownerProfileId = (typeof ProfileModule !== "undefined" && ProfileModule.getActiveProfile())
        ? ProfileModule.getActiveProfile().id
        : null;
    } catch (e) {
      quizState.ownerProfileId = null;
    }
    quizState.lifeLostThisPlay = false;
    quizState.lifeAtOneMoment = null;
    quizState.mistakeEvents = [];
    // 隠しトロフィー61種類実装(第2段階): このプレイ中に新規獲得した隠し
    // トロフィーのidを積むだけの配列(通知・演出には使わない、今後の
    // 結果画面での獲得通知実装のための取得用)。新しいプレイ開始時に必ず
    // 空へ戻す
    quizState.hiddenAwardedIdsThisPlay = [];
    // 隠しトロフィー61種類実装(第1段階の追加修正): 新しいプレイを始めた
    // 時点で、前回のプレイ結果のスナップショットを必ずクリアする。showResult()
    // は今回のプレイがクリア/ゲームオーバーに到達した場合にしか呼ばれない
    // ため、ここでクリアしておかないと、途中中断後にgetLastPlayRecordForTest()
    // を呼んだ際、前回のプレイの結果が今回の結果と誤認されてしまう
    lastPlayRecordForTest = null;
    lastPlayResultForShare = null;
    // トロフィーNo.190「迷いなき一撃」用のズーム操作リセットは、問題ごとに
    // renderQuestion()で行う(この関数の末尾で必ずrenderQuestion()を呼ぶため、
    // 最初の問題もそこでリセットされる。ここで別途リセットする必要はない)

    showScreen("screen-map");
    enterFindCountryMapMode();
    hidePauseOverlay();

    // 新しいゲームの第1問だけ、地球儀の向き・ズームを日本中心の標準視点に
    // 戻す(MapModule.resetInitialViewToCountry、第5段階後半4回目の確定仕様)。
    // 第2問以降(renderQuestion単独での呼び出し)・再挑戦・パス後・一時停止
    // 再開では呼ばないため、既存のカメラの向き・ズームはそのまま維持される。
    // 地球儀がこのセッションでまだ構築されていない場合は、MapModule側で
    // 構築完了後に反映されるよう予約だけされる(戻り値はfalseだが問題ない)
    MapModule.resetInitialViewToCountry("jp");

    // 前回の通常の地図探索モード・前回のクイズ結果の強調表示が残っていないか
    // 確実に確認してから、クイズ用のタップ判定取得API(PR #43)を登録する
    MapModule.clearQuizSelection();
    MapModule.clearQuizResultHighlight();
    MapModule.setTapResultHandler(handleTap);

    renderQuestion();
  }

  // クイズ専用ヘッダー/出題文/フッターの表示・非表示。.hidden(全体共通の
  // ユーティリティクラス、display:none !important)はfindcountry-modeの
  // CSSより優先度が高いため、CSSの切り替えだけに頼らずここで確実に
  // 付け外しする
  function setFindCountryChromeVisible(visible) {
    ["findcountry-quiz-header", "findcountry-quiz-prompt", "findcountry-quiz-footer"].forEach((id) => {
      $(id).classList.toggle("hidden", !visible);
    });
  }

  function enterFindCountryMapMode() {
    $("screen-map").classList.add("findcountry-mode");
    setFindCountryChromeVisible(true);
    // 追加修正の確定仕様: 対象の小国・地域のピンを常時ONにする。通常の
    // 世界地図モードのピン設定(localStorageの好み)は一切変更しない
    // (leaveFindCountryMapModeで必ずfalseに戻す、このモードだけの一時状態)
    MapModule.setPinsForcedVisible(true);
    // 既存の世界地図モードと全く同じ初期化・再開ロジック(ensureReady/
    // resumeAnimation等)を呼ぶだけで、別の地球儀は一切作らない。
    // 2026-12 総合品質点検第3段階(MAP-03): WebGL非対応端末では、通常の
    // クイズ用戻るボタン(findcountry-quiz-back、handleQuizBackClick)の
    // 代わりに#map-unsupportedパネル自身の「トップへ戻る」(js/map.jsの
    // 既存handleBackClick、mapOnBackコールバック経由)が押される。
    // onBack未指定だとhandleBackClickの既定動作(close()後にそのまま
    // screen-topへ遷移するだけ)になり、クイズ側のタイマー待機token・
    // ピン強制表示・タップコールバック・ハイライト・findcountry-modeクラス・
    // 専用ヘッダーが後始末されないまま残る。既存のbackToHome(内部で
    // leaveFindCountryMapMode()を呼ぶ)をそのままonBackに渡すことで、
    // 通常のクイズ退出と同じ経路を必ず通す(leaveFindCountryMapMode()が
    // 呼ぶMapModule.close()と、handleBackClick側が先に呼ぶclose()が
    // 二重になるが、close()は多重呼び出しに対して安全な作り(既に閉じた
    // 状態をもう一度設定し直すだけ)であることをjs/map.js側のclose()の
    // 実装で確認済み)
    MapModule.open({ onBack: backToHome });
  }

  // 既存の世界地図モードへ戻った際、通常の地図操作が完全に復元されるよう、
  // クイズ専用のタップハンドラー・強調表示・選択状態を必ず元に戻す。
  // タイマーも画面離脱時に必ず止める(バックグラウンドで動き続けない)
  function leaveFindCountryMapMode() {
    cancelRetryFeedback();
    if (timer) {
      timer.stop();
      timer = null;
    }
    // 地球儀の初回読み込み待ち(beginTimerWhenGlobeReady)の途中で画面を
    // 離れた場合、その待機処理はfindcountry-modeクラスの有無でも自ら
    // 停止するが、ここでもrenderTokenを即座に進めておく。こうすることで
    // 離脱直後に新しいゲームを開始しても、古い待機処理が「離脱前と同じ
    // token」のまま次のrenderQuestion()の値と偶然一致する余地を作らず、
    // 離脱した瞬間に確実に無効化できる(新しいタイマーを上書きする事故の防止)
    renderToken += 1;
    MapModule.clearTapResultHandler();
    MapModule.clearQuizResultHighlight();
    MapModule.clearQuizSelection();
    // 通常の世界地図モードへ戻る前に、ピンの強制表示を必ず解除する
    // (このモードだけの一時状態。通常モードのpinsVisible設定はそのまま)
    MapModule.setPinsForcedVisible(false);
    MapModule.close();
    $("screen-map").classList.remove("findcountry-mode");
    setFindCountryChromeVisible(false);
  }

  // ---------- ライフ表示の更新 ----------
  function updateLivesDisplay() {
    const maxLives = maxLivesFor(quizState.difficultyId);
    const filled = "❤️".repeat(Math.max(0, quizState.lives));
    const empty = "🤍".repeat(Math.max(0, maxLives - quizState.lives));
    $("findcountry-quiz-lives").textContent = filled + empty;
  }

  // ---------- 出題国名の表示(長さに応じた自動縮小・折り返し) ----------
  // UI改善: 国名の文字列自体は一切変更しない。短い国名(日本・フランス等)は
  // そのまま大きく1行で表示し、長い国名(セントビンセント・グレナディーン等)
  // だけ、まず文字サイズを段階的に縮小し、それでも1行に収まらない場合に
  // 限って2行に折り返す。折り返しは「・」の直後にのみ<wbr>(改行候補を示す
  // だけの要素で、文字や空白をテキストに追加するものではない)を挿入して
  // 許可し、文字の途中や不自然な位置で改行されないようにする
  // (CSS側のword-break: keep-allと組み合わせて機能する。findcountry.css参照)
  const NAME_SIZE_STEPS = ["", "is-name-size-md", "is-name-size-sm"];
  function renderCountryNameNode(el, name) {
    el.textContent = "";
    const parts = String(name).split("・");
    parts.forEach((part, i) => {
      if (i > 0) el.appendChild(document.createTextNode("・"));
      el.appendChild(document.createTextNode(part));
      if (i < parts.length - 1) el.appendChild(document.createElement("wbr"));
    });
  }
  function fitCountryNameDisplay() {
    const el = $("findcountry-quiz-country-name");
    if (!el || !el.textContent) return;
    NAME_SIZE_STEPS.forEach((cls) => { if (cls) el.classList.remove(cls); });
    el.classList.remove("is-name-wrap");
    let fitted = false;
    for (const cls of NAME_SIZE_STEPS) {
      if (cls) el.classList.add(cls);
      if (el.scrollWidth <= el.clientWidth + 1) {
        fitted = true;
        break;
      }
    }
    if (!fitted) {
      // 最小サイズでも1行に収まらない場合だけ、「・」の位置を優先して2行に折り返す
      el.classList.add("is-name-wrap");
    }
  }
  function updateCountryNameDisplay(name) {
    const el = $("findcountry-quiz-country-name");
    renderCountryNameNode(el, name);
    // 折り返し判定にはレイアウト確定後の実際の幅が必要なため、
    // 描画後の次フレームで計測する
    requestAnimationFrame(fitCountryNameDisplay);
  }
  // 画面の回転(縦⇔横)や端末サイズの変化でも、表示中の国名サイズが
  // その時点の幅に合わなくなることがないよう再計測する。クイズ画面を
  // 表示していない間は何もしない(他の画面への影響なし)
  let nameResizeTimer = null;
  function handleWindowResizeForName() {
    if (!$("screen-map").classList.contains("findcountry-mode")) return;
    if (nameResizeTimer) clearTimeout(nameResizeTimer);
    nameResizeTimer = setTimeout(fitCountryNameDisplay, 150);
  }

  // ---------- 残り時間表示の更新(色だけでなく数字・記号も変化させる) ----------
  function updateTimerDisplay(secondsLeftFloat) {
    const el = $("findcountry-quiz-timer");
    const rounded = Math.max(0, Math.ceil(secondsLeftFloat));
    el.classList.remove("is-warning", "is-critical");
    if (rounded <= TIMER_CRITICAL_SECONDS) {
      el.classList.add("is-critical");
      el.textContent = `⏰ ${rounded}`;
    } else if (rounded <= TIMER_WARNING_SECONDS) {
      el.classList.add("is-warning");
      el.textContent = `⏱ ${rounded}`;
    } else {
      el.textContent = `⏱ ${rounded}`;
    }
  }

  // ---------- 出題画面の表示更新 ----------
  // 追加修正: 呼ばれるたびにプールから新しい国・地域を1件引いて出題する
  // (固定の配列をインデックスで辿る方式から変更。パス・時間切れの後に
  // 別の国・地域を出すのも、この関数を呼ぶだけで自然に実現できる)
  function renderQuestion() {
    const d = difficultyById(quizState.difficultyId);
    quizState.currentCountry = quizState.pool.pop();
    quizState.sequence.push(quizState.currentCountry);
    quizState.currentIndex = quizState.sequence.length - 1;
    quizState.answered = false;
    quizState.hasMistakeThisQuestion = false;
    // トロフィー専用プレイ記録: この問題での誤答タップ回数(再挑戦も含めて
    // 累計)。hasMistakeThisQuestionと同様、問題が変わるたびにリセットする
    quizState.wrongAttemptsThisQuestion = 0;
    // トロフィーNo.190「迷いなき一撃」用: この問題の間にユーザー自身の
    // ズーム操作があったかどうかを、問題が変わるたびに必ずリセットする。
    // 再挑戦(handleRetryClick)はここを通らないため、同じ問題への再挑戦中に
    // ズームした場合はリセットされず、その問題全体として「ズームあり」の
    // ままになる(確定仕様: 再挑戦中のズームも対象問題のズームとして数える)
    try { MapModule.resetZoomTracking(); } catch (e) { /* noop */ }
    // 「次の問題へ」/「結果を見る」ボタンは実際には.hiddenで隠れているため
    // 通常のタップでは押せないが、念のための防御としてhandleNextClick側でも
    // 判定する。answeredは「もう一度さがす」を待っている間もtrueになるため、
    // 「この問題の最終結果が確定したか」はこのフラグで別途管理する
    // (showFeedbackでtrueにする)
    quizState.canAdvance = false;
    cancelRetryFeedback();

    // 正解の自動ハイライト・自動カメラ移動・国名ラベル・情報カードは
    // 一切行わない(クイズ専用の強調表示を必ず解除してから次の問題を出す)
    MapModule.clearQuizResultHighlight();
    MapModule.clearQuizSelection();

    $("findcountry-quiz-difficulty").textContent = `${d.icon} ${d.label}`;
    // 追加修正: 出題回数ではなく正解進捗で進捗表示を出す(例: 正解4問なら
    // 「第5 / 5問」。パスしても正解数が変わらない限り同じ表示のまま)。
    // renderQuestion()はisGameFinished()がfalseのとき(=correctCountが
    // targetCorrectCount未満のとき)しか呼ばれないため、+1してもtargetを
    // 超えない
    const progressNumber = quizState.correctCount + 1;
    $("findcountry-quiz-progress").textContent = `第${progressNumber} / ${quizState.targetCorrectCount}問`;
    updateCountryNameDisplay(quizState.currentCountry.name);
    updateLivesDisplay();

    const resultText = $("findcountry-quiz-result-text");
    resultText.classList.add("hidden");
    resultText.classList.remove("is-correct", "is-wrong");
    resultText.textContent = "";
    $("findcountry-quiz-new-badge").classList.add("hidden");

    // パスは残りライフが2個以上のときだけ表示する(PROは既存どおり常に非表示)
    $("findcountry-quiz-pass").classList.toggle("hidden", !isPassAllowed());
    $("findcountry-quiz-pass").disabled = false;
    $("findcountry-quiz-wrong-actions").classList.remove("paired");
    $("findcountry-quiz-next").classList.add("hidden");
    $("findcountry-quiz-hint").classList.remove("hidden");

    if (DEBUG_MODE) {
      $("findcountry-quiz-dev-tap").classList.remove("hidden");
      $("findcountry-quiz-dev-tap").textContent = "(開発用) タップ結果: まだありません";
    } else {
      $("findcountry-quiz-dev-tap").classList.add("hidden");
    }

    // 制限時間タイマーを問題ごとに必ず作り直す(二重起動防止はstart()内の
    // stop()呼び出しでも保証されるが、ここでも明示的に古いタイマーを捨てる)。
    // 地球儀(globe.gl本体・GeoJSON)の初回読み込みには数秒かかることがあり、
    // ここで即座にタイマーを開始すると、利用者がまだ地球儀を見られない間に
    // 制限時間だけが減っていく不公平が生じる。そのため、地球儀のcanvasが
    // 実際に存在する(=タップ可能になる)のを確認してから開始する
    if (timer) timer.stop();
    timer = null;
    updateTimerDisplay(d.seconds);
    renderToken += 1;
    beginTimerWhenGlobeReady(renderToken, d.seconds);
  }

  // 地球儀のcanvasが存在するまで(初回読み込み中は存在しない)requestAnimationFrameで
  // 待ってからタイマーを開始する。待っている間に次の問題へ進んだり画面を
  // 離れたりした場合は、tokenの不一致・findcountry-modeクラスの有無で
  // 判定し、古い問題のタイマーを誤って起動しない。
  // さらに、同じ問題のまま(token・findcountry-modeは一致したまま)
  // パスボタン等で既に回答確定済み(quizState.answered===true)になっていた
  // 場合も開始しない。パスボタンは地球儀のcanvasが無くても押せるため、
  // 「読み込み待ちの間にパスして回答確定→その直後に読み込みが完了」という
  // 順序が起こり得る。ここでanswered済みかを確認しないと、既に結果表示
  // (フィードバック画面)を見ている最中に新しいタイマーが裏で動き出し、
  // 回答していないはずの時間切れ扱いにはならない(handleTimeUp側のガードは
  // 効く)ものの、残り時間の表示だけが意味もなく進行してしまう
  function beginTimerWhenGlobeReady(token, totalSeconds) {
    if (token !== renderToken) return;
    if (!$("screen-map").classList.contains("findcountry-mode")) return;
    if (quizState.answered) return;
    if (!document.querySelector("#map-globe-container canvas")) {
      requestAnimationFrame(() => beginTimerWhenGlobeReady(token, totalSeconds));
      return;
    }
    timer = new FindCountryTimer(totalSeconds, {
      onTick: (secondsLeft) => updateTimerDisplay(secondsLeft),
      onTimeout: handleTimeUp,
    });
    timer.start();
    // 地球儀の読み込み完了がちょうど一時停止中のタイミングだった場合、
    // タイマーがオーバーレイの裏で動き続けないよう直後に一時停止する
    applyTimerPauseState();
  }

  // ---------- 隠しトロフィー61種類実装(第1段階の追加修正): ミスイベント履歴 ----------
  // ライフが減る出来事(不正解タップ・パス・時間切れ)を起きた順序どおりに
  // quizState.mistakeEventsへ積む。呼び出し元でライフを減らした"後"に呼ぶ
  // 前提(livesAfterが減少後の値になるようにするため)。同じ問題で複数回
  // 誤答しても、1回ごとに必ず1件追加する(上書き・統合はしない)
  function recordMistakeEvent(kind) {
    quizState.mistakeEvents.push({
      order: quizState.mistakeEvents.length + 1,
      questionNumber: quizState.currentIndex + 1,
      countryId: quizState.currentCountry.id,
      kind, // "wrong" | "pass" | "timeout"
      livesAfter: quizState.lives,
    });
    // 共通トロフィー(七転び八起き): 実際に誤答を選んだ回数だけを数える
    // (パス・時間切れは誤答に含めない、企画書の指示どおり)。同じ問題で
    // 複数回誤答した場合もここで必ず1回ずつ呼ばれるため、実際の誤答回数と
    // 一致する
    if (kind === "wrong") {
      try {
        if (typeof TrophyModule !== "undefined" && typeof TrophyModule.recordCommonTally === "function") {
          TrophyModule.recordCommonTally("findcountry", "wrong");
        }
      } catch (e) { /* noop */ }
    }
  }

  // ---------- 隠しトロフィー61種類実装(第2段階): プレイ中の時点状態 ----------
  // showResult()が結果確定時に計算する値(isNormalClear/isProComplete/
  // noMistakes/noMissClear/perfectClear/endReason)を、プレイがまだ続いている
  // 「今の時点」の値として計算し直す。target・correctCount・livesは常に
  // 最新のquizStateを参照するため、プレイがちょうど終わった瞬間にこの関数を
  // 呼んでも、showResult()が計算する値と完全に一致する。showResult()側の
  // 既存の計算はこの関数を使わず完全に独立したままにする(この関数の追加・
  // 変更が既存36種類の判定タイミング・通知経路に一切影響しないようにする
  // ための意図的な重複実装)
  function computeFindCountryLiveState() {
    const d = difficultyById(quizState.difficultyId);
    const target = quizState.targetCorrectCount;
    const correctCount = quizState.correctCount;
    const answered = quizState.results.length;
    const isProComplete = isProCompleteRun({
      difficultyId: quizState.difficultyId,
      gameOver: quizState.gameOver,
      answered,
      correctCount,
      totalCount: d.count,
    });
    const isNormalClear = isNormalCourseClear({
      difficultyId: quizState.difficultyId,
      gameOver: quizState.gameOver,
      correctCount,
      targetCorrectCount: target,
    });
    const noMistakes = quizState.results.length > 0 && !quizState.lifeLostThisPlay;
    const noMissClear = noMistakes && (isNormalClear || isProComplete);
    const perfectClear = noMissClear && quizState.results.every((r) => r.points === 1000);
    const endReason = (isNormalClear || isProComplete) ? "clear" : (quizState.gameOver ? "gameover" : "pool_exhausted");
    return {
      target, maxLives: maxLivesFor(quizState.difficultyId),
      isProComplete, isNormalClear, noMistakes, noMissClear, perfectClear, endReason,
    };
  }

  // ---------- 隠しトロフィー61種類実装(第2段階): プレイ中の進行判定 ----------
  // 回答が確定するたび(正解・不正解・パス・時間切れのすべてのパターンで)に
  // 呼ぶ。TrophyModule.evaluateFindCountryHiddenProgress()はstage==="hidden61"の
  // 61件だけを対象にする(既存の#1〜194は一切再評価されない)。条件を満たした
  // 瞬間にStorageへ即時保存されるため、この後プレイを中断しても獲得状態は
  // 保持される。通知・ポップアップ・音・画面停止は意図的に一切発生させず、
  // 新規に獲得したidはquizState.hiddenAwardedIdsThisPlayに積むだけにする
  function evaluateHiddenTrophiesProgress() {
    try {
      if (typeof TrophyModule === "undefined" || typeof TrophyModule.evaluateFindCountryHiddenProgress !== "function") return;
      const live = computeFindCountryLiveState();
      const r = TrophyModule.evaluateFindCountryHiddenProgress({
        difficultyId: quizState.difficultyId,
        correctCount: quizState.correctCount,
        answered: quizState.results.length,
        target: live.target,
        maxLives: live.maxLives,
        maxStreak: quizState.maxStreak,
        isNormalClear: live.isNormalClear,
        isProComplete: live.isProComplete,
        noMistakes: live.noMistakes,
        noMissClear: live.noMissClear,
        perfectClear: live.perfectClear,
        endReason: live.endReason,
        lifeAtOneMoment: quizState.lifeAtOneMoment,
        mistakeEvents: quizState.mistakeEvents.slice(),
        gameOver: quizState.gameOver,
        results: quizState.results.slice(),
      });
      if (r && Array.isArray(r.hiddenAwardedIds) && r.hiddenAwardedIds.length) {
        quizState.hiddenAwardedIdsThisPlay.push(...r.hiddenAwardedIds);
      }
    } catch (e) {
      console.warn("世界の国どこかな？: 隠しトロフィー61種類の判定に失敗しました(結果には影響しません)", e);
    }
  }

  // ---------- 回答確定(タップ・パス・時間切れを1つの処理に集約) ----------
  // ライフ減少・連続正解の更新・得点計算・結果記録を、この関数の中だけで
  // 行うことで「同じ問題で2回以上ライフが減る/加点される」事故を防ぐ。
  // 呼び出し元(handleTap/handleWrongTap/handlePass/handleTimeUp)は、
  // quizState.answeredのガードとタイマー停止だけを担当し、ここでは二重には
  // 呼ばれない前提で動く。この関数へ到達するのは「その問題の最終結果」
  // (正解・パス・時間切れ・ライフが尽きたことによる不正解)の時だけで、
  // ライフが残っている不正解(再挑戦)はhandleWrongTap側で完結し、ここには
  // 来ない(quizState.resultsに積まれず、ランキングの回答数を水増ししない)
  // secondsLeft: 回答確定時点の残り秒数。呼び出し元がtimer.stop()を呼ぶ
  // "前"のtimer.remainingSeconds()の値を渡す(FindCountryTimer.stop()後は
  // remainingSeconds()が常に0を返す設計のため、ここで読み直すと正解・
  // 不正解・パス時の残り時間が常に0として記録されてしまう)。時間切れは
  // 呼び出し元から明示的に0を渡す
  // opts.livesAlreadyHandled: 再挑戦の末にライフが尽きた不正解(result==="wrong")で
  // true。この場合はhandleWrongTap側で既にライフを1減らしているため、ここでは
  // 二重に減らさない
  function finalizeAnswer(result, answeredId, secondsLeft, opts) {
    opts = opts || {};
    const d = difficultyById(quizState.difficultyId);
    // コレクションへの獲得登録は正解時のみ、この回答確定処理の中で一度だけ
    // 行う(二重タップはhandleTap/handlePass側のquizState.answeredガードで
    // そもそもfinalizeAnswerに到達しないため、ここで多重に呼ばれる心配はない)。
    // ランキングの記録(Storage.submitFindCountryRecord、結果画面でまとめて
    // 送信)とは異なり、こちらは問題ごとに独立して完結させる。既に獲得済みの
    // 国・地域はStorage.captureFindCountryEntry()がfalseを返すだけで何も
    // 起きない(重複登録防止)。保存に失敗してもクイズの進行自体は止めない
    let isNewCapture = false;
    if (result === "correct") {
      // 追加修正: クリア判定・進捗表示に使う正解数。再挑戦の末の正解でも
      // (streakとは違い)必ず+1する
      quizState.correctCount += 1;
      // 共通トロフィー(累積がんばり系): 回答確定時に記録し、中断しても
      // この問題までの正解は保持する
      try {
        if (typeof TrophyModule !== "undefined" && typeof TrophyModule.recordCommonTally === "function") {
          TrophyModule.recordCommonTally("findcountry", "correct");
        }
      } catch (e) { /* noop */ }
      // 再挑戦の末に正解した問題(hasMistakeThisQuestion)は、一発正解として
      // 連続正解に加算しない(連続正解自体は最初の不正解タップの時点で
      // 既に0へリセット済みのため、ここでは単に加算しないだけでよい)
      if (!quizState.hasMistakeThisQuestion) {
        quizState.currentStreak += 1;
        if (quizState.currentStreak > quizState.maxStreak) {
          quizState.maxStreak = quizState.currentStreak;
        }
      }
      try {
        isNewCapture = Storage.captureFindCountryEntry(quizState.currentCountry.id, new Date().toISOString());
      } catch (e) {
        console.warn("世界の国どこかな？: コレクションの記録に失敗しました", e);
        isNewCapture = false;
      }
      // トロフィーNo.31「小さな巨人」用: PROモードで正解した対象5か国だけを
      // 専用の記録に残す(通常モードでの正解は対象外という確定仕様のため、
      // difficultyIdがPROの場合だけ呼ぶ。対象外のidはStorage側で無視される)
      if (quizState.difficultyId === PRO_DIFFICULTY_ID) {
        try {
          Storage.recordFindCountryProTinyCapture(quizState.currentCountry.id);
        } catch (e) {
          console.warn("世界の国どこかな？: PRO小国記録に失敗しました", e);
        }
      }
    } else {
      // 不正解・パス・時間切れは、その後に正解位置を確認しても
      // 連続正解としては扱わない(回答確定の時点で即座に0にする)
      quizState.currentStreak = 0;
      if (!opts.livesAlreadyHandled) {
        quizState.lives = Math.max(0, quizState.lives - 1);
        quizState.lifeLostThisPlay = true;
        if (quizState.lives === 1) {
          quizState.lifeAtOneMoment = { questionNumber: quizState.currentIndex + 1, countryId: quizState.currentCountry.id };
        }
        // この分岐に来るresultは必ず"pass"か"timeout"("wrong"は常に
        // livesAlreadyHandled:trueで渡されるため、ここには来ない。
        // handleWrongTap側で既にrecordMistakeEvent("wrong")を呼んでいる)
        recordMistakeEvent(result);
      }
    }

    // 回答時間(0.01秒単位)。timer.remainingSeconds()は一時停止中の時間・
    // 地球儀読み込み待ち中の時間(タイマー自体が開始していない)を含まない
    // ため、ここでの引き算もそれらを自動的に除外した値になる。時間切れは
    // secondsLeftとして0を渡されるため、その問題の制限時間がそのまま
    // 回答時間として記録される
    const elapsedSeconds = round2(Math.min(d.seconds, Math.max(0, d.seconds - secondsLeft)));
    const points = computeScore({ result, elapsedSeconds });

    // firstTryCorrect: このトロフィー刷新で追加したフィールド。result==="correct"で
    // かつ再挑戦なし(hasMistakeThisQuestionがfalse)の場合のみtrueにする。
    // トロフィーNo.20・21・26・29・32・33・34・35(「初回正解」の連続・判定)が
    // この問題単位の記録だけから正確に判定できるようにするため(currentStreak自体は
    // 既存仕様のまま変更しない)
    const firstTryCorrect = result === "correct" && !quizState.hasMistakeThisQuestion;

    // zoomUsed: トロフィーNo.190「迷いなき一撃」用。この問題がrenderQuestion()
    // で出題されてから今この最終結果が確定するまでの間(再挑戦があればその
    // 間も含む)に、ユーザー自身のズーム操作(マウスホイール・2本指ピンチ)が
    // あったかどうか。MapModule.resetZoomTracking()は問題が変わるたびに
    // (renderQuestion()で)呼ばれているため、ここで読む値は必ず「この問題
    // だけ」のズーム有無になる
    let zoomUsed = false;
    try { zoomUsed = MapModule.wasZoomUsed(); } catch (e) { zoomUsed = false; }

    quizState.results.push({
      questionNumber: quizState.currentIndex + 1,
      countryId: quizState.currentCountry.id,
      answeredId: answeredId || null,
      result, // "correct" | "wrong" | "pass" | "timeout"
      firstTryCorrect,
      wrongAttempts: quizState.wrongAttemptsThisQuestion, // トロフィー専用プレイ記録: この問題での誤答タップ回数
      zoomUsed,
      elapsedSeconds, // 回答時間(0.01秒単位)
      secondsLeft: round2(Math.max(0, secondsLeft)), // 回答確定時の残り時間(0.01秒単位)
      points, // 得点(不正解・パス・時間切れは常に0)
      livesAfter: quizState.lives,
      streakAfter: quizState.currentStreak,
    });

    if (quizState.lives <= 0) {
      quizState.gameOver = true;
    }

    updateLivesDisplay();

    // 隠しトロフィー61種類実装(第2段階): 正解・不正解・パス・時間切れの
    // 全パターンでこの問題の最終結果が確定した直後に呼ぶ(既存36種類の
    // 判定・通知タイミングには一切影響しない、専用の呼び出し経路)
    evaluateHiddenTrophiesProgress();

    // トロフィー刷新 第3段階: No.159「地図への第一歩」・No.172「秘境への扉」は
    // 1プレイの終了を待たず、実際に正解したその瞬間に即時付与する確定仕様
    // のため、結果画面を待たずここで1回だけ判定する。他の35種は1プレイの
    // 結果が確定した時点(showResult)でまとめて判定するため、ここでは
    // 判定対象にならない(各checkがcontext.eventを見て自分の対象かどうかを
    // 判断する。例外が起きても結果表示・ゲーム進行には影響させない)。
    //
    // 全クイズモードのトロフィー通知タイミング統一(2026年追加): 獲得・保存
    // (awardIfNew)自体はこれまでと変わらずここで即時に行うが、プレイ中に
    // 通知・獲得演出を表示するとプレイの集中を妨げるため、通知はここでは
    // 出さず、TrophyModule.queuePendingTrophyNotification()で保留する。
    // 保留した通知は、結果画面への遷移が完了した直後(showResult側)か、
    // 結果画面を経由せず終了した場合はbackToCourseSelect/backToHome側で
    // まとめて表示する(どちらの経路でも通知が消失しないようにするための
    // 永続化された保留キュー。詳細はjs/trophy.js側のコメント参照)
    if (result === "correct") {
      try {
        if (typeof TrophyModule !== "undefined" && typeof TrophyModule.evaluateFindCountryAnswer === "function") {
          // 隠しトロフィー61種類実装(第1段階の追加修正): 今後の即時獲得判定
          // (例: 「このプレイ、ここまで一度もミスせずに正解した」等)が
          // 1プレイの終了を待たずここでミス履歴を参照できるよう、
          // 結果確定後のmistakeEventsをそのまま渡す
          const r = TrophyModule.evaluateFindCountryAnswer({
            difficultyId: quizState.difficultyId,
            result: "correct",
            mistakeEvents: quizState.mistakeEvents.slice(),
          });
          if (r && Array.isArray(r.awardedIds) && r.awardedIds.length) {
            TrophyModule.queuePendingTrophyNotification(r.awardedIds);
          }
        }
      } catch (e) {
        console.warn("世界の国どこかな？: 即時付与トロフィーの判定に失敗しました", e);
      }
    }

    showFeedback(result, answeredId, isNewCapture);
  }

  // ---------- このプレイを終えて結果画面へ進むべきかどうか(追加修正) ----------
  // 以前は「出題予定数まで到達したか(currentIndex+1>=sequence.length)」で
  // 判定していたが、正解数ベースのクリア条件に合わせて次の3条件のいずれかで
  // 終了する: ①ライフが尽きた、②必要な正解数に到達した、③出題対象を
  // 使い切った(安全策。実際の出題対象数と目標正解数・ライフ数の関係上、
  // 通常は起こり得ない)。showFeedback()(ボタン文言の切り替え)と
  // handleNextClick()(実際に結果画面へ進むかどうか)の両方から呼び、
  // 判定基準がずれないようにする
  function isGameFinished() {
    if (quizState.gameOver) return true;
    if (quizState.correctCount >= quizState.targetCorrectCount) return true;
    if (quizState.pool.length === 0) return true;
    return false;
  }

  // ---------- 正誤判定の表示(kind: "correct" | "wrong" | "pass" | "timeout") ----------
  function showFeedback(kind, tappedId, isNewCapture) {
    quizState.canAdvance = true; // この問題の最終結果が確定した(次へ進めてよい)
    const correctId = quizState.currentCountry.id;
    const correctName = quizState.currentCountry.name;

    const resultText = $("findcountry-quiz-result-text");
    resultText.classList.remove("hidden", "is-correct", "is-wrong");

    if (kind === "correct") {
      resultText.classList.add("is-correct");
      resultText.textContent = `✅ 正解！ ここが「${correctName}」です`;
    } else if (kind === "wrong") {
      // この分岐はライフが尽きてゲームオーバーになった最後の不正解タップの時だけ
      // 通る(ライフが残っている不正解はhandleWrongTap側で再挑戦させ、ここには
      // 来ない)。正解の国名は表示しないが、「従来どおり」地球儀上の位置は
      // 下のMapModule呼び出しで確認できるようにする(このelse ifブロックの外、
      // 既存のselectCountryForQuiz/setQuizResultHighlight呼び出しは変更しない)
      resultText.classList.add("is-wrong");
      resultText.textContent = "❌ ざんねん、まちがえだよ";
    } else if (kind === "timeout") {
      resultText.classList.add("is-wrong");
      resultText.textContent = `⏰ 時間切れ……正解は「${correctName}」でした`;
    } else {
      // 国名を含めない統一文言(第6段階確定仕様)。通常のパス・不正解確認中
      // からのパスのどちらもこの分岐を通るため、修正箇所はここ1箇所だけでよい
      resultText.classList.add("is-wrong");
      resultText.textContent = "⏭ パスしました。正解はこちら！";
    }

    // コレクション初獲得のお知らせ。正解表示の邪魔にならないよう、
    // 既存の文字列に埋め込まず独立した小さなバッジとして表示するだけに
    // とどめ、派手な演出やアニメーションは付けない(連続正解のテンポを
    // 損なわないため)
    const newBadge = $("findcountry-quiz-new-badge");
    if (kind === "correct" && isNewCapture) {
      newBadge.classList.remove("hidden");
    } else {
      newBadge.classList.add("hidden");
    }

    // 正解の位置を地球儀上で確認できるようにする。selectCountryForQuiz()を
    // {autoZoom:true}で呼び、国・地域の実際の大きさに応じた自動ズームで
    // カメラを移動しつつ、📍を強制的に表示・拡大する(情報カードは開かない)。
    // これによりバヌアツ・コモロのような固定ピン対象外の小国・島しょ地域や
    // 南極大陸でも位置を確認しやすくする。setQuizResultHighlight()で
    // 正解(緑)・実際にタップして不正解だった国(赤、タップがある場合のみ)を
    // 色分けする。色だけに頼らないよう、上記の文字・記号による表示を必ず
    // 併用する。既存の世界地図の色分け・国境線はこの間だけ一時的に変わり、
    // 次の問題・退出時に必ず元へ戻す
    MapModule.selectCountryForQuiz(correctId, { autoZoom: true });
    MapModule.setQuizResultHighlight(correctId, kind === "wrong" ? tappedId : null);

    $("findcountry-quiz-pass").classList.add("hidden");
    $("findcountry-quiz-retry").classList.add("hidden"); // 念のための後始末(通常は既にhandleRetryClickで隠れている)
    $("findcountry-quiz-hint").classList.add("hidden");
    // ゲームオーバー・目標正解数への到達の場合、まだパス等で消費した分の
    // 余力があっても(あるいは目標未達でも)ここで打ち切り、「結果を見る」に
    // 切り替える(isGameFinished参照)
    const isFinalQuestion = isGameFinished();
    const nextBtn = $("findcountry-quiz-next");
    nextBtn.textContent = isFinalQuestion ? "結果を見る" : "次の問題へ ▶";
    nextBtn.classList.remove("hidden");

    if (DEBUG_MODE) {
      $("findcountry-quiz-dev-tap").textContent = `(開発用) タップ結果: ${tappedId || "(パス/時間切れ)"}`;
    }
  }

  // ---------- タップ回答(PR #43のMapModule.setTapResultHandlerから呼ばれる) ----------
  // 海上タップ・地球儀ドラッグ・ピンチはhandleMapTap内の既存ガードで
  // この関数に到達する前に除外済みのため、ここに渡るidは必ず実在の国・地域。
  // 1問につき回答は1回だけ受け付け、回答確定後(answered===true、「もう一度
  // さがす」を待っている間も含む)の追加タップは無視して結果を変化させない
  function handleTap(tappedId) {
    if (quizState.answered) return;
    const correctId = quizState.currentCountry.id;
    if (tappedId === correctId) {
      quizState.answered = true;
      // timer.stop()を呼ぶと以降remainingSeconds()は常に0を返すため、
      // 停止"前"に残り秒数を読み取ってから止める
      const secondsLeft = timer ? timer.remainingSeconds() : 0;
      if (timer) timer.stop();
      finalizeAnswer("correct", tappedId, secondsLeft);
      return;
    }
    handleWrongTap(tappedId);
  }

  // ---------- 不正解タップの処理(第5段階後半2回目: 不正解時の再挑戦) ----------
  // 通常コース(初級/中級/上級、maxLivesFor参照)は、ライフが残っている限り同じ問題に
  // 再挑戦できる。ライフは不正解のたびに必ず1減らし、連続正解もその時点で
  // 即座に0へリセットする(再挑戦後に正解しても一発正解としては加算しない)。
  // PROはライフ1のため、この関数の最初の不正解で必ずlives<=0側の分岐へ入り、
  // 従来どおりパス不可・1ミス即ゲームオーバーの仕様を変更しない
  function handleWrongTap(tappedId) {
    quizState.hasMistakeThisQuestion = true;
    quizState.wrongAttemptsThisQuestion += 1;
    quizState.currentStreak = 0;
    quizState.lives = Math.max(0, quizState.lives - 1);
    quizState.lifeLostThisPlay = true;
    if (quizState.lives === 1) {
      quizState.lifeAtOneMoment = { questionNumber: quizState.currentIndex + 1, countryId: quizState.currentCountry.id };
    }
    // ライフが尽きてゲームオーバーになる最後の不正解タップもここで必ず
    // 記録する(この後finalizeAnswerへlivesAlreadyHandled:trueで渡るため、
    // finalizeAnswer側では記録しない。二重記録防止)
    recordMistakeEvent("wrong");
    updateLivesDisplay();

    if (quizState.lives <= 0) {
      // ライフが尽きたら、この問題を最終結果として確定する(ゲームオーバー)。
      // ライフは既にここで減らし済みのため、finalizeAnswer側では二重に
      // 減らさないようlivesAlreadyHandledを伝える。従来どおり正解位置を
      // 確認できるようにしてから結果画面へ進める(showFeedback参照)
      quizState.answered = true;
      const secondsLeft = timer ? timer.remainingSeconds() : 0;
      if (timer) timer.stop();
      finalizeAnswer("wrong", tappedId, secondsLeft, { livesAlreadyHandled: true });
      return;
    }

    showWrongRetryFeedback(tappedId);
  }

  // 不正解だがライフが残っている間の表示。正解の国名・正解のハイライト・
  // 自動ズーム・自動カメラ移動は一切行わない(再挑戦の答えを教えてしまわない
  // ようにするため)。間違えて選んだ国・地域だけを赤色で強調し、利用者が
  // 「もう一度さがす」ボタンを押すまでその状態を保持する(自動的な時間経過
  // では解除しない、手動再挑戦方式)。表示中はタップ・パスを受け付けず、
  // 制限時間タイマーも一時停止して不公平な時間消費を防ぐ
  function showWrongRetryFeedback(tappedId) {
    quizState.answered = true;
    retryFeedbackActive = true;
    applyTimerPauseState();

    const resultText = $("findcountry-quiz-result-text");
    resultText.classList.remove("hidden", "is-correct");
    resultText.classList.add("is-wrong");
    resultText.textContent = "❌ ざんねん、まちがえだよ";
    $("findcountry-quiz-new-badge").classList.add("hidden");
    $("findcountry-quiz-hint").classList.add("hidden");
    // 残りライフが2個以上なら「もう一度さがす」と並べてパスも表示する
    // (どちらを押すまでも同じ不正解確認状態を保持する)。ライフ1個なら
    // パスはライフ0=ゲームオーバーにつながり得るため表示しない
    const showPassToo = isPassAllowed();
    $("findcountry-quiz-pass").classList.toggle("hidden", !showPassToo);
    $("findcountry-quiz-wrong-actions").classList.toggle("paired", showPassToo);

    // 間違えて選んだ国・地域だけを赤色で強調する。既存のMapModule.
    // setQuizResultHighlightをそのまま再利用し、correctIdにはnullを渡すことで
    // 正解側の緑ハイライトは一切出さない。selectCountryForQuiz(自動ズーム・
    // カメラ移動・📍強制表示)は呼ばない。タップできた時点でその国はすでに
    // 画面内に表示されているため、既存のカメラ位置を不必要に変更しない
    MapModule.setQuizResultHighlight(null, tappedId);

    const retryBtn = $("findcountry-quiz-retry");
    retryBtn.classList.remove("hidden");
    retryBtn.disabled = false;

    if (DEBUG_MODE) {
      $("findcountry-quiz-dev-tap").textContent = `(開発用) タップ結果: ${tappedId}(再挑戦待ち)`;
    }
  }

  // 「もう一度さがす」ボタン。赤色ハイライトを解除し、同じ問題に再びタップ
  // できる状態に戻す。retryFeedbackActiveをこの関数の最初で即座にfalseに
  // するため、連打しても2回目以降は何もしない(二重処理防止)
  function handleRetryClick() {
    // 1. 再挑戦待ち状態かどうかを確認する(連打による二重処理防止)。この時点では
    // まだretryFeedbackActiveをfalseにしない。2〜5が1つでも失敗した場合に
    // 再挑戦待ち状態をtrueのまま保持し、利用者が再度このボタンを押して
    // やり直せるようにするため(falseにするのは、全て成功した後の最後だけ)
    if (!retryFeedbackActive) return;

    try {
      // 2. 赤色ハイライトを解除する
      MapModule.clearQuizResultHighlight();

      // 3. 不正解メッセージを消す
      const resultText = $("findcountry-quiz-result-text");
      resultText.classList.add("hidden");
      resultText.classList.remove("is-wrong");
      resultText.textContent = "";

      // 4. 「もう一度さがす」ボタンを隠し、パスボタン・ヒントなどを元に戻す
      // (パスの表示は常にisPassAllowed()基準。再挑戦自体はライフを変えないため、
      // 値自体は不正解確認中に表示していたものと変わらない)
      $("findcountry-quiz-hint").classList.remove("hidden");
      $("findcountry-quiz-wrong-actions").classList.remove("paired");
      $("findcountry-quiz-pass").classList.toggle("hidden", !isPassAllowed());
      $("findcountry-quiz-retry").classList.add("hidden");

      // 5. 同じ問題のタップ回答を再び受け付ける
      quizState.answered = false;

      // 2〜5が全て成功した場合だけ、再挑戦待ち状態を解除し、
      // 6. 残り時間からタイマーを再開する(既存の一時停止オーバーレイが
      // 表示されている場合はapplyTimerPauseState内の判定でタイマーを再開しない)
      retryFeedbackActive = false;
      applyTimerPauseState();
    } catch (e) {
      // 2〜5のいずれかで例外が発生した場合、retryFeedbackActiveをtrueのまま
      // (タイマーも一時停止したまま)にして再挑戦待ち状態を保持する。
      // ここでapplyTimerPauseStateを呼ばない(=呼ばなければタイマーは
      // 一時停止したまま変化しない)ため、「正常に再挑戦準備が完了した場合だけ
      // タイマーを再開する」が保証される。利用者は再度「もう一度さがす」を
      // 押せば、quizState.answeredがまだtrueのため誤って地球儀をタップしても
      // 回答にはならず、安全にやり直せる
      console.warn("世界の国どこかな？: 再挑戦の準備中にエラーが発生しました", e);
    }
  }

  // ---------- パスボタン(通常コースのみ。PROでは表示されず、呼び出しても無効) ----------
  // パス確定の共通処理(通常のパス・不正解確認中のパスの両方から呼ぶ)。
  // timer.remainingSeconds()は停止"前"に読む必要があるため(timer.stop()後は
  // 常に0を返す)、呼び出し元のどちらの経路でも同じ順序(読み取り→停止→確定)
  // で呼べるようにこの関数にまとめる
  function finalizeCurrentAsPass() {
    const secondsLeft = timer ? timer.remainingSeconds() : 0;
    if (timer) timer.stop();
    finalizeAnswer("pass", null, secondsLeft);
  }

  function handlePass() {
    // 見た目(.hidden)だけでなく、処理側でも残りライフ1個以下でのパスを拒否する
    // (PROは常にisPassAllowed()がfalseになるため、既存どおりパス不可のまま)
    if (!isPassAllowed()) return;

    if (retryFeedbackActive) {
      // 不正解確認中のパス。不正解タップで既に1個減ったライフから、
      // パスによってさらに1個減らす(finalizeAnswer側の既存のpass分岐が
      // 行う)。再挑戦待ち状態はここで終了し、タイマーは再開せずfinalizeCurrentAsPass
      // 内でそのまま停止させる。quizState.answeredは元からtrueのままなので
      // (showWrongRetryFeedbackで設定済み、ここでは変更しない)、連打しても
      // retryFeedbackActiveが既にfalseになっていればここには二度と入らず、
      // 下のif (quizState.answered) returnで弾かれる(二重処理防止)
      retryFeedbackActive = false;
      finalizeCurrentAsPass();
      return;
    }

    if (quizState.answered) return;
    quizState.answered = true;
    finalizeCurrentAsPass();
  }

  // ---------- 時間切れ(FindCountryTimerのonTimeoutコールバック) ----------
  // タイマー自身がonTimeoutを呼ぶ直前に必ずstop()済みのため、ここで
  // 改めてtimer.stop()を呼ぶ必要はない。時間切れ後に地球儀をタップしても
  // quizState.answered===trueによりhandleTapが無視するため、結果は変わらない。
  // 時間切れの残り秒数は必ず0として記録する
  function handleTimeUp() {
    if (quizState.answered) return; // 念のための二重発火防止
    quizState.answered = true;
    finalizeAnswer("timeout", null, 0);
  }

  // ---------- 「次の問題へ」/「結果を見る」ボタン ----------
  function handleNextClick() {
    // 回答確定前・「もう一度さがす」を待っている間はこのボタンは実際には隠れているが、
    // 念のための防御として明示的にcanAdvanceを確認する(answeredだけでは
    // 再挑戦中かどうかを区別できないため)
    if (!quizState.canAdvance) return;
    if (isGameFinished()) {
      showResult();
      return;
    }
    // 追加修正: 固定配列のインデックスを進めるのではなく、renderQuestion()
    // 自身がプールから次の国・地域を1件引いて出題する
    renderQuestion();
  }

  // ---------- 一時停止(手動ボタン・タブ切り替え/バックグラウンド移行の両方から呼ぶ) ----------
  function showPauseOverlay() {
    $("findcountry-pause-overlay").classList.remove("hidden");
    applyTimerPauseState();
  }
  function hidePauseOverlay() {
    $("findcountry-pause-overlay").classList.add("hidden");
    // 再挑戦メッセージの表示中に一時停止を解除した場合、applyTimerPauseStateが
    // retryFeedbackActiveを見てタイマーを一時停止したままにする(再挑戦メッセージ
    // 自体の表示終了はhideWrongRetryFeedback()が別途行う)
    applyTimerPauseState();
  }

  // タブ切り替え・アプリのバックグラウンド移行を検知し、自動的に一時停止する。
  // 復帰時に勝手にタイマーが進行しないよう、再開は既存の「▶ 再開」ボタンの
  // 操作だけで行う(可視化に戻ったタイミングで自動再開はしない)。
  // rAFはタブが非表示の間スロットリングされ発火しない(=onTimeoutが
  // 呼ばれない)ため、隠れる直前の時点でperformance.now()基準の正確な
  // 残り時間を確認し、既に0以下であれば時間切れを不正に回避させず
  // その場で確定させる
  function handleVisibilityChange() {
    if (!document.hidden) return;
    if (!$("screen-map").classList.contains("findcountry-mode")) return;
    if (!timer || quizState.answered || quizState.gameOver) return;
    if (timer.remainingSeconds() <= 0) {
      timer.stop();
      handleTimeUp();
    } else {
      showPauseOverlay();
    }
  }

  // ---------- 終了・戻る ----------
  async function handleQuizBackClick() {
    // 2026-12 総合品質点検第3段階(MAP-02): 終了を迷っている間(確認モーダル
    // 表示中)はタイマーを止める。地球儀(globe.gl)の初回読み込み待ちで
    // timer がまだnull(beginTimerWhenGlobeReady参照)の場合、
    // applyTimerPauseStateはここでは何もしない(nullガード)が、読み込み
    // 完了時にbeginTimerWhenGlobeReady自身がtimer.start()の直後に
    // applyTimerPauseState()を呼ぶため、その時点でquizBackConfirmOpenが
    // 真であれば直ちに一時停止される(一時停止オーバーレイと同じ既存の仕組み)
    if (quizBackConfirmOpen) return; // 連打防止
    quizBackConfirmOpen = true;
    applyTimerPauseState();
    const ok = await showConfirm("「世界の国どこかな？」を終了しますか？");
    quizBackConfirmOpen = false;
    if (!ok) {
      // 手動一時停止・再挑戦待ちが別途継続中であればそちらを優先し、
      // どちらも解消していれば残り時間から再開する
      applyTimerPauseState();
      return;
    }
    backToCourseSelect();
  }

  // 全クイズモードのトロフィー通知タイミング統一(2026年追加): 結果画面を
  // 経由せずにプレイを終了する経路(このファイルのbackToCourseSelect)でも、
  // プレイ中に保留された通知(TrophyModule側の永続キュー)を消失させない
  // ための共通処理。既存のnotifyNonQuizTrophyAward(js/app.js)にそのまま
  // 委譲するため、表示中の演出があれば既存のキュー機構で順番に処理される。
  // 画面遷移(showScreen)が完了した後に呼ぶことで、戻り先画面の記憶
  // (nonQuizAwardReturnScreenId)が正しく今の画面になる
  function flushPendingTrophyNotificationsIfAny() {
    try {
      if (typeof TrophyModule === "undefined" || typeof TrophyModule.drainPendingTrophyNotifications !== "function") return;
      const ids = TrophyModule.drainPendingTrophyNotifications();
      if (ids.length) {
        document.dispatchEvent(new CustomEvent("trophymodule:non-quiz-award", { detail: { ids } }));
      }
    } catch (e) {
      console.warn("世界の国どこかな？: 保留中トロフィー通知の表示に失敗しました", e);
    }
  }

  function backToCourseSelect() {
    leaveFindCountryMapMode();
    if (selection.difficultyId === PRO_DIFFICULTY_ID || !selection.difficultyId) {
      // 念のためPRO解放状態を最新に再描画してから表示する
      renderDifficultyScreen();
      showScreen("screen-findcountry-difficulty");
    } else {
      renderCountScreen(selection.difficultyId);
      showScreen("screen-findcountry-count");
    }
    flushPendingTrophyNotificationsIfAny();
  }

  function backToHome() {
    leaveFindCountryMapMode();
    showScreen("screen-top");
    flushPendingTrophyNotificationsIfAny();
  }

  // ---------- 結果画面(今回のプレイの実際の回答結果を集計して表示) ----------
  // 追加修正: TOP5に入った場合、結果画面を表示する前に名前入力画面を挟む。
  // そのため、この関数は「集計・12コースクリア記録・TOP5判定」までを
  // 同期的に行い、実際に画面へ描画するrenderResultScreen()の呼び出しだけを
  // (TOP5の場合は名前入力後まで)遅らせる構成にする
  function showResult() {
    // 「結果を見る」の連打等でこの関数が多重に呼ばれても、集計・保存処理は
    // 必ず1回だけ実行する(2回目以降は即座に無視する。画面遷移は既に
    // 1回目の呼び出しで行われているため、何もしなくてよい)
    if (quizState.resultShown) return;
    quizState.resultShown = true;

    leaveFindCountryMapMode();
    const d = difficultyById(quizState.difficultyId);
    const maxLives = maxLivesFor(quizState.difficultyId);
    const target = quizState.targetCorrectCount; // クリアに必要な正解数(通常:5/10/20/30、PRO:216)
    const answered = quizState.results.length; // 実際に確定した回答数(パス・時間切れ・再挑戦の末の正解/不正解を含む)
    const correctCount = quizState.correctCount;
    const rate = answered > 0 ? Math.round((correctCount / answered) * 100) : 0;
    const totalPoints = quizState.results.reduce((sum, r) => sum + r.points, 0);
    // 平均回答時間は実際に確定した回答履歴(quizState.results)のみを対象にする
    // (不正解・パス・時間切れも含める。ゲームオーバーで打ち切られた分や、
    // 再挑戦の途中経過はそもそもquizState.resultsに積まれないため分母に
    // 含まれない。再挑戦の末の正解/不正解は、その問題の「最終結果」として
    // 1件だけ記録されるため二重計上もされない)
    const avgElapsed = answered > 0
      ? quizState.results.reduce((sum, r) => sum + r.elapsedSeconds, 0) / answered
      : 0;
    const isProComplete = isProCompleteRun({
      difficultyId: quizState.difficultyId,
      gameOver: quizState.gameOver,
      answered,
      correctCount,
      totalCount: d.count,
    });
    // 追加修正: 出題数ではなく正解数(correctCount>=target)でクリアを判定する
    const isNormalClear = isNormalCourseClear({
      difficultyId: quizState.difficultyId,
      gameOver: quizState.gameOver,
      correctCount,
      targetCorrectCount: target,
    });

    // 12コースのクリア記録(第6段階)は、ランキングのTOP5判定・名前入力の
    // 有無とは完全に独立して、1プレイにつき必ず1回だけ記録する
    let proUnlockJustHappened = false;
    // ノーミスの正式定義: 開始から終了まで一度もライフが減らないこと。
    // 以前はresults全件が"correct"かどうかで判定していたが、不正解→再挑戦→
    // 正解の問題は最終結果だけが"correct"として記録される(再挑戦中の不正解は
    // results[]に残らない)ため、ライフを1個以上失っていても誤ってノーミス
    // 扱いになる不具合があった。lifeLostThisPlay(ライフが減った瞬間に必ず
    // trueになり、再挑戦で正解してもfalseへ戻らないフラグ)を直接見ることで、
    // 見た目のresults[]に依存せず正しく判定する。ノーミス系トロフィー
    // (No.176「パーフェクトナビ」・177「地図の精密機械」・185「地球の支配者」・
    // 186「光速の地理学者」)の判定だけに使い、既存のクリア記録・ランキング・
    // PRO解放条件(isNormalClear/isProComplete、どちらもノーミスを要件にしない)
    // には影響しない
    const noMistakes = quizState.results.length > 0 && !quizState.lifeLostThisPlay;
    // ノーミスクリア: ノーミス状態で、かつこのプレイがクリア条件(通常コースの
    // 正解数到達、またはPRO全216問完全正解)を実際に満たしたこと。ノーミスの
    // まま力尽きて終了した場合(ゲームオーバー・出題対象を使い切った場合)は
    // クリアではないため含めない
    const noMissClear = noMistakes && (isNormalClear || isProComplete);
    // 満点クリア: ノーミスクリアの上で、すべての正解が1,000点(3.00秒以内の
    // 回答)だったこと。ノーミスが成立している時点で全結果が"correct"である
    // ことは保証されるため、ここではpointsだけを追加で確認すればよい
    const perfectClear = noMissClear && quizState.results.every((r) => r.points === 1000);
    // ゲーム終了理由。中断(backToCourseSelect/backToHome)はshowResult()自体を
    // 呼ばないため、この3値のうち"abandoned"はここには現れない(中断の記録は
    // 「クリア扱いにしない」という既存仕様どおり、そもそも何も保存・判定しない)
    const endReason = (isNormalClear || isProComplete) ? "clear" : (quizState.gameOver ? "gameover" : "pool_exhausted");
    // テスト専用(本番コードからは一切呼ばれない): ノーミス/ノーミスクリア/
    // 満点クリアの3区分と終了理由・ライフ1到達タイミングを、DOM/Storageの
    // 副作用を経由せず直接確認できるようにするためのスナップショット
    lastPlayRecordForTest = {
      noMistakes, noMissClear, perfectClear, endReason,
      lifeAtOneMoment: quizState.lifeAtOneMoment,
      mistakeEvents: quizState.mistakeEvents.slice(),
      results: quizState.results.slice(),
      hiddenAwardedIdsThisPlay: quizState.hiddenAwardedIdsThisPlay.slice(),
    };
    // ゲーム結果シェア(第2弾、js/gameshare.js)用のスナップショット。
    // ランキング登録(Storage.submitFindCountryRecord)に渡す値と同じ
    // 計算結果をそのまま使い、シェア専用の別計算は持ち込まない。
    // 中断(backToCourseSelect/backToHome)はshowResult()自体を呼ばないため、
    // このスナップショットも中断時には作られない(シェアボタンのある
    // 結果画面自体に到達しないため、既存仕様どおり未クリアをクリアとして
    // シェアすることはできない)
    lastPlayResultForShare = {
      difficultyId: quizState.difficultyId,
      questionCount: quizState.difficultyId === PRO_DIFFICULTY_ID ? null : target,
      score: totalPoints,
      correctCount,
      answeredCount: answered,
      avgElapsedSeconds: round2(avgElapsed),
      maxStreak: quizState.maxStreak,
      perfectClear, endReason, isProComplete,
      playedAt: new Date().toISOString(),
    };
    if (isNormalClear) {
      try {
        const courseKey = Storage.findCountryCourseKey(quizState.difficultyId, target);
        proUnlockJustHappened = Storage.markFindCountryCourseCleared(courseKey).justUnlockedPro;
        // トロフィーNo.27「地球の支配者」用: 通常クリア記録とは別の専用キーに
        // ノーミスクリアだけを記録する(既存のクリア記録・PRO解放判定には影響しない)
        if (noMistakes) {
          Storage.markFindCountryCourseNoMissCleared(courseKey);
        }
      } catch (e) {
        console.warn("世界の国どこかな？: コースクリア記録の保存に失敗しました", e);
      }
    }
    // トロフィー刷新 第2段階: ランキングTOP5判定・名前入力の有無に関係なく、
    // このプレイの結果(正解数・連続正解・クリア判定等)が確定した時点で
    // 必ず1回だけ新トロフィーシステム(js/trophy.js)の判定を呼ぶ。
    // 例外が起きても既存の結果画面・ランキング・12コースクリア記録には
    // 一切影響しないよう必ずtry/catchで囲む
    let findCountryTrophyAwardedIds = [];
    try {
      if (typeof TrophyModule !== "undefined") {
        const r = TrophyModule.evaluateFindCountryResult({
          difficultyId: quizState.difficultyId,
          correctCount,
          answered,
          target,
          maxLives,
          maxStreak: quizState.maxStreak,
          isNormalClear,
          isProComplete,
          noMistakes,
          // 隠しトロフィー61種類実装(第1段階)で追加した判定基盤。現時点では
          // どのcheck()もまだ参照しないが、将来の定義から同じ呼び出し1箇所
          // (このevaluateFindCountryResult)経由で使えるよう、ここで先に揃えておく
          noMissClear,
          perfectClear,
          endReason,
          lifeAtOneMoment: quizState.lifeAtOneMoment,
          // 隠しトロフィー61種類実装(第1段階の追加修正): ライフが減った
          // 出来事の時系列履歴(発生順序・問題番号・国ID・種類・発生後の
          // 残りライフ)。results[]とは異なり、同じ問題での複数回の誤答や、
          // 再挑戦で正解した問題の誤答も1件も欠けずそのまま含む
          mistakeEvents: quizState.mistakeEvents.slice(),
          gameOver: quizState.gameOver,
          results: quizState.results.slice(),
        });
        if (r && Array.isArray(r.awardedIds)) findCountryTrophyAwardedIds = r.awardedIds;
      }
    } catch (e) {
      console.warn("世界の国どこかな？: トロフィー判定に失敗しました(結果には影響しません)", e);
    }

    // 隠しトロフィー61種類実装の修正: プレイ中はevaluateHiddenTrophiesProgress()
    // (finalizeAnswer()から回答確定ごとに呼ばれる)によって判定・即時保存だけを
    // 行い、quizState.hiddenAwardedIdsThisPlayに積んでいるだけで、結果確定時の
    // 通知配列(findCountryTrophyAwardedIds)には一度も合流していなかった。
    // 正式なクリア・ゲームオーバーで結果が確定したこの時点(showResult()は
    // 中断時には呼ばれない)で、既存35種類の通知idと合流し、Setで重複を
    // 除去してから既存の1回の獲得演出通知にまとめて渡す。この合流以外は
    // 一切変更していないため、既存36種類・その他のトロフィーの通知タイミング・
    // 内容には影響しない
    findCountryTrophyAwardedIds = Array.from(
      new Set([...findCountryTrophyAwardedIds, ...quizState.hiddenAwardedIdsThisPlay])
    );

    // 全クイズモードのトロフィー通知タイミング統一(2026年追加):
    // finalizeAnswer()でプレイ中に即時付与されたNo.159・172等(獲得・保存は
    // 既に完了済み)は、通知だけをTrophyModule側の保留キューに積んでおいた。
    // 結果画面へ切り替わる直前のこの時点でキューを取り出し(drainのため
    // キューは空になる)、既存35種類・隠しトロフィーと合流して1回の通知に
    // まとめる。重複除去は既存のSetによる合流・notifyNonQuizTrophyAward側の
    // 両方で行われるため、二重に通知されることはない
    try {
      if (typeof TrophyModule !== "undefined" && typeof TrophyModule.drainPendingTrophyNotifications === "function") {
        const pendingIds = TrophyModule.drainPendingTrophyNotifications();
        if (pendingIds.length) {
          findCountryTrophyAwardedIds = Array.from(new Set([...findCountryTrophyAwardedIds, ...pendingIds]));
        }
      }
    } catch (e) {
      console.warn("世界の国どこかな？: 保留中トロフィー通知の取得に失敗しました(結果には影響しません)", e);
    }

    const resultCtx = {
      d, maxLives, target, answered, correctCount, rate, totalPoints, avgElapsed,
      isProComplete, isNormalClear, proUnlockJustHappened, findCountryTrophyAwardedIds,
    };

    // プロフィール機能 第2段階: 名前入力画面を廃止し、プレイ中のプロフィール
    // (quizState.ownerProfileId、開始時点で固定済み)で自動登録する。
    // まず保存前のプレビュー(Storage.previewFindCountryRank)で「TOP5に
    // 入るか」だけを先に判定する。入らない場合は何も保存せず(非TOP5の
    // 記録はもともと保持しない)、そのまま結果画面を表示する
    const courseKey = Storage.findCountryCourseKey(
      quizState.difficultyId,
      quizState.difficultyId === PRO_DIFFICULTY_ID ? null : target
    );
    const playedAt = new Date().toISOString();
    const roundedAvg = round2(avgElapsed);
    let previewRank = null;
    try {
      previewRank = Storage.previewFindCountryRank(courseKey, { score: totalPoints, avgElapsedSeconds: roundedAvg, playedAt });
    } catch (e) {
      previewRank = null;
    }

    // previewRankがnull(TOP5に入らない)、またはownerProfileIdが取得できて
    // いない(ProfileModule未定義等、想定外の状況)場合は、ランキングへの
    // 登録を一切試みずそのまま結果画面を表示する。
    // 複数タブ対策(セクション12「削除済みプロフィールからの登録防止」):
    // プレイ中に別のタブでこのプロフィール自体が削除されていた場合、
    // ProfileModule.getProfileById()がnullを返すため、ここで検知して
    // 登録を拒否する(削除済みのプロフィールID宛てに新しい記録が
    // 作られてしまう事故を防ぐ)
    const ownerStillExists = typeof ProfileModule !== "undefined" && typeof ProfileModule.getProfileById === "function"
      && !!ProfileModule.getProfileById(quizState.ownerProfileId);
    if (!previewRank || !quizState.ownerProfileId || !ownerStillExists) {
      quizState.lastRank = null;
      renderResultScreen(resultCtx);
      return;
    }

    // 名前の入力を待たず、この時点で直ちに自動登録する(利用者の操作を
    // 挟まないため、previewFindCountryRankとsubmitFindCountryRecordの間に
    // 他の処理が割り込む余地がなく、「名前入力中に他の記録が割り込んで
    // 順位が変わる」心配自体が無くなった)
    let rank = null;
    try {
      rank = Storage.submitFindCountryRecord({
        difficultyId: quizState.difficultyId,
        questionCount: quizState.difficultyId === PRO_DIFFICULTY_ID ? null : target,
        score: totalPoints,
        correctCount,
        answeredCount: answered,
        avgElapsedSeconds: roundedAvg,
        maxStreak: quizState.maxStreak,
        playedAt,
        profileId: quizState.ownerProfileId,
      });
    } catch (e) {
      console.warn("世界の国どこかな？: ランキング記録の保存に失敗しました", e);
    }
    quizState.lastRank = rank;

    // 保存に失敗した場合(容量超過・他タブとの競合が解消しなかった場合等)は、
    // 「保存に成功したと表示しない」確定仕様どおり、ランクイン演出を出さずに
    // 直接結果画面を表示する
    if (!rank) {
      renderResultScreen(resultCtx);
      return;
    }

    // TOP5入賞・保存成功: ランクイン演出画面を経由してから結果画面を表示する
    // (旧・名前入力画面と同じ画面遷移の位置。既存のトロフィー獲得演出は
    // 従来どおり結果画面の表示後に続けて通知されるため、表示順序は変わらない)
    const courseLabel = quizState.difficultyId === PRO_DIFFICULTY_ID
      ? `${d.icon} ${d.label}`
      : `${d.icon} ${d.label}・${target}問`;
    showRankInScreen({ rank, score: totalPoints, courseLabel }, () => {
      renderResultScreen(resultCtx);
    });
  }

  // 実際に結果画面のDOMへ反映してから表示する(showResult()から、TOP5で
  // なければ即座に、TOP5なら名前入力後に呼ばれる)
  function renderResultScreen(ctx) {
    const { d, maxLives, target, answered, correctCount, rate, totalPoints, avgElapsed, isProComplete, isNormalClear, proUnlockJustHappened, findCountryTrophyAwardedIds } = ctx;

    // プロフィール背景活用拡張: アクティブなプロフィールの国別背景(無ければ
    // 既定の地球背景)を、既存のスコア等と同じこの描画関数内で再描画する。
    // 通常クリア・ゲームオーバー(ライフ切れ)・出題対象を使い切った終了・
    // PRO完全制覇・ランクイン演出経由(showRankInScreen→renderResultScreen)の
    // いずれの経路もすべてこの関数を通るため、個別に呼び出しを追加する
    // 必要はない(中断(backToCourseSelect/backToHome)はこの結果画面自体に
    // 到達しないため、既存仕様どおり背景の更新対象にもならない)
    if (typeof ProfileModule !== "undefined" && typeof ProfileModule.applyActiveCountryBackgroundLayer === "function") {
      ProfileModule.applyActiveCountryBackgroundLayer($("findcountry-result-visual-bg"));
    }

    $("findcountry-result-title").textContent = quizState.gameOver
      ? "ゲームオーバー"
      : isProComplete
        ? "完全制覇！"
        : "結果発表";

    const gameoverNote = $("findcountry-result-gameover-note");
    if (quizState.gameOver) {
      // ライフは不正解だけでなくパス・時間切れでも減るため、難易度別の
      // 最大ライフ数を使った「○回間違えたため」という表現は実際のプレイ
      // 内容と一致しない場合がある。難易度に関わらず同じ文言に統一する
      gameoverNote.textContent = "❤️ ライフがなくなったため、ゲームオーバー！";
      gameoverNote.classList.remove("hidden");
    } else {
      gameoverNote.classList.add("hidden");
      gameoverNote.textContent = "";
    }

    const completeNote = $("findcountry-result-complete-note");
    if (isProComplete) {
      completeNote.textContent = `🎉 PRO ${d.count}問すべてに正解しました！`;
      completeNote.classList.remove("hidden");
    } else {
      completeNote.classList.add("hidden");
      completeNote.textContent = "";
    }

    // 通常コース(初級/中級/上級)をクリアした場合、正解数よりコースクリアを
    // 中心に表示する(追加修正: 出題数ではなく正解数がtargetに到達したかで判定)
    const clearNote = $("findcountry-result-clear-note");
    if (isNormalClear) {
      clearNote.textContent = `🎉 ${target}問コースクリア！`;
      clearNote.classList.remove("hidden");
    } else {
      clearNote.classList.add("hidden");
      clearNote.textContent = "";
    }

    $("findcountry-result-course").textContent = `${d.icon} ${d.label}`;
    $("findcountry-result-planned").textContent = `予定問題数：${target}問`;
    $("findcountry-result-answered").textContent = `実際の回答数：${answered}問`;
    $("findcountry-result-score-fraction").textContent = `${answered}問中${correctCount}問正解！`;
    $("findcountry-result-rate").textContent = `正答率 ${rate}%`;
    $("findcountry-result-points").textContent = `合計得点 ${totalPoints}点`;
    $("findcountry-result-avg-time").textContent = `平均回答時間 ${avgElapsed.toFixed(2)}秒`;
    $("findcountry-result-streak").textContent = `最大連続正解 ${quizState.maxStreak}`;
    $("findcountry-result-lives").textContent =
      `残りライフ ${"❤️".repeat(Math.max(0, quizState.lives))}${"🤍".repeat(Math.max(0, maxLives - quizState.lives))}`;

    const rankBadge = $("findcountry-result-rank-badge");
    if (quizState.lastRank) {
      rankBadge.textContent = `🏆 このコースで第${quizState.lastRank}位にランクインしました！`;
      rankBadge.classList.remove("hidden");
    } else {
      rankBadge.classList.add("hidden");
      rankBadge.textContent = "";
    }

    // 12コース目をクリアした直後(この呼び出しで初めて解放された場合)だけ、
    // PRO解放のお知らせを表示する。justUnlockedProは解放が初めて成立した
    // その1回だけtrueになるため、再表示されることはない
    const proUnlockNote = $("findcountry-result-pro-unlock-note");
    if (proUnlockJustHappened) {
      proUnlockNote.textContent = "🎊 12コースクリア！ PROモードが解放されました！";
      proUnlockNote.classList.remove("hidden");
    } else {
      proUnlockNote.classList.add("hidden");
      proUnlockNote.textContent = "";
    }

    showScreen("screen-findcountry-result");

    // トロフィー刷新 第3段階: このプレイの結果確定で新規に成立したトロフィー
    // (No.1・14の即時付与分を除く、1プレイの最終結果だけで判定できる35種)を、
    // 結果画面に切り替わった直後に通知する。既存のnotifyNonQuizTrophyAward
    // (js/app.js)が「現在の画面」を戻り先として記憶するため、画面が
    // screen-findcountry-resultに切り替わった後に呼ぶ必要がある(先に呼ぶと
    // 戻り先がまだ地図画面のままになってしまう)。idごとの重複表示防止は
    // 既存のnotifyNonQuizTrophyAward側で行われるため、finalizeAnswer側で
    // 既に即時付与されたNo.1・14がここで再度渡っても二重に表示されない
    if (Array.isArray(findCountryTrophyAwardedIds) && findCountryTrophyAwardedIds.length) {
      document.dispatchEvent(new CustomEvent("trophymodule:non-quiz-award", { detail: { ids: findCountryTrophyAwardedIds } }));
    }
  }

  // ---------- ランキングTOP5入賞時のランクイン演出(プロフィール機能第2段階) ----------
  // 名前入力画面を廃止した代わりに、同じ画面遷移の位置(クイズ終了後・
  // 結果画面の直前、TOP5に入った場合だけ)で、登録されたプロフィールの
  // 名前・国旗・順位・得点・対象コースを見せる演出画面を表示する。
  // この時点では既に保存は完了しているため、入力や再試行の余地はなく、
  // 「結果を見る」を押すだけで結果画面へ進む
  let rankInContinueHandler = null;
  let rankInBusy = false; // 「結果を見る」連打によるハンドラーの二重実行を防止する

  function showRankInScreen(ctx, onContinue) {
    rankInContinueHandler = onContinue;
    rankInBusy = false;

    // quizState.ownerProfileId(プレイ開始時点で固定したプロフィールID)で
    // 必ず引く。ProfileModule.getActiveProfile()を呼び直すと、別タブで
    // アクティブプロフィールが切り替わっていた場合に実際にプレイしていない
    // プロフィールの情報を表示してしまう事故につながる
    const ownerProfile = (typeof ProfileModule !== "undefined" && typeof ProfileModule.getProfileById === "function")
      ? ProfileModule.getProfileById(quizState.ownerProfileId)
      : null;
    const flagImg = $("findcountry-rankin-flag");
    const flagNeutral = $("findcountry-rankin-flag-neutral");
    const nameEl = $("findcountry-rankin-name");
    if (ownerProfile) {
      const flagEntry = (typeof ProfileModule !== "undefined" && typeof ProfileModule.flagEntry === "function")
        ? ProfileModule.flagEntry(ownerProfile.flagId)
        : null;
      if (flagEntry && flagImg && flagNeutral) {
        flagImg.src = flagEntry.flag;
        flagImg.alt = "";
        flagImg.classList.remove("hidden");
        flagNeutral.classList.add("hidden");
      } else if (flagImg && flagNeutral) {
        flagImg.classList.add("hidden");
        flagNeutral.classList.remove("hidden");
      }
      if (nameEl) nameEl.textContent = ownerProfile.name;
    } else {
      // プロフィールが見つからない(削除済み等、想定外の状況)場合の保険。
      // 国旗を推測で補わず、中立的なアイコンにとどめる
      if (flagImg && flagNeutral) {
        flagImg.classList.add("hidden");
        flagNeutral.classList.remove("hidden");
      }
      if (nameEl) nameEl.textContent = "プレイヤー";
    }
    $("findcountry-rankin-rank-text").textContent = `第${ctx.rank}位`;
    $("findcountry-rankin-score").textContent = `${ctx.score}点`;
    $("findcountry-rankin-course").textContent = ctx.courseLabel;
    // マージ前UI修正: ランキング一覧(rank-1/2/3)と同じ金・銀・銅の
    // 配色をランクイン演出画面にも適用する。4位・5位は特別な装飾を
    // 付けず通常表示のままにする(既存クラスを一旦すべて外してから、
    // 該当する順位のクラスだけを付け直す)
    const rankinPanel = document.querySelector(".findcountry-rankin-panel");
    if (rankinPanel) {
      rankinPanel.classList.remove("rankin-tier-1", "rankin-tier-2", "rankin-tier-3");
      if (ctx.rank >= 1 && ctx.rank <= 3) rankinPanel.classList.add(`rankin-tier-${ctx.rank}`);
    }
    showScreen("screen-findcountry-rankin");
  }

  function handleRankInContinue() {
    if (rankInBusy) return; // 連打防止(1回目の処理が終わるまで以降は無視)
    rankInBusy = true;
    const handler = rankInContinueHandler;
    rankInContinueHandler = null;
    if (handler) handler();
  }

  // ---------- ランキング画面(第5段階前半) ----------
  // 画面遷移をまたいで保持する「いまランキング画面で見ているコース」。
  // 初期値は初級・5問。難易度選択画面からの入口ではこの値(または前回見た
  // コース)をそのまま使い、結果画面からの入口では直前にプレイしたコースに
  // 上書きしてから開く
  const rankingSelection = { difficultyId: "beginner", questionCount: QUESTION_COUNTS[0] };

  function openRankingScreen(difficultyId, questionCount) {
    if (difficultyId) {
      rankingSelection.difficultyId = difficultyId;
      rankingSelection.questionCount = difficultyId === PRO_DIFFICULTY_ID ? null : questionCount;
    }
    // ネームフレーム(第4段階)の箱サイズ計算(applyRankingNameFrameSizing)が
    // 行の実際の幅(clientWidth)を使うため、画面がまだ非表示(display:none)の
    // ままrenderRankingScreen()を呼ぶと幅が0になり正しく計算できない
    // (js/myprofile.js MyProfileModule.open()と同じ理由の修正)。
    // showScreen()を先に呼んでから描画する
    showScreen("screen-findcountry-ranking");
    renderRankingScreen();
  }

  function renderRankingScreen() {
    renderRankingDifficultyTabs();
    renderRankingCountTabs();
    renderRankingList();
  }

  function renderRankingDifficultyTabs() {
    const wrap = $("findcountry-ranking-difficulty-tabs");
    wrap.innerHTML = "";
    DIFFICULTIES.forEach((d) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "findcountry-ranking-tab" + (d.id === rankingSelection.difficultyId ? " active" : "");
      btn.textContent = `${d.icon} ${d.label}`;
      btn.addEventListener("click", () => {
        rankingSelection.difficultyId = d.id;
        if (d.id === PRO_DIFFICULTY_ID) {
          rankingSelection.questionCount = null;
        } else if (!rankingSelection.questionCount) {
          rankingSelection.questionCount = QUESTION_COUNTS[0];
        }
        renderRankingScreen();
      });
      wrap.appendChild(btn);
    });
  }

  function renderRankingCountTabs() {
    const wrap = $("findcountry-ranking-count-tabs");
    wrap.innerHTML = "";
    if (rankingSelection.difficultyId === PRO_DIFFICULTY_ID) {
      wrap.classList.add("hidden");
      return;
    }
    wrap.classList.remove("hidden");
    QUESTION_COUNTS.forEach((count) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "findcountry-ranking-tab" + (count === rankingSelection.questionCount ? " active" : "");
      btn.textContent = `${count}問`;
      btn.addEventListener("click", () => {
        rankingSelection.questionCount = count;
        renderRankingScreen();
      });
      wrap.appendChild(btn);
    });
  }

  function formatRankingDate(isoString) {
    const dt = new Date(isoString);
    if (Number.isNaN(dt.getTime())) return "—";
    const pad = (n) => String(n).padStart(2, "0");
    return `${dt.getFullYear()}/${pad(dt.getMonth() + 1)}/${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
  }

  // プロフィール機能 第2段階: 国旗が不明/未確定の記録(名前入力方式の
  // 旧形式の記録、または何らかの理由でプロフィールが見つからない新形式の
  // 記録)に使う、中立的なプレイヤーアイコン。国旗を推測して設定しない
  // 確定仕様どおり、常にこの同じアイコンにする(プロフィール作成画面の
  // 「プレイヤー名」ラベルと同じ、国・地域に依存しない人物アイコン)
  const FINDCOUNTRY_RANK_NEUTRAL_ICON_SVG =
    `<svg class="icon-svg findcountry-rank-flag-neutral-svg" viewBox="0 0 24 24" aria-hidden="true">` +
    `<circle cx="12" cy="8" r="3.4" fill="none" stroke="currentColor" stroke-width="2"></circle>` +
    `<path d="M5 20c0-3.6 3.1-6.2 7-6.2s7 2.6 7 6.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path>` +
    `</svg>`;

  // レコードの表示用情報(現在の名前・国旗の有無)を解決する。
  // - profileIdを持つ新形式: ProfileModuleから現在の名前・国旗を取得する
  //   (名前変更・国旗変更が過去のランキング表示にも反映される理由)。
  //   プロフィールが見つからない場合(想定外。削除時は本来このIDの記録も
  //   一緒に削除されるはずのため発生しないが、万一に備えた保険)は、
  //   国旗を推測せず中立アイコン+汎用ラベルにする
  // - nameを持つ旧形式: 入力時の表示名をそのまま使い、国旗は常に中立アイコン
  function resolveFindCountryRankDisplay(record) {
    if (typeof record.profileId === "string" && record.profileId) {
      const profile = (typeof ProfileModule !== "undefined" && typeof ProfileModule.getProfileById === "function")
        ? ProfileModule.getProfileById(record.profileId)
        : null;
      if (profile) {
        const flagEntry = (typeof ProfileModule !== "undefined" && typeof ProfileModule.flagEntry === "function")
          ? ProfileModule.flagEntry(profile.flagId)
          : null;
        // ネームフレーム(第4段階): recordにフレームIDを保存するのではなく、
        // 表示のたびに「そのプロフィールが現在装備しているフレーム」を
        // ここで都度解決する。装備を変更した後にランキングの過去の記録にも
        // 最新のフレームが反映されるようにするため(要件どおり)。保存済みの
        // フレームが万一不正・未解放になっていても(プロフィール間の
        // 使い回し等は起きない設計だが、念のため)、解放済みの場合だけ使う。
        // 解放判定は「記録を持つプロフィール自身」の獲得状況で行う(閲覧中の
        // プロフィールの獲得状況で判定すると、他のプレイヤーが正当に装備した
        // フレームが閲覧者の未獲得を理由に表示されなかったため)
        const frameDef = (profile.nameFrameId && typeof NameFrameModule !== "undefined"
          && typeof NameFrameModule.isUnlockedForProfile === "function"
          && NameFrameModule.isUnlockedForProfile(profile.nameFrameId, profile.id))
          ? NameFrameModule.getDefinition(profile.nameFrameId)
          : null;
        return {
          name: profile.name, flagSrc: flagEntry ? flagEntry.flag : null,
          frameImage: frameDef ? frameDef.image : null, frameId: frameDef ? frameDef.frameId : null,
        };
      }
      return { name: "(不明なプレイヤー)", flagSrc: null, frameImage: null, frameId: null };
    }
    return { name: record.name || "ななし", flagSrc: null, frameImage: null, frameId: null };
  }

  // ネームフレーム(第4段階)のランキング行への反映。マイプロフィール画面
  // (renderNameFrame/fitNameTextForFrame、js/myprofile.js)と同じ考え方で、
  // フレーム画像の縦横比(10:3)を保ったまま、名前の実測幅に収まる最小限の
  // 箱の大きさを決める。箱は行の空き幅(maxWidthPx)を超えないようにし、
  // 超える場合だけフォントサイズを縮めて箱を縮小する(改行はしない)。
  // 呼び出し元でrow(DOM上に追加済み)のサイズが確定してから呼ぶこと。
  // 2026-12改修: NameFrameModule.getEffectiveBoxFit(既存textArea+
  // textAreaVariants.short/longの3候補から、実際の名前・maxWidthPxで最大の
  // フォントサイズになる候補を選ぶ)を1回だけ呼び、安全表示領域のCSS変数・
  // 箱サイズ・フォントサイズを同じ結果から一致させて設定する

  // NameFrameModule側のフレーム画像の縦横比(720:216=10:3)と同じ定数。
  // js/nameframes.jsのFRAME_ASPECT_HEIGHT_RATIOは非公開(exportされて
  // いない)ため、箱の高さ上限を幅の上限に変換するためだけにここで
  // 同じ値を再定義する(画像仕様自体を変更しない限り値がずれることはない)
  const RANKING_FRAME_ASPECT_HEIGHT_RATIO = 0.3;
  // 480px以下の狭い画面幅でネームフレームが専用の全幅行になる場合、
  // 箱の高さがこの上限(px)を超えないよう、幅の上限を連動して絞る。
  // 全100種類を機械的に検証し、この上限なら短い名前の箱が不必要に
  // 肥大化せず、8〜12文字名のはみ出しもごく一部の極端な余白を持つ
  // フレーム(別途引き継ぎ)を除き解消することを確認済み
  const RANKING_FULLWIDTH_HEIGHT_CAP_PX = 80;

  // 名前欄に使える幅(maxWidthPx)を、画面幅に応じて算出する。
  // 通常(デスクトップ・タブレット、mainElが従来どおりflex表示)は、
  // 既存どおりmainEl.clientWidthをそのまま使う(820px以上の表示は
  // 一切変更しない)。480px以下の狭い画面幅では、CSS側でmainElを
  // display:contentsにしてネームフレームだけを専用の全幅行として
  // 配置し直す(【ランキング画面のネームフレーム安全領域はみ出し対策】
  // css/findcountry.css参照)。この場合はmainEl自身の幅が0になるため、
  // 代わりに行(row)自身のpaddingを除いた幅を使い、箱の高さが際限なく
  // 伸びないよう高さ上限も適用する
  function rankingNameFrameWidthBudget(row, mainEl) {
    const isFullWidthRow = !mainEl || getComputedStyle(mainEl).display === "contents";
    if (!isFullWidthRow) {
      return { maxWidthPx: mainEl.clientWidth, heightCapPx: null };
    }
    const rowStyle = getComputedStyle(row);
    const padLeft = parseFloat(rowStyle.paddingLeft) || 0;
    const padRight = parseFloat(rowStyle.paddingRight) || 0;
    const rowAvailable = Math.max(0, row.clientWidth - padLeft - padRight);
    return { maxWidthPx: rowAvailable, heightCapPx: RANKING_FULLWIDTH_HEIGHT_CAP_PX };
  }

  function applyRankingNameFrameSizing(row, wrapEl, nameEl, frameId, mainEl) {
    if (!wrapEl || !nameEl || typeof NameFrameModule === "undefined") return;
    const name = nameEl.textContent;
    const fontFamily = getComputedStyle(nameEl).fontFamily;
    const hardCapWidthPx = 320; // 行幅が広いPCでも間延びしすぎない上限
    const { maxWidthPx, heightCapPx } = rankingNameFrameWidthBudget(row, mainEl);
    let effectiveMax = Math.min(maxWidthPx || hardCapWidthPx, hardCapWidthPx);
    if (heightCapPx) {
      effectiveMax = Math.min(effectiveMax, heightCapPx / RANKING_FRAME_ASPECT_HEIGHT_RATIO);
    }

    // 箱の大きさ・フォントサイズ・安全表示領域の選定は、マイプロフィール
    // 画面と共通のNameFrameModule.getEffectiveBoxFit(js/nameframes.js)に
    // 委譲する(【3.共通表示処理】要件: 画面ごとに計算式を重複させない)
    const { area, fontPx, boxWidth, boxHeight } = NameFrameModule.getEffectiveBoxFit(frameId, name, effectiveMax, {
      fontWeight: 800, fontFamily,
    });

    wrapEl.style.width = `${boxWidth}px`;
    wrapEl.style.height = `${boxHeight}px`;
    wrapEl.style.setProperty("--frame-text-left", `${area.left}%`);
    wrapEl.style.setProperty("--frame-text-right", `${area.right}%`);
    wrapEl.style.setProperty("--frame-text-top", `${area.top}%`);
    wrapEl.style.setProperty("--frame-text-bottom", `${area.bottom}%`);
    nameEl.style.fontSize = `${fontPx}px`;
  }

  function renderRankingList() {
    const d = difficultyById(rankingSelection.difficultyId);
    const courseKey = Storage.findCountryCourseKey(rankingSelection.difficultyId, rankingSelection.questionCount);
    $("findcountry-ranking-course-label").textContent = rankingSelection.difficultyId === PRO_DIFFICULTY_ID
      ? `${d.icon} ${d.label}(${d.count}問固定)`
      : `${d.icon} ${d.label}・${rankingSelection.questionCount}問`;

    // 破損データ等でStorage側の読み取り自体が想定外に失敗しても、
    // ランキング画面が真っ白/エラーになることなく「記録なし」として表示する
    let records = [];
    try {
      records = Storage.getFindCountryRanking(courseKey);
    } catch (e) {
      records = [];
    }

    const list = $("findcountry-ranking-list");
    list.innerHTML = "";
    // ネームフレームの箱サイズ計算(applyRankingNameFrameSizing)は実際の
    // 行幅(clientWidth)を使うため、DOM挿入(list.appendChild)より前には
    // 呼べない。該当する行だけここに集め、全行挿入が終わってからまとめて
    // サイズを確定する
    const pendingNameFrameRows = [];
    for (let i = 0; i < FINDCOUNTRY_RANKING_TOP_N; i++) {
      const record = records[i];
      const rankMedalClass = i === 0 ? " rank-1" : i === 1 ? " rank-2" : i === 2 ? " rank-3" : "";
      const row = document.createElement("div");
      row.className = "findcountry-rank-row" + rankMedalClass + (record ? "" : " empty");
      if (record) {
        const display = resolveFindCountryRankDisplay(record);
        // 名前・国旗とも任意の外部データ(利用者が入力した旧形式の名前、
        // プロフィールの名前)のため、innerHTMLのテンプレートには直接
        // 埋め込まず、空のプレースホルダーを用意してtextContent/srcで
        // 安全に差し込む。name-frame-wrapは将来のネームフレーム表示
        // (プロフィールレジストリのnameFrameId)を名前の周囲に重ねる
        // ための構造上の受け皿で、今回はフレーム画像を一切描画しない
        row.innerHTML =
          `<span class="findcountry-rank-num">${i + 1}位</span>` +
          `<span class="findcountry-rank-flag-wrap">` +
          `<img class="findcountry-rank-flag-img hidden" alt="">` +
          `<span class="findcountry-rank-flag-neutral">${FINDCOUNTRY_RANK_NEUTRAL_ICON_SVG}</span>` +
          `</span>` +
          `<div class="findcountry-rank-main">` +
          `<span class="findcountry-rank-nameframe-wrap"><span class="findcountry-rank-name"></span></span>` +
          `<span class="findcountry-rank-score">${record.score}点</span>` +
          `<span class="findcountry-rank-meta">` +
          `<span class="findcountry-rank-meta-item">正解 ${record.correctCount}/${record.answeredCount}問</span>` +
          `<span class="findcountry-rank-meta-item">・平均${record.avgElapsedSeconds.toFixed(2)}秒</span>` +
          `<span class="findcountry-rank-meta-item">・最大連続${record.maxStreak}</span>` +
          `</span>` +
          `<span class="findcountry-rank-date">${formatRankingDate(record.playedAt)}</span>` +
          `</div>`;
        row.querySelector(".findcountry-rank-name").textContent = display.name;
        const flagImg = row.querySelector(".findcountry-rank-flag-img");
        const flagNeutral = row.querySelector(".findcountry-rank-flag-neutral");
        if (display.flagSrc) {
          flagImg.src = display.flagSrc;
          flagImg.classList.remove("hidden");
          flagNeutral.classList.add("hidden");
        }
        // ネームフレーム(第4段階): 装備中の場合だけ、名前の周りの受け皿
        // (findcountry-rank-nameframe-wrap、既存の構造)に正式画像を背景として
        // 敷く。箱の大きさ・フォントサイズの確定(applyRankingNameFrameSizing)
        // はDOM挿入後にまとめて行う。既存のレイアウト(順位・得点・正解数等)
        // には一切手を加えない
        const nameFrameWrap = row.querySelector(".findcountry-rank-nameframe-wrap");
        if (nameFrameWrap && display.frameImage && display.frameId) {
          nameFrameWrap.classList.add("has-nameframe");
          // 480px以下の狭い画面幅限定で、ネームフレーム表示部分だけを専用の
          // 全幅行として配置し直すCSS(css/findcountry.css)に対応するマーカー。
          // ネームフレーム未装備の行には付与しない(既存レイアウトのまま)
          row.classList.add("has-nameframe-row");
          nameFrameWrap.style.backgroundImage = `url("${display.frameImage}")`;
          // 画面幅のライブリサイズ時(handleWindowResizeForRanking)に、再度
          // サイズ計算をやり直すためフレームIDを行に保持しておく。display等
          // 他の情報は再計算に不要(frameId・DOMの実測値のみで完結する)
          row.dataset.nameFrameId = display.frameId;
          pendingNameFrameRows.push({ row, frameId: display.frameId });
        }
        // ランキングシェア(第2弾): 自分自身の記録にだけ、小さなシェア
        // アイコンを追加する。所有者判定は名前ではなく必ずprofileIdの
        // 完全一致で行い、profileIdを持たない旧形式の記録(所有者を
        // 特定できない)は安全のため対象外とする(他プロフィールの記録には
        // 一切ボタンを出さない)
        const activeProfile = (typeof ProfileModule !== "undefined" && typeof ProfileModule.getActiveProfile === "function")
          ? ProfileModule.getActiveProfile()
          : null;
        const isOwnRecord = !!(activeProfile && typeof record.profileId === "string" && record.profileId.length > 0
          && record.profileId === activeProfile.id);
        if (isOwnRecord) {
          const shareBtn = document.createElement("button");
          shareBtn.type = "button";
          shareBtn.className = "findcountry-rank-share-btn";
          shareBtn.setAttribute("aria-label", "この記録をシェア");
          shareBtn.innerHTML = '<svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M12 4l-3.5 3.5M12 4l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
          const rankForShare = i + 1;
          // 既存のランキング画面上部の表記(findcountry-ranking-course-label)と
          // 全く同じ組み立て方のラベルをそのまま使う(二重に組み立てない)
          const courseLabelForShare = rankingSelection.difficultyId === PRO_DIFFICULTY_ID
            ? `${d.icon} ${d.label}(${d.count}問固定)`
            : `${d.icon} ${d.label}・${rankingSelection.questionCount}問`;
          shareBtn.addEventListener("click", () => {
            if (typeof GameShareModule !== "undefined") {
              GameShareModule.openRankingShare(record, rankForShare, courseLabelForShare);
            }
          });
          row.appendChild(shareBtn);
        }
      } else {
        row.innerHTML =
          `<span class="findcountry-rank-num">${i + 1}位</span>` +
          `<span class="findcountry-rank-flag-wrap"><span class="findcountry-rank-flag-neutral">${FINDCOUNTRY_RANK_NEUTRAL_ICON_SVG}</span></span>` +
          `<div class="findcountry-rank-main">` +
          `<span class="findcountry-rank-score">—</span>` +
          `<span class="findcountry-rank-meta">記録がありません</span>` +
          `</div>`;
      }
      list.appendChild(row);
    }
    pendingNameFrameRows.forEach(({ row, frameId }) => {
      const wrapEl = row.querySelector(".findcountry-rank-nameframe-wrap");
      const nameEl = row.querySelector(".findcountry-rank-name");
      const mainEl = row.querySelector(".findcountry-rank-main");
      applyRankingNameFrameSizing(row, wrapEl, nameEl, frameId, mainEl);
    });
  }

  // ランキング画面のネームフレーム安全領域はみ出し対策(2026-12改修)の追加修正:
  // 箱のサイズ・フォントサイズはrenderRankingList()呼び出し時点の画面幅
  // だけを基準に一度だけ確定され、以後は再計算されない。480px以下限定の
  // 専用全幅行CSSは画面幅に応じて即座に切り替わるため、例えば480px超の
  // 画面でランキングを開いた後、画面を閉じずに480px以下までライブリサイズ
  // すると、専用全幅行の見た目には切り替わるのに箱サイズ・フォントサイズは
  // 480px超の時点の値のまま取り残され、はみ出しが悪化する(実測で約17px
  // ではみ出していた問題を修正)。ランキング画面を開いている間だけ、画面幅
  // 変更のたびに現在表示中のネームフレーム行のサイズを再計算し直す
  let rankingNameFrameResizeTimer = null;
  function recalcRankingNameFrameSizing() {
    if (!$("screen-findcountry-ranking").classList.contains("active")) return;
    const rows = document.querySelectorAll(".findcountry-rank-row.has-nameframe-row");
    rows.forEach((row) => {
      const frameId = row.dataset.nameFrameId;
      if (!frameId) return;
      const wrapEl = row.querySelector(".findcountry-rank-nameframe-wrap");
      const nameEl = row.querySelector(".findcountry-rank-name");
      const mainEl = row.querySelector(".findcountry-rank-main");
      applyRankingNameFrameSizing(row, wrapEl, nameEl, frameId, mainEl);
    });
  }
  function handleWindowResizeForRanking() {
    if (rankingNameFrameResizeTimer) clearTimeout(rankingNameFrameResizeTimer);
    rankingNameFrameResizeTimer = setTimeout(recalcRankingNameFrameSizing, 150);
  }

  // ---------- コレクション画面(第5段階後半) ----------
  // 対象は216件固定(COUNTRIES 198 + MAP_ONLY_REGIONS 18)。allMapIdCountries()は
  // 出題プール構築で既に使っている関数をそのまま再利用し、データを複製しない。
  // 一度計算すれば変わらないため、初回アクセス時にキャッシュする
  let collectionAllIdsCache = null;
  function collectionAllIds() {
    if (!collectionAllIdsCache) {
      collectionAllIdsCache = allMapIdCountries().map((c) => c.id);
    }
    return collectionAllIdsCache;
  }

  // 画面遷移をまたいで保持する地域フィルターとスクロール位置。地図・図鑑の
  // 詳細画面を経由して戻ってきても(showCollectionScreen経由)、フィルターと
  // 元のスクロール位置を維持する(第3段階A案の復習リストと同じ考え方)
  let collectionRegionFilter = "all";
  let collectionScrollTop = 0;

  function renderCollectionScreen() {
    // 破損データ等でStorage側の読み取り自体が想定外に失敗しても、
    // コレクション画面が真っ白/エラーになることなく「未獲得」として表示する
    let captured = {};
    try {
      captured = Storage.getFindCountryCollection();
    } catch (e) {
      captured = {};
    }
    const capturedIds = Object.keys(captured);
    const total = collectionAllIds().length;
    const rate = total > 0 ? Math.round((capturedIds.length / total) * 100) : 0;
    $("findcountry-collection-summary").textContent = `獲得数 ${capturedIds.length} / ${total}件・達成率 ${rate}%`;

    renderCollectionRegionTabs();
    renderCollectionGrid(captured);
  }

  function renderCollectionRegionTabs() {
    const wrap = $("findcountry-collection-region-tabs");
    wrap.innerHTML = "";
    // 世界地図・世界図鑑モードと同じregion値・ラベルをそのまま再利用し、
    // 地域分類の体系を独自に定義し直さない
    const order = (typeof MapModule !== "undefined" && MapModule.REGION_ORDER) || ["all"];
    const labels = (typeof MapModule !== "undefined" && MapModule.REGION_LABELS) || { all: "🌍 全世界" };
    order.forEach((region) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "findcountry-ranking-tab" + (region === collectionRegionFilter ? " active" : "");
      btn.textContent = labels[region] || region;
      btn.addEventListener("click", () => {
        collectionRegionFilter = region;
        renderCollectionScreen();
      });
      wrap.appendChild(btn);
    });
  }

  function renderCollectionGrid(captured) {
    // 世界図鑑(js/encyclopedia.js)の既存の地域フィルター・五十音順ロジックを
    // そのまま再利用する(第3段階A案の復習リストと同じ考え方)。新しい
    // 並び替え・絞り込みロジックは実装しない
    const entries = EncyclopediaModule.filterAndSortByIds(collectionAllIds(), { regionFilter: collectionRegionFilter });

    const grid = $("findcountry-collection-grid");
    grid.innerHTML = "";
    const frag = document.createDocumentFragment();
    entries.forEach((entry) => {
      const isCaptured = Object.prototype.hasOwnProperty.call(captured, entry.id);
      if (isCaptured) {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "ency-card findcountry-collection-card captured";
        card.dataset.id = entry.id;
        const alt = entry.isFlagImage === false ? `${entry.name}のアイコン` : `${entry.name}の国旗`;
        card.innerHTML =
          `<img class="ency-card-flag" src="${entry.flag}" alt="${alt}" loading="lazy">` +
          `<span class="ency-card-name">${entry.name}</span>`;
        card.addEventListener("click", () => openCollectionEntryDetail(entry.id));
        frag.appendChild(card);
      } else {
        // 未獲得は「？」のみで表示し、国旗画像自体は読み込まない。
        // どの国・地域が残っているかのネタバレを避け、収集する楽しさを残す
        const card = document.createElement("div");
        card.className = "ency-card findcountry-collection-card locked";
        card.setAttribute("aria-label", "未獲得");
        card.innerHTML =
          `<span class="findcountry-collection-locked-icon" aria-hidden="true">？</span>` +
          `<span class="ency-card-name">？？？</span>`;
        frag.appendChild(card);
      }
    });
    grid.appendChild(frag);

    $("findcountry-collection-empty").classList.toggle("hidden", entries.length > 0);
  }

  // 獲得済みの国・地域をタップした時の処理。既存の世界図鑑の詳細画面を
  // そのidで開く(図鑑対象外の地図専用地域もMAP_ONLY_REGIONSとして図鑑の
  // 「地域」カテゴリーに含まれているため、210件・6件を区別せず同じ経路で
  // 開ける)。戻り先はjs/app.jsの画面遷移スタック(mapEncyclopediaNavStack、
  // 第3段階A案の復習リストと同じ仕組み)に積み、地図を経由して何度
  // 往復してもコレクションへ正しく戻れるようにする
  function openCollectionEntryDetail(id) {
    collectionScrollTop = document.scrollingElement ? document.scrollingElement.scrollTop : 0;
    pushMapEncyclopediaNav({ screen: "findcountry-collection" });
    EncyclopediaModule.openDetailById(id, encyclopediaBackOptionsFromStack());
  }

  // 画面を表示するだけで、地域フィルターは変更しない。地図・図鑑の詳細画面を
  // 経由して戻ってきた場合に使う(js/app.jsのencyclopediaBackOptionsFromStack参照)
  function showCollectionScreen() {
    renderCollectionScreen();
    showScreen("screen-findcountry-collection");
    requestAnimationFrame(() => {
      if (document.scrollingElement) document.scrollingElement.scrollTop = collectionScrollTop;
    });
  }

  function openCollectionScreen() {
    collectionScrollTop = 0;
    showCollectionScreen();
  }

  // ---------- 初期化(一度だけ呼ぶ。画面遷移を繰り返しても再登録しない) ----------
  function initEvents() {
    $("findcountry-quiz-back").addEventListener("click", handleQuizBackClick);
    $("findcountry-quiz-pause").addEventListener("click", showPauseOverlay);
    $("findcountry-quiz-pass").addEventListener("click", handlePass);
    $("findcountry-quiz-retry").addEventListener("click", handleRetryClick);
    $("findcountry-quiz-next").addEventListener("click", handleNextClick);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    // UI改善: 画面回転・リサイズ時に国名の自動縮小/折り返し判定を再計算する
    window.addEventListener("resize", handleWindowResizeForName);
    // ランキング画面のネームフレーム安全領域はみ出し対策の追加修正:
    // 480px境界をまたぐライブリサイズでも箱サイズを追従させる
    window.addEventListener("resize", handleWindowResizeForRanking);

    // プロフィール機能 第2段階: ランキングTOP5入賞時のランクイン演出画面
    $("findcountry-rankin-continue").addEventListener("click", handleRankInContinue);

    $("findcountry-pause-resume").addEventListener("click", hidePauseOverlay);
    $("findcountry-pause-to-select").addEventListener("click", () => {
      hidePauseOverlay();
      backToCourseSelect();
    });
    $("findcountry-pause-to-home").addEventListener("click", () => {
      hidePauseOverlay();
      backToHome();
    });

    $("btn-findcountry-result-retry").addEventListener("click", () => {
      if (selection.difficultyId) {
        startQuiz(selection.difficultyId, selection.questionCount);
      } else {
        renderDifficultyScreen();
        showScreen("screen-findcountry-difficulty");
      }
    });
    $("btn-findcountry-result-to-select").addEventListener("click", () => {
      if (selection.difficultyId && selection.difficultyId !== PRO_DIFFICULTY_ID) {
        renderCountScreen(selection.difficultyId);
        showScreen("screen-findcountry-count");
      } else {
        renderDifficultyScreen();
        showScreen("screen-findcountry-difficulty");
      }
    });
    $("btn-findcountry-result-to-home").addEventListener("click", () => {
      showScreen("screen-top");
    });

    $("btn-findcountry-ranking-open").addEventListener("click", () => {
      openRankingScreen(rankingSelection.difficultyId, rankingSelection.questionCount);
    });
    $("btn-findcountry-result-ranking").addEventListener("click", () => {
      // 2026-12 総合品質点検第3段階(MAP-01)修正: quizState.sequence.length
      // (実際に出題した回数。パス・時間切れのたびに追加出題するため、
      // 目標の問題数と一致するとは限らない)ではなく、コース登録・保存
      // (Storage.findCountryCourseKey呼び出し箇所と同じ)quizState.
      // targetCorrectCount(選んだコースの目標正解数)を渡す。これにより
      // 早期終了・パス後の完走でも、結果画面を保存したコースと同じ
      // タブ・ラベルのランキング画面が開く
      openRankingScreen(
        quizState.difficultyId,
        quizState.difficultyId === PRO_DIFFICULTY_ID ? null : quizState.targetCorrectCount
      );
    });

    $("btn-findcountry-collection-open").addEventListener("click", () => {
      openCollectionScreen();
    });
    $("btn-findcountry-result-collection").addEventListener("click", () => {
      openCollectionScreen();
    });
  }

  // ---------- 外部から呼ぶ入口(トップ画面のモードカードから呼ばれる) ----------
  function openDifficultyScreen() {
    renderDifficultyScreen();
    showScreen("screen-findcountry-difficulty");
  }

  // computeScore/maxLivesFor/getResultsは、js/quiz.jsのQuizEngineが
  // buildQuestion等の純粋関数を公開しているのと同じ考え方で、テスト・
  // 将来の再利用のために公開する(新しい外部向け機能の追加ではない)。
  // getResultsは読み取り専用のコピーを返すため、呼び出し側が配列を
  // 書き換えてもquizState.results自体には影響しない
  function getResults() {
    return quizState.results.slice();
  }

  // 隠しトロフィー61種類実装(第1段階の追加修正): getResultsと同じ考え方で、
  // ミスイベント履歴(mistakeEvents)もプレイ中・プレイ終了後のどちらでも
  // 安全に参照できるよう公開する(今後の即時獲得判定からの利用を想定)。
  // 読み取り専用のコピーを返すため、呼び出し側が配列を書き換えても
  // quizState.mistakeEvents自体には影響しない
  function getMistakeEvents() {
    return quizState.mistakeEvents.slice();
  }

  // 隠しトロフィー61種類実装(第2段階): このプレイ中に新規獲得した隠し
  // トロフィーのid一覧を取得する(次段階の結果画面での獲得通知実装が
  // このプレイの新規獲得分を参照できるようにするための仕組み。今回は
  // 通知・演出の実装自体は行わない)。読み取り専用のコピーを返す
  function getHiddenAwardedIdsThisPlay() {
    return quizState.hiddenAwardedIdsThisPlay.slice();
  }

  // showCollectionScreenは、js/app.jsの画面遷移スタック
  // (encyclopediaBackOptionsFromStack)が、地図・図鑑の詳細画面を経由して
  // コレクションへ戻る際に呼ぶための公開関数(ReviewModule.showList()と
  // 同じ役割)
  return {
    initEvents, openDifficultyScreen, computeScore, maxLivesFor, getResults, getMistakeEvents,
    getHiddenAwardedIdsThisPlay, isProCompleteRun,
    isNormalCourseClear, showCollectionScreen, refreshMonetizationBadges,
    // ---- テスト専用(本番コードからは一切呼ばれない) ----
    // 3D地球儀への実際のピクセル単位のタップをPlaywrightで安定して再現する
    // ことは現実的でないため、実際のタップ結果コールバック(handleTap、
    // MapModule.setTapResultHandler()に登録される関数そのもので、本番の
    // タップ処理と全く同じ経路)と、出題中の正解idをテストから直接呼べる
    // ようにする。これにより「ピクセル座標から国を特定する」工程だけを
    // 省略し、正解判定・ライフ処理・連続正解・トロフィー判定・結果画面への
    // 遷移といった本来のゲーム処理は全て実際のコードを経由して検証できる
    getCurrentCountryId: () => (quizState.currentCountry ? quizState.currentCountry.id : null),
    simulateTapForTest: (id) => handleTap(id),
    // 隠しトロフィー61種類実装(第1段階)で追加した判定基盤(ノーミス/
    // ノーミスクリア/満点クリア/終了理由/ライフ1到達タイミング)を、
    // showResult()を経由した実際の処理結果のまま直接確認するためのアクセサ
    getLastPlayRecordForTest: () => lastPlayRecordForTest,
    // プロフィール機能 第2段階: ランキング自動登録(profileId紐付け)の
    // 検証用。quizStateの該当フィールドをそのまま読み取り専用で返すだけで、
    // 本番コードの判定・保存ロジックには一切影響しない
    getLastRankForTest: () => quizState.lastRank,
    getOwnerProfileIdForTest: () => quizState.ownerProfileId,
    // ゲーム結果シェア(第2弾、js/gameshare.js)用。本番コードから使われる
    // 唯一の公開アクセサ(上記の*ForTestはテスト専用で本番からは呼ばない)
    getLastPlayResultForShare: () => lastPlayResultForShare,
  };
})();
