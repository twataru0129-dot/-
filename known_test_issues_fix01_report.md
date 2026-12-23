# 既知のテスト課題5件の修正 実装報告書

## 1. 概要

Codexによる独立調査(基準コミット `32acd693f3d118a57299a097ad537a19dc170749`、PR #199マージ済みの最新`origin/main`)で特定された、既知のテスト基盤の課題5件を修正した。

対象5ファイル:

- `tests/playwright_afghanistan_wakhan_gap_fix.test.js`(地図タップ判定)
- `tests/playwright_nameframes_asym9.test.js`(フォントサイズ期待値)
- `tests/playwright_nameframes_b9.test.js`(フォントサイズ期待値)
- `tests/playwright_profile_basic.test.js`(画面遷移セレクター)
- `tests/playwright_profile_migration_isolation.test.js`(画面遷移セレクター)

**本番コードへの変更は一切ない。** 変更ファイルはテストファイル5件と、ネームフレーム専用テストの共通ヘルパーモジュール `tests/helpers/nameframes_test_helpers.js`(独立フォントサイズ算出ヘルパーの追加)のみ。

## 2. 修正1: 地図テスト(アフガニスタン・ワハーン回廊)

### 問題
`tests/playwright_afghanistan_wakhan_gap_fix.test.js` のテスト3は、固定の画面座標 `(690, 410)` を直接タップしていた。この座標は実際にはタジキスタン領内を指しており、タップでカードが開かなかった場合に無条件でPASS扱いにするフォールバックで誤魔化されていた。

### 修正内容
- `page.addInitScript()` で `window.Globe` の代入をフックし、本番の `js/map.js` が実際に構築したglobe.glインスタンスを `window.__testGlobeInstance` としてテスト側から取得できるようにした(本番コードの変更は一切ない。`globeInstance`はMapModule内部のクロージャ変数であり外部から参照できないため、唯一の非侵襲的な取得方法)。
- 北緯36.81度・東経72.2度を基準に、この実インスタンスの `getScreenCoords()` を呼び出し、現在のカメラ状態での実画面座標を算出してからタップするよう変更した。
- GeoJSONに対する独立したレイキャスティング判定(`pointInRing`、本番の当たり判定コードとは別実装)で、対象の緯度経度が実際にアフガニスタンの境界内にあり、パキスタン・タジキスタン(旧座標が誤って指していた国)の境界内には無いことを幾何学的に確認した。
- 無条件PASSのフォールバックを廃止し、タップ結果が一致しない場合は明確な失敗として扱うようにした。
- 従来の境界線・中点・面積検証(テスト1)は無変更のまま維持。描画上の海色の隙間については、自動判定(コンソール/ページエラーの不在)と、人間の目視確認専用のスクリーンショット(`[目視確認用・自動判定なし]`とログに明記)を明確に区別した。

### 検証結果
`node tests/playwright_afghanistan_wakhan_gap_fix.test.js` → **14/14件成功**(実際に算出された座標は x=681.1, y=445.1 で、旧固定座標 690,410 に近いが幾何学的に正しい値)。

## 3. 修正2: ネームフレームテスト(frame_218・frame_214のフォントサイズ)

### 問題
- `playwright_nameframes_asym9.test.js` のテスト52: `frame_218` の12文字時のフォントサイズ期待値が固定で `11px` とハードコードされていた。
- `playwright_nameframes_b9.test.js` のテスト57: `frame_214` の8文字時の「改修前(ラウンド開始前)の実測フォントサイズ」も同様に固定で `11px` とハードコードされていた(`B9_OLD_FONT`テーブル)。

いずれもテキスト描画の実行環境(フォントレンダリング)に依存する実測値であり、環境によっては12pxが正しい場合がある。固定値への単純な書き換えや、11〜12pxの無条件許容は、ご指示により禁止されている。

### 修正内容
`tests/helpers/nameframes_test_helpers.js` に `computeIndependentMaxFontPx(page, frameId, name, boxWidthPx, boxHeightPx, opts, variantKeys)` を新設した。これは、本番の `measureTextWidthPx`/`fitSingleLineFontPxForArea` を呼び出すのではなく、テスト側で別途canvasを生成し `ctx.measureText()` を直接呼ぶ独立したCanvas計測である。アルゴリズム自体(横幅制約・縦幅制約の両方を満たす最大フォントサイズを線形探索で求める)は `js/nameframes.js` のコメントに明記された仕様どおりであり、固定の正式textArea・textAreaVariants(候補領域)は `NameFrameModule.getDefinition`/`getTextArea`/`isValidTextAreaCandidate`(計測を伴わない純粋なデータアクセサ)から取得する。

- **asym9テスト52**: `ASYM9_EXPECTED_FONT` のハードコードされたフォントサイズ表を廃止し、9フレーム×5文字/12文字すべてについて、独立計測で算出した値と本番の `getEffectiveTextArea` の実測値を突き合わせるよう変更した。
- **b9テスト57**: `B9_OLD_FONT` のハードコードされた「改修前」フォントサイズ表を廃止し、`variantKeys` 引数を使って「本ラウンドで新規追加されたshort候補を除いた候補集合」(改善対象4種は`["long"]`のみ、現状維持5種は現状のまま`["short","long"]`)を指定することで、改修前相当の挙動をその場で再計算するよう変更した。

### 検証結果
- `node tests/playwright_nameframes_asym9.test.js` → **10/10件成功**(frame_218の12文字は本環境で11pxと算出され、本番の実測値と一致)
- `node tests/playwright_nameframes_b9.test.js` → **5/5件成功**(frame_214の8文字は本環境で11pxと算出され、改修前・改修後とも一致。副次効果として、本来の目的(本番の計測自体が独立計測と一致するか)の検証力も強化された)

## 4. 修正3: プロフィール画面遷移テスト(マイプロフィール画面導入後の導線変更)

### 問題
マイプロフィール画面(PR #186)導入以降、ホームの `#btn-profile-open` クリック時の遷移先が `#screen-profile-select` から `#screen-profile-myprofile` に変更された(`js/profile.js` `initHomeProfileButton()`)。`tests/playwright_profile_basic.test.js` と `tests/playwright_profile_migration_isolation.test.js` は、この変更前の古い前提(直接 `#screen-profile-select` へ遷移する)のままだったため、`#screen-profile-select.active` を待つ箇所でタイムアウトしていた。

さらに調査の過程で、戻るボタンの `data-back` 属性が、画面をどこから開いたかに応じて実行時に動的に書き換わる仕組み(`openSelectScreen`/`openManageScreen` の `backBtn.dataset.back = ...`)になっていることが判明し、`[data-back='screen-top']` のような属性セレクターが(マイプロフィール画面にも同じ属性を持つ要素が追加されたため)複数要素にマッチして曖昧になっていた箇所も発見した。

### 修正内容
両ファイルに共通の `openProfileSelectScreen(page)` ヘルパーを追加し、`#btn-profile-open` → `#screen-profile-myprofile.active` 確認 → `#btn-myprofile-switch` クリック → `#screen-profile-select.active` 確認、という現行の正しい導線に統一した。既存の `#btn-profile-open`+`#screen-profile-select.active` の全箇所(profile_basicで7箇所、profile_migration_isolationで5箇所)をこのヘルパー呼び出しに置き換えた。

`playwright_profile_basic.test.js` の「データリセット文言」セクションでは、戻る操作を現在のアクティブ画面に限定したセレクター(`#screen-profile-manage [data-back=...]` 等)に修正したうえで、動的に書き換わる`data-back`の実態を調査し、管理画面→選択画面→マイプロフィール→ホームという4段階の正しい戻り順序(選択画面はマイプロフィール経由で開いているため、その戻るボタンは`screen-top`ではなく`screen-profile-myprofile`を指す)に修正した。作成画面からのキャンセルは引き続き `#profile-create-back` を使用しており、変更はしていない。

既存のアサーション(移行・分離・削除・共有データ保護の検証内容)は一切削除・簡略化していない。

### 検証結果
- `node tests/playwright_profile_basic.test.js` → **36/36件成功**
- `node tests/playwright_profile_migration_isolation.test.js` → **26/26件成功**
- いずれもコンソール/ページエラー0件

## 5. 保護事項の確認

- `git diff --stat`: 変更ファイルは上記6ファイルのみ(テストファイル5件+共通ヘルパー1件)。本番JS・CSS・HTML・図鑑データ・メタデータ・SVG・国一覧マスターへの変更は0件。
- `node tools/validate-encyclopedia-profiles.js`: エラー0件。
- `node tools/validate-encyclopedia-profiles.js --strict`: 警告**1,141件**(修正前と完全一致、変更なし)。
- 既知の不具合5件(本ラウンドの修正対象外)には着手していない。
- 国旗・首都・地図クイズ、トロフィー、プロフィール、ランキング、セーブデータは無変更。

## 6. 関連テストの確認(最小限)

使用量節約のため、今回は全133ファイルの全面回帰テストを実施せず、変更に直接関係するテストのみ実行した。

- `playwright_myprofile_screen.test.js`: 44/44
- `playwright_profile_share.test.js`: 38/38
- `playwright_trophy_scroll_pencil_cleanup.test.js`: 33/33
- `playwright_nameframe_profile_edit_scroll.test.js`: 30/30
- `playwright_favorite_trophy_select.test.js`: 35/35
- `playwright_title_select.test.js`: 67/67

全体回帰テスト・864ケースの総合DOM検証は、今回のご指示どおり実施していない(次の独立最終確認に委ねる)。

## 7. 未確認事項・残存課題

- 今回修正した2つのフォントサイズテスト(frame_218・frame_214)で、独立計測の結果は本環境において旧期待値(11px)とたまたま一致した。別の実行環境では異なる値になり得るが、ハードコードを排除したことで、その場合も正しく追従する設計になっている。
- 既知の不具合5件は未着手のまま(今回のスコープ外)。

## 8. 最新コミット・ブランチ

- ブランチ: `claude/encyclopedia-test-infra-fix5`
- 基準コミット: `32acd693f3d118a57299a097ad537a19dc170749`(origin/main、PR #199マージ済み)
