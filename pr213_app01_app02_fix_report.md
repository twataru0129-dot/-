# PR #213 追加修正報告(APP-01 / APP-02)

対象PR: #213「feat: Capacitor prototype app scaffold (Phase 2 — iOS/Android)」
ブランチ: `claude/capacitor-app-prototype`
直前のPhase 2コミット: `a227e34`

MacBookのXcodeでiOS実機確認いただいた結果判明した以下2件を修正しました。

## APP-01: npx cap sync iosでTypeScriptが不足するエラー

### 原因

`@capacitor/cli`はCapacitor 9系で`capacitor.config.ts`を読み込む際、プロジェクト配下の
`node_modules`から`typescript`を解決(`require.resolve('typescript', {paths:[appRoot]})`)
します。見つからない場合は

```
[error] Could not find installation of TypeScript.
        To use capacitor.config.ts files, you must install TypeScript in your project, e.g. w/ npm install -D typescript
```

で即座に失敗します(`@capacitor/cli`の`dist/config.js`・`dist/util/node.js`を実際に読んで確認)。

`app/package.json`はこれまで`typescript`を依存関係に含めておらず、今回この環境でも
`npm ci`→`npx cap sync ios`を素のNode.js(グローバルにtypescriptが一切無い状態)で
再現したところ、同じ`[error] Could not find installation of TypeScript.`で確実に
失敗することを確認しました(=この環境固有の問題ではなく、MacBookで実際に発生したのと
同じ根本原因であることを確認済み)。

### 修正内容

- `app/package.json`の`devDependencies`に`"typescript": "5.9.3"`を追加(MacBookで
  一時的に追加解消されたのと同じバージョンに、`--save-exact`で正式に固定)。
- `app/package-lock.json`を`npm install --save-exact --save-dev typescript@5.9.3`で
  再生成。差分はtypescriptパッケージ1件の追加のみ(他の依存関係は無変更)。

### 検証

1. **修正前の再現**: この環境のグローバルなtypescript解決手段を外した状態で
   `npm ci` → `npx cap sync ios`を実行し、上記と同一のエラーで失敗することを確認。
2. **修正後の確認**: 同条件(`NODE_PATH`を外し、グローバルにtypescriptが無い状態を
   模した独立ディレクトリ)で、修正後の`app/package.json`・`app/package-lock.json`
   から`npm ci`→`npx cap sync ios`を実行し、
   ```
   ✔ Copying web assets from www to ios/App/App/public
   ✔ Creating capacitor.config.json in ios/App/App
   ✔ copy ios
   ✔ Updating iOS plugins
   [info] Writing Package.swift
   ✔ update ios
   [info] Sync finished in 0.265s
   ```
   が正常終了(exit code 0)することを確認。
3. typescriptを再度取り除いた状態で同じコマンドを実行すると、修正前と同じ
   `Could not find installation of TypeScript.`で失敗することも確認し、本修正が
   実際にこの不具合を解消していることを裏付けました。

MacBookの実機環境そのもの(実際のXcode/Androidツールチェーン込み)での再実行は
行っていません(このサンドボックス環境にXcodeは無いため)。クリーン環境からの
`npm ci`→`npx cap sync ios`という、問題が起きた手順そのものを独立して再現・検証
しています。

## APP-02: 世界地図の「トップへ戻る」ボタン・検索欄がステータスバー/Dynamic Islandと重なる

### 原因

`#screen-map.active`は地球儀を画面端いっぱいに表示するため、`.screen`が本来持つ
`padding: env(safe-area-inset-*)`を`padding: 0`で意図的にリセットしています
(`css/map.css`)。

クイズモード用のヘッダー`.findcountry-quiz-header`は、このリセットを見越して
自前で`padding: calc(10px + env(safe-area-inset-top)) ...`とセーフエリア分を
足し込んでいましたが、探索モード(通常の地球儀探索)用の`.map-topbar`
(「トップへ戻る」ボタン+国名検索欄。この下の`.map-toolbar-row2`の地域フィルター
「全世界」・「ランダムな国へ」ボタンも連動して押し下げられる構造)には、その
対応が漏れていました。添付いただいたiPhone実機のスクリーンショットは、まさに
この探索モードの画面でした。

### 修正内容

`css/map.css`の`.map-topbar`のpadding-topのみを、クイズモードのヘッダーと同じ
手法で修正しました。

```diff
 .map-topbar {
   position: relative;
   display: flex;
   align-items: center;
   gap: 10px;
-  padding: 12px 12px;
+  padding: calc(12px + env(safe-area-inset-top)) 12px 12px;
   flex-shrink: 0;
   z-index: 30;
 }
```

- 固定px値の応急処置ではなく`env(safe-area-inset-top)`による対応のため、
  セーフエリアを持たない環境(Android実機・既存Web版・PC)では`env()`が0を返し、
  従来どおり`12px`のまま変化しません(二重余白・回帰なし)。
- `#screen-map.active`がpaddingを0にリセットするのはこの画面だけであり、
  `.map-topbar`はその下で唯一セーフエリア分を担う場所のため、他の箇所で
  二重にpaddingが積み重なることもありません。
- `.map-toolbar-row2`(地域フィルター・ランダムボタン)および
  `#map-pins-toggle-btn`(ピンON/OFF)は、いずれも`.map-topbar`の高さの変化に
  連動して自動的に押し下げられる既存の仕組み(`.map-toolbar-row2`はCSSの通常の
  縦積みレイアウト、ピンボタンは`js/map.js`の`positionPinsToggleButton()`が
  `.map-globe-container`の実際のDOM位置から動的に算出)のため、JS側の変更は
  不要でした。
- 画面回転・リサイズでの再計算も、既存の`window.addEventListener("resize", resizeGlobe)`
  (`resizeGlobe()`内で`positionPinsToggleButton()`・`positionInfoCardForDesktop()`を
  再実行)がそのまま機能し、追加対応は不要でした。

### 検証

実機が無くても検証できるよう、Chromium(Playwright)のChrome DevTools Protocol
`Emulation.setSafeAreaInsetsOverride`(このセッションのPlaywright 1.63で動作確認済み)
を使い、`safe-area-inset-top`等に実機相当の非ゼロ値を与えて検証しました。

1. **iPhone 15/16 Pro世代相当(Dynamic Island、top=59px・bottom=34px)**:
   戻るボタン・検索欄・地域フィルター・ランダムボタンすべてが、y座標59px以降
   (セーフエリアの外)に描画されることを確認。`.map-topbar`の
   `padding-top`が`71px`(12+59)になっていることも確認。
2. **セーフエリア無し(Android実機・既存Web版相当、top=0)**: `.map-topbar`の
   `padding-top`が従来どおり`12px`のまま、戻るボタンの表示位置も従来どおり
   (top<30px)であることを確認。回帰なし。
3. **リバート検証**: `.map-topbar`のCSSだけを修正前の`padding: 12px 12px;`に
   戻した状態で同じ条件(top=59px)を与えると、戻るボタンがセーフエリア内
   (top=14px<59px)に重なって再現することを確認。これにより、今回追加した
   テストが実際にこの不具合を検出できることを裏付けました。
4. 常設の回帰テストとして`tests/playwright_map_ios_safearea_topbar.test.js`を
   新規作成(上記1〜3をコードとして固定化)。**11/11件成功**。
5. 関連する既存地図テストを実行し、本修正による新規リグレッションが無いことを
   確認(いずれも既存の失敗・成功件数のまま):
   - `playwright_map_search_landing_and_uk_label_scale_regression.test.js`: 12/12
   - `playwright_map_uk_constituents.test.js`: 79/79
   - `playwright_map_uk_constituents_ux_v2.test.js`: 20/20
   - `playwright_map_uk_labels_visibility.test.js`: 27/27
   - `playwright_afghanistan_wakhan_gap_fix.test.js`: 16/16

### 未解決・今回の修正範囲外の事項(正直に報告)

- **横向き(ランドスケープ)でノッチが画面左右どちらかにある場合**は、今回の
  修正では対応していません。実測したところ、横向き・左側ノッチ相当
  (`safe-area-inset-left=59px`、`top=0`)を与えると、「トップへ戻る」ボタンの
  左端(x=12px)がこの59px領域の内側に残ったままでした。ただし、iOSは通常
  横向きではステータスバー自体を表示しないため、今回報告された「縦向きでの
  ステータスバー/Dynamic Islandとの重なり」とは異なる条件です。今回の指示
  (「今回の対象外である…その他の機能修正には着手しない」)に基づき、この
  左右セーフエリア対応は変更せず、今後の総合点検への引き継ぎ事項として
  記録するに留めました。
- MacBook実機(実際のXcode/Androidビルド環境)での再ビルド・再インストールに
  よる最終確認は、このサンドボックス環境では行えないため未実施です。
  クリーン環境での`npm ci`→`npx cap sync ios`の再現、およびChromium上での
  セーフエリアCDPオーバーライドによる検証で代替しています。

## 変更ファイル一覧

- `app/package.json`(typescript依存追加)
- `app/package-lock.json`(再生成)
- `css/map.css`(`.map-topbar`のpadding-top修正)
- `tests/playwright_map_ios_safearea_topbar.test.js`(新規、常設回帰テスト)

本番の`index.html`・`js/`配下・既存のネームフレーム/図鑑/トロフィー/プロフィール/
ランキング関連のコード・データは一切変更していません。

## 保護事項の確認

- 謎解きのファンファーレ: 今回未変更(ご連絡いただいたとおり前回確認済みのため)。
- 試作用アプリID(`com.prototype.wfqapp`): 未変更。
- Apple開発者署名設定・証明書・認証情報: 一切コミットしていません
  (`app/ios/App/`配下にそのようなファイルが生成・追加されていないことを確認済み)。
- 既存の国旗・図鑑・クイズ・トロフィー・プロフィール・ランキングのデータ/仕様:
  今回の差分はCSS1ルールとapp/配下の依存関係のみで、これらには一切触れていません。

## 既存PR #213への反映

本修正は既存PR #213のブランチ`claude/capacitor-app-prototype`に追加コミットします。
新規PRは作成していません。マージ・公開はまだ行っていません。
