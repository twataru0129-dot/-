// ==========================================================
// 既存トロフィーロジックテスト(Node/vmモジュールでのサンドボックス実行、
// tests/trophy_*_logic.test.js等)用の共通フィクスチャ。
//
// 2026-12 総合品質点検第5段階 PR #203 第3回独立確認(TEST-01)で、本番
// js/storage.jsのsafeSet()が「持ち主プロフィールが削除済み(そもそも
// 登録簿に存在しない場合を含む)」なら個人データの書込みを拒否するよう
// 修正されたことに伴い、プロフィール登録簿が空のままVMサンドボックスを
// 初期化していた既存のロジックテスト群が、保存系アサーションで失敗する
// ようになった。プロフィールが1件も無い間、ProfileModule.
// getActiveProfileIdForStorage()はプレースホルダー"_pending"を返すが、
// このIDに対応するプロフィールは当然登録簿に存在しないため、
// isOwnProfileDeleted()がtrueになり、safeSet()が個人データの書込みを
// 拒否してしまう(本番の削除済みプロフィール保護としては正しい挙動)。
//
// 本番の保護自体は弱めず、既存テストの前提(「保存系APIをそのまま呼べる」)
// を保てるよう、サンドボックスのlocalStorageへ、実在する単一のプロフィール
// (p1)をvm.createContext()より前にあらかじめ登録しておく。本番のブラウザ
// で「プロフィール作成直後」に相当する、最も単純で現実的な初期状態であり、
// 各テストの期待値・判定・トロフィー獲得条件には一切手を加えない。
// ==========================================================
function seedSandboxProfileRegistry(sandbox) {
  sandbox.localStorage.setItem("wfq_v1_profiles", JSON.stringify({
    version: 1,
    nextSeq: 2,
    activeProfileId: "p1",
    profiles: [{ id: "p1", name: "テスト", flagId: "jp", createdAt: "2026-01-01T00:00:00Z" }],
  }));
}

module.exports = { seedSandboxProfileRegistry };
