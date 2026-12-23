# 世界図鑑・全216件 総合品質点検 修正第9弾(確認水準・strict警告・例外/出典台帳の統合) 実装報告書

## 1. 概要

本ラウンドは、ChatGPT/Codex側で最新mainの本番JSとバリデータを実機実行し、原因分類・旧台帳照合・修正案の隔離コピーでの実行検証まで完了済みの`patch.json`(14操作)を、`js/encyclopedia-profiles-meta.js`にのみ適用する作業である。新規の原典再調査・独自改稿は行っていない。

対象14か国(sv, at, om, nl, ca, ga, cm, kr, gm, kh, kp, mk, gn, gw)について、`basicInfo`親レコードの確認水準を`confirmed`から`confirmed_partial`へ変更した。親の子要素(`subfields.currencies`等)には明示的に`confirmed_partial`が記録されていたにもかかわらず、親が`confirmed`のままだったため、strictバリデータが「親子矛盾」として検出していなかった状態を解消する。

## 2. 基準・最新mainとの整合性

- README記載の基準SHA: `762bbef43db4507ad3ff55d236693a3e18c20337`(PR #197マージコミット)
- `git fetch origin main`で確認した`origin/main`の実際のHEAD: `762bbef43db4507ad3ff55d236693a3e18c20337`
- 完全一致を確認。差分確認・停止報告は不要だった。
- 作業ブランチ: `claude/world-encyclopedia-audit-fix09`(このコミットを基準に新規作成)
- 添付ZIPのSHA256SUMSを検証: 全19ファイルOK。

## 3. 同梱検証スクリプトの実行結果

同梱`verify_patch.py`は、実リポジトリに対して`node -e`でproduction JSを直接ロードし、純正の`tools/validate-encyclopedia-profiles.js`を実行して検証する方式(過去のラウンドのような独自JSON抽出ではなく、スクリプト自身が実リポジトリ上でnodeコマンドを実行する)。

- `python3 verify_patch.py before --repo <repo絶対パス> --baseline <repo外のbaseline.json>`:
  `PASS before: 216 profiles / 216 metadata / 14 operations / strict 1127`
  - 14操作すべての旧値が実装前の本番データと完全一致。
  - strict警告1127件が、ZIP同梱の`strict_before.txt`の内容と完全一致(文字列単位でのCounter比較)。
  - 保護対象6ファイル(`js/encyclopedia-profiles.js`, `js/countries.js`, `js/map-regions.js`, `js/encyclopedia-regions.js`, `js/encyclopedia.js`, `tools/validate-encyclopedia-profiles.js`)のSHA256をbaseline.jsonに保存。
- 14操作適用後、`python3 verify_patch.py after --repo <repo絶対パス> --baseline <同一baseline.json>`:
  `PASS after: 216 profiles / 216 metadata / 14 operations / strict 1141 / no unauthorized diff / 14 added warnings only / explicit parent-child conflict 0`
  - 保護対象6ファイルのSHA256がbefore時点と完全一致(無変更を確認)。
  - 216件×2ファイルの全フィールドが「旧値＋指定14操作の変更」と完全一致(許可外差分0件)。
  - strict警告が1127→1141へ、`expected_warning_delta.json`が指定する14件の追加分のみで増加したことを確認(消失0、新規14件すべて対象basicInfo)。
  - 明示的な親`confirmed`・子`confirmed_partial`/`unconfirmed`の矛盾0件を機械的に確認。

## 4. 適用した14操作

全件、`fields.basicInfo.status`を`"confirmed"`→`"confirmed_partial"`に変更し、既存の`note`(あれば保持)に下記の定型文を追記した。子要素の`status`・個別出典・確認済み範囲・確認日・掲載値は一切変更していない。

> 総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.xxx=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。

| id | 国名 | 既存のconfirmed_partial子要素 |
|---|---|---|
| sv | エルサルバドル | subfields.currencies |
| at | オーストリア | subfields.currencies |
| om | オマーン | subfields.currencies |
| nl | オランダ | subfields.currencies |
| ca | カナダ | subfields.currencies |
| ga | ガボン | subfields.currencies |
| cm | カメルーン | subfields.currencies |
| kr | 韓国 | subfields.currencies |
| gm | ガンビア | subfields.currencies |
| kh | カンボジア | subfields.currencies |
| kp | 北朝鮮 | subfields.currencies |
| mk | 北マケドニア | subfields.currencies, subfields.officialLanguages |
| gn | ギニア | subfields.currencies(officialLanguagesは既にconfirmedのため対象外) |
| gw | ギニアビサウ | subfields.currencies |

lr(リベリア)は、親が既に部分確認・子がすべてconfirmedという保守的な既存決定のため、README記載のとおり対象外とし変更していない。

## 5. 既存機能・保護対象への影響

- 変更ファイルは`js/encyclopedia-profiles-meta.js`の1件のみ(`git diff --stat`: 1 file changed, 28 insertions(+), 17 deletions(-))。
- `index.html`および`js/encyclopedia.js`・`js/encyclopedia-profiles.js`・`js/encyclopedia-regions.js`を確認した結果、`<script src="js/encyclopedia-profiles-meta.js">`に相当する読み込みは存在せず、本番ファイルはコメントでのみ言及されている。出典管理専用データはブラウザにロードされないことを確認した。
- 保護対象6ファイルのGit blob SHA(`verify_patch.py`が計算)は変更前後で完全一致。本番プロフィールJS・共通処理・国マスター・地域UI・旗SVG・クイズ198件・トロフィー・プロフィール/ランキング/セーブデータへの変更は一切ない。
- `node tools/validate-encyclopedia-profiles.js`(通常): エラー・警告0件。
- `node tools/validate-encyclopedia-profiles.js --strict`: 警告1141件(内訳: 既存1127件は全文不変、新規14件は対象14件のbasicInfoのみ)。

## 6. 実測していない事項・台帳の見方についての注記

- 本ラウンドはメタデータのみの修正であり、実表示(DOM)の変更は一切ない。ユーザーの指示どおり、既存表示テストの再実行、全面回帰、864ケースの総合DOM検証、スクリーンショットは今回実施していない。
- 保存した台帳(`docs/encyclopedia-audit/fix09/`以下)の内容は、ChatGPT/Codex側の調査結果をそのまま保存したものであり、本セッションがそれらの記載内容を独自に再検証したものではない。各CSVの「旧rating」「想定」「旧記録」「保留」等の表記は、ユーザー指示のとおりPASSへ格上げしていない。
- 候補原票(`source_review.json`, `candidate_field_inventory.csv`, `remaining_research.json`, `remaining_improvements.json`, `TEST_BACKLOG.md`)は、現在のリポジトリのmainルートパス・GitHub上に存在しない(README記載のとおり)。本セッションの作業環境(スクラッチパッド)を調査した結果、以下の**既存ファイル**が見つかったが、これらは本セッションの過去ラウンド(audit_fix01・special02)の作業で生成・展開された成果物であり、本ラウンドのpatch.jsonが前提とする「候補原票」そのものとは断定できないため、所在のみ報告し、本PRへは追加していない。
  - `source_review.json`, `remaining_improvements.json`, `remaining_research.json`, `TEST_BACKLOG.md`: audit_fix01ラウンドのZIP展開物(第1段階の調査資料)。本セッションのスクラッチパッド内、audit_fix01作業ディレクトリに現存。
  - `candidate_field_inventory.csv`: special02ラウンドの成果物ZIP内(1,064行のフィールド台帳)。同じくスクラッチパッド内に現存。
  - いずれも本リポジトリ(`js/encyclopedia-profiles-meta.js`等)には含まれておらず、GitHubのmainブランチからも取得できない。

## 7. 変更ファイル一覧

- `js/encyclopedia-profiles-meta.js`(14操作)
- `docs/encyclopedia-audit/fix09/README.md`(新規)
- `docs/encyclopedia-audit/fix09/summary.json`(新規)
- `docs/encyclopedia-audit/fix09/strict_warnings_before_1127.csv`(新規)
- `docs/encyclopedia-audit/fix09/strict_warnings_after_expected_1141.csv`(新規)
- `docs/encyclopedia-audit/fix09/source_ledger.csv`(新規)
- `docs/encyclopedia-audit/fix09/source_research_carryover.csv`(新規)
- `docs/encyclopedia-audit/fix09/exceptions.csv`(新規)
- `docs/encyclopedia-audit/fix09/prior_A_B_carryover.csv`(新規)
- `docs/encyclopedia-audit/fix09/production_field_inventory.csv`(新規)
- `docs/encyclopedia-audit/fix09/regression_history.csv`(新規)
- `docs/encyclopedia-audit/fix09/ui_carryover.csv`(新規)
- `world_encyclopedia_audit_fix09_implementation_report.md`(本報告書、新規)

## 8. 未実施事項・残課題(README「既知課題・最終確認への引継ぎ」より継承)

- 国一覧マスターは維持。Turkey/Türkiye併記とキプロス地域区分は方針判断保留。
- 北キプロス・ソマリランドの旗解説、南極大陸本体・シアチェン氷河での登録状況は保留(世界遺産0件との混同防止)。
- 全216件の全事実が一次資料で確認済みという判定は不可。国名、国旗意味、言語法的地位、統計範囲、個別世界遺産、最新法・出典本文等、未確認の箇所は台帳に残る。
- 全864ケースDOM・全面回帰は、次の独立最終確認で最新main基準に一括実施する。

## 9. PR情報

- PRタイトル: `fix: world encyclopedia audit stage-4 confirmed fixes batch 9 (confirmation-level / strict warnings / ledger consolidation)`
- ブランチ: `claude/world-encyclopedia-audit-fix09`
- 最新コミット: `393a025`(本報告書を含む同一コミット)
- マージは行っていない。ユーザーの明確な許可を待つ。
