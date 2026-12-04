// ==========================================================
// プロフィール機能(第1段階)導入後、既存の回帰テスト(本ファイル以外の
// tests/*.test.js)がこれまでどおり「ページを開けばすぐ#screen-topから
// 操作できる」前提で動作し続けるための共通ヘルパー。
//
// 本番では、プロフィールが1件も無い状態でアプリを開くと強制的に
// プロフィール作成画面が表示され、ゲーム機能には一切アクセスできない
// (仕様どおりの正しい動作)。そのためプロフィール機能そのものを検証する
// テスト(playwright_profile_*.test.js)以外の既存テストでは、
// browser.newPage()の直後にこのseedDefaultProfile(page)を呼び、
// 最初のナビゲーションより前にダミープロフィールを1件だけ用意しておく。
//
// page.addInitScript()で登録するため、そのページで以降発生するすべての
// goto/reloadの直前(ページ自身のスクリプトが動き出すより前)に実行される。
// 既にレジストリが存在する場合は何もしない(reload()を使うテストで、
// 直前の操作結果を上書きしないため)。
// ==========================================================
async function seedDefaultProfile(page) {
  await page.addInitScript(() => {
    try {
      const base = (typeof window.__WFQ_LAB_STORAGE_PREFIX__ === "string" && window.__WFQ_LAB_STORAGE_PREFIX__)
        ? window.__WFQ_LAB_STORAGE_PREFIX__
        : "wfq_v1_";
      const key = base + "profiles";
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, JSON.stringify({
        version: 1,
        nextSeq: 2,
        activeProfileId: "p1",
        profiles: [{
          id: "p1",
          name: "テスト",
          flagId: "jp",
          createdAt: new Date().toISOString(),
          schemaVersion: 1,
          nameFrameId: null,
          backgroundId: null,
          favoriteTrophyIds: null,
          trophyEarnedCount: 0,
          trophyTotalCount: 0,
        }],
      }));
    } catch (e) { /* noop */ }
  });
}

module.exports = { seedDefaultProfile };
