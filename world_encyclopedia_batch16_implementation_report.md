# 世界図鑑 第16弾 実装報告書(国一覧マスターNo.152〜161、10か国)

- ブランチ: `claude/world-encyclopedia-batch16`
- PR: [#179](https://github.com/twataru0129-dot/-/pull/179)
  `https://github.com/twataru0129-dot/-/pull/179`
  (本報告書作成直後に作成。マージ前最終確認ラウンドの追加コミットは
  `world_encyclopedia_batch16_final_review_report.md`を参照)
- フルSHA一覧:
  - 基準main(着手前): `7fef7efb85ae7ce1331eccd633e01ac18ac1c6f5`(PR #178=第15弾のマージコミット)
  - 実装コミット(データ追加): `ef0f591d4b3579e4eb82e92db410fb55c18ba50e`
  - テスト基盤修正コミット(タイムアウト調整のみ): `b26ffbcbbafc3af4f5f9bdf2a1e3bec72d8a88e2`(= 検証・撮影・最新コミット)
- マージ: **未実施。ユーザーの明示的な許可があるまでマージ・本番公開・デプロイは行いません。**

---

## 1. 着手条件・ブランチの確認

- `gh api repos/twataru0129-dot/-/pulls/178` でPR #178が`merged: true`
  (マージコミット`7fef7efb85ae7ce1331eccd633e01ac18ac1c6f5`)であることを確認。
- `git fetch origin main`後、`origin/main`がこのマージコミットであることを確認。
- これを基準に新規worktree/ブランチ`claude/world-encyclopedia-batch16`を作成。
- 着手前に`js/encyclopedia-profiles.js`・`js/encyclopedia-profiles-meta.js`を
  それぞれ151件・ID完全一致でスナップショット保存し、実装後の差分確認に使用。
- 保護対象ファイル(`css/`・`assets/`・`index.html`・共通`js/`のうち
  encyclopedia-profiles{,-meta}.js以外)1,932ファイルのSHA256ハッシュを
  同じく着手前にスナップショット保存。
- 専用テスト(`tests/playwright_encyclopedia_profile_pilot.test.js`)の着手前
  strict検証結果を記録(745件、既存151件分のみ)。

## 2. 国一覧マスターとの照合

添付パッケージ(`world_encyclopedia_batch16_implementation_v5.zip`)同梱の
`batch16_profiles.json`に記載された対象ID(bi, vn, bj, ve, by, bz, pe, be,
pl, ba)を、現行`js/countries.js`(198件)と国名・英名・首都・地域内部値・
地域表示名・国旗パスの全項目でプログラム的に照合しました。

**結果: 10件すべて完全一致、不一致0件。** 国旗SVGファイル
(`assets/flags/{id}.svg`)の存在も全10件確認済みです。いずれのIDも実装前の
`ENCYCLOPEDIA_PROFILES`に未登録であることも確認済みです。

「No.152〜161」は、`js/countries.js`の配列インデックスではなく、本プロジェクト
の慣例である「世界図鑑への登録順の通し番号」(151番目に登録した国=No.151、
続く10か国=No.152〜161)を指しています(第14・15弾までと同じ慣例)。

## 3. 実装内容・変更ファイル

変更ファイルは以下の4件です。

- `js/encyclopedia-profiles.js`: 新規10件を追加(151→161件)。既存151件は
  バイト単位で完全に不変(後述§6で確認)。
- `js/encyclopedia-profiles-meta.js`: 対応する出典管理データを追加。
- `tests/playwright_encyclopedia_profile_pilot.test.js`: 登録件数アサーション
  (151→161)の更新、新規テスト「テスト49」(第16弾10か国の掲載内容確認)・
  「テスト50」(第1〜15弾の回帰確認。第15弾最終レビューのブータン条文
  訂正の維持確認を含む)を追加。
- `tools/run-regression.js`: 上記テストファイルの単体実行時間が89.0秒まで
  伸び、既定の90秒タイムアウトに対する余裕がほぼ無くなったため、
  `playwright_nameframes_core.test.js`と同じ考え方でタイムアウトを150秒に
  拡大(詳細は§9)。本番アプリケーションのコード・CSSへの変更はありません。

対象外の既存機能(共通JS/CSS、国一覧マスター、国旗SVG、トロフィー、
プロフィール、ランキング等)は一切変更していません。

## 4. データ変換方針

`batch16_profiles.json`(表示用候補データ)・`batch16_metadata.json`
(出典管理候補データ)の中間スキーマを、本番スキーマへ機械的に変換する
Nodeスクリプトを作成し、10か国分を一括生成しました。主な変換ルール:

- `population`: 候補データの生人口値を四捨五入し、「約X億Y,ZZZ万人」形式の
  表示文字列を生成(既存の人口表示慣例と同一)。
- `area`: `km2`の生値をそのまま保持(本番の面積表示統一仕様(PR #171)が
  `km2`から都度自動生成するため、手入力の表示文字列は保持しない)。
- `officialLanguages`: 候補データの自由記述文(`languages`)を、既存の
  配列+任意`officialLanguagesNote`形式に手作業で変換(自動分割は表記ゆれで
  誤る可能性があるため)。
- `flagMeaning`: 候補データの色・形状ラベル(`label`)を審査し、既存の
  `FLAG_COLOR_SWATCHES`辞書に単色として存在する色名は`color`キー付きの
  色見本表示に変換(第13〜15弾の先例と同じ方式)。「黄色の星」のような
  色+形状の複合ラベルは、星・三角形などの先例(例: 本番データの
  カーボベルデ「十個の星の色で…」パターン)にならい、`color`キーに色を
  出しつつ`text`冒頭に「(形状)の色。」を補って形状の意味を失わないように
  した。紋章・標語・複数色の文様など単一色に還元できない項目は、
  `color`キーを付けずtext-onlyのまま維持した(詳細は§5)。
- `foodCulture`: 候補データの複数項目配列を単一文字列に連結(各項目が
  既に「。」で終わるため単純連結。既存データの複数品目表記と同じ形式)。
- `heritageSites`/`heritageStatus`: `worldHeritageCount`が0の場合は
  `"none_confirmed"`、1件以上の場合は`"listed"`とし、候補データの
  `worldHeritage`配列(国別登録総数とは別の、画面掲載用の代表件数。
  第13〜15弾と同じく0/1/3件パターン)をそのまま`name`/`description`に
  変換。

## 5. 国旗の色見本(flagMeaning)変換の詳細

全10か国の実SVG(`assets/flags/{id}.svg`)から実際の`fill`/`stroke`値を
抽出し、使用した色ラベルがいずれも色相の面で矛盾しないことを確認しました。

| ID | 候補ラベル→本番形式 | 実SVG色(抜粋) | 判定 |
|---|---|---|---|
| bi | 赤/緑/白→色見本化、「3つの六角星」→text-only | `#cf0921`赤・`#18b637`緑・`#fff`白 | 色相一致 |
| vn | 赤→色見本化、「黄色の五角星」→色見本化(黄色) | `#da251d`赤・`#ff0`黄 | 色相一致 |
| bj | 緑/黄/赤→色見本化 | `#319400`緑・`#ffd600`黄・`#de2110`赤 | 色相一致 |
| ve | 黄/青/赤→色見本化、「8つの白い星」→色見本化(白) | `#fc0`黄・`#00247d`青・`#cf142b`赤・`#fff`白 | 色相一致(青は濃紺寄りだが同系統) |
| by | 赤/緑→色見本化、「白地に赤の文様」→text-only(単一色に還元不可) | `#ce1720`赤・`#007c30`緑・`#fff`白 | 色相一致 |
| bz | 青/赤→色見本化、紋章・葉・標語→text-only | `#003f87`等の青・`#ce1126`赤(紋章は多色) | 色相一致 |
| pe | 赤/白→色見本化、「縦3本の帯」→text-only | `#D91023`赤・`#fff`白 | 色相一致 |
| be | 黒/黄/赤→色見本化 | `#000001`黒・`#ffd90c`黄・`#f31830`赤 | 色相一致 |
| pl | 白/赤→色見本化 | `#fff`白・`#dc143c`赤 | 色相一致 |
| ba | 「黄色の三角形」→色見本化(黄色)、青→色見本化、「白い星」→色見本化(白) | `#FC0`黄・`#009`青・`#FFF`白 | 色相一致 |

根拠のない色の象徴解釈の創作、色相を跨ぐ誤選定、既存の
`FLAG_COLOR_SWATCHES`辞書・共通JS・CSS・国旗SVG本体の変更は一切行って
いません。

## 6. 既存データの保護確認

- 実装後の`ENCYCLOPEDIA_PROFILES`・`ENCYCLOPEDIA_PROFILE_SOURCES`は
  いずれも161件。
- 既存151件分を、着手前のスナップショット(`JSON.stringify`による
  深い比較)と突合した結果、**不一致0件**。
- 保護対象ファイル1,932件のSHA256ハッシュを再計算し、着手前の
  スナップショットと突合した結果、**差分0件**。
- `git diff --stat`で変更ファイルが上記4件のみであることを確認。
  (node_modulesは未追跡のまま、`git add -A`は使用していません。)

## 7. 静的検証(通常・strict)

- 通常モード: `node tools/validate-encyclopedia-profiles.js` →
  「検証成功: 異常は見つかりませんでした」(161件/161件)。
- strictモード: `node tools/validate-encyclopedia-profiles.js --strict` →
  **814件**(着手前745件から**+69件**)。
- strict警告の内訳: 新規10か国のうち、世界遺産0件のブルンジ(bi)は
  `heritageStatus`以外の6フィールド(catchphrase/introduction/basicInfo/
  flagMeaning/trivia/foodCulture)で警告、他9か国は`heritageStatus`を含む
  7フィールド全てで警告(6 + 9×7 = 69件、実測と一致)。
- いずれも候補データ自身の`statusSuggestion: "partial"`をそのまま
  `confirmed_partial`として採用したもので、**警告削減を目的とした
  ステータスの格上げは一切行っていません**(根拠のない確認ステータス
  変更の禁止を遵守)。
- `node -c`による構文検査、`git diff --check`はいずれも異常なし。

## 8. 専用テスト・関連機能テスト

- 専用テスト`tests/playwright_encyclopedia_profile_pilot.test.js`:
  **2140件中2140件成功**(着手前2011件から、テスト49(10か国×12項目=
  120件)・テスト50(新規9件の回帰確認)で+129件)。
- 関連機能テスト(面積表示ロジック・図鑑スモーク・図鑑トロフィーロジック・
  図鑑トロフィーUI)を実行し、いずれも全件成功:
  - `encyclopedia_area_format_logic.test.js`: 54/54
  - `playwright_encyclopedia_smoke.test.js`: 17/17
  - `trophy_encyclopedia_logic.test.js`: 46/46
  - `trophy_encyclopedia4_logic.test.js`: 49/49
  - `playwright_encyclopedia4_trophies_ui.test.js`: 50/50

## 9. テスト基盤の微修正(タイムアウト)

全体回帰テストの初回実行で、`playwright_encyclopedia_profile_pilot.test.js`が
並列負荷下で既定の90秒タイムアウトに抵触しました。単体実行で実測した
ところ89.0秒(第16弾でのテスト49/50追加・161か国化により伸びたもの)で、
既定値に対する余裕がほぼ無くなっていたためです。

`playwright_nameframes_core.test.js`に適用済みの既存パターンにならい、
`tools/run-regression.js`の`TIMEOUT_OVERRIDES_SEC`に本ファイルを追加し、
150秒に拡大しました(本番アプリケーションのコード・CSSへの変更は
ありません)。この修正後、全体回帰テストで本ファイルは93.5秒で成功
しています。第17弾以降も10か国ずつ増える構造上、将来的にはこのファイル
自体のバッチ別分割が望ましいですが、今回は必要最小限の修正として
タイムアウト調整のみ行い、分割自体は次回以降への引き継ぎ事項とします。

## 10. 全体回帰テスト

修正後の全体回帰テスト(`node tools/run-regression.js`、並列度2)の結果:

**115/121 pass、失敗6件(総実行時間1324.1秒)。**

失敗した6件はすべて、第13〜15弾から文書化済みの既知の不具合・フレーク
(計7件)の部分集合であり、**本バッチの変更に起因する新規リグレッション
ではありません**。

| ファイル | 分類 | 備考 |
|---|---|---|
| `playwright_afghanistan_wakhan_gap_fix.test.js` | 既知の不具合 | 本バッチと無関係(アフガニスタン国境判定) |
| `playwright_nameframes_batch6.test.js` | 既知の不具合 | 本バッチと無関係(ネームフレーム) |
| `playwright_profile_basic.test.js` | 既知の不具合 | 本バッチと無関係(プロフィール) |
| `playwright_profile_migration_isolation.test.js` | 既知の不具合 | 本バッチと無関係(プロフィール移行) |
| `playwright_map_uk_constituents.test.js` | 既知のフレーク(並列負荷時のみ) | 単体では過去に成功実績あり |
| `playwright_map_uk_labels_visibility.test.js` | 既知のフレーク(並列負荷時のみ) | 単体では過去に成功実績あり |

既知のフレーク3件のうち`playwright_trophy_notify_pause_resume_final_check.test.js`
は、今回は81.3秒で成功しており、これはフレークの性質上妥当な結果です。

今回の変更対象ファイル(`js/encyclopedia-profiles{,-meta}.js`・専用テスト・
`tools/run-regression.js`)は、上記6ファイルのいずれとも依存関係が
ありません。既知の不具合4件・フレーク3件は、依頼文の指示どおり本PRの
修正対象外としています。

## 11. 独立面積検証(全161件)

`validation/area_decimal.py`(本番コードを一切参照しない独立オラクル。
JSソーステキストの字句解析による直接トークン抽出 + `decimal.Decimal` +
`ROUND_HALF_UP`、精度60桁)を使用しました。

- 原数値の抽出: production `js/encyclopedia-profiles.js`のソーステキストを
  オラクル自身のJSトークナイザで走査し、各国IDの`basicInfo.area.km2`
  フィールドのトークンを1つだけ特定(JavaScriptのNumber型・Pythonの
  float型のいずれも一切経由しません)。
- 実際の表示文字列は、ヘッドレスChromiumで本番の表示関数そのもの
  (`EncyclopediaModule.formatAreaDisplayForTest`/`formatAreaRatioForTest`、
  テスト専用フック)を全161件に対して呼び出して取得しました。
- CSV統合時は、独立オラクルが算出した`exact_ratio`をそのまま文字列として
  再利用し、再計算・丸めは一切行っていません。

**結果: 全161件PASS(0 FAIL)。**

- 全161件中の最大誤差: 約1.873%(`si`、既存データ)
- 新規10か国のみの最大誤差: 約1.290%(`bj`、ベナン)
- 日本(`jp`)自身: `exact_ratio=1`、誤差厳密0%

いずれも2%の合格基準以内です。

## 12. 画面表示検証(644ケース)・スクリーンショット(40枚)

登録済み全161か国 × 4画面幅(320/390/820/1280px、DPR1)=644ケースを、
既存の`openDetail`/`backToList`相当の遷移処理を再利用して機械的に検証
しました。検査項目: 国ID・国名の一致、横方向のはみ出し、テキスト
クリッピング、面積カードの表示・はみ出し・実面積比率の一致、国旗画像の
読み込み、世界遺産セクションの表示状態とはみ出し、コンソール/ページ
エラー。

**結果: 644ケース全件PASS(0 FAIL)。** ページエラー・コンソールエラーは
検証全体を通じて0件でした。

新規10か国 × 4画面幅=40枚のスクリーンショットを`page.screenshot({fullPage:
true})`、`deviceScaleFactor:1`で撮影し、各PNGのIHDR実ピクセル幅が
ビューポート幅と厳密に一致することを確認しました。

## 13. 成果物の検証(ZIP整合性)

`batch16_screenshots_deliverable.zip`(45ファイル: PNG40・CSV3・README・
SHA256SUMS)を同梱の`validation/verify_deliverable.py`で検証:

```
PASS: 45 files / 44 hashes / 40 PNG / 161 areas / 644 displays / commit b26ffbcbbafc3af4f5f9bdf2a1e3bec72d8a88e2
```

展開先での`sha256sum -c SHA256SUMS`でも44件すべて`OK`を独立確認しました。

撮影・検証コミットは最新コミット`b26ffbc`(テスト基盤修正を含む)と完全一致
しています。`ef0f591`(データ追加)から`b26ffbc`への差分は`tools/
run-regression.js`のタイムアウト設定のみで、画面表示・データには一切
影響しないため、同一の撮影データをそのまま採用しています。

## 14. 未確認事項・残課題

- 10か国すべての`officialLanguages`は、候補データ自身が`statusSuggestion:
  "partial"`としている一次法令本文の完全な直接照合を、本ラウンドでは
  行っていません(候補データの調査記録をそのまま`confirmed_partial`として
  採用。使用量最適化方針に基づき、既に候補データ側で行われた調査の
  再実施は見送りました)。
- 新規9か国(世界遺産1件以上)の個別UNESCO物件の英名・分類・登録年も、
  候補データの国別一覧・検索抜粋での照合にとどまり、全文の精読は
  行っていません。
- SIX公式ISO 4217 List One原本への直接アクセスは、本バッチでも未実施です
  (第1〜15弾から継続する既知の制約)。
- 人口の原数値(`rawValue`)は10か国すべてで候補データに記載があり、
  未取得の国はありません(第14・15弾で一部の国に生じていた制約は
  本バッチでは発生していません)。
- 全体回帰テストの既知の不具合4件・フレーク3件(うち本ラウンドで発生した
  6件)は、依頼どおり本PRの対象外です。
- `playwright_encyclopedia_profile_pilot.test.js`自体のバッチ別分割は、
  今回は行わず、タイムアウト調整のみで対応しました。第17弾以降の
  継続的な実行時間増加への対応として、分割を今後の課題とします。

## 15. 完了報告まとめ

- 新規10か国(bi・vn・bj・ve・by・bz・pe・be・pl・ba)を既存151件に追加し、登録数161件とした。
- 既存151件・保護対象1,932ファイルはいずれも無変更。
- 通常静的検証合格、strict警告745→814件(+69件、根拠のある候補データの
  まま、格上げなし)。
- 専用テスト2140/2140、関連機能テスト全件成功。
- 全体回帰テスト115/121(失敗6件はすべて既知の不具合・フレークの
  部分集合で新規リグレッションなし)。
- 独立面積検証161/161 PASS(全体最大誤差1.873%、新規10か国最大誤差
  1.290%、日本0%)。
- 644ケース画面表示検証全件PASS、40枚のスクリーンショット撮影・
  `verify_deliverable.py`によるZIP整合性検証PASS。

ブランチ`claude/world-encyclopedia-batch16`へのコミット・プッシュ、
新規PRの作成まで完了しました。**こちらの明確な許可があるまでマージ・
本番公開・デプロイは行いません。**
