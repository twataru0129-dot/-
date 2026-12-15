# 世界図鑑モード強化 第10弾 実装報告書

## 0. 概要

世界国旗クイズの世界図鑑モードに、新たに10か国・地域(No.92〜101)を追加した。
拡張図鑑登録数は **91件 → 101件**。

- ブランチ: `claude/world-encyclopedia-batch10`
- 基準コミット(origin/main): `d862fc04ae20f56500936804345f679ef3eaf28f`
  (PR #172「世界図鑑第9弾」のマージコミット)
- 対象国: セルビア(rs)・セントクリストファー・ネービス(kn)・セントビンセント・グレナディーン(vc)・
  セントルシア(lc)・ソマリア(so)・ソロモン諸島(sb)・タイ(th)・台湾(tw)・タジキスタン(tj)・タンザニア(tz)

## 1. 実装前の確認

### 1.1 PR #172 / PR #171 のマージ確認

```
$ gh api repos/twataru0129-dot/-/pulls/172 --jq '{merged, merged_at, merge_commit_sha}'
{"merged":true,"merged_at":"2026-12-15T13:08:10Z","merge_commit_sha":"d862fc04ae20f56500936804345f679ef3eaf28f"}
```

- PR #172(第9弾)はマージ済み。マージコミット `d862fc0` を本弾の基準とした。
- `git merge-base --is-ancestor 7522b176aa447b5ea23d3da729fe2bcfc4a9a77a origin/main` が成功(exit 0)し、
  PR #171(面積表示統一)の変更も祖先に含まれていることを確認した。

### 1.2 既存91件の登録数確認

- `ENCYCLOPEDIA_PROFILES` / `ENCYCLOPEDIA_PROFILE_SOURCES` のキー数をNode(vmサンドボックス)で機械的にカウントし、
  いずれも91件であることを確認した。
- `node tools/validate-encyclopedia-profiles.js` も実装前にクリーンな状態(異常なし)であることを確認済み。

### 1.3 新規ブランチ・worktree

- `/tmp/claude-0/ency-batch10-wt` を `origin/main`(`d862fc0`)から新規作成し、
  PR #172のブランチ(`claude/world-encyclopedia-batch09`)を再利用していない。

## 2. 対象10か国の国名・ID・画像対応

添付ZIP(`world_encyclopedia_batch10_implementation.zip`)の`reference_v4/world_encyclopedia_batch10_handoff_v4.json`
(ステージング用データ、実装スキーマそのものではない)を一次データ源とし、以下をすべて`js/countries.js`(国一覧マスター)と
`assets/flags/{id}.svg`の実ファイルに照合した。

| No. | id | 国名(マスター) | 英語名 | 首都(マスター) | 地域(マスター) | 国旗SVG |
|---|---|---|---|---|---|---|
| 92 | rs | セルビア | Serbia | ベオグラード | ヨーロッパ | 存在(181,634byte、国章を含む高詳細SVG) |
| 93 | kn | セントクリストファー・ネービス | Saint Kitts and Nevis | バセテール | 北アメリカ・中央アメリカ・カリブ | 存在(796byte) |
| 94 | vc | セントビンセント・グレナディーン | Saint Vincent and the Grenadines | キングスタウン | 北アメリカ・中央アメリカ・カリブ | 存在(429byte) |
| 95 | lc | セントルシア | Saint Lucia | カストリーズ | 北アメリカ・中央アメリカ・カリブ | 存在(352byte) |
| 96 | so | ソマリア | Somalia | モガディシュ | アフリカ | 存在(483byte) |
| 97 | sb | ソロモン諸島 | Solomon Islands | ホニアラ | オセアニア | 存在(940byte) |
| 98 | th | タイ | Thailand | バンコク | アジア | 存在(284byte) |
| 99 | tw | 台湾 | Taiwan | 台北 | アジア | 存在(2,499byte) |
| 100 | tj | タジキスタン | Tajikistan | ドゥシャンベ | アジア | 存在(1,843byte) |
| 101 | tz | タンザニア | Tanzania | ドドマ(`capitalNote`: 商業の中心地はダルエスサラーム) | アフリカ | 存在(548byte) |

v4データの`id`/`name`/`englishName`/`capital`/`region`は全10件マスターと完全一致。不一致・番号重複・画像対応の疑義はなかった。

## 3. 実装方式とデータ変換

v4ステージングデータ(`trivia[].{title,description,source}`、`food[].{name,description,source}`、
`flagMeaning[].{label,description,evidence,source}`、`languages[]`(注記付き文字列)、`worldHeritage.status`(`registered`/`none`/`not_applicable`))を、
既存の本番スキーマ(`js/encyclopedia-profiles.js`の`catchphrase`/`introduction`/`basicInfo`/`flagMeaning.items[].{color?,text}`/
`trivia`(フラット配列)/`foodCulture`(結合文字列)/`heritageStatus`/`heritageSites`)へ手作業で変換した。

- `basicInfo.area.km2`には外務省基礎データの原数値のみを登録し、v4の`japanAreaRatio`(古い日本面積377,975km²基準の値)は
  **一切使用していない**。表示文字列はPR #171で確立した共通処理(`formatAreaDisplay`/`formatAreaRatio`)が自動生成する。
- `flagMeaning`はv4の`evidence`タグ(「政府説明」「歴史的解釈」「旧World Factbookの解説」等)を踏まえ、確度の低い項目には
  「〜とされる」「〜という解釈がある」等の留保表現を付けて転記した。単色の意味は`color`付き項目、図柄・形状の説明は`color`なしの
  `text`項目として分離した(既存の表示仕様どおり)。
- `trivia`はv4の3件をすべてフラットな文字列配列として採用(`title`は本文に統合、`source`はメタデータへ移動)。
- `foodCulture`はv4の2件を「名称(説明)、名称(説明)。」の単一結合文字列に変換した。

### 3.1 言語表記(公用語/国語等)の個別調査

今回特に精査を指示された6か国(so/sb/th/tw/tj/tz)について、Web検索で一次資料(各国憲法・法律)を確認し、v4のラベルを
必要に応じて修正した。詳細は`js/encyclopedia-profiles-meta.js`の各国`basicInfo.note`に出典とともに記録している。

| id | 採用した表記 | 根拠・備考 |
|---|---|---|
| so | ソマリ語(公用語)、アラビア語(第二言語) | 2012年暫定憲法第5条。同条はアラビア語を「第二公用語」ではなく「第二言語」と規定しており、v4の表記を訂正した。 |
| sb | 英語(公用語)、ピジン語(共通語) | 1978年憲法本文に明文の宣言条項は確認できなかったが、裁判所・国会議事規則の英語使用規定とEthnologue等の複数資料に基づき「公用語」と記載。憲法上の明文根拠は未確定である旨をメタデータに明記。 |
| th | タイ語(タグなし) | 現行憲法に言語条項が見当たらないとする学術資料があり、v4同様「公用語」のタグを付けずに記載。1939年の国家慣行通達を実務上の根拠として注記。 |
| tw | 中国語(華語)、台湾語、客家語、先住民族の諸言語、台湾手話 | **【2026-12-15訂正】** 旧版の本行では「中国語は同法が列挙する国家語言に明示的に含まれない」と記載していたが誤りだった。正しくは、2019年施行の国家語言発展法第3条は特定の言語を法律上列挙しておらず(「台湾の各固有族群が使用する自然言語および台湾手話」という一般的な定義のみ)、台湾文化部の公開資料に基づくとこの定義に中国語(華語)も含まれる。法律上はすべての国家語言が対等に扱われ、特定の言語を法的な「公用語」と定める規定はない。中国語(華語)の「事実上の共通語」という性格は法的地位ではなく社会的実態として別途注記した。 |
| tj | タジク語(公用語)、ロシア語(民族間交流言語) | 憲法第2条。英訳は「international communication」「interethnic communication」の2通りが存在するが、原文に近いとする複数資料に基づき「民族間交流言語」を採用。 |
| tz | スワヒリ語(国語)、英語(公用語) | 1977年憲法本文に言語条項が見当たらないとする資料があり、外務省基礎データの表記に合わせて記載しつつ、憲法上の明文規定ではなく実務上の位置づけである旨をメタデータに明記。 |

### 3.2 台湾の世界遺産(heritageStatus)の扱い【重要】

台湾はUNESCO世界遺産条約の枠組み外にあり、世界遺産委員会への正式な登録対象外(v4の`worldHeritage.status: "not_applicable"`)。
これは「世界遺産が0件であることを確認済み(`none_confirmed`)」とは意味が異なるため、以下の方針で対応した。

- 既存の`tools/validate-encyclopedia-profiles.js`は`heritageStatus`を`"listed"`/`"none_confirmed"`の2値しか受け付けない
  (共通処理・バリデータのスキーマ自体は**変更していない**)。
- 台湾の`heritageStatus`フィールドは**意図的に未指定のまま**とした。これにより`js/encyclopedia.js`の`renderHeritage()`が
  既存仕様どおり「未確認(heritageStatus未指定)」として世界遺産セクション自体を非表示にする(0件や未確認とは断定しない、
  既存の設計意図に合致する表示)。
- バリデータの`--strict`モードでは、未指定フィールドに`omittedFields`で理由が記録されていれば警告(非ブロッキング)に
  降格される既存の仕組みを利用し、`ENCYCLOPEDIA_PROFILE_SOURCES.tw.omittedFields.heritageStatus`に上記の理由を記録した。
  この結果、通常モード・strictモードいずれも「異常は見つかりませんでした」で正常終了する。
- テスト(テスト37[tw])で、`heritageHidden === true`(セクション自体が非表示)であることを明示的に確認し、
  `none_confirmed`の「ありません」表示(vc/soで使用)とは区別されていることを検証した。

## 4. 変更ファイル一覧

```
$ git diff --stat origin/main
 js/encyclopedia-profiles-meta.js                             | 342 +++++++++++++++++
 js/encyclopedia-profiles.js                                  | 325 +++++++++++++++
 tests/playwright_encyclopedia_profile_pilot.test.js           |  63 +++-
 3 files changed, 729 insertions(+), 1 deletion(-)
```

- `js/encyclopedia-profiles.js` / `js/encyclopedia-profiles-meta.js`: 既存91件に対する削除行は**0行**(純粋追記)。
- `tests/playwright_encyclopedia_profile_pilot.test.js`: 削除1行(登録件数アサーション `91` → `101`)、残りは追記
  (テスト37: 第10弾10か国の内容検証、テスト38: 第1〜9弾・PR #171共通処理の回帰確認)。
- `js/encyclopedia.js`・`js/countries.js`・`css/`配下・既存91か国のデータ・共通UI・トロフィー・プロフィール・
  ランキング・シェア機能の関連ファイルは**差分0行**(`git diff origin/main`で機械的に確認)。

## 5. 面積表示(PR #171共通処理)の検証結果

`basicInfo.area.km2`の原数値のみを登録し、表示文字列・比率は既存の`formatAreaDisplayForTest`/`formatAreaRatioForTest`で
機械的に検証した(すべてPR #171の許容誤差2%以内)。

| id | km2(原数値) | 面積表示 | 日本との比較表示 | 原数値からの正確な比率 | 表示上の相対誤差 |
|---|---|---|---|---|---|
| rs | 77,474 | 約7.75万km² | 約1/4.9 | 0.204972 | 0.43% |
| kn | 260 | 約260km² | 約1/1,450 | 0.000688 | 0.26% |
| vc | 390 | 約390km² | 約1/970 | 0.001032 | 0.09% |
| lc | 620 | 約620km² | 約1/600 | 0.001640 | 1.61% |
| so | 638,000 | 約63.8万km² | 約1.69倍 | 1.687948 | 0.12% |
| sb | 28,900 | 約2.89万km² | 約1/13 | 0.076460 | 0.61% |
| th | 510,000 | 約51万km² | 約1.35倍 | 1.349300 | 0.05% |
| tw | 36,000 | 約3.6万km² | 約1/10.5 | 0.095245 | 0.01% |
| tj | 142,600 | 約14.3万km² | 約1/2.7 | 0.377275 | 1.83% |
| tz | 945,000 | 約94.5万km² | 約2.5倍 | 2.500174 | 0.01% |

全10件とも0・NaN・Infinityなどの異常値はなく、最大誤差はタジキスタンの1.83%(許容2%以内)。

## 6. テスト結果

| テスト | 結果 |
|---|---|
| 静的検証(通常モード) | 101件/101件、異常なし |
| 静的検証(`--strict`) | 異常なし(`confirmed_partial`ステータスの警告のみ。全既存国と同様の想定内警告。台湾`heritageStatus`未指定は`omittedFields`記録により警告へ降格) |
| 世界図鑑専用テスト(`playwright_encyclopedia_profile_pilot.test.js`) | **1369/1369成功**(第9弾までの1241件に、テスト37・38の新規128件を追加) |
| 世界図鑑スモークテスト(`playwright_encyclopedia_smoke.test.js`) | 17/17成功 |
| 世界図鑑トロフィーUIテスト(`playwright_encyclopedia4_trophies_ui.test.js`) | 50/50成功 |
| 面積表示ロジックテスト(`encyclopedia_area_format_logic.test.js`) | 54/54成功(コード変更なしのため不変) |
| 世界図鑑トロフィーロジックテスト(`trophy_encyclopedia_logic.test.js`) | 46/46成功 |
| 世界図鑑トロフィーロジックテスト4(`trophy_encyclopedia4_logic.test.js`) | 49/49成功 |
| 全体回帰テスト(`npm test`, 121ファイル) | **115/121成功**、新規不具合なし(下記参照) |

### 6.1 全体回帰テストの失敗6件と基準mainとの比較

6件の失敗すべてについて、`origin/main`(`d862fc0`)の**クリーンな別worktree**で同一テストを単独実行し、
今回の変更前から同一条件で再現することを確認した(前回ラウンドの判定を鵜呑みにせず、今回改めて再検証した)。

| ファイル | 本ブランチでの全体回帰結果 | clean main単独実行結果 | 判定 |
|---|---|---|---|
| `playwright_afghanistan_wakhan_gap_fix.test.js` | 8/9失敗 | 8/9失敗(同一箇所で同一失敗) | 既知の不具合(本弾と無関係) |
| `playwright_map_uk_constituents.test.js` | タイムアウト(150s) | 単独実行で76/76成功 | 並列負荷限定のタイムアウト(フレーク) |
| `playwright_map_uk_labels_visibility.test.js` | タイムアウト | 単独実行で27/27成功 | 並列負荷限定のタイムアウト(フレーク) |
| `playwright_nameframes_batch6.test.js` | 34/37(3件失敗) | 34/37(同一3件が失敗) | 既知の不具合(フォントサイズ、本弾と無関係な別機能) |
| `playwright_profile_basic.test.js` | 失敗(`#screen-profile-select.active`待機タイムアウト) | 同一エラーで失敗 | 既知の不具合(本弾と無関係) |
| `playwright_profile_migration_isolation.test.js` | 失敗(同上) | 同一エラーで失敗 | 既知の不具合(本弾と無関係) |

いずれも本弾(世界図鑑データの追加)に起因する新規不具合ではないことを確認した。

## 7. 画面幅別の表示確認(40ケース)

対象10か国 × 4画面幅(320px・390px・820px・1280px)=40ケースをPlaywrightで機械的に撮影し、目視確認した。

- 全40ケースでコンソール/ページエラー 0件。
- 320px幅でも横方向のオーバーフロー・文字切れなし(公用語欄・面積比較表記の改行も自然)。
- 820px・1280px幅では、世界遺産カードが掲載件数(1〜3件)に応じて列数が自動調整される(PR #162で確立した仕様)ことを確認。
- 台湾(tw)の詳細画面で世界遺産セクション自体が表示されない(§3.2のとおり設計意図に合致)ことをスクリーンショットで確認。
- セントビンセント・グレナディーン(vc)・ソマリア(so)は「登録されている世界遺産はありません」の既存表示(`none_confirmed`)が
  正しく表示されることを確認。
- 既存91か国への影響なし(テスト38で、アイスランド・アンゴラ・カーボベルデ・スイス・赤道ギニアの表示を回帰確認済み)。

スクリーンショット一式(40枚、`{width}px/{displayOrder}_{id}_{width}px.png`の命名規則)を
`world_encyclopedia_batch10_screenshots.zip`としてまとめて提出する。

## 8. 既存機能への影響確認

- `git diff origin/main`で、既存91か国のデータ・共通UI(CSS)・国一覧マスター(`js/countries.js`)・
  共通処理(`js/encyclopedia.js`)・面積表示統一処理(PR #171)・トロフィー・プロフィール・ランキング・シェア機能に
  関わるファイルがすべて**無変更(差分0行)**であることを機械的に確認した。
- トロフィー総数424種類・ネームフレーム総数100種類は本弾の対象外であり、変更していない。

## 9. 未確認事項・残課題

- 言語の公用語/国語ステータスについて、so・tj以外(sb・th・tw・tz)は、現行の各国憲法「本文」そのものを直接取得して
  全文確認したわけではなく、Web検索で得られた学術資料・政府系サイトの引用・要約を根拠としている。特にsb(ソロモン諸島)の
  英語公用語規定とtz(タンザニア)の言語条項については、憲法本文の明文根拠を直接確認できておらず、実務上の位置づけとして
  記載している旨をメタデータに明記した。
- セルビア(rs)のUNESCO世界遺産総数5件にはコソボ所在の資産が含まれるが、代表例として掲載した3件はすべてセルビア共和国領内の
  物件に限定した(コソボ所在資産の帰属表記そのものには今回踏み込んでいない)。
- 国旗SVGの実物デザイン(特にセルビアの国章)は目視で確認したが、専門機関の技術仕様書との画素単位の照合までは行っていない。
- v4データが提供していた個別の出典URL(豆知識・食文化)は`js/encyclopedia-profiles-meta.js`の各国ノートに転記したが、
  全URLへの実アクセスによる内容再確認(リンク切れ確認等)までは行っていない。

## 10. PR情報

- ブランチ: `claude/world-encyclopedia-batch10`
- 基準コミット: `d862fc04ae20f56500936804345f679ef3eaf28f`(origin/main、PR #172マージ済み)
- 最新コミット: `ca7aa9eae3e72b83e81a5623de4dfd21b0ab5e12`
- PR: [#173](https://github.com/twataru0129-dot/-/pull/173) `feat: add world encyclopedia batch 10 (countries 92-101)`

マージは行っていない。ユーザーの明確な許可があるまでマージ・本番公開は行わない。
