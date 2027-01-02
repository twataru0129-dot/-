# テストの実行方法・ネームフレーム第6弾以降の追加手順

(2026-12テスト基盤改善で新規作成)

## 全体回帰テストの実行

```
node tools/run-regression.js                    # 並列度2(既定)で全件実行
node tools/run-regression.js --sequential        # 逐次実行(並列度1)
node tools/run-regression.js --parallel=4        # 並列度を変更
node tools/run-regression.js --filter=nameframes # ファイル名に部分一致するものだけ実行
node tools/run-regression.js --out=/tmp/reglog   # 各ファイルのログ+summary.jsonを出力
```

初回は事前に依存関係(`sharp`と、文字幅のテストに使う書体)をインストールしてください。

```
npm install
```

(本体アプリはビルド不要の静的HTML/CSS/JSです。ルートの`package.json`はテスト・ツールが使う`sharp`とテスト用の書体のためだけに存在し、本体アプリの依存ではありません。)

## 単体テストファイルの実行

各テストファイルは単独の`node`プロセスとして自己完結的に実行できます。

```
node tests/playwright_nameframes_smoke.test.js
```

## 待ち方の決まり(Stage 4B-4)

`waitForTimeout` で「何ミリ秒待つ」と書くと、速い環境では待ちすぎ、負荷が高いと足りずに失敗します。画面や状態が変わったことを確かめて、先へ進んでください。

- **地図(地球儀)を使うテスト**:`tests/helpers/globe_wait_helpers.js` を使います。準備の完了(`waitForGlobeReady`)、カメラの停止(`waitForCameraStill`)、国の選択(`selectCountryBySearch`)、ドラッグ(`dragGlobe`)があります。ドラッグの刻みを増やしても回転量は変わらず、時間だけが延びます。
- **「世界の国どこかな？」を最後まで遊ぶテスト**:`tests/helpers/findcountry_play_helpers.js` を使います。地球儀の描画中は、ページへの問い合わせ1回ごとに約0.2秒かかるため、操作と結果の確認は1回の `evaluate` にまとめます。コースは、ページを開き直さずに「もう一度」(`retryCourse`)か中断(`abandonCourse`)で続けます。続けて遊ぶときは、結果画面に着いたことを確かめてから記録を読み、前のプレイの記録で合格にしないようにします。
- **再読み込みを伴う操作(プロフィールの切り替え・削除など)**:操作の**前から**次の `load` を待ち始めます(`playwright_entitlement_gates.test.js` の `runAndWaitForReload`)。操作の後に `waitForLoadState("load")` を呼ぶと、再読み込み前のページですぐに通過します。
- **「何も起きないこと」の確認**:起きるはずの別の変化(購入の案内の表示など)を待ってから判定します。待つ目印が無い場合だけ、短い固定の待ち時間を残します。
- 待っても変化しない場合に、合格にしないこと。例外にするか、直後の `check()` で失敗させます。

## Swiftの単体テストと、iOSの配布用ビルドの確認

Swiftコンパイラがあれば、XcodeやiPhoneが無くても、購入権利の台帳と、返金テストの条件を確かめられます。手順は各 `main.swift` の先頭にあります。

- `tests/swift/entitlement_ledger/main.swift`:購入権利の台帳(71件)
- `tests/swift/refund_gate/main.swift`:返金テストで申請してよい取引の条件(12件)

Macで作ったアプリ(`.xcarchive` か `.app`)に開発専用の機能が混ざっていないことは、`node tools/check-ios-build.js "<場所>"` で確かめます。

## ネームフレームのテスト構成(2026-12改修で分割済み)

以前は`playwright_nameframes.test.js`という単一ファイル(65テストセクション・2600行超)に全ラウンドのテストを追記していましたが、100種類到達を見据えて**ラウンドごとに1ファイル**へ分割しました。

| ファイル | 内容 |
|---|---|
| `playwright_nameframes_smoke.test.js` | 全フレーム共通の高速サニティチェック(構造・画像仕様・フォントサイズ算出が例外なく動くか)。`NAME_FRAME_DEFINITIONS`を動的に全件走査するため、バッチが増えても編集不要・実行時間もほぼ変わらない |
| `playwright_nameframes_core.test.js` | 第1弾・第2弾(計20種類)+ 共通の解放・装備・プロフィール分離の基盤テスト |
| `playwright_nameframes_batch3.test.js` | 第3弾10種類 |
| `playwright_nameframes_batch4.test.js` | 第4弾10種類 |
| `playwright_nameframes_variants_mechanism.test.js` | textArea 3候補方式(PR#146)自体の共通機構テスト |
| `playwright_nameframes_priority6.test.js` | 優先6種画像改善(PR#147) |
| `playwright_nameframes_asym9.test.js` | 非対称9種画像改善(PR#148) |
| `playwright_nameframes_c8.test.js` | 中間品質点検C判定8種画像改善(PR#149) |
| `playwright_nameframes_b9.test.js` | 中間品質点検B判定9種textArea最適化(PR#150、画像変更なし) |
| `playwright_nameframes_batch5.test.js` | 第5弾10種類(PR#151)+マージ前追加確認 |
| `playwright_nameframes_batch6.test.js` | 第6弾10種類(No.232〜246)。定義・トロフィー対応・画像仕様・textArea品質・ランキング幅・解放/保存/分離・実画面表示・既存50種類の不変 |

共通のセットアップ(ローカルサーバー起動・ブラウザ起動・プロフィール付きページ生成・check()集計・トロフィー獲得ヘルパー)は`tests/helpers/nameframes_test_helpers.js`に集約されています。

## 第6弾以降を追加するときの手順

1. **新しいファイルを作る**。既存ファイルに追記しない。

   ```
   tests/playwright_nameframes_batch6.test.js
   ```

2. ファイルの先頭で共有ヘルパーをrequireする。

   ```js
   const path = require("path");
   const { chromium } = require("playwright");
   const {
     ROOT, check, getSummary, waitForHomeReady, newPageWithProfiles, baseProfile,
     awardTrophyForTest, startServer,
   } = require("./helpers/nameframes_test_helpers");
   const fs = require("fs"); // 画像ファイルを直接読む場合のみ

   (async () => {
     const browser = await chromium.launch();
     const server = await startServer();
     const base = `http://127.0.0.1:${server.address().port}/`;

     // ここにテスト本体(他ファイルの既存セクションを参考に)

     const { pass, fail } = getSummary();
     console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
     await browser.close();
     server.close();
     process.exit(fail > 0 ? 1 : 0);
   })();
   ```

3. ピクセル単位の安全領域検証が必要な場合は、`require("sharp")`(ルートの`node_modules`から解決される)または`tools/nameframe-textarea-pipeline/lib/pixelSearch.js`の`loadAlphaImage`/`verifyNoOverlap`を使う。**セッション固有の`/tmp`パスや、このマシン以外には存在しないファイルパスを直接参照しない**こと(2026-12の監査で見つかった過去の不具合。詳細は`nameframes_test_infrastructure_report.md`参照)。

4. `node tests/playwright_nameframes_batch6.test.js` で単体実行して確認してから、`node tools/run-regression.js`で全体回帰を確認する。

5. `playwright_nameframes_smoke.test.js`は編集不要(全フレームを動的に走査するため、新しいバッチも自動的にカバーされる)。ただし、新バッチに特有の詳細な非劣化保証・ピクセル安全性の検証は、必ず専用ファイル側に書くこと(スモークテストはそれらの代替にはならない)。

## 文字幅を測るテストの書体

文字の幅は、パソコンに入っている日本語の書体によって変わります。`playwright_nameframes_batch6.test.js`は、`tests/helpers/fixed_test_font.js`で書体を「Noto Sans JP」に固定しています。文字幅の基準を持つテストを新しく作るときは、同じ方法で起動してください。

```js
const browser = await chromium.launch(fixedFontLaunchOptions());
```

書体が原因で失敗したときに、11pxなどの基準を下げて対応しないでください。

## 保護対象ファイルの変更を承認するとき

第6〜10弾のテスト(73・81・91・101・111)は、`js/app.js`・`css/style.css`・`index.html`・`js/sharecore.js`が「origin/mainに承認済みの変更だけを当てはめた内容」と完全に一致することを求めます。この4つを変更すると、正当な変更でも失敗します。失敗したら、次の順に対応します。

1. 差分を読み、意図した変更だけであることを確かめる。
2. PRのレビューで承認された差分を保存する。

   ```
   git diff --no-color --no-ext-diff -U3 <変更前のコミット> <変更後のコミット> -- js/app.js > tests/fixtures/approved_changes/pr<番号>_js_app_js.patch
   ```

3. `tests/helpers/approved_changes.js`の`APPROVED_PATCHES`に、承認した順で追加する。
4. `node tests/approved_changes_logic.test.js`で、想定外の変更を今も検出できることを確かめる。

mainに取り込まれた変更は、一覧に残したままでも外しても、判定は変わりません。後の変更が同じ場所を書き換えた場合も、承認した順に並べておけば、取り込みの前後で同じ判定になります。

## 既知のタイムアウトに敏感なテスト

`tools/run-regression.js`の`TIMEOUT_OVERRIDES_SEC`に、実測に基づく個別タイムアウトを設定しています。新しいテストファイルが継続的に90秒を超えるようであれば、同様にこのマップへエントリを追加してください(全体のタイムアウトを一律延長するのではなく、個別のファイルにのみ適用するため)。
