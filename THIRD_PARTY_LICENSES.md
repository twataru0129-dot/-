# サードパーティ ライセンス

このファイルの内容は、アプリのホーム画面下部の「著作権・ライセンス」から、
アプリ内で直接閲覧できます(iOS・Android版でも同じファイルがアプリ本体に
同梱されており、オフラインでも閲覧できます)。

## assets/flags/ の国旗SVG

`assets/flags/` 内の国旗SVGは [flag-icons](https://github.com/lipis/flag-icons)
(作者: Panayiotis Lipiridis)を利用しています。MITライセンスに基づき配布しています。
ただし `hi.svg`(ハワイ)はflag-icons非対応(国単位のみでアメリカ合衆国の州は
対象外)のため、公有のハワイ州旗デザイン(8本のストライプ+カントンの
ユニオンジャック)を参考に独自にSVGを作成したものです。

The MIT License (MIT)

Copyright (c) 2013 Panayiotis Lipiridis

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## assets/vendor/globe.gl.min.js (世界地図モードの3D地球儀ライブラリ)

`assets/vendor/globe.gl.min.js` は [globe.gl](https://github.com/vasturiano/globe.gl)
(作者: Vasco Asturiano)を利用しています。MITライセンスに基づき配布しています。

MIT License

Copyright (c) 2019 Vasco Asturiano

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## assets/map/world-countries.geojson (世界地図の国境データ)

`assets/map/world-countries.geojson` は [Natural Earth](https://www.naturalearthdata.com/)
の1:50,000,000(1:50m)国境データを加工して使用しています。Natural Earthの公式サイトが明言している
とおり、このデータはパブリックドメインであり、著作権表示なしに自由に利用・改変できます。
(出典: https://www.naturalearthdata.com/about/terms-of-use/ )

加工内容: 不要な属性(NAME・ISO_A3・ADM0_A3以外)の削除、座標の間引きによる軽量化を
行っています。当初は南極大陸(Antarctica)も除外していましたが、世界地図モードの
探索対象として南極大陸(ATA)を追加したため、現在は含まれています(国旗クイズ・
首都クイズの対象には含めていません)。

ニウエ(NIU)およびクック諸島(COK)の地物は、上記の1:50m データには実形状が
存在しないため、同じNatural Earthが提供する1:10,000,000(1:10m)の詳細データから
該当地物を抽出し、既存データと同程度の座標密度になるよう軽量化した上で追加して
います。1:10mデータもNatural Earth提供のパブリックドメインデータです。

南極大陸(ATA)の地物は、既存データと同じ1:50,000,000(1:50m)のNatural Earth
データからそのまま抽出したもので、円・楕円等の疑似ポリゴンは使用していません。

## assets/encyclopedia/region-images/ の地域画像SVG(世界図鑑専用)

世界図鑑の一覧・詳細画面でのみ使用する画像です。js/map-regions.js(地図モード)
の中立アイコン設定とは別の、図鑑専用の差し替え画像です。画像の掲載は国家承認の
意味ではなく、いずれも「使用される旗」として扱っています。

### sol.svg(ソマリランド)

- 意匠の根拠: ソマリランド憲法第7条(https://www.icla.up.ac.za/images/constitutions/somaliland_constitution.pdf)、
  ソマリランド側の公的シンボル資料(https://sl-gov.org/info/national-symbols)。
- 原典: Wikimedia Commons, Government of Somaliland,
  https://commons.wikimedia.org/wiki/File:Flag_of_Somaliland.svg
- SVG取得元: Ultimate Geography の公開データ
  (https://github.com/anki-geo/ultimate-geography/blob/46ce8fe14ec84eb39763310179f25d6ff9ca4c73/src/media/flags/ug-flag-somaliland.svg)。
- ライセンス: Public domain(原典および取得元の sources.csv による)。
- 比率2:1。取得した内容をそのままリネームして使用。アラビア文字はパス化済み。

### cyn.svg(北キプロス)

- 意匠・構成寸法の参照: https://commons.wikimedia.org/wiki/File:Flag_of_the_Turkish_Republic_of_Northern_Cyprus.svg
  (Construction sheetに公式教育省の寸法資料への参照あり)、
  https://mfa.gov.ct.tr/uploads/files/MTY5YTMwNGI1NTZkYWU.pdf
- 原典: Wikimedia Commons contributors, including Mike Rohsopht(2021-07-11 revision)。
  著作者履歴全体: https://commons.wikimedia.org/wiki/File:Flag_of_the_Turkish_Republic_of_Northern_Cyprus.svg#filehistory
- SVG取得元: Ultimate Geography の公開データ
  (https://github.com/anki-geo/ultimate-geography/blob/46ce8fe14ec84eb39763310179f25d6ff9ca4c73/src/media/flags/ug-flag-northern_cyprus.svg)。
- ライセンス: 取得元の sources.csv の指定は CC BY-SA 2.5
  (https://creativecommons.org/licenses/by-sa/2.5/)。原典ページの現行ライセンス表記は
  CC BY-SA 4.0(https://creativecommons.org/licenses/by-sa/4.0/)。本リポジトリでは
  取得元の指定を保持し、出典および著作者履歴を併記しています。取得したSVGの内容は
  変更せずにリネームしたものです。
- 比率3:2。

取得元の画像出典一覧: https://github.com/anki-geo/ultimate-geography/blob/46ce8fe14ec84eb39763310179f25d6ff9ca4c73/sources.csv

### glacier-icon.svg(シアチェン氷河)で使用する既存アイコン

`assets/map/glacier-icon.svg` をそのまま使用しています(内容の変更なし)。
国旗ではない中立アイコンのため、図鑑詳細画面では画像直下に「独自の旗なし」と
表示しています。

## assets/map/antarctica-icon.svg(南極大陸アイコン)

世界地図モードで南極大陸(ATA)の中立アイコンとして使用している、青地に白い
線(雪結晶を模した図形)のシンプルなSVGです。

制作経緯: **未確認です。** 過去の点検では、同時期に追加された他の自社制作
アイコン(glacier-icon.svg等)と同一コミットで追加されていることから自社制作
である可能性を指摘していましたが、これは状況証拠であり、制作者本人への確認や
制作過程の記録による裏付けはできていません。断定はせず、出典・ライセンスとも
「未確認」として扱います。第三者の権利を侵害する具体的な根拠(企業ロゴ・
既存キャラクターとの一致等)は目視確認の範囲では見当たりませんが、それは
権利侵害がないことの保証にはなりません。

## js/map-uk-regions.js 内のイギリス構成国境界線データ

世界地図モードでイギリス(gb)を選択した際に表示する、イングランド・
スコットランド・ウェールズ・北アイルランド4地域の内部境界線・代表点座標です。

- 海岸線の基礎データ: `assets/map/world-countries.geojson` と同じ
  Natural Earth(1:50,000,000)のイギリス全体のポリゴンを基にしています。
  Natural Earthのデータはパブリックドメインです
  (出典: https://www.naturalearthdata.com/about/terms-of-use/ )。
- 内陸の境界線: 上記の海岸線ポリゴンを、実在の地名(ソルウェー湾・
  チェビオット丘陵・ツイード川河口・セバーン川河口・ワイ渓谷・
  マーチズ地方等)に沿った経路で、Pythonのshapely.ops.split()により
  分割して作成した、本リポジトリ独自のデータです。国境を正確に
  なぞる精度(山間部・河川の詳細形状)までは再現していない近似ですが、
  このアプリの地球儀の表示規模では視覚的に十分な精度です。
- 北アイルランドの旗として使用している「アルスター・バナー」については、
  `assets/flags/` 内の該当ファイルの出典記載を参照してください。

## Capacitorランタイム依存関係(iOS・Android版のみ)

iOS・Android版アプリ(Capacitorプロジェクト、`app/`配下)には、以下の
Capacitor公式ランタイムライブラリが実際に同梱されます。Web版(GitHub Pages)
には含まれません。

- `@capacitor/core`
- `@capacitor/android`
- `@capacitor/ios`

いずれも [Ionic Team / Capacitor](https://github.com/ionic-team/capacitor)
が提供するMITライセンスのソフトウェアです(`app/node_modules/@capacitor/*/
LICENSE` で直接確認済み)。

MIT License

Copyright (c) 2017-present Drifty Co.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## 本ドキュメントの位置づけについて

本ドキュメントは、既知の第三者素材・第三者ライブラリの出典とライセンスを
記録したものであり、記載がないことや「未確認」という記載が、法的な安全性を
保証するものではありません。記載内容は継続的な点検の時点のものであり、
最新の状況と異なる場合があります。
