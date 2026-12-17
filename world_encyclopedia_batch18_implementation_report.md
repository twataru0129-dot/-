# 世界図鑑 第18弾 実装報告書（国一覧マスター No.172〜181）

## 0. 基準・対象コミット

| 項目 | 値 |
|---|---|
| 基準main（PR #180マージコミット） | `3238fa22a506b9f2eb58afb6d4a301c75cc41951` |
| 実装・検証・撮影対象コミット | `74917f85ce983a11ac4b6c77013b745fe7a4ea7f` |
| 作業ブランチ | `claude/world-encyclopedia-batch18` |
| PR | 本報告書の提出後に作成し、§13に実際の番号・URLを記載 |

PR #180 は `gh api repos/twataru0129-dot/-/pulls/180` で `merged: true`、マージコミット `3238fa2...` を確認した。`git fetch origin main` 後、`git merge-base --is-ancestor 3238fa2... origin/main` で祖先関係を確認し（成功）、そこから新規worktree・新規ブランチ `claude/world-encyclopedia-batch18` を作成した。

本報告書作成時点で実装コミット後の変更はなく、`area_validation.csv` / `display_validation.csv` / `screenshot_manifest.csv` / `README.md` の `commit_sha` は実装コミット `74917f8...` で統一されている（見かけ上の整合のためのSHA書き換えは発生していない）。

## 1. 実装概要

国一覧マスター No.172〜181 の10か国を新規追加した。

| No. | ID | 正式名称 | 首都 | 地域 |
|---|---|---|---|---|
| 172 | fm | ミクロネシア連邦 | パリキール | オセアニア |
| 173 | za | 南アフリカ | プレトリア | アフリカ |
| 174 | ss | 南スーダン | ジュバ | アフリカ |
| 175 | mm | ミャンマー | ネピドー | アジア |
| 176 | mx | メキシコ | メキシコシティ | 北アメリカ・中央アメリカ・カリブ |
| 177 | mu | モーリシャス | ポートルイス | アフリカ |
| 178 | mr | モーリタニア | ヌアクショット | アフリカ |
| 179 | mz | モザンビーク | マプト | アフリカ |
| 180 | mc | モナコ | モナコ | ヨーロッパ |
| 181 | mv | モルディブ | マレ | アジア |

登録数は171→**181**。既存171件のプロフィール・メタデータは一切変更していない（後述4節で差分0を確認）。

変更ファイルは次の4件のみ。

- `js/encyclopedia-profiles.js`（新規10エントリ追加）
- `js/encyclopedia-profiles-meta.js`（新規10エントリ追加）
- `tests/playwright_encyclopedia_profile_pilot.test.js`（登録数181への更新、新規10か国の内容確認テスト「テスト53」、第1〜17弾の回帰確認テスト「テスト54」の追加）
- `validation/area_decimal.py`（新規追加。第16〜17弾で確立・改善した独立面積検証オラクルを、同梱パッケージ提出時のバイトのまま永続的な検証用パスへ版管理。計算処理・引数・既定値は無変更）

共通JS・CSS・国一覧マスター（`js/countries.js`）・国旗SVG・その他の既存機能ファイルへの変更はない。

## 2. 候補データの照合・変換

### 2.1 国一覧マスター照合

`js/countries.js`（198件）の既存データと、添付 `batch18_master_reference.csv`（10行×8項目=80項目）を機械的に突合し、**不一致0件**。10か国はいずれも `js/countries.js` には実装開始前から登録済みで（国旗クイズ等の対象国として元々存在）、未登録だったのは世界図鑑の `ENCYCLOPEDIA_PROFILES`/`ENCYCLOPEDIA_PROFILE_SOURCES` のみであることを確認した。`assets/flags/{fm,za,ss,mm,mx,mu,mr,mz,mc,mv}.svg` の実在も確認した（10件すべて存在）。

### 2.2 スキーマ変換時の情報保持

`world_encyclopedia_batch18_final.json`（中間調査形式）の10か国分について、`catchphrase`・`introduction`・`basicInfo`（人口原数値/統計年/出典、面積原数値/出典、言語、通貨）・`flagMeaning`（1色1文のテキスト配列）・`trivia`（3件）・`foodCulture`（3件）・`worldHeritage`（掲載0〜3件）・`worldHeritageTotal`（国別登録総数）・`sources`・`reviewNotes` の全項目を本番スキーマへ変換した。候補データと本番データのJSON全文を機械的に突合し、trivia件数・文面、foodCulture文面（自然文へ再構成したが固有名詞・説明は全て保持）、世界遺産の名称・説明・件数のいずれも情報脱落がないことを確認した（下記2.4節参照）。

flagMeaningの色見本変換にあたっては以下を徹底した。

- 単一の色名に還元できる記述のみ色見本項目に分割し、複数色・紋章・星条・三日月などの複合的な意匠は色見本化せず文章のまま保持（形状・個数・固有名詞・歴史的経緯・法的根拠を欠落させない）。
- 色見本のキー選定は既存 `FLAG_COLOR_SWATCHES` 辞書への色相照合を行い、実際のSVGの `fill`/`stroke` を抽出した上でRGB距離を計算して判断した。
- 南アフリカの6色（黒・金色・緑・白・赤・青）は候補データ自身が「政府は各色に共通の固定的な意味を割り当てていない」と明記しているため、個別の色見本には分割せず文章のまま保持した。緑のY字形も複合的な意匠のため文章のまま保持した。
- モナコの赤・白は候補データ自身が「各色に個別の抽象的な意味があるとは断定しない」と明記しているため、文章のまま保持した。
- モーリタニアの赤い上下の帯（2017年憲法改正で追加）、モザンビークの地下資源を表す黄色（候補データでは「金色」とも呼ばれる）など、歴史的経緯・候補データ自身の呼称はテキスト中に明記し、確認ステータスの格上げは行っていない。

### 2.3 言語の法的区分

言語分野では、公用語・国語・議会の公用語・地域言語・共通語などの法的区分を区切り文字の機械的な分割に頼らず維持した。特に以下を明記した。

- 南アフリカ：12公用語（2023年に南アフリカ手話が加わった経緯を含む）を全て配列で保持。
- メキシコ：スペイン語を唯一の法定公用語と断定せず、先住民族言語の国語としての法的位置付けを併記。
- モーリシャス：英語を「議会の公用語」とし、国全体の唯一の法定公用語とは断定しない注記を保持。
- モーリタニア：アラビア語（公用語・国語）に加え、プラール語・ソニンケ語・ウォロフ語も国語であることを保持。

### 2.4 候補データと本番データの全文・意味照合結果

本報告書作成にあたり、候補データ（`world_encyclopedia_batch18_final.json`）と実装後の本番データ（`js/encyclopedia-profiles.js`／`js/encyclopedia-profiles-meta.js`）をプログラムで機械的に突合し、以下の項目を10か国全件について再確認した。

| 確認項目 | 方法 | 結果 |
|---|---|---|
| trivia（豆知識）件数・文面 | 候補の3件全てが本番`trivia`配列に文字列として存在するか突合 | 10か国×3件＝30件、不一致0件 |
| foodCulture（食文化）の内容保持 | 候補の3件の名称・説明が本番の単一文字列（自然文へ再構成）中に含まれるか突合 | 全固有名詞・説明とも保持。機械照合では2件（ミクロネシア連邦の「魚料理」、モーリタニアの「魚と米の料理」）が名称の文字列一致で検出されなかったが、いずれも固有名詞ではなく一般的な料理の総称であり、説明文（「サンゴ礁周辺や外洋でとれる魚を使った料理」「香辛料で味付けした魚と米を組み合わせる料理」）は完全に保持されていることを目視で確認した。情報の脱落ではない |
| 世界遺産の名称・掲載件数 | 候補`worldHeritage`配列の名称が本番`heritageSites`に存在するか、件数が一致するか突合 | 10か国合計16件（掲載内訳1/3/1/2/3/2/2/2/0/0）、不一致0件 |
| 人口原数値・統計年 | 候補`basicInfo.population.value`/`year`とメタデータ`basicInfo.subfields.population.value`/`year`を突合 | 10か国とも完全一致（ミャンマーの2024年本報告値、メキシコの2020年国勢調査値など、候補データが明記した統計年・出典の区別も保持） |
| 面積原数値 | 候補`basicInfo.area.km2`と本番`basicInfo.area.km2`（表示用共通処理への入力）およびメタデータの両方を突合 | 10か国とも完全一致（モナコの2.08km²を含む） |
| 通貨コード | 候補`basicInfo.currency.code`と本番`basicInfo.currencies[0].code`を突合 | 10か国とも完全一致 |
| 国別登録総数と掲載件数の区別 | メタデータ`heritageStatus.note`に候補の`worldHeritageTotal`（国別登録総数）が明記されているか確認 | 10か国とも明記済み（合計58件、単純合算であることも維持） |
| 確認ステータスの格上げの有無 | メタデータの全フィールドの`status`が`confirmed_partial`から変更されていないか確認 | 10か国・全フィールドとも`confirmed_partial`のまま。根拠のない格上げは0件 |

**結論：10か国全件について、候補データが保持していた形状・個数・固有名詞・歴史的経緯・法的根拠・統計年・出典・確認状況のいずれも、スキーマ変換や文章の自然化によって失われていないことを確認した。**

## 3. strict検証警告

| | 件数 |
|---|---|
| 第17弾終了時点（基準） | 884 |
| 第18弾後 | **954** |
| 差分 | **+70** |

新規10か国は1か国あたり7件（catchphrase/introduction/basicInfo/flagMeaning/trivia/foodCulture/heritageStatus。10か国全てが `confirmed_partial` のまま登録。モナコ・モルディブの `worldHeritageTotal=0` も含め、heritageStatus自体は全10か国にフィールドが存在するため警告減免の対象国はなし）で、10×7=70が差分と完全に一致することを確認した。既存171件側の警告件数は変化していない（通常モードは181件全件で異常なし）。

## 4. 既存171件・保護対象ファイルの維持確認

- 既存171件のプロフィール・メタデータを実装前にJSONとして保存したベースラインと、実装後のファイルから同じ171件分を再抽出して deep-equal 比較 → **profile 171件・sources 171件とも差分0**。
- 保護対象ファイル一式（`css/`, `assets/`, `js/`直下のうち `encyclopedia-profiles*.js` を除く全ファイル, `index.html`）のSHA256を実装前後で比較 → **1,932ファイル、差分0**（PR #180マージ後の値そのまま維持。第17弾の値と一致しており、ファイル集合の追加・削除・移動もなし）。

## 5. テスト結果

### 5.1 図鑑専用テスト

`tests/playwright_encyclopedia_profile_pilot.test.js`：**2395/2395 成功**（単体実行、150秒タイムアウト内）。

今回追加した主なテスト：

- **テスト53**：新規10か国について、名称・首都・地域・キャッチコピー表示・基本情報4項目・言語表記・通貨名/通貨コード表記・国旗の意味表示・豆知識件数・食文化表示・世界遺産掲載件数を機械的に検証（10か国×12項目）。南アフリカについては追加で、2023年に加わった南アフリカ手話を含む12公用語すべてが言語欄に表示されることを個別にアサート。
- **テスト54**：第1〜17弾の回帰確認（アイスランドの世界遺産3件、アンゴラの国旗の意味表示、スイスの正方形国旗クラス、ブータンの「第1条第8項」引用、ベリーズの scorn-of-the-earth の記述、ボスニア・ヘルツェゴビナの「希望を象徴する太陽」の記述、マレーシアの世界遺産3件）が本弾実装後も引き続き表示されることを個別にアサート。

### 5.2 関連機能テスト

| テスト | 結果 |
|---|---|
| `encyclopedia_area_format_logic.test.js` | 54/54 成功 |
| `playwright_encyclopedia_smoke.test.js` | 17/17 成功 |
| `trophy_encyclopedia_logic.test.js` | 46/46 成功 |
| `trophy_encyclopedia4_logic.test.js` | 49/49 成功 |
| `playwright_encyclopedia4_trophies_ui.test.js` | 50/50 成功 |

いずれも件数・内容とも既存から変化なし。

### 5.3 全体回帰テスト

実装コミット `74917f8` に対して121ファイルを並列度2で実行（総実行時間1024.2秒）。

**結果：116/121 成功、失敗5件。新規リグレッションは0件。**

| 失敗ファイル | 種別 | 判定 |
|---|---|---|
| `playwright_afghanistan_wakhan_gap_fix.test.js` | exit 1 | 既知の不具合（第14弾引き継ぎ以降、本弾の変更と無関係） |
| `playwright_hidden61_integration.test.js` | exit 1（14件中1件失敗：`getHiddenAwardedIdsThisPlay()`で#229の新規獲得を取得できない） | **今回新たに確認した既存不具合**（下記参照） |
| `playwright_nameframes_batch6.test.js` | exit 1（合計34成功/3失敗） | 既知の不具合 |
| `playwright_profile_basic.test.js` | exit 1（クラッシュ） | 既知の不具合 |
| `playwright_profile_migration_isolation.test.js` | exit 1（クラッシュ） | 既知の不具合 |

既知の不具合4件は全て再現した。一方、既知のフレーク3件（`playwright_map_uk_constituents.test.js`、`playwright_map_uk_labels_visibility.test.js`、`playwright_trophy_notify_pause_resume_final_check.test.js`）は**本ラウンドでは全てPASS**した（フレークの性質上、実行ごとに結果が変動すること自体が既知の挙動であり、新規不具合ではない）。

**`playwright_hidden61_integration.test.js` は、第1〜17弾のいずれの既知不具合・フレーク一覧にも含まれていなかった新しい失敗署名だったため、「実際のエラー署名を照合し、新規失敗を既知扱いしない」という方針に従い、以下の手順で本弾の変更との関係を精査した。**

1. 失敗したテスト本体（`tests/playwright_hidden61_integration.test.js`、343行）を確認したところ、世界図鑑（`ENCYCLOPEDIA_PROFILES`等）への参照は一切なく、隠しトロフィー#229（`getHiddenAwardedIdsThisPlay()`）に関するロジックのみを検証するテストだった。本弾の変更ファイル（`js/encyclopedia-profiles.js` / `js/encyclopedia-profiles-meta.js` / 図鑑専用テスト / `validation/area_decimal.py`）はこのテストから一切参照されない。
2. 実装コミット `74917f8` のworktreeで本テストを単独実行 → 全体回帰と同一の失敗（「テストA: getHiddenAwardedIdsThisPlay()で#229の新規獲得を取得できる」の1件のみ失敗、14件中13件成功）を再現。
3. 本弾の変更を一切含まない基準main（PR #180マージコミット `3238fa2`）に新規worktreeを作成し、同一テストを単独実行 → **全く同じ1件のみが同じ内容で失敗**（14件中13件成功）することを確認。

以上より、`playwright_hidden61_integration.test.js` の失敗は**本弾の変更に起因しない、基準mainに既に存在していた既存の不具合**であると結論づけた。本弾では修正を行わず（既存不具合の修正は対象外）、第18〜19弾以降の既知不具合リストおよび全198か国実装後の総合品質点検への引き継ぎ事項として記録する。

いずれの失敗も世界図鑑・ネームフレーム・プロフィール・地図・隠しトロフィー関連の既存不具合であり、図鑑データの変更がこれらのテストに影響する経路はない（本弾のコード差分は `js/encyclopedia-profiles.js` / `js/encyclopedia-profiles-meta.js` / 図鑑専用テスト / 新規追加の `validation/area_decimal.py` の4ファイルに限られる）。

### 5.4 構文・静的検査

- `node -c js/encyclopedia-profiles.js` / `js/encyclopedia-profiles-meta.js` / `validation/area_decimal.py`（Python構文はselftestの成功で確認） → 異常なし。
- `node tools/validate-encyclopedia-profiles.js`（通常） → 181/181 検証成功。
- `node tools/validate-encyclopedia-profiles.js --strict` → 954警告（上記3節参照）。
- `git diff --check` → 異常なし。

## 6. 独立面積検証（181件）

第16弾で確立し第17弾で改善した独立オラクル `validation/area_decimal.py`（本番JSソース原文から数値トークンを直接抽出、JavaScriptのNumber型・Pythonのfloat型を一切経由せず、Decimal精度60桁・ROUND_HALF_UPで計算。前弾の最終レビューで対象国IDをハードコードする代わりに`--new`引数を取るよう改善済み）を、同梱パッケージに含まれていたバイトのまま `validation/area_decimal.py` に版管理し、**計算処理・引数・既定値を一切変更せず**に使用した。

```
python3 -I validation/area_decimal.py --source js/encyclopedia-profiles.js \
  --actual actual_areas.csv --out area_validation_raw.csv --count 181 \
  --new fm,za,ss,mm,mx,mu,mr,mz,mc,mv
```

**結果：全181件PASS。**

- 全体最大誤差：**1.873%**（`si`／スロベニア、既存国・本弾の変更対象外）
- 新規10か国中の最大誤差：**0.955%**（`mc`／モナコ。面積2.08km²と極小国のため相対誤差率が他国より大きく出るが、2%以内の許容範囲）
- 日本（`jp`）：`exact_ratio = 1`、相対誤差 **0.00%**（厳密に0）

全181件の誤差は2%以内の許容範囲に収まっている。`area_validation.csv` の `area_km2_token` 列は、全10新規国について `batch18_candidate_checks.csv` の `area_km2_candidate` 列と完全一致することを確認した。CSV結合時は原数値・exact_ratio等をオラクルの出力そのまま文字列として保持し、再計算・再丸めは行っていない。

独立オラクルの自己テスト（`python3 -I validation/area_decimal.py --selftest`）も実行し、PASSを確認した。

## 7. 画面表示検証（724ケース）

全181か国×4画面幅（320/390/820/1280px、DPR1）＝724ケースを実測した。

**結果：724/724 PASS。** 全ケースでページエラー・コンソールエラー0件。`display_validation.csv` の `actual_area`/`actual_ratio` は `area_validation.csv` の対応行と全724ケースで完全一致することを確認した。181ユニークID×4幅=724の重複・欠落なしも確認済み。

## 8. スクリーンショット撮影（40枚）

第16弾最終レビューで確立した撮影タイミング修正（`.screen.active` のフェードインアニメーション完了待ち：opacity≥0.999をポーリング、`document.fonts.ready`、国旗画像の`complete && naturalWidth>0`待ち、50ms安全マージン後の再チェック）を第17弾に続き本弾の撮影スクリプトにも組み込んだ（本番UI・CSSは無変更）。

新規10か国×4画面幅＝40枚を撮影し、全てPNGの実ピクセル幅が対象の画面幅（320/390/820/1280）と一致することを確認した（40枚全件をIHDRヘッダから直接検証）。

代表例として南スーダン（`ss`）の赤色見本について、4画面幅それぞれで実際のDOM上のCSS背景色（`rgb(220, 38, 38)` = `#dc2626`）と撮影済みスクリーンショットの該当ピクセル値を実測し、**4幅すべてで完全一致**することを確認した（色の意図しない変化なし）。

## 9. 成果物ZIP整合性

`batch18_screenshots_deliverable.zip`（総45ファイル、ハッシュ対象44ファイル）を独自検証スクリプトで検証：

- ZIP内の実ファイル数：45（PNG40 + area_validation.csv + display_validation.csv + screenshot_manifest.csv + README.md + SHA256SUMS）
- `sha256sum -c SHA256SUMS`：44/44 OK
- `area_validation.csv`：181データ行、全件`verdict=PASS`、新規10か国ID・日本(jp)の存在確認、`commit_sha`列が単一値（`74917f8...`）で統一
- `display_validation.csv`：724データ行、全件`verdict=PASS`、(country_id, viewport_width)の重複・欠落なし
- `screenshot_manifest.csv`：40データ行、新規10か国のIDと完全一致
- PNG実寸：40枚全件、IHDRの実ピクセル幅が`viewport_width`/`pixel_width`列と一致

## 10. 今回修正しなかった事項（対象外・継続）

- 既知の不具合4件・フレーク3件の修正、専用テストの分割・高速化：本弾の対象外（指示どおり）。
- **新たに確認した既存不具合**：`playwright_hidden61_integration.test.js`（「テストA: getHiddenAwardedIdsThisPlay()で#229の新規獲得を取得できる」が失敗。本弾の変更を含まない基準main `3238fa2` でも同一内容で再現することを確認済み。世界図鑑と無関係な隠しトロフィー#229のロジックの既存不具合。第19弾以降の既知不具合リストおよび総合品質点検へ引き継ぐ）。
- SIX ISO 4217 List One原本の直接取得・照合：2026-12-15時点で取得不能のまま。本弾も二次資料（IBAN.com一覧）による照合にとどまり、原本との直接照合は未実施。
- 既存16遺産の個別ページ全件・全日本語定訳の新規再調査、全60件（豆知識30+食文化30）の個別一次資料照合：従来の出典・注記を維持し、全面的な再調査は行っていない。
- モナコの面積集計範囲差（外務省2.02km² vs 現地統計・EEAS 2.08km²）の確定的な理由：未確定のまま（候補データ自身が明記した既知の差異）。
- 既存171件の再調査・修正：本弾では行っていない（対象外）。

以上は、全198か国実装完了後に実施予定の総合品質点検へ引き継ぐ。

## 11. マージについて

本報告書作成時点でコード・データ・検証結果に矛盾や未解決の異常はなく、技術的な検証基準（既存171件完全維持、保護対象ファイル差分0、通常/strict静的検証、専用・関連テスト、独立面積検証181件、724ケース表示検証、40枚撮影、ZIP整合性）はすべて満たしている。ただし、**マージの最終判断はユーザーが行うものであり、本報告書の提出をもって自動的にマージすることはない。**

## 12. 変更ファイル一覧

```
js/encyclopedia-profiles.js
js/encyclopedia-profiles-meta.js
tests/playwright_encyclopedia_profile_pilot.test.js
validation/area_decimal.py（新規追加。独立面積検証オラクルの永続版管理）
world_encyclopedia_batch18_implementation_report.md（本報告書、本PRに同梱）
```

## 13. PR情報

| 項目 | 値 |
|---|---|
| PR番号 | #181 |
| URL | https://github.com/twataru0129-dot/-/pull/181 |
| ブランチ | `claude/world-encyclopedia-batch18` |
| 最新コミット | 本コミット（PR情報を追記したドキュメントのみの更新。コード・データは `74917f8` のまま変更なし） |

マージはユーザーが行います。本PRはレビュー待ちの状態です。
