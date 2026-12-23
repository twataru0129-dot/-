# 世界図鑑・全216件 総合品質点検 修正第6弾(人口・面積・統計対象範囲) 実装報告書

## 0. 概要

本ラウンドは総合品質点検第4段階の第6弾として、添付ZIP(`world_encyclopedia_audit_fix06.zip`)の確定データ(`data_patch.json`、17操作)のみを適用した。再調査・独自補完は行っていない。

- 開始条件: PR #194マージ後の`origin/main`(`0ef81f94a7e31073832f3731e2a8095e2242c5a0`)を基準に、新規ブランチ`claude/world-encyclopedia-audit-fix06`を作成。
- SHA256SUMS: ZIP内9ファイルすべて一致(OK)。
- `verify_patch.py before`: `PASS before: 216 records; 17 field operations`(旧値との不一致なし、競合なし)。

## 1. 実装範囲(17操作、対象7か国)

| document | id | path | 内容 |
|---|---|---|---|
| profiles | cn | population | `note`新設(中国本土2025年末人口、香港・マカオ・台湾等を含まない) |
| metadata | cn | note | 本文確認結果の追記(統計公報脚注1,5、対象範囲の明示) |
| profiles | md | population | `note`新設(ドニエストル川左岸・ベンデル市等を除く) |
| profiles | md | area | `note`新設(国全体の面積、人口とは集計範囲が異なる) |
| profiles | ru | population | `note`新設(世界銀行推計、クリミアを含まない) |
| profiles | ru | area | `note`新設(国連統計2023年、人口とは別の統計) |
| metadata | ru | area.note | UNData脚注bの確認結果追記、領域定義未確定の旨を明記 |
| profiles | ma | population | `note`新設(世界銀行推計、西サハラを含まない) |
| profiles | ma | area | `note`新設(西サハラを含まない) |
| metadata | ma | population(全体置換) | 世界銀行方法論3.4節の確認結果、URL追加 |
| profiles | fr | area | `note`新設(本土のみ、海外県を含まない) |
| metadata | fr | population.note | INSEE2026-09-24公表資料の確認結果追記 |
| metadata | fr | area.note | 外務省基礎データの直接確認結果追記、共通処理変更不要の旨 |
| profiles | no | area | `note`新設(本土+スヴァールバル諸島等を含む概数) |
| metadata | no | note | ノルウェー統計局2026-01-26公表表1の確認結果追記 |
| profiles | pt | population | 約1,080万人→約1,141万人(2025年維持) |
| metadata | pt | population(全体置換) | rawValue 10804871→11405627、世界銀行国別ページ出典の追記 |

すべてのnote/area.note等はPR #171の面積表示統一仕様・既存の`population.note`/`area.note`描画機構(通常編でも利用可能)を利用し、共通処理・共通UIは変更していない。

## 2. 検証結果

### 2.1 機械的verify_patch

```
verify_patch.py after profiles_after.json metadata_after.json --baseline baseline_profiles.json baseline_metadata.json
PASS after: 216 records; 17 field operations
```

17操作すべての新値一致、および216件×2ファイルの対象外完全一致(無許可の変更が一切無いこと)を確認。

### 2.2 構文・静的検証

- `node --check`: 両ファイルともエラーなし。
- `tools/validate-encyclopedia-profiles.js`(normal): エラー0。
- `tools/validate-encyclopedia-profiles.js --strict`: **1127件(修正前と完全に同数)**。`git stash`で修正前の出力を再生成し、修正後の出力とバイト単位で比較した結果、**完全に同一(差分0)**。今回の17操作がいずれも既存のstrict検証対象フィールドに触れていないことを裏付けている。

### 2.3 独立面積算出(area_expected.py)

本番JSの数値トークンのみからDecimal/ROUND_HALF_UPで独立に再算出し、ZIP付属の`area_expectations.json`(実装前生成)と比較:

- 面積を持つ件数: **212件**(非掲載4件: tf/cyn/sol/kas)
- 独立算出結果とZIP付属`area_expectations.json`の不一致: **0件**(今回の17操作はkm2の生値自体を一切変更していないため完全一致)
- 全212件とも面積値・比較倍率とも相対誤差2%以内
- **最大面積相対誤差: 約0.962%、最大比較倍率相対誤差: 約1.873%**(README記載値と一致)
- 日本(jp)は比較文字列なし(約37.8万km²のみ)

### 2.4 実DOM表示検証(専用テスト、独立期待値population_area_expectations.jsonを全216件分そのまま埋め込み)

新規作成`tests/playwright_encyclopedia_audit_fix06_population_area.test.js`(独立期待値を埋め込み、production codeの出力を自己検証に使わない):

- テスト1: 全216件を390px幅で開き、人口・面積カードの有無・可視性(computed style+矩形サイズ)・値・補足(年/比較/注記の順序)・重複なしを照合。空欄カードの不在、横オーバーフロー・画像読み込み失敗・console/pageerrorも確認。
- テスト2: 代表18件(cn/fr/ma/md/no/pt/ru/uz/ec/eg/ee/jp/va/antarctica/tf/cyn/sol/kas)を320/820/1280px幅でも追加確認(合計270ケース、390pxは全216に含む)。
- テスト3: 画面遷移時の残留確認(cn「両方あり」→cyn「両方非掲載」→jp「両方あり、比較なし」→antarctica「人口は定住者なし、面積あり」→tf「人口は定住者なし、面積非掲載」の順)。

**結果: 3,796件中3,796件成功、失敗0件。**

### 2.5 関連既存テスト

| テスト | 結果 |
|---|---|
| `tests/encyclopedia_area_format_logic.test.js` | 54/54 成功 |
| `playwright_encyclopedia_profile_pilot.test.js` | 2875/2875 成功 |
| `playwright_encyclopedia_special02_fixture_safety.test.js` | 37/37 成功 |
| `playwright_encyclopedia_smoke.test.js` | 17/17 成功 |

cn/md/ru/ma/fr/no/ptをテストidとして個別に参照する既存の固定期待値は、人口・面積以外の項目(言語・通貨)のみを対象としていることを事前にgrepで確認済み(今回変更していない項目のため無影響)。全216件×4幅の総合DOM検証と全体回帰テストの全面実行は、指示どおり修正集約後に一括実施する(今回は未実施)。

### 2.6 保護対象の確認

```
git diff --stat origin/main
 js/encyclopedia-profiles-meta.js | 22 ++++++++++++----------
 js/encyclopedia-profiles.js      | 27 +++++++++++++++++----------
```

変更ファイルは指定の2データファイルのみ(+新規専用テスト1件)。共通JS/CSS、国一覧マスター、国旗SVG、面積表示処理、地域UI4タイプ、国旗・首都クイズ198件・地図クイズ、トロフィー、プロフィール、ランキング、セーブ処理は無変更。uz/ec/eg/eeの人口年・数値(fix01で対応済み)も再変更していない。

## 3. スクリーンショット

指定どおり、pt/cn/md/ru/ma/fr/noの390px、代表ru/fr/mdの320pxのみ撮影(10枚)。表示に変化のあるのはpt(人口値そのものが変化)と、cn/md/ru/ma/fr/no(補足注記の追加)。

- `pt_390.png`: 人口「約1,080万人」→「約1,141万人」に変化
- `cn_390.png`: 人口に「中国本土の2025年末人口。香港・マカオ・台湾などを含まない。」の補足が追加
- `md_390.png` / `md_320.png`: 人口・面積双方に統計対象範囲の補足が追加、横溢れなし
- `ru_390.png` / `ru_320.png`: 人口・面積双方に補足が追加
- `ma_390.png`: 人口・面積双方に「西サハラを含まない」の補足が追加
- `fr_390.png` / `fr_320.png`: 面積に「フランス本土のみ(海外県を含まない)」の補足が追加
- `no_390.png`: 面積に「本土とスヴァールバル諸島などを含む概数」の補足が追加

いずれも横オーバーフロー・文字切れなし。

## 4. 未検証事項・残存課題(READMEに明記された限界をそのまま引き継ぐ)

- 全216件の統計対象範囲・原典を今回すべて再確認したわけではない。
- 国連参照値との2%超差17件は出典間差として記録されており、表示誤差とは別物として継続管理する(ノルウェー以外は原数の置換を見送り)。
- 全216件×4幅の総合DOM検証・全体回帰テストは今回実施していない(修正集約後の最終確認で一括実施予定)。
- 既知の回帰テスト不具合5件・フレーク3件は本ラウンドの対象外(前回までの分類を継続)。

## 5. 最新コミット・PR

- ブランチ: `claude/world-encyclopedia-audit-fix06`
- 基準コミット: `0ef81f94a7e31073832f3731e2a8095e2242c5a0`(PR #194マージ)
- 本ラウンドの変更: `js/encyclopedia-profiles.js`、`js/encyclopedia-profiles-meta.js`、`tests/playwright_encyclopedia_audit_fix06_population_area.test.js`(新規)
- PR: 本報告書と同時に新規作成(URLは提出時に追記)

マージ・公開は行っていない。ユーザーの明示的な許可を待つ。
