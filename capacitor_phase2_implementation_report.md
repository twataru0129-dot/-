# iOS・Androidアプリ化 第2弾「Capacitor導入・試作版構築」実装報告書

作成日: 2026年12月27日
対象ブランチ: `claude/capacitor-app-prototype`(起点: origin/main `069f394`、PR #212マージ後)
アプリID: `com.prototype.wfqapp`(**試作用の仮ID。販売用の正式IDは未確定**)
アプリ名: 「世界の国旗クイズ(試作版)」

本フェーズは試作版の構築・検証のみを目的とし、**マージ・公開・ストア登録・有料契約・
証明書発行は一切行っていない**。

## 1. 実施内容サマリ

| 項目 | 結果 |
|---|---|
| アプリ用配布物(許可リスト方式でのwww組み立て) | ✅ 実施・機械的検証済み |
| Capacitor導入(バージョン固定) | ✅ 実施(9.2.1で固定) |
| Androidプロジェクト生成 | ✅ 実施 |
| **Android実機ビルド(APK生成)** | ✅ **実施・成功**(想定を超えて完了) |
| iOSプロジェクト生成(ファイルのみ) | ✅ 実施 |
| iOS実ビルド・実機/シミュレータ確認 | ❌ **未実施**(本環境はmacOS非搭載のLinuxコンテナのため、原理的に実行不可能。4節にMacBook手順を記載) |
| Android実機/エミュレータでの起動確認 | ❌ **未実施**(本環境に`/dev/kvm`が無く、ハードウェア仮想化支援を要するAndroidエミュレータを起動できないため。4節にMacBook/実機手順を記載) |
| オフライン動作・3D地球儀・効果音・保存系の検証 | ⚠️ **一部実施**(同一のバンドル資産をヘッドレスブラウザで検証。実機WebViewでの検証ではない。3節に詳細) |
| GitHub Pages版への影響 | ✅ 影響なしを確認 |

## 2. アプリ用配布物(許可リスト方式)

### 2.1 組み立てスクリプト

`app/assemble_www.sh` を新規作成。`.github/workflows/pages.yml` の本番サイト組み立て
ロジック(許可リスト方式: 必要なファイルだけを明示的にコピーする、除外リスト方式では
ない)をそのまま踏襲し、アプリ配布に限り第三者ライセンス表記(`THIRD_PARTY_LICENSES.md`)
を追加で同梱する。

コピー対象: `index.html`・`manifest.json`・`apple-touch-icon.png.PNG`・`assets/`・
`css/`・`js/`・`THIRD_PARTY_LICENSES.md`

### 2.2 機械的検証結果

```
Total files copied: 1940
Violations found: 0
Top-level entries: ['THIRD_PARTY_LICENSES.md', 'apple-touch-icon.png.PNG',
  'assets', 'css', 'index.html', 'js', 'manifest.json']
Missing expected: none
Unexpected extra top-level entries: none
```

`dev/`・`tests/`・`tools/`・`validation/`・`docs/`・`.github/`・`.git/`・リポジトリ
直下の59件超の内部報告書(`*_report.md`)・検証CSV・認証情報に該当するファイル
(`.env`・`credentials*.json`・`*.pem`・`*.key`等)を対象に、ディレクトリ名・
ファイル名パターンの両方で機械的に不在を確認した(スクリプトと結果は検証ログに
同梱)。総サイズは約74MB。

**さらに、実際にビルドしたAPKを展開して`assets/public/`配下を直接確認し、
組み立てた`www/`と完全に一致すること(index.htmlがバイト単位で同一)、かつ
APK内にも開発用ファイルが一切含まれていないことを二重に確認した。**

## 3. Capacitor導入・バージョン固定

### 3.1 選定したバージョン

npmレジストリで実際に`latest`タグが指す最新安定版を確認した上で、以下に固定した
(`--save-exact`、`package.json`に記録済み):

- `@capacitor/core`: 9.2.1
- `@capacitor/cli`: 9.2.1(devDependencies)
- `@capacitor/android`: 9.2.1
- `@capacitor/ios`: 9.2.1

### 3.2 環境固有の制約と対応

- Capacitor 9.2.1のCLIはNode.js 24以上を要求する(`node --version`が22.xの
  本セッション既定環境では`[fatal] The Capacitor CLI requires NodeJS >=24.0.0`
  で実行不可)。**本セッションのシステムNodeは変更せず**、Node.js 24.11.0の
  公式バイナリを`/tmp`配下にのみ展開し、Capacitor関連コマンド実行時だけ
  `PATH`に追加する方式で対応した(リポジトリ・システム設定への変更なし)。
- Android実ビルドのため、本セッションの環境のネットワーク許可リストに
  `dl.google.com`・`maven.google.com`・`androidx.dev`・`repo.maven.apache.org`
  を追加する許可を得た(Android Gradle PluginおよびAndroid SDKの取得に必須。
  ユーザー様の承認済み)。

## 4. Androidプロジェクト・ビルド結果

### 4.1 生成・ビルド環境

| 項目 | 値 |
|---|---|
| Gradle | 9.8.2(Gradle Wrapperが自動取得) |
| Android Gradle Plugin | 9.4.1(Capacitor 9.2.1の既定) |
| JDK | 21(本セッション既存のOpenJDK) |
| compileSdkVersion / targetSdkVersion | 37 |
| minSdkVersion | 26 |
| Android SDK Platform / Build-Tools | platforms;android-37.0 / build-tools;37.0.0(本セッションに新規取得) |

**targetSdkVersion 37は、Google Playが2026年8月31日以降の新規提出に要求する
API レベル36以上の条件を満たしている**(Capacitor 9.2.1の既定値のまま、追加の
設定変更は不要だった)。

### 4.2 ビルド結果

```
BUILD SUCCESSFUL in 16s
65 actionable tasks: 61 executed, 4 up-to-date
```

デバッグ用APK(`app-debug.apk`、73,368,962バイト)の生成に成功した。
SHA-256: `61df3876362e8d3267d38b411b75d332355a324b3ec8603aad30adcfaf1084a3`

`aapt dump badging`による確認結果:
```
package: name='com.prototype.wfqapp' versionCode='1' versionName='1.0'
sdkVersion:'26'  targetSdkVersion:'37'
application-label:'世界の国旗クイズ(試作版)'
```

APK内の`assets/public/`(実際に端末へ同梱されるWeb資産)を展開し、
2.1節で組み立てた`www/`とindex.htmlがバイト単位で同一であることを確認。
**Web資産は外部Webサイトへの単純な接続方式ではなく、端末内に同梱される
方式であることを、ビルド成果物そのもので確認済み。**

### 4.3 実機・エミュレータでの起動確認(未実施)

本セッションの実行環境には`/dev/kvm`が存在せず、ハードウェア仮想化支援を
利用するAndroidエミュレータを実用的な速度で起動できない。そのため、**実機/
エミュレータ上での起動・操作確認は未実施**。4.5節に実行手順を記載する。

## 5. iOSプロジェクト生成(ファイルのみ)

`npx cap add ios` を実行し、Xcodeプロジェクト一式(`App.xcodeproj`・SPM
パッケージ`CapApp-SPM`・`Info.plist`・起動画面等)の生成に成功した。
Capacitor 9ではCocoaPodsが既定ではなくSwift Package Manager(SPM)方式に
変更されており、ファイル生成自体はXcode非搭載環境でも完了する。

ただし、本セッションの環境には`xcodebuild`・`xcrun`・`pod`のいずれも
存在せず(Linux環境であり原理的にXcodeは動作しない)、**実ビルド・
シミュレータ/実機での起動確認は不可能であり、未実施**。4.6節にMacBookでの
実行手順を記載する。

`ios/App/App/public/`に同梱されたWeb資産も、Android版と同じく組み立てた
`www/`と一致することを確認済み。

## 6. 実施した検証(ヘッドレスブラウザによる代替確認)

実機・エミュレータでの確認ができないため、**同一のWeb資産バンドル
(`app/www/`、実際にAPK・iOSプロジェクトへ同梱されたものと同一)を、
外部通信を遮断したヘッドレスChromiumで検証した**。これはCapacitorの実際の
WKWebView/Android WebViewでの挙動を保証するものではなく、あくまで
「同梱されたWeb資産自体が単一オリジン・外部通信なしで正しく動作するか」の
代替確認である点に留意されたい。

```json
{
  "firstRunShowsProfileCreate": true,
  "homeLoadedAfterProfileSeed": true,
  "externalRequestsAttempted": [],
  "webglAvailable": true,
  "findcountryDifficultyScreenReached": true,
  "webAudioAvailable": true,
  "soundManagerUnlockCalled": true,
  "storageRoundTrip": { "profileId": "p1", "trophyEarned": true, "localStorageKeyCount": 2 },
  "storagePersistsAfterReload": true,
  "consoleErrors": []
}
```

- **オフライン動作相当**: 外部ドメインへの全リクエストを強制遮断した状態で
  起動・ホーム画面到達・モード選択画面への遷移を確認。遮断中に発生した
  外部リクエストは0件(`externalRequestsAttempted: []`)。同一オリジン内の
  リクエスト(CSS・JS・画像等)はすべて許可されており、それらも正常に
  読み込まれていることをスクリーンショットで確認(本報告書添付)。
- **3D地球儀**: WebGLレンダリングコンテキスト自体がこのブラウザエンジンで
  利用可能であることを確認(`webglAvailable: true`)。実際に3D地球儀画面
  (国を探すモードの難易度選択から先)まで遷移してのglobe.gl初期化・canvas
  描画の確認は、画面固有のセレクター調査が追いつかず今回は未実施。
  js/map.js側には既存のWebGL対応検出(`hasWebGL()`)と非対応時フォール
  バックが実装済みであることはコードレベルで確認済み(第1弾調査結果を再確認)。
- **効果音**: Web Audio API自体の可用性(`webAudioAvailable: true`)と、
  既存の`SoundManager.unlock()`呼び出しがエラーなく完了することを確認。
  実際の音声再生・音量・iOS固有の自動再生制限下での挙動は実機確認が必要。
- **プロフィール・トロフィー・ランキングの保存**: プロフィール作成
  (localStorageへの書き込み)・トロフィー獲得(`TrophyModule.awardIfNew`)・
  ページ再読み込み後の保持(`storagePersistsAfterReload: true`、アプリの
  終了・再起動に相当する操作の代替確認)を確認。
- **コンソールエラー**: 上記一連の操作中、JavaScriptエラーは0件。

代表スクリーンショット3枚(初回起動のプロフィール作成画面、ホーム画面、
モード選択画面)を本報告書に添付する(いずれも実際にビルドされた
`app/www/`资産をそのまま描画したもの)。

## 7. GitHub Pages版への影響

- 既存の`index.html`・`css/`・`js/`・`assets/`等、リポジトリ直下の
  追跡済みファイルは**一切変更していない**(`git status`で新規追加の
  `app/`ディレクトリ以外に差分が無いことを確認済み)。
- `app/www/`はリポジトリへコミットしない(`app/.gitignore`で除外。
  `assemble_www.sh`でいつでも再生成できる、本体ファイルからの複製物のため)。
- 以上により、**GitHub Pages版の既存動作・デプロイには一切影響しない**。

## 8. 保留事項(今回あえて変更しなかった事項)

- **localStorage処理**: ご指示どおり、今回の試作では現状のまま維持した。
  販売版では、データ消失対策(永続化方式の見直し・バックアップ・復元)・
  Web版からのデータ移行の実装を別途検討する方針を確認している(第1弾
  報告書の既存リスクと同じ)。
- 素材・名称の変更、課金機能、広告、オンラインランキングの新規実装は
  一切行っていない。

## 9. MacBookでの実行手順(iOS・Android実機/シミュレータ確認用)

本PRのブランチをMacBookでチェックアウトした前提の手順。

### 9.1 事前準備

```bash
git fetch origin
git checkout claude/capacitor-app-prototype
node --version   # 24系を推奨(Capacitor 9.2.1のCLI要件)
```

Node.jsが24未満の場合は、[nodejs.org](https://nodejs.org/)または`nvm`等で
24系を導入する。

### 9.2 Web資産の組み立てとCapacitor同期

```bash
cd app
npm install
bash assemble_www.sh
npx cap sync
```

### 9.3 Android(Android Studio必須)

1. [Android Studio](https://developer.android.com/studio)を導入(本報告書
   作成時点で最新の安定版を推奨)。
2. `npx cap open android` でAndroid Studioが起動する(または `app/android`
   フォルダを直接開く)。
3. 初回はAndroid Studioが必要なSDKコンポーネント(本検証で確認した
   `platforms;android-37.0`・`build-tools;37.0.0`相当)を自動提案するので
   インストールする。
4. 画面上部のデバイス選択で実機(USBデバッグ有効化済み)または仮想デバイス
   (AVD Manager)を選択し、実行ボタン(▶)でインストール・起動する。
5. 本報告書に添付した`wfq-prototype-debug.apk`を、Android実機に直接
   `adb install wfq-prototype-debug.apk`でインストールして動作確認する
   ことも可能(Android Studioのプロジェクトを開かなくても、このAPK単体
   で実機確認ができる)。

### 9.4 iOS(Xcode必須、Apple Developer Programへの登録は実機デバッグ
   目的では必須ではないが、実機への長期インストールには必要)

1. Mac App StoreからXcode(最新安定版)を導入。初回起動時にCommand Line
   Toolsの追加導入が求められる場合がある。
2. `npx cap open ios` でXcodeが起動する(または `app/ios/App/App.xcodeproj`
   を直接開く)。
3. Xcode左上のスキーム選択でシミュレータ(例: iPhone 17)を選び、
   実行ボタン(▶)でビルド・起動する。シミュレータでの実行は無料の
   Apple IDで可能。
4. 実機で動作確認する場合は、Xcodeの「Signing & Capabilities」で
   開発用Apple IDを設定し(無料のPersonal Teamで7日間の実機インストールが
   可能、継続的な配布にはApple Developer Program登録が必要)、実機を
   USB接続して同様に実行する。

### 9.5 確認すべき項目(本報告書で未実施のもの)

- オフライン(機内モード)での起動・全モード動作
- 3D地球儀画面の実際の描画・操作性・フレームレート
- 効果音の実際の再生・音量・画面遷移時の挙動
- プロフィール作成→トロフィー獲得→アプリ終了→再起動後のデータ保持
- 画面回転時の表示崩れの有無
- Android物理/ジェスチャー戻るボタンでの画面遷移(**現時点では専用の
  対応実装をしていないため、既定のAndroid動作(多くの場合アプリ終了または
  何も起きない)になる見込み。第1弾報告書で指摘済みの既知の未対応項目**)
- 記念画像・認定証のシェア(現状のWeb Share API実装のまま。Capacitor
  Share/Filesystemプラグインへの統合は未実施、第1弾報告書のリスク一覧
  中リスク項目)

## 10. 変更ファイル一覧(コミット対象)

```
app/.gitignore (新規)
app/assemble_www.sh (新規)
app/capacitor.config.ts (新規)
app/package.json, package-lock.json (新規)
app/android/ (新規、Capacitor生成のAndroidプロジェクト一式。ビルド成果物・
  SDKパス・node_modules等はandroid/.gitignoreで除外済み)
app/ios/ (新規、Capacitor生成のXcodeプロジェクト一式。ビルド成果物等は
  ios/.gitignoreで除外済み)
```

既存のリポジトリ直下のファイル(index.html・css/・js/・assets/等)は
一切変更していない。コミット対象は79ファイル・合計約0.57MBのみ
(テンプレート・アイコン・設定ファイル。ビルド成果物やnode_modules・
www/は含まない)。

## 11. 成果物

- 本報告書
- デバッグ用APK(`wfq-prototype-debug.apk`、SHA-256記載済み。Android実機へ
  直接インストールして動作確認可能)
- ヘッドレスブラウザ検証ログ(`headless_bundle_verification.json`)
- Androidビルドログ(`android_build_log.txt`)
- 代表スクリーンショット3枚
- 新規PR(マージ未要求)

## 11.5 最新コミット・PR

- 最新コミット: `59138b2`
- PR: https://github.com/twataru0129-dot/-/pull/213(「feat: Capacitor prototype app scaffold (Phase 2 — iOS/Android)」、マージ未要求)
- ブランチ: `claude/capacitor-app-prototype`(起点: origin/main `069f394`)

## 12. 未確認事項の総括

- iOS実機・シミュレータでの起動・全機能確認(macOS環境が必須、本環境では
  原理的に不可能)
- Android実機・エミュレータでの起動・全機能確認(本環境に`/dev/kvm`が無く
  エミュレータ起動不可。ただし添付のAPKをAndroid実機に直接インストールする
  ことで、ユーザー様ご自身のAndroid端末があれば今すぐ確認可能)
- 3D地球儀画面の実際の描画(WebGL可用性のみ確認、画面遷移の詳細は未確認)
- 画面回転・セーフエリアの実機確認
- Android物理戻るボタンの実際の挙動(現状では未対応のまま。第1弾報告書の
  既知課題)

以上
