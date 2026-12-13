// ==========================================================
// 世界図鑑モード強化: 国・地域ごとの拡張掲載データの「出典管理用」情報
//
// js/encyclopedia-profiles.js(掲載用データ)とは完全に別ファイルで、
// id・項目ごとの出典URL・資料名・統計年・確認日・確認状況・備考を保持
// する。掲載内容の描画(js/encyclopedia.js)はこのファイルを一切参照
// しない(index.htmlにも<script>タグを追加しない)。レビュー・将来の
// データ更新作業・tools/配下のオフライン検証スクリプトからのみ読む、
// 「通常画面の読み込み対象にしない」管理専用データ。
// ==========================================================

const ENCYCLOPEDIA_PROFILE_SOURCES = {
  is: {
    confirmedDate: "2026-12-13",
    status: "confirmed",
    fields: {
      population: {
        sourceName: "Statistics Iceland",
        url: "https://www.statice.is/publications/news-archive/inhabitants/population-in-the-3rd-quarter-2026/",
        statYear: 2026,
        rawValue: 397710,
        note: "2026年第3四半期末、2026-11-13公表の原数値。表示は「約40万人」に丸めている。",
        status: "confirmed",
      },
      area: {
        sourceName: "外務省(アイスランド基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/iceland/data.html",
        rawValueKm2: 103000,
        comparisonBasisKm2: 377973.68,
        note: "面積原数は概数。日本との比較基準はプロジェクト指定値(377,973.68km²)。",
        status: "confirmed",
      },
      officialLanguages: {
        sourceName: "アイスランド共和国 法律61/2011 第1条",
        url: "https://www.government.is/media/menntamalaraduneyti-media/media/frettir2015/Thyding-log-um-stodu-islenskrar-tungu-og-islensks-taknmals-desember-2015.pdf",
        note: "同法には手話の法的保護も規定されているが、今回の公用語表示には含めていない。",
        status: "confirmed",
      },
      currencies: {
        sourceName: "SIX ISO 4217 改訂26",
        url: "https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/amendments/dl_currency_iso_amendment_26.pdf",
        note: "通貨コードISKの改訂履歴は確認済み。現行の公式通貨コード一覧の原本そのものは未照合。",
        status: "confirmed_partial",
      },
      capitalAndTrivia: {
        sourceName: "外務省(アイスランド基礎データ) / Visit Reykjavík",
        url: "https://www.mofa.go.jp/mofaj/area/iceland/data.html ; https://visitreykjavik.is/11-little-known-facts-about-reykjavik",
        note: "首都名(既存アプリ表記を使用)、エネルギー・暖房・議会に関する豆知識の出典。",
        status: "confirmed",
      },
      flagMeaning: {
        sourceName: "北欧協力機関(Norden) / アイスランド政府",
        url: "https://www.norden.org/en/information/icelandic-flag ; https://eng.menntamalaraduneyti.is/topics/governance-and-national-symbols/icelandic-national-flag/",
        note: "考案者による色の由来と、法定色・形状を確認。旧案にあった「海・キリスト教」由来の説明は、今回確認した出典に基づき修正・削除した。",
        status: "confirmed",
      },
      foodCulture: {
        sourceName: "Visit Iceland",
        url: "https://www.visiticeland.com/article/enjoy-icelandic-food/ ; https://www.visiticeland.com/article/traditional-icelandic-food-guide/",
        status: "confirmed",
      },
      heritageSites: {
        sourceName: "UNESCO 世界遺産センター(締約国一覧ページ)",
        url: "https://whc.unesco.org/en/statesparties/IS/",
        note: "一覧ページで全3件の正式英名・分類・登録年を確認。Vatnajökullの個別詳細ページは取得不可だったため、一覧ページの情報のみで確認している。ゲイシール地熱地帯は世界遺産として未登録のため掲載していない。",
        status: "confirmed",
        items: [
          { name: "Þingvellir National Park", category: "文化遺産", year: 2004, url: "https://whc.unesco.org/en/list/1152/" },
          { name: "Surtsey", category: "自然遺産", year: 2008, url: "https://whc.unesco.org/en/list/1267/" },
          {
            name: "Vatnajökull National Park - Dynamic Nature of Fire and Ice",
            category: "自然遺産",
            year: 2019,
            url: "https://whc.unesco.org/en/list/1604/",
            note: "一覧ページでのみ確認。個別ページは未取得。",
          },
        ],
      },
    },
  },
};

// Node(オフライン検証ツール等)からの読み込み専用。ブラウザ(index.html)
// には一切読み込まれない
if (typeof module !== "undefined" && module.exports) {
  module.exports = ENCYCLOPEDIA_PROFILE_SOURCES;
}
