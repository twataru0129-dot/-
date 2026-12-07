// ==========================================================
// お気に入りトロフィー選択・設定機能(第5段階)
//
// マイプロフィール画面の3枠(js/myprofile.js renderFavorites())のうち、
// タップされた1枠に設定するトロフィーを選ぶ専用画面。既存の処理を
// 最大限再利用する:
// - 獲得判定: TrophyModule.isEarnedAnySide()(分割型トロフィーの判定も
//   含め、既存のnameframes.js/profileshare.jsと全く同じ関数)
// - カテゴリー分類: js/app.jsのTOP_BUCKETS・classifyTopBucket()
//   (トロフィー一覧画面と同じ8分類をそのまま使う。新しい分類は作らない)
// - 画像解決: trophyImageKey()/resolveTrophyImageAssets()/
//   trophyHeroImageHtml()(いずれもjs/app.jsの既存公開関数)
// - 保存: ProfileModule.changeProfileFavorite()(js/profile.js、
//   changeProfileNameFrameと同じ「保存直前に再検証+CAS保存」方式)
//
// 保存は「このトロフィーを設定する」「設定を解除する」を押した時だけ
// 行う。キャンセル・画面を閉じる操作では一切保存しない(pendingTrophyId
// はこの画面内だけのローカルな一時状態で、確定操作まで永続化されない)
// ==========================================================

const FavoriteSelectModule = (() => {
  let editingSlotIndex = null;
  let originalTrophyId = null;
  let pendingTrophyId = null;
  let filterBucket = "all";
  let filterSearch = "";

  function $id(id) { return document.getElementById(id); }

  // favoriteTrophyIdsを常に3要素(未設定はnull)に正規化する。既存データが
  // 3件未満の配列(詰めた状態)・nullそのもの、いずれでも安全に扱う
  function normalizedFavorites(profile) {
    const raw = (profile && Array.isArray(profile.favoriteTrophyIds)) ? profile.favoriteTrophyIds.slice(0, 3) : [];
    while (raw.length < 3) raw.push(null);
    return raw;
  }

  // 不正(存在しない・未獲得)なtrophyIdは安全にnull扱いにする
  function resolveEarnedDef(trophyId) {
    if (!trophyId || typeof TrophyModule === "undefined") return null;
    if (typeof TrophyModule.isEarnedAnySide !== "function" || !TrophyModule.isEarnedAnySide(trophyId)) return null;
    if (typeof TrophyModule.getDefinition !== "function") return null;
    return TrophyModule.getDefinition(trophyId) || null;
  }

  // 分割型(国旗/首都)の表示面を解決する。js/myprofile.jsの
  // resolveTrophyImageSideと全く同じロジック(こちらも小さな純粋関数
  // のため、モジュール境界をまたいだ共有は行わず、既存の複数箇所の
  // 慣例(profileshare.js等)と同様にこの画面専用にも1つだけ持つ)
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
    return trophyHeroImageHtml(trophyImageKey(def.number, side), def.number, fallback, "120px");
  }

  function setStatus(text) {
    const el = $id("favorite-select-status");
    if (el) el.textContent = text || "";
  }

  // ---------- 画面上部: 現在の3枠(編集対象をゴールド枠線で強調) ----------
  function renderSlots() {
    const wrap = $id("favorite-select-slots");
    if (!wrap) return;
    const active = (typeof ProfileModule !== "undefined") ? ProfileModule.getActiveProfile() : null;
    const ids = normalizedFavorites(active);
    wrap.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      const def = resolveEarnedDef(ids[i]);
      const slot = document.createElement("div");
      slot.className = "favorite-select-slot" + (i === editingSlotIndex ? " is-editing" : "") + (def ? "" : " is-empty");
      if (def) {
        slot.innerHTML = `<div class="favorite-select-slot-image">${imageHtml(def)}</div><p class="favorite-select-slot-name">${escapeHtml(def.name)}</p>`;
      } else {
        slot.innerHTML = `<div class="favorite-select-slot-image favorite-select-slot-empty-icon" aria-hidden="true">+</div><p class="favorite-select-slot-name favorite-select-slot-name-empty">未設定</p>`;
      }
      wrap.appendChild(slot);
    }
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // ---------- カテゴリー(上位8分類、トロフィー一覧画面と同じ分類) ----------
  function renderBucketGrid() {
    const grid = $id("favorite-select-bucket-grid");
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
        renderGrid();
      });
      grid.appendChild(chip);
    });
  }

  // ---------- 獲得済みトロフィーのグリッド(検索・カテゴリーで絞り込み) ----------
  function renderGrid() {
    const grid = $id("favorite-select-grid");
    const emptyMsg = $id("favorite-select-empty-message");
    const resultCount = $id("favorite-select-result-count");
    const earnedCountEl = $id("favorite-select-earned-count");
    if (!grid || typeof TrophyModule === "undefined") return;

    const active = (typeof ProfileModule !== "undefined") ? ProfileModule.getActiveProfile() : null;
    const favIds = normalizedFavorites(active);
    const otherSlotIds = favIds.filter((id, i) => i !== editingSlotIndex && id);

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

    grid.innerHTML = "";
    if (totalEarnedCount === 0) {
      grid.classList.add("hidden");
      if (emptyMsg) {
        emptyMsg.textContent = "トロフィーを獲得すると、お気に入りに設定できます。";
        emptyMsg.classList.remove("hidden");
      }
      if (resultCount) resultCount.textContent = "";
      updateConfirmButtons();
      return;
    }
    if (earned.length === 0) {
      grid.classList.add("hidden");
      if (emptyMsg) {
        emptyMsg.textContent = "条件に一致するトロフィーがありません。";
        emptyMsg.classList.remove("hidden");
      }
      if (resultCount) resultCount.textContent = "0件";
      updateConfirmButtons();
      return;
    }
    grid.classList.remove("hidden");
    if (emptyMsg) emptyMsg.classList.add("hidden");
    if (resultCount) resultCount.textContent = `${earned.length}件`;

    earned.forEach((def) => {
      const isTakenElsewhere = otherSlotIds.includes(def.id);
      const isPending = pendingTrophyId === def.id;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "favorite-select-card" + (isPending ? " is-selected" : "") + (isTakenElsewhere ? " is-taken" : "");
      card.disabled = isTakenElsewhere;
      card.innerHTML = `
        <div class="favorite-select-card-image">${imageHtml(def)}</div>
        <p class="favorite-select-card-name">${escapeHtml(def.name)}</p>
        ${isPending ? '<span class="favorite-select-card-check" aria-hidden="true">✓</span>' : ""}
        ${isTakenElsewhere ? '<span class="favorite-select-card-taken-badge">設定済み</span>' : ""}
      `;
      if (!isTakenElsewhere) {
        card.addEventListener("click", () => {
          pendingTrophyId = (pendingTrophyId === def.id) ? null : def.id;
          renderGrid();
        });
      }
      grid.appendChild(card);
    });
    updateConfirmButtons();
  }

  function updateConfirmButtons() {
    const confirmBtn = $id("btn-favorite-select-confirm");
    const clearBtn = $id("btn-favorite-select-clear");
    if (confirmBtn) confirmBtn.disabled = !(pendingTrophyId && pendingTrophyId !== originalTrophyId);
    if (clearBtn) clearBtn.classList.toggle("hidden", !originalTrophyId);
  }

  function closeToMyProfile() {
    editingSlotIndex = null;
    originalTrophyId = null;
    pendingTrophyId = null;
    setStatus("");
    if (typeof showScreen === "function") showScreen("screen-profile-myprofile");
    if (typeof MyProfileModule !== "undefined" && typeof MyProfileModule.render === "function") MyProfileModule.render();
  }

  function applyChange(trophyId) {
    if (typeof ProfileModule === "undefined" || editingSlotIndex === null) return;
    const active = ProfileModule.getActiveProfile();
    if (!active) { setStatus("プロフィールが見つかりません"); return; }
    const result = ProfileModule.changeProfileFavorite(active.id, editingSlotIndex, trophyId);
    if (!result.ok) {
      setStatus(result.error || "保存に失敗しました");
      // 保存直前の再検証で弾かれた場合(他タブでの状態変化等)に備え、
      // 一覧を最新の状態に再描画しておく(選択そのものはやり直してもらう)
      renderGrid();
      return;
    }
    // closeToMyProfile()でマイプロフィール画面へ戻った後に評価・通知する
    // (showScreen()は表示中の画面を問答無用で切り替えるため、これより前に
    // 通知のshowScreen("screen-trophy-award")を呼んでしまうと、直後の
    // closeToMyProfile()自身のshowScreen()に即座に上書きされ、獲得演出が
    // ユーザーに一切見えないまま消えてしまう)
    closeToMyProfile();
    // No.57「栄光のショーケース」: 保存成功後に既存の共通トロフィー連鎖判定を
    // 呼ぶ。条件(3枠すべて非null・重複なし・全獲得済み)を満たしていない間は
    // 何も起きない(trophyIdがnull=解除操作でも安全に呼べる)。判定ロジック
    // 自体はjs/trophy.jsのcheck関数側に1箇所だけ存在し、ここでは重複させない
    if (typeof TrophyModule !== "undefined" && typeof TrophyModule.evaluateCommonTrophiesCatchUp === "function") {
      try {
        const newlyAwarded = TrophyModule.evaluateCommonTrophiesCatchUp();
        if (Array.isArray(newlyAwarded) && newlyAwarded.length && typeof notifyNonQuizTrophyAward === "function") {
          notifyNonQuizTrophyAward(newlyAwarded);
        }
      } catch (e) {
        console.warn("お気に入り設定後のトロフィー評価に失敗しました", e);
      }
    }
  }

  function open(slotIndex) {
    if (![0, 1, 2].includes(slotIndex)) return;
    if (typeof ProfileModule === "undefined") return;
    const active = ProfileModule.getActiveProfile();
    if (!active) return;
    const ids = normalizedFavorites(active);
    editingSlotIndex = slotIndex;
    originalTrophyId = ids[slotIndex] || null;
    pendingTrophyId = originalTrophyId;
    filterBucket = "all";
    filterSearch = "";
    const searchInput = $id("favorite-select-search-input");
    if (searchInput) searchInput.value = "";
    setStatus("");
    renderSlots();
    renderBucketGrid();
    renderGrid();
    if (typeof showScreen === "function") showScreen("screen-favorite-select");
  }

  function initUI() {
    const searchInput = $id("favorite-select-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        filterSearch = e.target.value;
        renderGrid();
      });
    }
    const confirmBtn = $id("btn-favorite-select-confirm");
    if (confirmBtn) confirmBtn.addEventListener("click", () => applyChange(pendingTrophyId));
    const clearBtn = $id("btn-favorite-select-clear");
    if (clearBtn) clearBtn.addEventListener("click", () => applyChange(null));
    const cancelTop = $id("btn-favorite-select-cancel");
    if (cancelTop) cancelTop.addEventListener("click", closeToMyProfile);
    const cancelBottom = $id("btn-favorite-select-cancel-bottom");
    if (cancelBottom) cancelBottom.addEventListener("click", closeToMyProfile);
  }

  return { initUI, open };
})();
