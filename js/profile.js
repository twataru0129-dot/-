// ==========================================================
// プロフィール機能(第1段階): プロフィール管理・保存データ管理基盤
//
// このファイルはjs/storage.js・js/trophy.jsより前に読み込まれる必要がある。
// PROFILE_BASE_PREFIX(国・端末共有データの接頭辞)を、storage.js側の
// STORAGE_PREFIX(プロフィールごとに分離したデータの接頭辞 =
// PROFILE_BASE_PREFIX + アクティブなプロフィールID + "_")が
// 参照するため。これにより、既存のStorage/TrophyModule内の数百箇所の
// 呼び出し元(mode引数を渡すだけの既存コード)を一切変更せずに、
// 称号・トロフィー・記録等を自動的にプロフィールごとに分離できる。
//
// 保存領域の分類(ユーザー仕様6章「プロフィールIDと保存設計」準拠):
//   A. プロフィールごとに独立させるデータ: 以下のPER_PROFILE_KEY_SUFFIXES
//      (js/storage.js・js/trophy.jsが保持するキーの接尾辞一覧。この配列を
//      移行・削除処理の両方で共有し、2箇所に重複して書かない)
//   B. 端末内で共有するデータ: 効果音設定(wfq_v1_sound_enabled)・
//      「世界の国どこかな？」ランキング(wfq_v1_findcountry_ranking)・
//      地図ピン表示設定(wfq_v1_map_pins_visible)。これらは
//      PROFILE_BASE_PREFIXのまま、プロフィールの影響を一切受けない。
//   C. 全プロフィールで共通利用する静的データ: COUNTRIES・トロフィー定義・
//      各種画像・問題データ等(そもそも保存領域を持たないコード/データ)
// ==========================================================

const PROFILE_BASE_PREFIX = (typeof window !== "undefined" && typeof window.__WFQ_LAB_STORAGE_PREFIX__ === "string" && window.__WFQ_LAB_STORAGE_PREFIX__)
  ? window.__WFQ_LAB_STORAGE_PREFIX__
  : "wfq_v1_";

const PROFILE_REGISTRY_KEY = PROFILE_BASE_PREFIX + "profiles";
const PROFILE_REGISTRY_VERSION = 1;
const PROFILE_MAX_COUNT = 10;
const PROFILE_NAME_MAX_LENGTH = 12;

// js/storage.js(TITLES・ATTEMPTS・BEST_RATE・BEST_RECORDS×国旗/首都)・
// js/storage.js(findcountry_collection/progress/nomiss_progress/pro_tiny・
// encyclopedia_visited/map_checked/reviewed/region_visited/search_opened・
// seven_wonders_lock)・js/trophy.js(trophy_earned/trophy_stats/
// common_progress)が、STORAGE_PREFIX(=PROFILE_BASE_PREFIX+"pf<id>_")から
// 作る接尾辞と完全に同じ文字列をここに列挙する。新しい保存キーを追加した
// 場合は、それがプロフィール固有のデータであればこの配列にも追加すること
// (そうしないと、移行・削除・データリセットの対象から漏れてしまう)
const PER_PROFILE_KEY_SUFFIXES = [
  "earned_titles", "attempts_count", "best_rate", "best_records",
  "capital_earned_titles", "capital_attempts_count", "capital_best_rate", "capital_best_records",
  "findcountry_collection", "findcountry_progress", "findcountry_nomiss_progress", "findcountry_pro_tiny",
  "encyclopedia_visited", "encyclopedia_map_checked", "encyclopedia_reviewed",
  "encyclopedia_region_visited", "encyclopedia_search_opened",
  "seven_wonders_lock",
  "trophy_earned", "trophy_stats", "common_progress",
];

function profileSafeGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
function profileSafeSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
}
function profileSafeRemove(key) {
  try { localStorage.removeItem(key); return true; } catch (e) { return false; }
}

function profileStorageKeyFor(profileId, suffix) {
  return PROFILE_BASE_PREFIX + profileId + "_" + suffix;
}

function emptyProfileRegistry() {
  return { version: PROFILE_REGISTRY_VERSION, nextSeq: 1, activeProfileId: null, profiles: [] };
}

function isValidProfileEntry(p) {
  return !!p && typeof p === "object"
    && typeof p.id === "string" && p.id.length > 0
    && typeof p.name === "string" && p.name.length > 0
    && typeof p.flagId === "string" && p.flagId.length > 0
    && typeof p.createdAt === "string";
}

function loadProfileRegistry() {
  const raw = profileSafeGet(PROFILE_REGISTRY_KEY);
  if (!raw) return emptyProfileRegistry();
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || parsed.version !== PROFILE_REGISTRY_VERSION
      || !Array.isArray(parsed.profiles) || !Number.isFinite(parsed.nextSeq)) {
      return emptyProfileRegistry();
    }
    parsed.profiles = parsed.profiles.filter(isValidProfileEntry);
    return parsed;
  } catch (e) {
    console.warn("プロフィール一覧の読み込みに失敗しました。空の状態として扱います", e);
    return emptyProfileRegistry();
  }
}

function saveProfileRegistry(reg) {
  return profileSafeSet(PROFILE_REGISTRY_KEY, JSON.stringify(reg));
}

// ---------- 国旗(プロフィールアイコン)の確定idリスト ----------
let profileFlagListCache = null;
function profileFlagList() {
  if (!profileFlagListCache) {
    profileFlagListCache = (typeof COUNTRIES !== "undefined" ? COUNTRIES : []).map((c) => ({
      id: c.id, name: c.name, region: c.region, regionJa: c.regionJa, flag: c.flag,
      aliases: Array.isArray(c.aliases) ? c.aliases : [],
    }));
  }
  return profileFlagListCache;
}
let profileFlagIdSetCache = null;
function isValidProfileFlagId(id) {
  if (!profileFlagIdSetCache) profileFlagIdSetCache = new Set(profileFlagList().map((c) => c.id));
  return typeof id === "string" && profileFlagIdSetCache.has(id);
}
function profileFlagEntry(id) {
  return profileFlagList().find((c) => c.id === id) || null;
}

// 地域の表示順(既存のCOUNTRIES.regionと完全に同じキー・既存データの区分と
// 不整合が生じないようにする)
const PROFILE_REGION_ORDER = [
  { key: "asia", label: "アジア" },
  { key: "europe", label: "ヨーロッパ" },
  { key: "africa", label: "アフリカ" },
  { key: "namerica", label: "北アメリカ" },
  { key: "samerica", label: "南アメリカ" },
  { key: "oceania", label: "オセアニア" },
];

// ---------- 名前のバリデーション ----------
// コードポイント単位(Array.from)で数えることで、絵文字等のサロゲート
// ペア文字を1文字として正しく数える(String.lengthによる過大カウントを防ぐ)
function profileNameCodePointLength(str) {
  return Array.from(str).length;
}
function sanitizeProfileNameInput(raw) {
  // 前後の半角・全角空白を除去(全角スペースU+3000はJSのtrim()では
  // 除去されないため、明示的に対象へ含める)
  return (typeof raw === "string" ? raw : "").replace(/^[\s　]+|[\s　]+$/g, "");
}
function validateProfileName(raw) {
  const name = sanitizeProfileNameInput(raw);
  if (name.length === 0) return { ok: false, name, error: "名前を入力してください" };
  const len = profileNameCodePointLength(name);
  if (len > PROFILE_NAME_MAX_LENGTH) return { ok: false, name, error: `名前は${PROFILE_NAME_MAX_LENGTH}文字以内で入力してください` };
  return { ok: true, name, error: "" };
}

// ---------- 既存(移行前)保存データの検出 ----------
// PER_PROFILE_KEY_SUFFIXESのいずれかが、プロフィール接頭辞なし
// (PROFILE_BASE_PREFIXのみ)で存在するかどうかを調べる。1つでも存在すれば
// 「移行対象の既存データあり」とみなす
function hasLegacyProfileData() {
  return PER_PROFILE_KEY_SUFFIXES.some((suffix) => profileSafeGet(PROFILE_BASE_PREFIX + suffix) !== null);
}

// 指定したプロフィールID宛てに、既存(移行前)の保存データを安全にコピーする。
// 手順(いずれも「移行成功前に旧データを削除しない」「失敗時に空データで
// 上書きしない」を満たすための順序):
//   1. 対象キーごとに「移行前の値」を読み取る
//   2. 新しい(プロフィール接頭辞付きの)キーへそのままコピーする
//   3. コピー後に新キーを読み戻し、元の値と完全一致するか検証する
//   4. 1つでも不一致(=保存失敗)があれば、どのキーも削除しない
//      (コピー自体は残る。重複は許容し、データ消失だけを避ける)
//   5. 全て一致していれば、このときだけ移行前のキーを削除する
// 戻り値: { migratedCount, failedSuffixes }
function migrateLegacyDataInto(profileId) {
  const presentSuffixes = PER_PROFILE_KEY_SUFFIXES.filter((suffix) => profileSafeGet(PROFILE_BASE_PREFIX + suffix) !== null);
  if (presentSuffixes.length === 0) return { migratedCount: 0, failedSuffixes: [] };

  const failedSuffixes = [];
  const copiedSuffixes = [];
  presentSuffixes.forEach((suffix) => {
    const legacyKey = PROFILE_BASE_PREFIX + suffix;
    const newKey = profileStorageKeyFor(profileId, suffix);
    const value = profileSafeGet(legacyKey);
    if (value === null) return;
    const saved = profileSafeSet(newKey, value);
    const verify = profileSafeGet(newKey);
    if (!saved || verify !== value) {
      failedSuffixes.push(suffix);
    } else {
      copiedSuffixes.push(suffix);
    }
  });

  // 1件でも検証に失敗した場合は、どの旧キーも削除しない(安全側に倒す)。
  // 検証に成功した分のコピーはそのまま残してよい(新旧に同じデータが
  // 二重に存在するだけで、データが失われるわけではない)
  if (failedSuffixes.length === 0) {
    copiedSuffixes.forEach((suffix) => profileSafeRemove(PROFILE_BASE_PREFIX + suffix));
  }
  return { migratedCount: copiedSuffixes.length, failedSuffixes };
}

// 指定したプロフィールIDに属する、プロフィール固有データをすべて削除する
// (プロフィール削除時専用。他プロフィールの接頭辞には一切触れない)
function deleteProfileOwnedData(profileId) {
  PER_PROFILE_KEY_SUFFIXES.forEach((suffix) => profileSafeRemove(profileStorageKeyFor(profileId, suffix)));
}

// ==========================================================
// ProfileModule 公開API
// ==========================================================
const ProfileModule = {
  BASE_PREFIX: PROFILE_BASE_PREFIX,
  MAX_COUNT: PROFILE_MAX_COUNT,
  NAME_MAX_LENGTH: PROFILE_NAME_MAX_LENGTH,

  // storage.js(STORAGE_PREFIX算出用)から同期的に呼ばれる。プロフィールが
  // まだ1件も存在しない間(初回起動・プロフィール作成フォーム表示中)は、
  // 実在しないプレースホルダーIDを返す。この間はForced作成画面が
  // ゲームへの導線をすべて塞いでいるため、このプレースホルダー名前空間に
  // 書き込みが発生することはない(読み込みのみが発生しても、空データとして
  // 安全に扱われるだけで実害はない)
  getActiveProfileIdForStorage() {
    const reg = loadProfileRegistry();
    if (reg.activeProfileId && reg.profiles.some((p) => p.id === reg.activeProfileId)) {
      return reg.activeProfileId;
    }
    return "_pending";
  },

  hasAnyProfile() {
    return loadProfileRegistry().profiles.length > 0;
  },

  listProfiles() {
    return loadProfileRegistry().profiles.slice();
  },

  getActiveProfile() {
    const reg = loadProfileRegistry();
    return reg.profiles.find((p) => p.id === reg.activeProfileId) || null;
  },

  flagList() { return profileFlagList(); },
  flagEntry(id) { return profileFlagEntry(id); },
  regionOrder() { return PROFILE_REGION_ORDER.slice(); },
  hasLegacyProfileData,
  validateProfileName,

  // 現在アクティブなプロフィールのトロフィー獲得数/総数キャッシュを、
  // 実際の判定ロジック(TrophyModule.getProgressSummary。452等を
  // 画面側にハードコードしないための唯一の集計処理)で再計算し、
  // レジストリへ保存する。他のプロフィールの数値は、そのプロフィールが
  // アクティブだった間に同じ仕組みで記録された値をそのまま使う
  // (プレイしていないプロフィールの実績は、アクティブな間しか変化し得ない
  // ため、この方式で常に正確な値を保てる)
  refreshActiveProfileTrophyCache() {
    try {
      if (typeof TrophyModule === "undefined" || typeof TrophyModule.getProgressSummary !== "function") return;
      const reg = loadProfileRegistry();
      const active = reg.profiles.find((p) => p.id === reg.activeProfileId);
      if (!active) return;
      const summary = TrophyModule.getProgressSummary();
      active.trophyEarnedCount = summary.earnedCount;
      active.trophyTotalCount = summary.totalCount;
      saveProfileRegistry(reg);
    } catch (e) {
      console.warn("プロフィールのトロフィー集計キャッシュの更新に失敗しました", e);
    }
  },

  // 新規プロフィールを作成する。戻り値: { ok, error?, profile? }
  // レジストリへ書き込む「前」にのみ移行コピーを行い、レジストリへの
  // 書き込み(id確定)を最後の1手順にすることで、作成処理が途中で
  // 中断されても安全に再実行できる(同じnextSeqのままなら同じIDを再利用
  // するため、移行コピー自体のやり直しになるだけでデータは失われない)
  createProfile({ name, flagId }) {
    const validated = validateProfileName(name);
    if (!validated.ok) return { ok: false, error: validated.error };
    if (!isValidProfileFlagId(flagId)) return { ok: false, error: "国旗を選択してください" };

    const reg = loadProfileRegistry();
    if (reg.profiles.length >= PROFILE_MAX_COUNT) {
      return { ok: false, error: `プロフィールは最大${PROFILE_MAX_COUNT}人まで作成できます` };
    }

    const isFirstEver = reg.profiles.length === 0;
    const seq = reg.nextSeq || 1;
    const profileId = "p" + seq;

    if (isFirstEver) {
      // 初回のプロフィール作成時だけ、既存(移行前)データの移行を試みる。
      // 2人目以降の追加プロフィールには、既存データを複製しない
      migrateLegacyDataInto(profileId);
    }

    const trophySummaryForNewProfile = (() => {
      try {
        if (typeof TrophyModule !== "undefined" && typeof TrophyModule.getProgressSummary === "function") {
          // totalCountは獲得状況に関わらず常に一定(全トロフィー定義数)の
          // ため、どのプロフィールの文脈で呼んでも同じ値になる。
          // 新規プロフィールのearnedCountは移行直後の実際の獲得数
          // (多くの場合0、移行があった場合はその引き継いだ実績)にする
          return TrophyModule.getProgressSummary();
        }
      } catch (e) { /* noop */ }
      return { earnedCount: 0, totalCount: 0 };
    })();

    const entry = {
      id: profileId,
      name: validated.name,
      flagId,
      createdAt: new Date().toISOString(),
      schemaVersion: 1,
      nameFrameId: null,
      backgroundId: null,
      favoriteTrophyIds: null,
      trophyEarnedCount: isFirstEver ? trophySummaryForNewProfile.earnedCount || 0 : 0,
      trophyTotalCount: trophySummaryForNewProfile.totalCount || 0,
    };
    reg.profiles.push(entry);
    reg.nextSeq = seq + 1;
    reg.activeProfileId = profileId;
    const saved = saveProfileRegistry(reg);
    if (!saved) return { ok: false, error: "プロフィールの保存に失敗しました" };
    return { ok: true, profile: entry };
  },

  renameProfile(profileId, newName) {
    const validated = validateProfileName(newName);
    if (!validated.ok) return { ok: false, error: validated.error };
    const reg = loadProfileRegistry();
    const target = reg.profiles.find((p) => p.id === profileId);
    if (!target) return { ok: false, error: "プロフィールが見つかりません" };
    target.name = validated.name;
    if (!saveProfileRegistry(reg)) return { ok: false, error: "保存に失敗しました" };
    return { ok: true, profile: target };
  },

  changeProfileFlag(profileId, flagId) {
    if (!isValidProfileFlagId(flagId)) return { ok: false, error: "国旗を選択してください" };
    const reg = loadProfileRegistry();
    const target = reg.profiles.find((p) => p.id === profileId);
    if (!target) return { ok: false, error: "プロフィールが見つかりません" };
    target.flagId = flagId;
    if (!saveProfileRegistry(reg)) return { ok: false, error: "保存に失敗しました" };
    return { ok: true, profile: target };
  },

  // 他プロフィールへの切り替え。保存データの名前空間(STORAGE_PREFIX)が
  // 変わるため、進行中の非同期処理・タイマー・メモリ上のキャッシュが
  // 新しいプロフィールの文脈に混ざらないよう、必ずページを再読み込みする
  switchProfile(profileId) {
    const reg = loadProfileRegistry();
    const target = reg.profiles.find((p) => p.id === profileId);
    if (!target) return { ok: false, error: "プロフィールが見つかりません" };
    if (reg.activeProfileId === profileId) return { ok: true, reloaded: false };
    reg.activeProfileId = profileId;
    if (!saveProfileRegistry(reg)) return { ok: false, error: "保存に失敗しました" };
    window.location.reload();
    return { ok: true, reloaded: true };
  },

  // 最後の1人は削除できない。削除対象がアクティブなプロフィールの場合は
  // 残りの先頭プロフィールに切り替えてからページを再読み込みする
  deleteProfile(profileId) {
    const reg = loadProfileRegistry();
    if (reg.profiles.length <= 1) return { ok: false, error: "最後の1人のプロフィールは削除できません" };
    const idx = reg.profiles.findIndex((p) => p.id === profileId);
    if (idx === -1) return { ok: false, error: "プロフィールが見つかりません" };

    const wasActive = reg.activeProfileId === profileId;
    reg.profiles.splice(idx, 1);
    if (wasActive) {
      reg.activeProfileId = reg.profiles[0].id;
    }
    const saved = saveProfileRegistry(reg);
    if (!saved) return { ok: false, error: "保存に失敗しました" };
    // レジストリから除外した後にだけ、このプロフィール固有のデータを削除する
    deleteProfileOwnedData(profileId);
    if (wasActive) {
      window.location.reload();
      return { ok: true, reloaded: true };
    }
    return { ok: true, reloaded: false };
  },
};

// ==========================================================
// 画面描画・イベント配線(screen-profile-select/create/manage、
// ホーム画面のプロフィールボタン)。既存のapp.jsのshowScreen()/$()/
// showResetConfirmStep()をそのまま再利用する(いずれもグローバル関数。
// 実行時(DOMContentLoaded後)にはjs/app.jsの読み込みが完了しているため、
// このファイルの関数定義の中で参照するだけなら読み込み順を問わない)
// ==========================================================
(function () {
  function $(id) { return document.getElementById(id); }

  function escapeForAttr(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  // ---------- ホーム画面のプロフィールボタン ----------
  function renderHomeProfileButton() {
    const active = ProfileModule.getActiveProfile();
    const nameEl = $("home-profile-name");
    const flagEl = $("home-profile-flag-img");
    if (!active || !nameEl || !flagEl) return;
    nameEl.textContent = active.name;
    const flag = profileFlagEntry(active.flagId);
    flagEl.src = flag ? flag.flag : "";
    flagEl.alt = "";
  }

  function initHomeProfileButton() {
    const btn = $("btn-profile-open");
    if (!btn) return;
    renderHomeProfileButton();
    btn.addEventListener("click", () => {
      openSelectScreen();
    });
  }

  // ---------- プロフィール選択画面 ----------
  function renderProfileSelectList() {
    ProfileModule.refreshActiveProfileTrophyCache();
    const reg = loadProfileRegistry();
    const list = $("profile-select-list");
    if (!list) return;
    list.innerHTML = "";
    reg.profiles.forEach((p) => {
      const flag = profileFlagEntry(p.flagId);
      const isActive = p.id === reg.activeProfileId;
      const total = p.trophyTotalCount || 0;
      const earned = p.trophyEarnedCount || 0;
      const percent = (typeof TrophyModule !== "undefined" && typeof TrophyModule.truncatedPercent === "function")
        ? TrophyModule.truncatedPercent(earned, total) : 0;

      const card = document.createElement("button");
      card.type = "button";
      card.className = "profile-select-card" + (isActive ? " is-active" : "");
      card.dataset.profileId = p.id;

      const flagImg = document.createElement("img");
      flagImg.className = "profile-select-card-flag";
      flagImg.src = flag ? flag.flag : "";
      flagImg.alt = "";
      card.appendChild(flagImg);

      const main = document.createElement("span");
      main.className = "profile-select-card-main";

      const nameRow = document.createElement("span");
      nameRow.className = "profile-select-card-name-row";
      const nameSpan = document.createElement("span");
      nameSpan.className = "profile-select-card-name";
      nameSpan.textContent = p.name;
      nameRow.appendChild(nameSpan);
      if (isActive) {
        const badge = document.createElement("span");
        badge.className = "profile-select-card-active-badge";
        badge.textContent = "✓ 使用中";
        nameRow.appendChild(badge);
      }
      main.appendChild(nameRow);

      const statsRow = document.createElement("span");
      statsRow.className = "profile-select-card-stats-row";
      statsRow.innerHTML = `<span class="profile-select-card-trophy-icon" aria-hidden="true">🏆</span>` +
        `<span class="profile-select-card-trophy-text">${earned} / ${total}</span>` +
        `<span class="profile-select-card-percent">${percent}%</span>`;
      main.appendChild(statsRow);

      const track = document.createElement("span");
      track.className = "profile-select-card-progress-track";
      const fill = document.createElement("span");
      fill.className = "profile-select-card-progress-fill";
      fill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
      track.appendChild(fill);
      main.appendChild(track);

      card.appendChild(main);

      card.addEventListener("click", () => {
        if (isActive) return;
        ProfileModule.switchProfile(p.id);
      });
      list.appendChild(card);
    });
  }

  function openSelectScreen() {
    renderProfileSelectList();
    showScreen("screen-profile-select");
  }

  // ---------- 国旗ピッカー(新規作成・国旗変更の両方で共有) ----------
  let flagGridBuilt = false;
  let flagPickerSelectedId = null;
  let flagPickerRegion = "all";
  let flagPickerSearch = "";

  function buildFlagGridOnce() {
    if (flagGridBuilt) return;
    flagGridBuilt = true;
    const grid = $("profile-flag-grid");
    const filterWrap = $("profile-flag-region-filter");
    if (!grid || !filterWrap) return;

    const allChip = document.createElement("button");
    allChip.type = "button";
    allChip.className = "profile-flag-region-chip";
    allChip.dataset.region = "all";
    allChip.textContent = "すべて";
    filterWrap.appendChild(allChip);
    ProfileModule.regionOrder().forEach((r) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "profile-flag-region-chip";
      chip.dataset.region = r.key;
      chip.textContent = r.label;
      filterWrap.appendChild(chip);
    });
    filterWrap.addEventListener("click", (e) => {
      const chip = e.target.closest(".profile-flag-region-chip");
      if (!chip) return;
      flagPickerRegion = chip.dataset.region;
      filterWrap.querySelectorAll(".profile-flag-region-chip").forEach((c) => {
        c.classList.toggle("is-selected", c === chip);
      });
      applyFlagFilter();
    });
    allChip.classList.add("is-selected");

    profileFlagList().forEach((c) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "profile-flag-grid-item";
      card.dataset.id = c.id;
      card.dataset.region = c.region;
      card.dataset.haystack = (c.name + " " + (c.englishName || "") + " " + c.aliases.join(" ")).toLowerCase();
      card.setAttribute("role", "option");
      card.setAttribute("aria-label", c.name);
      card.innerHTML = `<img src="${escapeForAttr(c.flag)}" alt="" loading="lazy">`;
      card.addEventListener("click", () => selectFlag(c.id));
      grid.appendChild(card);
    });
  }

  function applyFlagFilter() {
    const grid = $("profile-flag-grid");
    if (!grid) return;
    const term = flagPickerSearch.trim().toLowerCase();
    grid.querySelectorAll(".profile-flag-grid-item").forEach((card) => {
      const regionOk = flagPickerRegion === "all" || card.dataset.region === flagPickerRegion;
      const searchOk = term === "" || card.dataset.haystack.indexOf(term) !== -1;
      card.classList.toggle("hidden", !(regionOk && searchOk));
    });
  }

  function selectFlag(id) {
    flagPickerSelectedId = id;
    const grid = $("profile-flag-grid");
    if (grid) {
      grid.querySelectorAll(".profile-flag-grid-item").forEach((card) => {
        card.classList.toggle("is-selected", card.dataset.id === id);
      });
    }
    updateCreateSubmitState();
  }

  // ---------- プロフィール新規作成 / 国旗変更画面(同じ画面を共有) ----------
  let profileCreateMode = "create"; // "create" | "changeFlag"
  let profileCreateForced = false;

  function updateCreateSubmitState() {
    const submitBtn = $("profile-create-submit");
    if (!submitBtn) return;
    if (profileCreateMode === "changeFlag") {
      submitBtn.disabled = !flagPickerSelectedId;
      return;
    }
    const nameInput = $("profile-create-name-input");
    const validated = validateProfileName(nameInput ? nameInput.value : "");
    submitBtn.disabled = !(validated.ok && flagPickerSelectedId);
  }

  function initCreateScreenEventsOnce() {
    if (initCreateScreenEventsOnce.done) return;
    initCreateScreenEventsOnce.done = true;

    const nameInput = $("profile-create-name-input");
    const nameError = $("profile-create-name-error");
    if (nameInput) {
      nameInput.addEventListener("input", () => {
        const validated = validateProfileName(nameInput.value);
        nameError.textContent = (nameInput.value.length > 0 && !validated.ok) ? validated.error : "";
        updateCreateSubmitState();
      });
    }

    const searchInput = $("profile-flag-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        flagPickerSearch = searchInput.value;
        applyFlagFilter();
      });
    }

    const backBtn = $("profile-create-back");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        if (profileCreateForced) return; // 強制作成中は戻れない
        if (profileCreateMode === "changeFlag") {
          openManageScreen();
        } else {
          openSelectScreen();
        }
      });
    }

    const submitBtn = $("profile-create-submit");
    if (submitBtn) {
      let busy = false;
      submitBtn.addEventListener("click", () => {
        if (busy) return;
        busy = true;
        try {
          if (profileCreateMode === "changeFlag") {
            const active = ProfileModule.getActiveProfile();
            if (!active || !flagPickerSelectedId) return;
            const result = ProfileModule.changeProfileFlag(active.id, flagPickerSelectedId);
            if (result.ok) {
              openManageScreen();
            } else {
              alert(result.error || "国旗の変更に失敗しました");
            }
            return;
          }
          const nameInput2 = $("profile-create-name-input");
          const result = ProfileModule.createProfile({ name: nameInput2 ? nameInput2.value : "", flagId: flagPickerSelectedId });
          if (result.ok) {
            // 新しいプロフィールがアクティブになり、保存データの名前空間
            // (STORAGE_PREFIX)が変わるため、switchProfile()と同様に必ず
            // ページを再読み込みする。再読み込み後はinitApp()が
            // ProfileModule.hasAnyProfile()===trueを検出し、このonDone
            // (強制作成時はproceedPastProfileGate)を介さず自然にトップ画面
            // (または世界7不思議解放演出)まで正しく進む
            window.location.reload();
          } else {
            alert(result.error || "プロフィールの作成に失敗しました");
          }
        } finally {
          busy = false;
        }
      });
    }
  }

  function openCreateScreen(opts) {
    const options = opts || {};
    profileCreateMode = options.mode === "changeFlag" ? "changeFlag" : "create";
    profileCreateForced = !!options.forced;

    buildFlagGridOnce();
    initCreateScreenEventsOnce();

    flagPickerSelectedId = null;
    flagPickerRegion = "all";
    flagPickerSearch = "";
    const grid = $("profile-flag-grid");
    if (grid) grid.querySelectorAll(".profile-flag-grid-item").forEach((c) => { c.classList.remove("hidden", "is-selected"); });
    const filterWrap = $("profile-flag-region-filter");
    if (filterWrap) filterWrap.querySelectorAll(".profile-flag-region-chip").forEach((c, i) => c.classList.toggle("is-selected", i === 0));
    const searchInput = $("profile-flag-search-input");
    if (searchInput) searchInput.value = "";

    const title = $("profile-create-title");
    const nameSection = $("profile-create-name-section");
    const nameInput = $("profile-create-name-input");
    const nameError = $("profile-create-name-error");
    const submitBtn = $("profile-create-submit");
    const migrationNotice = $("profile-create-migration-notice");
    const screenEl = $("screen-profile-create");

    if (profileCreateMode === "changeFlag") {
      if (title) title.textContent = "国旗を変更";
      if (nameSection) nameSection.classList.add("hidden");
      if (submitBtn) submitBtn.innerHTML = `<span aria-hidden="true">✓</span> 決定`;
      if (migrationNotice) migrationNotice.classList.add("hidden");
      const active = ProfileModule.getActiveProfile();
      if (active) selectFlag(active.flagId);
    } else {
      if (title) title.textContent = "新しいプロフィールを作成";
      if (nameSection) nameSection.classList.remove("hidden");
      if (nameInput) nameInput.value = "";
      if (nameError) nameError.textContent = "";
      if (submitBtn) submitBtn.innerHTML = `<span aria-hidden="true">👤+</span> プロフィールを作成`;
      if (migrationNotice) migrationNotice.classList.toggle("hidden", !hasLegacyProfileData());
    }
    if (screenEl) screenEl.classList.toggle("is-forced", profileCreateForced);
    updateCreateSubmitState();
    showScreen("screen-profile-create");
  }

  // 初回起動(プロフィールが1件も存在しない)専用の強制作成フロー。
  // 作成が完了するまでは戻るボタンを表示せず、screen-topを含む他画面へは
  // 一切遷移できない。作成成功時は必ずページを再読み込みするため(上記
  // submitハンドラ参照)、ここで完了後のコールバックを受け取る必要はない
  function showForcedCreateScreen() {
    openCreateScreen({ mode: "create", forced: true });
  }

  // ---------- プロフィール管理画面 ----------
  function renderManageScreen() {
    const active = ProfileModule.getActiveProfile();
    if (!active) return;
    ProfileModule.refreshActiveProfileTrophyCache();
    const refreshed = ProfileModule.getActiveProfile();
    const flag = profileFlagEntry(refreshed.flagId);
    const flagImg = $("profile-manage-flag-img");
    if (flagImg) { flagImg.src = flag ? flag.flag : ""; flagImg.alt = ""; }
    const nameEl = $("profile-manage-name");
    if (nameEl) nameEl.textContent = refreshed.name;
    const trophyEl = $("profile-manage-trophy-text");
    if (trophyEl) trophyEl.textContent = `${refreshed.trophyEarnedCount || 0} / ${refreshed.trophyTotalCount || 0}`;
    const deleteBtn = $("btn-profile-delete");
    if (deleteBtn) deleteBtn.disabled = loadProfileRegistry().profiles.length <= 1;
  }

  function openManageScreen() {
    renderManageScreen();
    showScreen("screen-profile-manage");
  }

  function initManageScreenEventsOnce() {
    if (initManageScreenEventsOnce.done) return;
    initManageScreenEventsOnce.done = true;

    const addBtn = $("btn-profile-add-from-manage");
    if (addBtn) {
      addBtn.addEventListener("click", () => openCreateScreen({ mode: "create" }));
    }

    const changeFlagBtn = $("btn-profile-change-flag");
    if (changeFlagBtn) {
      changeFlagBtn.addEventListener("click", () => openCreateScreen({ mode: "changeFlag" }));
    }

    const renameBtn = $("btn-profile-rename");
    const renameModal = $("profile-rename-modal");
    if (renameBtn && renameModal) {
      renameBtn.addEventListener("click", () => {
        const active = ProfileModule.getActiveProfile();
        if (!active) return;
        const input = $("profile-rename-input");
        const error = $("profile-rename-error");
        if (input) input.value = active.name;
        if (error) error.textContent = "";
        renameModal.classList.remove("hidden");
        if (input) input.focus();
      });
      const cancelBtn = $("profile-rename-cancel");
      if (cancelBtn) cancelBtn.addEventListener("click", () => renameModal.classList.add("hidden"));
      renameModal.addEventListener("click", (e) => { if (e.target === renameModal) renameModal.classList.add("hidden"); });
      const saveBtn = $("profile-rename-save");
      if (saveBtn) {
        saveBtn.addEventListener("click", () => {
          const active = ProfileModule.getActiveProfile();
          if (!active) return;
          const input = $("profile-rename-input");
          const error = $("profile-rename-error");
          const result = ProfileModule.renameProfile(active.id, input ? input.value : "");
          if (!result.ok) {
            if (error) error.textContent = result.error || "";
            return;
          }
          renameModal.classList.add("hidden");
          renderManageScreen();
          renderHomeProfileButton();
        });
      }
    }

    const deleteBtn = $("btn-profile-delete");
    if (deleteBtn) {
      let busy = false;
      deleteBtn.addEventListener("click", async () => {
        if (busy || deleteBtn.disabled) return;
        busy = true;
        try {
          const active = ProfileModule.getActiveProfile();
          if (!active) return;
          const step1 = await showResetConfirmStep(
            `「${active.name}」を削除しますか？`,
            "このプロフィールのトロフィー・記録・図鑑や謎解きの進捗データがすべて失われます。他のプロフィールには影響しません。",
            "削除する",
            "キャンセル"
          );
          if (!step1) return;
          const step2 = await showResetConfirmStep(
            "本当に削除しますか？",
            "削除したデータは元に戻せません。",
            "はい、削除する",
            "いいえ"
          );
          if (!step2) return;
          const result = ProfileModule.deleteProfile(active.id);
          if (!result.ok) {
            alert(result.error || "削除に失敗しました");
            return;
          }
          if (!result.reloaded) {
            openSelectScreen();
          }
        } finally {
          busy = false;
        }
      });
    }
  }

  ProfileModule.initUI = function initUI() {
    initHomeProfileButton();
    initManageScreenEventsOnce();
    const addBtn = $("btn-profile-add");
    if (addBtn) addBtn.addEventListener("click", () => openCreateScreen({ mode: "create" }));
    const manageOpenBtn = $("btn-profile-manage-open");
    if (manageOpenBtn) manageOpenBtn.addEventListener("click", openManageScreen);
  };
  ProfileModule.openSelectScreen = openSelectScreen;
  ProfileModule.openManageScreen = openManageScreen;
  ProfileModule.showForcedCreateScreen = showForcedCreateScreen;
  ProfileModule.renderHomeProfileButton = renderHomeProfileButton;
})();
