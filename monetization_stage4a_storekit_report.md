# 販売・課金対応 Stage 4A 実装報告書(iOS版 StoreKit 2)

> **更新**:Codexの独立点検を受けた修正を反映しています。指摘ごとの修正前後の結果と、追加の実機確認項目は [monetization_stage4a_codex_fix_report.md](monetization_stage4a_codex_fix_report.md) をご覧ください。
>
> **未解決の確認事項**:iPhone実機のローカルテストで、購入の承認待ち中に完全版が解放されました。調査結果と再確認の手順は [monetization_stage4a_pending_fix_report.md](monetization_stage4a_pending_fix_report.md) にあります。

## 1. 結論と未検証事項

StoreKit 2による購入・復元・権利確認を実装しました。画面側(JavaScript)は、ネイティブ側の応答を再現した自動テストで確認済みです。

**次の項目はクラウド環境(Linux)で実施できないため、未検証です。**

- Apple純正のSDKを使ったSwiftのコンパイルと、iOSアプリのビルド(Linux上で、模擬StoreKitを使ったコンパイルと動作だけ確認)
- StoreKitとの実際の通信、Appleの購入画面、署名検証、返金の反映
- 同梱したXcodeスキームが `.storekit` ファイルを正しく参照すること(手順7-2で確認してください)
- iPhone実機・iOS WebViewでの表示と操作

Macでのビルドと、手順7・8の確認が終わるまで、マージの判断は保留することをおすすめします。

## 2. 前提

| 項目 | 内容 |
|---|---|
| ブランチ | `claude/monetization-stage4a-storekit` |
| 基準 | `claude/capacitor-app-prototype` @ `61016e0` |
| iOS最低対応バージョン | 16.0(変更なし。StoreKit 2はiOS 15以降) |
| Capacitor | 9.2.1、Swift Package Manager構成(変更なし) |
| Bundle ID・署名設定 | 変更なし(`com.prototype.wfqapp`) |
| 追加した外部ライブラリ | なし(Apple標準のStoreKitのみ) |

## 3. 課金システムの設計概要

```
画面(js/app.js ほか)
  └ EntitlementModule(js/entitlement.js) … 権利の判定と画面への通知
      └ WFQStoreKitPlugin.swift … Capacitorとの橋渡し
          └ WFQStoreManager.swift … StoreKit 2の処理
              └ WFQEntitlementLedger.swift … 取引の新旧と権利の判定
```

| ネイティブ側の機能 | 内容 |
|---|---|
| `getProduct` | 商品情報とストアの表示価格を取得 |
| `purchase` | 購入。画面に出ていた価格と現在のストア価格が違う場合は、購入を始めず新しい価格を返す |
| `restore` | 購入の復元。利用者がボタンを押したときだけAppleに問い合わせる |
| `getEntitlement` | 現在の購入権利を取得 |
| `entitlementChanged`(通知) | 承認待ち購入の承認、返金、他端末での購入、アプリ復帰を通知 |

JavaScriptから購入権利を書き込む機能はありません。

### 処理結果ごとの動作

| 結果 | 完全版 | 画面表示 |
|---|---|---|
| 購入成功 | 解放 | 購入が完了しました |
| キャンセル | 変化なし | 料金は発生していない旨を表示 |
| 保留(承認待ち) | 変化なし。承認の通知が届くと自動で解放。5分間は購入の申請を重ねない | 承認待ち |
| 5分間応答なし | 変化なし。ボタンを再び使えるようにし、遅れて届いた結果も反映 | 完了を確認できなかった旨を表示 |
| 通信エラー・購入制限・検証失敗など | 変化なし | 理由ごとの案内 |
| 返金・権利失効 | 再ロック | 表示中の画面に鍵マークが戻る |
| 購入済みで再度購入 | 解放のまま | 購入処理を始めず、購入済みと案内 |
| 処理中の連打 | 変化なし | ボタンを無効化。JavaScript側とSwift側の両方で二重実行を拒否 |

### 価格

- iOS版の金額はStoreKitの表示価格だけを使います。取得できないときは「価格を取得できません」と表示し、購入は始めません。
- 400円は `.storekit` のテスト用設定です。正式価格はApp Store Connectの設定がそのまま表示されます。
- Android版は、課金が未実装のため従来の「¥400」表示と「準備中」の案内を維持しています。

## 4. 購入権利の判定・保存方式

- **根拠**:StoreKit 2が署名を検証した取引だけです。商品IDと種類(非消耗型)が一致し、返金・取り消しが無いことを確認します。`latest(for:)` にだけある取引では解放しません。
- **保存**:アプリ側では購入済みフラグを保存しません。判定結果は起動中のメモリにだけ持ち、起動のたびにStoreKitへ確認します。
- **旧データ**:localStorageの `wfq_v1_purchase_entitlement` は読み書きしません。値が残っていても、書き換えても解放されません。
- **確認する時点**:起動時、アプリ復帰時、通信の再接続時、購入・復元・購入案内の表示時、StoreKitからの通知時。起動時に失敗した場合は2秒・10秒・30秒後に再試行します。
- **オフライン**:StoreKitは端末内の署名付き取引を参照するため、購入済みなら通信なしでも解放される設計です(実機は未検証)。
- **「未購入」と「確認できない」の区別**:通信エラー・応答なし・不正な応答では、確認済みの権利を取り消しません。未確認の権利を解放することもありません。
- **応答の前後**:取引の新旧はSwift側の台帳が署名日時で決め、判定に通し番号を付けます。画面側は新しい番号だけを反映するため、古い結果では上書きされません。詳細は `monetization_stage4a_recheck_fix_report.md` の3章と `monetization_stage4a_final_fix_report.md` の2章にあります。

## 5. 変更ファイル一覧

| 区分 | ファイル | 内容 |
|---|---|---|
| iOS(新規) | `app/ios/App/App/WFQStoreManager.swift` | StoreKit 2の処理 |
| iOS(新規) | `app/ios/App/App/WFQEntitlementLedger.swift` | 取引の新旧と権利の判定 |
| iOS(新規) | `app/ios/App/App/WFQStoreKitPlugin.swift` | Capacitorプラグイン |
| iOS(新規) | `app/ios/App/WFQStoreKitTest.storekit` | ローカルテスト用の商品設定。アプリには同梱しない |
| iOS(新規) | `app/ios/App/App.xcodeproj/xcshareddata/xcschemes/App-StoreKitTest.xcscheme` | テスト専用スキーム |
| iOS | `app/ios/App/App/CapacitorView.swift` | プラグインの登録 |
| iOS | `app/ios/App/App/Info.plist` | 仮の商品ID `WFQFullVersionProductID` |
| iOS | `app/ios/App/App.xcodeproj/project.pbxproj` | 上記ファイルの登録のみ |
| 共通 | `js/entitlement.js` | 権利判定をStoreKit連携へ置き換え。モック購入を削除 |
| 共通 | `js/app.js` | 価格・処理中・結果の表示 |
| 共通 | `css/style.css` | 無効時のボタンの薄い表示(1規則) |
| テスト | `tests/playwright_monetization_stage4a_storekit.test.js` `tests/_storekit_bridge_stub.js` | 新規 |
| テスト | `tests/entitlement_ordering_logic.test.js` | 新規。応答の順序の確認 |
| テスト | `tests/swift/entitlement_ledger/main.swift` | 新規。台帳の単体テスト |
| テスト | `tests/playwright_entitlement_gates.test.js` `tests/playwright_monetization_stage3_ui.test.js` `tests/playwright_monetization_stage3_revision.test.js` | 偽ブリッジ経由で権利を切り替える形へ変更 |

世界図鑑、トロフィー、プロフィール、謎解き、どこかな？、保存処理、画像、`index.html`、`assemble_www.sh`、Androidのソースは変更していません。

既存テストの変更点:

- 廃止した `readEntitlementCache` の確認を、`refreshFromStore` の確認へ置き換えました(ゲートテスト13-4)。
- 「準備中」の案内を確認する2か所は、課金プラグインが無い環境(Android相当)として実行します。
- 不具合修正テストEは、非表示の画面に残ったバッジまで数えて待ち続けていたため、対象を表示中の難易度選択画面に限定しました。

## 6. テスト結果

| テスト | 結果 |
|---|---|
| Stage 4A専用(新規) | 171/171 |
| 応答の順序(新規) | 159/159 |
| Swiftの台帳の単体テスト(新規) | 71/71 |
| 購入権利ゲート | 138/138 |
| Stage 3 UI | 74/74 |
| Stage 3 不具合修正 | 95/95 |
| 地図セーフエリア、プロフィール、称号・国旗同期、謎解き3種、トロフィー一覧2種、モーダル操作 | 9ファイルすべて成功 |
| 図鑑データ検証(strict) | 異常なし。警告1,141件 |
| `npm run assemble`・`npx cap sync` | 成功。テスト用の偽ブリッジと `.storekit` がアプリに入らないことを確認 |
| Androidビルド(`assembleDebug`) | 成功 |

- **検出力の確認**:保護処理を1つずつ外した66通りで、順序のテストまたはSwiftの検証が失敗することを確認しました。
- **既存の失敗**:ネームフレーム第6〜10弾のテストは計8件失敗します(第6弾4件、第7〜10弾 各1件)。基準の `61016e0` でも同じ8件が失敗し、新しい失敗はありません。このうち5件は「実装ファイルがmainから変わっていないこと」を確認するテストで、基準の時点で失敗しているため、今回の差分の確認には使えません。
- 全体回帰テストは実施していません。

### ご指定のテスト項目との対応

| 項目 | 専用テストの番号 |
|---|---|
| 未購入状態/正常購入 | 1/2 |
| キャンセル・保留・失敗 | 3、4 |
| 二重購入防止 | 4、5、6 |
| 購入復元 | 7 |
| 再起動後の権利保持 | 8 |
| 返金・権利失効 | 9 |
| オフライン起動と再接続 | 10、11、12 |
| 権利変化時の画面同期 | 9、16、23(Stage 3の2ファイルでも確認) |
| トロフィー通知中の権利変化 | 17 |
| プロフィール・実績・トロフィーの維持 | 17、18 |
| Web版・Android版への影響 | 19、20 |
| 改ざん・価格の不一致 | 14、15 |

これらはStoreKitの応答を再現した確認です。StoreKit本体の動作は手順7・8で確認してください。

## 7. MacとXcodeでのStoreKitテスト設定手順

### 7-1. 取得とビルド準備

```bash
cd "リポジトリのフォルダ"
git status
git fetch origin
```

`git status` に `app/ios/App/App.xcodeproj/project.pbxproj` が出た場合は、手元の署名(Team)設定です。今回の変更と重なるため、次のコマンドで退避してください(削除はされません)。

```bash
git stash push -m "signing" -- app/ios/App/App.xcodeproj/project.pbxproj
```

続けて実行します。

```bash
git switch claude/monetization-stage4a-storekit
git pull --ff-only origin claude/monetization-stage4a-storekit

cd app
node -v          # v24以上が必要です
npm ci
npm run assemble
npx cap sync ios
npx cap open ios
```

途中で止まった場合は、`reset` や `checkout .` をせず、表示内容をお知らせください。

### 7-2. Xcodeの設定

1. ターゲット「App」→「Signing & Capabilities」で、前回と同じTeamを選ぶ。Bundle IDは変更しない。
2. 画面上部のスキームで **App-StoreKitTest** を選ぶ。
3. Product → Scheme → Edit Scheme → Run → Options の「StoreKit Configuration」が **WFQStoreKitTest.storekit** であることを確認する。「None」や見つからない表示なら、一覧から選び直す。
4. ⌘Bでビルドする。エラーが出た場合は、その文面をそのままお送りください。
5. 実行先を選び、⌘Rで起動する。

通常の「App」スキームが一覧に無い場合は、Manage Schemes →「Autocreate Schemes Now」で作成できます。通常のスキームではテスト用の商品を使わないため、価格は「価格を取得できません」と表示されます。

### 7-3. テスト用の操作

- 取引の確認・削除・返金・承認:Debug → StoreKit → Manage Transactions
- 承認待ち・購入の中断・エラーの再現:`WFQStoreKitTest.storekit` を開き、EditorメニューまたはConfiguration Settingsで設定(項目名はXcodeの版で異なります)

ローカルテストでは実際の請求は発生しません。

## 8. iPhone実機での購入テスト手順

アプリは削除せず、上書きで実行してください(削除すると保存データが消えます)。ホーム画面のアイコンから起動するとテスト用の商品設定が使われない可能性があるため、再起動の確認もXcodeの⌘Rで行ってください。

- [ ] 起動後、プロフィール・実績・トロフィー・ランキングが残っている
- [ ] 比較画面に¥400が表示される
- [ ] 購入画面でキャンセル → 案内が出て、未購入のまま
- [ ] 購入 → 完全版になり、鍵マークと無料版案内が消える
- [ ] ⌘Rで再起動 → 完全版のまま
- [ ] 機内モードで⌘Rから起動(ケーブル接続) → 完全版のまま
- [ ] Manage Transactionsで返金 → 表示中の画面が無料版へ戻る
- [ ] もう一度購入できる
- [ ] 「購入情報」→「購入を復元する」で、購入済みなら復元、取引を削除した後なら「見つかりません」と出る
- [ ] 承認待ちを有効にして購入 → 承認待ちの案内が出て、承認するまで無料版のまま。承認すると自動で完全版になる(手順は `monetization_stage4a_pending_fix_report.md` の5章)
- [ ] エラーの再現を有効にして購入 → 案内が出て、もう一度操作できる
- [ ] `.storekit` の価格を500へ変えて再起動 → 画面も¥500になる(確認後に400へ戻す)
- [ ] 購入ボタンを連打しても、購入画面は1回だけ出る
- [ ] 購入画面を開いたままアプリを切り替えて戻っても、操作できる
- [ ] 返金後もプロフィール・実績・トロフィーが残っている

Stage 3Bで案内した `localStorage.setItem(...)` による購入済み表示は、今回から使えません。

F1〜F4の修正に関する追加確認と、実機で確定する必要がある事項は `monetization_stage4a_final_fix_report.md` の6章にあります。

## 9. セキュリティ上の注意事項

- 端末内で完結する方式です。サーバーでの購入検証はありません。
- 脱獄端末や、アプリ自体を改造された場合の解放は防げません。400円の買い切りでは、サーバーを持たない運用の簡潔さを優先した設計です。
- 有料コンテンツのデータはアプリ内に含まれます。鍵は画面と機能の制限であり、暗号化ではありません。
- 開発ビルドは、Safariの開発メニューから画面側の処理を書き換えられます。公開ビルドでWebViewの調査機能が無効であることを、公開前に確認してください。
- `.storekit` とテスト用スキームは公開アプリには入りません。テスト用スキームはアーカイブの対象外にしています。
- 返金の反映は、StoreKitが端末へ通知した時点になります。長くオフラインの端末では遅れます。
- 証明書、Team ID、パスワード、APIキーはリポジトリに含めていません。

## 10. App Store Connectで今後必要な登録作業

1. Apple Developer Programへの登録
2. 有料アプリ契約(Paid Apps Agreement)への同意、銀行口座・税務情報の登録
3. 正式なBundle IDの決定と登録、App内課金の有効化(現在は試作用ID)
4. アプリの新規登録(名称、カテゴリ、年齢制限など)
5. App内課金の作成:種類は「非消耗型」、参照名、商品ID、日本の価格400円
6. 商品の表示名・説明文(日本語)、審査用スクリーンショット、審査メモ
7. ファミリー共有の可否(テスト設定は「なし」。一度有効にすると戻せないため、事前に判断が必要)
8. 販売する国・地域と、日本以外の価格
9. Sandboxテスターの作成と、Sandbox・TestFlightでの購入確認
10. プライバシーポリシーURL、サポートURL、Appのプライバシー情報
11. 初回は、アプリ本体と課金商品を一緒に審査へ提出

商品IDは一度使うと、商品を削除しても再利用できません。正式なBundle IDを決めてから作成してください。

### 正式な商品IDへの変更方法

次の3か所を同じ値に変更します。1か所でも違うと、購入しても解放されません。

- `app/ios/App/App/Info.plist` の `WFQFullVersionProductID`
- `app/ios/App/WFQStoreKitTest.storekit` の `productID`
- `js/entitlement.js` の `FULL_VERSION_PRODUCT_ID`

3か所の不一致は専用テスト(N-1)で検出します。

## 11. 実施していないこと

mainおよびCapacitor試作版へのマージ、ストア公開、実際の決済、Apple Developer Programへの登録、契約、Google Play Billingの実装。
