# 世界図鑑 第15弾 最終レビュー報告書(マージ前)

- ブランチ: `claude/world-encyclopedia-batch15`
- PR: **#178** (https://github.com/twataru0129-dot/-/pull/178)
- 基準main: `ee1c2774d5db5ed4aafb03133aff74d9407f3b21`(PR #177マージコミット)
- 本ラウンドのコード変更コミット: **`0c91827999188bc9b3ec77c6bf2402be862b3a4c`**
- PR head(push後): `0c91827999188bc9b3ec77c6bf2402be862b3a4c`
- マージ: **未実施。ユーザーの明示的な許可があるまでマージ・本番公開・デプロイは行いません。**

`git diff --name-status 513718b 0c91827`(前ラウンドの最終コードコミット →
本ラウンド)の結果は、`js/encyclopedia-profiles.js`・
`js/encyclopedia-profiles-meta.js`の2ファイルと、前ラウンドの品質改善
報告書1件のみです。

---

## 1. ブータンの憲法条文番号の訂正

ご指摘いただいた一次資料(wipolex: https://www.wipo.int/wipolex/en/text/490652)
を確認し、「Dzongkha is the National Language of Bhutan.」は**第1条
(The Kingdom of Bhutan)第8項**であり、第8条はFundamental Duties
(基本的義務)という別内容の条文であることを確認しました。前ラウンドは
constituteproject.orgの見出し「Official or national languages」を条文
番号と誤認していたため、以下のとおり訂正しました。

- 画面表示用`officialLanguagesNote`: 「憲法第8条では、ゾンカ語を国語と
  定めています。」→「**憲法第1条第8項では、ゾンカ語を国語と定めています。**」
- `js/encyclopedia-profiles-meta.js`の該当`note`フィールド: 誤った条文
  番号・見出しに関する説明を訂正し、正しい一次資料URL・条文構成・訂正
  経緯を記録(URLは前ラウンドから変更なく同一資料を指している)。

ゾンカ語の国語としての分類(`confirmed`)自体は変更していません。

## 2. README.mdの旧記述の修正

成果物ZIP同梱の`README.md`「面積検証の方法」節に残っていた「production
`js/encyclopedia-profiles.js`から`String(km2)`で抽出した」という旧方式の
説明を、現行方式(本番JSのソーステキストを正規表現で直接解析して抽出。
JavaScriptのNumber型・Pythonのfloat型を一切経由しない)の説明に統一
しました。ヘッダーのコミット履歴・最大誤差の記載も本ラウンドの内容に
更新しています。

## 3. 再検証結果(検証効率化方針に基づく再利用根拠つき)

| 項目 | 結果 | 再利用根拠 |
|---|---|---|
| 既存141件の完全維持 | JSON差分0 | 新規フルチェック実施 |
| 登録数 | 151件 | 新規フルチェック実施 |
| 静的検証(通常) | 成功、異常0 | 新規フルチェック実施 |
| 静的検証(strict) | **745件(変化なし)** | 新規フルチェック実施。確認ステータスを変更していないため件数不変 |
| 構文検査 | `node -c` 2ファイルとも成功 | 新規実施 |
| `git diff --check` | 問題なし(終了コード0) | 新規実施 |
| 専用テスト | **2011/2011 pass** | 新規実施 |
| 保護対象ファイル(1,932件) | ハッシュ差分0 | 新規実施 |
| 独立面積検証(151件) | **再利用、結果不変**。全151件中の最大誤差はスロベニア約1.8727%、新規10件中の最大誤差はブータン約1.554%、日本は厳密に0% | 本ラウンドの修正はブータンの言語表記のみでkm2原数値を一切変更していないため、既存の`area_validation.csv`(151件、全件PASS)をそのまま再利用。実際に、本ラウンドの604ケース再撮影で得た`actual_area`/`actual_ratio`を前回CSVと突合し、不一致0件であることを確認済み |
| 604ケース機械的表示検証 | **604/604 pass**(再撮影) | ブータンの画面表示テキストが変わったため、既存の自動処理(`batch15_604case_check.js`)で全151件×4幅を再実行 |
| 40枚のスクリーンショット | 再撮影(IHDR幅一致、不一致0件) | 同上。既存の自動処理(`batch15_screenshots.js`)をそのまま実行 |
| 関連テスト・全体回帰テスト | 前ラウンドの結果を再利用、再実行なし | 本ラウンドの変更はブータンの言語表記の文言のみで、`js/encyclopedia.js`等の共通処理・既存141件・保護対象ファイルに影響しないため |

## 4. 撮影・検証コミットと最新PR headの確認

- 本ラウンドのコード変更コミット: `0c91827999188bc9b3ec77c6bf2402be862b3a4c`
- スクリーンショット・`display_validation.csv`・`screenshot_manifest.csv`は
  いずれもこのコミットから再撮影・再取得しており、撮影コミットと最新PR
  headは完全に一致しています。
- `area_validation.csv`(151件)は本ラウンドで変更していないため、前ラウンド
  (コミット`513718b`)のCSVをそのまま再利用していますが、上記のとおり
  604ケース再撮影の`actual_area`/`actual_ratio`との突合により、この
  再利用が有効であることを実データで確認済みです。

## 5. 最終成果物

- `world_encyclopedia_batch15_final_review_report.md`(本報告書)
- `batch15_screenshots_deliverable.zip`(45ファイル: PNG40 + CSV3件 +
  README.md + SHA256SUMS)
  - `SHA256SUMS`: 44件、全件一致確認済み
  - 添付パッケージ同梱`validation/verify_deliverable.py`による機械的
    整合性チェック: **PASS: 45 files / 44 SHA256 / 40 images / 151
    areas / 604 display cases / commit
    0c91827999188bc9b3ec77c6bf2402be862b3a4c**

既存のPR #178を継続使用し、新規PRは作成していません。私が明確に許可する
まで、マージ・本番公開・デプロイは行いません。
