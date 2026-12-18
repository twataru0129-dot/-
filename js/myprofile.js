// ==========================================================
// マイプロフィール画面(第3段階: デザイン・基盤実装)。
//
// 添付モックアップに準拠した、プレイヤー自身の実績を見せるための新しい
// 画面(screen-profile-myprofile)。既存の以下の仕組みをそのまま再利用し、
// 同じデータを重複して管理しない。
// - ProfileModule: アクティブなプロフィール情報(名前・国旗・
//   nameFrameId/backgroundId/favoriteTrophyIds/titleTrophyId、いずれも
//   プロフィールごとに独立して保存される既存のレジストリ)
// - TrophyModule: トロフィー定義・獲得状況(getDefinition/isEarned)、
//   420種類ベースのコレクターランク集計(getCollectorRankInfo、第3段階で
//   新設)、生涯プレイ記録(getLifetimeStats、同じく第3段階で新設)
// - js/app.jsのtrophyImageKey/trophyHeroImageHtml: 既存のトロフィー画像
//   (128/256/512px、srcset付き)をそのまま使う。新しい画像は一切生成しない
//
// 称号(titleTrophyId)・ネームフレーム(nameFrameId)・背景(backgroundId)・
// お気に入り(favoriteTrophyIds)の「選択UI」は今回実装しない(後続の
// カスタマイズ機能で追加)。今回はこれらのデータを読み取って表示する
// 基盤と、未設定時の自然な初期表示だけを用意する。
// ==========================================================

const MyProfileModule = (() => {
  // 国旗クイズ/首都クイズの最小プレイ時間などと同じ単位(秒)。
  // 1時間=3600秒未満はまだ「時間」表示にすると0時間になってしまうため、
  // 分単位フォールバックを用意する(ごく短い累計プレイ時間でも0時間と
  // 表示されたままにしないため)
  function formatPlaySeconds(totalSeconds) {
    const totalMinutes = totalSeconds / 60;
    if (totalMinutes < 60) {
      return { value: Math.max(0, Math.round(totalMinutes)), unit: "分" };
    }
    const hours = totalMinutes / 60;
    // 小数点以下は切り捨てる(保有時間を実際より多く見せないため、他の
    // 累計値と同じ「切り捨て」方針に揃える)
    return { value: Math.floor(hours), unit: "時間" };
  }

  // 既存のjs/app.jsのformatCompactDate(YYYY.MM.DD)と同じ表示形式を、
  // トロフィー獲得日時のようなISO文字列ではなく、getLifetimeStats()が返す
  // "YYYY-MM-DD"形式の日付文字列から作る(タイムゾーン変換を行わず、
  // そのまま区切り文字だけを変える安全な文字列処理)
  function formatStatDateString(yyyyMmDd) {
    if (typeof yyyyMmDd !== "string") return "-";
    const m = yyyyMmDd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return "-";
    return `${m[1]}.${m[2]}.${m[3]}`;
  }

  // お気に入り/称号として参照されたtrophyIdが、万一不正(存在しない・
  // 未獲得)だった場合に備えた安全な解決。未獲得のトロフィーを称号や
  // お気に入りとして表示しない(「未獲得の隠しトロフィー情報を公開しない」
  // 要件にも合致する: 不正なidを渡されても、常にisEarnedAnySideを経由する
  // ため未獲得トロフィーの名称が漏れることはない)。分割カード(mode:"both")
  // の片側だけ獲得していれば選べるようにする判定自体は、ネームフレーム
  // (js/nameframes.js、第4段階)でも全く同じ要件のため、
  // TrophyModule.isEarnedAnySideとして共通化している(第4段階で移設)
  function resolveEarnedTrophyDefinition(trophyId) {
    if (!trophyId || typeof TrophyModule === "undefined") return null;
    if (!TrophyModule.isEarnedAnySide(trophyId)) return null;
    const def = TrophyModule.getDefinition(trophyId);
    return def || null;
  }

  // 国旗・首都分割カード(mode:"both")の正式画像は、trophy_<番号>ではなく
  // trophy_<番号>_flag / trophy_<番号>_capitalという片面ごとのキーで
  // 登録されている(既存のTROPHY_IMAGE_ASSETS、js/app.js参照)。称号・
  // お気に入りはトロフィーIDのみを保持し片面の区別を持たないため、実際に
  // 獲得している側(flagのみ獲得ならflag、capitalのみならcapital、
  // 両方獲得していればflagを優先)を判定し、trophyImageKeyに渡す正しい
  // sideを決める。これを省略すると、分割カードの画像キーが解決できず
  // 常に絵文字フォールバック表示になってしまう(第3段階マージ前の
  // 最終確認で発見・修正)
  function resolveTrophyImageSide(def) {
    if (!def || typeof TrophyModule === "undefined" || typeof TrophyModule.isDualSplitCardNumber !== "function") return undefined;
    if (!TrophyModule.isDualSplitCardNumber(def.number)) return undefined;
    if (TrophyModule.isEarned(def.id, "flag")) return "flag";
    if (TrophyModule.isEarned(def.id, "capital")) return "capital";
    return "flag";
  }

  // 国別背景(全198か国・地域、assets/profile-backgrounds/<code>.webp)。
  // 専用の背景選択UIやbackgroundId保存値は追加せず、既存のflagId(国旗)に
  // 完全連動させる。現在装備中の1枚だけを都度解決するだけなので、198枚を
  // 事前読み込みしたり、JSにBase64で埋め込んだりはしない(既存の<img>/
  // background-image:url()と同じ、ブラウザの通常HTTPキャッシュに任せる
  // 方式)。flagIdが解決できない異常系や、画像読み込みに失敗した場合に
  // 備え、第3段階から使っていた既定の地球背景(hero-background.webp)を
  // フォールバックとして残す。
  //
  // プロフィール背景活用拡張: この解決処理自体は、タイトル画面・各クイズ
  // 結果画面・プロフィールシェア画像(js/profileshare.js)と共通で使う
  // ため、js/profile.js(ProfileModule.resolveCountryBackgroundUrl/
  // applyCountryBackgroundLayer)に一本化した。このファイルに残っていた
  // 同一ロジックの重複実装はそちらへの委譲に置き換える(見た目・既定背景
  // へのフォールバック仕様は一切変更していない)
  function renderProfileCardBackground() {
    const bg = $("myprofile-card-bg");
    if (!bg) return;
    const active = ProfileModule.getActiveProfile();
    // style.backgroundImageへの直接代入はブラウザの画像読み込みに委ねる
    // ため、JS側で非同期のPromiseチェーンを持たない。そのため「素早く
    // 国旗を変更した場合に古い画像が後から上書きしてしまう」競合は
    // そもそも発生しない(preloadしてから差し替える方式ではないため)。
    // 読み込み自体が失敗した場合は、背景が透過のままになるだけで(カード
    // 自体のbackground-colorがフォールバックとして効く)、画面やボタンの
    // 動作には影響しない
    ProfileModule.applyCountryBackgroundLayer(bg, active ? active.flagId : null);
  }

  // 長いプレイヤー名(最大12文字)でも可能な限り省略せず全文を見せるため、
  // 1行に収まるまでフォントサイズを段階的に縮小する。既存の最大文字数
  // (PROFILE_NAME_MAX_LENGTH、js/profile.js)自体は変更しない。最小サイズ
  // まで縮めてもなお収まらない場合だけ、最後の手段として2行への折り返しを
  // 許可する(省略記号(…)で名前の一部を隠すよりも全文表示を優先する)
  function fitNameText(el) {
    if (!el) return;
    // CSSのブレークポイント(max-width:360px / min-width:700px)と揃えた
    // 既定の最大フォントサイズから縮小を始める(狭い端末でいきなり大きい
    // サイズを試して無駄な再計算をしないため)
    const width = window.innerWidth || document.documentElement.clientWidth || 390;
    const maxFontRem = width >= 700 ? 1.75 : (width <= 360 ? 1.22 : 1.55);
    const minFontRem = 0.95;
    const stepRem = 0.05;
    el.classList.remove("myprofile-name-wrap");
    let size = maxFontRem;
    el.style.fontSize = `${size}rem`;
    while (el.scrollWidth > el.clientWidth && size > minFontRem) {
      size = Math.round((size - stepRem) * 100) / 100;
      el.style.fontSize = `${size}rem`;
    }
    if (el.scrollWidth > el.clientWidth) {
      el.classList.add("myprofile-name-wrap");
    }
  }

  // ネームフレーム(nameFrameId、第4段階)の表示。未設定、またはフレームIDが
  // 不正・未解放(万一の不整合・改ざん対策。通常は装備時点でProfileModule.
  // changeProfileNameFrameが解放済みフレームしか許可しないため起きない)の
  // 場合は、既存の標準フレーム(枠線+背景のみ、画像なし)にフォールバックする。
  // 解放済みの正式なフレームが選べている場合だけ画像を表示する(安全表示
  // 領域のCSS変数設定は、実際の名前・箱サイズが揃うfitNameTextForFrame側で
  // まとめて行う。2026-12改修: textAreaVariants(3候補選定)導入により、
  // 「どの候補を採用するか」と「その候補での実際のフォントサイズ」が常に
  // 一致している必要があるため、2箇所に分けて別々に算出しない)
  function renderNameFrame(active) {
    const frameEl = $("myprofile-name-frame");
    const imgEl = $("myprofile-name-frame-img");
    if (!frameEl) return;
    const frameId = active && active.nameFrameId;
    const def = (frameId && typeof NameFrameModule !== "undefined" && NameFrameModule.isUnlocked(frameId))
      ? NameFrameModule.getDefinition(frameId)
      : null;
    frameEl.classList.toggle("has-custom-frame", !!def);
    // ラッパー(.myprofile-nameframe-wrap)自身にも同じ状態を反映する。
    // 標準フレーム(ピル型)時はラッパーをbuttonの内容に合わせて縮め、
    // 専用フレーム時はラッパー自身を10:3の箱として広げる(CSS側で定義)
    const wrapEl = frameEl.closest(".myprofile-nameframe-wrap");
    if (wrapEl) wrapEl.classList.toggle("has-custom-frame", !!def);
    if (def && imgEl) {
      imgEl.src = def.image;
      imgEl.alt = "";
    } else if (imgEl) {
      imgEl.src = "";
      imgEl.alt = "";
    }
  }

  // 専用ネームフレーム装備時の名前表示。既存のfitNameText(標準フレーム用、
  // 2行折り返しを最終手段として許容する)とは異なり、フレーム画像の装飾と
  // 重ならないよう、改行は一切行わず1行のままフォントサイズだけを調整する。
  // 2026-12改修: NameFrameModule.getEffectiveTextArea(既存textArea+
  // textAreaVariants.short/longの3候補から、実際の名前・箱サイズで最大の
  // フォントサイズになる候補を選ぶ)を1回だけ呼び、安全表示領域のCSS変数と
  // フォントサイズを同じ結果から一致させて設定する(ランキング画面と同じ
  // 共通ロジックを使う)
  function fitNameTextForFrame(nameEl, frameEl, frameId) {
    nameEl.classList.remove("myprofile-name-wrap");
    const boxWidth = frameEl.clientWidth;
    const boxHeight = frameEl.clientHeight;
    if (!boxWidth || !boxHeight || typeof NameFrameModule === "undefined") {
      nameEl.style.fontSize = "";
      return;
    }
    const { area, fontPx } = NameFrameModule.getEffectiveTextArea(frameId, nameEl.textContent, boxWidth, boxHeight, {
      fontWeight: 800,
      fontFamily: getComputedStyle(nameEl).fontFamily,
    });
    frameEl.style.setProperty("--frame-text-left", `${area.left}%`);
    frameEl.style.setProperty("--frame-text-right", `${area.right}%`);
    frameEl.style.setProperty("--frame-text-top", `${area.top}%`);
    frameEl.style.setProperty("--frame-text-bottom", `${area.bottom}%`);
    nameEl.style.fontSize = `${fontPx}px`;
  }

  // renderIdentity()・リサイズ時の両方から呼ぶ、名前フォント再計算の
  // 共通入口。専用フレーム装備中かどうかで、上記2つの調整方法を切り替える
  function refreshNameFit() {
    const nameEl = $("myprofile-name");
    const frameEl = $("myprofile-name-frame");
    if (!nameEl || !frameEl) return;
    const active = (typeof ProfileModule !== "undefined") ? ProfileModule.getActiveProfile() : null;
    const frameId = active && active.nameFrameId;
    const usingCustomFrame = !!(frameId && typeof NameFrameModule !== "undefined" && NameFrameModule.isUnlocked(frameId));
    if (usingCustomFrame) {
      fitNameTextForFrame(nameEl, frameEl, frameId);
    } else {
      fitNameText(nameEl);
    }
  }

  function renderIdentity() {
    const active = ProfileModule.getActiveProfile();
    if (!active) return;
    const flagEl = $("myprofile-flag-img");
    const nameEl = $("myprofile-name");
    const titleEl = $("myprofile-title");
    if (flagEl) {
      const flag = ProfileModule.flagEntry(active.flagId);
      ProfileModule.setFlagImageSafe(flagEl, flag);
    }

    renderNameFrame(active);

    if (nameEl) {
      nameEl.textContent = active.name;
      nameEl.style.fontSize = "";
      refreshNameFit();
    }

    if (titleEl) {
      const def = resolveEarnedTrophyDefinition(active.titleTrophyId);
      titleEl.textContent = def ? def.name : "称号未設定";
      titleEl.classList.toggle("is-unset", !def);
    }
  }

  // コレクターランクの7段階(駆け出し〜ミシック)の正式トロフィー画像を、
  // 既存のtrophyHeroImageHtml/trophyImageKey(js/app.js、新しい画像を
  // 一切生成しない)でそのまま表示する。ランク未到達(50個未満)の間は、
  // まだ獲得していないトロフィーの画像を表示しないため、汎用のメダル
  // アイコン(SVG)だけを表示する
  function renderCollectorRank() {
    if (typeof TrophyModule === "undefined" || typeof TrophyModule.getCollectorRankInfo !== "function") return;
    const info = TrophyModule.getCollectorRankInfo();

    const badgeWrap = $("myprofile-rank-badge-wrap");
    if (badgeWrap) {
      if (info.currentRankTrophyNumber && typeof trophyHeroImageHtml === "function" && typeof trophyImageKey === "function") {
        const fallback = `<span class="myprofile-rank-badge-fallback">🏅</span>`;
        badgeWrap.innerHTML = trophyHeroImageHtml(
          trophyImageKey(info.currentRankTrophyNumber), info.currentRankTrophyNumber, fallback, "72px"
        );
      } else {
        badgeWrap.innerHTML = `<span class="myprofile-rank-badge-fallback myprofile-rank-badge-fallback-unranked">🏅</span>`;
      }
    }

    const labelEl = $("myprofile-rank-label");
    if (labelEl) labelEl.textContent = info.currentRankName ? info.currentRankName : "ランク未認定";

    const earnedEl = $("myprofile-rank-earned");
    const totalEl = $("myprofile-rank-total");
    if (earnedEl) earnedEl.textContent = String(info.earnedCount);
    if (totalEl) totalEl.textContent = String(info.totalCount);

    const nextWrap = $("myprofile-rank-next-wrap");
    const nextNameEl = $("myprofile-rank-next-name");
    const remainingEl = $("myprofile-rank-remaining");
    if (info.isMaxRank) {
      if (nextWrap) nextWrap.classList.add("hidden");
      if (remainingEl) {
        // 「全420種類をすべて獲得」と断定すると、獲得数表示(420種類基準)と
        // 矛盾する可能性がある: ミシックランク自体の実際の獲得条件(既存仕様、
        // 変更禁止)は452ユニット基準のため、理論上は420種類に満たない状態で
        // 到達することもあり得る(国旗・首都の一方に大きく偏ったプレイ等)。
        // 数値の断定を避け、ランク到達そのものを伝える文言にする
        remainingEl.textContent = "ミシックランクに到達しました！トロフィーハンターの頂点です。";
        remainingEl.classList.add("is-complete");
      }
    } else {
      if (nextWrap) nextWrap.classList.remove("hidden");
      if (nextNameEl) nextNameEl.textContent = info.nextRankName || "";
      if (remainingEl) {
        remainingEl.textContent = `あと${info.remainingToNext}個`;
        remainingEl.classList.remove("is-complete");
      }
    }

    const barFill = $("myprofile-rank-bar-fill");
    if (barFill && typeof TrophyModule.truncatedPercent === "function") {
      const percent = TrophyModule.truncatedPercent(info.earnedCount, info.totalCount);
      barFill.style.width = `${Math.min(100, percent)}%`;
    }
  }

  // お気に入りトロフィー3枠。favoriteTrophyIds未設定(null)の場合も、
  // 一部だけ設定されている場合も、常に3つのスロットを描画し、空きは
  // 自然な「未設定」カードにする。各枠はタップ可能にし、空き枠は新規設定、
  // 設定済みの枠は変更・解除のためFavoriteSelectModule.open(slotIndex)を開く
  // (選択・保存のロジック自体はこのファイルでは持たず、専用モジュールに委譲する)
  function renderFavorites() {
    const grid = $("myprofile-favorites-grid");
    if (!grid) return;
    const active = ProfileModule.getActiveProfile();
    const ids = (active && Array.isArray(active.favoriteTrophyIds)) ? active.favoriteTrophyIds.slice(0, 3) : [];
    grid.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      const id = ids[i];
      const def = resolveEarnedTrophyDefinition(id);
      const slot = document.createElement("button");
      slot.type = "button";
      slot.className = "myprofile-favorite-slot" + (def ? "" : " is-empty");
      slot.setAttribute("aria-label", def ? `${def.name}(タップして変更・解除)` : "お気に入りトロフィーを設定");
      if (def && typeof trophyHeroImageHtml === "function" && typeof trophyImageKey === "function") {
        const fallback = `<span class="myprofile-favorite-fallback">🏆</span>`;
        const side = resolveTrophyImageSide(def);
        slot.innerHTML = `
          <div class="myprofile-favorite-image">${trophyHeroImageHtml(trophyImageKey(def.number, side), def.number, fallback, "148px")}</div>
          <p class="myprofile-favorite-name">${def.name}</p>`;
      } else {
        slot.innerHTML = `
          <div class="myprofile-favorite-image myprofile-favorite-empty-icon" aria-hidden="true">+</div>
          <p class="myprofile-favorite-name myprofile-favorite-name-empty">未設定</p>`;
      }
      const slotIndex = i;
      slot.addEventListener("click", () => {
        if (typeof FavoriteSelectModule !== "undefined" && typeof FavoriteSelectModule.open === "function") {
          FavoriteSelectModule.open(slotIndex);
        }
      });
      grid.appendChild(slot);
    }
  }

  // 生涯プレイ記録6項目。getLifetimeStats()(js/trophy.js、第3段階で新設)が
  // 既存の共通トロフィー進捗データ(累計プレイ回数・正解数・プレイ日の集合)
  // から算出した値と、新設した累計プレイ時間・最高連続正解をそのまま表示する
  function renderLifetimeStats() {
    if (typeof TrophyModule === "undefined" || typeof TrophyModule.getLifetimeStats !== "function") return;
    const stats = TrophyModule.getLifetimeStats();

    const playsEl = $("myprofile-stat-plays");
    if (playsEl) playsEl.textContent = stats.totalPlays.toLocaleString("ja-JP");

    const correctEl = $("myprofile-stat-correct");
    if (correctEl) correctEl.textContent = stats.totalCorrect.toLocaleString("ja-JP");

    const playtime = formatPlaySeconds(stats.totalPlaySeconds);
    const playtimeEl = $("myprofile-stat-playtime");
    const playtimeUnitEl = $("myprofile-stat-playtime-unit");
    if (playtimeEl) playtimeEl.textContent = playtime.value.toLocaleString("ja-JP");
    if (playtimeUnitEl) playtimeUnitEl.textContent = playtime.unit;

    const streakEl = $("myprofile-stat-streak");
    if (streakEl) streakEl.textContent = stats.bestStreak.toLocaleString("ja-JP");

    const startDateEl = $("myprofile-stat-startdate");
    if (startDateEl) startDateEl.textContent = formatStatDateString(stats.firstPlayDate);

    const daysPlayedEl = $("myprofile-stat-daysplayed");
    if (daysPlayedEl) daysPlayedEl.textContent = stats.totalDaysPlayed.toLocaleString("ja-JP");

    // 累計正解数・総プレイ回数などは既存データから正しく遡って集計できるが、
    // 累計プレイ時間・最高連続正解は今回新設した値のため、導入前のプレイは
    // 反映されない。totalPlaysが既に記録されているのにtotalPlaySecondsが
        // 0のままのプロフィール(=今回の機能追加より前からプレイしている
    // 既存プロフィール)にだけ、記録範囲についての補足を表示する
    const note = $("myprofile-stats-note");
    if (note) {
      const isLegacyProfileWithoutTiming = stats.totalPlays > 0 && stats.totalPlaySeconds === 0 && stats.bestStreak === 0;
      note.classList.toggle("hidden", !isLegacyProfileWithoutTiming);
    }
  }

  function render() {
    renderProfileCardBackground();
    renderIdentity();
    renderCollectorRank();
    renderFavorites();
    renderLifetimeStats();
  }

  function open() {
    // fitNameText()はclientWidthを使って1行に収まるか判定するため、
    // 画面がまだ非表示(display:none)のままrender()を呼ぶと幅が0になり
    // 正しく計算できない。showScreen()を先に呼び、画面を表示状態にして
    // からrender()する(同じ同期処理内のため、見た目のちらつきは発生しない)
    showScreen("screen-profile-myprofile");
    render();
  }

  function initUI() {
    const editBtn = $("btn-myprofile-edit");
    if (editBtn) {
      editBtn.addEventListener("click", () => {
        if (typeof ProfileModule !== "undefined" && typeof ProfileModule.openManageScreen === "function") {
          ProfileModule.openManageScreen({ returnTo: "screen-profile-myprofile" });
        }
      });
    }
    // シェア機能は後続の工程で実装する。ボタン自体はモックアップどおり
    // 配置するが、disabled属性で無効状態にしており、クリックしても
    // 何も起きない(動作しないボタンを有効状態のまま放置しない)
    const switchBtn = $("btn-myprofile-switch");
    if (switchBtn) {
      switchBtn.addEventListener("click", () => {
        if (typeof ProfileModule !== "undefined" && typeof ProfileModule.openSelectScreen === "function") {
          ProfileModule.openSelectScreen({ returnTo: "screen-profile-myprofile" });
        }
      });
    }

    // 国旗アイコンをタップすると、既存の国旗選択画面(プロフィール管理から
    // 「国旗を変更」した時と同じ画面・同じchangeFlag経路)を直接開く。
    // 新しい選択UIは作らず、戻り先だけマイプロフィール自身を指定する
    const flagWrap = $("myprofile-flag-wrap");
    if (flagWrap) {
      flagWrap.addEventListener("click", () => {
        if (typeof ProfileModule !== "undefined" && typeof ProfileModule.openCreateScreen === "function") {
          ProfileModule.openCreateScreen({ mode: "changeFlag", returnTo: "screen-profile-myprofile" });
        }
      });
    }

    // ネームフレーム(プレイヤー名を含む枠全体、標準フレーム時も同様)を
    // タップすると、既存のネームフレーム選択画面を直接開く。選択・保存・
    // 解放条件は既存のNameFrameModule/ProfileModuleにそのまま委譲し、
    // 戻り先だけマイプロフィール自身を指定する(国旗・称号と同じ経路)
    const openNameFrameSelect = () => {
      if (typeof NameFrameModule !== "undefined" && typeof NameFrameModule.openSelectScreen === "function") {
        NameFrameModule.openSelectScreen({ returnTo: "screen-profile-myprofile" });
      }
    };
    const nameFrameWrap = $("myprofile-name-frame");
    if (nameFrameWrap) nameFrameWrap.addEventListener("click", openNameFrameSelect);
    // 鉛筆バッジは枠の外側へわずかにはみ出す位置に配置しており(CSS参照)、
    // その「はみ出した部分」は#myprofile-name-frame(button)自体の矩形に
    // 含まれないため、バッジ自身にも同じクリック処理を登録し、バッジの
    // どこをタップしても選択画面が開くようにする
    const nameFrameEditBadge = document.querySelector(".myprofile-nameframe-edit-badge");
    if (nameFrameEditBadge) nameFrameEditBadge.addEventListener("click", openNameFrameSelect);

    // iPadの縦横回転等、この画面を表示したままビューポート幅が変わった
    // 場合に、プレイヤー名のフォントサイズ(fitNameText)を再計算する
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      const screenEl = $("screen-profile-myprofile");
      if (!screenEl || !screenEl.classList.contains("active")) return;
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => refreshNameFit(), 150);
    });
  }

  return { initUI, open, render };
})();
