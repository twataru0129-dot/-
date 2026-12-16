# 世界図鑑モード強化 第12弾 実装報告書

## 1. 概要

世界図鑑モードに、以下の新規10か国・地域を追加した(第1〜11弾の111か国 → 121か国)。

| トロフィー順 | 国ID | 国名 |
|---|---|---|
| 112 | do | ドミニカ共和国 |
| 113 | dm | ドミニカ国 |
| 114 | tt | トリニダード・トバゴ |
| 115 | tm | トルクメニスタン |
| 116 | tr | トルコ |
| 117 | to | トンガ |
| 118 | ng | ナイジェリア |
| 119 | nr | ナウル |
| 120 | na | ナミビア |
| 121 | ni | ニカラグア |

- ブランチ: `claude/world-encyclopedia-batch12`
- PR番号・URL: 本報告書と同時に新規作成(下記参照)
- 基準(分岐元)コミット: `d729bd3635919c87f66713ea2872dd9f93ad806d`(`origin/main`の最新。PR #174マージコミットそのもの)
- 最終実装コミット: `2c0541b527393caaccc8143a1fc91a361df4813e`(本報告書を追加するコミットはこの後に続く。コード本体に差分はない)

## 2. 実装前の調査結果

- `gh api repos/twataru0129-dot/-/pulls/{174,171} --jq '{number,merged,merge_commit_sha}'`でPR #174・PR #171がいずれも`merged:true`であることを確認した。
- `d729bd3635919c87f66713ea2872dd9f93ad806d`が`origin/main`の現在のtip(= PR #174のマージコミット)と完全一致することを確認し、この地点から専用ブランチを作成した。
- 添付ZIP(`world_encyclopedia_batch12_implementation.zip`)の全ファイル(`README.md`、`claude_code_batch12_prompt.md`、`input_validation_report.txt`、`batch12_input_reference.csv`、`verification_artifacts_spec.md`、`world_encyclopedia_batch12_final_candidate.json`/`.md`、`world_encyclopedia_batch12_review_handoff.md`)を展開・全文確認した。`SHA256SUMS`との照合もすべてOKだった。
- `README.md`・`world_encyclopedia_batch12_review_handoff.md`自身が、ニカラグアの地域言語を規定する条文番号と、ナウルの公用語の法的根拠は「未完了」「要再確認」と明記しており、パッケージ内の二次情報をそのまま確定情報として扱わないよう注意喚起していた。これを踏まえ、本バッチの調査では両国について追加のWeb調査を実施した(第5節参照)。
- 既存111か国のプロフィール・メタデータをJSON化してスナップショット保存し、実装後の完全一致確認に使用した。
- `js/countries.js`の全10か国のマスターデータ(名称・首都・地域・フラグパス等)を抽出し、添付候補データと照合した。国旗SVG(`assets/flags/{id}.svg`)もすべて存在を確認した。

## 3. 国マスターとの照合結果

全10か国についてIDの対応は一致した。1件、表記のみの相違を検出し、**マスター側を正とし、マスターは変更していない**。

- **トリニダード・トバゴの首都表記**: マスター「ポートオブスペイン」(中黒なし) vs 候補データ「ポート・オブ・スペイン」(中黒あり)。同一の地名の表記ゆれであり、本実装ではマスターの表記をそのまま使用した。

## 4. 画像対応関係

今回のバッチでは新規画像(国旗SVG)の追加は行っていない。全10か国の国旗SVGは第1〜11弾までの実装で`assets/flags/`に既に存在しており、本バッチはそれらを前提にテキストデータのみを追加した。

## 5. 掲載内容・出典に関する主な判断

### 5-1. 公用語/国家語/国語の区別(既存方針の踏襲)

- ドミニカ共和国・トリニダード・トバゴ・ナイジェリア・ナミビア・トルコ・ニカラグアは、憲法の明文または既存データセットの強い先例(同系統の旧英領カリブ・アフリカ諸国)に基づき「(公用語)」タグを付した。
- **トルクメニスタン**: 憲法はトルクメン語を「国家語(state language)」と定めており、「公用語」の明示的宣言ではない。第11弾の中国の扱いにならい「(国家語)」とタグ付けした。
- **トンガ・ナウル**: WebSearchによる複数資料の調査でも、英語を「公用語」と明記する一次資料上の条文を確認できなかった(二次資料間でも見解が割れている)。第11弾のツバル・デンマークの前例にならい、タグなしで両言語を併記した。

### 5-2. ニカラグアの地域言語条文番号の訂正(重要)

添付の`world_encyclopedia_batch12_final_candidate.json`は、カリブ海沿岸地域の6言語(英語系クレオール語・ミスキト語・マヤンナ語・ウルワ語・ガリフナ語・ラマ語)の根拠を「2025年改正憲法**第18条**」としていたが、WebSearchによる独立調査(英語・スペイン語の複数検索、条文一覧サイト等)の結果、スペイン語の公用語規定および地域言語規定は一貫して**第11条**であり、第18条は(改正前後とも)国籍に関する規定で言語とは無関係であることが判明した。

このため、実装では条文番号を「第11条」に訂正した。本セッションは一次資料(ニカラグア官報`La Gaceta`の正文)へ直接アクセスできず(ネットワーク制限により`nicaragua.justia.com`等への直接フェッチが失敗)、この訂正はWebSearchの複数の二次情報の収束に基づくものであり、一次資料による確定確認ではない。この点と、ラマ語が2025年改正後の条文に明記されているかについて情報源間で軽微な表記差があることを、`js/encyclopedia-profiles-meta.js`の`ni.fields.basicInfo.note`に明記した。

### 5-3. ナウルの首都表記(マスター既存機能の活用)

`js/countries.js`のナウルのマスターエントリには、既に`capitalNote: "ナウルには法律上の首都はなく、ヤレンは事実上の中心地区です。"`が設定されていた(第1〜11弾のいずれかで導入済み、本バッチでは変更していない)。本バッチではこのマスター側の表示をそのまま活用し、プロフィール側の紹介文・豆知識でこの事実を重複して説明しないよう記述した。スクリーンショット(`nr_320px.png`)でこの注記バナーが正しく表示されることを確認済み。

### 5-4. ナミビアの通貨(NAD/ZAR等価性)の扱い

ナミビア・ドルが南アフリカ・ランドと1対1で固定され、ランドもナミビア国内で法定通貨として通用する事実(Bank of Namibia・南アフリカ1933年通貨為替法に基づく)を確認したが、現行の本番スキーマには通貨欄の補足表示(`currencyNote`相当)が存在しない(`js/encyclopedia.js`の`renderBasicInfo`は通貨項目の`sub`を空文字列に固定している)。共通JSの変更は本バッチの範囲外のため、この事実は**豆知識(trivia)の3件目として追加**する形で対応した。

### 5-5. 国旗の色見本(既存スキーマ内での最小限の修正)

SVGの実際の塗り色と既存の色見本辞書(`FLAG_COLOR_SWATCHES`)を比較し、ドミニカ共和国とナウルの青(それぞれ#002d62、#002170)が、既存スウォッチ「青」(#1d4ed8)より「紺」(#1e3a8a)に数値上(色差)近いことを確認した。第11弾のチャドと同じ判断基準(色差ベース、既存スキーマ内のラベル変更のみ、新規スウォッチの追加なし)で「紺」に変更した。共通JS・CSS・色見本辞書自体は変更していない。

### 5-6. 複合語ラベルのcolor除外(既存方針の踏襲)

「白い星」「金色の太陽」「三角形と5つの火山」のような、色と図柄・概念が結合したラベルにはcolorフィールドを付与せず(色見本の誤表示を防ぐ)、文章中にその説明を織り込む形で実装した。単一の色名ラベル(例:「青」「赤」)のみにcolorフィールドを付与した。

## 6. 変更ファイル一覧

```
js/encyclopedia-profiles.js          (+317 行)
js/encyclopedia-profiles-meta.js     (+345 行)
tests/playwright_encyclopedia_profile_pilot.test.js  (+74 -1 行)
```

`git diff d729bd3 2c0541b --stat`で確認済み。上記3ファイル以外への差分はない。

## 7. マスター・保護対象の照合結果

- `git diff d729bd3 2c0541b -- css/ js/encyclopedia.js js/countries.js js/map-regions.js js/nameframes.js js/trophy.js js/profiles.js js/ranking.js js/background.js assets/ index.html` の結果は**空(差分0)**。共通CSS・共通JS・国一覧マスター・国旗SVG・トロフィー定義・プロフィール管理・ランキング・ネームフレーム・背景機能はすべて無変更。
- 既存111か国の`ENCYCLOPEDIA_PROFILES`・`ENCYCLOPEDIA_PROFILE_SOURCES`を実装前のスナップショット(JSON)と`JSON.stringify`比較し、**全111件が完全に一致(差分0件)**することを確認した。
- `node tools/validate-encyclopedia-profiles.js`(通常モード): 「検証成功: 異常は見つかりませんでした」。
- `node tools/validate-encyclopedia-profiles.js --strict`: 新規10か国の`confirmed_partial`ステータス(意図通り)と、既存の`de`・`tg`の既知の警告のみ。エラーなし。
- 登録数: `ENCYCLOPEDIA_PROFILES` 121件 / `ENCYCLOPEDIA_PROFILE_SOURCES` 121件 / 国一覧マスター198件(無変更)。

## 8. 原本候補データとの差分

添付の`world_encyclopedia_batch12_final_candidate.json`から変更した主な点は以下の通り(詳細は第5節)。

- ニカラグアの地域言語条文番号: 第18条 → 第11条(訂正、WebSearchによる独立調査に基づく)。
- ドミニカ共和国・ナウルの国旗の青の色見本ラベル: 青 → 紺(色差に基づく既存スキーマ内の修正)。
- ナミビアの豆知識: NAD/ZAR等価性を3件目として追加(通貨補足欄が存在しないスキーマ制約への対応)。
- 複数の複合語flagMeaningラベル(白い星・金色の太陽・三角形と5つの火山 等)をcolorなしのtext項目に変換。
- `basicInfo.area`には`km2`(生値)のみを登録し、候補データ自身の`japanAreaRatio`フィールドは一切使用していない(PR #171の共通処理`formatAreaDisplay`/`formatAreaRatio`が自動生成する)。

## 9. テスト結果

### 9-1. 専用テスト

`tests/playwright_encyclopedia_profile_pilot.test.js`(登録数を111→121に更新、新規テスト41[10か国分の個別検証]・テスト42[第1〜11弾の回帰スポットチェック、第11弾のチャド紺ラベル・中央アフリカ言語表記・中国/チリの豆知識差し替え結果の再確認を含む]を追加):

```
Total: 1628, Pass: 1628, Fail: 0
```

(第11弾時点の1496件から、新規10か国の個別検証+回帰スポットチェックぶん132件増加)

### 9-2. 関連テスト

| ファイル | 結果 |
|---|---|
| `encyclopedia_area_format_logic.test.js` | 54/54 成功 |
| `trophy_encyclopedia4_logic.test.js` | 49/49 成功 |
| `trophy_encyclopedia_logic.test.js` | 46/46 成功 |
| `playwright_encyclopedia_smoke.test.js` | 17/17 成功 |
| `playwright_encyclopedia4_trophies_ui.test.js` | 50/50 成功 |

すべて実行済み(実行コマンド: `node tests/<file>`、スタンドアロン)。

### 9-3. 全体回帰テスト

`node tools/run-regression.js`(並列度2、既定)を、本ブランチ(コミット`2c0541b`)と、同一基準SHA(`d729bd3`)のクリーンな`origin/main`ワークツリーの双方で実行した。

| 実行対象 | 結果 |
|---|---|
| 本ブランチ | 121件中 116件成功 / 5件失敗(総実行時間 1047.0s) |
| クリーンmain(同一基準SHA) | 121件中 115件成功 / 6件失敗(総実行時間 999.5s) |

**失敗ファイルの内訳と分類**:

| ファイル | 本ブランチ全体回帰 | クリーンmain全体回帰 | スタンドアロン再実行(両ツリー) | 分類 |
|---|---|---|---|---|
| `playwright_afghanistan_wakhan_gap_fix.test.js` | FAIL (8/9) | FAIL (8/9) | 両ツリーで同一の1件失敗を再現 | 既知の不具合(本バッチと無関係) |
| `playwright_hidden61_integration.test.js` | FAIL (13/14) | FAIL (13/14) | 両ツリーで同一の1件失敗を再現 | 既知の不具合(本バッチと無関係) |
| `playwright_nameframes_batch6.test.js` | FAIL (34/37) | FAIL (34/37) | 両ツリーで同一の3件失敗を再現 | 既知の不具合(本バッチと無関係、ネームフレーム関連) |
| `playwright_profile_basic.test.js` | FAIL(TimeoutError) | FAIL(TimeoutError) | 両ツリーで同一のタイムアウトを再現 | 既知の不具合(本バッチと無関係) |
| `playwright_profile_migration_isolation.test.js` | FAIL(TimeoutError) | FAIL(TimeoutError) | 両ツリーで同一のタイムアウトを再現 | 既知の不具合(本バッチと無関係) |
| `playwright_trophy_notify_pause_resume_final_check.test.js` | **PASS**(28/28) | FAIL(TimeoutError) | 本ブランチ: PASS(28/28)。main: 1回目PASS(28/28)、2回目(全体回帰内)TimeoutError、3回目単独再実行はPASS(28/28) | 既知の間欠的フレーク(タイミング起因、本バッチ・コードの状態に非依存。過去バッチでも同一ファイルが並列負荷下フレークとして報告済み) |

**結論**: 本ブランチの全体回帰で観測された5件の失敗は、いずれも同一基準コミットのクリーンな`origin/main`で標準再実行(スタンドアロン)しても完全に同一の件数・内容で再現する、既知の・本バッチと無関係な不具合である。クリーンmainの全体回帰のみで観測された6件目(`playwright_trophy_notify_pause_resume_final_check.test.js`)は、本ブランチの全体回帰・両ツリーのスタンドアロン再実行では安定してPASSしており、タイミングに起因する間欠的フレークと判断した(本バッチの新規リグレッションではない)。**本バッチ(第12弾)に起因する新規の不具合は0件。**

### 9-4. 構文検査

```
node -c js/encyclopedia-profiles.js        → OK
node -c js/encyclopedia-profiles-meta.js   → OK
node -c tests/playwright_encyclopedia_profile_pilot.test.js → OK
```

## 10. 面積表示(PR #171仕様)の独立検証

`world_encyclopedia_area_format_spec.md`の記述のみから(`js/encyclopedia.js`の実装コードを一切参照せず)、Pythonで`formatAreaDisplay`/`formatAreaRatio`を独立に再実装し、全121か国の「期待値」を算出した。これを実装の`EncyclopediaModule.formatAreaDisplayForTest`/`formatAreaRatioForTest`が返す「実際の表示」と突き合わせた(`area_validation.csv`、121行)。

- 初回実行では17件の不一致が検出されたが、原因は独立実装側(Pythonスクリプト)の有効数字丸め処理のバグ(負の小数桁数の扱い)であり、修正後は121件中120件が完全一致した。
- 残る1件(`om` オマーン、第12弾の対象外・第1〜8弾で既存登録済みの国)は、`js/encyclopedia.js`の`Math.round(man * 10) / 10`という実装方式が持つ、二進浮動小数点特有の境界ケース(`309500/10000`が二進数では`30.95`よりわずかに小さい値になる)に起因する表示差異(「約30.9万km²」vs「約31万km²」)。比率表示は両者とも「約0.819倍」で完全一致し、相対誤差は0.0195%と無視できる水準。`js/encyclopedia.js`は本バッチで一切変更していない(第7節参照)ため、**本バッチに起因する問題ではない**。既存の共通コードの軽微な境界ケースとして、今後の総点検への引き継ぎ事項とする(詳細は`world_encyclopedia_batch12_screenshots.zip`内`README.md`参照)。
- 第12弾の対象10か国(do/dm/tt/tm/tr/to/ng/nr/na/ni)は**全て一致(異常なし)**。

## 11. 484ケースの機械的表示検証

全121か国 x 4画面幅(320/390/820/1280px)=484ケースを、実ブラウザ(Playwright)で機械的に検証した(`display_validation.csv`)。

- 横方向オーバーフロー: 0件
- コンソール/ページエラー: 0件
- 国旗画像読み込み失敗: 0件
- 新規10か国の行数: 40件、すべてPASS
- `areaValueText`が空欄の行: 0件(実際のDOMから正しく取得できている)

## 12. スクリーンショット

新規10か国 x 4画面幅 = 40枚を、最終実装コミット`2c0541b527393caaccc8143a1fc91a361df4813e`から撮影した(フルページキャプチャ)。目視確認では、ニカラグアの訂正後の言語注記、ナウルのcapitalNoteバナー・紺色見本・世界遺産0件表示など、主要な修正点が正しく反映されていることを確認した。

スクリーンショット・検証CSVは`world_encyclopedia_batch12_screenshots.zip`として別途お届けする(`screenshot_manifest.csv`・`area_validation.csv`・`display_validation.csv`・`README.md`・`SHA256SUMS`を同梱、ZIP自体の展開テストとチェックサム照合44件すべてOKを確認済み)。

## 13. 未確認事項・残課題

- ニカラグアの地域言語条文番号(第11条)の訂正は、WebSearchによる複数の二次情報の収束に基づくものであり、本セッションはネットワーク制限により一次資料(ニカラグア官報)への直接アクセスができていない。ラマ語が2025年改正条文に明記されているかについても情報源間で軽微な表記差があり、完全な一致は確認できていない。
- オマーン(第12弾の対象外、既存登録国)の面積表示に、`js/encyclopedia.js`の浮動小数点丸め方式に起因する極めて軽微な表示差異(無視できる誤差)を発見した。本バッチでは共通コードを変更していないため対応していないが、今後の総点検への引き継ぎ事項として記録する。
- トリニダード・トバゴの首都表記について、候補データとマスターの間に中黒の有無という表記ゆれがあったが、マスターを正として実装した(マスター自体は変更していない)。

## 14. マージ可否についての所見

- 既存111か国・共通コード・保護対象ファイルへの影響は確認された限りでは0件。
- 専用テスト1628件すべて成功、関連テストもすべて成功。
- 全体回帰テストの失敗5件は、いずれも同一基準コミットのクリーンな`main`で再現する既知の不具合であり、本バッチに起因する新規リグレッションは確認されていない。
- 面積表示(484ケース)・独立検証CSV(121件、対象10か国は全件一致)のいずれも異常なし。
- 上記を踏まえ、実装自体はマージ可能な品質水準にあると判断する。ただし、ニカラグアの条文番号訂正が一次資料未検証であることを踏まえ、マージの最終判断はユーザーにお委ねする。
