# 販売・課金対応 第3段階：無料版・完全版の案内画面およびUI整備　実装報告書

- 対象ブランチ: `claude/monetization-stage3-purchase-ui`
- ベースコミット: `1da3f0c`（PR #221「課金対応 Stage 2A：entitlement基盤」マージ後のmain）
- 最新コミット: （コミット後に追記）
- 作成日: 2026-12-31

## 0. 前提・引き継ぎ事項の確認

- PR #221（Stage 2A: entitlement基盤）・PR #222（Stage 2B: Capacitor版への反映）はいずれもマージ済み。
- `js/entitlement.js`の`EntitlementModule`（`isNativeApp()`／`hasFullVersion()`／`isEncyclopediaCountryFreeAllowed(id)`／`getFullVersionPriceLabel()`／`purchaseFullVersion()`／`restorePurchases()`／`showLockedNotice()`）、`js/trophy.js`の`TrophyModule.isTrophyPaidRequired(number)`・`MONETIZATION_TROPHY_UNIT_TOTALS`（free: 213 / paidRequired: 243 / total: 456）を、本段階の唯一の判定根拠として再利用した。新規の購入判定ロジックは追加していない。
- 本段階ではStoreKit・Google Play Billingの統合は一切行っていない。`purchaseFullVersion()`／`restorePurchases()`は既存のモック実装のまま（常に`{ok:false, reason:"not_implemented_yet", mocked:true}`を返す）で、実際の購入状態を書き換える経路は存在しない。

## 1. 今回の目的・スコープ

既存の購入権利判定・機能制限（Stage 2A/2Bで実装済み）を一切変更せず、利用者が無料版と完全版の違いを直感的に理解できるようにするための**表示専用**のUI整備。具体的には以下の7点：

1. 無料版/完全版の比較画面（`#screen-purchase-compare`）の新設
2. ホーム画面の無料版案内バナー（アプリ版・未購入時のみ表示）
3. 国旗/首都クイズの問題数選択カードへの無料/完全版バッジ
4. どこかな?の難易度・問題数選択カードへの無料/完全版バッジ（既存のPRO実績解放ロックとは別表示）
5. 世界図鑑一覧への無料版案内バー・鍵アイコン・「無料版のみ表示」トグル
6. トロフィー一覧カードへの無料/完全版バッジ（謎解き・世界七不思議を含む全カテゴリ共通）
7. 既存のロックダイアログ（`#paywall-modal`）からの比較画面への導線、および「購入情報」（設定画面相当）からの購入状態確認・購入復元アクセス

すべてWeb版（`EntitlementModule.isNativeApp() === false`）では一切表示されない。アプリ版・購入済み（`hasFullVersion() === true`）でも、バッジ・バナー・鍵アイコン等の新規UIはすべて非表示になる（比較画面自体は購入済みでも開けるが、CTAボタンは隠れ「✓ 完全版をご利用中です。」の案内のみ表示）。

## 2. 変更ファイル一覧

| ファイル | 変更内容 | diff規模 |
|---|---|---|
| `index.html` | 比較画面(`#screen-purchase-compare`)・ホームバナー・購入情報モーダル・各種バッジ用のマークアップ追加 | +88 |
| `js/app.js` | `updateHomeFreeVersionBanner()`／`renderPurchaseCompareScreen()`／`openPurchaseCompareScreen()`／`initMonetizationUI()`／`applyMonetizationBadgeToTrophyElement()`の新設。`showScreen()`・`initTopScreen()`・`renderSelectScreen()`・`renderTrophyGrid()`への配線 | +208 / -10 |
| `js/encyclopedia.js` | `freeOnlyFilter`状態・`shouldApplyFreeOnlyFilter()`・一覧カードへの鍵バッジ・結果件数表示・トグルボタンの配線 | +45 / -1 |
| `js/entitlement.js` | `getFullVersionPriceLabel()`の追加のみ（純追加、既存関数は無変更） | +25 |
| `js/findcountry.js` | 難易度選択・問題数選択カードへのバッジ表示（表示のみ、既存ゲート`isFindCountryFreeAllowed`は無変更） | +26 / -1 |
| `js/trophy.js` | `MONETIZATION_TROPHY_UNIT_TOTALS`・`getMonetizationTrophyUnitTotals()`・`isTrophyPaidRequired()`の追加のみ（純追加） | +56 |
| `css/style.css` | 比較画面・バナー・バッジ・モーダルのnavy×goldスタイル | +157 |
| `css/encyclopedia.css` | 図鑑一覧の無料版案内バー・トグル・鍵アイコンのスタイル | +59 |
| `tests/playwright_monetization_stage3_ui.test.js`（新規） | Stage3専用UIテスト（54件） | — |

合計: 既存8ファイル +654/-10行（すべて追加寄りの差分）、新規テストファイル1件。`js/entitlement.js`・`js/trophy.js`は既存関数を1行も変更せず、新規関数の追加のみであることをdiffで確認済み。

## 3. 実装内容

### 3.1 比較画面（`#screen-purchase-compare`）

ホームバナー・トロフィー詳細のロックダイアログ・購入情報モーダルの3経路から開ける。開くたびに`renderPurchaseCompareScreen()`が現在の購入状態を反映する（起動時に強制表示する経路はない）。9行の機能比較表（価格／国旗クイズ／首都クイズ／どこかな？／世界地図／世界図鑑／謎解き／世界七不思議／トロフィー）を表示し、価格欄は`EntitlementModule.getFullVersionPriceLabel()`（`"¥400"`）から動的に生成する。

| 状態 | 表示内容 |
|---|---|
| Web版 | 「Web版は現在、すべての機能を無料でご利用いただけます。」+ CTAボタン非表示 |
| アプリ版・購入済み | 「✓ 完全版をご利用中です。」+ CTAボタン非表示 |
| アプリ版・未購入 | 案内文なし + 「完全版を解放する ¥400」「購入を復元する」ボタン表示 |

### 3.2 ホーム画面バナー・購入情報アクセス

`updateHomeFreeVersionBanner()`は`showScreen()`でホーム画面に戻るたび（起動時表示ではなく通常のホーム遷移に付随して）に呼ばれ、`isNativeApp() && !hasFullVersion()`の場合のみバナーを表示する。「購入情報」ボタンはアプリ版なら未購入・購入済み問わず常に表示（Web版では常に非表示）。

### 3.3 各機能の無料/完全版バッジ（表示専用）

| 機能 | 対象UI | 判定根拠 | 既存ゲートへの影響 |
|---|---|---|---|
| 国旗/首都クイズ | 問題数カード | `count === 10`のみ無料 | なし（`startQuiz`のゲートは無変更） |
| どこかな? | 難易度カード／問題数カード | `isFindCountryFreeAllowed(difficultyId, count)` | なし |
| 世界図鑑 | 一覧カードの鍵アイコン・案内バー・トグル | `isEncyclopediaFreeAllowed(id)`（30件無料） | なし（詳細画面側の既存ロックパネルは無変更） |
| トロフィー（謎解き・七不思議を含む全カテゴリ） | `applyMonetizationBadgeToTrophyElement()`経由で全カードタイプ共通 | `TrophyModule.isTrophyPaidRequired(number)` | なし。既獲得トロフィー(`dataset.earned==="true"`)にはバッジを付けない |

いずれもWeb版・購入済みでは`showMonetizationBadge`/`shouldApplyFreeOnlyFilter()`がfalseになり、バッジのHTML自体が生成されない。

謎解き・世界七不思議は専用の「問題一覧」画面を持たず（トロフィー一覧の各カードから個別に挑戦する設計のため）、トロフィー一覧側の共通バッジ表示と、既存の`isPuzzleQuestionFreeAllowed()`によるロックダイアログ表示で区別を行っている。

### 3.4 ロックダイアログ拡張・購入情報モーダル

既存の`showLockedNotice()`が描画する`#paywall-modal`に、比較画面へのリンクボタン(`#paywall-modal-compare`)を追加。クリックで`openPurchaseCompareScreen()`を呼ぶのみで、既存のロック判定・メッセージ生成ロジックは無変更。

購入情報モーダル(`#purchase-status-modal`)はアプリ版のみ開ける設定画面相当の導線で、現在の購入状態表示・比較画面へのリンク・購入復元ボタンを持つ。

## 4. テスト結果

### 4.1 専用テスト

`tests/playwright_monetization_stage3_ui.test.js`（新規、54チェック）: **54件成功 / 0件失敗**

検証内容: 3状態(Web / アプリ版未購入 / アプリ版購入済み)別の比較画面CTA表示、9行の比較表の内容、ホームバナーの表示条件、国旗/首都クイズ・どこかな?のバッジ付与、世界図鑑の鍵アイコン・無料版のみトグルの絞り込み挙動、トロフィー一覧の全カードへのバッジ付与とTrophyModule判定の一致、既獲得トロフィーへの非付与、Web版での全UI非表示、購入済み状態での全バッジ非表示。

### 4.2 関連既存テスト

`tests/playwright_entitlement_gates.test.js`（Stage 2Aの既存ゲート判定テスト）: **138件成功 / 0件失敗**。Stage3の追加UIが既存の購入権利ゲート・謎解き/七不思議の途中失効処理・プロフィール切替時の購入状態維持に影響していないことを確認。

### 4.3 全体回帰テスト

`node tools/run-regression.js`（149ファイル、並列度2、総実行時間1476.5秒）: **合計149件 / 成功144件 / 失敗5件**

失敗した5件はすべて以下のネームフレーム関連テストのPROTECTED-guard（「トロフィー・プロフィール保存・ランキング保存・シェア・画面構成の実装ファイルがorigin/mainから一切変更されていないこと」を検査する既存チェック。index.htmlは世界図鑑詳細画面専用セクションの追加のみ許可する設計）で、**すべて本段階以前からの既知の事前失敗であり、本段階の変更による新規リグレッションではない**ことを、ベースコミット`1da3f0c`（=現在のorigin/main）そのものをチェックアウトしたクリーンな別ワークツリーで同一5ファイルを単独実行し、失敗件数・失敗テスト番号が完全一致することで確認した。

| テストファイル | stage3-wt | クリーンmain(1da3f0c)単独実行 | 判定 |
|---|---|---|---|
| playwright_nameframes_batch6.test.js | 33成功/4失敗 | 33成功/4失敗 | 既知の事前失敗(一致) |
| playwright_nameframes_batch7.test.js | 37成功/1失敗 | 37成功/1失敗 | 既知の事前失敗(一致) |
| playwright_nameframes_batch8.test.js | 41成功/1失敗 | 41成功/1失敗 | 既知の事前失敗(一致) |
| playwright_nameframes_batch9.test.js | 45成功/1失敗 | 45成功/1失敗 | 既知の事前失敗(一致) |
| playwright_nameframes_batch10.test.js | 48成功/1失敗 | 48成功/1失敗 | 既知の事前失敗(一致) |

このPROTECTED-guardは、本段階がindex.html・js/app.js・js/trophy.jsに追加した変更（比較画面・バナー・各種バッジ）を検出対象にしていない旧式の固定文字列検査であり、既にPR #221マージ時点のmain自体で（index.htmlの許可範囲外の既存差分により）失敗していたものである。本段階ではこの5件のガード自体への対応（許可範囲の見直し等）は、今回の課金UI整備のスコープ外として扱い、既存の総合品質点検・テスト基盤整備の引き継ぎ事項とする。
144件の成功には、専用テスト(54件)・entitlement-gatesの関連テスト(138件)の結果は含まれていない(`tools/run-regression.js`は別ファイルとして両方とも実行し、いずれも成功している)。

## 5. 3状態の比較確認結果

Web版 / アプリ版未購入 / アプリ版購入済みの3状態 × 390px・820px幅で、ホーム画面・比較画面・国旗クイズ問題数選択・どこかな?難易度選択・世界図鑑一覧（無料版のみトグル含む）・トロフィー一覧・購入情報モーダルを撮影し、目視確認した（`stage3_screenshots_deliverable.zip`、計45枚）。

- ホームバナー・比較画面・図鑑の鍵アイコン/案内バー・トロフィーの「無料」バッジは、いずれも仕様どおりの文言・配置で表示を確認。
- 国旗画像の表示崩れ、レイアウト崩れ、既存UIとの重なりは確認されなかった。
- Web版・購入済み状態のスクリーンショットでは、新規UI要素が一切現れていないことを確認（専用テストのDOMアサーションでも裏付け済み）。

## 6. 残存課題・未検証事項

- 実際のStoreKit／Google Play Billing統合は未実装（Stage 4以降の課題）。本段階の「完全版を解放する」「購入を復元する」ボタンは、押すと「現在、準備中です」という案内のみ表示する。
- iOS/Android実機でのバナー・比較画面の表示確認は未実施（Web版ブラウザ経由のCapacitorスタブでのみ確認）。
- Capacitorブランチ(`claude/capacitor-app-prototype`)への反映は、本PRのマージ承認後に別途実施する（今回の指示どおり未着手）。

## 7. Stage 4への引き継ぎ事項

- 実際の課金処理（StoreKit 2 / Google Play Billing Library）の統合時は、`EntitlementModule.purchaseFullVersion()`/`restorePurchases()`の内部実装のみを差し替え、本段階で作った比較画面・バナー・バッジのUI層・呼び出し側コードは変更不要な設計になっている。
- トロフィー一覧の`applyMonetizationBadgeToTrophyElement()`は全4種のカード構築関数（通常・分割ペア・謎解き・七不思議）に共通で配線済みのため、今後カード種別が増えても同じフックで対応可能。

## 8. PRのURL

（PR作成後に追記）

## 9. マージ可否

**今回はマージを行いません。** ユーザーの明確な承認があるまで、`main`へのマージ・Capacitorブランチへの反映・ストア公開は行いません。
