# 販売・課金対応 Stage 3B 同期結果報告書(購入案内・比較画面のCapacitor版反映)

## 1. 前提確認

| 項目 | 状態 |
|---|---|
| PR #223 | マージ済み(head `86d6fea`、マージコミット `51c3c71`) |
| 同期前のCapacitorブランチ | `claude/capacitor-app-prototype` @ `164d229` |
| 分岐点 | `1da3f0c`(PR #221マージ) |
| 両側で同じファイルを変更した箇所 | 0件 |

## 2. 同期結果

`origin/main` を通常のマージ(rebase・force-pushなし)で取り込みました。競合はありません。
マージコミット: `9d4bd37`

## 3. 変更ファイル一覧(`164d229` との差分)

| 区分 | ファイル |
|---|---|
| アプリ本体(main由来) | `index.html` `css/style.css` `css/encyclopedia.css` `js/app.js` `js/encyclopedia.js` `js/entitlement.js` `js/findcountry.js` `js/trophy.js` |
| テスト(main由来) | `tests/playwright_monetization_stage3_ui.test.js` `tests/playwright_monetization_stage3_revision.test.js` |
| 報告書(main由来) | `monetization_stage3_*.md` 6件 |
| 本作業で追加 | 本報告書 |

- `app/` 配下の変更は0件です。アプリ名、Bundle ID(`com.prototype.wfqapp`)、署名設定、WORLDのアプリアイコン、`assemble_www.sh`、`capacitor.config.ts` は同期前のままです。
- mainとのアプリ本体の差は `css/map.css` と `js/map.js` のみです(iOSセーフエリア対策。維持されています)。
- 購入案内のための新しいファイルは無いため、`assemble_www.sh` の許可リストの変更は不要でした。

## 4. assemble・同期・ビルド確認

| 確認 | 結果 |
|---|---|
| `npm ci` / `npm run assemble` | 成功。`app/www/index.html` にのみネイティブ識別フラグを注入(リポジトリ直下の `index.html` には無し) |
| `npx cap sync` | 成功(iOS・Android)。Node 22では実行不可のため、一時的にNode 24を使用 |
| 同梱内容 | iOS・Androidの `public` は `app/www` と一致(Capacitor自動生成の `cordova.js` `cordova_plugins.js` を除く) |
| Androidビルド | 成功(`assembleDebug`)。APK内の `assets/public` は `app/www` と一致(Capacitor自動生成の2ファイルを除く)、パッケージ名は `com.prototype.wfqapp` のまま。APKのSHA-256: `75a71ba186c164e24407e580f4970ff2bb9fa30a4a40d6cc970ec0f1441f16c8`。Maven Centralの一時的なレート制限(429)があり、再試行で成功しました |
| iOSビルド | 未実施(Linux環境のためXcodeが使えません) |

## 5. テスト結果

| テスト | 結果 |
|---|---|
| Stage 3 不具合修正テスト(S3-01〜S3-06、フォーカス復帰) | 95/95 |
| Stage 3 UIテスト | 74/74 |
| 購入権利ゲートテスト | 138/138 |
| 地図セーフエリアテスト | 26/26 |
| 同梱資産の確認(iOS・Androidの `public` とWeb版を直接開いて確認) | 45/45 |

同梱資産の確認では、Capacitorの模擬オブジェクトを使わず、組み立て時のフラグだけでアプリ版と判定されることを確認しました。
内容は、ホームの案内、ロック表示、比較画面(¥400・買い切り)、購入・復元(準備中のため解放されない)、権利の切り替え時の画面同期とフォーカス復帰、
失効時の図鑑詳細本文の非表示、横向きのダイアログ、図鑑216件、トロフィー456種(カード424枚)、Web版の購入案内非表示、
コンソールエラー0件、外部通信0件です。

全体回帰テストとトロフィー全件の再分類は、ご指示どおり実施していません。

## 6. Macで iPhone実機へ反映する手順

リポジトリのフォルダで実行します。

```bash
cd "リポジトリのフォルダ"

git status
git fetch origin
git switch claude/capacitor-app-prototype
git pull --ff-only origin claude/capacitor-app-prototype
git log --oneline -3

cd app
node -v          # v24以上が必要です
npm ci
npm run assemble
npx cap sync ios
npx cap open ios
```

Xcodeが開いたら次の順で操作します。

1. 左上の実行先で、接続したiPhoneを選ぶ。
2. 「Signing & Capabilities」のTeamが前回と同じであることを確認する。
3. Product → Clean Build Folder(⇧⌘K)。
4. 実行(⌘R)。

- 今回の同期は `app/` 配下を変更していないため、手元の署名設定と競合しない見込みです。
- `git pull` が止まった場合は、`reset` や `checkout .` はせず、表示内容をお知らせください。
- アプリは削除せず上書きインストールしてください(削除すると保存データが消えます)。

## 7. 実機確認チェックリスト

### 未購入状態(通常の起動)
- [ ] 上書き後もプロフィール、実績、ランキング、トロフィーが残っている
- [ ] ホームに無料版の案内が出る
- [ ] 国旗・首都クイズは10問が遊べて、20問以上は🔒と案内ダイアログになる
- [ ] 「どこかな？」は初級の無料コースが遊べて、他は🔒になる
- [ ] 図鑑は30件が閲覧でき、他は案内になる。「無料版のみ表示」が動く
- [ ] 謎解きは10問が遊べて、世界七不思議は🔒になる
- [ ] 比較画面:2枚のカード、¥400(買い切り)、最後までスクロールできる、戻るで元の位置に戻る
- [ ] 比較画面とトロフィー一覧の上部ヘッダーが、時計やDynamic Islandに重ならず、余白も不自然でない
- [ ] 「購入する」「購入を復元する」を押すと準備中の案内が出て、解放されない
- [ ] ホーム下部の「購入情報」ダイアログが開閉できる。横向きでも「閉じる」が押せる
- [ ] 世界地図の上部バーがセーフエリアに重ならない
- [ ] 機内モードでも起動し、案内画面が表示される

### 購入済み状態(任意。開発用の確認)
実際の課金は未実装のため、アプリ内の操作では購入済みになりません。確認する場合は、
Xcodeから起動中のアプリにMacのSafari「開発」メニューから接続し、コンソールで次を実行します
(実機での接続可否は未確認です)。

```js
localStorage.setItem("wfq_v1_purchase_entitlement", JSON.stringify({schemaVersion:1,unlocked:true,source:"manual-test"}))
```

- [ ] 約1秒以内に🔒と案内が消え、全コースが遊べる
- [ ] 終了後 `localStorage.removeItem("wfq_v1_purchase_entitlement")` を実行すると無料版表示に戻る

## 8. 未確認事項・残課題

- iOSのビルドと実機での表示・操作は未確認です。
- Androidの実機・エミュレータでの起動は未確認です。
- StoreKit・Google Play Billingは未実装です(今回の対象外)。
- 画面の確認はChromiumで行っており、iOSのWebKitやセーフエリアの実寸は再現していません。
- mainへの追加マージ、ストア公開は行っていません。
