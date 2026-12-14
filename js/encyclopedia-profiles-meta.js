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
};

// Node(オフライン検証ツール等)からの読み込み専用。ブラウザ(index.html)
// には一切読み込まれない
if (typeof module !== "undefined" && module.exports) {
  module.exports = ENCYCLOPEDIA_PROFILE_SOURCES;
}
