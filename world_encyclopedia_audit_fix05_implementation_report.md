# 世界図鑑・全216件 総合品質点検 修正第5弾(通貨・ISO 4217) 実装報告書

## 0. 概要

本ラウンドは総合品質点検第4段階の第5弾として、添付ZIP(`world_encyclopedia_audit_fix05.zip`)の確定データ(`data_patch.json`、8操作)のみを適用した。再調査・未確認情報の追加・独自補完は行っていない。

- 開始条件: PR #193マージ後の`origin/main`(`9cf45c47320cab3749431b2a22aab4a9a826771d`)を基準に、新規ブランチ`claude/world-encyclopedia-audit-fix05`を作成。
- SHA256SUMS: ZIP内7ファイルすべて一致(OK)。
- `verify_patch.py before`: `PASS before: 216 records; 8 field operations`(旧値との不一致なし、競合なし)。

## 1. 実装範囲(8操作)

| # | document | id | path | 内容 |
|---|----------|----|------|------|
| 1 | profiles | bt | `basicInfo` | `currenciesNote`新設(インド・ルピーの実用上の受入れを既存BTN表示に補足。INRを同格の法定通貨として列挙しない) |
| 2 | profiles | na | `basicInfo.currencies` | 南アフリカ・ランド(ZAR)を既存NADに追加 |
| 3 | profiles | sz | `basicInfo.currencies` | 南アフリカ・ランド(ZAR)を既存SZLに追加 |
| 4 | metadata | bt | `fields.basicInfo.subfields.currencies` | 出典更新(ブータン王立通貨庁2025年外国為替規則第13条、カナダ政府渡航案内、SIX List One) |
| 5 | metadata | sz | `fields.basicInfo.subfields.currencies` | 出典更新(エスワティニ中央銀行Currency、中央銀行50周年資料、SIX List One) |
| 6 | metadata | na | `fields.basicInfo.note` | 通貨点検結果の追記(2026-12-23、ナミビア中央銀行公表資料) |
| 7 | metadata | curacao | `fields.basicInfo.subfields.currencies` | 出典更新(中央銀行PB2025-008本文、SIX List One) |
| 8 | metadata | hawaii | `fields.basicInfo.subfields.currencies` | 出典更新(米国法典31 USC §5103、SIX List One) |

すべて`status`は`confirmed_partial`を維持(格上げ・格下げなし)。

## 2. 検証結果

### 2.1 機械的verify_patch

```
verify_patch.py after profiles_after.json metadata_after.json --baseline baseline_profiles.json baseline_metadata.json
PASS after: 216 records; 8 field operations
```

8操作すべての新値一致、および216件×2ファイルの対象外完全一致(無許可の変更が一切無いこと)を確認。

### 2.2 構文・静的検証

- `node --check`: 両ファイルともエラーなし。
- `tools/validate-encyclopedia-profiles.js`(normal): エラー0。
- `tools/validate-encyclopedia-profiles.js --strict`: **1127件(修正前と完全に同数)**。`git stash`で修正前の出力を再生成し、修正後の出力とバイト単位で比較した結果、**完全に同一(差分0)**。今回の8操作がいずれも既存のstrict検証対象フィールド(status関連等)に触れていないことを裏付けている。

### 2.3 独立期待値(currency_expectations.json)との全216件照合

本番JSON(`profiles_after.json`)の`basicInfo.currencies`・`currenciesNote`を、独立に提供された`currency_expectations.json`の全216件と機械比較。

- 不一致: **0件**
- 通貨カードを持つ件数: **213件**(非掲載3件: antarctica/kas/sol)
- 通貨配列の総項目数: **220件**(修正前218件から、na/szへのZAR追加分+2)
- 一意のISOコード種類数: **148種類**(変更なし、ZARは既存国で既に使用済みのコード)

すべてREADMEの予告値と完全一致。

### 2.4 実DOM表示検証(専用テスト)

新規作成`tests/playwright_encyclopedia_audit_fix05_currency.test.js`(独立期待値を埋め込み、production codeのフォーマット関数は使わず同じ書式規則をテスト自身で独立に適用):

- テスト1: 全216件を390px幅で開き、通貨カードの有無・値テキスト(名称（コード）を全角読点で連結)・補足(currenciesNote)の有無・重複なしを照合。横オーバーフロー・画像読み込み失敗・console/pageerrorも確認。
- テスト2: 代表14件(bt/na/sz/ls/ps/lr/curacao/hawaii/cyn/sol/antarctica/kas/jp/fo)を320/820/1280px幅でも追加確認。
- テスト3: 画面遷移時の残留確認(bt「カード+補足あり」→antarctica「非掲載」→na「カードのみ」→sol「非掲載」→fo「カード+補足あり」の順)。

**結果: 1095件中1095件成功、失敗0件。**

### 2.5 関連既存テスト

既存テストのうち通貨表示に関係するもの(bt/na/sz/curacao/hawaiiを個別のテストidとして参照しているものは無いことを事前にgrepで確認)を実行:

| テスト | 結果 |
|---|---|
| `playwright_encyclopedia_profile_pilot.test.js` | 2875/2875 成功 |
| `playwright_encyclopedia_special02_fixture_safety.test.js` | 37/37 成功 |
| `playwright_encyclopedia_audit_fix01.test.js` | 57/57 成功 |
| `playwright_encyclopedia_smoke.test.js` | 17/17 成功 |

指示どおり全216件×4幅・全体回帰テストの全面実行は今回行っていない(修正集約後の最終確認で一括実施予定)。

### 2.6 保護対象の確認

```
git diff --stat origin/main
 js/encyclopedia-profiles-meta.js | 27 ++++++++++++++++-----------
 js/encyclopedia-profiles.js      |  7 ++++---
```

変更ファイルは指定の2データファイルのみ(+新規テストファイル1件)。共通JS/CSS、国一覧マスター、国旗SVG、面積表示処理、既存クイズ・トロフィー・プロフィール・ランキング・セーブ処理は無変更。

## 3. スクリーンショット

指定どおり、bt/na/szの390px・320px、代表curacao/solの390pxのみ撮影(8枚)。表示に変化のあるのはbt/na/szの3か国のみ(curacao/hawaiiはメタデータのみの変更のため画面表示は無変化)。

- `bt_390.png` / `bt_320.png`: 「通貨」カードに「ニュルタム（BTN）」+新設のcurrenciesNote
- `na_390.png` / `na_320.png`: 「ナミビア・ドル（NAD）、南アフリカ・ランド（ZAR）」(補足なし)
- `sz_390.png` / `sz_320.png`: 「リランゲニ（SZL）、南アフリカ・ランド（ZAR）」(補足なし)
- `curacao_390.png`: 「カリブ・ギルダー（XCG）」(表示変化なし、確認用)
- `sol_390.png`: 通貨カード非掲載(変更なし、確認用)

いずれも横オーバーフロー・文字切れなし。

## 4. 未検証事項・残存課題(READMEに明記された限界をそのまま引き継ぐ)

- 全216件の現行法令全文を今回すべて再確認したわけではない(第2段階SIX List One 2026-09-17版の照合記録を継承)。
- SIX List Oneの最新XMLは今回も直接再取得できていない。
- ps/xk/lr/cyn/solについては、fix01で確立した確認状況をそのまま継承している。
- HTG/USD、ソマリランドの通貨に関する既存の保留事項は維持。
- 既知の回帰テスト不具合(5件)・フレーク(3件)は本ラウンドの対象外(前回までの分類を継続)。

## 5. 最新コミット・PR

- ブランチ: `claude/world-encyclopedia-audit-fix05`
- 基準コミット: `9cf45c47320cab3749431b2a22aab4a9a826771d`(PR #193マージ)
- 本ラウンドの変更: `js/encyclopedia-profiles.js`、`js/encyclopedia-profiles-meta.js`、`tests/playwright_encyclopedia_audit_fix05_currency.test.js`(新規)
- PR: 本報告書と同時に新規作成(URLは提出時に追記)

マージ・公開は行っていない。ユーザーの明示的な許可を待つ。
