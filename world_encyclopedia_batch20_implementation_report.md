# 世界図鑑モード強化 第20弾(最終弾・No.192〜198)実装報告書

## 0. 概要

第20弾は、世界図鑑モード強化プロジェクトの最終弾です。リベリア(lr)・ルーマニア(ro)・ルクセンブルク(lu)・ルワンダ(rw)・レソト(ls)・レバノン(lb)・ロシア(ru)の7か国を新規追加し、登録数は **191件→198件** となり、**全198か国・地域の図鑑が完成**しました。

- 作業ブランチ: `claude/world-encyclopedia-batch20`
- 基準コミット: `41a4639c5fef233c7e6a0c6613752d6728cd588c`(PR #182のマージコミット。`origin/main`のHEADと一致、確認済み)
- 使用した候補データ: `world_encyclopedia_batch20_final_v5.json`(実装用最終版v5)

## 1. 実装前の確認

- PR #182(第19弾)が`origin/main`にマージ済みであることを、`gh api repos/twataru0129-dot/-/pulls/182`で独立に再確認(`merged: true`, マージコミット`41a4639`)。
- `git fetch origin main`で、`origin/main`のHEADが上記マージコミットと完全一致することを確認(以降のコミットなし)。
- 新規worktree(`claude/world-encyclopedia-batch20`)をこのコミットから作成。
- マスターデータ(`master_scope_192_198.json`)の国名・英語名・首都・地域を、`js/countries.js`および既存の`ENCYCLOPEDIA_PROFILES`登録状況とクロスチェックし、7件全て一致・未登録であることを確認。
- 7か国全ての国旗SVG(`assets/flags/{lr,ro,lu,rw,ls,lb,ru}.svg`)の存在を確認。
- 実装前ベースライン取得: 既存191件のプロフィール/メタのスナップショット、`--strict`警告数(1024件)、保護対象ファイル(1,932件)のSHA256を記録。いずれも第19弾最終レビュー時点の値と完全一致(ドリフトなし)。

## 2. 実装内容

### 2.1 候補データのスキーマ差異への対応

v5の候補データは、第14〜19弾までの`records[]`形式とは一部スキーマが異なっていました(詳細は`CARRYOVER_BATCH19_TO_20.md`参照)。主な差異と対応:

| 項目 | v5の形式 | 本番スキーマへの変換 |
|---|---|---|
| 人口 | `{value, year, scope}` | `population.display`(丸め済み)+`statYear`。`value`/`scope`はメタへ保存 |
| 面積 | `{km2, sourceNote}` | `area.km2`をそのまま保持。`sourceNote`はメタへ保存 |
| 言語 | 自由記述1文字列 | 公用語/国語/行政司法語等の法的区分ごとに`officialLanguages[]`へ分解。原文はメタに保存 |
| 通貨 | `{name, code, note}`(国ごとに複数可) | `{name, code}`配列。`note`(公式/法定併用等の区別)はメタへ保存 |
| 国旗の意味 | `{label, text, basis}` | 単色・辞書距離が許容範囲内のラベルのみ`color`キー付き、それ以外は文章のみ |
| 豆知識 | `{label, text, source, status}` | 本文(text)のみを配列で保持 |
| 食文化 | `{name, description, source, verification}[]` | 複数料理の説明を1つの文章に統合 |
| 世界遺産 | `{..., extensionYears?}` | 掲載(最大3件)は`heritageSites[]`。登録総数(越境重複含む)は独立したフィールドとしては保存せず、メタの`heritageStatus.note`内に文章として記録(訂正: 当初の記述は独立フィールドであるかのように誤解を招く表現だった) |

**v5には記録単位の`verificationStatus`が存在しない**(第14〜19弾までの候補データと異なる)ため、第14弾の最終レビューで確立した「主要7項目ごとの個別ステータス判定」の手法を踏襲し、ゼロから機械的に再構築しました。

### 2.2 国旗の色見本判定

第19弾の実測RGBユークリッド距離の先例(許容上限55.5)を踏襲し、各国の国旗SVGの実際の塗り色とFLAG_COLOR_SWATCHES辞書の値を比較して採否を判定しました。

| 国 | 色名 | SVG実測値 | 辞書値 | 距離 | 採否 |
|---|---|---|---|---|---|
| lr | 赤 | #cc0000 | #dc2626 | 56.07 | 見送り(許容上限超過) |
| lr | 白 | #ffffff | #ffffff | 0 | 採用 |
| lr | 青 | #000066 | #1d4ed8 | 141.2 | 見送り |
| ro | 青 | #00319c | #1d4ed8 | 72.7 | 見送り |
| ro | 黄 | #ffde00 | #facc15 | 28.1 | 採用 |
| ro | 赤 | #de2110 | #dc2626 | 22.65 | 採用 |
| lu | 赤 | #ed2939 | #dc2626 | 25.67 | 採用 |
| lu | 白 | #ffffff | #ffffff | 0 | 採用 |
| lu | 空色 | #00a1de | (辞書に該当なし) | - | 見送り(固有の色名を維持) |
| rw | 青 | #00a1de | #1d4ed8 | 88.1 | 見送り |
| rw | 黄 | #fad201 | #facc15 | 20.9 | 採用 |
| rw | 緑 | #20603d | #16a34a | 69.0 | 見送り |
| ls | 青 | #00209f | #1d4ed8 | 78.8 | 見送り |
| ls | 白 | #ffffff | #ffffff | 0 | 採用 |
| ls | 緑 | #009543 | #16a34a | 27.0 | 採用 |
| lb | 赤 | #ee161f | #dc2626 | 25.08 | 採用 |
| lb | 白 | #ffffff | #ffffff | 0 | 採用 |
| lb | 緑(レバノン杉) | #00a850 | (複合ラベルのため対象外) | - | 見送り |
| ru | 白 | #ffffff | #ffffff | 0 | 採用 |
| ru | 青 | #0039a6 | #1d4ed8 | 61.5 | 見送り |
| ru | 赤 | #d52b1e | #dc2626 | 11.75 | 採用 |

FLAG_COLOR_SWATCHES辞書・国旗SVGは一切変更していません。

### 2.3 出典確認状況の分類(主要7項目ごと)

v5には記録単位のverificationStatusが無いため、各国の`sources[]`・各項目の`basis`/`status`/`verification`テキストを走査し、「検索結果確認」「直接取得失敗」「本文未取得」等の留保語の有無を機械判定して、主要7項目(catchphrase・introduction・basicInfo・flagMeaning・trivia・foodCulture・heritageStatus)ごとにconfirmed/confirmed_partialを個別付与しました(格上げは一切行っていません)。

| 国 | catchphrase | introduction | basicInfo | flagMeaning | trivia | foodCulture | heritageStatus |
|---|---|---|---|---|---|---|---|
| lr | confirmed | confirmed | confirmed_partial | confirmed_partial | confirmed | confirmed | confirmed |
| ro | confirmed | confirmed | confirmed_partial | confirmed_partial | confirmed | confirmed | confirmed_partial |
| lu | confirmed | confirmed | confirmed_partial | confirmed | confirmed | confirmed | confirmed_partial |
| rw | confirmed | confirmed | confirmed_partial | confirmed_partial | confirmed | confirmed | confirmed_partial |
| ls | confirmed | confirmed | confirmed_partial | confirmed_partial | confirmed | confirmed | confirmed_partial |
| lb | confirmed | confirmed | confirmed_partial | confirmed_partial | confirmed | confirmed | confirmed_partial |
| ru | confirmed | confirmed | confirmed_partial | confirmed_partial | confirmed_partial | confirmed_partial | confirmed_partial |

合計: confirmed 28件 / confirmed_partial 21件(49項目中)。

## 3. 候補データの集計値の独立再検証

ユーザー指示により、候補データ自身が報告する集計値を鵜呑みにせず、実データから独立に再集計しました。

| 項目 | 候補データの報告値 | 実データからの再集計値 | 判定 |
|---|---|---|---|
| 国旗の意味(flagMeaning)件数 | 28件 | 28件(lr5/ro4/lu4/rw4/ls4/lb3/ru4) | 一致 |
| 豆知識(trivia)件数 | 14件 | 14件(2件×7か国) | 一致 |
| 食文化(料理)件数 | 14件 | 14件(2件×7か国) | 一致 |
| 掲載世界遺産件数 | 13件 | 13件(lr0/ro3/lu1/rw2/ls1/lb3/ru3) | 一致 |
| 登録総数(越境重複含む単純合算) | 55件 | 55件(0+11+1+2+1+7+33) | 一致 |
| 通貨コード種類数 | 9種類 | 9種類(EUR/LBP/LRD/LSL/RON/RUB/RWF/USD/ZAR) | 一致 |

## 4. テストファイルの更新

`tests/playwright_encyclopedia_profile_pilot.test.js`を更新:

- テスト16: 登録件数の期待値を191→198に更新(全198か国・地域の完成を明示的にassert)
- テスト58(新規): 第20弾7か国の掲載内容が実装データと一致することを検証(国名・首都・地域・基本情報・国旗の意味・豆知識・食文化・世界遺産件数・日本との面積比較表示の維持)
- テスト59(新規): 第1弾〜第19弾の表示内容・PR #171の面積表示統一仕様・PR #182の日本面積比較非表示特例に変化が無いことを回帰確認
- テスト2・テスト3・テスト11(改修): 第20弾で全198か国が登録済みとなり、実在する「未登録国」がアプリ内に存在しなくなったため、ロシア(ru)のプロフィールを一時的にモンキーパッチで取り除いてフォールバック表示の経路を検証し、検証後に必ず復元する方式へ変更(テスト57で確立した一時パッチ+復元の手法を踏襲)

専用テスト全2634件、PASS 2634 / FAIL 0。

## 5. 静的検証

- `node tools/validate-encyclopedia-profiles.js`(通常モード): 異常なし(198件/198件)
- `node tools/validate-encyclopedia-profiles.js --strict`: 警告1045件(内訳: 既存1024件+新規21件。21件は上記3節の個別ステータス判定に完全対応し、実測値であって辻褄合わせではない)

## 6. 独立面積検証(198か国)

- `validation/area_decimal.py`: SHA256が第18・19弾の参照値と完全一致(`990fa78252f43aa0caf3f1766f535e44f15d7da3f141baf15de1df47a35837a3`)。`--selftest`PASS。
- 198か国全件の面積表示・比較表示を、本番描画ロジック(`formatAreaDisplayForTest`/`formatAreaRatioForTest`)をブラウザ上でそのまま呼び出して取得し、独立なDecimalベースの再計算と突合。**198/198 PASS**。
- 全体最大相対誤差: 1.87%(si/スロベニア、既存)。新規7か国の最大相対誤差: 0.45%(lb/レバノン)。
- 日本(jp)の計算上の比率は引き続き`exact_ratio=1`・誤差0%(UI非表示とは別次元の計算結果として維持)。

## 7. 実DOM表示検証(792ケース = 198か国×4画面幅)

- 320px/390px/820px/1280pxの4画面幅で、198か国全件の詳細画面を実ブラウザ操作(クリックでの画面遷移)で開き、面積の実測表示・日本比較表示の有無・横溢れ・コンソール/ページエラーを記録。
- **792/792 PASS**。横溢れ0件、コンソール/ページエラー0件。
- 日本(jp)の4ケースは`dom_element_present=false`(比較用DOM要素自体が生成されない)、他の788ケースは`dom_element_present=true`かつ期待値と完全一致。

## 8. スクリーンショット(32枚・DPR1)

第20弾は、第19弾のDPR2から**DPR1(deviceScaleFactor:1)に戻す**よう指示されており、その通り実施しました。

- 対象: 新規7か国(lr/ro/lu/rw/ls/lb/ru)+日本(jp) × 4画面幅 = 32枚
- 各撮影前に実測の待機条件(アクティブ画面のcomputed opacity>=0.999、document.fonts.ready、国旗`<img>`のcomplete&&naturalWidth>0)を確認し、50ms後に再度同じ条件を満たすことを確認してから撮影(固定時間待機だけに頼らない)。
- 32枚全てで`waitCondition: stable`(タイムアウトなし)。
- PNG実寸はビューポート幅と一致(DPR1であることの実証)。

## 9. 色見本の安定性検証(52測定 = 13項目×4画面幅)

新規7か国の色見本付き項目(12件: lr1・ro2・lu2・rw1・ls2・lb2・ru2)+日本の既存色見本(白、1件)の計13項目について、CSSのcomputed背景色とPNG実ピクセル色(swatch要素内の最頻出RGB値、角丸・border・アンチエイリアスの影響を受けないモード抽出)を4画面幅全てで比較。

初回の計測では、詳細画面のfadeInアニメーション(0.25秒)完了前に撮影してしまい、透過合成による色のわずかな薄まりを検出しました(例: facc15→f9d230)。アクティブ画面のcomputed opacityが0.999以上になるのを実測で待ってから再計測した結果、**52/52 PASS(CSS計算色・PNG実ピクセル色・辞書値の三者が全て完全一致)**。

## 10. 既存191件の保護・保護対象ファイルの確認

- 既存191件の`ENCYCLOPEDIA_PROFILES`/`ENCYCLOPEDIA_PROFILE_SOURCES`を、実装前に取得したベースラインとdeep-equal比較し、**0件の差分**を確認。
- 保護対象ファイル(`css/`・`assets/`全体、`js/`直下から2つのプロフィールファイルを除いたもの、`index.html`、計1,932ファイル)のSHA256を実装前後で比較し、**完全一致(差分0件)**。第20弾は共通JS変更例外なしの方針どおり、`js/encyclopedia.js`を含む一切の共通ファイルを変更していません。
- `git diff --stat`で変更ファイルが`js/encyclopedia-profiles.js`・`js/encyclopedia-profiles-meta.js`・`tests/playwright_encyclopedia_profile_pilot.test.js`の3件のみであることを確認。

## 11. 全体回帰テスト

`node tools/run-regression.js`(並列度2)を実行。

- **合計121件 / 成功117件 / 失敗4件(総実行時間1171.2秒)**
- 失敗した4件は、いずれも既知の不具合5件のうちの4件と完全に一致し、出力内容も過去の既知の症状と一致することを確認しました(新規リグレッションはありません)。
  - `playwright_afghanistan_wakhan_gap_fix.test.js`(既知の不具合)
  - `playwright_nameframes_batch6.test.js`(既知の不具合)
  - `playwright_profile_basic.test.js`(既知の不具合)
  - `playwright_profile_migration_isolation.test.js`(既知の不具合)
- 既知の不具合5件のうち`playwright_hidden61_integration.test.js`は、今回は**成功**しました。共通JS・CSS等は一切変更していないため(第10節参照)、この挙動の変化は実装内容によるものではなく、同テストが従来考えられていたような決定論的な「既知の不具合」ではなく、実行条件によって結果が変わる不安定なテストである可能性を示唆しています。今回は無理に失敗扱いにせず、実際の結果をそのまま報告します。今後の総合点検で、既知不具合5件・フレーク3件の分類自体を再検証することを推奨します。
- 既知のフレーク3件(`playwright_map_uk_constituents.test.js`、`playwright_map_uk_labels_visibility.test.js`、`playwright_trophy_notify_pause_resume_final_check.test.js`)は、今回はいずれも成功しました。

## 12. 既知の不具合・未確認事項

- 既知の不具合5件(`playwright_afghanistan_wakhan_gap_fix.test.js`、`playwright_hidden61_integration.test.js`、`playwright_nameframes_batch6.test.js`、`playwright_profile_basic.test.js`、`playwright_profile_migration_isolation.test.js`)・既知のフレーク3件(`playwright_map_uk_constituents.test.js`、`playwright_map_uk_labels_visibility.test.js`、`playwright_trophy_notify_pause_resume_final_check.test.js`)は今回修正していません(全198か国完成後の総合点検に引き継ぎ)。
- 候補データの`reviewNotes`・`sources`に記載された未確認事項:
  - SIX ISO 4217(List One)原表のXML直接取得は7か国全てで失敗。EU TED/OpenPeppolで代替照合(メタに記録済み)。
  - ルクセンブルクの1984年言語法の全文は直接取得できず(政府の要約説明で裏付け)。
  - レバノンのビブロス・マヌーシェのUNESCO/無形文化遺産個別ページ本文は未取得(一覧・決議の検索結果で代替確認)。
  - ロシアの人口・面積統計はクリミアの扱い等、世界銀行・国連統計の方法論上の注記あり(中立的な記述を維持)。
  - ルワンダ・レソトの世界遺産個別ページ(追悼遺産・越境公園)は直接取得できず、一覧ページの情報で確認。

## 13. 全198か国・地域 総合品質点検への引き継ぎ事項

本PRには含めていませんが、今後の総合点検に向けて以下を引き継ぎます。

- 第13弾最終レビューで指摘された色見本辞書の拡張・既存国の文章改善は、総合点検でまとめて検討する。
- 上記5件の既知不具合・3件のフレークの根本原因調査・修正。
- SIX ISO 4217原表との直接照合(全198か国で未完了)。
- 第1〜20弾を通じて蓄積した「出典確認状況の機械判定」手法を、全198か国に対して横断的に再適用し、一貫した粒度でステータスを再評価する。
- strict警告1045件の内訳を、全198か国分一括で棚卸しする。

## 14. PR情報

- ブランチ: `claude/world-encyclopedia-batch20`
- PR: https://github.com/twataru0129-dot/-/pull/183
- 検証・撮影対象コミット(本報告書が記述する全てのテスト結果・CSV・スクリーンショットの対象): `19571c44dacbbd160fcf53de26103169adf01719`
- 本報告書自体を追加したコミット(`380e6989fa0f594f9bab6592e5b1421eea455dab`)は、検証対象コミットに対してこのMarkdownファイル1つを追加しただけであり、実装コード・データへの変更はありません(`git diff --stat 19571c44... 380e6989...`で確認)。
- 上記2点の区別、ならびにPR URLのプレースホルダー修正は、マージ前最終品質改善(final review)で訂正しました。詳細は`world_encyclopedia_batch20_final_review_report.md`を参照してください。

## 15. マージ可否の自己評価

技術的な検証(静的検証・独立面積検証・792ケース表示検証・色見本安定性検証・既存191件保護・保護ファイル無改変・専用テスト2634件)は全て合格しています。全体回帰テストの結果は第11節のとおりです。最終的なマージ判断はユーザーにお任せします。
