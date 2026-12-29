# PR #213 追加修正報告(APP-02b: 横向きの左右セーフエリア対応)

対象PR: #213「feat: Capacitor prototype app scaffold (Phase 2 — iOS/Android)」
ブランチ: `claude/capacitor-app-prototype`
直前のコミット: `05befa5`(APP-01/APP-02 縦向き対応)

前回の縦向き確認後にご報告いただいた「横向きで戻るボタン・地域選択ボタンが
Safe Areaに重なる」件を修正しました。

## 原因

縦向きの修正(`05befa5`)では`.map-topbar`のpadding-topにのみ
`env(safe-area-inset-top)`を足しましたが、横向きでノッチが画面左右
どちらかに来る場合に必要な`env(safe-area-inset-left)` /
`env(safe-area-inset-right)`への対応が漏れていました。影響箇所は以下の3つです。

1. `.map-topbar`(戻るボタン・検索欄) — CSS固定で`padding: 12px`(左右)
2. `.map-toolbar-row2`(地域フィルター・ランダムボタン) — CSS固定で`padding: 0 12px 10px`
3. `#map-pins-toggle-btn`(ピンON/OFF) — `js/map.js`の`positionPinsToggleButton()`が
   `.map-globe-container`の実測pxのみで`right`を計算しており、セーフエリアを
   一切考慮していなかった

## 修正内容

### 1. `css/map.css`

```diff
 .map-topbar {
   ...
-  padding: calc(12px + env(safe-area-inset-top)) 12px 12px;
+  padding-top: calc(12px + env(safe-area-inset-top));
+  padding-right: calc(12px + env(safe-area-inset-right));
+  padding-bottom: 12px;
+  padding-left: calc(12px + env(safe-area-inset-left));
 }

 .map-toolbar-row2 {
   ...
-  padding: 0 12px 10px;
+  padding-top: 0;
+  padding-right: calc(12px + env(safe-area-inset-right));
+  padding-bottom: 10px;
+  padding-left: calc(12px + env(safe-area-inset-left));
 }
```

### 2. `js/map.js`(`positionPinsToggleButton()`)

```diff
-    btn.style.right = `${wRect.right - cRect.right + 10}px`;
+    btn.style.right = `calc(${wRect.right - cRect.right + 10}px + env(safe-area-inset-right))`;
```

JSで計算した実測px値を、`calc()`文字列の中でそのまま`env(safe-area-inset-right)`
と足し合わせる形にしました(インラインstyleでも通常のCSS同様`calc()`に
`env()`を混在できることを確認済み)。

いずれも固定px値の応急処置ではなく`env()`による対応のため、セーフエリアを
持たない環境(Android実機・既存Web版・PC・iPad)では引き続き従来の値
(12px/12px)のまま変化しません。地域フィルターのドロップダウン候補一覧も
`.map-toolbar-row2`の子要素のため、追加のコード変更なしに同じ余白が適用されます。

## 検証

実機が無くても検証できるよう、引き続きChrome DevTools Protocolの
`Emulation.setSafeAreaInsetsOverride`を使用しました。

### 1. 縦向き(前回確認済みの内容を再確認、回帰なし)

iPhone 15/16 Pro世代相当(top=59px・bottom=34px)で、戻るボタン・検索欄・
地域フィルター・ランダムボタンすべてがセーフエリアの外に描画されることを
再確認。また、以下の操作可能性を実際にクリック/入力して確認しました。

- 検索欄に文字を入力 → 候補一覧が表示される
- ピンON/OFFボタンをクリック → 状態(`active`クラス)が切り替わる
- ランダムな国へボタンをクリック → エラーなく動作
- 戻るボタンをクリック → トップ画面へ戻る

### 2. セーフエリア無し(Android・既存Web版・iPad相当)

`.map-topbar`・`.map-toolbar-row2`のpadding-top/right/leftがいずれも
従来どおり12px(回帰なし)であることを確認。

### 3. 横向き・左側ノッチ(例: 本体を左に倒した場合)

戻るボタン・地域フィルターの左端が、セーフエリア(59px)より右側に
描画されることを確認。

### 4. 横向き・右側ノッチ(反対向きに倒した場合)

検索欄・ランダムボタン・ピンON/OFFボタン(JS計算値)の右端が、いずれも
セーフエリア(59px)より左側に描画されることを確認。

### 5. 横向き→縦向きへの回転復帰

横向き・左ノッチの状態からビューポートとセーフエリアの両方を縦向きへ
切り替え、既存の`resizeGlobe()`(`window.addEventListener("resize", ...)`)の
再計算を経て、戻るボタン・ピンボタンが横向き時の左右余白を引きずらず、
縦向きの通常位置に正しく戻ることを確認しました(JS側のpx再計算・CSSの
env()双方とも、ブラウザの通常のレイアウト再計算で自動的に追従するため、
追加のコードは不要でした)。

### 6. キーボード表示(簡易確認・限定的)

検索欄にフォーカス・入力した状態でビューポート高さを縮小し(ソフト
キーボード出現相当の近似)、検索欄がレイアウト崩れやコンソールエラー
なく引き続き正しい位置に表示されることを確認しました。**ただし、これは
Chromiumのビューポート高さ変更による近似であり、実際のiOS
visualViewport(キーボード出現時のスクロール・リサイズ挙動)そのものの
実機確認ではありません。** この点は未検証として明記します。

### 7. リバート検証(本テストが不具合を検出できることの確認)

- CSSのみを修正前に戻すと、横向き・左ノッチで戻るボタンの左端がセーフ
  エリア内に残ることを確認。
- JSのみを修正前に戻すと、横向き・右ノッチでピンボタンの右端がセーフ
  エリア内に残ることを確認。

### 8. 常設回帰テスト

`tests/playwright_map_ios_safearea_topbar.test.js`を拡張し、上記1〜7を
コードとして固定化(全7シナリオ・**26/26件成功**)。

### 9. 関連する既存地図テスト(無回帰を確認)

- `playwright_map_search_landing_and_uk_label_scale_regression.test.js`: 12/12
- `playwright_map_uk_constituents.test.js`: 79/79
- `playwright_map_uk_constituents_ux_v2.test.js`: 20/20
- `playwright_map_uk_labels_visibility.test.js`: 27/27
- `playwright_afghanistan_wakhan_gap_fix.test.js`: 16/16

### 10. strict検証(警告件数の新規増加確認)

`node tools/validate-encyclopedia-profiles.js --strict` の警告件数は
修正前と同じ **1,141件** のまま、新規増加なし(今回の変更は図鑑データに
一切触れていないため想定どおり)。

## 保護事項の確認

- 地球儀の表示サイズ・操作性(回転・拡大縮小・タップ)は未変更
  (`.map-globe-container`自体の寸法・CSSは一切触れていません)。
- 謎解きの正解音: 今回未変更。
- 既存のプロフィール・トロフィー・保存データ: 今回の差分はCSS2ルールと
  JS1行のみで、これらには一切触れていません。
- Web版・Android版・iPad版: セーフエリアが0の環境では`env()`が0を返す
  ため、padding/right算出値は従来と完全に同一であることを確認済みです。

## 未検証・今回の修正範囲外の事項(正直に報告)

- MacBook実機(実際のXcode/iOSシミュレータ・実機)での横向き回転の
  再確認は、このサンドボックス環境では行えないため未実施です。
  Chromium上でのCDPセーフエリア・オーバーライドによる検証で代替
  しています。
- 実際のiOSソフトキーボードのvisualViewportイベント・アニメーション
  挙動そのものは未検証です(上記6のとおり、ビューポート高さの変更に
  よる近似確認のみ)。
- モバイル(下からのシート表示)の国情報カード(`.map-info-card`)の
  左右セーフエリア対応は、今回ご報告いただいた「戻るボタン・地域選択
  ボタン」には含まれないため対象外としました。iPadは通常ノッチを
  持たないため実害は小さいと考えていますが、念のため今後の総合点検
  への引き継ぎ事項として記録します。

## 変更ファイル一覧

- `css/map.css`(`.map-topbar`・`.map-toolbar-row2`のpadding修正)
- `js/map.js`(`positionPinsToggleButton()`のright計算修正)
- `tests/playwright_map_ios_safearea_topbar.test.js`(シナリオ3〜7を追加)
- `pr213_app02b_fix_report.md`(本報告書)

## 既存PR #213への反映

本修正は既存PR #213のブランチ`claude/capacitor-app-prototype`に追加コミット
します。新規PRは作成していません。マージ・公開はまだ行っていません。
