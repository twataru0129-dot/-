# 世界の国旗クイズ 販売・課金対応 Stage3 追加修正報告

残存していたS3-01の「購入権利復元後のフォーカス復帰」問題のみを対象に、最小限の修正を行いました。

- PR: #223 (`claude/monetization-stage3-purchase-ui`)
- 修正前コミット: `bde79e3`
- 修正後コミット: 本報告書と同じコミットでpush予定

## 1. 問題の原因

国旗クイズ・首都クイズ・「世界の国どこかな？」で、問題数選択画面を開いたまま購入権利が復元されると、

1. `refreshEntitlementDependentUI()` が案内モーダル(`#paywall-modal`)を同期的に閉じる
2. 直後に、同じ同期処理の中で問題数グリッドを**作り直す**関数(`renderSelectScreen()` / `renderDifficultyScreen()` / `renderCountScreen()`)が呼ばれ、元のボタン要素ごと破棄される
3. モーダルの`MutationObserver`が発火してフォーカスを元のボタンへ戻そうとした時点では、そのボタンは既にDOMから削除済みで、`document.contains(toRestore)` が `false` になりフォーカスが`BODY`へ落ちる

謎解き画面(screen-puzzle-flag-select)はボタン自体が権利変化時に作り直されないため、元々この問題は発生していませんでした。

## 2. 修正内容

ボタン要素自体の作り直しをやめ、**各カードの「無料/🔒完全版」バッジだけを更新する**方式に変更しました。これにより、モーダルが閉じた後に戻そうとするボタンがそもそも破棄されなくなり、既存のフォーカス復帰処理がそのまま正しく働くようになります(新規のフォーカス制御コードは追加していません)。

- `js/app.js`: `refreshEntitlementDependentUI()` の `screen-select` 分岐を、`renderSelectScreen()`(グリッド再作成)から新設の `refreshSelectScreenMonetizationBadges()`(バッジのみ差し替え)に変更
- `js/findcountry.js`: 同様に `refreshMonetizationBadges()` を、グリッドを作り直していた旧実装から `refreshDifficultyScreenMonetizationBadges()` / `refreshCountScreenMonetizationBadges()`(バッジのみ差し替え)に変更。通常の画面表示時のレンダリング(`renderDifficultyScreen()` 等)は変更していません

バッジ(`.count-monetization-badge`)は`position: absolute`で配置されており、DOM挿入順を変えても表示位置に影響しないことをCSSで確認済みです。

## 3. テスト結果

既存の`tests/playwright_monetization_stage3_revision.test.js`に、ご指定の検証事項に対応する「テストN」ブロックを追加しました。

| 検証項目 | 結果 |
|---|---|
| 国旗クイズ: 復元後に元のボタンへフォーカスが戻る | PASS |
| 首都クイズ: 同上 | PASS |
| 世界の国どこかな？: 同上 | PASS |
| フォーカス復帰後、Enterキーのみで正しいコースが開始される(3モードとも) | PASS |
| 手動で案内を閉じる場合の既存動作の維持 | PASS(退行なし) |
| 謎解き画面での正常なフォーカス復帰の維持(購入済み状態で開始後、挑戦途中に権利失効→復元) | PASS(退行なし) |
| スマホのタップ操作への悪影響がないこと(390px幅) | PASS |
| M6-0テストへの実際の閲覧記録保存値判定の追加(`Storage.hasEncyclopediaVisited()`) | PASS |

専用テスト: **95件成功 / 0件失敗**(コンソール・ページエラー0件)

関連テスト(スコープを本修正の関連範囲に限定、全体回帰は今回実施せず):

| テストファイル | 結果 |
|---|---|
| `playwright_entitlement_gates.test.js` | 138/138 成功 |
| `playwright_monetization_stage3_ui.test.js` | 74/74 成功 |
| `playwright_findcountry_gameplay_integration.test.js` | 19/19 成功 |
| `playwright_findcountry_stage3_fixes.test.js` | 19/19 成功 |
| `trophy_findcountry_logic.test.js` | 56/56 成功 |

## 4. 既存仕様の維持確認

- 400円買い切り仕様・無料版の機能範囲・Web版の全機能無料: 変更なし(今回はUI再描画ロジックのみの修正)
- 図鑑216件・トロフィー456種・既存の保存データ: 変更なし
- 既存の購入判定(`EntitlementModule`)・各画面のロック条件: 変更なし

## 5. 変更ファイル

- `js/app.js`
- `js/findcountry.js`
- `tests/playwright_monetization_stage3_revision.test.js`

## 6. 確認用画像

`stage3_focus_restoration_screenshots.zip` に、以下10枚を同梱しています。

1. `01_flag_paywall_open.png` / `02_flag_focus_restored.png` — 国旗クイズ: 案内表示中 → 復元後のフォーカス復帰(赤枠)
2. `03_capital_paywall_open.png` / `04_capital_focus_restored.png` — 首都クイズ: 同上
3. `05_findcountry_paywall_open.png` / `06_findcountry_focus_restored.png` — 世界の国どこかな？: 同上
4. `07_manual_close_focus_restored.png` — 手動で案内を閉じた場合のフォーカス復帰(退行なし)
5. `08_puzzle_paywall_open.png` / `09_puzzle_focus_restored.png` — 謎解き画面: 挑戦途中に権利失効→復元後のフォーカス復帰(退行なし)
6. `10_mobile_tap_quiz_started.png` — 390px幅でのタップ操作によるコース開始(悪影響なし)

## 7. 未達成事項

なし。今回ご指摘の残存問題はすべて解消を確認しました。

## 8. マージについて

既存のPR #223を継続使用し、**マージは行っていません**。ご確認・ご承認をお待ちします。
