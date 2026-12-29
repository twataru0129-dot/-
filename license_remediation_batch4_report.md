# 著作権・素材ライセンス対策 第4弾 実装報告書

- 基準: origin/main `1bdcc4836d726940698a4bcbb04fd78486708837`(PR #216マージ後)
- 作業ブランチ: `claude/license-ip-remediation-batch4`
- 既存機能・データ・UIは今回承認された変更のみを対象とし、他は一切変更していません。

## 1. 変更内容

### 1-1. トロフィー名称1件(No.233)

- `js/trophy.js`: `233.name` を `"そして伝説へ…"` → `"新たなる伝説へ"` に変更(1行のみ)。
- `js/nameframes.js`: `frame_233.displayName` を同様に変更(1行のみ)。
- No.233の画像・ID・獲得条件(`condition`/`check`)・textArea/textAreaVariants・解放条件・保存データキーは一切変更していません。`git diff`で両ファイルとも変更が当該1行のみであることを確認済みです。
- 旧名称「そして伝説へ…」の本番表示上の残存を`grep -rn`で確認した結果、`js/trophy.js`と`js/nameframes.js`以外に残っていたのは以下のみで、いずれもコメント(表示や判定ロジックではない)です。
  - `tests/trophy_hidden61_logic.test.js` の説明コメント1箇所 → 新名称に更新しました(アサーション自体は変更なし)。
  - `tests/playwright_nameframes_batch6.test.js` の `BATCH6_TABLE` の表示名検証値 → 新名称に更新しました(この値はNo.233の表示名を機械的に検証するためのものなので、名称変更に追従させるのが正しい対応です)。
- 他の既存名称(No.215・223・226・244・247、No.214・229・233は本ラウンドのNo.233以外、No.234、No.245、No.194等)はすべて維持しています。

### 1-2. トロフィー本体画像2件(No.244・325)

承認済みZIP(`wfq_license_batch4_assets.zip`)内の以下6ファイルを、リポジトリの同名パスへそのまま上書きしました。

```
assets/trophies/128/trophy_244.webp   6,580 bytes  ->  19,116 bytes
assets/trophies/256/trophy_244.webp  16,998 bytes  ->  61,644 bytes
assets/trophies/512/trophy_244.webp  38,550 bytes  -> 204,668 bytes
assets/trophies/128/trophy_325.webp   7,728 bytes  ->  22,538 bytes
assets/trophies/256/trophy_325.webp  20,194 bytes  ->  72,172 bytes
assets/trophies/512/trophy_325.webp  44,658 bytes  -> 235,994 bytes
```

- 差し替え前に、新旧全6ファイルの寸法(128×128/256×256/512×512)とアルファチャンネル(RGBA)が一致することを確認済みです。
- No.244: 金色の水平な直線形鍔+単独の青い三角宝石の剣のデザイン(湾曲鍔の旧案ではないこと)を目視確認しました。
- No.325: 深緑・白・金の架空レーシングカーのデザイン(フェラーリレッドではないこと)を目視確認しました。
- 既存のネームフレーム画像(No.244/325とも)は変更していません。
- トロフィー画像のファイルパス・ID・獲得判定・キャッシュ更新の仕組みは既存のまま変更不要でした(`TROPHY_IMAGE_ASSETS`のパス定義・バージョニングは既存の仕組みで新バイト列が自動的に反映されるため)。
- 実際のブラウザでの表示確認: トロフィー一覧(128px、`loading="lazy"`のため`scrollIntoViewIfNeeded()`後に確認)、トロフィー詳細モーダル(`upgradeTrophyImagesForDetail`による512pxアップグレード後)の両方で、新デザインが正しく描画され、名称は変更されていないことを確認しました(スクリーンショット同梱)。

### 1-3. 著作権・ライセンス表示

#### 新規の在アプリ表示画面

- `js/license-view.js`(新規): 既存の`NameFrameModule`/`TrophyModule`と同じIIFEパターンの`LicenseViewModule`。`THIRD_PARTY_LICENSES.md`を実行時に`fetch`し(初回成功後はキャッシュ)、独自の簡易Markdownパーサー(見出し`#`/`##`/`###`→h2/h3/h4、空行区切り段落、`- `箇条書き[継続行の折り畳み込み対応]、インラインの`` `code` ``/`**bold**`/`[text](url)`)でDOMを構築します。fetchしたテキストを`innerHTML`に流し込むことは一切せず、すべて`document.createElement`/`textContent`で構築しているため、XSSのリスクはありません。fetch失敗時は日本語のエラーメッセージと「再読み込み」ボタンを表示し、再試行できます。
- `index.html`: ホーム画面最下部の既存「データをリセット」ボタンの隣に「著作権・ライセンス」ボタンを追加。既存の`#screen-review-list`等と同じ`.ency-wrap`/`.ency-topbar`/`.btn-back`パターンを踏襲した新規`#screen-license`セクションを追加。`<script src="./js/license-view.js">`タグを追加。
- `js/app.js`: `btn-open-license`のクリックハンドラを5行追加(`showScreen("screen-license")`→`LicenseViewModule.render(...)`)。既存の汎用`showScreen()`/`[data-back]`委譲ハンドラをそのまま再利用しており、新規の画面遷移ロジックは追加していません。
- `css/style.css`: ファイル末尾に新規ブロックを追加(`.ency-wrap.license-wrap{max-width:760px}`など、約40行)。**発見した不具合**: 当初`.license-wrap`単独クラスで`max-width`を指定したところ、後から読み込まれる`css/encyclopedia.css`の`.ency-wrap,.ency-detail-wrap{max-width:1100px}`(同じ詳細度、後勝ち)に上書きされ、1280px幅で意図通りの760pxにならないことを発見しました。`.ency-wrap.license-wrap`という2クラスの複合セレクタ(詳細度0,2,0)に変更し、`getComputedStyle`で760pxに修正されたことを確認しました。

これにより、「可能なら一つの根拠データから生成し、文書と表示の不一致を防ぐ」というご要望どおり、`THIRD_PARTY_LICENSES.md`を唯一の原本として、アプリ内表示もその場でレンダリングする一本化構成になっています。

#### THIRD_PARTY_LICENSES.mdの更新

PR #216の`license_final_audit_report.md`第10節および台帳を基準に、以下3セクションを追記しました。

1. **南極大陸アイコン(`assets/map/antarctica-icon.svg`)**: 制作経緯は「未確認」であることを明記。前回ラウンドで「他の自作アイコンと同一コミットで追加された」ことのみを根拠にパブリックドメイン/自作と断定していた記述は、状況証拠に過ぎず証拠ではないため、断定しない表現に修正しました。
2. **イギリス構成国境界線データ(`js/map-uk-regions.js`)**: Natural Earth(パブリックドメイン)の海岸線ベースに、実際のコード内コメントに基づき、本リポジトリ独自に作成した内部境界線(`shapely.ops.split()`、実在地名ベースの経路)であることを記載しました。
3. **Capacitorランタイム依存関係(iOS/Android版のみ)**: `@capacitor/core`/`android`/`ios`がMITライセンス(Ionic Team/Drifty Co.)であることを、実際に`app/node_modules/@capacitor/*/LICENSE`を直接確認して記載し、MITライセンス全文を掲載しました。Web版にはこれらは同梱されないことも明記しています。

ファイル冒頭には「このファイルの内容はアプリ内の『著作権・ライセンス』から直接閲覧できる(iOS/Android版でもオフラインで同梱ファイルとして閲覧可能)」旨の説明を追加しました。

**作業中に発見・修正したバグ**: イギリス構成国境界線セクションの見出しを当初2行に渡って記述してしまい、独自Markdownパーサーが単一行の見出ししか認識しない仕様のため、見出しが途中で切れて表示される不具合を発見しました。見出しを1行に書き直し、誤って生成されていた重複段落も削除して修正しました。

#### 北キプロス旗(CC BY-SA)・南極アイコン等の方針

- 北キプロス国旗のライセンス版は既存の記載(具体的なCC BY-SA版)を維持し、根拠なく4.0へ置き換えてはいません。著作者表示・改変表示は既存のまま維持しています。ストアの追加制限との整合性は、本ラウンドでは新たな公式情報が得られなかったため「公開前の残存課題」として第3弾からそのまま引き継いでいます(下記4節参照)。
- 南極アイコンは上記のとおり「未確認」のまま管理し、断定していません。
- フォント・効果音は前回確認(OS標準フォント、Web Audio APIによる生成音)のとおり外部素材の混入がないことを本ラウンドでも`grep`で再確認し、変更していません。

#### 配布物への反映確認

- **Web版**: 実際のGitHub Pages公開対象ファイル一覧(リポジトリ直下の`index.html`/`css/`/`js/`/`assets/`/`THIRD_PARTY_LICENSES.md`等)に新規ファイルが含まれることを確認。`license_audit_ledger.csv`や内部監査報告書等の開発用資料はリポジトリには残りますが、公開用の配布導線(アプリのUIや`THIRD_PARTY_LICENSES.md`自体)には含まれていません。
- **Capacitor版**: 実ブランチ(`claude/capacitor-app-prototype`)には一切手を加えず、別の隔離された一時ディレクトリに`app/assemble_www.sh`と最新のWeb版ファイル一式をコピーして実行し、生成される`app/www`バンドルを検証しました。
  - `app/www/js/license-view.js`が存在すること
  - `app/www/THIRD_PARTY_LICENSES.md`がソースとバイト単位で完全一致すること(`diff`で無出力を確認)
  - `index.html`バンドル内に`license-view.js`参照2箇所、`screen-license`参照1箇所、`btn-open-license`参照1箇所が含まれること
  - 新規トロフィー画像2点(128/244、512/325を代表確認)がソースとバイト単位で一致すること
  - `python3 -m http.server`でバンドルを配信し、`THIRD_PARTY_LICENSES.md`と`js/license-view.js`がともにHTTP 200で取得できること
  - 本番署名・実機データには一切触れていません。実際のブランチへの統合は、本PRがユーザーにマージされた後に別途実施します。

## 2. license_audit_ledger.csv の更新

以下4行を更新しました(他の行は変更していません)。

- `trophy_233`: 名称列を新名称に更新。判定を「名称:remediated(D→名称変更実施)/画像:A」に更新。
- `nameframe_233`: 同様に名称・判定を更新。
- `trophy_244`: 判定を「名称:remediated/画像:remediated(トロフィー本体C→画像差し替え実施)」に更新。creator/sourceに今回のAI編集(2026-12-29、ChatGPTによる既存のユーザー提供素材のAI編集)である旨と、元原画自体の来歴は引き続き未確認であることを区別して記載。
- `trophy_325`: 画像列のみ「remediated」とし、**名称列は意図的にB(未対応・本ラウンド対象外)のまま維持**しました(既存判定を勝手に解消していません)。

いずれも「法的安全性を保証するものではない」という既存の注記を維持しています。CSVは574行のまま構造的に壊れていないことを`python3 -c "import csv; ..."`で確認済みです。

## 3. 検証結果

### 3-1. 機械的差分検証

- `js/trophy.js`・`js/nameframes.js`: `git diff`で各ファイルとも変更が1行のみであることを確認(上記1-1参照)。
- トロフィー定義数・ID・獲得条件・解放条件・保存キー・ランキング仕様・ネームフレーム画像パスは、No.233の名称を除き一切変更していません。

### 3-2. テスト

既存の保護テスト(`playwright_nameframes_batch6〜10.test.js`)は、`js/trophy.js`/`js/nameframes.js`/`css/style.css`/`js/app.js`/`index.html`がorigin/mainから意図した範囲以外に変更されていないことを厳密に検証する仕組みのため、本ラウンドの変更に合わせて許容範囲(allowlist)を拡張する必要がありました。

- `TROPHY_JS_RENAMES`配列にNo.233の置換ペアを追加(5件→6件)。既存の厳格な検証(指定箇所以外の変更があれば失敗)は維持しています。
- **将来的な誤検出防止**: 本PRがマージされ旧名称が`origin/main`から消えた後も正しく動作するよう、各置換チェックを「旧名称があれば置換が必要/新名称が既にあれば何もしない/どちらもなければ想定外の変更として失敗」という3分岐に変更しました。マージ前後どちらの`origin/main`状態でも正しく動作することをシミュレーションで確認済みです。
- `js/nameframes.js`差分チェックの許容フレームIDリストに`frame_233`を追加(各ファイルの`existingIds.length`期待値も1件ずつ減算)。
- `css/style.css`差分チェックを「既知の書き換え範囲外に差分がない」判定から「新ブロックがファイル末尾に純粋追記されていること」を許容する判定に変更(`!b.startsWith(a)`)。
- `js/app.js`差分チェックに、新規追加した5行のクリックハンドラのみを許容する処理を追加。
- `index.html`差分チェックの`stripSpecialSections`に、新規フッターボタン・新規セクション・新規scriptタグの3箇所を除去する`.replace()`を追加(origin/mainには存在しないパターンのためno-op)。

いずれも「指定範囲以外の変更があれば失敗」という既存の厳格さは維持したまま、今回の正当な追加のみを例外として許可する、このコードベースの既存の慣習に沿った拡張です。

`tests/trophy_hidden61_logic.test.js`のコメント1箇所も新名称に更新しました(アサーション自体は変更していません)。

標準回帰ランナー(`node tools/run-regression.js --parallel=4`)で全146ファイルを2回実行しました。

**1回目**(テストガード拡張の過程で、拡張未完了の中間状態を発見するために実行): 138/146成功。失敗のうち5件(`nameframes_batch6/7/8/9/10`全て)は、上記のテストガード拡張がまだ本番コードの追加分を認識していなかったことが原因(本番コードの不具合ではない)と判明し、上記の対応で解消しました。残り3件(`myprofile_lifetime_stats_integrity`/`map_uk_constituents`/`map_uk_labels_visibility`)はいずれも既知の並列負荷起因のタイムアウト(既存の基準)でした。

**2回目**(全テストガード拡張完了後の最終確認): **139/146成功、7件失敗**(総実行時間969.5秒)。失敗の内訳を個別に単独実行(`--sequential --filter=...`)で再検証し、以下のとおり分類しました。

| ファイル | 2回目結果 | 単独再実行結果 | 分類 |
|---|---|---|---|
| `playwright_encyclopedia_audit_fix08_writing.test.js` | タイムアウト | PASS(62.8s) | 並列負荷起因のフレーク(1回目では103.9秒でPASS済み) |
| `playwright_encyclopedia_profile_pilot.test.js` | タイムアウト | PASS(106.2s) | 並列負荷起因のフレーク(1回目では141.7秒でPASS済み) |
| `playwright_findcountry_hidden61_end_of_play_notify.test.js` | タイムアウト | PASS(89.7s) | 並列負荷起因のフレーク(1回目では114.1秒でPASS済み) |
| `playwright_findcountry_nomiss_record_logic.test.js` | タイムアウト | PASS(164.7s) | 並列負荷起因のフレーク(1回目は失敗リストに含まれず) |
| `playwright_map_uk_constituents.test.js` | タイムアウト | — | 既知の並列負荷フレーク(過去複数ラウンドで確立済みの基準) |
| `playwright_map_uk_labels_visibility.test.js` | タイムアウト | — | 既知の並列負荷フレーク(同上) |
| `playwright_nameframes_batch6.test.js` | exit 1(34件成功/3件失敗) | — | **既知の基準どおり**(No.235・246の10px境界問題、テスト69/70/72。本PRによる新規失敗は0件) |

**結論: 本ラウンドの変更に起因する新規の本番不具合・新規のテスト失敗は0件です。** 7件すべてが既存の並列負荷フレーク、または既に確立済みの既知の基準どおりの失敗です。

### 3-3. 画面確認

- ライセンス画面: 320px/390px/1280px幅での表示、オフライン時のエラー表示+再読み込み成功、ホーム画面からの遷移・戻るボタンでのトップ画面復帰を確認(スクリーンショット同梱)。
- iPhone縦向き相当(390px)・PC相当(1280px)は確認済み。iPhone横向き・実機iPad・実機iPhone・Xcode/Android Studioシミュレータでの確認は、本セッションの環境上実施できておらず**未検証**です。

## 4. 公開前の残存課題(第3弾からの引き継ぎ含む)

- No.325のトロフィー名称は依然B(未対応)のまま。今回の判断対象外です。
- No.214/229/234/245/194等、維持と判断した既存名称のリスク評価(第3弾の`license_final_audit_report.md`参照)は変わらず残存しています。特にNo.233以外にも既存作品の固有表現と一致する名称が残っている可能性があります。
- No.220/221のランドマーク意匠画像の懸念は本ラウンドの対象外で未対応です。
- 北キプロス国旗CC BY-SAのストア配布時の追加制限適合性は、新たな公式情報が得られず引き続き未確認です。
- Google PlayのIP関連ポリシーは、ユーザー側(ChatGPT)での確認情報を転記したものであり、本セッション自身が公式ページへ到達して直接確認したものではありません(第3弾から引き継ぎ、本ラウンドでも再確認していません)。
- AI生成サービスの利用規約原文の全面確認は未完了です。
- iOS/Android実機・シミュレータでの最終確認は未実施です(上記3-3参照)。

## 5. マージ可否の所見

今回のスコープ(No.233名称変更、No.244/325画像差し替え、ライセンス表示機能の追加、THIRD_PARTY_LICENSES.mdの更新)に限って見れば、機械的差分検証・保護テスト・2回の全体回帰テスト(新規不具合0件)・画面確認のいずれにおいても問題は見つかっていません。ただし上記4節の残存課題(特にNo.325名称、他の維持名称のリスク、ストア提出前の法務確認)は未解決のままです。マージの最終判断はユーザーにお任せします。**本PRはマージしていません。**
