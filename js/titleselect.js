// ==========================================================
// 称号選択・設定機能(第6段階)
//
// マイプロフィール画面の称号表示部分(js/myprofile.js renderIdentity()の
// #myprofile-title)をタップすると開く、称号として設定するトロフィーを
// 選ぶ専用画面。お気に入りトロフィー選択画面(js/favoriteselect.js、
// 第5段階)と全く同じ既存処理・方式をそのまま再利用する:
// - 獲得判定: TrophyModule.isEarnedAnySide()(分割型トロフィーの判定も
//   含め、nameframes.js/favoriteselect.js/profileshare.jsと全く同じ関数)
// - カテゴリー分類: js/app.jsのTOP_BUCKETS・classifyTopBucket()
//   (トロフィー一覧画面・お気に入り選択画面と同じ8分類をそのまま使う)
// - 画像解決: trophyImageKey()/resolveTrophyImageAssets()/
//   trophyHeroImageHtml()(いずれもjs/app.jsの既存公開関数)
// - 保存: ProfileModule.changeProfileTitle()(js/profile.js、
//   changeProfileFavoriteと同じ「保存直前に再検証+CAS保存」方式)
// - 下部固定フッター: favorite-select-action-bar(お気に入り選択画面の
//   レビュー後修正で、背面が透けないよう不透明な単色+十分な下余白に
//   直したもの)をそのまま再利用し、同じ問題を再発させない
//
// お気に入りとの違いは「1個だけ選択」「正式名称の文字切れを防ぐため、
// グリッドではなく横長リスト表示」の2点のみ。保存はお気に入りと同様、
// 「この称号を設定する」「称号を解除する」を押した時だけ行う
// (pendingTrophyIdはこの画面内だけのローカルな一時状態)
// ==========================================================

const TitleSelectModule = (() => {
  let originalTrophyId = null;
  let pendingTrophyId = null;
  let filterBucket = "all";
  let filterSearch = "";
  let returnScreen = "screen-profile-myprofile";

  function $id(id) { return document.getElementById(id); }

  function resolveEarnedDef(trophyId) {
    if (!trophyId || typeof TrophyModule === "undefined") return null;
    if (typeof TrophyModule.isEarnedAnySide !== "function" || !TrophyModule.isEarnedAnySide(trophyId)) return null;
    if (typeof TrophyModule.getDefinition !== "function") return null;
    return TrophyModule.getDefinition(trophyId) || null;
  }

  // js/favoriteselect.jsのresolveImageSideと全く同じロジック(分割型の
  // 表示面解決。小さな純粋関数のため、既存の複数箇所の慣例と同様に
  // この画面専用にも1つだけ持つ。モジュール間の共有は行わない)
  function resolveImageSide(def) {
    if (!def || typeof TrophyModule === "undefined" || typeof TrophyModule.isDualSplitCardNumber !== "function") return undefined;
    if (!TrophyModule.isDualSplitCardNumber(def.number)) return undefined;
    if (TrophyModule.isEarned(def.id, "flag")) return "flag";
    if (TrophyModule.isEarned(def.id, "capital")) return "capital";
    return "flag";
  }

  function imageHtml(def) {
    if (typeof trophyHeroImageHtml !== "function" || typeof trophyImageKey !== "function") {
      return `<span class="favorite-select-fallback">🏆</span>`;
    }
    const fallback = `<span class="favorite-select-fallback">🏆</span>`;
    const side = resolveImageSide(def);
    return trophyHeroImageHtml(trophyImageKey(def.number, side), def.number, fallback, "64px");
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function setStatus(text) {
    const el = $id("title-select-status");
    if (el) el.textContent = text || "";
  }

  // ---------- 画面上部: 現在設定中の称号 ----------
  function renderCurrent() {
    const el = $id("title-select-current");
    if (!el) return;
    const def = resolveEarnedDef(pendingTrophyId);
    if (def) {
      el.textContent = `現在の選択: ${def.name}`;
      el.classList.remove("is-unset");
    } else {
      el.textContent = "現在の選択: 称号未設定";
      el.classList.add("is-unset");
    }
  }

  // ---------- カテゴリー(上位8分類、トロフィー一覧画面・お気に入り選択画面と同じ分類) ----------
  function renderBucketGrid() {
    const grid = $id("title-select-bucket-grid");
    if (!grid || typeof TOP_BUCKETS === "undefined" || typeof TrophyModule === "undefined") return;
    const defs = TrophyModule.getAllDefinitions();
    const earnedDefs = defs.filter((d) => TrophyModule.isEarnedAnySide(d.id));
    const counts = { all: earnedDefs.length };
    TOP_BUCKETS.forEach((b) => { if (b.id !== "all") counts[b.id] = 0; });
    earnedDefs.forEach((d) => {
      const bucketId = (typeof classifyTopBucket === "function") ? classifyTopBucket(d.mode, d.category) : "common";
      if (counts[bucketId] === undefined) counts[bucketId] = 0;
      counts[bucketId] += 1;
    });
    grid.innerHTML = "";
    TOP_BUCKETS.forEach((b) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "favorite-select-bucket-chip" + (b.id === filterBucket ? " is-active" : "");
      chip.innerHTML = `<span aria-hidden="true">${b.icon}</span> ${escapeHtml(b.label)} <span class="favorite-select-bucket-count">${counts[b.id] || 0}</span>`;
      chip.addEventListener("click", () => {
        filterBucket = b.id;
        renderBucketGrid();
        renderList();
      });
      grid.appendChild(chip);
    });
  }

  // ---------- 獲得済みトロフィーの横長リスト(検索・カテゴリーで絞り込み) ----------
  // お気に入り選択画面はグリッド(正方形カード)だが、ここでは正式名称が
  // そのまま称号になるため、長い名称でも省略・文字切れが起きないよう
  // 横長の1行リスト形式(名前は折り返し可)にしている
  function renderList() {
    const list = $id("title-select-list");
    const emptyMsg = $id("title-select-empty-message");
    const resultCount = $id("title-select-result-count");
    const earnedCountEl = $id("title-select-earned-count");
    if (!list || typeof TrophyModule === "undefined") return;

    const defs = TrophyModule.getAllDefinitions();
    let earned = defs.filter((d) => TrophyModule.isEarnedAnySide(d.id));
    const totalEarnedCount = earned.length;
    if (earnedCountEl) earnedCountEl.textContent = `獲得済みトロフィー: ${totalEarnedCount}個`;

    if (filterBucket !== "all" && typeof classifyTopBucket === "function") {
      earned = earned.filter((d) => classifyTopBucket(d.mode, d.category) === filterBucket);
    }
    const q = filterSearch.trim().toLowerCase();
    if (q) {
      earned = earned.filter((d) => (d.name || "").toLowerCase().includes(q) || String(d.number) === q);
    }
    earned.sort((a, b) => a.number - b.number);

    list.innerHTML = "";
    if (totalEarnedCount === 0) {
      list.classList.add("hidden");
      if (emptyMsg) {
        emptyMsg.textContent = "トロフィーを獲得すると、称号に設定できます。";
        emptyMsg.classList.remove("hidden");
      }
      if (resultCount) resultCount.textContent = "";
      updateConfirmButtons();
      return;
    }
    if (earned.length === 0) {
      list.classList.add("hidden");
      if (emptyMsg) {
        emptyMsg.textContent = "条件に一致するトロフィーがありません。";
        emptyMsg.classList.remove("hidden");
      }
      if (resultCount) resultCount.textContent = "0件";
      updateConfirmButtons();
      return;
    }
    list.classList.remove("hidden");
    if (emptyMsg) emptyMsg.classList.add("hidden");
    if (resultCount) resultCount.textContent = `${earned.length}件`;

    earned.forEach((def) => {
      const isPending = pendingTrophyId === def.id;
      const row = document.createElement("button");
      row.type = "button";
      row.className = "title-select-row" + (isPending ? " is-selected" : "");
      row.innerHTML = `
        <div class="title-select-row-image">${imageHtml(def)}</div>
        <p class="title-select-row-name">${escapeHtml(def.name)}</p>
        ${isPending ? '<span class="title-select-row-check" aria-hidden="true">✓</span>' : ""}
      `;
      row.addEventListener("click", () => {
        pendingTrophyId = (pendingTrophyId === def.id) ? null : def.id;
        renderCurrent();
        renderList();
      });
      list.appendChild(row);
    });
    updateConfirmButtons();
  }

  function updateConfirmButtons() {
    const confirmBtn = $id("btn-title-select-confirm");
    const clearBtn = $id("btn-title-select-clear");
    if (confirmBtn) confirmBtn.disabled = !(pendingTrophyId && pendingTrophyId !== originalTrophyId);
    if (clearBtn) clearBtn.classList.toggle("hidden", !originalTrophyId);
  }

  function closeScreen() {
    originalTrophyId = null;
    pendingTrophyId = null;
    setStatus("");
    const target = returnScreen;
    returnScreen = "screen-profile-myprofile";
    if (typeof showScreen === "function") showScreen(target);
    if (typeof MyProfileModule !== "undefined" && typeof MyProfileModule.render === "function") MyProfileModule.render();
  }

  function applyChange(trophyId) {
    if (typeof ProfileModule === "undefined") return;
    const active = ProfileModule.getActiveProfile();
    if (!active) { setStatus("プロフィールが見つかりません"); return; }
    const result = ProfileModule.changeProfileTitle(active.id, trophyId);
    if (!result.ok) {
      setStatus(result.error || "保存に失敗しました");
      // 保存直前の再検証で弾かれた場合(他タブでの状態変化・プロフィール
      // 切り替え等)に備え、一覧を最新の状態に再描画しておく
      renderCurrent();
      renderList();
      return;
    }
    // closeScreen()でマイプロフィール画面へ戻った後に評価・通知する
    // (showScreen()は表示中の画面を問答無用で切り替えるため、closeScreen()
    // より前に通知のshowScreen("screen-trophy-award")を呼んでしまうと、
    // 直後のcloseScreen()自身のshowScreen(target)に即座に上書きされ、
    // 獲得演出がユーザーに一切見えないまま消えてしまう)
    closeScreen();
    // No.56「自分だけの証」: 有効な称号を正常に保存できた場合のみ評価する
    // (trophyId===nullの解除操作では評価しない)。既存の共通トロフィー
    // 連鎖判定(アプリ起動時の救済付与とも同じ経路)をそのまま呼ぶだけで、
    // 判定・二重付与防止・通知はすべて既存の仕組みに委ねる
    if (trophyId !== null && typeof TrophyModule !== "undefined" && typeof TrophyModule.evaluateCommonTrophiesCatchUp === "function") {
      try {
        const newlyAwarded = TrophyModule.evaluateCommonTrophiesCatchUp();
        if (Array.isArray(newlyAwarded) && newlyAwarded.length && typeof notifyNonQuizTrophyAward === "function") {
          notifyNonQuizTrophyAward(newlyAwarded);
        }
      } catch (e) {
        console.warn("称号設定後のトロフィー評価に失敗しました", e);
      }
    }
  }

  // options.returnScreen: 呼び出し元の画面ID。キャンセル・確定後に
  // その画面へ戻る(省略時はマイプロフィール画面)。マイプロフィール画面の
  // 称号表示タップ、プロフィール編集画面の「称号を変更」ボタンの
  // どちらからも開けるようにするため、戻り先を呼び出し時に記録する
  function open(options) {
    if (typeof ProfileModule === "undefined") return;
    const active = ProfileModule.getActiveProfile();
    if (!active) return;
    returnScreen = (options && typeof options.returnScreen === "string") ? options.returnScreen : "screen-profile-myprofile";
    originalTrophyId = active.titleTrophyId || null;
    pendingTrophyId = originalTrophyId;
    filterBucket = "all";
    filterSearch = "";
    const searchInput = $id("title-select-search-input");
    if (searchInput) searchInput.value = "";
    setStatus("");
    renderCurrent();
    renderBucketGrid();
    renderList();
    if (typeof showScreen === "function") showScreen("screen-title-select");
  }

  function initUI() {
    const searchInput = $id("title-select-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        filterSearch = e.target.value;
        renderList();
      });
    }
    const confirmBtn = $id("btn-title-select-confirm");
    if (confirmBtn) confirmBtn.addEventListener("click", () => applyChange(pendingTrophyId));
    const clearBtn = $id("btn-title-select-clear");
    if (clearBtn) clearBtn.addEventListener("click", () => applyChange(null));
    const cancelTop = $id("btn-title-select-cancel");
    if (cancelTop) cancelTop.addEventListener("click", closeScreen);
    const cancelBottom = $id("btn-title-select-cancel-bottom");
    if (cancelBottom) cancelBottom.addEventListener("click", closeScreen);

    const editBtn = document.getElementById("btn-myprofile-title-edit");
    if (editBtn) editBtn.addEventListener("click", () => open({ returnScreen: "screen-profile-myprofile" }));
    const manageBtn = document.getElementById("btn-profile-change-title");
    if (manageBtn) manageBtn.addEventListener("click", () => open({ returnScreen: "screen-profile-manage" }));
  }

  return { initUI, open };
})();
