// ==========================================================
// 世界図鑑モード強化: 国・地域ごとの拡張掲載データ(掲載用データ専用)
//
// js/countries.js(COUNTRIES、198件)・js/map-regions.js(MAP_ONLY_REGIONS、
// 18件)の既存レコードは一切変更せず、既存の国・地域idをキーとする
// 「追加データ」をこのファイルだけで独立管理する。js/encyclopedia-data.js
// (読み仮名の分離管理)と同じ設計パターン。
//
// 対応するキー(id)がここに存在しない国・地域は、従来どおりの図鑑詳細
// 画面(国旗・国名・英語名・首都・地域・国の紹介・地図ボタン・前後移動)
// がそのまま表示される。このファイルの追加は表示の「上乗せ」のみを
// 行い、既存表示を壊さない。
//
// 出典・確認日・確認状況などの管理用情報は、このファイルには一切
// 含めない(js/encyclopedia-profiles-meta.jsで分離管理し、通常の画面
// 読み込みでは参照しない)。
//
// ---------------- データスキーマ(全項目任意) ----------------
// ENCYCLOPEDIA_PROFILES[id] = {
//   catchphrase: string,              // キャッチコピー(1行)
//   introduction: string,             // 国の紹介文の差し替え。無ければ
//                                      // COUNTRIES[id].descriptionを使う
//   basicInfo: {
//     population: {
//       display: string,              // 表示用の人口文言(例:"約40万人")
//       statYear: number,             // 統計年(任意。表示する場合に使用)
//     },
//     area: {
//       km2: number,                  // 面積(km²)。日本との比較値は
//                                      // ここから実行時に算出し、二重
//                                      // 管理はしない
//       display: string,              // 表示用の面積文言(例:"約10.3万km²")
//     },
//     officialLanguages: string[],    // 複数言語に対応するため配列
//     currencies: { name: string, code: string }[], // 複数通貨に対応
//   },
//   flagMeaning: {
//     // 色別の説明・文章形式の両方を1つの配列で表現する。
//     // colorが無い要素は「十字は〜」のような文章のみの項目として扱う
//     items: { color?: string, text: string }[],
//   },
//   trivia: string[],                 // 豆知識。可変長(0件なら非表示)
//   foodCulture: string,              // 食文化の説明文(無ければ非表示)
//   // 世界遺産の有無を3状態で明確に区別する:
//   //   "listed"            : heritageSitesを表示する(1〜3件)
//   //   "none_confirmed"    : 「登録されている世界遺産はありません」と表示
//   //   (未指定/フィールド自体が無い) : 未確認につき、セクション自体を
//   //                          非表示にする(存在しないと断定しない)
//   heritageStatus: "listed" | "none_confirmed",
//   heritageSites: {
//     name: string,
//     description: string,
//     illustrationId?: string | null, // 将来のサイト別イラスト識別子(予約)
//   }[], // 最大3件
//   illustrationId: string | null,    // 将来の国全体の代表イラスト識別子
//                                      // (予約。例: 国旗付近のヒーロー画像)
//   illustrations: {                  // 将来のセクション別イラスト識別子
//     food: string | null,            // (予約)。現時点ではいずれのフィールド
//   },                                 // も描画処理からは一切参照しない
// };
// ----------------------------------------------------------
// ==========================================================

const ENCYCLOPEDIA_PROFILES = {
  is: {
    catchphrase: "火山と氷河がつくる、大自然の島国",
    introduction:
      "北大西洋に浮かぶ火山島の国です。火山や氷河、間欠泉、温泉など、雄大な自然が広がっています。地熱や水力を利用した再生可能エネルギーの活用が進んでいます。",
    basicInfo: {
      population: { display: "約40万人", statYear: 2026 },
      area: { km2: 103000, display: "約10.3万km²" },
      officialLanguages: ["アイスランド語"],
      currencies: [{ name: "アイスランド・クローナ", code: "ISK" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "山の青" },
        { color: "白", text: "雪や氷" },
        { color: "赤", text: "火山の炎" },
        { text: "十字は北欧諸国とのつながりを表しています。" },
      ],
    },
    trivia: [
      "首都レイキャビクの名前には「煙の湾」という意味があります。",
      "930年に世界でも最古級の議会が設立されました。",
      "国内の住宅の約9割で地熱を利用した暖房が使われています。",
    ],
    foodCulture:
      "羊肉や魚介類を使った料理が親しまれています。羊肉と野菜を煮込んだラムスープや、ヨーグルトに似た伝統的な乳製品「スキール」が有名です。",
    heritageStatus: "listed",
    heritageSites: [
      {
        name: "シングヴェトリル国立公園",
        description: "古い議会が開かれた歴史的な場所で、大地の裂け目でも知られています。",
        illustrationId: null,
      },
      {
        name: "スルツェイ島",
        description: "海底火山の噴火によって誕生した島です。",
        illustrationId: null,
      },
      {
        name: "ヴァトナヨークトル国立公園",
        description: "巨大な氷河と火山がつくり出す独特の自然が広がっています。",
        illustrationId: null,
      },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  // ---------------- 第1弾: 10か国 ----------------
  ie: {
    catchphrase: "緑の大地に音楽と物語が息づく島国",
    introduction:
      "大西洋に面するアイルランド島の大部分を占める。緑豊かな牧草地や海岸の景観、伝統音楽や文学で知られる。",
    basicInfo: {
      population: { display: "約554万人", statYear: 2025 },
      area: { km2: 70300, display: "約7.03万km²" },
      officialLanguages: ["アイルランド語", "英語"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [{ text: "緑とオレンジは異なる歴史的共同体を、白はその間の平和を表すとされる。" }],
    },
    trivia: ["ハープは国の公式な象徴で、アイルランド発行のユーロ硬貨にも描かれています。"],
    foodCulture: "アイリッシュシチュー（肉と野菜の煮込み）、ソーダブレッドが親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ブルー・ナ・ボーニャ", description: "先史時代の巨石遺跡群です。", illustrationId: null },
      { name: "スケリッグ・マイケル", description: "海に浮かぶ岩の島に残る修道院跡です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  az: {
    catchphrase: "カスピ海に面する炎の国",
    introduction:
      "カスピ海の西岸に位置し、石油や天然ガスの資源を持つ。首都には歴史的な城壁都市と近代的な建築が共存する。",
    basicInfo: {
      population: { display: "約1,040万人", statYear: 2025 },
      area: { km2: 86600, display: "約8.66万km²" },
      officialLanguages: ["アゼルバイジャン語"],
      currencies: [{ name: "マナト", code: "AZN" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "テュルク系の伝統を象徴する" },
        { color: "赤", text: "近代化を象徴する" },
        { color: "緑", text: "イスラム文化を象徴する" },
        { text: "中央には白い三日月と八角の星が描かれている。" },
      ],
    },
    trivia: ["ゴブスタンには6,000点を超える岩の彫刻が残っています。"],
    foodCulture:
      "ドルマ（葉や野菜に具を詰めた料理）が親しまれています。その調理と食事の伝統は2017年にUNESCO無形文化遺産に登録されました。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "城壁都市バクー", description: "宮殿と乙女の塔を含む旧市街です。", illustrationId: null },
      { name: "ゴブスタンの岩絵文化的景観", description: "古代の岩の彫刻が残る文化的景観です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  af: {
    catchphrase: "山々に刻まれた文明の交差点",
    introduction:
      "海に面しない山岳国。古くから各地を結ぶ交易路が通り、多様な文化が交わってきました。",
    basicInfo: {
      population: { display: "約4,380万人", statYear: 2025 },
      area: { km2: 652225, display: "約65.2万km²" },
      officialLanguages: ["ダリー語、パシュトー語（旧共和国の公用語）"],
      currencies: [{ name: "アフガニ", code: "AFN" }],
    },
    flagMeaning: {
      items: [
        { text: "黒・赤・緑の三色に白い紋章が描かれている。" },
        {
          text:
            "本アプリでは2004〜2021年のイスラム共和国時代の国旗を使用している。2021年以降、実効支配当局は白地の旗を使用している。",
        },
      ],
    },
    trivia: ["ジャムには高さ65mの歴史的な塔が残っています。"],
    foodCulture: "カブリ・パラウ（肉、ニンジン、レーズンなどを使う米料理）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ジャムのミナレットと考古遺跡", description: "歴史あるイスラム建築のミナレットと、周辺の考古遺跡です。", illustrationId: null },
      { name: "バーミヤン渓谷の文化的景観と考古遺跡群", description: "仏教文化の遺跡が残る渓谷の文化的景観です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  us: {
    catchphrase: "大自然と多彩な文化が広がる大国",
    introduction:
      "50州からなる連邦国家。広大な国土に山脈、平原、砂漠などが広がり、多様な文化が映画や音楽などを通じて世界に影響を与えています。",
    basicInfo: {
      population: { display: "約3億4,235万人", statYear: 2026 },
      area: { km2: 9833517, display: "約983.4万km²" },
      officialLanguages: ["英語（2025年の大統領令による指定）"],
      currencies: [{ name: "米ドル", code: "USD" }],
    },
    flagMeaning: {
      items: [
        { text: "50の星は現在の50州を、13本のしまは独立時の13植民地を表している。" },
        { text: "米政府の一般向け説明では、次の意味があるとされる。" },
        { color: "赤", text: "勇気" },
        { color: "白", text: "純粋さと無垢" },
        { color: "青", text: "警戒心・忍耐・正義" },
      ],
    },
    trivia: ["独立記念日は7月4日。1776年に独立宣言が採択された日です。"],
    foodCulture: "ハンバーガー、地域ごとに特色のあるバーベキューが親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "グランド・キャニオン国立公園", description: "川が長い年月をかけて刻んだ、巨大な峡谷です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ae: {
    catchphrase: "砂漠と未来都市が出会う国",
    introduction:
      "アラビア半島に位置する7つの首長国の連邦。砂漠の景観と近代都市が共存し、石油産業や貿易が発展してきました。",
    basicInfo: {
      population: { display: "約1,006万人", statYear: 2023 },
      area: { km2: 83600, display: "約8.36万km²" },
      officialLanguages: ["アラビア語"],
      currencies: [{ name: "UAEディルハム", code: "AED" }],
    },
    flagMeaning: {
      items: [
        { text: "赤・緑・白・黒は、アラブ諸国に共通して見られる伝統的な色（汎アラブ色）である。" },
        { text: "UAE政府の説明によると、次の意味があるとされる。" },
        { color: "緑", text: "希望や繁栄" },
        { color: "白", text: "平和や誠実さ" },
        { color: "黒", text: "敵に打ち勝つことや精神の強さ" },
        { color: "赤", text: "勇気や強さ" },
      ],
    },
    trivia: ["ドバイは有名な都市ですが、連邦の首都はアブダビです。"],
    foodCulture: "マクブース（香辛料を使う米料理）、デーツ（ナツメヤシの実）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ファヤの古景観", description: "先史時代の人類の暮らしを伝える遺跡です。", illustrationId: null },
      { name: "ワディ・ウラヤ", description: "多様な生物が暮らす山岳地帯です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  dz: {
    catchphrase: "サハラの大地と地中海の歴史",
    introduction:
      "アフリカ北部にあり、地中海沿岸からサハラ砂漠まで広がる。古代ローマの遺跡や歴史ある街並みが残ります。",
    basicInfo: {
      population: { display: "約4,681万人", statYear: 2024 },
      area: { km2: 2380000, display: "約238万km²" },
      officialLanguages: ["アラビア語", "タマジクト語（ベルベル語）"],
      currencies: [{ name: "アルジェリア・ディナール", code: "DZD" }],
    },
    flagMeaning: {
      items: [
        { text: "緑と白の地に赤い三日月と星が描かれている。" },
        { text: "三日月と星は、イスラム文化と結び付く図柄とされる。" },
      ],
    },
    trivia: ["国土面積はアフリカ最大です。"],
    foodCulture:
      "クスクス（粒状の小麦を蒸し、肉や野菜などと食べる料理）が親しまれています。2020年に北アフリカ4か国の食文化としてUNESCO無形文化遺産に登録されました。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "タッシリ・ナジェール", description: "先史時代の岩絵が残る岩山地帯です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ar: {
    catchphrase: "タンゴと雄大な自然の国",
    introduction:
      "南米南部に位置し、アンデス山脈、パンパの草原、パタゴニアの氷河など多彩な自然を持つ。サッカーやタンゴでも知られます。",
    basicInfo: {
      population: { display: "約4,554万人", statYear: 2023 },
      area: { km2: 2780000, display: "約278万km²" },
      officialLanguages: ["スペイン語"],
      currencies: [{ name: "アルゼンチン・ペソ", code: "ARS" }],
    },
    flagMeaning: {
      items: [
        { text: "水色と白の横じまの中央に「五月の太陽」が描かれ、独立に向かう歴史と結び付いている。" },
        { text: "色の由来には諸説があり、確定した公式な意味づけは無い。" },
      ],
    },
    trivia: ["イグアスの滝はブラジルとの国境にあり、両国に国立公園があります。"],
    foodCulture: "アサード（肉の炭火焼きなど）、エンパナーダ（具を包んだ料理）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "イグアス国立公園", description: "巨大な滝と亜熱帯の森林が広がる国立公園です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  al: {
    catchphrase: "双頭のワシが見守るバルカンの国",
    introduction:
      "バルカン半島の西側に位置し、アドリア海とイオニア海に面する。山岳地帯や歴史的な街並みが特色です。",
    basicInfo: {
      population: { display: "約241万人", statYear: 2023 },
      area: { km2: 28700, display: "約2.87万km²" },
      officialLanguages: ["アルバニア語"],
      currencies: [{ name: "レク", code: "ALL" }],
    },
    flagMeaning: {
      items: [
        { text: "赤地に黒い双頭のワシが描かれている。" },
        { text: "15世紀の英雄スカンデルベグの紋章に結び付く意匠とされる。" },
      ],
    },
    trivia: ["11月28日は国旗と独立を記念する祝日です。"],
    foodCulture: "ビレク（薄い生地で具を包む料理）、タヴェ・コシ（羊肉とヨーグルトなどの焼き料理）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ブトリント", description: "古代ギリシャ・ローマなどの時代の遺跡です。", illustrationId: null },
      { name: "ベラトとジロカストラの歴史地区", description: "歴史的な建築が残る街並みです。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  am: {
    catchphrase: "古い教会と独自の文字が伝える歴史",
    introduction:
      "山岳地帯に位置する内陸国。古くからのキリスト教文化と独自の文字を受け継ぎ、歴史ある修道院が各地に残ります。",
    basicInfo: {
      population: { display: "約300万人", statYear: 2025 },
      area: { km2: 29800, display: "約2.98万km²" },
      officialLanguages: ["アルメニア語"],
      currencies: [{ name: "ドラム", code: "AMD" }],
    },
    flagMeaning: {
      items: [
        { text: "赤・青・オレンジの三色旗である。" },
        { text: "政府の説明によると、次の意味があるとされる。" },
        { color: "赤", text: "アルメニア高地や独立・自由への歩み" },
        { color: "青", text: "平和な空の下で暮らす願い" },
        { color: "オレンジ", text: "創造性と勤勉さ" },
      ],
    },
    trivia: ["独自のアルメニア文字は405年に作られたとされています。"],
    foodCulture:
      "ラヴァシュ（薄焼きパン）が親しまれています。アルメニアの伝統的な製法と文化は2014年にUNESCO無形文化遺産に登録されました。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ハフパットとサナヒンの修道院群", description: "中世の宗教建築である修道院群です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ao: {
    catchphrase: "大西洋とアフリカの大地が育む文化",
    introduction:
      "アフリカ南西部に位置し、大西洋沿岸から内陸の高原まで広がる。ポルトガル語と多様な地域の文化が共存します。",
    basicInfo: {
      population: { display: "約3,788万人", statYear: 2024 },
      area: { km2: 1247000, display: "約124.7万km²" },
      officialLanguages: ["ポルトガル語"],
      currencies: [{ name: "クワンザ", code: "AOA" }],
    },
    flagMeaning: {
      items: [
        { text: "赤と黒の地に、黄色の歯車の一部・なた・星が描かれている。" },
        { text: "憲法の説明によると、次の意味があるとされる。" },
        { color: "赤", text: "独立闘争などで流された血" },
        { color: "黒", text: "アフリカ大陸" },
        { text: "歯車は労働者と工業を表す。" },
        { text: "なたは農民・農業と武装闘争を表す。" },
        { text: "星は国際連帯と進歩を表す。" },
        { color: "黄色", text: "国の豊かさ" },
      ],
    },
    trivia: ["ンバンザ・コンゴはかつてコンゴ王国の政治と信仰の中心でした。"],
    foodCulture: "ムアンバ・デ・ガリーニャ（鶏肉の煮込み）、フンジ（キャッサバやトウモロコシの粉を加熱して練った主食）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ンバンザ・コンゴ", description: "かつてのコンゴ王国の首都だった遺跡です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  // ---------------- 第2弾: 10か国 ----------------
  ag: {
    catchphrase: "カリブ海に輝く太陽と島々",
    introduction:
      "カリブ海の島国。アンティグア島とバーブーダ島を中心に、観光業が盛んです。",
    basicInfo: {
      population: { display: "約9.3万人", statYear: 2023 },
      area: { km2: 440, display: "約440km²" },
      officialLanguages: ["英語"],
      currencies: [{ name: "東カリブ・ドル", code: "XCD" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "人々の活力、また祖先の血を象徴するとされる。" },
        { color: "黒", text: "大地とアフリカのルーツを象徴するとされる。" },
        { color: "青", text: "希望を象徴するとされる。" },
        { text: "黄・青・白の組み合わせは、太陽・海・砂浜を表すとされる。" },
        { text: "中央に描かれた昇る太陽は、新しい時代の始まりを表すとされる。" },
        { text: "V字形のデザインは、勝利(Victory)を象徴するとされる。" },
      ],
    },
    trivia: [
      "1981年にイギリスから独立しました。",
      "無人島レドンダ島では2016年以降、大規模な生態系の再生が進められ、現在ではカリブ海有数の自然保護区になっています。",
    ],
    foodCulture: "ファンジー（トウモロコシ粉を練った料理）、ペッパーポット（煮込み料理）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "アンティグアの海軍造船所と関連考古遺跡群", description: "歴史的な港湾施設と、関連する考古遺跡群です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ad: {
    catchphrase: "ピレネーの山々に抱かれた小国",
    introduction:
      "フランスとスペインの間にある山岳国。観光やサービス業が経済を支えています。",
    basicInfo: {
      population: { display: "約8.19万人", statYear: 2024 },
      area: { km2: 468, display: "約468km²" },
      officialLanguages: ["カタルーニャ語"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { text: "青・黄・赤の縦じまの中央に国章が描かれている。" },
        { text: "国章は4つの紋章(ウルヘル司教座・フォア伯・カタルーニャ・ベアルン子爵領)を組み合わせたもので、アンドラの共同元首制の歴史的な由来を表すとされる。" },
        { text: "国章の下には、ラテン語で「VIRTUS UNITA FORTIOR(団結した力はより強い)」という標語が書かれている。" },
      ],
    },
    trivia: ["フランス大統領とスペインのウルヘル司教が共同元首を務めます。", "国土の90%以上は、森林や牧草地、山岳地帯などの自然地域が占めているとされています。"],
    foodCulture: "エスクデリャ（肉や野菜の煮込み料理）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "マドリウ・ペラフィタ・クラロ渓谷", description: "山岳地帯に広がる文化的景観です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ye: {
    catchphrase: "交易の歴史を刻むアラビアの国",
    introduction:
      "アラビア半島南部に位置し、古くからインドやアフリカを結ぶ交易で栄えました。",
    basicInfo: {
      population: { display: "約4,060万人", statYear: 2024 },
      area: { km2: 555000, display: "約55.5万km²" },
      officialLanguages: ["アラビア語"],
      currencies: [{ name: "イエメン・リアル", code: "YER" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "闘争の中で流された血を象徴するとされる。" },
        { color: "白", text: "明るい未来を象徴するとされる。" },
        { color: "黒", text: "過去の抑圧を象徴するとされる。" },
        { text: "1952年にエジプトで制定された「アラブ解放旗」に由来する三色旗である。" },
      ],
    },
    trivia: ["ソコトラ島には傘のような形をしたリュウケツジュが生育しています。", "コーヒーの銘柄「モカ」の名前は、積出港として栄えたイエメンの港町モカ(ムハー)に由来するとされています。"],
    foodCulture: "サルタ（肉や野菜などの煮込み料理）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ソコトラ諸島", description: "独特の動植物が暮らす島々です。", illustrationId: null },
      { name: "サナア旧市街", description: "何世紀も前からの日干しレンガ造りの高層住宅が立ち並ぶ旧市街で、危機遺産にも登録されています。", illustrationId: null },
      { name: "シバームの旧市街", description: "日干しレンガの高層建築が集まる旧市街で、危機遺産にも登録されています。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  gb: {
    catchphrase: "四つの地域が織りなす歴史と文化",
    introduction:
      "ヨーロッパ北西部の島々に位置する連合王国。歴史的な都市や多彩な地域文化があります。",
    basicInfo: {
      population: { display: "約6,949万人", statYear: 2025 },
      area: { km2: 243000, display: "約24.3万km²" },
      officialLanguages: ["英語(主な言語。ウェールズ語なども使用)"],
      currencies: [{ name: "英ポンド", code: "GBP" }],
    },
    flagMeaning: {
      items: [
        { text: "イングランドの守護聖人である聖ジョージの十字(白地に赤)が組み込まれている。" },
        { text: "スコットランドの守護聖人である聖アンドリューの十字(青地に白の斜め十字)が組み込まれている。" },
        { text: "アイルランドの守護聖人である聖パトリックの十字(白地に赤の斜め十字)が組み込まれている。" },
        { text: "この3つの十字を組み合わせた旗は「ユニオン・フラッグ(ユニオンジャック)」と呼ばれている。" },
        { text: "ウェールズの守護聖人である聖デイヴィッドの十字は描かれていない。1606年に最初のユニオン・フラッグが制定された当時、ウェールズはすでにイングランドと統合されていたためとされる。" },
      ],
    },
    trivia: [
      "イングランド、スコットランド、ウェールズ、北アイルランドから成り立ちます。",
      "1863年に開業したロンドン地下鉄は、世界初の地下鉄道です。",
    ],
    foodCulture: "フィッシュ・アンド・チップス（魚のフライと揚げたジャガイモ）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "バース市街", description: "古代ローマの浴場跡と歴史的な街並みが残る都市です。", illustrationId: null },
      { name: "ストーンヘンジ、エイヴベリーと関連する遺跡群", description: "巨石を円形に並べた先史時代の記念物群です。", illustrationId: null },
      { name: "ジャイアンツ・コーズウェイとその海岸", description: "玄武岩の柱状節理が連なる、海岸沿いの自然景観です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  il: {
    catchphrase: "地中海と砂漠に広がる歴史の地",
    introduction:
      "地中海東岸に位置し、多様な宗教や文化の歴史が重なる地域です。イスラエルはエルサレムを首都としていますが、日本政府はその地位の最終的な決定は当事者間の交渉によるべきとの立場をとっています。掲載する面積には、日本が併合を承認していない東エルサレムおよびゴラン高原を含みます。",
    basicInfo: {
      population: { display: "約1,026万人", statYear: 2026 },
      area: { km2: 22000, display: "約2.2万km²" },
      officialLanguages: ["ヘブライ語", "アラビア語(特別な地位)"],
      currencies: [{ name: "新シェケル", code: "ILS" }],
    },
    flagMeaning: {
      items: [
        { text: "青と白は、ユダヤ教の祈りの際に使われる肩掛け(タリート)に由来するとされる。" },
        { text: "中央に描かれたダビデの星は、ユダヤ教と結び付く伝統的な象徴である。" },
      ],
    },
    trivia: ["死海の水面は海抜マイナス約430mにあり、その水際の陸地は地球上で最も標高が低い場所とされています。", "ヘブライ語は、19世紀末から20世紀にかけて、祈りのための言語から日常生活で話される言語へと近代的に復興されました。"],
    foodCulture: "フムス（ひよこ豆のペースト）、シャクシュカ（トマトソースで卵を煮る料理）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "マサダ", description: "砂漠にそびえる古代の要塞跡です。", illustrationId: null },
      { name: "アッコ旧市街", description: "十字軍からオスマン帝国時代に至る、港町の歴史的建造物群です。", illustrationId: null },
      { name: "テルアビブの白い都市-近代運動", description: "1930年代以降に建設された、近代建築(モダニズム建築)が集まる街区です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  it: {
    catchphrase: "古代の街並みと芸術が息づく国",
    introduction:
      "地中海に突き出す半島を中心とする国。古代ローマの歴史や芸術、豊かな食文化で知られます。",
    basicInfo: {
      population: { display: "約5,897万人", statYear: 2024 },
      area: { km2: 302000, display: "約30.2万km²" },
      officialLanguages: ["イタリア語"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "国土の豊かな自然を表すとされる。" },
        { color: "白", text: "アルプスの雪を表すとされる。" },
        { color: "赤", text: "祖国のために流された血を表すとされる。" },
        { text: "色の意味には諸説あり、法律で定められた公式な意味ではない。" },
        { text: "1797年1月7日、レッジョ・エミリアでチスパダーナ共和国が採用した三色旗に由来し、「トリコローレ」と呼ばれている。" },
      ],
    },
    trivia: ["ローマのパンテオンには直径約43メートルの大きなドームがあります。", "イタリアのオペラ歌唱の伝統は、2023年にUNESCO無形文化遺産に登録されました。"],
    foodCulture: "ピザ（生地に具材をのせて焼く料理）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ローマ歴史地区、教皇庁の治外法権を有する建造物群とサン・パオロ・フオーリ・レ・ムーラ大聖堂", description: "古代から中世にかけての歴史が積み重なる都市地区です。", illustrationId: null },
      { name: "ヴェネツィアとその潟", description: "潟(ラグーン)に浮かぶ、運河と歴史的建造物からなる都市です。", illustrationId: null },
      { name: "フィレンツェ歴史地区", description: "ルネサンス文化が花開いた都市の歴史地区です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  iq: {
    catchphrase: "古代文明が花開いた二つの大河の国",
    introduction:
      "チグリス川とユーフラテス川が流れ、古代メソポタミア文明が発展した地域です。",
    basicInfo: {
      population: { display: "約4,604万人", statYear: 2024 },
      area: { km2: 438300, display: "約43.8万km²" },
      officialLanguages: ["アラビア語", "クルド語"],
      currencies: [{ name: "イラク・ディナール", code: "IQD" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "抑圧を乗り越えるための闘争や、流された血を象徴するとされる。" },
        { color: "白", text: "明るい未来を象徴するとされる。" },
        { color: "黒", text: "過去の抑圧を象徴するとされる。" },
        { text: "白地の中央には、緑色のアラビア文字で「アッラーフ・アクバル(神は偉大なり)」と書かれている。" },
        { text: "赤・白・黒の3色は「アラブ解放旗」に由来し、緑を含めた4色は汎アラブ色として知られている。現在の図案は2008年に採用された。" },
      ],
    },
    trivia: ["古代メソポタミアではくさび形文字が使われました。", "南部には、乾燥した大地に広がる湿地「アフワール」があり、古代都市文明発祥の地の面影を伝えるとして2016年に世界遺産に登録されました。"],
    foodCulture: "マスグーフ（魚の焼き料理）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "バビロン", description: "古代メソポタミアの都市遺跡です。", illustrationId: null },
      { name: "ハトラ", description: "砂漠に残る古代都市の遺跡で、危機遺産にも登録されています。", illustrationId: null },
      { name: "エルビルの城塞", description: "数千年にわたり人が住み続けてきたとされる、丘の上の城塞都市です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ir: {
    catchphrase: "ペルシャの歴史と文化を受け継ぐ国",
    introduction:
      "西アジアに位置し、古代ペルシャの王朝が栄えた歴史を持ちます。",
    basicInfo: {
      population: { display: "約9,240万人", statYear: 2025 },
      area: { km2: 1648195, display: "約164.8万km²" },
      officialLanguages: ["ペルシャ語"],
      currencies: [{ name: "イラン・リアル", code: "IRR" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "イスラム教や成長を象徴するとされる。" },
        { color: "白", text: "平和や誠実さを象徴するとされる。" },
        { color: "赤", text: "勇気や殉教を象徴するとされる。" },
        { text: "中央の国章は「アッラーフ(神)」という言葉を図案化したもので、殉教の象徴とされるチューリップの形にも似ている。" },
        { text: "白い帯の上下には「アッラーフ・アクバル(神は偉大なり)」という文字が11回ずつ、合計22回描かれている。これは、イスラム革命が勝利したイラン暦のバフマン月22日にちなんでいるとされる。" },
        { text: "1979年のイラン・イスラム革命を経て、現在の図案が採用された。" },
      ],
    },
    trivia: [
      "ペルシャ式の地下水路「カナート」も、別の物件として世界遺産に登録されています。",
      "ファールスやカーシャーンの伝統的なじゅうたん織りの技術は、UNESCO無形文化遺産に登録されています。",
    ],
    foodCulture: "米料理やケバブ（肉の焼き料理）が食べられています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ペルセポリス", description: "古代ペルシャ帝国の宮殿遺跡です。", illustrationId: null },
      { name: "パサルガダエ", description: "アケメネス朝ペルシャ最初の都であり、キュロス大王の墓も残ります。", illustrationId: null },
      { name: "イスファハーンのイマーム広場", description: "歴史的なモスクや宮殿に囲まれた広場です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  in: {
    catchphrase: "多彩な言葉と文化が交わる大国",
    introduction:
      "南アジアに位置し、多くの言語や宗教、地域ごとの文化を持つ国です。掲載する面積はインド政府資料によるもので、パキスタン・中国との係争地を含みます。",
    basicInfo: {
      population: { display: "約14億5,094万人", statYear: 2024 },
      area: { km2: 3287469, display: "約328.7万km²" },
      officialLanguages: ["ヒンディー語(連邦公用語)", "英語(連邦の公務でも使用)"],
      currencies: [{ name: "インド・ルピー", code: "INR" }],
    },
    flagMeaning: {
      items: [
        { color: "サフラン色", text: "強さと勇気を象徴するとされる。" },
        { color: "白", text: "平和と真実を象徴するとされる。" },
        { color: "緑", text: "大地の豊かさと成長を象徴するとされる。" },
        { text: "中央に描かれたアショーカ・チャクラ(法輪)は、24本のスポークを持つ。" },
      ],
    },
    trivia: [
      "憲法で認定されている言語は22言語あり、2011年の国勢調査では121の言語が記録されています。",
      "インド憲法は、採択時点で395条・約14万5千語からなる、世界で最も長い成文憲法の一つとされています。",
    ],
    foodCulture: "米と豆のカレーなど、地域によって多様な食文化があります。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "タージ・マハル", description: "白い大理石でつくられた霊廟です。", illustrationId: null },
      { name: "アーグラ城塞", description: "赤砂岩で築かれた、ムガル帝国時代の城塞です。", illustrationId: null },
      { name: "アジャンター石窟群", description: "岩山を掘ってつくられた、仏教の石窟寺院群です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  id: {
    catchphrase: "島々がつなぐ多彩な自然と文化",
    introduction:
      "東南アジアの島々からなる国。多様な民族や文化があり、古くから海上交易が発展しました。",
    basicInfo: {
      population: { display: "約2億7,900万人", statYear: 2023 },
      area: { km2: 1920000, display: "約192万km²" },
      officialLanguages: ["インドネシア語(国語)"],
      currencies: [{ name: "ルピア", code: "IDR" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "勇気を象徴するとされる。" },
        { color: "白", text: "純潔や清らかさを象徴するとされる。" },
        { text: "赤と白の組み合わせは、13〜15世紀に栄えたマジャパヒト王国の旗にも由来するとされる。" },
        { text: "現行の国旗法(2009年法律第24号第4条)では、正式名称は「サン・メラ・プティ(赤と白)」と定められている。" },
        { text: "1945年8月17日の独立宣言の際に掲げられた歴史的な旗は「サン・サカ・メラ・プティ(聖なる赤と白)」と呼ばれ、現在の国旗の名称とは区別される。" },
      ],
    },
    trivia: [
      "インドネシア政府統計(2024年)によると、国内の島の数は約17,001とされています。",
      "2022年に新首都ヌサンタラへの移転を定める法律が制定されましたが、2026年5月の憲法裁判所の判断により、大統領令による正式な移転が行われるまではジャカルタが引き続き首都としての地位を持つとされています。",
    ],
    foodCulture: "ルンダン（香辛料を使った肉料理）が親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "コモド国立公園", description: "大型のトカゲ、コモドオオトカゲが暮らす島々です。", illustrationId: null },
      { name: "ボロブドゥール寺院遺跡群", description: "9世紀ごろに建てられた、仏教の石造寺院遺跡です。", illustrationId: null },
      { name: "プランバナン寺院遺跡群", description: "10世紀ごろに建てられた、ヒンドゥー教の寺院遺跡群です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
};

// Node(オフライン検証ツール等)からの読み込み用。ブラウザでは
// moduleが未定義のため、この行は何もしない
if (typeof module !== "undefined" && module.exports) {
  module.exports = ENCYCLOPEDIA_PROFILES;
}
