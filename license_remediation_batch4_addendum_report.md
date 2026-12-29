# 著作権・素材ライセンス対策 第4弾 追加改善報告書(PR #217)

PR #217の実装報告書(`license_remediation_batch4_report.md`)に対するマージ前の最終改善として、ご指摘の6点すべてに対応しました。承認済みの画像・名称・その他の既存機能は変更していません。修正対象に絞って検証し、全体回帰テストの再実行は行っていません。

## 1. 320px幅での「著作権・ライセンス」末尾改行の修正

- 原因: 本リポジトリに`text-size-adjust`の指定がなく、モバイルブラウザ(iOS Safari等)が狭いブロック内の文字列に対して行う自動フォントサイズ拡大(text autosizing)により、ヘッドレスChromiumでは再現しない形で実機のみ末尾1文字が折り返されると判断しました。実際、`.top-footer`は`display:flex;flex-direction:column`でシュリンク・トゥ・フィット幅のため、ブラウザごとの文字幅計算のわずかな差が境界上の折り返しを引き起こしえます。
- 対応: `css/style.css`に`#btn-open-license`限定のルールを追加しました。

  ```css
  #btn-open-license {
    white-space: nowrap;
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
  }
  ```
  - `white-space: nowrap`で強制的に1行表示にし、`text-size-adjust: 100%`でモバイルブラウザの自動フォント拡大そのものを無効化しています。
  - `.btn-link-small`という共通クラスを使う隣の「データをリセット」ボタン(`#btn-reset-data`)や、他画面の共通CSSには一切影響していません(id指定で完全にスコープしています)。
  - 320/375/390px幅で`white-space`の実測値が`nowrap`になっていることを確認しました(確認用スクリーンショット同梱)。

## 2. Web(GitHub Pages)・Capacitor配布物の再検証

### 重要な発見: GitHub PagesのActions配信パスでTHIRD_PARTY_LICENSES.mdが欠落していた

実際のPages配信設定を調査したところ、本リポジトリには2つの配信経路が存在することを確認しました。

- `pages-build-deployment`(GitHubが暗黙に作る「ブランチを直接配信」方式。最終実行は2026-11-25が最後)
- `.github/workflows/pages.yml`(本リポジトリ独自の許可リスト方式。2026-11-25以降、直近(本日2026-12-29含む)まで継続的に実行されている)

実行履歴から、**現在実際にサイトを公開しているのは後者(許可リスト方式のActionsワークフロー)である**ことを確認しました。ところがこのワークフローは、`index.html`/`manifest.json`/`apple-touch-icon.png.PNG`/`assets/`/`css/`/`js/`のみを許可リストに含み、**`THIRD_PARTY_LICENSES.md`を意図的に除外する設計**になっていました(ワークフロー内のコメントにも「意図的にコピーしない」と明記されていました)。

このままでは、本番公開後にユーザーが「著作権・ライセンス」をタップしても、`fetch('./THIRD_PARTY_LICENSES.md')`が404になり、常にエラー画面が表示される状態でした。**これは今回の実装自体に起因する、本番で機能しない不具合であり、修正が必要と判断しました。**

`.github/workflows/pages.yml`に以下の1行を追加し、THIRD_PARTY_LICENSES.mdも許可リストに含めました。

```bash
cp THIRD_PARTY_LICENSES.md site/
```

修正後、実際にこのワークフローのシェルコマンドをローカルで再現実行し、以下を確認しました。

- 生成される`site/`に`THIRD_PARTY_LICENSES.md`(ソースとバイト単位で完全一致)が含まれる
- `license_audit_ledger.csv`・`license_final_audit_report.md`・`license_remediation_*.md`等の内部監査資料は`site/`に一切含まれない(許可リスト方式のため)
- `dev/`・`tests/`・`.claude/`・`docs/`・`README.md`も引き続き含まれない
- このシミュレートした`site/`を実際にHTTPサーバーで配信し、ブラウザで「著作権・ライセンス」をタップして正常に本文(h2×1/h3×8/h4×3)が表示されることを確認(エラー画面にならないこと)

### Capacitor配布物の再検証

前回と同様、実ブランチ(`claude/capacitor-app-prototype`)には一切触れず、隔離した一時ディレクトリで本PRの最新ファイル一式を使い、実ブランチの`app/assemble_www.sh`を再実行しました。以下を再確認しました。

- `app/www/THIRD_PARTY_LICENSES.md`が存在し、ソースとバイト単位で完全一致
- `app/www/js/license-view.js`(今回の修正を含む最新版)が存在
- 内部監査資料は`app/www`に含まれない

### オフライン閲覧についての検証可能範囲

- 検証できたこと: Capacitorの公式ドキュメントに基づき、`app/www`配下のファイルはCapacitorランタイムによりアプリ本体にバンドルされ、WebViewが仮想スキーム経由でローカル配信する仕組みであることは、第2弾の調査(PR #213関連)で確認済みです。この方式では`fetch()`がネットワーク不要でローカルバンドルから解決されるため、設計上はオフラインでも閲覧できるはずです。
- **未検証のまま**: 実際のiOS/Android実機・シミュレータでアプリを起動し、機内モード等で「著作権・ライセンス」画面を開いて本当にオフラインで閲覧できることを目視確認することは、本セッションの環境上実施できていません。これは第3弾・前回の第4弾報告書から引き継がれている既知の未検証事項です。

## 3. Markdownリンクのスキーム検証

`js/license-view.js`の`renderInline()`が、`[text](url)`形式のリンクを無条件で`<a href="...">`に変換していたため、`javascript:`等のスキームが理論上実行可能な経路になっていました。

以下の許可リストを追加し、`http:`/`https:`/`mailto:`以外のスキームはリンク化せず、ラベル文字列をプレーンテキストとして表示するように変更しました。

```js
const SAFE_LINK_SCHEMES = ["http:", "https:", "mailto:"];
function isSafeLinkUrl(url) {
  try {
    const u = new URL(url, window.location.href);
    return SAFE_LINK_SCHEMES.indexOf(u.protocol) !== -1;
  } catch (e) {
    return false;
  }
}
```

`javascript:`/`data:`/`vbscript:`を含むリンクと、`http:`/`https:`/`mailto:`の安全なリンクが混在するMarkdownを実際にfetch結果として注入し、ブラウザで描画結果を検証しました。結果、安全なスキームのリンクのみが`<a>`要素として生成され、危険なスキームのリンクはラベルのテキストのみが(クリック不可能な状態で)残ることを確認しました(検証結果JSON同梱)。現在の`THIRD_PARTY_LICENSES.md`自体に含まれるリンクは4件とも`https://`のみであることも確認済みです。

## 4. CSSの保護テストを「承認済みの追記内容そのもの」との完全一致に変更

前回の`!b.startsWith(a)`(任意の末尾追記を許容)という緩い条件を、`tests/helpers/nameframes_test_helpers.js`に新設した定数`LICENSE_BATCH4_STYLE_CSS_APPEND`(今回承認された追記内容を文字列として1回だけJSON.stringifyで厳密に埋め込んだもの。今回の折り返し対策のCSSも含む最新版)との完全一致チェックに置き換えました。

```js
if (!ok || b !== a + LICENSE_BATCH4_STYLE_CSS_APPEND) { rewriteOk = false; ... }
```

5つのnameframe系テストファイル(batch6〜10)すべてに適用し、説明コメントも実態に合わせて更新しました。承認範囲外の追記・削除・変更があれば引き続き失敗する厳格さを維持しつつ、今回はこの特定の承認済み内容だけを例外として許可します。

## 5. No.233「新たなる伝説へ」の表示確認

実際にブラウザ(Playwright)でトロフィー233を獲得済み・ネームフレーム233を装備した状態のプロフィールを用意し、以下8項目をすべて確認しました(確認用スクリーンショット同梱)。

1. トロフィー一覧に「新たなる伝説へ」のカードが存在する - PASS
2. トロフィー画面に旧名称「そして伝説へ…」が残っていない - PASS
3. ネームフレーム選択画面に「新たなる伝説へ」が表示される - PASS
4. ネームフレーム選択画面に旧名称が残っていない - PASS
5. マイプロフィール画面でframe_233の画像が正しく読み込まれている - PASS
6. ランキング画面でframe_233の画像(背景画像として適用)が正しく表示される - PASS
7. ランキング画面でプレイヤー名が正しく表示される - PASS
8. ランキング画面に旧トロフィー名が混入していない - PASS

トロフィー・ネームフレームの双方、およびマイプロフィール・ランキングの実表示箇所で、新名称が正しく一貫して表示されていることを確認しました。

## 6. 単独未検証だった地図関連タイムアウト2件の個別検証

前回の全体回帰テスト2回目で`playwright_map_uk_constituents.test.js`・`playwright_map_uk_labels_visibility.test.js`がタイムアウトしましたが、両ファイルは過去複数ラウンドで既に「既知の並列負荷フレーク」として確立済みの基準のため、前回は個別の単独再実行を省略していました。今回、ご指摘を受けて個別に単独(逐次)再実行しました。

- `playwright_map_uk_constituents.test.js`: **PASS(138.6秒)**
- `playwright_map_uk_labels_visibility.test.js`: **PASS(182.5秒)**

両ファイルとも単独実行では問題なく成功し、既存の並列負荷フレークという分類が本ラウンドでも裏付けられました。本PRによる新規不具合ではないことを再確認しています。

## 変更ファイル一覧

- `.github/workflows/pages.yml`(THIRD_PARTY_LICENSES.mdを許可リストに追加)
- `css/style.css`(`#btn-open-license`の折り返し対策)
- `js/license-view.js`(リンクのURLスキーム許可リスト検証)
- `tests/helpers/nameframes_test_helpers.js`(`LICENSE_BATCH4_STYLE_CSS_APPEND`定数の追加)
- `tests/playwright_nameframes_batch6.test.js` / `batch7` / `batch8` / `batch9` / `batch10`(CSS保護テストの厳密化)

## テスト結果

- `playwright_nameframes_batch6.test.js`(単独): 34件成功/3件失敗(既存の既知基準どおり、No.235/246のテスト69/70/72。本ラウンドのテスト73=CSS保護テストはPASS)
- `playwright_nameframes_batch7/8/9/10.test.js`(各単独): すべてPASS(全件成功)
- `playwright_map_uk_constituents.test.js`(単独): PASS
- `playwright_map_uk_labels_visibility.test.js`(単独): PASS
- No.233表示確認スクリプト: 8件すべてPASS
- Markdownリンクのスキーム検証: 安全スキームのみリンク化されることを確認

使用量節約のため、修正対象に直接関係しないファイルを含む全体回帰テスト(146ファイル)の再実行は行っていません。

## 未検証事項(引き続き)

- iOS/Android実機・シミュレータでのオフライン閲覧の目視確認
- 北キプロス旗のストア配布時の追加制限適合性、Google Play IPポリシーの自己確認、他の維持名称のリスク評価など、第3弾からの引き継ぎ課題

## マージについて

本PR #217はマージしていません。ご確認・明示的な許可をお待ちします。
