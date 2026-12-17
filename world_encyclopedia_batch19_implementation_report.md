# 世界図鑑モード強化 第19弾（国一覧マスターNo.182〜191）実装報告書

## 0. 対象

第19弾として以下10か国を世界図鑑（ENCYCLOPEDIA_PROFILES / ENCYCLOPEDIA_PROFILE_SOURCES）に追加し、
あわせて日本（jp）の面積カードから「日本の約1倍」という自己比較表示だけを取り除いた。

| No. | ID | 国名 | 首都 | 地域 |
|---|---|---|---|---|
| 182 | md | モルドバ | キシナウ | ヨーロッパ |
| 183 | ma | モロッコ | ラバト | アフリカ |
| 184 | mn | モンゴル | ウランバートル | アジア |
| 185 | me | モンテネグロ | ポドゴリツァ | ヨーロッパ |
| 186 | jo | ヨルダン | アンマン | アジア |
| 187 | la | ラオス | ビエンチャン | アジア |
| 188 | lv | ラトビア | リガ | ヨーロッパ |
| 189 | lt | リトアニア | ビリニュス | ヨーロッパ |
| 190 | ly | リビア | トリポリ | アフリカ |
| 191 | li | リヒテンシュタイン | ファドゥーツ | ヨーロッパ |

登録件数は181件→191件（国一覧マスター総数198件）。

使用した候補データ: `world_encyclopedia_batch19_implementation_v5.zip` 同梱の
`world_encyclopedia_batch19_final_v4.json`（v4確定データ）+ `CLAUDE_CODE_PROMPT.txt`（v5実装指示）+
`CARRYOVER_BATCH18_TO_19.md`（第18→19弾引き継ぎ）。

## 1. 実装前の確認

* PR #181（第18弾最終レビュー）のマージを`gh api`で確認: マージコミット
  `b0a11aa0ecce91ff6178e38099262f511af8ab35`。
* `origin/main`を取得し、マージコミットがその祖先であることを`git merge-base --is-ancestor`で確認。
* 新規worktree・ブランチ`claude/world-encyclopedia-batch19`を`origin/main`（`b0a11aa`）から作成。
* 実装前ベースライン取得:
  * 既存181件の`ENCYCLOPEDIA_PROFILES`/`ENCYCLOPEDIA_PROFILE_SOURCES`の内容を保存。
  * strict警告ベースライン: **954件**（第18弾最終レビュー基準と完全一致、ドリフトなし）。
  * 保護対象ファイルSHA256ベースライン: **1,932件**（同上、完全一致）。
* `master_scope_182_191.json`の10件を`js/countries.js`（198件）および現行の
  `ENCYCLOPEDIA_PROFILES`と機械照合し、国名・英語名・首都・地域・国旗パスの不一致**0件**、
  10件すべての国旗SVGの存在、未登録であることを確認。

## 2. 日本（jp）の面積比較表示の特例実装

### 2.1 変更前後の表示

* 変更前: 「約37.8万km²（日本の約1倍）」
* 変更後: 「約37.8万km²」（比較文言・括弧・sub要素自体が一切生成されない）

### 2.2 実装箇所・方法

`js/encyclopedia.js`の`renderBasicInfo(profile, countryId)`関数（面積カードを組み立てる箇所）に、
`countryId === "jp"`のみに限定した分岐を追加した。

```js
const ratioText = (countryId === "jp") ? "" : formatAreaRatio(bi.area.km2);
```

* `formatAreaRatio`自体・`JAPAN_AREA_KM2`・丸め処理・`formatAreaDisplay`は一切変更していない。
* `ratioText`が空文字列のとき、`sub`/`subHtml`も空文字列になり、呼び出し側の
  `if (item.sub) { ... }`でsub要素のDOM生成自体がスキップされる（CSSで隠しているのではなく、
  DOMに要素が存在しない）。
* 値が同じかどうか（面積比が1に近いかどうか）では判定していない。日本と全く同じ面積値
  （377973.68km²）を持つ別の国（id!=="jp"）でも比較表示が維持されることを、テスト57で
  モンキーパッチにより直接証明した（後述）。
* `renderBasicInfo`の呼び出し側（`renderDetail(id)`）で`id`を新たに渡すよう変更した
  （`renderBasicInfo(profile, id);`）。これ以外の呼び出し元・シグネチャ・他の4セクション
  （renderFlagMeaning/renderTrivia/renderFoodCulture/renderHeritage）は変更していない。

### 2.3 保護ファイルへの影響

`js/encyclopedia.js`は本来「共通JS変更禁止」の対象だが、`CLAUDE_CODE_PROMPT.txt`が明示的に
この1点（日本の面積比較表示抑制）だけを例外として認めている。保護対象1,932ファイルの
SHA256差分を確認した結果、**`js/encyclopedia.js`の1ファイルのみが変更**されており、他の
1,931ファイル（CSS・assets・国旗SVG・トロフィー定義・index.html等）は完全に無変更だった。

## 3. 新規10か国のデータ変換

候補JSON（`world_encyclopedia_batch19_final_v4.json`）は`profiles`キーではなく`countries`キーを
使うスキーマで、全体件数は `flagMeaning 41 / trivia 23 / foodCulture 19 / heritageSites 25
（国別登録数合計46、越境重複含む）` と、国ごとに1件〜9件まで項目数が不均一だった
（実データで再確認済み: flagMeaning内訳 md4/ma2/mn9/me3/jo5/la3/lv3/lt4/ly5/li3=41、
trivia内訳 3+2+2+3+2+2+2+3+2+2=23、foodCulture内訳 2+2+2+2+2+2+2+2+2+1=19、
heritageSites内訳 md1・li0・他8国各3件=25、heritageTotal合計 1+9+7+4+8+4+3+5+5+0=46）。

### 3.1 国旗の意味（flagMeaning）の色見本化

各国の国旗SVGの実際のfill/stroke値を直接確認し、既存`FLAG_COLOR_SWATCHES`辞書の値との
ユークリッドRGB距離を計算したうえで、先例（第13弾ノルウェー・ハイチの距離44.9〜55.5の
範囲）に収まるものだけを色見本化し、それ以外は通常の文章表示のまま残した。

| 国 | 色名 | 実測値 | 辞書値 | 距離 | 採否 |
|---|---|---|---|---|---|
| ma | 赤 | #c1272d | #dc2626 | 27.9 | 採用 |
| mn | 赤 | #da2032 | #dc2626 | 13.6 | 採用 |
| mn | 青 | #0066b3 | #1d4ed8 | 52.8 | 採用（先例の範囲内） |
| jo | 黒 | #000001 | #111827 | 48.1 | 採用 |
| jo | 白 | #ffffff | #ffffff | 0 | 採用 |
| jo | 緑 | #009900 | #16a34a | 77.8 | 見送り（範囲外） |
| jo | 赤 | red(#ff0000) | #dc2626 | 64.1 | 見送り（範囲外） |
| la | 赤 | #ce1126 | #dc2626 | 25.2 | 採用 |
| lv | えんじ色 | #981e32 | #8d1b3d | 15.8 | 採用（第4弾カタール色見本を再利用） |
| lv | 白 | #ffffff | #ffffff | 0 | 採用 |
| lt | 黄 | #fdb913 | #facc15 | 19.3 | 採用 |
| lt | 緑 | #006a44 | #16a34a | 61.4 | 見送り（範囲外） |
| lt | 赤 | #c1272d | #dc2626 | 27.9 | 採用 |
| ly | 赤 | #e70013 | #dc2626 | 43.9 | 採用 |
| ly | 黒 | #000001 | #111827 | 48.1 | 採用 |
| ly | 緑 | #239e46 | #16a34a | 14.5 | 採用 |
| li | 青 | #002b7f | #1d4ed8 | 99.9 | 見送り（範囲外） |
| li | 赤 | #ce1126 | #dc2626 | 25.2 | 採用 |

`md`（青・黄・赤の複合ラベル）・`me`（赤と金色の複合ラベル）は候補データ自体が単色ラベルを
持たないため、色見本化の対象外（通常の文章表示のまま）。

既存のFLAG_COLOR_SWATCHES辞書・共通JS/CSS・国旗SVGは一切変更していない（既存の「えんじ色」
エントリを選び直しただけ）。

### 3.2 人口表示文字列の生成

候補データの人口原数値を10,000で割り、四捨五入して「約X万人」（既存の桁区切り表記規則）に
変換した（例: モルドバ2,365,600人→約237万人、モロッコ38,430,770人→約3,843万人）。

### 3.3 面積表示

面積原数値（areaKm2）のみを`basicInfo.area.km2`に格納し、表示文字列・日本との比較は
PR #171の正式仕様（`formatAreaDisplay`/`formatAreaRatio`）で都度自動生成する（既存81か国以降と
同じ方式。手入力の面積表示文字列は一切保持しない）。

### 3.4 言語・世界遺産の扱い

* 公用語の法的区分（公用語/国語/地域言語等）は候補データの`officialLanguagesNote`をほぼ
  そのまま採用した（例: モロッコの2011年憲法第5条によるアラビア語・アマジク語の公用語規定、
  モンテネグロ憲法第13条によるセルビア語等の公的使用言語の区別、リビアの2011年暫定憲法
  第1・3条によるアラビア語公用語＋アマジク語等の国語区分）。
* 世界遺産は候補データの`heritageSites`配列（各国最大3件の代表例）をそのまま採用した。
  リヒテンシュタインはUNESCO世界遺産条約締約国一覧に掲載がないことを確認し、
  `heritageStatus: "none_confirmed"`とした。
* モンゴルの2026年新規登録（匈奴の貴族の墓地遺跡群）、ヨルダンの2026年新規登録
  （アカバ海洋保護区）、ラオスの2025年越境拡張（フォンニャ=ケバン国立公園とヒンナムノー
  国立公園、ベトナムとの共有）は候補データの記載どおりに反映した。

## 4. 変更ファイル一覧

* `js/encyclopedia-profiles.js`（10か国分のプロフィールデータを追加）
* `js/encyclopedia-profiles-meta.js`（10か国分の出典管理データを追加）
* `js/encyclopedia.js`（日本の面積比較表示を抑制する`id==="jp"`分岐のみ追加。前述のとおり
  保護対象ファイルの中で唯一の変更）
* `tests/playwright_encyclopedia_profile_pilot.test.js`（登録件数181→191の更新、
  テスト55〜57の新規追加）

## 5. 検証結果

### 5.1 静的検証

* `node tools/validate-encyclopedia-profiles.js`（通常）: 異常なし。
* `node tools/validate-encyclopedia-profiles.js --strict`: **1024件**
  （基準954件 + 新規10か国×7件 = 1024件。`CLAUDE_CODE_PROMPT.txt`の想定値と完全一致。
  国別内訳はいずれも7件ずつで、格上げ等の操作は一切行っていない）。
* `node -c`で変更4ファイルすべての構文エラーなし。`git diff --check`も異常なし。

### 5.2 既存データの保護確認

* 既存181件の`ENCYCLOPEDIA_PROFILES`/`ENCYCLOPEDIA_PROFILE_SOURCES`を実装前ベースラインと
  deep-equal比較し、**0件の不一致**。
* 保護対象ファイル（css/・assets/・js/直下の国一覧マスター等・index.html、計1,932件）の
  SHA256を実装前後で比較し、**`js/encyclopedia.js`の1件のみ**が差分（前述の意図した変更）。

### 5.3 独立面積検証オラクル（Decimal・191件）

`validation/area_decimal.py`（第16弾以降継続使用。計算ロジック・引数・既定値は無変更）を
191件で実行した。入力の`actual_area`/`ratio_display`は、DOMスクレイピングではなく
`EncyclopediaModule.formatAreaDisplayForTest`/`formatAreaRatioForTest`（本番の計算関数その
もの）を直接呼び出して生成した。これは日本についても、DOM上の表示有無とは別に「計算
レベルの比率が正しく1倍・誤差0%のままであること」を検証するため（本仕様の要求どおり、
計算ロジックとUI非表示を分離して検証する）。

* 191件すべて`PASS`。
* 日本（jp）の行: `exact_ratio=1`、`relative_error_percent=0.00`、`expected_ratio=約1倍`、
  `actual_ratio=約1倍`（計算レベルでは従来どおり「日本の面積は日本の基準の1倍」という
  正しい計算結果を維持している）。
* 新規10か国の最大相対誤差: 1.57%（リヒテンシュタイン、2%以内）。

### 5.4 191件×UI可視性列（area_validation.csv）

`CLAUDE_CODE_PROMPT.txt`の指示どおり、既存の計算レベルの列（`exact_ratio`/`actual_ratio`/
`relative_error_percent`/`verdict`）とは別に、UIの可視性を表す新しい3列
（`actual_ui_ratio`/`expected_ui_ratio`/`ui_ratio_visibility`）を追加した。

* 日本（jp）: `actual_ui_ratio=""`、`expected_ui_ratio=""`、`ui_ratio_visibility=hidden`。
* 他の190か国: `actual_ui_ratio`/`expected_ui_ratio`はともに「（日本の{計算上のratio}）」の
  形式の実文字列、`ui_ratio_visibility=visible`。

この2グループの区別により、「面積比の計算そのものは日本を含め全191件で正しく、UI表示だけが
日本だけ意図的に省かれている」ことをCSV上で機械的に確認できる。

### 5.5 191×4幅=764ケースの表示検証（display_validation.csv）

Playwrightで実際のDOM（`#ency-detail-basicinfo-grid`内の面積カードの`.ency-detail-
basicinfo-item-value`/`.ency-detail-basicinfo-item-sub`要素）を直接取得し、764ケース
（191か国×320/390/820/1280px）すべてを検証した。

* 764件すべて`PASS`（期待値との不一致0件）。
* 日本（jp）の4行: `actual_ratio=""`（sub要素自体がDOMに存在しない: `hasSubEl: false`）、
  `ui_ratio_visibility=hidden`、全4画面幅で一貫。
* 他の190か国×4幅=760行: すべて`ui_ratio_visibility=visible`、実際のDOM文字列と期待値が
  完全一致。

### 5.6 専用テスト（playwright_encyclopedia_profile_pilot.test.js）

* テスト55: 新規10か国の国名・首都・地域・キャッチコピー・基本情報4項目・公用語・通貨・
  国旗の意味・豆知識件数・食文化・世界遺産件数が実装データと一致することを確認。
  あわせて、各国の面積カードに「日本との比較表示が引き続き維持される」ことも確認（日本
  以外は特例対象外であることの裏付け）。
* テスト56: 第19弾追加後も、アイスランド（世界遺産3件）・スイス（正方形国旗）・
  マレーシア（世界遺産3件）・南アフリカ（世界遺産3件）の既存表示が回帰していないことを確認。
* テスト57: 日本の特例そのものを検証。
  * 面積の値（約37.8万km²）は引き続き表示される。
  * 「日本の」という文言・括弧付き比較表示が一切含まれない。
  * 面積カードの`sub`要素自体がDOMに生成されない（CSSで隠しているだけではない）。
  * 他国（フランス）→日本、日本→他国の遷移順を変えても、比較表示の残留・消失が発生しない。
  * `formatAreaRatioForTest(377973.68)`自体は依然として「約1倍」を返す
    （値そのものでは判定していないことの確認）。
  * モンキーパッチでアイスランドの面積値を日本と全く同じ377973.68km²に差し替えても、
    `id!=="jp"`であるため比較表示（約1倍）が維持されることを直接証明した
    （IDベースの判定であることの決定的な証拠）。
* 実行結果: **全2537件 PASS、0件 FAIL**（テスト0〜57の全チェック項目を含む合計）。

### 5.7 関連テスト

* `tests/encyclopedia_area_format_logic.test.js`: 54件 PASS（面積表示統一仕様の境界値・
  異常値テスト。本バッチでの変更の影響なし）。
* `tests/trophy_encyclopedia_logic.test.js`: 46件 PASS。
* `tests/trophy_encyclopedia4_logic.test.js`: 49件 PASS。

### 5.8 全体回帰テスト

`node tools/run-regression.js`（既定の並列度2）で全121件のテストファイルを実行した
（総実行時間1130.7秒）。

* **合計121件 / 成功116件 / 失敗5件**。
* 失敗した5件は、第18弾最終レビューで確立した既知の不具合5件と**完全に一致**（新規の
  リグレッションは0件）。
  * `playwright_afghanistan_wakhan_gap_fix.test.js`
  * `playwright_hidden61_integration.test.js`
  * `playwright_nameframes_batch6.test.js`
  * `playwright_profile_basic.test.js`
  * `playwright_profile_migration_isolation.test.js`
* 既知のフレーク3件（`playwright_map_uk_constituents.test.js`、
  `playwright_map_uk_labels_visibility.test.js`、
  `playwright_trophy_notify_pause_resume_final_check.test.js`）は、今回の実行では
  いずれも成功した（フレークの性質上、実行のたびに結果が変わりうる）。

## 6. 既知の不具合・フレーク（第18弾から引き継いだ基準）

以下5件の既知の不具合、3件の既知のフレークは、第18弾最終レビューで確認済みの
基準として引き継いだ（本バッチの変更とは無関係）。

* 既知の不具合: `playwright_afghanistan_wakhan_gap_fix.test.js`、
  `playwright_hidden61_integration.test.js`、`playwright_nameframes_batch6.test.js`、
  `playwright_profile_basic.test.js`、`playwright_profile_migration_isolation.test.js`
* 既知のフレーク: `playwright_map_uk_constituents.test.js`、
  `playwright_map_uk_labels_visibility.test.js`、
  `playwright_trophy_notify_pause_resume_final_check.test.js`

## 7. 未確認事項・残課題

* SIX List One（ISO 4217管理機関の公式原表）のXML/XLSは今回も直接取得できず、EU TED公式
  コード一覧による間接照合にとどまる（第13弾以降の継続課題）。
* 各国の公用語の法的区分・憲法条文は、候補データの検索結果確認レベルの出典が一部に残る
  （`officialLanguagesNote`の基礎情報は反映済みだが、一次資料の原文全文までは今回の範囲では
  再確認していない）。
* `CARRYOVER_BATCH18_TO_19.md`で新たに挙げられたモロッコの人口・面積の集計範囲の一致未検証
  （世界銀行2025年推計の人口と、外務省掲載の西サハラを除く面積の集計範囲が同一かどうか）は、
  全198か国完了後の総合品質点検へ引き継ぐ。
* 国旗の色見本について、本バッチで「先例の範囲を超える」として見送った項目（jo緑・jo赤・
  lt緑・li青）は、将来的にFLAG_COLOR_SWATCHES辞書へ新しい色名を追加する判断が必要になった
  場合の検討候補として記録する（今回は共通辞書・共通JS/CSSを変更しないという制約の範囲内で、
  見送りという安全側の判断をした）。

## 8. PR・コミット情報

* ブランチ: `claude/world-encyclopedia-batch19`
* PR: （本報告書とあわせて新規作成。URL・最新コミットSHAはPR作成後に追記）

マージは行っていない。ユーザーの明確な許可があるまでマージ・公開は行わない。
