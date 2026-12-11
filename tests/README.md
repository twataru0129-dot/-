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

初回は事前に依存関係(`sharp`)をインストールしてください。

```
npm install
```

(本体アプリはビルド不要の静的HTML/CSS/JSです。ルートの`package.json`はテスト・ツールが使う`sharp`のためだけに存在し、本体アプリの依存ではありません。)

## 単体テストファイルの実行

各テストファイルは単独の`node`プロセスとして自己完結的に実行できます。

```
node tests/playwright_nameframes_smoke.test.js
```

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

## 既知のタイムアウトに敏感なテスト

`tools/run-regression.js`の`TIMEOUT_OVERRIDES_SEC`に、実測に基づく個別タイムアウトを設定しています。新しいテストファイルが継続的に90秒を超えるようであれば、同様にこのマップへエントリを追加してください(全体のタイムアウトを一律延長するのではなく、個別のファイルにのみ適用するため)。
