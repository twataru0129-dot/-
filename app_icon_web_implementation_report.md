# 正式アプリアイコン「世界への扉 WORLD」導入 実装報告書(第1段階: Web版)

## 1. 概要

ユーザー承認済みの正式アプリアイコン「世界への扉 WORLD」(`world_icon_implementation.zip`内 `icons/world-1024.png`)を、Web版(GitHub Pages)の各種アイコン参照に導入しました。

- 作業ブランチ: `claude/app-icon-web`(最新 `origin/main` @ `bf10594` から新規作成)
- 採用画像のデザイン・文字「WORLD」・6か国の国旗(日本・フランス・ブラジル・南アフリカ・オーストラリア・カナダ)・配色は一切変更していません。行った処理はサイズ変換・形式変換・maskable安全領域対応のみです。
- 国旗クイズ・首都クイズ・世界地図・世界図鑑・謎解き・世界七不思議・トロフィー(456個)・プロフィール・ランキング・保存データ・既存のライセンス表示等、アイコン以外の機能は一切変更していません。

## 2. 作業前の調査結果

| 項目 | 調査結果 |
|---|---|
| favicon | `<link rel="icon" href="./assets/flags/jp.svg">` — 専用のfavicon.icoは存在せず、日本国旗SVGを流用していた |
| apple-touch-icon | `apple-touch-icon.png.PNG`(1254×1254px、不透明RGB)。既存の地球儀+6か国旗モチーフの旧アイコンと同一デザイン |
| manifest.jsonのアイコン | `assets/icons/icon-192.png`(purpose: any)、`icon-512.png`(purpose: any)、`icon-maskable-512.png`(purpose: maskable)の3件、いずれも既存の旧デザイン・不透明RGB |
| 参照箇所 | `index.html`と`manifest.json`の2ファイルのみ。他のJS/CSS/テストファイルに旧アイコンファイルパスへの直接参照はなし(`grep`で確認) |
| 既存のmaskable実装 | 既に`icon-maskable-512.png`が独立ファイルとして存在し、`icon-512.png`より一回り余白を広げた同一構図の版だった(中心安全領域を意識した既存運用方針を確認) |
| THIRD_PARTY_LICENSES.md | アプリアイコンに関する既存記載なし(当文書は第三者ライブラリ・データのライセンスが対象) |
| license_audit_ledger.csv | アプリアイコン(`assets/icons/`配下)の既存行なし |
| `app/assemble_www.sh` | 本worktreeは`origin/main`ベースのため`app/`ディレクトリ自体が存在しない(Capacitor関連は別ブランチ`claude/capacitor-app-prototype`のみに存在。第2段階で対応) |

`assets/flags/jp.svg`自体は、ホーム画面のデフォルト国旗表示・国旗クイズのデータ・既存テストの期待値として引き続き広く使われているため、ファイル自体には一切手を加えず、`index.html`のfavicon参照のみを変更しました。

## 3. 実施内容

### 3-1. favicon.ico(新規追加)

- 承認済みZIP内の`icons/favicon.ico`(16px・32px・48pxの3サイズを内包)をそのままリポジトリルートに配置。
- `index.html`の`<link rel="icon">`を`./assets/flags/jp.svg`から`./favicon.ico`(sizes="48x48")へ変更。
- 16pxでは文字・国旗の細部は視認できないが、ZIP添付のREADME.txtの設計意図どおり、金色アーチの扉+開いた本のシルエットで識別可能であることを確認(スクリーンショット参照)。

### 3-2. apple-touch-icon(180px、既存パス維持)

- 既存の`apple-touch-icon.png.PNG`の中身を、承認済みZIP内`icons/world-180.png`(180×180px、不透明RGB)に差し替え。ファイルパス・`index.html`側の参照は変更していません(互換性維持)。

### 3-3. manifest.jsonのアイコン(既存パス維持)

- `assets/icons/icon-192.png` ← ZIP内 `icons/world-192.png`(192×192px、不透明RGB、purpose: any)
- `assets/icons/icon-512.png` ← ZIP内 `icons/world-512.png`(512×512px、不透明RGB、purpose: any)
- `manifest.json`自体の構造・パス・`purpose`値は変更していません(ファイル中身のみ差し替え)。

### 3-4. maskableアイコンの新規作成(icon-maskable-512.png)

承認済みの通常版PNG(512px)をそのままmaskableとして宣言しないという指示に従い、以下の手順で専用の安全領域対応版を作成しました。

1. 1024pxマスター画像の背景色(外周の単色、RGB(1,18,88)に相当する濃紺)をサンプリング。
2. 1024pxマスターを80%・75%・70%・66%・60%の各スケールに縮小し、512px(・1024px)の正方形キャンバスへ、同じ背景色でパディングしながら中央配置した候補を作成。
3. Android等のmaskableアイコン仕様(安全領域 = 直径80%の円)を模した円形クロップのシミュレーション画像を各スケールで生成し、目視で確認。
   - 80%スケール: 左右下端の国旗(日本・カナダ)が円の縁にほぼ接し、安全マージンが乏しい。
   - **75%スケール: WORLDの文字・6か国旗すべてが安全な余白を保って円内に収まることを確認。採用。**
   - 70%・66%・60%: さらに安全だが、意匠がより小さくなるため、視認性とのバランスで75%を採用。
4. 75%スケールで512px版を生成し、`assets/icons/icon-maskable-512.png`として確定。

## 4. 著作権・ライセンス管理台帳の更新

`license_audit_ledger.csv`に新規1行を追加し、以下を記録しました。

- 採用画像がChatGPTによる新規AI生成(2026-12-30生成)であり、ユーザー承認済みであること。
- 派生サイズ(favicon・apple-touch-icon・manifest各アイコン)は、承認済みマスター画像からのサイズ変換・形式変換にとどまり、意匠・構図・配色は変更していないこと。
- `icon-maskable-512.png`のみ、maskable安全領域対応のための75%スケール再配置を行ったこと(意匠自体は不変)。
- AI生成ツールの利用規約・学習データに起因する第三者権利について、法的安全性を保証するものではないこと(未確認事項として明記)。

## 5. ファイル容量の変化

| ファイル | 変更前 | 変更後 |
|---|---:|---:|
| favicon.ico | (新規) | 15,086 bytes |
| apple-touch-icon.png.PNG | 2,023,295 bytes | 54,845 bytes |
| assets/icons/icon-192.png | 42,605 bytes | 61,050 bytes |
| assets/icons/icon-512.png | 218,975 bytes | 369,930 bytes |
| assets/icons/icon-maskable-512.png | 150,309 bytes | 227,810 bytes |

apple-touch-icon.png.PNGは旧ファイルが1254×1254pxの大判(容量2MB超)だったのに対し、新ファイルは仕様どおり180×180pxで約55KBまで大幅に縮小しています。

## 6. 変更ファイル一覧

- `index.html`(favicon参照の変更。1箇所)
- `favicon.ico`(新規追加)
- `apple-touch-icon.png.PNG`(内容差し替え)
- `assets/icons/icon-192.png`(内容差し替え)
- `assets/icons/icon-512.png`(内容差し替え)
- `assets/icons/icon-maskable-512.png`(内容差し替え)
- `license_audit_ledger.csv`(新規1行追加)
- `tests/playwright_app_icon.test.js`(新規専用テスト、29アサーション)

本番PWAの起動方式・`display`・`start_url`・`scope`・`id`・Service Workerの機能・既存のlocalStorage処理・既存のCapacitorプロトタイプ用コード(`app/`、別ブランチ)には一切変更を加えていません。

## 6-1. index.htmlのPROTECTED guard (nameframes batch6〜10テスト) への対応

`tests/playwright_nameframes_batch{6,7,8,9,10}.test.js`には、トロフィー・プロフィール保存・画面構成の実装ファイルが`origin/main`から意図せず変更されていないことを保護するテスト(各ファイルのテスト73/81/91/101/111)があり、`index.html`については承認済みの特定箇所(世界図鑑詳細画面専用セクション等)を除いた残り全体が`origin/main`と完全一致することを要求します。

今回`index.html`のfavicon参照(1行)を変更したため、この5ファイルすべてに同じ趣旨の「正規の差分として許可する」正規表現2行を追加し、この新しい1行差分を正しく許可対象として扱うよう修正しました(`js/nameframes.js`等の既存保護対象は一切変更していません)。

修正後に実際に全5ファイルを再実行したところ、この「index.html比較」のサブチェック自体は意図どおり通過するようになりましたが、同じテスト内の別のサブチェック(`js/app.js`・`css/style.css`の既知書き換え範囲チェック)が、今回の作業とは無関係にすでに失敗していることが判明しました。これは次節で詳述するとおり、本ブランチ固有の問題ではなく、`origin/main`自体(今回の変更を一切含まないクリーンなチェックアウト)で既に再現する既存の課題です。

## 7. 専用テスト

新規作成した`tests/playwright_app_icon.test.js`(29アサーション)で以下を機械的に検証しました。

- `manifest.json`の3アイコン定義(ファイル存在・実寸一致・不透明RGB・purpose別配置)
- `apple-touch-icon.png.PNG`の存在・不透明性・180px以上の実寸
- `favicon.ico`の存在・16/32/48pxの3サイズ内包
- `index.html`のfavicon/apple-touch-icon/manifestリンクの参照先
- 実ブラウザ(Chromium・ヘッドレス)でのHTTP配信成功(favicon.ico・manifest.json・apple-touch-icon・manifest記載の3アイコンそれぞれ)
- アプリが引き続き正常な初期画面まで起動すること、ページ読み込み中にコンソール/ページエラーが発生しないこと

**逆検証**: `index.html`のfavicon参照を意図的に旧パスへ戻し、本テストが正しく1件FAIL(29件中1件)することを確認した上で、修正を復元しました。

## 8. テスト結果

- 専用テスト(`playwright_app_icon.test.js`): 29/29 成功
- スモークテスト(`playwright_encyclopedia_smoke.test.js`・`playwright_nameframes_smoke.test.js`): 2/2 成功
- 全体回帰テスト(147ファイル、並列度2): **140件成功 / 7件失敗(総実行時間 1486.4秒)**

### 失敗した7件の分類(すべて既存課題。本ブランチによる新規リグレッションは0件)

| ファイル | 分類 | 根拠 |
|---|---|---|
| `playwright_map_uk_constituents.test.js` | 既知の並列負荷タイムアウト(フレーク) | 単独再実行でPASS(137.0秒) |
| `playwright_map_uk_labels_visibility.test.js` | 既知の並列負荷タイムアウト(フレーク) | 単独再実行でPASS(163.6秒) |
| `playwright_nameframes_batch6.test.js`(4件: テスト69・70・72・73) | 既存課題(`origin/main`自体で再現) | `origin/main`(`bf10594`)のクリーンな一時worktreeで同一4件の失敗を確認(33 件成功/4 件失敗、完全一致) |
| `playwright_nameframes_batch7.test.js`(テスト81) | 既存課題(`origin/main`自体で再現) | 同上の手法で確認(37 件成功/1 件失敗、完全一致) |
| `playwright_nameframes_batch8.test.js`(テスト91) | 既存課題(`origin/main`自体で再現) | 同上の手法で確認(41 件成功/1 件失敗、完全一致) |
| `playwright_nameframes_batch9.test.js`(テスト101) | 既存課題(`origin/main`自体で再現) | 同上の手法で確認(45 件成功/1 件失敗、完全一致) |
| `playwright_nameframes_batch10.test.js`(テスト111) | 既存課題(`origin/main`自体で再現) | 同上の手法で確認(48 件成功/1 件失敗、完全一致) |

nameframes batch6〜10のテスト73/81/91/101/111は、`js/app.js`・`css/style.css`が、このテストに埋め込まれた既知の書き換え範囲アンカー(過去のPR #187・著作権対策第4弾等での正当な書き換えを許容するための仕組み)と、現在の`origin/main`の内容との間でずれていることが原因です。`index.html`サブチェック自体は、本PRの修正(6-1節参照)により正しく通過するようになりましたが、この`js/app.js`・`css/style.css`サブチェックは本PRの変更対象外のファイルに起因するため、修正せず既存課題として記録しました(batch6の既存3件[テスト69・70・72、No.235/246の12文字名フォントサイズ既知課題]と合わせて、いずれも本ブランチの新規リグレッションではないことを、`origin/main`の独立したクリーンチェックアウトでの再現により確認済みです)。

## 9. 実機・ブラウザでの確認

- ホーム画面を390px(スマートフォン相当)・820px(iPad相当)・1280px(PC相当)で撮影し、アイコン変更による既存レイアウトへの影響がないことを確認(いずれも正常表示)。
- favicon.icoの16/32/48px各サイズをデコードし、小サイズでも扉+本のシルエットで識別可能であることを目視確認。
- maskableアイコン(75%スケール)の円形クロップシミュレーションにより、安全領域内にWORLDの文字・6か国旗すべてが収まることを確認。

## 10. 未確認事項・既知の制約

- 実機のホーム画面への追加("Add to Home Screen")によるアイコン表示そのものは、このセッションの環境では検証できません(ヘッドレスブラウザでのPWA manifest/アイコン配信確認にとどまります)。
- Android・iOSの実際のランチャーマスク形状(円・スクワークル・角丸等)による見え方は、円形クロップのシミュレーションで代替確認したものであり、実機での最終確認ではありません。
- AI生成画像の著作権・商標上の法的安全性は保証されません(ライセンス台帳に明記済み)。

## 11. PR・マージ

- PR作成後、マージはユーザーの明確な許可を待ちます。
- 第2段階(Capacitor試作版iOS/Android対応)は、本PRのマージ承認後に着手します。
