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
    // 2026-12-13品質改善時の再確認: 項目を1つにまとめた「全体ステータス」
    // は、一部項目(通貨コードの一覧原本など)が完全確認(confirmed)では
    // なく部分確認(confirmed_partial)であるにもかかわらず「confirmed」
    // と単純化してしまい、未確認事項を確認済みであるかのように見せる
    // 危険があったため廃止した。各項目の実際の確認状況は
    // fields.*.status を個別に参照すること(一律のステータスは設けない)
    // fieldsのキーは、js/encyclopedia-profiles.jsの掲載データの
    // トップレベルのフィールド名(catchphrase・introduction・basicInfo・
    // flagMeaning・trivia・foodCulture・heritageStatus)と1対1で対応させる
    // (tools/validate-encyclopedia-profiles.js --strict が、この対応関係を
    // 前提に「主要掲載項目ごとの出典情報」の有無を検証するため)。
    // basicInfo・heritageStatusのように複数の原典がある項目は、
    // subfieldsに詳細を分けて記録する
    fields: {
      catchphrase: {
        sourceName: "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        note: "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実(火山・氷河・大自然)から要約した編集文言。",
        status: "confirmed",
      },
      introduction: {
        sourceName: "編集部要約(外務省基礎データ等、他項目の出典に基づく)",
        note: "外務省基礎データ・Visit Iceland等、本ファイル内の他項目の出典を踏まえた要約文言。",
        status: "confirmed",
      },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コード(currencies)のみ部分確認。他は確認済み。詳細はsubfieldsを参照。",
        subfields: {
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
        },
      },
      flagMeaning: {
        sourceName: "北欧協力機関(Norden) / アイスランド政府",
        url: "https://www.norden.org/en/information/icelandic-flag ; https://eng.menntamalaraduneyti.is/topics/governance-and-national-symbols/icelandic-national-flag/",
        note: "考案者による色の由来と、法定色・形状を確認。旧案にあった「海・キリスト教」由来の説明は、今回確認した出典に基づき修正・削除した。",
        status: "confirmed",
      },
      trivia: {
        sourceName: "外務省(アイスランド基礎データ) / Visit Reykjavík",
        url: "https://www.mofa.go.jp/mofaj/area/iceland/data.html ; https://visitreykjavik.is/11-little-known-facts-about-reykjavik",
        note: "首都名の由来、エネルギー・暖房・議会に関する豆知識の出典。",
        status: "confirmed",
      },
      foodCulture: {
        sourceName: "Visit Iceland",
        url: "https://www.visiticeland.com/article/enjoy-icelandic-food/ ; https://www.visiticeland.com/article/traditional-icelandic-food-guide/",
        status: "confirmed",
      },
      heritageStatus: {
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

  // ---------------- 第1弾: 10か国 ----------------
  // world_encyclopedia_batch01_final_candidate.md の添付資料を出典とする。
  // 同資料の最終点検記録に基づき、以下を共通の確認状況として扱う:
  //   - 基礎(人口・面積・通貨名)・国旗・食文化は前回確認記録を継承
  //     (今回全件の再取得はしていない)→ status: "confirmed"
  //     (前回確認済みの記録を正式な出典として踏襲するため)
  //   - 通貨コードのSIX XML原本との直接照合は今回も未完了
  //     → currencies.status: "confirmed_partial"(アイスランドと同様)
  //   - 豆知識・世界遺産の個別出典は今回新たに確認したもの
  ie: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(アイルランド基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/ireland/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は前回確認記録を継承。",
        subfields: {
          population: { sourceName: "IMF(前回確認記録を継承)", note: "2025年推計。今回の再取得はしていない。", status: "confirmed" },
          area: { sourceName: "外務省(アイルランド基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/ireland/data.html", rawValueKm2: 70300, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "外務省(アイルランド基礎データ)(前回確認記録を継承)", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合(アイスランドと同様)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "前回確認記録を継承", status: "confirmed" },
      trivia: { sourceName: "アイルランド企業・貿易・雇用省(国家紋章ページ)", url: "https://enterprise.gov.ie/en/what-we-do/innovation-research-development/intellectual-property/trade-marks/state-emblems/", note: "今回新規確認。", status: "confirmed" },
      foodCulture: { sourceName: "Visit Dublin(前回確認記録を継承)", url: "https://www.visitdublin.com/guides/irish-food", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        items: [
          { name: "Brú na Bóinne - Archaeological Ensemble of the Bend of the Boyne", url: "https://whc.unesco.org/en/list/659/" },
          { name: "Sceilg Mhichíl", url: "https://whc.unesco.org/en/list/757/" },
        ],
      },
    },
  },
  az: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(アゼルバイジャン基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/azerbaijan/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は前回確認記録を継承。",
        subfields: {
          population: { sourceName: "UNFPA(前回確認記録を継承)", note: "2025年推計。今回の再取得はしていない。", status: "confirmed" },
          area: { sourceName: "外務省(アゼルバイジャン基礎データ)", rawValueKm2: 86600, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "外務省(前回確認記録を継承)", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "アゼルバイジャン大統領府(国家シンボルページ)(前回確認記録を継承)", url: "https://president.az/en/pages/view/azerbaijan/symbols", status: "confirmed" },
      trivia: { sourceName: "UNESCO 世界遺産(ゴブスタン個別ページ)", url: "https://whc.unesco.org/en/list/1076/", note: "今回新規確認。", status: "confirmed" },
      foodCulture: { sourceName: "UNESCO無形文化遺産(ドルマ)(前回確認記録を継承)", url: "https://ich.unesco.org/en/state/azerbaijan-AZ", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        items: [
          { name: "Walled City of Baku with the Shirvanshah's Palace and Maiden Tower", url: "https://whc.unesco.org/en/list/958/" },
          { name: "Gobustan Rock Art Cultural Landscape", url: "https://whc.unesco.org/en/list/1076/" },
        ],
      },
    },
  },
  af: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(アフガニスタン基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/afghanistan/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は前回確認記録を継承。",
        subfields: {
          population: { sourceName: "UNFPA", url: "https://www.unfpa.org/data/world-population/AF", note: "2025年推計。", status: "confirmed" },
          area: { sourceName: "外務省(アフガニスタン基礎データ)", rawValueKm2: 652225, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "外務省(前回確認記録を継承)", note: "2004〜2021年のイスラム共和国時代の公用語(ダリー語・パシュトー語)。", status: "confirmed" },
          currencies: { sourceName: "国連(ISO一覧転載)", url: "https://data.un.org/legacy/en/iso/af.html", note: "SIX原本との直接照合は未完了。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "前回確認記録を継承(国旗自体の色構成)",
        note: "2004〜2021年のイスラム共和国時代の国旗を使用している旨と、2021年以降の実効支配当局の旗との違いは、指示書7項に基づき明記。既存アプリの国旗画像は今回変更していない。",
        status: "confirmed",
      },
      trivia: { sourceName: "UNESCO 世界遺産(ジャム個別ページ)", url: "https://whc.unesco.org/en/list/211/", note: "今回新規確認。", status: "confirmed" },
      foodCulture: {
        sourceName: "旅行事業者サイト(前回記録)",
        url: "https://lets-visit-afghanistan.com/en/food-and-drinks",
        note: "政府機関・学術機関ではなく旅行事業者の情報である点に留意。",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        items: [
          { name: "Minaret and Archaeological Remains of Jam", url: "https://whc.unesco.org/en/list/211/" },
          { name: "Cultural Landscape and Archaeological Remains of the Bamiyan Valley", url: "https://whc.unesco.org/en/list/208/" },
        ],
      },
    },
  },
  us: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(アメリカ基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/usa/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は前回確認記録を継承。",
        subfields: {
          population: { sourceName: "米国勢調査局(前回確認記録を継承)", note: "2026年2月推計。", status: "confirmed" },
          area: { sourceName: "外務省(アメリカ基礎データ)", rawValueKm2: 9833517, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: {
            sourceName: "ホワイトハウス(大統領令)",
            url: "https://www.whitehouse.gov/presidential-actions/2025/03/designating-english-as-the-official-language-of-the-united-states/",
            note: "2025年3月の大統領令により英語が公式言語に指定された。制度変更が比較的新しいため、表示文言に発令年を明記している。",
            status: "confirmed",
          },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "米国政府公式サイト(historical documents)(前回確認記録を継承)", url: "https://www.usa.gov/historical-documents", status: "confirmed" },
      trivia: { sourceName: "米国政府公式サイト", url: "https://www.usa.gov/historical-documents", note: "今回新規確認。", status: "confirmed" },
      foodCulture: { sourceName: "VisitTheUSA(前回確認記録を継承)", url: "https://www.visittheusa.com/trip/take-a-culinary-journey-across-the-usa/", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        items: [{ name: "Grand Canyon National Park", url: "https://whc.unesco.org/en/list/75/" }],
      },
    },
  },
  ae: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(UAE基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/uae/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は前回確認記録を継承。",
        subfields: {
          population: { sourceName: "IMF(前回確認記録を継承)", note: "2023年推計。", status: "confirmed" },
          area: { sourceName: "外務省(UAE基礎データ)", rawValueKm2: 83600, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "外務省(前回確認記録を継承)", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "UAE政府公式サイト(前回確認記録を継承)", url: "https://u.ae/en/about-the-uae/culture/food", note: "出典URLは政府公式ポータル内の掲載ページ。", status: "confirmed" },
      trivia: { sourceName: "UAE政府公式サイト(7首長国)", url: "https://u.ae/en/about-the-uae/the-seven-emirates", note: "今回新規確認。", status: "confirmed" },
      foodCulture: { sourceName: "UAE政府公式サイト(前回確認記録を継承)", url: "https://u.ae/en/about-the-uae/culture/food", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        items: [
          { name: "Faya Palaeolandscape", url: "https://whc.unesco.org/en/list/1735/" },
          { name: "Wadi Wurayah", url: "https://whc.unesco.org/en/list/1724/" },
        ],
      },
    },
  },
  dz: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(アルジェリア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/algeria/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は前回確認記録を継承。",
        subfields: {
          population: { sourceName: "世界銀行(前回確認記録を継承)", note: "2024年推計。", status: "confirmed" },
          area: { sourceName: "外務省(アルジェリア基礎データ)", rawValueKm2: 2380000, comparisonBasisKm2: 377973.68, note: "概数(約2,380,000 km²)。", status: "confirmed" },
          officialLanguages: { sourceName: "外務省(前回確認記録を継承)", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "前回確認記録を継承", status: "confirmed" },
      trivia: { sourceName: "外務省(アルジェリア基礎データ)", note: "今回新規確認。", status: "confirmed" },
      foodCulture: {
        sourceName: "UNESCO無形文化遺産(クスクス)(前回確認記録を継承)",
        url: "https://ich.unesco.org/en/RL/knowledge-know-how-and-practices-pertaining-to-the-production-and-consumption-of-couscous-01602",
        status: "confirmed",
      },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        items: [{ name: "Tassili n'Ajjer", url: "https://whc.unesco.org/en/list/179/" }],
      },
    },
  },
  ar: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(アルゼンチン基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/argentine/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は前回確認記録を継承。",
        subfields: {
          population: { sourceName: "世界銀行(前回確認記録を継承)", note: "2023年推計。", status: "confirmed" },
          area: { sourceName: "外務省(アルゼンチン基礎データ)", rawValueKm2: 2780000, comparisonBasisKm2: 377973.68, note: "概数(約2,780,000 km²)。", status: "confirmed" },
          officialLanguages: { sourceName: "外務省(前回確認記録を継承)", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "前回確認記録を継承", note: "色の由来には複数の説があり、単一の公式解釈は確認できていない旨を掲載文に明記。", status: "confirmed" },
      trivia: { sourceName: "UNESCO 世界遺産(イグアス個別ページ)", url: "https://whc.unesco.org/en/list/303/", note: "今回新規確認。", status: "confirmed" },
      foodCulture: { sourceName: "Argentina.travel(前回確認記録を継承)", url: "https://www.argentina.travel/novedades/typical-argentinian-dishes-ideal-for-sharing", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        items: [{ name: "Iguazu National Park", url: "https://whc.unesco.org/en/list/303/" }],
      },
    },
  },
  al: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(アルバニア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/albania/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は前回確認記録を継承。",
        subfields: {
          population: { sourceName: "国勢調査(前回確認記録を継承)", note: "2023年。", status: "confirmed" },
          area: { sourceName: "外務省(アルバニア基礎データ)", rawValueKm2: 28700, comparisonBasisKm2: 377973.68, note: "概数(約28,700 km²)。", status: "confirmed" },
          officialLanguages: { sourceName: "外務省(前回確認記録を継承)", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "前回確認記録を継承", status: "confirmed" },
      trivia: { sourceName: "アルバニア政府(公式祝日カレンダー)", url: "https://dppi.gov.al/en/kalendari-i-festave-zyrtare-per-vitin-2025/", note: "今回新規確認。", status: "confirmed" },
      foodCulture: { sourceName: "観光情報サイト(前回記録)", url: "https://albaniatourism.org/albanian-food-and-drink/", note: "政府機関・学術機関ではなく観光情報サイトの情報である点に留意。", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        items: [
          { name: "Butrint", url: "https://whc.unesco.org/en/list/570/" },
          { name: "Historic Centres of Berat and Gjirokastra", url: "https://whc.unesco.org/en/list/569/" },
        ],
      },
    },
  },
  am: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(アルメニア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/armenia/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は前回確認記録を継承。",
        subfields: {
          population: { sourceName: "UNFPA(前回確認記録を継承)", note: "2025年推計。", status: "confirmed" },
          area: { sourceName: "外務省(アルメニア基礎データ)", rawValueKm2: 29800, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "外務省(前回確認記録を継承)", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "前回確認記録を継承", status: "confirmed" },
      trivia: { sourceName: "UNESCO無形文化遺産(アルメニア文字)", url: "https://ich.unesco.org/en/RL/armenian-letter-art-and-its-cultural-expressions-01513", note: "今回新規確認。", status: "confirmed" },
      foodCulture: {
        sourceName: "UNESCO無形文化遺産(ラヴァシュ)(前回確認記録を継承)",
        url: "https://ich.unesco.org/en/RL/lavash-the-preparation-meaning-and-appearance-of-traditional-bread-as-an-expression-of-culture-in-armenia-00985",
        status: "confirmed",
      },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        items: [{ name: "Monasteries of Haghpat and Sanahin", url: "https://whc.unesco.org/en/list/777/" }],
      },
    },
  },
  ao: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(アンゴラ基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/angola/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は前回確認記録を継承。",
        subfields: {
          population: { sourceName: "世界銀行(前回確認記録を継承)", note: "2024年推計。", status: "confirmed" },
          area: { sourceName: "外務省(アンゴラ基礎データ)", rawValueKm2: 1247000, comparisonBasisKm2: 377973.68, note: "概数(約1,247,000 km²)。", status: "confirmed" },
          officialLanguages: { sourceName: "外務省(前回確認記録を継承)", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "前回確認記録を継承(憲法上の国旗の説明)", status: "confirmed" },
      trivia: { sourceName: "UNESCO 世界遺産(ンバンザ・コンゴ個別ページ)", url: "https://whc.unesco.org/en/list/1511/", note: "今回新規確認。", status: "confirmed" },
      foodCulture: { sourceName: "在日アンゴラ共和国大使館(前回確認記録を継承)", url: "https://www.angola.or.jp/angolan_cuisine-en/", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        items: [{ name: "Mbanza Kongo, Vestiges of the Capital of the former Kingdom of Kongo", url: "https://whc.unesco.org/en/list/1511/" }],
      },
    },
  },

  // ---------------- 第2弾: 10か国 ----------------
  // 添付資料(world_encyclopedia_batch02_v4.json / .md / review_v4.md)を
  // 一次出典とし、今回新たに追加した豆知識2〜3項目目・世界遺産2〜3件目に
  // ついては、実装時にWebSearchで個別に再確認したUNESCO世界遺産センター
  // 個別ページ・政府資料等を出典として追加記録する。
  // SIX ISO 4217原本との直接照合、既存出典の全件再検証は、添付資料どおり
  // 「最終総点検」に引き継ぐ未確認事項として記録する(今回は着手しない)。
  ag: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(アンティグア・バーブーダ基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/antigua/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は添付資料(v4)の出典を継承。",
        subfields: {
          population: { sourceName: "世界銀行(添付資料v4継承)", statYear: 2023, status: "confirmed" },
          area: { sourceName: "添付資料(v4)", rawValueKm2: 440, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "添付資料(v4)", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "ユーザー指定の政府広報局(gis.gov.ag)は今回もWebSearchで内容を直接確認できなかった(DNS到達不可)。Wikipedia「アンティグア・バーブーダの国旗」・CIA World Factbookの記述(黒=アフリカの伝統、青=希望、V字形=勝利、黄・青・白=太陽・海・砂浜)がユーザー提供情報と一致することを確認し、それらを代替出典とした。",
        items: [
          { text: "赤=人々の活力・祖先の血", sourceName: "CIA World Factbook(過去アーカイブ版)、アンティグア・バーブーダ博物館(flags of the world経由で引用)", url: "https://www.cia.gov/the-world-factbook/about/archives/2022/countries/antigua-and-barbuda/flag" },
          { text: "黒=大地とアフリカのルーツ、青=希望", sourceName: "CIA World Factbook(過去アーカイブ版)、Wikipedia「アンティグア・バーブーダの国旗」", url: "https://www.cia.gov/the-world-factbook/about/archives/2022/countries/antigua-and-barbuda/flag" },
          { text: "黄・青・白の組み合わせ=太陽・海・砂浜", sourceName: "Wikipedia「アンティグア・バーブーダの国旗」", status: "confirmed_partial", note: "ユーザー指定の政府広報局ページは直接確認できなかったが、同旨の記述がWikipediaで確認できた。" },
          { text: "昇る太陽=新しい時代の始まり", sourceName: "添付資料(v3)継承" },
          { text: "V字形のデザイン=勝利(Victory)", sourceName: "Wikipedia「アンティグア・バーブーダの国旗」", status: "confirmed_partial" },
        ],
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "1件目(独立)は外務省基礎データ、2件目(レドンダ島)はBirdLife International(国際的な鳥類保護団体、国際機関そのものではない)の情報に基づく。",
        items: [
          { text: "1981年にイギリスから独立しました。", sourceName: "外務省(アンティグア・バーブーダ基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/antigua/data.html" },
          { text: "レドンダ島の生態系再生", sourceName: "BirdLife International(Redondaファクトシート)", url: "https://datazone.birdlife.org/site/factsheet/redonda-iba-antigua-and-barbuda/details" },
        ],
      },
      foodCulture: { sourceName: "Visit Antigua & Barbuda(添付資料v3継承)", url: "https://www.visitantiguabarbuda.com/wp-content/uploads/ANU-2020-ITA-ING.pdf", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ)",
        status: "confirmed",
        note: "アンティグア・バーブーダの登録物件は本件1件のみ(締約国一覧ページで確認)。3件への拡充は行っていない。",
        items: [{ name: "Antigua Naval Dockyard and Related Archaeological Sites", category: "文化遺産", year: 2016, url: "https://whc.unesco.org/en/list/1499/" }],
      },
    },
  },
  ad: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(アンドラ基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/andorra/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は添付資料(v4)の出典を継承。",
        subfields: {
          population: { sourceName: "世界銀行(添付資料v4継承)", statYear: 2024, status: "confirmed" },
          area: { sourceName: "添付資料(v4)", rawValueKm2: 468, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "添付資料(v4、アンドラ憲法)", url: "https://bopa.mca.ad/en/constitucio/1993", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "縦じまの配色自体はアンドラ政府法令集で確認済み(継承)。国章の4紋章の歴史的背景・標語について、WIPO Lex登録のアンドラ「国家標章に関する法律」(AD005)付属文書で「2人の共同元首にそれぞれ由来する4つの家(紋章)」で構成される旨を確認し、確度を引き上げた。利用者向け画面の「各紋章の正確な配置は資料によって記載が異なる」という注記は削除し、開発者向けメタデータ(本items)にのみ、配置順の資料間の細部差異を記録する。縦じまの各色自体に対する意味付けは、信頼できる資料で確認できなかったため記載していない。",
        items: [
          { text: "青・黄・赤の縦じま", sourceName: "アンドラ政府(法令集)", url: "https://www.govern.ad/documents/d/guest/llei_se_versio_consolidada_2022-pdf?download=true#page=5", status: "confirmed" },
          { text: "国章の4紋章(ウルヘル司教座・フォア伯・カタルーニャ・ベアルン子爵領)、標語「VIRTUS UNITA FORTIOR」", sourceName: "WIPO Lex(アンドラ「国家標章に関する法律」AD005付属文書)", url: "https://www.wipo.int/wipolex/en/text/490211", status: "confirmed", note: "同法付属文書は紋章を「2人の共同元首(ウルヘル司教・フランス大統領の前身であるフォア伯)にそれぞれ由来する4つの家」と規定しており、4紋章・共同元首制由来という構成を確認できた。ただし各四分割の正確な配置順(左上/右上/左下/右下のどれがどの紋章か)は、本法令の英訳とWikipedia・Heraldry-Wikiとで記載順が一部異なる。標語の原文表記自体は本法令からは確認できず、複数の紋章学サイト(Wikipedia「アンドラの紋章」等)で確認した。" },
        ],
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "追加の豆知識(アンドラ・ラ・ベリャが欧州最高所の首都、自国に空港が無い等)は旅行情報サイトのみが情報源で、政府・国際機関による裏付けを確認できなかったため、引き続き掲載を見送った。未確認事項として最終総点検に引き継ぐ。",
        items: [
          { text: "フランス大統領・ウルヘル司教の共同元首制", sourceName: "アンドラ憲法(共同元首条項)", url: "https://bopa.mca.ad/en/constitucio/1993/art-43", status: "confirmed" },
          { text: "国土の90%以上が自然地域", sourceName: "Visit Andorra(公式観光局、natureページ)", url: "https://visitandorra.com/en/nature--sports/nature/", status: "confirmed_partial", note: "ユーザー指定のURL(/en/visitor-information/)は直接確認できなかったため、同一公式観光サイト内の別ページ(natureページ)で同旨の記述を確認した。この「自然地域90%以上」は牧草地・山岳地帯等を含む観光局独自の集計であり、森林被覆率そのもの(世界銀行統計では約34〜39%)とは異なる指標である点に留意。最終総点検で両指標の違いを再確認することを推奨する。" },
        ],
      },
      foodCulture: { sourceName: "Visit Andorra(添付資料v4継承)", url: "https://visitandorra.com/en/activities/andorran-gastronomy/", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ)",
        status: "confirmed",
        note: "アンドラの登録物件は本件1件のみ(締約国一覧ページで確認)。3件への拡充は行っていない。",
        items: [{ name: "Madriu-Perafita-Claror Valley", category: "文化遺産", year: 2004, url: "https://whc.unesco.org/en/list/1160/" }],
      },
    },
  },
  ye: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(イエメン基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/yemen/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は添付資料(v4)の出典を継承。首都表記は既存アプリ(外務省表記はサヌア)の表記を維持。",
        subfields: {
          population: { sourceName: "世界銀行(添付資料v4継承)", statYear: 2024, status: "confirmed" },
          area: { sourceName: "添付資料(v4)", rawValueKm2: 555000, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "添付資料(v4、WIPO法令データベース)", url: "https://www.wipo.int/wipolex/en/legislation/details/19992", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "ユーザー指定のflaginstitute.orgページは検索で詳細を直接確認できなかったため、CIA World Factbook(アーカイブ版)を主な出典とした。",
        items: [
          { text: "赤=闘争で流された血、白=明るい未来、黒=過去の抑圧", sourceName: "CIA World Factbook(過去アーカイブ版)", url: "https://www.cia.gov/the-world-factbook/about/archives/2022/countries/yemen/flag" },
          { text: "アラブ解放旗に由来する三色旗", sourceName: "Flag Institute(検索結果スニペットで確認)、CIA World Factbook", url: "https://www.flaginstitute.org/wp/2015/05/flag-of-yemen/" },
        ],
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "ソコトラ島のリュウケツジュ", sourceName: "UNESCO(ソコトラ関連文書、添付資料v3継承)", url: "https://whc.unesco.org/document/168954", status: "confirmed" },
          { text: "コーヒー「モカ」の名称由来", sourceName: "Smithsonian Magazine", url: "https://www.smithsonianmag.com/smart-news/your-mocha-named-after-birthplace-coffee-trade-180965016/", status: "confirmed_partial", note: "ユーザー指定のFAOページは検索で確認できなかったため、同旨を報じるSmithsonian Magazine(百科事典的な一般メディア)の記事を代替出典として採用した。政府・国際機関の一次資料ではない点に留意し、最終総点検でFAO等の一次資料への差し替えを検討する。" },
        ],
      },
      foodCulture: { sourceName: "在ポーランド・イエメン大使館(添付資料v4継承)", url: "https://embassy-of-yemen.pl/en/home/visit-yemen/tourism-in-yemen/must-try/", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        note: "サナア旧市街・シバームの旧市街は2015年以降「危機にさらされている世界遺産」に登録されている。掲載文にもその旨を明記した。",
        items: [
          { name: "Socotra Archipelago", category: "自然遺産", year: 2008, url: "https://whc.unesco.org/en/list/1263/" },
          { name: "Old City of Sana'a", category: "文化遺産", year: 1986, url: "https://whc.unesco.org/en/list/385/", note: "2015年より危機遺産リストに登録。" },
          { name: "Old Walled City of Shibam", category: "文化遺産", year: 1982, url: "https://whc.unesco.org/en/list/192/", note: "2015年より危機遺産リストに登録。" },
        ],
      },
    },
  },
  gb: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(イギリス基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/uk/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は添付資料(v4)の出典を継承。",
        subfields: {
          population: { sourceName: "英国統計局(添付資料v4継承)", statYear: 2025, status: "confirmed" },
          area: { sourceName: "添付資料(v4)", rawValueKm2: 243000, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "英国統計局(2021年国勢調査、添付資料v4継承)", url: "https://www.ons.gov.uk/peoplepopulationandcommunity/culturalidentity/language/bulletins/languageenglandandwales/census2021", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "3つの十字(聖ジョージ・聖アンドリュー・聖パトリック)の構成自体は英国議会図書館資料で確認済み(継承)。ウェールズの聖デイヴィッドの十字が描かれていない歴史的理由について、英国王室公式サイト(royal.uk)のUnion Jackページで「1606年に最初のユニオン・フラッグが制定された当時、ウェールズはすでにイングランドの一部であり独立した公国ではなかった」という趣旨の記述を直接確認できたため、confirmedに引き上げた。",
        items: [
          { text: "聖ジョージ・聖アンドリュー・聖パトリックの3つの十字", sourceName: "添付資料(v3、英国議会図書館資料)", url: "https://researchbriefings.files.parliament.uk/documents/CBP-9384/CBP-9384.pdf", status: "confirmed" },
          { text: "ウェールズの聖デイヴィッドの十字が無い歴史的理由(1606年当時、ウェールズは既にイングランドと統合済み)", sourceName: "英国王室公式サイト(royal.uk、Union Jackページ)", url: "https://www.royal.uk/union-jack", status: "confirmed" },
        ],
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        items: [
          { text: "4つの構成国", sourceName: "英国議会図書館(添付資料v4継承)", url: "https://commonslibrary.parliament.uk/research-briefings/CBP-10649/" },
          { text: "ロンドン地下鉄は世界初(1863年開業)", sourceName: "Guinness World Records", url: "https://www.guinnessworldrecords.com/world-records/first-underground-railway-system" },
        ],
      },
      foodCulture: { sourceName: "VisitBritain(添付資料v3継承)", url: "https://www.visitbritain.com/en/things-to-do/eat-local-foodie-map-britain", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed_partial",
        note: "バース市街の登録年(1987年)・参照番号(428)について、WebFetchによるwhc.unesco.org個別ページの直接取得は本環境のDNS制限により失敗したが、代わりにUNESCO世界遺産委員会の決定記録(11 COM VII.A)、バース市議会の公式計画資料(1987年12月11日にパリでの第11回世界遺産委員会で登録と明記)、および複数の独立した二次情報源(Wikipediaベースの一覧等)がいずれも「登録番号428・1987年・基準(i)(ii)(iv)」で一致していることを確認した。個別ページ本文そのものの直接閲覧はできていないため、引き続きconfirmed_partialとし、最終総点検での直接確認(環境のネットワーク制限解除後)を推奨する。",
        items: [
          { name: "City of Bath", category: "文化遺産", year: 1987, url: "https://whc.unesco.org/en/list/428/" },
          { name: "Stonehenge, Avebury and Associated Sites", category: "文化遺産", year: 1986, url: "https://whc.unesco.org/en/list/373/" },
          { name: "Giant's Causeway and Causeway Coast", category: "自然遺産", year: 1986, url: "https://whc.unesco.org/en/list/369/" },
        ],
      },
    },
  },
  il: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: {
        sourceName: "外務省(イスラエル基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/israel/data.html",
        note: "エルサレムの首都としての地位、および面積に係争地(東エルサレム・ゴラン高原)を含む旨の注記は、添付資料(review_v4)の記載をそのまま採用した。日本政府の立場を独自に解釈・拡張していない。",
        status: "confirmed",
      },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は添付資料(v4)の出典を継承。",
        subfields: {
          population: { sourceName: "イスラエル中央統計局(添付資料v4継承)", statYear: 2026, status: "confirmed" },
          area: { sourceName: "添付資料(v4)", rawValueKm2: 22000, comparisonBasisKm2: 377973.68, note: "東エルサレム・ゴラン高原を含む(添付資料の注記どおり)。", status: "confirmed" },
          officialLanguages: { sourceName: "添付資料(v4)", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "イスラエル政府(国旗・紋章ページ)", url: "https://www.gov.il/en/pages/the-flag-and-the-emblem", note: "ダビデの星の説明を「ユダヤ教と結び付く伝統的な象徴」と補足(出典の趣旨の範囲内での表現の充実)。", status: "confirmed" },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "元のv4豆知識(マサダ)は世界遺産欄と重複するため置き換えた。",
        items: [
          {
            text: "死海の水際(陸地)の標高",
            sourceName: "科学情報サイト(Live Science)",
            url: "https://www.livescience.com/planet-earth/geology/whats-earths-lowest-point-on-land",
            note: "政府・国際機関の一次資料ではなく、科学ニュースサイトの情報である点に留意。地理的な客観事実(測定値)であり解釈を含まないため採用。表現は「死海の湖面(水面)そのものが陸地である」という誤解を避けるため、水面の標高と、水際の陸地が地球上で最も低い点であることを明確に分けて記述するよう修正した(死海の水面標高は観測時期により約-413m〜-440mの幅があり、水位低下に伴い年々変動する。今回は中間的な値として従来どおり約-430mの表記を維持)。最終総点検でより確度の高い出典への差し替えを検討する。",
            status: "confirmed_partial",
          },
          {
            text: "ヘブライ語の近代的復興(日常語化)",
            sourceName: "イスラエル外務省(Hebrew Language Dayページ)",
            url: "https://embassies.gov.il/MFA/IsraelExperience/history/Pages/Hebrew-Language-Day-The-revival-of-the-language-of-the-Bible.aspx",
            note: "ユーザー指定の出典候補(国立図書館PDF)は検索で内容を直接確認できなかったため、同旨を述べるイスラエル外務省自身の公式ページを出典とした。エリエゼル・ベン＝イェフダーが祈祷用の言語だったヘブライ語を家庭での話し言葉にしようとした経緯を明記している。",
            status: "confirmed",
          },
        ],
      },
      foodCulture: { sourceName: "イスラエル政府(添付資料v3継承)", url: "https://www.gov.il/BlobFolder/generalpage/facts-about-israel-2018/en/English_ABOUT_ISRAEL_PDF_Israel%20Lifestyle%202018.pdf", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        note: "エルサレム旧市街(ヨルダンが推薦した特殊な登録状況にある)は、政治的複雑さを避けるため選定対象から除外した。アッコ旧市街・テルアビブの白い都市はいずれも地位をめぐる論点が無い物件として選定。",
        items: [
          { name: "Masada", category: "文化遺産", year: 2001, url: "https://whc.unesco.org/en/list/1040/" },
          { name: "Old City of Acre", category: "文化遺産", year: 2001, url: "https://whc.unesco.org/en/list/1042/" },
          { name: "White City of Tel-Aviv – the Modern Movement", category: "文化遺産", year: 2003, url: "https://whc.unesco.org/en/list/1096/" },
        ],
      },
    },
  },
  it: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(イタリア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/italy/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は添付資料(v4)の出典を継承。",
        subfields: {
          population: { sourceName: "IMF(添付資料v4継承)", statYear: 2024, status: "confirmed" },
          area: { sourceName: "添付資料(v4)", rawValueKm2: 302000, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "添付資料(v4、イタリア共和国法)", url: "https://www.normattiva.it/eli/id/1999/12/20/099G0557/ORIGINAL", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "色の意味(緑=自然、白=アルプスの雪、赤=流された血)を簡潔に記載したうえで、「色の意味には諸説あり、法律で定められた公式な意味ではない」という注記を1回だけ付した(利用者向け画面で項目ごとに「(同上)」を繰り返していた表現を整理)。ユーザー指定のquirinale.it・visititaly.euの該当ページ自体の文言は検索で直接確認できなかったが、「公式な意味ではない複数の解釈」という前提は複数の情報源(Wikipedia由来の資料、Google Arts & Culture等)で一致している。制定の経緯(1797年1月7日、レッジョ・エミリア)は国防省(difesa.it)公式ページで確認。歴史的背景の説明は維持した。",
        items: [
          { text: "三色旗の制定経緯(1797年1月7日、レッジョ・エミリア、チスパダーナ共和国)", sourceName: "イタリア国防省(difesa.it)", url: "https://www.difesa.it/eng/primo-piano/towards-2-june-the-symbols-of-the-republic-the-tricolour-flag/31980.html", status: "confirmed" },
          { text: "緑=自然、白=アルプスの雪、赤=流された血(一般的な解釈、非公式)", sourceName: "複数の情報源(Google Arts & Culture、Wikipedia「イタリアの国旗」等)", status: "confirmed_partial", note: "大統領府(quirinale.it)・visititaly.euの該当ページ自体は検索で直接確認できなかった。「公式な意味ではない」という位置づけ自体は複数の情報源で一致。" },
          { text: "「トリコローレ」の呼称", sourceName: "添付資料(v3)継承" },
        ],
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        items: [
          { text: "パンテオンのドーム直径", sourceName: "イタリア文化省(添付資料v4継承)", url: "https://cultura.gov.it/luogo/pantheon" },
          { text: "オペラ歌唱の伝統のUNESCO無形文化遺産登録(2023年)", sourceName: "UNESCO無形文化遺産センター(個別ページ、今回確認)", url: "https://ich.unesco.org/en/RL/the-practice-of-opera-singing-in-italy-01980" },
        ],
      },
      foodCulture: { sourceName: "Italia.it(添付資料v3継承)", url: "https://www.italia.it/it/italia/cosa-fare/tipologie-di-pizza-italia", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        note: "イタリアは世界で最も登録件数が多い国(約59件)とされ、代表的な3件としてローマ・ヴェネツィア・フィレンツェを選定した。",
        items: [
          { name: "Historic Centre of Rome, the Properties of the Holy See in that City Enjoying Extraterritorial Rights and San Paolo Fuori le Mura", category: "文化遺産", year: 1980, url: "https://whc.unesco.org/en/list/91/" },
          { name: "Venice and its Lagoon", category: "文化遺産", year: 1987, url: "https://whc.unesco.org/en/list/394/" },
          { name: "Historic Centre of Florence", category: "文化遺産", year: 1982, url: "https://whc.unesco.org/en/list/174/" },
        ],
      },
    },
  },
  iq: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(イラク基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/iraq/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は添付資料(v4)の出典を継承。",
        subfields: {
          population: { sourceName: "世界銀行(添付資料v4継承)", statYear: 2024, status: "confirmed" },
          area: { sourceName: "添付資料(v4)", rawValueKm2: 438300, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "添付資料(v4、WIPO法令データベース)", url: "https://www.wipo.int/wipolex/fr/text/230001", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "ユーザー指定のUN Digital Library文書(4095402)は検索で内容を直接確認できなかったため、同じ内容を確認できるCIA World Factbookを主な出典とした。横じまの配色自体は添付資料(v4、国連人権報告書)の記載を継承。",
        items: [
          { text: "赤=闘争・流された血、白=明るい未来、黒=過去の抑圧", sourceName: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/iraq/flag" },
          { text: "緑色のアラビア文字「アッラーフ・アクバル」", sourceName: "CIA World Factbook、Wikipedia「イラクの国旗」", url: "https://www.cia.gov/the-world-factbook/countries/iraq/flag" },
          { text: "アラブ解放旗由来、汎アラブ色、2008年採用(議会承認)", sourceName: "CIA World Factbook、Wikipedia「イラクの国旗」(2008年法律第9号)", url: "https://www.cia.gov/the-world-factbook/countries/iraq/flag" },
        ],
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        items: [
          { text: "くさび形文字", sourceName: "添付資料v4継承" },
          { text: "南部の湿地「アフワール」の世界遺産登録(2016年)", sourceName: "UNESCO世界遺産センター(個別ページ)", url: "https://whc.unesco.org/en/list/1481/", note: "正式名称は\"The Ahwar of Southern Iraq: Refuge of Biodiversity and the Relict Landscape of the Mesopotamian Cities\"で、湿地4か所と考古遺跡3か所(ウルク・ウル・テル・エリドゥ)からなる複合遺産(文化・自然両基準)。heritageSitesは既に3件(バビロン・ハトラ・エルビル城塞)のため、本件はheritageSitesには追加せず、豆知識として掲載した。" },
        ],
      },
      foodCulture: { sourceName: "Visit Iraq(添付資料v4継承)", url: "https://visitiraq.co/stories/food-and-dining-in-iraq", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        note: "ハトラは2015年より危機遺産リストに登録されている。",
        items: [
          { name: "Babylon", category: "文化遺産", year: 2019, url: "https://whc.unesco.org/en/list/278/" },
          { name: "Hatra", category: "文化遺産", year: 1985, url: "https://whc.unesco.org/en/list/277/", note: "2015年より危機遺産リストに登録。" },
          { name: "Erbil Citadel", category: "文化遺産", year: 2014, url: "https://whc.unesco.org/en/list/1437/" },
        ],
      },
    },
  },
  ir: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(イラン基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/iran/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は添付資料(v4)の出典を継承。",
        subfields: {
          population: { sourceName: "世界人口白書(添付資料v4継承)", statYear: 2025, status: "confirmed" },
          area: { sourceName: "添付資料(v4)", rawValueKm2: 1648195, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "添付資料(v4)", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "国章がチューリップ型の「アッラーフ」の図案であること、白帯の上下にTakbirが11回ずつ合計22回描かれていることはCSAMES(イリノイ大学)の資料で直接確認した。「22回」とイラン暦バフマン月22日(革命勝利の日)との関連づけについては、ユーザーから同資料に記載がある旨の情報提供を受けたが、今回のWebSearchでは同資料のその箇所自体を直接再確認できなかった。バフマン月22日がイラン・イスラム革命の勝利を記念する日であること自体は、複数の独立した情報源(Wikipedia「イラン・イスラム革命の記念日」等)で確認できている。",
        items: [
          { text: "緑=イスラム教・成長、白=平和・誠実、赤=勇気・殉教", sourceName: "CSAMES(イリノイ大学)資料", url: "https://csames.illinois.edu/system/files/2020-12/Flag_Iran.pdf" },
          { text: "国章=「アッラーフ」の図案化、チューリップ(殉教の象徴)に類似", sourceName: "CSAMES(イリノイ大学)資料、CIA World Factbook", url: "https://csames.illinois.edu/system/files/2020-12/Flag_Iran.pdf" },
          { text: "白い帯の上下にTakbir(アッラーフ・アクバル)が11回ずつ、合計22回", sourceName: "CSAMES(イリノイ大学)資料", url: "https://csames.illinois.edu/system/files/2020-12/Flag_Iran.pdf" },
          { text: "22回とバフマン月22日(革命勝利の日)との関連づけ", sourceName: "ユーザー提供情報(CSAMES資料に記載ありとのこと)、Wikipedia「イラン・イスラム革命の記念日」(バフマン月22日が革命勝利日であること自体の確認)", status: "confirmed_partial", note: "CSAMES資料のこの箇所自体は今回のWebSearchで直接再確認できていない。" },
          { text: "1979年のイラン・イスラム革命を経て現図案を採用", sourceName: "CIA World Factbook、複数の百科事典(Wikipedia「イランの国旗」)", status: "confirmed_partial" },
        ],
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "元のv4豆知識(ペルセポリスの建設年)は世界遺産欄と重複するため置き換えた。",
        items: [
          { text: "ペルシャ式カナートは別の世界遺産として登録", sourceName: "UNESCO 世界遺産センター(個別ページ)", url: "https://whc.unesco.org/en/list/1506/" },
          { text: "ファールス・カーシャーンの絨毯織りはUNESCO無形文化遺産", sourceName: "UNESCO無形文化遺産(決定文書)", url: "https://ich.unesco.org/en/decisions/5.COM/6.22" },
        ],
      },
      foodCulture: { sourceName: "添付資料v3継承(ノルウェー保健局、宗教・文化的配慮に関する資料)", url: "https://www.helsedirektoratet.no/faglige-rad/ernaering-kosthold-og-maltider-i-helse-og-omsorgstjenesten/religiose-og-kulturelle-kostholdshensyn", note: "イラン政府の一次資料ではない点に留意。", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        items: [
          { name: "Persepolis", category: "文化遺産", year: 1979, url: "https://whc.unesco.org/en/list/114/" },
          { name: "Pasargadae", category: "文化遺産", year: 2004, url: "https://whc.unesco.org/en/list/1106/" },
          { name: "Meidan Emam, Esfahan", category: "文化遺産", year: 1979, url: "https://whc.unesco.org/en/list/115/" },
        ],
      },
    },
  },
  in: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: {
        sourceName: "外務省(インド基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/india/data.html",
        note: "面積に係争地を含む旨の注記は、添付資料(review_v4)の記載をそのまま採用した。",
        status: "confirmed",
      },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は添付資料(v4)の出典を継承。",
        subfields: {
          population: { sourceName: "世界銀行(添付資料v4継承)", statYear: 2024, status: "confirmed" },
          area: { sourceName: "インド政府資料(添付資料v4継承)", rawValueKm2: 3287469, comparisonBasisKm2: 377973.68, note: "パキスタン・中国との係争地を含む(添付資料の注記どおり)。", status: "confirmed" },
          officialLanguages: { sourceName: "添付資料(v4、インド法令データベース)", url: "https://www.indiacode.nic.in/indiacode/handle/123456789/1526?view_type=browse", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照(Flag Code原本とインド政府・大使館公式資料の確認状況は別管理)",
        status: "confirmed_partial",
        note: "色別の意味(サフラン=強さと勇気、白=平和と真実、緑=大地の豊かさと成長、アショーカ・チャクラ=24本スポーク)は、インド規格局(BIS)公式ブログで直接確認できた文言、およびインド大使館(在ハルツーム)の公式資料に基づく。一方、インド内務省が公布するFlag Code of India原本そのものにおける色別意味の該当箇所は、今回も独自に再照合できていない(Flag Code原本は国旗の寸法・掲揚方法等の規程が主体で、色の意味の記述箇所が異なる可能性がある)。両者の確認状況を区別し、Flag Code原本の直接照合は引き続き最終総点検に引き継ぐ。",
        items: [
          { text: "サフラン=強さと勇気、白=平和と真実、緑=大地の豊かさと成長", sourceName: "インド規格局(BIS)公式ブログ", url: "https://services.bis.gov.in/php/BIS_2.0/BISBlog/?p=331", status: "confirmed" },
          { text: "同内容(大使館公式資料)", sourceName: "在ハルツーム・インド大使館(国家シンボルページ、ユーザー提供)", url: "https://eoikhartoum.gov.in/national-symbols.php", status: "confirmed_partial", note: "当該URLは今回のWebFetchでは直接確認できなかった(DNS到達不可)が、内容はBIS公式ブログの記述と一致しており、インド政府機関が広く用いる定型表現であることを確認した。" },
          { text: "アショーカ・チャクラ(24本スポーク)", sourceName: "複数の百科事典・旗章学サイト(Wikipedia「インドの国旗」、FOTW)", status: "confirmed_partial", note: "政府一次資料でのスポーク数の直接確認はできていないが、複数の独立した参考資料で一致しているため採用。" },
          { text: "Flag Code of India原本(インド内務省、2019年版)", sourceName: "添付資料(v3)", url: "https://origin1504-mha.nic.in/files/whats_new_documents/FlagCodeofIndia_english_07012019_0.pdf", status: "unconfirmed", note: "原本PDF本文における色別意味の記載箇所は、今回も独自に再照合できていない。未確認事項として最終総点検に引き継ぐ。" },
          { text: "サフラン色の色見本(#FF9933)", sourceName: "複数の配色リファレンスサイト(Schemecolor等)", status: "confirmed_partial", note: "#FF9933は「deep saffron」として広く使われている近似値だが、Flag Code of India原本は色名(India saffron/Kesari)のみを規定しており、公式の数値仕様としては確認できていない。一部のサイトは別の値(#FF671F)を公式値として掲載しており、値そのものに複数の説があることに留意。既存の色見本共通辞書(FLAG_COLOR_SWATCHES)に「サフラン色」:#FF9933を追加した。" },
        ],
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "元のv4豆知識(タージ・マハルの由来)は世界遺産欄と重複するため置き換えた。",
        items: [
          { text: "22の指定言語・2011年国勢調査で121言語", sourceName: "インド国会図書館(議会資料)", url: "https://eparlib.nic.in/bitstream/123456789/650464/1/149656.pdf" },
          { text: "世界最長の成文憲法(395条・約14万5千語)", sourceName: "インド政府広報局(PIB)", url: "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2021/nov/doc2021112551.pdf" },
        ],
      },
      foodCulture: { sourceName: "添付資料v3継承(ノルウェー保健局、宗教・文化的配慮に関する資料)", url: "https://www.helsedirektoratet.no/faglige-rad/ernaering-kosthold-og-maltider-i-helse-og-omsorgstjenesten/religiose-og-kulturelle-kostholdshensyn", note: "インド政府の一次資料ではない点に留意。", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "下記を参照(タージ・マハル管理公社、UNESCO)",
        status: "confirmed",
        items: [
          { name: "Taj Mahal", category: "文化遺産", year: 1983, url: "https://whc.unesco.org/en/list/252/" },
          { name: "Agra Fort", category: "文化遺産", year: 1983, url: "https://whc.unesco.org/en/list/251/", note: "インド政府タージ・マハル公式サイト(tajmahal.gov.in)でも確認。" },
          { name: "Ajanta Caves", category: "文化遺産", year: 1983, url: "https://whc.unesco.org/en/list/242/", note: "インド政府タージ・マハル公式サイト(tajmahal.gov.in)でも確認。" },
        ],
      },
    },
  },
  id: {
    confirmedDate: "2026-12-13",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "外務省(インドネシア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/indonesia/data.html", status: "confirmed" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認。他は添付資料(v4)の出典を継承。首都表記(ジャカルタ)は外務省資料・既存国マスターと一致。",
        subfields: {
          population: { sourceName: "インドネシア政府統計(添付資料v4継承)", statYear: 2023, status: "confirmed" },
          area: { sourceName: "添付資料(v4)", rawValueKm2: 1920000, comparisonBasisKm2: 377973.68, status: "confirmed" },
          officialLanguages: { sourceName: "添付資料(v4、インドネシア国会資料)", url: "https://www.dpr.go.id/en/dokumen/jdih/undang-undang-dasar", status: "confirmed" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "現行の公式通貨コード一覧の原本そのものは未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "赤白二色旗であること自体は添付資料(v4、インドネシア国会資料)で確認済み(継承)。ユーザー指定のwipo.int/wipolex/en/legislation/details/7987(インドネシア2009年法律第24号)は本検索ではID直接確認はできなかったが、同法の内容(第4条で国旗の正式名称を「サン・メラ・プティ」と定めていること)は、同法の条文を引用する複数の独立した情報源(インドネシア政府系サイトの要約、法律全文を掲載するミラーサイト)で確認できた。これにより、現行法上の正式名称(サン・メラ・プティ)と、1945年8月17日に掲げられた歴史的な旗の名称(サン・サカ・メラ・プティ)とを区別して記載した。",
        items: [
          { text: "赤白二色旗", sourceName: "添付資料(v4、インドネシア国会資料)", url: "https://www.dpr.go.id/en/dokumen/jdih/undang-undang-dasar", status: "confirmed" },
          { text: "赤=勇気、白=純潔・清らかさ", sourceName: "Wikipedia「インドネシアの国旗」、FOTW(Flags of the World)", status: "confirmed_partial", note: "色の意味の由来には複数の説(血/精神、単純さ重視等)があり、確定した公式解釈ではない。" },
          { text: "マジャパヒト王国の旗(13〜15世紀)に由来する説", sourceName: "Wikipedia「インドネシアの国旗」", status: "confirmed_partial" },
          { text: "現行の国旗法(2009年法律第24号第4条)における正式名称「サン・メラ・プティ」", sourceName: "インドネシア2009年法律第24号(複数の情報源経由で条文内容を確認。WIPO Lex該当ページ自体(ID 7987)は今回直接確認できず)", url: "https://www.wipo.int/wipolex/en/legislation/details/7987", status: "confirmed_partial" },
          { text: "1945年8月17日独立宣言時に掲げられた歴史的な旗の名称「サン・サカ・メラ・プティ」(現行法上の正式名称とは別)", sourceName: "Wikipedia「インドネシアの国旗」、FOTW(Flags of the World)", status: "confirmed" },
        ],
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "元のv4豆知識(コモドオオトカゲ)は世界遺産欄と重複するため置き換えた。2件目(新首都ヌサンタラ)は政府の決定を報じた現地報道に基づくもので、政府一次資料への直接リンクではない点に留意。首都は既存国マスターどおりジャカルタのまま変更していない。 総合品質点検第8弾：長文分割。法的条件と確認水準を維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
        items: [
          { text: "インドネシアの島の数(約17,001島、2024年)", sourceName: "インドネシア中央統計庁(BPS)データに基づく集計(databoks/katadata)", url: "https://databoks.katadata.co.id/en/demographics/statistics/f5e84554c4fe3bf/indonesia-has-16000-islands-the-majority-of-which-are-located-in-the-east" },
          { text: "新首都ヌサンタラへの移転法と、2026年5月の憲法裁判所判断", sourceName: "The Jakarta Post(現地報道、政府・司法の決定を報じたもの)", url: "https://www.thejakartapost.com/indonesia/2026/05/15/court-ruling-raises-further-questions-over-nusantaras-future.html" },
        ],
      },
      foodCulture: { sourceName: "添付資料v3継承(インドネシア観光省系サイト)", url: "https://www.indonesia.travel/id/id/travel-ideas/gastronomy/makanan-khas-minangkabau", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        items: [
          { name: "Komodo National Park", category: "自然遺産", year: 1991, url: "https://whc.unesco.org/en/list/609/" },
          { name: "Borobudur Temple Compounds", category: "文化遺産", year: 1991, url: "https://whc.unesco.org/en/list/592/" },
          { name: "Prambanan Temple Compounds", category: "文化遺産", year: 1991, url: "https://whc.unesco.org/en/list/642/" },
        ],
      },
    },
  },

  // ---------------- 第3弾: 10か国(表示順22〜31) ----------------
  // ユーザー提供のv3ドラフト(world_encyclopedia_batch03_v3_package.zip)を
  // 既存スキーマへ変換した上で、豆知識2〜3件・世界遺産原則3件への拡充を
  // 行った。拡充分の出典は、UNESCO世界遺産サイトについては背景調査
  // フォーク(WebSearch経由)で個別に再確認し、トリビア・食文化の追加分は
  // 筆者自身のWebSearchで直接確認した。全198か国共通の残課題(ISO 4217
  // SIX原本照合、アイスランド最終統一表記との照合、既存出典の全件再確認)
  // は、v3レビュー文書(world_encyclopedia_batch03_review_v3.md)の記載
  // どおり、最終総点検に引き継ぐ。
  ug: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial", note: "v3ドラフト継承。外務省等の一次資料との直接照合は最終総点検に引き継ぐ。" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        subfields: {
          population: { sourceName: "添付資料(v3)継承", statYear: 2024, status: "confirmed_partial" },
          area: { sourceName: "添付資料(v3)", rawValueKm2: 241000, comparisonBasisKm2: 377973.68, status: "confirmed_partial" },
          officialLanguages: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "原本未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "添付資料(v3、ウガンダ政府系サイト継承)", status: "confirmed_partial", note: "黒・黄・赤の意味およびホオジロカンムリヅルの象徴性はv3の出典を継承。一次資料への直接再照合は最終総点検に引き継ぐ。" },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "v3原案の豆知識(ゴリラ)は世界遺産欄(ブウィンディ)と重複するため置き換えた。",
        items: [
          { text: "ジンジャがナイル川源流の一つとされること(1862年スピークによる特定)", sourceName: "観光関連報道・ウガンダ観光局系情報に基づく(背景調査フォークで再確認)", status: "confirmed_partial", note: "歴史的経緯自体は広く確認できるが、政府一次資料への直接リンクは今回確認できなかった。" },
          { text: "カヤブウェの赤道記念碑", sourceName: "ウガンダ国立博物館・文化財局(Dept. of Museums and Monuments)", url: "https://museums.tourism.go.ug/?p=1386", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "添付資料(v3)継承", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        note: "マージ前レビューで、UNESCO公式の国別一覧(https://whc.unesco.org/en/statesparties/ug/)でウガンダの登録総数が3件であることが指摘され、当初掲載していなかった「カスビのブガンダ王国歴代国王の墓」(ref.1022)を追加した。背景調査フォークによる再確認(whc.unesco.org/en/list/1022/、States Parties一覧)でも登録総数3件(漏れなし)であることを確認済み。同遺産は2010年の火災で一時危機遺産リストに登録されたが、再建を経て2023年に危機遺産リストから除外されている。",
        items: [
          { name: "Bwindi Impenetrable National Park", category: "自然遺産", year: 1994, url: "https://whc.unesco.org/en/list/682/" },
          { name: "Rwenzori Mountains National Park", category: "自然遺産", year: 1994, url: "https://whc.unesco.org/en/list/684/" },
          { name: "Tombs of Buganda Kings at Kasubi", category: "文化遺産", year: 2001, url: "https://whc.unesco.org/en/list/1022/", note: "2010年の火災で一時危機遺産リスト入りしたが、2023年に除外済み。" },
        ],
      },
    },
  },

  ua: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "人口は統計変動が大きい(戦時下の推計)ため、添付資料(v3)の統計年の推計値であることを明記している。",
        subfields: {
          population: { sourceName: "添付資料(v3)継承(推計値)", statYear: 2023, status: "confirmed_partial", note: "戦時下のため公式統計の確定値ではなく推計値。" },
          area: { sourceName: "添付資料(v3)", rawValueKm2: 603700, comparisonBasisKm2: 377973.68, status: "confirmed_partial" },
          officialLanguages: { sourceName: "添付資料(v3、ウクライナ内務省系資料継承)", status: "confirmed_partial" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "原本未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "添付資料(v3、ウクライナ内務省系資料継承)",
        status: "confirmed_partial",
        note: "青=空、黄=麦畑という一般的解釈に加え、内務省系資料がこの2色を平和・自由・生命の色とも紹介していることをv3から継承。法定の正式な意味ではない旨を明記。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "v3原案の豆知識(ボルシチのICH登録)は食文化欄と重複するため置き換えた。",
        items: [
          { text: "「ピサンカ」の2024年UNESCO無形文化遺産登録", sourceName: "UNESCO無形文化遺産リスト", url: "https://ich.unesco.org/en/RL/pysanka-ukrainian-tradition-and-art-of-decorating-eggs-02134", status: "confirmed", note: "ウクライナとエストニアの共同登録(2024年12月)。" },
          { text: "国土のすべてがヨーロッパ大陸に含まれる国としては最大の面積", sourceName: "一般的な地理統計の整理(ロシアを除く「ヨーロッパに完全に含まれる国」という慣用的な区分による)", url: "https://www.worldatlas.com/articles/the-countries-of-europe-by-area.html", status: "confirmed_partial", note: "法的・公式な定義ではなく、地理学上の慣用的な区分に基づく一般的な説明。" },
        ],
      },
      foodCulture: {
        sourceName: "添付資料(v3)継承(ボルシチ) + 追加調査(ヴァレーヌィクィ)",
        status: "confirmed_partial",
        note: "ヴァレーヌィクィは公式観光機関のページではなく一般的な解説記事に基づく。",
      },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        note: "ウクライナの登録総数は8件(背景調査フォークで再確認、statesparties/ua一覧準拠)。本文では原則どおり代表3件のみを掲載しており、選定した3件自体の正式登録は確認済み。",
        items: [
          { name: "Kyiv: Saint-Sophia Cathedral and Related Monastic Buildings, Kyiv-Pechersk Lavra", category: "文化遺産", year: 1990, url: "https://whc.unesco.org/en/list/527/" },
          { name: "L'viv – the Ensemble of the Historic Centre", category: "文化遺産", year: 1998, url: "https://whc.unesco.org/en/list/865/", note: "2023年より危機遺産リストにも登録。" },
          { name: "The Historic Centre of Odesa", category: "文化遺産", year: 2023, url: "https://whc.unesco.org/en/list/1703/", note: "登録と同時に危機遺産リストにも登録(2023年1月)。" },
        ],
      },
    },
  },

  uz: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        subfields: {
          population: { sourceName: "世界銀行 World Development Indicators（Population, total / SP.POP.TOTL）", url: "https://data.worldbank.org/indicator/SP.POP.TOTL?locations=UZ", statYear: 2025, rawValue: 37053428, note: "2026-12-22確認。2025年の年央人口推計（WDIの定義上、居住者を国籍・法的地位にかかわらず集計）。万人単位で四捨五入。旧候補資料(v3)とは別の公開統計を採用。要素の定義: https://databank.worldbank.org/metadataglossary/world-development-indicators/series/SP.POP.TOTL/~/~/~/home", status: "confirmed" },
          area: { sourceName: "添付資料(v3)", rawValueKm2: 448969, comparisonBasisKm2: 377973.68, status: "confirmed_partial" },
          officialLanguages: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "原本未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "添付資料(v3)継承", status: "confirmed_partial", note: "青・白・緑の意味、赤い細線、三日月、12個の星の象徴性はv3の出典を継承。マージ前レビューで、赤い細線を独立した色見本付き項目として分離した(内容は変更していない)。一次資料への直接再照合は最終総点検に引き継ぐ。" },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "v3原案の豆知識(パロフのICH登録)は食文化欄と重複するため置き換えた。「サムサ」を「ノン」と同格の『日常的な食べ物』と表現していた初版は、背景調査フォークの指摘(サムサは軽食であり毎日食べる主食とは言えない)を受けて、ノンを主食・サムサを人気の軽食と明確に区別する表現に修正した。マージ前レビューで、サムサと食文化欄の重複がなお残っていたため、2件目をタシケット地下鉄(1977年開業)の豆知識に差し替えた。",
        items: [
          { text: "隣国もすべて内陸国である「二重内陸国」(世界に2か国、もう一つはリヒテンシュタイン)", sourceName: "一般的な地理統計の整理", url: "https://www.worldatlas.com/articles/doubly-landlocked-countries.html", status: "confirmed_partial", note: "カスピ海を「海」とみなすか「湖」とみなすかにより、二重内陸国の数え方に異説がある(ウズベキスタンを除外する説も存在)。広く流布している通説として掲載。" },
          { text: "首都タシケントの地下鉄(1977年開業、中央アジア初)", sourceName: "ウズベキスタン政府観光公式サイト(uzbekistan.travel)", url: "https://uzbekistan.travel/en/i/tashkent/", status: "confirmed_partial" },
        ],
      },
      foodCulture: { sourceName: "添付資料(v3)継承(パロフ) + 追加調査(サムサ)", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        note: "ウズベキスタンの登録総数: 8件(2026年8月のタシケントのモダニズム建築登録を含む、文化遺産6件+自然遺産2件)。出典: UNESCO公式の国別一覧(https://whc.unesco.org/en/statesparties/UZ/)。確認日時: 2026-12-14。本文では原則どおり代表3件のみを掲載しており、選定した3件(最も古く著名な登録)自体の正式登録は確認済み。",
        items: [
          { name: "Historic Centre of Samarkand – Crossroad of Cultures", category: "文化遺産", year: 2001, url: "https://whc.unesco.org/en/list/603/" },
          { name: "Historic Centre of Bukhara", category: "文化遺産", year: 1993, url: "https://whc.unesco.org/en/list/602/" },
          { name: "Itchan Kala", category: "文化遺産", year: 1990, url: "https://whc.unesco.org/en/list/543/" },
        ],
      },
    },
  },

  uy: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        subfields: {
          population: { sourceName: "添付資料(v3)継承", statYear: 2024, status: "confirmed_partial" },
          area: { sourceName: "添付資料(v3)", rawValueKm2: 176000, comparisonBasisKm2: 377973.68, status: "confirmed_partial" },
          officialLanguages: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "原本未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "添付資料(v3、大使館系ページ+公教育機関系ページ継承)", status: "confirmed_partial", note: "9本の帯=9県、五月の太陽の16本の光条(直線と波線が交互)という説明は、v3で大使館系ページと公教育機関系ページの双方を突き合わせて確定したもの。マージ前レビュー第1弾で、白・青それぞれの帯に根拠のない別の意味を割り当てないよう、両色を『9本の帯全体で9県を象徴する』という同一の説明を持つ色見本付き項目として整理。マージ前レビュー第2弾で、白・青それぞれの項目に重複して記載していた『9本の帯=9県』という説明を、両色の後に続く共通の1項目として1回だけ表示する構成に整理した(説明の内容自体は変更していない)。" },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "v3原案の豆知識(マテ茶・アサード文化)は食文化欄と重複するため置き換えた。「電力の約99%」という当初案は、背景調査フォークの指摘により年次実績(2019年ピーク時約98%、2020年93.75%、2021年84.35%、2022年約91%、2023年約90%)を踏まえ「9割以上に達する年もある」という幅のある表現に修正済み(99%という特定数値は不使用)。",
        items: [
          { text: "ラ・プラタ川は、川として扱った場合は世界で最も幅が広い川とされる", sourceName: "一般的な地理解説", status: "confirmed_partial", note: "河口部を河川でなく入り江・エスチュアリーとみなす分類も存在するため「川として扱った場合」と限定して記載。" },
          { text: "電力の大部分を再生可能エネルギーで賄い、近年は9割以上に達する年もある", sourceName: "各種エネルギー統計(macrotrends等、年次変動あり)", status: "confirmed_partial", note: "年による変動が大きい(2019年 piek約98%、2021年84.35%等)ため、特定の一数値ではなく範囲で記載。" },
        ],
      },
      foodCulture: { sourceName: "添付資料(v3)継承", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        note: "添付資料(v3)は「登録1件(コロニア・デル・サクラメント)」としていたが、背景調査フォークによる再調査の結果、ウルグアイは実際には3件登録されていることを確認し、原則3件表示のルールに基づき2件を追加した。マージ前レビューで改めて正式なUNESCO一次資料(whc.unesco.org/en/list/1612、決議44 COM 8B.30)で再確認し、アトランティダの教会(ref.1612)の確認状況をconfirmed_partialからconfirmedに引き上げた(登録総数3件で漏れなし)。",
        items: [
          { name: "Historic Quarter of the City of Colonia del Sacramento", category: "文化遺産", year: 1995, url: "https://whc.unesco.org/en/list/747/" },
          { name: "Fray Bentos Industrial Landscape", category: "文化遺産", year: 2015, url: "https://whc.unesco.org/en/list/1464/" },
          { name: "Work of Engineer Eladio Dieste: Church of Atlántida", category: "文化遺産", year: 2021, url: "https://whc.unesco.org/en/list/1612/", status: "confirmed" },
        ],
      },
    },
  },

  ec: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        subfields: {
          population: { sourceName: "世界銀行 World Development Indicators（Population, total / SP.POP.TOTL）", url: "https://data.worldbank.org/indicator/SP.POP.TOTL?locations=EC", statYear: 2025, rawValue: 18289896, note: "2026-12-22確認。2025年の年央人口推計（WDIの定義上、居住者を国籍・法的地位にかかわらず集計）。万人単位で四捨五入。旧候補資料(v3)とは別の公開統計を採用。要素の定義: https://databank.worldbank.org/metadataglossary/world-development-indicators/series/SP.POP.TOTL/~/~/~/home", status: "confirmed" },
          area: { sourceName: "添付資料(v3)", rawValueKm2: 256000, comparisonBasisKm2: 377973.68, status: "confirmed_partial" },
          officialLanguages: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
          currencies: { sourceName: "添付資料(v3、米ドルを公式通貨として採用)", status: "confirmed" },
        },
      },
      flagMeaning: { sourceName: "添付資料(v3)継承", status: "confirmed_partial", note: "黄・青・赤の意味、国章(コンドル・チンボラソ山・グアヤス川・蒸気船のカドゥケウス)の説明はv3の出典を継承。" },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "首都キトの標高(約2,850m)", sourceName: "添付資料(v3)継承" },
          { text: "国名「エクアドル」が赤道(スペイン語equator)に由来する", sourceName: "一般的な地理解説(語源)", status: "confirmed_partial" },
          { text: "世界有数のバナナ輸出国", sourceName: "FAO統計に基づく報道(年・統計により順位・シェアは変動)", url: "https://www.fao.org/economic/est/est-commodities/oilcrops/bananas/bananas/en/", status: "confirmed_partial", note: "特定の輸出量・シェア数値は年により変動するため、本文には具体的な%や順位は記載していない。" },
        ],
      },
      foodCulture: { sourceName: "添付資料(v3)継承(セビーチェ) + 追加調査(エンセボジャード)", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        note: "エクアドルの登録総数は5件(背景調査フォークで再確認、statesparties/ec一覧準拠)。本文では原則どおり代表3件のみを掲載しており、選定した3件自体の正式登録は確認済み。",
        items: [
          { name: "Galápagos Islands", category: "自然遺産", year: 1978, url: "https://whc.unesco.org/en/list/1/" },
          { name: "City of Quito", category: "文化遺産", year: 1978, url: "https://whc.unesco.org/en/list/2/" },
          { name: "Historic Centre of Santa Ana de los Ríos de Cuenca", category: "文化遺産", year: 1999, url: "https://whc.unesco.org/en/list/863/" },
        ],
      },
    },
  },

  eg: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "国土面積は約100万km²という概数で記載(添付資料v3自身の注記を継承)。",
        subfields: {
          population: { sourceName: "世界銀行 World Development Indicators（Population, total / SP.POP.TOTL）", url: "https://data.worldbank.org/indicator/SP.POP.TOTL?locations=EG", statYear: 2025, rawValue: 118365995, note: "2026-12-22確認。2025年の年央人口推計（WDIの定義上、居住者を国籍・法的地位にかかわらず集計）。万人単位で四捨五入。旧候補資料(v3)とは別の公開統計を採用。要素の定義: https://databank.worldbank.org/metadataglossary/world-development-indicators/series/SP.POP.TOTL/~/~/~/home", status: "confirmed" },
          area: { sourceName: "添付資料(v3、概数)", rawValueKm2: 1000000, comparisonBasisKm2: 377973.68, status: "confirmed_partial" },
          officialLanguages: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "原本未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "添付資料(v3)継承", status: "confirmed_partial", note: "赤・白・黒の意味、金色のワシ(サラディンのワシ、1984年採用)の説明はv3の出典を継承。" },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "スエズ運河", sourceName: "添付資料(v3)継承" },
          { text: "ロゼッタ・ストーンの1799年発見とヒエログリフ解読の手がかり", sourceName: "一般的な歴史解説(Smithsonian、National Geographic等)", status: "confirmed", note: "発見日は7月15日説・19日説があるが、発見年(1799年)・後の解読(シャンポリオン、1822年)は広く一致。" },
        ],
      },
      foodCulture: { sourceName: "添付資料(v3)継承(コシャリ) + 追加調査(フール・メダメス)", status: "confirmed_partial", note: "エジプトには複数の『国民食』候補(コシャリ・モロヘイヤ・フール・メダメス)があるため、フール・メダメスを唯一の国民食とは断定せず、代表的な家庭料理の一つとして記載。" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        note: "エジプトの登録総数は7件(背景調査フォークで再確認、statesparties/EG一覧準拠)。本文では原則どおり代表3件のみを掲載しており、選定した3件(1979年登録の3件)自体の正式登録は確認済み。",
        items: [
          { name: "Memphis and its Necropolis – the Pyramid Fields from Giza to Dahshur", category: "文化遺産", year: 1979, url: "https://whc.unesco.org/en/list/86/" },
          { name: "Ancient Thebes with its Necropolis", category: "文化遺産", year: 1979, url: "https://whc.unesco.org/en/list/87/" },
          { name: "Nubian Monuments from Abu Simbel to Philae", category: "文化遺産", year: 1979, url: "https://whc.unesco.org/en/list/88/" },
        ],
      },
    },
  },

  ee: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        subfields: {
          population: { sourceName: "世界銀行 World Development Indicators（Population, total / SP.POP.TOTL）", url: "https://data.worldbank.org/indicator/SP.POP.TOTL?locations=EE", statYear: 2025, rawValue: 1366475, note: "2026-12-22確認。2025年の年央人口推計（WDIの定義上、居住者を国籍・法的地位にかかわらず集計）。万人単位で四捨五入。旧候補資料(v3)とは別の公開統計を採用。要素の定義: https://databank.worldbank.org/metadataglossary/world-development-indicators/series/SP.POP.TOTL/~/~/~/home 第2段階取得値1,365,370とは異なる公開版の1,366,475を採用し、両版とも表示は同じ。", status: "confirmed" },
          area: { sourceName: "添付資料(v3)", rawValueKm2: 45000, comparisonBasisKm2: 377973.68, status: "confirmed_partial" },
          officialLanguages: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
          currencies: { sourceName: "添付資料(v3、ユーロ採用国)", status: "confirmed" },
        },
      },
      flagMeaning: { sourceName: "添付資料(v3)継承", status: "confirmed_partial", note: "青=空・未来・真実、黒=大地・過去、白=雪・希望という一般的解釈と、1884年の学生団体旗から1918年の国旗化に至る歴史的経緯はv3の出典を継承。公式に固定された単一の解釈ではない旨を明記。マージ前レビュー第1弾で、3色をそれぞれ色見本付き項目として分離(内容・出典は変更なし)。マージ前レビュー第2弾で、各色項目に重複して記載していた『色の意味には一つの決まった解釈はない』という注意書きを、共通の注意書きとして1回だけ表示する構成に整理した(説明の内容自体は変更していない)。" },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "2002年の電子IDカード導入", sourceName: "添付資料(v3)継承" },
          { text: "2014年の電子居住権制度(e-Residency)の世界初導入", sourceName: "e-Residency公式サイト、PBS報道", url: "https://www.e-resident.gov.ee/the-story/", status: "confirmed", note: "2014年12月1日開始。世界初の制度であることについて競合する主張は確認されなかった。マージ前レビューで、e-Residencyが実際の居住権(ビザ・在留資格)を付与するものではないことを明記した(e-Residency公式ヘルプページ learn.e-resident.gov.ee で確認)。" },
        ],
      },
      foodCulture: { sourceName: "添付資料(v3)継承(黒パン) + 追加調査(カマ)", status: "confirmed_partial", note: "カマは公式観光機関(visitestonia.com)のページは今回確認できず、一般的な食文化解説に基づく。" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        note: "シュトルーヴェの測地弧はエストニア・リトアニア・ラトビア等10か国にまたがる越境資産で、エストニアはその34地点のうち一部を保有する越境共有資産であることをv3の出典から継承していた。マージ前レビューで、背景調査フォークがUNESCO一次資料でエストニア国内の該当地点(Võivere、Simuna、Tartu天文台の3地点)を確認し、『地点数が3』という数値をconfirmed_partialからconfirmedに引き上げた。",
        items: [
          { name: "Historic Centre (Old Town) of Tallinn", category: "文化遺産", year: 1997, url: "https://whc.unesco.org/en/list/822/" },
          { name: "Struve Geodetic Arc", category: "文化遺産", year: 2005, url: "https://whc.unesco.org/en/list/1187/", status: "confirmed", note: "10か国にまたがる越境資産。エストニア国内の該当地点はVõivere、Simuna、Tartu天文台の3地点(背景調査フォークがUNESCO一次資料で確認)。" },
        ],
      },
    },
  },

  sz: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)を基に編集部で要約", status: "confirmed_partial", note: "マージ前レビューで、ロバンバの王室・立法の役割についての説明が、既存国マスター由来の首都チップ・補足表示・capitalNote注記と重複していたため、紹介文からは当該記述を削除した(国マスター側の表示は変更していない。必要な情報は既存の首都チップ等で引き続き確認できる)。" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "首都表記は既存国マスター(行政首都ムババーネ、王室・立法の首都ロバンバ)をそのまま使用。プロフィール側で独自の首都表記は設けていない。マージ前レビュー第2弾で、首都カード下部の補足表示(「王室・立法：ロバンバ」)と、国の紹介下部の緑色の注記(capitalNote「王室・立法の首都はロバンバです。」)が同一内容を重複表示していたことが判明した。js/countries.jsのエスワティニの項目にのみ`capitalNoteCoveredBySupplement: true`という汎用フラグを追加し、js/encyclopedia.jsの該当レンダリング処理を、このフラグがtrueかつ補足配列(capitals)が存在する場合に限り緑色注記を非表示にするよう修正した(国ID直接のハードコードではなく、国マスター側のデータフラグによる汎用的な制御)。capitalNote自体のテキストは削除しておらず、首都クイズ(js/app.js)の正誤判定・表示には一切影響しない。他の複数首都国(マレーシア・スリランカ・オランダ・スイス・ベナン・コートジボワール・南アフリカ・ボリビア等)はこのフラグを設定していないため、従来どおり両方の表示を維持している(例として南アフリカも同種の重複構造を持つが、今回のご指示の対象外のため変更していない)。",
        subfields: {
          population: { sourceName: "添付資料(v3)継承", statYear: 2024, status: "confirmed_partial" },
          area: { sourceName: "添付資料(v3)", rawValueKm2: 17000, comparisonBasisKm2: 377973.68, status: "confirmed_partial" },
          officialLanguages: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
          currencies: {
            sourceName: "エスワティニ中央銀行 Currency／中央銀行50周年資料／SIX List One（第2段階取得版）",
            note: "原本未照合(最終総点検に引き継ぐ)。 2026-12-23：Currency本文でSZLとランドの等価連動、50周年資料67頁の本文で2003年のランド法定通貨資格回復と併用を確認。SZL/ZARコードの存在は第2段階SIX原表を継承。最新の法令全文・改正履歴は未照合のため部分確認を維持。",
            status: "confirmed_partial",
            url: "https://www.centralbank.org.sz/currency1/ ; https://www.centralbank.org.sz/wp-content/uploads/2024/05/Untitled-150-min.pdf#page=67 ; https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml",
          },
        },
      },
      flagMeaning: { sourceName: "添付資料(v3)継承", status: "confirmed_partial", note: "青・赤・黄の意味、盾(黒・白)と2本の槍・羽飾りの杖の象徴性はv3の出典を継承。" },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "ウムランガ(リード・ダンス)の説明は、王が花嫁を選ぶ儀礼的側面や服装に関する詳細には触れず、成人儀礼および王母への葦の献上という文化的側面のみに限定して記載した(一般向け百科事典として適切な範囲に抑える編集判断)。",
        items: [
          { text: "2018年の国名変更(スワジランドからエスワティニへ)", sourceName: "添付資料(v3)継承" },
          { text: "ウムランガ(リード・ダンス)— 成人を迎えた女性たちが葦を刈って王母に献上する伝統儀礼", sourceName: "観光関連報道に基づく一般的解説(公式観光局ページは今回未発見)", status: "confirmed_partial" },
        ],
      },
      foodCulture: { sourceName: "添付資料(v3)継承", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター・暫定リスト(個別ページ、今回確認)",
        status: "confirmed",
        note: "エスワティニは現時点でUNESCO世界遺産に登録0件。暫定リストのNgwenya Mines(2008年提出)は暫定リスト登録のみで正式登録には至っていないため、登録件数には含めていない。",
        items: [],
      },
    },
  },

  et: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "言語表記は、憲法上の連邦政府の作業言語(アムハラ語)と、2020年に追加された作業言語(オロモ語・ティグリニャ語・ソマリ語・アファル語)を明確に区別して記載している。マージ前レビューで、基本情報カード内での改行過多を避けるため表示文言を短縮したが(「アムハラ語(連邦の作業言語)」「オロモ語など4言語(2020年追加)」)、憲法上の作業言語と2020年追加分の区別そのものは維持している。4言語の正式名称はこのmetaおよびintroduction相当の記述で引き続き確認できる。",
        subfields: {
          population: { sourceName: "添付資料(v3)継承", statYear: 2024, status: "confirmed_partial" },
          area: { sourceName: "添付資料(v3)", rawValueKm2: 1097000, comparisonBasisKm2: 377973.68, status: "confirmed_partial" },
          officialLanguages: { sourceName: "添付資料(v3、エチオピア憲法上の連邦作業言語規定+2020年追加分)", status: "confirmed_partial", note: "2020年追加の4言語の正式名称: オロモ語・ティグリニャ語・ソマリ語・アファル語。マージ前レビュー第2弾で、基本情報カードの表示を「アムハラ語(連邦の作業言語)ほか4言語」に簡潔化し、2020年追加分の正式な4言語名は、既存のsub表示機構(人口の統計年・面積の日本比と同じ仕組み)を汎用的に再利用した新規フィールドofficialLanguagesNote(「2020年にオロモ語、ティグリニャ語、ソマリ語、アファル語が連邦政府の作業言語に追加された。」)として、カード内に補足表示する方式に変更した。この仕組みはエチオピア以外の国には一切影響しない(officialLanguagesNoteを設定した国だけに表示される)。" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "原本未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "添付資料(v3)継承", status: "confirmed_partial", note: "緑・黄・赤の意味、青い円(平和)・星を形作る線(民族宗教の平等)・星(団結)・光(明るい未来)の説明はv3の出典を継承。マージ前レビューで、青い円についても色見本付き項目として分離した(内容・出典は変更していない)。" },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "アフリカ連合(AU)本部の所在地", sourceName: "添付資料(v3)継承" },
          { text: "エチオピア暦がグレゴリオ暦より7〜8年遅れていること", sourceName: "一般的な暦法解説(新年の起点9月11日/12日と、グレゴリオ暦9月以前・以後での年差の違いによる)", status: "confirmed", note: "仕組み自体(9月11日/12日起点、グレゴリオ暦9月以前は7年差・以後は8年差)は複数の独立した解説で一致。" },
        ],
      },
      foodCulture: { sourceName: "添付資料(v3)継承", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター(個別ページ、今回確認)",
        status: "confirmed",
        note: "エチオピアの登録総数: 12件。出典: UNESCO公式の国別一覧(https://whc.unesco.org/en/statesparties/ET)。確認日時: 2026-12-14。(Wikipedia等一部の二次資料では11件とする記載もあるが、UNESCO公式の数値を正とした。)本文では原則どおり代表3件のみを掲載しており、選定した3件自体の正式登録は確認済み。",
        items: [
          { name: "Rock-Hewn Churches, Lalibela", category: "文化遺産", year: 1978, url: "https://whc.unesco.org/en/list/18/" },
          { name: "Simien National Park", category: "自然遺産", year: 1978, url: "https://whc.unesco.org/en/list/9/" },
          { name: "Aksum", category: "文化遺産", year: 1980, url: "https://whc.unesco.org/en/list/15/" },
        ],
      },
    },
  },

  er: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "言語表記は、断定的な「公用語」規定ではなく「主要言語」という表現に統一し、法定の公用語リストであるかのような誤解を避けている。",
        subfields: {
          population: { sourceName: "添付資料(v3)継承", statYear: 2025, status: "confirmed_partial" },
          area: { sourceName: "添付資料(v3)", rawValueKm2: 117600, comparisonBasisKm2: 377973.68, status: "confirmed_partial" },
          officialLanguages: { sourceName: "添付資料(v3、主要言語としての表記)", status: "confirmed_partial", note: "マージ前レビューで、「主要言語」という限定が3言語全体にかかることが明確になるよう、1つの文字列にまとめて表記した(断定的な『公用語』という表記は使用していない)。" },
          currencies: { sourceName: "SIX ISO 4217(前回確認記録を継承)", note: "原本未照合(最終総点検に引き継ぐ)。", status: "confirmed_partial" },
        },
      },
      flagMeaning: { sourceName: "添付資料(v3、エリトリア情報省系資料継承)", status: "confirmed_partial", note: "緑・青・赤の意味、金色のオリーブの輪の30枚の葉(独立までの約30年間の武力闘争を象徴)の説明はv3の出典を継承。葉の枚数自体は手描きの単一パスとして描画されているSVGでは機械的に再検証できなかった。" },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "1993年の独立", sourceName: "添付資料(v3)継承" },
          { text: "紅海に浮かぶダハラク諸島(100以上の島々)", sourceName: "一般的な地理解説", status: "confirmed_partial", note: "島の数は資料により大きく異なる(Wikipedia約126、BirdLife約220等)が、『100以上』はいずれの説とも矛盾しない表現として採用。" },
        ],
      },
      foodCulture: { sourceName: "添付資料(v3)継承", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 世界遺産センター・暫定リスト(個別ページ、今回確認)",
        status: "confirmed",
        note: "エリトリアの登録は現時点でアスマラの1件のみ。暫定リストのQohaito Cultural Landscape(2011年提出)は暫定リスト登録のみで正式登録には至っていないため、登録件数には含めていない。",
        items: [
          { name: "Asmara: A Modernist African City", category: "文化遺産", year: 2017, url: "https://whc.unesco.org/en/list/1550/" },
        ],
      },
    },
  },

  // ---------------- 第4弾: 10か国(表示順32〜41) ----------------
  // ユーザー提供のv3再点検版(world_encyclopedia_batch04_v3_package.zip)を
  // 既存スキーマへ変換して実装した。v3自身が「取得できなかった原典」を
  // 明記しているため(品質点検報告書参照)、その区別をそのままconfirmed/
  // confirmed_partialへ反映している。世界遺産の個別ページ本文の全件
  // 直接取得・SIX ISO 4217原本の取得は、v3制作段階でも今回の実装時点
  // でも完了していないため、いずれもconfirmed_partialのまま。
  sv: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(エルサルバドル基礎データ、本文を再照合)",
        url: "https://www.mofa.go.jp/mofaj/area/elsalvador/data.html",
        status: "confirmed_partial",
        note: "通貨について、米ドルが主要流通通貨であることは確認済みだが、IMF 2025年報告はビットコイン法改正による受入任意化を示しており、現行法上の地位(SVCを含む)は法令原本未照合のため断定していない。 総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
        subfields: {
          currencies: { sourceName: "オーストリア政府EDM(ISO 4217準拠表)の該当行。SIX List One原本は未取得", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "在レバノン名誉領事館、大統領府公式検索抜粋",
        url: "https://www.elsalvadorconsulate-lb.org/content/flag",
        status: "confirmed_partial",
        note: "青白の意味・1912年採用・政府用と民間用の区別は名誉領事館本文で確認。大統領府の国章説明(五つの火山、正三角形、フリジア帽、文字)は公式検索抜粋による確認で、直接取得はできていない。実SVG(sv.svg)との意匠照合は目視で実施済み(詳細は実装報告書参照)。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "国土は九州のおよそ半分の広さ", sourceName: "外務省(エルサルバドル基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/elsalvador/data.html", status: "confirmed" },
          { text: "毎年11月の国民的な料理ププサを祝う日", sourceName: "エルサルバドル政府観光サイト", url: "https://elsalvador.travel/esp/dia-nacional-de-la-pupusa-destinos-para-disfrutar-de-un-sabor-de-cultura-y-tradicion/", status: "confirmed_partial" },
        ],
      },
      foodCulture: { sourceName: "エルサルバドル政府観光サイト本文", url: "https://elsalvador.travel/about-el-salvador/en/", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録(個別ページの直接取得は失敗)",
        url: "https://whc.unesco.org/en/statesparties/sv",
        status: "confirmed_partial",
        note: "登録総数1件(ホヤ・デ・セレン考古遺跡のみ)。国別一覧・決定記録・検索抜粋では確認できたが、UNESCO個別ページ本文の直接取得は今回も失敗しており、全文照合は完了していない。",
        items: [
          { name: "Joya de Cerén Archaeological Site", category: "文化遺産", year: 1993, url: "https://whc.unesco.org/en/list/675/" },
        ],
      },
    },
  },

  au: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(オーストラリア基礎データ)、豪州統計局・外務貿易省",
        url: "https://www.mofa.go.jp/mofaj/area/australia/data.html",
        status: "confirmed",
        note: "英語は国として法定公用語と定められているわけではないため、「主要言語」と表記し断定していない。",
      },
      flagMeaning: {
        sourceName: "オーストラリア首相内閣省公式サイト",
        url: "https://www.pmc.gov.au/resources/australian-symbols-booklet/national-symbols/australian-national-flag",
        status: "confirmed",
        note: "ユニオンジャック・連邦星(1908年の7頂点化を含む)・南十字星の構成は首相内閣省本文で確認。色ごとの個別の象徴(「青は○○」等)は公式資料に記載がないため付与していない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "第4弾品質改善で3件目を差し替えた。旧3件目(グレート・バリア・リーフの規模)は世界遺産欄の掲載内容と重複していたため、単孔類(卵を産む哺乳類)の事実に置き換えた。",
        items: [
          { text: "1901年の連邦結成(6植民地)", sourceName: "外務省(オーストラリア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/australia/data.html", status: "confirmed" },
          { text: "1901年の国旗デザイン公募(32,823件、14歳の少年を含む5人が選出)", sourceName: "オーストラリア首相内閣省公式サイト", url: "https://www.pmc.gov.au/resources/australian-symbols-booklet/national-symbols/australian-national-flag", status: "confirmed" },
          { text: "カモノハシ・ハリモグラなど卵を産む哺乳類(単孔類)が生息すること", sourceName: "オーストラリア博物館公式サイト", url: "https://australian.museum/learn/animals/mammals/", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "オーストラリア政府観光サイト", url: "https://www.australia.com/en-us/things-to-do/food-and-drinks/typical-aussie-foods-to-try.html", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録(個別ページの直接取得は失敗)",
        url: "https://whc.unesco.org/en/statesparties/au",
        status: "confirmed_partial",
        note: "登録総数21件。本文では原則どおり代表3件のみを掲載。ウルル="+"カタ・ジュタは1987年に自然遺産として登録され、1994年に文化的価値も追加で認められたという経緯(登録年と価値追加年の区別)を明記している。",
        items: [
          { name: "Great Barrier Reef", category: "自然遺産", year: 1981, url: "https://whc.unesco.org/en/list/154/" },
          { name: "Uluru-Kata Tjuta National Park", category: "複合遺産", year: 1987, url: "https://whc.unesco.org/en/list/447/", note: "1987年に自然遺産として登録され、1994年に文化的価値(複合遺産)が追加された。" },
          { name: "Sydney Opera House", category: "文化遺産", year: 2007, url: "https://whc.unesco.org/en/list/166/" },
        ],
      },
    },
  },

  at: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(オーストリア基礎データ)、オーストリア統計局(確定値)",
        url: "https://www.mofa.go.jp/mofaj/area/austria/data.html",
        status: "confirmed_partial",
        note: "人口は2026年1月1日時点のオーストリア統計局確定値(外務省掲載)。 総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
        subfields: {
          currencies: { sourceName: "オーストリア政府EDM(ISO 4217準拠表)の該当行。SIX List One原本は未取得", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "EU理事会公式資料(検索抜粋)、オーストリア憲法第8a条(検索抜粋)",
        url: "https://www.consilium.europa.eu/media/45459/qc0420093enn_002.pdf#page=64",
        status: "confirmed_partial",
        note: "赤白赤が共和国の色として法律で定められていることは憲法第8a条の検索抜粋で確認。レオポルト5世の伝説はEU理事会資料の検索抜粋による確認で、史実として確定した由来ではない旨を明記している。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "首都ウィーンへのIAEA等の国際機関所在", sourceName: "外務省(オーストリア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/austria/data.html", status: "confirmed" },
          { text: "ザルツブルク歴史地区とモーツァルトの関わり", sourceName: "UNESCO世界遺産リスト該当ページ", url: "https://whc.unesco.org/en/list/784/", status: "confirmed_partial" },
        ],
      },
      foodCulture: { sourceName: "オーストリア政府観光サイト", url: "https://www.austria.info/en-us/inspiration/culinary-vienna/", status: "confirmed_partial", note: "総合品質点検第8弾：長文の分割・括弧整理。料理名、材料、調理法、文化的背景は維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録(個別ページの直接取得は失敗)",
        url: "https://whc.unesco.org/en/statesparties/at",
        status: "confirmed_partial",
        note: "登録総数12件。本文では原則どおり代表3件のみを掲載。",
        items: [
          { name: "Palace and Gardens of Schönbrunn", category: "文化遺産", year: 1996, url: "https://whc.unesco.org/en/list/786/" },
          { name: "Historic Centre of the City of Salzburg", category: "文化遺産", year: 1996, url: "https://whc.unesco.org/en/list/784/" },
          { name: "Hallstatt-Dachstein / Salzkammergut Cultural Landscape", category: "文化遺産", year: 1997, url: "https://whc.unesco.org/en/list/806/" },
        ],
      },
    },
  },

  om: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(オマーン基礎データ)、オマーン国立情報統計センター",
        url: "https://www.mofa.go.jp/mofaj/area/oman/data.html",
        status: "confirmed_partial",
        subfields: {
          currencies: { sourceName: "オーストリア政府EDM(ISO 4217準拠表)の該当行。SIX List One原本は未取得", status: "confirmed_partial" },
        },
        note: "総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
      },
      flagMeaning: {
        sourceName: "外務省本文、オマーン外務省・情報省",
        url: "https://www.fm.gov.om/en/about-oman/state/flag-emblem-and-national-anthem/",
        status: "confirmed",
        note: "三色(白・赤・緑)と国章(ハンジャル短剣・帯・交差する剣)の意味は外務省本文で確認。2026年改正の旗仕様は法令英訳の検索抜粋で確認したが、官報原文との照合は未完了。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "乳香の交易と現在も続く採取", sourceName: "UNESCO世界遺産リスト該当ページ", url: "https://whc.unesco.org/en/list/1010/", status: "confirmed_partial" },
          { text: "アフラジ灌漑における日時計を用いた時間単位の水利権配分(athar/rubu'a/baddah等)", sourceName: "UNESCO世界遺産登録申請書・UNESCO世界遺産リスト該当ページ", url: "https://whc.unesco.org/en/list/1207/", status: "confirmed_partial", note: "世界遺産欄の説明(水を集めて配る仕組み)とは別の観点(日時計による時間単位の配分方法)を追加し、重複を解消した(第4弾品質改善)。" },
        ],
      },
      foodCulture: { sourceName: "オマーン政府観光サイト", url: "https://visitoman.om/en/idea/62015096/prepare-oman-s-no-1-underground-traditional-dish-oman", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録(個別ページの直接取得は失敗)",
        url: "https://whc.unesco.org/en/statesparties/om",
        status: "confirmed_partial",
        note: "登録総数5件。本文では原則どおり代表3件のみを掲載。",
        items: [
          { name: "Bahla Fort", category: "文化遺産", year: 1987, url: "https://whc.unesco.org/en/list/433/" },
          { name: "Land of Frankincense", category: "文化遺産", year: 2000, url: "https://whc.unesco.org/en/list/1010/" },
          { name: "Aflaj Irrigation Systems of Oman", category: "文化遺産", year: 2006, url: "https://whc.unesco.org/en/list/1207/" },
        ],
      },
    },
  },

  nl: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(オランダ基礎データ)、オランダ中央統計局",
        url: "https://www.mofa.go.jp/mofaj/area/netherlands/data.html",
        status: "confirmed_partial",
        subfields: {
          currencies: { sourceName: "オーストリア政府EDM(ISO 4217準拠表)の該当行。SIX List One原本は未取得", status: "confirmed_partial" },
        },
        note: "総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
      },
      flagMeaning: {
        sourceName: "オランダ王室公式サイト",
        url: "https://www.royal-house.nl/topics/monarchy/flags/flag-of-the-netherlands",
        status: "confirmed",
        note: "1937年の王令による色の制定、16〜17世紀のオレンジ・白・青からの変遷、白と青がオラニエ公家の服飾の色に由来する点、オランジェ旗の習慣は王室公式サイト本文で確認。赤・白・青それぞれに独自の理念は割り当てていない(王室サイト自体が特定の意味を付与していない)。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "第4弾品質改善で1件目を差し替えた。旧1件目(アムステルダムが首都だが政府機関はハーグにある)は既存のcapitalNote表示・基本情報と内容が重複していたため、国土の低地性という別の事実に置き換えた。",
        items: [
          { text: "国土の約26%が海面より低い位置にあること", sourceName: "オランダ環境評価庁(PBL)", url: "https://www.pbl.nl/en/correction-wording-flood-risks-for-the-netherlands-in-ipcc-report", status: "confirmed" },
          { text: "キンデルダイクの風車群(19基、1738〜1740年ごろ建設、現在も稼働可能な状態で保存)", sourceName: "UNESCO世界遺産リスト該当ページ", url: "https://whc.unesco.org/en/list/818/", status: "confirmed_partial" },
        ],
      },
      foodCulture: { sourceName: "アムステルダム観光公式サイト", url: "https://www.iamsterdam.com/en/whats-on/calendar/attractions-and-sights/tours/traditional-dutch-syrup-waffel-making-workshop", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録(個別ページの直接取得は失敗)",
        url: "https://whc.unesco.org/en/statesparties/nl",
        status: "confirmed_partial",
        note: "登録総数13件(オランダ王国全体。カリブ地域の構成国分を含む)。本文では原則どおり代表3件のみを掲載。ワッデン海はドイツ・デンマークとの共同自然遺産で、2009年登録、2014年に登録範囲が拡張された(登録年と拡張年の区別)。",
        items: [
          { name: "Mill Network at Kinderdijk-Elshout", category: "文化遺産", year: 1997, url: "https://whc.unesco.org/en/list/818/" },
          { name: "Seventeenth-Century Canal Ring Area of Amsterdam", category: "文化遺産", year: 2010, url: "https://whc.unesco.org/en/list/1349/" },
          { name: "Wadden Sea", category: "自然遺産", year: 2009, url: "https://whc.unesco.org/en/list/1314/", note: "ドイツ・デンマークとの共同登録。2014年に登録範囲が拡張された。" },
        ],
      },
    },
  },

  gh: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ガーナ基礎データ)、世界銀行",
        url: "https://www.mofa.go.jp/mofaj/area/ghana/data.html",
        status: "confirmed",
      },
      flagMeaning: {
        sourceName: "ガーナ国連代表部公式サイト",
        url: "https://www.ghanamissionun.org/ghana-flag/",
        status: "confirmed",
        note: "赤・黄色・緑・黒い星の意味、黒い星とブラック・スター・ラインの関係、1957年独立時のデザイナー(テオドシア・オコー)は国連代表部本文で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "サッカー代表の愛称「ブラックスターズ」の由来", sourceName: "ガーナ国連代表部公式サイト", url: "https://www.ghanamissionun.org/ghana-flag/", status: "confirmed" },
          { text: "1957年3月6日の独立", sourceName: "外務省(ガーナ基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/ghana/data.html", status: "confirmed" },
          { text: "カカオ豆が主要輸出品であること", sourceName: "外務省(ガーナ基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/ghana/data.html", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "ガーナ歳入庁広報誌・政府観光サイト(検索抜粋)", url: "https://visitghana.com/the-people-of-kwahu/", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録(個別ページの直接取得は失敗)",
        url: "https://whc.unesco.org/en/statesparties/gh",
        status: "confirmed_partial",
        note: "登録総数2件(いずれも実数どおり掲載)。",
        items: [
          { name: "Forts and Castles, Volta, Greater Accra, Central and Western Regions", category: "文化遺産", year: 1979, url: "https://whc.unesco.org/en/list/34/" },
          { name: "Asante Traditional Buildings", category: "文化遺産", year: 1980, url: "https://whc.unesco.org/en/list/35/" },
        ],
      },
    },
  },

  cv: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(カーボベルデ基礎データ)、世界銀行",
        url: "https://www.mofa.go.jp/mofaj/area/capeverde/data.html",
        status: "confirmed",
      },
      flagMeaning: {
        sourceName: "カーボベルデ政府ポータル(検索抜粋)",
        url: "https://www.governo.cv/o-arquipelago/simbolos/bandeira/",
        status: "confirmed_partial",
        note: "青・白・赤・黄色の星・白赤白の帯の色義は政府ポータルの検索抜粋で確認。象徴ページ本文そのものの直接取得はできていない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "10の大きな島のうち9島に人が暮らすこと", sourceName: "外務省(カーボベルデ関連ページ)", url: "https://www.mofa.go.jp/mofaj/toko/medi/africa/capeverde.html", status: "confirmed" },
          { text: "フォゴ島の活火山", sourceName: "外務省(外交青書)", url: "https://www.mofa.go.jp/mofaj/gaiko/bluebook/2026/html/chapter2_08_06.html", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "カーボベルデ政府観光サイト、教育省教科書(検索抜粋)", url: "https://www.visit-caboverde.com/en/about-cabo-verde/gastronomy-in-cabo-verde", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録(個別ページの直接取得は失敗)",
        url: "https://whc.unesco.org/en/statesparties/cv",
        status: "confirmed_partial",
        note: "登録総数1件(実数どおり掲載)。",
        items: [
          { name: "Cidade Velha, Historic Centre of Ribeira Grande", category: "文化遺産", year: 2009, url: "https://whc.unesco.org/en/list/1310/" },
        ],
      },
    },
  },

  gy: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ガイアナ基礎データ)、世界銀行",
        url: "https://www.mofa.go.jp/mofaj/area/guyana/data.html",
        status: "confirmed",
      },
      flagMeaning: {
        sourceName: "ガイアナ土地測量委員会公式サイト",
        url: "https://factpage.glsc.gov.gy/basics/golden-arrowhead/",
        status: "confirmed",
        note: "緑・白・黄色・黒・赤の全色の意味は土地測量委員会本文(通称「ゴールデン・アローヘッド」の公式解説)で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "第4弾品質改善で2件目を差し替えた。旧2件目(国旗の通称「ゴールデン・アローヘッド」)はflagMeaning欄と関連性が高く重複感があったため、国名の語源という別の事実に置き換えた。1件目は南米で唯一の英語公用語国である旨をより明確な表現に修正した。",
        items: [
          { text: "南アメリカの独立国で唯一、英語を公用語とする国であること", sourceName: "外務省(ガイアナ基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/guyana/data.html", status: "confirmed" },
          { text: "国名「ガイアナ」は先住民族の言葉で「多くの水の土地」を意味するとされること", sourceName: "駐英ガイアナ高等弁務官事務所公式サイト", url: "https://londonhc.mission.gov.gy/about-guyana", status: "confirmed" },
          { text: "カイエトゥール滝(高さ約226m)", sourceName: "ガイアナ保護区域委員会公式サイト", url: "https://www.pac.gov.gy/kaieteur-national-park/", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "ガイアナ政府観光サイト、先住民問題省", url: "https://travelguyana.gy/story/cuisine/", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別ページ本文",
        url: "https://whc.unesco.org/en/statesparties/gy",
        status: "confirmed",
        note: "ガイアナの登録は現時点で0件であることをUNESCO国別ページ本文で確認済み。暫定リスト(5件)は正式登録ではないため、登録件数には含めていない。図鑑データが未実装の国(登録状況不明)とは明確に区別し、「none_confirmed」(0件確認済み)として掲載している。",
        items: [],
      },
    },
  },

  kz: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(カザフスタン基礎データ)、国連人口基金",
        url: "https://www.mofa.go.jp/mofaj/area/kazakhstan/data.html",
        status: "confirmed",
      },
      flagMeaning: {
        sourceName: "カザフスタン大統領府公式サイト",
        url: "https://www.akorda.kz/public/en/state_symbols/kazakhstan_flag",
        status: "confirmed",
        note: "水色・太陽・ワシ・伝統文様の意味、1992年の採用年は大統領府本文で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "第4弾品質改善で1件目を差し替えた。旧1件目(首都名の変遷)は既存のcapitalNote表示と内容が重複していたため、バイコヌール宇宙基地の歴史的事実に置き換えた。",
        items: [
          { text: "バイコヌール宇宙基地からのスプートニク1号打ち上げ・ガガーリンの人類初宇宙飛行", sourceName: "欧州宇宙機関(ESA)公式サイト", url: "https://www.esa.int/pt/articles/about-us/directorates/science/baikonur-cosmodrome", status: "confirmed" },
          { text: "アスタナの都市計画に黒川紀章が関わったこと", sourceName: "外務省(カザフスタン基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/kazakhstan/data.html", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "カザフスタン政府公式サイト", url: "https://www.gov.kz/article/64578?lang=en", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録(個別ページの直接取得は失敗)",
        url: "https://whc.unesco.org/en/statesparties/kz",
        status: "confirmed_partial",
        note: "登録総数7件(2026年のマンギスタウの岩窟モスク等を含む)。本文では原則どおり代表3件のみを掲載。「タンバリ」はUNESCO現行表記Tanbalyに基づく。",
        items: [
          { name: "Mausoleum of Khoja Ahmed Yasawi", category: "文化遺産", year: 2003, url: "https://whc.unesco.org/en/list/1103/" },
          { name: "Petroglyphs within the Archaeological Landscape of Tanbaly", category: "文化遺産", year: 2004, url: "https://whc.unesco.org/en/list/1145/" },
          { name: "Saryarka - Steppe and Lakes of Northern Kazakhstan", category: "自然遺産", year: 2008, url: "https://whc.unesco.org/en/list/1102/" },
        ],
      },
    },
  },

  qa: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(v3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(カタール基礎データ)、カタール国家計画評議会",
        url: "https://www.mofa.go.jp/mofaj/area/qatar/data.html",
        status: "confirmed",
        note: "人口には外国人居住者を含む(カタール国家計画評議会の定義による)。",
      },
      flagMeaning: {
        sourceName: "カタール内務省公式サイト、外務省",
        url: "https://portal.moi.gov.qa/wps/portal/MOIInternet/aboutqatar/qatarataglimpse",
        status: "confirmed",
        note: "白・えんじ色(アル・アダム)の意味、9つのギザギザの由来(1916年の対英条約で9番目の湾岸条約国)は内務省本文で確認し、歴史的経緯の説明は内務省の見解として帰属させている。色見本は既存qa.svgの実際の塗り色(#8d1b3d)を実測して登録し、Pantone指定の公式色値とは区別している。第4弾品質改善で、ギザギザの形状description(9つの二等辺三角形)とその由来を説明する2項目を、情報を失わずに1文へ統合した(項目数4→3)。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "第4弾品質改善で2件目を差し替えた。旧2件目(アル・ズバラの歴史)は世界遺産欄の掲載内容と重複していたため、UNESCO無形文化遺産「マジュリス」の事実に置き換えた(世界遺産と無形文化遺産は別区分として明確に区別している)。",
        items: [
          { text: "カタール国立博物館の建築モチーフ(砂漠のバラ)", sourceName: "カタール政府観光サイト", url: "https://visitqatar.com/intl-en/plan-your-trip/fast-facts", status: "confirmed_partial" },
          { text: "伝統文化「マジュリス」のUNESCO無形文化遺産登録(2015年、他の湾岸諸国と共同)", sourceName: "UNESCO無形文化遺産該当ページ", url: "https://ich.unesco.org/en/RL/majlis-a-cultural-and-social-space-01076", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "カタール政府観光サイト", url: "https://visitqatar.com/intl-en/about-qatar/cuisine", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録(個別ページの直接取得は失敗)",
        url: "https://whc.unesco.org/en/statesparties/qa",
        status: "confirmed_partial",
        note: "登録総数1件(実数どおり掲載)。",
        items: [
          { name: "Al Zubarah Archaeological Site", category: "文化遺産", year: 2013, url: "https://whc.unesco.org/en/list/1402/" },
        ],
      },
    },
  },
  ca: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(第5弾引き継ぎ原稿)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(カナダ基礎データ)、カナダ統計局",
        url: "https://www.mofa.go.jp/mofaj/area/canada/data.html",
        status: "confirmed_partial",
        note: "人口はカナダ統計局の2026年7月1日時点推計(2026年9月公表)。推計時点と公表時点が異なる点に注意。 総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
        subfields: {
          currencies: { sourceName: "デンマーク統計局ISO 4217一覧。SIX List One原本は未取得", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "カナダ政府(カナダ遺産省)公式サイト",
        url: "https://www.canada.ca/en/canadian-heritage/services/flag-canada-history.html",
        status: "confirmed_partial",
        note: "1965年2月15日の採用、国旗の日、赤白の伝統色、カエデの葉の11突起がデザイン上のものであり州・準州の数ではない点、遠くからでも風になびいても識別しやすい単純化されたデザインである点は、カナダ政府公式サイト(国旗ページ・ハーゲン紋章登録・活動キットの検索抜粋)で確認。赤と白・カエデの葉は、州・準州の数との関連付けを避けるため個別の色見本を使わず文章表示とした。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "品質改善で1件目を差し替えた。旧1件目(国土面積が世界第2位)は国の紹介欄の「世界有数の広い国」と重複していたため、海岸線の長さという別の事実に置き換えた。",
        items: [
          { text: "カナダの海岸線が約24万kmで世界最長とされること", sourceName: "カナダ統計局", url: "https://www150.statcan.gc.ca/n1/pub/11-402-x/2012000/chap/geo/geo01-eng.htm", status: "confirmed" },
          { text: "国旗中央の白い正方形の比率", sourceName: "カナダ政府公式サイト", url: "https://www.canada.ca/en/canadian-heritage/campaigns/national-flag-canada-day/teachers-corner/activity-kit-13/quiz-13.html", status: "confirmed_partial" },
          { text: "2月15日の国旗の日", sourceName: "カナダ政府公式サイト", url: "https://www.canada.ca/en/canadian-heritage/campaigns/national-flag-canada-day/about.html", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "カナダ政府観光サイト(Destination Canada)", url: "https://travel.destinationcanada.com/en-ca/things-to-do/authentic-quebec-foods-you-need-to-try", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別ページ・カナダ政府(Parks Canada)公式サイト",
        url: "https://whc.unesco.org/en/statesparties/ca",
        status: "confirmed_partial",
        note: "登録総数22件(2025〜2026年の検索結果でも一貫して22件と確認)。本文では原則どおり代表3件のみを掲載。",
        items: [
          { name: "Canadian Rocky Mountain Parks", category: "自然遺産", year: 1984, url: "https://whc.unesco.org/en/list/304/" },
          { name: "Historic District of Old Québec", category: "文化遺産", year: 1985, url: "https://whc.unesco.org/en/list/300/" },
          { name: "Dinosaur Provincial Park", category: "自然遺産", year: 1979, url: "https://whc.unesco.org/en/list/71/" },
        ],
      },
    },
  },

  ga: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(第5弾引き継ぎ原稿)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ガボン基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/gabon/data.html",
        status: "confirmed_partial",
        subfields: {
          currencies: { sourceName: "デンマーク統計局ISO 4217一覧。SIX List One原本は未取得", status: "confirmed_partial" },
        },
        note: "総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
      },
      flagMeaning: {
        sourceName: "The World Factbook(検索抜粋)",
        url: "https://www.thefactbook.org/gabon/2023",
        status: "confirmed_partial",
        note: "緑(森林・天然資源)・黄(赤道・太陽)・青(大西洋)の色の意味と1960年の独立採用は検索抜粋で確認。政府一次資料(大統領府サイト)の本文直接取得はできていない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "品質改善で1件目を差し替えた。旧1件目(赤道が国土を横切ること)は国の紹介欄・国旗の意味(黄=赤道)と重複していたため、オクロの天然原子炉という別の事実に置き換えた。",
        items: [
          { text: "オクロ鉱山で1972年に発見された、約20億年前の天然核分裂反応の痕跡", sourceName: "IAEA(国際原子力機関)公式資料", url: "https://www.iaea.org/sites/default/files/17304780204.pdf", status: "confirmed" },
          { text: "コンゴ盆地の熱帯林を有すること", sourceName: "外務省(ガボン基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/gabon/data.html", status: "confirmed" },
          { text: "首都リーブルビルの名称の由来", sourceName: "ガボン大統領府公式サイト(検索抜粋)", url: "https://presidence.ga/la-culture-du-gabon/", status: "confirmed_partial" },
        ],
      },
      foodCulture: { sourceName: "ガボン大統領府公式サイト(検索抜粋)", url: "https://presidence.ga/la-culture-du-gabon/", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録（一部個別ページは未確認）",
        url: "https://whc.unesco.org/en/statesparties/ga",
        status: "confirmed_partial",
        note: "登録総数2件(実数どおり掲載)。 2026-12-22、イヴィンド国立公園（自然遺産・2021年）の個別ページ本文・登録年を確認。元の誤リンクを訂正。他資産の確認水準は従来どおり。",
        items: [
          { name: "Ivindo National Park", category: "自然遺産", year: 2021, url: "https://whc.unesco.org/en/list/1653/" },
          { name: "Ecosystem and Relict Cultural Landscape of Lopé-Okanda", category: "複合遺産", year: 2007, url: "https://whc.unesco.org/en/list/1147/" },
        ],
      },
    },
  },

  cm: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed", note: "品質改善でスマートフォン(390px)幅での不自然な1文字改行(「風景」の「景」のみ改行)を解消するため文言を調整。" },
      introduction: { sourceName: "添付資料(第5弾引き継ぎ原稿)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(カメルーン基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/cameroon/data.html",
        status: "confirmed_partial",
        subfields: {
          currencies: { sourceName: "デンマーク統計局ISO 4217一覧。SIX List One原本は未取得", status: "confirmed_partial" },
        },
        note: "総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
      },
      flagMeaning: {
        sourceName: "The World Factbook(検索抜粋)",
        url: "https://www.thefactbook.org/cameroon/flag?edition=2020",
        status: "confirmed_partial",
        note: "緑・赤・黄の意味、中央の黄色の星が「統一の星」であることは検索抜粋で確認。星の説明は色見本と重複しないよう、文章のみの項目として掲載している。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "品質改善で3件目を差し替えた。旧3件目(多様な自然環境)は国の紹介欄とほぼ同一の文章だったため、1990年ワールドカップの実績という別の事実に置き換えた。",
        items: [
          { text: "フランス語・英語が公用語であること", sourceName: "外務省(カメルーン基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/cameroon/data.html", status: "confirmed" },
          { text: "カメルーン山の存在", sourceName: "The World Factbook(検索抜粋)", url: "https://www.thefactbook.org/cameroon", status: "confirmed_partial" },
          { text: "サッカー代表「不屈のライオン」が1990年ワールドカップでアフリカ勢初のベスト8入りを果たしたこと", sourceName: "FIFA公式サイト", url: "https://www.plus.fifa.com/en/showcase/77f30080-2fea-4da3-b655-66b019a3186f", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "カメルーン政府観光サイト(検索抜粋)", url: "https://visitcameroon.com/dining/", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO決定記録(47回世界遺産委員会、2025年7月)・UNESCO国別一覧",
        url: "https://whc.unesco.org/en/list/1745",
        status: "confirmed_partial",
        note: "登録総数3件(2025年7月の第47回世界遺産委員会で追加されたマンダラ山脈のディ・ギッド・ビィの文化的景観を含む)。この2025年追加は、本セッションでWeb検索により複数の一次・準一次情報源(UNESCO決定ページ、カメルーン・トリビューン紙等)で確認し、分類はUNESCO決定の基準(iii)による文化遺産(「複合遺産」とする一部報道とは異なる)を採用した。",
        items: [
          { name: "Dja Faunal Reserve", category: "自然遺産", year: 1987, url: "https://whc.unesco.org/en/list/407/" },
          { name: "Sangha Trinational", category: "自然遺産", year: 2012, url: "https://whc.unesco.org/en/list/1380/" },
          { name: "Diy-Gid-Biy Cultural Landscape of the Mandara Mountains", category: "文化遺産", year: 2025, url: "https://whc.unesco.org/en/list/1745/", note: "2025年7月、第47回世界遺産委員会で登録。UNESCO決定は基準(iii)による文化的景観(cultural landscape)として記載。" },
        ],
      },
    },
  },

  kr: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(第5弾引き継ぎ原稿)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(韓国基礎データ)、韓国データ統計省・2025年人口住宅総調査(政府広報Korea.net、2026年7月公表)",
        url: "https://www.mofa.go.jp/mofaj/area/korea/data.html",
        status: "confirmed_partial",
        subfields: {
          currencies: { sourceName: "デンマーク統計局ISO 4217一覧。SIX List One原本は未取得", status: "confirmed_partial" },
        },
        note: "総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
      },
      flagMeaning: {
        sourceName: "大韓民国行政安全部公式サイト",
        url: "https://www.mois.go.kr/eng/sub/a03/nationalSymbol/screen.do",
        status: "confirmed_partial",
        note: "白(平和)・太極(陰陽の調和)・四隅の卦(乾坤坎離)・採用年(1883年/1949年)は行政安全部公式サイトの検索抜粋で確認。四隅の卦は単独の「色」ではないため、文章のみの項目として掲載している。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "ハングルが15世紀、世宗の時代に作られたこと", sourceName: "韓国観光公社公式サイト(検索抜粋)", url: "https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=229195", status: "confirmed_partial" },
          { text: "キムジャンの2013年UNESCO無形文化遺産登録", sourceName: "UNESCO無形文化遺産決定ページ", url: "https://ich.unesco.org/en/decisions/8.COM/8.23", status: "confirmed" },
          { text: "オンドルの伝統的な暖房方式", sourceName: "韓国観光公社公式サイト(検索抜粋)", url: "https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=229195", status: "confirmed_partial" },
        ],
      },
      foodCulture: { sourceName: "韓国観光公社公式サイト", url: "https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=229195", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録（一部個別ページは未確認）",
        url: "https://whc.unesco.org/en/statesparties/kr",
        status: "confirmed_partial",
        note: "登録総数17件。本文では原則どおり代表3件のみを掲載。キムジャン(無形文化遺産)は世界遺産の登録総数には含めていない。 2026-12-22、済州火山島と溶岩洞窟群（自然遺産・2007年）の個別ページ本文・登録年を確認。元の誤リンクを訂正。他資産の確認水準は従来どおり。",
        items: [
          { name: "Changdeokgung Palace Complex", category: "文化遺産", year: 1997, url: "https://whc.unesco.org/en/list/816/" },
          { name: "Seokguram Grotto and Bulguksa Temple", category: "文化遺産", year: 1995, url: "https://whc.unesco.org/en/list/736/" },
          { name: "Jeju Volcanic Island and Lava Tubes", category: "自然遺産", year: 2007, url: "https://whc.unesco.org/en/list/1264/" },
        ],
      },
    },
  },

  gm: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(第5弾引き継ぎ原稿)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ガンビア基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/gambia/data.html",
        status: "confirmed_partial",
        subfields: {
          currencies: { sourceName: "デンマーク統計局ISO 4217一覧。SIX List One原本は未取得", status: "confirmed_partial" },
        },
        note: "総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
      },
      flagMeaning: {
        sourceName: "Flag Institute(検索抜粋)",
        url: "https://www.flaginstitute.org/wp/flag-facts/flag-week-gambia/",
        status: "confirmed_partial",
        note: "赤(太陽・サバンナ)・青(ガンビア川)・緑(森林・農業)・白い細線(平和と統一)・1965年独立時採用の経緯は検索抜粋で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "品質改善で1件目を差し替えた。旧1件目(セネガルに囲まれガンビア川沿いに国土が延びること)は国の紹介欄とほぼ同一の文章だったため、ユーザー指定のとおりアフリカ大陸本土最小国という事実に置き換えた。",
        items: [
          { text: "島国を除くアフリカ大陸本土の国の中で最も面積が小さい国とされること", sourceName: "ガンビア貿易・産業・地域統合・雇用省公式サイト", url: "https://motie.gov.gm/guide-to-business-policy/", status: "confirmed" },
          { text: "2月18日の独立記念日", sourceName: "外務省(ガンビア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/gambia/data.html", status: "confirmed" },
          { text: "落花生が食文化と関わりの深い作物であること", sourceName: "ガンビア政府観光サイト(検索抜粋)", url: "https://visitgambia.com/gambia/travel-guides/food-drink/gambian-food-guide-what-to-eat-and-where-to-try-it", status: "confirmed_partial" },
        ],
      },
      foodCulture: { sourceName: "ガンビア政府観光サイト(検索抜粋)", url: "https://visitgambia.com/gambia/travel-guides/food-drink/gambian-food-guide-what-to-eat-and-where-to-try-it", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録(個別ページの直接取得は失敗)",
        url: "https://whc.unesco.org/en/statesparties/gm",
        status: "confirmed_partial",
        note: "登録総数2件(実数どおり掲載)。",
        items: [
          { name: "Kunta Kinteh Island and Related Sites", category: "文化遺産", year: 2003, url: "https://whc.unesco.org/en/list/761/" },
          { name: "Stone Circles of Senegambia", category: "文化遺産", year: 2006, url: "https://whc.unesco.org/en/list/1226/" },
        ],
      },
    },
  },

  kh: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(第5弾引き継ぎ原稿)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(カンボジア基礎データ)、国連人口基金",
        url: "https://www.mofa.go.jp/mofaj/area/cambodia/data.html",
        status: "confirmed_partial",
        subfields: {
          currencies: { sourceName: "デンマーク統計局ISO 4217一覧。SIX List One原本は未取得", status: "confirmed_partial" },
        },
        note: "総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
      },
      flagMeaning: {
        sourceName: "カンボジア王国大使館公式サイト(検索抜粋)",
        url: "https://www.embassyofcambodia.org.nz/king/",
        status: "confirmed_partial",
        note: "青(王室)・赤(国家)・白(宗教・アンコール・ワット)・1993年王制復活時の再採用は検索抜粋で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "アンコール・ワットが世界遺産アンコールの構成要素であること", sourceName: "外務省(カンボジア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/cambodia/data.html", status: "confirmed" },
          { text: "トンレサップ湖が雨季に拡大し漁業を支えること", sourceName: "外務省(カンボジア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/cambodia/data.html", status: "confirmed" },
          { text: "クメール文字が独自の文字体系であること", sourceName: "外務省(カンボジア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/cambodia/data.html", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "カンボジア政府観光サイト(検索抜粋)", url: "https://www.angkortourism.org/khmer-dishes-to-try/", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO決定記録(2023年Koh Ker登録を含む)・UNESCO国別一覧",
        url: "https://whc.unesco.org/en/list/1667/",
        status: "confirmed_partial",
        note: "登録総数5件。本文では原則どおり代表3件(アンコール/プレア・ヴィヒア/コー・ケー)のみを掲載。コー・ケーの2023年9月(第45回世界遺産委員会)登録は、本セッションでWeb検索によりUNESCO決定ページ(45 COM 8B.8)で確認した。5件目として2025年7月に追加された「カンボジアの記憶の地(クメール・ルージュ関連の負の遺産)」は、主題のデリケートさを踏まえ代表3件には選ばず、管理用メタにのみ記録する。",
        items: [
          { name: "Angkor", category: "文化遺産", year: 1992, url: "https://whc.unesco.org/en/list/668/" },
          { name: "Temple of Preah Vihear", category: "文化遺産", year: 2008, url: "https://whc.unesco.org/en/list/1224/" },
          { name: "Koh Ker: Archaeological Site of Ancient Lingapura or Chok Gargyar", category: "文化遺産", year: 2023, url: "https://whc.unesco.org/en/list/1667/" },
          { name: "Sambor Prei Kuk, Archaeological Site of Ancient Ishanapura", category: "文化遺産", year: 2017, url: "https://whc.unesco.org/en/list/1532/", note: "代表3件には含めていないが登録総数5件に算入。" },
          { name: "Cambodian Memorial Sites: From Centres of Repression to Places of Peace and Reflection", category: "文化遺産", year: 2025, url: "https://whc.unesco.org/en/list/1748/", note: "2025年7月登録。クメール・ルージュ関連の負の遺産で、主題のデリケートさから代表3件には選定していない。登録総数5件には算入。" },
        ],
      },
    },
  },

  kp: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(第5弾引き継ぎ原稿)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(北朝鮮基礎データ)、国連人口部推計",
        url: "https://www.mofa.go.jp/mofaj/area/n_korea/data.html",
        status: "confirmed_partial",
        subfields: {
          currencies: { sourceName: "デンマーク統計局ISO 4217一覧。SIX List One原本は未取得", status: "confirmed_partial" },
        },
        note: "総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
      },
      flagMeaning: {
        sourceName: "The World Factbook(検索抜粋)",
        url: "https://www.thefactbook.org/north-korea/flag?edition=2006",
        status: "confirmed_partial",
        note: "色・図柄の意味はいずれも「〜とされる」「〜と説明される」という留保付きの表現とし、断定を避けている。政治的な価値判断を含む記述は行わず、客観的な事実の説明にとどめた。1948年の採用年は検索抜粋で確認。品質改善で、情報量の少ない末尾の一文(「色や図柄は、国旗の象徴として説明されているものである」)を削除した。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "品質改善で1件目を差し替えた。旧1件目(朝鮮半島北部に位置し...)は国の紹介欄とほぼ同一の文章だったため、ルンギョンド5月1日競技場の規模という別の事実に置き換えた。収容人数は公式発表値(15万人)を採用し、実測に基づく異なる集計(約11.4万人等)もあることを留意点として記録する。",
        items: [
          { text: "ルンギョンド5月1日競技場が公式発表で15万人収容とされる世界有数の規模であること", sourceName: "ギネス世界記録(2014年認定)", url: "https://www.guinnessworldrecords.com/world-records/77483-largest-football-soccer-stadium", status: "confirmed_partial" },
          { text: "開城が高麗王朝の都として栄えたこと", sourceName: "外務省(北朝鮮基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/n_korea/data.html", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "平壌冷麺のUNESCO無形文化遺産登録ページ・観光メディア(検索抜粋)", url: "https://ich.unesco.org/en/RL/pyongyang-raengmyon-custom-01695", status: "confirmed_partial", note: "平壌冷麺の無形文化遺産登録(2022年)と、世界遺産(有形)の登録件数は明確に区別して扱っている。" },
      heritageStatus: {
        sourceName: "UNESCO決定記録(2025年金剛山登録を含む)・UNESCO国別一覧",
        url: "https://whc.unesco.org/en/list/1642/",
        status: "confirmed_partial",
        note: "登録総数3件(高句麗古墳群2004年、開城2013年、金剛山2025年)。金剛山の2025年7月(第47回世界遺産委員会)登録は、本セッションでWeb検索によりUNESCO決定ページ・複数報道で確認した。金剛山は自然と文化の両方の価値を評価された複合(mixed/serial)登録であり、北朝鮮にとって初の自然遺産としての側面を持つ。平壌冷麺の無形文化遺産登録とは明確に区別している。",
        items: [
          { name: "Complex of Koguryo Tombs", category: "文化遺産", year: 2004, url: "https://whc.unesco.org/en/list/1091/" },
          { name: "Historic Monuments and Sites in Kaesong", category: "文化遺産", year: 2013, url: "https://whc.unesco.org/en/list/1278/" },
          { name: "Mt. Kumgang – Diamond Mountain from the Sea", category: "複合遺産", year: 2025, url: "https://whc.unesco.org/en/list/1642/", note: "2025年7月、第47回世界遺産委員会で登録。自然・文化の両方の価値が評価された複合(mixed/serial)の登録。" },
        ],
      },
    },
  },

  mk: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(第5弾引き継ぎ原稿)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(北マケドニア基礎データ)、北マケドニア国家統計局・2025年12月31日推計",
        url: "https://www.mofa.go.jp/mofaj/area/macedonia/data.html",
        status: "confirmed_partial",
        subfields: {
          currencies: { sourceName: "デンマーク統計局ISO 4217一覧。SIX List One原本は未取得", status: "confirmed_partial" },
          officialLanguages: { sourceName: "北マケドニア公用語委員会公式サイト(検索抜粋)", url: "https://apj.gov.mk/posts/nevertheless-the-albanian-language-is-also-official", status: "confirmed_partial" },
        },
        note: "総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial、subfields.officialLanguages=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
      },
      flagMeaning: {
        sourceName: "学術誌(MDPI)掲載論文(検索抜粋)",
        url: "https://www.mdpi.com/2313-5778/5/4/94",
        status: "confirmed_partial",
        note: "赤・黄の色、八本の光線を持つ太陽(自由の太陽)、1995年の旗変更の経緯(旧旗の太陽を巡るギリシャとの対立)、2019年の国名変更とは別の出来事である点は検索抜粋で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "品質改善で2件目を差し替えた。旧2件目(オフリド湖をアルバニアと共有)は国の紹介欄・世界遺産欄と3重に重複していたため、マザー・テレサの出生地という別の事実に置き換えた。 総合品質点検第8弾：紹介のバルカン半島内陸という説明と重複する句を省略。外務省出典の確認範囲は内陸国の事実であり、隣接数の独立確認は本作業の対象外。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
        items: [
          { text: "バルカン半島の内陸に位置する海のない国であること", sourceName: "外務省(北マケドニア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/macedonia/data.html", status: "confirmed" },
          { text: "マザー・テレサが現在の首都スコピエで生まれたこと", sourceName: "バチカンニュース(ローマ教皇庁公式メディア)", url: "https://www.vaticannews.va/en/pope/news/2019-05/pope-francis-north-macedonia-skopje-memorial-house-mother-teresa0.html", status: "confirmed" },
          { text: "2019年の憲法上の国名変更", sourceName: "外務省(北マケドニア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/macedonia/data.html", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "北マケドニア政府観光サイト(検索抜粋)", url: "https://northmacedoniatourism.com/plan/food-guide", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録(個別ページの直接取得は失敗)",
        url: "https://whc.unesco.org/en/statesparties/mk",
        status: "confirmed_partial",
        note: "登録総数2件、いずれも越境共有の登録(オフリド地域はアルバニアと、古代・原生ブナ林は欧州複数国と共有)。本セッションでWeb検索により、北マケドニアの構成資産が2021年に古代・原生ブナ林へ追加されたことを確認した。",
        items: [
          { name: "Natural and Cultural Heritage of the Ohrid region", category: "複合遺産", year: 1979, url: "https://whc.unesco.org/en/list/99/", note: "アルバニアとの越境共有遺産。" },
          { name: "Ancient and Primeval Beech Forests of the Carpathians and Other Regions of Europe", category: "自然遺産", year: 2007, url: "https://whc.unesco.org/en/list/1133/", note: "欧州の複数国が共有する遺産。北マケドニアの構成資産(マヴロヴォ国立公園内)は2021年に追加。" },
        ],
      },
    },
  },

  gn: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(第5弾引き継ぎ原稿)", status: "confirmed_partial", note: "総合品質点検第8弾：ボーキサイトとアルミニウムの関係は豆知識で維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。" },
      basicInfo: {
        sourceName: "外務省(ギニア基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/guinea/data.html",
        status: "confirmed_partial",
        subfields: {
          currencies: { sourceName: "デンマーク統計局ISO 4217一覧。SIX List One原本は未取得", status: "confirmed_partial" },
          officialLanguages: { sourceName: "ギニア財務・予算省掲載・2025年憲法", url: "https://www.mefb.gov.gn/constitution/", status: "confirmed", note: "品質改善で表記を整理。2025年憲法第5条により、国内の諸言語とフランス語がともに公用語で、フランス語は作業言語でもあることを示すため、officialLanguages配列側に「(公用語)」「(公用語・作業言語)」を明記し、補足ノートは出典の年のみに簡潔化した。 旧出典: ギニア財務・予算省公式サイト(2025年憲法) https://www.mefb.gov.gn/constitution/。【2026-12-22 言語点検】ギニア財務・予算省掲載・2025年憲法（第5条）：国語とフランス語が公用語であり、フランス語は作業言語。適用方法は組織法で定める。 出典: https://www.mefb.gov.gn/constitution/。確認水準: 本文確認。" },
        },
        note: "総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
      },
      flagMeaning: {
        sourceName: "The World Factbook(検索抜粋)",
        url: "https://start.csail.mit.edu/mirror/cia.gov/library/publications/the-world-factbook/fields/2081.html?regionCode=%3C",
        status: "confirmed_partial",
        note: "赤(独立の犠牲・労働)・黄(太陽・資源・公正)・緑(植生・団結)の意味、1958年の独立採用、マリの旗との配色の違い(赤と緑が逆)は検索抜粋で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "フータ・ジャロン高原がガンビア川などの源流であること", sourceName: "外務省(ギニア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/guinea/data.html", status: "confirmed" },
          { text: "ボーキサイトが重要な鉱産物であること", sourceName: "外務省(ギニア基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/guinea/data.html", status: "confirmed" },
          { text: "ギニアビサウ・赤道ギニア・パプアニューギニアとは異なる国であること", sourceName: "編集部確認(国名の一般的な混同への注意喚起)", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "学術論文(検索抜粋、PMC/NPH)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7976851/", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO 国別一覧・決定記録(個別ページの直接取得は失敗)",
        url: "https://whc.unesco.org/en/statesparties/gn",
        status: "confirmed_partial",
        note: "登録総数1件(実数どおり掲載)。コートジボワールとの越境共有遺産。",
        items: [
          { name: "Mount Nimba Strict Nature Reserve", category: "自然遺産", year: 1981, url: "https://whc.unesco.org/en/list/155/", note: "コートジボワールとの越境共有遺産。" },
        ],
      },
    },
  },

  gw: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・基本情報に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(第5弾引き継ぎ原稿)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ギニアビサウ基礎データ)、世界銀行(外務省2026年公表資料)",
        url: "https://www.mofa.go.jp/mofaj/area/guinea_b/data.html",
        status: "confirmed_partial",
        subfields: {
          currencies: { sourceName: "デンマーク統計局ISO 4217一覧。SIX List One原本は未取得", status: "confirmed_partial" },
        },
        note: "総合品質点検第9弾：親項目のみ確認水準を個別記録に合わせて部分確認へ変更（subfields.currencies=confirmed_partial）。従来の出典・確認日・個別の確認済み範囲は維持。この変更は掲載情報の誤りの確定や新規の原典確認を意味しない。",
      },
      flagMeaning: {
        sourceName: "The World Factbook(検索抜粋)",
        url: "https://www.thefactbook.org/guinea-bissau",
        status: "confirmed_partial",
        note: "赤(独立闘争の血)・黄(太陽)・緑(希望)・黒い星(アフリカの連帯、ガーナ国旗の影響)、1973年独立宣言・1974年ポルトガル承認の経緯は検索抜粋で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "品質改善で1件目を差し替えた。旧1件目(ビジャゴス諸島の生態系)は国の紹介欄・世界遺産欄と3重に重複していたため、ビサウ・カーニバルという別の文化的事実に置き換えた。",
        items: [
          { text: "首都ビサウで、各地域の仮面が練り歩くカーニバルが毎年開かれること", sourceName: "UN Tourism(国連世界観光機関)公式サイト", url: "https://unwto.org/africa/news/2019-07-10/festivities-carnival-guinea-bissau", status: "confirmed" },
          { text: "カシューナッツが重要な農産物・輸出品であること", sourceName: "世界銀行(検索抜粋)", url: "https://www.worldbank.org/en/country/guineabissau/publication/economic-update-unpacking-tax-performance-in-guinea-bissau", status: "confirmed_partial" },
        ],
      },
      foodCulture: { sourceName: "ギニアビサウ大使館公式サイト(検索抜粋)", url: "https://embaixadagbruss.ru/en/cultura-e-turismo/gastronomia", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO決定記録(2025年ビジャゴス諸島登録)・UNESCO国別一覧",
        url: "https://whc.unesco.org/en/list/1431/",
        status: "confirmed_partial",
        note: "登録総数1件、ギニアビサウ初の世界遺産。2025年7月(第47回世界遺産委員会)の登録を、本セッションでWeb検索によりUNESCO決定ページ・複数報道で確認した。基準(ix)(x)による自然遺産。",
        items: [
          { name: "Coastal and Marine Ecosystems of the Bijagós Archipelago – Omatí Minhô", category: "自然遺産", year: 2025, url: "https://whc.unesco.org/en/list/1431/", note: "2025年7月登録。ギニアビサウ初の世界遺産で、基準(ix)(x)による自然遺産。" },
        ],
      },
    },
  },

  // ---------------- 第6弾: 10か国(表示順52〜61) ----------------
  cy: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約(国の紹介・国旗の意味に基づく)", status: "confirmed" },
      introduction: { sourceName: "添付資料(第6弾研究staging)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(キプロス基礎データ)、世界銀行(人口)",
        url: "https://www.mofa.go.jp/mofaj/area/cyprus/data.html",
        status: "confirmed_partial",
        note: "人口約137万人は世界銀行の国単位値。外務省は2024年の世界銀行値について島の南北を合わせた値と説明しているが、2025年値の厳密な集計範囲は未確認。過大・過小いずれにも断定しない表記とした。",
        subfields: {
          currencies: { sourceName: "IBAN/SIX ISO 4217参照一覧。SIX公式XML原本は未取得", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "キプロス政府公式サイト・官報(国家象徴)",
        url: "https://www.gov.cy/presidency/en/about/state-symbols/",
        status: "confirmed_partial",
        note: "1960年制定、白地・銅色の島・オリーブの枝(平和)という基本構成を確認。白地自体への個別の意味づけは政府資料で断定できなかったため、画面では白地を背景としてのみ説明し、独立した解釈は加えていない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "ニコシアの国連緩衝地帯", sourceName: "国連キプロス平和維持隊(UNFICYP)公式サイト", url: "https://unficyp.unmissions.org/en/press-releases/unficyp-press-statement", status: "confirmed_partial" },
          { text: "2004年EU加盟・2008年ユーロ導入", sourceName: "欧州連合公式サイト", url: "https://european-union.europa.eu/principles-countries-history/eu-countries/cyprus_en", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "Visit Cyprus公式サイト、キプロス政府刊行物", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/cy",
        status: "confirmed",
        note: "登録総数3件は確認済み。個別ページの全文直接取得はできず、検索結果による確認(confirmed_partial)。",
      },
    },
  },
  cu: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第6弾研究staging)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(キューバ基礎データ)、世界銀行(人口)",
        url: "https://www.mofa.go.jp/mofaj/area/cuba/data.html",
        status: "confirmed_partial",
      },
      flagMeaning: {
        sourceName: "キューバ政府観光ポータル",
        url: "https://www.cuba.travel/sobre-cuba/sociedad-de-cuba",
        status: "confirmed",
        note: "3本の青(植民地時代の3区分)・2本の白(純粋・高潔)・赤い三角形(自由・平等・友愛、独立の犠牲)・白い星(自由)を確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "アルメンドロネス(クラシックカー)", sourceName: "キューバ政府観光ポータル", url: "https://www.cuba.travel/en/destinations/la-havana-cuba/transportation", status: "confirmed_partial" },
          { text: "国鳥トコロロの羽色が国旗と重なること", sourceName: "キューバ政府観光ポータル", url: "https://www.cuba.travel/sobre-cuba/sociedad-de-cuba", status: "confirmed_partial" },
          { text: "ルンバの2016年UNESCO無形文化遺産登録", sourceName: "UNESCO無形文化遺産決定記録", url: "https://ich.unesco.org/en/Decisions/11.COM/10.b.7", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "Visitar Cuba公式サイト", url: "https://www.visitarcuba.org/comida-cubana", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/cu",
        status: "confirmed",
        note: "登録総数9件のうち、代表3件(ハバナ旧市街・ビニャーレス渓谷・アレハンドロ デ フンボルト国立公園)を掲載。個別ページの全文直接取得は不可(confirmed_partial)。",
      },
    },
  },
  gr: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第6弾研究staging)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ギリシャ基礎データ)、世界銀行(人口)",
        url: "https://www.mofa.go.jp/mofaj/area/greece/data.html",
        status: "confirmed_partial",
      },
      flagMeaning: {
        sourceName: "ギリシャ外務省公式サイト",
        url: "https://www.mfa.gr/missionsabroad/en/about-greece/government-and-politics/state-symbols.html",
        status: "confirmed",
        note: "青(空・海)・白(独立闘争の純粋さ)・9本の横縞(標語の9音節)・白い十字(キリスト教)、国歌の原詩が158連であることを外務省本文で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "古代オリンピアの競技祭と1896年アテネ第1回近代オリンピック", sourceName: "国際オリンピック委員会公式サイト", url: "https://www.olympics.com/ioc/history", status: "confirmed" },
          { text: "国歌原詩「自由への賛歌」が158連であること", sourceName: "ギリシャ外務省公式サイト", url: "https://www.mfa.gr/missionsabroad/en/about-greece/government-and-politics/state-symbols.html", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "Discover Greece(ギリシャ観光局系)公式サイト", url: "https://www.discovergreece.com/travel-ideas/best-of/top-9-greek-dishes-you-can-find-athens", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/gr",
        status: "confirmed",
        note: "登録総数21件のうち、代表3件(アテネのアクロポリス・オリンピアの考古遺跡・メテオラ)を掲載。",
      },
    },
  },
  ki: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第6弾研究staging)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(キリバス基礎データ)、世界銀行(人口)",
        url: "https://www.mofa.go.jp/mofaj/area/kiribati/data.html",
        status: "confirmed_partial",
        note: "首都表記「タラワ」は既存の国マスター(js/countries.js)・首都クイズの表示名と一致させた。行政の中心は実際には南タラワだが、既存表示名は変更していない。",
      },
      flagMeaning: {
        sourceName: "1989年National Identity Act(二次資料抜粋)、The Flag Institute系資料",
        url: "https://www.crwflags.net/fotw/Flags/ki.html",
        status: "confirmed_partial",
        note: "赤(空)・波(太平洋、3本=3つの諸島)・太陽(17条の光線=ギルバート諸島16島+バナバ島)・グンカンドリ(力・自由・伝統舞踊)という構成要素は複数の二次資料で一致。法令原本(PDF)の直接取得はできなかった。【2026-12-14追記】ユーザー指示により再点検。色・象徴・数の意味を一通り網羅しており、公式解釈と二次資料由来の情報が「とされる」表現で適切に区別されていることを確認。追加修正は行わなかった。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        items: [
          { text: "ライン諸島のUTC+14採用", sourceName: "timeanddate.com", url: "https://www.timeanddate.com/time/zone/kiribati", status: "confirmed" },
          { text: "赤道と180度経線をまたぐ4つの半球", sourceName: "timeanddate.com", url: "https://www.timeanddate.com/time/zone/kiribati", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "学術誌(Frontiers in Sustainable Food Systems)、NCBI掲載論文", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/ki",
        status: "confirmed",
        note: "登録1件(フェニックス諸島保護地域)。1件という少数の登録件数でもカード幅が適切に表示されることをスクリーンショットで確認。",
      },
    },
  },
  kg: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第6弾研究staging)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(キルギス基礎データ)、世界銀行(人口)",
        url: "https://www.mofa.go.jp/mofaj/area/kyrgyz/data.html",
        status: "confirmed_partial",
      },
      flagMeaning: {
        sourceName: "キルギス政府ポータル(検索抜粋)、検察庁公式デザイン説明、ユーザー提供の2023年改正後参考画像(2点)",
        url: "https://egov.kg/en/ministry/interior/1572",
        status: "confirmed_partial",
        note: "【再修正版・2026-12-14追記】1回目の画像更新(下記firstUpdateNote参照)では、光線部分のみを直線多角形として再構築し、中央のトゥンドゥク部分は『変更がない』という目視判断に基づき旧ファイルのパスをそのまま流用した。ユーザーから『トゥンドゥクも含め正式な図柄を確認すべきで、旧国旗のパスを流用すべきでない』との指摘、および『前回より正確』とされる2枚目の参考画像(ユーザー提供)の提供を受け、以下の方法で全面的に再実装した。 方法: AIによる図柄生成や目分量の模写、パラメータの当て推量は一切行わず、2枚目の参考画像(1920×1152px)に対して、本セッションが実装した決定論的な画像処理アルゴリズム(マーチングスクエア法によるラスター→ベクトル輪郭抽出、Ramer-Douglas-Peucker法による頂点数の削減)を適用し、太陽光線・リング・トゥンドゥクの交差パターンを含む意匠全体を、参考画像のピクセルデータから直接・機械的に抽出した。中心座標・光線数(40本、9度間隔)・先端/基部半径は参考画像から実測した値を用い、アプリの座標系(640×480、中心320,240)へは等倍(縦横比を変えない)でスケーリングした(1枚目の画像で生じていた、画像全体を640×480に不均等に引き伸ばしたことによる太陽の楕円化という問題点も、本修正で解消した)。この結果、トゥンドゥクの交差パターンは参考画像から独立に再取得されたものとなり、旧ファイルのパスは一切流用していない。目視比較では、再実装後の意匠は参考画像と視覚的に高い精度で一致することを確認した(比較画像を報告書に添付)。 技術仕様の限界: 2023年の法律自体には国旗の詳細な技術仕様(厳密な寸法等)が規定されておらず、閣僚会議による正式な仕様の策定・公表は別途行われる予定とされる(本セッションのWeb検索結果に基づく)。ユーザー指定の公式参照URL(prokuror.kg、archive.kabar.kg、Wikimedia Commons)は、本セッションのネットワークアクセス許可の対象外で直接確認できておらず、この点は引き続きconfirmed_partialとして記録する。新画像の出典・ライセンス: ユーザー提供のPNG画像(2枚目)を、本セッションが上記の決定論的アルゴリズムで機械的に処理して得たSVGであり、第三者の著作物の複製ではない。日付の確認(Web検索による、再確認済み): 2023年11月28日に議員が改正案を提出、同年12月20日に議会が第二読会・第三読会で可決、12月22日に大統領が署名、2024年1月8日に新国旗が正式に掲揚された。",
        firstUpdateNote: "【1回目の画像更新時の記録・2026-12-14】第6弾初回実装時点では assets/flags/kg.svg が2023年法改正「前」の旧意匠(波状光線)のままであることを確認し、画像は変更せずに報告した(詳細は下記oldNote参照)。その後ユーザーより改正後の参考PNG画像(1枚目)の提供を受け、(1)既存kg.svgの光線部分パスと、リング+トゥンドゥク部分パスを分離し、(2)リング+トゥンドゥク部分は画像比較で変更がないという目視判断に基づきそのまま維持し、(3)光線部分のみを、中心(320,240)・内側基部半径89.2・外側先端半径145.0・40本を9度間隔で均等配置という寸法パラメータに基づく直線の多角形として再構築した。この方法は、ユーザーの再指摘により『トゥンドゥクの検証が不十分』『旧ファイルの流用に当たる』と判断され、上記の【再修正版】で全面的に置き換えられた。",
        oldNote: "【当初の調査記録・2026-12-14】2023年12月22日、法改正(第208号)により太陽光線の意匠が波状から直線状へ正式に変更された(議会66対8で可決、サドゥイル・ジャパロフ大統領が署名)。本セッションで実際の assets/flags/kg.svg をPlaywrightで拡大レンダリングして確認した結果、光線の輪郭が二次曲線(q命令)で描かれ、縁がわずかに凹んだ波状の形状であることを視覚的に確認した。これは2023年の法改正「前」の旧意匠(波状光線、通称「ひまわり」)と一致し、改正後の直線状の光線ではない。影響範囲調査の結果: js/countries.jsのキルギス記述に国旗意匠への言及はなし。謎解き(questionId: 山国の白い帽子)はカルパック帽に関する設問で国旗意匠とは無関係。国旗クイズは画像のみを正誤判定に使うため、法的な意匠変更そのものはゲームロジックに影響しない。プロフィールアイコン・ランキング・シェア画像・記念画像・認定証もすべて同一の country.flag パス(js/countries.js)を参照する単一ソース構成であり、別途画像を保持する箇所はない。Service Workerは本アプリに存在せず、オフラインキャッシュによる新旧画像混在のリスクはない(通常のブラウザHTTPキャッシュの範囲内)。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        items: [
          { text: "マナス叙事詩のUNESCO無形文化遺産登録", sourceName: "UNESCO無形文化遺産一覧", url: "https://ich.unesco.org/en/RL/kyrgyz-epic-trilogy-manas-semetey-seytek-00876", status: "confirmed" },
          { text: "イシク・クル湖の標高・不凍性", sourceName: "Ramsar条約登録情報(RSIS)", url: "https://rsis.ramsar.org/ris/1231", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "Visit Kyrgyzstan公式サイト", url: "https://www.visitkyrgyzstan.org/culture/", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/kg",
        status: "confirmed",
        note: "登録総数3件(スライマン・トー聖山、シルクロード長安-天山回廊、西天山)すべてを掲載。",
      },
    },
  },
  gt: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第6弾研究staging)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(グアテマラ基礎データ)、世界銀行(人口)",
        url: "https://www.mofa.go.jp/mofaj/area/guatemala/data.html",
        status: "confirmed_partial",
        note: "首都表記「グアテマラシティ」は既存の国マスター(js/countries.js)の表示名と一致させた。外務省の表記は「グアテマラ市」だが、既存アプリの表示名は変更していない。",
      },
      flagMeaning: {
        sourceName: "グアテマラ政府広報局、議会(国章解説)",
        url: "https://www.prensa.gob.gt/comunicado/conmemoran-el-dia-de-la-bandera",
        status: "confirmed",
        note: "水色(空・太平洋とカリブ海・正義・忠誠)・白(平和・純粋・誠実)・ケツァル(自由)・巻物(1821年9月15日独立)・剣(正義・主権)・銃(力)・月桂樹(勝利)を確認。【2026-12-14追記】ユーザー指示により再点検。5項目で色・国鳥・巻物・紋章要素を網羅しており、追加修正は行わなかった。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "国鳥ケツァルが通貨名の由来であること", sourceName: "外務省(グアテマラ基礎データ)", url: "https://www.mofa.go.jp/mofaj/area/guatemala/data.html", status: "confirmed" },
          { text: "マリンバが国の象徴の一つであること", sourceName: "グアテマラ議会公式サイト", url: "https://www.congreso.gob.gt/noticias_congreso/12046/2024/", status: "confirmed_partial" },
        ],
      },
      foodCulture: { sourceName: "Visit Guatemala公式サイト", url: "https://visitguatemala.gt/en/blog/traditional-guatemalan-dishes/", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/gt",
        status: "confirmed",
        note: "登録総数4件のうち、代表3件(ティカル国立公園・アンティグア グアテマラ・タカリク アバフ国立考古公園〈2023年登録〉)を掲載。",
      },
    },
  },
  kw: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第6弾研究staging)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(クウェート基礎データ)、世界銀行(人口)",
        url: "https://www.mofa.go.jp/mofaj/area/kuwait/data.html",
        status: "confirmed_partial",
        note: "国内行政統計の2025年6月値とは集計方法・基準が異なり得るため、世界銀行値に統一。",
      },
      flagMeaning: {
        sourceName: "在日クウェート大使館公式サイト",
        url: "https://www.kuwait-embassy.or.jp/E_outline_06.html",
        status: "confirmed_partial",
        note: "4色がアラブの詩に由来することは大使館公式サイトで確認。各色の個別の意味(緑=豊かな土地、白=正しい行い、赤=犠牲、黒=戦い)は現地紙による詩の解釈記事を参照した二次確認。【2026-12-14追記】品質改善により、各色の説明文から「国旗の4色はアラブの詩にちなむ」という全体説明を分離し、独立した補足項目とした。各色の意味自体(緑・白・赤・黒の個別説明)は変更していない。出典・確認状況も変更なし。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "1938年ブルガン油田での石油発見", sourceName: "クウェート政府電子政府ポータル", url: "https://www.e.gov.kw/sites/kgoEnglish/Pages/ApplicationPages/NewsDetail.aspx?nid=34659295", status: "confirmed" },
          { text: "クウェート・タワーが給水設備でもあること", sourceName: "UNESCO暫定リスト掲載情報", url: "https://whc.unesco.org/en/tentativelists/5933/", status: "confirmed_partial" },
        ],
      },
      foodCulture: { sourceName: "クウェート在住者向け料理紹介サイト、Journey Kuwait", url: "https://www.kuwaitmalaysia.com/p/kuwaiti-cuisine.html", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/kw",
        status: "confirmed",
        note: "UNESCO正式登録は0件。暫定リスト(クウェート・タワー等)は正式な世界遺産登録ではないため、登録件数には含めていない。「登録されている世界遺産はありません」の既存表示(none_confirmed)を使用。",
      },
    },
  },
  gd: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第6弾研究staging)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(グレナダ基礎データ)、世界銀行(人口)",
        url: "https://www.mofa.go.jp/mofaj/area/grenada/data.html",
        status: "confirmed_partial",
      },
      flagMeaning: {
        sourceName: "在中国グレナダ大使館公式サイト",
        url: "https://gndembassyprc.mofa.gov.gd/about/",
        status: "confirmed_partial",
        note: "赤(勇気・活力、団結)・黄(知恵・暖かさ)・緑(植物・農業)・ナツメグ(農業・スパイスの島)は大使館資料で確認。7つの星の内訳(外側6+中央1)は大使館資料による説明。政府ページ(gov.gd)には7教区という異なる説明も見られたため、断定せず大使館資料の説明を採用し、相違は本メタ情報にのみ記録する。【2026-12-14追記】ユーザー指示により再点検。5項目で色・星・ナツメグを網羅しており、追加修正は行わなかった。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "本島・カリアク島・プチ マルティニーク島からなる三つの島の国であること", sourceName: "在米グレナダ大使館公式サイト、CIA The World Factbookアーカイブ", url: "https://grenadaembassyusa.org/about-grenada/", status: "confirmed_partial", note: "本セッションのWeb検索で、在中国大使館サイト(gndembassyprc.mofa.gov.gd)への直接アクセスができなかったため、在米大使館公式サイトおよびCIA The World Factbookアーカイブで同内容(本島+カリアク島+プチ・マルティニーク島の三島構成)を確認した。" },
          { text: "海中彫刻公園", sourceName: "Pure Grenada(観光局公式サイト)", url: "https://www.puregrenada.com/underwatersculpturepark/?v=0b3b97fa6688", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "Tourism Grenada公式サイト", url: "https://tourismgrenada.com/food-and-spices/", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/gd",
        status: "confirmed",
        note: "UNESCO正式登録は0件。既存のnone_confirmed表示を使用。",
      },
    },
  },
  hr: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第6弾研究staging)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(クロアチア基礎データ)、世界銀行(人口)",
        url: "https://www.mofa.go.jp/mofaj/area/croatia/data.html",
        status: "confirmed_partial",
      },
      flagMeaning: {
        sourceName: "クロアチア憲法(議会公式サイト)、国土整備・建設・国有財産省、本セッションのWeb検索(市松模様の歴史)",
        url: "https://www.sabor.hr/en/information-access/important-legislation/constitution-republic-croatia-consolidated-text",
        status: "confirmed_partial",
        note: "赤・白・青の3色構成、市松模様「シャホヴニツァ」(25マス)、5つの小さな盾(古いクロアチアの紋章・ドゥブロヴニク共和国・ダルマチア・イストリア・スラヴォニア)は憲法・政府資料で確認。各色への個別の意味づけ(赤=勇気等)は公式資料で確認できなかったため、創作せず掲載していない。【2026-12-14追記・再点検】ユーザー指示により再確認。市松模様の最古の確認例は1495〜1499年頃(インスブルックの塔に描かれた紋章)とする複数の二次資料(Wikipedia等)があるが、出典間で年代に揺れがあり一次資料(学術文献)は未確認のため「15世紀末ごろ」と幅を持たせた表現にした。1990年12月21日に現在の国章(市松模様を含む)として正式採用されたことも同じ検索で確認し、新たな項目として追加した。【2026-12-14再修正】ユーザーより、クロアチアの独立宣言は1991年であり「1990年に独立回復後」という表現は事実と整合しないとの指摘を受け、「1990年に現在の国章として正式に採用された」という、独立回復の文脈を含まない表現に訂正した。1990年に採用されたのは当時のユーゴスラビア構成共和国としてのクロアチア社会主義共和国の国章であり(独立宣言は1991年6月25日)、年代自体は複数の二次資料で確認済みだが、文言が不正確な歴史的含意を持たないよう修正した。各色の個別解釈に関する学説(近年の俗説で、根拠が薄いとする指摘が複数の二次資料にある)は、確証が得られないため今回も掲載を見送った。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "クロアチア兵士の首布がネクタイの起源の一つとされること", sourceName: "クロアチア政府観光系メール配信サイト", url: "https://mail.croatia.eu/index.php/en/home-en/society-and-way-of-life/did-you-know", status: "confirmed_partial" },
          { text: "2023年のユーロ導入", sourceName: "欧州中央銀行公式サイト", url: "https://www.ecb.europa.eu/euro/intro/html/index.en.html", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "ミシュランガイド公式サイト、クロアチア観光局公式サイト", status: "confirmed" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/hr",
        status: "confirmed",
        note: "登録総数10件のうち、代表3件(ドゥブロブニク旧市街・プリトヴィツェ湖群国立公園・スプリットの歴史的建造物群)を掲載。",
      },
    },
  },
  ke: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第6弾研究staging)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ケニア基礎データ)、世界銀行(人口)",
        url: "https://www.mofa.go.jp/mofaj/area/kenya/data.html",
        status: "confirmed_partial",
      },
      flagMeaning: {
        sourceName: "在スウェーデンケニア大使館公式サイト、ケニア憲法",
        url: "https://kenyaembassystockholm.com/index.php/about-kenya/the-flag/",
        status: "confirmed_partial",
        note: "4色(黒=国民、赤=独立の犠牲、緑=肥沃な土地、白=平和)は大使館資料で確認。盾と槍の意味(自由を守ることの象徴)はCIA The World Factbookアーカイブによる補足情報。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "長距離ランナーを多数輩出していること", sourceName: "世界陸連(World Athletics)公式サイト", url: "https://www.worldathletics.org/personal-best/performance/kenyan-distance-running-reasons-success", status: "confirmed_partial" },
          { text: "ナイロビ国立公園で高層ビルと野生動物が同時に見られること", sourceName: "ケニア野生生物公社(KWS)公式サイト", url: "https://kws.go.ke/park/nairobi-national-park/", status: "confirmed" },
        ],
      },
      foodCulture: { sourceName: "Lonely Planet公式サイト", url: "https://www.lonelyplanet.com/articles/what-to-eat-and-drink-in-kenya", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/ke",
        status: "confirmed",
        note: "登録総数8件のうち、代表3件(ケニア山国立公園/自然林・大地溝帯のケニア湖沼群・ラム旧市街)を掲載。",
      },
    },
  },
  ci: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第7弾研究staging v3)", status: "confirmed_partial", note: "首都アビジャンの経済的役割は、js/countries.jsの既存capitalNote(「経済活動や行政機能の多くは最大都市アビジャンに集中しています。」)で自動表示されるため、introduction本文では重複させず、カカオ生産国としての紹介に絞った。" },
      basicInfo: {
        sourceName: "外務省(コートジボワール基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/cote_d/data.html",
        status: "confirmed",
        note: "外務省基礎データ本文で人口・年・面積・首都・主要言語を照合。通貨コードはISO 4217準拠一覧(IBAN.com、2026-11-18更新)で確認。SIX List One XML原本は直接取得不可。",
      },
      flagMeaning: {
        sourceName: "コートジボワール公務員省公式サイト",
        url: "https://www.fonctionpublique.gouv.ci/index.php/front-page/navigator/statics/menu/ministere/mfp-symbolesrepublique",
        status: "confirmed",
        note: "制定時の政府説明(オレンジ=大地と闘い、白=平和、緑=希望)を本文で確認。実際の国旗画像(ci.svg)は縦三分割のオレンジ・白・緑で、説明文の色構成と整合することを目視確認した。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "国名が「象牙海岸」を意味し象牙交易に由来すること", sourceName: "添付資料(第7弾研究staging v3)。国名語義の個別一次資料は未確認。", status: "confirmed_partial" },
          { text: "アイルランド国旗(緑・白・オレンジ)との配色比較", sourceName: "両国の実際の国旗画像(ie.svg/ci.svg)を本セッションで目視比較し、配色が逆順であることを確認。", status: "confirmed" },
        ],
      },
      foodCulture: {
        sourceName: "UNESCO無形文化遺産サイト(アチェケ)",
        url: "https://ich.unesco.org/en/RL/skills-related-to-attieke-production-in-cote-d-ivoire-02086",
        status: "confirmed_partial",
        note: "アチェケの製造技術の無形文化遺産登録(2024年)は確認済み。アロコの個別一次資料は未確認。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/ci/",
        status: "confirmed_partial",
        note: "登録総数5件のうち、代表3件(グラン・バッサムの歴史都市・タイ国立公園・コモエ国立公園)を掲載。v3では個別UNESCOページの直接取得が全20件失敗したため、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  cr: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第7弾研究staging v3)", status: "confirmed" },
      basicInfo: {
        sourceName: "外務省(コスタリカ基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/costarica/data.html",
        status: "confirmed",
        note: "通貨コードはISO 4217準拠一覧(IBAN.com)で確認。SIX List One XML原本は直接取得不可。",
      },
      flagMeaning: {
        sourceName: "コスタリカ大統領府公式サイト、在英コスタリカ大使館公式サイト",
        url: "https://www.presidencia.go.cr/simbolos-nacionales/",
        status: "confirmed_partial",
        note: "2022年法令(国家印刷局公式サイト)の該当条文検索抜粋と、政府・大使館の説明で各色の意味と1848年制定を照合。実際の国旗画像(cr.svg)には国章が描かれておらず、法令上は国章入りの国家旗と、本アプリが使用する(国章なしの)市民旗とで用途が異なることを確認したうえで、その旨を明記した。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "1948年の軍廃止と1949年憲法12条による恒久的な軍隊の禁止", sourceName: "コスタリカ憲法12条の検索抜粋", status: "confirmed_partial" },
          { text: "「プラ・ビダ」の意味と日常的な挨拶としての用法", sourceName: "コスタリカ観光局(ICT)公式サイトの検索抜粋", url: "https://www.visitcostarica.com/press/fact-sheet", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "コスタリカ観光局(ICT)公式サイト",
        url: "https://www.visitcostarica.com/planning-your-trip/restaurants/all",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/cr/",
        status: "confirmed_partial",
        note: "登録総数4件のうち、代表3件(ディキスの石球のある先コロンブス期首長制集落群・ココ島国立公園・グアナカステ保全地域)を掲載。v3では個別UNESCOページの直接取得が全20件失敗したため、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  xk: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第7弾研究staging v3)、外務省(コソボ基礎データ)", status: "confirmed_partial", note: "日本によるコソボの国家承認(2008年)と、承認をめぐる各国の立場の相違は外務省基礎データで確認。独立承認問題を断定的に記述せず、立場が国によって異なる旨を明記した。コソボの「xk」は本アプリ内部で使用する便宜上の識別コードであり、ISO 3166-1の公式な国コードとして割り当てられたものではない(ISO 3166-1には現時点で正式なコソボ用コードは存在しない)。この点は実装側の注記であり、利用者向けの本文には記載していない。" },
      basicInfo: {
        sourceName: "外務省(コソボ基礎データ)、コソボ憲法5条(欧州評議会CODICES検索抜粋)",
        url: "https://www.mofa.go.jp/mofaj/area/kosovo/data.html ; https://bqk-kos.org/wp-content/uploads/2024/11/ENG-Rregullore-per-operacionet-me-para.pdf#page=33",
        status: "confirmed",
        note: "アルバニア語・セルビア語が公用語であることは憲法5条の検索抜粋で確認。自治体による他言語の公的使用は憲法本文の一般的規定に基づく要約であり、officialLanguagesNoteとして基本情報カードに補足表示する(既存のsub表示機構を再利用。エチオピア等と同じ仕組み)。通貨コードはISO 4217準拠一覧(IBAN.com)で確認。 2026-12-22、コソボ中央銀行のRegulation on Cash Operations（35・36条）本文で現金決済・決済システムにユーロが用いられることを確認。https://bqk-kos.org/wp-content/uploads/2024/11/ENG-Rregullore-per-operacionet-me-para.pdf#page=33 EURコードは第2段階SIX原表照合を継承。既存の人口・面積・言語確認水準は再認定しない。",
      },
      flagMeaning: {
        sourceName: "旧CIA The World Factbookアーカイブ(govglance.org)",
        url: "https://archive.govglance.org/factbook/kosovo",
        status: "confirmed_partial",
        note: "青・金色の地図・6つの星という図柄構成は実際の国旗画像(xk.svg)で目視確認した(青地+金色のコソボ地図+6つの星形図柄)。各色・星の法的な意味を定めた一次資料(採択時の法令本文)は未確認のため、「一般的な解釈」「と説明される」という表現にとどめ、断定を避けた。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "内陸国でアルバニア・北マケドニア・モンテネグロ・セルビアと国境を接すること", sourceName: "外務省基礎データ、地図での位置関係確認", status: "confirmed" },
          { text: "EU非加盟のままユーロを国内通貨として使用していること", sourceName: "欧州委員会(経済金融総局)公式サイトの検索抜粋", url: "https://economy-finance.ec.europa.eu/euro/use-euro/euro-outside-euro-area_en", status: "confirmed_partial", note: "ユーロの事実上の使用とEU加盟・ユーロ圏加盟は別の事柄であることを明確に区別して記述し、両者を混同させる表現を避けた。" },
        ],
      },
      foodCulture: {
        sourceName: "World Travel Guide(旅行情報サイト)",
        url: "https://www.worldtravelguide.net/guides/europe/kosovo/food-and-drink/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧(セルビア)",
        url: "https://whc.unesco.org/en/statesparties/rs/",
        status: "confirmed_partial",
        note: "「コソボの中世建造物群」(ID 724、2004年登録・2006年拡張)はUNESCO上の締約国登録がセルビアであり、コソボ独自の締約国別登録件数としては数えていない。所在地が現在のコソボ領域内にあることに基づく「所在地ベース」の掲載である旨を、heritageSitesの説明文中に明記した。heritageTotal(締約国別の登録件数)はnullとし、所在地ベースの1件のみを掲載する扱いとした。",
      },
    },
  },
  km: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第7弾研究staging v3)", status: "confirmed_partial", note: "掲載面積(1,862km²)はマヨットを除く数値(外務省基礎データ)。コモロが領有権を主張するマヨットを含めた場合の数値(外務省資料で2,236km²)との違いを、introduction本文で簡潔に注記した。マヨットは現在フランスの海外県として施政下にあり、帰属をめぐる立場が分かれていることを断定的な領有権主張としてではなく中立的に記述した。" },
      basicInfo: {
        sourceName: "外務省(コモロ基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/comoros/data.html",
        status: "confirmed",
        note: "面積はマヨットを除く1,862km²を採用(外務省資料の注記と一致)。通貨コードはISO 4217準拠一覧(IBAN.com)で確認。【2026-12-15追記】マージ前レビューを受け、area.displayを「約0.2万km²」から実測値そのままの「約1,862km²」表記に変更した(小国の面積を分かりやすくする方針)。km2の生値(1862)は変更しておらず、日本との面積比(formatAreaRatio)の計算には一切影響しない。",
      },
      flagMeaning: {
        sourceName: "コモロ2018年憲法(constituteproject.org)、旧CIA The World Factbookアーカイブ(MIT mirror)",
        url: "https://www.constituteproject.org/constitution/Comoros_2018?lang=en",
        status: "confirmed_partial",
        note: "4色・緑の三角形と白い三日月・白い4つの星という図柄構成は実際の国旗画像(km.svg)で目視確認した。4島全体を表すという大枠の説明は憲法・OIC系資料・旧CIA資料アーカイブで確認できたが、「黄=モヘリ島、白=マヨット島、赤=アンジュアン島、青=グランドコモロ島」という色と島の個別対応は、一般的な解説記事レベルの出典にとどまり、憲法等の一次資料に明記されているわけではないため、「一般的な説明では」という留保を付けた。【2026-12-15追記】マージ前レビューを受け、4色を既存の色見本付き表示形式を使って個別項目に分割した(黄=モヘリ島、白=マヨット島、赤=アンジュアン島、青=グランドコモロ島をそれぞれ独立した項目に)。色と島の対応が公式に定められたものではなく一般的な解釈にすぎないこと、マヨットの帰属をめぐる中立的な説明は、それぞれ独立した注記項目として維持した。出典の確認状況(confirmed_partial)に変更はない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "イランイランの精油が香水の原料として使われること", sourceName: "アラブ世界ガイドサイト(mondearabe.org)の検索抜粋", url: "https://mondearabe.org/guide/KM", status: "confirmed_partial" },
          { text: "グランドコモロ島の活火山カルタラ山", sourceName: "スミソニアン協会Global Volcanism Programの国別火山一覧", url: "https://volcano.si.edu/volcanolist_countries.cfm?country=Union_of_the_Comoros", status: "confirmed" },
        ],
      },
      foodCulture: {
        sourceName: "観光系レシピサイト(visiterafriqueunie.com)",
        url: "https://visiterafriqueunie.com/en/recipes/lobster-vanilla-sauce-recipe-comoros/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO新規登録記事(2026年)、UNESCO世界遺産リスト(ID 1768)、UNESCO決定文書9166",
        url: "https://whc.unesco.org/en/list/1768/",
        status: "confirmed_partial",
        note: "2026年にUNESCO世界遺産へ新規登録された1件。個別ページ(ID 1768)の直接取得はこのセッションでも失敗したため、UNESCOの新規登録発表記事(25件新規登録、hub=80094)の検索抜粋で件名・登録年を確認した。「コモロの歴史的スルタン国のメディナ(旧市街)群」という名称は仮訳であり、UNESCO公式の確定した日本語名ではない旨をheritageSitesの名称に明記した。【2026-12-15追記】マージ前レビューを受け再調査。whc.unesco.org・constituteproject.org等はこのセッションのネットワーク制限により、web-fetchサブエージェント経由でも直接取得できなかった(DNS解決不可)。ただし、UNESCO決定第9166号(第48回世界遺産委員会、釜山)への言及を含む複数の報道(Africanews、The Peninsula Qatar/AFP等)の検索抜粋により、(1)登録基準が(iii)(iv)であること、(2)グランドコモロ島4件・アンジュアン島2件の計6つの旧市街から成る連続資産(シリアルノミネーション)であること、(3)コア・ゾーン約30.47ha、バッファー・ゾーン約131.68haであること、(4)コモロにとって初の世界遺産登録であることを確認した。これらの詳細をheritageSitesの説明文に反映した。確認状況は直接の一次資料取得に至っていないためconfirmed_partialのまま維持し、根拠なく引き上げていない。",
      },
    },
  },
  co: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第7弾研究staging v3)", status: "confirmed" },
      basicInfo: {
        sourceName: "外務省(コロンビア基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/colombia/data.html",
        status: "confirmed",
        note: "通貨コードはISO 4217準拠一覧(IBAN.com)で確認。",
      },
      flagMeaning: {
        sourceName: "コロンビア外務省公式サイト",
        url: "https://www.cancilleria.gov.co/politica-exterior/simbolos-patrios-y-otros-datos-de-interes",
        status: "confirmed_partial",
        note: "各色の意味と1861年制定、黄色が上半分を占める構成は外務省公式説明の検索抜粋で確認。実際の国旗画像(co.svg)でも黄が上半分・青赤が各4分の1であることを目視確認した。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "国名がクリストファー・コロンブスに由来すること", sourceName: "添付資料(第7弾研究staging v3)。個別の一次資料は未確認。", status: "confirmed_partial" },
          { text: "良質なエメラルドの産地であること", sourceName: "添付資料(第7弾研究staging v3)。個別の一次資料は未確認。", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "コロンビア観光局(Colombia.travel)公式サイト",
        url: "https://colombia.travel/en/node/5477",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/co/",
        status: "confirmed_partial",
        note: "登録総数9件のうち、代表3件(カルタヘナの港・要塞・建造物群、コロンビアのコーヒー産地の文化的景観、チリビケテ国立公園)を掲載。v3では個別UNESCOページの直接取得が全20件失敗したため、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  cg: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第7弾研究staging v3)", status: "confirmed" },
      basicInfo: {
        sourceName: "外務省(コンゴ共和国基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/congokyo/data.html",
        status: "confirmed",
        note: "首都ブラザビル・通貨XAF(中央アフリカCFAフラン)はコンゴ民主共和国(首都キンシャサ・通貨CDF)と混同しないよう、両国を実装時に相互参照して照合した。通貨コードはISO 4217準拠一覧(IBAN.com)で確認。【2026-12-15追記】マージ前レビューを受け、公用語と国語の区別を調査。コンゴ共和国2015年憲法第4条(Constitute Projectの英訳・フランス語原文検索抜粋による)は、フランス語を唯一の公用語(langue officielle)、リンガラ語とキトゥバ語を「国語(langues nationales)」として規定している。officialLanguagesを[\"フランス語(公用語)\", \"リンガラ語・キトゥバ語(国語)\"]に変更した。sgg.cg・constituteproject.orgはこのセッションのネットワーク制限によりweb-fetchサブエージェント経由でも直接取得できず(DNS解決不可)、検索結果の抜粋による確認(confirmed_partialレベル)にとどまる。",
      },
      flagMeaning: {
        sourceName: "在米コンゴ共和国大使館公式サイト",
        url: "https://www.ambacongo-us.org/index.php/en/about-congo/national-symbols",
        status: "confirmed",
        note: "全色の意味・1959年制定・社会主義体制期の変更と1991年6月10日の復活を大使館本文で確認。実際の国旗画像(cg.svg)でも緑・黄・赤を斜めに配する構成を目視確認した。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "大西洋岸の港湾都市ポワントノワールの役割", sourceName: "在米コンゴ共和国大使館公式サイトの検索抜粋", url: "https://ambacongo-us.org/en/about-congo/people-culture/people", status: "confirmed_partial" },
          { text: "ブラザビルとキンシャサがコンゴ川を挟んで向かい合う位置関係", sourceName: "地図での位置関係確認", status: "confirmed" },
        ],
      },
      foodCulture: {
        sourceName: "在米コンゴ共和国大使館公式サイトの検索抜粋",
        url: "https://ambacongo-us.org/en/about-congo/people-culture/people",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/cg/",
        status: "confirmed_partial",
        note: "登録総数2件を両方掲載(サンガ川流域の三か国保護区・オザラ・コクア森林地帯)。v3では個別UNESCOページの直接取得が全20件失敗したため、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  cd: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第7弾研究staging v3)", status: "confirmed" },
      basicInfo: {
        sourceName: "外務省(コンゴ民主共和国基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/congomin/data.html",
        status: "confirmed",
        note: "首都キンシャサ・通貨CDF(コンゴ・フラン)はコンゴ共和国(首都ブラザビル・通貨XAF)と混同しないよう、両国を実装時に相互参照して照合した。通貨コードはISO 4217準拠一覧(IBAN.com)で確認。【2026-12-15追記】マージ前レビューを受け、公用語と国語の区別を調査。コンゴ民主共和国憲法第1条(2005年制定・2011年改正、Constitute Projectの英訳・フランス語原文「Sa langue officielle est le français. Ses langues nationales sont le kikongo, le lingala, le swahili et le tshiluba.」の検索抜粋による)は、フランス語を公用語(langue officielle)、キコンゴ語・リンガラ語・スワヒリ語・チルバ語の4つを「国語(langues nationales)」として規定している。officialLanguagesを[\"フランス語(公用語)\", \"リンガラ語・スワヒリ語・チルバ語・キコンゴ語(国語)\"]に変更した。presidentrdc.cd・constituteproject.orgはこのセッションのネットワーク制限によりweb-fetchサブエージェント経由でも直接取得できず(DNS解決不可)、検索結果の抜粋による確認(confirmed_partialレベル)にとどまる。",
      },
      flagMeaning: {
        sourceName: "コンゴ民主共和国2011年憲法1条(constituteproject.org)、旧CIA The World Factbookアーカイブ",
        url: "https://www.constituteproject.org/constitution/Democratic_Republic_of_the_Congo_2011?lang=en",
        status: "confirmed_partial",
        note: "図柄構成(水色地・黄色い星・黄色で縁取られた赤い斜め帯)は憲法1条本文で確認。各色の意味は憲法に規定がなく、一般的な説明の原典は未確認のため「一般に説明される」という留保を付けた。実際の国旗画像(cd.svg)では、より大きな黄色の斜め帯の上に小さい赤の斜め帯が重ねて描かれる構造で縁取り効果が生じていることを、パスの重なり順を確認して検証した。【2026-12-15追記】マージ前レビューを受け、「一般に説明される」という表現が各項目で繰り返されていた点を整理した。冒頭に憲法第1条による図柄の法的規定を独立した項目として明記し、各色の意味(平和・血・豊かさ・明るい未来)は端的な説明にまとめたうえで、「これらの色・図形の意味は憲法に規定がなく、一般的な解釈にとどまる」という留保を末尾の1項目にまとめて1回だけ記載する構成に変更した。出典の確認状況に変更はない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "1971年から1997年までの国名「ザイール」", sourceName: "外務省基礎データの沿革本文", status: "confirmed" },
          { text: "充電式電池等に使われるコバルトの主要産地であること", sourceName: "米国地質調査所(USGS)のデータベース", url: "https://www.usgs.gov/data/a-database-artisanal-small-scale-and-large-scale-mining-copperbelt-region-democratic-republic", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "Map of Dishes(料理紹介サイト)",
        url: "https://mapofdishes.com/dr-congo/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧、UNESCO新規登録記事(2026年)",
        url: "https://whc.unesco.org/en/statesparties/cd/",
        status: "confirmed_partial",
        note: "登録総数5件のうち、代表3件(ヴィルンガ国立公園・サロンガ国立公園・オカピ野生生物保護区)を掲載。v3では個別UNESCOページの直接取得が全20件失敗したため、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  sa: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第7弾研究staging v3)", status: "confirmed" },
      basicInfo: {
        sourceName: "外務省(サウジアラビア基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/saudi/data.html",
        status: "confirmed",
        note: "通貨コードはISO 4217準拠一覧(IBAN.com)で確認。",
      },
      flagMeaning: {
        sourceName: "サウジアラビア国旗公式サイト(saudiflag.sa)、サウジ通信(SPA)",
        url: "https://saudiflag.sa/en",
        status: "confirmed_partial",
        note: "シャハーダ(信仰告白)の文言とその日本語訳、白い剣の象徴(力・尊厳・知恵)は国旗公式サイト・国営通信(SPA)の検索抜粋で確認した。文字・剣とも装飾目的での文言の追加や改変は行わず、確認できた公式説明の範囲にとどめた。実際の国旗画像(sa.svg)で緑地にアラビア文字と剣の図柄があることを目視確認したが、文字の綴り自体が正確なシャハーダの字形であるかの一文字単位での照合までは、このセッションでは実施していない(未検証事項として報告)。【2026-12-15追記】マージ前レビューを受け再調査。Wikipedia・FOTW(Flags of the World、1973年の国旗制定法令の英訳引用)・CIA World Factbookの検索抜粋を比較した結果、(1)シャハーダは表裏どちらから見ても右から左に正しく読めるよう作られていること、(2)剣は柄を右・切っ先を左に向けて(文字の読み方向と同じ向きで)両面に描かれることは、出典間でおおむね一致していることを確認した。一方、表裏が完全な鏡像構造であるか、それとも同一の版を単純に重ねているだけかという製造上の技術的な論点については出典間で見解が分かれており(CIA Factbookは表裏が異なると説明する一方、FOTWが引用する1973年法令原文は「両面で同一に見えるべき」とする)、本アプリの説明文ではその技術的な論点には立ち入らず、見た目の向き(柄が右・切っ先が左)という一致している事実のみを記述した。既存SVG(sa.svg)を実際にレンダリングして確認した結果、剣の柄が右・切っ先が左を向いて描かれており、この記述と一致することを目視確認した。アラビア文字の字形を一文字単位で公式書体と照合する作業は、今回もこのセッションの能力の範囲外であり、未検証のまま維持する。既存SVGの変更は一切行っていない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "3月11日の国旗の日と1937年の国旗承認", sourceName: "サウジ通信(SPA)の検索抜粋", url: "https://www.spa.gov.sa/w2063157", status: "confirmed_partial" },
          { text: "ルブアルハリ砂漠が周辺国にもまたがる巨大な砂漠であること", sourceName: "添付資料(第7弾研究staging v3)。個別の一次資料は未確認。", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "Saudipedia(サウジアラビア政府系百科事典サイト)",
        url: "https://saudipedia.com/en/what-is-the-most-famous-saudi-dish",
        status: "confirmed_partial",
        note: "ジャリーシュが2023年にサウジアラビアの国民料理に選ばれたことはSaudipediaの検索抜粋で確認。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/sa/",
        status: "confirmed_partial",
        note: "登録総数8件のうち、代表3件(ヘグラの考古遺跡・ディルイーヤのトゥライフ地区・歴史都市ジッダ)を掲載。v3では個別UNESCOページの直接取得が全20件失敗したため、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  ws: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第7弾研究staging v3)", status: "confirmed" },
      basicInfo: {
        sourceName: "外務省(サモア基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/samoa/data.html",
        status: "confirmed",
        note: "通貨コードはISO 4217準拠一覧(IBAN.com)で確認。【2026-12-15追記】マージ前レビューを受け、area.displayを「約0.3万km²」から実測値そのままの「約2,830km²」表記に変更した(小国の面積を分かりやすくする方針)。km2の生値(2830)は変更しておらず、日本との面積比(formatAreaRatio)の計算には一切影響しない。",
      },
      flagMeaning: {
        sourceName: "サモア政府公式サイト",
        url: "https://www.samoagovt.ws/about-samoa/",
        status: "confirmed",
        note: "赤(勇気・伝統色)・青(自由)・白い5つの星(南十字座)・独立日(1962年1月1日)の正式採用は政府公式サイト本文で確認した。白単独に「純粋さ」を割り当てる説明は同ページに見当たらなかったため、根拠のない項目として追加しなかった。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "2011年末の日付変更線移動と12月30日の消失", sourceName: "ABCニュース(オーストラリア)の検索抜粋", url: "https://www.abc.net.au/news/2011-12-30/samoa-skips-friday-in-time-zone-change/3753350", status: "confirmed_partial" },
          { text: "ラグビー代表チーム「マヌ・サモア」の人気", sourceName: "添付資料(第7弾研究staging v3)。個別の一次資料は未確認。", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "サモア観光局公式サイト",
        url: "https://www.samoa.travel/discover/our-food-and-cuisine/samoan-food/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/ws/",
        status: "confirmed",
        note: "UNESCO正式登録は0件(本文で確認、暫定リストは含まない)。既存のnone_confirmed表示(「登録されている世界遺産はありません」)を使用。",
      },
    },
  },
  st: {
    confirmedDate: "2026-12-14",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第7弾研究staging v3)", status: "confirmed" },
      basicInfo: {
        sourceName: "外務省(サントメ・プリンシペ基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/stp/data.html",
        status: "confirmed",
        note: "通貨は現行コードSTN(ドブラ、2018年のデノミ後)を採用し、旧コードSTD(デノミ前)とは区別した。ISO 4217準拠一覧(IBAN.com)で確認。【2026-12-15追記】マージ前レビューを受け、area.displayを「約0.1万km²」から実測値そのままの「約1,001km²」表記に変更した(小国の面積を分かりやすくする方針)。km2の生値(1001)は変更しておらず、日本との面積比(formatAreaRatio)の計算には一切影響しない。",
      },
      flagMeaning: {
        sourceName: "サントメ・プリンシペ大統領府公式サイト、Wikipedia/CIA World Factbook/WorldAtlas(緑・黄の個別解釈)",
        url: "https://presidencia.st/index.php/en/presidency-of-the-republic/national-symbols/national-flag?print=1&tmpl=component",
        status: "confirmed_partial",
        note: "汎アフリカ色・三角形(平等)・2つの黒い星(サントメ島とプリンシペ島)・1975年の独立に伴う採用を大統領府本文で確認。実際の国旗画像(st.svg)でも黒い星が2つであることを目視確認した。【2026-12-15追記】マージ前レビューを受け、緑・黄の個別の意味を追加調査。Wikipedia・CIA World Factbook・WorldAtlas等の検索抜粋を比較した結果、緑については「豊かな植生を表す」という説明がほぼ一致して見られたため、個別項目として追加した。黄については出典間で解釈が分かれており(CIA Factbookは主要な農産物であるカカオを、一部の資料(Flagpedia等の汎アフリカ的解釈)は太陽を挙げる)、どちらか一方を断定せず「資料によって解釈が分かれ、カカオ、または太陽を表すなどと説明される」という両論併記の表現にとどめた。根拠不明の意味を推測で追加することはしていない。既存の赤い三角形・黒い2つの星・汎アフリカ色の説明文は変更していない。大統領府本文で確認できた項目(三角形・黒い星・汎アフリカ色)はconfirmed相当だが、今回追加した緑・黄の個別解釈は二次資料の検索抜粋のみに基づくため、flagMeaning全体のstatusをconfirmedからconfirmed_partialに変更し、正直に反映した。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "ロラス島を赤道が通ること", sourceName: "サントメ・プリンシペ観光局公式サイトの検索抜粋", url: "https://turismo.gov.st/en/southern-sao-tome", status: "confirmed_partial" },
          { text: "世界のほかの地域に自然分布しない固有の鳥が生息すること", sourceName: "BirdLife Internationalの検索抜粋", url: "https://www.birdlife.org/news/2026/04/07/guardians-of-sao-tomes-rarest-birds/", status: "confirmed_partial", note: "固有種の個別種名までは出典本文で確認できなかったため、種名を挙げず「固有の鳥が生息する」という範囲の記述にとどめた。" },
        ],
      },
      foodCulture: {
        sourceName: "サントメ・プリンシペ観光局公式サイト",
        url: "https://turismo.gov.st/en/pourquoi-sao-tome-et-principe/culture-et-patrimoine/traditional-dishes",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO新規登録記事(2026年)、UNESCO世界遺産リスト(ID 1750)、UNESCO決定文書9167",
        url: "https://whc.unesco.org/en/list/1750/",
        status: "confirmed_partial",
        note: "2026年にUNESCO世界遺産へ新規登録された1件。個別ページ(ID 1750)の直接取得はこのセッションでも失敗したため、UNESCOの新規登録発表記事(25件新規登録、hub=80094)の検索抜粋で件名・登録年を確認した。「サントメ・プリンシペのロサス(農園群):植民地農業制度と強制移住」という名称は仮訳であり、UNESCO公式の確定した日本語名ではない旨をheritageSitesの名称に明記した。【2026-12-15追記】マージ前レビューを受け再調査。whc.unesco.orgはこのセッションのネットワーク制限により、web-fetchサブエージェント経由でも直接取得できなかった(DNS解決不可)。ただし、UNESCO決定第9167号(第48回世界遺産委員会、釜山、登録基準(iv))への言及を含む複数の報道(Africanews、Club of Mozambique等)の検索抜粋により、(1)モンテ・カフェ、アグア・イゼ、ディオゴ・ヴァズ、サン・ジョアン、サンディ、ベロ・モンテの6つの旧農園から成る連続資産であること、(2)コア・ゾーン約72.9ha、バッファー・ゾーン約452.4haであること、(3)同国にとって初の世界遺産登録であることを確認した。これらの詳細をheritageSitesの説明文に反映した。確認状況は直接の一次資料取得に至っていないためconfirmed_partialのまま維持し、根拠なく引き上げていない。",
      },
    },
  },
  zm: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第8弾完成候補Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ザンビア基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/zambia/data.html",
        status: "confirmed",
        note: "通貨コードはSIX準拠の二次一覧(2026-05-27確認と記載)で照合。SIXの現行XML原本は直接取得不可(confirmed_partial相当)。",
      },
      flagMeaning: {
        sourceName: "ザンビア政府(国家シンボル公式ページ)",
        url: "https://www.sh.gov.zm/national-symbols/",
        status: "confirmed_partial",
        note: "4色・ワシの図柄構成は実際の国旗画像(zm.svg)で目視確認(ワシと三色の縦帯が旗ざお側と反対の右側にあることも確認)。色・ワシの意味は公式ページの検索抜粋による確認にとどまる。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "ビクトリアの滝(モシ・オ・トゥニャ)の現地語の意味", sourceName: "ザンビア観光局、IUGS地質遺産サイトの検索抜粋", status: "confirmed_partial" },
          { text: "カッパーベルトの銅鉱山", sourceName: "ザンビア政府鉱業関連ページの検索抜粋", status: "confirmed_partial" },
          { text: "ワシと三色帯の配置", sourceName: "国家シンボル公式ページの検索抜粋", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "ザンビア都市農業連盟公式サイトの検索抜粋",
        url: "https://www.lua.gov.zm/about-us-2/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/zm/",
        status: "confirmed_partial",
        note: "登録総数1件(ビクトリアの滝、ジンバブエと共有)を掲載。原稿の方針どおり、共有遺産はザンビア側にカードを掲載し、ジンバブエ側は豆知識でのみ言及する(共有遺産を一律に両国へ重複掲載したり、一律に非掲載にしたりする仕様変更は行っていない)。個別UNESCOページの直接取得は失敗し、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  sm: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第8弾完成候補Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(サンマリノ基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/sanmarino_r/data.html",
        status: "confirmed",
        note: "人口34,154人(2025年10月時点)、面積61.2km²は原稿の数値をそのまま採用。area.displayは第7弾で確立した小国向けの実測km²表記(万km²への丸めで0や誤差の大きい表記になるのを避ける方針)を踏襲し「約61.2km²」とした。km2の生値・日本面積比の計算方法は変更していない。通貨コードはSIX準拠の二次一覧で照合(confirmed_partial相当)。",
      },
      flagMeaning: {
        sourceName: "サンマリノ観光局公式サイト",
        url: "https://www.visitsanmarino.com/pub1/VisitSM/en/contenuto/About-San-Marino/STEMMA-E-BANDIERA.html",
        status: "confirmed_partial",
        note: "白・水色の二色、三つの塔、月桂樹とオークの枝、王冠、LIBERTASの文字という図柄構成は実際の国旗画像(sm.svg)で目視確認した。白・水色それぞれの色の公式な象徴的意味(例:平和・自由など)を定めた一次資料は確認できなかったため、配色の説明にとどめ、断定的な意味づけを行っていない。王冠が主権を表し君主制を意味しないことは観光局資料で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "301年の建国伝承(石工マリーノ)", sourceName: "サンマリノ観光局公式サイトの検索抜粋", status: "confirmed_partial" },
          { text: "執政2名・半年任期の統治制度", sourceName: "サンマリノ観光局公式サイトの検索抜粋", status: "confirmed_partial" },
          { text: "面積約61km²、東京都世田谷区との比較", sourceName: "外務省基礎データ(面積)、世田谷区の公表面積との比較", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "サンマリノ観光局公式サイト",
        url: "https://www.visitsanmarino.com/pub1/VisitSM/en/contenuto/About-San-Marino/Gastronomia.html",
        status: "confirmed_partial",
        note: "総合品質点検第8弾：長文の分割・括弧整理。料理名、材料、調理法、文化的背景は維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/sm/",
        status: "confirmed_partial",
        note: "登録総数1件(サンマリノ歴史地区とティターノ山、2008年登録)を掲載。個別UNESCOページの直接取得は失敗し、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  sl: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第8弾完成候補Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(シエラレオネ基礎データ、2025年人口の新しい公表資料)",
        url: "https://www.mofa.go.jp/mofaj/area/s_leone/data.html",
        status: "confirmed",
        note: "通貨コードSLEは2022年の通貨切替後の現行コードで、旧SLLとは別物であることを確認。SIX準拠の二次一覧でも照合(confirmed_partial相当)。人口は2025年の世界銀行値(外務省の新しい公表資料)を採用。旧時点の値を誤りとして扱っているわけではない。",
      },
      flagMeaning: {
        sourceName: "在ブリュッセル・シエラレオネ大使館公式サイト",
        url: "https://www.sierraleoneembassy.brussels/about-sierra-leone/the-government/?_page=2",
        status: "confirmed_partial",
        note: "緑・白・青の三色構成・均等幅・1961年独立時採用は実際の国旗画像(sl.svg)で目視確認(緑/白/青の均等な横三帯)。各色の意味は大使館公式サイトの検索抜粋による確認にとどまる。【2026-12-15追記】マージ前点検で、実機レンダリング結果が解説文の「水色」より明らかに濃い青に見えるとの指摘を受け再調査。sl.svgの塗り色は#0000cd(CSSのmediumblue相当、緑成分がほぼ無い濃い青)で、一般に引用される参考値#0072C6(緑成分を含む、より明るい水色寄りの値)とは大きく異なる。大使館サイト等の記述は「天然の港」を象徴する青系統という説明にとどまり、公式な色見本(Pantone等)の明記は確認できなかったため、公式色規格を断定することはできない。本アプリの共有SVG(sl.svg)・共有色見本辞書(FLAG_COLOR_SWATCHES)はいずれも変更せず、シエラレオネ自身のこの項目のcolorラベルのみを「水色」(#38bdf8)から、実際の塗り色の濃さ・色相に近い「青」(#1d4ed8)に変更した。SVGの色自体が公式色として正確かどうかは未確認のため、全198か国完了後の全体点検への引き継ぎ事項とする。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "国名が「獅子の山」に由来すること", sourceName: "在クウェート・シエラレオネ大使館公式サイトの検索抜粋", status: "confirmed_partial" },
          { text: "クリオ語が共通語として広く使われること", sourceName: "シエラレオネ観光局公式サイトの検索抜粋", status: "confirmed_partial" },
          { text: "2025年のゴラ・ティワイ複合地域の世界遺産登録", sourceName: "UNESCO世界遺産リスト、UNESCO決定第8936号の検索抜粋", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "シエラレオネ観光局公式サイト",
        url: "https://tourism.gov.sl/gastronomy/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧、UNESCO決定第8936号",
        url: "https://whc.unesco.org/en/statesparties/sl/",
        status: "confirmed_partial",
        note: "登録総数1件(ゴラ・ティワイ複合地域、2025年登録、同国初の世界遺産)を掲載。個別UNESCOページの直接取得は失敗し、国別一覧・決定文書の検索抜粋による確認にとどまる。",
      },
    },
  },
  dj: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第8弾完成候補Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ジブチ基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/djibouti/data.html",
        status: "confirmed",
        note: "アラビア語・フランス語の両方が公用語であることを明確にするため、officialLanguagesを[\"アラビア語・フランス語(公用語)\", \"ソマリ語・アファル語など\"]とし、フランス語のみが公用語であるかのような曖昧さを解消した。通貨コードはSIX準拠の二次一覧で照合(confirmed_partial相当)。",
      },
      flagMeaning: {
        sourceName: "在クウェート・ジブチ大使館公式サイト",
        url: "https://www.djiboutiembassykuwait.net/en/p/index/36",
        status: "confirmed_partial",
        note: "水色・緑・白い三角形・赤い星という図柄構成は実際の国旗画像(dj.svg)で目視確認。各色・星の意味は大使館公式サイト等の検索抜粋による確認にとどまり、「〜とされる」という一般的な解釈の表現を維持した。【2026-12-15追記】マージ前点検でシエラレオネと同様の色見本不一致を再確認。dj.svgの塗り色は#6699ff(やや紫寄りの明るい青)で、既存の「水色」スウォッチ(#38bdf8、シアン寄り)や同スウォッチを使う他国(カザフスタン#00afca系等)の実機国旗と並べて比較したが、シエラレオネの#0000cd(緑成分がほぼ無い濃紺)ほどの乖離はなく、同じ「明るい青系統」の範囲内と判断。公式色規格が確認できない点は同様だが、今回は表示上の誤認を招くほどの差ではないと判断し、ラベルは「水色」のまま変更しない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "アッサル湖の標高と塩分濃度", sourceName: "NASA MODISの検索抜粋", status: "confirmed_partial" },
          { text: "紅海近くの港がエチオピアの物流に重要であること", sourceName: "世界銀行プレスリリースの検索抜粋", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "ジブチ観光局公式サイト",
        url: "https://www.visit-djibouti.com/en/culture/djiboutian-cuisine/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/dj/",
        status: "confirmed",
        note: "UNESCO正式登録は0件(国別一覧本文で確認)。既存のnone_confirmed表示(「登録されている世界遺産はありません」)を使用し、アッサル湖等を暫定リスト段階のまま世界遺産として掲載することはしていない。",
      },
    },
  },
  jm: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第8弾完成候補Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ジャマイカ基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/jamaica/data.html",
        status: "confirmed",
        note: "通貨コードはSIX準拠の二次一覧で照合(confirmed_partial相当)。",
      },
      flagMeaning: {
        sourceName: "ジャマイカ首相府公式サイト",
        url: "https://opm.gov.jm/symbols/national-flag/",
        status: "confirmed_partial",
        note: "黒・金色・緑の斜め十字構成(上下緑・左右黒)は実際の国旗画像(jm.svg)で目視確認。黒の意味について、現在の政府公式説明(強さと創造力)と、かつて一般に流布していた「苦難」という説明を区別し、後者を現行の公式説明として扱わないよう明記した。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "赤・白・青を使わない国旗であること", sourceName: "ジャマイカ情報サービス(JIS)公式サイトの検索抜粋", status: "confirmed_partial" },
          { text: "レゲエの2018年UNESCO無形文化遺産登録", sourceName: "UNESCO無形文化遺産委員会決定(13.COM/10.B.18)の検索抜粋", status: "confirmed_partial", note: "無形文化遺産であり、世界遺産(heritageSites)の件数には含めていない。" },
          { text: "ブルーマウンテンのコーヒー", sourceName: "ジャマイカ観光局公式サイトの検索抜粋", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "ジャマイカ観光局、ジャマイカ情報サービス(JIS)公式サイト",
        url: "https://www.visitjamaica.com/discover-jamaica/cuisine/jamaican-food/",
        status: "confirmed_partial",
        note: "総合品質点検第8弾：長文の分割・括弧整理。料理名、材料、調理法、文化的背景は維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/jm/",
        status: "confirmed_partial",
        note: "登録総数2件を両方掲載(ブルー・アンド・ジョン・クロウ・マウンテンズ、17世紀のポート・ロイヤルの考古遺跡群[2025年登録])。個別UNESCOページの直接取得は失敗し、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  ge: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第8弾完成候補Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ジョージア基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/georgia/data.html",
        status: "confirmed",
        note: "アブハジア自治共和国における憲法上のアブハズ語の公用語規定は、ジョージア議会公式サイトの検索抜粋で確認した(confirmed_partial相当)。地域分類は既存国マスターのasia(アジア)を維持し、変更していない。通貨コードはSIX準拠の二次一覧で照合。",
      },
      flagMeaning: {
        sourceName: "ジョージア議会(国旗法、matsne.gov.ge)",
        url: "https://www.matsne.gov.ge/ka/document/view/4368486?fullscreen=1&impose=parallelEn",
        status: "confirmed_partial",
        note: "白地に赤い大きな十字1つと小さな十字4つという図柄構成(五十字旗、2004年採用)は国旗法本文および実際の国旗画像(ge.svg)で確認。色・十字単独の宗教的な個別対応(特定の聖人等)は法令に規定がなく断定していない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "ジョージア文字の2016年UNESCO無形文化遺産登録", sourceName: "ジョージア観光局公式サイトの検索抜粋", status: "confirmed_partial" },
          { text: "クヴェヴリワイン製法の2013年UNESCO無形文化遺産登録", sourceName: "UNESCO無形文化遺産サイト", url: "https://ich.unesco.org/en/RL/ancient-georgian-traditional-qvevri-wine-making-method-00870", status: "confirmed_partial" },
          { text: "2015年の日本語呼称変更(グルジア→ジョージア)", sourceName: "外務省報道発表の検索抜粋", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "ジョージア観光局公式サイト",
        url: "https://georgia.travel/get-a-taste-of-khachapuri",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/ge/",
        status: "confirmed_partial",
        note: "登録総数4件のうち、代表3件(ムツヘタの歴史的建造物群・上スヴァネティ・コルキスの雨林と湿地)を掲載。個別UNESCOページの直接取得は失敗し、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  sy: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第8弾完成候補Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(シリア基礎データ、2025年人口の新しい公表資料)",
        url: "https://www.mofa.go.jp/mofaj/area/syria/data.html",
        status: "confirmed",
        note: "クルド語は2026年1月16日の大統領令第13号により「国の言語」として承認されたものであり、公用語への追加とは区別して扱った(SANA通信の検索抜粋と外務省資料の双方を踏まえ、原文に近い「国の言語として承認」という表現を採用)。通貨はSYPを維持(2026年1月のデノミ後もコード変更なし)。通貨コードはSIX準拠の二次一覧で照合(confirmed_partial相当)。人口は2025年の世界銀行値(外務省の新しい公表資料)を採用。",
      },
      flagMeaning: {
        sourceName: "シリア人民議会(暫定憲法宣言、2025-03-13)",
        url: "https://syrianassembly.com/en/documents/constitutional-declaration-2025",
        status: "confirmed_partial",
        note: "【最重要・最優先で確認した事項】既存のassets/flags/sy.svgを実際にファイルとして読み込み、かつブラウザでレンダリングして目視確認した結果、現行旗(緑・白・黒の三色、白帯に赤い五角の星3つ)と完全に一致していることを確認した。旧旗(赤・黒・白に緑の星2つ)が残っている形跡はなく、図鑑説明と国旗画像の不一致は発生していない。国旗・他モードの画像変更は一切不要だった。図柄の法的規定(緑・白・黒の三色、赤い星3つ)は暫定憲法宣言第6条本文で確認したが、各色・星単独の象徴的な意味は同条に規定がなく、「複数の説明があり、現在の暫定憲法宣言では個々の意味を定めていない」という留保を付けた。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "ウマイヤ・モスクの歴史", sourceName: "UNESCO世界遺産リスト(古代都市ダマスカス)の検索抜粋", status: "confirmed_partial" },
          { text: "2026年1月の通貨切替(旧100ポンド→新1ポンド)", sourceName: "SANA通信(大統領令第293号)、ドイツ連邦銀行統計資料の検索抜粋", status: "confirmed_partial" },
          { text: "世界遺産6件の危機遺産としての継続確認", sourceName: "UNESCO国別一覧の検索抜粋", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "国際ガストロノミーアカデミー系サイトの検索抜粋",
        url: "https://intergastronom.org/national-academies/syria/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/sy/",
        status: "confirmed_partial",
        note: "登録総数6件(すべて危機遺産)のうち、代表3件(古代都市ダマスカス・古代都市アレッポ・パルミラの遺跡)を掲載。個別UNESCOページの直接取得は失敗し、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  sg: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第8弾完成候補Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "シンガポール統計局(SingStat)、憲法153A条",
        url: "https://www.singstat.gov.sg/find-data/get-latest-data",
        status: "confirmed",
        note: "人口は2026年6月時点の総人口(永住者・非居住者等を含む)、面積は2026年6月時点の陸地面積。マレー語が「国語」かつ「公用語」の両方の地位を持つこと、英語・標準中国語・マレー語・タミール語が4公用語であることは、憲法153A条の公式検索結果で確認した(本文の直接取得は不可、confirmed_partial相当)。officialLanguagesを[\"マレー語(国語・公用語)\", \"英語・中国語(標準中国語)・タミール語(公用語)\"]とし、マレー語の二重の地位を明示した。",
      },
      flagMeaning: {
        sourceName: "シンガポール国家象徴法(NSA2022)",
        url: "https://sso.agc.gov.sg/Act/NSA2022?ProvIds=Sc1-",
        status: "confirmed_partial",
        note: "赤地・白地の上下二色、白い三日月、白い五つの星という図柄構成は実際の国旗画像(sg.svg)で目視確認(三日月・星とも塗り色は白)。各色・図柄の意味は国家象徴法の検索結果による確認にとどまる。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "国語マレー語と4公用語の関係", sourceName: "憲法153A条の検索結果", status: "confirmed_partial" },
          { text: "ホーカー文化の2020年UNESCO無形文化遺産登録", sourceName: "UNESCO無形文化遺産サイト", url: "https://ich.unesco.org/en/RL/hawker-culture-in-singapore-community-dining-and-culinary-practices-in-a-multicultural-urban-context-01568", status: "confirmed_partial" },
          { text: "2026年6月時点の面積745.1km²", sourceName: "シンガポール統計局(SingStat)最新データ", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "シンガポール政府観光局公式サイト",
        url: "https://www.visitsingapore.com/things-to-do/dining/local-food-and-drinks/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/sg/",
        status: "confirmed_partial",
        note: "登録総数1件(シンガポール植物園)を掲載。個別UNESCOページの直接取得は失敗したが、検索結果にページ本文相当の記述が表示されたため、それによる確認を行った(国別一覧照合のみの他国よりやや強いが、直接取得には至っていないためconfirmed_partialのまま維持)。",
      },
    },
  },
  zw: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第8弾完成候補Ver.3)", status: "confirmed_partial", note: "総合品質点検第8弾：国名の由来は豆知識のより具体的な説明で維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。" },
      basicInfo: {
        sourceName: "外務省(ジンバブエ基礎データ、2025年人口の新しい公表資料)、ジンバブエ中央銀行(RBZ)",
        url: "https://www.mofa.go.jp/mofaj/area/zimbabwe/data.html",
        status: "confirmed",
        note: "【重点確認事項】現行通貨は「ジンバブエ・ゴールド」、ISOコードはZWG(2024年7月導入)であることをジンバブエ中央銀行(RBZ)の公式発表、および2026年12月14日付の相場表(PDF、p.1)で確認した。旧コードZWLとは明確に区別し、currencies.codeに誤ってZWLを使用していないことを確認した。米ドル等も使われる複数通貨制度があるため、ZiG/ZWGを唯一の法定通貨であるかのようには記述していない。通貨コードのSIX改訂資料(アメンドメント177号)の検索抜粋も確認したが、原本全行照合とは区別する。",
      },
      flagMeaning: {
        sourceName: "ジンバブエ政府(国家シンボル公式ページ)",
        url: "https://deptcomms.org.zw/national-symbols/",
        status: "confirmed",
        note: "緑・金色・赤・黒・白の7本の横帯、白い三角形、赤い星、ジンバブエ・バードという図柄構成は実際の国旗画像(zw.svg)で目視確認した。国旗の公式説明における赤い星の意味(国際社会への連帯)と、グレート・ジンバブエ遺跡の石彫の鳥に由来する国章レベルの「ジンバブエ・バード」の意味を、別々の独立した項目として区別し、混同しないようにした。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "国名がショナ語の「石の家」に由来すること", sourceName: "在ワシントン・ジンバブエ大使館公式サイトの検索抜粋", status: "confirmed_partial" },
          { text: "ビクトリアの滝をザンビアと共有すること", sourceName: "UNESCO世界遺産リスト(ID 509)", status: "confirmed_partial", note: "共有遺産のため、掲載カードはザンビア側に置き、ジンバブエ側は豆知識でのみ言及する原稿の方針を維持した。" },
          { text: "2024年のZiG/ZWG導入と複数通貨制度", sourceName: "ジンバブエ中央銀行(RBZ)公式発表、SIX改訂資料の検索抜粋", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "ジンバブエ観光情報サイトの検索抜粋",
        url: "https://govisitzimbabwe.com/food-and-drink/zimbabwean-food",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/zw/",
        status: "confirmed_partial",
        note: "登録総数5件のうち、代表3件(グレート・ジンバブエ国立遺跡・マトボの丘群・マナ・プールズ国立公園、サピとチュウォレのサファリ地域)を掲載。ビクトリアの滝はザンビア側に掲載するため、ここには含めていない(5件とは別に、原稿方針どおり豆知識でのみ言及)。個別UNESCOページの直接取得は失敗し、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  ch: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed" },
      introduction: { sourceName: "添付資料(第8弾完成候補Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(スイス基礎データ)、連邦官房(Romansh/Languages公式ページ)",
        url: "https://www.mofa.go.jp/mofaj/area/switzerland/data.html",
        status: "confirmed",
        note: "首都はベルン(連邦都市)とし、既存国マスターの首都欄をそのまま維持した(正式な首都の法的位置付けを独自に断定していない)。【実装追補の指定文を適用】officialLanguagesを[\"ドイツ語・フランス語・イタリア語・ロマンシュ語(国語)\", \"ドイツ語・フランス語・イタリア語(連邦公用語)\"]、officialLanguagesNoteを「ロマンシュ語話者との連邦とのやり取りでは、ロマンシュ語も公用語として扱われる。」とし、連邦官房公式ページ(bk.admin.ch/en/romansh、/en/languages)の本文で4国語と連邦公用語の法的区別を確認した。通貨コードはSIX準拠の二次一覧で照合。【2026-12-15追記】マージ前点検で、officialLanguages配列の2項目に「ドイツ語・フランス語・イタリア語」が重複して表示され、スマートフォンでカードが縦に長くなりすぎるとの指摘を受け修正。officialLanguagesを[\"ドイツ語・フランス語・イタリア語・ロマンシュ語(国語)\"]の1項目にまとめ、officialLanguagesNoteを「連邦の公用語はドイツ語・フランス語・イタリア語の3言語。ロマンシュ語は、ロマンシュ語話者との連邦とのやり取りに限り公用語として扱われる。」に書き直した。(a)4つの国語、(b)独仏伊が連邦公用語であること、(c)ロマンシュ語がロマンシュ語話者との連邦とのやり取りに限り公用語として扱われること、の3点の法的事実はすべて維持しており、出典(連邦官房公式ページ)の内容・結論に変更はない。文章の重複のみを解消した表現上の修正である。【2026-12-15再追記】officialLanguagesNoteの「ロマンシュ語は、ロマンシュ語話者との連邦とのやり取りに限り公用語として扱われる。」という表現が不自然との指摘を受け、「連邦がロマンシュ語話者とやり取りする際は、ロマンシュ語も公用語として扱われる。」に文章のみ修正した。(b)(c)の法的事実・出典(連邦官房公式ページ)の内容は変更していない。",
      },
      flagMeaning: {
        sourceName: "スイス連邦外務省(About Switzerland、国旗公式解説)",
        url: "https://www.aboutswitzerland.eda.admin.ch/en/the-swiss-flag-a-plus-for-the-country",
        status: "confirmed",
        note: "赤地に白い十字、十字の腕の長さが幅の7/6であること、正方形が公式の国旗の形であること(船舶用旗は長方形)は、連邦外務省の公式解説本文で確認した。既存の国旗画像(ch.svg)は、本アプリが198か国共通で採用する4:3のviewBoxで描画されており、公式の正方形比率・7/6の腕の長さの比率を画像自体が厳密に再現しているわけではない(既知の共通事項として全体点検への引き継ぎ事項に記録、新規の問題ではない)。本文の記述自体は、画像の比率とは独立した、公式に規定された国旗の形状に関する正確な事実である。【2026-12-15追記】マージ前点検で、解説文が正方形と説明しているのに実際の表示が4:3の横長である点を指摘され対応。ch.svg(viewBox 0 0 640 480)の白い十字は横棒(x:170-470,y:195-285)・縦棒(x:275-365,y:90-390)の矩形で構成され、どちらもx:80-560・y:0-480の範囲に収まることを確認した上で、図鑑詳細画面に限り、新規CSSクラス(.ency-detail-flag-square、aspect-ratio:1/1; object-fit:cover)をid===\"ch\"の場合のみ付与する一行の条件分岐をjs/encyclopedia.jsに追加した。object-fit:coverは640x480を高さ基準で均等拡大し、左右を80pxずつ均等にトリミングするのみで、十字の形状を歪めたり切断したりしない(上記座標範囲により確認)。共有SVG本体・.ency-detail-flagの基本ルール・他画面(国旗クイズ/一覧/プロフィール/謎解き等)の表示は一切変更していない。7/6の腕の長さ比率を画像自体が厳密に再現しているわけではない点(拡大前のSVG自体の精度)は従来どおり全体点検への引き継ぎ事項とする。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        items: [
          { text: "正方形の国旗を持つ国(バチカン市国と並ぶ)", sourceName: "連邦外務省(About Switzerland)公式解説", status: "confirmed_partial" },
          { text: "赤十字の標章がスイス国旗の配色を反転させたものであること", sourceName: "赤十字国際委員会(ICRC)公式サイトの検索抜粋", status: "confirmed_partial" },
          { text: "4国語とロマンシュ語の連邦公用語としての扱いの範囲", sourceName: "連邦官房(Languages)公式ページ", url: "https://www.aboutswitzerland.eda.admin.ch/en/multilingualism", status: "confirmed_partial" },
        ],
      },
      foodCulture: {
        sourceName: "スイス政府観光局公式サイト",
        url: "https://www.myswitzerland.com/ja/experiences/food-and-wine/fondue-experience-switzerland/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/ch/",
        status: "confirmed_partial",
        note: "登録総数13件のうち、代表3件(ベルン旧市街・スイス・アルプス ユングフラウ=アレッチ・レーティシュ鉄道アルブラ線/ベルニナ線と周辺の景観)を掲載。ユングフラウ=アレッチの現行UNESCO dossier番号は1037bisとの情報があるが、既存のURL用ID(1037)は引き続き有効なため、そのまま維持した。個別UNESCOページの直接取得は失敗し、国別一覧・検索抜粋による確認にとどまる。",
      },
    },
  },
  se: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第9弾実装用中間データ)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(スウェーデン基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/sweden/data.html",
        status: "confirmed_partial",
        note: "人口は前回照合の世界銀行2025年値を保持。面積は外務省国別基礎データの掲載値と一致（2026-12-15照合）。原典が概数の場合もその精度を維持。【面積表示について】km2には外務省掲載の原数値のみを登録しており、万km²表記・日本との比較倍率・分数はPR #171の共通処理(formatAreaDisplay/formatAreaRatio)で自動生成される(手入力のdisplay文字列は登録していない)。 面積は外務省の概数。色単独の象徴を断定しない。 白夜・ノーベル賞の個別記事は今回再取得していない。【人口の精度】集計表の千人単位（小数2桁）から換算した概数",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.norden.org/en/information/swedish-flag",
        status: "confirmed_partial",
        note: "資料の裏付けと表現を見直し。個別色の根拠が弱い場合は伝承・一般的解釈として記述(参照した資料: https://www.norden.org/en/information/swedish-flag)",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://www.nobelprize.org/, https://whc.unesco.org/en/statesparties/se, https://visitsweden.com/what-to-do/food-drink/swedish-kitchen/all-about-swedish-fika/, https://visitsweden.com/what-to-do/food-drink/swedish-kitchen/cinnamon-rolls-and-where-get-best-ones/?what_to_do=4257)",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://visitsweden.com/what-to-do/food-drink/recipes/) 総合品質点検第8弾：長文の分割・括弧整理。料理名、材料、調理法、文化的背景は維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/se",
        status: "confirmed_partial",
        note: "UNESCO国別ページの登録総数・区分・代表登録年を再照合（2026-12-15）。登録総数15件(文化13・自然1・複合1)。",
      },
    },
  },
  sd: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第9弾実装用中間データ)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(スーダン基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/sudan/data.html",
        status: "confirmed_partial",
        note: "人口は前回照合の世界銀行2025年値を保持。面積は外務省国別基礎データの掲載値と一致（2026-12-15照合）。原典が概数の場合もその精度を維持。【面積表示について】km2には外務省掲載の原数値のみを登録しており、万km²表記・日本との比較倍率・分数はPR #171の共通処理(formatAreaDisplay/formatAreaRatio)で自動生成される(手入力のdisplay文字列は登録していない)。 駐独スーダン大使館はアラビア語・英語を公用語と記載。紛争下の人口推計に注意。 アラビアゴムの用途・産地と料理の個別記事は今回再取得していない。【人口の精度】集計表の千人単位（小数2桁）から換算した概数",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://sudanembassy-turkiye.net/en/about-sudan/background/",
        status: "confirmed_partial",
        note: "資料の裏付けと表現を見直し。個別色の根拠が弱い場合は伝承・一般的解釈として記述(参照した資料: https://sudanembassy-turkiye.net/en/about-sudan/background/, https://sudanembassy.de/about)",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://sudanembassy.de/about)",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://sudanembassy.jp/country-profile/sudanese-food/, https://visitsudan.org/en/cuisine)",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/sd",
        status: "confirmed_partial",
        note: "UNESCO国別ページの登録総数・区分・代表登録年を再照合（2026-12-15）。登録総数3件(文化2・自然1)。",
      },
    },
  },
  es: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第9弾実装用中間データ)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(スペイン基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/spain/data.html",
        status: "confirmed_partial",
        note: "人口は前回照合の世界銀行2025年値を保持。面積は外務省国別基礎データの掲載値と一致（2026-12-15照合）。原典が概数の場合もその精度を維持。【面積表示について】km2には外務省掲載の原数値のみを登録しており、万km²表記・日本との比較倍率・分数はPR #171の共通処理(formatAreaDisplay/formatAreaRatio)で自動生成される(手入力のdisplay文字列は登録していない)。 赤＝血、黄＝太陽などの俗説は採用しない。 アルハンブラは1984年登録・1994年拡張、ガウディ作品群は1984年登録・2005年拡張。【人口の精度】集計表の千人単位（小数2桁）から換算した概数",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.lamoncloa.gob.es/lang/en/espana/statesymbols/paginas/index.aspx",
        status: "confirmed_partial",
        note: "資料の裏付けと表現を見直し。個別色の根拠が弱い場合は伝承・一般的解釈として記述(参照した資料: https://www.lamoncloa.gob.es/lang/en/espana/statesymbols/paginas/index.aspx, https://administracion.gob.es/en/espanaadmon/comoseorganizaestado/simbolosestado?idioma=es)",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://whc.unesco.org/en/statesparties/es, https://www.mofa.go.jp/mofaj/area/spain/data.html, https://sagradafamilia.org/en/history-of-the-temple?lang=0)",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://www.spain.info/en/recipe/paella/, https://www.spain.info/en/discover-spain/dishes-traditional-cuisine-spain/, https://www.spain.info/es/top/recetas-mas-famosas-gastronomia-espanola/) 総合品質点検第8弾：長文の分割・括弧整理。料理名、材料、調理法、文化的背景は維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/es",
        status: "confirmed_partial",
        note: "UNESCO国別ページの登録総数・区分・代表登録年を再照合（2026-12-15）。登録総数50件(文化44・自然4・複合2)。",
      },
    },
  },
  sr: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第9弾実装用中間データ)", status: "confirmed_partial", note: "総合品質点検第8弾：公用語情報は基本情報と豆知識で維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。" },
      basicInfo: {
        sourceName: "外務省(スリナム基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/suriname/data.html",
        status: "confirmed_partial",
        note: "人口は前回照合の世界銀行2025年値を保持。面積は外務省国別基礎データの掲載値と一致（2026-12-15照合）。原典が概数の場合もその精度を維持。【面積表示について】km2には外務省掲載の原数値のみを登録しており、万km²表記・日本との比較倍率・分数はPR #171の共通処理(formatAreaDisplay/formatAreaRatio)で自動生成される(手入力のdisplay文字列は登録していない)。 料理は現地ツアー事業者・オランダ公共放送の資料も使用。一次政府資料のみではない。【人口の精度】集計表の千人単位（小数2桁）から換算した概数",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://gov.sr/suriname/",
        status: "confirmed_partial",
        note: "資料の裏付けと表現を見直し。個別色の根拠が弱い場合は伝承・一般的解釈として記述(参照した資料: https://gov.sr/suriname/, https://www.amsterdam.nl/nieuws/achtergrond/vlaggen-ketikoti/, https://thefactbook.org/suriname)",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://data.worldbank.org/indicator/AG.LND.FRST.K2, https://whc.unesco.org/en/statesparties/sr, https://www.mofa.go.jp/mofaj/area/suriname/data.html, https://swititours.com/en/surinamese-cuisine/) 総合品質点検第8弾：内陸の熱帯雨林は紹介、保護区と熱帯雨林は世界遺産欄に掲載済み。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://kro-ncrv.nl/programmas/binnenstebuiten/roti-saoto-soep-lekkerste-surinaamse-recepten, https://swititours.com/en/food/, https://swititours.com/en/surinamese-cuisine/) 総合品質点検第8弾：長文の分割・括弧整理。料理名、材料、調理法、文化的背景は維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/sr",
        status: "confirmed_partial",
        note: "UNESCO国別ページの登録総数・区分・代表登録年を再照合（2026-12-15）。登録総数3件(文化2・自然1、2023年にヨーデンサヴァンネ考古遺跡が追加され3件目)。",
      },
    },
  },
  lk: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第9弾実装用中間データ)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(スリランカ基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/srilanka/data.html",
        status: "confirmed_partial",
        note: "人口は前回照合の世界銀行2025年値を保持。面積は外務省国別基礎データの掲載値と一致（2026-12-15照合）。原典が概数の場合もその精度を維持。【面積表示について】km2には外務省掲載の原数値のみを登録しており、万km²表記・日本との比較倍率・分数はPR #171の共通処理(formatAreaDisplay/formatAreaRatio)で自動生成される(手入力のdisplay文字列は登録していない)。 紅茶・左側通行の個別資料は今回再取得していない。【人口の精度】集計表の千人単位（小数2桁）から換算した概数【2026-12-15マージ前品質改善】officialLanguagesを[\"シンハラ語\", \"タミル語\", \"英語(連結語)\"]から[\"シンハラ語(公用語)\", \"タミル語(公用語)\", \"英語(連結語)\"]に修正。スリランカ憲法第4章18条(Wikisource掲載の英訳条文、および司法省Department of Official Language公式ページ)で、シンハラ語とタミル語がともに公用語(Official Language)であり、英語は連結語(link language)と規定されていることを確認した(出典: https://en.wikisource.org/wiki/Constitution_of_Sri_Lanka/Chapter_IV, https://moj.gov.lk/index.php/en/departments-institutes/departments/department-of-official-language)。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.gov.lk/sri-lanka/country-overview",
        status: "confirmed_partial",
        note: "資料の裏付けと表現を見直し。個別色の根拠が弱い場合は伝承・一般的解釈として記述(参照した資料: https://www.gov.lk/sri-lanka/country-overview, https://www.archives.gov.lk/online-exhibits/path-to-freedom/dominion-)【2026-12-15マージ前品質改善】えんじ色(マルーン)の背景の意味を追加調査したが、出典間で見解が一致しなかった(CIA World Factbookはシンハラ人多数派を表すとするが、これは既存の金色ライオン=シンハラ人の説明と重複する。一方でDaily Mirror紙・WorldAtlas等は少数派宗教を表すとしており、政府の統一的な公式見解は確認できなかった)。根拠が不十分なため、創作・断定を避け、マルーン単独の意味についての説明追加は見送った(出典: https://www.cia.gov/the-world-factbook/countries/sri-lanka/flag, https://www.pressreader.com/sri-lanka/daily-mirror-sri-lanka/20190204/282883731960150, https://www.worldatlas.com/articles/what-do-the-colors-and-symbols-of-the-flag-of-sri-lanka-mean.html)。既存の色見本・改行処理・他の色の説明は変更していない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://www.gov.lk/sri-lanka/country-overview) 総合品質点検第8弾：コロンボの商業中心という説明は首都補足に掲載済み。国会所在地は保持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://www.srilanka.travel/culinary-tourism/, https://www.destinationsrilanka.travel/food-in-sri-lanka/) 総合品質点検第8弾：長文の分割・括弧整理。料理名、材料、調理法、文化的背景は維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/lk",
        status: "confirmed_partial",
        note: "UNESCO国別ページの登録総数・区分・代表登録年を再照合（2026-12-15）。登録総数8件(文化6・自然2)。",
      },
    },
  },
  sk: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第9弾実装用中間データ)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(スロバキア基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/slovak/data.html",
        status: "confirmed_partial",
        note: "人口は前回照合の世界銀行2025年値を保持。面積は外務省国別基礎データの掲載値と一致（2026-12-15照合）。原典が概数の場合もその精度を維持。【面積表示について】km2には外務省掲載の原数値のみを登録しており、万km²表記・日本との比較倍率・分数はPR #171の共通処理(formatAreaDisplay/formatAreaRatio)で自動生成される(手入力のdisplay文字列は登録していない)。 丘の特定山脈名は採用しない。 ブラチスラバの市境・料理の個別資料は今回再取得していない。【人口の精度】集計表の千人単位（小数2桁）から換算した概数",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.prezident.sk/en/symbols-and-currency/",
        status: "confirmed_partial",
        note: "資料の裏付けと表現を見直し。個別色の根拠が弱い場合は伝承・一般的解釈として記述(参照した資料: https://www.prezident.sk/en/symbols-and-currency/)",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://slovakia.travel/en/getting-here-by-car, https://www.mofa.go.jp/mofaj/area/slovak/data.html)",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://slovakia.travel/en/things-to-see-and-do/gastronomia/tradition-on-a-plate)",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/sk",
        status: "confirmed_partial",
        note: "UNESCO国別ページの登録総数・区分・代表登録年を再照合（2026-12-15）。登録総数8件(文化6・自然2)。",
      },
    },
  },
  si: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第9弾実装用中間データ)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(スロベニア基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/slovenia/data.html",
        status: "confirmed_partial",
        note: "人口は前回照合の世界銀行2025年値を保持。面積は外務省国別基礎データの掲載値と一致（2026-12-15照合）。原典が概数の場合もその精度を維持。【面積表示について】km2には外務省掲載の原数値のみを登録しており、万km²表記・日本との比較倍率・分数はPR #171の共通処理(formatAreaDisplay/formatAreaRatio)で自動生成される(手入力のdisplay文字列は登録していない)。 公用語の地域例外は追加出典確認対象。 地域公用語・カルスト語源の個別資料は今回再取得していない。【人口の精度】集計表の千人単位（小数2桁）から換算した概数",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.gov.si/en/topics/national-symbols/",
        status: "confirmed_partial",
        note: "資料の裏付けと表現を見直し。個別色の根拠が弱い場合は伝承・一般的解釈として記述(参照した資料: https://www.gov.si/en/topics/national-symbols/, https://www.slovenianconsulate.co.za/index.php/about-slovenia/national-insignia, https://culture.gov.si/en/About_Slovenia)",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://culture.gov.si/en/About_Slovenia, https://whc.unesco.org/en/statesparties/si, https://www.gov.si/en/registries/projects/world-bee-day/about, https://www.gov.si/en/registries/projects/world-bee-day/slovenija-in-cebelarstvo/)",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://www.slovenia.info/en/stories/fragrant-slovenian-holiday-dishes, https://www.slovenia.info/en/stories/a-family-holiday-at-slovenias-tourist-farms, https://www.slovenia.info/en/press-centre/news-of-the-tourism-press-agency/6435-potica-a-truly-sweet-ambassador-of-slovenia)",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/si",
        status: "confirmed_partial",
        note: "UNESCO国別ページの登録総数・区分・代表登録年を再照合（2026-12-15）。登録総数5件(1986年のシュコツィアン洞窟群が最初の登録)。",
      },
    },
  },
  sc: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第9弾実装用中間データ)", status: "confirmed_partial", note: "総合品質点検第8弾：花こう岩とサンゴ礁の島の区別は豆知識で維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。" },
      basicInfo: {
        sourceName: "外務省(セーシェル基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/seychelles/data.html",
        status: "confirmed_partial",
        note: "人口は前回照合の世界銀行2025年値を保持。面積は外務省国別基礎データの掲載値と一致（2026-12-15照合）。原典が概数の場合もその精度を維持。【面積表示について】km2には外務省掲載の原数値のみを登録しており、万km²表記・日本との比較倍率・分数はPR #171の共通処理(formatAreaDisplay/formatAreaRatio)で自動生成される(手入力のdisplay文字列は登録していない)。 地質・料理の個別記事は今回再取得していない。【人口の精度】国別ページの公表値【2026-12-15マージ前品質改善】officialLanguagesのラベルを[\"セーシェル・クレオール語\", \"英語\", \"フランス語\"]から[\"セーシェル・クレオール語(国語)\", \"英語(国語)\", \"フランス語(国語)\"]に修正。セーシェル憲法第4条(SeyLII掲載の現行条文)で、クレオール語・英語・フランス語の3言語が「国語(national languages)」と規定されていることを確認した(出典: https://seylii.org/akn/sc/act/si/1993/38/eng@2025-07-04, https://www.constituteproject.org/constitution/Seychelles_2025)。「公用語」ではなく条文どおり「国語」の表現を採用し、過大な表現にならないようにした。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.statehouse.gov.sc/news/6502/seychelles-celebrates-32nd-constitution-day-with-ceremonial-flag-hoisting-across-three-islands",
        status: "confirmed_partial",
        note: "資料の裏付けと表現を見直し。個別色の根拠が弱い場合は伝承・一般的解釈として記述(参照した資料: https://www.statehouse.gov.sc/news/6502/seychelles-celebrates-32nd-constitution-day-with-ceremonial-flag-hoisting-across-three-islands, https://egov.sc/PressRoom/GovernmentAgencies/natcesym/natcesym.ASPX)",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://whc.unesco.org/en/statesparties/sc, https://www.mofa.go.jp/mofaj/area/seychelles/data.html)",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://seychelles.com/blog-details/15596/highlights/guide-seychelles-most-common-authentic-creole-recipes)",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/sc",
        status: "confirmed_partial",
        note: "UNESCO国別ページの登録総数・区分・代表登録年を再照合（2026-12-15）。登録総数2件(アルダブラ環礁・ヴァレ・ド・メ自然保護区の2件のみ)。",
      },
    },
  },
  gq: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第9弾実装用中間データ)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(赤道ギニア基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/eq_guinea/data.html",
        status: "confirmed_partial",
        note: "人口は前回照合の世界銀行2025年値を保持。面積は外務省国別基礎データの掲載値と一致（2026-12-15照合）。原典が概数の場合もその精度を維持。【面積表示について】km2には外務省掲載の原数値のみを登録しており、万km²表記・日本との比較倍率・分数はPR #171の共通処理(formatAreaDisplay/formatAreaRatio)で自動生成される(手入力のdisplay文字列は登録していない)。 世界遺産0件。暫定リストは登録済み資産に含めない。 外務省は2026年1月の首都移転宣言と、実質的首都機能が引き続きマラボにあることを区別して記載。マスター首都は変更しない。 ペペスープと落花生スープは政府の食文化紹介に基づく。 赤道を挟む島の地理は今回個別資料を再取得していない。【人口の精度】国別ページの公表値【2026-12-15マージ前品質改善】officialLanguagesを[\"スペイン語\", \"フランス語\", \"ポルトガル語\"]から[\"スペイン語(公用語)\", \"フランス語(公用語)\", \"ポルトガル語(公用語)\"]に修正。2012年改正版憲法(constituteproject.org掲載の英訳)でスペイン語・フランス語が公用語と明記され、2010年の政令(Decreto-ley 1/2010)でポルトガル語も公用語に追加されたことを複数の学術・法令アーカイブ資料で確認した(出典: https://www.constituteproject.org/constitution/Equatorial_Guinea_2012, https://axl.cefan.ulaval.ca/afrique/guinee_equat-lois.htm)。ポルトガル語追加の正確な発効年は資料により2010年・2011年の両説があり未確定(2026-12-15時点)。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.guineaecuatorialpress.com/index.php/gobierno",
        status: "confirmed_partial",
        note: "赤道ギニア政府公式サイトおよび在ベネズエラ大使館の国旗・国章解説を確認済み。(参照した資料: https://www.guineaecuatorialpress.com/index.php/gobierno, https://embajada-guineaecuatorial.com.ve/simbolos-patrios/)",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://www.mofa.go.jp/mofaj/area/eq_guinea/data.html)【2026-12-15マージ前品質改善】国の紹介・既存capitalNote・豆知識で首都移転の説明が重複していたため、1件目の豆知識を「2026年1月、ビオコ島のマラボから...」から、モンテ・アレン国立公園の自然に関する新しい項目に差し替えた。大陸部の熱帯雨林保護区にニシローランドゴリラ・チンパンジーが生息することを、IUCN類人猿ポータル・Key Biodiversity Areasファクトシート・ブリストル動物学会/UWEのカメラトラップ調査(2020年、10年ぶりの野生ゴリラ確認)で確認した(出典: https://wiki.iucnapesportal.org/index.php/Monte_Alén_National_Park, https://www.keybiodiversityareas.org/site/factsheet/6381, https://news.mongabay.com/2020/02/camera-traps-confirm-presence-of-lowland-gorillas-in-central-mainland-equatorial-guinea-for-first-time-in-over-a-decade/, https://biaza.org.uk/news/detail/protecting-gorillas-in-monte-aln)。政府・UNESCO等の一次資料は確認できておらず、保全団体・学術機関による情報である点に留意(国立公園の正式名称・保護区面積等の数値は本文中に含めず、生息の事実のみを記載)。首都移転に関する既存の国マスターcapitalNoteは変更していない。",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://www.guineaecuatorialpress.com/index.php/noticias/gastronomia)",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/gq",
        status: "confirmed_partial",
        note: "UNESCO国別ページの登録総数・区分・代表登録年を再照合（2026-12-15）。登録総数0件(2010年に条約締約国となったが、現時点で正式登録された世界遺産は無い。暫定リストへの提案段階)。",
      },
    },
  },
  sn: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第9弾実装用中間データ)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(セネガル基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/senegal/data.html",
        status: "confirmed_partial",
        note: "人口は前回照合の世界銀行2025年値を保持。面積は外務省国別基礎データの掲載値と一致（2026-12-15照合）。原典が概数の場合もその精度を維持。【面積表示について】km2には外務省掲載の原数値のみを登録しており、万km²表記・日本との比較倍率・分数はPR #171の共通処理(formatAreaDisplay/formatAreaRatio)で自動生成される(手入力のdisplay文字列は登録していない)。 セネガル大統領府の国旗解説に基づく。無形文化遺産チェブジェンは世界遺産総数に含めない。 ヤッサ・マフェとサバールの個別資料は今回再取得していない。【人口の精度】国別ページの公表値",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.presidence.sn/fr/presidence/le-drapeau-et-la-devise-du-senegal/",
        status: "confirmed_partial",
        note: "大統領府の公式全文（検索取得）で色・五角星の意味を確認済み。(参照した資料: https://www.presidence.sn/fr/presidence/le-drapeau-et-la-devise-du-senegal/)",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://www.mofa.go.jp/mofaj/area/senegal/data.html)",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "前回の出典に加え今回の資料を追加。国別注記参照。全項目の独立した一次資料確認を意味しない。(参照した資料: https://ich.unesco.org/en/Decisions/16.COM/8.b.36)",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/sn",
        status: "confirmed_partial",
        note: "UNESCO国別ページの登録総数・区分・代表登録年を再照合（2026-12-15）。登録総数7件(文化5・自然2、集計方法によっては越境資産の扱いで件数表記が変動する場合がある)。",
      },
    },
  },
  rs: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第10弾実装用ステージングデータ v4)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(セルビア基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/serbia/data.html",
        status: "confirmed_partial",
        note: "面積は外務省基礎データの77,474km²と一致(2026-12-15照合)。人口は世界銀行2025年値6,549,143人を万人単位(655万人)に丸めて表示。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理(formatAreaDisplay/formatAreaRatio)で自動生成される(手入力のdisplay文字列は登録していない)。",
      },
      flagMeaning: {
        sourceName: "セルビア政府ポータル(国家シンボル)",
        url: "https://www.srbija.gov.rs/tekst/en/130128/national-symbols",
        status: "confirmed_partial",
        note: "赤・青・白の意味は政府紹介として広く知られる一般的な解釈であり、単一の公式解釈と断定していない。国章の双頭のワシ・王冠・盾は図柄の形状説明として記載。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://www.omniglot.com/writing/serbian.htm, https://tesla-museum.org/en/museum/history/, https://ich.unesco.org/en/RL/kolo-traditional-folk-dance-01270",
      },
      foodCulture: {
        sourceName: "セルビア政府観光局",
        url: "https://www.serbia.travel/en/authentic-from-serbia/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/rs",
        status: "confirmed_partial",
        note: "UNESCO国別一覧の登録総数は5件だが、このうち一部はコソボ所在の資産であり、代表例として掲載する3件(ストゥデニツァ修道院/ガムジグラード＝ロムリアーナ/スタリ・ラスとソポチャニ)はいずれもセルビア共和国領内に所在する物件に限定した。コソボ所在資産の帰属表記については今回踏み込まない。",
      },
    },
  },
  kn: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第10弾実装用ステージングデータ v4)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(セントクリストファー・ネービス基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/scn/data.html",
        status: "confirmed_partial",
        note: "面積は外務省基礎データの260km²と一致(2026-12-15照合)。人口は世界銀行2025年値(千人単位公表値を人数換算した概数)46,920人を万人単位(4.7万人)に丸めて表示。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "セントクリストファー・ネービス政府ポータル",
        url: "https://www.gov.kn/national-symbols-03/",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://www.gov.kn/in-skn-key-business-sectors/, https://nia.gov.kn/【2026-12-15マージ前品質改善】1件目の豆知識(「セントクリストファー島はセントキッツ島とも呼ばれる」)が、国の紹介欄に既にある「セントクリストファー島(セントキッツ島)」という表記と重複していたため、面積・人口ともに南北アメリカ大陸最小の主権国家であるという項目に差し替えた。出典: https://easterncaribbean.un.org/en/about/st-kitts-and-nevis(国連)。",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "国民料理(ソルトフィッシュの煮込み)は政府公式サイト、ゴート・ウォーターは観光事業者資料に基づく別の伝統料理として掲載し、重複を避けた。参照した資料: https://www.gov.kn/skn-national-symbols/, https://www.princess.com/en-int/blog/st-kitts-restaurants 総合品質点検第8弾：長文の分割・括弧整理。料理名、材料、調理法、文化的背景は維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/kn",
        status: "confirmed_partial",
        note: "登録総数1件(文化)。",
      },
    },
  },
  vc: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第10弾実装用ステージングデータ v4)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(セントビンセント・グレナディーン基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/svg/data.html",
        status: "confirmed_partial",
        note: "面積は外務省基礎データの390km²と一致(2026-12-15照合)。人口は世界銀行2025年値(概数)99,920人を万人単位に丸めると「約10万人」になる(99,920は厳密には10万人未満)。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "セントビンセント・グレナディーン外務省",
        url: "https://www.foreign.gov.vc/foreign/index.php?Itemid=133&id=90&option=com_content&view=article",
        status: "confirmed_partial",
        note: "青・黄・緑・V字ひし形の意味は政府外務省サイトの公開情報に基づく。「アンティル諸島の宝石」というたとえは旧CIA World Factbookアーカイブ由来の補助的な呼び方であり、政府の公式解釈と同列には扱っていない。参照した資料: https://www.gov.vc/index.php/business/regulations/59-visitors/about-svg/28-the-flag, https://thefactbook.org/saint-vincent-and-the-grenadines/flag",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://uwiseismic.com/island-profiles/st-vincent-and-the-grenadines/, https://www.cambridge.org/core/books/abs/west-indies-before-and-since-slave-emancipation/grenadines/D0FA63F1F5E96FFD8E23AB2399485021, https://www.tobagocays.org/about/",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://www.commonwealthportal.org/country/st-vincent-and-the-grenadines/cultural-insights/cuisine/, https://www.intercontinentalchef.com/cuisines/saint-vincent-and-the-grenadines/",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/vc",
        status: "confirmed_partial",
        note: "登録総数0件(暫定リスト提案段階)。",
      },
    },
  },
  lc: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第10弾実装用ステージングデータ v4)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(セントルシア基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/s_lucia/data.html",
        status: "confirmed_partial",
        note: "面積は外務省基礎データの620km²と一致(2026-12-15照合)。人口は世界銀行2025年値(概数)180,150人を万人単位(18万人)に丸めて表示。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "セントルシア政府公式サイト",
        url: "https://www.govt.lc/stluciaflag",
        status: "confirmed_partial",
        note: "政府説明には「3つの三角形」と「双峰ピトン」の両方の表現があり、三角形の数と実際の山の数(2峰)を一対一に対応させる説明はしていない。【2026-12-15色見本の修正】通関規則等で引用される公式仕様書では、この色は「Cerulean Blue(セルリアンブルー、明るい空色)」と名指しされている(Flags of the World掲載の引用、国旗の塗色がデザイン上の規定(明るい空色)より暗く描かれることが多いという指摘も複数の資料で見られる)。本アプリのSVG素材(assets/flags/lc.svg)の実際の塗り色(#65cfff)は、この「暗く描かれがちな慣行」とは異なり、公式仕様の明るい空色に近い値になっている。従来「青」(#1d4ed8、濃い青)の色見本を割り当てていたが、実際の塗り色・公式仕様のいずれとも乖離が大きいため、より近い既存の色見本「水色」(#38bdf8)に変更した(共通のFLAG_COLOR_SWATCHES辞書・共通JS/CSSは変更していない。既存の「水色」エントリを選び直しただけ)。参照: https://crwflags.com/fotw/Flags/lc.html(公式仕様書の引用)、https://en.wikipedia.org/wiki/Flag_of_Saint_Lucia。govt.lcの説明文自体には色名の明記は確認できなかった。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://stlucia.org/en_uk/discover-saint-lucia/history-culture/, https://stlucia.org/en/places-to-visit/sulphur-springs/, https://www.elibrary.imf.org/view/journals/002/2002/014/article-A001-en.xml",
      },
      foodCulture: {
        sourceName: "セントルシア政府観光局",
        url: "https://stlucia.org/en/things-to-do/creole-cooking-classes/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/lc",
        status: "confirmed_partial",
        note: "登録総数1件(自然)。",
      },
    },
  },
  so: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第10弾実装用ステージングデータ v4)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ソマリア基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/somali/data.html",
        status: "confirmed_partial",
        note: "面積は外務省基礎データの638,000km²と一致(2026-12-15照合)。人口は世界銀行2025年値(概数)19,654,740人を万人単位(1,965万人)に丸めて表示。言語は2012年ソマリア連邦共和国暫定憲法第5条を確認し、ソマリ語を公用語、アラビア語を同条の規定どおり「第二言語」と記載した(「第二公用語」とは明記していない)。参照: https://www.constituteproject.org/constitution/Somalia_2012。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "水色の国連旗由来説と星の五頂点の地域解釈は地域資料・歴史的な解説に基づくもので、政府の単一の公式見解とは区別している。星の5つの頂点については領土主張として扱わず、現在の国境や行政区分を示すものではないことを明記。参照した資料: https://www.igadregion.org/somalia-flag/, https://villasomalia.gov.so/state-symbols/",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://www.fao.org/somalia/news/details/A-Way-of-Life-The-Story-of-An-Enduring-Bond-Between-a-Somali-Camel-Herder-and-His-Camels/en, https://www.fao.org/4/Y1515B/y1515b15.htm【2026-12-15マージ前品質改善】1件目の豆知識が国の紹介欄の「アフリカの角」という説明と重複していたため、ソマリアの豊かな口承詩の伝統(「詩人の国」)に関する項目に差し替えた。出典: https://www.undp.org/somalia/stories/nation-poets(UNDP)。ラアス・ゲール遺跡(岩絵)も代替候補として調査したが、年代推定が資料間で3,000年前〜9,000年前と大きくばらつき、所在地の帰属表記も複雑なため採用を見送った。",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://isacpittsburgh.org/anjero/, https://www.nhs.uk/healthier-families/recipes/bariis-iskukaris/",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/so",
        status: "confirmed_partial",
        note: "登録総数0件(2026-12-15時点で正式登録なし)。",
      },
    },
  },
  sb: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第10弾実装用ステージングデータ v4)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ソロモン諸島基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/solomon/data.html",
        status: "confirmed_partial",
        note: "面積は外務省基礎データの28,900km²と一致(2026-12-15照合)。人口は世界銀行2025年値(概数)838,640人を万人単位(83.9万人)に丸めて表示。【言語について】1978年憲法本文に「英語を公用語とする」という明文の条項は確認できなかったが、裁判所・国会議事規則(Standing Orders)が英語使用を定めていることと、Ethnologue等の複数の参考資料が英語を公用語とみなしていることから「公用語」と記載した。憲法本文に明文の宣言条項があるかどうかは未確定(2026-12-15時点)。ピジン語は公用語ではなく共通語(lingua franca)として記載。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "旧CIA World Factbookアーカイブおよび歴史資料に基づく解説で、政府の単一の公式見解とは区別している。白い5つの星は旗制定当時の五つの島群の解釈であり、現在の州数とは異なることを明記。参照した資料: https://www.thefactbook.org/solomon-islands/flag?edition=2024, https://www.solomonencyclopaedia.net/biogs/E000285b.htm",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://www.mofa.go.jp/mofaj/area/solomon/data.html, https://honiarasummit.sig.gov.sb/about-3",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://www.196flavors.com/solomon-islands-cassava-pudding/, https://www.commonwealthportal.org/country/solomon-islands/cultural-insights/cuisine/",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/sb",
        status: "confirmed_partial",
        note: "登録総数1件(自然)。東レンネルは2013年以降、危機遺産リストにも重複登録されているが、総数1件を二重に数えていない。",
      },
    },
  },
  th: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第10弾実装用ステージングデータ v4)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(タイ基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/thailand/data.html",
        status: "confirmed_partial",
        note: "面積は外務省基礎データの510,000km²と一致(2026-12-15照合)。人口は世界銀行2025年値(概数)71,619,860人を万人単位(7,162万人)に丸めて表示(タイ国内統計の値ではなく第9弾までと同じ世界銀行値を採用)。【言語について】タイ語を国語とする政令(1939年国家慣行通達第9号)はあるが、現行憲法そのものには言語を定める条項が見当たらないとする学術資料があり、「公用語」のタグは付けず「タイ語」とのみ記載した(確定条文は未確認)。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "タイ投資委員会(BOI)",
        url: "https://www.boi.go.th/index.php?page=social_and_culture",
        status: "confirmed_partial",
        note: "赤・白・青の意味は政府系機関の説明に基づく。5本の帯の幅比率(中央の青帯が2倍)は図柄の形状説明として記載し、意味の解釈とは区別。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://ich.unesco.org/en/RL/songkran-in-thailand-traditional-thai-new-year-festival-01719, https://tgp.go.th/en/good-to-know, https://thailand.go.th/guide-book-detail/009_052",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://ich.unesco.org/en/RL/tomyum-kung-01879, https://www.tourismthailand.org/Attraction/bang-nok-khwaek-floating-market",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/th",
        status: "confirmed_partial",
        note: "登録総数9件(2026年の新規登録を含む)。代表例として掲載した3件(古都アユタヤ/スコータイ/ドン・パヤーイェン＝カオ・ヤイ森林群)は1991年・2005年登録の既存物件で、2026年の新規登録物件は含めていない。",
      },
    },
  },
  tw: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第10弾実装用ステージングデータ v4)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "台湾内政部戸籍統計(2025年12月末)",
        url: "https://www.ris.gov.tw/info-liferay/app/channel/newsEnglishDetail/26245250",
        status: "confirmed_partial",
        note: "人口23,299,132人は台湾内政部の2025年12月末戸籍統計の確定値(世界銀行の推計値ではない)。面積は外務省基礎データの36,000km²と一致(2026-12-15照合)。【言語について・2026-12-15訂正】第10弾マージ前品質改善として、台湾文化部(Ministry of Culture)公式ページ(https://www.moc.gov.tw/en/cp.aspx?n=412)を踏まえ再調査した。2019年施行の国家語言発展法第3条は国家語言を「台湾の各固有族群が使用する自然言語および台湾手話」とのみ定義し、特定の言語を名指しで列挙していない(各集団が使い慣れた呼称を尊重するため、との説明)。文化部の公開資料・FAQに基づくと、この定義には中国語(華語/国語)も含まれ、法律上はすべての国家語言が対等に扱われる(特定の言語を法的に「公用語」と定める規定は無い)。以前の記載では「中国語は同法が列挙する国家語言に明示的に含まれない」としていたが、これは誤りであり訂正した(法律は中国語を含むいかなる言語も名指しで列挙していない、というのが正確な実態)。中国語(華語)は政府・教育・ビジネス等で事実上の共通語としての役割を担うが、これは法的地位ではなく社会的実態である。台湾手話は第3条の条文に明示的に名指しされている点で、他の自然言語(台湾語・客家語・先住民族諸語・中国語)とは条文上の扱いがやや異なる。参照: https://www.moc.gov.tw/en/cp.aspx?n=412、国家語言発展法(2019年1月9日公布、法条自体はlaw.moj.gov.tw等で確認)。文化部ページ自体はこのセッションのネットワークアクセス制限により直接取得できず、Web検索で得られた複数の二次資料(学術論文・報道・法令データベースの抜粋引用)を根拠としていた。【2026-12-15出典補強】ユーザーより台湾文化部公式ページ(https://www.moc.gov.tw/en/cp.aspx?n=412)で中国語(華語)も国家語言の対象に含まれることを直接確認した旨の提供を受けた。この内容は上記の二次資料に基づく記載と一致しており、掲載本文(officialLanguages・officialLanguagesNote)の変更は不要と判断した。本セッション自身による当該URLへの直接アクセスは、引き続きネットワーク制限により未実施。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "中華民国総統府(英語版)",
        url: "https://english.president.gov.tw/page/96",
        status: "confirmed_partial",
        note: "赤・青・白・青天白日・12本の光線の意味は総統府公式サイトの解説に基づく。【2026-12-15追記】三民主義との対応関係をマージ前品質改善の一環で再調査した。総統府の解説自体は「青・白・紅の3色が三民主義を表す」という総括的な説明にとどまり、色ごとの一対一対応を明記していない。一方、CIA World FactbookやWorldAtlas等の二次資料では「青=自由・正義・民主(democracy)」「赤=兄弟愛・犠牲・民族主義(nationalism)」「白=平等・率直・民生(livelihood)」という対応が広く引用されているが、今回参照した添付資料(v4)にあった「赤=民生、青=民族、白=民権」という対応は、これらの広く引用される説明と一致せず、根拠が確認できなかったため不採用とした。資料間で色ごとの対応が一致しないため、本アプリでは特定の一対一対応を断定せず、三民主義との結びつきがあることのみを総括的に記載した。参照: https://english.president.gov.tw/page/96, https://www.cia.gov/the-world-factbook/countries/taiwan/flag, https://www.worldatlas.com/articles/what-do-the-colors-and-symbols-of-the-flag-of-taiwan-mean.html",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://www.ysnp.gov.tw/ChildEn/StaticPage/TopograhyKidEn, https://eng.taiwan.net.tw/m1.aspx?sNo=0002040, https://english.ey.gov.tw/Page/878D1F23A9E61177/abfafeac-ad69-44b0-95d3-742b10fbb302",
      },
      foodCulture: {
        sourceName: "台湾観光局(交通部観光署)",
        url: "https://eng.taiwan.net.tw/m1.aspx?sNo=0029001",
        status: "confirmed_partial",
      },
    },
    omittedFields: {
      heritageStatus: "台湾は国連・UNESCO世界遺産条約の枠組み外にあり、世界遺産委員会への正式な登録対象外(not_applicable)。これは「世界遺産が0件であることを確認済み(none_confirmed)」とは意味が異なり、既存スキーマの2値(listed/none_confirmed)のいずれにも当てはまらないため、共通処理・バリデータのスキーマ自体は変更せず、heritageStatusフィールドを意図的に未指定のままにしている。この結果、js/encyclopedia.js のrenderHeritage()は「未確認(heritageStatus未指定)」の既存仕様どおり世界遺産セクション自体を非表示にする(0件や未確認とは断定しない、既存の設計意図に合致する表示)。台湾文化部文化資産局は国内の文化資産を独自に指定しているが、これはUNESCO世界遺産制度とは別の国内制度であり、本フィールドでは扱わない。参照: https://twh.boch.gov.tw/taiwan/index.aspx?lang=ja_jp",
    },
  },
  tj: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第10弾実装用ステージングデータ v4)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(タジキスタン基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/tajikistan/data.html",
        status: "confirmed_partial",
        note: "面積は外務省基礎データの142,600km²と一致(2026-12-15照合)。人口は世界銀行2025年値(概数)10,786,730人を万人単位(1,079万人)に丸めて表示。言語はタジキスタン共和国憲法第2条(1994年制定、2016年改正)を確認し、タジク語を国家語、ロシア語を同条の規定どおり「民族間交流言語」と記載した(英訳によって「international communication」「interethnic communication」と訳が割れているが、タジク語原文はエスニック集団間の意の方が近いとする複数資料に基づき後者を採用)。参照: https://www.wipo.int/wipolex/en/legislation/details/23723, https://en.wikipedia.org/wiki/Constitution_of_Tajikistan。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。 【2026-12-22 言語点検】WIPO Lex掲載・タジキスタン憲法タジク語正文（第2条）：タジク語は国家語、ロシア語は民族間交流言語。政府英訳・露訳の検索掲載条文とも整合。 出典: https://www.wipo.int/wipolex/en/text/498559 / https://www.mfa.tj/en/main/view/70/constitution-of-the-republic-of-tajikistan / https://www.mfa.tj/ru/main/view/70/konstitutsiya-respubliki-tadzhikistan。確認水準: 本文確認。",
      },
      flagMeaning: {
        sourceName: "下記を参照(旧CIA World Factbookアーカイブ)",
        status: "confirmed_partial",
        note: "色・王冠・星の意味は旧World Factbookの解説に基づく歴史的・一般的な解釈として扱い、タジキスタン政府の単一の公式見解とは断定していない。帯の幅比率(白が1.5倍)は外務省資料で確認した形状説明。参照した資料: https://thefactbook.org/tajikistan/flag, https://www.mfa.tj/en/main/tajikistan/state-symbols",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://www.iranicaonline.org/articles/dushanbe/, https://www.mofa.go.jp/mofaj/area/tajikistan/data.html【2026-12-15マージ前品質改善】2件目の豆知識(「パミールは世界有数の高山地帯で、氷河や高地の湖がある」)が、代表的な世界遺産欄のタジク国立公園(パミール山脈)の説明文(「高山、氷河、湖などが広がる広大な自然遺産」)と内容が重複していたため、国内最高峰イスモイル・ソモニ峰(旧称・共産主義峰)に関する項目に差し替えた。出典: https://en.wikipedia.org/wiki/Ismoil_Somoni_Peak(当初、標高・旧名称について政府一次資料は確認できず二次資料に基づくとして報告)。【2026-12-15出典補強】ユーザーよりタジキスタン外務省(https://www.mfa.tj/en/main/tajikistan/general-information)および政府観光開発委員会(https://ctd.tj/en/2023/09/26/tajikistan-the-land-of-diamond-mountains-and-silver-waters/)で標高7,495mと旧称「共産主義峰」が確認できる旨の提供を受けた。掲載本文の数値・旧称はこれらの公式資料の内容と一致しており、変更は不要と判断した。",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://ich.unesco.org/en/state/tajikistan-TJ, https://pycon.tj/en/explore/",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/tj",
        status: "confirmed_partial",
        note: "登録総数5件(文化4・自然1)。シルクロード:ザラフシャン＝カラクム回廊は複数国にまたがる越境資産である。",
      },
    },
  },
  tz: {
    confirmedDate: "2026-12-15",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第10弾実装用ステージングデータ v4)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(タンザニア基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/tanzania/data.html",
        status: "confirmed_partial",
        note: "面積は外務省基礎データの945,000km²と一致(2026-12-15照合)。人口は世界銀行2025年値(概数)70,545,870人を万人単位(7,055万人)に丸めて表示。【言語について】1977年憲法本文には言語に関する明文の条項が見当たらないとする資料があり、「公用語」の法的根拠を確定できていない。スワヒリ語は国語、英語は裁判所・行政・高等教育などで広く使われる実務上の言語として、外務省基礎データの表記に合わせ「国語」「公用語」と記載したが、これは実務上の位置づけであり、憲法上の明文規定ではないことに留意。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "在ローマ・タンザニア大使館",
        url: "https://www.embassyoftanzaniarome.info/about-tanzania/national-symbols",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://www.thefactbook.org/tanzania/country-name, https://www.un.org/en/observances/kiswahili-day【2026-12-15マージ前品質改善】3件目の豆知識が国一覧マスターの既存capitalNote(「商業の中心地はダルエスサラームです」)と重複していたため、ザンジバルのクローブ(丁子)生産の歴史に関する項目に差し替えた(capitalNote自体は変更していない)。出典: https://aramcoworld.com/articles/2021/spice-migrations-cloves、https://wider.unu.edu/publication/determinants-clove-exports-zanzibar(UNU-WIDER)。なお近年の生産量は出典間で数値が一致しないため、本文には具体的な生産量を記載していない。",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://www.thetanzanianguide.com/food-guide/",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/tz",
        status: "confirmed_partial",
        note: "登録総数7件(自然4・文化3)。代表例として自然2件・文化1件を掲載。",
      },
    },
  },
  cz: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第11弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(チェコ基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/czech/data.html",
        status: "confirmed_partial",
        note: "面積はVer.3の78,866km²を継承(外務省基礎データとの今回再照合は未実施)。人口は世界銀行値10,886,878人(Ver.2の原典照合値を継承、今回の再取得なし)を万人単位(1,089万人)に丸めて表示。【言語について】行政手続法(2004年法律第500号)第16条でチェコ語が行政手続の言語と定められていることを確認。憲法・基本権憲章にチェコ語を「公用語」と明記する単独の条項は見当たらないが、同法を法的根拠として「公用語」と記載した。【表示文の簡潔化(2026-12-15)】画面表示用の補足説明を1文に簡潔化し、「憲法本文に単独の公用語条項はない」という補足はメタデータのみに保持した(情報自体は削除していない)。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "チェコ外務省(ダブリン総領事館ページ)",
        url: "https://mzv.gov.cz/dublin/en/about_the_czech_republic/czech_state_symbols/index.html",
        status: "confirmed_partial",
        note: "白・赤がボヘミアの紋章色に由来するという解釈、青い三角形が1920年に追加された経緯、1993年分離後の継承とスロバキアとの関係否定の説明は、いずれもチェコ外務省の解説に基づく。【色見本の再確認(2026-12-15)】実際のSVG(assets/flags/cz.svg)の青(#11457e)は既存スウォッチ「青」より「紺」に数値上近いが、本データでは青い三角形の説明を色ラベルなしの本文(text)として実装しており、色見本(color)を表示する項目は白・赤のみである。したがって現状、色見本の表示自体に不整合は生じておらず、スウォッチの付け替えは不要と判断した。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "1件目はチェコ外務省の解説に基づく。2件目(「ロボット」の語源)は、カレル・チャペックの戯曲『R.U.R.』(1920年発表)を根拠とする複数の独立した資料(NPR、MIT Press、チェコ外務省オタワ掲載記事等)で確認した。プラハの歴史地区に関する項目は、代表的な世界遺産欄(プラハ歴史地区)の説明と内容が重複していたため、本項目に差し替えた。参照した資料: https://mzv.gov.cz/ottawa/en/news_and_events/robot_the_most_famous_czech_word.html 【重複再点検(2026-12-15)】国旗解説(チェコスロバキア分離への言及)と本項目1件目(1993年の分離)の重複を再確認したが、国旗解説側は「青い三角形がスロバキアとの結びつきを示した経緯」、本項目は「国としての分離の事実」であり、説明する対象が異なるため重複とは判断せず、変更は行っていない。",
      },
      foodCulture: {
        sourceName: "チェコ政府観光局",
        url: "https://www.visitczechia.com/en-us/things-to-do/places/gastronomic-tourism/czech-cuisine-and-regional-products/g-czech-cuisine",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/cz/",
        status: "confirmed_partial",
        note: "UNESCO国別一覧の登録総数はVer.2の確認値17件を継承(今回の再取得なし)。代表例として掲載した3件(プラハ歴史地区/チェスキー・クルムロフ歴史地区/テルチ歴史地区)の個別ページURLをVer.3で再確認済み。日本語名称は掲載用表記であり、UNESCO公式の日本語名ではない。",
      },
    },
  },
  td: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第11弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(チャド基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/chad/data.html",
        status: "confirmed_partial",
        note: "面積・人口ともにVer.3の値(1,284,000km²、21,003,705人)を継承。人口は万人単位(2,100万人)に丸めて表示。国一覧マスターの首都表記は「ンジャメナ」だが、Ver.3原本は「ウンジャメナ」と表記しており単なる表記差と判断、マスターの表記を優先した(差分として報告)。【言語について】過去の憲法(1996年・2018年改正版)第9条でフランス語・アラビア語がともに公用語と明記されていることを複数の独立した資料で確認。2023年公布の現行憲法(2025年10月の改正を含む)における該当条文番号は、本セッションのネットワーク制限により一次資料(mjp.univ-perp.fr、extranet.who.int)へ自分自身で直接アクセスして確認することはできなかったが、ユーザーより「Article 10 : les langues officielles sont : le français et l'arabe.」(mjp.univ-perp.fr/constit/td2023.htm、2025年10月8日改正版)の原文引用と、WHO掲載の2023年版憲法PDF(extranet.who.int)との一致が提供された。これに基づき「2023年憲法第10条(2025年10月の改正版においても維持)」と記載した。この条文番号はユーザー提供の原文引用に基づくものであり、本セッション自身による一次資料の直接確認ではない点を記録する。過去の各版(1996年第9条、2018年第9条、2020年版第4条または第5条、2022年暫定憲章第5条)では条文番号が変動しており、2023年版で第10条に変更されたこと自体は版ごとの条文構成の変化として不自然ではない。2025年10月の改正は大統領任期等の統治機構に関するものであり、言語規定(第10条)への影響は確認されていない。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "下記を参照(旧CIA World Factbookの解説)",
        status: "confirmed_partial",
        note: "青・黄・赤の意味は旧World Factbookの解説に基づく歴史的・一般的な解釈として扱い、チャド政府の単一の公式見解とは断定していない。参照した資料: https://www.thefactbook.org/chad/flag?edition=2024&marks=1 【色見本の再確認(2026-12-15)】実際のSVG(assets/flags/td.svg)の青部分は#002664で、既存スウォッチ「青」(#1d4ed8、色差約126)より「紺」(#1e3a8a、色差約52)に数値上近いことを確認し、既存スキーマ内の「紺」ラベルへ変更した(色の意味を表す本文は変更していない)。共通JS・CSS・色見本辞書自体は変更していない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "参照した資料: https://www.thefactbook.org/chad/flag?edition=2022&marks=1, https://whc.unesco.org/en/list/1400/ 【重複再点検(2026-12-15)】豆知識(ルーマニア国旗との類似・ウニアンガ湖群の地下水)と世界遺産欄(ウニアンガ湖群)の記述を再確認したが、豆知識は「国旗の見分けにくさ」という別の切り口であり、世界遺産欄の説明と重複する具体的記述はないと判断し、変更は行っていない。",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "個別文化紹介サイト(補助資料)に基づく。政府の一次資料ではない。参照した資料: https://tchadmaculture.com/en/cuisine/boule/, https://tchadmaculture.com/en/cuisine/daraba/",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/td/",
        status: "confirmed_partial",
        note: "UNESCO国別一覧の登録総数はVer.2の確認値2件を継承(今回の再取得なし)。代表例2件の個別ページURLをVer.3で再確認済み。",
      },
    },
  },
  cf: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第11弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(中央アフリカ基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/car/data.html",
        status: "confirmed_partial",
        note: "面積・人口ともにVer.3の値(623,000km²、5,513,282人)を継承。人口は万人単位(551万人)に丸めて表示。【言語について(2026-12-15再確認)】2023年8月30日公布の現行憲法第1条をFAOLEX(UN/FAO法令データベース、https://faolex.fao.org/docs/pdf/caf233696.pdf)およびペルピニャン大学Digithèque MJP(https://mjp.univ-perp.fr/constit/cf2023.htm)の2つの独立した資料で確認した結果、同条は「サンゴ語を国語とする。公用語はフランス語とサンゴ語である」という趣旨を規定しており、サンゴ語はフランス語と並ぶ公用語かつ国語の両方の地位を持つことが確認できた。これに基づき表記を「サンゴ語(公用語・国語)」に修正した(旧版は「国語」のみとしていたが、公用語としての地位も確認できたため訂正)。【表示文の簡潔化(2026-12-15)】画面表示用の補足説明を1文に簡潔化した(情報自体は削除していない)。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "下記を参照(旧CIA World Factbookの解説)",
        status: "confirmed_partial",
        note: "各色・図柄の意味は旧World Factbookの解説に基づく歴史的・一般的な解釈として扱い、中央アフリカ政府の単一の公式見解とは断定していない。参照した資料: https://thefactbook.org/central-african-republic",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "1件目はサンゴ語の共通語としての役割(学術資料)。2件目は、代表的な世界遺産欄(サンガ三国保護地域)の説明と内容が重複していたため、首都バンギとウバンギ川の位置関係に関する項目に差し替えた。参照した資料: https://academic.oup.com/reference/62328/reference-article-abstract/553800091, https://en.wikipedia.org/wiki/Ubangi_River(地理的位置関係、政府一次資料は確認できず二次資料に基づく)",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "料理文化紹介サイト(補助資料)に基づく。政府の一次資料ではない。参照した資料: https://visiterafriqueunie.com/en/recipes/gozo-koko-sauce-recipe-central-african-republic/, https://cuisineatlas.com/country/central-african-republic/",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/cf/",
        status: "confirmed_partial",
        note: "UNESCO国別一覧の登録総数はVer.2の確認値2件を継承(今回の再取得なし)。マノヴォ＝グンダ・サン・フローリス国立公園の危機遺産継続は2026年の委員会決議(https://whc.unesco.org/en/decisions/?id_decision=9043)で確認。",
      },
    },
  },
  cn: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第11弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "中国国家統計局(2025年末)",
        url: "https://www.stats.gov.cn/english/PressRelease/202602/t20260228_1962661.html",
        status: "confirmed_partial",
        note: "人口1,404,890,000人は中国国家統計局が発表した2025年末の中国本土人口(香港・マカオ・台湾等は含まない)。面積9,600,000km²(外務省基礎データ)とは統計対象範囲が一致しない場合がある点に留意。【言語について】憲法第19条は普通話(標準中国語)の全国的な普及を国の任務と定めるが、条文上「公用語」という用語は使われていない。国家通用言語文字法(2000年10月31日の第9期全国人民代表大会常務委員会第18回会議で制定、2001年1月1日施行)も普通話を「国家通用言語」と位置づけており、学術資料ではこの用語選択が「公用語」宣言を意図的に避けたものだと指摘されている。参照: https://melbourneasiareview.edu.au/chinas-official-common-language-gains-further-strength-against-minority-languages/ 【2026-12-15追加確認】同法は2025年12月27日、第14期全国人民代表大会常務委員会第19回会議で改正され、2026年1月1日に施行された(新華社・人民日報による権威発布、中国社会科学網や共産党員網でも報道)。改正後の条文(第2条)は普通話・規範漢字を「国家の法定の全国共通言語文字」と位置づける表現が追加されたが、「公用語」という用語は改正後も引き続き使われていない。この区別に基づき、本実装では改正前後を通じて「公用語」のタグを付けずに記載した(法律の成立年2000年・最新改正年2025年・最新施行年2026年を区別して記載)。【表示文の簡潔化(2026-12-15)】画面表示用の補足説明を1文に簡潔化し、法改正の日付等の詳細はメタデータのみに保持した(情報自体は削除していない)。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。 【2026-12-22 言語点検】中国商務部・国家通用言語文字法（2025年改正）（第2条・施行情報）：普通話と規範漢字は法定の全国共通言語文字。2026年1月1日施行。旧法は2000年制定、2001年1月1日施行（上海市教育委員会掲載の公布正文）。 出典: https://policy.mofcom.gov.cn/claw/clawContent.shtml?id=104475 / https://edu.sh.gov.cn/yywz_zcfg_flfg/20001030/0015-yywz_1610.html。確認水準: 本文確認。 【2026-12-23 人口・面積点検】中国国家統計局2025年統計公報本文・脚注1、5を確認。対象は本土31省級行政区と軍人で、香港・マカオ・台湾の住民および本土居住外国人を除く。面積の領域定義とは同一と断定しない。",
      },
      flagMeaning: {
        sourceName: "中国政府系サイト(在EU代表部、国務院新聞弁公室)",
        status: "confirmed_partial",
        note: "赤=革命、大きな星=共産党、小さな星=人民という説明は中国政府の公式見解として広く紹介されている。参照した資料: https://eu.china-mission.gov.cn/eng/more/ac/200403/t20040308_8303520.htm, https://english.scio.gov.cn/chinafacts/2017-04/14/content_40621641.htm",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "万里の長城・兵馬俑の各項目が、代表的な世界遺産欄の説明と内容が重複していたため、長城については2012年政府調査による全長21,196.18kmの数値、兵馬俑については1974年の発見経緯にそれぞれ差し替えた(「どの農民が発見したか」は複数資料で見解が分かれるため本文に含めていない)。参照した資料: https://www.bloomberg.com/news/2012-06-05/china-s-great-wall-found-to-measure-more-than-20-000-kilometers.html, https://www.history.com/news/5-things-you-may-not-know-about-the-terra-cotta-army 【重複再点検(2026-12-15)】3件目(北京ダック)は食文化欄と全く同じ説明の繰り返しだったため、「四大発明」(羅針盤・火薬・製紙・印刷術)に関する項目へ差し替えた。四大発明という呼称は16世紀以降に広まった後発的な分類であり、各発明の年代には資料間で幅があることに留意し、本文では断定を避け「とされる」という表現にとどめた。参照した資料: https://en.wikipedia.org/wiki/Four_Great_Inventions, https://www.travelchinaguide.com/intro/focus/inventions.htm",
      },
      foodCulture: {
        sourceName: "北京市・上海市公式サイト",
        status: "confirmed_partial",
        note: "参照した資料: https://english.beijing.gov.cn/beijinginfo/culture/202005/t20200525_1908295.html, https://english.shanghai.gov.cn/en-StudentStories/20240205/075f7fd0d9274c91880b121891163a2e.html 総合品質点検第8弾：長文の分割・括弧整理。料理名、材料、調理法、文化的背景は維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/cn/",
        status: "confirmed_partial",
        note: "UNESCO国別一覧の登録総数はVer.2の確認値61件を継承(今回の再取得なし)。代表例として掲載した3件(万里の長城/秦の始皇帝陵/北京と瀋陽の明・清王朝皇宮)の個別ページURLをVer.3で再確認済み。",
      },
    },
  },
  tn: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第11弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(チュニジア基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/tunisia/data.html",
        status: "confirmed_partial",
        note: "面積はVer.3の163,610km²を継承。人口は世界銀行2025年値12,348,573人を万人単位(1,235万人)に丸めて表示。【言語について】2022年憲法第6条が「アラビア語を公用語とする」と明記していることを複数の独立した資料で確認。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "チュニジア通信社(TAP)",
        url: "https://www.tap.info.tn/en/Portal-Top-News-EN/20706239-tunisian-flag",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "1件目は、代表的な世界遺産欄(カルタゴ遺跡)の説明(「地中海交易で栄えた古代都市と、後のローマ時代の遺跡」)と内容が重複していたため、南部のスター・ウォーズ撮影地としての知名度に関する項目に差し替えた。参照: https://www.thenationalnews.com/lifestyle/travel/a-tour-of-tunisia-s-star-wars-sets-1.809080。2件目のハリッサ(UNESCO無形文化遺産)は世界遺産(有形)とは別制度であることを本文中で明記済み(Ver.3から継承)。",
      },
      foodCulture: {
        sourceName: "チュニジア政府観光局",
        url: "https://www.discovertunisia.com/uk/en/treat-your-taste-buds-in-tunisia",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/tn/",
        status: "confirmed_partial",
        note: "UNESCO国別一覧の登録総数はVer.2の確認値10件を継承(今回の再取得なし)。代表例として掲載した3件(カルタゴ遺跡/エル・ジェムの円形闘技場/チュニス旧市街)の個別ページURLをVer.3で再確認済み。",
      },
    },
  },
  cl: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第11弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(チリ基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/chile/data.html",
        status: "confirmed_partial",
        note: "面積はVer.3の756,000km²を継承。人口は世界銀行2025年値19,859,921人を万人単位(1,986万人)に丸めて表示。【言語について】現行の1980年憲法(2024年改正版まで)にスペイン語を公用語と定める明文規定は見当たらないとする複数の資料を確認。2022年7月4日付の新憲法草案(constituteproject.org掲載の英訳、第12条)は「国家は多言語国家であり、公用語はスペイン語である。先住民族言語はその民族の領域および人口密集地域において公用語としての地位を持つ」と明記していたが、2022年9月の国民投票で否決され発効していない。本実装ではこの経緯を踏まえ、現行有効な規定ではないため「公用語」のタグを付けずに記載した。参照: https://constituteproject.org/constitution/Chile_2022D?lang=en。【表示文の簡潔化(2026-12-15)】画面表示用の補足説明を1文に簡潔化し、否決された新憲法草案の経緯等の詳細はメタデータのみに保持した(情報自体は削除していない)。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "チリ政府公式サイト",
        url: "https://www.gob.cl/en/our-country/",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "2件目(ラパ・ヌイのモアイ)が、代表的な世界遺産欄(ラパ・ヌイ国立公園)の説明と内容が重複していたため、南北約4,270kmに及ぶ「世界で最も南北に長い国」という地理的特徴に関する項目に差し替えた。参照: https://bigthink.com/strange-maps/how-long-is-chile/(数値は資料により4,270〜4,620kmの幅があり、最も広く引用される4,270kmを採用)。【重複再点検(2026-12-15)】1件目(北部乾燥〜南部寒冷の気候差)は、紹介文の「地域によって景観が大きく異なる」という記述と主題が近いと再確認し、経済統計に基づく「世界有数の銅生産国」という項目に差し替えた。米国地質調査所(USGS)2024年値ではチリの世界シェアは約24%、チリ銅公社(Cochilco)の2024年値では約23.6%であり、いずれも1983年以降世界最大の生産国との評価が一致している。参照: https://www.usgs.gov/centers/national-minerals-information-center/chile, https://www.mining.com/chile-the-largest-copper-producer-and-the-country-with-the-biggest-reserves-usgs/",
      },
      foodCulture: {
        sourceName: "チリ政府観光局",
        url: "https://chile.travel/en/blog/chilean-cuisine-day-what-does-chile-taste-like/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/cl/",
        status: "confirmed_partial",
        note: "UNESCO国別一覧の登録総数はVer.2の確認値7件を継承(今回の再取得なし)。代表例として掲載した3件(ラパ・ヌイ国立公園/バルパライソ歴史地区/チロエの教会群)の個別ページURLをVer.3で再確認済み。",
      },
    },
  },
  tv: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第11弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ツバル基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/tuvalu/data.html",
        status: "confirmed_partial",
        note: "面積はVer.2から継承の26km²(外務省基礎データ)。人口は世界銀行2025年値9,492人を万人単位(0.9万人)に丸めて表示。Ver.3原本にあった「areaComparisonDisplay: 日本の約1万4500分の1」等の事前計算済み表示文字列は本番へ転記していない(PR #171の共通処理がkm2の原数値から自動生成するため)。【言語について】裁判所ではツバル語・英語の両方が使われ、国会の議事録はツバル語、高等裁判所は英語を原則とするなど役割が分かれているとする複数の資料を確認したが、どちらか一方を「公用語」と明確に優先づける一次資料は確認できなかったため、タグなしで両言語を記載した。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "下記を参照(旧CIA World FactbookとFlags of the World)",
        status: "confirmed_partial",
        note: "9つの星と1997年の意匠復活の経緯を複数の資料で照合。参照した資料: https://www.crwflags.com/fotw/flags/tv.html, https://www.thefactbook.org/tuvalu/flag",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "1件目(面積の日本比較)が基本情報欄の面積表示(PR #171の共通処理で自動生成)と内容が重複していたため、常備軍を持たない国であるという項目に差し替えた。参照: https://cove.army.gov.au/article/kyr-tuvalu-military。2件目(.tvドメイン)はIANA公式資料で確認済み(Ver.3から継承)。",
      },
      foodCulture: {
        sourceName: "下記を参照(補助資料)",
        status: "confirmed_partial",
        note: "一次資料が少ないため、個別の食文化紹介サイトおよびGAFSP(世界食料安全保障プログラム)の市場調査資料を補助的に参照した。政府の公式な食文化紹介ではない。参照した資料: https://www.turecetatradicional.com/en/oceania/tuvalu/, https://www.gafspfund.org/sites/default/files/inline-files/Note%202.%20Multi-country_GAFSP%20SIFWaP%20Tuvalu%20Market%20Study.pdf",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/tv/",
        status: "confirmed_partial",
        note: "UNESCO世界遺産の登録は確認できなかった(2026-12-16確認基準、Ver.2の確認を継承)。暫定リストへの掲載は登録件数に含めていない。",
      },
    },
  },
  dk: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第11弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "デンマーク統計局(2026年11月)",
        url: "https://www.dst.dk/en/Statistik/emner/borgere/befolkning/befolkningstal",
        status: "confirmed_partial",
        note: "人口6,047,010人はデンマーク統計局2026年11月時点の値(自治領グリーンランド・フェロー諸島を除く)。面積43,000km²は外務省基礎データの値を継承。【言語について】1953年憲法に言語を定める条項はなく、デンマーク語を「公用語」と明記する一般的な制定法も存在しない(裁判所法に限定的な言及があるのみ)とする複数の学術資料を確認。本実装では「公用語」のタグを付けずに記載した。【表示文の簡潔化(2026-12-15)】画面表示用の補足説明を1文に簡潔化し、裁判所法への限定的言及等の詳細はメタデータのみに保持した(情報自体は削除していない)。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "デンマーク外務省(denmark.dk)、北欧理事会",
        status: "confirmed_partial",
        note: "ダンネブロの名称・十字の由来・1219年の伝説(史実として未確定)の扱いは、デンマーク政府の公式観光情報サイトおよび北欧理事会の解説に基づく。参照した資料: https://denmark.dk/people-and-culture/dannebrog-800-years, https://www.norden.org/en/information/danish-flag",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "2件目(通貨)は基本情報欄の通貨表示(デンマーク・クローネ)と一部重複する表現だったため、「EU加盟国でありながらユーロを導入していない」という文脈(オプトアウトの特例)を強調する表現に整理した。参照した資料: https://denmark.dk/people-and-culture/dannebrog-800-years, https://european-union.europa.eu/principles-countries-history/eu-countries/denmark_en",
      },
      foodCulture: {
        sourceName: "デンマーク政府観光局",
        url: "https://www.visitdenmark.com/denmark/things-to-do/eat-drink/traditional-danish-food",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/dk/",
        status: "confirmed_partial",
        note: "UNESCO国別一覧の登録総数(Ver.2の確認値13件を継承)には、グリーンランドなどデンマーク王国の自治領に所在する資産が含まれる。代表例として掲載した3件(イェリング墳墓群/クロンボー城/ヴァイキング時代の環状要塞群)はいずれもデンマーク本土に所在する物件に限定した。",
      },
    },
  },
  de: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第11弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "ドイツ連邦統計庁(12月31日時点)",
        url: "https://www.destatis.de/EN/Themes/Society-Environment/Population/Current-Population/Tables/population-by-laender-basis-2022.html",
        status: "confirmed_partial",
        note: "人口83,467,117人・面積357,000km²ともにVer.2の原典照合値を継承(今回の再取得なし)。【言語について】基本法(憲法)自体はドイツ語を公用語と明記していないが、行政手続法(VwVfG)第23条が「官庁用語はドイツ語とする」、裁判所構成法(GVG)第184条が同様に裁判の言語をドイツ語と定めていることを確認。本実装ではこれらの法律を根拠に「公用語」と記載しつつ、基本法自体には明文規定がないことを注記した。参照: https://www.gesetze-im-internet.de/vwvfg/__23.html。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "ドイツ連邦議会(Bundestag)",
        url: "https://www.bundestag.de/services/glossar/bundesflagge-247354",
        status: "confirmed_partial",
        note: "黒・赤・金の歴史的経緯(1848年のドイツ連邦・国民議会での採用、1949年基本法での正式な国旗色としての制定)はBundestag公式解説に基づく。個々の色に対する公式な意味の割り当ては確認できなかったため、3色一体の歴史的経緯としてのみ記載し、色ごとの意味は創作していない(手引き書の明示的な指示に従った)。",
      },
      trivia: {
        sourceName: "ドイツ連邦議会(Bundestag)",
        status: "confirmed_partial",
        note: "参照した資料: https://www.bundestag.de/dokumente/textarchiv/deutsche-einheit-202098, https://www.bundestag.de/en/parliament/symbols/anthem",
      },
      foodCulture: {
        sourceName: "ドイツ政府観光局",
        status: "confirmed_partial",
        note: "参照した資料: https://www.germany.travel/en/experience-enjoy/german-cuisine.html, https://www.germany.travel/en/experience-enjoy/german-bread-and-baked-goods.html",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/de/",
        status: "confirmed_partial",
        note: "UNESCO国別一覧の登録総数はVer.2の確認値55件を継承(今回の再取得なし)。代表例として掲載した3件(ケルン大聖堂/アーヘン大聖堂/バウハウス関連遺産群)の個別ページURLをVer.3で再確認済み。",
      },
    },
  },
  tg: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第11弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(トーゴ基礎データ)、世界銀行(人口統計)",
        url: "https://www.mofa.go.jp/mofaj/area/togo/data.html",
        status: "confirmed_partial",
        note: "面積はVer.3の56,790km²を継承。人口は世界銀行2025年値8,591,626人を万人単位(859万人)に丸めて表示。【言語について】2024年公布の現行憲法は公用語の指定自体を法律事項とし憲法本文には明記していないが、国連提出の公式資料でフランス語が公用語とされていることを確認した。エウェ語・カビエ語が国家語として指定された年は資料により1975年・1980年の両説があり、2024年憲法がこれらを明文で規定しているかどうかも確認できなかった(未確認事項)。【表示文の簡潔化(2026-12-15)】画面表示用の補足説明を2文に簡潔化し、指定年の両説併記等の詳細はメタデータのみに保持した(情報自体は削除していない)。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "トーゴ大統領府",
        url: "https://presidence.gouv.tg/les-symboles-de-la-republique-togolaise/",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "1件目(国旗デザイナーのポール・アヒー)はトーゴ大統領府の公式解説から継承(デザイナー情報は豆知識に集約し、国旗解説本文からは分離)。2件目は、代表的な世界遺産欄(クタマク)の説明(「バタマリバの土造りの塔状住居」)と内容が重複していたため、国名の由来(トーゴ湖畔の町トーゴヴィル)に関する項目に差し替えた。参照: https://en.wikipedia.org/wiki/Togoville、https://en.wikipedia.org/wiki/Lake_Togo(国名の語義は複数の説があり、政府一次資料による確定的な説明は確認できていない)。",
      },
      foodCulture: {
        sourceName: "トーゴ政府観光局",
        url: "https://togotourisme.tg/detailsite?slug=specialites-culinaires&type=activite",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/tg/",
        status: "confirmed_partial",
        note: "UNESCO国別一覧の登録総数はVer.2の確認値1件を継承(今回の再取得なし)。クタマクはベナンと共有する越境資産である。",
      },
    },
  },
  do: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第12弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ドミニカ共和国基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/dominican_r/data.html",
        status: "confirmed_partial",
        note: "面積・人口ともに添付資料の値(48,442km²、11,520,000人)を継承。人口は万人単位(1,152万人)に丸めて表示。首都表記「サントドミンゴ」、英名、地域、国旗パスを現行マスター(js/countries.js)と直接照合し完全一致を確認。【言語について】憲法第5条がスペイン語を公用語と定める(一般に広く知られた事実、ドミニカ共和国憲法の標準的な記載)。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "旧CIA World Factbookのアーカイブ",
        url: "https://archive.govglance.org/factbook/the-dominican",
        status: "confirmed_partial",
        note: "青・赤・白・紋章の一般的な解釈。法的に定められた色の象徴とは区別する。【色見本の再確認(2026-12-16)】実際のSVG(assets/flags/do.svg)の青部分(#002d62)は既存スウォッチ「青」(#1d4ed8、色差約126)より「紺」(#1e3a8a、色差約52)に数値上近いことを確認し、第11弾チャドと同様の基準で既存スキーマ内の「紺」ラベルへ変更した(色の意味を表す本文は変更していない。共通JS・CSS・色見本辞書自体は変更していない)。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "メレンゲ: https://ich.unesco.org/en/state/dominican-republic-DO (UNESCO無形文化遺産)。バチャータ: https://ich.unesco.org/en/decisions/14.COM/10.B.10 (UNESCO登録決定)。",
      },
      foodCulture: {
        sourceName: "ドミニカ共和国政府観光局 FAQ",
        url: "https://www.godominicanrepublic.com/travel/faqs",
        status: "confirmed",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/do",
        status: "confirmed_partial",
        note: "国別登録総数1件(添付資料の確認値を継承)。掲載1件(サントドミンゴの植民都市)の個別ページ(https://whc.unesco.org/en/list/526/)を添付資料作成時に確認済み。",
      },
    },
  },
  dm: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第12弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ドミニカ国基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/c_dominica/data.html",
        status: "confirmed_partial",
        note: "面積・人口ともに添付資料の値(750km²、66,000人)を継承。人口は万人単位(6.6万人)に丸めて表示。国ID・国名・英名・首都・地域・国旗パスを現行マスターと直接照合し完全一致を確認。【言語について】英語を公用語として記載(ドミニカ国憲法令(Dominica Constitution Order 1978)の枠組み・政府の公的使用に基づく、既存データセットの他の旧英領カリブ諸国(セントルシア・セントビンセント等)と同様の扱い)。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "ドミニカ国政府 国旗解説",
        url: "https://dominica.gov.dm/about-dominica/national-symbols/national-flag",
        status: "confirmed",
        note: "緑・黄・黒・白・赤・三色の十字・国鳥と星の意味はすべて政府公式解説に基づく。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "カリナゴの文化: https://discoverdominica.com/kalinago/ (ドミニカ国観光局)。奄美大島ほどの島: 外務省基礎データの面積値に基づく編集部の比較(https://www.mofa.go.jp/mofaj/area/c_dominica/data.html)。【重複再点検(2026-12-16)】この項目は基本情報の面積数値の単純な言い換えではなく、奄美大島という具体的な比較対象を挙げる独自の情報と判断し、変更していない。",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "カラルー: https://discoverdominica.com/taste-the-island/ (ドミニカ国観光局、確認済み)、https://www.cbiu.gov.dm/wp-content/uploads/2022/03/Dominica-Country-Guide.pdf (ドミニカ国政府ガイド、検索抜粋のため国民食との断定は避ける)。ベイクスと塩漬け魚: https://discoverdominica.com/taste-the-island/",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/dm",
        status: "confirmed_partial",
        note: "国別登録総数1件(添付資料の確認値を継承)。掲載1件(モルヌ・トロワ・ピトン国立公園)の個別ページ(https://whc.unesco.org/en/list/814/)を添付資料作成時に確認済み。",
      },
    },
  },
  tt: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第12弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(トリニダード・トバゴ基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/trinidad/data.html",
        status: "confirmed_partial",
        note: "面積・人口ともに添付資料の値(5,130km²、1,367,000人)を継承。人口は万人単位(137万人)に丸めて表示。国名・英名・地域・国旗パスを現行マスターと照合し完全一致を確認。首都表記は、マスター「ポートオブスペイン」に対し添付資料は「ポート・オブ・スペイン」(中黒あり)で、単なる表記差のためマスターの表記を優先し、ここに報告する(マスターは変更していない)。【言語について】英語を公用語として記載(他の旧英領カリブ諸国と同様の扱い)。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "トリニダード・トバゴ大統領府 国の象徴",
        url: "https://otp.tt/trinidad-and-tobago/national-emblems/",
        status: "confirmed",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "スティールパン発祥の地: https://otp.tt/trinidad-and-tobago/national-emblems/ (2024年の国の楽器指定を含む)。天然アスファルトの湖: https://visittrinidad.tt/things-to-do/sites-attractions/la-brea-pitch-lake/",
      },
      foodCulture: {
        sourceName: "トリニダード観光局 食文化",
        url: "https://visittrinidad.tt/things-to-do/cuisine/",
        status: "confirmed",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/tt",
        status: "confirmed_partial",
        note: "国別登録総数0件(添付資料の確認値を継承)。暫定リスト・無形文化遺産とは別制度。",
      },
    },
  },
  tm: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第12弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(トルクメニスタン基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/turkmenistan/data.html",
        status: "confirmed_partial",
        note: "面積・人口ともに添付資料の値(488,000km²、7,600,000人)を継承。人口は万人単位(760万人)に丸めて表示。国名・英名・首都・地域・国旗パスを現行マスターと照合し完全一致を確認。【言語について(2026-12-16確認)】WebSearchで独立した複数の資料(constituteproject.org掲載の2016年改正憲法英訳、Wikipedia「Constitution of Turkmenistan」の要約)を確認した結果、憲法はトルクメン語を「国家語(state language)」と定めており、「公用語」に相当する語の明示的な宣言ではない。この区別に基づき「国家語」とタグ付けした(第11弾の中国の扱いと同様の判断)。条文番号は版により異なる(1992年版第13条、2003年改正版同条文を維持、2008年版第14条、2016年版は英訳での条文番号表記に資料間の差異があり特定の番号は記載していない)。トルクメン語・ロシア語の正文のみが権威を持ち、英訳は非公式である点に留意。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "トルクメニスタン政府 国旗の日の大統領メッセージ",
        url: "https://turkmenistan.gov.tm/en/post/5521/president-of-turkmenistan-gurbanguly-berdimuhamedov-congratulated-compatriots-on-the-national-flag-day",
        status: "confirmed",
        note: "緑・月と星・じゅうたん文様・オリーブの枝の象徴を確認。補足: https://cis-legislation.com/document.fwx?rgn=17893 (国旗法英訳の公開部分)、https://turkmenistan.gov.tm/index.php/en/post/514/enshrining-the-flag-of-the-motherland-augments-honour-and-fame-of-the-state (オリーブの枝の由来)。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "アハルテケ馬: https://ich.unesco.org/en/RL/art-of-akhal-teke-horse-breeding-and-traditions-of-horses-decoration-01978 (UNESCO無形文化遺産、2023年登録)。手織りじゅうたん: https://ich.unesco.org/en/state/turkmenistan-TM?info=elements-on-the-lists (UNESCO無形文化遺産、2019年登録)。",
      },
      foodCulture: {
        sourceName: "トルクメニスタン政府 中央アジアの食文化",
        url: "https://turkmenistan.gov.tm/index.php/en/post/57235/central-asia-national-cuisine-peculiarities",
        status: "confirmed",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/tm",
        status: "confirmed_partial",
        note: "国別登録総数5件(添付資料の確認値を継承)。掲載3件(古代メルヴ、クニヤ・ウルゲンチ、ニサのパルティア王国要塞群)の個別ページ(https://whc.unesco.org/en/list/886/, https://whc.unesco.org/en/list/1199/, https://whc.unesco.org/en/list/1242/)を添付資料作成時に確認済み。",
      },
    },
  },
  tr: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第12弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(トルコ基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/turkey/data.html",
        status: "confirmed_partial",
        note: "面積・人口ともに添付資料の値(780,576km²、86,092,168人)を継承。人口は万人単位(8,609万人)に丸めて表示。国名・首都・地域・国旗パスを現行マスターと照合し完全一致を確認。【英名について】マスターの英名「Turkey」は変更していない。国際機関や日本の外務省ではTürkiye表記も使われるが、アプリの英名表示は既存マスターを優先する(表示の追加変更は行っていない)。【言語について】憲法第3条がトルコ語を公用語と定める(広く知られた事実)。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "赤・三日月と星の一般的解釈はトルコ移民管理局 生活ガイド(検索抜粋、https://www.goc.gov.tr/kurumlar/goc.gov.tr/Yayinlar/Yasam-Rehberi/2023/2_ENG_Turkiyede-Yasam-Rehberi-.pdf)に基づき、個別の色の象徴は断定していない。国旗法の沿革(1936年・1983年)はFlags of the World(https://www.crwflags.com/fotw/Flags/tr.html)で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "二つの大陸にまたがる街: https://goturkiye.com/seas/marmara-sea (トルコ政府観光情報)。トルココーヒー: https://ich.unesco.org/en/rl/turkish-coffee-culture-and-tradition-00645 (UNESCO無形文化遺産、2013年登録)。",
      },
      foodCulture: {
        sourceName: "トルコ政府観光情報 南東アナトリア",
        url: "https://goturkiye.com/gastronomy/southeastern-anatolia",
        status: "confirmed",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/tr",
        status: "confirmed_partial",
        note: "国別登録総数22件(添付資料の確認値を継承)。掲載3件(イスタンブール歴史地域、ギョレメ国立公園とカッパドキアの岩窟群、ヒエラポリスとパムッカレ)の個別ページを添付資料作成時に確認済み。",
      },
    },
  },
  to: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第12弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(トンガ基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/tonga/data.html",
        status: "confirmed_partial",
        note: "面積・人口ともに添付資料の値(720km²、104,175人)を継承。人口は万人単位(10.4万人)に丸めて表示。国名・英名・首都・地域・国旗パスを現行マスターと照合し完全一致を確認。【言語について(2026-12-16確認)】WebSearchで複数の資料を確認した結果、トンガ憲法が法律をトンガ語・英語の両方で公布することを定めているという学術論文(University of the South Pacific掲載)の記載は確認できたが、英語を「公用語」と明記する条文は確認できなかった。Ethnologue・Wikiwand等の二次資料は両言語を「公用語」と紹介しているが、見解が完全には一致しない。この不確実性を踏まえ、「(公用語)」のタグを付けずに両言語を記載した。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "赤・白・十字の一般的解釈は旧CIA World Factbook 2024年版アーカイブ(https://www.thefactbook.org/tonga/2024)に基づく。国旗の変更禁止はトンガ憲法第47条の英訳(https://www.constituteproject.org/constitution/Tonga_1988)で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "かぼちゃの輸出: https://www.mofa.go.jp/mofaj/area/tonga/data.html (外務省基礎データ)。ラカラカ: https://ich.unesco.org/en/RL/lakalaka-dances-and-sung-speeches-of-tonga-00072 (UNESCO無形文化遺産)。",
      },
      foodCulture: {
        sourceName: "トンガ観光局 食文化",
        url: "https://www.tongatourism.travel/discover/people-and-culture/food-and-feasting",
        status: "confirmed",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/to",
        status: "confirmed_partial",
        note: "国別登録総数0件(添付資料の確認値を継承)。暫定リスト・無形文化遺産とは別制度。",
      },
    },
  },
  ng: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第12弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ナイジェリア基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/nigeria/data.html",
        status: "confirmed_partial",
        note: "面積・人口ともに添付資料の値(923,773km²、237,520,000人)を継承。人口は億・万人単位(2億3,752万人)に丸めて表示。国名・英名・首都・地域・国旗パスを現行マスターと照合し完全一致を確認。【言語について】憲法(1999年)第55条が国民議会の議事言語を英語(十分な通知があればハウサ語・イボ語・ヨルバ語も可)と定めており、英語が事実上・法律上の公用語として広く扱われている。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "緑・白・デザインの由来はナイジェリア高等弁務官事務所(ケニア、https://nigeriahighcommissionkenya.org/nigeria/symbols および シンガポール、https://nigeriahighcommissionsingapore.org/national-symbols/)の両方で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "ノリウッド: https://www.unesco.org/en/articles/nollywoods-streaming-romance (UNESCO)。首都の移転: https://www.mofa.go.jp/mofaj/area/nigeria/data.html (外務省基礎データ、1991年12月)。",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "ジョロフライス: https://www.nigeriaembromania.gov.ng/nigerias-culinary/ (駐ルーマニア・ナイジェリア大使館)。エグシスープ: https://pmc.ncbi.nlm.nih.gov/articles/PMC9914143/ (Nutrients誌、ナイジェリアの食生活に関するレビュー)。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/ng",
        status: "confirmed_partial",
        note: "国別登録総数2件(添付資料の確認値を継承)。掲載2件(スクルの文化的景観、オスン・オソボ聖林)の個別ページ(https://whc.unesco.org/en/list/938/, https://whc.unesco.org/en/list/1118/)を添付資料作成時に確認済み。",
      },
    },
  },
  nr: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第12弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ナウル基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/nauru/data.html",
        status: "confirmed_partial",
        note: "面積・人口ともに添付資料の値(21.1km²、11,947人)を継承。人口は万人単位(1.2万人)に丸めて表示。極小面積(21.1km²)が万km²丸めで0表示にならないことをformatAreaDisplayの既存処理で確認(km表記のため問題なし)。国名・英名・地域・国旗パスを現行マスターと照合し完全一致を確認。【首都について】マスター(js/countries.js)に既に「ナウルには法律上の首都はなく、ヤレンは事実上の中心地区です。」というcapitalNoteが設定されており、本バッチではこのマスター側の表示をそのまま活用した(追加のcapitalNoteをプロフィール側に設けていない。マスターは変更していない)。【言語について(2026-12-16確認)】WebSearchで複数の資料を確認した結果、ナウル語・英語がともに「公用語」と紹介される二次資料がある一方、法律上の明示規定(憲法第10条とする仏語系学術サイトの記載)は原文で確認できなかった。この不確実性を踏まえ、「(公用語)」のタグを付けずに両言語を記載した。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "ナウル政府 国旗解説",
        url: "https://www.nauru.gov.nr/about-naoero/dei-naoero%27s-stories/the-naoero-flag.aspx",
        status: "confirmed",
        note: "青・黄・星(赤道・12部族)の意味を確認。【色見本の再確認(2026-12-16)】実際のSVG(assets/flags/nr.svg)の青部分(#002170)は既存スウォッチ「青」(#1d4ed8、色差約117)より「紺」(#1e3a8a、色差約47)に数値上近いことを確認し、第11弾チャド・本バッチのドミニカ共和国と同様の基準で既存スキーマ内の「紺」ラベルへ変更した(共通JS・CSS・色見本辞書自体は変更していない)。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "現地の国名: https://www.mofa.go.jp/mofaj/area/nauru/data.html (外務省)、https://www.nauru.gov.nr/about-naoero/the-people.aspx (ナウル政府)。品川区ほどの国: 外務省基礎データの面積値に基づく編集部の比較。",
      },
      foodCulture: {
        sourceName: "Nauru Island 観光情報",
        url: "https://www.nauruisland.org/travel/pacific-island-where-food-tells-story",
        status: "confirmed_partial",
        note: "料理内容は一致。観光情報に基づくため国民食とは断定しない。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/nr",
        status: "confirmed_partial",
        note: "国別登録総数0件(添付資料の確認値を継承)。暫定リスト・無形文化遺産とは別制度。",
      },
    },
  },
  na: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第12弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ナミビア基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/namibia/data.html",
        status: "confirmed_partial",
        note: "面積・人口ともに添付資料の値(824,000km²、3,090,000人)を継承。人口は万人単位(309万人)に丸めて表示。国名・英名・首都・地域・国旗パスを現行マスターと照合し完全一致を確認。【言語について】ナミビア憲法第3条(1)が英語を公用語と明記する(広く知られた事実)。【通貨について(2026-12-16確認)】ナミビア中央銀行(Bank of Namibia)および南アフリカの1933年通貨・為替法(Currency and Exchanges Act)により、ナミビア・ドルは南アフリカ・ランドと1対1で固定され、ランドもナミビア国内で法定通貨として通用することを確認した。既存スキーマに専用の通貨補足(currencyNote)表示欄がなく、共通JS/CSSの変更も今回の範囲外のため、この事実は豆知識(trivia)の3件目として記載した(通貨カード自体のsub表示は変更していない)。参照: https://en.wikipedia.org/wiki/Namibian_dollar, https://en.wikipedia.org/wiki/Common_Monetary_Area。【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。 【2026-12-23の通貨点検】ナミビア中央銀行2025-11-17公表資料第3項（https://www.bon.com.na/CMSTemplates/Bon/Files/bon.com.na/54/54cc1a4e-46d1-4d0a-9279-e59c151b3e68.pdf#page=1）の本文でナミビア・ドルおよび南アフリカ・ランドが法定通貨として併用されることと1対1の固定を確認。以前は豆知識に記載したが、今回ZARを通貨欄にも反映。既存の豆知識は等価関係の説明として残す。NAD/ZARは第2段階SIX原表照合を継承（https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml）。他項目の確認水準は変更しない。",
      },
      flagMeaning: {
        sourceName: "駐ドイツ・ナミビア大使館 国の象徴",
        url: "https://www.namibia-botschaft.de/about-namibia/",
        status: "confirmed",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "1990年の独立: https://www.mofa.go.jp/mofaj/area/namibia/data.html (外務省)。海岸の霧: https://whc.unesco.org/en/list/1430 (UNESCO ナミブ砂海)。通貨のペッグ制: https://en.wikipedia.org/wiki/Namibian_dollar, https://en.wikipedia.org/wiki/Common_Monetary_Area(上記basicInfoノート参照)。",
      },
      foodCulture: {
        sourceName: "UN Tourism ナミビア食文化",
        url: "https://www.untourism.int/africa/african-gastronomy/namibia",
        status: "confirmed",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/na",
        status: "confirmed_partial",
        note: "国別登録総数2件(添付資料の確認値を継承)。掲載2件(トゥウェイフルフォンテーン、ナミブ砂海)の個別ページ(https://whc.unesco.org/en/list/1255/, https://whc.unesco.org/en/list/1430/)を添付資料作成時に確認済み。",
      },
    },
  },
  ni: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第12弾実装用ステージングデータ Ver.3)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ニカラグア基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/nicaragua/data.html",
        status: "confirmed_partial",
        note: "面積・人口ともに添付資料の値(130,370km²、6,910,000人)を継承。人口は万人単位(691万人)に丸めて表示。国名・英名・首都・地域・国旗パスを現行マスターと照合し完全一致を確認。\n\n【言語の根拠条文に関する調査経緯(最終更新2026-12-16)】\n\n(1) 添付の第12弾実装用ステージングデータ(Ver.3)は当初「2025年改正憲法第18条」と記載していた。\n\n(2) 実装時(2026-12-16第1回)、本セッション自身のWebSearchによる独立調査(nicaragua.justia.comの条文一覧、PDBA Georgetown大学憲法データベース、2025年改正に関する複数の報道・学術記事の検索結果)で「第11条」が該当条項とする複数の二次情報が見つかったため、「第11条」に訂正した。\n\n(3) その後(2026-12-16第2回)、ユーザーより、ニカラグア国会公式サイト掲載の官報正文(一次資料)を根拠として、以下の指摘を受けた。\n  - 一次資料URL: https://www.asamblea.gob.ni/assets/constitucion.pdf#page=8\n  - 掲載: La Gaceta, Diario Oficial 第32号、2025年2月18日付、1386ページ(PDF上8ページ目)\n  - 要旨: 「第11条」は2025年改正法(Ley de Reforma Parcial)自身の条文番号(改正法が憲法の特定条項を改める際の、改正法内での通し番号)であり、改正後に再編・一本化された憲法全文(consolidado)における該当条項の番号は「第18条」が正しい。ラマ語を含む沿岸地域6言語もこの第18条に明記されている。\n  - この指摘を受け、表示を「第18条」に訂正した(画面表示用の条文番号自体は第7節の方針により削除し、管理用メタデータにのみ条文番号を記録する)。\n\n(4) 本セッション自身によるこの指摘の検証: 官報PDF本体(asamblea.gob.ni)へのWebFetchは、本セッションのネットワーク制限により今回も直接アクセスできなかった(getaddrinfo ENOTFOUND、過去のnicaragua.justia.com等と同様の制限)。WebSearchによる追加調査では、(a) La Gaceta第32号(2025年2月18日付)がLey No. 1234(2025年1月30日承認の部分改正法)の全文および改正後の憲法全文を掲載したことは複数の報道で確認できた、(b) 「改正法自身の条文番号」と「再編後の憲法全文の条文番号」が異なるという、ユーザー指摘の構造そのものを直接裏付ける一次資料の引用は発見できなかった、(c) 一方で、ある報道(Confidencial)の抜粋には「(2025年改正前の)旧第18条は、国会が特別な功績のある外国人をニカラグア人と認定できる旨を定めた、国籍に関する条項であり、2025年改正でこの条項は削除された」という記述があり、これは本セッションの第1回調査で判明した「(改正前の)第18条は国籍規定であり言語とは無関係」という結論と整合する。ただし、これは「改正前の」第18条についての記述であり、ユーザーが指摘する「改正・再編後の全文における新しい第18条」(条項が大幅に組み替えられた結果、言語規定がこの番号に移動した可能性)を否定するものではなく、両者は矛盾しない。\n\n(5) 結論: ユーザー提供の一次資料引用(官報の号数・日付・ページ)に基づき、条文番号を「第18条」として実装した。ただし本セッション自身はこの一次資料を直接確認できておらず、この訂正はユーザー提供情報に基づくものである(第11弾チャドの事例と同様の取り扱い)。2025年改正以降の追加改正(2025年5月17日付: 国籍に関する第23・25条改正/2025年8月28日付La Gaceta第161号: 第125条改正の第一次承認/2026年9月1日付: ベニス委員会抜粋に記載の追加改正)について、WebSearchで確認できた範囲ではいずれも国籍・選挙制度に関するものであり、言語規定(第18条)に影響する内容は見当たらなかったが、これも一次資料による確認ではなく検索結果の限られた範囲に基づく。\n\n(6) 地域言語の具体的な列挙(英語系クレオール語・ミスキト語・マヤンナ語・ウルワ語・ガリフナ語・ラマ語)は、1987年憲法以来の自治法(Ley 28、第5条:ミスキト・クレオール・スム(マヤンナ・ウルワ)・ガリフナ・ラマ)との整合性が高く、ユーザー指摘により2025年改正後の第18条にもラマ語が明記されているとのことなので、従来「情報源により表記に軽微な差があり完全な一致は確認できていない」としていた留保は解消した。\n\n参照: ユーザー提供の一次資料(asamblea.gob.ni、La Gaceta No.32/2025-02-18/p.1386)、本セッションの補助的検索結果(nicaragua.justia.com、pdba.georgetown.edu、Confidencial、Bloomberg Línea、rm.coe.int等)。\n\n【面積表示について】km2には原数値のみ登録しており、万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "青・白・紋章(5つの火山)・虹と帽子の意味は、ニカラグア国会(https://noticias.asamblea.gob.ni/dia-de-las-banderas/)、教育省(https://www.mined.gob.ni/fiestas-patrias/2024/07/29/el-significado-del-escudo-nacional/)、地理歴史アカデミー(https://www.aghn.edu.ni/simbolos-patrios/)の3資料で確認。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "オメテペ島: https://www.unesco.org/en/mab/ometepe-island (UNESCO生物圏保存地域、世界遺産とは別制度)。エル・グエグエンセ: https://ich.unesco.org/en/RL/el-gegense-00111 (UNESCO無形文化遺産)。",
      },
      foodCulture: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "ガジョ・ピント: https://www.visitanicaragua.com/platillos/gallo-pinto/ (ニカラグア観光局)。ナカタマル: https://embajadadenicaragua.org/pages/gastronomia.php (ニカラグア大使館)、https://www.mapanicaragua.com/en/gastronomia/",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/ni",
        status: "confirmed_partial",
        note: "国別登録総数2件(添付資料の確認値を継承)。掲載2件(レオン・ビエホ遺跡群、レオン大聖堂)の個別ページ(https://whc.unesco.org/en/list/613/, https://whc.unesco.org/en/list/1236/)を添付資料作成時に確認済み。",
      },
    },
  },
  ne: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ニジェール基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/niger/data.html",
        status: "confirmed_partial",
        note: "面積・人口は添付資料の値(1,267,000km²、27,917,830人)を継承。人口は万人単位(2,792万人)に丸めて表示。国ID・国名・英名・首都・地域・国旗パスを現行マスターと直接照合し完全一致を確認。【言語について(2026-12-16確認)】添付資料は2025年再建憲章(官報掲載、第12条照合済みと記載)に基づき「ハウサ語(国語)」「フランス語・英語(業務言語)」としていた。WebSearchによる独立調査でも、2025年3月31日公布の移行憲章(Charte de la Refondation)がハウサ語を国語(national language)、フランス語・英語を業務言語(working languages)と定めた旨を複数の報道(The Cable、TRT Afrika、Global Voices等)で確認し、添付資料の記載と整合することを確認した。一次資料(ニジェール官報)への直接アクセスはネットワーク制限により今回も不可。【面積表示について】km2には原数値のみ登録。万km²表記・日本との比較倍率はPR #171の共通処理で自動生成される(添付資料自身のjapanAreaRatio相当フィールドは使用していない)。 【2026-12-22 言語点検】ニジェール官報2025年3月31日特別号6の第三者公開複製（第12条、p.1917）：ハウサ語は国語、英語・フランス語は作業言語。大統領府は3月26日の採択を掲載。政府サイトのPDF直接取得は未成功。 出典: https://www.scpynl.org/documents/niger-charte-refondation-2025.pdf / https://www.presidence.ne/pages/refondation。確認水準: 官報複製の本文確認・政府サイトで憲章の存在確認。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "オレンジ・白・緑・中央の太陽の意味は旧CIA World Factbookアーカイブ(https://www.thefactbook.org/fields/flag/2024)に基づく一般的解釈。【色見本について(2026-12-16)】添付資料のラベル「オレンジ色」は既存色見本辞書のキー「オレンジ」(色自体は同一)に文字列を合わせ、既存スウォッチを表示させた(共通JS・色見本辞書自体は変更していない)。実際のSVG(assets/flags/ne.svg)のオレンジ(#e05206)・緑(#0db02b)は、既存スウォッチ(オレンジ#f97316、緑#16a34a)と色差約34〜44の範囲で近似。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "国名由来: 一般に知られた地理的事実(ニジェール川)。アガデス: https://whc.unesco.org/en/list/1268/ (UNESCO世界遺産個別ページ)",
      },
      foodCulture: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/ne/",
        status: "confirmed_partial",
        note: "国別登録総数3件(添付資料の確認値、確認日2026-12-15を継承)。本セッション自身はwhc.unesco.orgへの直接アクセスがネットワーク制限により不可のため、添付資料の確認結果とWebSearchでの間接的な言及により妥当性を確認した。",
      },
    },
  },
  jp: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "総務省統計局(人口推計)",
        url: "https://www.stat.go.jp/data/jinsui/",
        status: "confirmed",
        note: "人口122,598,000人(2026年6月1日時点確定値)を万人単位(1億2,260万人)に丸めて表示。面積は既存の面積比較基準377973.68km²(国土地理院公表値)をそのまま使用。【言語について(2026-12-16確認)】WebSearchで複数資料を確認した結果、日本語を公用語と定める法律は存在しないが、裁判所法第74条が裁判での日本語使用を定めており、実務上「事実上の公用語」として扱われるという添付資料の記載と一致した。",
      },
      flagMeaning: {
        sourceName: "内閣府(国旗・国歌)",
        url: "https://www.japan.go.jp/japan/flagandanthem/index.html",
        status: "confirmed",
        note: "1999年の国旗・国歌法による日章旗の法制化を確認。色自体の象徴的意味は同法が定めていない点も明記。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "島の数14,125島: https://www.gsi.go.jp/kihonjohochousa/pressrelease20230228.html (国土地理院、2023年公表)。新幹線: 一般に知られた歴史的事実。和食: https://ich.unesco.org/en/RL/washoku-traditional-dietary-cultures-of-the-japanese-notably-for-the-celebration-of-new-year-00869 (UNESCO無形文化遺産)。",
      },
      foodCulture: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "外務省・UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/jp/",
        status: "confirmed",
        note: "国別登録総数27件(2026年7月26日に「飛鳥・藤原の宮都とその関連資産群」が登録され26→27件に増加)。WebSearchで複数の報道(在日ユネスコ日本政府代表部、外務省、首相官邸)により27件という総数・登録日(2026-07-26)を直接確認した。掲載3件は既存の代表遺産選定方針どおり、知名度の高いものを選定。",
      },
    },
  },
  nz: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ニュージーランド基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/nz/data.html",
        status: "confirmed_partial",
        note: "面積・人口は添付資料の値(270,534km²、5,324,700人)を継承。人口は万人単位(532万人)に丸めて表示。国ID・国名・英名・首都・地域・国旗パスを現行マスターと直接照合し完全一致を確認。【言語について(2026-12-16、添付資料から更新)】添付資料は英語・マオリ語・NZ手話の3言語をいずれも無タグで列挙していた。WebSearchによる独立調査の結果、マオリ語は1987年のMaori Language Act(現Te Ture mō Te Reo Māori 2016)以来、NZ手話は2006年のNew Zealand Sign Language Act以来、いずれも制定法上の公用語である。さらに英語についても、2026年2月19日に国会提出されたEnglish Language Billが同年7月30日に第3読会を通過し、NZ議会の法案追跡ページによれば当初の確認では8月5日裁可・8月6日施行と記録していたが、2026-12-22に公式法令の検索掲載本文（9月16日編集訂正）で8月6日裁可・8月7日施行と確認し訂正した。この結果、現時点(2026-12-16)では英語・マオリ語・NZ手話の3言語がいずれも制定法上の公用語となっているため、添付資料から更新し3言語すべてに「(公用語)」のタグを付けた。なお同法は政府機関・裁判所への新たな運用義務を課すものではなく、既存のマオリ語・NZ手話の法的保護を変更しないことも確認した。 【2026-12-22 言語点検】ニュージーランド法令データベース English Language Act 2026（第2条・第5条、2026年9月16日編集訂正）：公式検索掲載本文は裁可2026年8月6日、施行8月7日。旧メタの5日・6日は修正。英語が公用語。マオリ語法第5条とNZ手話法第6条にも公用語規定。 出典: https://www.legislation.govt.nz/act/public/2026/0049/latest/whole.html / https://www.legislation.govt.nz/act/public/2016/17/en/latest/ / https://www.legislation.govt.nz/act/public/2006/0018/latest/whole.html。確認水準: 公式法令の検索掲載条文確認（英語法の本文ページ直接取得不可）。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "海と空・ユニオンジャック・南十字星の意味はニュージーランド文化遺産省(https://www.mch.govt.nz/our-work/flags-anthems-and-emblems/new-zealand-flag)および1981年国旗法(https://www.legislation.govt.nz/act/public/1981/47/en/latest/sections/DLM52200/)で確認。【色見本について(2026-12-16)】添付資料のラベル「青」を「紺」に変更した。実際のSVG(assets/flags/nz.svg)のユニオンジャック地の紺(#012169/#00247d)は、既存スウォッチ「青」(#1d4ed8、色差約123)より「紺」(#1e3a8a、色差約50)に数値上近いため、第11〜12弾で確立した色差基準の既存スキーマ内相対ラベル付けを適用した(共通JS・色見本辞書自体は変更していない)。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "国旗国民投票: https://www.mch.govt.nz/our-work/flags-anthems-and-emblems/new-zealand-flag (2015-2016年)。キーウィ: 一般に知られた事実。",
      },
      foodCulture: {
        sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)",
        status: "confirmed_partial",
        note: "パブロバの発祥国(NZ/オーストラリア間で係争あり)は断定を避ける表現を維持。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/nz/",
        status: "confirmed_partial",
        note: "国別登録総数3件。WebSearch(World Population Review 2026年版集計)でも3件という総数を確認した。whc.unesco.orgへの直接アクセスは今回もネットワーク制限により不可。",
      },
    },
  },
  np: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ネパール基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/nepal/data.html",
        status: "confirmed_partial",
        note: "面積・人口は添付資料の値(147,000km²、29,618,120人)を継承。人口は万人単位(2,962万人)に丸めて表示。国ID・国名・英名・首都・地域・国旗パスを現行マスターと直接照合し完全一致を確認。【言語について(2026-12-16確認)】WebSearchで2015年憲法第7条を複数資料(nepallaws.com、Wikipedia「Languages with official status in Nepal」)で確認した。第7条(1)がデーヴァナーガリー文字のネパール語を連邦の公用語と定め、第7条(2)が各州に州法で追加の公用語を定める権限を認めている。添付資料の「連邦の公用語」という表記と一致する。官報原文への直接アクセスは今回もネットワーク制限により不可。",
      },
      flagMeaning: {
        sourceName: "ネパール憲法(附則第1)",
        url: "https://nic.gov.np/files/new_files/constitution-of-nepal.pdf",
        status: "confirmed_partial",
        note: "国旗の形状は憲法第7・8・9条と附則第1(作図手順)で確認済み(添付資料のreviewNotesを継承)。色・月・太陽の象徴的な意味については法令に規定がなく、一般的な解釈として紹介。【色見本の再点検(2026-12-16、品質改善ラウンド)】実際のSVG(assets/flags/np.svg)を確認した結果、地色の深紅(#ce0000)に加え、縁取り(stroke属性で描画されており、fill属性のみのgrep調査では見落としていた)が濃紺(#000063)であることを新たに確認した。縁取り色は既存スウォッチ「紺」(#1e3a8a)と色相的に明確に一致する青系であるため(R=G=0でB=99という値は定義上「青」の一種であり、単純なRGBユークリッド距離では「黒」がわずかに近い値を示すが、無彩色の黒とは明確に異なる有彩色である点を優先し、色相に基づき「紺」と判定)、「紺」ラベルで色見本を追加した。深紅色についても、既存辞書に完全一致するキーはないが、最も近い「赤」(#dc2626、色差約56)を用いて色見本を追加した。固有の色名「深紅色」自体は本文の説明に維持しており、情報の欠落はない。共通JS・色見本辞書自体は変更していない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "唯一の形の国旗・附則第1の作図手順: https://nic.gov.np/files/new_files/constitution-of-nepal.pdf。エベレストの標高8,848.86m: 2020年にネパール・中国が共同発表した最新の公式測量値(一般に広く報じられた事実)。",
      },
      foodCulture: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/np/",
        status: "confirmed_partial",
        note: "国別登録総数4件。WebSearch(Wikipedia国別集計表、2025年7月時点)でも4件という総数を確認した。whc.unesco.orgへの直接アクセスは今回もネットワーク制限により不可。",
      },
    },
  },
  no: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ノルウェー基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/norway/data.html",
        status: "confirmed_partial",
        note: "面積・人口は添付資料の値(386,000km²、5,610,870人)を継承。人口は万人単位(561万人)に丸めて表示。面積は外務省値(島嶼等を含む範囲)であり本土のみの値と混同しないこと(添付資料のreviewNotesを継承)。国ID・国名・英名・首都・地域・国旗パスを現行マスターと直接照合し完全一致を確認。【言語について(2026-12-16確認)】WebSearchでノルウェー語(ブークモール・ニーノシュクの2書き言葉がいずれも公式)とサーミ語(1987年サーミ法によりノルウェー語と対等な地位を持つが、適用範囲はサーミ語行政地域に限定、憲法第108条で保護)を確認した。添付資料の記載とおおむね整合するため、構造を維持した。 【2026-12-23 人口・面積点検】外務省の38.6万km²を維持。ノルウェー統計局2026-01-26公表表1では王国384,483km²（本土323,807、スヴァールバル60,299、ヤンマイエン377）。外務省概数の定義は個別明記なしだが既存記録の島嶼込みと整合。統計局値と同一精度・同一時点とは扱わない。https://www.ssb.no/en/natur-og-miljo/areal/statistikk/areal-av-land-og-ferskvatn",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "ノルウェー国会(https://www.stortinget.no/en/In-English/About-the-Storting/the-norwegian-flag/)および北欧協力機構(https://www.norden.org/en/information/norwegian-flag)で確認。【色見本の改善(2026-12-16、品質改善ラウンド)】当初は「赤と白」「青い十字」という複合ラベル(複数色または色+図柄の組み合わせ)のまま文章化し、色見本付き項目が0件だった。実際のSVG(assets/flags/no.svg)の実測色(赤#ed2939、白#fff、十字の紺#002664)を確認した上で、デンマーク国旗との共通配色という元の説明の趣旨(赤と白を対で説明する文脈)を保ったまま、赤・白・紺の3項目に分割し、それぞれに色見本を追加した。分割にあたり、個別の色に新たな象徴的意味を創作することはせず、「ともに」「同じく」という語で元の共同的な説明(赤と白が対でデンマークとの関係を示す)を維持している。紺の色見本は、実測値(#002664)が既存スウォッチ「紺」(#1e3a8a、色差約52)に「青」(#1d4ed8、色差約126)より明確に近いため採用した(第11・12弾で確立した色差基準)。説明文・出典・情報量に変更はない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "フィヨルドの成り立ち: 一般に知られた地学的事実。ノーベル平和賞のオスロ授賞式: 一般に広く知られた事実(アルフレッド・ノーベルの遺言に基づく)。",
      },
      foodCulture: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/no/",
        status: "confirmed_partial",
        note: "国別登録総数8件。WebSearch(Wikipedia国別集計表、2025年7月時点)でも8件という総数を確認した。whc.unesco.orgへの直接アクセスは今回もネットワーク制限により不可。",
      },
    },
  },
  bh: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(バーレーン基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/bahrain/data.html",
        status: "confirmed_partial",
        note: "面積(2025年4月時点、埋め立て等で変動しうる)・人口は添付資料の値(786.8km²、1,600,366人)を継承。人口は万人単位(160万人)に丸めて表示。国ID・国名・英名・首都・地域・国旗パスを現行マスターと直接照合し完全一致を確認。【言語について(2026-12-16、添付資料から更新)】添付資料は「アラビア語」を無タグで記載していた。WebSearchで2002年憲法第2条(複数の政府一次資料、Constitute Project等で確認)がアラビア語を公用語(official language)と明記していることを確認したため、「アラビア語(公用語)」とタグを追加した。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "赤・白・5つの突起の一般的解釈は旧CIA World Factbookアーカイブ(https://www.thefactbook.org/bahrain/2024)およびバーレーン政府アイデンティティガイド(https://bahrainlibrary.com/wp-content/uploads/bl/guides/government-of-bahrain-identity-guideline.pdf)に基づく。国旗法原文は未照合(添付資料のreviewNotesを継承)。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "真珠産業の歴史: 一般に知られた事実。キング・ファハド・コーズウェイ: 一般に知られた事実。",
      },
      foodCulture: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/bh/",
        status: "confirmed",
        note: "国別登録総数3件(カルアト・アル・バーレーン2005年、真珠採取2012年、ディルムンの墳墓群2019年)をWebSearchで直接確認した(Wikipedia「List of World Heritage Sites in Bahrain」等)。whc.unesco.orgへの直接アクセスは今回もネットワーク制限により不可。",
      },
    },
  },
  ht: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(ハイチ基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/haiti/data.html",
        status: "confirmed_partial",
        note: "面積・人口は添付資料の値(27,750km²、11,906,095人)を継承。人口は万人単位(1,191万人)に丸めて表示。国ID・国名・英名・首都・地域・国旗パスを現行マスターと直接照合し完全一致を確認。【言語について(2026-12-16、添付資料から更新)】添付資料は「ハイチ・クレオール語」「フランス語」を無タグで記載していた。WebSearchで1987年憲法第5条(複数資料: Wikisource英訳、WIPO Lex、Georgetown PDBA)が「クレオール語とフランス語は共和国の公用語である」と明記していることを確認したため、両言語に「(公用語)」のタグを追加した。【通貨について(2026-12-16、添付資料のreviewNotesを解消)】添付資料は「参照通貨一覧にはUSDも掲載。主通貨HTGは維持し、USDの扱いは公開前に確認」と未確認事項を残していた。WebSearchで調査した結果、ハイチ中央銀行(BRH)自身の分析は「グールドが唯一の法定通貨」と位置づけており、米ドルは法定通貨ではなく、1989年の銀行口座開設を認める政令により日常的に広く流通・受容されているに過ぎないことを確認した(BRHはむしろこの政令の停止を提言している)。この結果、USDを通貨として追加せず、グールド(HTG)のみを掲載する現状の構造を正式に維持することとした(他国パナマのような法的な複数通貨制度とは異なる)。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "青と赤・中央の国章・標語の意味は旧CIA World Factbookアーカイブ(https://www.thefactbook.org/fields/flag/2024?order=az)に基づく一般的解釈。人種呼称は歴史的背景を踏まえて現代的に表現(添付資料のreviewNotesを継承)。【色見本の改善(2026-12-16、品質改善ラウンド)】当初は「青と赤」という複合ラベル(上下2色の組み合わせ)のまま文章化し、色見本付き項目が0件だった。実際のSVG(assets/flags/ht.svg)を確認し、旗の地色(上部の青、下部の赤)と、中央の国章(紋章)内部の装飾色(黒・緑・茶・金・2種類の近似した青/赤)とを区別した上で、地色の2色(紺#00209f、赤#d21034)を赤・紺の2項目に分割し、それぞれに色見本を追加した。元の説明(フランス三色旗を背景とした独立運動の団結の象徴という、2色をセットで説明する内容)は、「ともに」という語で両項目に維持しており、個別の色への新たな意味の創作は行っていない。紺の色見本は、実測値(#00209f)が既存スウォッチ「紺」(#1e3a8a、色差約45)に「青」(#1d4ed8、色差約78)より近いため採用した。国章・標語の説明文・出典・情報量に変更はない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "1804年の独立: 一般に広く知られた歴史的事実。スープ・ジュム: https://ich.unesco.org/en/RL/soup-joumou-01853 (UNESCO無形文化遺産、2021年登録、添付資料で再確認済み)。",
      },
      foodCulture: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/ht/",
        status: "confirmed",
        note: "国別登録総数1件(国立歴史公園―シタデル、サン・スーシ、ラミエ、1982年登録、1982年以来ハイチ唯一の世界遺産)をWebSearchで直接確認した(Wikipedia「List of World Heritage Sites in Haiti」等)。whc.unesco.orgへの直接アクセスは今回もネットワーク制限により不可。",
      },
    },
  },
  pk: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(パキスタン基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/pakistan/data.html",
        status: "confirmed_partial",
        note: "面積・人口は添付資料の値(796,000km²、255,219,550人)を継承。人口は億・万人単位(2億5,522万人)に丸めて表示。国ID・国名・英名・首都・地域・国旗パスを現行マスターと直接照合し完全一致を確認。【言語について(2026-12-16確認)】WebSearchで1973年憲法第251条を複数資料で確認した。第251条(1)はウルドゥー語を国語(national language)と定め、憲法施行後15年以内(1988年8月)に公的使用のための措置を講じることを求めたが、その期限は実行されないまま経過した。第251条(2)は代替措置が整うまで英語の公的使用を認めている。2015年には最高裁がこの条項の履行を求める判決を出した。添付資料の「ウルドゥー語(国語)」「英語(行政等で使用)」という表記はこの構造と整合するため維持した。",
      },
      flagMeaning: {
        sourceName: "下記を参照",
        status: "confirmed_partial",
        note: "緑・白・三日月・星の一般的解釈はパキスタン外務省(https://mofa.gov.pk/ankara-national-symbols-of-pakistan)に基づく。憲法第251条および2025年官報の国旗形状規定(https://circular.pmd.gov.pk/...)は象徴解釈とは別の、形状規定として照合済み(添付資料のreviewNotesを継承)。【色見本の再点検(2026-12-16、品質改善ラウンド)】添付資料のラベル「濃い緑」は既存色見本辞書に完全一致するキーがない。実際のSVG(assets/flags/pk.svg)の緑(#0c590b、かなり暗い深緑)について、既存スウォッチ全件とのRGBユークリッド距離を再計算したところ、無彩色の「黒」(#111827)が数値上最も近い(色差約71、「緑」#16a34aとの色差約98)という結果になったが、これは非常に暗い色では明度差がユークリッド距離を支配し、色相(緑であること)を正しく反映しない既知の限界である。R=12,G=89,B=11という値は緑が他の成分より明確に優勢な緑系の色であり、黒系の無彩色ではないため、色相の一致を優先し、辞書内で唯一の緑系統である「緑」を採用する判断を維持した(「濃い緑」という元の色合いの説明は本文に残しており、情報の欠落はない)。あわせて、旗竿側の白い帯についても、実測値(#fff)が既存スウォッチ「白」と完全一致するため、新たに「白」の色見本を追加した。共通JS・色見本辞書自体は変更していない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "K2の標高8,611m: 一般に広く知られた事実。モヘンジョダロの都市計画: 一般に広く知られた考古学的事実。",
      },
      foodCulture: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/pk/",
        status: "confirmed",
        note: "国別登録総数6件(モヘンジョダロ、タキシラ、タフティバーイー、ラホール城とシャーラマール庭園、タッタの史跡、ロータス要塞)をWebSearchで直接確認した(Wikipedia「List of World Heritage Sites in Pakistan」等)。whc.unesco.orgへの直接アクセスは今回もネットワーク制限により不可。",
      },
    },
  },
  va: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "バチカン市国政府公式統計",
        url: "https://www.vaticanstate.va/en/state-and-government/general-informations/population.html",
        status: "confirmed",
        note: "居住者882人(2024年末時点)を添付資料のreviewNotesどおり再確認。市国内居住者数であり国籍人口とは区別する。面積0.44km²(独立国中最小)。国ID・国名・英名・首都・地域・国旗パスを現行マスターと直接照合し完全一致を確認。【言語について(2026-12-16確認)】WebSearchで複数資料(Wikipedia「Languages of Vatican City」、在カナダ聖座代表部)を確認した結果、イタリア語はバチカン市国基本法上の明示的な公用語規定はないが法令がイタリア語で公布され日常の業務言語として機能していること、ラテン語は聖座(Holy See)自体の公用語であることを確認し、添付資料の記載と整合することを確認した。",
      },
      flagMeaning: {
        sourceName: "バチカン市国政府公式",
        url: "https://www.vaticanstate.va/en/state-and-government/general-informations/flag.html",
        status: "confirmed_partial",
        note: "【色見本の改善(2026-12-16、品質改善ラウンド)】当初は「黄色と白」「金と銀の鍵」という複合ラベルのまま文章化し、色見本付き項目が0件だった。va.svgを実際にレンダリングして目視確認したところ、紋章部分の2本の鍵が明確に異なる色(金色の鍵と銀色の鍵)で描き分けられていることを確認した(単なる陰影ではなく意図的な塗り分け)ため、黄・白(地色)、金・銀(鍵)の4項目に分割し、それぞれに色見本を追加した。金の鍵が天における権能、銀の鍵が地上における権能を表すという解釈は、バチカンの鍵の紋章(聖ペテロの鍵)に関する広く知られた伝統的な解釈であり、「伝統的には〜と解釈される」という留保を付けて記載した(バチカン市国政府公式サイト自体はこの個別の解釈までは明記していないため、出典ステータスはconfirmed_partial相当の情報として扱う)。元の「金と銀の鍵は聖ペテロに託された天国の鍵を表すとされる」という総括説明は、銀の鍵の項目末尾に維持しており、情報の欠落はない。地色の黄(#ffe000→既存スウォッチ「黄」、色差約29)・鍵の金(#ce9d09→既存スウォッチ「金」、色差約50)はいずれも地色/鍵それぞれ独立した既存スウォッチを使用しており、地色と鍵を混同していない。",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "世界最小の国: 一般に広く知られた事実。国籍と居住の区別: バチカン市国政府公式サイトに基づく(上記basicInfo参照)。世界遺産1984年登録: https://whc.unesco.org/en/list/286/ (UNESCO個別ページ、添付資料で確認済み)。",
      },
      foodCulture: {
        sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)",
        status: "confirmed_partial",
        note: "食文化は周辺地域(ローマ)の例として紹介(添付資料のreviewNotesを継承)。",
      },
      heritageStatus: {
        sourceName: "UNESCO国別一覧",
        url: "https://whc.unesco.org/en/statesparties/va/",
        status: "confirmed",
        note: "国別登録総数2件(バチカン市国1984年登録、ローマ歴史地区と聖座の治外法権施設1980年登録・1990年拡張、いずれも聖座の国別集計であり市国内のみの件数ではない)をWebSearchで直接確認した。whc.unesco.orgへの直接アクセスは今回もネットワーク制限により不可。",
      },
    },
  },
  pa: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "外務省(パナマ基礎データ)",
        url: "https://www.mofa.go.jp/mofaj/area/panama/data.html",
        status: "confirmed_partial",
        note: "面積・人口は添付資料の値(75,517km²、4,571,190人)を継承。人口は万人単位(457万人)に丸めて表示。国ID・国名・英名・首都・地域・国旗パスを現行マスターと直接照合し完全一致を確認。【言語について(2026-12-16、添付資料から更新)】添付資料は「スペイン語」を無タグで記載していた。WebSearchで1972年憲法(2004年改正版)第7条(第1編パナマ国家)がスペイン語を公用語(official language)と定めていることを複数資料(Constitute Project等)で確認したため、「スペイン語(公用語)」とタグを追加した。",
      },
      flagMeaning: {
        sourceName: "パナマ大使館(愛国の象徴)",
        url: "https://www.embassyofpanama.org/patriotic-symbols",
        status: "confirmed",
      },
      trivia: {
        sourceName: "下記を参照",
        status: "confirmed",
        note: "パナマ運河1914年開通: 一般に広く知られた歴史的事実。パナマ地峡の生物地理学的役割: 一般に広く知られた地理・生物学的事実。",
      },
      foodCulture: { sourceName: "添付資料(第13弾実装用ステージングデータ Ver.5)", status: "confirmed_partial" },
      heritageStatus: {
        sourceName: "UNESCO決議・国別一覧",
        url: "https://whc.unesco.org/en/statesparties/pa/",
        status: "confirmed",
        note: "国別登録総数5件、うち2025年に「パナマの植民地時代の地峡横断ルート」として旧登録(パナマ・ビエホと歴史地区)が統合・改称されたことを添付資料のsources.heritageDecision(https://whc.unesco.org/en/decisions/8967/)で確認済み(第47回世界遺産委員会決定47 COM 8B.33)。",
      },
    },
  },
  vu: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "編集部要約", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認(SIX原本未照合)。人口・面積・公用語は下記subfieldsのとおり個別に確認状況が異なる。詳細はsubfieldsを参照。",
        subfields: {
          population: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/vanuatu/data.html", rawValue: 327777, statYear: 2024, note: "外務省基礎データの人口・年を2026-12-15に再照合。掲載値と一致。", status: "confirmed" },
          area: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/vanuatu/data.html", rawValueKm2: 12190, comparisonBasisKm2: 377973.68, note: "外務省基礎データの概数を採用。", status: "confirmed" },
          officialLanguages: { sourceName: "WIPO Lex(バヌアツ共和国憲法 2006年統合版)第3条(1)", url: "https://www.wipo.int/wipolex/en/text/195747", note: "条文原文「The national language of the Republic of Vanuatu is Bislama. The official languages are Bislama, English and French.」を直接確認。ビスラマ語は国語かつ公用語、英語・フランス語は公用語。", status: "confirmed" },
          currencies: { sourceName: "SIXの2026-09-17版に基づく二次一覧(2026-11-18更新)", url: "https://www.iban.com/currency-codes", note: "SIXの2026-09-17版に基づく2026-11-18更新の二次一覧でコード確認。SIX原本XMLは取得不可。 最終確認時も原本URLの取得不可。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.vanuatutourism.com/practical/flag-and-emblem/",
        note: "Vanuatu Tourism(バヌアツ政府観光局)の公式説明に基づく。法定の色の意味を定める条文までは確認していない。",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "下記を参照",
        url: "https://cove.army.gov.au/article/kyr-vanuatu-military ; https://police.gov.vu/about-us/vanuatu-mobile-force",
        status: "confirmed_partial",
      },
      foodCulture: {
        sourceName: "下記を参照",
        url: "https://www.vanuatu.travel/en/about-vanuatu/local-eats",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO世界遺産センター(締約国一覧ページ)",
        url: "https://whc.unesco.org/en/statesparties/vu/",
        note: "国別登録総数1件(UNESCO締約国一覧ページで確認)。個別サイトの説明はUNESCO個別ページの検索抜粋による確認にとどまり、全文の通読は実施していない。",
        status: "confirmed_partial",
        items: [
          { name: "Chief Roi Mata’s Domain", japaneseName: "首長ロイ・マタの地", category: "文化遺産", year: 2008, url: "https://whc.unesco.org/en/list/1280/" },
        ],
      },
    },
  },
  bs: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "編集部要約", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認(SIX原本未照合)。人口・面積・公用語は下記subfieldsのとおり個別に確認状況が異なる。詳細はsubfieldsを参照。",
        subfields: {
          population: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/bahama/data.html", statYear: 2023, note: "外務省基礎データの人口・年を2026-12-15に再照合。掲載値と一致。", status: "confirmed" },
          area: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/bahama/data.html", rawValueKm2: 13880, comparisonBasisKm2: 377973.68, note: "外務省基礎データの概数を採用。", status: "confirmed" },
          officialLanguages: { sourceName: "編集部要約(英語が事実上の公用語という一般的な理解に基づく)", note: "憲法等の一次資料による公用語規定の直接確認は今回実施していない。", status: "confirmed_partial" },
          currencies: { sourceName: "SIXの2026-09-17版に基づく二次一覧(2026-11-18更新)", url: "https://www.iban.com/currency-codes", note: "SIXの2026-09-17版に基づく2026-11-18更新の二次一覧でコード確認。SIX原本XMLは取得不可。 最終確認時も原本URLの取得不可。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.bahamasembdc.org/about/national-symbols/",
        note: "【色見本について(2026-12-16)】添付資料のラベル「アクアマリン色」は既存色見本辞書に存在しないキーのため、既存キー「水色」(#38bdf8)で表示した(共通JS・辞書自体は変更していない)。実測SVG値#08ced6と「水色」のRGB距離は61.2で、辞書内最近傍。正式な色名「アクアマリン」は本文中に既に明記されており、情報の欠落はない。 バハマ大使館の公式説明に基づく。",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "下記を参照",
        url: "https://www.bahamas.com/natural-wonders/inagua-national-park",
        status: "confirmed_partial",
      },
      foodCulture: {
        sourceName: "下記を参照",
        url: "https://www.bahamas.com/blog/5-ways-to-eat-conch-in-the-bahamas",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO世界遺産センター(締約国一覧ページ)",
        url: "https://whc.unesco.org/en/statesparties/bs/",
        note: "国別登録総数0件(UNESCO締約国一覧ページで確認)。登録0件を同ページで確認。",
        status: "confirmed",
      },
    },
  },
  pg: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "編集部要約", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認(SIX原本未照合)。人口・面積・公用語は下記subfieldsのとおり個別に確認状況が異なる。詳細はsubfieldsを参照。",
        subfields: {
          population: { sourceName: "世界銀行データバンク(人口)", url: "https://databank.worldbank.org/reports.aspx?country=PNG&source=2", rawValue: 10762817, statYear: 2025, note: "世界銀行データバンクを出典とし、外務省の概数とは別資料として扱った。", status: "confirmed_partial" },
          area: { sourceName: "世界銀行データバンク", url: "https://databank.worldbank.org/reports.aspx?country=PNG&source=2", rawValueKm2: 462840, comparisonBasisKm2: 377973.68, note: "外務省の概数に代え、国際統計に掲載された総面積を採用。異なる定義・資料を混用しない。", status: "confirmed" },
          officialLanguages: { sourceName: "パプアニューギニア政府 国家教育計画2020-2029 / 2015年報道", url: "https://education.gov.pg/images/nep-final-2021-2029.pdf", note: "2015年の手話公用語化は複数の報道(RNZ、豪州高等弁務官事務所)で裏付けられたが、憲法改正によるものか政府の宣言・施策によるものかは確認できなかった(WebSearchでも断定できず)。候補資料自身も「政府教育計画の本文抽出のみ、PDFページ画像は取得不可」と留保している。断定を避け、添付資料どおりの表現を維持。", status: "confirmed_partial" },
          currencies: { sourceName: "SIXの2026-09-17版に基づく二次一覧(2026-11-18更新)", url: "https://www.iban.com/currency-codes", note: "SIXの2026-09-17版に基づく2026-11-18更新の二次一覧でコード確認。SIX原本XMLは取得不可。 最終確認時も原本URLの取得不可。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.crwflags.com/fotw/flags/pg.html",
        note: "CRW Flags(旗章学の参考サイト)の記載に基づく、一般に流布する解釈。",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "下記を参照",
        url: "https://www.dfa.gov.pg/people-ethnic-groups/",
        note: "【2026-12-16品質改善】重複していた項目「800を超える言語が話される、世界でも特に言語の多様性が豊かな国です。」を差し替え(理由: キャッチコピー「800を超える言語が息づく大地」および紹介文と同じ言語多様性の事実を繰り返していたため、異なる地理的事実に差し替え。)。新項目の出典: Papua New Guinea Tourism Promotion Authority公式サイト / Wikipedia(高さの相互確認)(https://papuanewguinea.travel/natural-landmarks/mount-wilhelm-png/)。",
        status: "confirmed_partial",
      },
      foodCulture: {
        sourceName: "下記を参照",
        url: "https://papuaniugini.org/how-the-land-decides-what-papua-new-guineans-eat/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO世界遺産センター(締約国一覧ページ)",
        url: "https://whc.unesco.org/en/statesparties/pg/",
        note: "国別登録総数1件(UNESCO締約国一覧ページで確認)。個別サイトの説明はUNESCO個別ページの検索抜粋による確認にとどまり、全文の通読は実施していない。",
        status: "confirmed_partial",
        items: [
          { name: "Kuk Early Agricultural Site", japaneseName: "クックの初期農耕遺跡", category: "文化遺産", year: 2008, url: "https://whc.unesco.org/en/list/887/" },
        ],
      },
    },
  },
  pw: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "編集部要約", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認(SIX原本未照合)。人口・面積・公用語は下記subfieldsのとおり個別に確認状況が異なる。詳細はsubfieldsを参照。",
        subfields: {
          population: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/palau/data.html", rawValue: 17695, statYear: 2024, note: "外務省基礎データの人口・年を2026-12-15に再照合。掲載値と一致。", status: "confirmed" },
          area: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/palau/data.html", rawValueKm2: 488, comparisonBasisKm2: 377973.68, note: "外務省基礎データの概数を採用。", status: "confirmed" },
          officialLanguages: { sourceName: "パラオ共和国憲法 第13条第1節", url: "https://www.constituteproject.org/constitution/Palau_1992.pdf", note: "条文原文「The Palauan traditional languages shall be the national languages. Palauan and English shall be the official languages.」を複数の法律データベースで確認。伝統的な言語全般(地域語を含む)は国語、パラオ語と英語は公用語という二層構造。一部の州(アンガウル州の日本語、ソンソロール州・ハトホベイ州のソンソロール語・トビ語)は州レベルで独自の公的地位を持つとされるが、国全体の公用語ではなく州法によるものであり、本欄では扱わない(将来の総点検での検討事項)。", status: "confirmed" },
          currencies: { sourceName: "SIXの2026-09-17版に基づく二次一覧(2026-11-18更新)", url: "https://www.iban.com/currency-codes", note: "SIXの2026-09-17版に基づく2026-11-18更新の二次一覧でコード確認。SIX原本XMLは取得不可。 最終確認時も原本URLの取得不可。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.palaureq.com/the-palau-ship-registry/the-republic-of-palau/the-flag/index.html",
        note: "パラオ政府公式サイト(palaugov.pw)の説明と、独立した別資料(palaureq.com)の説明が一致することを確認。アイスランドの国旗の意味(北欧協力機構+アイスランド政府の2資料一致)と同等の確認水準。",
        status: "confirmed",
      },
      trivia: {
        sourceName: "編集部要約",
        status: "confirmed_partial",
      },
      foodCulture: {
        sourceName: "下記を参照",
        url: "https://www.adb.org/results/resilient-roots-palau-women-scale-taro-value-chain-build-businesses-food-security ; https://www.mofa.go.jp/mofaj/area/palau/data.html",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO世界遺産センター(締約国一覧ページ)",
        url: "https://whc.unesco.org/en/statesparties/pw/",
        note: "国別登録総数1件(UNESCO締約国一覧ページで確認)。個別サイトの説明はUNESCO個別ページの検索抜粋による確認にとどまり、全文の通読は実施していない。",
        status: "confirmed_partial",
        items: [
          { name: "Rock Islands Southern Lagoon", japaneseName: "南ラグーンのロックアイランド群", category: "複合遺産", year: 2012, url: "https://whc.unesco.org/en/list/1386/" },
        ],
      },
    },
  },
  py: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "編集部要約", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認(SIX原本未照合)。人口・面積・公用語は下記subfieldsのとおり個別に確認状況が異なる。詳細はsubfieldsを参照。",
        subfields: {
          population: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/paraguay/data.html", statYear: 2024, note: "外務省基礎データの人口・年を2026-12-15に再照合。掲載値と一致。", status: "confirmed" },
          area: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/paraguay/data.html", rawValueKm2: 406752, comparisonBasisKm2: 377973.68, note: "外務省基礎データの概数を採用。", status: "confirmed" },
          officialLanguages: { sourceName: "パラグアイ共和国憲法(1992年、2011年改正)第140条", url: "https://www.constituteproject.org/constitution/Paraguay_2011.html", note: "条文原文「Son idiomas oficiales de la República el castellano y el guaraní」(スペイン語とグアラニー語は共和国の公用語である)を確認。実施法(2010年制定のLey de Lenguas)の存在も複数の論考で言及されている。", status: "confirmed" },
          currencies: { sourceName: "SIXの2026-09-17版に基づく二次一覧(2026-11-18更新)", url: "https://www.iban.com/currency-codes", note: "SIXの2026-09-17版に基づく2026-11-18更新の二次一覧でコード確認。SIX原本XMLは取得不可。 最終確認時も原本URLの取得不可。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.jem.gov.py/dia-de-la-bandera/",
        note: "パラグアイ政府(選挙裁判所 jem.gov.py)および情報庁(ip.gov.py)の記事に基づく一般的な説明。",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "下記を参照",
        note: "【2026-12-16品質改善】重複していた項目「国旗は表と裏で紋章が異なります。」を差し替え(理由: 国旗の意味セクションで表裏の紋章をすでに詳述しており、単純な繰り返しだったため、異なる知識(ダム)に差し替え。)。併せて項目「スペイン語に加え先住民のグアラニー語も公用語です。」も差し替え(理由: 公用語の事実は基本情報セクションにすでに表示されており(スペイン語(公用語)・グアラニー語(公用語))、重複のため文化的知識に差し替え。)。【2026-12-16最終確認】ユーザー指定の一次資料URL(itaipu.gov.pyの発表記事、cultura.gov.pyの2件のÑandutí関連記事)は、本セッションのネットワークアクセス許可の対象外(.gov.pyドメイン全体がDNS解決不可)で直接確認できなかった。イタイプダムの項目は、2025年の年間発電量約72,879GWh(前年比+8.6%)・パラグアイの消費電力の約87〜88%をまかなったという数値について、ABC Color(https://www.abc.com.py/economia/2026/06/17/itaipu-cubrio-casi-el-88-del-consumo-paraguayo-segun-informe-anual-2025/)・La Nación(https://www.lanacion.com.py/negocios/2026/01/04/itaipu-genero-en-2025-energia-suficiente-para-abastecer-al-mundo-por-un-dia/)等の複数の独立したパラグアイ国内報道で相互確認した(いずれもイタイプ自身の年次報告書・発表を引用)。ニャンドゥティの項目は、2019年にパラグアイ国家文化事務局の決議第497/2019号により「国家無形文化遺産」に指定されたという事実を、ABC Color(https://www.abc.com.py/nacionales/2019/07/23/la-confeccion-de-nanduti-fue-declarada-patrimonio-nacional-cultural/)・Infonegocios(https://infonegocios.com.py/default/nanduti-el-patrimonio-cultural-nacional-al-que-mas-de-10-000-personas-dedican-su-vida)の2つの独立した報道で相互確認した(いずれもcultura.gov.pyの決議原文を引用)。一次資料(政府サイト)への直接アクセスはできていないため、ステータスはconfirmed_partialを維持する。 総合品質点検第8弾：長文分割。既存統計年・数値・供給の説明は維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
        status: "confirmed_partial",
      },
      foodCulture: {
        sourceName: "下記を参照",
        url: "https://ich.unesco.org/en/decisions/15.COM/8.B.41 ; https://visitparaguay.travel/establishments/fruteria-paraguari ; https://dgvs.mspbs.gov.py/propuestas-de-recetas-saludables-y-economicas-para-semana-santa/",
        note: "テレレの登録確認済み。ソパの個別典拠は最終確認対象。",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO世界遺産センター(締約国一覧ページ)",
        url: "https://whc.unesco.org/en/statesparties/py/",
        note: "国別登録総数1件(UNESCO締約国一覧ページで確認)。個別サイトの説明はUNESCO個別ページの検索抜粋による確認にとどまり、全文の通読は実施していない。",
        status: "confirmed_partial",
        items: [
          { name: "Jesuit Missions of La Santísima Trinidad de Paraná and Jesús de Tavarangue", japaneseName: "ラ・サンティシマ・トリニダード・デ・パラナとヘスース・デ・タバランゲのイエズス会伝道施設群", category: "文化遺産", year: 1993, url: "https://whc.unesco.org/en/list/648/" },
        ],
      },
    },
  },
  bb: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "編集部要約", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認(SIX原本未照合)。人口・面積・公用語は下記subfieldsのとおり個別に確認状況が異なる。詳細はsubfieldsを参照。",
        subfields: {
          population: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/barbados/data.html", statYear: 2023, note: "外務省基礎データの人口・年を2026-12-15に再照合。掲載値と一致。", status: "confirmed" },
          area: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/barbados/data.html", rawValueKm2: 430, comparisonBasisKm2: 377973.68, note: "外務省基礎データの概数を採用。", status: "confirmed" },
          officialLanguages: { sourceName: "編集部要約(英語が事実上の公用語という一般的な理解に基づく)", note: "憲法等の一次資料による公用語規定の直接確認は今回実施していない。", status: "confirmed_partial" },
          currencies: { sourceName: "SIXの2026-09-17版に基づく二次一覧(2026-11-18更新)", url: "https://www.iban.com/currency-codes", note: "SIXの2026-09-17版に基づく2026-11-18更新の二次一覧でコード確認。SIX原本XMLは取得不可。 最終確認時も原本URLの取得不可。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://gisbarbados.gov.bb/blog/address-by-rt-hon-sir-lloyd-erskine-sandiford/",
        note: "【色見本について(2026-12-16)】添付資料のラベル「群青色(ウルトラマリン)」は既存色見本辞書に存在しないキーのため、既存キー「紺」(#1e3a8a)で表示した(共通JS・辞書自体は変更していない)。実測SVG値#00267fと「紺」のRGB距離は37.7で、辞書内最近傍。正式な色名「群青色(ウルトラマリン)」は本文中に明記し、情報を欠落させていない。 バルバドス政府情報サービス(gisbarbados.gov.bb)掲載の独立記念演説の記録に基づく。",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "Visit Barbados(バルバドス政府観光局公式サイト)",
        url: "https://www.visitbarbados.org/the-story-of-rum-begins-in-barbados",
        note: "【2026-12-16品質改善】重複していた項目「国旗の矛は海神ネプチューンの三つ又の矛に由来します。」を差し替え(理由: 矛の由来は国旗の意味セクションですでに説明されており重複のため、別の文化的知識に差し替え。起源については複数の説があることを明記し断定を避けた。)。【2026-12-16最終確認】画面表示文をより簡潔にした(「マルティニークなど近隣島々も同様の歴史を主張しており」という詳細説明を「起源には諸説あります」に短縮)。「起源には諸説ある」という留保自体は維持しており、競合する起源説の存在そのものは削除していない。",
        status: "confirmed_partial",
      },
      foodCulture: {
        sourceName: "下記を参照",
        url: "https://www.visitbarbados.org/top-ten-things-to-taste-in-barbados ; https://www.visitbarbados.org/a-beginners-guide-to-dining-in-barbados",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO世界遺産センター(締約国一覧ページ)",
        url: "https://whc.unesco.org/en/statesparties/bb/",
        note: "国別登録総数1件(UNESCO締約国一覧ページで確認)。個別サイトの説明はUNESCO個別ページの検索抜粋による確認にとどまり、全文の通読は実施していない。",
        status: "confirmed_partial",
        items: [
          { name: "Historic Bridgetown and its Garrison", japaneseName: "ブリッジタウン歴史地区とその要塞", category: "文化遺産", year: 2011, url: "https://whc.unesco.org/en/list/1376/" },
        ],
      },
    },
  },
  ps: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "編集部要約", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードは第2段階のSIX原表照合を継承。流通はPMA報告書本文で確認したが最新の法定資格は未確定。人口・面積・公用語の個別確認状況はsubfields参照。",
        subfields: {
          population: { sourceName: "パレスチナ中央統計局(PCBS)", url: "https://www.pcbs.gov.ps/en/post-details/?postId=23319", statYear: 2025, note: "2025年末推計、西岸・ガザの居住人口。国外居住者を含めない。情勢の変化により推計が改訂され得る。", status: "confirmed_partial" },
          area: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/plo/data.html", rawValueKm2: 6020, comparisonBasisKm2: 377973.68, note: "外務省基礎データの概数を採用。", status: "confirmed" },
          officialLanguages: { sourceName: "編集部要約(アラビア語が事実上の公用語という一般的な理解に基づく)", note: "パレスチナ基本法等の一次資料による公用語規定の直接確認は今回実施していない。", status: "confirmed_partial" },
          currencies: { sourceName: "パレスチナ通貨当局（PMA）Inflation Report 2023 Q4／SIX ISO 4217 List One（第2段階取得版）", url: "https://www.pma.ps/Portals/0/Users/002/02/2/Publications/English/Quarterly%20Reports/Inflation%20Reports/%20%282023%29%20Inflation%20Report%20%28Q-4%29.pdf?timestamp=1715749742538&ver=2024-05-15-080743-483#page=14 ; https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml", note: "2026-12-22にPMA報告書のFinancial Developments本文を確認。独自の全国通貨がないこと、日常取引のシェケル、投資・決済等の米ドル・ヨルダンディナールの流通を記述（2023年第4四半期報告）。SIXの2026-09-17版は第2段階の原表照合を継承。発行主体のコードと実際の流通を区別し、最新の法定資格は未確定。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.palembeg.ps/index.php/en/flag",
        note: "在外公館(palembeg.ps)が紹介する詩の趣旨の要約。添付資料自身が「大使館掲載の詩と歴史的説明に基づく一般的解釈。法定の唯一の意味とはしない」と明記しており、法定の唯一の意味として断定していない。",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "編集部要約",
        status: "confirmed_partial",
      },
      foodCulture: {
        sourceName: "下記を参照",
        url: "https://www.paltrails.ps/palestinian-cuisine",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO世界遺産センター(締約国一覧ページ)",
        url: "https://whc.unesco.org/en/statesparties/ps/",
        note: "国別登録総数6件(UNESCO締約国一覧ページで確認)。うち掲載は代表的な3件。個別サイトの説明はUNESCO個別ページの検索抜粋による確認にとどまり、全文の通読は実施していない。",
        status: "confirmed_partial",
        items: [
          { name: "Ancient Jericho/Tell es-Sultan", japaneseName: "古代エリコ／テル・エス・スルタン", category: "文化遺産", year: 2023, url: "https://whc.unesco.org/en/list/1687/" },
          { name: "Birthplace of Jesus: Church of the Nativity and the Pilgrimage Route, Bethlehem", japaneseName: "イエス生誕の地：ベツレヘムの聖誕教会と巡礼路", category: "文化遺産", year: 2012, url: "https://whc.unesco.org/en/list/1433/" },
          { name: "Palestine: Land of Olives and Vines – Cultural Landscape of Southern Jerusalem, Battir", japaneseName: "パレスチナ：オリーブとワインの地－エルサレム南部バティールの文化的景観", category: "文化遺産", year: 2014, url: "https://whc.unesco.org/en/list/1492/" },
        ],
      },
    },
  },
  hu: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "編集部要約", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認(SIX原本未照合)。人口・面積・公用語は下記subfieldsのとおり個別に確認状況が異なる。詳細はsubfieldsを参照。",
        subfields: {
          population: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/hungary/data.html", statYear: 2025, note: "外務省基礎データの人口・年を2026-12-15に再照合。掲載値と一致。", status: "confirmed" },
          area: { sourceName: "国連統計(data.un.org、ISO国別統計)", url: "https://data.un.org/legacy/en/iso/hu.html", rawValueKm2: 93023, comparisonBasisKm2: 377973.68, note: "外務省の概数に代え、国際統計に掲載された総面積を採用。異なる定義・資料を混用しない。", status: "confirmed" },
          officialLanguages: { sourceName: "ハンガリー基本法(Alaptörvény)第H条第1項", url: "https://2010-2014.kormany.hu/download/2/93/11000/THE%20FUNDAMENTAL%20LAW%20OF%20HUNGARY_1.pdf", note: "複数の英訳(司法省公式訳、Leiden大学収録版等)で「In Hungary the official language shall be Hungarian.」(訳により「The official language of Hungary shall be Hungarian.」)という条文内容を確認。", status: "confirmed" },
          currencies: { sourceName: "SIXの2026-09-17版に基づく二次一覧(2026-11-18更新)", url: "https://www.iban.com/currency-codes", note: "SIXの2026-09-17版に基づく2026-11-18更新の二次一覧でコード確認。SIX原本XMLは取得不可。 最終確認時も原本URLの取得不可。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://njt.jog.gov.hu/jogszabaly/2011-4301-02-00.4",
        note: "ハンガリー国家法令データベース(njt.jog.gov.hu、2011年法律4301-02-00第4項)に基づき、三色の意味が同国の国章・国旗法に明記されていることを確認。現行の表示文「三色の意味はハンガリーの基本法に明記されています」はこの一次法令に基づく定義的な記述であり、Iceland方式(政府公式ページ+既存文言)と同等の確認水準。",
        status: "confirmed",
      },
      trivia: {
        sourceName: "編集部要約",
        status: "confirmed_partial",
      },
      foodCulture: {
        sourceName: "下記を参照",
        url: "https://guide.michelin.com/hu/en/article/features/michelin-guide-budapest-a-guide-to-hungarian-cuisine-and-where-to-find-the-best-of-it",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO世界遺産センター(締約国一覧ページ)",
        url: "https://whc.unesco.org/en/statesparties/hu/",
        note: "国別登録総数8件(UNESCO締約国一覧ページで確認)。うち掲載は代表的な3件。個別サイトの説明はUNESCO個別ページの検索抜粋による確認にとどまり、全文の通読は実施していない。",
        status: "confirmed_partial",
        items: [
          { name: "Budapest, including the Banks of the Danube, the Buda Castle Quarter and Andrássy Avenue", japaneseName: "ドナウ河岸、ブダ城地区及びアンドラーシ通りを含むブダペスト", category: "文化遺産", year: 1987, url: "https://whc.unesco.org/en/list/400/", note: "1987年登録、2002年拡張" },
          { name: "Hortobágy National Park - the Puszta", japaneseName: "ホルトバージ国立公園－プッツァ", category: "文化遺産", year: 1999, url: "https://whc.unesco.org/en/list/474/" },
          { name: "Old Village of Hollókő and its Surroundings", japaneseName: "ホローケーの古村落とその周辺地区", category: "文化遺産", year: 1987, url: "https://whc.unesco.org/en/list/401/" },
        ],
      },
    },
  },
  bd: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "編集部要約", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認(SIX原本未照合)。人口・面積・公用語は下記subfieldsのとおり個別に確認状況が異なる。詳細はsubfieldsを参照。",
        subfields: {
          population: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/bangladesh/data.html", statYear: 2025, note: "外務省基礎データの人口・年を2026-12-15に再照合。掲載値と一致。", status: "confirmed" },
          area: { sourceName: "国連統計(data.un.org、ISO国別統計)", url: "https://data.un.org/legacy/en/iso/bd.html", rawValueKm2: 148460, comparisonBasisKm2: 377973.68, note: "外務省の概数に代え、国際統計に掲載された総面積を採用。異なる定義・資料を混用しない。", status: "confirmed" },
          officialLanguages: { sourceName: "バングラデシュ人民共和国憲法 第3条(bdlaws.minlaw.gov.bd、バングラデシュ政府公式法令サイト)", url: "https://bdlaws.minlaw.gov.bd/act-367/part-details-198.html?lang=en", note: "条文見出しが「The state language」であり、1988年の第8次改正により原語表記が「Bengali」から「Bangla」に変更されたことを確認(Act XXX of 1988)。既存データセットの慣行(ニジェールの「国語」タグ等)に合わせ、より正確な法律用語「国家語」をタグとして採用した。", status: "confirmed" },
          currencies: { sourceName: "SIXの2026-09-17版に基づく二次一覧(2026-11-18更新)", url: "https://www.iban.com/currency-codes", note: "SIXの2026-09-17版に基づく2026-11-18更新の二次一覧でコード確認。SIX原本XMLは取得不可。 最終確認時も原本URLの取得不可。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.bdhckl.gov.bd/111-5/",
        note: "【色見本について(2026-12-16)】添付資料のラベル「深緑色」は既存色見本辞書に存在しないキーのため、既存キー「緑」(#16a34a)で表示した(共通JS・辞書自体は変更していない)。実測SVG値#006a4eと「緑」のRGB距離は61.2で、辞書内最近傍かつ色相的にも緑系統(G成分がB成分より優勢)であることをHSL変換で確認済み。正式な色名「深緑色」は本文中に明記し、情報を欠落させていない。 バングラデシュ高等弁務官事務所(bdhckl.gov.bd)の説明と、国旗規程を定める法令(flagLaw、bdlaws.minlaw.gov.bd)の存在は確認したが、色の象徴的意味そのものの法令上の明文規定までは確認できていない。",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "下記を参照",
        url: "https://www.unesco.org/en/days/mother-language",
        status: "confirmed_partial",
      },
      foodCulture: {
        sourceName: "下記を参照",
        url: "https://www.commonwealthportal.org/country/bangladesh/cultural-insights/cuisine/",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO世界遺産センター(締約国一覧ページ)",
        url: "https://whc.unesco.org/en/statesparties/bd/",
        note: "国別登録総数3件(UNESCO締約国一覧ページで確認)。個別サイトの説明はUNESCO個別ページの検索抜粋による確認にとどまり、全文の通読は実施していない。",
        status: "confirmed_partial",
        items: [
          { name: "Historic Mosque City of Bagerhat", japaneseName: "バゲルハットの歴史的モスク都市", category: "文化遺産", year: 1985, url: "https://whc.unesco.org/en/list/321/" },
          { name: "Ruins of the Buddhist Vihara at Paharpur", japaneseName: "パハルプールの仏教寺院遺跡群", category: "文化遺産", year: 1985, url: "https://whc.unesco.org/en/list/322/" },
          { name: "The Sundarbans", japaneseName: "シュンドルボン", category: "自然遺産", year: 1997, url: "https://whc.unesco.org/en/list/798/" },
        ],
      },
    },
  },
  tl: {
    confirmedDate: "2026-12-16",
    fields: {
      catchphrase: { sourceName: "編集部要約", status: "confirmed_partial" },
      introduction: { sourceName: "編集部要約", status: "confirmed_partial" },
      basicInfo: {
        sourceName: "下記subfieldsを参照",
        status: "confirmed_partial",
        note: "通貨コードのみ部分確認(SIX原本未照合)。人口・面積・公用語は下記subfieldsのとおり個別に確認状況が異なる。詳細はsubfieldsを参照。",
        subfields: {
          population: { sourceName: "外務省基礎データ", url: "https://www.mofa.go.jp/mofaj/area/easttimor/data.html", statYear: 2023, note: "外務省基礎データの人口・年を2026-12-15に再照合。掲載値と一致。", status: "confirmed" },
          area: { sourceName: "国連統計(data.un.org、ISO国別統計)", url: "https://data.un.org/legacy/en/iso/tl.html", rawValueKm2: 14919, comparisonBasisKm2: 377973.68, note: "外務省の概数に代え、国際統計に掲載された総面積を採用。異なる定義・資料を混用しない。", status: "confirmed" },
          officialLanguages: { sourceName: "東ティモール民主共和国憲法 第13条・第159条(Constitute Project等)", url: "https://www.constituteproject.org/constitution/East_Timor_2002.pdf", note: "第159条の見出しが「Working Languages」であり、インドネシア語・英語の法的地位が「working languages(業務言語)」であることを複数の情報源(Constitute Project、学術論文等)で確認したが、条文本文の完全な逐語確認までは至らなかった(検索結果は条文の趣旨説明にとどまり、全文は未取得)。テトゥン語・ポルトガル語は第13条に基づく公用語。", status: "confirmed_partial" },
          currencies: { sourceName: "SIXの2026-09-17版に基づく二次一覧(2026-11-18更新)", url: "https://www.iban.com/currency-codes", note: "SIXの2026-09-17版に基づく2026-11-18更新の二次一覧でコード確認。SIX原本XMLは取得不可。 最終確認時も原本URLの取得不可。", status: "confirmed_partial" },
        },
      },
      flagMeaning: {
        sourceName: "下記を参照",
        url: "https://www.wipo.int/wipolex/en/text/498689",
        note: "WIPO Lex収録の東ティモール憲法原文(第15条)を確認し、添付資料が言い換えた「無知蒙昧(obscurantism)」という用語の出典を確認した。ただし色の意味全体を条文から逐語的に確認したわけではないため、confirmed_partialを維持する。",
        status: "confirmed_partial",
      },
      trivia: {
        sourceName: "下記を参照",
        url: "https://asean.org/about-asean/ ; https://timorleste.tl/eat-drink",
        note: "【2026-12-16品質改善】重複していた項目「高地ではコーヒーが栽培され、重要な農産物となっています。」を差し替え(理由: 紹介文にすでに「コーヒー栽培が重要な産業の一つです」と明記されており重複のため、異なる地理的知識に差し替え。)。新項目の出典: Timor-Leste公式観光サイト(timorleste.tl) / Lonely Planet(相互確認)(https://timorleste.tl/destinations/mount-ramelau)。",
        status: "confirmed_partial",
      },
      foodCulture: {
        sourceName: "下記を参照",
        url: "https://timorleste.tl/eat-drink",
        status: "confirmed_partial",
      },
      heritageStatus: {
        sourceName: "UNESCO世界遺産センター(締約国一覧ページ)",
        url: "https://whc.unesco.org/en/statesparties/tl/",
        note: "国別登録総数0件(UNESCO締約国一覧ページで確認)。登録0件を同ページで確認。",
        status: "confirmed",
      },
    },
  },
  fj: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/fiji/data.html",
            "statYear": 2025,
            "note": "候補データの人口統計年注記: 「2025年・世界銀行（外務省掲載）」。rawValue(原数値)は候補データ記載の933154を暫定採用したが、原資料そのものでの再確認は未実施のため、confirmed_partialを維持する。",
            "status": "confirmed_partial",
            "rawValue": 933154
          },
          "area": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/fiji/data.html",
            "rawValueKm2": 18270,
            "comparisonBasisKm2": 377973.68,
            "note": "面積の生値はVer.4候補データの値をそのまま採用。出典ページでの個別の統計年明記は確認できなかった。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補",
            "url": "https://www.fiji.gov.fj/fijian-constitution/",
            "legalBasisCandidate": "2013年憲法（改正案の施行未確認）",
            "note": "現行の正文・条番号・各言語の法的位置づけを確認。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "ISO 4217準拠転載一覧 / SIX公式情報",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "2026-09-17版ISO 4217準拠と記載のIBAN.com（2026-11-18更新）で国・地域とコードの一致を確認。SIX原本XML取得不可。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.mofa.go.jp/mofaj/area/fiji/data.html"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "【マージ前最終確認ラウンド追記】豆知識3項目目「フィジー系とインド系の文化が共存し、料理や祭りにもその特色が表れる。」について、officialLanguages(フィジー語・フィジー・ヒンディー語の併記)や国の紹介文の「多様な文化が育まれてきた」との重複有無を点検した。officialLanguagesは言語の法的位置づけに関する情報であり、本項目が説明する食文化・祭りにおける文化的融合という切り口とは異なるため、実質的な知識の重複ではないと判断し、現状を維持した。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/fj",
        "status": "confirmed_partial",
        "note": "登録1件・うち代表1件掲載（2026-12-15確認）。分類・個別URL・登録件数を実装時に照合。 国別登録総数1件はUNESCO一覧で確認したが、個別物件の分類・英名・登録年は一覧または個別ページの抜粋照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "Levuka Historical Port Town",
            "japaneseName": "レブカ歴史的港町",
            "category": "文化遺産",
            "year": 2013,
            "url": "https://whc.unesco.org/en/list/1399/"
          }
        ]
      }
    }
  },
  ph: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/philippines/data.html",
            "statYear": 2024,
            "note": "候補データの人口統計年注記: 「2024年・国勢調査（外務省掲載）」。rawValue(原数値)は候補データ記載の112729484を暫定採用したが、原資料そのものでの再確認は未実施のため、confirmed_partialを維持する。",
            "status": "confirmed_partial",
            "rawValue": 112729484
          },
          "area": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/philippines/data.html",
            "rawValueKm2": 298170,
            "comparisonBasisKm2": 377973.68,
            "note": "面積の生値はVer.4候補データの値をそのまま採用。出典ページでの個別の統計年明記は確認できなかった。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "フィリピン証券取引委員会掲載・1987年憲法",
            "url": "https://www.sec.gov.ph/wp-content/uploads/2022/01/1987RPConstitution.pdf",
            "legalBasisCandidate": "1987年憲法（国語・公用語条項）",
            "note": "現行の正文・条番号・各言語の法的位置づけを確認。 旧出典: 制作時の法令・政府資料候補 https://officialgazette.gov.ph/constitutions/1987-constitution/。【2026-12-22 言語点検】フィリピン証券取引委員会掲載・1987年憲法（第14章第6・7節）：フィリピノ語は国語かつ公用語、英語は法律に別段の定めがない限り公用語。地方言語は地域で補助公用語。 出典: https://www.sec.gov.ph/wp-content/uploads/2022/01/1987RPConstitution.pdf。確認水準: 本文確認。",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "ISO 4217準拠転載一覧 / SIX公式情報",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "2026-09-17版ISO 4217準拠と記載のIBAN.com（2026-11-18更新）で国・地域とコードの一致を確認。SIX原本XML取得不可。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.mofa.go.jp/mofaj/area/philippines/data.html"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/ph",
        "status": "confirmed_partial",
        "note": "登録6件・うち代表3件掲載（2026-12-15確認）。分類・個別URL・登録件数を実装時に照合。 国別登録総数6件はUNESCO一覧で確認したが、個別物件の分類・英名・登録年は一覧または個別ページの抜粋照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "Baroque Churches of the Philippines",
            "japaneseName": "フィリピンのバロック様式教会群",
            "category": "文化遺産",
            "year": 1993,
            "url": "https://whc.unesco.org/en/list/677/"
          },
          {
            "name": "Rice Terraces of the Philippine Cordilleras",
            "japaneseName": "フィリピン・コルディリェーラの棚田群",
            "category": "文化遺産",
            "year": 1995,
            "url": "https://whc.unesco.org/en/list/722/"
          },
          {
            "name": "Tubbataha Reefs Natural Park",
            "japaneseName": "トゥバタハ岩礁自然公園",
            "category": "自然遺産",
            "year": 1993,
            "url": "https://whc.unesco.org/en/list/653/",
            "note": "登録年の注記: 1993（拡張2009）"
          }
        ]
      }
    }
  },
  fi: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial",
        "note": "総合品質点検第8弾：白夜の季節と意味は豆知識で維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省基礎データ",
            "url": "https://stat.fi/en/publication/cmg6f46k91y0e07w0qtdt6yl7",
            "statYear": 2025,
            "note": "候補データの人口統計年注記: 「2025年末・フィンランド統計局（確定値）」。rawValue(原数値)は候補データ記載の5652881を暫定採用したが、原資料そのものでの再確認は未実施のため、confirmed_partialを維持する。",
            "status": "confirmed_partial",
            "rawValue": 5652881
          },
          "area": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/finland/data.html",
            "rawValueKm2": 338000,
            "comparisonBasisKm2": 377973.68,
            "note": "面積の生値はVer.4候補データの値をそのまま採用。出典ページでの個別の統計年明記は確認できなかった。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補",
            "url": "https://www.mofa.go.jp/mofaj/area/finland/data.html",
            "legalBasisCandidate": "現行憲法の該当条文を実装時に直接確認",
            "note": "憲法第17条第1項の条文原文(複数の独立した翻訳: wipolex、bibiloni)で「フィンランドの国語はフィンランド語とスウェーデン語である」ことを確認。候補データにあったスウェーデン語のみへの(国語)表記(フィンランド語は無表記)を、条文に基づき両言語均等の表記に訂正した。【マージ前最終確認ラウンド追記】画面表示用のofficialLanguagesNoteは、基本情報カードの高さ抑制のため「憲法第17条では、フィンランド語とスウェーデン語を国語と定めています。」に簡潔化した。上記の条文原文確認・訂正経緯はこのメタデータに完全に保持しており、表示文言の簡潔化によって出典・根拠情報は失われていない。",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "ISO 4217準拠転載一覧 / SIX公式情報",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "2026-09-17版ISO 4217準拠と記載のIBAN.com（2026-11-18更新）で国・地域とコードの一致を確認。SIX原本XML取得不可。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.mofa.go.jp/mofaj/area/finland/data.html"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/fi",
        "status": "confirmed_partial",
        "note": "登録8件・うち代表3件掲載（2026-12-15確認）。分類・個別URL・登録件数を実装時に照合。 国別登録総数8件はUNESCO一覧で確認したが、個別物件の分類・英名・登録年は一覧または個別ページの抜粋照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "Fortress of Suomenlinna",
            "japaneseName": "スオメンリンナの要塞群",
            "category": "文化遺産",
            "year": 1991,
            "url": "https://whc.unesco.org/en/list/583/"
          },
          {
            "name": "Old Rauma",
            "japaneseName": "ラウマ旧市街",
            "category": "文化遺産",
            "year": 1991,
            "url": "https://whc.unesco.org/en/list/582/"
          },
          {
            "name": "High Coast / Kvarken Archipelago",
            "japaneseName": "ハイ・コースト/クヴァルケン群島",
            "category": "自然遺産",
            "year": 2000,
            "url": "https://whc.unesco.org/en/list/898/",
            "note": "登録年の注記: 2000（2006年にフィンランド側を追加）"
          }
        ]
      }
    }
  },
  bt: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/bhutan/data.html",
            "statYear": 2023,
            "note": "候補データの人口統計年注記: 「2023年・世界銀行（外務省掲載）」。原数値(rawValue)は候補データに記載がなく未取得。推測で補完せず、今後の総合品質点検への引き継ぎ事項とする。",
            "status": "confirmed_partial"
          },
          "area": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/bhutan/data.html",
            "rawValueKm2": 38394,
            "comparisonBasisKm2": 377973.68,
            "note": "面積の生値はVer.4候補データの値をそのまま採用。出典ページでの個別の統計年明記は確認できなかった。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補",
            "url": "https://www.wipo.int/wipolex/en/text/490652",
            "legalBasisCandidate": "憲法の国語条項。公用語呼称は追加確認",
            "note": "【最終レビュー訂正】条文番号を第8条から第1条第8項(Article 1, Section 8)に訂正した。2008年憲法の一次資料(wipolex: https://www.wipo.int/wipolex/en/text/490652)を確認した結果、ゾンカ語を国語と規定するのは第1条(The Kingdom of Bhutan)第8項「Dzongkha is the National Language of Bhutan.」であり、第8条はFundamental Duties(基本的義務)という別内容の条文であることが判明した(前回ラウンドでconstituteproject.orgの見出し「Official or national languages」に基づき誤って第8条と記載していた)。見出し云々の説明は本来の条文構成と無関係だったため削除する。ゾンカ語の国語としての分類(confirmed)自体に変更はない。【マージ前最終確認ラウンド追記】画面表示用のofficialLanguagesNoteは、基本情報カードの高さ抑制のため「憲法第1条第8項では、ゾンカ語を国語と定めています。」に簡潔化した。",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "ブータン王立通貨庁2025年外国為替規則第13条／カナダ政府渡航案内／SIX List One（第2段階取得版）",
            "url": "https://www.iban.com/currency-codes ; https://www.rma.org.bt/media/Laws_By_Laws/Foreign%20Exchange%20Rules%20and%20Regulations%202025.pdf#page=10 ; https://travel.gc.ca/destinations/bhutan ; https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "2026-09-17版ISO 4217準拠と記載のIBAN.com（2026-11-18更新）で国・地域とコードの一致を確認。SIX原本XML取得不可。 2026-12-23：第13(a)本文で国内決済はニュルタム、第13(b)で対インド貿易の決済は原則INRと確認。カナダ政府のMoney欄本文はルピーの実用上の受入れも記載。法定通貨として同格とは断定しない。BTN/INRは第2段階の2026-09-17版SIX原表で照合済み。今回の最新XML再取得は不可。従来の部分確認を維持。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.mofa.go.jp/mofaj/area/bhutan/data.html"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "【マージ前最終確認ラウンド追記】重複点検の結果、旧3項目目「国民総幸福は経済だけでなく文化や環境なども重視する考え方。」が、国の紹介文にある「国民総幸福（GNH）を政策の指針として重視する」と実質的に同じ内容を繰り返していたため、カーボンネガティブ(森林による二酸化炭素吸収量が排出量を上回る)という別の事実に差し替えた。出典: 2015年の国連気候サミットでのツェリン・トブゲイ首相の発言(UNDP記事ほかで引用。年間排出量約240万トンに対し森林吸収量約630万トンと説明)、国土の森林率は憲法で6割以上の維持が義務付けられ現況は7割超との複数報道あり。一次資料(政府公式統計)への直接アクセスはできていないため、confirmed_partialを維持する。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/bt",
        "status": "confirmed",
        "note": "登録なし（2026-12-15 UNESCO確認）。分類・個別URL・登録件数を実装時に照合。 登録0件という結果は締約国一覧ページで直接確認できる完全な確認と判断し、confirmedとした。",
        "items": []
      }
    }
  },
  pr: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.census.gov/quickfacts/fact/table/PR/PST120218",
            "statYear": 2025,
            "note": "候補データの人口統計年注記: 「2025年7月1日・米国国勢調査局推計」。rawValue(原数値)は候補データ記載の3184835を暫定採用したが、原資料そのものでの再確認は未実施のため、confirmed_partialを維持する。",
            "status": "confirmed_partial",
            "rawValue": 3184835
          },
          "area": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.census.gov/quickfacts/fact/table/PR/POP815224",
            "rawValueKm2": 8868.95,
            "comparisonBasisKm2": 377973.68,
            "note": "面積の生値はVer.4候補データの値をそのまま採用。出典ページでの個別の統計年明記は確認できなかった。【マージ前最終確認ラウンド追記】この8,868.95km²は陸地面積(land area)であることを確認した。census.gov QuickFactsの陸地面積(2020年、3,424.32平方マイル≒約8,869km²)と一致する。CIA World Factbookは総面積(陸地+水域)を約9,104km²(陸地8,959km²+水域145km²)と別に報告しており、陸地面積の定義・出典機関によって総面積と陸地面積の数値が異なる点を確認した。表示・比較ともに陸地面積のまま維持し、変更は行っていない。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補",
            "url": "https://law.justia.com/codes/puerto-rico/title-one/chapter-5/59/",
            "legalBasisCandidate": "自治領政府の言語法・現行性を確認",
            "note": "現行の正文・条番号・各言語の法的位置づけを確認。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "ISO 4217準拠転載一覧 / SIX公式情報",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "2026-09-17版ISO 4217準拠と記載のIBAN.com（2026-11-18更新）で国・地域とコードの一致を確認。SIX原本XML取得不可。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.prd.uscourts.gov/flag-puerto-rico",
        "note": "【マージ前最終確認ラウンド追記】(1) urlが実装時の生成処理の不具合により人口統計(census.gov quickfacts)のURLを誤って転記していたため、旗の説明に関連する資料(米国プエルトリコ地区連邦地方裁判所の解説ページ)のURLに修正した。(2) 赤・白・青について、候補データが各色に個別の象徴説明(血/権利と自由/三権)を持っていたため、既存のFLAG_COLOR_SWATCHES辞書(赤#dc2626・白#ffffff・青#1d4ed8)とSVG実測値(赤#ed0000・白#fff・青#0050f0)のユークリッドRGB距離を計算した(赤56.4・白0.0・青37.7。いずれも彩度・色相は辞書の対応色と一致し、第13弾のノルウェー・ハイチの先例(距離44.9〜55.5で色見本化)の範囲内)。これに基づき、横じまの本数・三角形の頂点数・星の意味等の構造的情報を一切欠落させずに保持したまま、赤・白・青の3項目に色見本(color)キーを付与する再構成を行った(白い2本の横じまと白い星は、同じ白の色見本の下に2文で統合)。共通JS・CSS・FLAG_COLOR_SWATCHES辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター（個別資産266・米国の締約国一覧）",
        "url": "https://whc.unesco.org/en/list/266/ ; https://whc.unesco.org/en/statesparties/us",
        "status": "confirmed_partial",
        "note": "地域内1件・1件掲載（2026-12-15の記録）。2026-12-23、UNESCO個別資産266の説明本文・登録情報および米国の締約国一覧を照合。サン・ファンの要塞・城壁、1983年の文化遺産登録、登録国が米国であることを確認。1件は地域の掲載数であり米国全体の登録総数ではない。地域内の全構成資産・境界の網羅照合は未実施のためconfirmed_partialを維持。",
        "items": [
          {
            "name": "La Fortaleza and San Juan National Historic Site in Puerto Rico",
            "japaneseName": "プエルト・リコのラ・フォルタレサとサン・ファン国定史跡",
            "category": "文化遺産",
            "year": 1983,
            "url": "https://whc.unesco.org/en/list/266/"
          }
        ]
      }
    }
  },
  br: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/brazil/data.html",
            "statYear": 2025,
            "note": "候補データの人口統計年注記: 「2025年・世界銀行（外務省掲載）」。原数値(rawValue)は候補データに記載がなく未取得。推測で補完せず、今後の総合品質点検への引き継ぎ事項とする。",
            "status": "confirmed_partial"
          },
          "area": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/brazil/data.html",
            "rawValueKm2": 8512000,
            "comparisonBasisKm2": 377973.68,
            "note": "面積の生値はVer.4候補データの値をそのまま採用。出典ページでの個別の統計年明記は確認できなかった。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補",
            "url": "https://www.mofa.go.jp/mofaj/area/brazil/data.html",
            "legalBasisCandidate": "現行憲法の該当条文を実装時に直接確認",
            "note": "現行の正文・条番号・各言語の法的位置づけを確認。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "ISO 4217準拠転載一覧 / SIX公式情報",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "2026-09-17版ISO 4217準拠と記載のIBAN.com（2026-11-18更新）で国・地域とコードの一致を確認。SIX原本XML取得不可。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.mofa.go.jp/mofaj/area/brazil/data.html"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/br",
        "status": "confirmed_partial",
        "note": "登録26件・うち代表3件掲載（2026-12-15確認）。分類・個別URL・登録件数を実装時に照合。 国別登録総数26件はUNESCO一覧で確認したが、個別物件の分類・英名・登録年は一覧または個別ページの抜粋照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "Brasilia",
            "japaneseName": "ブラジリア",
            "category": "文化遺産",
            "year": 1987,
            "url": "https://whc.unesco.org/en/list/445/"
          },
          {
            "name": "Iguaçu National Park",
            "japaneseName": "イグアス国立公園",
            "category": "自然遺産",
            "year": 1986,
            "url": "https://whc.unesco.org/en/list/355/"
          },
          {
            "name": "Central Amazon Conservation Complex",
            "japaneseName": "中央アマゾン保全地域群",
            "category": "自然遺産",
            "year": 2000,
            "url": "https://whc.unesco.org/en/list/998/",
            "note": "登録年の注記: 2000（拡張2003）"
          }
        ]
      }
    }
  },
  fr: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.insee.fr/fr/statistiques/8711153",
            "statYear": 2026,
            "note": "候補データの人口統計年注記: 「2026年1月1日・INSEE推計（本土および海外5県、約数）」。原数値(rawValue)は候補データに記載がなく未取得。推測で補完せず、今後の総合品質点検への引き継ぎ事項とする。 【2026-12-23 人口・面積点検】INSEE 2026-09-24公表「Chapitre 1 - Démographie」本文で2026-01-01の69.1百万人、本土66.8百万人・海外5県2.3百万人を確認。元資料の概数を保持し、丸め前原数は追加しない。",
            "status": "confirmed_partial"
          },
          "area": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/france/data.html",
            "rawValueKm2": 549134,
            "comparisonBasisKm2": 377973.68,
            "note": "面積の生値はVer.4候補データの値をそのまま採用。出典ページでの個別の統計年明記は確認できなかった。【マージ前最終確認ラウンド追記】この549,134km²は本土(メトロポリタン・フランス)のみの面積であり、人口(basicInfo.population、約6,910万人)が対象とする「本土+海外5県」より狭い範囲である点を確認した(制作時の引き継ぎ資料HANDOFF.mdに明記されていた既知の設計)。人口側は表示文字列に「(本土+海外5県)」という範囲の補足を追加したが、面積の表示文字列・日本との比較はPR #171の仕様によりkm2の生値からformatAreaDisplay/formatAreaRatio(共通処理)で都度自動生成される仕組みのため、area.display等の手入力欄が存在せず、人口と同様の補足文言を画面の面積欄自体に追加することはできない。共通処理を変更せずに対応する方法がないため、本メタデータへの記録のみとし、今後の共通UI改善候補として引き継ぐ。 【2026-12-23 人口・面積点検】外務省基礎データ2026-11-02掲載の本土549,134km²を直接確認。旧注記のUI不可は制作当時の記録。現行JSには既存のarea.note描画があるため共通処理を変えず補足可能。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補",
            "url": "https://www.mofa.go.jp/mofaj/area/france/data.html",
            "legalBasisCandidate": "現行憲法の該当条文を実装時に直接確認",
            "note": "現行の正文・条番号・各言語の法的位置づけを確認。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "ISO 4217準拠転載一覧 / SIX公式情報",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "2026-09-17版ISO 4217準拠と記載のIBAN.com（2026-11-18更新）で国・地域とコードの一致を確認。SIX原本XML取得不可。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.mofa.go.jp/mofaj/area/france/data.html"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/fr",
        "status": "confirmed_partial",
        "note": "登録56件・うち代表3件掲載（2026-12-15確認）。分類・個別URL・登録件数を実装時に照合。 国別登録総数56件はUNESCO一覧で確認したが、個別物件の分類・英名・登録年は一覧または個別ページの抜粋照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "Mont-Saint-Michel and its Bay",
            "japaneseName": "モン-サン-ミシェルとその湾",
            "category": "文化遺産",
            "year": 1979,
            "url": "https://whc.unesco.org/en/list/80/"
          },
          {
            "name": "Paris, Banks of the Seine",
            "japaneseName": "パリのセーヌ河岸",
            "category": "文化遺産",
            "year": 1991,
            "url": "https://whc.unesco.org/en/list/600/"
          },
          {
            "name": "Palace and Park of Versailles",
            "japaneseName": "ヴェルサイユの宮殿と庭園",
            "category": "文化遺産",
            "year": 1979,
            "url": "https://whc.unesco.org/en/list/83/"
          }
        ]
      }
    }
  },
  bg: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/bulgaria/data.html",
            "statYear": 2025,
            "note": "候補データの人口統計年注記: 「2025年・ブルガリア統計局（外務省掲載）」。原数値(rawValue)は候補データに記載がなく未取得。推測で補完せず、今後の総合品質点検への引き継ぎ事項とする。",
            "status": "confirmed_partial"
          },
          "area": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/bulgaria/data.html",
            "rawValueKm2": 110900,
            "comparisonBasisKm2": 377973.68,
            "note": "面積の生値はVer.4候補データの値をそのまま採用。出典ページでの個別の統計年明記は確認できなかった。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補",
            "url": "https://www.parliament.bg/en/const",
            "legalBasisCandidate": "現行憲法の公用語条項",
            "note": "現行の正文・条番号・各言語の法的位置づけを確認。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "ISO 4217準拠転載一覧 / SIX公式情報",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "2026年1月1日のユーロ導入を欧州委員会(trade.ec.europa.eu)・ECB(ecb.europa.eu)の両公式情報源で独立に確認。固定交換レートはEUR1=BGN1.95583。SIX原本XMLは引き続き取得不可。",
            "status": "confirmed"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.mofa.go.jp/mofaj/area/bulgaria/data.html"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "【マージ前最終確認ラウンド追記】キャッチコピー「バラの香り〜」・国の紹介「バラの栽培」・豆知識3項目目「バラの谷では香料用のバラが栽培されている」の重複を点検した。バラの世界シェア等の具体的な数値を追加できないか調査したが、「世界生産の半分以上」「共産主義時代は約8割、1990年には3割未満に低下」等、出典・年代の特定できない相反する数字しか見つからず、根拠のない数値を追加しないという方針に基づき数値の追加は見送った。キャッチコピー・紹介文は国全体の特徴としての総称的な言及、豆知識は「バラの谷」という具体的な産地と「香料用」という用途を加えており、単純な同一文の繰り返しではないと判断し、現状を維持した。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/bg",
        "status": "confirmed_partial",
        "note": "登録10件・うち代表3件掲載（2026-12-15確認）。分類・個別URL・登録件数を実装時に照合。 国別登録総数10件はUNESCO一覧で確認したが、個別物件の分類・英名・登録年は一覧または個別ページの抜粋照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "Rila Monastery",
            "japaneseName": "リラ修道院",
            "category": "文化遺産",
            "year": 1983,
            "url": "https://whc.unesco.org/en/list/216/"
          },
          {
            "name": "Ancient City of Nessebar",
            "japaneseName": "古代都市ネセバル",
            "category": "文化遺産",
            "year": 1983,
            "url": "https://whc.unesco.org/en/list/217/"
          },
          {
            "name": "Thracian Tomb of Kazanlak",
            "japaneseName": "カザンラックのトラキア人の墳墓",
            "category": "文化遺産",
            "year": 1979,
            "url": "https://whc.unesco.org/en/list/44/"
          }
        ]
      }
    }
  },
  bf: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/burkina/data.html",
            "statYear": 2024,
            "note": "候補データの人口統計年注記: 「2024年・世界銀行（外務省掲載）」。原数値(rawValue)は候補データに記載がなく未取得。推測で補完せず、今後の総合品質点検への引き継ぎ事項とする。",
            "status": "confirmed_partial"
          },
          "area": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/burkina/data.html",
            "rawValueKm2": 274200,
            "comparisonBasisKm2": 377973.68,
            "note": "面積の生値はVer.4候補データの値をそのまま採用。出典ページでの個別の統計年明記は確認できなかった。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "ブルキナファソ司法省・憲法改正法45-2023/ALT",
            "url": "https://justice.gov.bf/wp-content/uploads/2025/08/loi-045-2023_ALT-portant-revision-consitutionnelle-1.pdf",
            "legalBasisCandidate": "改正憲法35条、個別指定法未取得",
            "note": "2024年1月22日公布・同年11月30日頃施行とされる改正憲法第35条について、ConstitutioNet・NYU GlobaLexの複数の独立した解説記事で「法律により公用語と定められた国内諸語が公用語、フランス語・英語は作業言語」という内容を確認した。ただし改正後の条文原文そのものは入手できておらず、二次資料による確認にとどまるためconfirmed_partialを維持する。個別の公用語指定法も未取得。 旧出典: 制作時の法令・政府資料候補 https://justice.gov.bf/wp-content/uploads/2025/08/loi-045-2023_ALT-portant-revision-consitutionnelle-1.pdf。【2026-12-22 言語点検】ブルキナファソ司法省・憲法改正法45-2023/ALT（第1条による憲法第35条改正）：法律で公用語化した国語が公用語。英語とフランス語は作業言語。個別指定法は未確認。 出典: https://justice.gov.bf/wp-content/uploads/2025/08/loi-045-2023_ALT-portant-revision-consitutionnelle-1.pdf。確認水準: 本文確認、個別指定法未確認。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "ISO 4217準拠転載一覧 / SIX公式情報",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "2026-09-17版ISO 4217準拠と記載のIBAN.com（2026-11-18更新）で国・地域とコードの一致を確認。SIX原本XML取得不可。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.mofa.go.jp/mofaj/area/burkina/data.html"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "【マージ前最終確認ラウンド追記】重複点検の結果、旧3項目目「ティエベレでは幾何学模様で飾られた伝統的な建築が見られる。」が、本記事の世界遺産欄「ティエベレの王宮」と同一の題材を重複して紹介していたため、別の話題に差し替えた。出典: UNESCO無形文化遺産(ich.unesco.org)「Cultural practices and expressions linked to Balafon and Kolintang」。2012年にマリ・ブルキナファソ・コートジボワールの共同提案で人類の無形文化遺産代表一覧表に登録され、2024年(第19回政府間委員会)にインドネシアのコリンタンを含む形で拡張登録された。UNESCO公式ページで直接確認済み。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/bf",
        "status": "confirmed_partial",
        "note": "登録4件・うち代表3件掲載（2026-12-15確認）。分類・個別URL・登録件数を実装時に照合。 国別登録総数4件はUNESCO一覧で確認したが、個別物件の分類・英名・登録年は一覧または個別ページの抜粋照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "Ruins of Loropéni",
            "japaneseName": "ロロペニの遺跡",
            "category": "文化遺産",
            "year": 2009,
            "url": "https://whc.unesco.org/en/list/1225/"
          },
          {
            "name": "W-Arly-Pendjari Complex",
            "japaneseName": "W-アーリー-ペンジャリ保護地域群",
            "category": "自然遺産",
            "year": 1996,
            "url": "https://whc.unesco.org/en/list/749/",
            "note": "登録年の注記: 1996（拡張2017）"
          },
          {
            "name": "Royal Court of Tiébélé",
            "japaneseName": "ティエベレの王宮",
            "category": "文化遺産",
            "year": 2024,
            "url": "https://whc.unesco.org/en/list/1713/"
          }
        ]
      }
    }
  },
  bn: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/brunei/data.html",
            "statYear": 2024,
            "note": "候補データの人口統計年注記: 「2024年・ブルネイ財務経済省（外務省掲載）」。原数値(rawValue)は候補データに記載がなく未取得。推測で補完せず、今後の総合品質点検への引き継ぎ事項とする。",
            "status": "confirmed_partial"
          },
          "area": {
            "sourceName": "外務省基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/brunei/data.html",
            "rawValueKm2": 5765,
            "comparisonBasisKm2": 377973.68,
            "note": "面積の生値はVer.4候補データの値をそのまま採用。出典ページでの個別の統計年明記は確認できなかった。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補",
            "url": "https://www.information.gov.bn/Pages/AboutBrunei.aspx",
            "legalBasisCandidate": "政府情報局。現行憲法の原文は追加照合",
            "note": "現行の正文・条番号・各言語の法的位置づけを確認。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "ISO 4217準拠転載一覧 / SIX公式情報",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "2026-09-17版ISO 4217準拠と記載のIBAN.com（2026-11-18更新）で国・地域とコードの一致を確認。SIX原本XML取得不可。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.mofa.go.jp/mofaj/area/brunei/data.html"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "【マージ前最終確認ラウンド追記】重複点検の結果、旧3項目目「国名のダルサラームは「平安の家」を意味する。」が、本記事の国旗の意味欄(国章の帯に記された国名「ブルネイ・ダルサラーム(平安の家)」の説明)と同一内容を繰り返していたため、別の話題に差し替えた。出典: 元首の宮殿イスタナ・ヌルル・イマンについて、ギネス世界記録(guinnessworldrecords.com)が「世界最大の個人住宅」として認定していることを複数の独立した二次資料(Lonely Planet等)が一致して報じている。ブルネイ政府公式資料での直接確認はできていないため、confirmed_partialを維持する。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/bn",
        "status": "confirmed",
        "note": "登録なし（2026-12-15 UNESCO確認）。分類・個別URL・登録件数を実装時に照合。 登録0件という結果は締約国一覧ページで直接確認できる完全な確認と判断し、confirmedとした。",
        "items": []
      }
    }
  },
  bi: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/brundi/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行：ブルンジ人口2025年",
            "url": "https://data.worldbank.org/country/burundi",
            "statYear": 2025,
            "note": "2025年の原典掲載値14,390,003を確認。旧v4概数14,390,000から原数値へ。 旧外務省報道発表URLは人口の根拠から除外。",
            "status": "confirmed_partial",
            "rawValue": 14390003
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/brundi/data.html",
            "rawValueKm2": 27800,
            "comparisonBasisKm2": 377973.68,
            "note": "外務省採用面積。対象領域の厳密な内訳（陸地/水域/係争地等）は原典で確認できた範囲のみ採用。未確定は記録しUI変更禁止。 2026年12月16日外務省基礎データ本文再確認（2.78万km²）。 領域の範囲: 採用元の国別掲載範囲。詳細内訳未確定",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "ブルンジ官報：2014年11月3日法第1/31号 第4・5条 / 2018年憲法第4条（英訳） / 東アフリカ共同体",
            "url": "https://amategeko.gov.bi/wp-content/uploads/2019/11/BOB_No11-2014.pdf#page=9",
            "legalBasisCandidate": "2018年憲法第4条・2014年言語法第4・5条（v4記録）。法令原文画像を確認したとの制作記録。スワヒリ語の使用実態は別扱い。",
            "note": "候補データ(statusSuggestion: partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、他の確認済み項目があっても全体はconfirmed_partialに留める。見出しと条文本体の区別、現行改正後正文の優先は候補データの調査方針どおり。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "IBAN.com ISO 4217一覧（2026年9月17日版に基づく二次資料） / SIX ISO 4217管理機関・現行一覧入口",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "SIX現行XMLは取得未完。2026年9月17日版とする二次一覧に照合。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.mae.gov.bi/en/national-symbols/",
        "note": "候補データの色・形状の象徴説明(各項目statusSuggestion: partial)を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(statusSuggestion: partial)をそのまま採用。v5パッケージの重複点検で整理済み。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO 世界遺産国別一覧",
        "url": "https://whc.unesco.org/en/statesparties/bi",
        "status": "confirmed",
        "note": "国別総数と掲載件数は別。共有遺産含む。無形文化遺産は含めない。 登録0件という結果は締約国一覧ページで直接確認できる完全な確認と判断し、confirmedとした。",
        "items": []
      }
    }
  },
  vn: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/vietnam/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "ベトナム国家統計局：2025年統計年鑑（検索抜粋）",
            "url": "https://www.nso.gov.vn/wp-content/uploads/2026/07/NG-TOAN-QUOC-2025.pdf#page=100",
            "statYear": 2025,
            "note": "公式年鑑検索抜粋に原数値102,345,320。PDF本文直接取得できず、原画像照合未完。公式HTML発表は約1億230万人。 旧外務省報道発表URLは人口の根拠から除外。",
            "status": "confirmed_partial",
            "rawValue": 102345320
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/vietnam/data.html",
            "rawValueKm2": 329241,
            "comparisonBasisKm2": 377973.68,
            "note": "外務省採用面積。対象領域の厳密な内訳（陸地/水域/係争地等）は原典で確認できた範囲のみ採用。未確定は記録しUI変更禁止。 2026年12月16日外務省基礎データ本文再確認（329,241km²）。 領域の範囲: 採用元の国別掲載範囲。詳細内訳未確定",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "2025年統合憲法第5条（法令英訳・二次掲載）",
            "url": "https://thuvienphapluat.vn/van-ban/EN/Bo-may-hanh-chinh/Integrated-document-52-VBHN-VPQH-2025-The-Constitution-of-the-Socialist-Republic-of-Vietnam/667918/tieng-anh.aspx",
            "legalBasisCandidate": "2025年統合憲法第5条（英訳）。国語と公用語を同一視しない。英訳の二次掲載。",
            "note": "候補データ(statusSuggestion: partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、他の確認済み項目があっても全体はconfirmed_partialに留める。見出しと条文本体の区別、現行改正後正文の優先は候補データの調査方針どおり。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "IBAN.com ISO 4217一覧（2026年9月17日版に基づく二次資料） / SIX ISO 4217管理機関・現行一覧入口",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "SIX現行XMLは取得未完。2026年9月17日版とする二次一覧に照合。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.thefactbook.org/vietnam/flag?edition=2021&marks=1",
        "note": "候補データの色・形状の象徴説明(各項目statusSuggestion: partial)を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(statusSuggestion: partial)をそのまま採用。v5パッケージの重複点検で整理済み。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO 世界遺産国別一覧",
        "url": "https://whc.unesco.org/en/statesparties/vn",
        "status": "confirmed_partial",
        "note": "国別総数と掲載件数は別。共有遺産含む。無形文化遺産は含めない。 国別登録総数9件はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "ハロン湾－カットバ諸島",
            "nameEn": "Ha Long Bay - Cat Ba Archipelago",
            "category": "自然",
            "year": 1994,
            "url": "https://whc.unesco.org/en/list/672/",
            "note": "石灰岩の島々が海から突き出す景観。2000年・2023年に拡張。"
          },
          {
            "name": "古都ホイアン",
            "nameEn": "Hoi An Ancient Town",
            "category": "文化",
            "year": 1999,
            "url": "https://whc.unesco.org/en/list/948/",
            "note": "海外との交易で栄えた港町。かつて日本人町があり、日本橋など文化交流の跡が残ります。"
          },
          {
            "name": "フエの建造物群",
            "nameEn": "Complex of Hué Monuments",
            "category": "文化",
            "year": 1993,
            "url": "https://whc.unesco.org/en/list/678/",
            "note": "歴代王朝の宮殿や陵墓などが残ります。"
          }
        ]
      }
    }
  },
  bj: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/benin/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行：ベナン人口2025年",
            "url": "https://data.worldbank.org/indicator/SP.POP.TOTL?locations=bj",
            "statYear": 2025,
            "note": "2025年の原典掲載値14,814,460を確認。旧v4概数14,810,000から原数値へ。 旧外務省報道発表URLは人口の根拠から除外。",
            "status": "confirmed_partial",
            "rawValue": 14814460
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/benin/data.html",
            "rawValueKm2": 112622,
            "comparisonBasisKm2": 377973.68,
            "note": "外務省採用面積。対象領域の厳密な内訳（陸地/水域/係争地等）は原典で確認できた範囲のみ採用。未確定は記録しUI変更禁止。 2026年12月16日外務省基礎データ本文再確認（112,622km²）。 領域の範囲: 採用元の国別掲載範囲。詳細内訳未確定",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "2025年改正反映憲法（大学掲載）",
            "url": "https://mjp.univ-perp.fr/constit/bj2025.htm",
            "legalBasisCandidate": "憲法第1条（2025年12月17日改正を反映した二次掲載）。改正後の統合掲載でフランス語を確認。憲法裁判所の署名版入口も収録、本文の直接照合は未完。",
            "note": "候補データ(statusSuggestion: partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、他の確認済み項目があっても全体はconfirmed_partialに留める。見出しと条文本体の区別、現行改正後正文の優先は候補データの調査方針どおり。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "IBAN.com ISO 4217一覧（2026年9月17日版に基づく二次資料） / SIX ISO 4217管理機関・現行一覧入口",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "SIX現行XMLは取得未完。2026年9月17日版とする二次一覧に照合。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.gouv.bj/pages/le-drapeau/",
        "note": "候補データの色・形状の象徴説明(各項目statusSuggestion: partial)を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(statusSuggestion: partial)をそのまま採用。v5パッケージの重複点検で整理済み。 総合品質点検第8弾：首都と政府機能所在地は既存首都欄に掲載済み。既存コトヌー表記も維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO 世界遺産国別一覧",
        "url": "https://whc.unesco.org/en/statesparties/bj",
        "status": "confirmed_partial",
        "note": "国別総数と掲載件数は別。共有遺産含む。無形文化遺産は含めない。 国別登録総数3件はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "アボメイの王宮群",
            "nameEn": "Royal Palaces of Abomey",
            "category": "文化",
            "year": 1985,
            "url": "https://whc.unesco.org/en/list/323/",
            "note": "ダホメ王国の王たちが築いた宮殿。"
          },
          {
            "name": "クタマク、バタマリバ人の土地",
            "nameEn": "Koutammakou, the Land of the Batammariba",
            "category": "文化",
            "year": 2004,
            "url": "https://whc.unesco.org/en/list/1140/",
            "note": "特徴的な土造りの住居が残るトーゴとの共有遺産。ベナン側は2023年拡張。"
          },
          {
            "name": "W-アーリー-ペンジャリ保護地域群",
            "nameEn": "W-Arly-Pendjari Complex",
            "category": "自然",
            "year": 1996,
            "url": "https://whc.unesco.org/en/list/749/",
            "note": "ベナン・ブルキナファソ・ニジェールにまたがる保護地域。2017年にベナンなどへ拡張。"
          }
        ]
      }
    }
  },
  ve: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/venezuela/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/venezuela/data.html",
            "statYear": 2024,
            "note": "v4採用値を維持。概数フラグは元データどおり。人口原数値の推測補完禁止。 2024年IMF採用値で最新推計ではない。",
            "status": "confirmed_partial",
            "rawValue": 26460000
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/venezuela/data.html",
            "rawValueKm2": 912050,
            "comparisonBasisKm2": 377973.68,
            "note": "外務省採用面積。対象領域の厳密な内訳（陸地/水域/係争地等）は原典で確認できた範囲のみ採用。未確定は記録しUI変更禁止。 領域の範囲: 外務省採用値912,050 km²。エセキボ等の係争領域を含むかは今回未確定。領有の主張を意味しない。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "2009年改正反映憲法第9条（英訳・二次）",
            "url": "https://www.constituteproject.org/constitution/Venezuela_2009?lang=en",
            "legalBasisCandidate": "1999年憲法第9条（2009年改正反映英訳）。先住民言語の公用語としての対象範囲を保持。",
            "note": "候補データ(statusSuggestion: partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、他の確認済み項目があっても全体はconfirmed_partialに留める。見出しと条文本体の区別、現行改正後正文の優先は候補データの調査方針どおり。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "IBAN.com ISO 4217一覧（2026年9月17日版に基づく二次資料） / SIX ISO 4217管理機関 / SIX ISO 4217改訂第170号（2021年10月1日、VES/VED） / ISOリストの二次資料：VES・VED併記",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "SIX現行XMLは取得未完。2026年9月17日版とする二次一覧に照合。 VESを表示、VED併記の根拠は改訂170号。無効と断定しない。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.thefactbook.org/venezuela/flag?edition=2024",
        "note": "候補データの色・形状の象徴説明(各項目statusSuggestion: partial)を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(statusSuggestion: partial)をそのまま採用。v5パッケージの重複点検で整理済み。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO 世界遺産国別一覧",
        "url": "https://whc.unesco.org/en/statesparties/ve",
        "status": "confirmed_partial",
        "note": "国別総数と掲載件数は別。共有遺産含む。無形文化遺産は含めない。 国別登録総数3件はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "カナイマ国立公園",
            "nameEn": "Canaima National Park",
            "category": "自然",
            "year": 1994,
            "url": "https://whc.unesco.org/en/list/701/",
            "note": "卓状の山々が広がる国立公園。エンジェルフォールはここにある世界有数の落差の滝です。"
          },
          {
            "name": "コロとその港",
            "nameEn": "Coro and its Port",
            "category": "文化",
            "year": 1993,
            "url": "https://whc.unesco.org/en/list/658/",
            "note": "土を用いた建築が残る歴史地区。保存上の課題から2005年に危機遺産となり、2026年も指定が続いています。"
          },
          {
            "name": "カラカスの大学都市",
            "nameEn": "Ciudad Universitaria de Caracas",
            "category": "文化",
            "year": 2000,
            "url": "https://whc.unesco.org/en/list/986/",
            "note": "建築と芸術を組み合わせた大学キャンパス。"
          }
        ]
      }
    }
  },
  by: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/belarus/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/belarus/data.html",
            "statYear": 2026,
            "note": "v4採用値を維持。概数フラグは元データどおり。人口原数値の推測補完禁止。",
            "status": "confirmed_partial",
            "rawValue": 9060000
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/belarus/data.html",
            "rawValueKm2": 207600,
            "comparisonBasisKm2": 377973.68,
            "note": "外務省採用面積。対象領域の厳密な内訳（陸地/水域/係争地等）は原典で確認できた範囲のみ採用。未確定は記録しUI変更禁止。 領域の範囲: 採用元の国別掲載範囲。詳細内訳未確定",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "WIPO Lex：2022年改正憲法第17条",
            "url": "https://www.wipo.int/wipolex/ru/legislation/details/22364",
            "legalBasisCandidate": "2022年改正後憲法第17条（WIPO Lex掲載）。旧1994年版の単一言語規定を採用しない。",
            "note": "候補データ(statusSuggestion: partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、他の確認済み項目があっても全体はconfirmed_partialに留める。見出しと条文本体の区別、現行改正後正文の優先は候補データの調査方針どおり。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "IBAN.com ISO 4217一覧（2026年9月17日版に基づく二次資料） / SIX ISO 4217管理機関・現行一覧入口",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "SIX現行XMLは取得未完。2026年9月17日版とする二次一覧に照合。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.thefactbook.org/belarus/flag?edition=2024",
        "note": "候補データの色・形状の象徴説明(各項目statusSuggestion: partial)を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(statusSuggestion: partial)をそのまま採用。v5パッケージの重複点検で整理済み。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO 世界遺産国別一覧",
        "url": "https://whc.unesco.org/en/statesparties/by",
        "status": "confirmed_partial",
        "note": "国別総数と掲載件数は別。共有遺産含む。無形文化遺産は含めない。 国別登録総数4件はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "ミール地方の城と関連建物群",
            "nameEn": "Mir Castle Complex",
            "category": "文化",
            "year": 2000,
            "url": "https://whc.unesco.org/en/list/625/",
            "note": "塔と城壁を備えた歴史ある城。 ゴシック様式など複数の時代の建築様式が見られます。"
          },
          {
            "name": "ネースヴィジのラジヴィール家の建築、住居、文化的複合体",
            "nameEn": "Architectural, Residential and Cultural Complex of the Radziwill Family at Nesvizh",
            "category": "文化",
            "year": 2005,
            "url": "https://whc.unesco.org/en/list/1196/",
            "note": "貴族の宮殿とその周辺に残る建築群。"
          },
          {
            "name": "ビャウォヴィエジャの森",
            "nameEn": "Białowieża Forest",
            "category": "自然",
            "year": 1979,
            "url": "https://whc.unesco.org/en/list/33/",
            "note": "ポーランドとの共有遺産。1992年・2014年に拡張。 ポーランドとの国境をまたいでいます。"
          }
        ]
      }
    }
  },
  bz: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/belize/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行：人口（2025年）",
            "url": "https://data.worldbank.org/country/BZ",
            "statYear": 2025,
            "note": "v4採用値を維持。概数フラグは元データどおり。人口原数値の推測補完禁止。",
            "status": "confirmed_partial",
            "rawValue": 422924
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/belize/data.html",
            "rawValueKm2": 22970,
            "comparisonBasisKm2": 377973.68,
            "note": "外務省採用面積。対象領域の厳密な内訳（陸地/水域/係争地等）は原典で確認できた範囲のみ採用。未確定は記録しUI変更禁止。 領域の範囲: 採用元の国別掲載範囲。詳細内訳未確定",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/belize/data.html",
            "legalBasisCandidate": "外務省基礎データ。英語の公用語表記を採用。憲法に明文規定があるとは断定しない。",
            "note": "候補データ(statusSuggestion: partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、他の確認済み項目があっても全体はconfirmed_partialに留める。見出しと条文本体の区別、現行改正後正文の優先は候補データの調査方針どおり。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "IBAN.com ISO 4217一覧（2026年9月17日版に基づく二次資料） / SIX ISO 4217管理機関・現行一覧入口",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "SIX現行XMLは取得未完。2026年9月17日版とする二次一覧に照合。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://nichbelize.org/belize-flag-2026/",
        "note": "候補データの色・形状の象徴説明(各項目statusSuggestion: partial)を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(statusSuggestion: partial)をそのまま採用。v5パッケージの重複点検で整理済み。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO 世界遺産国別一覧",
        "url": "https://whc.unesco.org/en/statesparties/bz",
        "status": "confirmed_partial",
        "note": "国別総数と掲載件数は別。共有遺産含む。無形文化遺産は含めない。 国別登録総数1件はUNESCO一覧で確認したが、掲載1件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "ベリーズのバリア・リーフ保護区",
            "nameEn": "Belize Barrier Reef Reserve System",
            "category": "自然",
            "year": 1996,
            "url": "https://whc.unesco.org/en/list/764/",
            "note": "サンゴ礁や環礁、マングローブを含む7つの保護区。保全対策が進み、2018年に危機遺産リストから外れました。"
          }
        ]
      }
    }
  },
  pe: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/peru/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/peru/data.html",
            "statYear": 2025,
            "note": "v4採用値を維持。概数フラグは元データどおり。人口原数値の推測補完禁止。",
            "status": "confirmed_partial",
            "rawValue": 34570000
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/peru/data.html",
            "rawValueKm2": 1290000,
            "comparisonBasisKm2": 377973.68,
            "note": "外務省採用面積。対象領域の厳密な内訳（陸地/水域/係争地等）は原典で確認できた範囲のみ採用。未確定は記録しUI変更禁止。 領域の範囲: 採用元の国別掲載範囲。詳細内訳未確定",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "2026年更新憲法第48条（法律情報サイト）",
            "url": "https://www.legalidad.pe/codigos/constitucion-politica-del-peru-actualizada-2026",
            "legalBasisCandidate": "憲法第48条（2026年更新とする二次掲載）。スペイン語と地域ごとの先住民言語。最新版官報原文の完全照合は未完。",
            "note": "候補データ(statusSuggestion: partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、他の確認済み項目があっても全体はconfirmed_partialに留める。見出しと条文本体の区別、現行改正後正文の優先は候補データの調査方針どおり。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "IBAN.com ISO 4217一覧（2026年9月17日版に基づく二次資料） / SIX ISO 4217管理機関・現行一覧入口",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "SIX現行XMLは取得未完。2026年9月17日版とする二次一覧に照合。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://busquedas.elperuano.pe/dispositivo/NL/2363369-4",
        "note": "候補データの色・形状の象徴説明(各項目statusSuggestion: partial)を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(statusSuggestion: partial)をそのまま採用。v5パッケージの重複点検で整理済み。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO 世界遺産国別一覧",
        "url": "https://whc.unesco.org/en/statesparties/pe",
        "status": "confirmed_partial",
        "note": "国別総数と掲載件数は別。共有遺産含む。無形文化遺産は含めない。 国別登録総数13件はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "マチュ・ピチュの歴史保護区",
            "nameEn": "Historic Sanctuary of Machu Picchu",
            "category": "複合",
            "year": 1983,
            "url": "https://whc.unesco.org/en/list/274/",
            "note": "山の尾根に築かれたインカ時代の遺構と、周囲の山岳自然を保護する遺産。"
          },
          {
            "name": "ナスカとパルパの地上絵",
            "nameEn": "Lines and Geoglyphs of Nasca and Palpa",
            "category": "文化",
            "year": 1994,
            "url": "https://whc.unesco.org/en/list/700/",
            "note": "乾燥した大地に描かれた、動物や幾何学模様などの巨大な図形。"
          },
          {
            "name": "クスコ市街",
            "nameEn": "City of Cuzco",
            "category": "文化",
            "year": 1983,
            "url": "https://whc.unesco.org/en/list/273/",
            "note": "インカ時代の石組みとスペイン統治期の建築が残る都市。"
          }
        ]
      }
    }
  },
  be: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/belgium/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "Statbel：2026年1月1日人口",
            "url": "https://statbel.fgov.be/en/news/1-january-2026-belgium-had-11867634-inhabitants",
            "statYear": 2026,
            "note": "v4採用値を維持。概数フラグは元データどおり。人口原数値の推測補完禁止。",
            "status": "confirmed_partial",
            "rawValue": 11867634
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/belgium/data.html",
            "rawValueKm2": 30528,
            "comparisonBasisKm2": 377973.68,
            "note": "外務省採用面積。対象領域の厳密な内訳（陸地/水域/係争地等）は原典で確認できた範囲のみ採用。未確定は記録しUI変更禁止。 領域の範囲: 採用元の国別掲載範囲。詳細内訳未確定",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "ベルギー政府：3公用語",
            "url": "https://business.belgium.be/belgium-at-the-heart-of-your-investment-plans",
            "legalBasisCandidate": "ベルギー政府対外情報。3言語。地域による行政上の使用言語の区別あり。憲法の条番号を推測しない。",
            "note": "候補データ(statusSuggestion: partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、他の確認済み項目があっても全体はconfirmed_partialに留める。見出しと条文本体の区別、現行改正後正文の優先は候補データの調査方針どおり。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "IBAN.com ISO 4217一覧（2026年9月17日版に基づく二次資料） / SIX ISO 4217管理機関・現行一覧入口",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "SIX現行XMLは取得未完。2026年9月17日版とする二次一覧に照合。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.monarchie.be/nl/node/14175",
        "note": "候補データの色・形状の象徴説明(各項目statusSuggestion: partial)を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(statusSuggestion: partial)をそのまま採用。v5パッケージの重複点検で整理済み。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO 世界遺産国別一覧",
        "url": "https://whc.unesco.org/en/statesparties/be",
        "status": "confirmed_partial",
        "note": "国別総数と掲載件数は別。共有遺産含む。無形文化遺産は含めない。 国別登録総数16件はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "ブリュッセルのグラン・プラス",
            "nameEn": "La Grand-Place, Brussels",
            "category": "文化",
            "year": 1998,
            "url": "https://whc.unesco.org/en/list/857/",
            "note": "華やかなギルドハウスなどに囲まれた広場。"
          },
          {
            "name": "ブルージュ歴史地区",
            "nameEn": "Historic Centre of Brugge",
            "category": "文化",
            "year": 2000,
            "url": "https://whc.unesco.org/en/list/996/",
            "note": "運河と中世の街並みが残る都市。"
          },
          {
            "name": "ベルギーとフランスの鐘楼群",
            "nameEn": "Belfries of Belgium and France",
            "category": "文化",
            "year": 1999,
            "url": "https://whc.unesco.org/en/list/943/",
            "note": "都市の自治や発展を伝える鐘楼群。2005年拡張。"
          }
        ]
      }
    }
  },
  pl: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/poland/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "ポーランド中央統計局：2026年7月公表",
            "url": "https://ssgk.stat.gov.pl/07.2026/index_en.html",
            "statYear": 2026,
            "note": "v4採用値を維持。概数フラグは元データどおり。人口原数値の推測補完禁止。",
            "status": "confirmed_partial",
            "rawValue": 37200000
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/poland/data.html",
            "rawValueKm2": 313900,
            "comparisonBasisKm2": 377973.68,
            "note": "外務省採用面積。対象領域の厳密な内訳（陸地/水域/係争地等）は原典で確認できた範囲のみ採用。未確定は記録しUI変更禁止。 領域の範囲: 採用元の国別掲載範囲。詳細内訳未確定",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "ポーランド上院：憲法第27条",
            "url": "https://www.senat.gov.pl/en/about-the-senate/konstytucja/chapter-i/",
            "legalBasisCandidate": "憲法第27条（上院公式英訳）。少数民族の権利に関する但書と公用語を混同しない。",
            "note": "候補データ(statusSuggestion: partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、他の確認済み項目があっても全体はconfirmed_partialに留める。見出しと条文本体の区別、現行改正後正文の優先は候補データの調査方針どおり。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "IBAN.com ISO 4217一覧（2026年9月17日版に基づく二次資料） / SIX ISO 4217管理機関・現行一覧入口",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "SIX現行XMLは取得未完。2026年9月17日版とする二次一覧に照合。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.gov.pl/web/diplomacy/polands-day-of-the-flag",
        "note": "候補データの色・形状の象徴説明(各項目statusSuggestion: partial)を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(statusSuggestion: partial)をそのまま採用。v5パッケージの重複点検で整理済み。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO 世界遺産国別一覧",
        "url": "https://whc.unesco.org/en/statesparties/pl",
        "status": "confirmed_partial",
        "note": "国別総数と掲載件数は別。共有遺産含む。無形文化遺産は含めない。 国別登録総数18件はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "ワルシャワ歴史地区",
            "nameEn": "Historic Centre of Warsaw",
            "category": "文化",
            "year": 1980,
            "url": "https://whc.unesco.org/en/list/30/",
            "note": "戦争による破壊から歴史的街並みを復元した地区。"
          },
          {
            "name": "クラクフ歴史地区",
            "nameEn": "Historic Centre of Kraków",
            "category": "文化",
            "year": 1978,
            "url": "https://whc.unesco.org/en/list/29/",
            "note": "広場や教会、王宮などが残る古都。"
          },
          {
            "name": "アウシュヴィッツ・ビルケナウ ナチス・ドイツの強制・絶滅収容所（1940–1945年）",
            "nameEn": "Auschwitz Birkenau German Nazi Concentration and Extermination Camp (1940-1945)",
            "category": "文化",
            "year": 1979,
            "url": "https://whc.unesco.org/en/list/31/",
            "note": "迫害と大量虐殺の歴史を伝え、平和と人権について考える遺産。"
          }
        ]
      }
    }
  },
  ba: {
    "confirmedDate": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/bosnia_h/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)が全10か国でSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行：2025年人口",
            "url": "https://data.worldbank.org/country/bosnia-and-herzegovina",
            "statYear": 2025,
            "note": "v4採用値を維持。概数フラグは元データどおり。人口原数値の推測補完禁止。",
            "status": "confirmed_partial",
            "rawValue": 3140095
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/bosnia_h/data.html",
            "rawValueKm2": 51000,
            "comparisonBasisKm2": 377973.68,
            "note": "外務省採用面積。対象領域の厳密な内訳（陸地/水域/係争地等）は原典で確認できた範囲のみ採用。未確定は記録しUI変更禁止。 領域の範囲: 採用元の国別掲載範囲。詳細内訳未確定",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "OHR：連邦構成体憲法改正決定",
            "url": "https://www.ohr.int/decision-on-constitutional-amendments-in-the-federation/",
            "legalBasisCandidate": "OHR 2002年連邦構成体憲法改正決定。連邦構成体の規定を国家憲法の条文と混同しない。国家全体の法的根拠の完全照合は未完。",
            "note": "候補データ(statusSuggestion: partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、他の確認済み項目があっても全体はconfirmed_partialに留める。見出しと条文本体の区別、現行改正後正文の優先は候補データの調査方針どおり。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "IBAN.com ISO 4217一覧（2026年9月17日版に基づく二次資料） / SIX ISO 4217管理機関・現行一覧入口",
            "url": "https://www.iban.com/currency-codes",
            "additionalUrl": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "note": "SIX現行XMLは取得未完。2026年9月17日版とする二次一覧に照合。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.ohr.int/ohr_archive/ohr-bulletin-65-06-february-1998/",
        "note": "候補データの色・形状の象徴説明(各項目statusSuggestion: partial)を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(statusSuggestion: partial)をそのまま採用。v5パッケージの重複点検で整理済み。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO 世界遺産国別一覧",
        "url": "https://whc.unesco.org/en/statesparties/ba",
        "status": "confirmed_partial",
        "note": "国別総数と掲載件数は別。共有遺産含む。無形文化遺産は含めない。 国別登録総数5件はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "モスタル旧市街の古橋地区",
            "nameEn": "Old Bridge Area of the Old City of Mostar",
            "category": "文化",
            "year": 2005,
            "url": "https://whc.unesco.org/en/list/946/",
            "note": "ネレトヴァ川の石橋と歴史地区。古橋は紛争で失われた後、再建されました。"
          },
          {
            "name": "ヴィシェグラードのメフメド・パシャ・ソコロヴィッチ橋",
            "nameEn": "Mehmed Paša Sokolović Bridge in Višegrad",
            "category": "文化",
            "year": 2007,
            "url": "https://whc.unesco.org/en/list/1260/",
            "note": "オスマン帝国時代に築かれた石造アーチ橋。"
          },
          {
            "name": "中世墓碑ステチュツィの墓所群",
            "nameEn": "Stećci Medieval Tombstone Graveyards",
            "category": "文化",
            "year": 2016,
            "url": "https://whc.unesco.org/en/list/1504/",
            "note": "彫刻のある中世の石墓碑が残る複数国の共有遺産。"
          }
        ]
      }
    }
  },
  bw: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/botswana/data.html",
        "status": "confirmed_partial",
        "note": "総合品質点検第8弾：ダイヤモンド産業は豆知識で維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)がSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行 World Development Indicators（2025年人口、推計を含む）",
            "url": "https://data.worldbank.org/country/botswana",
            "statYear": 2025,
            "note": "候補データ(Ver.4、confirmed_partial)の人口原数値・統計年・概数フラグをそのまま採用。",
            "status": "confirmed_partial",
            "rawValue": 2562122
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/botswana/data.html",
            "rawValueKm2": 567000,
            "comparisonBasisKm2": 377973.68,
            "note": "候補データ(Ver.4)の面積生値・概数フラグ(概数)をそのまま採用。PR #171の表示仕様で都度算出し、候補のjapanAreaComparisonDraft/japanAreaRatioは本番表示の入力にしていない。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補(Ver.4)",
            "url": "https://www.mofa.go.jp/mofaj/area/botswana/data.html",
            "legalBasisCandidate": "英語（公用語）、ツワナ語（国語）",
            "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、全体はconfirmed_partialに留める。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "SIX公式情報 / EU TED公式コード一覧",
            "url": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "additionalUrl": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html",
            "note": "EU TED公式コード一覧（20260105-0）で照合済み（v3・v4）。SIX List One XMLは取得不可、原本との照合未実施。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://botswanamission.ch/national-symbols/",
        "note": "候補データ(Ver.4)の色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。形状・個数・固有名・歴史的由来は失わずtext-only項目として保持。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。候補データのflagMeaningSourceStatus: 政府・法令等の確認済み部分あり（細部は要追加確認）"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "note": "公開資料で主要な料理を照合。全食材・地域差の一次資料確認は未完了。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/bw",
        "status": "confirmed_partial",
        "note": "国別登録総数2件(単純合算)はUNESCO一覧で確認したが、掲載2件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "ツォディロ",
            "nameEn": "Tsodilo",
            "category": "文化",
            "year": 2001,
            "url": "https://whc.unesco.org/en/list/1021",
            "note": "岩絵が残る丘陵地。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "オカバンゴ・デルタ",
            "nameEn": "Okavango Delta",
            "category": "自然",
            "year": 2014,
            "url": "https://whc.unesco.org/en/list/1432",
            "note": "内陸に広がる湿地と多様な野生動物。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          }
        ]
      }
    }
  },
  bo: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/bolivia/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)がSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行 World Development Indicators（2025年人口、推計を含む）",
            "url": "https://data.worldbank.org/country/BO",
            "statYear": 2025,
            "note": "候補データ(Ver.4、confirmed_partial)の人口原数値・統計年・概数フラグをそのまま採用。",
            "status": "confirmed_partial",
            "rawValue": 12581843
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/bolivia/data.html",
            "rawValueKm2": 1100000,
            "comparisonBasisKm2": 377973.68,
            "note": "候補データ(Ver.4)の面積生値・概数フラグ(概数)をそのまま採用。PR #171の表示仕様で都度算出し、候補のjapanAreaComparisonDraft/japanAreaRatioは本番表示の入力にしていない。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補(Ver.4)",
            "url": "https://www.mofa.go.jp/mofaj/area/bolivia/data.html",
            "legalBasisCandidate": "スペイン語および憲法で定める36の先住民言語（ケチュア語、アイマラ語など）",
            "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、全体はconfirmed_partialに留める。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "SIX公式情報 / EU TED公式コード一覧",
            "url": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "additionalUrl": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html",
            "note": "EU TED公式コード一覧（20260105-0）で照合済み（v3・v4）。SIX List One XMLは取得不可、原本との照合未実施。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.gacetaoficialdebolivia.gob.bo/normas/verGratis_gob/56983",
        "note": "候補データ(Ver.4)の色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。形状・個数・固有名・歴史的由来は失わずtext-only項目として保持。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。候補データのflagMeaningSourceStatus: 政府・法令等の確認済み部分あり（細部は要追加確認）"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。 総合品質点検第8弾：首都と政府所在地の区別は紹介と既存首都欄で維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "note": "公開資料で主要な料理を照合。全食材・地域差の一次資料確認は未完了。 法令の転載でポトシのサルテーニャを確認。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/bo",
        "status": "confirmed_partial",
        "note": "国別登録総数7件(単純合算)はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "ポトシ市街",
            "nameEn": "City of Potosí",
            "category": "文化",
            "year": 1987,
            "url": "https://whc.unesco.org/en/list/420",
            "note": "銀山の歴史を伝える都市。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "古都スクレ",
            "nameEn": "Historic City of Sucre",
            "category": "文化",
            "year": 1991,
            "url": "https://whc.unesco.org/en/list/566",
            "note": "歴史的建造物が残る憲法上の首都。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "ティワナク：ティワナク文化の宗教的・政治的中心地",
            "nameEn": "Tiwanaku: Spiritual and Political Centre of the Tiwanaku Culture",
            "category": "文化",
            "year": 2000,
            "url": "https://whc.unesco.org/en/list/567",
            "note": "アンデスの古代文明の遺跡。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          }
        ]
      }
    }
  },
  pt: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/portugal/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)がSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行 World Development Indicators（2025年人口、推計を含む）",
            "url": "https://data.worldbank.org/country/portugal",
            "statYear": 2025,
            "note": "2026-12-23確認。世界銀行国別ページPopulation, totalの2025年値11,405,627人（年央推計）を万人単位で四捨五入。旧候補値10,804,871人は同年の現行公開値と不一致のため置換。ポルトガル統計局INEの2026年7月広報は2025年末11,424,031人、行政記録と居住判定への方法変更を報告（検索取得本文）。WDIの改訂履歴との直接対応は未確認。https://www.ine.pt/ine_novidades/semin/INEWS66/index.html",
            "status": "confirmed_partial",
            "rawValue": 11405627
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/portugal/data.html",
            "rawValueKm2": 92225,
            "comparisonBasisKm2": 377973.68,
            "note": "候補データ(Ver.4)の面積生値・概数フラグ(確定値)をそのまま採用。PR #171の表示仕様で都度算出し、候補のjapanAreaComparisonDraft/japanAreaRatioは本番表示の入力にしていない。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補(Ver.4)",
            "url": "https://www.mofa.go.jp/mofaj/area/portugal/data.html",
            "legalBasisCandidate": "ポルトガル語。ミランダ・ド・ドウロ地域ではミランダ語も公的に認められている。",
            "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、全体はconfirmed_partialに留める。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "SIX公式情報 / EU TED公式コード一覧",
            "url": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "additionalUrl": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html",
            "note": "EU TED公式コード一覧（20260105-0）で照合済み（v3・v4）。SIX List One XMLは取得不可、原本との照合未実施。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.presidencia.pt/en-en/president-of-the-republic/the-presidency/national-symbols/national-flag/",
        "note": "候補データ(Ver.4)の色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。形状・個数・固有名・歴史的由来は失わずtext-only項目として保持。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。候補データのflagMeaningSourceStatus: 大統領府博物館の1910年委員会報告解説を確認。紋章の伝承と区別。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "note": "公開資料で主要な料理を照合。全食材・地域差の一次資料確認は未完了。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/pt",
        "status": "confirmed_partial",
        "note": "国別登録総数17件(単純合算)はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "シントラの文化的景観",
            "nameEn": "Cultural Landscape of Sintra",
            "category": "文化",
            "year": 1995,
            "url": "https://whc.unesco.org/en/list/723",
            "note": "宮殿や庭園が丘陵地に広がる。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "ポルト歴史地区、ルイス1世橋およびセラ・ド・ピラール修道院",
            "nameEn": "Historic Centre of Oporto, Luiz I Bridge and Monastery of Serra do Pilar",
            "category": "文化",
            "year": 1996,
            "url": "https://whc.unesco.org/en/list/755",
            "note": "ドウロ川沿いの歴史的都市景観。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "トマールのキリスト教修道院",
            "nameEn": "Convent of Christ in Tomar",
            "category": "文化",
            "year": 1983,
            "url": "https://whc.unesco.org/en/list/265",
            "note": "騎士団の歴史を伝える建築群。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          }
        ]
      }
    }
  },
  hn: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/honduras/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)がSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行 World Development Indicators（2025年人口、推計を含む）",
            "url": "https://data.worldbank.org/country/honduras",
            "statYear": 2025,
            "note": "候補データ(Ver.4、confirmed_partial)の人口原数値・統計年・概数フラグをそのまま採用。",
            "status": "confirmed_partial",
            "rawValue": 11005850
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/honduras/data.html",
            "rawValueKm2": 112490,
            "comparisonBasisKm2": 377973.68,
            "note": "候補データ(Ver.4)の面積生値・概数フラグ(確定値)をそのまま採用。PR #171の表示仕様で都度算出し、候補のjapanAreaComparisonDraft/japanAreaRatioは本番表示の入力にしていない。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補(Ver.4)",
            "url": "https://www.mofa.go.jp/mofaj/area/honduras/data.html",
            "legalBasisCandidate": "スペイン語",
            "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、全体はconfirmed_partialに留める。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "SIX公式情報 / EU TED公式コード一覧",
            "url": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "additionalUrl": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html",
            "note": "EU TED公式コード一覧（20260105-0）で照合済み（v3・v4）。SIX List One XMLは取得不可、原本との照合未実施。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.unmissions.org/en/peacekeeping/news/minursos-peacekeepers-national-day-of-honduras",
        "note": "候補データ(Ver.4)の色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。形状・個数・固有名・歴史的由来は失わずtext-only項目として保持。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。候補データのflagMeaningSourceStatus: 政府・法令等の確認済み部分あり（細部は要追加確認）"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "note": "公開資料で主要な料理を照合。全食材・地域差の一次資料確認は未完了。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/hn",
        "status": "confirmed_partial",
        "note": "国別登録総数2件(単純合算)はUNESCO一覧で確認したが、掲載2件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "コパンのマヤ遺跡",
            "nameEn": "Maya Site of Copan",
            "category": "文化",
            "year": 1980,
            "url": "https://whc.unesco.org/en/list/129",
            "note": "マヤ文明の石碑や階段が残る遺跡。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "リオ・プラタノ生物圏保存地域",
            "nameEn": "Río Plátano Biosphere Reserve",
            "category": "自然",
            "year": 1982,
            "url": "https://whc.unesco.org/en/list/196",
            "note": "熱帯林と河川の生態系を守る地域。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          }
        ]
      }
    }
  },
  mh: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/marshall/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)がSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行 World Development Indicators（2025年人口、推計を含む）",
            "url": "https://data.worldbank.org/country/marshall-islands",
            "statYear": 2025,
            "note": "候補データ(Ver.4、confirmed_partial)の人口原数値・統計年・概数フラグをそのまま採用。",
            "status": "confirmed_partial",
            "rawValue": 36282
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/marshall/data.html",
            "rawValueKm2": 180,
            "comparisonBasisKm2": 377973.68,
            "note": "候補データ(Ver.4)の面積生値・概数フラグ(確定値)をそのまま採用。PR #171の表示仕様で都度算出し、候補のjapanAreaComparisonDraft/japanAreaRatioは本番表示の入力にしていない。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補(Ver.4)",
            "url": "https://www.mofa.go.jp/mofaj/area/marshall/data.html",
            "legalBasisCandidate": "マーシャル語、英語",
            "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、全体はconfirmed_partialに留める。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "SIX公式情報 / EU TED公式コード一覧",
            "url": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "additionalUrl": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html",
            "note": "EU TED公式コード一覧（20260105-0）で照合済み（v3・v4）。SIX List One XMLは取得不可、原本との照合未実施。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.rmiembassyus.org/about-2",
        "note": "候補データ(Ver.4)の色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。形状・個数・固有名・歴史的由来は失わずtext-only項目として保持。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。候補データのflagMeaningSourceStatus: 在米マーシャル諸島大使館の国旗説明本文を再確認。国章の説明とは区別。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "note": "公開資料で主要な料理を照合。全食材・地域差の一次資料確認は未完了。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/mh",
        "status": "confirmed_partial",
        "note": "国別登録総数1件(単純合算)はUNESCO一覧で確認したが、掲載1件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "ビキニ環礁核実験場",
            "nameEn": "Bikini Atoll Nuclear Test Site",
            "category": "文化",
            "year": 2010,
            "url": "https://whc.unesco.org/en/list/1339",
            "note": "核実験の歴史と人々への影響を伝える遺産。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          }
        ]
      }
    }
  },
  mg: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/madagascar/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)がSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行 World Development Indicators（2025年人口、推計を含む）",
            "url": "https://data.worldbank.org/country/madagascar",
            "statYear": 2025,
            "note": "候補データ(Ver.4、confirmed_partial)の人口原数値・統計年・概数フラグをそのまま採用。",
            "status": "confirmed_partial",
            "rawValue": 32740678
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/madagascar/data.html",
            "rawValueKm2": 587295,
            "comparisonBasisKm2": 377973.68,
            "note": "候補データ(Ver.4)の面積生値・概数フラグ(確定値)をそのまま採用。PR #171の表示仕様で都度算出し、候補のjapanAreaComparisonDraft/japanAreaRatioは本番表示の入力にしていない。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補(Ver.4)",
            "url": "https://www.mofa.go.jp/mofaj/area/madagascar/data.html",
            "legalBasisCandidate": "マダガスカル語、フランス語",
            "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、全体はconfirmed_partialに留める。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "SIX公式情報 / EU TED公式コード一覧",
            "url": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "additionalUrl": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html",
            "note": "EU TED公式コード一覧（20260105-0）で照合済み（v3・v4）。SIX List One XMLは取得不可、原本との照合未実施。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.thefactbook.org/madagascar",
        "note": "候補データ(Ver.4)の色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。形状・個数・固有名・歴史的由来は失わずtext-only項目として保持。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。候補データのflagMeaningSourceStatus: 配色と一般的解釈はv3参照資料を維持。現地政府による色の意味の公式説明は未確認。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "note": "公開資料で主要な料理を照合。全食材・地域差の一次資料確認は未完了。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/mg",
        "status": "confirmed_partial",
        "note": "国別登録総数3件(単純合算)はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "アンブヒマンガの丘の王領地",
            "nameEn": "Royal Hill of Ambohimanga",
            "category": "文化",
            "year": 2001,
            "url": "https://whc.unesco.org/en/list/950",
            "note": "王国の歴史と信仰を伝える丘。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "アンドレファナの乾燥林",
            "nameEn": "Andrefana Dry Forests",
            "category": "自然",
            "year": 1990,
            "url": "https://whc.unesco.org/en/list/494",
            "note": "石灰岩の尖った岩山や乾燥林が広がる。1990年登録のツィンギ・デ・ベマラ厳正自然保護区を2023年に拡張・改称。 [UNESCO個別本文・国別一覧を再確認。日本語名は英語名に基づく暫定訳。]"
          },
          {
            "name": "アツィナナナの雨林群",
            "nameEn": "Rainforests of the Atsinanana",
            "category": "自然",
            "year": 2007,
            "url": "https://whc.unesco.org/en/list/1257",
            "note": "固有の動植物が暮らす熱帯雨林。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          }
        ]
      }
    }
  },
  mw: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/malawi/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)がSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行 World Development Indicators（2025年人口、推計を含む）",
            "url": "https://data.worldbank.org/country/malawi",
            "statYear": 2025,
            "note": "候補データ(Ver.4、confirmed_partial)の人口原数値・統計年・概数フラグをそのまま採用。",
            "status": "confirmed_partial",
            "rawValue": 22216120
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/malawi/data.html",
            "rawValueKm2": 118000,
            "comparisonBasisKm2": 377973.68,
            "note": "候補データ(Ver.4)の面積生値・概数フラグ(概数)をそのまま採用。PR #171の表示仕様で都度算出し、候補のjapanAreaComparisonDraft/japanAreaRatioは本番表示の入力にしていない。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補(Ver.4)",
            "url": "https://www.mofa.go.jp/mofaj/area/malawi/data.html",
            "legalBasisCandidate": "英語（公用語）。チェワ語は広く使われる共通語。",
            "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、全体はconfirmed_partialに留める。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "SIX公式情報 / EU TED公式コード一覧",
            "url": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "additionalUrl": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html",
            "note": "EU TED公式コード一覧（20260105-0）で照合済み（v3・v4）。SIX List One XMLは取得不可、原本との照合未実施。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://malawilii.org/akn/mw/act/1967/10/eng%402014-12-31",
        "note": "候補データ(Ver.4)の色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。形状・個数・固有名・歴史的由来は失わずtext-only項目として保持。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。候補データのflagMeaningSourceStatus: 政府・法令等の確認済み部分あり（細部は要追加確認）"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "note": "公開資料で主要な料理を照合。全食材・地域差の一次資料確認は未完了。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/mw",
        "status": "confirmed_partial",
        "note": "国別登録総数3件(単純合算)はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "マラウイ湖国立公園",
            "nameEn": "Lake Malawi National Park",
            "category": "自然",
            "year": 1984,
            "url": "https://whc.unesco.org/en/list/289",
            "note": "淡水魚の多様性で知られる湖の保護地域。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "チョンゴニ・ロック-アート地域",
            "nameEn": "Chongoni Rock-Art Area",
            "category": "文化",
            "year": 2006,
            "url": "https://whc.unesco.org/en/list/476",
            "note": "岩絵が伝統や暮らしを伝える。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "ムランジェ山の文化的景観",
            "nameEn": "Mount Mulanje Cultural Landscape",
            "category": "文化",
            "year": 2025,
            "url": "https://whc.unesco.org/en/list/1201",
            "note": "南部のムランジェ山を聖地として大切にする地域の人々の信仰や伝統を伝える文化的景観。 [UNESCO個別本文・国別一覧を再確認。日本語名は英語名に基づく暫定訳。]"
          }
        ]
      }
    }
  },
  ml: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/mali/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)がSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行 World Development Indicators（2025年人口、推計を含む）",
            "url": "https://data.worldbank.org/country/mali",
            "statYear": 2025,
            "note": "候補データ(Ver.4、confirmed_partial)の人口原数値・統計年・概数フラグをそのまま採用。",
            "status": "confirmed_partial",
            "rawValue": 25198821
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/mali/data.html",
            "rawValueKm2": 1240000,
            "comparisonBasisKm2": 377973.68,
            "note": "候補データ(Ver.4)の面積生値・概数フラグ(概数)をそのまま採用。PR #171の表示仕様で都度算出し、候補のjapanAreaComparisonDraft/japanAreaRatioは本番表示の入力にしていない。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "マリ官報・2023年7月22日公布憲法",
            "url": "https://sgg-mali.ml/JO/2023/mali-jo-2023-13-sp.pdf",
            "legalBasisCandidate": "国民言語（バンバラ語など）が公用語。フランス語は作業言語（2023年憲法第31条）。",
            "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、全体はconfirmed_partialに留める。 旧出典: 制作時の法令・政府資料候補(Ver.4) https://www.mofa.go.jp/mofaj/area/mali/data.html。【2026-12-22 言語点検】マリ官報・2023年7月22日公布憲法（第31条）：国民言語が公用語。フランス語は作業言語。2017年官報でバンバラ語が1996年法の国民言語一覧に含まれることも確認。最新施行制度は未確認。 出典: https://sgg-mali.ml/JO/2023/mali-jo-2023-13-sp.pdf / https://sgg-mali.ml/JO/2017/mali-jo-2017-39.pdf。確認水準: 本文確認、個別制度の現行性は部分確認。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "SIX公式情報 / EU TED公式コード一覧",
            "url": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "additionalUrl": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html",
            "note": "EU TED公式コード一覧（20260105-0）で照合済み（v3・v4）。SIX List One XMLは取得不可、原本との照合未実施。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.wipo.int/wipolex/en/legislation/details/22754",
        "note": "候補データ(Ver.4)の色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。形状・個数・固有名・歴史的由来は失わずtext-only項目として保持。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。候補データのflagMeaningSourceStatus: 2023年憲法第30条で配色を確認済み（v3）。色の意味は一般的解釈であり公式規定とは区別。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "note": "料理資料（非公的）でトーとソースを照合。公的な食文化資料の追加確認が必要。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/ml",
        "status": "confirmed_partial",
        "note": "国別登録総数4件(単純合算)はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "トンブクトゥ",
            "nameEn": "Timbuktu",
            "category": "文化",
            "year": 1988,
            "url": "https://whc.unesco.org/en/list/119",
            "note": "交易と学問の歴史を伝える都市。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "ジェンネ旧市街",
            "nameEn": "Old Towns of Djenné",
            "category": "文化",
            "year": 1988,
            "url": "https://whc.unesco.org/en/list/116",
            "note": "土の建築で知られる歴史的な町。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "バンディアガラの断崖（ドゴン人の地）",
            "nameEn": "Cliff of Bandiagara (Land of the Dogons)",
            "category": "複合",
            "year": 1989,
            "url": "https://whc.unesco.org/en/list/516",
            "note": "断崖の自然と人々の文化が結びついた景観。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          }
        ]
      }
    }
  },
  mt: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/malta/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)がSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "マルタ国家統計局（2025年末推計、2026年7月公表）",
            "url": "https://nso.gov.mt/world-population-day-11-july-2026/",
            "statYear": 2025,
            "note": "候補データ(Ver.4、confirmed_partial)の人口原数値・統計年・概数フラグをそのまま採用。",
            "status": "confirmed_partial",
            "rawValue": 588254
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/malta/data.html",
            "rawValueKm2": 316,
            "comparisonBasisKm2": 377973.68,
            "note": "候補データ(Ver.4)の面積生値・概数フラグ(確定値)をそのまま採用。PR #171の表示仕様で都度算出し、候補のjapanAreaComparisonDraft/japanAreaRatioは本番表示の入力にしていない。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補(Ver.4)",
            "url": "https://www.mofa.go.jp/mofaj/area/malta/data.html",
            "legalBasisCandidate": "マルタ語（国語・公用語）、英語（公用語）",
            "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、全体はconfirmed_partialに留める。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "SIX公式情報 / EU TED公式コード一覧",
            "url": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "additionalUrl": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html",
            "note": "EU TED公式コード一覧（20260105-0）で照合済み（v3・v4）。SIX List One XMLは取得不可、原本との照合未実施。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://afm.gov.mt/to-honour-her-brave-people-i-award-the-george-cross-to-the-island-fortress-of-malta/",
        "note": "候補データ(Ver.4)の色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。形状・個数・固有名・歴史的由来は失わずtext-only項目として保持。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。候補データのflagMeaningSourceStatus: 政府サイトで白・赤の配色とジョージ・クロスの由来を再確認。銘文は勲章に刻まれた文字として説明し、SVG上の可読性を保証しない。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "note": "公開資料で主要な料理を照合。全食材・地域差の一次資料確認は未完了。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/mt",
        "status": "confirmed_partial",
        "note": "国別登録総数3件(単純合算)はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "ヴァレッタ市街",
            "nameEn": "City of Valletta",
            "category": "文化",
            "year": 1980,
            "url": "https://whc.unesco.org/en/list/131",
            "note": "城壁や歴史的建築が残る首都。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "ハル・サフリエニ地下墳墓",
            "nameEn": "Ħal Saflieni Hypogeum",
            "category": "文化",
            "year": 1980,
            "url": "https://whc.unesco.org/en/list/130",
            "note": "岩盤を掘って造られた先史時代の地下施設。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "マルタの巨石神殿群",
            "nameEn": "Megalithic Temples of Malta",
            "category": "文化",
            "year": 1980,
            "url": "https://whc.unesco.org/en/list/132",
            "note": "先史時代の巨石建築群。1992年拡張。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          }
        ]
      }
    }
  },
  my: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約",
        "status": "confirmed_partial"
      },
      "introduction": {
        "sourceName": "外務省 基礎データ",
        "url": "https://www.mofa.go.jp/mofaj/area/malaysia/data.html",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)がSIX原本XML未取得のためconfirmed_partialに留まり、他のsubfieldをconfirmedに格上げしても全体ステータスは変わらない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "マレーシア統計局（2026年人口推計、約3,440万人）",
            "url": "https://www.dosm.gov.my/portal-main/release-content/current-population-estimates-2026",
            "statYear": 2026,
            "note": "候補データ(Ver.4、confirmed_partial)の人口原数値・統計年・概数フラグをそのまま採用。",
            "status": "confirmed_partial",
            "rawValue": 34400000
          },
          "area": {
            "sourceName": "外務省 基礎データ",
            "url": "https://www.mofa.go.jp/mofaj/area/malaysia/data.html",
            "rawValueKm2": 330000,
            "comparisonBasisKm2": 377973.68,
            "note": "候補データ(Ver.4)の面積生値・概数フラグ(概数)をそのまま採用。PR #171の表示仕様で都度算出し、候補のjapanAreaComparisonDraft/japanAreaRatioは本番表示の入力にしていない。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "制作時の法令・政府資料候補(Ver.4)",
            "url": "https://www.mofa.go.jp/mofaj/area/malaysia/data.html",
            "legalBasisCandidate": "マレー語（国語・連邦の公用語）。中国語、タミール語、英語なども広く使われる。",
            "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。一次法令本文の完全な直接照合は未完のため、全体はconfirmed_partialに留める。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "SIX公式情報 / EU TED公式コード一覧",
            "url": "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
            "additionalUrl": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html",
            "note": "EU TED公式コード一覧（20260105-0）で照合済み（v3・v4）。SIX List One XMLは取得不可、原本との照合未実施。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記を参照",
        "status": "confirmed_partial",
        "url": "https://www.kln.gov.my/web/deu_frankfurt/post/about-malaysia",
        "note": "候補データ(Ver.4)の色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書に基づき色見本付き表示へ変換した。形状・個数・固有名・歴史的由来は失わずtext-only項目として保持。公式形状と象徴解釈の区別は維持し、共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。候補データのflagMeaningSourceStatus: 政府公式国旗案内・外務省代表部資料で照合。"
      },
      "trivia": {
        "sourceName": "編集部要約",
        "note": "候補データ(Ver.4、confirmed_partial)をそのまま採用。 総合品質点検第8弾：首都と行政中心地は既存首都欄に掲載済み。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "編集部要約",
        "note": "公開資料で主要な料理を照合。全食材・地域差の一次資料確認は未完了。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/my",
        "status": "confirmed_partial",
        "note": "国別登録総数6件(単純合算)はUNESCO一覧で確認したが、掲載3件の個別物件は国別一覧・検索抜粋での英名・初回年・分類の照合にとどまり、全文を精読したわけではないためconfirmed_partialを維持する。",
        "items": [
          {
            "name": "マラッカとジョージタウン、マラッカ海峡の古都群",
            "nameEn": "Melaka and George Town, Historic Cities of the Straits of Malacca",
            "category": "文化",
            "year": 2008,
            "url": "https://whc.unesco.org/en/list/1223",
            "note": "交易による多文化の交流を伝える。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "キナバル自然公園",
            "nameEn": "Kinabalu Park",
            "category": "自然",
            "year": 2000,
            "url": "https://whc.unesco.org/en/list/1012",
            "note": "高山と熱帯の多様な生物が見られる。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          },
          {
            "name": "グヌン・ムル国立公園",
            "nameEn": "Gunung Mulu National Park",
            "category": "自然",
            "year": 2000,
            "url": "https://whc.unesco.org/en/list/1013",
            "note": "石灰岩の山々と大規模な洞窟群。 [2026-12-15 UNESCO国別一覧で英名・登録年・分類を再確認。個別URLはv3を維持。個別本文の全件再確認は未実施。]"
          }
        ]
      }
    }
  },
  fm: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "note": "人口は外務省掲載の現地政府統計2023年値。国旗の象徴は補助資料による説明。 連邦法第501条は青地と白い4つの星の意匠を規定。象徴の説明は法文の定義ではない。食材は観光サイトで確認。"
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等"
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省 基礎データ掲載値（概数を含む）",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 75817,
            "year": 2023,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 700,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "公用語・国語・作業語・地域言語等の法的区分は候補データの説明に基づく。"
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "2026-11-18更新、2026-09-17版SIX List Oneに準拠すると明記する二次一覧で国・コードを照合（一致）。SIX公式XML/XLSは2026-12-15再取得不能。直接照合は実装前に必要。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://www.iban.com/currency-codes"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館等の国旗解説",
        "urls": [
          "https://www.thefactbook.org/micronesia/2024",
          "https://www.fsmlaw.org/fsm/code/title01/t1ch5_2014.html",
          "https://visit-micronesia.fm/local-food-drink/",
          "https://www.yapstate.gov.fm/post/acting-governor-issued-a-proclamation-no-2025-02-of-the-half-mast-display-of-yap-state-flag-in-hono"
        ],
        "note": "人口は外務省掲載の現地政府統計2023年値。国旗の象徴は補助資料による説明。 連邦法第501条は青地と白い4つの星の意匠を規定。象徴の説明は法文の定義ではない。食材は観光サイトで確認。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・政府観光局等",
        "urls": [
          "https://www.thefactbook.org/micronesia/2024",
          "https://www.fsmlaw.org/fsm/code/title01/t1ch5_2014.html",
          "https://visit-micronesia.fm/local-food-drink/",
          "https://www.yapstate.gov.fm/post/acting-governor-issued-a-proclamation-no-2025-02-of-the-half-mast-display-of-yap-state-flag-in-hono"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・政府資料等",
        "urls": [
          "https://www.thefactbook.org/micronesia/2024",
          "https://www.fsmlaw.org/fsm/code/title01/t1ch5_2014.html",
          "https://visit-micronesia.fm/local-food-drink/",
          "https://www.yapstate.gov.fm/post/acting-governor-issued-a-proclamation-no-2025-02-of-the-half-mast-display-of-yap-state-flag-in-hono"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/fm",
        "note": "国別登録総数1件(単純合算)。掲載は1件。",
        "items": [
          {
            "name": "ナン・マドール：東ミクロネシアの祭祀中心地",
            "nameEn": "Nan Madol: Ceremonial Centre of Eastern Micronesia",
            "category": "文化",
            "year": 2016,
            "url": "https://whc.unesco.org/en/statesparties/fm",
            "note": "人工島の上に玄武岩などを積み上げた石造遺跡。"
          }
        ]
      }
    }
  },
  za: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "note": "公用語名の表記は既存辞書と照合。首都マスターを維持し、司法の説明は憲法裁判所（ヨハネスブルク）と区別。 大統領府による国旗解説と観光局の食文化記事を追加。世界遺産12件はUNESCO国別一覧を再確認。"
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等"
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省 基礎データ掲載値（概数を含む）",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 64000000,
            "year": 2024,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 1220000,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "公用語・国語・作業語・地域言語等の法的区分は候補データの説明に基づく。"
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "2026-11-18更新、2026-09-17版SIX List Oneに準拠すると明記する二次一覧で国・コードを照合（一致）。SIX公式XML/XLSは2026-12-15再取得不能。直接照合は実装前に必要。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://www.iban.com/currency-codes"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館等の国旗解説",
        "urls": [
          "https://www.gov.za/about-sa/national-flag-0",
          "https://www.gov.za/about-sa/south-africas-people",
          "https://www.presidency.gov.za/south-african-flag",
          "https://www.southafrica.net/gl/en/travel/article/iconic-south-african-foods-taste-all-the-flavours-of-the-rainbow-nation"
        ],
        "note": "公用語名の表記は既存辞書と照合。首都マスターを維持し、司法の説明は憲法裁判所（ヨハネスブルク）と区別。 大統領府による国旗解説と観光局の食文化記事を追加。世界遺産12件はUNESCO国別一覧を再確認。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・政府観光局等",
        "urls": [
          "https://www.gov.za/about-sa/national-flag-0",
          "https://www.gov.za/about-sa/south-africas-people",
          "https://www.presidency.gov.za/south-african-flag",
          "https://www.southafrica.net/gl/en/travel/article/iconic-south-african-foods-taste-all-the-flavours-of-the-rainbow-nation"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・政府資料等",
        "urls": [
          "https://www.gov.za/about-sa/national-flag-0",
          "https://www.gov.za/about-sa/south-africas-people",
          "https://www.presidency.gov.za/south-african-flag",
          "https://www.southafrica.net/gl/en/travel/article/iconic-south-african-foods-taste-all-the-flavours-of-the-rainbow-nation"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/za",
        "note": "国別登録総数12件(単純合算)。掲載は3件。",
        "items": [
          {
            "name": "ロベン島",
            "nameEn": "Robben Island",
            "category": "文化",
            "year": 1999,
            "url": "https://whc.unesco.org/en/statesparties/za",
            "note": "人種隔離政策の時代に政治犯が収容された島。"
          },
          {
            "name": "南アフリカの人類化石遺跡群",
            "nameEn": "Fossil Hominid Sites of South Africa",
            "category": "文化",
            "year": 1999,
            "url": "https://whc.unesco.org/en/statesparties/za",
            "note": "初期人類の化石などが見つかった遺跡群。2005年拡張。"
          },
          {
            "name": "ケープ植物区保護地域群",
            "nameEn": "Cape Floral Region Protected Areas",
            "category": "自然",
            "year": 2004,
            "url": "https://whc.unesco.org/en/statesparties/za",
            "note": "多様な植物が生育する地域。2015年拡張。"
          }
        ]
      }
    }
  },
  ss: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "note": "UNESCO個別ページ1808および決議48 COM 8B.2で2026年登録を再確認。日本語名は世界遺産検定の専門資料に合わせた。国旗の象徴は大統領府掲載の説明を参照。 登録決議を再確認。食文化は補助資料によるため、独占的な起源や国民全体の習慣とは断定しない。 最終仕上げ：アフリカ開発銀行資料本文のkisra・asseedaを確認（PDF画像取得不可）。FAO資料で魚の乾燥・燻製を確認し、根拠が弱いカジャイクを置換。48 COM 8B.2の第4項で危機遺産登録を確認。"
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等"
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省 基礎データ掲載値（概数を含む）",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 11940000,
            "year": 2024,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 640000,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "公用語・国語・作業語・地域言語等の法的区分は候補データの説明に基づく。"
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "2026-11-18更新、2026-09-17版SIX List Oneに準拠すると明記する二次一覧で国・コードを照合（一致）。SIX公式XML/XLSは2026-12-15再取得不能。直接照合は実装前に必要。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://www.iban.com/currency-codes"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館等の国旗解説",
        "urls": [
          "https://op.gov.ss/south-sudan/national-symbols",
          "https://whc.unesco.org/en/list/1808/",
          "https://whc.unesco.org/en/decisions/9153/",
          "https://en.wikivoyage.org/wiki/South_Sudan",
          "https://bakukitchen.com/category/countries/c-south-sudan/",
          "https://pamon.sekaken.jp/wh-list/boma-badingilo/",
          "https://www.afdb.org/sites/default/files/documents/publications/south_sudan-_mp_-_dakar_2_4.pdf",
          "https://www.fao.org/hand-in-hand/previous-editions/hih-IF-2024/south-sudan/en"
        ],
        "note": "UNESCO個別ページ1808および決議48 COM 8B.2で2026年登録を再確認。日本語名は世界遺産検定の専門資料に合わせた。国旗の象徴は大統領府掲載の説明を参照。 登録決議を再確認。食文化は補助資料によるため、独占的な起源や国民全体の習慣とは断定しない。 最終仕上げ：アフリカ開発銀行資料本文のkisra・asseedaを確認（PDF画像取得不可）。FAO資料で魚の乾燥・燻製を確認し、根拠が弱いカジャイクを置換。48 COM 8B.2の第4項で危機遺産登録を確認。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・政府観光局等",
        "urls": [
          "https://op.gov.ss/south-sudan/national-symbols",
          "https://whc.unesco.org/en/list/1808/",
          "https://whc.unesco.org/en/decisions/9153/",
          "https://en.wikivoyage.org/wiki/South_Sudan",
          "https://bakukitchen.com/category/countries/c-south-sudan/",
          "https://pamon.sekaken.jp/wh-list/boma-badingilo/",
          "https://www.afdb.org/sites/default/files/documents/publications/south_sudan-_mp_-_dakar_2_4.pdf",
          "https://www.fao.org/hand-in-hand/previous-editions/hih-IF-2024/south-sudan/en"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・政府資料等",
        "urls": [
          "https://op.gov.ss/south-sudan/national-symbols",
          "https://whc.unesco.org/en/list/1808/",
          "https://whc.unesco.org/en/decisions/9153/",
          "https://en.wikivoyage.org/wiki/South_Sudan",
          "https://bakukitchen.com/category/countries/c-south-sudan/",
          "https://pamon.sekaken.jp/wh-list/boma-badingilo/",
          "https://www.afdb.org/sites/default/files/documents/publications/south_sudan-_mp_-_dakar_2_4.pdf",
          "https://www.fao.org/hand-in-hand/previous-editions/hih-IF-2024/south-sudan/en"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/ss",
        "note": "国別登録総数1件(単純合算)。掲載は1件。",
        "items": [
          {
            "name": "ボマとバディンギロにおける動物の渡りの景観",
            "nameEn": "Boma–Badingilo Migratory Landscape",
            "category": "自然",
            "year": 2026,
            "url": "https://whc.unesco.org/en/statesparties/ss",
            "note": "ボマ国立公園とバディンギロ国立公園を含む広大な草原や湿地で、レイヨウなどが季節に応じて大移動する。2026年に危機遺産にも登録された。"
          }
        ]
      }
    }
  },
  mm: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "note": "国旗法2010年第4・5条：三色は独立運動時代の旗にも由来する。五芒星の形自体の別の意味は条文に明記されないため断定しない。2024年本報告値を採用し、速報51,316,756人および2019年推計と区別。PDF本文を確認、画像取得は失敗。 食文化の観光資料を追加。統計は調査範囲の注記を残す。"
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等"
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "2024年人口・住宅国勢調査 本報告（未調査地域の推計19,191,728人を含む）",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 51375327,
            "year": 2024,
            "sourceName": "2024年人口・住宅国勢調査 本報告（未調査地域の推計19,191,728人を含む）"
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 680000,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "公用語・国語・作業語・地域言語等の法的区分は候補データの説明に基づく。"
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "2026-11-18更新、2026-09-17版SIX List Oneに準拠すると明記する二次一覧で国・コードを照合（一致）。SIX公式XML/XLSは2026-12-15再取得不能。直接照合は実装前に必要。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://www.iban.com/currency-codes"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館等の国旗解説",
        "urls": [
          "https://www.wipo.int/wipolex/es/text/579903",
          "https://www.crwflags.com/FotW/flags/mm.html",
          "https://dop.gov.mm/sites/dop.gov.mm/files/publication_docs/2024mphc_unionreport_en.pdf",
          "https://www.wipo.int/wipolex/en/text/579903",
          "https://www.visitsoutheastasia.travel/guides/dining-in-myanmar/",
          "https://www.visitsoutheastasia.travel/guides/where-to-find-the-best-food-in-myanmar-an-adventurers-guide/",
          "https://myanmar.com/travel/myanmar-food-guide/"
        ],
        "note": "国旗法2010年第4・5条：三色は独立運動時代の旗にも由来する。五芒星の形自体の別の意味は条文に明記されないため断定しない。2024年本報告値を採用し、速報51,316,756人および2019年推計と区別。PDF本文を確認、画像取得は失敗。 食文化の観光資料を追加。統計は調査範囲の注記を残す。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・政府観光局等",
        "urls": [
          "https://www.wipo.int/wipolex/es/text/579903",
          "https://www.crwflags.com/FotW/flags/mm.html",
          "https://dop.gov.mm/sites/dop.gov.mm/files/publication_docs/2024mphc_unionreport_en.pdf",
          "https://www.wipo.int/wipolex/en/text/579903",
          "https://www.visitsoutheastasia.travel/guides/dining-in-myanmar/",
          "https://www.visitsoutheastasia.travel/guides/where-to-find-the-best-food-in-myanmar-an-adventurers-guide/",
          "https://myanmar.com/travel/myanmar-food-guide/"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・政府資料等",
        "urls": [
          "https://www.wipo.int/wipolex/es/text/579903",
          "https://www.crwflags.com/FotW/flags/mm.html",
          "https://dop.gov.mm/sites/dop.gov.mm/files/publication_docs/2024mphc_unionreport_en.pdf",
          "https://www.wipo.int/wipolex/en/text/579903",
          "https://www.visitsoutheastasia.travel/guides/dining-in-myanmar/",
          "https://www.visitsoutheastasia.travel/guides/where-to-find-the-best-food-in-myanmar-an-adventurers-guide/",
          "https://myanmar.com/travel/myanmar-food-guide/"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/mm",
        "note": "国別登録総数2件(単純合算)。掲載は2件。",
        "items": [
          {
            "name": "バガン",
            "nameEn": "Bagan",
            "category": "文化",
            "year": 2019,
            "url": "https://whc.unesco.org/en/statesparties/mm",
            "note": "多くの仏塔や寺院が残る古都。"
          },
          {
            "name": "ピュー古代都市群",
            "nameEn": "Pyu Ancient Cities",
            "category": "文化",
            "year": 2014,
            "url": "https://whc.unesco.org/en/statesparties/mm",
            "note": "古代の城壁都市や仏教文化の遺跡。"
          }
        ]
      }
    }
  },
  mx: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "note": "人口は2020年国勢調査の外務省掲載値。スペイン語を唯一の法定公用語と断定しない。 色の象徴は政府広報で紹介される解釈であり、国旗法の固定的定義とは区別。国旗・国章・国歌法第2条の原文とPDF画像（3ページ目）で枝と三色のリボンを確認。 農業省・外務省の食文化記事を追加。UNESCO国別一覧36件を再確認。2020年人口は国勢調査値として保持し、現時点の推計値とは区別。"
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等"
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省 基礎データ掲載値（概数を含む）",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 126010000,
            "year": 2020,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 1960000,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-22",
            "note": "公用語・国語・作業語・地域言語等の法的区分は候補データの説明に基づく。 旧出典: 未記載 。【2026-12-22 言語点検】メキシコ下院・先住民族の言語権一般法（第4条、第7条）：スペイン語と同法で認められる先住民族言語は国語であり、同じ効力を持つ。公的手続にも使用可能。 出典: https://portalhcd.diputados.gob.mx/LeyesBiblio/pdf_mov/Ley_General_de_Derechos_Linguisticos_de_los_Pueblos_Indigenas.pdf。確認水準: 本文確認。",
            "sourceName": "メキシコ下院・先住民族の言語権一般法",
            "url": "https://portalhcd.diputados.gob.mx/LeyesBiblio/pdf_mov/Ley_General_de_Derechos_Linguisticos_de_los_Pueblos_Indigenas.pdf"
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "2026-11-18更新、2026-09-17版SIX List Oneに準拠すると明記する二次一覧で国・コードを照合（一致）。SIX公式XML/XLSは2026-12-15再取得不能。直接照合は実装前に必要。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://www.iban.com/currency-codes"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館等の国旗解説",
        "urls": [
          "https://www.gob.mx/agricultura/dgsiap/articulos/dia-de-la-bandera-358497?idiom=es",
          "https://www.gob.mx/cultura/prensa/lenguas-indigenas-reconocidas-como-nacionales-al-igual-que-el-espanol?idiom=es-MX",
          "https://portalhcd.diputados.gob.mx/LeyesBiblio/pdf_mov/Ley_sobre_el_Escudo_la_Bandera_y_el_Himno.pdf",
          "https://www.gob.mx/agricultura/articulos/mexico-se-disfruta-con-la-gran-variedad-de-platillos-tradicionales-elaborados-con-productos-del-campo-y-el-mar",
          "https://www.gob.mx/sre/articulos/el-tamal-embajador-de-la-gastronomiamx"
        ],
        "note": "人口は2020年国勢調査の外務省掲載値。スペイン語を唯一の法定公用語と断定しない。 色の象徴は政府広報で紹介される解釈であり、国旗法の固定的定義とは区別。国旗・国章・国歌法第2条の原文とPDF画像（3ページ目）で枝と三色のリボンを確認。 農業省・外務省の食文化記事を追加。UNESCO国別一覧36件を再確認。2020年人口は国勢調査値として保持し、現時点の推計値とは区別。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・政府観光局等",
        "urls": [
          "https://www.gob.mx/agricultura/dgsiap/articulos/dia-de-la-bandera-358497?idiom=es",
          "https://www.gob.mx/cultura/prensa/lenguas-indigenas-reconocidas-como-nacionales-al-igual-que-el-espanol?idiom=es-MX",
          "https://portalhcd.diputados.gob.mx/LeyesBiblio/pdf_mov/Ley_sobre_el_Escudo_la_Bandera_y_el_Himno.pdf",
          "https://www.gob.mx/agricultura/articulos/mexico-se-disfruta-con-la-gran-variedad-de-platillos-tradicionales-elaborados-con-productos-del-campo-y-el-mar",
          "https://www.gob.mx/sre/articulos/el-tamal-embajador-de-la-gastronomiamx"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・政府資料等",
        "urls": [
          "https://www.gob.mx/agricultura/dgsiap/articulos/dia-de-la-bandera-358497?idiom=es",
          "https://www.gob.mx/cultura/prensa/lenguas-indigenas-reconocidas-como-nacionales-al-igual-que-el-espanol?idiom=es-MX",
          "https://portalhcd.diputados.gob.mx/LeyesBiblio/pdf_mov/Ley_sobre_el_Escudo_la_Bandera_y_el_Himno.pdf",
          "https://www.gob.mx/agricultura/articulos/mexico-se-disfruta-con-la-gran-variedad-de-platillos-tradicionales-elaborados-con-productos-del-campo-y-el-mar",
          "https://www.gob.mx/sre/articulos/el-tamal-embajador-de-la-gastronomiamx"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/mx",
        "note": "国別登録総数36件(単純合算)。掲載は3件。",
        "items": [
          {
            "name": "古代都市チチェン・イッツァ",
            "nameEn": "Pre-Hispanic City of Chichen-Itza",
            "category": "文化",
            "year": 1988,
            "url": "https://whc.unesco.org/en/statesparties/mx",
            "note": "マヤ文明の建築や天文知識を伝える遺跡。"
          },
          {
            "name": "古代都市テオティワカン",
            "nameEn": "Pre-Hispanic City of Teotihuacan",
            "category": "文化",
            "year": 1987,
            "url": "https://whc.unesco.org/en/statesparties/mx",
            "note": "巨大なピラミッドが残る古代都市。"
          },
          {
            "name": "オオカバマダラ生物圏保護区",
            "nameEn": "Monarch Butterfly Biosphere Reserve",
            "category": "自然",
            "year": 2008,
            "url": "https://whc.unesco.org/en/statesparties/mx",
            "note": "多数のチョウが越冬する森林。"
          }
        ]
      }
    }
  },
  mu: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "note": "2022年国旗法第5条・第二附則第1部（官報77頁、図版確認済み）、憲法第49条に基づく。国全体の唯一の法定公用語とはしない。観光当局資料で食文化・七色の大地を補強。"
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等"
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省 基礎データ掲載値（概数を含む）",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 1260000,
            "year": 2024,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 2040,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "公用語・国語・作業語・地域言語等の法的区分は候補データの説明に基づく。"
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "2026-11-18更新、2026-09-17版SIX List Oneに準拠すると明記する二次一覧で国・コードを照合（一致）。SIX公式XML/XLSは2026-12-15再取得不能。直接照合は実装前に必要。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://www.iban.com/currency-codes"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館等の国旗解説",
        "urls": [
          "https://www.crwflags.com/FOTW/FLAGS/mu.html",
          "https://www.thefactbook.org/mauritius/2024",
          "https://mauritiusassembly.govmu.org/mauritiusassembly/wp-content/uploads/2023/03/act0522.pdf",
          "https://www.constituteproject.org/constitution/Mauritius_2016?lang=en",
          "https://mauritiusnow.com/blog/things-to-do/mauritian-food/",
          "https://mauritiusnow.com/blog/things-to-do/waterfalls-in-mauritius/"
        ],
        "note": "2022年国旗法第5条・第二附則第1部（官報77頁、図版確認済み）、憲法第49条に基づく。国全体の唯一の法定公用語とはしない。観光当局資料で食文化・七色の大地を補強。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・政府観光局等",
        "urls": [
          "https://www.crwflags.com/FOTW/FLAGS/mu.html",
          "https://www.thefactbook.org/mauritius/2024",
          "https://mauritiusassembly.govmu.org/mauritiusassembly/wp-content/uploads/2023/03/act0522.pdf",
          "https://www.constituteproject.org/constitution/Mauritius_2016?lang=en",
          "https://mauritiusnow.com/blog/things-to-do/mauritian-food/",
          "https://mauritiusnow.com/blog/things-to-do/waterfalls-in-mauritius/"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・政府資料等",
        "urls": [
          "https://www.crwflags.com/FOTW/FLAGS/mu.html",
          "https://www.thefactbook.org/mauritius/2024",
          "https://mauritiusassembly.govmu.org/mauritiusassembly/wp-content/uploads/2023/03/act0522.pdf",
          "https://www.constituteproject.org/constitution/Mauritius_2016?lang=en",
          "https://mauritiusnow.com/blog/things-to-do/mauritian-food/",
          "https://mauritiusnow.com/blog/things-to-do/waterfalls-in-mauritius/"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/mu",
        "note": "国別登録総数2件(単純合算)。掲載は2件。",
        "items": [
          {
            "name": "アープラヴァシ・ガート",
            "nameEn": "Aapravasi Ghat",
            "category": "文化",
            "year": 2006,
            "url": "https://whc.unesco.org/en/statesparties/mu",
            "note": "契約労働者の移住の歴史を伝える施設跡。"
          },
          {
            "name": "ル・モーンの文化的景観",
            "nameEn": "Le Morne Cultural Landscape",
            "category": "文化",
            "year": 2008,
            "url": "https://whc.unesco.org/en/statesparties/mu",
            "note": "奴隷制から逃れた人々の歴史と自由の記憶を伝える山。"
          }
        ]
      }
    }
  },
  mr: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "note": "2017-021/P.R（2017年8月15日官報）憲法第8条で赤帯を含む意匠を確認。色の象徴は旧CIA World Factbookの保存版による一般的解釈で、憲法本文の規定ではない。官報の画像取得は失敗。旧コードMROは使用しない。 食文化は大使館の検索結果と補助資料。大使館ページ全文は取得できず、特定の料理名の断定を避けた。 最終仕上げ：AU掲載の国別案内5ページ（本文・画像）で3項目を確認。クスクスの無形文化遺産登録はUNESCOで確認し、世界遺産件数には含めない。"
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等"
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省 基礎データ掲載値（概数を含む）",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 5320000,
            "year": 2025,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 1030000,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "公用語・国語・作業語・地域言語等の法的区分は候補データの説明に基づく。"
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "2026-11-18更新、2026-09-17版SIX List Oneに準拠すると明記する二次一覧で国・コードを照合（一致）。SIX公式XML/XLSは2026-12-15再取得不能。直接照合は実装前に必要。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://www.iban.com/currency-codes"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館等の国旗解説",
        "urls": [
          "https://commons.wikimedia.org/wiki/File:Flag_of_Mauritania.svg",
          "https://msgg.gov.mr/sites/default/files/2020-11/JO%201393%20F%20BIS%20DU%2015.08.2017.pdf",
          "https://thefactbook.org/mauritania/2024",
          "https://www.ambarim-beijing.com/About%20Mauritania.asp",
          "https://www.globalfactbook.com/mauritania/food",
          "https://au.int/sites/default/files/newsevents/workingdocuments/33070-wd-information_note_mauritania_english.pdf",
          "https://ich.unesco.org/en/RL/knowledge-know-how-and-practices-pertaining-to-the-production-and-consumption-of-couscous-01602"
        ],
        "note": "2017-021/P.R（2017年8月15日官報）憲法第8条で赤帯を含む意匠を確認。色の象徴は旧CIA World Factbookの保存版による一般的解釈で、憲法本文の規定ではない。官報の画像取得は失敗。旧コードMROは使用しない。 食文化は大使館の検索結果と補助資料。大使館ページ全文は取得できず、特定の料理名の断定を避けた。 最終仕上げ：AU掲載の国別案内5ページ（本文・画像）で3項目を確認。クスクスの無形文化遺産登録はUNESCOで確認し、世界遺産件数には含めない。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・政府観光局等",
        "urls": [
          "https://commons.wikimedia.org/wiki/File:Flag_of_Mauritania.svg",
          "https://msgg.gov.mr/sites/default/files/2020-11/JO%201393%20F%20BIS%20DU%2015.08.2017.pdf",
          "https://thefactbook.org/mauritania/2024",
          "https://www.ambarim-beijing.com/About%20Mauritania.asp",
          "https://www.globalfactbook.com/mauritania/food",
          "https://au.int/sites/default/files/newsevents/workingdocuments/33070-wd-information_note_mauritania_english.pdf",
          "https://ich.unesco.org/en/RL/knowledge-know-how-and-practices-pertaining-to-the-production-and-consumption-of-couscous-01602"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・政府資料等",
        "urls": [
          "https://commons.wikimedia.org/wiki/File:Flag_of_Mauritania.svg",
          "https://msgg.gov.mr/sites/default/files/2020-11/JO%201393%20F%20BIS%20DU%2015.08.2017.pdf",
          "https://thefactbook.org/mauritania/2024",
          "https://www.ambarim-beijing.com/About%20Mauritania.asp",
          "https://www.globalfactbook.com/mauritania/food",
          "https://au.int/sites/default/files/newsevents/workingdocuments/33070-wd-information_note_mauritania_english.pdf",
          "https://ich.unesco.org/en/RL/knowledge-know-how-and-practices-pertaining-to-the-production-and-consumption-of-couscous-01602"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/mr",
        "note": "国別登録総数2件(単純合算)。掲載は2件。",
        "items": [
          {
            "name": "ウアダン、シンゲッティ、ティシット、ウアラタの古いクスール",
            "nameEn": "Ancient Ksour of Ouadane, Chinguetti, Tichitt and Oualata",
            "category": "文化",
            "year": 1996,
            "url": "https://whc.unesco.org/en/statesparties/mr",
            "note": "サハラ交易とイスラム文化の歴史を伝える4つの町。"
          },
          {
            "name": "バン・ダルガン国立公園",
            "nameEn": "Banc d'Arguin National Park",
            "category": "自然",
            "year": 1989,
            "url": "https://whc.unesco.org/en/statesparties/mr",
            "note": "砂漠と海が接し、渡り鳥が集まる沿岸の自然保護区。"
          }
        ]
      }
    }
  },
  mz: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "note": "国旗は大使館の説明。国境をまたぐ遺産は初回登録年と当国追加年を区別。 UNESCO個別ページ・決議47 COM 8B.3で確認。 マプト市文化案内の魚料理と観光資料を引用する民間記事を追加。 最終仕上げ：日本語名は世界遺産検定2025年資料の検索結果に準拠。yearは遺産全体の初回登録年1999を維持し、説明に当国の追加年2025を明記。表示欄は可能なら1999年登録／2025年拡張。"
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等"
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省 基礎データ掲載値（概数を含む）",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 34630000,
            "year": 2024,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 799000,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "公用語・国語・作業語・地域言語等の法的区分は候補データの説明に基づく。"
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "2026-11-18更新、2026-09-17版SIX List Oneに準拠すると明記する二次一覧で国・コードを照合（一致）。SIX公式XML/XLSは2026-12-15再取得不能。直接照合は実装前に必要。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://www.iban.com/currency-codes"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館等の国旗解説",
        "urls": [
          "https://www.embamocsantase.org/en/national-symbols/",
          "https://www.wipo.int/wipolex/en/legislation/details/21389",
          "https://whc.unesco.org/en/list/914/",
          "https://acmm.co.mz/gastronomia?lang=en&page=0",
          "https://www.verdewavetravel.com/en/destinos/mocambique/livro/gastronomia",
          "https://www.sekaken.jp/pdf/202507_new.pdf",
          "https://www.tbs.co.jp/heritage/list/122.html"
        ],
        "note": "国旗は大使館の説明。国境をまたぐ遺産は初回登録年と当国追加年を区別。 UNESCO個別ページ・決議47 COM 8B.3で確認。 マプト市文化案内の魚料理と観光資料を引用する民間記事を追加。 最終仕上げ：日本語名は世界遺産検定2025年資料の検索結果に準拠。yearは遺産全体の初回登録年1999を維持し、説明に当国の追加年2025を明記。表示欄は可能なら1999年登録／2025年拡張。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・政府観光局等",
        "urls": [
          "https://www.embamocsantase.org/en/national-symbols/",
          "https://www.wipo.int/wipolex/en/legislation/details/21389",
          "https://whc.unesco.org/en/list/914/",
          "https://acmm.co.mz/gastronomia?lang=en&page=0",
          "https://www.verdewavetravel.com/en/destinos/mocambique/livro/gastronomia",
          "https://www.sekaken.jp/pdf/202507_new.pdf",
          "https://www.tbs.co.jp/heritage/list/122.html"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・政府資料等",
        "urls": [
          "https://www.embamocsantase.org/en/national-symbols/",
          "https://www.wipo.int/wipolex/en/legislation/details/21389",
          "https://whc.unesco.org/en/list/914/",
          "https://acmm.co.mz/gastronomia?lang=en&page=0",
          "https://www.verdewavetravel.com/en/destinos/mocambique/livro/gastronomia",
          "https://www.sekaken.jp/pdf/202507_new.pdf",
          "https://www.tbs.co.jp/heritage/list/122.html"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/mz",
        "note": "国別登録総数2件(単純合算)。掲載は2件。",
        "items": [
          {
            "name": "モザンビーク島",
            "nameEn": "Island of Mozambique",
            "category": "文化",
            "year": 1991,
            "url": "https://whc.unesco.org/en/statesparties/mz",
            "note": "インド洋交易で栄えた島の歴史的建造物群。"
          },
          {
            "name": "イシマンガリソ湿地公園とマプト国立公園",
            "nameEn": "iSimangaliso Wetland Park – Maputo National Park",
            "category": "自然",
            "year": 1999,
            "url": "https://whc.unesco.org/en/statesparties/mz",
            "note": "南アフリカの湿地公園とモザンビークのマプト国立公園にまたがる自然遺産。1999年に初回登録され、2025年にモザンビーク側が追加された。"
          }
        ]
      }
    }
  },
  mc: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "note": "外務省2.02 km²と現地統計・EEAS 2.08 km²が相違。現地統計を優先し2.08を採用。埋め立て分を二重加算しない。面積の集計範囲差の詳細は未確定。人口は2026年4月10日付官報で確認。首都は既存マスター維持。 憲法資料を追加。国旗の色と公家の紋章の歴史的関係は補助資料に基づく。 最終仕上げ：現地統計2024年版17頁本文（208 ha）とEEAS 2026年資料24頁（画像も確認、2.08 km²）で採用値を再確認。資料間の集計範囲差は未確定。"
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等"
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "モナコ官報 2026-174号（2025年公式人口）",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 38857,
            "year": 2025,
            "sourceName": "モナコ官報 2026-174号（2025年公式人口）"
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 2.08,
            "sourceName": "モナコ政府統計 Monaco en chiffres（208 ha）およびEEAS 2026年国別資料"
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "公用語・国語・作業語・地域言語等の法的区分は候補データの説明に基づく。"
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "2026-11-18更新、2026-09-17版SIX List Oneに準拠すると明記する二次一覧で国・コードを照合（一致）。SIX公式XML/XLSは2026-12-15再取得不能。直接照合は実装前に必要。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://www.iban.com/currency-codes"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館等の国旗解説",
        "urls": [
          "https://monacovoice.com/en/article/thenational-flagof-theprincipality-of-monaco",
          "https://www.crwflags.net/FOTW/Flags/mc.html",
          "https://data.consilium.europa.eu/doc/document/WK-3179-2026-INIT/en/pdf",
          "https://www.gouv.mc/content/download/525365/6021062/file/MAGAZINE_160x240_IMSEE_Monaco%20en%20Chiffres%202024_09-06-2023_interactif-compress%C3%A9.pdf",
          "https://legimonaco.mc/tnc/arrete-ministeriel/2026/04-10-2026-174",
          "https://www.france.fr/en/article/monaco-food-and-drinks-specialties/",
          "https://journaldemonaco.gouv.mc/Journaux/2002/Journal-7542/Constitution-du-17-decembre-1962-revisee-par-la-loi-n-1.249-du-2-avril-2002",
          "https://www.monacostatistics.mc/content/download/525246/6019179/file/Monaco%20en%20Chiffres%202024%20-%201.%20Territoire%20et%20Environnement.pdf"
        ],
        "note": "外務省2.02 km²と現地統計・EEAS 2.08 km²が相違。現地統計を優先し2.08を採用。埋め立て分を二重加算しない。面積の集計範囲差の詳細は未確定。人口は2026年4月10日付官報で確認。首都は既存マスター維持。 憲法資料を追加。国旗の色と公家の紋章の歴史的関係は補助資料に基づく。 最終仕上げ：現地統計2024年版17頁本文（208 ha）とEEAS 2026年資料24頁（画像も確認、2.08 km²）で採用値を再確認。資料間の集計範囲差は未確定。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・政府観光局等",
        "urls": [
          "https://monacovoice.com/en/article/thenational-flagof-theprincipality-of-monaco",
          "https://www.crwflags.net/FOTW/Flags/mc.html",
          "https://data.consilium.europa.eu/doc/document/WK-3179-2026-INIT/en/pdf",
          "https://www.gouv.mc/content/download/525365/6021062/file/MAGAZINE_160x240_IMSEE_Monaco%20en%20Chiffres%202024_09-06-2023_interactif-compress%C3%A9.pdf",
          "https://legimonaco.mc/tnc/arrete-ministeriel/2026/04-10-2026-174",
          "https://www.france.fr/en/article/monaco-food-and-drinks-specialties/",
          "https://journaldemonaco.gouv.mc/Journaux/2002/Journal-7542/Constitution-du-17-decembre-1962-revisee-par-la-loi-n-1.249-du-2-avril-2002",
          "https://www.monacostatistics.mc/content/download/525246/6019179/file/Monaco%20en%20Chiffres%202024%20-%201.%20Territoire%20et%20Environnement.pdf"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・政府資料等",
        "urls": [
          "https://monacovoice.com/en/article/thenational-flagof-theprincipality-of-monaco",
          "https://www.crwflags.net/FOTW/Flags/mc.html",
          "https://data.consilium.europa.eu/doc/document/WK-3179-2026-INIT/en/pdf",
          "https://www.gouv.mc/content/download/525365/6021062/file/MAGAZINE_160x240_IMSEE_Monaco%20en%20Chiffres%202024_09-06-2023_interactif-compress%C3%A9.pdf",
          "https://legimonaco.mc/tnc/arrete-ministeriel/2026/04-10-2026-174",
          "https://www.france.fr/en/article/monaco-food-and-drinks-specialties/",
          "https://journaldemonaco.gouv.mc/Journaux/2002/Journal-7542/Constitution-du-17-decembre-1962-revisee-par-la-loi-n-1.249-du-2-avril-2002",
          "https://www.monacostatistics.mc/content/download/525246/6019179/file/Monaco%20en%20Chiffres%202024%20-%201.%20Territoire%20et%20Environnement.pdf"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/mc",
        "note": "国別登録総数0件(単純合算)。掲載は0件。",
        "items": []
      }
    }
  },
  mv: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "note": "世界遺産は0件。サンゴ石のモスクは暫定リストであり登録遺産に含めない。 観光当局の食文化資料で3品を照合。 豆知識と紹介文の重複を抑え、環礁の地形を説明。"
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等"
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省 基礎データ掲載値（概数を含む）",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 527000,
            "year": 2024,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 298,
            "sourceName": "外務省 基礎データ掲載値（概数を含む）"
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "公用語・国語・作業語・地域言語等の法的区分は候補データの説明に基づく。"
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "2026-11-18更新、2026-09-17版SIX List Oneに準拠すると明記する二次一覧で国・コードを照合（一致）。SIX公式XML/XLSは2026-12-15再取得不能。直接照合は実装前に必要。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://www.iban.com/currency-codes"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館等の国旗解説",
        "urls": [
          "https://www.thefactbook.org/maldives/flag",
          "https://presidency.gov.mv/Press/Article/5304",
          "https://www.wipo.int/wipolex/en/text/496733",
          "https://visitmaldives.com/en/experience/mas-huni-recipe",
          "https://visitmaldives.com/en/experience/viva-la-veg-eaters",
          "https://visitmaldives.com/en/experience/maldivian-cuisine-a-myriad-of-rich-tastes-and-flavors"
        ],
        "note": "世界遺産は0件。サンゴ石のモスクは暫定リストであり登録遺産に含めない。 観光当局の食文化資料で3品を照合。 豆知識と紹介文の重複を抑え、環礁の地形を説明。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・政府観光局等",
        "urls": [
          "https://www.thefactbook.org/maldives/flag",
          "https://presidency.gov.mv/Press/Article/5304",
          "https://www.wipo.int/wipolex/en/text/496733",
          "https://visitmaldives.com/en/experience/mas-huni-recipe",
          "https://visitmaldives.com/en/experience/viva-la-veg-eaters",
          "https://visitmaldives.com/en/experience/maldivian-cuisine-a-myriad-of-rich-tastes-and-flavors"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・政府資料等",
        "urls": [
          "https://www.thefactbook.org/maldives/flag",
          "https://presidency.gov.mv/Press/Article/5304",
          "https://www.wipo.int/wipolex/en/text/496733",
          "https://visitmaldives.com/en/experience/mas-huni-recipe",
          "https://visitmaldives.com/en/experience/viva-la-veg-eaters",
          "https://visitmaldives.com/en/experience/maldivian-cuisine-a-myriad-of-rich-tastes-and-flavors"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/mv",
        "note": "国別登録総数0件(単純合算)。掲載は0件。",
        "items": []
      }
    }
  },
  md: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/moldova/data.html"
        ]
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/moldova/data.html"
        ]
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・世界銀行・EU(Eurostat)等の公式統計",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 2365600,
            "year": 2026,
            "sourceName": "国家統計局、2026年1月1日の通常居住人口の暫定推計。ドニエストル川左岸・ベンデル市など一部地域を除く。",
            "urls": [
              "https://statistica.gov.md/index.php/en/population-with-usually-resident-population-by-sex-and-age-group-9578_62481.html",
              "https://statistica.gov.md/index.php/en/the-elderly-in-the-republic-of-moldova-in-2025-9578_62658.html"
            ]
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 33843,
            "sourceName": "外務省掲載の国全体面積。人口の集計範囲とは異なる。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/moldova/data.html"
            ]
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "ロシア語も広く通用する。ガガウズ自治地域等の言語の扱いは全国の公用語と区別する。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/moldova/data.html"
            ]
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "通貨コードをEU TED公式コード一覧の検索結果で再照合した。SIX List One XMLの直接取得は失敗しており、原表との直接照合は未完了のため出典ステータスはconfirmed_partialとする。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://docs.ted.europa.eu/eforms/2.0/reference/code-lists/currency.html"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館・議会等の国旗解説",
        "urls": [
          "https://presedinte.md/eng/simbolurile-statului"
        ],
        "note": "候補データの色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書との実測RGB距離を確認したうえで色見本付き表示へ変換した。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/moldova/data.html",
          "https://moldova.travel/en/a/7-reasons-to-visit-moldova",
          "https://statistica.gov.md/index.php/en/the-elderly-in-the-republic-of-moldova-in-2025-9578_62658.html"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://antrim.md/moldova-travel-guide-a-culture-to-discover/",
          "https://moldova.travel/en/a/7-reasons-to-visit-moldova"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/md",
        "note": "国別登録総数1件(越境重複を含む単純合算)。掲載は1件。唯一の登録資産は10か国にまたがる越境遺産。",
        "items": [
          {
            "name": "シュトゥルーヴェの三角点アーチ観測地点群",
            "nameEn": "Struve Geodetic Arc",
            "category": "文化",
            "year": 2005,
            "url": "https://whc.unesco.org/en/list/1187",
            "note": "19世紀に地球の大きさと形を調べるために設けられた測量地点群。現在の10か国にまたがる。"
          }
        ]
      }
    }
  },
  ma: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/morocco/data.html"
        ]
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/morocco/data.html"
        ]
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・世界銀行・EU(Eurostat)等の公式統計",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 38430770,
            "year": 2025,
            "sourceName": "世界銀行WDI 2025年総人口推計。世界銀行方法論（2024年12月、3.4節）では西サハラを含まない。外務省の面積値も西サハラを除く。ただし統計区分は主権帰属の判断ではない。",
            "urls": [
              "https://data.worldbank.org/country/morocco",
              "https://wb-decis.github.io/population-note/index.html"
            ],
            "note": "2026-12-23：方法論3.4節のWDI人口列とGDP/GNI用調整列を区別して確認。人口原数値・統計年・statusは維持。"
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 446000,
            "sourceName": "西サハラを除く（外務省の掲載値）。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/morocco/data.html"
            ]
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "2011年憲法第5条はアラビア語とアマジク語を公用語と定める。フランス語も広く使われるが公用語ではない。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/morocco/data.html",
              "https://www.chambredesrepresentants.ma/fr/titre-premier-dispositions-generales",
              "https://codices.coe.int/codices/documents/constitution/6ca4b96b-6880-41bc-a2e7-c768cf7d95bb"
            ]
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "通貨コードをEU TED公式コード一覧の検索結果で再照合した。SIX List One XMLの直接取得は失敗しており、原表との直接照合は未完了のため出典ステータスはconfirmed_partialとする。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://docs.ted.europa.eu/eforms/2.0/reference/code-lists/currency.html"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館・議会等の国旗解説",
        "urls": [
          "https://www.crwflags.com/fotw/flags/ma.html"
        ],
        "note": "候補データの色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書との実測RGB距離を確認したうえで色見本付き表示へ変換した。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 赤(実測#c1272dと辞書#dc2626の距離27.9)。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/morocco/data.html"
        ],
        "note": "総合品質点検第8弾：大西洋と地中海に面する説明は紹介で維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。"
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://ich.unesco.org/en/RL/knowledge-know-how-and-practices-pertaining-to-the-production-and-consumption-of-couscous-01602",
          "https://www.visitmorocco.com/en/travel-info/food-drinks"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/ma",
        "note": "国別登録総数9件(越境重複を含む単純合算)。掲載は3件。国別登録数。代表例は最大3件。越境資産を含む。",
        "items": [
          {
            "name": "フェス旧市街",
            "nameEn": "Medina of Fez",
            "category": "文化",
            "year": 1981,
            "url": "https://whc.unesco.org/en/list/170/",
            "note": "歴史ある建築や路地が残る旧市街。"
          },
          {
            "name": "マラケシ旧市街",
            "nameEn": "Medina of Marrakesh",
            "category": "文化",
            "year": 1985,
            "url": "https://whc.unesco.org/en/list/331/",
            "note": "市場や広場、歴史的建造物が集まる旧市街。"
          },
          {
            "name": "アイット・ベン・ハドゥの集落",
            "nameEn": "Ksar of Ait-Ben-Haddou",
            "category": "文化",
            "year": 1987,
            "url": "https://whc.unesco.org/en/list/444/",
            "note": "土を使った伝統建築が集まる要塞化された集落。"
          }
        ]
      }
    }
  },
  mn: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/mongolia/data.html"
        ]
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/mongolia/data.html"
        ]
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・世界銀行・EU(Eurostat)等の公式統計",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 3591000,
            "year": 2025,
            "sourceName": "出典の統計年・集計範囲に準拠",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/mongolia/data.html"
            ]
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 1564100,
            "sourceName": "外務省基礎データ等",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/mongolia/data.html"
            ]
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "国家公用語はモンゴル語。カザフ語なども使われる。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/mongolia/data.html"
            ]
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "通貨コードをEU TED公式コード一覧の検索結果で再照合した。SIX List One XMLの直接取得は失敗しており、原表との直接照合は未完了のため出典ステータスはconfirmed_partialとする。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://docs.ted.europa.eu/eforms/2.0/reference/code-lists/currency.html"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館・議会等の国旗解説",
        "urls": [
          "https://www.icao.int/sites/default/files/postalhistory/mongolia_60th_anniversary_of_admission_to_the_united_nations.htm"
        ],
        "note": "候補データの色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書との実測RGB距離を確認したうえで色見本付き表示へ変換した。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 赤(実測#da2032と辞書#dc2626の距離13.6)、青(実測#0066b3と辞書#1d4ed8の距離52.8)。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/mongolia/data.html",
          "https://ich.unesco.org/en/RL/traditional-craftsmanship-of-the-mongol-ger-and-its-associated-customs-00872?RL=00872"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://www.ifad.org/en/w/recipes-for-change/mongolia-buuz-and-lapsha",
          "https://ich.unesco.org/en/RL/traditional-technique-of-making-airag-in-khokhuur-and-its-associated-customs-01172"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/mn",
        "note": "国別登録総数7件(越境重複を含む単純合算)。掲載は3件。国別登録数。代表例は最大3件。越境資産を含む。",
        "items": [
          {
            "name": "オルホン渓谷文化的景観",
            "nameEn": "Orkhon Valley Cultural Landscape",
            "category": "文化",
            "year": 2004,
            "url": "https://whc.unesco.org/en/list/1081/",
            "note": "遊牧社会や歴代の国家の歴史を伝える草原の文化的景観。"
          },
          {
            "name": "鹿石および青銅器時代の関連遺跡群",
            "nameEn": "Deer Stone Monuments and Related Bronze Age Sites",
            "category": "文化",
            "year": 2023,
            "url": "https://whc.unesco.org/en/list/1621/",
            "note": "動物の文様が刻まれた石碑と関連遺跡群。"
          },
          {
            "name": "匈奴の貴族の墓地遺跡群",
            "nameEn": "The Cemetery Complexes of the Xiongnu Nobility",
            "category": "文化",
            "year": 2026,
            "url": "https://whc.unesco.org/en/list/1759",
            "note": "古代の遊牧国家・匈奴の貴族の墓地8か所からなる遺跡群。出土品は当時の社会や暮らしを伝える。"
          }
        ]
      }
    }
  },
  me: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/montenegro/data.html"
        ]
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/montenegro/data.html"
        ]
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・世界銀行・EU(Eurostat)等の公式統計",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 623130,
            "year": 2025,
            "sourceName": "2025年・世界銀行推計（千人単位の表示値は丸め）",
            "urls": [
              "https://data.worldbank.org/indicator/SP.POP.TOTL?most_recent_value_desc=true"
            ]
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 13812,
            "sourceName": "外務省基礎データ等",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/montenegro/data.html"
            ]
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "憲法第13条ではセルビア語、ボスニア語、アルバニア語、クロアチア語も公的使用言語。キリル文字とラテン文字は同等とされる。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/montenegro/data.html",
              "https://www.wipo.int/wipolex/en/legislation/details/6920"
            ]
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "通貨コードをEU TED公式コード一覧の検索結果で再照合した。SIX List One XMLの直接取得は失敗しており、原表との直接照合は未完了のため出典ステータスはconfirmed_partialとする。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://docs.ted.europa.eu/eforms/2.0/reference/code-lists/currency.html"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館・議会等の国旗解説",
        "urls": [
          "https://www.crwflags.com/FOTW/FLAGS/me_l.html",
          "https://www.crwflags.net/FOTW/flags/me.html"
        ],
        "note": "候補データの色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書との実測RGB距離を確認したうえで色見本付き表示へ変換した。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://whc.unesco.org/en/statesparties/me",
          "https://www.mofa.go.jp/mofaj/area/montenegro/data.html",
          "https://economy-finance.ec.europa.eu/euro/use-euro/euro-outside-euro-area_en"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://www.montenegro.travel/en/explore-montenegro/food-wine/food-routes"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/me",
        "note": "国別登録総数4件(越境重複を含む単純合算)。掲載は3件。国別登録数。代表例は最大3件。越境資産を含む。",
        "items": [
          {
            "name": "コトルの自然と文化・歴史地域",
            "nameEn": "Natural and Culturo-Historical Region of Kotor",
            "category": "文化",
            "year": 1979,
            "url": "https://whc.unesco.org/en/list/125/",
            "note": "湾と山に囲まれた歴史ある港町や周辺地域。"
          },
          {
            "name": "ドゥルミトル国立公園",
            "nameEn": "Durmitor National Park",
            "category": "自然",
            "year": 1980,
            "url": "https://whc.unesco.org/en/list/100/",
            "note": "山岳、氷河湖、深い峡谷などの自然景観。"
          },
          {
            "name": "中世墓碑ステチュツィの墓所群",
            "nameEn": "Stećci Medieval Tombstone Graveyards",
            "category": "文化",
            "year": 2016,
            "url": "https://whc.unesco.org/en/list/1504/",
            "note": "バルカン半島の複数国に残る中世の石造墓碑群。"
          }
        ]
      }
    }
  },
  jo: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/jordan/data.html"
        ]
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/jordan/data.html"
        ]
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・世界銀行・EU(Eurostat)等の公式統計",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 11520684,
            "year": 2025,
            "sourceName": "世界銀行2025年推計。世界銀行の総人口。",
            "urls": [
              "https://data.worldbank.org/country/jordan"
            ]
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 89000,
            "sourceName": "外務省基礎データ等",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/jordan/data.html"
            ]
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "英語も通用するが、公用語と区別する。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/jordan/data.html"
            ]
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "通貨コードをEU TED公式コード一覧の検索結果で再照合した。SIX List One XMLの直接取得は失敗しており、原表との直接照合は未完了のため出典ステータスはconfirmed_partialとする。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://docs.ted.europa.eu/eforms/2.0/reference/code-lists/currency.html"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館・議会等の国旗解説",
        "urls": [
          "https://www.rhc.jo/en/the-jordanian-flag-and-the-national-anthem"
        ],
        "note": "候補データの色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書との実測RGB距離を確認したうえで色見本付き表示へ変換した。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 黒(実測#000001と辞書#111827の距離48.1)、白(実測#ffffffと辞書#ffffffの距離0)。 見送った項目: 緑(先例の許容範囲を超えるため見送り、通常の文章表示のまま。)、赤(先例の許容範囲を超えるため見送り、通常の文章表示のまま。)。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/jordan/data.html",
          "https://www.rhc.jo/en/the-jordanian-flag-and-the-national-anthem"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://ich.unesco.org/en/RL/al-mansaf-in-jordan-a-festive-banquet-and-its-social-and-cultural-meanings-01849",
          "https://edutravel.visitjordan.com/en/page/79/Food-and-Drinks"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/jo",
        "note": "国別登録総数8件(越境重複を含む単純合算)。掲載は3件。国別登録数。代表例は最大3件。越境資産を含む。",
        "items": [
          {
            "name": "ペトラ",
            "nameEn": "Petra",
            "category": "文化",
            "year": 1985,
            "url": "https://whc.unesco.org/en/list/326/",
            "note": "岩山を削って造った建築が残る古代交易都市。"
          },
          {
            "name": "ワディ・ラム保護地域",
            "nameEn": "Wadi Rum Protected Area",
            "category": "複合",
            "year": 2011,
            "url": "https://whc.unesco.org/en/list/1377/",
            "note": "岩山と砂漠の景観、古代の岩絵などを含む保護地域。"
          },
          {
            "name": "アカバ海洋保護区",
            "nameEn": "Aqaba Marine Reserve",
            "category": "自然",
            "year": 2026,
            "url": "https://whc.unesco.org/en/list/1742",
            "note": "紅海の北端に位置し、サンゴ礁や海草が育つ海域を守る自然遺産。2026年登録。"
          }
        ]
      }
    }
  },
  la: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/laos/data.html"
        ]
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/laos/data.html"
        ]
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・世界銀行・EU(Eurostat)等の公式統計",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 7873050,
            "year": 2025,
            "sourceName": "2025年・世界銀行推計（千人単位の表示値は丸め）",
            "urls": [
              "https://data.worldbank.org/indicator/SP.POP.TOTL?most_recent_value_desc=true"
            ]
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 240000,
            "sourceName": "外務省基礎データ等",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/laos/data.html"
            ]
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "ラオ語とも呼ばれる。国内には多様な民族の言語がある。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/laos/data.html"
            ]
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "通貨コードをEU TED公式コード一覧の検索結果で再照合した。SIX List One XMLの直接取得は失敗しており、原表との直接照合は未完了のため出典ステータスはconfirmed_partialとする。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://docs.ted.europa.eu/eforms/2.0/reference/code-lists/currency.html"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館・議会等の国旗解説",
        "urls": [
          "https://na.gov.la/about-the-lao-pdr/?lang=en"
        ],
        "note": "候補データの色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書との実測RGB距離を確認したうえで色見本付き表示へ変換した。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 赤(実測#ce1126と辞書#dc2626の距離25.2)。 見送った項目: 濃い青(候補データのラベル自体が単色名(「青」)と完全一致しないため、既存辞書との照合対象外とし通常の文章表示のまま。)。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/laos/data.html",
          "https://ich.unesco.org/en/RL/music-of-the-khaen-01296"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://www.tourismlaos.org/welcome/authentic-culture/"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/la",
        "note": "国別登録総数4件(越境重複を含む単純合算)。掲載は3件。国別登録数。代表例は最大3件。越境資産を含む。",
        "items": [
          {
            "name": "ルアン・パバンの町",
            "nameEn": "Town of Luang Prabang",
            "category": "文化",
            "year": 1995,
            "url": "https://whc.unesco.org/en/list/479/",
            "note": "仏教寺院と伝統的な建物、植民地期の建築が残る町。"
          },
          {
            "name": "シエンクワーンの巨大石壺遺跡群（ジャール平原）",
            "nameEn": "Megalithic Jar Sites in Xiengkhuang – Plain of Jars",
            "category": "文化",
            "year": 2019,
            "url": "https://whc.unesco.org/en/list/1587/",
            "note": "大きな石の壺が各地に残る考古遺跡。"
          },
          {
            "name": "フォンニャ＝ケバン国立公園とヒンナムノー国立公園",
            "nameEn": "Phong Nha-Ke Bang National Park and Hin Nam No National Park",
            "category": "自然",
            "year": 2003,
            "url": "https://whc.unesco.org/en/list/951",
            "note": "ベトナムで2003年に登録された石灰岩の山地・洞窟の自然遺産。2015年に拡張され、2025年にはラオスのヒンナムノー国立公園が加わった。"
          }
        ]
      }
    }
  },
  lv: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/latvia/data.html"
        ]
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/latvia/data.html"
        ]
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・世界銀行・EU(Eurostat)等の公式統計",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 1845096,
            "year": 2026,
            "sourceName": "EU公式国別情報（Eurostat 2026年値）。",
            "urls": [
              "https://data.worldbank.org/indicator/SP.POP.TOTL?most_recent_value_desc=true",
              "https://european-union.europa.eu/principles-countries-history/eu-countries/latvia_en"
            ]
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 64594,
            "sourceName": "EU公式国別情報（Eurostat 2026年掲載値）。外務省の概数65,000 km²から更新。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/latvia/data.html"
            ]
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "ロシア語などを使う住民もいる。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/latvia/data.html"
            ]
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "通貨コードをEU TED公式コード一覧の検索結果で再照合した。SIX List One XMLの直接取得は失敗しており、原表との直接照合は未完了のため出典ステータスはconfirmed_partialとする。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://docs.ted.europa.eu/eforms/2.0/reference/code-lists/currency.html"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館・議会等の国旗解説",
        "urls": [
          "https://www.president.lv/en/national-symbols?consent=true",
          "https://likumi.lv/ta/en/id/200642-law-on-the-national-flag-of-latvia"
        ],
        "note": "候補データの色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書との実測RGB距離を確認したうえで色見本付き表示へ変換した。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: えんじ色(実測#981e32と辞書#8d1b3dの距離15.8)、白(実測#ffffffと辞書#ffffffの距離0)。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/latvia/data.html",
          "https://european-union.europa.eu/principles-countries-history/eu-countries/latvia_en"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://guide.michelin.com/en/article/travel/an-introduction-to-latvia-its-cuisine"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/lv",
        "note": "国別登録総数3件(越境重複を含む単純合算)。掲載は3件。国別登録数。代表例は最大3件。越境資産を含む。",
        "items": [
          {
            "name": "リガ歴史地区",
            "nameEn": "Historic Centre of Riga",
            "category": "文化",
            "year": 1997,
            "url": "https://whc.unesco.org/en/list/852/",
            "note": "中世の街並みやアール・ヌーヴォー建築が残る歴史地区。"
          },
          {
            "name": "クルディーガ旧市街",
            "nameEn": "Old town of Kuldīga",
            "category": "文化",
            "year": 2023,
            "url": "https://whc.unesco.org/en/list/1658",
            "note": "歴史ある小都市の街路や伝統建築が残る。"
          },
          {
            "name": "シュトゥルーヴェの三角点アーチ観測地点群",
            "nameEn": "Struve Geodetic Arc",
            "category": "文化",
            "year": 2005,
            "url": "https://whc.unesco.org/en/list/1187",
            "note": "19世紀に地球の大きさと形を調べるために設けられた測量地点群。現在の10か国にまたがる。"
          }
        ]
      }
    }
  },
  lt: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/lithuania/data.html"
        ]
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/lithuania/data.html"
        ]
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・世界銀行・EU(Eurostat)等の公式統計",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 2887592,
            "year": 2026,
            "sourceName": "EU公式国別情報（Eurostat 2026年値）。",
            "urls": [
              "https://data.worldbank.org/indicator/SP.POP.TOTL?most_recent_value_desc=true",
              "https://european-union.europa.eu/principles-countries-history/eu-countries/lithuania_en"
            ]
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 65284,
            "sourceName": "EU公式国別情報（Eurostat 2026年掲載値）。外務省の概数65,000 km²から更新。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/lithuania/data.html"
            ]
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "ポーランド語、ロシア語なども使われる。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/lithuania/data.html"
            ]
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "通貨コードをEU TED公式コード一覧の検索結果で再照合した。SIX List One XMLの直接取得は失敗しており、原表との直接照合は未完了のため出典ステータスはconfirmed_partialとする。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://docs.ted.europa.eu/eforms/2.0/reference/code-lists/currency.html"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館・議会等の国旗解説",
        "urls": [
          "https://www.lrs.lt/sip/portal.show?p_k=2&p_r=35580",
          "https://www.lrs.lt/sip/portal.show?p_a=1745&p_k=2&p_kade_id=9&p_r=38111",
          "https://www.lrs.lt/pls/inter/w5_show?p_b=3804&p_d=49324&p_k=2&p_r=4056"
        ],
        "note": "候補データの色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書との実測RGB距離を確認したうえで色見本付き表示へ変換した。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 黄(実測#fdb913と辞書#facc15の距離19.3)、赤(実測#c1272dと辞書#dc2626の距離27.9)。 見送った項目: 緑(先例の許容範囲を超えるため見送り、通常の文章表示のまま。)。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://ich.unesco.org/en/RL/sodai-straw-gardens-in-lithuania-01987",
          "https://www.mofa.go.jp/mofaj/area/lithuania/data.html",
          "https://ich.unesco.org/en/RL/the-baltic-song-and-dance-celebrations-00087"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://lithuania.travel/en/what-to-do/food-and-drink/lithuanian-products/cepelinai",
          "https://lithuania.travel/en/what-to-do/food-and-drink/"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/lt",
        "note": "国別登録総数5件(越境重複を含む単純合算)。掲載は3件。国別登録数。代表例は最大3件。越境資産を含む。",
        "items": [
          {
            "name": "ヴィルニュスの歴史地区",
            "nameEn": "Vilnius Historic Centre",
            "category": "文化",
            "year": 1994,
            "url": "https://whc.unesco.org/en/list/541/",
            "note": "多様な時代の教会や歴史建築が残る旧市街。"
          },
          {
            "name": "クルシュー砂州",
            "nameEn": "Curonian Spit",
            "category": "文化",
            "year": 2000,
            "url": "https://whc.unesco.org/en/list/994/",
            "note": "砂丘と人々の暮らしがつくった細長い砂州の景観。ロシアと共有。"
          },
          {
            "name": "モダニズム建築の都市カウナス：楽観主義の建築（1919〜1939年）",
            "nameEn": "Modernist Kaunas: Architecture of Optimism, 1919-1939",
            "category": "文化",
            "year": 2023,
            "url": "https://whc.unesco.org/en/list/1661/documents/",
            "note": "戦間期に発展したカウナスの近代建築群。"
          }
        ]
      }
    }
  },
  ly: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/libya/data.html"
        ]
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/libya/data.html"
        ],
        "note": "総合品質点検第8弾：石油産業の重要性は豆知識で維持。掲載済み情報の整理であり、出典・確認水準・確認日は引き上げない。"
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・世界銀行・EU(Eurostat)等の公式統計",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 7458555,
            "year": 2025,
            "sourceName": "出典の統計年・集計範囲に準拠",
            "urls": [
              "https://data.worldbank.org/country/libya"
            ]
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 1760000,
            "sourceName": "外務省基礎データ等",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/libya/data.html"
            ]
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "2011年暫定憲法ではアラビア語を公用語とする。アマジク語など他の文化集団の言語は国語として扱い、公用語と区別する。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/libya/data.html"
            ]
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "通貨コードをEU TED公式コード一覧の検索結果で再照合した。SIX List One XMLの直接取得は失敗しており、原表との直接照合は未完了のため出典ステータスはconfirmed_partialとする。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://docs.ted.europa.eu/eforms/2.0/reference/code-lists/currency.html"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館・議会等の国旗解説",
        "urls": [
          "https://mohammedelsenussi.org/history/flag-and-crown/",
          "https://www.thefactbook.org/libya/flag?edition=2013",
          "https://www.thefactbook.org/libya/flag?edition=2010"
        ],
        "note": "候補データの色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書との実測RGB距離を確認したうえで色見本付き表示へ変換した。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 赤(実測#e70013と辞書#dc2626の距離43.9)、黒(実測#000001と辞書#111827の距離48.1)、緑(実測#239e46と辞書#16a34aの距離14.5)。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/libya/data.html",
          "https://whc.unesco.org/en/statesparties/ly"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://libyanheritagehouse.org/arts-culture/libyan-cuisine"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/ly",
        "note": "国別登録総数5件(越境重複を含む単純合算)。掲載は3件。国別登録数。代表例は最大3件。越境資産を含む。",
        "items": [
          {
            "name": "レプティス・マグナの古代遺跡",
            "nameEn": "Archaeological Site of Leptis Magna",
            "category": "文化",
            "year": 1982,
            "url": "https://whc.unesco.org/en/list/183/",
            "note": "地中海交易で栄えた古代ローマ都市の遺跡。2026年の委員会決議では危機遺産指定が継続。"
          },
          {
            "name": "クーリナの古代遺跡",
            "nameEn": "Archaeological Site of Cyrene",
            "category": "文化",
            "year": 1982,
            "url": "https://whc.unesco.org/en/list/190/",
            "note": "古代ギリシャ・ローマ時代の建造物や遺構。2026年の委員会決議では危機遺産指定が継続。"
          },
          {
            "name": "ガダーミスの旧市街",
            "nameEn": "Old Town of Ghadamès",
            "category": "文化",
            "year": 1986,
            "url": "https://whc.unesco.org/en/list/362",
            "note": "サハラのオアシスに発展した伝統的な街並み。2025年に危機遺産一覧から外れたが、世界遺産登録は継続。"
          }
        ]
      }
    }
  },
  li: {
    "confirmedDate": "2026-12-15",
    "fields": {
      "catchphrase": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/liechtenstein/data.html"
        ]
      },
      "introduction": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省基礎データ等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/liechtenstein/data.html"
        ]
      },
      "basicInfo": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・世界銀行・EU(Eurostat)等の公式統計",
        "subfields": {
          "population": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "value": 41228,
            "year": 2025,
            "sourceName": "2025年12月末の常住人口",
            "urls": [
              "https://www.llv.li/en/news/topics-lt%3Cbevoelkerungsstand%3Egt-and-lt%3Cerwerbstaetigkeit%3Egt-updated-7"
            ]
          },
          "area": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "km2": 160,
            "sourceName": "外務省基礎データ等",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/liechtenstein/data.html"
            ]
          },
          "officialLanguages": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "日常会話ではアレマン系の方言も使われる。",
            "urls": [
              "https://www.mofa.go.jp/mofaj/area/liechtenstein/data.html"
            ]
          },
          "currencies": {
            "status": "confirmed_partial",
            "confirmedDate": "2026-12-15",
            "note": "通貨コードをEU TED公式コード一覧の検索結果で再照合した。SIX List One XMLの直接取得は失敗しており、原表との直接照合は未完了のため出典ステータスはconfirmed_partialとする。",
            "urls": [
              "https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html",
              "https://docs.ted.europa.eu/eforms/2.0/reference/code-lists/currency.html"
            ]
          }
        }
      },
      "flagMeaning": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "政府・大使館・議会等の国旗解説",
        "urls": [
          "https://www.llv.li/en/national-administration/government-chancellery-unit/coat-of-arms-and-colors-of-liechtenstein/colors",
          "https://flaginstitute.org/flag-of-liechtenstein/",
          "https://www.konsulate.li/liechtenstein/?lang=en"
        ],
        "note": "候補データの色・形状の象徴説明を、既存のFLAG_COLOR_SWATCHES辞書との実測RGB距離を確認したうえで色見本付き表示へ変換した。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 赤(実測#ce1126と辞書#dc2626の距離25.2)。 見送った項目: 青(先例の許容範囲を大きく超えるため見送り、通常の文章表示のまま。)。"
      },
      "trivia": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "外務省・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://www.mofa.go.jp/mofaj/area/liechtenstein/data.html"
        ]
      },
      "foodCulture": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "観光局・UNESCO無形文化遺産一覧等",
        "urls": [
          "https://en.tourismus.li/kaesknoepfle-essen-in-liechtenstein.html"
        ]
      },
      "heritageStatus": {
        "status": "confirmed_partial",
        "confirmedDate": "2026-12-15",
        "sourceName": "UNESCO世界遺産センター",
        "url": "https://whc.unesco.org/en/statesparties/?action=table",
        "note": "UNESCO世界遺産条約締約国一覧にLiechtensteinの掲載がなく、国別ページも存在しない(2026-12-15確認)。世界遺産登録なし。",
        "items": []
      }
    }
  },

  // ---------------- 第20弾(最終弾): 7か国(No.192-198) ----------------
  lr: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "外務省基礎データ等",
        "url": "https://www.mofa.go.jp/mofaj/area/liberia/data.html",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨は中央銀行本文と第2段階のSIX原表照合で確認。他項目は従来の個別確認記録を維持。親ステータスは一括更新しない。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行の総人口推計",
            "url": "https://data.worldbank.org/country/liberia",
            "statYear": 2025,
            "rawValue": 5731206,
            "note": "表示は「約573万人」に丸めている。",
            "status": "confirmed"
          },
          "area": {
            "sourceName": "外務省の国土面積（国連値111369との差は1km²）",
            "url": "https://www.mofa.go.jp/mofaj/area/liberia/data.html",
            "rawValueKm2": 111370,
            "comparisonBasisKm2": 377973.68,
            "note": "面積原数値は上記出典の値。日本との比較基準はプロジェクト指定値(377,973.68km²)。",
            "status": "confirmed"
          },
          "officialLanguages": {
            "sourceName": "外務省基礎データ等(候補データの自由記述を言語ごとの法的区分に分解)",
            "url": "https://www.mofa.go.jp/mofaj/area/liberia/data.html",
            "note": "候補データの原記述: 「英語（公用語）。クペレ語など多様な地域言語も使われる。」",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "リベリア中央銀行 Currency／SIX ISO 4217 List One（第2段階取得版）",
            "url": "https://cbl.org.lr/general/currency ; https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml",
            "note": "2026-12-22確認。中央銀行のCurrency本文にリベリア・ドルは公式通貨、米ドルは併用される法定通貨と明記。SIXの2026-09-17版におけるLRD・USDのコード存在は第2段階原表照合を継承。USDの発行国と現地での法定通貨としての利用を区別。",
            "status": "confirmed"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "政府・憲法・公式資料の国旗解説",
        "url": "https://www.mofa.gov.lr/node/6597",
        "note": "候補データの色・形状の象徴説明を、実測RGB距離に基づき色見本化の採否を判断して変換した(第19弾の先例の許容上限55.5を踏襲)。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 白(実測#ffffffと辞書#ffffffの距離0)。 見送った項目: 赤(先例の許容上限55.5をわずかに超えるため見送り。)、青(リベリア国旗の紺青は辞書の青と大きく乖離。)。",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "外務省・公的機関等",
        "url": "https://www.mofa.go.jp/mofaj/area/liberia/data.html ; https://www.nobelpeaceprize.org/laureates/2011",
        "note": "首都の名前: 本文確認。ノーベル平和賞: ノーベル平和賞公式機関本文確認",
        "status": "confirmed"
      },
      "foodCulture": {
        "sourceName": "観光局・政府資料・UNESCO無形文化遺産一覧等",
        "url": "https://www.cbd.int/doc/world/lr/lr-nbsap-01-p1-en.pdf",
        "note": "パームバター: 国家戦略本文で地域と料理・米の食文化を確認。調理詳細は補助出典。。キャッサバの葉の煮込み: 国家戦略本文で地域と料理・米の食文化を確認。調理詳細は補助出典。",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/lr",
        "note": "国別登録総数0件(越境重複を含む単純合算)。掲載は0件。",
        "status": "confirmed",
        "items": []
      }
    }
  },
  ro: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "外務省基礎データ等",
        "url": "https://www.mofa.go.jp/mofaj/area/romania/data.html",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "面積(area、国連UNData等の検索結果確認にとどまる原典)・通貨コード(currencies)のみ部分確認。他は本文確認済み。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "国家統計局値の外務省掲載概数",
            "url": "https://www.mofa.go.jp/mofaj/area/romania/data.html",
            "statYear": 2025,
            "rawValue": 19040000,
            "note": "表示は「約1,904万人」に丸めている。",
            "status": "confirmed"
          },
          "area": {
            "sourceName": "国連UNDataの総面積",
            "url": "https://data.un.org/legacy/en/iso/ro.html",
            "rawValueKm2": 238391,
            "comparisonBasisKm2": 377973.68,
            "note": "面積原数値は上記出典の値。日本との比較基準はプロジェクト指定値(377,973.68km²)。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "外務省基礎データ等(候補データの自由記述を言語ごとの法的区分に分解)",
            "url": "https://www.mofa.go.jp/mofaj/area/romania/data.html",
            "note": "候補データの原記述: 「ルーマニア語（公用語）。ハンガリー語なども使われる。」",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "EU TED公式コード一覧 / OpenPeppol 2025-Q4版",
            "url": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html ; https://docs.peppol.eu/poacc/upgrade-3/2025-Q4/codelist/ISO4217/",
            "note": "ルーマニア・レウ(RON)。欧州中央銀行(ECB)の参照レート一覧で2026年12月時点の掲載を確認。 SIX ISO 4217(List One)原本のXML直接取得は失敗。EU TED公式コード一覧・OpenPeppol 2025-Q4版で通貨コードを代替照合したが、原本との直接照合は未完了。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "政府・憲法・公式資料の国旗解説",
        "url": "https://www.cdep.ro/ords/pls/dic/site.page?id=371&idl=2&par1=1 ; https://www.countryspec.com/country/romania/flag ; https://www.consilium.europa.eu/media/45459/qc0420093enn_002.pdf#page=70",
        "note": "候補データの色・形状の象徴説明を、実測RGB距離に基づき色見本化の採否を判断して変換した(第19弾の先例の許容上限55.5を踏襲)。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 黄(実測#ffde00と辞書#facc15の距離28.1)、赤(実測#de2110と辞書#dc2626の距離22.7)。 見送った項目: 青(先例の許容上限を超えるため見送り。)。",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "外務省・公的機関等",
        "url": "https://www.mofa.go.jp/mofaj/area/romania/data.html",
        "note": "EU加盟: 本文確認。シェンゲン協定: 本文確認",
        "status": "confirmed"
      },
      "foodCulture": {
        "sourceName": "観光局・政府資料・UNESCO無形文化遺産一覧等",
        "url": "https://www.euraxess.gov.ro/romania/information-assistance/daily-life/romanian-cuisine",
        "note": "サルマーレ: v2本文確認を継承。ママリガ: v2本文確認を継承",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/ro",
        "note": "国別登録総数11件(越境重複を含む単純合算)。掲載は3件。UNESCO検索取得本文で説明・年・IDを確認。直接アクセスは失敗。 2026-12-15の危機遺産一覧に掲載なし。 v4で末尾スラッシュURLを再試行したが直接取得不可。 UNESCO個別ページ検索結果で名称・ID再照合。直接取得失敗。和名は編集用表記。 2026-12-15の危機遺産一覧に掲載なし。 v4で末尾スラッシュURLを再試行したが直接取得不可。 UNESCO個別ページ検索結果で名称・ID再照合。直接取得失敗。和名は編集用表記。 2026-12-15の危機遺産一覧に掲載なし。 v4で末尾スラッシュURLを再試行したが直接取得不可。",
        "status": "confirmed_partial",
        "items": [
          {
            "name": "ドナウ・デルタ",
            "category": "自然",
            "year": 1991,
            "url": "https://whc.unesco.org/en/list/588"
          },
          {
            "name": "シギショアラ歴史地区",
            "category": "文化",
            "year": 1999,
            "url": "https://whc.unesco.org/en/list/902"
          },
          {
            "name": "モルダヴィアの教会群",
            "category": "文化",
            "year": 1993,
            "url": "https://whc.unesco.org/en/list/598",
            "note": "拡張登録年: 2010。"
          }
        ]
      }
    }
  },
  lu: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "外務省基礎データ等",
        "url": "https://www.mofa.go.jp/mofaj/area/luxembourg/data.html",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)のみ部分確認。他は本文確認済み。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "2026年1月・国家統計機関の外務省掲載概数",
            "url": "https://www.mofa.go.jp/mofaj/area/luxembourg/data.html",
            "statYear": 2026,
            "rawValue": 691000,
            "note": "表示は「約69万人」に丸めている。",
            "status": "confirmed"
          },
          "area": {
            "sourceName": "外務省",
            "url": "https://www.mofa.go.jp/mofaj/area/luxembourg/data.html",
            "rawValueKm2": 2586,
            "comparisonBasisKm2": 377973.68,
            "note": "面積原数値は上記出典の値。日本との比較基準はプロジェクト指定値(377,973.68km²)。",
            "status": "confirmed"
          },
          "officialLanguages": {
            "sourceName": "外務省基礎データ等(候補データの自由記述を言語ごとの法的区分に分解)",
            "url": "https://luxembourg.public.lu/en/society-and-culture/languages/languages-spoken-luxembourg.html ; https://luxembourg.public.lu/en/society-and-culture/languages/luxembourgish-language-history.html ; https://mcult.gouvernement.lu/fr/actualites/mes-actualites/2024/fevrier/sproochegesetz-40-joer.html ; https://legilux.public.lu/eli/etat/leg/loi/1984/02/24/n1/jo/fr",
            "note": "候補データの原記述: 「国語はルクセンブルク語。行政・司法ではルクセンブルク語、フランス語、ドイツ語が用いられ、法令はフランス語で作成される。」 文化省の2024年記事(1984年言語制度・2018年手話関連改正・2023年憲法第4条)で政府の説明を直接本文確認済み。一方、根拠となる1984年言語法そのものの全文は、Legiluxで検索取得した記述の確認にとどまり、直接開いたページから全文を取得できていない(この点のみ部分確認。政府の要約説明と法令原文全文の確認レベルを区別する)。",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "EU TED公式コード一覧 / OpenPeppol 2025-Q4版",
            "url": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html ; https://docs.peppol.eu/poacc/upgrade-3/2025-Q4/codelist/ISO4217/",
            "note": "ユーロ(EUR)。 SIX ISO 4217(List One)原本のXML直接取得は失敗。EU TED公式コード一覧・OpenPeppol 2025-Q4版で通貨コードを代替照合したが、原本との直接照合は未完了。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "政府・憲法・公式資料の国旗解説",
        "url": "https://luxembourg.public.lu/en/societe-et-culture/systeme-politique/symboles-nationaux.html",
        "note": "候補データの色・形状の象徴説明を、実測RGB距離に基づき色見本化の採否を判断して変換した(第19弾の先例の許容上限55.5を踏襲)。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 赤(実測#ed2939と辞書#dc2626の距離25.7)、白(実測#ffffffと辞書#ffffffの距離0)。 見送った項目: 空色(候補データのラベル自体が「空色」であり、既存辞書に完全一致する色名がないため対象外(水色#38bdf8とも距離67.8で範囲外)。)。",
        "status": "confirmed"
      },
      "trivia": {
        "sourceName": "外務省・公的機関等",
        "url": "https://luxembourg.public.lu/en/living/mobility/public-transport.html ; https://www.mofa.go.jp/mofaj/area/luxembourg/data.html",
        "note": "公共交通の無料化: 政府本文確認（2020年2月29日開始・1等車は有料）。大公国: 本文確認",
        "status": "confirmed"
      },
      "foodCulture": {
        "sourceName": "観光局・政府資料・UNESCO無形文化遺産一覧等",
        "url": "https://www.luxembourg-city.com/en/about-luxembourg-city/meng-stad-my-city/luxembourg-cuisine",
        "note": "ジュッド・マット・ガールデボーネン: 市観光局本文確認。グロンペレキッシェルヒャー: 市観光局本文確認",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/lu",
        "note": "国別登録総数1件(越境重複を含む単純合算)。掲載は1件。UNESCO個別ページ検索結果で名称・ID再照合。直接取得失敗。和名は編集用表記。 2026-12-15の危機遺産一覧に掲載なし。 v4で末尾スラッシュURLを再試行したが直接取得不可。",
        "status": "confirmed_partial",
        "items": [
          {
            "name": "ルクセンブルク市：その古い街並みと要塞群",
            "category": "文化",
            "year": 1994,
            "url": "https://whc.unesco.org/en/list/699"
          }
        ]
      }
    }
  },
  rw: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "外務省基礎データ等",
        "url": "https://www.mofa.go.jp/mofaj/area/rwanda/data.html",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "面積(area、国連UNData等の検索結果確認にとどまる原典)・通貨コード(currencies)のみ部分確認。他は本文確認済み。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行の総人口推計",
            "url": "https://data.worldbank.org/country/rwanda",
            "statYear": 2025,
            "rawValue": 14569341,
            "note": "表示は「約1,457万人」に丸めている。",
            "status": "confirmed"
          },
          "area": {
            "sourceName": "国連UNDataの総面積",
            "url": "https://data.un.org/legacy/en/iso/rw.html",
            "rawValueKm2": 26338,
            "comparisonBasisKm2": 377973.68,
            "note": "面積原数値は上記出典の値。日本との比較基準はプロジェクト指定値(377,973.68km²)。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "外務省基礎データ等(候補データの自由記述を言語ごとの法的区分に分解)",
            "url": "https://www.gov.rw/about ; https://www.rlrc.gov.rw/fileadmin/user_upload/RLRC/Laws_of_Rwanda_v2/Domestic_laws/Laws_in_force/1._Fundamental/1.1._National_Instruments/1.1.6._Public_Seal/1.1.7.1._Kiswahili_official_language_Law_n___02_of_2017.pdf",
            "note": "候補データの原記述: 「ルワンダ語（キニヤルワンダ語）、英語、フランス語、スワヒリ語（公用語）。ルワンダ語は国語でもある。」 4公用語はgov.rw政府概要ページで直接本文確認済み。スワヒリ語の公用語指定は、組織法02/2017/OLの官報原文(2017年5月1日号、印刷5頁/PDF3頁目、第1条・第4条)を直接確認済み(確認済み)。 2023年憲法自体の言語に関する組織法規定は検索結果のみの確認で、PDF本文は未取得(この点のみ部分確認)。",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "EU TED公式コード一覧 / OpenPeppol 2025-Q4版",
            "url": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html ; https://docs.peppol.eu/poacc/upgrade-3/2025-Q4/codelist/ISO4217/",
            "note": "ルワンダ・フラン(RWF)。 SIX ISO 4217(List One)原本のXML直接取得は失敗。EU TED公式コード一覧・OpenPeppol 2025-Q4版で通貨コードを代替照合したが、原本との直接照合は未完了。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "政府・憲法・公式資料の国旗解説",
        "url": "https://www.rwandainjapan.gov.rw/info/practical-info ; https://www.gov.rw/about ; https://www.newtimes.co.rw/article/161345/Lifestyle/relating-to-use-of-the-national-flag/amp ; https://www.rlrc.gov.rw/mandate/laws-of-rwanda?cHash=110396dfa38547d9491c055654bfa151&tx_filelist_filelist%5Baction%5D=list&tx_filelist_filelist%5Bcontroller%5D=File&tx_filelist_filelist%5Bpath%5D=/user_upload/RLRC/Laws_of_Rwanda_v2/Domestic_laws/Laws_in_force/1._Fundamental/1.1._National_Instruments/1.1.5._National_flag/ ; https://www.rlrc.gov.rw/fileadmin/user_upload/RLRC/Laws_of_Rwanda_v2/Domestic_laws/Laws_in_force/1._Fundamental/1.1._National_Instruments/1.1.5._National_flag/1.1.5.1._National_flag_Law_n___34_of_2008.pdf ; https://www.rlrc.gov.rw/fileadmin/user_upload/RLRC/Laws_of_Rwanda_v2/Domestic_laws/Laws_in_force/1._Fundamental/1.1._National_Instruments/1.1.5._National_flag/1.1.5.2._National_flag_Law__n___06_of_2013_amendment.pdf ; https://www.rlrc.gov.rw/fileadmin/user_upload/RLRC/Laws_of_Rwanda_v2/Domestic_laws/Laws_in_force/1._Fundamental/1.1._National_Instruments/1.1.5._National_flag/1.1.5.3._National_flag_Law_n___42_of_2018_amendment.pdf",
        "note": "候補データの色・形状の象徴説明を、実測RGB距離に基づき色見本化の採否を判断して変換した(第19弾の先例の許容上限55.5を踏襲)。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 黄(実測#fad201と辞書#facc15の距離20.9)。 見送った項目: 青(先例の許容上限を超えるため見送り。)、緑(ルワンダの深緑は辞書の緑より大きく暗く、先例の許容上限を超えるため見送り。)。 国旗法34/2008第5条本文(色の法定の意味)は2026-12-16付で官報原文(2009年4月20日号、印刷30頁/PDF12頁目、英仏語併記、ページ画像を含む)を直接確認済み。2013年・2018年の改正法も官報本文で第5条の意味に変更が無いことを確認済み。一方、国旗の使用慣行に関する補足記事(New Times紙、検索結果のみの確認)は副次的な補強情報であり、法定の意味の根拠としては用いていない。",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "外務省・公的機関等",
        "url": "https://www.mofa.go.jp/mofaj/area/rwanda/data.html ; https://www.gov.rw/about",
        "note": "独立の年: 外務省本文確認。日付は省略して確実な年のみ掲載。。伝統的な編みかご: 政府概要本文確認",
        "status": "confirmed"
      },
      "foodCulture": {
        "sourceName": "観光局・政府資料・UNESCO無形文化遺産一覧等",
        "url": "https://www.kcc.rw/tips/popular-foods-in-rwanda/",
        "note": "イソンベ: 本文確認。ウガリ（ウブガリ）: 本文確認",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/rw",
        "note": "国別登録総数2件(越境重複を含む単純合算)。掲載は2件。UNESCO個別ページ検索結果で名称・ID再照合。直接取得失敗。和名は編集用表記。 2026-12-15の危機遺産一覧に掲載なし。 v4で末尾スラッシュURLを再試行したが直接取得不可。 2026-12-15 UNESCO個別本文直接確認（末尾スラッシュURL）：ID1697、2023年登録、自然基準(x)、山地熱帯雨林・湿地・チンパンジー。v3危機遺産一覧照合継承。",
        "status": "confirmed_partial",
        "items": [
          {
            "name": "ジェノサイドの記憶の場：ニャマタ、ムランビ、ギソジ、ビセセロ",
            "category": "文化",
            "year": 2023,
            "url": "https://whc.unesco.org/en/list/1586"
          },
          {
            "name": "ニュングウェ国立公園",
            "category": "自然",
            "year": 2023,
            "url": "https://whc.unesco.org/en/list/1697"
          }
        ]
      }
    }
  },
  ls: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "外務省基礎データ等",
        "url": "https://www.mofa.go.jp/mofaj/area/lesotho/data.html",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "面積(area、国連UNData等の検索結果確認にとどまる原典)・通貨コード(currencies)のみ部分確認。他は本文確認済み。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行の総人口推計",
            "url": "https://data.worldbank.org/country/lesotho",
            "statYear": 2025,
            "rawValue": 2363325,
            "note": "表示は「約236万人」に丸めている。",
            "status": "confirmed"
          },
          "area": {
            "sourceName": "国連UNDataの総面積",
            "url": "https://data.un.org/legacy/en/iso/ls.html",
            "rawValueKm2": 30355,
            "comparisonBasisKm2": 377973.68,
            "note": "面積原数値は上記出典の値。日本との比較基準はプロジェクト指定値(377,973.68km²)。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "外務省基礎データ等(候補データの自由記述を言語ごとの法的区分に分解)",
            "url": "https://www.mofa.go.jp/mofaj/area/lesotho/data.html",
            "note": "候補データの原記述: 「ソト語（セソト語）、英語（公用語）。」",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "EU TED公式コード一覧 / OpenPeppol 2025-Q4版",
            "url": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html ; https://docs.peppol.eu/poacc/upgrade-3/2025-Q4/codelist/ISO4217/",
            "note": "ロチ(LSL、単数形loti、複数形maloti)が公式通貨。南アフリカ・ランド(ZAR)は中央銀行資料で法定通貨として併用され、ロチと等価であることを確認。 SIX ISO 4217(List One)原本のXML直接取得は失敗。EU TED公式コード一覧・OpenPeppol 2025-Q4版で通貨コードを代替照合したが、原本との直接照合は未完了。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "政府・憲法・公式資料の国旗解説",
        "url": "https://www.sadc.int/sites/default/files/2021-07/SADC_CORPORATE_IDENTITY_MANUAL.pdf ; https://archive.gazettes.africa/archive/ls/2006/ls-government-gazette-dated-2006-10-04-no-50.pdf ; https://www.icao.int/sites/default/files/postalhistory/lesotho_1994_50th_anniversary_of_icao.htm",
        "note": "候補データの色・形状の象徴説明を、実測RGB距離に基づき色見本化の採否を判断して変換した(第19弾の先例の許容上限55.5を踏襲)。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 白(実測#ffffffと辞書#ffffffの距離0)、緑(実測#009543と辞書#16a34aの距離27)。 見送った項目: 青(先例の許容上限を超えるため見送り。)。",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "外務省・公的機関等",
        "url": "https://centralbank.org.ls/about-the-kingdom-of-lesotho/ ; https://www.icao.int/sites/default/files/postalhistory/lesotho_1994_50th_anniversary_of_icao.htm",
        "note": "高い場所にある国: 中央銀行本文確認。独立40周年の国旗: ICAO検索取得記述で採用日を確認。官報の施行日とは区別。",
        "status": "confirmed"
      },
      "foodCulture": {
        "sourceName": "観光局・政府資料・UNESCO無形文化遺産一覧等",
        "url": "https://centralbank.org.ls/about-the-kingdom-of-lesotho/",
        "note": "パパ: v2中央銀行本文確認を継承。モトホ: v2中央銀行本文確認を継承",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/ls",
        "note": "国別登録総数1件(越境重複を含む単純合算)。掲載は1件。UNESCO個別ページ検索結果で名称・ID再照合。直接取得失敗。和名は編集用表記。 2026-12-15の危機遺産一覧に掲載なし。 v4で末尾スラッシュURLを再試行したが直接取得不可。",
        "status": "confirmed_partial",
        "items": [
          {
            "name": "マロティ＝ドラケンスバーグ公園",
            "category": "複合",
            "year": 2000,
            "url": "https://whc.unesco.org/en/list/985",
            "note": "拡張登録年: 2013。"
          }
        ]
      }
    }
  },
  lb: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "外務省基礎データ等",
        "url": "https://www.mofa.go.jp/mofaj/area/lebanon/data.html",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コード(currencies)のみ部分確認。他は本文確認済み。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行の総人口推計。難民・移動等の影響で推計に不確実性がある。",
            "url": "https://data.worldbank.org/country/lebanon",
            "statYear": 2025,
            "rawValue": 5849421,
            "note": "表示は「約585万人」に丸めている。",
            "status": "confirmed"
          },
          "area": {
            "sourceName": "外務省",
            "url": "https://www.mofa.go.jp/mofaj/area/lebanon/data.html",
            "rawValueKm2": 10452,
            "comparisonBasisKm2": 377973.68,
            "note": "面積原数値は上記出典の値。日本との比較基準はプロジェクト指定値(377,973.68km²)。",
            "status": "confirmed"
          },
          "officialLanguages": {
            "sourceName": "外務省基礎データ等(候補データの自由記述を言語ごとの法的区分に分解)",
            "url": "https://www.mofa.go.jp/mofaj/area/lebanon/data.html ; https://cc.gov.lb/en/constitution-and-laws/constitution/fundamental-provisions/",
            "note": "候補データの原記述: 「アラビア語（公用語・国語）。フランス語の使用場面は法律で定められる。英語も広く使われる。」 フランス語の使用場面に関する規定(第11条)は、憲法評議会公式英訳で直接確認済み。",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "EU TED公式コード一覧 / OpenPeppol 2025-Q4版",
            "url": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html ; https://docs.peppol.eu/poacc/upgrade-3/2025-Q4/codelist/ISO4217/",
            "note": "レバノン・ポンド(LBP)。世界銀行資料で給与等のドル化が進んでいることを確認したが、米ドル自体の法定通貨性の根拠としては採用していない。 SIX ISO 4217(List One)原本のXML直接取得は失敗。EU TED公式コード一覧・OpenPeppol 2025-Q4版で通貨コードを代替照合したが、原本との直接照合は未完了。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "政府・憲法・公式資料の国旗解説",
        "url": "https://cc.gov.lb/en/constitution-and-laws/constitution/fundamental-provisions/ ; https://www.thefactbook.org/lebanon/2024",
        "note": "候補データの色・形状の象徴説明を、実測RGB距離に基づき色見本化の採否を判断して変換した(第19弾の先例の許容上限55.5を踏襲)。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 赤(実測#ee161fと辞書#dc2626の距離25.1)、白(実測#ffffffと辞書#ffffffの距離0)。 見送った項目: 緑(レバノン杉)(候補ラベルが「緑のレバノン杉」という複合ラベルのため、単色見本化の対象外(形状・固有名詞を保持)。)。 国旗の図柄(赤白赤+緑のレバノン杉)自体は、憲法評議会公式英訳の第5条本文で直接確認済み。色・杉の象徴的な意味の一般的解釈は、二次資料(thefactbook)の検索結果確認にとどまり、公式解釈ではない(候補データのbasisにも明記されている区別を踏襲)。",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "外務省・公的機関等",
        "url": "https://www.mofa.go.jp/mofaj/area/lebanon/data.html ; https://whc.unesco.org/en/tentativelists/6949/",
        "note": "独立の年: 本文確認。地中海の交易: UNESCO掲載の比較資料本文確認（暫定リストの比較節）",
        "status": "confirmed"
      },
      "foodCulture": {
        "sourceName": "観光局・政府資料・UNESCO無形文化遺産一覧等",
        "url": "https://ich.unesco.org/en/RL/al-manouche-an-emblematic-culinary-practice-in-lebanon-02000 ; https://www.iheritage.eu/featured_item/tabbouleh/",
        "note": "マヌーシェ: UNESCO無形文化遺産への登録事実(2023年)・主な材料はUNESCO登録ページ・登録決議の検索取得記述で確認できたが、個別の登録ページ本文そのものは直接取得できていない(confirmed_partial)。タッブーレ: iHeritage文化遺産事業の本文で直接確認済み(confirmed)。2品のうち1品に未確認部分が残るため、食文化全体をconfirmed_partialとする。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/lb",
        "note": "国別登録総数7件(越境重複を含む単純合算)。掲載は3件。UNESCO個別ページ検索結果で名称・ID再照合。直接取得失敗。和名は編集用表記。 2026-12-15の危機遺産一覧に掲載なし。 v4で末尾スラッシュURLを再試行したが直接取得不可。 UNESCO個別ページ検索結果で名称・ID再照合。直接取得失敗。和名は編集用表記。 2026-12-15の危機遺産一覧に掲載なし。 v4で末尾スラッシュURLを再試行したが直接取得不可。 UNESCO個別ページ検索結果で名称・ID再照合。直接取得失敗。和名は編集用表記。 2026-12-15の危機遺産一覧に掲載なし。 v4で末尾スラッシュURLを再試行したが直接取得不可。",
        "status": "confirmed_partial",
        "items": [
          {
            "name": "バールベック",
            "category": "文化",
            "year": 1984,
            "url": "https://whc.unesco.org/en/list/294"
          },
          {
            "name": "ビブロス",
            "category": "文化",
            "year": 1984,
            "url": "https://whc.unesco.org/en/list/295"
          },
          {
            "name": "カディーシャ渓谷（聖なる谷）と神の杉の森",
            "category": "文化",
            "year": 1998,
            "url": "https://whc.unesco.org/en/list/850"
          }
        ]
      }
    }
  },
  ru: {
    "confirmedDate": "2026-12-17",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "外務省基礎データ等",
        "url": "https://www.mofa.go.jp/mofaj/area/russia/data.html",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "面積(area、国連UNData等の検索結果確認にとどまる原典)・通貨コード(currencies)のみ部分確認。他は本文確認済み。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "世界銀行WDIの2025年総人口。世界銀行の方法論3.4節ではクリミアを除く。統計値は領土の法的帰属を示さない。",
            "url": "https://data.worldbank.org/country/russian-federation ; https://data.worldbank.org/indicator/SP.POP.TOTL?locations=RU ; https://wb-decis.github.io/population-note/index.html",
            "statYear": 2025,
            "rawValue": 143513328,
            "note": "表示は「約1億4,351万人」に丸めている。",
            "status": "confirmed"
          },
          "area": {
            "sourceName": "国連UNDataの総面積（2023年）。面積欄の領域定義は個別脚注なし。国際的な領土の帰属とは区別。",
            "url": "https://data.un.org/legacy/en/iso/ru.html ; https://unstats.un.org/UNSDWebsite/publications/pocketbook/world-stats-pocketbook-2025.pdf",
            "rawValueKm2": 17098246,
            "comparisonBasisKm2": 377973.68,
            "note": "面積原数値は上記出典の値。日本との比較基準はプロジェクト指定値(377,973.68km²)。 【2026-12-23 人口・面積点検】UNDataの面積欄と脚注b（2023年）を本文確認。個別の領域定義は示されておらず、人口の対象範囲と同一と断定しない。statusは部分確認を維持。",
            "status": "confirmed_partial"
          },
          "officialLanguages": {
            "sourceName": "外務省基礎データ等(候補データの自由記述を言語ごとの法的区分に分解)",
            "url": "https://www.mofa.go.jp/mofaj/area/russia/data.html",
            "note": "候補データの原記述: 「ロシア語（連邦の公用語）。共和国では独自の公用語を定めることができる。」",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "EU TED公式コード一覧 / OpenPeppol 2025-Q4版",
            "url": "https://docs.ted.europa.eu/eforms/latest/reference/code-lists/currency.html ; https://docs.peppol.eu/poacc/upgrade-3/2025-Q4/codelist/ISO4217/",
            "note": "ロシア・ルーブル(RUB)。 SIX ISO 4217(List One)原本のXML直接取得は失敗。EU TED公式コード一覧・OpenPeppol 2025-Q4版で通貨コードを代替照合したが、原本との直接照合は未完了。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "政府・憲法・公式資料の国旗解説",
        "url": "https://cis-legislation.com/document.fwx?rgn=1424 ; https://www.thefactbook.org/russia/2024 ; https://www.minjust.gov.ru/ru/documents/8048/",
        "note": "候補データの色・形状の象徴説明を、実測RGB距離に基づき色見本化の採否を判断して変換した(第19弾の先例の許容上限55.5を踏襲)。共通JS・CSS・色見本辞書・国旗SVGは一切変更していない。 色見本化した項目: 白(実測#ffffffと辞書#ffffffの距離0)、赤(実測#d52b1eと辞書#dc2626の距離11.8)。 見送った項目: 青(先例の許容上限を超えるため見送り。)。",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "外務省・公的機関等",
        "url": "https://www.prlib.ru/history/619089 ; https://www.mofa.go.jp/mofaj/area/russia/data.html",
        "note": "首都の移り変わり: 大統領図書館の1918年の歴史記事を検索結果で確認。本文直接未取得。1712年の断定は省略。。ソ連からロシア連邦へ: 本文確認",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "観光局・政府資料・UNESCO無形文化遺産一覧等",
        "url": "https://www.maff.go.jp/j/shokusan/kikaku/attach/pdf/index-5.pdf ; https://crd.ndl.go.jp/reference/entry/index.php?id=1000011862&page=ref_view",
        "note": "ペリメニ: 代表料理としての検索結果確認。材料説明はv2を継承。。ブリヌイ: 検索結果確認",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国一覧ページ)",
        "url": "https://whc.unesco.org/en/statesparties/ru",
        "note": "国別登録総数33件(越境重複を含む単純合算)。掲載は3件。UNESCO個別ページ検索結果で名称・ID再照合。直接取得失敗。和名は編集用表記。 2026-12-15の危機遺産一覧に掲載なし。 v4で末尾スラッシュURLを再試行したが直接取得不可。 UNESCO個別ページ検索結果で名称・ID再照合。直接取得失敗。和名は編集用表記。 2026-12-15の危機遺産一覧に掲載なし。 v4で末尾スラッシュURLを再試行したが直接取得不可。 UNESCO個別ページ検索結果で名称・ID再照合。直接取得失敗。和名は編集用表記。 2026-12-15の危機遺産一覧に掲載なし。 v4で末尾スラッシュURLを再試行したが直接取得不可。",
        "status": "confirmed_partial",
        "items": [
          {
            "name": "モスクワのクレムリンと赤の広場",
            "category": "文化",
            "year": 1990,
            "url": "https://whc.unesco.org/en/list/545"
          },
          {
            "name": "バイカル湖",
            "category": "自然",
            "year": 1996,
            "url": "https://whc.unesco.org/en/list/754"
          },
          {
            "name": "カムチャツカの火山群",
            "category": "自然",
            "year": 1996,
            "url": "https://whc.unesco.org/en/list/765",
            "note": "拡張登録年: 2001。"
          }
        ]
      }
    }
  },

  // ---------- 世界図鑑 特別編第1弾(その他の地域9件) ----------
  gl: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "デンマーク首相府(自治・言語)",
        "url": "https://english.stm.dk/the-prime-ministers-office/the-unity-of-the-realm/greenland/",
        "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "通貨コードの掲載のみ本文確認。人口・面積・公用語は検索取得情報の照合にとどまる(「旗の由来」は本フィールドの対象外。別途flagMeaningフィールドで本文確認済み)。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "グリーンランド統計局(Statistics Greenland)。2026年10月1日人口。",
            "url": "https://stat.gl/en/statistics/inuit/BE/kvartal.html",
            "note": "検索結果確認",
            "status": "confirmed_partial",
            "rawValue": 56853,
            "statYear": 2026
          },
          "area": {
            "sourceName": "グリーンランド統計局「Greenland in Figures 2026」。氷床を含む陸地面積。",
            "url": "https://stat.gl/publ/EN/GF/2026/pdf/Greenland%20in%20Figures%202026.pdf",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial",
            "rawValueKm2": 2166086
          },
          "officialLanguages": {
            "sourceName": "デンマーク首相府(自治法上の公用語)",
            "url": "https://english.stm.dk/the-prime-ministers-office/the-unity-of-the-realm/greenland/",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "EU TED公式コード一覧 / OpenPeppol 2026-Q4版（DKKコードの代替照合）",
            "url": "https://docs.peppol.eu/poacc/billing/3.0/2026-Q4/rules/ubl-tc434/BR-CL-04/",
            "note": "本文確認：コードの掲載を確認。法定通貨・地域適用の根拠は別資料。SIX原表未確認（ISO 4217管理機関ページ https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html も参照）。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "北欧協力機関(Nordic Council)公式解説",
        "url": "https://www.norden.org/en/information/greenland-flag",
        "note": "本文確認",
        "status": "confirmed"
      },
      "trivia": {
        "sourceName": "Visit Greenland公式サイト",
        "url": "https://visitgreenland.com/plan-your-trip/travelling-around-greenland/ ; https://visitgreenland.com/activities/midnight-sun/",
        "note": "海からの移動・白夜と極夜ともに検索結果確認（個別本文未確認）。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "Visit Greenland公式サイト「Greenlandic Gastronomy」",
        "url": "https://visitgreenland.com/activities/greenlandic-gastronomy-a-taste-of-greenland/",
        "note": "スアーサット・マッタックともに本文確認（2026-12-16）。",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター(締約国デンマーク・個別資産ID 1149/1536/1557)",
        "url": "https://whc.unesco.org/en/statesparties/dk ; https://whc.unesco.org/en/list/1149/ ; https://whc.unesco.org/en/list/1536/ ; https://whc.unesco.org/en/list/1557/",
        "note": "UNESCO個別資産の検索取得情報を2026-12-16に再照合。直接本文取得は不可。 2026-12-23、UNESCO個別資産1149/1536/1557の説明本文を直接取得し、イルリサットの氷河・氷塊、クヤターの異なる時代の農牧文化、アーシヴィスイト＝ニピサットの狩猟・季節移動およびグリーンランド内の所在地を照合。登録年・分類・登録国は既存一覧照合記録を継承。地域全域の網羅調査・全構成資産の境界照合・全資料の全文精読は未実施のため、確認水準は従来どおり。",
        "status": "confirmed_partial",
        "sites": [
          { "name": "イルリサット・アイスフィヨルド", "year": 2004, "type": "自然", "unescoId": 1149, "stateParty": "デンマーク", "status": "confirmed_partial" },
          { "name": "クヤター：氷床の縁のノース人とイヌイットの農業景観", "year": 2017, "type": "文化", "unescoId": 1536, "stateParty": "デンマーク", "status": "confirmed_partial" },
          { "name": "アーシヴィスイト＝ニピサット：氷と海の間のイヌイットの狩猟地", "year": 2018, "type": "文化", "unescoId": 1557, "stateParty": "デンマーク", "status": "confirmed_partial" }
        ]
      },
      "politicalStatusNote": {
        "sourceName": "デンマーク首相府",
        "url": "https://english.stm.dk/the-prime-ministers-office/the-unity-of-the-realm/greenland/",
        "note": "検索取得情報で照合（個別本文の全件確認は未実施）。introductionと同一出典。 2026-12-23：自治法・王国内の地位について首相府ページ直接本文照合。個々の外交権限の範囲は全条文未精査。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "デンマーク首相府(自治・言語)",
        "url": "https://english.stm.dk/the-prime-ministers-office/the-unity-of-the-realm/greenland/",
        "note": "1979年自治制度・2009年自治法(権限拡大・独立選択時の手続)ともに検索取得情報で照合（個別本文の全件確認は未実施）。historyTimelineの各出来事も同一出典に基づく。",
        "status": "confirmed_partial"
      },
      "administrativeCenterNote": {
        "sourceName": "候補データ(v4)の自由記述。行政中心地名(ヌーク)を直接主題とした個別のv4出典は無い。",
        "note": "原典未確認のため格上げしない。広く知られた事実として扱うが、本ラウンドでは独自の一次資料URLは特定していない(総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      }
    }
  },
  hk: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "香港特別行政区政府(基本法)",
        "url": "https://www.basiclaw.gov.hk/en/basiclaw/chapter1.html",
        "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "人口・区旗図柄は本文確認。面積・言語は検索取得情報の照合にとどまる。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "香港政府新聞公報(2026年央暫定値)。通常居住者7,252,800人と移動居住者265,500人の合計。2027年2月改定予定。",
            "url": "https://www.info.gov.hk/gia/general/202608/18/P2026081800255p.htm",
            "note": "本文確認",
            "status": "confirmed",
            "rawValue": 7518300,
            "statYear": 2026
          },
          "area": {
            "sourceName": "地政総署「Hong Kong Geographic Data Sheet」(2026年1月)",
            "url": "https://www.landsd.gov.hk/doc/en/Pamphlet/hk_geographic_data_sheet.pdf",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial",
            "rawValueKm2": 1114.57
          },
          "officialLanguages": {
            "sourceName": "香港経済貿易代表部「Hong Kong at a Glance」",
            "url": "https://www.hketosin.gov.hk/hong-kong-at-a-glance.php",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "EU TED公式コード一覧 / OpenPeppol 2026-Q4版（HKDコードの代替照合）",
            "url": "https://docs.peppol.eu/poacc/billing/3.0/2026-Q4/rules/ubl-tc434/BR-CL-04/",
            "note": "本文確認：コードの掲載を確認。法定通貨・地域適用の根拠は別資料。SIX原表未確認。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "香港政府儀文統籌處(Protocol Division)公式解説・基本法第10条",
        "url": "https://www.protocol.gov.hk/en/flags-emblems-anthem.html ; https://www.basiclaw.gov.hk/en/basiclaw/chapter1.html",
        "note": "区旗の法定図柄は本文確認。基本法第10条は検索取得情報の照合にとどまる。",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "Discover Hong Kong公式サイト・地質公園事務処",
        "url": "https://www.discoverhongkong.com/eng/tours/trace-and-taste-of-central.html ; https://www.geopark.gov.hk/en/about_us/news/columnar-rock-HKGP-selected-1-first-100-iugs",
        "note": "二階建て路面電車・地質公園ともに検索結果確認（個別本文未確認）。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "Discover Hong Kong公式サイト",
        "url": "https://www.discoverhongkong.com/eng/themed-travel/muslim-travel/top-yummy-halal-food-spots.html ; https://www.discoverhongkong.com/eng/place-to-go/travel.guide-mak-s-noodle.html",
        "note": "点心・雲吞麺ともに公式資料の検索結果確認（直接本文未確認）。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター一覧・登録国(中国)別ページ",
        "url": "https://whc.unesco.org/en/list ; https://whc.unesco.org/en/statesparties/cn",
        "note": "検索結果確認、登録資産全件の所在地精査は未完了。確定0件とは断定せず「掲載情報なし（確認中）」として表示している。",
        "status": "confirmed_partial"
      },
      "politicalStatusNote": {
        "sourceName": "香港政府基本法",
        "url": "https://www.basiclaw.gov.hk/en/basiclaw/chapter1.html ; https://www.basiclaw.gov.hk/en/basiclaw/chapter2.html?s=09",
        "note": "検索取得情報で照合（個別本文の全件確認は未実施）。introductionと同一出典。 2026-12-23：第1・2条は直接本文確認、第12〜14条は検索取得本文で中央政府の外交・防衛責任を照合。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "香港特別行政区政府(基本法)",
        "url": "https://www.basiclaw.gov.hk/en/basiclaw/chapter1.html",
        "note": "1997年7月1日の返還・特別行政区発足は検索取得情報で照合（個別本文の全件確認は未実施）。historyTimelineの出来事も同一出典に基づく。",
        "status": "confirmed_partial"
      },
      "administrativeCenterNote": {
        "sourceName": "候補データ(v4)の自由記述。行政中心地名(香港)を直接主題とした個別のv4出典は無い。",
        "note": "原典未確認のため格上げしない。本ラウンドでは独自の一次資料URLは特定していない(総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      }
    }
  },
  mo: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "マカオ特別行政区政府(基本法)",
        "url": "https://www.gov.mo/en/content/laws/constitutional-documents/",
        "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "埋立地コタイに関する豆知識は本文確認だが、人口・面積・言語・通貨は検索取得情報の照合にとどまる。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "マカオ統計普査局(DSEC)",
            "url": "https://www.dsec.gov.mo/CMSPages/e_mn_indicator.aspx",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial",
            "rawValue": 688000,
            "statYear": 2026
          },
          "area": {
            "sourceName": "マカオ統計普査局(DSEC)。埋立により変化するため測定時点は別途確認。",
            "url": "https://www.dsec.gov.mo/CMSPages/e_mn_indicator.aspx",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial",
            "rawValueKm2": 33.4
          },
          "officialLanguages": {
            "sourceName": "マカオ特別行政区政府(基本法第9条)",
            "url": "https://www.gov.mo/en/content/laws/constitutional-documents/",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "EU TED公式コード一覧 / OpenPeppol 2026-Q4版（MOPコードの代替照合）",
            "url": "https://docs.peppol.eu/poacc/billing/3.0/2026-Q4/rules/ubl-tc434/BR-CL-04/",
            "note": "本文確認：コードの掲載を確認。法定通貨・地域適用の根拠は別資料。SIX原表未確認。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "下記itemsを参照",
        "note": "項目ごとに出典が異なる（基本法第10条本文と、政府公式の区旗仕様＝第6/1999号法律付属書二の検索結果確認を区別）。詳細はitemsを参照。",
        "status": "confirmed_partial",
        "items": {
          "緑": {
            "sourceName": "WIPO Lex登載の基本法第10条本文＋現行SVGの図柄比較",
            "url": "https://www.wipo.int/wipolex/en/text/185958",
            "note": "基本法第10条本文＋SVG比較（象徴の法定根拠は未確認）。",
            "status": "confirmed_partial"
          },
          "白いハス": {
            "sourceName": "マカオ特別行政区政府公式サイト「国旗・地域旗及び紋章」(第6/1999号法律付属書二の区旗仕様案内)",
            "url": "https://www.gov.mo/zh-hant/apm-info-page/funcionamento-e-procedimento-administrativos/bandeiras-e-emblemas-nacionais-e-regionais/",
            "note": "公式資料の検索結果確認（直接本文未確認）。付属書二自体の原文テキストは未取得。",
            "status": "confirmed_partial"
          },
          "黄色い五つの星": {
            "sourceName": "WIPO Lex登載の基本法第10条本文＋現行SVGの図柄比較",
            "url": "https://www.wipo.int/wipolex/en/text/185958",
            "note": "基本法第10条本文＋SVG比較（象徴の法定根拠は未確認）。",
            "status": "confirmed_partial"
          }
        }
      },
      "trivia": {
        "sourceName": "マカオ統計普査局・学術論文要旨",
        "url": "https://www.dsec.gov.mo/CMSPages/c_mn_indicator.aspx ; https://www.tandfonline.com/doi/abs/10.1080/14708477.2024.2376608",
        "note": "埋立地のコタイは本文確認。二言語の街路表示は学術論文の要旨確認（全文未確認）。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "マカオ政府観光局公式サイト",
        "url": "https://www.macaotourism.gov.mo/en/dining/taste-of-macao/macanese-and-portuguese-dishes ; https://www.macaotourism.gov.mo/en/events/whatson/13003/",
        "note": "ミンチー・エッグタルトともに検索結果確認（個別本文未確認）。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター個別資産(ID 1110)",
        "url": "https://whc.unesco.org/en/list/1110/",
        "note": "UNESCO個別資産の検索取得情報を2026-12-16に再照合。直接本文取得は不可。 2026-12-23、UNESCO個別資産1110の説明本文を直接取得し、歴史地区の中国・ポルトガル建築、宗教施設、東西交流を照合。登録年・分類・登録国は既存一覧照合記録を継承。地域全域の網羅調査・全構成資産の境界照合・全資料の全文精読は未実施のため、確認水準は従来どおり。",
        "status": "confirmed_partial",
        "sites": [
          { "name": "マカオ歴史地区", "year": 2005, "type": "文化", "unescoId": 1110, "stateParty": "中国", "status": "confirmed_partial" }
        ]
      },
      "politicalStatusNote": {
        "sourceName": "マカオ政府基本法・WIPO Lex所収基本法",
        "url": "https://www.gov.mo/en/content/laws/constitutional-documents/ ; https://www.wipo.int/wipolex/en/legislation/details/13124",
        "note": "検索取得情報で照合（個別本文の全件確認は未実施）。introductionと同一出典。 2026-12-23：WIPO Lex基本法第12〜17条の直接本文確認で特別行政区、自治、外交・防衛、行政・立法の規定を照合。通貨については第5弾の既存確認を保持。全条文と最新改正の網羅確認は未実施。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "マカオ特別行政区政府(基本法)",
        "url": "https://www.gov.mo/en/content/laws/constitutional-documents/",
        "note": "16世紀以降のポルトガル統治・1999年12月20日の返還ともに検索取得情報で照合（個別本文の全件確認は未実施）。historyTimelineの出来事も同一出典に基づく。",
        "status": "confirmed_partial"
      },
      "administrativeCenterNote": {
        "sourceName": "候補データ(v4)の自由記述。行政中心地名(マカオ)を直接主題とした個別のv4出典は無い。",
        "note": "原典未確認のため格上げしない。本ラウンドでは独自の一次資料URLは特定していない(総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      }
    }
  },
  fo: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "フェロー諸島自治政府(自治制度)",
        "url": "https://www.government.fo/en/foreign-relations/constitutional-status/",
        "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "人口・独自紙幣の法定地位は本文確認。言語・通貨コードは検索取得情報の照合にとどまる。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "フェロー統計局(Hagstova Føroya)。2026年10月1日、住民登録に基づく人口。",
            "url": "https://hagstova.fo/en/news/population-above-55600-1-october-16-year-year",
            "note": "本文確認",
            "status": "confirmed",
            "rawValue": 55616,
            "statYear": 2026
          },
          "area": {
            "sourceName": "フェロー諸島自治政府「Facts and Figures」",
            "url": "https://www.faroeislands.fo/the-big-picture/facts-and-figures",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial",
            "rawValueKm2": 1399
          },
          "officialLanguages": {
            "sourceName": "フェロー諸島自治政府(自治法)",
            "url": "https://www.government.fo/en/foreign-relations/the-home-rule-act",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "デンマーク国立銀行「Faroese banknote series」＋EU TED/OpenPeppol 2026-Q4版（DKKコードの代替照合）",
            "url": "https://www.nationalbanken.dk/en/what-we-do/notes-and-coins/faroese-banknote-series ; https://docs.peppol.eu/poacc/billing/3.0/2026-Q4/rules/ubl-tc434/BR-CL-04/",
            "note": "独自図柄の紙幣・硬貨の法定地位は本文確認。通貨コードの代替照合は本文確認（SIX原表未確認）。",
            "status": "confirmed"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "フェロー諸島自治政府「National Symbols: Flag」公式紹介",
        "url": "https://www.faroeislands.fo/the-big-picture/national-symbols/flag/",
        "note": "地域政府公式紹介・本文確認",
        "status": "confirmed"
      },
      "trivia": {
        "sourceName": "フェロー諸島自治政府・Visit Faroe Islands公式サイト",
        "url": "https://www.government.fo/en/news/news/the-sandoy-tunnel-is-now-open ; https://visitfaroeislands.com/en/whatson/places/place/duvugardar0?lang=en",
        "note": "海底トンネル・草屋根ともに検索結果確認（直接本文未確認）。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "Visit Faroe Islands公式サイト",
        "url": "https://visitfaroeislands.com/en/about-vfi/people-society/faroese-food ; https://visitfaroeislands.com/en/about-vfi/people-society/faroese-food/sheep-farming-in-the-faroe-islands",
        "note": "スケルピキョット・発酵乾燥魚ともに検索結果確認（個別本文未確認）。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター一覧・登録国(デンマーク)別ページ",
        "url": "https://whc.unesco.org/en/list ; https://whc.unesco.org/en/statesparties/dk",
        "note": "検索結果確認、登録資産全件の所在地精査は未完了。確定0件とは断定せず「掲載情報なし（確認中）」として表示している。",
        "status": "confirmed_partial"
      },
      "politicalStatusNote": {
        "sourceName": "フェロー諸島自治政府",
        "url": "https://www.government.fo/en/foreign-relations/constitutional-status/ ; https://www.government.fo/en/foreign-relations/about-the-faroe-islands/",
        "note": "検索取得情報で照合（個別本文の全件確認は未実施）。introductionと同一出典。 2026-12-23：自治制度ページ直接本文とEU域外の政府説明の検索取得本文を照合。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "フェロー諸島自治政府(自治制度・自治法)",
        "url": "https://www.government.fo/en/foreign-relations/constitutional-status/ ; https://www.government.fo/en/foreign-relations/the-home-rule-act",
        "note": "北欧系の人々の定住・1948年自治法の確立ともに検索取得情報で照合（個別本文の全件確認は未実施）。historyTimelineの出来事も同一出典に基づく。",
        "status": "confirmed_partial"
      },
      "administrativeCenterNote": {
        "sourceName": "候補データ(v4)の自由記述。行政中心地名(トースハウン)を直接主題とした個別のv4出典は無い。",
        "note": "原典未確認のため格上げしない。本ラウンドでは独自の一次資料URLは特定していない(総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      }
    }
  },
  hawaii: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "米国国勢調査局QuickFacts: Hawaii",
        "url": "https://www.census.gov/quickfacts/HI",
        "note": "検索取得本文表を確認（人口1,432,820人・6,422.48平方マイル）",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "人口・面積は国勢調査局の本文表で確認。州旗8島の由来・州憲法の言語条項は検索取得情報の照合にとどまる。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "米国国勢調査局QuickFacts(2025年7月1日推計)",
            "url": "https://www.census.gov/quickfacts/HI",
            "note": "検索取得本文表を確認",
            "status": "confirmed",
            "rawValue": 1432820,
            "statYear": 2025
          },
          "area": {
            "sourceName": "米国国勢調査局QuickFactsの2020年陸地面積6,422.48平方マイル×2.589988110336を小数第2位に丸めた値。海域は含めない。",
            "url": "https://www.census.gov/quickfacts/HI",
            "note": "検索取得本文表を確認",
            "status": "confirmed",
            "rawValueKm2": 16634.15
          },
          "officialLanguages": {
            "sourceName": "ハワイ州憲法第15条第4節",
            "url": "https://data.capitol.hawaii.gov/hrscurrent/Vol01_Ch0001-0042F/05-CONST/CONST_0015-0004.htm",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "米国法典31 USC §5103／SIX List One（第2段階取得版）",
            "url": "https://docs.peppol.eu/poacc/billing/3.0/2026-Q4/rules/ubl-tc434/BR-CL-04/ ; https://uscode.house.gov/us/usc/t31/s5103/ ; https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml",
            "note": "本文確認：コードの掲載を確認。法定通貨・地域適用の根拠は別資料。SIX原表未確認。 2026-12-23：米国法典§5103本文で米国の硬貨・紙幣の法定通貨性を確認。ハワイは米国の州のためUSDを維持。独自のSIX地域行がないことはコード不正ではない。USDコード存在は第2段階SIX原表を継承。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "ハワイ州副知事室公式解説・州法(HRS §5-19)",
        "url": "https://ltgov.hawaii.gov/virtual-tour-history-of-the-hawai%CA%BBi-flag/ ; https://data.capitol.hawaii.gov/hrscurrent/Vol01_Ch0001-0042F/HRS0005/HRS_0005-0019.htm",
        "note": "州副知事室の公式解説・検索結果確認／歴史の詳細は追加確認。州法の法定図柄は検索取得情報の照合にとどまる。",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "Go Hawaii公式サイト・米国地質調査所(USGS)",
        "url": "https://www.gohawaii.com/ja/experiences/food-dining ; https://www.usgs.gov/geology-and-ecology-of-national-parks/geology-hawaii-volcanoes-national-park",
        "note": "フラ・ホットスポットともに公式資料の検索結果確認（直接本文未確認）。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "Go Hawaii公式サイト「Hawaiian Language Guide」",
        "url": "https://www.gohawaii.com/hawaiian-culture/hawaiian-language-guide",
        "note": "ポイ・ポケともに本文確認（2026-12-16）",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター個別資産(ID 409/1326)。パパハナウモクアケアは登録範囲と州域外のミッドウェー環礁の扱いが異なるため同一視しない。",
        "url": "https://whc.unesco.org/en/list/409/ ; https://whc.unesco.org/en/list/1326/ ; https://www.papahanaumokuakea.gov/education/teachers_midway.html",
        "note": "UNESCO個別資産の検索取得情報を2026-12-16に再照合。パパハナウモクアケアの州域外範囲の記述は検索結果確認（直接本文未確認）。直接本文取得は不可。 2026-12-23、UNESCO個別資産409/1326の説明本文を直接取得し、ハワイ島の活火山、北西ハワイ諸島・周辺海域の自然と先住ハワイアン文化を照合。 米国管理機関の2021年許可活動報告（https://www.papahanaumokuakea.gov/permit/par/21_par_web.pdf）では2006年境界の2010年登録と2016年の保護区拡張を区別。管理計画（https://www.papahanaumokuakea.gov/management/pdfs/midwayvspfinal.pdf）でミッドウェー環礁は州域外と確認。世界遺産登録範囲・拡張後の保護区・州域は同一ではない。登録年・分類・登録国は既存一覧照合記録を継承。地域全域の網羅調査・全構成資産の境界照合・全資料の全文精読は未実施のため、確認水準は従来どおり。",
        "status": "confirmed_partial",
        "sites": [
          { "name": "ハワイ火山国立公園", "year": 1987, "type": "自然", "unescoId": 409, "stateParty": "アメリカ合衆国", "status": "confirmed_partial" },
          { "name": "パパハナウモクアケア", "year": 2010, "type": "複合", "unescoId": 1326, "stateParty": "アメリカ合衆国", "status": "confirmed_partial", "scopeNote": "保護区・世界遺産・州域は同一視しない(候補データのscopeNoteを引き継ぎ)" }
        ]
      },
      "politicalStatusNote": {
        "sourceName": "ハワイ州政府・米国国立公文書館",
        "note": "原典未確認のため格上げしない。広く知られた統治形態として扱うが、本ラウンドでは独自の一次資料URLは特定していない(総合品質点検へ引き継ぎ)。 2026-12-23：州政府・米国国立公文書館の検索取得本文で1959年の50番目の州への加入を照合。州制度全体の法令精査は未実施。",
        "status": "confirmed_partial",
        "url": "https://budget.hawaii.gov/budget/state-of-hawaii-background-information/ ; https://www.archives.gov/legislative/features/hawaii"
      },
      "historyNote": {
        "sourceName": "候補データ(v4)の自由記述。王政転覆(1893年)・併合(1898年)・州昇格(1959年)の歴史叙述を直接主題としたv4出典(URL付き)は無い。",
        "note": "原典未確認のため格上げしない。historyTimelineの出来事についても同様(本ラウンドでは独自の一次資料URLは特定していない、総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      },
      "administrativeCenterNote": {
        "sourceName": "候補データ(v4)の自由記述。州都名(ホノルル)を直接主題とした個別のv4出典は無い。",
        "note": "原典未確認のため格上げしない。本ラウンドでは独自の一次資料URLは特定していない(総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      }
    }
  },
  guam: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "国連総会第4委員会(非自治地域リスト)",
        "url": "https://transcripts.un.org/en/ga/c4/81/2",
        "note": "検索結果確認（直接本文未確認）",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "人口・面積・言語いずれも検索取得情報の照合にとどまる。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "米国国勢調査局(2020年国勢調査、4月1日)",
            "url": "https://www.census.gov/newsroom/press-releases/2021/2020-census-guam.html",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial",
            "rawValue": 153836,
            "statYear": 2020
          },
          "area": {
            "sourceName": "グアム政府(BSP沿岸管理プログラム)。約212平方マイルから換算（概数、調査により異なる）。",
            "url": "https://bsp.guam.gov/gcmp-coastal-hazards/",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial",
            "rawValueKm2": 549.08
          },
          "officialLanguages": {
            "sourceName": "グアム法典1 GCA §706(法典転載、公式原典ではない)",
            "url": "https://law.justia.com/codes/guam/title-1/chapter-7/",
            "note": "本文確認（法典転載、公式原典ではない）",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "EU TED公式コード一覧 / OpenPeppol 2026-Q4版（USDコードの代替照合）",
            "url": "https://docs.peppol.eu/poacc/billing/3.0/2026-Q4/rules/ubl-tc434/BR-CL-04/",
            "note": "本文確認：コードの掲載を確認。法定通貨・地域適用の根拠は別資料。SIX原表未確認。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "グアム・チャモロ委員会公式解説(GitHub現行SVGのG/U/A/Mのaria-labelとパスを確認)",
        "url": "https://kumisionchamoru.guam.gov/prudukto-siha-products/i-banderan-guahan-guam-flag-and-seal/",
        "note": "GitHub現行SVGのG/U/A/Mのaria-labelとパスを確認。色ごとの法定の象徴は未確認。",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "Visit Guam公式サイト・グアム博物館財団",
        "url": "https://www.visitguam.com/instaguam/about-instaguam/ ; https://www.guammuseumfoundation.org/two-chamoru-peskadot-tending-to-their-galaide-in-malesso-in-prewar-guam/",
        "note": "ラッテ・ストーン・伝統の航海術ともに検索結果確認（直接本文未確認）。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "Visit Guam公式サイト",
        "url": "https://www.visitguam.com/blog/post/how-to-travel-to-guam-all-you-need-to-know/ ; https://www.visitguam.com/things-to-do/virtual/taste-smell/",
        "note": "ケラグエン・レッドライスともに検索結果確認（直接本文未確認）。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター一覧・登録国(米国)別ページ",
        "url": "https://whc.unesco.org/en/list ; https://whc.unesco.org/en/statesparties/us",
        "note": "検索結果確認、登録資産全件の所在地精査は未完了。確定0件とは断定せず「掲載情報なし（確認中）」として表示している。",
        "status": "confirmed_partial"
      },
      "politicalStatusNote": {
        "sourceName": "米国法典48 USC §1421a・国連非植民地化ガイド",
        "url": "https://transcripts.un.org/en/ga/c4/81/2 ; https://uscode.house.gov/us/usc/119-136/t48/s1421a/ ; https://www.un.org/sites/un2.un.org/files/quick_guide_un_and_decolonization.pdf#page=10",
        "note": "検索結果確認（直接本文未確認）。introductionと同一出典。 2026-12-23：米国法典第48編1421aの検索取得条文で未編入領域と自治政府の枠組みを照合。国連ガイド地域一覧で非自治地域を照合。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "候補データ(v4)の自由記述。スペイン統治(〜1898年)・日本占領(第二次世界大戦中)・1950年Organic Actの歴史叙述を直接主題としたv4出典(URL付き)は、Organic Actの枠組み部分を除き無い。",
        "note": "米国統治下となった経緯・日本占領の記述自体は原典未確認のため格上げしない。historyTimelineの出来事についても同様(本ラウンドでは独自の一次資料URLは特定していない、総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      },
      "administrativeCenterNote": {
        "sourceName": "候補データ(v4)の自由記述。行政中心地名(ハガニア)を直接主題とした個別のv4出典は無い。",
        "note": "原典未確認のため格上げしない。本ラウンドでは独自の一次資料URLは特定していない(総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      }
    }
  },
  curacao: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "オランダ政府(王国の構成)",
        "url": "https://www.government.nl/themes/justice-security-and-defence/security-strategy-for-the-kingdom-of-the-netherlands/question-and-answer/what-are-the-different-parts-of-the-kingdom-of-the-netherlands",
        "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "人口・面積・言語は検索取得情報の照合にとどまる。通貨(XCG新設)は中央銀行・ISO4217管理機関双方で確認。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "キュラソー統計局(CBS)。2026年1月1日、住民登録に基づく統計局の値。",
            "url": "https://www.cbs.cw/general-facts-of-curacao",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial",
            "rawValue": 158006,
            "statYear": 2026
          },
          "area": {
            "sourceName": "キュラソー統計局(CBS)掲載面積",
            "url": "https://www.cbs.cw/general-facts-of-curacao",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial",
            "rawValueKm2": 444
          },
          "officialLanguages": {
            "sourceName": "キュラソー統計局(CBS)",
            "url": "https://www.cbs.cw/general-facts-of-curacao",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "キュラソー・シントマールテン中央銀行2025-03-31公表資料／ISO 4217改正176／SIX List One（第2段階取得版）",
            "url": "https://www.centralbank.cw/functions/banknotes-coins/caribbean-guilder/frequently-asked-questions ; https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/amendments/dl-currency-iso-amendment-176.pdf ; https://cdn.centralbank.cw/media/press_releases_2025/20250330_pb2025_008_caribbean_guilder_legal_tender_en.pdf#page=1 ; https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml",
            "note": "中央銀行の説明は検索取得情報の照合にとどまる。ISO 4217管理機関のXCG新設告知は検索結果確認（PDF本文・画像未確認）。 2026-12-23：中央銀行のPB2025-008本文を直接確認。2025-03-31法定通貨導入、旧ギルダーは2025-07-01法定通貨でなくなる、決済コードANGからXCGへの変更を確認。第2段階SIX原表のXCG照合を継承。SIX改正176のPDF全文は未確認。既存表示を維持。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "旧CIA World Factbook転載サイト(thefactbook.org)",
        "url": "https://www.thefactbook.org/curacao/2024",
        "note": "旧CIA World Factbook転載・検索結果（一般的解釈、法定の意味未確認）。",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "Curacao.com公式サイト",
        "url": "https://www.curacao.com/en/article/bridges",
        "note": "浮橋は検索結果確認（直接本文未確認）。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "Curacao.com公式サイト「Guide to Curacao Local Food and Drinks」",
        "url": "https://www.curacao.com/en/article/guide-to-curacao-local-food-and-drinks",
        "note": "ストバ・ディ・カブリト／フンチ／青いリキュールの名前ともに本文確認（2026-12-16）",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター個別資産(ID 819)",
        "url": "https://whc.unesco.org/en/list/819/",
        "note": "UNESCO個別資産の検索取得情報を2026-12-16に再照合。直接本文取得は不可。 2026-12-23、UNESCO個別資産819の説明本文を直接取得し、キュラソーの港湾都市の歴史地区と交易による建築文化の交流を照合。登録年・分類・登録国は既存一覧照合記録を継承。地域全域の網羅調査・全構成資産の境界照合・全資料の全文精読は未実施のため、確認水準は従来どおり。",
        "status": "confirmed_partial",
        "sites": [
          { "name": "ウィレムスタット歴史地区、中心市街と港", "year": 1997, "type": "文化", "unescoId": 819, "stateParty": "オランダ王国", "status": "confirmed_partial" }
        ]
      },
      "politicalStatusNote": {
        "sourceName": "オランダ政府",
        "url": "https://www.government.nl/themes/justice-security-and-defence/security-strategy-for-the-kingdom-of-the-netherlands/question-and-answer/what-are-the-different-parts-of-the-kingdom-of-the-netherlands",
        "note": "検索取得情報で照合（個別本文の全件確認は未実施）。introductionと同一出典。 2026-12-23：王国の構成国について政府ページ直接本文照合。通貨等、同ページの別項目は今回の根拠としない。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "候補データ(v4)の自由記述。オランダの植民地支配・奴隷制・オランダ領アンティル編入の歴史叙述を直接主題としたv4出典(URL付き)は、2010年10月10日の解体(王国の構成への再編)部分を除き無い。",
        "note": "植民地期の歴史叙述自体は原典未確認のため格上げしない。historyTimelineの出来事についても同様(本ラウンドでは独自の一次資料URLは特定していない、総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      },
      "administrativeCenterNote": {
        "sourceName": "候補データ(v4)の自由記述。首都名(ウィレムスタット)を直接主題とした個別のv4出典は無い。",
        "note": "原典未確認のため格上げしない。本ラウンドでは独自の一次資料URLは特定していない(総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      }
    }
  },
  nc: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "フランス領ニューカレドニア高等弁務官府・ヌメア協定",
        "url": "https://www.nouvelle-caledonie.gouv.fr/Actualites/Accord-Elysee-Oudinot",
        "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "人口は本文確認。面積は原典未確認の概数。言語・通貨は検索取得情報の照合にとどまる。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "ISEE(ニューカレドニア統計経済研究所)、2025年国勢調査",
            "url": "https://isee.nc/recensement-2025-la-nouvelle-caledonie-compte-officiellement-264-596-habitants",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial",
            "rawValue": 264596,
            "statYear": 2025
          },
          "area": {
            "sourceName": "概数、陸地面積（原典未確認）。候補データの自由記述をそのまま引き継ぎ、原典の特定には至っていない。",
            "note": "原典未確認",
            "status": "confirmed_partial",
            "rawValueKm2": 18575
          },
          "officialLanguages": {
            "sourceName": "オーストラリア外務貿易省(DFAT)「New Caledonia country brief」",
            "url": "https://www.dfat.gov.au/geo/new-caledonia/new-caledonia-country-brief",
            "note": "検索結果確認（直接本文未確認）",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "EU TED公式コード一覧 / OpenPeppol 2026-Q4版（XPFコードの代替照合）",
            "url": "https://docs.peppol.eu/poacc/billing/3.0/2026-Q4/rules/ubl-tc434/BR-CL-04/",
            "note": "本文確認：コードの掲載を確認。法定通貨・地域適用の根拠は別資料。SIX原表未確認。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "flag-icons由来の現行SVG実測色(緑/赤/青/黄/黒)。象徴の意味は資料により異なるため断定しない。カナク人民旗とフランス国旗(公式)の違いは国連第4委員会記録・仏政府資料で確認。",
        "url": "https://transcripts.un.org/en/ga/c4/81/2 ; https://www.dfat.gov.au/geo/new-caledonia/new-caledonia-country-brief",
        "note": "色の意味は資料によって説明が異なるため断定しない。カナク人民旗／フランス国旗の区別は検索結果確認（直接本文未確認）。",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "New Caledonia Tourism公式サイト",
        "url": "https://www.newcaledonia.travel/inspiration/preserved-nature/ ; https://www.newcaledonia.travel/destination/noumea/tjibaou-cultural-centre/",
        "note": "固有の植物・伝統家屋ともに公式資料の検索結果確認（直接本文未確認）。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "New Caledonia Tourism公式サイト",
        "url": "https://www.newcaledonia.travel/activities/local-gastronomy/where-to-eat-bougna/ ; https://www.newcaledonia.travel/activities/local-gastronomy/local-produce/",
        "note": "ブーニャ・鹿肉料理ともに検索結果確認（個別本文未確認）。",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター個別資産(ID 1115)",
        "url": "https://whc.unesco.org/en/list/1115/",
        "note": "UNESCO個別資産の検索取得情報を2026-12-16に再照合。直接本文取得は不可。 2026-12-23、UNESCO個別資産1115の説明本文を直接取得し、ニューカレドニアの六つの海域とサンゴ礁・関連生態系を照合。登録年・分類・登録国は既存一覧照合記録を継承。地域全域の網羅調査・全構成資産の境界照合・全資料の全文精読は未実施のため、確認水準は従来どおり。",
        "status": "confirmed_partial",
        "sites": [
          { "name": "ニューカレドニアのラグーン：サンゴ礁の多様性と関連生態系", "year": 2008, "type": "自然", "unescoId": 1115, "stateParty": "フランス", "status": "confirmed_partial" }
        ]
      },
      "politicalStatusNote": {
        "sourceName": "フランス上院・2026年憲法改正案審議状況(2026-02-24上院可決、2026-04-02国民議会否決)。制度の成立・施行とは区別する。",
        "url": "https://www.senat.fr/travaux-parlementaires/textes-legislatifs/la-loi-en-clair/projet-de-loi-constitutionnelle-relatif-a-la-nouvelle-caledonie.html ; https://www.legifrance.gouv.fr/eli/convention/2026/1/24/MOMX2602246X/jo/texte",
        "note": "本文確認（2026-12-16）。2026年12月16日の上院公開ページでは引き続き審議中。",
        "status": "confirmed"
      },
      "historyNote": {
        "sourceName": "オーストラリア外務貿易省(DFAT)「New Caledonia country brief」(現行制度とヌメア協定・組織法) ／ フランス政府補完合意官報",
        "url": "https://www.dfat.gov.au/geo/new-caledonia/new-caledonia-country-brief ; https://www.legifrance.gouv.fr/eli/convention/2026/1/24/MOMX2602246X/jo/texte",
        "note": "1998年ヌメア協定以降の制度・2025年ブージヴァル合意／2026年1月エリゼ＝ウディノ補完合意は検索結果確認（直接本文未確認、補完合意官報は検索結果確認）。1853年のフランス領有宣言自体は候補データ(v4)の自由記述で、直接主題としたv4出典(URL付き)は無く原典未確認のため格上げしない。憲法改正案の審議経過はpoliticalStatusNoteと同一出典(本文確認)。historyTimelineの出来事も同様の出典区分に基づく。",
        "status": "confirmed_partial"
      },
      "administrativeCenterNote": {
        "sourceName": "候補データ(v4)の自由記述。行政中心地名(ヌメア)を直接主題とした個別のv4出典は無い。",
        "note": "原典未確認のため格上げしない。本ラウンドでは独自の一次資料URLは特定していない(総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      }
    }
  },
  fk: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "国連総会第4委員会(非自治地域リスト)",
        "url": "https://transcripts.un.org/en/ga/c4/81/2",
        "note": "検索結果確認（直接本文未確認）",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "人口・言語いずれも検索取得情報の照合にとどまる。面積は原典の単位を再確認中。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "フォークランド諸島政府、2021年国勢調査の通常居住人口。軍関係者等の取扱いの異なる値と区別する。",
            "url": "https://www.gov.fk/policy/2021-census/",
            "note": "検索取得情報で照合（個別本文の全件確認は未実施）",
            "status": "confirmed_partial",
            "rawValue": 3662,
            "statYear": 2021
          },
          "area": {
            "sourceName": "約4,700平方マイル相当（概数、原典の単位を再確認中）。候補データの自由記述をそのまま引き継ぎ、原典の特定には至っていない。",
            "note": "原典の単位を再確認中",
            "status": "confirmed_partial",
            "rawValueKm2": 12173
          },
          "officialLanguages": {
            "sourceName": "フォークランド諸島政府公式サイト",
            "url": "https://www.gov.fk/about/",
            "note": "地域政府の説明・本文確認（日本語は説明訳）",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "EU TED公式コード一覧 / OpenPeppol 2026-Q4版（FKPコードの代替照合）",
            "url": "https://docs.peppol.eu/poacc/billing/3.0/2026-Q4/rules/ubl-tc434/BR-CL-04/",
            "note": "本文確認：コードの掲載を確認。法定通貨・地域適用の根拠は別資料。SIX原表未確認。",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "フォークランド諸島政府公式サイト",
        "url": "https://www.gov.fk/about/",
        "note": "地域政府の説明・本文確認（日本語は説明訳）",
        "status": "confirmed"
      },
      "trivia": {
        "sourceName": "フォークランド諸島政府観光局公式サイト",
        "url": "https://www.falklandislands.com/plan-your-trip/visitor-information/faqs ; https://www.falklandislands.com/things-to-do/eat-and-drink",
        "note": "ペンギンの繁殖地は公式資料の検索結果確認（直接本文未確認）。スモコは本文確認（2026-12-16）。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "フォークランド諸島政府観光局公式サイト「Eat and Drink」",
        "url": "https://www.falklandislands.com/things-to-do/eat-and-drink",
        "note": "ラム肉料理・魚介料理ともに本文確認（2026-12-16）",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター一覧・登録国(英国)別ページ",
        "url": "https://whc.unesco.org/en/list ; https://whc.unesco.org/en/statesparties/gb",
        "note": "検索結果確認、登録資産全件の所在地精査は未完了。確定0件とは断定せず「掲載情報なし（確認中）」として表示している。",
        "status": "confirmed_partial"
      },
      "sovereigntyClaimsNote": {
        "sourceName": "英国外務省(共同声明)・アルゼンチン外務省(2026年1月3日声明)・国連条約集",
        "url": "https://www.gov.uk/government/news/joint-statement-on-the-falkland-islands-from-the-foreign-secretary-and-attorney-general ; https://www.cancilleria.gob.ar/en/announcements/news/question-malvinas-islands-argentina-reaffirms-its-legitimate-sovereignty-rights-2 ; https://treaties.un.org/pages/ViewDetails.aspx?chapter=4&mtdsg_no=IV-9&src=TREATY",
        "note": "英国政府の立場・アルゼンチン政府の立場ともに本文確認。国連条約集の記録は検索結果確認（当事国の声明を含む）。",
        "status": "confirmed_partial"
      },
      "politicalStatusNote": {
        "sourceName": "英国外務省・アルゼンチン外務省・国連",
        "url": "https://www.gov.uk/government/news/joint-statement-on-the-falkland-islands-from-the-foreign-secretary-and-attorney-general ; https://transcripts.un.org/en/ga/c4/81/2 ; https://www.un.org/sites/un2.un.org/files/quick_guide_un_and_decolonization.pdf#page=10 ; https://cancilleria.gob.ar/en/announcements/news/question-malvinas-islands-argentina-reaffirms-its-legitimate-sovereignty-rights-2",
        "note": "英国の海外領土・自治政府・英国政府の主権主張は本文確認。国連非自治地域リストへの掲載は検索結果確認（直接本文未確認）。アルゼンチンの主張併記部分はsovereigntyClaimsNoteを参照。 2026-12-23：国連非植民地化ガイドの一覧と脚注の検索取得本文で非自治地域・二国間の主権問題を照合。アルゼンチン外務省2026-01-03声明も検索取得本文照合。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "候補データ(v4)の自由記述。1833年以降の英国統治・1982年紛争の歴史叙述を直接主題としたv4出典(URL付き)は、紛争後の主権問題未解決という結論部分を除き無い。",
        "note": "1833年以降の統治経緯自体は原典未確認のため格上げしない。主権問題が未解決である点は国連条約集の記録(検索結果確認)・英国政府/アルゼンチン政府双方の声明(本文確認)に基づく。historyTimelineの出来事についても同様(本ラウンドでは独自の一次資料URLは特定していない、総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      },
      "administrativeCenterNote": {
        "sourceName": "候補データ(v4)の自由記述。行政中心地名(スタンリー)を直接主題とした個別のv4出典は無い。",
        "note": "原典未確認のため格上げしない。本ラウンドでは独自の一次資料URLは特定していない(総合品質点検へ引き継ぎ)。",
        "status": "confirmed_partial"
      }
    }
  },
  tf: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "TAAF(フランス領南方・南極地域)公式サイト",
        "url": "https://taaf.fr/collectivites/presentation/",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "定住人口なしの事実・旗の図柄は本文確認。公用語の表示は原典未確認のため格上げしない。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "TAAF公式70周年記念資料(DOSSIER-DE-PRESSE-70-ANS-2025.pdf、p.9)",
            "url": "https://taaf.fr/content/uploads/2025/04/DOSSIER-DE-PRESSE-70-ANS-2025.pdf",
            "note": "原文画像確認(2026-12-17)。恒久的な定住人口がないことを確認。",
            "status": "confirmed"
          },
          "officialLanguages": {
            "sourceName": "候補データ(v4)の自由記述。フランス語が行政で使用されるとする個別のv4出典(URL付き)は無い。",
            "note": "原典未確認のため格上げしない(フランス海外領域の一般的な行政慣行としての記載)",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "フランス法制局(Légifrance)、1955年設置法ほか関連法令",
            "url": "https://www.legifrance.gouv.fr/codes/section_lc/JORFTEXT000000879815/LEGISCTA000006087726/",
            "note": "検索結果確認(2026-12-16)",
            "status": "confirmed_partial"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "TAAF公式70周年記念資料",
        "url": "https://taaf.fr/content/uploads/2025/04/DOSSIER-DE-PRESSE-70-ANS-2025.pdf",
        "note": "原文画像確認(2026-12-17)。星の個別の象徴は資料で確認できていない。",
        "status": "confirmed"
      },
      "trivia": {
        "sourceName": "TAAF公式サイト(研究基地・保護区)",
        "url": "https://taaf.fr/collectivites/presentation/ ; https://taaf.fr/missions-et-activites/protection-de-lenvironnement/conservation-des-territoires/rnn-australe/",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター個別資産(ID 1603)",
        "url": "https://whc.unesco.org/en/list/1603/",
        "note": "本文確認(2026-12-16)。領域全体の追加資産の有無は再精査事項として残る。",
        "status": "confirmed"
      },
      "politicalStatusNote": {
        "sourceName": "南極条約事務局(ATS)第1・4条の説明・TAAF行政機関・国連所収のモーリシャス政府報告・国連公開調査資料",
        "url": "https://www.ats.aq/e/peaceful.html ; https://taaf.fr/collectivites/presentation-des-territoires/les-iles-eparses/ ; https://digitallibrary.un.org/record/4053060/files/E_C.12_MUS_6-EN.pdf#page=4 ; https://www.un.org/oceancapacity/sites/default/files/ogs_mzb_advance-unedited_feb_2026.pdf#page=18",
        "note": "本文確認(2026-12-16) 2026-12-23：TAAF公式資料の散在諸島の所属、モーリシャス政府報告のトロメリン島の主権問題、国連公開調査資料のマダガスカルとの主権問題を検索取得本文で照合。各島の全主張・境界までは未確認のため部分確認。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "TAAF公式サイト(行政区分・行政本部・研究基地)",
        "url": "https://taaf.fr/collectivites/presentation/",
        "note": "本文確認(2026-12-16)。5地区・行政本部移転・散在諸島編入の経緯を含む。",
        "status": "confirmed"
      },
      "administrativeCenterNote": {
        "sourceName": "TAAF公式サイト(行政区分・行政本部)",
        "url": "https://taaf.fr/collectivites/presentation/",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      }
    },
    "omittedFields": {
      "foodCulture": "恒久的な住民の伝統料理は設定しない(候補データv4のnotApplicableOrPendingに準拠)",
      "populationStatYear": "恒久的な定住人口なし(0人)のため統計年は設定しない"
    }
  },
  gs: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "サウスジョージア・サウスサンドウィッチ諸島政府公式サイト",
        "url": "https://gov.gs/about-sgssi/",
        "note": "本文確認",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "面積・通貨は本文確認。人口・公用語は検索結果確認または原典未確認にとどまる。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "地域政府公式サイト(FAQ)",
            "url": "https://gov.gs/frequently-asked-questions/",
            "note": "検索結果確認(本文未再確認)",
            "status": "confirmed_partial"
          },
          "area": {
            "sourceName": "地域政府公式サイト(陸上保護区説明)",
            "url": "https://gov.gs/terrestrial-protected-area/",
            "note": "本文確認(2026-12-16)",
            "status": "confirmed"
          },
          "officialLanguages": {
            "sourceName": "候補データ(v4)の自由記述。英語が行政で使用されるとする個別のv4出典(URL付き)は無い。",
            "note": "原典未確認のため格上げしない",
            "status": "confirmed_partial"
          },
          "currencies": {
            "sourceName": "地域政府官報(2024年第4号、2024年通貨条例第1・3・5条)",
            "url": "https://laws.gov.gs/wp-content/uploads/2024/10/SGSSI-Gazette-No-4-dated-31-October-2024.pdf",
            "note": "官報・法令原文画像確認(2026-12-16)",
            "status": "confirmed"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "旧CIA World Factbook転載サイト・地域政府2019年報告書表紙",
        "url": "https://www.thefactbook.org/south-georgia-and-the-south-sandwich-islands/flag ; https://www.gov.gs/wp-content/uploads/2022/10/Annual-Visitor-Report-2018-2019.pdf",
        "note": "旗の基本構成は検索結果確認(本文未再確認)。紋章・標語は報告書表紙の原文画像確認(2026-12-17)。",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "地域政府公式サイト(陸上保護区)",
        "url": "https://gov.gs/terrestrial-protected-area/",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "候補データ(v4)の記述。英国等の登録資産の所在地確認は未了。",
        "note": "原典未確認のため0件断定を避ける(unconfirmed_zero)",
        "status": "confirmed_partial"
      },
      "politicalStatusNote": {
        "sourceName": "地域政府公式サイト・アルゼンチン外務省・英国政府",
        "url": "https://gov.gs/about-sgssi/ ; https://www.cancilleria.gob.ar/dia-de-la-afirmacion-de-los-derechos-argentinos-sobre-las-islas-malvinas-georgias-del-sur-y-0 ; https://www.gov.uk/government/speeches/the-uk-is-committed-to-respecting-and-defending-the-right-of-the-people-of-its-overseas-territories-to-determine-their-own-future-uk-statement-at-the- ; https://cancilleria.gob.ar/en/announcements/news/question-malvinas-islands-argentina-reaffirms-its-legitimate-sovereignty-rights-2",
        "note": "地域政府側の統治事実は本文確認。アルゼンチン・英国双方の主権主張は検索結果確認(直接本文未取得)。 2026-12-23：地域政府とアルゼンチン外務省2026-01-03声明の検索取得本文で現統治と主権主張を照合。従来の英国側資料と併用。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "地域政府公式サイト",
        "url": "https://gov.gs/about-sgssi/",
        "note": "本文確認",
        "status": "confirmed"
      },
      "administrativeCenterNote": {
        "sourceName": "地域政府2019年報告書表紙",
        "url": "https://www.gov.gs/wp-content/uploads/2022/10/Annual-Visitor-Report-2018-2019.pdf",
        "note": "原文画像確認(2026-12-17)",
        "status": "confirmed"
      },
      "sovereigntyClaimsNote": {
        "sourceName": "アルゼンチン外務省・英国政府2026年国連声明",
        "url": "https://www.cancilleria.gob.ar/dia-de-la-afirmacion-de-los-derechos-argentinos-sobre-las-islas-malvinas-georgias-del-sur-y-0 ; https://cancilleria.gob.ar/en/malvinas-national-council-ratified-commitment-contribute-strengthening-state-policies ; https://www.gov.uk/government/speeches/the-uk-is-committed-to-respecting-and-defending-the-right-of-the-people-of-its-overseas-territories-to-determine-their-own-future-uk-statement-at-the-",
        "note": "両当事者とも当事者資料の検索結果確認(直接本文未取得)",
        "status": "confirmed_partial"
      }
    },
    "omittedFields": {
      "foodCulture": "独自の定住食文化は設定しない(候補データv4のnotApplicableOrPendingに準拠)",
      "populationStatYear": "恒久的な定住人口なし(0人)のため統計年は設定しない"
    }
  },
  nu: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "日本外務省(基本情報・歴史)",
        "url": "https://www.mofa.go.jp/mofaj/area/niue/data.html",
        "note": "本文確認",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed",
        "note": "人口・面積・公用語・通貨とも本文確認。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "ニウエ統計局(2025年人口動態資料、2022年国勢調査値を再掲)",
            "url": "https://niuestatistics.nu/social/vital-statistics/niue-vital-statistics-2025/",
            "note": "本文確認(2026-12-16)",
            "status": "confirmed"
          },
          "area": {
            "sourceName": "日本外務省掲載の面積",
            "url": "https://www.mofa.go.jp/mofaj/area/niue/data.html",
            "note": "本文確認",
            "status": "confirmed"
          },
          "officialLanguages": {
            "sourceName": "2012年ニウエ語法第5・6条",
            "url": "https://gov.nu/media/pages/information/1b266d005b-1764012776/act-321-vagahau-niue-act-2012.pdf",
            "note": "官報・法令原文画像確認(2026-12-16)",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "日本外務省(基本情報)",
            "url": "https://www.mofa.go.jp/mofaj/area/niue/data.html",
            "note": "本文確認",
            "status": "confirmed"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "ニウエ国旗法(WIPO Lex登載)",
        "url": "https://www.wipo.int/wipolex/en/text/427816",
        "note": "本文確認",
        "status": "confirmed"
      },
      "trivia": {
        "sourceName": "DarkSky公式サイト・ニウエ観光局",
        "url": "https://darksky.org/places/niue-dark-sky-community/ ; https://www.niueisland.com/discover-niue/blog/post/south-pacific-travel-guide",
        "note": "DarkSky認定は本文確認(2026-12-16)。海外のニウエ人の記述は検索結果確認(本文未再確認)。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "ニウエ観光局公式サイト",
        "url": "https://www.niueisland.com/see-and-do/eating-and-drinking",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター国別一覧(ニウエ)",
        "url": "https://whc.unesco.org/en/statesparties/nu/",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "politicalStatusNote": {
        "sourceName": "ニュージーランド外務貿易省・日本外務省",
        "url": "https://www.mfat.govt.nz/en/countries-and-regions/australia-and-pacific/niue ; https://www.mofa.go.jp/mofaj/area/world.html ; https://www.mofa.go.jp/mofaj/area/niue/data.html ; https://www.mfat.govt.nz/assets/Countries-and-Regions/Pacific/Niue/New-Zealand-Niue-Political-Declaration-Signed-November-2025.pdf#page=2",
        "note": "自由連合の説明は検索結果確認(本文未再確認)。日本の国家承認時期(2015年5月15日)は検索結果確認(本文未取得、2026-12-16)。 2026-12-23：日本外務省基礎データの検索取得本文で国家承認・外交関係開設日を確認。NZ・ニウエ2025年政治宣言の検索取得本文で自由連合を照合。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "日本外務省(基本情報・歴史)",
        "url": "https://www.mofa.go.jp/mofaj/area/niue/data.html",
        "note": "本文確認",
        "status": "confirmed"
      },
      "administrativeCenterNote": {
        "sourceName": "日本外務省(基本情報)",
        "url": "https://www.mofa.go.jp/mofaj/area/niue/data.html",
        "note": "本文確認",
        "status": "confirmed"
      }
    }
  },
  ck: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "日本外務省(基本情報・日本の国家承認)",
        "url": "https://www.mofa.go.jp/mofaj/area/cook/data.html",
        "note": "本文確認",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "面積・公用語・通貨は本文確認。人口の6月総人口分は検索結果確認(本文未取得)にとどまる。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "クック諸島統計局(2025年3月・6月四半期常住人口推計)",
            "url": "https://stats.gov.ck/vital-statistics-and-population-estimates-march-quarter-2025/ ; https://stats.gov.ck/vital-statistics-and-population-estimates-june-quarter-2025/",
            "note": "3月分は本文確認(2026-12-17)。6月分は検索結果確認(本文未取得、2026-12-16)。",
            "status": "confirmed_partial"
          },
          "area": {
            "sourceName": "日本外務省掲載の概数",
            "url": "https://www.mofa.go.jp/mofaj/area/cook/data.html",
            "note": "本文確認",
            "status": "confirmed"
          },
          "officialLanguages": {
            "sourceName": "2003年Te Reo Maori Act第4・5条(UNESCO文化遺産法データベース所収)",
            "url": "https://media.unesco.org/sites/default/files/webform/mhm001/ck_tereomaoriact03_enorof_0.pdf",
            "note": "原文画像確認(2026-12-17)",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "日本外務省(基本情報)。独自硬貨の記述は政府観光資料による。",
            "url": "https://www.mofa.go.jp/mofaj/area/cook/data.html",
            "note": "本文確認",
            "status": "confirmed"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "クック諸島憲法第76C条・第3附則",
        "url": "https://parliament.gov.ck/wp-content/uploads/2022/07/CONSTITUTION-OF-THE-COOK-ISLANDS-JUNE-2022.pdf",
        "note": "PDF原文画像確認(2026-12-16)",
        "status": "confirmed"
      },
      "trivia": {
        "sourceName": "日本外務省・クック諸島図書館博物館",
        "url": "https://www.mofa.go.jp/mofaj/area/cook/data.html ; https://cook-islands-library-museum.org/the-cook-islands-vibrant-music-and-dance-traditions/",
        "note": "黒真珠は本文確認。地中炉は検索結果確認(本文未再確認)。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "クック諸島観光局公式サイト",
        "url": "https://cookislands.travel/public-relations/what-eat-and-drink-cook-islands-food-trucks-feasts",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター国別一覧(クック諸島)",
        "url": "https://whc.unesco.org/en/statesparties/ck",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "politicalStatusNote": {
        "sourceName": "ニュージーランド外務貿易省・日本外務省",
        "url": "https://www.mfat.govt.nz/en/countries-and-regions/australia-and-pacific/cook-islands?l=en_NZ ; https://www.mofa.go.jp/mofaj/area/cook/data.html",
        "note": "自由連合の説明は検索結果確認(本文未再確認)。日本の国家承認(2011年3月25日)は本文確認。 2026-12-23：NZ外務貿易省のページ直接本文で自由連合と独自の国際法上の主体性を照合。国家承認日は既存の外務省本文確認を継承。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "日本外務省(基本情報・歴史)",
        "url": "https://www.mofa.go.jp/mofaj/area/cook/data.html",
        "note": "本文確認",
        "status": "confirmed"
      },
      "administrativeCenterNote": {
        "sourceName": "日本外務省(基本情報)",
        "url": "https://www.mofa.go.jp/mofaj/area/cook/data.html",
        "note": "本文確認",
        "status": "confirmed"
      }
    }
  },
  eh: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "国連統計局(西サハラ)",
        "url": "https://data.un.org/legacy/en/iso/eh.html",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed",
        "note": "人口・面積・通貨とも国連統計で本文確認。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "国連統計局(西サハラ)",
            "url": "https://data.un.org/legacy/en/iso/eh.html",
            "note": "本文確認(2026-12-16)",
            "status": "confirmed"
          },
          "area": {
            "sourceName": "国連統計局(西サハラ)",
            "url": "https://data.un.org/legacy/en/iso/eh.html",
            "note": "本文確認(2026-12-16)",
            "status": "confirmed"
          },
          "currencies": {
            "sourceName": "国連統計局(西サハラ、通貨欄)",
            "url": "https://data.un.org/legacy/en/iso/eh.html",
            "note": "本文確認(2026-12-16)",
            "status": "confirmed"
          }
        }
      },
      "flagMeaning": {
        "sourceName": "旗資料サイト(crwflags)",
        "url": "https://crwflags.com/FotW/Flags/eh.html",
        "note": "検索結果確認(本文未再確認)",
        "status": "confirmed_partial"
      },
      "trivia": {
        "sourceName": "ハーバード大学人権プログラム・国連非植民地化部",
        "url": "https://hrp.law.harvard.edu/fifty-years-in-exile-human-rights-and-the-forgotten-crisis-in-western-sahara/ ; https://dppa.un.org/en/decolonization",
        "note": "検索結果確認(本文未再確認)",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "SADR側外交機関公式サイト",
        "url": "https://www.sahrawi-emb-au.com/culture/",
        "note": "検索結果確認(本文未取得、2026-12-16)",
        "status": "confirmed_partial"
      },
      "heritageStatus": {
        "sourceName": "候補データ(v4)の記述。所在地・登録の全件確認は残る。",
        "note": "原典未確認のため0件断定を避ける(unconfirmed_zero)",
        "status": "confirmed_partial"
      },
      "politicalStatusNote": {
        "sourceName": "国連非植民地化部・国連平和維持活動局(MINURSO任期満了)",
        "url": "https://dppa.un.org/en/decolonization ; https://peacekeeping.un.org/en/news/western-sahara-un-stands-ready-to-keep-supporting-peace-efforts-as-minurso-0 ; https://www.un.org/sites/un2.un.org/files/quick_guide_un_and_decolonization.pdf#page=10 ; https://peacekeeping.un.org/en/news/western-sahara-un-stands-ready-to-keep-supporting-peace-efforts-as-minurso",
        "note": "従来は非自治地域分類とMINURSO任期満了を検索結果確認。2026-12-23、国連非植民地化ガイドの地域一覧と国連平和維持活動局の2026-11-01記事の検索取得本文で、任期満了は10月31日、11月1日は活動終了に向けた撤収開始段階と照合。記事の直接表示は取得不可。最終地位は未解決であり、国連は和平努力への支援継続を表明。確認水準維持。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "国連安保理記録・国連総会記録(2026年11月)",
        "url": "https://main.un.org/securitycouncil/en/content/repertoire/africa ; https://transcripts.un.org/en/ga/81/42 ; https://peacekeeping.un.org/en/news/western-sahara-un-stands-ready-to-keep-supporting-peace-efforts-as-minurso",
        "note": "MINURSO設置・活動終了の経緯は本文確認(2026-12-17)。2026年10月の任期延長不成立は検索結果確認(本文未取得、2026-12-16)。 2026-12-23：国連平和維持活動局11月1日付記事の検索取得本文で10月31日任期満了と11月1日の撤収開始段階を照合。直接表示不可。全撤収完了日を断定しない。",
        "status": "confirmed_partial"
      },
      "administrativeCenterNote": {
        "sourceName": "候補データ(v4)の自由記述。ラユーンを直接主題とした個別のv4出典は無い。",
        "note": "原典未確認のため格上げしない",
        "status": "confirmed_partial"
      },
      "sovereigntyClaimsNote": {
        "sourceName": "国連非植民地化部・国連総会記録",
        "url": "https://dppa.un.org/en/decolonization ; https://transcripts.un.org/en/ga/81/39",
        "note": "検索結果確認(本文未再確認)",
        "status": "confirmed_partial"
      }
    }
  },
  antarctica: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "英国南極調査所(BAS)ファクトシート",
        "url": "https://www.bas.ac.uk/about/education-and-schools/antarctic-factsheet/",
        "note": "検索結果確認(本文未再確認)",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "定住者なしの一般的事実は検索結果確認。面積はBAS資料の検索取得値(PDF認証画面のため直接確認不可)。詳細はsubfieldsを参照。",
        "subfields": {
          "population": {
            "sourceName": "英国南極調査所(BAS)ファクトシート",
            "url": "https://www.bas.ac.uk/about/education-and-schools/antarctic-factsheet/",
            "note": "検索結果確認(本文未再確認)",
            "status": "confirmed_partial"
          },
          "area": {
            "sourceName": "英国南極調査所(BAS)2026年2月資料",
            "url": "https://www.bas.ac.uk/wp-content/uploads/2026/05/Antarctic-factsheet_A4_Feb26-1.pdf",
            "note": "検索結果確認。PDF直接取得時は認証画面となったため原表画像は未確認(2026-12-16)。",
            "status": "confirmed_partial"
          }
        }
      },
      "trivia": {
        "sourceName": "英国南極調査所(BAS)",
        "url": "https://www.bas.ac.uk/about/where-we-work/antarctica/",
        "note": "検索結果確認(本文未再確認)",
        "status": "confirmed_partial"
      },
      "politicalStatusNote": {
        "sourceName": "南極条約事務局(ATS)第1・4条の説明",
        "url": "https://www.ats.aq/e/peaceful.html",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "historyNote": {
        "sourceName": "南極条約事務局(ATS)条約概要",
        "url": "https://www.ats.aq/e/antarctictreaty.html",
        "note": "検索結果確認(本文未取得、2026-12-16)",
        "status": "confirmed_partial"
      }
    },
    "omittedFields": {
      "flagMeaning": "国旗ではなく中立的なアイコン(雪の結晶)のため国旗の意味は設定しない",
      "foodCulture": "独自の定住食文化なし(候補データv4のnotApplicableOrPendingに準拠)",
      "heritageStatus": "南極本体と亜南極島嶼の遺産の混同を避けるため、本ラウンドでは掲載判断を保留し総合品質点検へ引き継ぐ。2026-12-23の点検方針：南極大陸本体を対象とし、亜南極島嶼の登録資産を転用しない。大陸全域の登録状況は確定していないため、0件という表示も行わない。 現行の欄非表示を維持し、確認保留として台帳に残す。",
      "populationStatYear": "恒久的な住民なしのため統計年は設定しない"
    }
  },
  cyn: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "国連平和維持活動(UNFICYP)による経緯説明",
        "url": "https://unficyp.unmissions.org/en/operations-1974",
        "note": "検索結果確認(本文未再確認)",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "人口・面積は集計範囲確認待ちのため非掲載。通貨の現地法英訳本文を確認したが最新改正履歴は未照合。詳細はsubfieldsを参照。",
        "subfields": {
          "currencies": {
            "sourceName": "北部の中央銀行法英訳（第49条）／SIX ISO 4217 List One（第2段階取得版）",
            "url": "https://www.kktcmerkezbankasi.org/sites/default/files/mevzuat/41-01-cbl_3.pdf#page=17 ; https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml",
            "note": "2026-12-22、現地統治主体の中央銀行法英訳第49条本文でトルコ・リラの通用・支払能力の規定を確認。TRYコードは第2段階SIX原表照合を継承。キプロス全域の法定通貨と断定しない。英訳の最新改正履歴までは未照合。",
            "status": "confirmed_partial"
          }
        }
      },
      "trivia": {
        "sourceName": "国連平和維持活動(UNFICYP)・欧州委員会",
        "url": "https://unficyp.unmissions.org/en/about-buffer-zone ; https://commission.europa.eu/news-and-media/news/first-turkish-cypriot-halloymi-halloumihellim-cheese-awarded-protected-designation-origin-2023-03-28_en",
        "note": "緩衝地帯は検索結果確認(本文未取得、2026-12-16)。ヘリムPDOは本文確認(2026-12-17)。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "北部観光資料(visitncy.com)",
        "url": "https://www.visitncy.com/discover/hellim/ ; https://www.visitncy.com/discover/pilavuna/",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター国別一覧(キプロス)",
        "url": "https://whc.unesco.org/en/statesparties/cy",
        "note": "本文確認(2026-12-16)。キプロス登録3件を確認したが、北部との境界照合は残るため0件断定を避ける(unconfirmed_zero)。 2026-12-23、UNESCOキプロス一覧の登録済み3件（パフォス79、トロードス地方の壁画教会群351、ヒロキティア848）と、壁画教会群の10構成資産を列挙した決定25 COM X.B（https://whc.unesco.org/en/decisions/2314/）を確認。パフォス・トロードス地方・南岸付近のラルナカ地区の遺産であり、北部の遺産と同一視しない。国連の停戦線・緩衝地帯資料（https://digitallibrary.un.org/record/4103354/files/A_80_607-EN.pdf）との全構成資産ポリゴン照合は未実施。確定0件の表示には変更しない。",
        "status": "confirmed_partial"
      },
      "politicalStatusNote": {
        "sourceName": "国連安保理決議541・550（国連文書及び決議要約）・OECD/EU資料のトルコ政府注記",
        "url": "https://digitallibrary.un.org/record/58970/usage ; https://digitallibrary.un.org/record/58970?ln=en&v=pdf ; https://digitallibrary.un.org/nanna/record/149004/files/A_47_100-EN.pdf?registerDownload=1&version=1&withMetadata=0&withWatermark=0#page=111 ; https://health.ec.europa.eu/document/download/1e23af78-d146-4c84-be77-690fc6044655_en?filename=2024_healthatglance_rep_en.pdf&prefLang=es#page=4",
        "note": "検索結果確認(本文未再確認) 2026-12-23：第2段階の決議541第7項確認を継承。国連総会資料A/47/100の決議550要約（検索取得本文）で非承認要請とキプロス共和国の主権尊重を照合。OECD・EU資料のトルコ政府注記でトルコの承認を照合。決議原文の再取得不可、承認国の全世界網羅は未実施。国連と領有権当事者を同一視しない。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "国連平和維持活動(UNFICYP)",
        "url": "https://unficyp.unmissions.org/en/operations-1974",
        "note": "検索結果確認(本文未再確認)",
        "status": "confirmed_partial"
      },
      "administrativeCenterNote": {
        "sourceName": "候補データ(v4)の自由記述。北ニコシアを直接主題とした個別のv4出典は無い。",
        "note": "原典未確認のため格上げしない",
        "status": "confirmed_partial"
      },
      "sovereigntyClaimsNote": {
        "sourceName": "国連安保理決議541・550（国連文書及び決議要約）・OECD/EU資料のトルコ政府注記",
        "url": "https://digitallibrary.un.org/record/58970/usage ; https://digitallibrary.un.org/record/58970?ln=en&v=pdf ; https://digitallibrary.un.org/nanna/record/149004/files/A_47_100-EN.pdf?registerDownload=1&version=1&withMetadata=0&withWatermark=0#page=111 ; https://health.ec.europa.eu/document/download/1e23af78-d146-4c84-be77-690fc6044655_en?filename=2024_healthatglance_rep_en.pdf&prefLang=es#page=4",
        "note": "検索結果確認(本文未再確認) 2026-12-23：第2段階の決議541第7項確認を継承。国連総会資料A/47/100の決議550要約（検索取得本文）で非承認要請とキプロス共和国の主権尊重を照合。OECD・EU資料のトルコ政府注記でトルコの承認を照合。決議原文の再取得不可、承認国の全世界網羅は未実施。国連と領有権当事者を同一視しない。",
        "status": "confirmed_partial"
      }
    },
    "omittedFields": {
      "flagMeaning": "図鑑では北キプロスで使用される旗を表示する。地図上の中立アイコンとは別。旗の図柄・象徴の公式根拠を十分に確認できていないため、解説の掲載は保留する。"
    }
  },
  sol: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "候補データ(v4)の自由記述。地理の概要を直接主題とした個別のv4出典は無い。",
        "note": "原典未確認のため格上げしない",
        "status": "confirmed_partial"
      },
      "basicInfo": {
        "sourceName": "下記subfieldsを参照",
        "status": "confirmed_partial",
        "note": "公用語のみ現地統治主体の憲法条文の検索結果確認。人口・面積・通貨は原表確認待ちのため非掲載。詳細はsubfieldsを参照。",
        "subfields": {
          "officialLanguages": {
            "sourceName": "現地統治主体の憲法第6条(英訳PDF検索結果)",
            "url": "https://www.icla.up.ac.za/images/constitutions/somaliland_constitution.pdf",
            "note": "検索結果確認(本文未取得、2026-12-16)",
            "status": "confirmed_partial"
          }
        }
      },
      "trivia": {
        "sourceName": "大英博物館・言語学術論文",
        "url": "https://africanrockart.britishmuseum.org/country/somalia-somaliland/laas-geel/ ; https://link.springer.com/article/10.1186/s42779-022-00138-3 ; https://bankofsomaliland.net/currency-services/",
        "note": "岩絵は検索結果確認(本文未取得、2026-12-16)。食文化の広がりは本文確認。 2026-12-22、現地中央銀行Currency ServicesのIssuance & Design本文でシリング紙幣の発行と略記SL.SHを確認。SL.SHはISOコードとして扱わない。第2段階SIX原表では独自コード未確認。法定通貨の適用範囲・根拠法の最新改正は未確認。",
        "status": "confirmed_partial"
      },
      "foodCulture": {
        "sourceName": "食文化学術論文",
        "url": "https://link.springer.com/article/10.1186/s42779-022-00138-3",
        "note": "本文確認",
        "status": "confirmed"
      },
      "heritageStatus": {
        "sourceName": "UNESCO世界遺産センター国別一覧(ソマリア)",
        "url": "https://whc.unesco.org/en/statesparties/so/",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "politicalStatusNote": {
        "sourceName": "イスラエル外務省・アフリカ連合声明",
        "url": "https://www.gov.il/en/pages/fm-sa-ar-on-official-visit-to-somaliland-6-jan-2026 ; https://au.int/sw/node/46283 ; https://www.gov.il/en/pages/israel-recognizes-the-republic-of-somaliland-as-an-independent-and-sovereign-state-26-dec-2025 ; https://au.int/en/pressreleases/20251226/auc-chairperson-rejects-any-recognition-somaliland ; https://digitallibrary.un.org/record/4100531/files/S_PV.10084-EN.pdf#page=2",
        "note": "イスラエルの承認は検索結果確認(本文未取得)。AUの声明は本文確認(2026-12-16)。 2026-12-23：イスラエル政府2025-12-26発表の検索取得本文で承認日を照合（直接表示は本文なし）。AU委員長同日声明は直接本文確認。国連安保理会議録S/PV.10084の検索取得本文でソマリア政府の立場を照合。承認国の網羅は未実施。",
        "status": "confirmed_partial"
      },
      "historyNote": {
        "sourceName": "国連・アフリカ連合の説明",
        "url": "https://dppa.dfs.un.org/en/mtg-sc-10084-asg-khiari-29-dec-2025 ; https://static.au.int/en/pressreleases/20251226/auc-chairperson-rejects-any-recognition-somaliland",
        "note": "検索結果確認(本文未再確認)",
        "status": "confirmed_partial"
      },
      "administrativeCenterNote": {
        "sourceName": "現地統治主体の外務当局公式サイト",
        "url": "https://mfagovsomaliland.org/about/country-profile",
        "note": "検索結果確認(本文未取得、2026-12-16)",
        "status": "confirmed_partial"
      },
      "sovereigntyClaimsNote": {
        "sourceName": "イスラエル外務省・アフリカ連合声明",
        "url": "https://www.gov.il/en/pages/fm-sa-ar-on-official-visit-to-somaliland-6-jan-2026 ; https://au.int/sw/node/46283 ; https://www.gov.il/en/pages/israel-recognizes-the-republic-of-somaliland-as-an-independent-and-sovereign-state-26-dec-2025 ; https://au.int/en/pressreleases/20251226/auc-chairperson-rejects-any-recognition-somaliland ; https://digitallibrary.un.org/record/4100531/files/S_PV.10084-EN.pdf#page=2",
        "note": "当事者・第三者の主張はいずれも検索結果確認 2026-12-23：イスラエル政府2025-12-26発表の検索取得本文で承認日を照合（直接表示は本文なし）。AU委員長同日声明は直接本文確認。国連安保理会議録S/PV.10084の検索取得本文でソマリア政府の立場を照合。承認国の網羅は未実施。",
        "status": "confirmed_partial"
      }
    },
    "omittedFields": {
      "flagMeaning": "図鑑ではソマリランドで使用される旗を表示する。地図上の中立アイコンとは別。旗の図柄・象徴の公式根拠を十分に確認できていないため、解説の掲載は保留する。"
    }
  },
  kas: {
    "confirmedDate": "2026-12-17",
    "candidateCheckedOn": "2026-12-16",
    "fields": {
      "catchphrase": {
        "sourceName": "編集部要約(国の紹介・基本情報の確認済み事実に基づく)",
        "note": "外部の単一の引用元は無く、本ファイルの他項目で確認済みの事実から要約した編集文言。",
        "status": "confirmed"
      },
      "introduction": {
        "sourceName": "NASA地球観測記事(2024年3月17日)",
        "url": "https://science.nasa.gov/earth/earth-observatory/siachen-glacier-152572/",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "trivia": {
        "sourceName": "NASA地球観測記事",
        "url": "https://science.nasa.gov/earth/earth-observatory/siachen-glacier-152572/",
        "note": "本文確認(2026-12-16)",
        "status": "confirmed"
      },
      "politicalStatusNote": {
        "sourceName": "インド政府・パキスタン上院資料（当事者資料）",
        "note": "原典未確認のため格上げしない 2026-12-23：インド政府資料の検索取得本文で氷河の実効支配に関するインド側の説明、パキスタン上院資料で同地域への自国側の立場を照合。独立した現地境界の最新確認は未実施。氷河本体の実効支配と法的主権を区別し、地域全体への拡張はしない。",
        "status": "confirmed_partial",
        "url": "https://nationalwarmemorial.gov.in/murals/totem_details/5 ; https://www.senate.gov.pk/uploads/documents/questions/1317876307_112.pdf#page=11"
      },
      "historyNote": {
        "sourceName": "候補データ(v4)の自由記述。カシミール問題の経緯を直接主題とした個別のv4出典は無い(BBC記事は未確認の参照候補として別管理)。",
        "note": "原典未確認のため格上げしない",
        "status": "confirmed_partial"
      }
    },
    "omittedFields": {
      "basicInfo": "人口・面積・言語・通貨のいずれも該当なし(氷河のため、候補データv4のnotApplicableOrPendingに準拠)",
      "flagMeaning": "国家の旗ではなく中立的なアイコンのため国旗の意味は設定しない",
      "foodCulture": "該当なし(氷河のため、候補データv4のnotApplicableOrPendingに準拠)",
      "heritageStatus": "氷河と近隣の世界遺産の混同を避けるため、本ラウンドでは掲載判断を保留し総合品質点検へ引き継ぐ。2026-12-23の点検方針：対象はシアチェン氷河であり、カシミール全域ではない。近隣の山岳・氷河・文化遺産を当該氷河の登録資産と同一視しない。登録状況を確定できないため0件とは表示しない。 現行の欄非表示を維持し、確認保留として台帳に残す。"
    }
  },
};

// Node(オフライン検証ツール等)からの読み込み専用。ブラウザ(index.html)
// には一切読み込まれない
if (typeof module !== "undefined" && module.exports) {
  module.exports = ENCYCLOPEDIA_PROFILE_SOURCES;
}
