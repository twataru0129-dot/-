// ==========================================================
// ネームフレーム機能(第4段階: 第1弾、10種類)。
//
// 既存のプロフィール管理(ProfileModule、nameFrameId)・トロフィー管理
// (TrophyModule、isEarned/isEarnedAnySide)をそのまま再利用し、同じ
// データを重複して管理しない。このファイルが持つのは「フレームの定義
// (どの画像がどのトロフィーに対応するか)」と「解放判定」だけで、
// 獲得状況そのものの保存はすべて既存のTrophyModuleに委譲する。
//
// 第2弾以降の追加方法: NAME_FRAME_DEFINITIONSに定義を追記し、対応する
// 画像をassets/nameframes/に追加するだけでよい。解放判定・表示処理・
// 選択画面はすべてこの一覧を介して動くため、個別実装は不要
// (【8. 今後の追加実装を考慮した設計】要件)。
// ==========================================================

const NameFrameModule = (() => {
  // フレームID・対応トロフィーの内部番号/ID・表示名称・画像アセットを
  // 一元管理する。trophyNumberは内部番号(js/trophy.jsのTROPHIES配列の
  // キーそのもの)であり、一覧画面等に表示される番号(displayNumber、
  // 欠番調整で内部番号とずれている場合がある)とは別概念。displayNumberは
  // ここでは保持せず、表示が必要な場面ではTrophyModule.getDefinition()
  // から都度取得する(重複管理しない)。
  //
  // 【第1弾(今回、No.5・6・7・29・39・49・59・62・64・65)】
  // 対応するトロフィーの内部番号・正式名称は、実装前にjs/trophy.jsの
  // TROPHIES定義と1件ずつ照合済み。すべて一致したが、1件だけ注意点が
  // ある: 内部番号59「世界の伝説」は、トロフィー一覧画面等に表示される
  // displayNumber(欠番調整後の表示上の番号)は55であり、「No.59」としては
  // 表示されない(表示上のNo.56〜59は、将来の新規トロフィー追加に備えた
  // 予約欠番として空けてあるため)。依頼文中の「No.59 世界の伝説」は
  // 内部番号としては正しく実在するトロフィーと一致するため、本バッチでは
  // 内部番号59のまま採用している。表示上の番号をご希望の場合はご連絡ください。
  // textArea: 画像内でプレイヤー名を重ねても装飾と重ならない安全領域を、
  // 画像サイズに対するinset(上下左右)の%で指定する。フレームごとに
  // 透過(中抜き)部分の形・位置が異なるため(例: frame_059は上部に地球儀が
  // 張り出しているため中心がそのままでは使えない)、各画像を実際に解析し
  // (アルファチャンネルの非透過領域を避ける安全な矩形を計算)、重ならない
  // ことを確認した値を個別に設定している。省略した場合はrenderNameFrame側の
  // 既定値にフォールバックする(【8.今後の追加実装】要件: 必要な場合だけ
  // 個別設定すればよく、全フレームに必須ではない)
  const NAME_FRAME_DEFINITIONS = [
    { frameId: "frame_005", trophyNumber: 5, trophyId: "trophy_5", displayName: "百戦錬磨", image: "assets/nameframes/name_frame_005.png",
      textArea: { left: 31.4, right: 25.3, top: 36.1, bottom: 34.3 } },
    { frameId: "frame_006", trophyNumber: 6, trophyId: "trophy_6", displayName: "不屈の探究者", image: "assets/nameframes/name_frame_006.png",
      textArea: { left: 30.6, right: 27.8, top: 36.1, bottom: 34.3 } },
    { frameId: "frame_007", trophyNumber: 7, trophyId: "trophy_7", displayName: "伝説の挑戦者", image: "assets/nameframes/name_frame_007.png",
      textArea: { left: 33.9, right: 31.1, top: 41.7, bottom: 28.7 } },
    { frameId: "frame_029", trophyNumber: 29, trophyId: "trophy_29", displayName: "光速レジェンド", image: "assets/nameframes/name_frame_029.png",
      textArea: { left: 28.9, right: 32.8, top: 40.3, bottom: 30.1 } },
    { frameId: "frame_039", trophyNumber: 39, trophyId: "trophy_39", displayName: "地球の知識王", image: "assets/nameframes/name_frame_039.png",
      textArea: { left: 30.6, right: 24.4, top: 34.7, bottom: 35.6 } },
    // frame_049・frame_059は、意匠上の制約(049:左右の世界遺産イラストが
    // 中央に張り出している/059:上部の地球儀が中央下部まで張り出している)
    // により、他の8種類と比べて安全な表示幅が狭い。最小文字サイズでも
    // 5文字程度の名前は1行に収まらない場合があるが、その場合はCSS側の
    // 2行折り返しフォールバックで対応する(意匠を優先し、文字を画像の上に
    // はみ出させない)
    { frameId: "frame_049", trophyNumber: 49, trophyId: "trophy_49", displayName: "究極の世界マスター", image: "assets/nameframes/name_frame_049.png",
      textArea: { left: 38.1, right: 36.9, top: 33.3, bottom: 37.0 } },
    { frameId: "frame_059", trophyNumber: 59, trophyId: "trophy_59", displayName: "世界の伝説", image: "assets/nameframes/name_frame_059.png",
      textArea: { left: 24.7, right: 53.6, top: 48.6, bottom: 21.8 } },
    { frameId: "frame_062", trophyNumber: 62, trophyId: "trophy_62", displayName: "虹の架け橋", image: "assets/nameframes/name_frame_062.png",
      textArea: { left: 32.2, right: 31.1, top: 40.3, bottom: 30.1 } },
    { frameId: "frame_064", trophyNumber: 64, trophyId: "trophy_64", displayName: "真夜中の探検家", image: "assets/nameframes/name_frame_064.png",
      textArea: { left: 24.7, right: 33.6, top: 37.5, bottom: 32.9 } },
    { frameId: "frame_065", trophyNumber: 65, trophyId: "trophy_65", displayName: "奇跡の数字", image: "assets/nameframes/name_frame_065.png",
      textArea: { left: 23.1, right: 26.9, top: 33.3, bottom: 37.0 } },
  ];

  const DEFAULT_TEXT_AREA = { left: 34, right: 34, top: 36, bottom: 36 };

  function getTextArea(frameId) {
    const def = getDefinition(frameId);
    return (def && def.textArea) ? def.textArea : DEFAULT_TEXT_AREA;
  }

  function getAllDefinitions() {
    return NAME_FRAME_DEFINITIONS.slice();
  }

  function getDefinition(frameId) {
    return NAME_FRAME_DEFINITIONS.find((f) => f.frameId === frameId) || null;
  }

  // 解放判定: 対応トロフィーが現在のプロフィール(＝現在ロード中の
  // TrophyModule、STORAGE_PREFIXが切り替わっているため常に「現在選択中の
  // プロフィール」のデータを見る)で獲得済みかどうかだけで決まる。国旗・
  // 首都で獲得状況が分かれるトロフィー(mode:"both")は、どちらか一方の
  // 獲得で解放する(TrophyModule.isEarnedAnySide、称号・お気に入りと同じ
  // 共通ロジック)。これ以外の解放条件(フレーム専用の達成・課金等)は
  // 存在せず、フレームの解放によって新たにトロフィーが付与されることもない
  function isUnlocked(frameId) {
    const def = getDefinition(frameId);
    if (!def || typeof TrophyModule === "undefined" || typeof TrophyModule.isEarnedAnySide !== "function") return false;
    return TrophyModule.isEarnedAnySide(def.trophyId);
  }

  function getUnlockedDefinitions() {
    return NAME_FRAME_DEFINITIONS.filter((f) => isUnlocked(f.frameId));
  }

  // ---------- ネームフレーム選択画面 ----------
  // 100種類まで増える前提のため、縦一列のスクロールリストにする(グリッドで
  // 列数を増減させる必要がなく、件数が増えても操作性が変わらない)。
  // 隠しトロフィー(def.hidden)に対応するフレームは、未解放の間は既存の
  // トロフィー一覧画面と同じ「？？？？？？」表記で名称・獲得条件を伏せる
  // (第1弾の10種類はすべて非隠しトロフィーのため実際には発動しないが、
  // 今後のバッチで隠しトロフィー対応フレームを追加した場合に備える)
  function buildStandardOption(currentFrameId) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "nameframe-option" + (currentFrameId === null ? " is-equipped" : "");
    card.setAttribute("role", "option");
    card.setAttribute("aria-selected", String(currentFrameId === null));
    card.innerHTML =
      `<span class="nameframe-option-preview nameframe-option-preview-standard" aria-hidden="true">標準</span>` +
      `<span class="nameframe-option-info">` +
      `<span class="nameframe-option-name">標準フレーム</span>` +
      `<span class="nameframe-option-status">${currentFrameId === null ? "装備中" : "枠線のみの標準デザイン"}</span>` +
      `</span>`;
    card.addEventListener("click", () => equipFrame(null));
    return card;
  }

  function buildFrameOption(def, currentFrameId) {
    const unlocked = isUnlocked(def.frameId);
    const trophyDef = (typeof TrophyModule !== "undefined" && typeof TrophyModule.getDefinition === "function")
      ? TrophyModule.getDefinition(def.trophyId) : null;
    const isSecretHidden = !unlocked && trophyDef && trophyDef.hidden;
    const equipped = currentFrameId === def.frameId;
    const displayName = isSecretHidden ? "？？？？？？" : def.displayName;
    const condition = isSecretHidden ? "" : (trophyDef ? trophyDef.condition : "");

    const card = document.createElement("button");
    card.type = "button";
    card.className = "nameframe-option" + (equipped ? " is-equipped" : "") + (unlocked ? "" : " is-locked");
    card.disabled = !unlocked;
    card.setAttribute("role", "option");
    card.setAttribute("aria-selected", String(equipped));

    const previewHtml = unlocked
      ? `<img src="${def.image}" alt="" class="nameframe-option-img">`
      : `<span class="nameframe-option-locked-icon" aria-hidden="true"><svg class="icon-svg" viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="9.5" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.8"></rect><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"></path></svg></span>`;

    const statusHtml = equipped
      ? `<span class="nameframe-option-status">装備中</span>`
      : (unlocked ? "" : `<span class="nameframe-option-condition">${condition}</span>`);

    card.innerHTML =
      `<span class="nameframe-option-preview${unlocked ? "" : " is-locked"}">${previewHtml}</span>` +
      `<span class="nameframe-option-info">` +
      `<span class="nameframe-option-name">${displayName}</span>` +
      statusHtml +
      `</span>`;

    if (unlocked) card.addEventListener("click", () => equipFrame(def.frameId));
    return card;
  }

  function equipFrame(frameId) {
    if (typeof ProfileModule === "undefined") return;
    const active = ProfileModule.getActiveProfile();
    if (!active) return;
    const result = ProfileModule.changeProfileNameFrame(active.id, frameId);
    if (!result.ok) {
      alert(result.error || "ネームフレームの変更に失敗しました");
      return;
    }
    renderSelectScreen();
    if (typeof MyProfileModule !== "undefined") MyProfileModule.render();
  }

  function renderSelectScreen() {
    const list = document.getElementById("nameframe-select-list");
    if (!list || typeof ProfileModule === "undefined") return;
    const active = ProfileModule.getActiveProfile();
    const currentFrameId = active ? (active.nameFrameId || null) : null;
    list.innerHTML = "";
    list.appendChild(buildStandardOption(currentFrameId));
    NAME_FRAME_DEFINITIONS.forEach((def) => {
      list.appendChild(buildFrameOption(def, currentFrameId));
    });
  }

  function openSelectScreen() {
    renderSelectScreen();
    if (typeof showScreen === "function") showScreen("screen-nameframe-select");
  }

  function initUI() {
    const btn = document.getElementById("btn-profile-change-nameframe");
    if (btn) btn.addEventListener("click", openSelectScreen);
  }

  return {
    getAllDefinitions, getDefinition, getTextArea, isUnlocked, getUnlockedDefinitions,
    openSelectScreen, renderSelectScreen, initUI,
  };
})();
