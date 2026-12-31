# 販売・課金対応 Stage 3 マージ前改訂 報告書(Codex指摘 S3-01〜S3-06)

対象PR: #223 (`claude/monetization-stage3-purchase-ui`)
対象コミット (この修正の直前ベース): `6188001`

本報告書は、独立レビュー(Codex)による品質点検報告書で指摘されたS3-01〜S3-06の6件について、同じPR #223へ追加コミットした修正の報告です。¥400買い切り仕様、無料版範囲、Web版の完全無料、既に承認済みの2カード構成の比較画面デザイン、全216件の図鑑、全456種のトロフィー、213種(無料)/243種(完全版必要)の分類、既存の解放・獲得条件、プロフィール・実績・ランキング・保存データ、権利判定のセキュリティ特性は一切変更していません。実際の決済処理(StoreKit/Google Play Billing)も今回は実装していません。

## 1. 修正内容

### S3-01(High・新規): 権利変化時にUIが更新されない問題
共通の「権利変化UI再描画」機構を実装しました。

- `js/entitlement.js`: `lastKnownRawEntitlement` による変化検知、`entitlementChangeListeners`/`onEntitlementChange(callback)` の購読API、`checkForExternalEntitlementChange()` を実装。`storage`イベント(他タブ)に加え、`focus`/`visibilitychange`イベント、および同一タブ内の変化も確実に検知するための1秒間隔の軽量ポーリング(`setInterval`、本コードベースで唯一の使用箇所)を安全網として併用します。
- `js/app.js`: 中核の `refreshEntitlementDependentUI()` を実装し、`EntitlementModule.onEntitlementChange()` に登録。ホーム画面バナー、購入情報モーダルの文言、比較画面のCTA表示、トロフィー一覧のバッジ、`FindCountryModule.refreshMonetizationBadges()`、`EncyclopediaModule.refreshEntitlementUI()` を、今開いている画面に応じて呼び分けます。
- `js/encyclopedia.js`: `refreshEntitlementUI(activeScreenId)` を実装し、一覧画面なら再描画、詳細画面なら `refreshDetailLockState()` でロック表示のみを即時切り替え(後述S3-03)。
- `js/findcountry.js`: `refreshMonetizationBadges(activeScreenId)` を実装し、難易度・問題数選択画面のバッジを再描画。
- 画面・検索条件・選択状態・スクロール位置・回答途中の状態は、再描画の対象を最小限にすることで可能な限り維持しています。
- `#btn-purchase-unlock` のクリックハンドラに、購入処理開始直前の `EntitlementModule.hasFullVersion()` 再確認ガードを追加し、既に解放済みの場合は購入フローを開始しないようにしました。
- 既存の機能制限・保護ロジックは変更していません。Stage4での実際のストア購入コールバック接続を見据えた設計です。

### S3-02(High): トロフィー一覧の横はみ出し
- `css/style.css`: `.trophy-card{min-width:0}`、`.trophy-card-top{flex-wrap:wrap;row-gap:4px}`、`.trophy-card-badges{min-width:0}`、`.trophy-dual-pair{min-width:0}` を追加。
- `js/app.js`: `applyMonetizationBadgeToTrophyElement()` を `.trophy-card-badges`(なければ `.trophy-card-top` にフォールバック)にバッジを配置するよう修正。
- 320/390/568/700/820/1024/1280/1366/1440pxの9幅 × 未購入/購入済み/Web版の3状態=27ケース全てで横はみ出し0pxを確認(詳細は本報告書末尾の測定表)。`overflow:hidden`によるクリッピングは使用せず、番号・カテゴリー・レアリティ・名称・獲得条件の可読性を維持しています。分割式(国旗/首都)カード、謎解きカード、世界七不思議カードも含めて確認しました。

### S3-03(High・メインでも再現): 図鑑詳細を開いたまま権利が失効しても本文が読める
- `js/encyclopedia.js`: `refreshDetailLockState()` を実装。S3-01の再描画機構に接続し、詳細画面を開いたまま権利が失効した場合、即座に本文(`#ency-detail-richcontent`)を隠し、ロックパネル(`#ency-detail-lockpanel`)を表示します。復元時は即座にロック解除します。
- 解放時のみ `recordEncyclopediaVisitFacts(id)` を呼び出す設計とし、再描画のたびに閲覧数・実績進捗が二重カウントされないようにしています(べき等)。無料30件には影響なく、既存の閲覧履歴も維持されます。

### S3-04(Medium・新規): 地図からの図鑑詳細直接遷移で、前後移動に無料限定フィルターが誤適用される
- `js/encyclopedia.js`: `openDetailById()` のフォールバック処理で、一覧画面の `computeList()` 呼び出しに明示的に `freeOnly: false` を指定するよう修正。地図などの外部エントリーポイントから開いた場合は、一覧画面自身のフィルター・検索条件には触れずに前後移動を計算します。不適切な完全版コンテンツの解放は発生しません。

### S3-05(Medium・新規): 比較画面からトロフィー一覧に戻ると画面最上部にジャンプする
- `js/app.js`: `state.purchaseCompareReturnScroll` フィールドを追加し、`openPurchaseCompareScreen()` が `window.scrollY` を記録(多重遷移による上書きを防止するガード付き)。「戻る」ボタンのハンドラを、既存の `returnToTrophyListFromPuzzleBack()` と同じ `requestAnimationFrame(() => window.scrollTo({top: targetScroll, behavior:"auto"}))` パターンで書き換え、スクロール位置・選択中のカード・カテゴリー・検索条件を維持するようにしました。
- `js/app.js`: バッジのみを再描画する `refreshTrophyMonetizationBadges()` を新設し、S3-01経由の再描画がスクロール位置を崩さないようにしています。
- 既存の謎解き画面からの戻り遷移(23/23件のテスト)への影響はありません。

### S3-06(Minor): 購入情報モーダルが横向き・低高さビューポートではみ出す
- `css/style.css`: `.modal-box{max-height:calc(100vh - 40px);overflow-y:auto}` に加え、今回新たに以下を追加しました。

```css
@media (max-height: 420px) {
  #purchase-status-modal .purchase-status-current {
    margin-bottom: 10px;
  }
  #purchase-status-modal .purchase-status-actions {
    gap: 6px;
  }
}
```

  先の`max-height`/`overflow-y:auto`修正だけでは、568×320pxのような低高さビューポートで「閉じる」ボタンがモーダル枠からわずか(約2px)にはみ出す問題が残っていたため、低高さビューポートに限定して余白を詰める追加調整を行いました。通常の縦長ビューポートのレイアウトには影響しません。すべてのボタンが操作可能な位置にあることを確認しています。

## 2. 対象外・維持事項(ご指示どおり)

- S3-07(320px幅での戻るボタンと見出しの重なり。`main`でも再現する既存不具合)は今回の修正対象に含めていません。
- ネームフレーム第6〜10弾のPROTECTED-guardテストの保守は別作業としています。
- 実際のStoreKit/Google Play Billing連携(Stage4)は未実装です。
- ¥400買い切り仕様、無料版範囲、Web版の全機能無料・購入UI非表示、承認済みの2カード構成デザイン、全216件の図鑑、全456種のトロフィー、213種(無料)/243種(完全版必要)の分類、既存の解放・獲得条件、プロフィール・実績・ランキング・保存データ、権利判定のセキュリティ特性は変更していません。実際の決済処理の実装や、権利キャッシュへの新たな非正規解放経路の追加は行っていません。

## 3. 変更ファイル一覧

- `css/style.css`
- `js/app.js`
- `js/encyclopedia.js`
- `js/entitlement.js`
- `js/findcountry.js`
- `tests/playwright_monetization_stage3_revision.test.js`(新規)
- `monetization_stage3_s301_s306_fix_report.md`(本報告書、新規)

## 4. テスト結果

### 4-1. 新規専用テスト(S3-01〜S3-06の再現+修正確認)

`tests/playwright_monetization_stage3_revision.test.js`

```
合計: 44 件成功 / 0 件失敗
```

テストA〜Lの12グループで、未購入↔購入済みの遷移、比較画面を開いたままの権利変化、同一タブ内 vs 別タブでの変化、図鑑詳細を開いたままの権利変化、9幅×3状態=27ケースのトロフィー一覧はみ出し測定、画面・スクロール位置の復元、地図エントリーでの前後移動、Web版での挙動維持を網羅しています。2回連続実行して安定性(フレーキーでないこと)も確認済みです。

### 4-2. 関連する既存テスト(ご指示どおりStage3専用・権利関連・画面遷移関連に限定、全149ファイルの全体回帰は未実施)

| テストファイル | 結果 |
|---|---|
| `playwright_monetization_stage3_ui.test.js` | 74 件成功 / 0 件失敗 |
| `playwright_entitlement_gates.test.js` | 138 件成功 / 0 件失敗 |
| `playwright_findcountry_stage3_fixes.test.js` | 22 件成功 / 0 件失敗 |
| `playwright_puzzle_back_navigation.test.js` | 23 件成功 / 0 件失敗(S3-05が謎解きの戻り遷移を壊していないことの確認) |
| `playwright_trophy_scroll_buttons.test.js` | 54 件成功 / 0 件失敗 |
| `playwright_encyclopedia_smoke.test.js` | 17 件成功 / 0 件失敗 |
| `playwright_encyclopedia4_trophies_ui.test.js` | 50 件成功 / 0 件失敗 |

上記7ファイルはいずれもコード変更なしで一発成功しており、S3-01〜S3-06の修正が既存機能に回帰を起こしていないことを確認しました。新規テストの44件と合わせ、計422件が成功しています。

全149ファイルの全体回帰テスト、全456種トロフィーの再分類、全1,143ケースの固定状態再検証は、ご指示どおり今回は実施していません。

### 4-3. 静的チェック

- `node --check`: `css/style.css`を除く4つのJSファイル全てでエラーなし。
- `node tools/validate-encyclopedia-profiles.js`: 216/216件合格、新規警告なし(S3-03/S3-04の図鑑詳細関連の修正によるデータ形状への影響がないことを確認)。

## 5. トロフィー一覧 横はみ出し測定表(S3-02, 9幅×3状態=27ケース)

全27ケースで `document.documentElement.scrollWidth - clientWidth` を計測し、全て0pxでした(Codex報告書記載の修正前の47〜535pxから解消)。

| 状態 | 320px | 390px | 568px | 700px | 820px | 1024px | 1280px | 1366px | 1440px |
|---|---|---|---|---|---|---|---|---|---|
| unpurchased(未購入) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| purchased(購入済み) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| web(Web版) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

(単位: px。全てトロフィー一覧画面(`#screen-trophy-list`)表示直後に測定)

## 6. 残存課題・未検証事項

- S3-07(320px幅での戻るボタンと見出しの重なり)は対象外のため未修正のままです。`main`ブランチでも再現する既存の軽微な不具合です。
- 実機(iPhone/Android実機)での検証は今回未実施です。これまでのStage3系の実装と同様、ブラウザ(Chromium)での検証のみです。
- Stage4(実際のStoreKit/Google Play Billing連携)は未着手です。今回実装した権利変化UI再描画機構は、Stage4での実購入コールバック接続を想定した設計にしています。

## 7. 最新コミットID

`git log`の最新コミットは本報告書と同時にコミットするコミットです(本報告書・テストファイル・css/style.css・js/app.js・js/encyclopedia.js・js/entitlement.js・js/findcountry.jsの7ファイルを含む1コミット)。

## 8. マージ可否

機能面・品質面でS3-01〜S3-06はいずれも修正を確認しましたが、ご指示のとおり**マージは行っておらず、ユーザー様の確認・明確な承認をお待ちします**。
