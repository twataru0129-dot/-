# nameframe-textarea-pipeline

ネームフレームの名前表示用安全領域(`textArea`/`textAreaVariants`)をオフラインで生成・検証・可視化するツール。**本番コード(`js/`)はこのディレクトリに一切依存しません**。実行時のピクセル解析は行わず、ここで生成した数値を手動で `js/nameframes.js` の `NAME_FRAME_DEFINITIONS` に転記して使います。

## セットアップ

```
npm install
```

## 新しいフレーム(第5弾以降、No.41〜100)に候補を追加する手順

1. 画像を `assets/nameframes/name_frame_<番号>.webp`(720×216px、透過WebP)として配置し、`js/nameframes.js` の `NAME_FRAME_DEFINITIONS` に既存`textArea`(単一候補)のエントリを追加する(従来通りの手順、本ツールの対象外)。
2. 候補を生成・評価する:
   ```
   node bin/analyze-all.js frame_XXX
   ```
   - `assets/nameframes/name_frame_XXX.webp` のアルファチャンネルを解析し、安全領域候補を列挙します(`lib/pixelSearch.js`)。
   - 各候補を、本番の `js/nameframes.js` をヘッドレスChromiumにそのまま読み込んで(`lib/fontEval.js`)、実際の `fitSingleLineFontPx` で評価します(文字幅測定・計算式とも本番と完全に同一。別実装への移植は行っていません)。
   - 5文字名(「さくら花子」)・12文字名(「あいうえおかきくけこさし」)それぞれについて、既存より実際に大きいフォントサイズになる候補が見つかった場合のみ `out/analysis.json` に記録し、`out/overlay_<番号>.png` を生成します。
3. `out/overlay_<番号>.png` を目視確認する(赤=既存、緑=short候補、青=long候補の破線矩形)。装飾と重なっていないことを確認する。
4. `out/analysis.json` の該当エントリから `bestShort`/`bestLong` の値(`shortGain`/`longGain`が0より大きく、かつ `shortSafe`/`longSafe` が `true` のもののみ)を、`js/nameframes.js` の該当フレーム定義に `textAreaVariants: { short: {...}, long: {...} }` として手動で追記する。`apply_variants.js` は、`out/variants_decision.json`(`{short, long}`が揃った形式)からこの転記を自動化するための補助スクリプト(使い方は同ファイル冒頭のコメントを参照)。
5. (2026-12テスト基盤改善) 新バッチ用の専用テストは、既存ファイルに追記するのではなく `tests/playwright_nameframes_batchN.test.js`(Nはバッチ番号)として**新規ファイル**で作成する。共通処理は `tests/helpers/nameframes_test_helpers.js` を require して使う。詳細な手順・雛形は `tests/README.md` を参照。作成後、`node tools/run-regression.js` で全体回帰テストを実行する。

**production-code-separated の確認**: `js/nameframes.js` の `getEffectiveTextArea`/`getEffectiveBoxFit` は、フレームごとの `textAreaVariants` の有無を動的に見るだけの汎用ロジックのため、新しいフレームを追加しても**この2関数・4つの消費箇所(myprofile.js/findcountry.js/profileshare.js/gameshare.js)側のコードは一切変更不要**です。100フレーム規模相当の疑似データを一時的に追加してこれを実験的に確認済みです(確認後に削除済み、コミットには含まれていません)。

## 8件の「シミュレーション再現不能」フレームを再調査する場合

```
node bin/sweep-anomaly.js       # alpha/margin/floor/基準行オフセットの粗いスイープ(700通り/フレーム)
node bin/sweep-anomaly-fine.js  # 横方向が一致した候補について、縦方向のみ精密スイープ
```

結果は `out/anomaly_sweep.json` に出力されます。出荷時の値を再現できたフレームがあれば、そのパラメータを本README・報告書に追記してください。

## 実機ボックスサイズの再確認

```
node calibrate_reference_box.js
```

390px等のビューポート幅における、マイプロフィール画面の実際のネームフレーム表示ボックス(`#myprofile-name-frame`)のサイズを、数値を仮定せずヘッドレスChromiumで直接計測します。

## デバイス幅×文字種×画面の検証マトリクス

```
node verification_matrix.js
```

360/390/iPad(820)/PC(1280)幅 × 文字種5パターン × 画面4種で、計算値と実レンダリング値を分けて記録します(`out/verification_matrix.json`)。

## ディレクトリ構成

- `lib/pixelSearch.js`: アルファチャンネル解析による安全領域候補の探索(パラメータ化済み)
- `lib/fontEval.js`: 本番の`js/nameframes.js`をヘッドレスChromiumで直接評価する(計算式の二重実装を避けるため)
- `lib/overlay.js`: 安全領域比較オーバーレイ画像の生成
- `bin/analyze-all.js`: 全フレーム(または指定フレーム)の候補生成・評価・オーバーレイ出力の一括実行
- `bin/sweep-anomaly.js` / `bin/sweep-anomaly-fine.js`: 出荷済み値の再現性調査(パラメータスイープ)
- `analyze-batch6.js`: 第6弾10種類の候補比較(左右対称・左右独立×複数の基準行、1/5/8/12文字の実フォントサイズ、ランキング幅での12文字の収まり)。リポジトリルートから `node tools/nameframe-textarea-pipeline/analyze-batch6.js` で実行し、`out/analysis_batch6.json`・`out/overlay_batch6_<番号>.png` を出力
- `apply_variants.js`: `out/variants_decision.json`の内容を`js/nameframes.js`に機械的に反映する補助スクリプト
- `calibrate_reference_box.js` / `verification_matrix.js`: 実機相当の計測・検証ツール

## 第10弾 PR #158 修正ラウンド(2026-12)専用スクリプト

- `scan-batch10-defects.js`: 第10弾10種類全件について、中央プレートのalpha/RGB統計・外周残留ピクセル(連結成分ラベリング)を機械的に点検する(読み取り専用)。
- `fix-batch10-transparency.js`: No.412/414/415/420の中央の不透明な名札プレートを透過処理する(`--write`で実際に書き込み、省略時はドライラン)。`tools/trophy-image-pipeline/lib/foreground-mask.js`の彩度考慮明度判定(`lightMetric: "min-chroma"`)を再利用し、画像中央からの4近傍フラッドフィルで透過対象を特定する。単純な白色一括削除ではない。
- `fix-batch10-residual-pixels.js`: No.414/415/420の残留ピクセル(本体と非連結な小さい連結成分)を除去する(`--write`で実際に書き込み)。
- `reoptimize-batch10-fontsize.js`: 第10弾(No.423/424を除く)のtextArea/textAreaVariantsを、画像全域のアンカー行スイープで再探索し、現状のフォントサイズと比較するツール(読み取り専用。結果は手動で`js/nameframes.js`へ転記する)。
- `measure-batch10-current.js`: 本番の`NameFrameModule.getEffectiveTextArea`で、第10弾10種類の1/5/8/12文字名の実際のフォントサイズを測定する(読み取り専用)。
