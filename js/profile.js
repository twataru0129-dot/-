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
  // 2026-12 総合品質点検第5段階(PROFILE-02)修正: js/trophy.jsの
  // TROPHY_PENDING_NOTIFY_KEY(STORAGE_PREFIX + "trophy_pending_notify")が
  // ここに漏れていたため、プロフィール削除時にこのキーだけ残存していた。
  // 他のプロフィール固有キーと同じ扱いに揃える
  "trophy_pending_notify",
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
  return { version: PROFILE_REGISTRY_VERSION, nextSeq: 1, activeProfileId: null, profiles: [], rev: 0 };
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
    if (!Number.isFinite(parsed.rev)) parsed.rev = 0;
    return parsed;
  } catch (e) {
    console.warn("プロフィール一覧の読み込みに失敗しました。空の状態として扱います", e);
    return emptyProfileRegistry();
  }
}

function saveProfileRegistry(reg) {
  return profileSafeSet(PROFILE_REGISTRY_KEY, JSON.stringify(reg));
}

// 複数タブ対策: 書き込み直前に、読み込んだ時点(expectedRev)から
// レジストリが他のタブによって変更されていないかを確認してから保存する
// (楽観的ロック)。変更されていた場合は一切書き込まず、呼び出し元に
// 衝突を伝える。これにより、2つのタブが同時にプロフィールを作成・
// 削除・切り替え・編集した場合に、後から保存した側が前の変更を無断で
// 上書きして消してしまう事故(lost update)を防ぐ
function saveProfileRegistryWithCAS(reg, expectedRev) {
  const current = loadProfileRegistry();
  if (current.rev !== expectedRev) {
    return { ok: false, conflict: true };
  }
  reg.rev = expectedRev + 1;
  const saved = saveProfileRegistry(reg);
  return { ok: saved, conflict: false };
}
const PROFILE_CONFLICT_ERROR = "別のタブでプロフィール情報が更新されました。このページを再読み込みしてから、もう一度お試しください。";
// 2026-12 総合品質点検第5段階(PROFILE-01C)修正: 称号・お気に入り・
// ネームフレーム・国旗・名前の変更は、いずれも「このタブが実際に
// 操作しているプロフィール」と「このタブ自身の実績・設定データの参照先
// (js/storage.jsのSTORAGE_PREFIX、スクリプト読み込み時点で固定)」が
// 一致していることを前提にしている。呼び出し元は毎回
// ProfileModule.getActiveProfile()(常に最新のレジストリを動的に読み直す)
// を使って保存対象のプロフィールidを決めるため、別タブでの切替・削除後に
// このタブで変更を確定すると、「このタブの実績で検証したのに、保存先は
// 別タブで今アクティブになっている別のプロフィール」という不一致が生じる
// (例: 称号設定で、自分が持っているトロフィーを他人の称号として保存して
// しまう)。個々の呼び出し元ごとに同じ検証を繰り返すのではなく、保存を
// 行う関数側でStorage.isActiveProfileStale()を確認する1箇所の共通の安全策
// として実装し、該当する場合は保存を拒否する
const PROFILE_STALE_TAB_ERROR = "別のタブでプロフィールが切り替わったか削除されたため、保存できませんでした。ページを再読み込みしてから、もう一度お試しください。";
function isCallingTabStale() {
  try {
    return typeof Storage !== "undefined" && typeof Storage.isActiveProfileStale === "function" && Storage.isActiveProfileStale();
  } catch (e) {
    return false;
  }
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

// ---------- 国別背景(プロフィール背景)の解決(プロフィール背景活用拡張) ----------
// マイプロフィールカード(js/myprofile.js)・プロフィールシェア画像
// (js/profileshare.js)・タイトル画面ヒーロー・各クイズ結果画面が共通で
// 使う、唯一の解決処理。以前はmyprofile.js/profileshare.jsにほぼ同じ
// ロジックが2重に実装されていたため、ここに一本化する(重複実装を
// 避けるため、今後背景を使う画面はすべてこの関数/ProfileModule経由の
// ラッパーを呼ぶこと)。専用の背景選択UIやbackgroundId保存値は追加せず、
// 既存のflagId(国旗)に完全連動させる(プロフィールの保存形式・背景の
// 獲得条件/解放条件は一切変更しない。198か国すべて、ロック無しで利用
// 可能という現状の挙動をそのまま踏襲する)
const PROFILE_DEFAULT_BACKGROUND_URL = "./assets/home/hero-background.webp";
function profileResolveCountryBackgroundUrl(flagId) {
  // profileFlagList()/profileFlagEntry()はプロフィール用に絞ったフィールド
  // (id/name/region/regionJa/flag/aliases)しか持たずcodeを含まないため、
  // 既存のjs/app.js(COUNTRIES.find((entry) => entry.id === id))と同じ
  // 方式で、国データ本体(js/countries.js、既存のグローバル定数)から
  // 直接codeを引く
  const entry = (typeof COUNTRIES !== "undefined") ? COUNTRIES.find((c) => c.id === flagId) : null;
  if (!entry || !entry.code) return PROFILE_DEFAULT_BACKGROUND_URL;
  return `./assets/profile-backgrounds/${entry.code}.webp`;
}
// DOM要素のstyle.backgroundImageに、解決した背景(1枚目)と既定の地球背景
// (2枚目、常にフォールバックとして重ねる)を設定する。myprofile.js
// renderProfileCardBackground()で確立済みの「2層background-image」方式
// (直接代入のみで、JS側の非同期Promiseチェーンを持たない)をそのまま
// 踏襲する。これにより、1枚目の画像読み込みが失敗した場合でも、1枚目が
// 透過のまま2枚目(既定背景)が自然に見える形でフォールバックし、追加の
// エラーハンドリングは不要になる
function profileApplyCountryBackgroundLayer(el, flagId) {
  if (!el) return;
  const url = profileResolveCountryBackgroundUrl(flagId);
  el.style.backgroundImage = `url("${url}"), url("${PROFILE_DEFAULT_BACKGROUND_URL}")`;
}
// 呼び出し元が既にactiveプロフィールを保持していない場合(タイトル画面・
// 各クイズ結果画面)向けの簡易版: 現在アクティブなプロフィールを自分で
// 取得してから上と同じ処理を行う。アクティブなプロフィールが存在しない
// 異常系(通常は起こらない)でも、flagIdにnullを渡して既定背景2枚に
// フォールバックするだけで、例外は投げない
function profileApplyActiveCountryBackgroundLayer(el) {
  const active = ProfileModule.getActiveProfile();
  profileApplyCountryBackgroundLayer(el, active ? active.flagId : null);
}

// 国旗アイコン<img>への安全なsrc設定(マージ前最終調整で追加)。
// 従来はホーム画面のプロフィールボタン・プロフィール選択カード・
// プロフィール管理画面・マイプロフィール画面の4箇所で、flagIdが解決
// できない場合に"flag.src = \"\""としていたため、ブラウザの壊れた
// 画像アイコンが表示される異常系があった(実運用ではプロフィール作成時に
// isValidProfileFlagIdで検証されるため起こりにくいが、万一flagIdが
// 解決不能な場合や、国旗ファイル自体の読み込みが何らかの理由で失敗した
// 場合への保険として、4箇所に共通のこの関数へ置き換える)。
// エラー時はsrcを再設定せず(無限リトライを防止)、壊れた画像アイコンの
// 代わりに該当要素を非表示にするだけに留める(新しい代替アイコン画像は
// 追加しない)。プロフィール自体のデータは一切変更しない
function profileSetFlagImageSafe(imgEl, flagEntry) {
  if (!imgEl) return;
  imgEl.style.visibility = "";
  imgEl.onerror = function () {
    imgEl.onerror = null;
    imgEl.style.visibility = "hidden";
  };
  imgEl.src = flagEntry ? flagEntry.flag : "";
  imgEl.alt = "";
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

// 指定したプロフィールID宛てに、既存(移行前)の保存データを安全にコピーする
// (このフェーズでは旧キーの削除は一切行わない)。
// 手順:
//   1. 対象キーごとに「移行前の値」を読み取る
//   2. 新しい(プロフィール接頭辞付きの)キーへそのままコピーする
//   3. コピー後に新キーを読み戻し、元の値と完全一致するか検証する
// 戻り値: { copiedSuffixes, failedSuffixes }
// 旧キーの削除はfinalizeLegacyMigration()が別途行う(createProfile()側で、
// プロフィールレジストリの保存が実際に成功した後にだけ呼ぶ。コピー先の
// データとレジストリの両方が安全に確定するまで、旧データを一切削除しない
// ため)
function copyLegacyDataInto(profileId) {
  const presentSuffixes = PER_PROFILE_KEY_SUFFIXES.filter((suffix) => profileSafeGet(PROFILE_BASE_PREFIX + suffix) !== null);
  if (presentSuffixes.length === 0) return { copiedSuffixes: [], failedSuffixes: [] };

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
  return { copiedSuffixes, failedSuffixes };
}

// コピー先のデータとプロフィールレジストリの両方が安全に確定した後にのみ
// 呼ぶ。1件でも検証に失敗した接尾辞があった場合は、どの旧キーも削除しない
// (安全側に倒す。検証に成功した分のコピーはそのまま残ってよく、新旧に
// 同じデータが二重に存在するだけでデータが失われるわけではない)
function finalizeLegacyMigration(copyResult) {
  if (!copyResult || copyResult.failedSuffixes.length > 0) return;
  copyResult.copiedSuffixes.forEach((suffix) => profileSafeRemove(PROFILE_BASE_PREFIX + suffix));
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

  // プロフィール機能 第2段階: 「世界の国どこかな？」ランキング表示用。
  // アクティブかどうかに関わらず、指定したIDのプロフィール情報(現在の
  // 名前・国旗)を取得する。名前変更・国旗変更が過去のランキング表示にも
  // 反映されるのは、この関数が常にレジストリから最新の状態を読み直す
  // ことによる(ランキング記録側はprofileIdしか保持しないため)。
  // 該当プロフィールが存在しない(削除済み等)場合はnullを返す
  getProfileById(profileId) {
    if (typeof profileId !== "string" || !profileId) return null;
    const reg = loadProfileRegistry();
    return reg.profiles.find((p) => p.id === profileId) || null;
  },

  flagList() { return profileFlagList(); },
  flagEntry(id) { return profileFlagEntry(id); },
  regionOrder() { return PROFILE_REGION_ORDER.slice(); },

  // プロフィール背景活用拡張: 唯一の国別背景解決処理(重複実装を避ける
  // ための共有ヘルパー)。js/myprofile.js・js/profileshare.js・タイトル
  // 画面・各クイズ結果画面のすべてがこれらを経由する
  DEFAULT_BACKGROUND_URL: PROFILE_DEFAULT_BACKGROUND_URL,
  resolveCountryBackgroundUrl(flagId) { return profileResolveCountryBackgroundUrl(flagId); },
  applyCountryBackgroundLayer(el, flagId) { return profileApplyCountryBackgroundLayer(el, flagId); },
  applyActiveCountryBackgroundLayer(el) { return profileApplyActiveCountryBackgroundLayer(el); },
  // マージ前最終調整: 国旗<img>への安全なsrc設定(壊れた画像アイコン対策)
  setFlagImageSafe(imgEl, flagEntry) { return profileSetFlagImageSafe(imgEl, flagEntry); },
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
      // 2026-12 総合品質点検第5段階 追加修正(PROFILE-01A): この関数は
      // 「このタブ(=STORAGE_PREFIXが固定された保存先)のトロフィー集計を、
      // 現在ライブなアクティブプロフィールの登録簿エントリへ書き込む」
      // 設計のため、他タブでの切替により当該タブがstaleになっている間は、
      // 無関係な別プロフィール(ライブなアクティブ側)の集計を、このタブ
      // 自身の実績で誤って上書きしてしまう。staleな間は何も更新しない
      // (このタブ自身の集計は、このタブが再びアクティブになった時・
      // 再読み込み後に、別の正常な経路で正しく更新される)
      if (typeof Storage !== "undefined" && typeof Storage.isActiveProfileStale === "function" && Storage.isActiveProfileStale()) {
        return;
      }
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

    // 初回のプロフィール作成時だけ、既存(移行前)データのコピーを試みる
    // (2人目以降の追加プロフィールには、既存データを複製しない)。
    // この時点では「コピー」だけを行い、旧キーの削除はまだ一切行わない。
    // コピー先のデータとプロフィールレジストリの両方が安全に確定して
    // (=下のsaveProfileRegistry()が成功して)初めて、旧キーを削除する
    // (finalizeLegacyMigration()参照)。totalCountはプロフィールの状態に
    // 関わらず常に一定(全トロフィー定義数)だが、earnedCountはこの時点では
    // まだ正しく算出できない(STORAGE_PREFIXがスクリプト読み込み時の
    // プレースホルダーのままのため)。そのため作成直後の値は暫定的に0とし、
    // 作成成功後に必ず行われるページ再読み込み後、起動時の
    // refreshActiveProfileTrophyCache()で実際の獲得状況に基づき正しい値に
    // 補正する(js/app.js参照)
    const copyResult = isFirstEver ? copyLegacyDataInto(profileId) : null;

    const trophyTotalCount = (() => {
      try {
        if (typeof TrophyModule !== "undefined" && typeof TrophyModule.getProgressSummary === "function") {
          return TrophyModule.getProgressSummary().totalCount || 0;
        }
      } catch (e) { /* noop */ }
      return 0;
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
      // マイプロフィール画面(第3段階)用。獲得済みトロフィーの中から選んだ
      // 称号のトロフィーidを保持する(未設定はnull)。表示名は常に
      // TrophyModule側の正式名称をそのまま使うため、ここには名前を複製しない。
      // 選択UI自体は後続のカスタマイズ機能実装時に追加する
      titleTrophyId: null,
      trophyEarnedCount: 0,
      trophyTotalCount,
    };
    reg.profiles.push(entry);
    reg.nextSeq = seq + 1;
    reg.activeProfileId = profileId;
    // 楽観的ロック: 読み込んでからここまでの間に他のタブがレジストリを
    // 書き換えていた場合(同時に2人目のプロフィールを作成した等)、
    // 無条件に上書きせず、ここで検知してエラーを返す(呼び出し元は再読み込み
    // の上で再試行できる。これにより、2つのタブが同時に同じnextSeqから
    // 同じプロフィールIDを採番してしまう衝突も、どちらか一方は必ず
    // ここで弾かれるため回避できる)
    const result = saveProfileRegistryWithCAS(reg, reg.rev);
    if (result.conflict) return { ok: false, error: PROFILE_CONFLICT_ERROR, conflict: true };
    if (!result.ok) return { ok: false, error: "プロフィールの保存に失敗しました" };
    // レジストリの保存が確実に成功した後にだけ、旧キーを削除する
    if (copyResult) finalizeLegacyMigration(copyResult);
    return { ok: true, profile: entry };
  },

  renameProfile(profileId, newName) {
    if (isCallingTabStale()) return { ok: false, error: PROFILE_STALE_TAB_ERROR };
    const validated = validateProfileName(newName);
    if (!validated.ok) return { ok: false, error: validated.error };
    const reg = loadProfileRegistry();
    const target = reg.profiles.find((p) => p.id === profileId);
    if (!target) return { ok: false, error: "プロフィールが見つかりません" };
    target.name = validated.name;
    const result = saveProfileRegistryWithCAS(reg, reg.rev);
    if (result.conflict) return { ok: false, error: PROFILE_CONFLICT_ERROR, conflict: true };
    if (!result.ok) return { ok: false, error: "保存に失敗しました" };
    return { ok: true, profile: target };
  },

  changeProfileFlag(profileId, flagId) {
    if (isCallingTabStale()) return { ok: false, error: PROFILE_STALE_TAB_ERROR };
    if (!isValidProfileFlagId(flagId)) return { ok: false, error: "国旗を選択してください" };
    const reg = loadProfileRegistry();
    const target = reg.profiles.find((p) => p.id === profileId);
    if (!target) return { ok: false, error: "プロフィールが見つかりません" };
    target.flagId = flagId;
    const result = saveProfileRegistryWithCAS(reg, reg.rev);
    if (result.conflict) return { ok: false, error: PROFILE_CONFLICT_ERROR, conflict: true };
    if (!result.ok) return { ok: false, error: "保存に失敗しました" };
    return { ok: true, profile: target };
  },

  // ネームフレームの装備変更(第4段階)。frameIdはnull(標準フレームに戻す)
  // か、NameFrameModule.isUnlockedがtrueを返す解放済みフレームIDのみ許可
  // する。未解放フレームを強制的に装備させない(改ざん・不正なデータの
  // 両方からこのメソッド自身が防御する。呼び出し元のUI側でも未解放フレーム
  // を選択不可にしているが、ここでも二重に検証する)
  changeProfileNameFrame(profileId, frameId) {
    if (isCallingTabStale()) return { ok: false, error: PROFILE_STALE_TAB_ERROR };
    if (frameId !== null) {
      if (typeof NameFrameModule === "undefined" || !NameFrameModule.isUnlocked(frameId)) {
        return { ok: false, error: "このネームフレームはまだ解放されていません" };
      }
    }
    const reg = loadProfileRegistry();
    const target = reg.profiles.find((p) => p.id === profileId);
    if (!target) return { ok: false, error: "プロフィールが見つかりません" };
    target.nameFrameId = frameId;
    const result = saveProfileRegistryWithCAS(reg, reg.rev);
    if (result.conflict) return { ok: false, error: PROFILE_CONFLICT_ERROR, conflict: true };
    if (!result.ok) return { ok: false, error: "保存に失敗しました" };
    return { ok: true, profile: target };
  },

  // お気に入りトロフィー(第5段階: 選択UI)。slotIndexは0〜2の3枠固定。
  // favoriteTrophyIdsは常に3要素の配列として保持し、未設定の枠はnullのまま
  // 残す(詰めない)ことで、枠の位置・順序を維持する(中間の枠だけ解除する
  // 操作にも対応する既存要件のため)。trophyId===nullはその枠の解除。
  // 設定時は、changeProfileNameFrameと同じ二重防御の考え方で、保存直前にも
  // 必ずTrophyModule.isEarnedAnySide()で実際の獲得状態を再検証する(選択画面を
  // 開いた時点の情報を信用しない。改ざん・多重タブでの状態変化の両方に対応)。
  // 同じトロフィーを他の枠と重複して設定することも、ここで最終防御する
  changeProfileFavorite(profileId, slotIndex, trophyId) {
    if (isCallingTabStale()) return { ok: false, error: PROFILE_STALE_TAB_ERROR };
    if (![0, 1, 2].includes(slotIndex)) return { ok: false, error: "不正な枠番号です" };
    if (trophyId !== null) {
      if (typeof trophyId !== "string" || !trophyId) return { ok: false, error: "不正なトロフィーIDです" };
      if (typeof TrophyModule === "undefined" || !TrophyModule.isEarnedAnySide(trophyId)) {
        return { ok: false, error: "このトロフィーはまだ獲得していません" };
      }
    }
    const reg = loadProfileRegistry();
    const target = reg.profiles.find((p) => p.id === profileId);
    if (!target) return { ok: false, error: "プロフィールが見つかりません" };
    const current = Array.isArray(target.favoriteTrophyIds) ? target.favoriteTrophyIds.slice(0, 3) : [];
    while (current.length < 3) current.push(null);
    if (trophyId !== null && current.some((id, i) => i !== slotIndex && id === trophyId)) {
      return { ok: false, error: "このトロフィーは既に他の枠に設定されています" };
    }
    current[slotIndex] = trophyId;
    target.favoriteTrophyIds = current;
    const result = saveProfileRegistryWithCAS(reg, reg.rev);
    if (result.conflict) return { ok: false, error: PROFILE_CONFLICT_ERROR, conflict: true };
    if (!result.ok) return { ok: false, error: "保存に失敗しました" };
    return { ok: true, profile: target };
  },

  // 称号(titleTrophyId)の設定・解除。changeProfileFavoriteと全く同じ
  // 「保存直前にTrophyModule.isEarnedAnySide()で実際の獲得状態を再検証する」
  // 二重防御の方式を踏襲する(選択画面を開いた時点の情報を信用しない)。
  // お気に入り(favoriteTrophyIds)とは完全に独立したフィールドのため、
  // 重複チェックは行わない(同じトロフィーを称号とお気に入りの両方に
  // 設定できる、既存の仕様どおり)
  changeProfileTitle(profileId, trophyId) {
    if (isCallingTabStale()) return { ok: false, error: PROFILE_STALE_TAB_ERROR };
    if (trophyId !== null) {
      if (typeof trophyId !== "string" || !trophyId) return { ok: false, error: "不正なトロフィーIDです" };
      if (typeof TrophyModule === "undefined" || !TrophyModule.isEarnedAnySide(trophyId)) {
        return { ok: false, error: "このトロフィーはまだ獲得していません" };
      }
    }
    const reg = loadProfileRegistry();
    const target = reg.profiles.find((p) => p.id === profileId);
    if (!target) return { ok: false, error: "プロフィールが見つかりません" };
    target.titleTrophyId = trophyId;
    const result = saveProfileRegistryWithCAS(reg, reg.rev);
    if (result.conflict) return { ok: false, error: PROFILE_CONFLICT_ERROR, conflict: true };
    if (!result.ok) return { ok: false, error: "保存に失敗しました" };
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
    const result = saveProfileRegistryWithCAS(reg, reg.rev);
    if (result.conflict) return { ok: false, error: PROFILE_CONFLICT_ERROR, conflict: true };
    if (!result.ok) return { ok: false, error: "保存に失敗しました" };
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
    const expectedRev = reg.rev;
    reg.profiles.splice(idx, 1);
    if (wasActive) {
      reg.activeProfileId = reg.profiles[0].id;
    }
    const result = saveProfileRegistryWithCAS(reg, expectedRev);
    if (result.conflict) return { ok: false, error: PROFILE_CONFLICT_ERROR, conflict: true };
    if (!result.ok) return { ok: false, error: "保存に失敗しました" };
    // レジストリから除外した後にだけ、このプロフィール固有のデータを削除する
    deleteProfileOwnedData(profileId);
    // プロフィール機能 第2段階(セクション11): 端末内で共有している
    // 「世界の国どこかな？」ランキングのうち、削除したプロフィールIDに
    // 紐付く新形式の記録だけを削除する。他のプロフィールの記録・profileIdを
    // 持たない旧形式の記録には一切触れない。レジストリからの除外が確実に
    // 成功した後にのみ行う(削除済みプロフィールIDの再利用は禁止のため、
    // このIDは二度と使われず、ここで取りこぼしても後から安全に再試行できる)
    try {
      if (typeof Storage !== "undefined" && typeof Storage.removeFindCountryRankingRecordsForProfile === "function") {
        Storage.removeFindCountryRankingRecordsForProfile(profileId);
      }
    } catch (e) {
      console.warn("プロフィール削除に伴うランキング記録の削除に失敗しました", e);
    }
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
    // タイトル画面(トップ画面)上部のヒーロー背景(プロフィール背景活用
    // 拡張): 名前・国旗ボタンと全く同じタイミング(初期表示・プロフィール
    // 切り替え後の再読み込み・国旗変更後)で再描画する。既存の名前・国旗
    // ボタンの描画が失敗する異常系(要素が無い等)でも、背景だけは独立して
    // 更新を試みる(6国旗の行・タイトル文字・月桂樹など、他の要素には
    // 一切触れない)
    const heroBgEl = $("home-hero-bg");
    if (heroBgEl) profileApplyCountryBackgroundLayer(heroBgEl, active ? active.flagId : null);
    if (!active || !nameEl || !flagEl) return;
    nameEl.textContent = active.name;
    const flag = profileFlagEntry(active.flagId);
    profileSetFlagImageSafe(flagEl, flag);
  }

  function initHomeProfileButton() {
    const btn = $("btn-profile-open");
    if (!btn) return;
    renderHomeProfileButton();
    // マイプロフィール画面(第3段階)導入後は、自分の名前・国旗をタップした
    // 際の主要な行き先を「マイプロフィール」に変更する(既存のプロフィール
    // 切り替え機能(openSelectScreen)自体は削除せず、マイプロフィール画面
    // 側に設けた「プロフィールを切り替える」リンクから引き続き呼べる)
    btn.addEventListener("click", () => {
      if (typeof MyProfileModule !== "undefined" && typeof MyProfileModule.open === "function") {
        MyProfileModule.open();
      } else {
        openSelectScreen({ returnTo: "screen-top" });
      }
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
      profileSetFlagImageSafe(flagImg, flag);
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

  // 戻り先の記憶(マイプロフィール画面からの「プロフィール切替」導線が
  // 追加されたことで、この画面は複数の入口を持つようになった)。
  // 新規の入口(ホーム・マイプロフィール)は必ずreturnToを明示して呼び出し、
  // 「プロフィールを追加」のキャンセルや削除後の戻りなど、この画面内から
  // 一時的に離れて戻ってくるだけの呼び出しは引数なしで呼び、直前の値を
  // 保持する
  let selectScreenReturnTo = "screen-top";
  function openSelectScreen(opts) {
    if (opts && opts.returnTo) selectScreenReturnTo = opts.returnTo;
    renderProfileSelectList();
    const backBtn = $("screen-profile-select") && $("screen-profile-select").querySelector(".profile-screen-back");
    if (backBtn) backBtn.dataset.back = selectScreenReturnTo;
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
    renderSelectedFlagPreview(id);
    updateCreateSubmitState();
  }

  // 検索欄の直下に、選択中の国旗画像と国名を表示する(どれを選んだか
  // 一覧をスクロールしなくても分かるようにする)
  function renderSelectedFlagPreview(id) {
    const preview = $("profile-flag-selected-preview");
    const img = $("profile-flag-selected-img");
    const nameEl = $("profile-flag-selected-name");
    if (!preview || !img || !nameEl) return;
    const entry = id ? profileFlagEntry(id) : null;
    if (!entry) {
      preview.classList.add("hidden");
      return;
    }
    img.src = entry.flag;
    img.alt = "";
    nameEl.textContent = entry.name;
    preview.classList.remove("hidden");
  }

  // ---------- プロフィール新規作成 / 国旗変更画面(同じ画面を共有) ----------
  let profileCreateMode = "create"; // "create" | "changeFlag"
  let profileCreateForced = false;
  // changeFlagモードでこの画面を閉じた際の戻り先("screen-profile-manage"
  // または"screen-profile-myprofile")。"create"モードでは未使用(nullのまま)
  let profileCreateReturnTo = null;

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
          returnFromChangeFlag();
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
              returnFromChangeFlag();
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

  // changeFlagモードの画面(キャンセル・決定どちらでも)を閉じる際に、
  // profileCreateReturnToに記憶しておいた入口へ戻る。マイプロフィール
  // からの入口の場合はMyProfileModule.open()を呼ぶことで、render()が
  // ProfileModule.getActiveProfile()から国旗・背景を改めて計算し直し、
  // 国旗アイコンと国別背景画像が同時に切り替わるようにする(showScreen()を
  // 直接呼ぶだけでは、画面に残っている古いDOMの国旗画像・背景が更新
  // されないまま表示されてしまう)
  function returnFromChangeFlag() {
    // 2025年12月13日修正: 国旗変更はswitchProfile()と違いページ再読み込みを
    // 伴わないため(STORAGE_PREFIXは変わらない)、プロフィール名変更(上の
    // 「決定」ボタンの処理)と同様に、ここでホーム画面のプロフィールボタン
    // (国旗アイコン・名前)とタイトル画面のヒーロー背景(home-hero-bg、
    // 月桂樹の表示有無を含む)を明示的に再描画する必要がある。この呼び出しが
    // 漏れていたため、国旗変更直後にタイトル画面へ戻っても背景が更新されず、
    // 次回アプリ再起動(renderHomeProfileButton()が起動時に再実行される)まで
    // 古い背景が残る不具合があった
    renderHomeProfileButton();
    if (profileCreateReturnTo === "screen-profile-myprofile" && typeof MyProfileModule !== "undefined" && typeof MyProfileModule.open === "function") {
      MyProfileModule.open();
    } else {
      openManageScreen();
    }
  }

  function openCreateScreen(opts) {
    const options = opts || {};
    profileCreateMode = options.mode === "changeFlag" ? "changeFlag" : "create";
    profileCreateForced = !!options.forced;
    // changeFlagモードの戻り先(この画面を閉じた時にどこへ戻るか)。
    // 呼び出しのたびに新規に決め直す(この画面自体には「直前の値を保持した
    // まま再度開く」という使われ方が無いため、manage/select画面のような
    // 記憶の仕組みは不要)
    profileCreateReturnTo = (profileCreateMode === "changeFlag") ? (options.returnTo || "screen-profile-manage") : null;

    buildFlagGridOnce();
    initCreateScreenEventsOnce();

    flagPickerSelectedId = null;
    flagPickerRegion = "all";
    flagPickerSearch = "";
    renderSelectedFlagPreview(null);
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
      if (title) title.textContent = "プロフィール作成";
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
    if (flagImg) profileSetFlagImageSafe(flagImg, flag);
    const nameEl = $("profile-manage-name");
    if (nameEl) nameEl.textContent = refreshed.name;
    const trophyEl = $("profile-manage-trophy-text");
    if (trophyEl) trophyEl.textContent = `${refreshed.trophyEarnedCount || 0} / ${refreshed.trophyTotalCount || 0}`;
    const deleteBtn = $("btn-profile-delete");
    const isLastProfile = loadProfileRegistry().profiles.length <= 1;
    if (deleteBtn) deleteBtn.disabled = isLastProfile;
    const disabledNote = $("profile-delete-disabled-note");
    if (disabledNote) disabledNote.classList.toggle("hidden", !isLastProfile);
  }

  // 戻り先の記憶(マイプロフィール画面からもこの画面を開けるようになった
  // ため、従来のプロフィール選択画面からの入口と合わせて2つの入口を持つ。
  // 新規の入口は必ずreturnToを明示して呼び出し、国旗変更画面からこの画面へ
  // 戻ってくるだけの呼び出し(returnFromChangeFlag)は引数なしで呼び、
  // 直前に記憶した入口を保持する)
  let manageScreenReturnTo = "screen-profile-select";
  function openManageScreen(opts) {
    if (opts && opts.returnTo) manageScreenReturnTo = opts.returnTo;
    renderManageScreen();
    const backBtn = $("screen-profile-manage") && $("screen-profile-manage").querySelector(".profile-screen-back");
    if (backBtn) backBtn.dataset.back = manageScreenReturnTo;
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
            [
              "以下のデータがすべて失われます。",
              "• トロフィー・記録・図鑑や謎解きの進捗データ",
              "• 「世界の国どこかな？」ランキングに登録されているこのプロフィールの記録",
              "他のプロフィールや、名前が一致するだけの記録には影響しません。",
            ],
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

  // 複数タブ対策: 他のタブでプロフィール登録簿(作成・切り替え・削除・
  // 名前変更・国旗変更のいずれか)が更新されたことを、ブラウザ標準の
  // storageイベント(自分自身のタブでの変更では発火せず、他のタブでの
  // 変更でのみ発火する)で検知し、簡単な再読み込み案内バナーを表示する。
  // このタブ自身の保存キー接頭辞(STORAGE_PREFIX)はスクリプト読み込み時に
  // 固定されているため、ここで強制的に何かを書き換えることはしない
  // (ユーザー自身の判断で再読み込みしてもらう、最も安全な方法)
  let staleTabBannerShown = false;
  function showStaleTabBanner() {
    if (staleTabBannerShown) return;
    staleTabBannerShown = true;
    const banner = document.createElement("div");
    banner.className = "profile-stale-tab-banner";
    banner.innerHTML =
      '<span>別のタブでプロフィールが更新されました。</span>' +
      '<button type="button" class="profile-stale-tab-reload">再読み込み</button>';
    banner.querySelector(".profile-stale-tab-reload").addEventListener("click", () => window.location.reload());
    document.body.appendChild(banner);
  }
  function initStaleTabWatcher() {
    window.addEventListener("storage", (e) => {
      if (e.key === PROFILE_REGISTRY_KEY) showStaleTabBanner();
    });
  }

  ProfileModule.initUI = function initUI() {
    initHomeProfileButton();
    initManageScreenEventsOnce();
    initStaleTabWatcher();
    const addBtn = $("btn-profile-add");
    if (addBtn) addBtn.addEventListener("click", () => openCreateScreen({ mode: "create" }));
    const manageOpenBtn = $("btn-profile-manage-open");
    if (manageOpenBtn) manageOpenBtn.addEventListener("click", () => openManageScreen({ returnTo: "screen-profile-select" }));
  };
  ProfileModule.openSelectScreen = openSelectScreen;
  ProfileModule.openManageScreen = openManageScreen;
  ProfileModule.openCreateScreen = openCreateScreen;
  ProfileModule.showForcedCreateScreen = showForcedCreateScreen;
  ProfileModule.renderHomeProfileButton = renderHomeProfileButton;
})();
