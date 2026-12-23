# 世界図鑑・全216件 総合品質点検 修正第7弾(特別編の政治的地位・中立的表現) 実装報告書

## 1. 概要

対象PR: #195(マージ済み、`ee453113644b091757bab5587d4e6d0b22b1e981`)を基準commitとして確認し、添付ZIP(`world_encyclopedia_audit_fix07.zip`)の`README.md`が記載する基準commitと完全一致することを確認したうえで作業を開始した。

ZIPの`data_patch.json`に記載された27操作(`js/encyclopedia-regions.js`の`ENCYCLOPEDIA_REGION_DETAILS`に対する8操作、`js/encyclopedia-profiles-meta.js`の出典管理データに対する19操作)を、追加調査・別案作成を行わず、指定された`before`値を一致確認したうえでそのまま適用した。

対象地域: 本文を書き換えた4地域(eh=西サハラ、cyn=北キプロス、sol=ソマリランド、tf=フランス領南方・南極地域)と、出典メタデータのみを更新した12地域(hawaii/guam/kas/gl/hk/mo/fo/curacao/nu/ck/gs/fk)の合計16地域。通常編198件・特別編の他2地域(nc/antarctica/tw、実際にはnc・antarctica・tw...いずれもこのラウンドでの変更なし)を含む残り2地域は無変更。

## 2. 適用した27操作の内訳

### 2.1 regionsドキュメント(8操作)

| 地域 | フィールド | 変更内容 |
|---|---|---|
| eh | history | MINURSOの任期満了日を「10月に任期延長が成立せず」→「10月31日に任期が満了」、「11月1日に活動を終了」→「11月1日には撤収に向けた動きが始まった」に訂正 |
| eh | historyTimeline[2].text | 年表の2026年欄も同様に訂正 |
| cyn | statusChip | 「独立を宣言した地域（国際的には主にトルコが承認）」→「独立を宣言した地域（トルコが国家承認）」(「国際的には主に」という曖昧な表現を除去) |
| cyn | politicalStatus | トルコの国家承認と、国連安保理による非承認要請(決議541・550)を明確に区別する文章に書き換え |
| cyn | sovereigntyClaims[1].party | 「キプロス共和国・国連」→「国連安全保障理事会」(主体をキプロス共和国と混同しない名称に訂正) |
| cyn | sovereigntyClaims[1].text | 「無効とし」→「法的に無効とし」、「安保理決議541・550」→「決議541・550」 |
| sol | sovereigntyClaims[1].text | 「独立を認めず、ソマリアの統一と領土保全を支持」→「ソマリア政府は独立に反対。アフリカ連合もソマリアの統一と領土保全を支持」(ソマリア政府とアフリカ連合の立場を分離) |
| tf | politicalStatus | 「フランスの海外領域。アデリーランドについては南極条約第4条の枠組みが適用され...」→「フランスが管理する海外領域。アデリーランドには南極条約第4条の枠組みが適用される。散在諸島の一部では、マダガスカルやモーリシャスとの主権問題が残る。南極条約は領有権の主張を承認するものではない。」(散在諸島の主権問題への言及を追加) |

### 2.2 metadataドキュメント(19操作)

eh(politicalStatusNote・historyNote)、cyn(politicalStatusNote・sovereigntyClaimsNote)、sol(politicalStatusNote・sovereigntyClaimsNote)、tf(politicalStatusNote、`status`を`confirmed`→`confirmed_partial`へ格下げ)の計4地域8操作に加え、hawaii・guam・kas・gl・hk・mo・fo・curacao・nu・ck・gs・fkの12地域each 1操作(politicalStatusNote)、計19操作。いずれも追加の出典URL・確認範囲・2026-12-23付の確認メモを追加するもので、画面表示には影響しない出典管理データのみの更新。

## 3. 検証結果

### 3.1 機械検証(verify_patch.py)

ZIP付属の`verify_patch.py`(profiles/metadata/regionsの3ファイル版、regionsは`ENCYCLOPEDIA_REGION_DETAILS`と`REGION_FLAG_SWATCHES`の両方を含む)で以下を確認した。

- `before`: 216プロフィール・216メタデータ・18地域詳細、27操作すべての旧値が一致(衝突0件)
- `after --baseline`: 27操作すべてを基準commitのスナップショットに再適用した結果が、本番JSから再抽出した実データと**完全一致**(対象外の差分ゼロ)。さらに本テストは`region_expectations.json`(ZIP付属の実装前固定期待値)全18地域分との完全一致も検証しており、これも**PASS**した。

```
PASS after: 216 profiles, 216 metadata, 18 region details, 27 operations; after checks entire export incl swatches
```

なお実装過程で、guam(op16)の適用を一度見落とす自己誤りがあったが、上記の機械検証でただちに検出し、適用漏れを修正したうえで再検証してPASSを確認している。

### 3.2 構文検査・静的バリデータ

- `node --check`: `js/encyclopedia-regions.js`・`js/encyclopedia-profiles-meta.js`ともにエラーなし
- `tools/validate-encyclopedia-profiles.js`(通常): エラー0件
- `tools/validate-encyclopedia-profiles.js --strict`: **警告1127件**(修正前と完全に同数)。`git stash`で修正前の状態を再現し、警告テキストを全文diffした結果、**差分0件**(バイト単位で完全一致)。今回の変更が`regionDetail`・出典メタデータに限られ、strictバリデータが検証する項目(プロフィール本体の確認状況等)に一切影響していないことを確認した。

### 3.3 専用DOMテスト(`tests/playwright_encyclopedia_audit_fix07_region_status.test.js`)

region_expectations.jsonの全18地域分をそのまま埋め込み、実装前の固定値として使用(レンダラーから期待値を再生成していない)。

- **テスト1**: 全18地域×4画面幅(320/390/820/1280px)=72基本ケース。地位チップ・政治的地位本文+セクション可視性・国際的地位補足欄(全18地域とも未設定のため非表示を確認)・歴史本文+セクション可視性・年表(件数・順序・年・本文)・主権主張一覧(件数・順序・当事者・本文、0件時は非表示)・行政中心/区分ピル(antarctica/kasの既存フォールバック「区分」「大陸」「領有権をめぐる係争地」を含む)・extraSection(研究・地理タイプのみ)・旗/非旗アイコン画像の読み込み・横溢れの有無を実DOMで検証。
- **テスト2**: 通常編代表3か国(jp/ru/cy)×4画面幅=12ケース。地域専用セクションが一切表示されず、首都ラベルが既存どおり「首都」であることを確認。
- **テスト3**: 画面遷移時の表示残留確認。経路1(cyn→gl→tf→kas→jp)・経路2(sol→eh→antarctica→cy)の計9遷移で、statusChip・sovereigntyClaims件数・historyTimeline件数の残留がないことを確認。

**測定結果: 基本ケース84件 / assertion合計805件、すべて成功(0件失敗)。** コンソール/ページエラーも全ケースで0件。

実測CSV(`audit_fix07_region_status_cases.csv`)を成果物に同梱。

### 3.4 関連既存テスト

今回のユーザー指示どおり、全体回帰テスト(約125ファイル)と864ケースの総合DOM検証は実行せず、以下の関連テストのみ1回ずつ実行した(いずれも固定期待値の変更は不要だった)。

| テスト | 結果 |
|---|---|
| `playwright_encyclopedia_profile_pilot.test.js` | 2875/2875 成功 |
| `playwright_encyclopedia_special02_fixture_safety.test.js` | 37/37 成功 |
| `playwright_encyclopedia_smoke.test.js` | 17/17 成功 |
| `playwright_encyclopedia_audit_fix01.test.js` | 57/57 成功 |

### 3.5 既知の不具合・フレーク

今回の変更範囲では既知の不具合5件・フレーク3件(前回ラウンドまでの記録)への影響は確認していない(全体回帰を実行していないため)。総合品質点検へ引き継ぐ。

## 4. 保護対象の確認

- 既存198か国のプロフィール・メタデータ: 無変更(`verify_patch.py`の対象外差分ゼロ判定で機械確認済み)
- 共通JS/CSS、国一覧マスター、国旗SVG: 無変更(`git diff --stat`で変更ファイルが`js/encyclopedia-regions.js`・`js/encyclopedia-profiles-meta.js`の2件のみであることを確認)
- 国旗クイズ・首都クイズの出題対象198件、トロフィー、プロフィール、ランキング、セーブ処理: 無変更
- ネームフレーム第6〜10弾の保護ガード: 変更なし(関連テストで確認済み)

## 5. 変更ファイル一覧

- `js/encyclopedia-regions.js`(8箇所修正)
- `js/encyclopedia-profiles-meta.js`(19箇所修正)
- `tests/playwright_encyclopedia_audit_fix07_region_status.test.js`(新規)
- `world_encyclopedia_audit_fix07_implementation_report.md`(本報告書)

## 6. 未確認事項・残存課題

- README.mdに記載された、各地域の出典確認状況に関する既知の留保事項(全地域の最新承認国の網羅調査は未実施、等)は、このラウンドでも解消していない。確認状況は`status: "confirmed_partial"`等として台帳に明示されたまま引き継ぐ。
- 全体回帰テスト(約125ファイル)・864ケースの総合DOM検証は、ユーザー指示により本ラウンドでは実行していない。今後の総合品質点検または別ラウンドでの実行が必要。
- 既知の不具合5件・フレーク3件との新規リグレッション照合は、全体回帰未実行のため今回は行っていない。

## 7. PR情報

- ブランチ: `claude/world-encyclopedia-audit-fix07`
- 基準commit: `ee453113644b091757bab5587d4e6d0b22b1e981`(PR #195マージ済み)
- 最新コミットSHA: `62f26ac6b5a0c92351d826de3a6fceb66e97e999`
