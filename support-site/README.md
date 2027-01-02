# 世界の国旗クイズ サポートページ

App Storeの「サポートURL」と「プライバシーポリシーURL」に使うページです。

- `public/index.html`:サポートページ
- `public/privacy.html`:プライバシーポリシー

2つのHTMLは、ゲーム本体のリポジトリで自動的に作っています。**直接編集しないでください。** 直したいときは、ゲーム本体の `index.html`(ポリシーの本文)、`js/app-info.js`(運営者名や連絡先)、`tools/build-support-site.js`(サポートの文章)を変更し、`node tools/build-support-site.js` を実行します。

## 公開の手順

ゲーム本体とは別の、専用のリポジトリから公開します。1つのリポジトリで公開できるGitHub Pagesは1つで、ゲーム本体はすでにWeb版で使っているためです。

1. 専用の公開リポジトリを作る(例:`world-flag-quiz-support`)。
2. 公開URLが決まるので、ゲーム本体の `js/app-info.js` に、そのURLと、運営者名・お問い合わせ先・保存期間・制定日を書く。
   - URLの形:`https://<ユーザー名>.github.io/<リポジトリ名>/privacy.html`
3. ゲーム本体で `node tools/build-support-site.js` を実行し、内容を確認する。
4. 専用リポジトリの Settings → Pages → Build and deployment → Source を「GitHub Actions」にする(最初の1回だけ)。
5. この `support-site/` の中身(`.github` を含む)を、専用リポジトリの一番上の階層に置く。`main` に入ると自動で公開される。
6. スマホで2つのページを開き、リンクとメールの宛先を確認する。
7. App Store Connectの「サポートURL」と「プライバシーポリシーURL」に登録する。

「準備中」の項目が残っている間は、公開の処理が止まります。

## 公開後の更新

ゲーム本体で作り直した `public/` を、専用リポジトリにPull Requestで反映します。`main` へのマージで自動的に公開されます。
