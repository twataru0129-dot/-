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

  // ---------------- 第3弾: 10か国(表示順22〜31) ----------------
  ug: {
    catchphrase: "豊かな森と野生動物が息づく国",
    introduction: "東アフリカに位置する内陸国。山地や熱帯の森が広がり、多様な野生動物が暮らしている。",
    basicInfo: {
      population: { display: "約5,002万人", statYear: 2024 },
      area: { km2: 241000, display: "約24.1万km²" },
      officialLanguages: ["英語(公用語)", "スワヒリ語(第2公用語)"],
      currencies: [{ name: "ウガンダ・シリング", code: "UGX" }],
    },
    flagMeaning: {
      items: [
        { color: "黒", text: "アフリカの伝統と肥沃な大地を象徴するとされる。" },
        { color: "黄", text: "明るい太陽を象徴するとされる。" },
        { color: "赤", text: "すべての人を結ぶ血のつながりを象徴するとされる。" },
        { text: "中央に描かれた国鳥ホオジロカンムリヅルは、国が前進する姿を象徴するとされる。" },
      ],
    },
    trivia: [
      "ウガンダの都市ジンジャは、ナイル川の水源地の一つとされ、観光名所になっています。",
      "首都カンパラの南西にあるカヤブウェ村を、赤道線が通っています。",
    ],
    foodCulture: "マトケ(調理用バナナを蒸してつぶした料理)、ロレックス(チャパティで卵を巻いた軽食)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ブウィンディ原生国立公園", description: "マウンテンゴリラなどが生息する豊かな森林です。", illustrationId: null },
      { name: "ルウェンゾリ山地国立公園", description: "氷河を頂く山々と独自の生態系が広がる国立公園です。", illustrationId: null },
      { name: "カスビのブガンダ王国歴代国王の墓", description: "ブガンダ王国の歴代国王が眠る墓所で、伝統的な建築文化を伝えています。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ua: {
    catchphrase: "青い空と黄金の麦畑が広がる国",
    introduction: "ヨーロッパ東部に位置する国。広い国土と豊かな農地を持ち、歴史ある都市や伝統的な食文化が受け継がれている。",
    basicInfo: {
      population: { display: "約3,773万人", statYear: 2023 },
      area: { km2: 603700, display: "約60.4万km²" },
      officialLanguages: ["ウクライナ語(国家語)"],
      currencies: [{ name: "フリヴニャ", code: "UAH" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "雲のない空を表すとされる。" },
        { color: "黄", text: "実った小麦畑を表すとされる。" },
        { text: "ウクライナ内務省は、この2色を平和・自由・生命の色としても紹介している(法律で定められた意味ではない)。" },
      ],
    },
    trivia: [
      "卵の殻に伝統文様を描く「ピサンカ」は、2024年にUNESCO無形文化遺産に登録されました。",
      "ウクライナは、国土のすべてがヨーロッパ大陸に含まれる国としては最大の面積を持つとされています。",
    ],
    foodCulture: "ボルシチ(ビーツを使ったスープ。家庭や地域によって作り方が異なる)、ヴァレーヌィクィ(じゃがいもや肉、果物などを包んだ茹で餃子)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "キーウの聖ソフィア大聖堂と関連修道院建築群、キーウ・ペチェールシク大修道院", description: "中世のキリスト教文化を伝える建築群です。危機遺産にも登録されています。", illustrationId: null },
      { name: "リヴィウ歴史地区", description: "中世からの街並みが残る西部の歴史都市です。危機遺産にも登録されています。", illustrationId: null },
      { name: "オデーサ歴史地区", description: "黒海に面した港町の歴史的な街並みです。2023年の登録と同時に危機遺産にも登録されています。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  uz: {
    catchphrase: "シルクロードの歴史が残るオアシスの国",
    introduction: "中央アジアの内陸国。サマルカンドやブハラなど、東西の文化交流によって栄えた歴史都市が残る。",
    basicInfo: {
      population: { display: "約3,705万人", statYear: 2025 },
      area: { km2: 448969, display: "約44.9万km²" },
      officialLanguages: ["ウズベク語(国家語)"],
      currencies: [{ name: "スム", code: "UZS" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "空と水を象徴するとされる。" },
        { color: "白", text: "平和と幸運を象徴するとされる。" },
        { color: "緑", text: "自然、新しい生命、豊作を象徴するとされる。" },
        { color: "赤", text: "青・白・緑の帯を区切る細い線で、生命力を象徴するとされる。" },
        { text: "三日月は独立した新しい共和国を表し、12個の星は古くからの文化や暦、伝統を象徴するとされる。1991年に制定された。" },
      ],
    },
    trivia: [
      "ウズベキスタンは、隣国もすべて内陸国である「二重内陸国」であり、世界に2か国しかないその一つです(もう一つはリヒテンシュタイン)。",
      "首都タシケントには、1977年に開業した中央アジア初の地下鉄があります。",
    ],
    foodCulture: "パロフ(米、肉、野菜などを炊き合わせる料理)、サムサ(具を包んで焼いたパイ)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "サマルカンド―文化交差路", description: "東西の文化が交わった歴史都市です。", illustrationId: null },
      { name: "ブハラ歴史地区", description: "モスクや神学校などが残る歴史都市です。", illustrationId: null },
      { name: "イチャン・カラ", description: "城壁に囲まれたヒヴァの旧市街です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  uy: {
    catchphrase: "草原と海辺に暮らしの文化が根づく国",
    introduction: "南アメリカ南東部にあり、ブラジルとアルゼンチンに隣接する。大西洋に面し、牧畜やサッカー文化でも知られる。",
    basicInfo: {
      population: { display: "約339万人", statYear: 2024 },
      area: { km2: 176000, display: "約17.6万km²" },
      officialLanguages: ["スペイン語(主要言語)"],
      currencies: [{ name: "ウルグアイ・ペソ", code: "UYU" }],
    },
    flagMeaning: {
      items: [
        { color: "白", text: "白の帯(5本)。" },
        { color: "青", text: "青の帯(4本)。" },
        { text: "白と青を合わせた9本の帯は、建国期の9つの行政区を表すとされる。" },
        { text: "左上の「五月の太陽」は自由と独立の象徴で、直線と曲線の光が交互に16本伸びている。" },
        { text: "現在の9本の帯のデザインは1830年に制定された。" },
      ],
    },
    trivia: [
      "アルゼンチンとの間に広がるラ・プラタ川は、川として扱った場合は世界で最も幅が広い川とされています。",
      "電力の大部分を水力・風力・バイオマスなどの再生可能エネルギーでまかなっており、近年は9割以上に達する年もあります。",
    ],
    foodCulture: "アサード(炭火などで焼いた肉料理)、マテ茶。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "コロニア・デル・サクラメントの歴史地区", description: "植民地時代の街並みが残る歴史地区です。", illustrationId: null },
      { name: "フライ・ベントスの産業景観", description: "食肉加工業で栄えた産業遺産です。", illustrationId: null },
      { name: "建築家エラディオ・ディエステの作品-アトランティダの教会", description: "独特の曲面構造を持つレンガ造りの教会です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ec: {
    catchphrase: "アンデスの山々と個性豊かな島々の国",
    introduction: "南アメリカ北西部に位置し、アンデス山脈や太平洋の島々を持つ。ガラパゴス諸島には独自の生態系が広がる。",
    basicInfo: {
      population: { display: "約1,829万人", statYear: 2025 },
      area: { km2: 256000, display: "約25.6万km²" },
      officialLanguages: ["スペイン語(公用語)", "キチュワ語・シュアール語(異文化間交流の公用語)"],
      currencies: [{ name: "米ドル", code: "USD" }],
    },
    flagMeaning: {
      items: [
        { color: "黄", text: "金や豊かな天然資源を象徴するとされる。" },
        { color: "青", text: "海と空を象徴するとされる。" },
        { color: "赤", text: "自由を求めた人々の犠牲を象徴するとされる。" },
        { text: "中央の国章には、力を象徴するコンドル、アンデスのチンボラソ山、グアヤス川、蒸気船(そのマストは航海と商業の象徴)などが描かれている。" },
      ],
    },
    trivia: [
      "首都キトはアンデス山中の標高約2,850メートルにある都市です。",
      "国名「エクアドル」はスペイン語で「赤道」を意味し、国土を赤道が通ることに由来します。",
      "エクアドルは世界有数のバナナ輸出国として知られています。",
    ],
    foodCulture: "セビーチェ(魚介類をライムなどの柑橘類で味付けした料理)、エンセボジャード(魚のスープ料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ガラパゴス諸島", description: "固有の生物が多く暮らす島々と周辺海域です。", illustrationId: null },
      { name: "キト市街", description: "歴史ある教会や街並みが残る首都の旧市街です。", illustrationId: null },
      { name: "クエンカの歴史地区", description: "スペイン植民地時代の街並みが残る高原の歴史都市です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  eg: {
    catchphrase: "ナイルの流れと古代文明の遺産が残る国",
    introduction: "アフリカ北東部を中心に広がる国。砂漠とナイル川の流域に、古代文明の歴史を伝える建造物が多く残っている。",
    basicInfo: {
      population: { display: "約1億1,837万人", statYear: 2025 },
      area: { km2: 1000000, display: "約100万km²" },
      officialLanguages: ["アラビア語(公用語)"],
      currencies: [{ name: "エジプト・ポンド", code: "EGP" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "力と希望、国のために犠牲となった人々の血を象徴するとされる。" },
        { color: "白", text: "明るい未来を象徴するとされる。" },
        { color: "黒", text: "抑圧や占領に抗した歴史を象徴するとされる。" },
        { text: "中央の金色のワシは「サラディンのワシ」と呼ばれる国章である。現在の国旗は1984年に採用された。" },
      ],
    },
    trivia: [
      "スエズ運河は地中海と紅海を結ぶ人工の水路です。",
      "1799年に発見されたロゼッタ・ストーンは、古代エジプトのヒエログリフ(象形文字)解読の手がかりとなりました。",
    ],
    foodCulture: "コシャリ(米、パスタ、豆などを合わせ、トマトソースや揚げ玉ねぎをかける料理)、フール・メダメス(そら豆を煮込んだ料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "メンフィスとその墓地遺跡―ギザからダハシュールまでのピラミッド地帯", description: "古代エジプトのピラミッドや墓が残る地域です。", illustrationId: null },
      { name: "古代都市テーベとその墓地遺跡", description: "神殿や王家の谷などが残る古代都市の遺跡です。", illustrationId: null },
      { name: "ヌビアの遺跡群-アブ・シンベルからフィラエまで", description: "アブ・シンベル神殿群など、巨大な岩窟神殿が残る地域です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ee: {
    catchphrase: "中世の街並みとデジタル技術が共存する国",
    introduction: "バルト海に面する北ヨーロッパの国。首都タリンには中世の街並みが残り、行政のデジタル化も進めてきた。",
    basicInfo: {
      population: { display: "約137万人", statYear: 2025 },
      area: { km2: 45000, display: "約4.5万km²" },
      officialLanguages: ["エストニア語(公用語)"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "空や未来、真実を表すとされる。" },
        { color: "黒", text: "大地や過去を表すとされる。" },
        { color: "白", text: "雪や希望を表すとされる。" },
        { text: "色の意味には一つの決まった解釈はない。" },
        { text: "1884年に学生団体の旗として祝福され、1918年に国旗となった。" },
      ],
    },
    trivia: [
      "2002年にデジタルIDの発行が始まるなど、行政手続きのデジタル化を早くから進めてきました。",
      "2014年からは、エストニアに住んでいなくてもオンラインで会社設立などの行政サービスを利用できる「e-Residency」制度を世界で初めて開始しました。実際に居住する権利を与えるものではありません。",
    ],
    foodCulture: "黒パン(ライ麦を使った色の濃いパン)、カマ(大麦やライ麦などの穀物粉を発酵乳に混ぜたデザート)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "タリン歴史地区(旧市街)", description: "城壁や塔、中世の街並みが残る歴史地区です。", illustrationId: null },
      { name: "シュトルーヴェの測地弧", description: "18世紀から19世紀にかけて地球の大きさを測るために設けられた測量地点群で、10か国にまたがって登録されています。エストニア国内には3地点が含まれます。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  sz: {
    catchphrase: "山々に囲まれた南部アフリカの王国",
    introduction: "南アフリカとモザンビークに囲まれた、アフリカ南部の内陸の王国。山がちな地形と伝統的な王室文化が息づいている。",
    basicInfo: {
      population: { display: "約124万人", statYear: 2024 },
      area: { km2: 17000, display: "約1.7万km²" },
      officialLanguages: ["スワティ語", "英語(公用語)"],
      currencies: [{ name: "リランゲニ", code: "SZL" }, { name: "南アフリカ・ランド", code: "ZAR" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "平和と安定を象徴するとされる。" },
        { color: "赤", text: "過去の戦いを象徴するとされる。" },
        { color: "黄", text: "鉱物資源の豊かさを象徴するとされる。" },
        { text: "中央の盾の黒と白は、異なる人々が平和に共存することを表すとされる。盾、2本の槍、羽飾りのついた杖は国を守る意思を象徴するとされる。" },
      ],
    },
    trivia: [
      "2018年に国名をスワジランドからエスワティニへ変更しました。",
      "毎年、若い女性たちが葦(あし)を持ち寄って王母に献上する伝統行事「ウムランガ」が行われています。",
    ],
    foodCulture: "パップ(トウモロコシの粉で作る主食)、煮込み料理。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },
  et: {
    catchphrase: "高原と多彩な文化が息づくアフリカの国",
    introduction: "アフリカ東部の内陸国。広い高原を持ち、多くの民族や言語、独自の歴史と食文化が受け継がれている。",
    basicInfo: {
      population: { display: "約1億3,206万人", statYear: 2024 },
      area: { km2: 1097000, display: "約109.7万km²" },
      officialLanguages: ["アムハラ語(連邦の作業言語)ほか4言語"],
      officialLanguagesNote: "2020年にオロモ語、ティグリニャ語、ソマリ語、アファル語が連邦政府の作業言語に追加された。",
      currencies: [{ name: "ブル", code: "ETB" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "勤労、豊かな大地、発展を象徴するとされる。" },
        { color: "黄", text: "希望、正義、平等を象徴するとされる。" },
        { color: "赤", text: "自由と平等のための犠牲と勇気を象徴するとされる。" },
        { color: "青", text: "中央の円の色で、平和を表すとされる。" },
        { text: "円の中の星を形作る線は民族や宗教の平等、星は人々の団結、周囲の光は明るい未来を表すとされる。" },
      ],
    },
    trivia: [
      "首都アディスアベバにはアフリカ連合(AU)の本部があります。",
      "エチオピアで使われる暦は、グレゴリオ暦よりも7〜8年遅れており、1年を13か月で数えます。",
    ],
    foodCulture: "インジェラ(発酵させた生地を薄く焼いた主食)、ドロ・ワット(鶏肉の煮込み)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ラリベラの岩窟教会群", description: "岩を掘り下げて造られた教会群です。", illustrationId: null },
      { name: "シミエン国立公園", description: "険しい山岳地帯に、ワリアアイベックスなどの固有種が暮らす自然公園です。", illustrationId: null },
      { name: "アクスム", description: "古代アクスム王国の巨大なオベリスクなどが残る遺跡群です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  er: {
    catchphrase: "紅海と近代建築の街並みを持つ国",
    introduction: "アフリカ北東部に位置し、紅海に面する。首都アスマラには20世紀の近代建築が多く残っている。",
    basicInfo: {
      population: { display: "約361万人", statYear: 2025 },
      area: { km2: 117600, display: "約11.8万km²" },
      officialLanguages: ["ティグリニャ語・アラビア語・英語など(主要言語)"],
      currencies: [{ name: "ナクファ", code: "ERN" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "農業と牧畜を象徴するとされる。" },
        { color: "青", text: "紅海の恵みを象徴するとされる。" },
        { color: "赤", text: "独立を求めた戦いで流された血を象徴するとされる。" },
        { text: "金色のオリーブの輪にある30枚の葉は、独立までの約30年間の武力闘争を表すとされる。" },
      ],
    },
    trivia: [
      "エリトリアは1993年5月24日にエチオピアから独立しました。",
      "紅海に浮かぶダハラク諸島には、大小合わせて100以上の島々があるとされています。",
    ],
    foodCulture: "インジェラ(薄焼きの主食)とズィグニ(肉や野菜などの煮込み料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "アスマラ―アフリカのモダニズム都市", description: "20世紀の都市計画と近代建築が残る街並みです。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  // ---------------- 第4弾: 10か国(表示順32〜41) ----------------
  sv: {
    catchphrase: "火山と太平洋に育まれた中米の国",
    introduction: "中央アメリカの太平洋側に位置する国。火山の多い地形に、先住民マヤなどの文化やスペインの文化が重なり合ってきた。",
    basicInfo: {
      population: { display: "約603万人", statYear: 2024 },
      area: { km2: 21040, display: "約2.1万km²" },
      officialLanguages: ["スペイン語"],
      currencies: [{ name: "米ドル(主に流通)", code: "USD" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "太平洋とカリブ海という、中央アメリカを挟む二つの海を表すとされる。" },
        { color: "白", text: "二つの海の間の土地と、平和・繁栄への願いを表すとされる。" },
        { text: "中央の国章は旧中央アメリカ連邦に由来する意匠で、五つの火山はかつて一つの連邦を構成した中米五か国の歴史を象徴するとされる。" },
        { text: "国章内の正三角形は、自由・平等・友愛を表すとされる。" },
        { text: "国章に描かれたフリジア帽は外国の支配からの解放を、虹は平和を象徴するとされる。帽子の上には、中米の独立を記念する1821年9月15日の日付が記されている。" },
        { text: "国章下部には「DIOS, UNIÓN, LIBERTAD(神・団結・自由)」の文字があり、周囲には「中央アメリカのエルサルバドル共和国」と記されている。" },
        { text: "現在の青・白・青の国旗は1912年に採用された。国章を中央に置く政府用の旗など、用途による意匠の違いがある。" },
      ],
    },
    trivia: [
      "国土は九州のおよそ半分の広さです。",
      "毎年11月には国民的な料理ププサを祝う日があります。",
    ],
    foodCulture: "ププサ(トウモロコシや米の生地にチーズ、豆、肉などを包んで焼く料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ホヤ・デ・セレン考古遺跡", description: "火山灰で埋もれたマヤの農村の遺跡で、日常生活の様子を伝えています。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  au: {
    catchphrase: "大陸いっぱいに広がる大自然",
    introduction: "広大な大陸と島々からなる国。乾燥した内陸部から熱帯の海まで多彩な自然が広がり、先住民の長い文化の歴史も持つ。",
    basicInfo: {
      population: { display: "約2,760万人", statYear: 2025 },
      area: { km2: 7688287, display: "約768.8万km²" },
      officialLanguages: ["英語(主要言語)"],
      currencies: [{ name: "オーストラリア・ドル", code: "AUD" }],
    },
    flagMeaning: {
      items: [
        { text: "左上のユニオンジャック(イギリス国旗)は、イギリスによる入植の歴史を表すとされる。" },
        { text: "左下の大きな「連邦星」は七つの頂点を持つ星で、六つの頂点は州を、残り一つは準州を表すとされる。1908年に七つ目の頂点が加えられた。" },
        { text: "右側にある五つの星は、南の空で見られる「南十字星」を表すとされる。四つは七つの頂点を、小さな一つは五つの頂点を持つ。" },
      ],
    },
    trivia: [
      "1901年に六つの植民地が連邦を結成しました。",
      "1901年の国旗デザイン公募には32,823件の応募があり、選ばれた5人の中には14歳の少年もいました。",
      "オーストラリアには、カモノハシやハリモグラなど、哺乳類でありながら卵を産む珍しい動物が暮らしています。",
    ],
    foodCulture: "ミートパイ(肉とグレービーソースをパイ生地で包んで焼く、親しまれている軽食)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "グレート・バリア・リーフ", description: "北東部の海に広がる巨大なサンゴ礁です。", illustrationId: null },
      { name: "ウルル=カタ・ジュタ国立公園", description: "ウルルとカタ・ジュタの岩山が、先住民アナングの文化・信仰と深く結びつく景観です。1987年に自然遺産として登録され、1994年に文化的価値も認められました。", illustrationId: null },
      { name: "シドニー・オペラハウス", description: "帆のような屋根が特徴の、20世紀を代表する建築です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  at: {
    catchphrase: "音楽とアルプスが彩る国",
    introduction: "ヨーロッパ中央部の内陸国。アルプスの山々と、宮殿や音楽文化が息づく街並みが魅力。",
    basicInfo: {
      population: { display: "約922万人", statYear: 2026 },
      area: { km2: 84000, display: "約8.4万km²" },
      officialLanguages: ["ドイツ語"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { text: "上から赤・白・赤の同じ幅の横帯で、オーストリア共和国の色として法律で定められている。" },
        { text: "一方、オーストリア公レオポルト5世が戦いの後に帯を外すと、血で赤く染まった衣服の、帯で隠れていた部分だけが白く残っていたという伝説が伝わる。史実として確定した由来ではない。" },
      ],
    },
    trivia: [
      "首都ウィーンにはIAEAなどの国際機関が置かれています。",
      "ザルツブルクの歴史地区は音楽家モーツァルトゆかりの街として知られています。",
    ],
    foodCulture: "ウィーナー・シュニッツェル(薄く伸ばした子牛肉に衣をつけて揚げ焼きにする料理)、ザッハトルテ(チョコレート生地にアンズジャムを挟み、チョコレートで表面を覆ったウィーンのケーキ)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "シェーンブルン宮殿と庭園", description: "ハプスブルク家の華やかな宮殿と庭園です。", illustrationId: null },
      { name: "ザルツブルク市街の歴史地区", description: "バロック建築などが残る歴史ある街並みです。", illustrationId: null },
      { name: "ハルシュタット=ダッハシュタイン/ザルツカンマーグートの文化的景観", description: "湖と山、長い製塩の歴史がつくり上げた景観です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  om: {
    catchphrase: "砂漠と海を結ぶ香りの交易路",
    introduction: "アラビア半島の南東部に位置する国。海上交易の歴史があり、山地や砂漠、海岸が広がる。",
    basicInfo: {
      population: { display: "約536万人", statYear: 2026 },
      area: { km2: 309500, display: "約31万km²" },
      officialLanguages: ["アラビア語(公用語)", "英語も広く通用"],
      currencies: [{ name: "オマーン・リアル", code: "OMR" }],
    },
    flagMeaning: {
      items: [
        { color: "白", text: "平和と繁栄への願いを表すとされる。" },
        { color: "赤", text: "かつての赤一色の旗を受け継ぎ、外国の侵入に抵抗した歴史を表すとされる。" },
        { color: "緑", text: "土地の豊かさと緑豊かな自然を表すとされる。" },
        { text: "左上の国章は、さやに入った伝統的な短剣「ハンジャル」と帯、交差する二本の剣で構成され、18世紀の王朝の紋章に由来するとされる。" },
      ],
    },
    trivia: [
      "乳香は古くから貴重な交易品で、現在も採取されています。",
      "アフラジ灌漑では、日時計で測った時間の長さをもとに各世帯への用水の配分量を決める、独自の水利権の管理方法が今も受け継がれています。",
    ],
    foodCulture: "シュワ(香辛料で味付けした肉を包み、地中の炉で長時間加熱する料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "バハラ城塞", description: "土を用いた伝統建築が特徴の、歴史的な城塞です。", illustrationId: null },
      { name: "乳香の土地", description: "乳香の生産地や交易拠点の遺跡が残っています。", illustrationId: null },
      { name: "オマーンのアフラジ灌漑施設群", description: "水を集めて農地や集落へ配る、伝統的な仕組みです。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  nl: {
    catchphrase: "水と風とともに暮らす国",
    introduction: "北海に面する低地の国。運河や堤防、風車など、水を利用し管理する工夫が発達してきた。",
    basicInfo: {
      population: { display: "約1,813万人", statYear: 2025 },
      area: { km2: 41864, display: "約4.2万km²" },
      officialLanguages: ["オランダ語"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { text: "上から赤・白・青の三色旗で、1937年の王令によって色が定められた。赤・白・青それぞれに個別の理念は割り当てられていない。" },
        { text: "16世紀にはオレンジ・白・青が使われていたが、17世紀にオレンジが次第に赤に置き換わった。白と青は、オラニエ公家の服飾の色に由来するとされる。" },
        { text: "王室に関わる特別な日には、国旗にオレンジ色の細長い旗(オランジェ旗)を添える習慣がある。" },
      ],
    },
    trivia: [
      "オランダの陸地の約26%は海面より低い位置にあり、堤防や排水設備によって土地を守っています。",
      "キンデルダイクには19基の風車が並び、1738〜1740年ごろに建設されたとされています。現在も稼働できる状態で保存されています。",
    ],
    foodCulture: "ストロープワッフル(薄いワッフルで甘いシロップを挟んだ菓子)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "キンデルダイク=エルスハウトの風車網", description: "低地の排水を支えた風車群です。", illustrationId: null },
      { name: "アムステルダムの17世紀の環状運河地区", description: "計画的に整えられた運河と街並みです。", illustrationId: null },
      { name: "ワッデン海", description: "干潮時に広大な干潟が現れ、多くの渡り鳥が訪れる海域です。ドイツ・デンマークと共有する自然遺産で、2014年に登録範囲が拡張されました。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  gh: {
    catchphrase: "黄金とカカオ、黒い星の国",
    introduction: "西アフリカのギニア湾に面する国。金やカカオで知られ、さまざまな民族の伝統文化が息づく。",
    basicInfo: {
      population: { display: "約3,506万人", statYear: 2025 },
      area: { km2: 238537, display: "約23.9万km²" },
      officialLanguages: ["英語(公用語)", "各民族語"],
      currencies: [{ name: "ガーナ・セディ", code: "GHS" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "イギリスからの独立のために命を落とした人々の血を表すとされる。" },
        { color: "黄色", text: "金などの豊かな鉱物資源を表すとされる。" },
        { color: "緑", text: "森林や自然資源の豊かさを表すとされる。" },
        { color: "黒", text: "中央の星の色で、五つの頂点を持つこの星はアフリカの解放を象徴するとされる。マーカス・ガーベイが設立した海運会社「ブラック・スター・ライン」の旗に由来するとされる。" },
        { text: "赤・黄・緑は汎アフリカ色として知られる。1957年の独立時に、テオドシア・オコーがデザインした旗が採用された。" },
      ],
    },
    trivia: [
      "サッカー代表の愛称「ブラックスターズ」は国旗の黒い星に由来します。",
      "1957年3月6日にイギリスから独立しました。",
      "カカオ豆は主要な輸出品の一つです。",
    ],
    foodCulture: "ワーチェ(米と豆を一緒に炊く料理。さまざまな具やソースとともに食べる)、フフ(キャッサバや料理用バナナ、ヤムイモなどを加熱してつき合わせた主食。スープとともに食べる)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ヴォルタ州、大アクラ州、中央州、西部州の要塞と城郭群", description: "金の交易と、その後の大西洋奴隷貿易の歴史を伝える、沿岸の要塞・城郭群です。", illustrationId: null },
      { name: "アシャンティの伝統的建造物群", description: "アシャンティ王国の建築様式を伝える建物です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  cv: {
    catchphrase: "大西洋に浮かぶ十の島",
    introduction: "アフリカ西岸の沖合にある島国。火山の島や砂浜があり、アフリカとポルトガルの文化が交わってきた。",
    basicInfo: {
      population: { display: "約52.7万人", statYear: 2025 },
      area: { km2: 4033, display: "約0.4万km²" },
      officialLanguages: ["ポルトガル語(公用語)", "クレオール語も広く使用"],
      currencies: [{ name: "カーボベルデ・エスクード", code: "CVE" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "島々を取り囲む大西洋と空を表すとされる。" },
        { color: "白", text: "平和への願いを表すとされる。" },
        { color: "赤", text: "国を築くための人々の努力を表すとされる。" },
        { color: "黄色", text: "円を描く十個の星の色で、十の星はカーボベルデを構成する十の島を表すとされる。" },
        { text: "中央を横切る白・赤・白の帯は、国づくりの道のりを表すとされる。" },
      ],
    },
    trivia: [
      "10の大きな島のうち9島に人が暮らしています。",
      "フォゴ島には噴火を繰り返す火山があります。",
    ],
    foodCulture: "カチューパ(トウモロコシや豆を中心に、魚や肉などを加えて煮込む料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "シダーデ・ヴェーリャ、リベイラ・グランデの歴史地区", description: "ヨーロッパの植民都市として発展し、大西洋の交易や奴隷貿易の歴史を伝える街並みです。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  gy: {
    catchphrase: "緑の大地を進む黄金の矢",
    introduction: "南アメリカ北部、大西洋に面する国。森林や河川が広がり、アフリカ系、インド系、先住民族などの多様な文化が息づく。",
    basicInfo: {
      population: { display: "約83万人", statYear: 2024 },
      area: { km2: 215000, display: "約21.5万km²" },
      officialLanguages: ["英語(公用語)", "ガイアナ・クレオール語など"],
      currencies: [{ name: "ガイアナ・ドル", code: "GYD" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "農業と森林に恵まれた国土を表すとされる。" },
        { color: "白", text: "豊かな川と水資源を表すとされる。" },
        { color: "黄色", text: "黄金の矢じりの部分で、鉱物資源と未来への前進を表すとされる。" },
        { color: "黒", text: "赤い三角形を縁取る色で、国民の強さと忍耐力を表すとされる。" },
        { color: "赤", text: "国づくりに取り組む人々の情熱を表すとされる。" },
      ],
    },
    trivia: [
      "ガイアナは、南アメリカの独立国で唯一、英語を公用語としている国です。",
      "ガイアナという国名は、先住民族の言葉で「多くの水の土地」を意味するとされています。",
      "カイエトゥール滝は高さ約226m。熱帯雨林の中に大きな水の流れが落ちています。",
    ],
    foodCulture: "ペッパーポット(肉をキャッサバ由来の調味料カサリープと香辛料でじっくり煮込む、ガイアナの代表的な料理)。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },

  kz: {
    catchphrase: "青空と大草原を駆ける国",
    introduction: "中央アジアを中心に広大な草原が広がる国。遊牧文化や東西交易の歴史があり、山地や湖、乾燥地も見られる。",
    basicInfo: {
      population: { display: "約2,080万人", statYear: 2025 },
      area: { km2: 2724900, display: "約272.5万km²" },
      officialLanguages: ["カザフ語(国語)", "ロシア語(国家機関等で公式に使用)"],
      currencies: [{ name: "テンゲ", code: "KZT" }],
    },
    flagMeaning: {
      items: [
        { color: "水色", text: "澄んだ空を表し、平和と繁栄の象徴とされる。単色の背景には国の団結という意味もあるとされる。" },
        { text: "中央の太陽は生命とエネルギー、豊かさを表すとされる。光線は穀物の粒をかたどっているとされる。" },
        { text: "太陽の下に描かれたワシは、国家の独立と自由、大きな目標に向かう志を表すとされる。" },
        { text: "旗竿側の文様はカザフの伝統的な装飾模様で、民族の芸術と文化を象徴するとされる。" },
        { text: "太陽・ワシ・文様はいずれも金色で描かれている。この国旗は独立後の1992年に採用された。" },
      ],
    },
    trivia: [
      "バイコヌール宇宙基地からは、世界初の人工衛星スプートニク1号や、人類初の宇宙飛行を行ったガガーリンが打ち上げられました。",
      "首都アスタナの都市計画には日本の建築家・黒川紀章が関わりました。",
    ],
    foodCulture: "ベシュバルマク(ゆでた肉と平たい麺を組み合わせた伝統料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ホージャ・アフマド・ヤサヴィー廟", description: "ティムール時代に建てられた大規模な霊廟です。", illustrationId: null },
      { name: "タンバリの考古的景観にある岩絵群", description: "古代の人々が岩に刻んだ多くの絵が残っています。", illustrationId: null },
      { name: "サリャルカ:北カザフスタンのステップと湖沼群", description: "草原と湖が広がり、渡り鳥の生息地となっています。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  qa: {
    catchphrase: "砂漠の半島に輝く海と都市",
    introduction: "アラビア半島からペルシャ湾に突き出た小さな国。真珠採取や海上交易の歴史をもち、天然ガスなどの資源で発展した。",
    basicInfo: {
      population: { display: "約337万人", statYear: 2026 },
      area: { km2: 11427, display: "約1.1万km²" },
      officialLanguages: ["アラビア語"],
      currencies: [{ name: "カタール・リアル", code: "QAR" }],
    },
    flagMeaning: {
      items: [
        { color: "白", text: "平和を表すとされる。" },
        { color: "えんじ色", text: "カタール内務省の説明では、特に19世紀後半の戦いで流された血を表すとされる。「アル・アダム」と呼ばれる深い赤紫系の色である。" },
        { text: "白とえんじ色の境界には九つの二等辺三角形が並ぶギザギザの意匠があり、内務省の説明によれば1916年のイギリスとの条約に関連し、湾岸の条約関係に加わった九番目の国であることを示すとされる。" },
      ],
    },
    trivia: [
      "カタール国立博物館の建物は、砂漠のバラと呼ばれる鉱物の形をヒントにしています。",
      "人々が集まり、交流や話し合いを行う「マジュリス」という伝統文化があり、2015年に他の湾岸諸国とともにUNESCO無形文化遺産に登録されました。",
    ],
    foodCulture: "マチブース(米と肉や魚を香辛料で炊き上げる料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "アル・ズバラ考古遺跡", description: "真珠採取と海上交易で栄えた、城壁のある港町の遺跡です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  // ---------------- 第5弾: 10か国(表示順42〜51) ----------------
  ca: {
    catchphrase: "カエデの葉が彩る、湖と大自然の国",
    introduction: "北アメリカ大陸の北部に広がる、世界有数の広い国。ロッキー山脈や数多くの湖、北極圏のツンドラなど、地域によって景色が大きく変わる。先住民族の文化や、英語・フランス語をはじめとする多様な文化が息づいている。",
    basicInfo: {
      population: { display: "約4,180万人", statYear: 2026 },
      area: { km2: 9985000, display: "約998.5万km²" },
      officialLanguages: ["英語(連邦公用語)", "フランス語(連邦公用語)"],
      currencies: [{ name: "カナダ・ドル", code: "CAD" }],
    },
    flagMeaning: {
      items: [
        { text: "赤と白は、カナダを代表する伝統的な国の色である。1921年に制定された国章にも関係する。" },
        { text: "カエデの葉は19世紀からカナダの象徴として使われてきた。国旗の11の突起はデザイン上のもので、州や準州の数ではない。遠くから見たり風になびいたりしても識別しやすいよう、単純化された形にデザインされている。" },
        { text: "1965年2月15日に現在の国旗を正式に採用した。それ以前はカナダ・レッド・エンサインなどが使われていた。" },
      ],
    },
    trivia: [
      "カナダの海岸線は約24万kmにおよび、世界で最も長いとされる。",
      "国旗中央の白い部分は正方形で、両側の赤い帯を合わせた幅と同じになっている。",
      "2月15日は国旗の日。1965年の国旗採用を記念する。",
    ],
    foodCulture: "プーティン(ケベック州に由来する料理。フライドポテトにチーズカードとグレービーソースをかける)、メープルシロップ(パンケーキなどにかけて楽しむ、カエデの樹液から作る甘味)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "カナディアン・ロッキー山脈自然公園群", description: "氷河や湖、険しい山々が広がる山岳地帯。", illustrationId: null },
      { name: "ケベック旧市街の歴史地区", description: "城壁や石造りの建物にフランス系の歴史が残る。", illustrationId: null },
      { name: "恐竜州立自然公園", description: "多くの恐竜化石が発見された地層が広がる。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  ga: {
    catchphrase: "赤道の森と大西洋が出会う国",
    introduction: "アフリカ中西部、大西洋に面する赤道付近の国。広い熱帯雨林が残り、ゴリラや森林性のゾウなど多様な生き物が暮らす。海岸、川、森林が連なる自然環境が特徴である。",
    basicInfo: {
      population: { display: "約254万人", statYear: 2024 },
      area: { km2: 267667, display: "約26.8万km²" },
      officialLanguages: ["フランス語(公用語)"],
      currencies: [{ name: "中央アフリカCFAフラン", code: "XAF" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "国土に広がる熱帯雨林と天然資源を表す。" },
        { color: "黄", text: "国土を横切る赤道と太陽を表す。" },
        { color: "青", text: "西側に広がる大西洋を表す。" },
        { text: "1960年の独立に伴って採用された三色旗で、自然と地理の特徴が色の組み合わせに表れている。" },
      ],
    },
    trivia: [
      "オクロ鉱山では、約20億年前に自然に生じた核分裂反応の痕跡が1972年に発見された。",
      "コンゴ盆地に広がる熱帯林の一部を有する。",
      "首都リーブルビルは、フランス語で「自由の街」という意味を持つ。",
    ],
    foodCulture: "ニェンブウェ・チキン(ヤシの実から作る濃厚なソースで鶏肉を煮込む料理)、キャッサバの葉の料理(キャッサバの葉を煮込む料理で、ガボン各地で親しまれる食材の一つ)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "イヴィンド国立公園", description: "熱帯林と川、滝がつくる生態系。", illustrationId: null },
      { name: "ロペ＝オカンダの生態系と残存文化的景観", description: "森林と草原に加え、人類の活動を示す遺跡が残る。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  cm: {
    catchphrase: "森からサバンナへ、アフリカの多彩な自然",
    introduction: "中央アフリカの西側に位置し、大西洋沿岸から熱帯雨林、高原、北部の乾燥地帯まで多彩な環境を持つ。言語や文化も多様で、アフリカの縮図と呼ばれることがある。",
    basicInfo: {
      population: { display: "約2,912万人", statYear: 2024 },
      area: { km2: 475440, display: "約47.5万km²" },
      officialLanguages: ["フランス語(公用語)", "英語(公用語)"],
      currencies: [{ name: "中央アフリカCFAフラン", code: "XAF" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "南部の豊かな森林と希望を表す。" },
        { color: "赤", text: "国家の統一を表す。" },
        { color: "黄", text: "太陽や幸福、北部に広がるサバンナを表す。" },
        { text: "中央に描かれる黄色の星は「統一の星」と呼ばれ、国のまとまりを象徴する。" },
        { text: "縦三色はフランス国旗と共通する構成で、色にはアフリカの連帯を示す汎アフリカ色が使われている。かつては緑の帯に二つの星が描かれていた。" },
      ],
    },
    trivia: [
      "フランス語と英語が公用語で、旧英領と旧仏領の歴史に関係する。",
      "大西洋沿岸近くには、カメルーン山という高い火山がそびえる。",
      "サッカー代表「不屈のライオン」は、1990年ワールドカップでアフリカ勢初の8強入りを果たした。",
    ],
    foodCulture: "ンドレ(苦味のある葉野菜を落花生のペーストなどと煮込む料理。肉やエビを加えることもある)、ポワソン・ブレゼ(魚を香辛料などで味付けして焼く料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ジャー動物保護区", description: "熱帯雨林に多様な動植物が暮らす。", illustrationId: null },
      { name: "サンガ川流域の三か国保護地域", description: "中央アフリカ共和国・コンゴ共和国と共有する熱帯林。", illustrationId: null },
      { name: "マンダラ山脈のディ・ギッド・ビィの文化的景観", description: "マンダラ山地に石造遺構が点在し、地域の人々の歴史や文化を伝える。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  kr: {
    catchphrase: "伝統と新しい文化が響き合う国",
    introduction: "朝鮮半島の南部に位置する国。山地が多く、三方を海に囲まれる。宮殿や寺院、ハングルなどの歴史文化と、音楽、映画、電子産業などの現代文化が共存している。",
    basicInfo: {
      population: { display: "約5,182万人", statYear: 2025 },
      area: { km2: 100000, display: "約10万km²" },
      officialLanguages: ["韓国語"],
      currencies: [{ name: "韓国ウォン", code: "KRW" }],
    },
    flagMeaning: {
      items: [
        { color: "白", text: "明るさ、純粋さ、平和を象徴する。" },
        { text: "中央の太極は赤(陽)と青(陰)からなり、異なる二つの力が調和し、万物が変化していくという思想を表す。" },
        { text: "四隅に配置された卦(け)にはそれぞれ意味があり、左上の乾(けん)は天、右下の坤(こん)は地、右上の坎(かん)は水、左下の離(り)は火を象徴する。" },
        { text: "1883年に朝鮮王朝の国旗として採用された。1949年に大韓民国の国旗として現在の規格が定められた。" },
      ],
    },
    trivia: [
      "ハングルは、15世紀、世宗の時代に作られた文字体系である。",
      "キムジャンは、冬に備えてキムチを作り分け合う文化で、2013年にユネスコ無形文化遺産に登録された。",
      "オンドルは、床下から部屋を暖める伝統的な暖房方式である。",
    ],
    foodCulture: "ビビンバ(ご飯に野菜や肉、卵などをのせ、混ぜて食べる料理)、キムチ(白菜や大根などの野菜を塩や調味料で発酵させた食品。唐辛子を使わない種類もある)、サムギョプサル(豚バラ肉を焼き、野菜などと一緒に食べる料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "昌徳宮", description: "自然の地形を生かして造られた王宮と庭園。", illustrationId: null },
      { name: "石窟庵と仏国寺", description: "新羅時代の仏教美術と建築を伝える。", illustrationId: null },
      { name: "済州火山島と溶岩洞窟群", description: "火山地形や溶岩洞窟が見られる。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  gm: {
    catchphrase: "大きな川に沿って伸びる細長い国",
    introduction: "西アフリカの大西洋岸にあり、ガンビア川に沿って東西に細長く広がる。海に面する西側を除き、周囲をセネガルに囲まれている。川は農業や漁業、生活に深く関わっている。",
    basicInfo: {
      population: { display: "約282万人", statYear: 2025 },
      area: { km2: 11300, display: "約1.1万km²" },
      officialLanguages: ["英語(公用語)"],
      currencies: [{ name: "ダラシ", code: "GMD" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "太陽とサバンナを表す。" },
        { color: "青", text: "国を東西に流れるガンビア川を表す。" },
        { color: "緑", text: "森林と農業を表す。" },
        { color: "白", text: "青い帯を上下から挟む細い線として配置され、平和と統一を象徴するとされる。この配置が、川沿いに細長く延びる国土を連想させる。" },
        { text: "1965年2月18日のイギリスからの独立時に採用された。" },
      ],
    },
    trivia: [
      "島国を除くアフリカ大陸本土の国の中で、最も面積が小さい国とされる。",
      "2月18日は、1965年にイギリスから独立したことを記念する独立記念日である。",
      "落花生は、ドモダなどの料理にも使われる、食文化と関わりの深い作物である。",
    ],
    foodCulture: "ドモダ(落花生のソースで肉や野菜を煮込み、ご飯と食べる料理)、ベナチン(米を魚や肉、野菜などと一緒に炊き込む料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "クンタ・キンテ島と関連遺跡群", description: "大西洋奴隷貿易の歴史を伝える。", illustrationId: null },
      { name: "セネガンビアのストーン・サークル", description: "セネガルと共有する、石柱を円形に並べた遺跡群。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  kh: {
    catchphrase: "アンコールの石塔とメコンの恵み",
    introduction: "東南アジアのインドシナ半島南部に位置する。かつてのクメール王朝が残したアンコール遺跡があり、メコン川とトンレサップ湖が暮らしや農業を支えている。",
    basicInfo: {
      population: { display: "約1,790万人", statYear: 2025 },
      area: { km2: 181035, display: "約18.1万km²" },
      officialLanguages: ["クメール語"],
      currencies: [{ name: "リエル", code: "KHR" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "国王・王室を表す。" },
        { color: "赤", text: "国家を表す。" },
        { color: "白", text: "宗教を表す。中央にはアンコール・ワットの寺院が描かれ、クメールの歴史と文化を伝える。" },
        { text: "1993年の王制復活に伴い、青・赤・白にアンコール・ワットを描く旗が再び使われるようになった。" },
      ],
    },
    trivia: [
      "国旗に描かれるアンコール・ワットは、世界遺産アンコールを構成する寺院の一つである。",
      "トンレサップ湖は雨季に水域が大きく広がり、漁業を支えている。",
      "クメール文字は、クメール語の表記に用いられる独自の文字体系である。",
    ],
    foodCulture: "フィッシュ・アモック(魚にココナッツミルクや香辛料を合わせ、伝統的にはバナナの葉などで包んで蒸す料理)、クイティウ(米麺を使った汁麺で、朝食としても親しまれる)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "アンコール", description: "クメール王朝の寺院や都市遺跡が広がる。", illustrationId: null },
      { name: "プレア・ヴィヒア寺院", description: "山地の崖近くに建つヒンドゥー教寺院。", illustrationId: null },
      { name: "コー・ケー：古代リンガプラの考古遺跡", description: "古代の王都跡で階段状の大型寺院などが残る。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  kp: {
    catchphrase: "山々と古都に朝鮮半島の歴史が残る国",
    introduction: "朝鮮半島の北部に位置し、中国、ロシア、韓国と陸上で接する。山地が多く、平壌や開城には歴史的な遺跡が残る。1948年に現在の国家体制が成立した。",
    basicInfo: {
      population: { display: "約2,663万人", statYear: 2026 },
      area: { km2: 120000, display: "約12万km²" },
      officialLanguages: ["朝鮮語"],
      currencies: [{ name: "北朝鮮ウォン", code: "KPW" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "帯の色として、革命の伝統を表すと説明される。" },
        { color: "白", text: "赤い帯を上下から挟む細い線の色で、純粋さ、強さ、尊厳を象徴するとされる。" },
        { color: "青", text: "主権、平和、友好を表すとされる。" },
        { text: "白い円の中には、社会主義を象徴する赤い五角の星が描かれている。" },
        { text: "1948年に採用された。" },
      ],
    },
    trivia: [
      "ルンギョンド5月1日競技場は、公式発表で15万人収容とされる世界有数の規模を誇る競技場である。",
      "開城は、かつて高麗王朝の都として栄えた都市である。",
    ],
    foodCulture: "平壌冷麺(そば粉などを使った麺を冷たい汁で食べる料理。平壌冷麺の食文化は2022年にユネスコ無形文化遺産に登録された)、平壌オンバン(ご飯に温かい汁をかけ、肉や緑豆のチヂミなどを添える料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "高句麗古墳群", description: "古墳の壁画などが高句麗の文化を伝える。", illustrationId: null },
      { name: "開城の歴史的建造物と遺跡群", description: "高麗王朝の歴史を示す建物や遺跡。", illustrationId: null },
      { name: "金剛山（海から望むダイヤモンドの山）", description: "山岳景観と歴史文化が一体となった遺産。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  mk: {
    catchphrase: "自由の太陽と湖が輝くバルカンの国",
    introduction: "バルカン半島の内陸に位置する山がちな国。アルバニアと共有するオフリド湖には豊かな自然が残り、周辺の街には教会などの歴史的建築物がある。",
    basicInfo: {
      population: { display: "約182万人", statYear: 2025 },
      area: { km2: 25713, display: "約2.6万km²" },
      officialLanguages: ["マケドニア語", "アルバニア語"],
      officialLanguagesNote: "アルバニア語は法令上、使用できる範囲がマケドニア語と異なる。",
      currencies: [{ name: "デナル", code: "MKD" }],
    },
    flagMeaning: {
      items: [
        { text: "赤と黄は、マケドニアに長く結び付いてきた色である。" },
        { text: "中心に描かれる、八本の光線を持つ太陽は「自由の太陽」と呼ばれ、国歌にも登場する。光線が旗の端まで伸びるデザインが特徴である。" },
        { text: "旧旗の太陽の図柄を巡るギリシャとの対立を経て、1995年に現在の旗に変更された。2019年の国名変更とは別の出来事である。" },
      ],
    },
    trivia: [
      "バルカン半島の内陸に位置する海のない国で、五つの国・地域と接している。",
      "「マザー・テレサ」として知られる修道女は、現在の首都スコピエで生まれた。",
      "2019年に、憲法上の国名を北マケドニア共和国へ変更した。",
    ],
    foodCulture: "タフチェ・グラフチェ(豆を土鍋などで焼き上げる料理)、アイヴァル(焼いた赤パプリカを中心に作るペーストで、パンなどと一緒に食べる。バルカン各地でも親しまれる)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "オフリド地域の自然・文化遺産", description: "湖と歴史的な街並みを含むアルバニアとの共有遺産。", illustrationId: null },
      { name: "カルパティア山脈などの古代・原生ブナ林", description: "欧州の複数国が共有する遺産で、北マケドニアの構成資産は2021年に追加された。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  gn: {
    catchphrase: "西アフリカの川を育む高原の国",
    introduction: "西アフリカの大西洋岸にあり、内陸にフータ・ジャロン高原が広がる。多くの河川の源流域を持ち、森林や山地には多様な生物が暮らす。アルミニウムの原料となるボーキサイトにも恵まれている。",
    basicInfo: {
      population: { display: "約1,475万人", statYear: 2024 },
      area: { km2: 245857, display: "約24.6万km²" },
      officialLanguages: ["国語とされる諸言語(公用語)", "フランス語(公用語・作業言語)"],
      officialLanguagesNote: "2025年憲法第5条に基づく。",
      currencies: [{ name: "ギニア・フラン", code: "GNF" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "独立のための犠牲や人々の労働を表すとされる。" },
        { color: "黄", text: "太陽、地下資源などの大地の豊かさ、公正さを表すとされる。" },
        { color: "緑", text: "豊かな植生と国の団結を表すとされる。" },
        { text: "1958年のフランスからの独立に結び付く汎アフリカ色の旗である。左から赤・黄・緑の順で、マリの旗とは赤と緑の配置が逆になっている。" },
      ],
    },
    trivia: [
      "フータ・ジャロン高原には、ガンビア川などの源流がある。",
      "ボーキサイトはアルミニウムの原料となる鉱石で、ギニアの重要な鉱産物である。",
      "国名が似ているギニアビサウ、赤道ギニア、パプアニューギニアとは、いずれも異なる国である。",
    ],
    foodCulture: "ご飯とソース(米は主要な主食で、肉や魚を使うほか、落花生や葉野菜などのソースを添えて食べる)、フォニオ(西アフリカの小粒の穀物。フータ・ジャロン高原でも栽培され、蒸して肉や野菜のソースと食べる)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ニンバ山厳正自然保護区", description: "コートジボワールと共有する山岳生態系。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  gw: {
    catchphrase: "島々とマングローブが広がる大西洋の国",
    introduction: "西アフリカの大西洋岸に位置する。沿岸にはマングローブ林やビジャゴス諸島が広がり、潮の満ち引きと深く関わる自然環境が特徴である。独立以前の歴史からポルトガル語が公用語となっている。",
    basicInfo: {
      population: { display: "約220万人", statYear: 2024 },
      area: { km2: 36125, display: "約3.6万km²" },
      officialLanguages: ["ポルトガル語(公用語)"],
      currencies: [{ name: "西アフリカCFAフラン", code: "XOF" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "独立闘争で流された血を表すとされる。" },
        { color: "黄", text: "太陽を表す。" },
        { color: "緑", text: "希望を表す。" },
        { color: "黒", text: "中央の星の色で、アフリカの連帯を象徴する。赤・黄・緑の汎アフリカ色と星の組み合わせは、ガーナ国旗の影響を受けている。" },
        { text: "1973年に独立を宣言し、1974年にポルトガルが独立を承認した。国旗は独立運動の歴史と結び付いている。" },
      ],
    },
    trivia: [
      "首都ビサウでは毎年、各地域の仮面が練り歩くカーニバルが開かれる。",
      "カシューナッツは、ギニアビサウの重要な農産物・輸出品である。",
    ],
    foodCulture: "カルド・デ・マンカーラ(落花生のソースで肉や魚を煮込み、米などと食べる料理)、カルド・デ・シャベウ(ヤシ油とオクラ、肉や魚などを使った煮込み料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ビジャゴス諸島の沿岸・海洋生態系（オマティ・ミンオ）", description: "島々、干潟、マングローブが連なる海域。アオウミガメなどの生き物の重要な生息地。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },

  // ---------------- 第6弾: 10か国(表示順52〜61) ----------------
  cy: {
    catchphrase: "地中海に浮かぶ、銅とオリーブの島",
    introduction: "地中海の東部に位置する島国。古くからヨーロッパとアジアを結ぶ交易の舞台となり、古代遺跡や山間の教会が残る。島は現在も南北に分断されている。",
    basicInfo: {
      population: { display: "約137万人", statYear: 2025 },
      area: { km2: 9251, display: "約0.9万km²" },
      officialLanguages: ["ギリシャ語", "トルコ語"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { color: "白", text: "白地に、銅色の島の輪郭とオリーブの枝を描いている。" },
        { text: "銅色の島の輪郭は、キプロス島の形と、古くから産出する銅を表す。" },
        { color: "緑", text: "交差する2本のオリーブの枝は平和の象徴とされる。" },
      ],
    },
    trivia: [
      "ニコシアには国連が管理する緩衝地帯があり、島の南北を隔てている。",
      "2004年にEUに加盟し、2008年にユーロを導入した。",
    ],
    foodCulture: "ハルーミ(加熱しても溶けにくく、焼いて食べられるチーズ)、スブラ(大きく切った肉を串に刺し、炭火で焼く料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "パフォス", description: "古代ローマ時代の邸宅跡に、神話などを描いた美しい床モザイクが残る。", illustrationId: null },
      { name: "トロードス地方の壁画教会群", description: "トロードス山地に点在する宗教建築に、ビザンツ時代以降の壁画が残る。", illustrationId: null },
      { name: "ヒロキティア", description: "紀元前7000年ごろから人々が暮らした新石器時代の集落跡。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  cu: {
    catchphrase: "カリブ海に響く、音楽と野球の国",
    introduction: "カリブ海に浮かぶ島国。スペインやアフリカに由来する文化が交わり、独自の音楽や踊りが育まれた。首都ハバナには歴史的な街並みが残る。",
    basicInfo: {
      population: { display: "約1,094万人", statYear: 2025 },
      area: { km2: 109884, display: "約11万km²" },
      officialLanguages: ["スペイン語"],
      currencies: [{ name: "キューバ・ペソ", code: "CUP" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "3本の青い帯は、植民地時代の西部・中部・東部の3地域を表すとされる。" },
        { color: "白", text: "2本の白い帯は純粋さと高潔さを表す。" },
        { color: "赤", text: "三角形は自由・平等・友愛への願いを込め、独立のために払われた犠牲を表す。" },
        { text: "赤い三角形の中に輝く白い一つ星は、自由を象徴する。" },
      ],
    },
    trivia: [
      "ハバナでは「アルメンドロネス」と呼ばれる年代物の車が今も街を走っている。",
      "国鳥トコロロは青・白・赤の羽を持ち、国旗の色に重なる。",
      "音楽と踊りが一体となったルンバは、2016年にUNESCO無形文化遺産に登録された。",
    ],
    foodCulture: "ロパ・ビエハ(ほぐした牛肉を野菜などと煮込む料理)、モロス・イ・クリスティアノス(米と黒豆を組み合わせた料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ハバナ旧市街とその要塞群", description: "16世紀初めに築かれた港町。歴史的な街並みと要塞が残る。", illustrationId: null },
      { name: "ビニャーレス渓谷", description: "石灰岩の山々がそびえ、タバコ栽培などの伝統的な農業が受け継がれる景観。", illustrationId: null },
      { name: "アレハンドロ・デ・フンボルト国立公園", description: "キューバ東部の山岳地帯に広がり、この島にしか生息しない動植物が多い。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  gr: {
    catchphrase: "神話とオリンピックのふるさと",
    introduction: "地中海沿岸に広がり、エーゲ海などに多くの島を持つ国。古代ギリシャの哲学、演劇、政治思想は後世に大きな影響を与えた。",
    basicInfo: {
      population: { display: "約1,041万人", statYear: 2025 },
      area: { km2: 131957, display: "約13.2万km²" },
      officialLanguages: ["現代ギリシャ語"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "空と海を表す。" },
        { color: "白", text: "独立を求める闘いの純粋さを表す。" },
        { text: "9本の横縞は、独立の標語「自由か死か」のギリシャ語の9音節を表すとされる。" },
        { text: "白い十字はキリスト教を象徴する。" },
      ],
    },
    trivia: [
      "古代の競技祭はオリンピアで行われ、1896年にはアテネで第1回近代オリンピックが開かれた。",
      "国歌のもとになった「自由への賛歌」は158連からなる長い詩で、国歌として毎回すべてを歌うわけではない。",
    ],
    foodCulture: "ムサカ(ナスやひき肉などを重ね、ソースをかけて焼く料理)、スブラキ(小さく切った肉を串に刺して焼く料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "アテネのアクロポリス", description: "古代ギリシャの文化を伝える丘の上の遺跡。パルテノン神殿などが残る。", illustrationId: null },
      { name: "オリンピアの考古遺跡", description: "古代オリンピックが行われた地。競技と信仰に関わる遺跡が残る。", illustrationId: null },
      { name: "メテオラ", description: "岩山の上に築かれた修道院群と、特徴的な自然景観が評価された複合遺産。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ki: {
    catchphrase: "太平洋に広がる、朝日の島々",
    introduction: "赤道付近の太平洋に島々が広がる国。多くの島が標高の低い環礁で、海は暮らしや食文化と深く結びついている。海面上昇への対応も重要な課題である。",
    basicInfo: {
      population: { display: "約13.6万人", statYear: 2025 },
      area: { km2: 730, display: "約730km²" },
      officialLanguages: ["キリバス語", "英語"],
      currencies: [{ name: "オーストラリア・ドル", code: "AUD" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "上半分の赤は空を表す。" },
        { text: "青と白の波は太平洋を表し、3本の白い波は3つの諸島を表すとされる。" },
        { color: "黄色", text: "赤道付近の太陽を表し、17本の光線はギルバート諸島の16島とバナバ島にちなむとされる。" },
        { text: "グンカンドリ(軍艦鳥)は、力や自由、伝統舞踊との関わりを表す。" },
      ],
    },
    trivia: [
      "ライン諸島はUTC+14を採用しており、世界でも特に早く新しい日を迎える地域の一つ。",
      "赤道と180度経線の両方をまたぐため、北・南・東・西の4つの半球に島々がある。",
    ],
    foodCulture: "ココナツクリームで魚を調理する料理や、湿地で育つ大型のタロイモの仲間「ババイ」が親しまれている。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "フェニックス諸島保護地域", description: "サンゴ礁や島々、海山を含む広大な海域。多様な海の生き物が暮らす。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  kg: {
    catchphrase: "天山山脈と遊牧文化の国",
    introduction: "中央アジアの内陸国。高い山々と草原が広がり、移動式住居ユルタなどの遊牧文化が受け継がれている。",
    basicInfo: {
      population: { display: "約734万人", statYear: 2025 },
      area: { km2: 198500, display: "約19.9万km²" },
      officialLanguages: ["キルギス語（国語）", "ロシア語（公用語）"],
      currencies: [{ name: "ソム", code: "KGS" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "勇気と勇敢さを象徴する。" },
        { color: "黄色", text: "太陽の40本の光線は、古くからの40部族の結束を表すとされる。" },
        { text: "中央の「トゥンドゥク」はユルタの屋根にある天窓を表し、人々の結びつきや共通のふるさとを象徴するとされる。" },
        { text: "2023年12月の法改正により、太陽の光線の形が波状から直線状に改められ、2024年1月に新しい国旗が正式に掲げられた。" },
      ],
    },
    trivia: [
      "英雄マナスと子孫の物語を語り継ぐ叙事詩は、UNESCO無形文化遺産に登録されている。",
      "イシク・クル湖は標高約1,600mの山間に広がる湖で、冬にも湖全体が凍りにくい。",
    ],
    foodCulture: "ベシュバルマク(ゆでた肉を切り分け、麺などと一緒に食べる料理)、クムス(馬の乳を発酵させた伝統的な飲み物)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "スライマン・トー聖山", description: "シルクロードの要衝オシュにそびえる、信仰の歴史を伝える聖なる山。", illustrationId: null },
      { name: "シルクロード：長安－天山回廊の交易路網", description: "古代の都市や交易の跡を残す、中国・カザフスタン・キルギスの共同登録遺産。", illustrationId: null },
      { name: "西天山", description: "中央アジアに広がる山岳地帯。カザフスタン・ウズベキスタンとの共同登録。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  gt: {
    catchphrase: "マヤ文明と色鮮やかな織物の国",
    introduction: "中央アメリカに位置し、火山や森林、マヤ文明の遺跡がある。現在も多くのマヤ系言語が使われ、地域ごとの織物や伝統文化が受け継がれている。",
    basicInfo: {
      population: { display: "約1,869万人", statYear: 2025 },
      area: { km2: 108889, display: "約10.9万km²" },
      officialLanguages: ["スペイン語（公用語）", "マヤ系言語など"],
      currencies: [{ name: "ケツァル", code: "GTQ" }],
    },
    flagMeaning: {
      items: [
        { color: "水色", text: "空や太平洋とカリブ海、正義・忠誠などを表す。" },
        { color: "白", text: "平和や純粋さ、誠実さなどを表す。" },
        { text: "国鳥ケツァルは、鮮やかな羽を持ち、自由の象徴とされる。" },
        { text: "中央の巻物は、1821年9月15日の独立を記念する。" },
        { text: "剣は正義と主権、銃は力、月桂樹は勝利を表すとされる。" },
      ],
    },
    trivia: [
      "国鳥ケツァルは、グアテマラの通貨の名前にもなっている。",
      "マリンバは木製の音板をたたいて演奏する楽器で、国の象徴の一つとされる。",
    ],
    foodCulture: "ペピアン(肉や野菜などを、香辛料や種子を使ったソースで煮込む料理)、タマル(トウモロコシなどの生地を葉で包み、蒸して作る料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ティカル国立公園", description: "マヤ文明の神殿や宮殿の遺跡と、多様な生き物が暮らす森林を守る複合遺産。", illustrationId: null },
      { name: "アンティグア・グアテマラ", description: "スペイン植民地時代の教会や街並みが残る歴史都市。", illustrationId: null },
      { name: "タカリク・アバフ国立考古公園", description: "古代の交易路に位置し、メソアメリカの文化交流を伝える考古遺跡。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  kw: {
    catchphrase: "砂漠とペルシャ湾を結ぶ国",
    introduction: "アラビア半島の北東に位置する国。海上交易や真珠採りの歴史があり、石油の開発によって経済が発展してきた。",
    basicInfo: {
      population: { display: "約487万人", statYear: 2025 },
      area: { km2: 17818, display: "約1.8万km²" },
      officialLanguages: ["アラビア語"],
      currencies: [{ name: "クウェート・ディナール", code: "KWD" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "豊かな土地を表すとされる。" },
        { color: "白", text: "正しい行いを表すとされる。" },
        { color: "赤", text: "剣や国を守るための犠牲を表すとされる。" },
        { color: "黒", text: "戦いを表すとされる。" },
        { text: "この4色の組み合わせは、アラブの詩にちなむとされる。" },
      ],
    },
    trivia: [
      "1938年にブルガン油田で石油が発見され、国の経済発展につながった。",
      "クウェート・タワーは街の象徴であると同時に、都市の給水設備の一部として建てられた。",
    ],
    foodCulture: "マチブース(香辛料で味付けした米を肉や魚と食べる料理)、ムタッバク・サマク(魚と香辛料入りの米を組み合わせた料理)。",
    heritageStatus: "none_confirmed",
    illustrationId: null,
    illustrations: { food: null },
  },
  gd: {
    catchphrase: "スパイスの香りが広がるカリブの島国",
    introduction: "カリブ海の南東部にある島国。ナツメグやカカオなどが栽培され、緑豊かな山地や海岸が広がる。",
    basicInfo: {
      population: { display: "約11.7万人", statYear: 2025 },
      area: { km2: 340, display: "約340km²" },
      officialLanguages: ["英語（公用語）", "クレオール語など"],
      currencies: [{ name: "東カリブ・ドル", code: "XCD" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "勇気と活力を表す。外枠には団結への願いも込められているとされる。" },
        { color: "黄色", text: "知恵や暖かさを表す。" },
        { color: "緑", text: "豊かな植物と農業を表す。" },
        { text: "7つの星のうち、外側の6つは6つの教区、中央の星は首都セントジョージズを表すとされる。" },
        { text: "ナツメグは名産の香辛料で、島の農業や「スパイスの島」という呼び名を象徴する。" },
      ],
    },
    trivia: [
      "グレナダ本島のほか、カリアク島やプチ・マルティニーク島を含む「三つの島からなる国」としても知られる。",
      "海中彫刻公園には海底に設置された作品があり、潜って鑑賞できる。",
    ],
    foodCulture: "オイルダウン(パンノキの実、肉や野菜などをココナツミルクで煮込む料理)、カラルー・スープ(カラルーと呼ばれる葉野菜を使ったスープ)。",
    heritageStatus: "none_confirmed",
    illustrationId: null,
    illustrations: { food: null },
  },
  hr: {
    catchphrase: "アドリア海に輝く城壁と島々",
    introduction: "アドリア海沿岸に位置し、歴史ある港町や多くの島々を持つ。内陸部には森林や湖が広がる。海岸部と内陸部で異なる風景や食文化が楽しめる。",
    basicInfo: {
      population: { display: "約388万人", statYear: 2025 },
      area: { km2: 56594, display: "約5.7万km²" },
      officialLanguages: ["クロアチア語"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { text: "赤・白・青の3色の横縞で構成される。" },
        { text: "中央の市松模様「シャホヴニツァ」は、赤と白の25マスからなる歴史的なクロアチアの紋章である。" },
        { text: "市松模様の上にある5つの小さな盾は、古いクロアチアの紋章、ドゥブロヴニク共和国、ダルマチア、イストリア、スラヴォニアを表すとされる。" },
        { text: "市松模様は15世紀末ごろから存在が確認されており、1990年に現在の国章として正式に採用された。" },
      ],
    },
    trivia: [
      "17世紀のクロアチア兵士が首に巻いた布が、現代のネクタイの起源の一つとされる。",
      "2023年に通貨がクーナからユーロに変わった。",
    ],
    foodCulture: "黒リゾット(イカ墨で米を黒く色づけた、アドリア海沿岸の料理)、ペカ(釣り鐘型のふたを使い、肉やタコなどを蒸し焼きにする伝統的な調理法・料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ドゥブロブニク旧市街", description: "アドリア海沿岸の歴史都市。城壁と歴史的な街並みが残る。", illustrationId: null },
      { name: "プリトヴィツェ湖群国立公園", description: "石灰質の堆積物がつくる段差を、水が流れ落ちる湖と滝の景観。", illustrationId: null },
      { name: "ディオクレティアヌス宮殿を含むスプリットの歴史的建造物群", description: "ローマ皇帝ディオクレティアヌスの宮殿と、その周辺に発展した歴史地区。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ke: {
    catchphrase: "野生動物と大地を駆ける国",
    introduction: "東アフリカに位置し、赤道をまたぐ国。サバンナ、高い山、インド洋に面した海岸など多様な自然が広がり、地域ごとの文化や言語も豊かである。",
    basicInfo: {
      population: { display: "約5,753万人", statYear: 2025 },
      area: { km2: 583000, display: "約58.3万km²" },
      officialLanguages: ["スワヒリ語", "英語"],
      currencies: [{ name: "ケニア・シリング", code: "KES" }],
    },
    flagMeaning: {
      items: [
        { color: "黒", text: "ケニアの人々を表す。" },
        { color: "赤", text: "独立のために払われた犠牲を表す。" },
        { color: "緑", text: "肥沃な土地を表す。" },
        { color: "白", text: "平和を表す。" },
        { text: "伝統的な盾と交差する2本の槍は、自由を守ることの象徴とされる。" },
      ],
    },
    trivia: [
      "世界で活躍する長距離ランナーを数多く輩出している。",
      "ナイロビ国立公園では、街の高層ビルを背景に野生動物が暮らす景色を見られることがある。",
    ],
    foodCulture: "ウガリ(トウモロコシ粉などを湯で練り、かために仕上げる主食)、ニャマ・チョマ(肉を焼いて食べる料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ケニア山国立公園／自然林", description: "ケニア山の高山景観と森林を守る遺産。高地には氷河がつくった小さな湖もある。", illustrationId: null },
      { name: "大地溝帯のケニア湖沼群", description: "大地溝帯にある3つの湖。フラミンゴなど多くの鳥類が集まる。", illustrationId: null },
      { name: "ラム旧市街", description: "アフリカ・アラビア・インドなどの文化が交わった、スワヒリ文化の歴史都市。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ci: {
    catchphrase: "カカオの実が育つ西アフリカの大地",
    introduction:
      "ギニア湾に面する西アフリカの国。南部には熱帯林が、北部にはサバンナが広がる。世界有数のカカオ生産国として知られる。",
    basicInfo: {
      population: { display: "約3,271万人", statYear: 2025 },
      area: { km2: 322462, display: "約32.2万km²" },
      officialLanguages: ["フランス語(公用語)", "各民族語"],
      currencies: [{ name: "西アフリカCFAフラン", code: "XOF" }],
    },
    flagMeaning: {
      items: [
        { color: "オレンジ", text: "豊かな大地と、解放を求めた人々の闘いを表す。" },
        { color: "白", text: "法と正義に基づく平和を表す。" },
        { color: "緑", text: "希望と、よりよい未来への確信を表す。" },
      ],
    },
    trivia: [
      "フランス語の国名は「象牙海岸」を意味し、かつての象牙交易に由来する。",
      "アイルランドの国旗は左から緑・白・オレンジ色で、コートジボワールとは逆の配色になっており、旗を見分ける手がかりになる。",
    ],
    foodCulture:
      "アチェケ(発酵させたキャッサバを粒状にし、蒸して食べる主食。製造技術は2024年にUNESCO無形文化遺産に登録された)、アロコ(熟したプランテンを揚げた料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "グラン・バッサムの歴史都市", description: "植民地期の街並みと建築が残る港町。", illustrationId: null },
      { name: "タイ国立公園", description: "西アフリカの熱帯雨林が残り、多様な霊長類が暮らす。", illustrationId: null },
      { name: "コモエ国立公園", description: "サバンナと森林が広がる大規模な自然保護区。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  cr: {
    catchphrase: "二つの海に抱かれた緑と平和の国",
    introduction:
      "太平洋とカリブ海に面する中米の国。火山や熱帯林があり、野生動物の保護や自然を生かした観光が盛ん。",
    basicInfo: {
      population: { display: "約521万人", statYear: 2023 },
      area: { km2: 51100, display: "約5.1万km²" },
      officialLanguages: ["スペイン語"],
      currencies: [{ name: "コスタリカ・コロン", code: "CRC" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "国を覆う空を表す。" },
        { color: "白", text: "平和を表す。" },
        { color: "赤", text: "自由のために命を落とした人々の血を表す。" },
        {
          text:
            "1848年に制定された、中央の赤い帯が他の帯の2倍の幅を持つ横五帯の旗で、国章入りの旗とは法令上の用途が異なる。",
        },
      ],
    },
    trivia: [
      "1948年に軍を廃止し、1949年の憲法で恒久的な軍隊の保持を禁じた。",
      "「プラ・ビダ」は直訳すると「純粋な人生」を意味し、挨拶や喜びを表す日常の言葉として使われている。",
    ],
    foodCulture:
      "ガジョ・ピント(米と豆を炒め合わせる定番の朝食)、カサード(米・豆・肉や魚・野菜などを一皿に盛る定食)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ディキスの石球のある先コロンブス期首長制集落群", description: "大きな石球が残る先住民社会の遺跡。", illustrationId: null },
      { name: "ココ島国立公園", description: "沖合の島と周囲の海に多様な海洋生物が生息する。", illustrationId: null },
      { name: "グアナカステ保全地域", description: "乾燥林から熱帯林まで多様な生態系を保護する。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  xk: {
    catchphrase: "山々に囲まれたバルカンの文化の交差点",
    introduction:
      "バルカン半島の内陸に位置し、山岳地帯と盆地が広がる。2008年に独立を宣言し、日本は国家承認しているが、承認をめぐる立場は国によって異なる。",
    basicInfo: {
      population: { display: "約160万人", statYear: 2024 },
      area: { km2: 10908, display: "約1.1万km²" },
      officialLanguages: ["アルバニア語(公用語)", "セルビア語(公用語)"],
      officialLanguagesNote: "自治体によっては、他の言語も公的に使用される。",
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "欧州とのつながりを表すという一般的な解釈がある。" },
        { text: "金色のコソボの地図は、国の地理的な輪郭を描く。" },
        {
          color: "白",
          text:
            "6つの星は、アルバニア系・セルビア系・ボシュニャク系・トルコ系・ロマ系(関連する共同体を含む)・ゴラニ系などの主要な民族共同体を象徴すると説明される。",
        },
      ],
    },
    trivia: [
      "海に面しておらず、アルバニア、北マケドニア、モンテネグロ、セルビアと国境を接する内陸国である。",
      "EU加盟国ではないが、EUとの通貨協定を結ばないままユーロを国内通貨として使用している。",
    ],
    foodCulture:
      "フリヤ(薄い生地を何層にも重ねて焼く料理)、ピテ(チーズやほうれん草などを薄い生地で包んで焼く料理)。",
    heritageStatus: "listed",
    heritageSites: [
      {
        name: "コソボの中世建造物群",
        description:
          "4つの修道院・教会に中世の宗教建築や壁画が残る。所在地に基づく掲載で、UNESCO上の登録国はセルビア。",
        illustrationId: null,
      },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  km: {
    catchphrase: "インド洋に浮かぶ香りと火山の島々",
    introduction:
      "アフリカ大陸とマダガスカルの間にある島国。火山がつくった地形と、アフリカ・アラブなどの文化が交わる歴史を持つ。掲載する面積はマヨット島を除いたもので、コモロが帰属を主張するマヨット島は現在フランスの施政下にある。",
    basicInfo: {
      population: { display: "約86万人", statYear: 2024 },
      area: { km2: 1862, display: "約1,862km²" },
      officialLanguages: ["コモロ語", "アラビア語", "フランス語(公用語)"],
      currencies: [{ name: "コモロ・フラン", code: "KMF" }],
    },
    flagMeaning: {
      items: [
        { color: "黄", text: "一般的な解釈では、モヘリ島を表すとされる。" },
        { color: "白", text: "一般的な解釈では、マヨット島を表すとされる。" },
        { color: "赤", text: "一般的な解釈では、アンジュアン島を表すとされる。" },
        { color: "青", text: "一般的な解釈では、グランドコモロ島を表すとされる。" },
        {
          text:
            "4色と4島の対応は公式に定められたものではなく、一般的な解釈に基づく。マヨットは現在フランスの施政下にあり、帰属をめぐる立場は国によって異なる。",
        },
        { color: "緑", text: "白い三日月とともに、イスラム教の伝統的な象徴を表す。" },
        { color: "白", text: "4つの星は諸島の4島を象徴する。" },
      ],
    },
    trivia: [
      "イランイランの花から採れる精油は香水の原料として用いられている。",
      "グランドコモロ島には活動的なカルタラ火山がある。",
    ],
    foodCulture:
      "ランゴースト・ア・ラ・ヴァニーユ(ロブスターにバニラ風味のソースを合わせる料理)、マタバ(キャッサバの葉をココナッツミルクなどで煮る料理)。",
    heritageStatus: "listed",
    heritageSites: [
      {
        name: "コモロの歴史的スルタン国のメディナ(旧市街)群(仮訳)",
        description:
          "グランドコモロ島4件・アンジュアン島2件、計6つの旧市街から成る連続資産。インド洋の交易を背景に、アフリカやアラブ世界などの文化が交わった歴史を伝える。2026年登録、コモロにとって初の世界遺産。",
        illustrationId: null,
      },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  co: {
    catchphrase: "アンデスと二つの海が織りなす大地",
    introduction:
      "南アメリカ北西部にあり、太平洋とカリブ海に面する。アンデス山脈、アマゾンの森林、海岸など、多様な自然と文化が見られる。",
    basicInfo: {
      population: { display: "約5,342万人", statYear: 2025 },
      area: { km2: 1139000, display: "約113.9万km²" },
      officialLanguages: ["スペイン語(公用語)", "先住民の言語など"],
      currencies: [{ name: "コロンビア・ペソ", code: "COP" }],
    },
    flagMeaning: {
      items: [
        { color: "黄", text: "豊かな大地や資源、主権・調和・正義を表す。" },
        { color: "青", text: "太平洋とカリブ海、海を通じた他国との交流を表す。" },
        { color: "赤", text: "生命を支える血を表し、愛・力・進歩を象徴する。" },
        {
          text:
            "1861年に採用された、黄色が上半分を占める三色旗で、エクアドルやベネズエラの国旗と歴史的なつながりを持つ。",
        },
      ],
    },
    trivia: [
      "国名は、探検家クリストファー・コロンブスの名に由来する。",
      "良質なエメラルドの産地として知られている。",
    ],
    foodCulture:
      "アレパ(トウモロコシ粉などで作った丸いパン状の食べ物)、バンデハ・パイサ(アンティオキア地方を代表する料理。米、豆、肉、卵、アボカドなどを大皿に盛り合わせる)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "カルタヘナの港、要塞、建造物群", description: "カリブ海交易の拠点として発展した城壁都市。", illustrationId: null },
      { name: "コロンビアのコーヒー産地の文化的景観", description: "山地のコーヒー栽培と集落の景観が残る。", illustrationId: null },
      { name: "チリビケテ国立公園―ジャガーのマロカ", description: "熱帯林や卓状の山、岩壁画を含む自然・文化の遺産。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  cg: {
    catchphrase: "大河と熱帯林がつなぐ赤道の国",
    introduction:
      "中央アフリカに位置し、大西洋に面する。コンゴ盆地の熱帯林と、コンゴ川をはじめとする河川が国土の自然を形づくる。",
    basicInfo: {
      population: { display: "約633万人", statYear: 2024 },
      area: { km2: 342000, display: "約34.2万km²" },
      officialLanguages: ["フランス語(公用語)", "リンガラ語・キトゥバ語(国語)"],
      currencies: [{ name: "中央アフリカCFAフラン", code: "XAF" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "豊かな森林と農業を表す。" },
        { color: "黄", text: "友情と人々の気高さを表す。" },
        { color: "赤", text: "独立のための闘いで流された血を象徴する。" },
        {
          text:
            "1959年に採用され、社会主義体制期には別の旗に変更されたが、1991年に復活した。汎アフリカ色を斜めに配する。",
        },
      ],
    },
    trivia: [
      "大西洋岸の港湾都市ポワントノワールは、国の重要な貿易拠点となっている。",
      "首都ブラザビルは、コンゴ川を挟んで隣国コンゴ民主共和国の首都キンシャサと向かい合う。",
    ],
    foodCulture:
      "サカサカ(キャッサバの葉を煮込んで食べる料理)、プーレ・モアンベ(鶏肉をアブラヤシの実を使ったソースで煮込む料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "サンガ川流域の三か国保護区", description: "カメルーン、中央アフリカ共和国と共同で保護する森林地帯。", illustrationId: null },
      { name: "オザラ・コクア森林地帯", description: "熱帯林と湿地にゴリラなど多様な生物が生息する。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  cd: {
    catchphrase: "アフリカの奥深くに広がる巨大な森",
    introduction:
      "中央アフリカの広大な国。コンゴ川流域の熱帯林と、東部の山地・湖など多様な自然があり、銅やコバルトなどの鉱物資源にも恵まれる。",
    basicInfo: {
      population: { display: "約1億928万人", statYear: 2024 },
      area: { km2: 2345000, display: "約234.5万km²" },
      officialLanguages: ["フランス語(公用語)", "リンガラ語・スワヒリ語・チルバ語・キコンゴ語(国語)"],
      currencies: [{ name: "コンゴ・フラン", code: "CDF" }],
    },
    flagMeaning: {
      items: [
        {
          text:
            "2006年の憲法第1条で、水色の地に黄色い星、黄色で縁取られた赤い斜め帯を描く図柄が定められている。",
        },
        { color: "水色", text: "平和を表すとされる。" },
        { color: "赤", text: "独立などのために流された血を表すとされる。" },
        { color: "黄", text: "国の豊かさを表すとされる。" },
        {
          text:
            "黄色い星は国の明るい未来を表すとされる。これらの色・図形の意味は憲法に規定がなく、一般的な解釈にとどまる。",
        },
      ],
    },
    trivia: [
      "1971年から1997年までは「ザイール」という国名だった。",
      "充電式電池などにも使われるコバルトの世界的な主要産地である。",
    ],
    foodCulture:
      "フフ(キャッサバ粉やトウモロコシ粉などを練り、煮込み料理と食べる主食)、リボケ(魚などを葉で包んで蒸し焼きにする料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ヴィルンガ国立公園", description: "火山や山岳林などがあり、マウンテンゴリラも生息する。", illustrationId: null },
      { name: "サロンガ国立公園", description: "コンゴ盆地の広大な熱帯雨林を保護する。", illustrationId: null },
      { name: "オカピ野生生物保護区", description: "森林に暮らすオカピなどを守る保護区。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  sa: {
    catchphrase: "砂漠とオアシスに刻まれたアラビアの歴史",
    introduction:
      "アラビア半島の大部分を占める国。広大な砂漠とオアシス、紅海沿岸の都市があり、イスラム教の聖地メッカとメディナを擁する。",
    basicInfo: {
      population: { display: "約3,530万人", statYear: 2024 },
      area: { km2: 2150000, display: "約215万km²" },
      officialLanguages: ["アラビア語(公用語)"],
      currencies: [{ name: "サウジ・リヤル", code: "SAR" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "イスラムの伝統と結び付く色。" },
        {
          text:
            "白いアラビア文字は「シャハーダ」という信仰告白で、「神はアッラーのほかになく、ムハンマドはアッラーの使徒である」という意味を持つ。",
        },
        {
          text:
            "白い剣は、力・尊厳・知恵などを象徴すると国営通信は説明している。柄を右、切っ先を左に向けて描かれ、文字の読み方向と同じく、表裏どちらから見ても正しい向きで表示される。",
        },
      ],
    },
    trivia: [
      "3月11日は国旗の日で、1937年の国旗承認を記念している。",
      "アラビア半島南部には、周辺国にもまたがる巨大な砂の砂漠「ルブアルハリ砂漠」が広がる。",
    ],
    foodCulture:
      "カブサ(米に肉や香辛料を合わせて炊き上げる料理)、ジャリーシュ(粗く砕いた小麦を柔らかく煮込む料理。2023年にサウジアラビアの国民料理に選ばれた)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ヘグラの考古遺跡(マダイン・サーレハ)", description: "岩山を削って造られたナバテア人の墓が残る。", illustrationId: null },
      { name: "ディルイーヤのトゥライフ地区", description: "サウード王朝の歴史を伝える日干しれんがの街並み。", illustrationId: null },
      { name: "歴史都市ジッダ：メッカへの玄関口", description: "紅海の交易と巡礼の歴史を伝える港町。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ws: {
    catchphrase: "南十字星の下に広がるポリネシアの島々",
    introduction:
      "南太平洋のポリネシアにある島国。ウポル島とサバイイ島を中心に、火山地形やサンゴ礁、伝統的な共同体の文化が見られる。",
    basicInfo: {
      population: { display: "約21.8万人", statYear: 2024 },
      area: { km2: 2830, display: "約2,830km²" },
      officialLanguages: ["サモア語", "英語(公用語)"],
      currencies: [{ name: "タラ", code: "WST" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "勇気を表す。サモアの伝統色でもある。" },
        { color: "青", text: "自由を表すとされる。" },
        { color: "白", text: "5つの星は南十字座を表し、南半球の国々の旗にも見られる図柄である。" },
        { text: "独立日である1962年1月1日に正式採用されたとサモア政府は説明している。" },
      ],
    },
    trivia: [
      "2011年末に日付変更線の西側へ移り、12月30日が暦から飛ばされた。",
      "ラグビーの人気が高く、代表チームは「マヌ・サモア」と呼ばれている。",
    ],
    foodCulture:
      "パルサミ(タロイモの葉でココナッツクリームなどを包んで加熱する料理)、オカ(生魚をココナッツクリームや柑橘果汁などで和える料理)。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },
  st: {
    catchphrase: "赤道近くに浮かぶ二つの緑の島",
    introduction:
      "アフリカ西岸沖のギニア湾に位置する島国。サントメ島とプリンシペ島を中心に熱帯林と火山地形が広がり、ポルトガル語圏の文化を持つ。",
    basicInfo: {
      population: { display: "約23.6万人", statYear: 2024 },
      area: { km2: 1001, display: "約1,001km²" },
      officialLanguages: ["ポルトガル語"],
      currencies: [{ name: "ドブラ", code: "STN" }],
    },
    flagMeaning: {
      items: [
        { text: "緑・黄・赤はアフリカの解放運動に結び付く汎アフリカ色である。" },
        { color: "緑", text: "豊かな植生を表すとされる。" },
        {
          color: "黄",
          text:
            "資料によって解釈が分かれ、主要な農産物であるカカオ、または太陽を表すなどと説明される。",
        },
        { color: "赤", text: "三角形は平等を、赤は独立のための闘いを表す。" },
        { color: "黒", text: "2つの星はサントメ島とプリンシペ島を象徴する。" },
      ],
    },
    trivia: [
      "サントメ島の南に浮かぶロラス島を赤道が通っている。",
      "島々には、世界のほかの地域には自然分布しない固有の鳥が生息している。",
    ],
    foodCulture:
      "カルル(魚や肉を葉物野菜などと煮込む伝統料理。燻製魚を使うこともある)、パンノキの実と塩漬け魚(島の伝統料理)。",
    heritageStatus: "listed",
    heritageSites: [
      {
        name: "サントメ・プリンシペのロサス(農園群):植民地農業制度と強制移住(仮訳)",
        description:
          "モンテ・カフェ、アグア・イゼ等、二つの島に点在する6つの農園から成る連続資産。植民地農業と強制的な移住・労働の歴史を伝える。2026年登録、同国にとって初の世界遺産。",
        illustrationId: null,
      },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  zm: {
    catchphrase: "大地を潤す大河と、空を舞うワシ",
    introduction:
      "アフリカ南部にある内陸国。ザンベジ川が流れ、広い草原や森林には多くの野生動物が暮らす。銅の産出でも知られ、1964年にイギリスから独立した。",
    basicInfo: {
      population: { display: "約2,131万人", statYear: 2024 },
      area: { km2: 752610, display: "約75.3万km²" },
      officialLanguages: ["英語(公用語)", "ベンバ語・ニャンジャ語・トンガ語など"],
      currencies: [{ name: "ザンビア・クワチャ", code: "ZMW" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "国土を広く覆う緑は、森林や草原などの自然資源を表す。" },
        { color: "赤", text: "独立と自由を求めた闘いを表す。" },
        { color: "黒", text: "ザンビアの人々を表す。" },
        { color: "オレンジ", text: "銅をはじめとする豊かな鉱物資源を表す。" },
        { text: "サンショクウミワシが翼を広げて飛ぶ姿を描き、困難を乗り越える力を表すとされる。" },
        { text: "1964年の独立時に採用され、1996年に緑の色合いとワシの図案が調整された。" },
      ],
    },
    trivia: [
      "ビクトリアの滝はジンバブエとの国境にあり、現地名モシ・オ・トゥニャは「雷鳴のとどろく水煙」を意味する。",
      "北部のカッパーベルトには銅鉱山が集まる。国旗のオレンジ色が表す鉱物資源は、国の産業とも深く結び付いている。",
      "ワシと三色の縦帯が、旗ざおとは反対側にあるのが特徴。左右の配置も国旗クイズの手掛かりになる。",
    ],
    foodCulture:
      "ンシマ(トウモロコシの粉を湯で練った主食。地域によってはキャッサバの粉も使い、肉や野菜のおかずと食べる)。",
    heritageStatus: "listed",
    heritageSites: [
      {
        name: "モシ・オ・トゥニャ/ビクトリアの滝",
        description: "ザンベジ川が深い渓谷へ流れ落ちる巨大な滝。大量の水しぶきが上がり、ザンビアとジンバブエが共有する自然遺産。",
        illustrationId: null,
      },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  sm: {
    catchphrase: "山の上に続く、小さな自由の共和国",
    introduction:
      "イタリアに囲まれた小さな内陸国。ティターノ山の城塞と歴史ある街並みが特徴で、古くから共和制と独立を守ってきた国として知られる。",
    basicInfo: {
      population: { display: "約3.4万人", statYear: 2025 },
      area: { km2: 61.2, display: "約61.2km²" },
      officialLanguages: ["イタリア語"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { color: "白", text: "上半分の白は、下半分の水色と対になり、中央に国章が置かれる。" },
        {
          color: "水色",
          text: "下半分の水色は、白とともに共和国の旗を形づくる。色の意味を公式に定めた規定は確認できておらず、配色の説明にとどめる。",
        },
        { text: "国章にはティターノ山の三つの塔が描かれ、山上の城塞が共和国を守ってきた歴史を伝える。" },
        { text: "盾を月桂樹とオークの枝が囲み、上にある王冠は国の主権を象徴する(君主の存在を示すものではない)。" },
        { text: "国章の帯に記された「LIBERTAS」はラテン語で「自由」を意味する。" },
      ],
    },
    trivia: [
      "建国の伝承では、301年に石工マリーノが共同体を築いたとされる。",
      "国を代表する元首「執政」は同時に2人。任期は半年で、定期的に交代する。",
      "面積は約61km²で、東京都世田谷区と同程度。イタリアに囲まれているが、独立した国である。",
    ],
    foodCulture:
      "ピアディーナ(薄いパンにチーズや肉などを挟む、周辺のイタリア地方とも共通する料理)、トルタ・トレ・モンティ(円形のウエハースにココアとヘーゼルナッツのクリームを重ねた菓子。名前は三つの山にちなむ)。",
    heritageStatus: "listed",
    heritageSites: [
      {
        name: "サンマリノ歴史地区とティターノ山",
        description: "山上の城塞、塔、歴史的な街並みが小さな共和国の歩みを伝える。2008年登録。",
        illustrationId: null,
      },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  sl: {
    catchphrase: "獅子の山と、緑豊かな熱帯の森",
    introduction:
      "西アフリカの大西洋沿岸にある国。山地や熱帯林、海岸が広がる。首都フリータウンは、奴隷制から解放された人々が移住した歴史と深い関わりを持つ。",
    basicInfo: {
      population: { display: "約881万人", statYear: 2025 },
      area: { km2: 71740, display: "約7.2万km²" },
      officialLanguages: ["英語(公用語)", "クリオ語・メンデ語・テムネ語など"],
      currencies: [{ name: "レオン", code: "SLE" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "農業や山々、豊かな自然資源を表す。" },
        { color: "白", text: "人々の団結と正義を表す。" },
        { color: "青", text: "大西洋と首都フリータウンの天然の港を表す。" },
        { text: "緑・白・青を同じ幅で並べた旗で、1961年の独立時に採用された。" },
      ],
    },
    trivia: [
      "国名はポルトガル語の「獅子の山」に由来するとされる。",
      "クリオ語は異なる言語を話す人々の間でも広く使われる。",
      "2025年、ゴラ・ティワイ複合地域が国内初の世界遺産となった。",
    ],
    foodCulture:
      "カサバ・リーフ(キャッサバの葉を魚や肉、油などと煮込み、ご飯と食べる料理)、グラウンドナッツ・シチュー(ピーナッツを使った濃厚な煮込み料理)。",
    heritageStatus: "listed",
    heritageSites: [
      {
        name: "ゴラ・ティワイ複合地域",
        description: "ゴラ熱帯雨林国立公園とティワイ島野生生物保護区からなる自然遺産。貴重な西アフリカの熱帯林が残り、霊長類など多くの動物が生息する。2025年登録、国内初の世界遺産。",
        illustrationId: null,
      },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  dj: {
    catchphrase: "紅海への玄関口、塩の湖が輝く国",
    introduction:
      "アフリカ東部の「アフリカの角」にある小国。紅海とアデン湾を結ぶ航路に近く、港が重要な役割を担う。乾燥した大地には塩湖や火山性の地形が広がる。",
    basicInfo: {
      population: { display: "約117万人", statYear: 2024 },
      area: { km2: 23200, display: "約2.3万km²" },
      officialLanguages: ["アラビア語・フランス語(公用語)", "ソマリ語・アファル語など"],
      currencies: [{ name: "ジブチ・フラン", code: "DJF" }],
    },
    flagMeaning: {
      items: [
        { color: "水色", text: "海や空、イッサ系ソマリの人々を表すとされる。" },
        { color: "緑", text: "大地とアファルの人々を表すとされる。" },
        { color: "白", text: "三角形の白は平和を表すとされる。" },
        { color: "赤", text: "白い三角形の中の赤い五角の星で、独立への闘いと国民の団結を表すとされる。" },
        { text: "1977年のフランスからの独立時に国旗となった。" },
      ],
    },
    trivia: [
      "アッサル湖は海面より約155mも低い場所にあり、塩分が非常に濃い。湖の周囲には白い塩の層が広がる。",
      "紅海の入口に近い港は、海を持たないエチオピアの物流にも重要。",
    ],
    foodCulture:
      "スコウデカリス(肉と米をクミンやカルダモンなどの香辛料で炊く料理。アフリカの角と周辺地域の食文化を感じられる)、ラホー(発酵させた生地を片面から焼く薄いパン。表面に小さな穴ができ、煮込み料理などと食べる)。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },
  jm: {
    catchphrase: "音楽と疾走する風、カリブの島",
    introduction:
      "カリブ海の島国。海岸と緑豊かな山地に恵まれ、レゲエ音楽や陸上競技を通して世界に独自の文化を発信している。1962年にイギリスから独立した。",
    basicInfo: {
      population: { display: "約283.9万人", statYear: 2024 },
      area: { km2: 10990, display: "約1.1万km²" },
      officialLanguages: ["英語(公用語)", "ジャマイカ・クレオール語"],
      currencies: [{ name: "ジャマイカ・ドル", code: "JMD" }],
    },
    flagMeaning: {
      items: [
        { color: "黒", text: "現在の政府の説明では、人々の強さと創造力を表す。かつての「苦難」という説明とは区別される。" },
        { color: "金色", text: "太陽の光の美しさと国の豊かさを表す。" },
        { color: "緑", text: "希望と農業資源を表す。" },
        { text: "金色の斜め十字が旗を四つの三角形に分け、上下が緑、左右が黒になる。" },
        { text: "1962年8月6日の独立日に初めて掲げられた。斜め十字の意匠は他の三色旗と見分ける手掛かりになる。" },
      ],
    },
    trivia: [
      "赤・白・青のいずれも使わない国旗として知られる。",
      "レゲエはジャマイカで発展し、2018年にUNESCO無形文化遺産に登録された。",
      "ブルーマウンテン地域では香り高いコーヒーが栽培される。",
    ],
    foodCulture:
      "ジャークチキン(唐辛子やオールスパイスなどで味付けした鶏肉を焼く料理)、アキー・アンド・ソルトフィッシュ(アキーの熟した果実の食用部分と塩漬けのタラなどを調理する、ジャマイカの代表的な国民食)。",
    heritageStatus: "listed",
    heritageSites: [
      {
        name: "ブルー・アンド・ジョン・クロウ・マウンテンズ",
        description: "固有の動植物が暮らす山地と、自由を求めて移住したマルーンの人々の歴史が評価された複合遺産。",
        illustrationId: null,
      },
      {
        name: "17世紀のポート・ロイヤルの考古遺跡群",
        description: "17世紀に栄えた港町の遺跡。1692年の地震で一部が海中に沈み、当時の暮らしを伝える。2025年登録。",
        illustrationId: null,
      },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ge: {
    catchphrase: "五つの十字が語る、コーカサスの歴史",
    introduction:
      "黒海に面し、コーカサス山脈の南側に位置する国。古い教会や山岳集落、独自の文字、長いワイン造りの伝統などが特色である。",
    basicInfo: {
      population: { display: "約380万人", statYear: 2025 },
      area: { km2: 69700, display: "約7万km²" },
      officialLanguages: ["ジョージア語(公用語)", "アブハズ語(アブハジア自治共和国で憲法上の公用語)"],
      currencies: [{ name: "ラリ", code: "GEL" }],
    },
    flagMeaning: {
      items: [
        { color: "白", text: "白い地の上に五つの赤い十字を配した、古いキリスト教文化を感じさせる意匠。" },
        { color: "赤", text: "中央の大きな十字と四つの小さな十字は、すべて同じ赤で描かれる。" },
        { text: "中央で四辺に達する大きな十字は、キリスト教文化との歴史的な関係がある。" },
        { text: "大きな十字で分けられた四つの区画に、それぞれボルヌル・カツフリと呼ばれる形の十字が一つずつ描かれる。" },
        { text: "中世の意匠に関係する五十字旗が2004年に国旗として採用された。" },
      ],
    },
    trivia: [
      "ジョージア文字には歴史的に三つの書体があり、その文化は2016年にUNESCO無形文化遺産に登録された。",
      "卵形の土器クヴェヴリを地中に埋めて行う伝統的なワイン造りは、2013年にUNESCO無形文化遺産に登録された。",
      "日本では2015年4月22日から、国名の呼び方がグルジアからジョージアに変更された。",
    ],
    foodCulture:
      "ハチャプリ(チーズ入りのパン。舟形に卵をのせる種類もある)、ヒンカリ(肉などを生地で包み、ゆでる大きな包み料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ムツヘタの歴史的建造物群", description: "古都に残る教会などがジョージアのキリスト教文化の歴史を伝える。", illustrationId: null },
      { name: "上スヴァネティ", description: "コーカサスの山岳集落に石造りの防御塔と伝統的な住居が残る。", illustrationId: null },
      { name: "コルキスの雨林と湿地", description: "黒海沿岸の湿潤な森林と湿地に、多様な動植物が暮らす。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  sy: {
    catchphrase: "古代文明が交差する、歴史の大地",
    introduction:
      "西アジアに位置し、地中海沿岸から内陸の乾燥地帯まで広がる。ダマスカスやアレッポなどには古くから都市が発展し、交易や文化交流の歴史が刻まれている。長年の紛争による文化財の被害からの保全も課題となっている。",
    basicInfo: {
      population: { display: "約2,562万人", statYear: 2025 },
      area: { km2: 187000, display: "約18.7万km²" },
      officialLanguages: ["アラビア語(公用語)", "クルド語(2026年に国の言語として承認)"],
      currencies: [{ name: "シリア・ポンド", code: "SYP" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "上段の緑は、白・黒・赤とともにアラブの国旗に多く見られる歴史的な配色の一つ。" },
        { color: "白", text: "中央の白い帯には、赤い星が横一列に並ぶ。" },
        { color: "黒", text: "下段は黒。緑・白・黒を等しい幅で重ねる三色旗になっている。" },
        {
          color: "赤",
          text: "白い帯の上に赤い五角の星が三つ並ぶ。星の由来には複数の説明があり、現在の暫定憲法宣言では個々の意味を定めていない。",
        },
        {
          text: "独立期に由来する緑・白・黒と赤い星三つの旗で、2025年3月13日の暫定憲法宣言第6条で規定された。旧旗は上段が赤で緑の星二つだった。",
        },
      ],
    },
    trivia: [
      "ダマスカスの旧市街には、歴史あるイスラム建築のウマイヤ・モスクが残る。",
      "2026年1月、旧100シリア・ポンドを新1シリア・ポンドとする通貨切替が始まった。通貨コードはSYPのまま。",
      "国内の世界遺産6件は2013年に危機遺産に登録され、2026年の世界遺産委員会でも継続が確認された。",
    ],
    foodCulture:
      "キッベ(ひき肉とひき割り小麦などを混ぜ、焼いたり揚げたりする料理)、ファッテ(パン、ひよこ豆、ヨーグルトなどを組み合わせる料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "古代都市ダマスカス", description: "旧市街にはイスラム建築をはじめ、異なる時代の歴史が残る。危機遺産。", illustrationId: null },
      { name: "古代都市アレッポ", description: "城塞や市場などが、歴史ある交易都市の姿を伝える。危機遺産。", illustrationId: null },
      { name: "パルミラの遺跡", description: "砂漠のオアシスに発展した都市の遺跡。東西の文化の交流を示す。危機遺産。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  sg: {
    catchphrase: "五つの星が照らす、世界とつながる都市国家",
    introduction:
      "マレー半島の南端に位置する都市国家。世界有数の貿易港を持ち、多様な文化が共存する。限られた国土を活用し、緑の多い都市づくりも進めている。",
    basicInfo: {
      population: { display: "約620.9万人", statYear: 2026 },
      area: { km2: 745.1, display: "約745.1km²" },
      officialLanguages: ["マレー語(国語・公用語)", "英語・中国語(標準中国語)・タミール語(公用語)"],
      currencies: [{ name: "シンガポール・ドル", code: "SGD" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "民族などの違いを越えた人々の友愛と平等を表す。" },
        { color: "白", text: "いつまでも続く純粋さと美徳を表す。" },
        { text: "白い三日月は、発展していく若い国家を表す。" },
        { color: "白", text: "五つの星は、民主主義・平和・進歩・正義・平等という五つの理想を表す。" },
        { text: "1959年の自治獲得時に発表され、1965年の独立時に国旗として採用された。" },
      ],
    },
    trivia: [
      "国語はマレー語だが、英語を含む4つの公用語がある。",
      "ホーカーセンターは多様な料理を楽しめる地域の食堂のような場所。ホーカー文化は2020年にUNESCO無形文化遺産に登録された。",
      "埋め立てなどによって国土の面積が変化している。2026年6月の面積は745.1km²。",
    ],
    foodCulture:
      "海南チキンライス(鶏肉と鶏のだしで炊いたご飯を組み合わせる料理)、ラクサ(ココナツミルクや香辛料を用いたスープ麺など、さまざまな種類がある)。",
    heritageStatus: "listed",
    heritageSites: [
      {
        name: "シンガポール植物園",
        description: "1859年に設立された熱帯の植物園。植物の保全や教育に加え、ゴム栽培の研究でも東南アジアの歴史に関わってきた。",
        illustrationId: null,
      },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  zw: {
    catchphrase: "石の都が語る、アフリカの王国",
    introduction:
      "アフリカ南部の内陸国。高原やサバンナが広がり、壮大な滝や野生動物、石造りの古代都市の遺跡で知られる。国名は歴史ある石造建築と関係している。",
    basicInfo: {
      population: { display: "約1,695万人", statYear: 2025 },
      area: { km2: 386000, display: "約38.6万km²" },
      officialLanguages: ["英語・ショナ語・ンデベレ語など(憲法で16言語を公認)"],
      currencies: [{ name: "ジンバブエ・ゴールド", code: "ZWG" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "農業と植物を表すとされる。" },
        { color: "金色", text: "鉱物資源を表すとされる。" },
        { color: "赤", text: "独立を求めた闘いで流された血を表すとされる。" },
        { color: "黒", text: "アフリカ系住民の歴史や文化的なルーツを表す。" },
        { color: "白", text: "白い三角形は平和と国の発展を表す。" },
        {
          color: "赤",
          text: "三角形の中の赤い星で、政府の国旗説明では国際社会への連帯と政治的な理想を表すとされる。",
        },
        {
          text: "グレート・ジンバブエ遺跡から見つかった石彫の鳥(ジンバブエ・バード)に由来する国の象徴で、歴史や文化の継承を表す。",
        },
      ],
    },
    trivia: [
      "国名はショナ語の石の家に関わる言葉に由来するとされる。",
      "ビクトリアの滝はザンビアと共有する世界遺産。",
      "2024年に新通貨ジンバブエ・ゴールド(ZiG、コードZWG)が導入された。米ドルなども使われる複数通貨制度がある。",
    ],
    foodCulture:
      "サザ(トウモロコシの粉を練った主食。野菜や肉の煮込みと一緒に食べる)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "グレート・ジンバブエ国立遺跡", description: "石を積み上げた大規模な建造物が、中世の王国の繁栄を伝える。", illustrationId: null },
      { name: "マトボの丘群", description: "特徴的な岩山や岩絵があり、人々と自然の長い関わりを示す。", illustrationId: null },
      {
        name: "マナ・プールズ国立公園、サピとチュウォレのサファリ地域",
        description: "ザンベジ川沿いにゾウやカバなど多くの野生動物が暮らす。",
        illustrationId: null,
      },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ch: {
    catchphrase: "アルプスの峰々と、白い十字の国",
    introduction:
      "ヨーロッパ中央部の内陸国。アルプスの山々や湖、鉄道、美しい街並みで知られる。複数の言語が使われ、州が大きな役割を持つ連邦国家である。",
    basicInfo: {
      population: { display: "約904万人", statYear: 2024 },
      area: { km2: 41000, display: "約4.1万km²" },
      officialLanguages: ["ドイツ語・フランス語・イタリア語・ロマンシュ語(国語)"],
      officialLanguagesNote:
        "連邦の公用語はドイツ語・フランス語・イタリア語の3言語。連邦がロマンシュ語話者とやり取りする際は、ロマンシュ語も公用語として扱われる。",
      currencies: [{ name: "スイス・フラン", code: "CHF" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "赤地に白い十字を配した、スイスの歴史を伝える伝統的な意匠。" },
        {
          text: "白い十字は中世のスイス盟約者団の目印に由来する。四つの腕は同じ長さで、それぞれの長さは幅の7/6と定められている。",
        },
        { text: "一般的な国旗と違い、公式の国旗は正方形。船舶用の旗などは長方形。" },
        { text: "1848年に国の紋章が正式に採用され、1889年に白い十字の形状が定められた。" },
      ],
    },
    trivia: [
      "国旗が正方形の国として、バチカン市国と並んで知られる。",
      "赤十字の標章は、白地に赤い十字を置いたもの。スイス国旗の赤と白を反転させた意匠に由来する。",
      "国語はドイツ語・フランス語・イタリア語・ロマンシュ語の4つ。連邦でのロマンシュ語の公用語としての使用には範囲がある。",
    ],
    foodCulture:
      "チーズフォンデュ(溶かしたチーズにパンなどをつけて食べる料理)、レシュティ(細切りにしたジャガイモをまとめて焼く料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ベルン旧市街", description: "中世以来の街路やアーケードが残る、アーレ川に囲まれた旧市街。", illustrationId: null },
      {
        name: "スイス・アルプス ユングフラウ=アレッチ",
        description: "アルプスの高峰や大規模な氷河がつくる山岳景観。2007年に登録範囲が拡張された。",
        illustrationId: null,
      },
      {
        name: "レーティシュ鉄道アルブラ線・ベルニナ線と周辺の景観",
        description: "山岳地形に合わせた橋やトンネルが、アルプスを越える鉄道技術の歴史を伝える。イタリアと共有する文化遺産。",
        illustrationId: null,
      },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  se: {
    catchphrase: "森と湖、北欧の暮らしが息づく国",
    introduction:
      "北ヨーロッパのスカンディナビア半島に広がり、森林や湖が豊か。南部と北部では季節の日照時間に大きな違いがあり、デザインやものづくりでも知られる。",
    basicInfo: {
      population: { display: "約1,060万人", statYear: 2025 },
      area: { km2: 450000 },
      officialLanguages: ["スウェーデン語"],
      currencies: [{ name: "スウェーデン・クローナ", code: "SEK" }],
    },
    flagMeaning: {
      items: [
        { text: "青地に黄色の十字が左寄りに描かれる北欧十字旗。北欧の十字旗はキリスト教の伝統と結びついている。" },
        { text: "青と黄は歴史的な国の色で、16世紀半ばには現在に近い十字旗が確認されている。正確な起源は分かっていない。" },
      ],
    },
    trivia: [
      "フィーカはコーヒーなどを飲みながら人と交流する休憩の習慣。シナモンパンは定番のお供で、10月4日にはシナモンパンの日もある。",
      "ノーベル賞の授賞式は主にストックホルムで行われるが、平和賞だけはノルウェーのオスロで行われる。",
      "北極圏より北の地域では夏の一定期間、真夜中にも太陽が沈まない。",
    ],
    foodCulture:
      "ショットブッラル(ミートボールにマッシュポテトやリンゴンベリー（コケモモ）のジャムを添える料理)、カネルブッレ(シナモンを使った甘いパン)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ドロットニングホルムの王領地", description: "宮殿と庭園、劇場などを含む王室ゆかりの建築群。", illustrationId: null },
      { name: "ヴィスビューのハンザ同盟都市", description: "バルト海交易で栄えた中世の城壁都市。", illustrationId: null },
      { name: "ラポニア地域", description: "北極圏の自然と先住民族サーミのトナカイ放牧文化が共存する地域。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  sd: {
    catchphrase: "二つのナイルと古代王国の記憶",
    introduction:
      "アフリカ北東部にあり、北部には砂漠が広がり、東には紅海がある。ナイル川沿いには古代ヌビアの王国の遺跡が残る。",
    basicInfo: {
      population: { display: "約5,166万人", statYear: 2025 },
      area: { km2: 1880000 },
      officialLanguages: ["アラビア語", "英語"],
      currencies: [{ name: "スーダン・ポンド", code: "SDG" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "国のために命をささげた人々の犠牲を表す。" },
        { color: "白", text: "平和と光、希望を表す。" },
        { color: "黒", text: "スーダンそのものとアフリカとのつながりを表す。" },
        { color: "緑", text: "成長、繁栄、農業を表す。" },
        { text: "汎アラブ色を使った現在の旗は1970年5月20日に採用された。" },
      ],
    },
    trivia: [
      "ハルツームでは白ナイル川と青ナイル川が合流し、ナイル川となって北へ流れる。",
      "アカシアの樹液から作られるアラビアゴムは、食品や医薬品などに使われる。スーダンはその主要な産地の一つ。",
      "南スーダンは2011年に独立した別の国で、首都はジュバ。スーダンのハルツームとは異なる。",
    ],
    foodCulture:
      "フール・メダンメス(煮たソラマメに油や香辛料を加えた料理)、キスラ(発酵させたモロコシなどの生地を薄く焼いた主食)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "メロエ島の考古遺跡群", description: "クシュ王国のピラミッドや神殿が残る考古遺跡。", illustrationId: null },
      { name: "ゲベル・バルカルとナパタ地域の遺跡群", description: "古代ヌビアの宗教・政治の中心地に残る神殿や王墓。", illustrationId: null },
      { name: "サンガネブ海洋国立公園とドンゴナブ湾・ムッカワル島海洋国立公園", description: "紅海のサンゴ礁と多様な海洋生物を守る地域。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  es: {
    catchphrase: "多彩な文化が交わるイベリアの国",
    introduction:
      "イベリア半島の大部分を占め、地中海と大西洋に面する。地域ごとに言語や食文化、建築の特色があり、島々にも多様な自然が広がる。",
    basicInfo: {
      population: { display: "約4,936万人", statYear: 2025 },
      area: { km2: 506000 },
      officialLanguages: ["スペイン語(カスティージャ語)", "一部地域でカタルーニャ語・バスク語なども公用語"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { text: "赤・黄・赤の三本の横帯を持ち、中央の黄色は赤い帯一本の2倍の幅。1785年に海軍用に選ばれた旗が現在のデザインにつながる。" },
        { text: "国章の城はカスティーリャ、ライオンはレオン、赤と金の縞はアラゴン、鎖はナバラ、ザクロはグラナダを表す。中央のユリはブルボン家に由来する。" },
        { text: "両側の柱はヘラクレスの柱。標語PLUS ULTRA（さらに彼方へ）は、ジブラルタル海峡の向こうの世界を想起させる。" },
      ],
    },
    trivia: [
      "バレンシア州ではバレンシア語、バスク州ではバスク語なども公用語として使われる。地域によって言葉が異なる。",
      "バルセロナのサグラダ・ファミリアは1882年に建設が始まった。世界遺産に含まれるのは降誕のファサードと地下聖堂である。",
      "スペイン領のカナリア諸島はアフリカ北西岸沖の大西洋にあり、ヨーロッパ本土から離れている。",
    ],
    foodCulture:
      "パエリア(バレンシア発祥の米料理。伝統的なバレンシア風には鶏肉やウサギ肉、豆類を使い、魚介を使う種類もある)、トルティージャ(ジャガイモと卵を使った厚焼きオムレツ)、ガスパチョ(トマトなどの野菜で作る冷たいスープ)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "グラナダのアルハンブラ、ヘネラリーフェ、アルバイシン", description: "イスラム王朝時代の宮殿や庭園、歴史地区。", illustrationId: null },
      { name: "アントニ・ガウディの作品群", description: "サグラダ・ファミリアの降誕のファサードと地下聖堂など、独創的な建築群。", illustrationId: null },
      { name: "テイデ国立公園", description: "カナリア諸島にある火山と溶岩地形が特徴の公園。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  sr: {
    catchphrase: "熱帯雨林と多文化が出会う南米の国",
    introduction:
      "南アメリカ北東部の大西洋沿岸にあり、内陸には広大な熱帯雨林が広がる。オランダ語を公用語とし、アフリカ、アジア、先住民族など多様な文化が共存している。",
    basicInfo: {
      population: { display: "約64万人", statYear: 2025 },
      area: { km2: 163820 },
      officialLanguages: ["オランダ語(公用語)", "スラナン・トンゴなど"],
      currencies: [{ name: "スリナム・ドル", code: "SRD" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "希望と土地の豊かさを表すとされる。" },
        { color: "白", text: "平和・正義・自由を表すとされる。" },
        { color: "赤", text: "進歩と愛を表すとされる。" },
        { text: "中央の黄色い五角星は、さまざまな民族が一つの国として結びつくことを象徴する。" },
      ],
    },
    trivia: [
      "スリナムは南アメリカの独立国で唯一、オランダ語を公用語とする。",
      "インドネシアのジャワ島から渡った人々の子孫が暮らし、スープや麺料理などにジャワ系の食文化が受け継がれている。",
      "国土の内陸には広大な熱帯雨林が広がる。中央スリナム自然保護区では熱帯雨林の生態系が世界遺産として保護されている。",
    ],
    foodCulture:
      "ロティ(薄いパンにカレー味の肉や豆、ジャガイモなどを添える料理)、ポム(タヨー（食用の根茎）をすりおろし、鶏肉などと焼くオーブン料理)、サオト(ジャワ系の食文化に由来する鶏肉などのスープ)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "パラマリボ歴史地区", description: "ヨーロッパと現地の建築文化が融合した木造建築の歴史地区。", illustrationId: null },
      { name: "中央スリナム自然保護区", description: "熱帯雨林と豊かな生物多様性を守る広大な保護区。", illustrationId: null },
      { name: "ヨーデンサヴァンネ考古遺跡", description: "ユダヤ人の歴史的な居住地と墓地の遺跡。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  lk: {
    catchphrase: "紅茶と古代都市が彩るインド洋の島",
    introduction:
      "インドの南東に位置する島国。中央部には高地が広がり、紅茶の栽培が盛んで、古代王国の遺跡や仏教文化も受け継がれている。",
    basicInfo: {
      population: { display: "約2,176万人", statYear: 2025 },
      area: { km2: 65610 },
      officialLanguages: ["シンハラ語(公用語)", "タミル語(公用語)", "英語(連結語)"],
      currencies: [{ name: "スリランカ・ルピー", code: "LKR" }],
    },
    flagMeaning: {
      items: [
        { text: "剣を持つ金色のライオンはかつての王旗を受け継ぐ図案。ライオンはシンハラ人、剣は国家の主権を表す。" },
        { color: "オレンジ", text: "タミル人を表す。" },
        { color: "緑", text: "イスラム教徒の共同体を表す。" },
        { text: "四隅の菩提樹の葉は仏教を象徴し、慈しみ・思いやり・他者の喜びを共に喜ぶ心・心の平静という四つの徳を表す。" },
        { color: "黄", text: "外枠はほかの少数派の人々を表し、国のまとまりを示す。" },
      ],
    },
    trivia: [
      "1972年に国名がセイロンからスリランカになったが、セイロンという名前は現在も紅茶に使われている。",
      "スリジャヤワルダナプラコッテには国会があり、近くのコロンボは商業の中心として知られる。",
      "スリランカでは日本と同じように車が道路の左側を走る。",
    ],
    foodCulture:
      "ライス・アンド・カリー(米と複数のカレーや副菜を組み合わせた食事)、ホッパー(米粉などの生地を器のような形に焼いた料理)、コットゥ・ロティ(刻んだロティを野菜や卵などと鉄板で炒める料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "古代都市シーギリヤ", description: "巨大な岩山の頂上に王宮跡が残る遺跡。", illustrationId: null },
      { name: "聖地キャンディ", description: "仏歯寺を中心に発展した歴史ある仏教の聖地。", illustrationId: null },
      { name: "スリランカの中央高地", description: "山地林と固有の動植物が残る高地の自然遺産。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  sk: {
    catchphrase: "カルパチアの山々と城が残る国",
    introduction:
      "中央ヨーロッパの内陸国。北部にはタトラ山地が広がり、歴史的な城や木造建築が残る。首都はドナウ川沿いに位置する。",
    basicInfo: {
      population: { display: "約541万人", statYear: 2025 },
      area: { km2: 49037 },
      officialLanguages: ["スロバキア語"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { text: "白・青・赤の三色はスラブ諸民族に広く見られる配色。" },
        { text: "赤い盾に青い三つの丘、その中央に白い二重十字が立つ。十字は歴史的なキリスト教の紋章を受け継いでいる。" },
        { text: "同じ三色のスロベニアと見分けるには、赤い盾と二重十字を探すとよい。" },
      ],
    },
    trivia: [
      "1993年1月1日、チェコスロバキアが平和的に分離し、チェコとスロバキアという二つの独立国になった。",
      "ブラチスラバ市はオーストリアとハンガリーの両方に接する、国境に近い首都。",
      "スロバキアでは自動車の製造が経済を支える重要な産業になっている。",
    ],
    foodCulture:
      "ブリンゾヴェ・ハルシュキ(ジャガイモの小さな団子に羊乳のチーズを絡めた料理)、カプストニツァ(発酵キャベツを使う具だくさんのスープ)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "レヴォチャ、スピシュ城と関連する文化財", description: "中世の城と周辺の歴史都市・宗教建築。", illustrationId: null },
      { name: "ヴルコリニェツ", description: "伝統的な木造家屋が残る山村。", illustrationId: null },
      { name: "アグテレク・カルストとスロバキア・カルストの洞窟群", description: "ハンガリーと共有する鍾乳洞などのカルスト地形。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  si: {
    catchphrase: "アルプスからアドリア海へ",
    introduction:
      "中央ヨーロッパの南部にあり、アルプスの山々、カルスト地形、アドリア海沿岸など多様な風景がある。首都には歴史ある建築と川沿いの街並みが広がる。",
    basicInfo: {
      population: { display: "約213万人", statYear: 2025 },
      area: { km2: 20273 },
      officialLanguages: ["スロベニア語", "一部地域でイタリア語・ハンガリー語も公用語"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { text: "白・青・赤の三色は歴史的なスロベニアの旗を受け継ぐ。" },
        { text: "青い盾の白い山は国内最高峰トリグラウ山。下の二本の波線は海と川を表す。" },
        { text: "上部の三つの金色の六角星は中世のツェリェ伯爵家の紋章に由来する。二重十字のスロバキアとは紋章が異なる。" },
      ],
    },
    trivia: [
      "石灰岩が水に溶けてできる地形を指すカルストは、スロベニアとイタリアにまたがる地方の名に由来する。",
      "スロベニアは養蜂の伝統を持つ。国連は同国の提案を受け、2017年に5月20日を世界ミツバチの日に定めた。",
      "スロバキアは内陸国だが、スロベニアはアドリア海に面している。国名が似ていても地理は異なる。",
    ],
    foodCulture:
      "ポティツァ(クルミなどの具材を巻き込んだ伝統的な焼き菓子)、シュトゥルクリ(生地にチーズなどを包んで調理する料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "シュコツィアン洞窟群", description: "地下河川によって作られた巨大な洞窟と峡谷。", illustrationId: null },
      { name: "リュブリャナのヨジェ・プレチニクの作品群", description: "橋や広場など、人が暮らす都市空間を重視した建築作品。", illustrationId: null },
      { name: "水銀の遺産：アルマデンとイドリヤ", description: "スペインと共有する歴史的な水銀鉱山の遺産。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  sc: {
    catchphrase: "五色の旗が彩るインド洋の島々",
    introduction:
      "インド洋西部に点在する島国で、花こう岩の島やサンゴ礁の島がある。独自の動植物や海洋生態系で知られる。",
    basicInfo: {
      population: { display: "約12.3万人", statYear: 2025 },
      area: { km2: 460 },
      officialLanguages: ["セーシェル・クレオール語(国語)", "英語(国語)", "フランス語(国語)"],
      currencies: [{ name: "セーシェル・ルピー", code: "SCR" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "島々を囲む海と空を表す。" },
        { color: "黄", text: "光と生命をもたらす太陽を表す。" },
        { color: "赤", text: "人々の団結と未来を築く情熱を表す。" },
        { color: "白", text: "平和と社会の公正を象徴する。" },
        { color: "緑", text: "島々の土地と自然環境を表す。" },
        { text: "左下から広がる五色の帯は、新しい未来へ向かう国の姿を象徴している。" },
      ],
    },
    trivia: [
      "セーシェル固有のヤシ、ココ・デ・メールは植物の中でも最大級の種子を作る。",
      "アルダブラ環礁には多数の野生のアルダブラゾウガメが暮らしている。",
      "中心部の島々には花こう岩でできた島が多く、外側には低いサンゴ礁の島々が点在する。",
    ],
    foodCulture:
      "プワソン・グリエ(新鮮な魚を香辛料などで味付けして焼くクレオール料理)、カリ・ズーリット(タコをココナッツミルクと香辛料で煮込むカレー)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "アルダブラ環礁", description: "巨大な環礁にアルダブラゾウガメなどが暮らす。", illustrationId: null },
      { name: "ヴァレ・ド・メ自然保護区", description: "固有のヤシであるココ・デ・メールなどが生育する森。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  gq: {
    catchphrase: "大陸と島々がつながる熱帯の国",
    introduction:
      "アフリカ中西部のギニア湾に面し、大陸部とビオコ島などの島々から成る。2026年には大陸部のシウダ・デ・ラ・パスが新首都となった。",
    basicInfo: {
      population: { display: "約194万人", statYear: 2025 },
      area: { km2: 28051 },
      officialLanguages: ["スペイン語(公用語)", "フランス語(公用語)", "ポルトガル語(公用語)"],
      currencies: [{ name: "中央アフリカCFAフラン", code: "XAF" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "国土の豊かな森林を表す。" },
        { color: "白", text: "国民が願う平和を表す。" },
        { color: "赤", text: "独立のために命をささげた人々の犠牲を表す。" },
        { color: "青", text: "大陸部と島々を結ぶ海を表す。" },
        { text: "国章の中央にはセイバ（パンヤノキの仲間）が描かれる。上の六つの六角星は大陸部と五つの島の地域、下の標語は「統一・平和・正義」を表す。" },
      ],
    },
    trivia: [
      "大陸部にあるモンテ・アレン国立公園は国内最大級の熱帯雨林保護区で、ニシローランドゴリラやチンパンジーといった希少な野生動物が生息している。",
      "赤道ギニアは、アフリカの独立国の中でスペイン語を公用語とする珍しい国。かつてスペインの植民地だった。",
      "大陸部とビオコ島は赤道より北、アンノボン島は赤道より南にある。国名と地理の関係が面白い。",
    ],
    foodCulture:
      "ペペスープ(魚を唐辛子などで煮込む辛いスープ)、落花生のスープ(落花生を使ってコクを出したスープ)。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },
  sn: {
    catchphrase: "大西洋に面する西アフリカの文化の交差点",
    introduction:
      "西アフリカの大西洋沿岸に位置し、サバンナや河川、マングローブなどの自然が広がる。音楽や魚と米を使う料理など豊かな文化を持つ。",
    basicInfo: {
      population: { display: "約1,893万人", statYear: 2025 },
      area: { km2: 197161 },
      officialLanguages: ["フランス語(公用語)", "ウォロフ語など"],
      currencies: [{ name: "西アフリカCFAフラン", code: "XOF" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "イスラム教では預言者の旗、キリスト教では希望、伝統的な信仰では豊かな実りを表す。" },
        { color: "黄", text: "人々の働きによる豊かさと、芸術や文化を象徴する。" },
        { color: "赤", text: "国民が払った犠牲と、国の発展に向けた強い決意を表す。" },
        { text: "中央の緑の五角星は独立した国の希望を表し、五つの頂点は五大陸に開かれた国であることを示す。" },
        { text: "緑・黄・赤は汎アフリカ色。中央の星が、同じ配色で星のないマリの国旗との見分け方になる。" },
      ],
    },
    trivia: [
      "ガンビアは大西洋側の海岸を除くとセネガルに囲まれている。地図では川に沿った細長い形が目印になる。",
      "首都ダカールのあるカーボベルデ半島は、アフリカ大陸最西端の地点を含む。",
      "サバールという太鼓は、セネガルの音楽や踊り、祝いの場などと結びついている。",
    ],
    foodCulture:
      "チェブジェン(魚と米、野菜を一緒に調理する料理。2021年にUNESCO無形文化遺産に登録)、ヤッサ(玉ねぎとレモンなどで味付けした鶏肉や魚の料理)、マフェ(落花生のソースで肉や野菜を煮込む料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ゴレ島", description: "大西洋奴隷貿易の歴史を伝える島。", illustrationId: null },
      { name: "サルーム・デルタ", description: "貝塚や埋葬地が残る河口域の文化的景観。", illustrationId: null },
      { name: "ジュッジ国立鳥類保護区", description: "渡り鳥が集まるセネガル川流域の湿地。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  rs: {
    catchphrase: "二つの大河が出会う、バルカンの十字路",
    introduction:
      "ヨーロッパ南東部のバルカン半島に位置する内陸国。首都ベオグラードではドナウ川とサヴァ川が合流する。古代ローマの遺跡や中世の修道院が残り、多様な歴史と文化が交わってきた。",
    basicInfo: {
      population: { display: "約655万人", statYear: 2025 },
      area: { km2: 77474 },
      officialLanguages: ["セルビア語(公用語)"],
      currencies: [{ name: "セルビア・ディナール", code: "RSD" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "祖国のために流された血を表すという解釈が広く知られる。" },
        { color: "青", text: "自由の象徴とされ、忠誠を表すという解釈もある。" },
        { color: "白", text: "母乳にたとえる解釈などが知られる。赤・青・白はスラヴ諸国の旗に多く使われる三色で、色の意味には複数の説明がある。" },
        { text: "国章には、ビザンツ帝国に由来する双頭のワシと、王冠・十字形の盾が描かれる。" },
      ],
    },
    trivia: [
      "セルビア語にはキリル文字とラテン文字の両方が使われる。公的な文字はキリル文字。",
      "ベオグラードには発明家ニコラ・テスラの資料を所蔵する博物館がある。",
      "コロは手をつないで輪や列をつくる伝統舞踊。結婚式などでも踊られ、2017年にUNESCO無形文化遺産に登録された。",
    ],
    foodCulture:
      "チェヴァピ(棒状にしたひき肉を焼くバルカン地域の料理。セルビアではチェヴァプチチとも呼ばれる)、サルマ(キャベツの葉などで肉や米を包んで煮込む料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ストゥデニツァ修道院", description: "白い大理石の教会と中世の壁画が残る修道院。", illustrationId: null },
      { name: "ガムジグラード＝ロムリアーナ(ガレリウスの宮殿)", description: "ローマ皇帝ガレリウスにゆかりのある宮殿遺跡。", illustrationId: null },
      { name: "スタリ・ラスとソポチャニ", description: "中世セルビアの歴史を伝える要塞や修道院。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  kn: {
    catchphrase: "二つの島に輝く、希望と自由の星",
    introduction:
      "カリブ海東部に浮かぶセントクリストファー島(セントキッツ島)とネービス島からなる連邦国家。火山の山々と海に囲まれ、サトウキビ栽培の歴史を持つ。1983年に英国から独立した。",
    basicInfo: {
      population: { display: "約4.7万人", statYear: 2025 },
      area: { km2: 260 },
      officialLanguages: ["英語(公用語)"],
      currencies: [{ name: "東カリブ・ドル", code: "XCD" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "肥沃な土地を表す。" },
        { color: "赤", text: "奴隷制と植民地支配を経て独立を目指した歩みを表す。" },
        { color: "黄", text: "一年を通じて降り注ぐ太陽の光を表す。" },
        { color: "黒", text: "アフリカにルーツを持つ人々の歴史を表す。" },
        { text: "対角線上に並ぶ白い2つの星は、希望と自由を表す。" },
      ],
    },
    trivia: [
      "面積・人口ともに、南北アメリカ大陸で最も小さな主権国家とされる。",
      "サトウキビ産業は長く経済を支えたが、セントキッツ島では2005年に製糖産業が終了した。",
      "ネービス島には独自の島政府がある。",
    ],
    foodCulture:
      "ソルトフィッシュの煮込みと付け合わせ(塩漬け魚の煮込みに、味付けしたパンノキの実、プランテン、ココナッツ団子を添える国民料理)、ゴート・ウォーター(ヤギ肉を香辛料などとじっくり煮込む伝統的な料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ブリムストーン・ヒル要塞国立公園", description: "海を見渡す丘に築かれた植民地時代の要塞。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  vc: {
    catchphrase: "宝石のような島々を結ぶ海",
    introduction:
      "カリブ海東部のセントビンセント島とグレナディーン諸島の一部からなる島国。火山性の山々と小さな島々があり、農業や観光、漁業が営まれている。1979年に英国から独立した。",
    basicInfo: {
      population: { display: "約10万人", statYear: 2025 },
      area: { km2: 390 },
      officialLanguages: ["英語(公用語)", "セントビンセント・クレオール語"],
      currencies: [{ name: "東カリブ・ドル", code: "XCD" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "島々を取り囲む海と空を表す。" },
        { color: "黄", text: "暖かさや人々の明るさ、島々の金色の砂浜を表す。" },
        { color: "緑", text: "豊かな植物を表す。" },
        { text: "3つの緑のひし形はVincentの頭文字「V」を形づくり、多くの島からなる国を表す。島々を「アンティル諸島の宝石」にたとえる呼び方もある。" },
      ],
    },
    trivia: [
      "セントビンセント島には活火山ラ・スフリエールがある。",
      "グレナディーン諸島は南へ連なり、一部はグレナダに属する。",
      "トバゴ・ケイズにはサンゴ礁や海の生物を守る海洋公園がある。",
    ],
    foodCulture:
      "ロースト・ブレッドフルーツとフライド・ジャックフィッシュ(パンノキの実を焼き、魚のフライを添える代表的な料理)、カラルー・スープ(葉野菜などを煮込むカリブ地域のスープ)。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },
  lc: {
    catchphrase: "青い海からそびえる、双子の山",
    introduction:
      "カリブ海東部の火山性の島国。海岸には山が迫り、熱帯の森林や温泉も見られる。英国とフランスの影響を受けた歴史があり、英語とクレオール語が使われている。1979年に独立した。",
    basicInfo: {
      population: { display: "約18万人", statYear: 2025 },
      area: { km2: 620 },
      officialLanguages: ["英語(公用語)", "セントルシア・クレオール語"],
      currencies: [{ name: "東カリブ・ドル", code: "XCD" }],
    },
    flagMeaning: {
      items: [
        { color: "水色", text: "誠実さと熱帯の空、周囲の海を表す。" },
        { color: "黄", text: "カリブの太陽と繁栄を表す。" },
        { color: "黒", text: "アフリカ系の文化的影響を表す。" },
        { color: "白", text: "ヨーロッパ系の文化的影響を表す。黒と白は、ともに暮らし協力する人々も表すとされる。" },
        { text: "中央の三角形は、島の象徴である双峰ピトンを思わせ、希望や願いを表す。" },
      ],
    },
    trivia: [
      "経済学者アーサー・ルイスと詩人デレク・ウォルコットはセントルシア出身で、ともにノーベル賞を受賞している。",
      "スフリエール付近では地熱活動による噴気や温泉が見られる。",
      "かつてバナナは島の主要な輸出品だった。",
    ],
    foodCulture:
      "グリーンフィグ・アンド・ソルトフィッシュ(青い未熟なバナナと塩漬け魚を組み合わせる国民料理。グリーンフィグはここではイチジクではなくバナナを指す)、ブヨン(肉や根菜などを煮込むクレオール料理の具だくさんのスープ)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ピトン管理地域", description: "海から立ち上がるグロ・ピトンとプチ・ピトンを中心とする火山地形。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  so: {
    catchphrase: "アフリカの角に広がる、海と白い星",
    introduction:
      "アフリカ大陸東端の「アフリカの角」に位置し、インド洋とアデン湾に面する。乾燥した地域が多く、ラクダなどの家畜を育てる暮らしや、海を通じた交易の長い歴史がある。",
    basicInfo: {
      population: { display: "約1,965万人", statYear: 2025 },
      area: { km2: 638000 },
      officialLanguages: ["ソマリ語(公用語)", "アラビア語(第二言語)"],
      officialLanguagesNote: "2012年暫定憲法第5条に基づく。アラビア語は同条で「第二言語」と位置づけられている。",
      currencies: [{ name: "ソマリア・シリング", code: "SOS" }],
    },
    flagMeaning: {
      items: [
        { color: "水色", text: "国連信託統治時代に制定され、国連旗の青を参考にしたとされる。" },
        { text: "中央の白い五角星は、独立や人々の結束を象徴する旗の中心的な図柄。" },
        { text: "星の5つの頂点は、ソマリ人が歴史的に暮らしてきた五つの地域を表すという解釈がある。現在の国境や行政区分を示すものではない。" },
      ],
    },
    trivia: [
      "ソマリアは豊かな口承詩の伝統を持ち、「詩人の国」とも呼ばれる。詩は歴史や価値観を伝え、争いの仲裁にも使われてきた。",
      "乾燥地ではラクダが移動や乳などを通じて生活を支える。",
      "乳香や没薬は木の樹脂から作られる香料で、ソマリアの伝統的な輸出品として知られる。",
    ],
    foodCulture:
      "アンジェロ(発酵させた生地を薄く焼くパン。朝食などで食べられる)、バリース・イスクカリス(米を香辛料と肉・野菜などで炊く料理)。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },
  sb: {
    catchphrase: "南太平洋に広がる、緑と海の群島",
    introduction:
      "南太平洋のメラネシアに位置する島国。ガダルカナル島など多数の島々からなり、熱帯雨林やサンゴ礁が広がる。さまざまな言語が使われ、島ごとに多彩な文化が受け継がれている。",
    basicInfo: {
      population: { display: "約83.9万人", statYear: 2025 },
      area: { km2: 28900 },
      officialLanguages: ["英語(公用語)", "ピジン語(共通語)"],
      currencies: [{ name: "ソロモン諸島ドル", code: "SBD" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "島々を取り囲む太平洋の海を表すとされる。" },
        { color: "緑", text: "島々の陸地を表すとされる。" },
        { color: "黄", text: "斜めに走る黄色の帯は太陽の光を表すとされる。" },
        { text: "白い5つの星は、旗の制定当時の主要な五つの島群(マライタ・中央部・東部・西部・離島部)を表すという解釈がある。現在の州の数とは異なる。" },
      ],
    },
    trivia: [
      "島々には多くの地域言語があり、ピジン英語が共通語として使われる。",
      "貝殻を加工してつないだ伝統的な貝貨があり、現在も一部地域で使われている。",
      "ガダルカナル島には第二次世界大戦の歴史を伝える場所が残る。",
    ],
    foodCulture:
      "キャッサバ・プディング(すりおろしたキャッサバにココナッツミルクなどを加えて加熱する伝統料理)、魚のココナッツ煮(魚をココナッツミルクと地元の野菜などで煮る料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "東レンネル", description: "隆起したサンゴ礁の島に大きな湖と森林が広がる自然遺産。環境への脅威により2013年から危機遺産にも登録されている。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  th: {
    catchphrase: "黄金の寺院と水辺の暮らし",
    introduction:
      "東南アジアのインドシナ半島中央部からマレー半島北部に広がる国。首都バンコクには寺院や市場があり、チャオプラヤ川が流れる。稲作や香り豊かな料理が暮らしに根づき、歴史ある王朝の遺跡も残る。",
    basicInfo: {
      population: { display: "約7,162万人", statYear: 2025 },
      area: { km2: 510000 },
      officialLanguages: ["タイ語"],
      currencies: [{ name: "バーツ", code: "THB" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "国民・国家を表す。" },
        { color: "白", text: "宗教を表す。" },
        { color: "青", text: "王室を表す。" },
        { text: "赤・白・青・白・赤の5本の横帯で構成され、中央の青い帯はほかの帯の2倍の幅になっている。" },
      ],
    },
    trivia: [
      "ソンクラーンは水で清め、新年を祝う行事。2023年にUNESCO無形文化遺産に登録された。",
      "タイでは西暦に加え仏暦が使われる。現在の換算では西暦に543を足す。",
      "タイの香り米「ホームマリ(ジャスミン米)」は、海外でも知られる代表的な米の一つ。",
    ],
    foodCulture:
      "トムヤムクン(エビと香り豊かなハーブを使う酸味と辛味のあるスープ。2024年にUNESCO無形文化遺産に登録)、パッタイ(米の麺を卵、野菜、エビなどと炒める料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "古都アユタヤ", description: "かつて栄えた王朝の都に残る寺院や仏塔。", illustrationId: null },
      { name: "スコータイの歴史上の町と関連の歴史上の町", description: "タイの歴史を伝える都市遺跡と寺院群。", illustrationId: null },
      { name: "ドン・パヤーイェン＝カオ・ヤイ森林群", description: "多様な野生動物の生息地となる森林。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  tw: {
    catchphrase: "山と海、夜市と先端技術が出会う島",
    introduction:
      "東アジアの西太平洋に位置し、日本の南西諸島に近い。中央部には高い山々が連なり、西側に都市や平野が広がる。夜市や茶の文化が親しまれ、半導体などの先端産業も発達している。",
    basicInfo: {
      population: { display: "約2,330万人", statYear: 2025 },
      area: { km2: 36000 },
      officialLanguages: ["中国語(華語)", "台湾語", "客家語", "先住民族の諸言語", "台湾手話"],
      officialLanguagesNote: "2019年施行の国家語言発展法は特定の言語を列挙せず「台湾の各民族が使用する自然言語および台湾手話」を国家語言と定義しており、文化部は中国語(華語)もこの定義に含まれるとしている。法律上はすべての国家語言が対等とされ、特定の言語を公用語と定める規定はない。中国語(華語)は政府・教育・ビジネス等で事実上の共通語としての役割を担う。",
      currencies: [{ name: "ニュー台湾ドル", code: "TWD" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "犠牲や人々の連帯を象徴する。" },
        { color: "青", text: "自由や清らかさを象徴する。" },
        { color: "白", text: "誠実さや平等を象徴する。" },
        { text: "青い四角の中に描かれる白い太陽は「青天白日」と呼ばれる図柄で、12本の光線は一日を12の時間帯に分ける伝統的な考え方にちなみ、絶え間ない進歩を象徴するとされる。" },
        { text: "赤・青・白の3色は、総統府の解説で三民主義(民族主義・民権主義・民生主義)の理念とも結びつけて説明される。ただし、どの色がどの原則に対応するかは資料によって表記が異なり、単一の公式な一対一対応があるわけではない。" },
      ],
    },
    trivia: [
      "玉山は標高3,952メートルで、台湾で最も高い山。",
      "夕方から夜にかけて屋台が集まる夜市は、食事や買い物を楽しむ場所。地域ごとの名物料理にも出会える。",
      "電子機器に不可欠な半導体の製造が重要な産業の一つ。",
    ],
    foodCulture:
      "小籠包(肉汁を包んだ小さな蒸し包子)、ルーローハン(魯肉飯)(甘辛く煮た豚肉をご飯にかける料理)。",
    illustrationId: null,
    illustrations: { food: null },
  },
  tj: {
    catchphrase: "天空の山々に輝く、王冠と七つの星",
    introduction:
      "中央アジアの内陸国で、パミール高原をはじめとする山岳地帯が国土の大部分を占める。古くはシルクロードの交易が行われ、ペルシア語系の言葉や文化が受け継がれてきた。1991年に旧ソ連から独立した。",
    basicInfo: {
      population: { display: "約1,079万人", statYear: 2025 },
      area: { km2: 142600 },
      officialLanguages: ["タジク語(国家語)", "ロシア語(民族間交流言語)"],
      officialLanguagesNote: "憲法第2条でタジク語を国家語、ロシア語を「民族間交流言語」と規定している。",
      currencies: [{ name: "ソモニ", code: "TJS" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "太陽や勝利、人々の結束を象徴するという解釈がある。" },
        { color: "白", text: "雪をいただく山々や綿花、純粋さを表すという解釈がある。白い帯は赤・緑の帯の1.5倍の幅になっている。" },
        { color: "緑", text: "自然の恵みやイスラム文化に結びつける解釈がある。" },
        { text: "中央に描かれる金色の王冠はタジクの人々を象徴するとされ、半円状に並ぶ7つの星には、七という数に完全さや幸福を重ねる解釈がある。" },
      ],
    },
    trivia: [
      "ドゥシャンベはタジク語で月曜日を意味し、かつての市場にちなむとされる。",
      "国内最高峰のイスモイル・ソモニ峰(標高7,495メートル)は、旧ソ連時代には「共産主義峰」と呼ばれていた。",
      "タジク語はペルシア語と近い関係にある。",
    ],
    foodCulture:
      "オシ・パラヴ(プロフ)(米・肉・ニンジンなどを炊き込む料理。もてなしの文化とともに2016年にUNESCO無形文化遺産に登録)、クルトブ(乾燥させた発酵乳を溶いたソースに平たいパンを合わせ、玉ねぎや野菜などをのせる料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "サラズムの原始都市遺跡", description: "古代の農耕や金属加工、交易の発展を伝える遺跡。", illustrationId: null },
      { name: "タジク国立公園(パミール山脈)", description: "高山、氷河、湖などが広がる広大な自然遺産。", illustrationId: null },
      { name: "シルクロード:ザラフシャン＝カラクム回廊", description: "複数の国にまたがる古代交易路の遺跡群。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  tz: {
    catchphrase: "大草原と雪を抱くアフリカの峰",
    introduction:
      "アフリカ東部に位置し、インド洋の島々と広大な大陸部を持つ。キリマンジャロ山やサバンナ、野生動物の暮らす自然が有名。1964年にタンガニーカとザンジバルが合邦して成立した。",
    basicInfo: {
      population: { display: "約7,055万人", statYear: 2025 },
      area: { km2: 945000 },
      officialLanguages: ["スワヒリ語(国語)", "英語(公用語)"],
      currencies: [{ name: "タンザニア・シリング", code: "TZS" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "肥沃な土地を表す。" },
        { color: "黄", text: "鉱物資源を表す。" },
        { color: "黒", text: "タンザニアの人々を表す。" },
        { color: "青", text: "インド洋を含む水域を表す。" },
        { text: "黒い帯を黄色で縁取り、緑と青を斜めに分けるデザインになっている。" },
      ],
    },
    trivia: [
      "タンガニーカとザンジバルの名前を組み合わせてタンザニアとなった。",
      "スワヒリ語は東アフリカなどで広く使われる言語。毎年7月7日は国連が定めた世界スワヒリ語の日。",
      "ザンジバル島はかつて世界最大級のクローブ(丁子)の産地として知られ、「スパイス・アイランド」とも呼ばれた。",
    ],
    foodCulture:
      "ウガリ(トウモロコシなどの粉を湯で練る主食。肉や豆、葉野菜などのおかずと一緒に食べる)、ピラウ(米をカルダモンやシナモンなどの香辛料と炊く料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "セレンゲティ国立公園", description: "ヌーなどが広大な草原を移動する生態系。", illustrationId: null },
      { name: "キリマンジャロ国立公園", description: "標高5,895メートルのアフリカ最高峰を中心とする山岳の自然遺産。", illustrationId: null },
      { name: "ザンジバルのストーン・タウン", description: "インド洋交易の歴史を伝える石造りの旧市街。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  cz: {
    catchphrase: "石畳の街と古城が語る、ヨーロッパの歴史",
    introduction:
      "ヨーロッパ中央部の内陸国。ボヘミアやモラビアの歴史を受け継ぎ、古い街並み、城、ガラス工芸が知られている。",
    basicInfo: {
      population: { display: "約1,089万人", statYear: 2025 },
      area: { km2: 78866 },
      officialLanguages: ["チェコ語(公用語)"],
      officialLanguagesNote: "行政手続法(2004年法律第500号)第16条により行政手続の言語と定められている。",
      currencies: [{ name: "チェコ・コルナ", code: "CZK" }],
    },
    flagMeaning: {
      items: [
        { color: "白", text: "ボヘミアの伝統的な紋章色に由来するとされる。" },
        { color: "赤", text: "同じくボヘミアの伝統的な紋章色に由来するとされる。" },
        { text: "青い三角形は1920年にチェコスロバキアの旗に加えられ、当時のスロバキアとの結びつきを示した。1993年の分離後もチェコはこの旗を継承し、現在の青はスロバキアを指すものではないとチェコ外務省は説明している。" },
      ],
    },
    trivia: [
      "1993年にチェコスロバキアがチェコとスロバキアに分かれた。",
      "「ロボット」という言葉は、チェコの作家カレル・チャペックが1920年に発表した戯曲「R.U.R.」で初めて使われたとされる。",
    ],
    foodCulture:
      "スヴィーチュコヴァー(牛肉にクリーム入りの野菜ソースを添える料理)、クネドリーキ(小麦粉やジャガイモなどを使った蒸し・ゆで料理で、肉料理の付け合わせにする)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "プラハ歴史地区", description: "プラハ城やカレル橋など、さまざまな時代の建築が残る歴史地区。", illustrationId: null },
      { name: "チェスキー・クルムロフ歴史地区", description: "ヴルタヴァ川に囲まれるように広がる中世の街と城。", illustrationId: null },
      { name: "テルチ歴史地区", description: "広場を囲むルネサンス・バロック様式の街並み。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  td: {
    catchphrase: "砂漠と湖が織りなす、サハラの大地",
    introduction:
      "アフリカ中央部の内陸国。北部はサハラ砂漠、南部は比較的降水量が多い地域で、国の西側にはチャド湖がある。",
    basicInfo: {
      population: { display: "約2,100万人", statYear: 2025 },
      area: { km2: 1284000 },
      officialLanguages: ["フランス語(公用語)", "アラビア語(公用語)"],
      officialLanguagesNote: "2023年憲法第10条(2025年10月の改正版においても維持)に基づく。",
      currencies: [{ name: "中央アフリカCFAフラン", code: "XAF" }],
    },
    flagMeaning: {
      items: [
        { color: "紺", text: "空や希望、比較的水に恵まれた南部を表すという解釈がある。" },
        { color: "黄", text: "太陽と北部の砂漠を表すという解釈がある。" },
        { color: "赤", text: "発展、団結、独立のための犠牲を表すという解釈がある。" },
        { text: "フランスの三色旗の形式と汎アフリカの色彩を組み合わせている。" },
      ],
    },
    trivia: [
      "チャドとルーマニアの国旗は、青・黄・赤の縦三色でよく似ている。色の微妙な違いだけで見分けるのは難しいことがある。",
      "サハラ砂漠のウニアンガ湖群では、地下水が蒸発で失われる水を補っている。",
    ],
    foodCulture:
      "ブール(キビやモロコシなどの粉を加熱して練った主食。ソースを添えて食べる)、ダラバ(オクラや野菜などを煮込む料理。ブールと一緒に食べることがある)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ウニアンガ湖群", description: "地下水に支えられた、サハラ砂漠の湖群。", illustrationId: null },
      { name: "エネディ山地(自然的・文化的景観)", description: "砂岩が風化してできた奇岩と、多数の岩絵が残る景観。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  cf: {
    catchphrase: "森と草原が交わる、アフリカの中心",
    introduction:
      "アフリカ大陸の中央に位置する内陸国。北部のサバンナから南部の熱帯林まで、多様な自然環境が広がる。",
    basicInfo: {
      population: { display: "約551万人", statYear: 2025 },
      area: { km2: 623000 },
      officialLanguages: ["フランス語(公用語)", "サンゴ語(公用語・国語)"],
      officialLanguagesNote: "2023年憲法第1条に基づき、フランス語・サンゴ語がともに公用語と規定されている(サンゴ語は国語でもある)。",
      currencies: [{ name: "中央アフリカCFAフラン", code: "XAF" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "空と自由を表すという解釈がある。" },
        { color: "白", text: "平和と尊厳を表すという解釈がある。" },
        { color: "緑", text: "希望と信念を表すという解釈がある。" },
        { color: "黄", text: "寛容を表すという解釈がある。" },
        { text: "4本の横帯を貫く赤い縦帯は独立のための犠牲を表すとされ、黄色い星は明るい未来への願いを表すという解釈がある。フランスの三色と汎アフリカの色彩を組み合わせた旗である。" },
      ],
    },
    trivia: [
      "サンゴ語は、異なる母語を持つ人々の間でも使われる共通語である。",
      "首都バンギはウバンギ川に面する河港都市で、対岸はコンゴ民主共和国の町ゾンゴにあたる。",
    ],
    foodCulture:
      "ゴゾ(キャッサバの粉を練った主食で、ソースと合わせる)、落花生のソース(葉野菜などと合わせ、ゴゾに添えて食べることがある)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "マノヴォ＝グンダ・サン・フローリス国立公園", description: "草原・湿地などが広がる自然遺産。保全上の課題から危機遺産にも登録されている。", illustrationId: null },
      { name: "サンガ三国保護地域", description: "中央アフリカ・カメルーン・コンゴ共和国の3か国で共有する熱帯林。マルミミゾウやゴリラなどが生息する。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  cn: {
    catchphrase: "悠久の歴史と多彩な文化が広がる大国",
    introduction:
      "東アジアに位置し、高山、砂漠、大河、沿岸部の都市など多様な地形を持つ。長い歴史の中で文字、思想、工芸、食文化が発展した。",
    basicInfo: {
      population: { display: "約14億489万人", statYear: 2025, note: "中国本土の2025年末人口。香港・マカオ・台湾などを含まない。" },
      area: { km2: 9600000 },
      officialLanguages: ["中国語(標準中国語・普通話)"],
      officialLanguagesNote: "2026年施行の改正法では、普通話は法定の全国共通言語と位置づけられています。",
      currencies: [{ name: "人民元", code: "CNY" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "革命を表す。" },
        { text: "大きな黄色い星は中国共産党を、4つの小さな星は人民を表し、大きな星と合わせて党の指導下での団結を示すと中国政府は説明している。小さな星はそれぞれ一つの頂点が大きな星の中心を向くように配置され、1949年に採用されたこの旗は五星紅旗と呼ばれる。" },
      ],
    },
    trivia: [
      "2012年の政府調査で、万里の長城の全長は21,196.18kmと発表された。歴代の城壁・防御施設をすべて合わせた数値である。",
      "兵馬俑は1974年、井戸を掘っていた農民によって偶然発見されたとされる。",
      "古代中国の羅針盤・火薬・製紙・印刷術は「四大発明」と呼ばれ、世界の科学技術史に大きな影響を与えたとされる。",
    ],
    foodCulture:
      "北京ダック(焼いたアヒルの皮や肉を薄い皮などで包んで食べる料理)、タンフールー(糖葫芦)(サンザシなどの果物を串に刺し、砂糖の飴で包んだ菓子)、麻婆豆腐(豆腐やひき肉を辛いソースで煮る四川料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "万里の長城", description: "歴代王朝が築いた城壁や防御施設の大規模な遺構。", illustrationId: null },
      { name: "秦の始皇帝陵", description: "中国を統一した秦の始皇帝の陵墓。兵馬俑で知られる。", illustrationId: null },
      { name: "北京と瀋陽の明・清王朝皇宮", description: "北京の紫禁城と瀋陽の皇宮が伝える明・清の宮廷文化。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  tn: {
    catchphrase: "地中海とサハラが出会う、文明の交差点",
    introduction:
      "アフリカ北部の地中海に面する国。古代カルタゴやローマ時代の遺跡、旧市街、南部の砂漠などが見られる。",
    basicInfo: {
      population: { display: "約1,235万人", statYear: 2025 },
      area: { km2: 163610 },
      officialLanguages: ["アラビア語(公用語)"],
      officialLanguagesNote: "2022年憲法第6条に基づく。",
      currencies: [{ name: "チュニジア・ディナール", code: "TND" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "抑圧に抵抗した人々の犠牲を表すという解釈がある。" },
        { color: "白", text: "白い円は平和を表すとされる。" },
        { text: "赤い三日月と星はイスラム文化で用いられてきた伝統的な図柄。19世紀のオスマン帝国の旗を参考にしながら、中央の白い円によって独自の旗になった。" },
      ],
    },
    trivia: [
      "南部のタタウィンやトズール、ジェルバ島などは、映画「スター・ウォーズ」シリーズの惑星タトゥイーンのロケ地として知られる。",
      "唐辛子を使う調味料ハリッサの製法や食習慣は、2022年にUNESCO無形文化遺産に登録された。世界遺産とは別の制度である。",
    ],
    foodCulture:
      "クスクス(小麦の細かな粒を蒸し、野菜や肉などと合わせる)、ブリック(薄い生地で卵などを包んで揚げる料理)、ハリッサ(唐辛子を使った調味料)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "カルタゴ遺跡", description: "地中海交易で栄えた古代都市と、後のローマ時代の遺跡。", illustrationId: null },
      { name: "エル・ジェムの円形闘技場", description: "ローマ時代の大規模な観客用建築である円形闘技場。", illustrationId: null },
      { name: "チュニス旧市街", description: "モスクや市場、歴史的な住宅などが残る旧市街。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  cl: {
    catchphrase: "砂漠から氷河まで、南北に伸びる大地",
    introduction:
      "南アメリカの太平洋沿岸に細長く広がる国。北部のアタカマ砂漠、アンデス山脈、南部の氷河など、地域によって景観が大きく異なる。",
    basicInfo: {
      population: { display: "約1,986万人", statYear: 2025 },
      area: { km2: 756000 },
      officialLanguages: ["スペイン語"],
      officialLanguagesNote: "憲法に公用語の明文規定はなく、スペイン語が事実上の公用語として機能している。",
      currencies: [{ name: "チリ・ペソ", code: "CLP" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "空と太平洋を表すという解釈がある。" },
        { color: "白", text: "アンデス山脈の雪を表すとされる。" },
        { color: "赤", text: "独立のために流された血を表すとされる。" },
        { text: "白い一つ星は立法・行政・司法の三権や、単一国家としてのまとまりを象徴するという解釈をチリ政府が紹介している。1817年10月18日に採用され、「孤独な星(La Estrella Solitaria)」と呼ばれる。" },
      ],
    },
    trivia: [
      "世界有数の銅生産国で、2024年時点で世界の銅生産量の2割以上(米国地質調査所によると約24%)を占めるとされる。",
      "南北の長さは約4,270kmに及び、世界で最も南北に長い国とされる。",
    ],
    foodCulture:
      "エンパナーダ(肉などの具を生地で包んで焼く、または揚げる料理)、パステル・デ・チョクロ(トウモロコシの生地を肉などに重ねて焼く料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ラパ・ヌイ国立公園", description: "ラパ・ヌイ(イースター島)の人々が築いた祭祀施設やモアイ像が残る文化遺産。", illustrationId: null },
      { name: "バルパライソの海港都市の歴史地区", description: "丘の斜面に広がる、海上交易で栄えた港町の歴史地区。", illustrationId: null },
      { name: "チロエの教会群", description: "島の木造建築とキリスト教文化の融合を伝える16の教会。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  tv: {
    catchphrase: "青い海に浮かぶ、9つの島々の国",
    introduction:
      "南太平洋にある小さな島国。サンゴ礁に由来する低い島々からなり、海と深く結びついた生活文化を持つ一方、海面上昇などの課題に直面している。",
    basicInfo: {
      population: { display: "約0.9万人", statYear: 2025 },
      area: { km2: 26 },
      officialLanguages: ["ツバル語", "英語"],
      currencies: [{ name: "オーストラリア・ドル", code: "AUD" }],
    },
    flagMeaning: {
      items: [
        { color: "水色", text: "島々を囲む海を表すとされる。" },
        { text: "左上のユニオンジャックは英国との歴史的な関係を示す。9つの黄色い星は国を構成する9つの島・環礁を表し、その配置は島々の位置関係を模している。1978年の独立時の旗を基に、一時期の変更を経て1997年にユニオンジャックを含む意匠が復活した。" },
      ],
    },
    trivia: [
      "常備軍を持たず、治安維持は警察が担っている。",
      "インターネットの国別ドメイン「.tv」はツバルに割り当てられている。",
    ],
    foodCulture:
      "プラカ(タロイモの仲間で、島の伝統的な主食の一つ)、魚とココナツ(魚をココナツクリームと合わせる料理など)。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },
  dk: {
    catchphrase: "海と暮らしを結ぶ、北欧の王国",
    introduction:
      "ユトランド半島と多くの島々に広がる北欧の国。海運、デザイン、自転車文化などで知られ、グリーンランドとフェロー諸島はデンマーク王国の自治領である。",
    basicInfo: {
      population: { display: "約605万人", statYear: 2026 },
      area: { km2: 43000 },
      officialLanguages: ["デンマーク語"],
      officialLanguagesNote: "憲法に公用語の明文規定はなく、デンマーク語が事実上の公用語として機能している。",
      currencies: [{ name: "デンマーク・クローネ", code: "DKK" }],
    },
    flagMeaning: {
      items: [
        { text: "赤地に白い十字はダンネブロと呼ばれる旗で、白い十字はキリスト教の伝統と結びついている。十字の交点が左に寄る形は、他の北欧諸国の旗にも見られる。1219年に現在のエストニアで旗が天から降ったという伝説があるが、史実として確定した話ではない。" },
      ],
    },
    trivia: [
      "誕生日には、国旗ダンネブロをかたどった小さな旗でケーキを飾る習慣がある。",
      "EU加盟国の中で、ユーロを導入していない国の一つ。独自の通貨を維持するオプトアウト(適用除外)を持つ。",
    ],
    foodCulture:
      "スモーブロー(ライ麦パンに魚や肉などをのせるオープンサンド)、フリカデラ(ひき肉を丸めて焼く料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "イェリング墳墓群、ルーン文字石碑群と教会", description: "古墳とルーン文字の石碑が、王国の形成やキリスト教化を伝える。", illustrationId: null },
      { name: "クロンボー城", description: "デンマークとスウェーデンの間の海峡に面した城。", illustrationId: null },
      { name: "ヴァイキング時代の環状要塞群", description: "10世紀後半に造られた5つの円形要塞群。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  de: {
    catchphrase: "歴史と技術が息づく、ヨーロッパの中心",
    introduction:
      "ヨーロッパ中央部に位置し、9か国と国境を接する。歴史的な街並みや音楽、工業技術、豊かな森林など、多彩な特色がある。",
    basicInfo: {
      population: { display: "約8,347万人", statYear: 2025 },
      area: { km2: 357000 },
      officialLanguages: ["ドイツ語(公用語)"],
      officialLanguagesNote: "基本法(憲法)自体はドイツ語を公用語と明記していないが、行政手続法第23条・裁判所構成法第184条がドイツ語を行政・裁判の言語と定めている。",
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { text: "黒・赤・金は、19世紀の統一と自由を求める運動の象徴となった三色である。1848年にはドイツ連邦と国民議会がこの三色を採用し、1949年に連邦共和国の基本法でこの三色が国旗の色に定められた。個々の色に割り当てられた公式な意味はない。" },
      ],
    },
    trivia: [
      "1990年10月3日に東西ドイツが統一され、現在は「ドイツ統一の日」という祝日である。",
      "ドイツ国歌の旋律は、作曲家ハイドンが1797年に作った曲に由来する。",
    ],
    foodCulture:
      "ブラートヴルスト(焼いて食べるソーセージ)、プレッツェル(結び目のような形をしたパン)、ザワークラウト(キャベツを乳酸発酵させた食品)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ケルン大聖堂", description: "ゴシック建築を代表する大聖堂。長い年月をかけて建設された。", illustrationId: null },
      { name: "アーヘン大聖堂", description: "カール大帝の宮廷礼拝堂を中心とする歴史的な聖堂。", illustrationId: null },
      { name: "ヴァイマル、デッサウ、ベルナウのバウハウスとその関連遺産群", description: "近代建築やデザインに大きな影響を与えた学校の関連建築群。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  tg: {
    catchphrase: "海岸から丘陵へ、多彩な文化が続く国",
    introduction:
      "西アフリカのギニア湾に面する南北に細長い国。海岸部から丘陵、北部のサバンナへと景観が変化し、地域ごとに多様な文化がある。",
    basicInfo: {
      population: { display: "約859万人", statYear: 2025 },
      area: { km2: 56790 },
      officialLanguages: ["フランス語(公用語)", "エウェ語(国家語)", "カビエ語(国家語)"],
      officialLanguagesNote: "現行憲法(2024年施行)は公用語の指定を法律事項とし、フランス語が実務上の公用語として機能している。エウェ語・カビエ語は国家語である。",
      currencies: [{ name: "西アフリカCFAフラン", code: "XOF" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "森林や農業、希望を表す。" },
        { color: "黄", text: "信念や地下資源、共通の未来へ向かう成熟を表す。" },
        { text: "赤い四角は独立や民主主義、法の支配のために命を落とした人々の犠牲を表し、白い星は平和、光、知性を表す。1960年4月27日の独立時に採用され、緑3本と黄2本の横帯が交互に並ぶ。" },
      ],
    },
    trivia: [
      "トーゴの国旗は美術家ポール・アヒーによってデザインされた。",
      "国名はトーゴ湖畔の町トーゴヴィルに由来するとされ、現地のエウェ語で「湖」や「川の向こう側」を意味するなど、複数の説明がある。",
    ],
    foodCulture:
      "パート(トウモロコシなどを使った練り状の主食。葉野菜などのソースを添える)、フフ(ゆでたヤムイモなどをついて練り、落花生のソースなどと合わせる)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "クタマク、バタマリバ人の土地", description: "ベナンと共有する文化遺産。バタマリバの土造りの塔状住居が特徴。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  do: {
    catchphrase: "カリブのリズムが響く島国",
    introduction:
      "カリブ海のイスパニョーラ島東部を占め、同じ島の西部にハイチがある。海岸には美しい砂浜が広がり、内陸には山地が連なる。スペイン植民地時代の建築とアフリカ系の文化が交わり、独自の音楽や料理が育まれた。",
    basicInfo: {
      population: { display: "約1,152万人", statYear: 2025 },
      area: { km2: 48442 },
      officialLanguages: ["スペイン語(公用語)"],
      officialLanguagesNote: "憲法第5条に基づく。",
      currencies: [{ name: "ドミニカ・ペソ", code: "DOP" }],
    },
    flagMeaning: {
      items: [
        { color: "紺", text: "自由を象徴するとされる。" },
        { color: "赤", text: "独立のために流された英雄たちの血を表すとされる。" },
        { color: "白", text: "中央の十字は救いを象徴するとされ、旗を4つの区画に分けている。" },
        { text: "中央の紋章には開いた聖書と十字架、月桂樹とヤシの枝が描かれ、「神・祖国・自由」の標語が記される。" },
      ],
    },
    trivia: [
      "メレンゲ(軽快なリズムの音楽と踊り)は、2016年にユネスコ無形文化遺産に登録された。",
      "バチャータ(ギターを中心に演奏され、二人で踊ることの多い音楽)は、2019年にユネスコ無形文化遺産に登録された。",
    ],
    foodCulture:
      "ラ・バンデーラ(米、赤い豆、肉の煮込みなどを組み合わせた定番の昼食。名前はスペイン語で「旗」を意味する)、サンコーチョ(複数の肉や根菜を煮込む具だくさんの料理。アボカドなどを添えることもある)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "サントドミンゴの植民都市", description: "16世紀のスペイン植民地時代の街路や建築が残る、現在の首都の発祥地。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  dm: {
    catchphrase: "熱帯雨林と火山のネイチャーアイランド",
    introduction:
      "小アンティル諸島にある火山性の島国。急な山々と深い熱帯雨林が広がり、滝や温泉など火山活動が生んだ自然景観が特徴だ。英語のほかフランス語系のクレオール語も話され、カリブ海の多様な文化が息づく。",
    basicInfo: {
      population: { display: "約6.6万人", statYear: 2023 },
      area: { km2: 750 },
      officialLanguages: ["英語(公用語)"],
      currencies: [{ name: "東カリブ・ドル", code: "XCD" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "島を覆う豊かな森林と生命力あふれる自然を表す。" },
        { color: "黄", text: "太陽の光、柑橘類やバナナなどの農産物、島の先住民の歴史を表す。" },
        { color: "黒", text: "農業を支える肥沃な土とアフリカに由来する人々の文化を表す。" },
        { color: "白", text: "川や滝の清らかさと、人々の純粋な願いを表す。" },
        { color: "赤", text: "中央の円は社会正義を重んじる姿勢を表す。" },
        { text: "黄・黒・白が重なった十字はキリスト教の三位一体を表す。" },
        { text: "国鳥ミカドボウシインコは高い目標への飛翔を、緑の10個の星は平等な地位を持つ10の行政区と希望を表す。" },
      ],
    },
    trivia: [
      "島の先住民カリナゴの人々には、植物の繊維を使ったかご編みや工芸などの伝統が受け継がれている。",
      "国土は約750平方キロメートルで、日本の奄美大島とほぼ同じ広さ。",
    ],
    foodCulture:
      "カラルー(タロイモの仲間の葉などを煮込む緑色のスープ。肉や野菜を加えることもあり、国を代表する料理)、ベイクスと塩漬け魚(揚げたパン状の生地と塩漬け魚を組み合わせて食べるカリブ海の料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "モルヌ・トロワ・ピトン国立公園", description: "熱帯林の中に火山や噴気孔、湖などが広がる自然地域。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  tt: {
    catchphrase: "二つの島が織りなすカリブの文化",
    introduction:
      "南米ベネズエラ沖のトリニダード島とトバゴ島を中心とする国。天然ガスや石油の産業が発達し、アフリカ系やインド系など多様な背景を持つ人々が暮らす。熱帯の森林や海岸にも恵まれ、島ごとに異なる風景が広がる。",
    basicInfo: {
      population: { display: "約137万人", statYear: 2023 },
      area: { km2: 5130 },
      officialLanguages: ["英語(公用語)"],
      currencies: [{ name: "トリニダード・トバゴ・ドル", code: "TTD" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "国土と人々の活力、太陽の温かさ、勇気と親しみやすさを表す。火の象徴でもある。" },
        { color: "黒", text: "人々の強い結び付き、大地の豊かさ、共通の目的に向かう力を表す。" },
        { color: "白", text: "島々を結ぶ海と、人々の平等、清らかな願いを表す。" },
        { text: "独立委員会が1962年に選んだデザイン。赤・白・黒は火・水・大地の三要素も象徴する。" },
      ],
    },
    trivia: [
      "スティールパンは金属の容器を加工して音階を作る打楽器。1930〜40年代から発展し、2024年に正式な国の楽器となった。",
      "トリニダード島のピッチ湖には天然のアスファルトが集まり、道路舗装などの資材に利用されてきた。",
    ],
    foodCulture:
      "ダブルス(揚げた平たい生地2枚でカレー味のひよこ豆を挟む軽食。屋台などで親しまれている)、ベイク・アンド・シャーク(揚げたパンに味付けしたサメの肉を挟む海辺の軽食)。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },
  tm: {
    catchphrase: "砂漠に刻まれたシルクロードの記憶",
    introduction:
      "中央アジアのカスピ海東岸に位置し、国土の広い範囲をカラクム砂漠が占める。古くから東西交易の中継地としてオアシス都市が栄えた。天然ガス資源が豊富で、遊牧生活に由来する織物や馬の文化も知られている。",
    basicInfo: {
      population: { display: "約760万人", statYear: 2025 },
      area: { km2: 488000 },
      officialLanguages: ["トルクメン語(国家語)"],
      officialLanguagesNote: "憲法はトルクメン語を国家語と定める(2016年改正版)。",
      currencies: [{ name: "トルクメニスタン・マナト", code: "TMT" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "生命が続いていくことと創造を象徴する。" },
        { text: "白い三日月と5つの星は国民の結束を象徴する。月と星は生命や新たな始まりにも結び付けられている。" },
        { text: "旗竿側の赤系の帯には伝統的な5種類のじゅうたん文様が並ぶ。国民の友情と結束、受け継がれてきた歴史を表す。" },
        { text: "交差した2本のオリーブの枝は平和と中立を表す。永世中立の地位を得た後に旗に加えられた。" },
      ],
    },
    trivia: [
      "アハルテケ馬(この地域で育まれた馬の品種)の飼育や飾り付けの技術・習慣は、2023年にユネスコ無形文化遺産に登録された。",
      "伝統的な手織りじゅうたんの技術は、2019年にユネスコ無形文化遺産に登録された。",
    ],
    foodCulture:
      "プロフ(米や肉などを炊き込む料理。トルクメニスタンでは祝いの席にも登場する)、イシュレキ(肉の具を生地で包んで焼くパイのような料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "古代メルヴ", description: "オアシスに栄えた歴代の都市や集落の跡が残る、広大な考古遺跡。", illustrationId: null },
      { name: "クニヤ・ウルゲンチ", description: "中世の都市に由来する霊廟やモスク、高さ約60メートルのミナレットが残る。", illustrationId: null },
      { name: "ニサのパルティア王国要塞群", description: "古代パルティア帝国の首都だったニサに残る要塞遺跡。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  tr: {
    catchphrase: "二つの大陸が出会う歴史の十字路",
    introduction:
      "国土の大部分はアナトリア半島にあり、一部はヨーロッパ側に広がる。古代からさまざまな文明や帝国が栄え、遺跡やモスクなどに歴史の重なりが見える。黒海や地中海に面し、内陸には広い高原が広がる。",
    basicInfo: {
      population: { display: "約8,609万人", statYear: 2025 },
      area: { km2: 780576 },
      officialLanguages: ["トルコ語(公用語)"],
      currencies: [{ name: "トルコ・リラ", code: "TRY" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "オスマン帝国時代の旗から受け継がれた赤い地色。" },
        { text: "白い三日月と星はオスマン帝国末期から続く図案。1844年の旗を基に、共和国でも形が引き継がれた。" },
        { text: "1936年に国旗法で規格が定められ、1983年には新しい国旗法が制定された。月と星の由来には伝説もあるが、歴史的事実とは区別される。" },
      ],
    },
    trivia: [
      "イスタンブールはボスポラス海峡を挟んで広がる。黒海とマルマラ海をつなぐ重要な海峡だ。",
      "トルココーヒー(細かくひいた豆を小鍋で水とともに加熱する飲み物)は、客を迎える習慣なども含め2013年にユネスコ無形文化遺産に登録された。",
    ],
    foodCulture:
      "ケバブ(肉を串焼きや回転焼きなどで調理する料理の総称。地域によって肉の種類や焼き方が異なる)、バクラヴァ(薄い生地にピスタチオなどのナッツを重ね、焼いた後に甘いシロップをしみ込ませる菓子)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "イスタンブール歴史地域", description: "アヤソフィアなど、ビザンツ帝国やオスマン帝国の時代を伝える建造物が残る。", illustrationId: null },
      { name: "ギョレメ国立公園とカッパドキアの岩窟群", description: "侵食で生まれた奇岩と、岩を掘って造られた教会や地下都市が残る地域。", illustrationId: null },
      { name: "ヒエラポリスとパムッカレ", description: "温泉水が造った白い石灰棚と、古代都市ヒエラポリスの遺跡が共存する。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  to: {
    catchphrase: "南太平洋に息づく王国の伝統",
    introduction:
      "南太平洋に点在する島々からなるポリネシアの王国。サンゴ礁の島や火山島があり、島ごとに異なる景観が見られる。現在も国王をいただく立憲君主制をとり、歌や踊り、共同で食事を楽しむ文化が受け継がれている。",
    basicInfo: {
      population: { display: "約10.4万人", statYear: 2024 },
      area: { km2: 720 },
      officialLanguages: ["トンガ語", "英語"],
      officialLanguagesNote: "憲法は法律を両言語で公布することを定めるが、英語を公用語と明記する条項は確認できていない。",
      currencies: [{ name: "パアンガ", code: "TOP" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "キリストの血と犠牲を表すとされる。" },
        { color: "白", text: "純粋さを表すとされる。" },
        { text: "赤い十字はキリスト教の信仰を象徴する。憲法第47条は国旗を変更しないことを定めている。" },
      ],
    },
    trivia: [
      "かぼちゃは農業の主要作物の一つで、かつて輸出商品として成功した。",
      "ラカラカは大勢が列を作り、歌や語りと身ぶりを合わせる伝統芸能。王国の重要な式典でも披露される。",
    ],
    foodCulture:
      "ルー・プル(牛肉とココナッツミルクをタロイモの葉で包んで加熱する料理)、オタ・イカ(生魚をレモンなどの果汁とココナッツクリームで味付けする料理)。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },
  ng: {
    catchphrase: "多彩な文化が躍動するアフリカの大国",
    introduction:
      "西アフリカのギニア湾に面し、南部の熱帯林から北部の乾燥地帯まで多様な自然が広がる。250を超えると推定される民族が暮らし、それぞれの言語や文化を受け継ぐ。アフリカで特に多くの人口を抱える国だ。",
    basicInfo: {
      population: { display: "約2億3,752万人", statYear: 2025 },
      area: { km2: 923773 },
      officialLanguages: ["英語(公用語)"],
      currencies: [{ name: "ナイラ", code: "NGN" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "豊かな自然資源や国土の恵みを表す。" },
        { color: "白", text: "平和と国民の結束を表す。" },
        { text: "1959年の公募で学生だったマイケル・タイウォ・アキンクンミの案が選ばれ、1960年の独立時に正式に掲げられた。" },
      ],
    },
    trivia: [
      "ノリウッドはナイジェリアの映画産業の通称。現地の言語や生活を描く映画が数多く制作され、海外にも広がっている。",
      "1991年12月に、海沿いのラゴスから内陸のアブジャへ首都が移された。",
    ],
    foodCulture:
      "ジョロフライス(トマトや唐辛子を使って米を炊き込む西アフリカの料理。国や地域によって味付けが異なる)、エグシスープ(ウリ科の植物の種をすりつぶしてとろみを付け、野菜や肉・魚などを加える煮込み料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "スクルの文化的景観", description: "丘の上の首長の宮殿、段々畑、かつての製鉄の跡が残る文化的景観。", illustrationId: null },
      { name: "オスン・オソボ聖林", description: "ヨルバの信仰に関わる聖なる森。川沿いに神々をまつる祠や彫像が点在する。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  nr: {
    catchphrase: "赤道の南に輝く小さな島国",
    introduction:
      "太平洋の赤道近くに浮かぶ一つの島からなる小国。沿岸部の平地に住居や主要施設が集まり、内陸ではかつてリン鉱石の採掘が盛んに行われた。島の面積が小さく、食料や生活物資の多くを海外からの輸入に頼っている。",
    basicInfo: {
      population: { display: "約1.2万人", statYear: 2024 },
      area: { km2: 21.1 },
      officialLanguages: ["ナウル語", "英語"],
      officialLanguagesNote: "英語も行政・商業で広く使われており、資料によっては両言語を公用語として扱う。",
      currencies: [{ name: "オーストラリア・ドル", code: "AUD" }],
    },
    flagMeaning: {
      items: [
        { color: "紺", text: "島を囲む太平洋を表す。" },
        { color: "黄", text: "旗の中央を横切る線は赤道を表す。" },
        { text: "白い星は赤道のすぐ南にある島の位置を示す。星の12本の光は、ナウルの伝統的な12部族を表す。" },
      ],
    },
    trivia: [
      "ナウル語では島をナオエロ(Naoero)と呼ぶ。外務省も英語の正式国名を Republic of Naoero と表記している。",
      "国土は約21平方キロメートル。東京都品川区とほぼ同じ広さだ。",
    ],
    foodCulture:
      "ココナッツ・フィッシュ(マグロなどの魚にココナッツとライムを組み合わせる料理)、中華料理(島には中国系の住民も暮らし、中華料理店の料理が日常の食文化の一部になっている)。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },
  na: {
    catchphrase: "砂漠と大西洋が出会う大地",
    introduction:
      "アフリカ南西部に位置し、大西洋岸にはナミブ砂漠が広がる。内陸の乾燥した草原には野生動物が生息し、地下にはダイヤモンドなどの鉱物資源がある。さまざまな言語や文化を持つ人々が暮らす。",
    basicInfo: {
      population: { display: "約309万人", statYear: 2025 },
      area: { km2: 824000 },
      officialLanguages: ["英語(公用語)"],
      currencies: [{ name: "ナミビア・ドル", code: "NAD" }, { name: "南アフリカ・ランド", code: "ZAR" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "空と大西洋、海の資源、雨や水の大切さを表す。" },
        { color: "赤", text: "国民の勇気と、誰もが平等に機会を得られる未来を築く決意を表す。" },
        { color: "白", text: "平和と結束を表す。" },
        { color: "緑", text: "植物と農業資源を表す。" },
        { text: "金色の太陽は12本の光を放ち、生命とエネルギーを表す。" },
      ],
    },
    trivia: [
      "1990年3月21日に独立し、現在もこの日が独立記念日となっている。",
      "大西洋沿岸では霧が砂漠に水分をもたらし、乾燥した環境に生きる生物を支えている。",
      "通貨ナミビア・ドルは南アフリカ・ランドと1対1で固定されており、ランド自体もナミビア国内で法定通貨として通用する。",
    ],
    foodCulture:
      "カパナ(香辛料で味付けした肉を直火で焼く料理。パンや野菜の付け合わせと食べることもある)、マハングの粥(トウジンビエの粉を煮て固めた主食。肉や野菜などの料理を添えて食べる)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "トゥウェイフルフォンテーン", description: "狩猟採集民の暮らしや儀礼を伝える岩刻画や岩絵が残る。", illustrationId: null },
      { name: "ナミブ砂海", description: "大西洋沿岸の砂丘に霧が水分をもたらす、独特の生態系を持つ砂漠。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ni: {
    catchphrase: "火山と湖が彩る中央アメリカ",
    introduction:
      "中央アメリカに位置し、太平洋とカリブ海の両方に面する。太平洋側には火山が連なり、国内には大きな湖がある。地域によって自然や文化が異なり、スペイン語圏の伝統に先住民やカリブ海沿岸の文化が重なっている。",
    basicInfo: {
      population: { display: "約691万人", statYear: 2024 },
      area: { km2: 130370 },
      officialLanguages: ["スペイン語(公用語)"],
      officialLanguagesNote: "カリブ海沿岸地域では、英語系クレオール語・ミスキト語・マヤンナ語・ウルワ語・ガリフナ語・ラマ語も公的に用いられる。",
      currencies: [{ name: "コルドバ", code: "NIO" }],
    },
    flagMeaning: {
      items: [
        { color: "青", text: "上下の青い帯は正義と誠実さを表す。" },
        { color: "白", text: "中央の白い帯は純粋さと誠実な品性を表す。青と白の配色は中央アメリカ連邦に由来する。" },
        { text: "中央の紋章には二つの海に挟まれた火山が5つ並び、ニカラグア・グアテマラ・ホンジュラス・エルサルバドル・コスタリカの結束を表す。" },
        { text: "虹は平和を、赤いフリギア帽は自由を象徴する。" },
      ],
    },
    trivia: [
      "ニカラグア湖に浮かぶオメテペ島は、コンセプシオン火山とマデラス火山が特徴的な景観をつくる。",
      "エル・グエグエンセは音楽や踊りを取り入れた風刺劇。植民地支配に対する批判をユーモアで表現する伝統芸能として、ユネスコ無形文化遺産に登録されている。",
    ],
    foodCulture:
      "ガジョ・ピント(米と赤い豆をタマネギや香辛料と炒め合わせる定番料理)、ナカタマル(トウモロコシの生地に豚肉や米、ジャガイモなどを入れ、葉で包んで蒸す料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "レオン・ビエホ遺跡群", description: "16世紀のスペイン植民都市の遺跡。教会や住宅などの跡が残る。", illustrationId: null },
      { name: "レオン大聖堂", description: "スペインの建築文化と地域の特色が融合した、バロック様式を伝える大聖堂。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ne: {
    catchphrase: "砂漠と大河が出会うサヘルの国",
    introduction:
      "西アフリカの内陸国。北にはサハラ砂漠が広がり、南西部をニジェール川が流れる。乾燥した土地で育まれた交易や牧畜の文化が息づく。",
    basicInfo: {
      population: { display: "約2,792万人", statYear: 2025 },
      area: { km2: 1267000 },
      officialLanguages: ["ハウサ語(国語)", "フランス語・英語(業務言語)"],
      officialLanguagesNote: "2025年の再建憲章(第12条)に基づく。",
      currencies: [{ name: "西アフリカCFAフラン", code: "XOF" }],
    },
    flagMeaning: {
      items: [
        { color: "オレンジ", text: "北部に広がるサハラ砂漠の乾いた大地を表すとされる。" },
        { color: "白", text: "純粋さを表すとされる。" },
        { color: "緑", text: "南部の肥沃な土地や希望を表すとされる。" },
        { text: "中央のオレンジ色の円は太陽を表すとされる。" },
      ],
    },
    trivia: [
      "国名はニジェール川に由来する。隣国ナイジェリアも同じ川に由来する名前を持つ。",
      "アガデスには土を使った建築が残り、サハラを横断する交易の歴史を伝えている。",
    ],
    foodCulture:
      "トー(雑穀の粉を練って作る主食。野菜や肉のソースなどを添える)、キリシ(薄く切った肉を乾燥させ、香辛料などで味付けする食品)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "アガデス歴史地区", description: "土造りの建築が残るサハラ交易の拠点。", illustrationId: null },
      { name: "アイル・テネレ自然保護区群", description: "砂漠と山地の景観を守る広大な保護区。", illustrationId: null },
      { name: "W・アルリ・ペンジャリ自然公園群", description: "ベナン、ブルキナファソと共有する野生動物の生息地。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  jp: {
    catchphrase: "四季と伝統、先端技術が交わる島国",
    introduction:
      "東アジアの太平洋に位置する島国。本州・北海道・九州・四国を中心に多くの島から成り、山地や火山が多い。地域ごとに異なる食や祭りの文化がある。",
    basicInfo: {
      population: { display: "約1億2,260万人", statYear: 2026 },
      area: { km2: 377973.68 },
      officialLanguages: ["日本語(事実上の公用語)"],
      officialLanguagesNote: "日本語を公用語と定める法律はないが、裁判所法第74条が裁判での使用を定める。",
      currencies: [{ name: "円", code: "JPY" }],
    },
    flagMeaning: {
      items: [
        { color: "白", text: "白地に赤い円を配したデザイン。国旗・国歌法は色自体の象徴的な意味を定めていない。" },
        { text: "赤い円は太陽を表す。日の丸と呼ばれ、1999年の国旗・国歌法で日章旗が国旗と明記された。" },
      ],
    },
    trivia: [
      "国土地理院が2023年に公表した集計では、日本の島は14,125島。地図の精度向上で従来の集計が見直された。",
      "1964年に東海道新幹線が開業し、高速鉄道の発展に大きな影響を与えた。",
      "和食は2013年にユネスコ無形文化遺産に登録された。建物や自然を対象とする世界遺産とは別の制度。",
    ],
    foodCulture:
      "寿司(酢飯と魚介類などを組み合わせる料理。握り、巻き寿司など多彩な形がある)、そば(そば粉を使った麺料理。冷たいざるそばや温かいかけそばなどがある)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "富士山―信仰の対象と芸術の源泉", description: "山への信仰や絵画などの文化を伝える。文化遺産。", illustrationId: null },
      { name: "姫路城", description: "白い城壁と優美な姿で知られる近世の城郭。", illustrationId: null },
      { name: "屋久島", description: "多雨の山地に樹齢の長いスギなどの森林が広がる。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  nz: {
    catchphrase: "南十字星の下、山と海が織りなす島国",
    introduction:
      "南太平洋にある国で、北島と南島が中心。氷河を抱く山々、火山、海岸など多様な自然があり、先住民マオリの文化も大切な位置を占めている。",
    basicInfo: {
      population: { display: "約532万人", statYear: 2025 },
      area: { km2: 270534 },
      officialLanguages: ["英語(公用語)", "マオリ語(公用語)", "ニュージーランド手話(公用語)"],
      officialLanguagesNote: "2026年8月施行の英語言語法により英語も公用語に追加され、3言語体制となった。",
      currencies: [{ name: "ニュージーランド・ドル", code: "NZD" }],
    },
    flagMeaning: {
      items: [
        { color: "紺", text: "周囲に広がる海と空を表す。" },
        { text: "左上のユニオンジャックはイギリスとの歴史的な関係を示す。" },
        { text: "白い縁取りの赤い4つの星は南十字星を表し、南半球にあることを示す。" },
      ],
    },
    trivia: [
      "2015〜2016年に国旗変更をめぐる国民投票が行われ、現在の国旗が維持された。",
      "キーウィは夜行性の飛べない鳥。国民を親しみを込めてキーウィと呼ぶこともある。",
    ],
    foodCulture:
      "ハンギ(熱した石を使って土の中で肉や野菜などを蒸し焼きにするマオリの伝統的な調理法)、パブロバ(メレンゲを焼き、果物やクリームをのせる菓子。発祥地には諸説ある)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "トンガリロ国立公園", description: "火山の景観とマオリの信仰に結びつく複合遺産。", illustrationId: null },
      { name: "テ・ワヒポウナム―南西ニュージーランド", description: "氷河、山岳、フィヨルドが見られる自然遺産。", illustrationId: null },
      { name: "ニュージーランドの亜南極諸島", description: "海鳥などが暮らす南方の島々。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  np: {
    catchphrase: "ヒマラヤの峰々と祈りの文化が息づく国",
    introduction:
      "インドと中国に挟まれた内陸国。北にヒマラヤ山脈、南には平野が広がる。多くの民族と言語が共存し、ヒンドゥー教や仏教の文化が見られる。",
    basicInfo: {
      population: { display: "約2,962万人", statYear: 2025 },
      area: { km2: 147000 },
      officialLanguages: ["ネパール語(連邦の公用語)"],
      officialLanguagesNote: "各州は州法で、ネパール語に加え独自の公用語を定めることができる。",
      currencies: [{ name: "ネパール・ルピー", code: "NPR" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "憲法で定められた国の色である深紅色(クリムゾン)。国花はシャクナゲで、深紅は勇気を表すとも説明される。" },
        { color: "紺", text: "縁取りの色。平和を表すとされる。" },
        { text: "伝統的な二連の旗の形。ヒマラヤの山々を連想させるという解釈もある。" },
        { text: "上部の白い月には8本、下部の白い太陽には12本の光線があり、国の永続を願う象徴とも解釈される。" },
      ],
    },
    trivia: [
      "独立国の国旗で唯一、四角形ではない。憲法の附則第1には線や円を使った作図手順まで定められている。",
      "エベレスト(ネパール名サガルマータ)は中国との国境に位置し、標高は8,848.86メートル。",
    ],
    foodCulture:
      "ダルバート(豆のスープとご飯を中心に、野菜のおかずなどを組み合わせる食事)、モモ(肉や野菜などを包んで蒸す餃子に似た料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "カトマンズの谷", description: "王宮広場や寺院などの歴史的建造物。", illustrationId: null },
      { name: "サガルマータ国立公園", description: "エベレストを含むヒマラヤの山岳地帯。", illustrationId: null },
      { name: "ルンビニ―仏陀の生誕地", description: "仏教の開祖が生まれた地として知られる。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  no: {
    catchphrase: "フィヨルドと北極圏の光が彩る国",
    introduction:
      "スカンディナビア半島の西側に位置し、海が深く入り込んだフィヨルドが有名。北極圏にまたがり、夏の白夜や冬のオーロラが見られる地域がある。",
    basicInfo: {
      population: { display: "約561万人", statYear: 2025 },
      area: { km2: 386000, note: "本土とスヴァールバル諸島などを含む概数。" },
      officialLanguages: ["ノルウェー語(書き言葉はブークモールとニーノシュクの2つ)", "サーミ語(行政地域で公的地位)"],
      currencies: [{ name: "ノルウェー・クローネ", code: "NOK" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "地色の赤は、白・紺とともにデンマークの旗と共通する配色で、両国の歴史的な結びつきが見られる。" },
        { color: "白", text: "十字の縁取りの白も、赤・紺とともにデンマークの旗と共通する配色の一つ。" },
        { color: "紺", text: "十字の色。北欧協力機構の説明では、かつてのスウェーデンとの連合を象徴する。" },
        { text: "十字の交点が旗竿側に寄った北欧に共通する意匠(北欧十字)。現在につながるデザインは1821年に選ばれた。" },
      ],
    },
    trivia: [
      "フィヨルドは主に氷河が谷を削り、その後に海水が入り込んでできた地形。",
      "他のノーベル賞とは異なり、平和賞の授賞式はノルウェーのオスロで行われる。",
    ],
    foodCulture:
      "フォーリコール(羊肉とキャベツを煮込んだ家庭料理)、ブルーノスト(乳清などを煮詰めて作る茶色い乳製品。甘みのある風味が特徴)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "西ノルウェーフィヨルド群", description: "ガイランゲルフィヨルドとネーロイフィヨルドの雄大な景観。", illustrationId: null },
      { name: "ブリッゲン", description: "港町ベルゲンに残る木造の歴史的商館街。", illustrationId: null },
      { name: "ウルネスの木造教会", description: "北欧の木造教会建築を伝える。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  bh: {
    catchphrase: "真珠の海と古代交易の記憶を持つ島国",
    introduction:
      "ペルシャ湾に位置する島国。古くから交易と真珠採取で栄え、現在は金融や石油関連産業なども発展している。",
    basicInfo: {
      population: { display: "約160万人", statYear: 2025 },
      area: { km2: 786.8 },
      officialLanguages: ["アラビア語(公用語)"],
      officialLanguagesNote: "憲法第2条に基づく。",
      currencies: [{ name: "バーレーン・ディナール", code: "BHD" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "ペルシャ湾沿岸で歴史的に用いられた赤い旗の伝統を受け継ぐ。" },
        { color: "白", text: "周辺諸国の旗との区別や歴史的な条約との関係が指摘される。" },
        { text: "5つの白い突起はイスラム教の五行を表すと説明される。カタールの国旗との見分け方は、バーレーンが赤で突起5つ、カタールがえんじ色で突起9つ。" },
      ],
    },
    trivia: [
      "養殖真珠が普及する以前、天然真珠の採取と交易は島の経済を支えた。",
      "キング・ファハド・コーズウェイでサウジアラビアとつながっている。",
    ],
    foodCulture:
      "マチブース(香辛料で味付けした米と肉や魚を組み合わせる料理)、ハルワ(砂糖やでんぷん、香辛料などで作る甘い菓子)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "バーレーン要塞―古代ディルムンの港と首都", description: "古代交易都市の歴史が重なる遺跡。", illustrationId: null },
      { name: "真珠採取―島の経済を物語る遺産", description: "真珠産業に関わる建物や海の環境を伝える。", illustrationId: null },
      { name: "ディルムンの墳墓群", description: "古代の多数の墓が残る考古遺跡。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ht: {
    catchphrase: "独立の歴史と豊かな芸術が息づくカリブの国",
    introduction:
      "カリブ海のイスパニョーラ島西部を占め、東はドミニカ共和国と接する。独立の歴史や、絵画、音楽、食に独自の文化が見られる。",
    basicInfo: {
      population: { display: "約1,191万人", statYear: 2025 },
      area: { km2: 27750 },
      officialLanguages: ["ハイチ・クレオール語(公用語)", "フランス語(公用語)"],
      officialLanguagesNote: "1987年憲法第5条に基づく。",
      currencies: [{ name: "グールド", code: "HTG" }],
    },
    flagMeaning: {
      items: [
        { color: "紺", text: "上部の青は、フランス三色旗を背景に、独立運動を担った人々の団結を表したとされる(下部の赤と対になる配色)。" },
        { color: "赤", text: "下部の赤も、上部の青とともに独立運動を担った人々の団結を表したとされる。" },
        { text: "中央の国章にはヤシの木や旗、大砲などが描かれ、自由と独立を守る意志を示す。" },
        { text: "国章の標語「L'Union fait la force」は、団結は力なりという意味。" },
      ],
    },
    trivia: [
      "奴隷制に抗う革命を経て1804年に独立し、黒人による世界初の独立共和国となった。",
      "かぼちゃを使うスープ・ジュムは独立と自由を祝う料理で、2021年にユネスコ無形文化遺産に登録された。",
    ],
    foodCulture:
      "スープ・ジュム(かぼちゃや野菜、肉などを煮込むスープ)、グリオ(味付けした豚肉を加熱し、揚げるなどして仕上げる料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "国立歴史公園―シタデル、サン・スーシ、ラミエ", description: "独立後の要塞や宮殿などを含む歴史遺産。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  pk: {
    catchphrase: "インダス文明と高峰がつなぐ国",
    introduction:
      "南アジアに位置し、北部にはカラコルムなどの山々がそびえる。インダス川流域には古代文明の遺跡があり、多様な言語や食文化を持つ。",
    basicInfo: {
      population: { display: "約2億5,522万人", statYear: 2025 },
      area: { km2: 796000 },
      officialLanguages: ["ウルドゥー語(国語)", "英語(行政等で使用)"],
      officialLanguagesNote: "憲法第251条に基づく。英語は代替措置が整うまで公的に使用される。",
      currencies: [{ name: "パキスタン・ルピー", code: "PKR" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "イスラム教徒を象徴する。" },
        { color: "白", text: "旗竿側の白い帯はイスラム教以外の宗教を信仰する人々を表す。" },
        { text: "三日月は発展や進歩を象徴する。" },
        { text: "五角の星は光や知識を象徴する。" },
      ],
    },
    trivia: [
      "K2はカラコルム山脈にある標高8,611メートルの高峰で、エベレストに次ぐ高さを持つ。",
      "モヘンジョダロには整然とした街路や排水設備の跡が残る。",
    ],
    foodCulture:
      "ビリヤニ(香辛料と米、肉などを組み合わせる料理)、チャプリ・カバブ(香辛料などを混ぜたひき肉を平たくして焼く料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "モヘンジョダロの考古遺跡", description: "インダス文明の都市遺跡。", illustrationId: null },
      { name: "タキシラ", description: "仏教や古代交易の歴史を伝える遺跡群。", illustrationId: null },
      { name: "ラホール城とシャーラマール庭園", description: "ムガル帝国時代の宮殿建築と庭園。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  va: {
    catchphrase: "ローマの中にある世界最小の独立国",
    introduction:
      "イタリアの首都ローマに囲まれた小さな独立国。カトリック教会の中心で、サン・ピエトロ大聖堂や美術館などの芸術・建築で知られる。",
    basicInfo: {
      population: { display: "882人(居住者)", statYear: 2024 },
      area: { km2: 0.44 },
      officialLanguages: ["イタリア語(市国の日常・行政)", "ラテン語(聖座の公用語)"],
      currencies: [{ name: "ユーロ", code: "EUR" }],
    },
    flagMeaning: {
      items: [
        { color: "黄", text: "教皇庁の旗の伝統を受け継ぐ配色の一つ(白とともに用いられる)。" },
        { color: "白", text: "同じく教皇庁の旗の伝統を受け継ぐ配色で、紋章側の地色となっている。" },
        { color: "金", text: "交差する2本の鍵のうち金色の鍵。伝統的には天における権能を表すと解釈される。" },
        { color: "銀", text: "もう一方の銀色の鍵。伝統的には地上における権能を表すと解釈される。2本の鍵は、聖ペテロに託された天国の鍵を表すとされる。" },
        { text: "交差する鍵の上の三重冠は教皇の権威を示す伝統的な象徴。" },
        { text: "独立国の国旗では珍しい正方形のデザイン。" },
      ],
    },
    trivia: [
      "面積は約0.44平方キロメートル。独立国の中で最も小さい。",
      "市国の国籍は職務などとの関係が深く、国内に住む人の全員が国籍を持つわけではない。",
      "バチカン市国全体が1984年に世界遺産に登録された。",
    ],
    foodCulture:
      "パスタ(周囲のローマでも親しまれる麺料理。トマトやチーズなどを使った多彩な料理がある)、ローマ風ピッツァ(周囲のローマで親しまれる、薄く焼き上げるピッツァ)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "バチカン市国", description: "国全体が対象。大聖堂や美術館などの文化財を含む。", illustrationId: null },
      { name: "ローマ歴史地区と聖座の治外法権を有する施設等", description: "イタリアとの共有遺産。市国外の聖座の施設も含む。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  pa: {
    catchphrase: "二つの大洋と二つの大陸をつなぐ国",
    introduction:
      "中央アメリカの細長い地峡に位置し、カリブ海と太平洋に面する。パナマ運河が世界の海上輸送を支え、熱帯林には豊かな生物が暮らす。",
    basicInfo: {
      population: { display: "約457万人", statYear: 2025 },
      area: { km2: 75517 },
      officialLanguages: ["スペイン語(公用語)"],
      officialLanguagesNote: "憲法第7条に基づく。",
      currencies: [
        { name: "バルボア", code: "PAB" },
        { name: "米ドル", code: "USD" },
      ],
    },
    flagMeaning: {
      items: [
        { text: "青と赤は独立当時の主要な二つの政治勢力を表す。" },
        { color: "白", text: "両勢力の平和を表す。" },
        { text: "青い星は市民生活の純粋さと誠実さを表す。" },
        { text: "赤い星は秩序を支える権威と法を表す。" },
      ],
    },
    trivia: [
      "パナマ運河は1914年に開通。水門によって船を上下させ、太平洋と大西洋側の海を結ぶ。",
      "パナマ地峡は南北アメリカを陸地でつなぐ。動植物が大陸間を移動する道となり、生物の分布に大きな影響を与えた。",
    ],
    foodCulture:
      "サンコーチョ(鶏肉や根菜、香草などを煮込むスープ)、パタコネス(未熟な調理用バナナをつぶし、揚げた料理)。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "パナマの植民地時代の地峡横断ルート", description: "2025年登録の歴史的な交易・交通路。パナマ・ビエホと歴史地区を含む。", illustrationId: null },
      { name: "コイバ国立公園と海洋保護特別地帯", description: "太平洋の島々と海の豊かな生態系。", illustrationId: null },
      { name: "ダリエン国立公園", description: "熱帯林が広がる多様な生物の生息地。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  vu: {
    catchphrase: "火山と伝統が息づく南太平洋の島々",
    introduction: "南太平洋のメラネシアに位置する島国です。火山島やサンゴ礁が広がり、島ごとに多様な言語と伝統文化が受け継がれています。",
    basicInfo: {
      population: { display: "約32.8万人", statYear: 2024 },
      area: { km2: 12190 },
      officialLanguages: ["ビスラマ語(国語・公用語)", "英語(公用語)", "フランス語(公用語)"],
      officialLanguagesNote: "憲法第3条第1項に基づく。",
      currencies: [{ name: "バツ", code: "VUV" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "人とイノシシの血、そして人々の団結を表すとされます。" },
        { color: "緑", text: "島々の豊かな大地を表すとされます。" },
        { color: "黒", text: "バヌアツの人々を表すとされます。" },
        { color: "黄", text: "キリスト教の光を表すとされます。" },
        { text: "Y字は島々の並びを思わせる形です。イノシシの牙は繁栄、交差するナメレの葉は平和の象徴とされます。" },
      ],
    },
    trivia: [
      "1980年に英仏の共同統治から独立しました。",
      "常設の軍隊は持たず、警察組織の機動部隊が防衛などの役割を担っています。",
      "タンナ島にはヤスール火山があり、活発な火山活動で知られます。",
    ],
    foodCulture:
      "ラプラプは、タロイモやヤムイモ、キャッサバなどをすりおろし、ココナッツクリームと合わせてバナナの葉で包み、熱した石で蒸し焼きにする料理です。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "首長ロイ・マタの地", description: "首長ロイ・マタの住居跡や埋葬地などから成り、今も伝統的な社会の習慣と結びついている文化的景観です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  bs: {
    catchphrase: "透き通る海に浮かぶ島々",
    introduction: "大西洋のフロリダ半島南東に広がる島国です。浅い海と白い砂浜が特徴で、観光業や金融業が経済を支えています。",
    basicInfo: {
      population: { display: "約39.9万人", statYear: 2023 },
      area: { km2: 13880 },
      officialLanguages: ["英語"],
      currencies: [{ name: "バハマ・ドル", code: "BSD" }],
    },
    flagMeaning: {
      items: [
        { color: "水色", text: "周囲の海を表します。アクアマリンは青緑系の色です。" },
        { color: "金色", text: "太陽を表します。" },
        { color: "黒", text: "団結した国民の力を表します。" },
        { text: "黒い三角形は、太陽と海の資源を生かそうとする人々の決意を象徴します。" },
      ],
    },
    trivia: [
      "700を超える島々から成ります。",
      "1973年にイギリスから独立しました。",
      "グレート・イナグア島はフラミンゴの生息地として知られます。",
    ],
    foodCulture: "コンク貝を使う料理が親しまれています。野菜と合わせたコンクサラダや、衣を付けて揚げるコンクフリッターが代表的です。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },
  pg: {
    catchphrase: "800を超える言語が息づく大地",
    introduction:
      "ニューギニア島の東半分と周辺の島々から成る国です。高い山々や熱帯雨林が広がり、地域ごとに異なる言語や文化が受け継がれています。",
    basicInfo: {
      population: { display: "約1,076万人", statYear: 2025 },
      area: { km2: 462840 },
      officialLanguages: ["英語", "トク・ピシン", "ヒリ・モトゥ語", "パプアニューギニア手話"],
      officialLanguagesNote: "2015年に手話も第4の公用語として認められました。",
      currencies: [{ name: "キナ", code: "PGK" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "黒とともに伝統的な装飾に使われる色とされます。" },
        { color: "黒", text: "赤とともに国の伝統文化と結びつく色とされます。" },
        { color: "黄", text: "国を象徴する極楽鳥（クムル）が描かれています。" },
        { color: "白", text: "5つの星は南十字星を表しています。" },
        { text: "赤と黒の地を対角線で分ける構図が特徴です。" },
      ],
    },
    trivia: [
      "最高峰はビスマルク山脈にあるウィルヘルム山(標高約4,509m)で、国内3州の境界が山頂で接しています。",
      "1975年にオーストラリアの施政下から独立しました。",
      "クックの遺跡には約7,000年前の農耕の痕跡が残っています。",
    ],
    foodCulture: "サツマイモやタロイモ、バナナなどが食卓を支えます。ムームーは熱した石を使い、肉や野菜を蒸し焼きにする伝統的な調理法です。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "クックの初期農耕遺跡", description: "高地の湿地で、タロイモなどの栽培や排水路の発達を示す痕跡が発見された遺跡です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  pw: {
    catchphrase: "満月と青い海が彩る島国",
    introduction: "西太平洋のミクロネシアに位置する島国です。石灰岩の島々とサンゴ礁に恵まれ、海の生き物を守る取り組みでも知られています。",
    basicInfo: {
      population: { display: "約1.77万人", statYear: 2024 },
      area: { km2: 488 },
      officialLanguages: ["パラオ語", "英語"],
      officialLanguagesNote: "憲法第13条第1節に基づく(伝統的な言語全般は国語、パラオ語と英語が公用語)。",
      currencies: [{ name: "米ドル", code: "USD" }],
    },
    flagMeaning: {
      items: [
        { color: "水色", text: "パラオ政府の説明では、島々を囲む太平洋を表します。外国の統治から自らの道を歩むことを表すという解釈もあります。" },
        { color: "黄色", text: "黄金色の円は太陽ではなく、満月を表します。" },
        { text: "満月は漁や農作業に適した時期と考えられ、パラオの暮らしと深く結びついています。" },
      ],
    },
    trivia: [
      "国旗の円は中央より少し旗ざお側に寄っています。",
      "1994年に独立しました。",
      "首都の官庁地区ンゲルルムッドはマルキョク州にあります。",
    ],
    foodCulture: "タロイモは伝統的な食材で、栽培は暮らしや文化とも深く関わっています。周囲の海でとれる魚介類も食卓に並びます。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "南ラグーンのロックアイランド群", description: "石灰岩の島々や海洋生態系、過去の人々の暮らしの痕跡が残る複合遺産です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  py: {
    catchphrase: "二つの言語と大河がつなぐ内陸国",
    introduction:
      "南アメリカの中央部に位置する内陸国です。パラグアイ川が国土を流れ、東部の農地と西部のチャコ地方に異なる自然が広がっています。",
    basicInfo: {
      population: { display: "約693万人", statYear: 2024 },
      area: { km2: 406752 },
      officialLanguages: ["スペイン語(公用語)", "グアラニー語(公用語)"],
      officialLanguagesNote: "憲法第140条に基づく。",
      currencies: [{ name: "グアラニー", code: "PYG" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "正義を表すと説明されています。勇気などを挙げる解釈もあります。" },
        { color: "白", text: "平和を表すと説明されています。純粋さや団結という解釈もあります。" },
        { color: "青", text: "自由を表すと説明されています。真実や知識という解釈もあります。" },
        { text: "表の紋章には星とヤシ・オリーブの枝、REPÚBLICA DEL PARAGUAY（パラグアイ共和国）の文字が描かれます。" },
        { text: "裏面の財務省印にはライオンと自由を象徴するフリジア帽、PAZ Y JUSTICIA（平和と正義）の文字が描かれます。" },
      ],
    },
    trivia: [
      "ブラジルとの国境のパラナ川に両国共同で建設したイタイプダムは世界有数の水力発電所で、2025年の年間発電量は約7.29万GWhに達し、パラグアイの消費電力の9割近くをまかなっています。",
      "繊細なレース編み「ニャンドゥティ」は2019年、パラグアイ文化省(国家文化事務局)の決議第497号により国家無形文化遺産に指定されました。",
      "日本からの移住者も農業の発展に貢献してきました。",
    ],
    foodCulture:
      "ソパ・パラグアージャは、スープという名前ながらトウモロコシ粉やチーズなどを使った焼き料理です。冷たいマテ茶のテレレにまつわる伝統は、2020年にUNESCO無形文化遺産に登録されました。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ラ・サンティシマ・トリニダード・デ・パラナとヘスース・デ・タバランゲのイエズス会伝道施設群", description: "17～18世紀に築かれたイエズス会の伝道施設で、先住民グアラニーの人々と宣教師の歴史を伝えています。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  bb: {
    catchphrase: "青い海と独立の矛を掲げる島国",
    introduction: "カリブ海地域の東端に位置する島国です。サトウキビ栽培の歴史があり、現在は観光業や金融業が重要な役割を果たしています。",
    basicInfo: {
      population: { display: "約28.1万人", statYear: 2023 },
      area: { km2: 430 },
      officialLanguages: ["英語"],
      currencies: [{ name: "バルバドス・ドル", code: "BBD" }],
    },
    flagMeaning: {
      items: [
        { color: "紺", text: "海と空を表します。公式には群青色(ウルトラマリン)と呼ばれます。" },
        { color: "金色", text: "砂浜を表します。" },
        { text: "黒い三つ又の矛は柄が折れており、旧植民地としての歴史的な結びつきから離れたことを示します。" },
      ],
    },
    trivia: [
      "1966年に独立し、2021年に共和制に移行しました。",
      "しばしば「ラム酒発祥の地」とされ、1703年創業のマウントゲイ蒸留所は現存する世界最古級のラム酒蒸留所の一つです(起源には諸説あります)。",
    ],
    foodCulture:
      "トウモロコシ粉とオクラを使うクークーにトビウオを添えた料理は、バルバドスの代表的な国民食です。マカロニパイも親しまれています。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ブリッジタウン歴史地区とその要塞", description: "植民地時代の港町の街並みと軍事施設が残る遺産です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  ps: {
    catchphrase: "長い歴史とオリーブの文化が息づく地",
    introduction:
      "地中海東岸の中東に位置し、ヨルダン川西岸とガザ地区を含みます。古い都市やオリーブ栽培の文化があり、東エルサレムを首都と位置づけています。",
    basicInfo: {
      population: { display: "約556万人", statYear: 2025 },
      area: { km2: 6020 },
      officialLanguages: ["アラビア語"],
      currencies: [{ name: "新イスラエル・シェケル", code: "ILS" }, { name: "ヨルダン・ディナール", code: "JOD" }, { name: "米ドル", code: "USD" }],
    },
    flagMeaning: {
      items: [
        { color: "黒", text: "大使館が紹介する詩では、人々の戦いを表す色です。" },
        { color: "白", text: "同じ詩では、清らかな行いを表します。" },
        { color: "緑", text: "同じ詩では、豊かな野や畑を表します。" },
        { color: "赤", text: "同じ詩では、剣を表します。旗ざお側に三角形として描かれています。" },
        { text: "4色は汎アラブ色と呼ばれ、1916年のアラブ反乱の旗に由来します。色には歴史的な王朝に結びつける解釈もあります。" },
      ],
    },
    trivia: [
      "2012年に国連の非加盟オブザーバー国家の地位を得ました。",
      "古代エリコの遺跡は長い定住の歴史を伝えています。",
      "独自の国民通貨を発行していません。新イスラエル・シェケルなどが流通し、ヨルダン・ディナールや米ドルも使われます。",
    ],
    foodCulture:
      "オリーブオイルやヒヨコマメを使う料理が親しまれています。ムサッハンはパンに鶏肉、タマネギ、香辛料のスマックを組み合わせる料理です。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "古代エリコ／テル・エス・スルタン", description: "紀元前約1万500年までさかのぼる人間活動の痕跡や湧き水が残る考古遺跡です。", illustrationId: null },
      { name: "イエス生誕の地：ベツレヘムの聖誕教会と巡礼路", description: "イエスが生まれた場所と伝えられる聖誕教会と、歴史ある街路を通る巡礼路が残っています。", illustrationId: null },
      { name: "パレスチナ：オリーブとワインの地－エルサレム南部バティールの文化的景観", description: "石積みの段々畑と湧き水を利用する水路が、長く続いてきた農業の営みを伝える文化的景観です。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  hu: {
    catchphrase: "ドナウ川が彩る歴史と温泉の国",
    introduction: "中央ヨーロッパの内陸国です。ドナウ川沿いの首都ブダペストには歴史的な建築が並び、温泉文化や音楽でも知られています。",
    basicInfo: {
      population: { display: "約950万人", statYear: 2025 },
      area: { km2: 93023 },
      officialLanguages: ["ハンガリー語(公用語)"],
      officialLanguagesNote: "基本法第H条第1項に基づく。",
      currencies: [{ name: "フォリント", code: "HUF" }],
    },
    flagMeaning: {
      items: [
        { color: "赤", text: "強さを象徴します。" },
        { color: "白", text: "忠誠を象徴します。" },
        { color: "緑", text: "希望を象徴します。" },
        { text: "三色の意味はハンガリーの基本法に明記されています。" },
      ],
    },
    trivia: [
      "2004年にEUに加盟しましたが、通貨はフォリントです。",
      "ブダペストはブダ、ペスト、オーブダの合併により成立しました。",
      "ハンガリー語はウラル語族に属します。",
    ],
    foodCulture:
      "パプリカを使った肉や野菜の煮込み料理が有名です。グヤーシュは牛肉や野菜を煮込んだスープ料理で、ハンガリーを代表する味です。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "ドナウ河岸、ブダ城地区及びアンドラーシ通りを含むブダペスト", description: "ドナウ川両岸の街並み、ブダ城地区、アンドラーシ通りなどが都市の歴史を伝えています。", illustrationId: null },
      { name: "ホルトバージ国立公園－プッツァ", description: "ハンガリー大平原の広大な草原に、家畜を放牧する伝統的な暮らしの跡が残っています。", illustrationId: null },
      { name: "ホローケーの古村落とその周辺地区", description: "柱付きのひさしを持つ伝統的な家屋など、パローツ地方の農村の建築と街並みが保存されています。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  bd: {
    catchphrase: "大河と緑の大地に人々が暮らす国",
    introduction:
      "南アジアのベンガル湾に面し、ガンジス川などの大河がつくる低地が広がります。稲作や衣料品産業が盛んで、ベンガル語の文化を大切にしています。",
    basicInfo: {
      population: { display: "約1億7,568万人", statYear: 2025 },
      area: { km2: 148460 },
      officialLanguages: ["ベンガル語(国家語)"],
      officialLanguagesNote: "憲法第3条(1988年第8次改正で「ベンガル語」表記に変更)に基づく。",
      currencies: [{ name: "タカ", code: "BDT" }],
    },
    flagMeaning: {
      items: [
        { color: "緑", text: "緑豊かな大地を表すとされます。公式には深緑色と呼ばれます。" },
        { color: "赤", text: "独立の太陽と、独立のために命をささげた人々の犠牲を象徴するとされます。" },
        { text: "赤い円は旗ざお側に少し寄っています。憲法では緑地に赤い円という形が定められています。" },
      ],
    },
    trivia: [
      "1971年にパキスタンから独立しました。",
      "2月21日の国際母語デーはバングラデシュの提案から生まれました。",
      "シュンドルボンにはマングローブ林が広がります。",
    ],
    foodCulture: "米と魚を組み合わせた食事が親しまれています。ヒルサという魚の料理や、香辛料を使った米料理のビリヤニが代表的です。",
    heritageStatus: "listed",
    heritageSites: [
      { name: "バゲルハットの歴史的モスク都市", description: "15世紀に築かれた都市で、レンガ造りのモスクやイスラム建築が数多く残っています。", illustrationId: null },
      { name: "パハルプールの仏教寺院遺跡群", description: "大規模な仏教僧院の跡で、かつて仏教の学問や文化の交流が行われたことを伝えています。", illustrationId: null },
      { name: "シュンドルボン", description: "大河の河口に広がるマングローブ林で、ベンガルトラやワニなど多様な生き物が暮らしています。", illustrationId: null },
    ],
    illustrationId: null,
    illustrations: { food: null },
  },
  tl: {
    catchphrase: "山と海に囲まれた若い国",
    introduction:
      "東南アジアのティモール島東部と飛び地などから成る国です。山がちな地形と海岸の景観が特徴で、コーヒー栽培が重要な産業の一つです。",
    basicInfo: {
      population: { display: "約139万人", statYear: 2023 },
      area: { km2: 14919 },
      officialLanguages: ["テトゥン語(公用語)", "ポルトガル語(公用語)"],
      officialLanguagesNote: "憲法第13条・第159条に基づく。インドネシア語・英語は業務言語。",
      currencies: [{ name: "米ドル", code: "USD" }],
    },
    flagMeaning: {
      items: [
        { color: "黄", text: "植民地支配の歴史の痕跡を表します。" },
        { color: "黒", text: "克服すべき無知や、知識・理解を妨げるものを表します。" },
        { color: "赤", text: "民族解放のための闘いを表します。" },
        { color: "白", text: "平和を表します。" },
        { text: "白い五角の星は人々を導く光を象徴します。これらの意味は憲法に定められています。" },
      ],
    },
    trivia: [
      "2002年に独立を回復しました。",
      "2025年10月26日にASEANの11番目の加盟国となりました。",
      "国内最高峰ラメラウ山(タタマイラウ、標高約2,963m)の山頂には聖母マリア像が立ち、巡礼地として知られています。",
    ],
    foodCulture: "トウモロコシや豆、魚などを使った料理が親しまれています。バタル・ダアンはトウモロコシ、豆、カボチャを煮込む料理です。",
    heritageStatus: "none_confirmed",
    heritageSites: [],
    illustrationId: null,
    illustrations: { food: null },
  },
  fj: {
    "catchphrase": "南太平洋に広がる、青い海と島々の国",
    "introduction": "南太平洋に浮かぶ島国。ビチレブ島とバヌアレブ島を中心に、多様な文化が育まれてきた。サンゴ礁の海や熱帯の自然が特徴で、観光も重要な産業である。",
    "basicInfo": {
      "population": {
        "display": "約93万人",
        "statYear": 2025
      },
      "area": {
        "km2": 18270
      },
      "officialLanguages": [
        "英語（外務省の公用語表記）",
        "フィジー語（イタウケイ語）",
        "フィジー・ヒンディー語など"
      ],
      "currencies": [
        {
          "name": "フィジー・ドル",
          "code": "FJD"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "水色",
          "text": "フィジー外務省によると、漁業や観光を支える太平洋を象徴する。"
        },
        {
          "text": "ユニオンジャックは、英国との歴史的なつながりを示す。"
        },
        {
          "text": "国章の盾に由来する赤い十字とライオンは、英国との歴史を伝える。ライオンはカカオの実を持つ。"
        },
        {
          "text": "サトウキビ、ココヤシ、バナナは島々の農業を示し、ハトは平和を表す。"
        }
      ]
    },
    "trivia": [
      "1970年10月10日に英国から独立した。",
      "2016年のリオデジャネイロ五輪で男子7人制ラグビーがフィジー初の金メダルを獲得した。",
      "フィジー系とインド系の文化が共存し、料理や祭りにもその特色が表れる。"
    ],
    "foodCulture": "ココンダ：魚を柑橘果汁でしめ、ココナッツミルクなどと合わせる料理。ロボは地中の熱を利用した調理法。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "レブカ歴史的港町",
        "description": "旧首都の港町に、植民地時代の建築や街並みが残る。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  ph: {
    "catchphrase": "七千を超える島がつなぐ、多彩な文化",
    "introduction": "東南アジアの島国で、ルソン島やミンダナオ島など7,641の島からなる。アジア、スペイン、アメリカの影響が重なり、独自の言語や食文化が育まれた。",
    "basicInfo": {
      "population": {
        "display": "約1億1,273万人",
        "statYear": 2024
      },
      "area": {
        "km2": 298170
      },
      "officialLanguages": [
        "フィリピノ語（国語・公用語）",
        "英語（公用語）"
      ],
      "currencies": [
        {
          "name": "フィリピン・ペソ",
          "code": "PHP"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "青",
          "text": "平和・真実・正義を象徴すると一般に説明される。"
        },
        {
          "color": "赤",
          "text": "愛国心と勇気を象徴すると一般に説明される。"
        },
        {
          "text": "白い三角形は、平等や友愛を表すという歴史的な解釈がある。"
        },
        {
          "text": "金色の太陽の8本の光は、1896年にスペインからの独立を目指した革命に関わった8州を象徴する。"
        },
        {
          "text": "3つの星は、現在はルソン、ビサヤ、ミンダナオという3つの主要な島嶼地域を表すと一般に説明される。"
        }
      ]
    },
    "trivia": [
      "法律により、国旗は平時は青を上に、戦時は赤を上にして掲げる。",
      "国内には180を超える言語がある。",
      "ジプニーと呼ばれる乗合車が街の交通を支えてきた。"
    ],
    "foodCulture": "アドボ：肉を酢、しょうゆ、にんにくなどで煮込む料理。シニガンは酸味のあるスープ。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "フィリピンのバロック様式教会群",
        "description": "ヨーロッパのバロック建築に、フィリピンや中国の職人の技術が融合した4つの教会。",
        "illustrationId": null
      },
      {
        "name": "フィリピン・コルディリェーラの棚田群",
        "description": "山の斜面に築かれた棚田と農耕文化。",
        "illustrationId": null
      },
      {
        "name": "トゥバタハ岩礁自然公園",
        "description": "サンゴ礁と多様な海洋生物が生息する海域。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  fi: {
    "catchphrase": "森と湖、サウナのある北欧の暮らし",
    "introduction": "北ヨーロッパに位置し、森林と湖が広がる。北部ラップランドでは季節によって白夜やオーロラが見られる。自然と身近に暮らす文化やデザインでも知られる。",
    "basicInfo": {
      "population": {
        "display": "約565万人",
        "statYear": 2025
      },
      "area": {
        "km2": 338000
      },
      "officialLanguages": [
        "フィンランド語(国語)",
        "スウェーデン語(国語)"
      ],
      "officialLanguagesNote": "憲法第17条では、フィンランド語とスウェーデン語を国語と定めています。",
      "currencies": [
        {
          "name": "ユーロ",
          "code": "EUR"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "白",
          "text": "フィンランド政府の情報サイトでは冬の雪を表すと紹介されている。"
        },
        {
          "color": "青",
          "text": "同サイトでは国土に広がる湖の青を表すと紹介されている。"
        },
        {
          "text": "旗の左寄りに十字を置く北欧十字は、北欧諸国に共通するデザイン。"
        }
      ]
    },
    "trivia": [
      "サウナ文化は2020年にUNESCO無形文化遺産に登録された。",
      "北部では夏に太陽が沈まない白夜が見られる。",
      "ムーミンの作者トーベ・ヤンソンはヘルシンキ生まれ。ムーミンの原作はスウェーデン語で書かれた。"
    ],
    "foodCulture": "カレリアパイ：ライ麦生地に米のおかゆなどを詰めた伝統食。サーモンのスープも親しまれている。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "スオメンリンナの要塞群",
        "description": "ヘルシンキ沖の島々に築かれた海上要塞。",
        "illustrationId": null
      },
      {
        "name": "ラウマ旧市街",
        "description": "伝統的な木造建築の街並み。",
        "illustrationId": null
      },
      {
        "name": "ハイ・コースト/クヴァルケン群島",
        "description": "氷河の影響による地盤の隆起を観察できるスウェーデンとの共有遺産。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  bt: {
    "catchphrase": "ヒマラヤに抱かれた、雷龍の王国",
    "introduction": "インドと中国の間にあるヒマラヤの内陸国。山岳地帯と森林が広がり、仏教文化が建築や暮らしに根付いている。国民総幸福（GNH）を政策の指針として重視する。",
    "basicInfo": {
      "population": {
        "display": "約79万人",
        "statYear": 2023
      },
      "area": {
        "km2": 38394
      },
      "officialLanguages": [
        "ゾンカ語(国語)"
      ],
      "officialLanguagesNote": "憲法第1条第8項では、ゾンカ語を国語と定めています。",
      "currencies": [
        {
          "name": "ニュルタム",
          "code": "BTN"
        }
      ],
      "currenciesNote": "国内決済は原則ニュルタム。インド・ルピー（INR）も受け入れられる場合がある。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "黄色",
          "text": "憲法の付属文書では、世俗の伝統と、それを支える国王を象徴すると説明している。"
        },
        {
          "color": "オレンジ",
          "text": "仏教の教えと宗教的な伝統を象徴する。"
        },
        {
          "text": "白い龍(雷龍)は国名を表し、白は国民の清らかな心と国への愛着を象徴する。"
        },
        {
          "text": "龍が持つ宝珠は、国の豊かさを表すと一般に説明される。"
        }
      ]
    },
    "trivia": [
      "自国の名称「ドゥク・ユル」は雷龍の国を意味する。",
      "崖の上に建つタクツァン僧院は「虎の巣」とも呼ばれる。",
      "国土の7割以上を森林が占め、国全体の排出量を上回る二酸化炭素を森林が吸収する「カーボンネガティブ」の国として知られる。"
    ],
    "foodCulture": "エマ・ダツィ：唐辛子とチーズを煮込む料理。米と一緒に食べられる、ブータンを代表する家庭料理。",
    "heritageStatus": "none_confirmed",
    "heritageSites": [],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  pr: {
    "catchphrase": "カリブ海に響く、音楽と歴史の島",
    "introduction": "カリブ海北東部に位置する米国の自治領（非編入領域）。独立した主権国家ではない。先住民、スペイン、アフリカなどの文化が交わり、音楽や食文化にも独自の特色がある。",
    "basicInfo": {
      "population": {
        "display": "約318万人",
        "statYear": 2025
      },
      "area": {
        "km2": 8868.95
      },
      "officialLanguages": [
        "スペイン語・英語（自治領政府の公用語）"
      ],
      "currencies": [
        {
          "name": "米ドル",
          "code": "USD"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "3本の横じまは、自治領政府の説明では、立法・行政・司法の三権を支える血を象徴する。"
        },
        {
          "color": "白",
          "text": "2本の横じまは、人々の権利と自由、三権の均衡を象徴する。白い星は、プエルトリコの自治領を象徴する。"
        },
        {
          "color": "青",
          "text": "三角形の三つの頂点は立法・行政・司法の三権を表す。空と海を象徴するとの説明もある。"
        }
      ]
    },
    "trivia": [
      "1895年に考案された旗が、1952年に自治領の公式な旗として採用された。",
      "エル・ユンケには熱帯雨林が広がり、米国の国有林制度の一部となっている。",
      "ボンバやプレーナなどの音楽文化が受け継がれている。"
    ],
    "foodCulture": "モフォンゴ：揚げたプランテン（調理用バナナ）をつぶし、にんにくなどと合わせた料理。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "プエルト・リコのラ・フォルタレサとサン・ファン国定史跡",
        "description": "スペイン統治時代に築かれた要塞や城壁。UNESCOでは米国の登録物件。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  br: {
    "catchphrase": "アマゾンと多彩な文化が息づく大国",
    "introduction": "南アメリカ最大の面積を持つ国。アマゾンの熱帯雨林、広大な草原、大西洋沿岸の都市など、多様な自然と文化を持つ。サッカーやカーニバルでも知られる。",
    "basicInfo": {
      "population": {
        "display": "約2億1,300万人",
        "statYear": 2025
      },
      "area": {
        "km2": 8512000
      },
      "officialLanguages": [
        "ポルトガル語（公用語）"
      ],
      "currencies": [
        {
          "name": "ブラジル・レアル",
          "code": "BRL"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "緑",
          "text": "歴史的にはブラガンサ王家に由来する色。現在は豊かな植生を表すとも説明される。"
        },
        {
          "color": "黄色",
          "text": "歴史的にはハプスブルク＝ロートリンゲン家に由来し、現在は鉱物資源の豊かさを表すとも説明される。"
        },
        {
          "text": "青い円と27個の白い星は、1889年11月15日のリオデジャネイロの星空を基に、天球の外側から見た配置で描かれている。27個の星は26州と連邦直轄区を表す。"
        },
        {
          "text": "白い帯には、ポルトガル語で「ORDEM E PROGRESSO(秩序と進歩)」と記されている。白は平和を表すとも説明される。"
        }
      ]
    },
    "trivia": [
      "首都は1960年にリオデジャネイロからブラジリアへ移った。",
      "南アメリカで唯一、ポルトガル語を国の公用語とする国。",
      "日本からの移民の歴史が長く、日系社会が形成されている。"
    ],
    "foodCulture": "フェジョアーダ：黒豆と肉を煮込む料理。ポン・デ・ケージョはチーズ入りのパン。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ブラジリア",
        "description": "計画的に建設された近代都市。",
        "illustrationId": null
      },
      {
        "name": "イグアス国立公園",
        "description": "アルゼンチンとの国境にある巨大な滝と森林。両国の国立公園はそれぞれ別の世界遺産として登録。",
        "illustrationId": null
      },
      {
        "name": "中央アマゾン保全地域群",
        "description": "熱帯雨林や河川の豊かな生態系を保護する。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  fr: {
    "catchphrase": "芸術と歴史が交差する、文化の国",
    "introduction": "西ヨーロッパに位置し、アルプス山脈や地中海沿岸、大西洋沿岸など多様な景観を持つ。海外にも領土があり、芸術・建築・料理など世界に影響を与えてきた。",
    "basicInfo": {
      "population": {
        "display": "約6,910万人(本土+海外5県)",
        "statYear": 2026
      },
      "area": {
        "km2": 549134,
        "note": "フランス本土のみ（海外県を含まない）。"
      },
      "officialLanguages": [
        "フランス語（公用語）"
      ],
      "currencies": [
        {
          "name": "ユーロ",
          "code": "EUR"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "青",
          "text": "パリの伝統的な色とされる。"
        },
        {
          "color": "赤",
          "text": "同じくパリの伝統的な色とされる。"
        },
        {
          "color": "白",
          "text": "王権に結び付く色とされる。"
        },
        {
          "text": "三色の組み合わせはフランス革命期に成立した。自由・平等・友愛は共和国の標語であり、各色に一対一で対応する公式の定義とは区別する。"
        }
      ]
    },
    "trivia": [
      "7月14日は国祭日。1789年のバスティーユ襲撃と1790年の連盟祭にゆかりがある。",
      "フランスの美食術（食事を囲む文化）は2010年にUNESCO無形文化遺産に登録された。",
      "ルーヴル美術館はかつて王宮として使われた建物にある。"
    ],
    "foodCulture": "バゲット：細長く、外側が香ばしいパン。2022年にはその製パン技術と文化がUNESCO無形文化遺産に登録された。チーズも食文化を代表する食品。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "モン-サン-ミシェルとその湾",
        "description": "潮の満ち引きが大きい湾に建つ修道院と街。",
        "illustrationId": null
      },
      {
        "name": "パリのセーヌ河岸",
        "description": "歴史的建築や橋が連なる都市景観。",
        "illustrationId": null
      },
      {
        "name": "ヴェルサイユの宮殿と庭園",
        "description": "王政時代を代表する宮殿と整形式庭園。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  bg: {
    "catchphrase": "バラの香りと文字文化が息づくバルカンの国",
    "introduction": "バルカン半島の東部に位置し、黒海に面する。山脈や平原が広がり、歴史ある修道院、バラの栽培、発酵乳製品で知られる。",
    "basicInfo": {
      "population": {
        "display": "約642万人",
        "statYear": 2025
      },
      "area": {
        "km2": 110900
      },
      "officialLanguages": [
        "ブルガリア語（公用語）"
      ],
      "currencies": [
        {
          "name": "ユーロ",
          "code": "EUR"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "白",
          "text": "上段の白は平和や自由を象徴すると一般に説明される。憲法が定めるのは三色の配置である。"
        },
        {
          "color": "緑",
          "text": "豊かな自然や農業を表すと一般に説明される。"
        },
        {
          "color": "赤",
          "text": "独立のための勇気や犠牲を表すと一般に説明される。"
        }
      ]
    },
    "trivia": [
      "2026年1月1日からユーロを導入した。",
      "ブルガリアの中世文化はキリル文字の発展と普及に大きく関わった。",
      "バラの谷では香料用のバラが栽培されている。"
    ],
    "foodCulture": "ヨーグルト、バニツァ（チーズなどを包んで焼くパイ）、ショプスカ・サラダなど。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "リラ修道院",
        "description": "山中に建つブルガリア正教の重要な修道院。",
        "illustrationId": null
      },
      {
        "name": "古代都市ネセバル",
        "description": "黒海に突き出した半島に残る歴史的な街。",
        "illustrationId": null
      },
      {
        "name": "カザンラックのトラキア人の墳墓",
        "description": "古代トラキアの壁画が残る墓。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  bf: {
    "catchphrase": "サヘルとサバンナに広がる、多彩な伝統文化",
    "introduction": "西アフリカの内陸国。北部のサヘルから南部のサバンナまで自然環境が変化する。多くの民族と言語があり、工芸や音楽、映画文化が育まれてきた。",
    "basicInfo": {
      "population": {
        "display": "約2,355万人",
        "statYear": 2024
      },
      "area": {
        "km2": 274200
      },
      "officialLanguages": [
        "法律で公用語に指定された国内の諸言語。フランス語・英語は作業言語。"
      ],
      "currencies": [
        {
          "name": "西アフリカCFAフラン",
          "code": "XOF"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "大統領府によると、革命のために払われた人々の犠牲を象徴する。"
        },
        {
          "color": "緑",
          "text": "農業の豊かさと、人々の豊かな暮らしへの願いを象徴する。"
        },
        {
          "text": "黄色の星は、民主人民革命の歩みを導く象徴とされる。"
        }
      ]
    },
    "trivia": [
      "1984年に国名をオートボルタからブルキナファソに変更した。",
      "ワガドゥグーではアフリカ映画祭FESPACOが開催される。",
      "民族の枠を越えて伝わる木製鍵盤楽器「バラフォン」の演奏文化は、2012年にUNESCO無形文化遺産に登録された(マリ・コートジボワールと共同登録)。"
    ],
    "foodCulture": "トー：トウモロコシやソルガムなどの穀粉を湯で練り、ソースと一緒に食べる主食。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ロロペニの遺跡",
        "description": "サハラを越える金の交易の歴史を伝える、石造の城壁が残る遺跡。",
        "illustrationId": null
      },
      {
        "name": "W-アーリー-ペンジャリ保護地域群",
        "description": "ベナン、ニジェールと共有するサバンナの自然遺産。",
        "illustrationId": null
      },
      {
        "name": "ティエベレの王宮",
        "description": "カセナの人々の伝統を伝える土造建築群。幾何学模様などの壁面装飾が特徴。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  bn: {
    "catchphrase": "ボルネオ島に息づく、黄金の王国",
    "introduction": "ボルネオ島北部にある小さな国。石油や天然ガスが経済を支えている。イスラム文化を背景にした建築や、水上集落、熱帯雨林が特徴。",
    "basicInfo": {
      "population": {
        "display": "約46万人",
        "statYear": 2024
      },
      "area": {
        "km2": 5765
      },
      "officialLanguages": [
        "マレー語（公用語）",
        "英語も広く使われる"
      ],
      "currencies": [
        {
          "name": "ブルネイ・ドル",
          "code": "BND"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "黄色",
          "text": "スルタン(国王)を表す伝統的な色。"
        },
        {
          "text": "白と黒の斜線は、1906年の協定に関わった二人の高官を表す。"
        },
        {
          "text": "赤い国章に描かれた旗と傘は王権、三日月はイスラム教、翼は正義・安寧・繁栄・平和、両手は人々の福祉を守るという政府の誓いを表す。"
        },
        {
          "text": "国章の三日月に記されたアラビア語は「神の導きのもとで常に奉仕する」という標語。下の帯は国名「ブルネイ・ダルサラーム(平安の家)」を示す。"
        }
      ]
    },
    "trivia": [
      "1984年1月1日に英国の保護国から完全独立した。",
      "首都には水上集落カンポン・アイールがある。",
      "元首の宮殿イスタナ・ヌルル・イマンは、ギネス世界記録により世界最大の個人住宅(居住用宮殿)と認定されている。"
    ],
    "foodCulture": "アンブヤット：サゴヤシのでんぷんを湯で練り、専用の箸で巻き取ってソースにつける料理。",
    "heritageStatus": "none_confirmed",
    "heritageSites": [],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  bi: {
    "catchphrase": "湖と丘陵、太鼓が響く国",
    "introduction": "アフリカ東部の内陸国。丘陵地に農村が広がり、コーヒーや茶の栽培が行われています。",
    "basicInfo": {
      "population": {
        "display": "約1,439万人",
        "statYear": 2025
      },
      "area": {
        "km2": 27800
      },
      "officialLanguages": [
        "キルンジ語（国語・公用語）",
        "フランス語・英語（公用語）"
      ],
      "officialLanguagesNote": "スワヒリ語は地域間の共通語として使われています。",
      "currencies": [
        {
          "name": "ブルンジ・フラン",
          "code": "BIF"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "独立のために払われた犠牲を表すとされます。"
        },
        {
          "color": "緑",
          "text": "希望と未来への期待を表すとされます。"
        },
        {
          "color": "白",
          "text": "平和と純粋さを表すとされます。"
        },
        {
          "text": "3つの六角星は国の標語「統一・労働・進歩」を表すとされ、フツ、ツチ、トゥワの3つの民族集団を象徴するという解釈もあります。"
        }
      ]
    },
    "trivia": [
      "政治の中心はギテガ、経済の中心は旧首都ブジュンブラです。",
      "タンガニーカ湖はブルンジを含む4か国にまたがり、バイカル湖に次いで世界で2番目に深い湖です。",
      "王家の太鼓の儀式的舞踊は2014年にUNESCOの無形文化遺産に登録されました。太鼓の演奏に踊りや歌が組み合わされています。"
    ],
    "foodCulture": "ウブガリ（ウガリ）：穀物などの粉を湯で練った主食。豆や野菜のおかずと合わせます。イソンベ：キャッサバの葉を煮込む料理。米や調理用バナナ、豆などを添えます。",
    "heritageStatus": "none_confirmed",
    "heritageSites": [],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  vn: {
    "catchphrase": "細長い国土に広がる水と緑の風景",
    "introduction": "インドシナ半島の東側に位置する国。北部の山地から南部のメコンデルタまで、稲作などの農業が盛んです。",
    "basicInfo": {
      "population": {
        "display": "約1億235万人",
        "statYear": 2025
      },
      "area": {
        "km2": 329241
      },
      "officialLanguages": [
        "ベトナム語（国語）"
      ],
      "officialLanguagesNote": "少数民族の言語も使われています。",
      "currencies": [
        {
          "name": "ドン",
          "code": "VND"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "革命と独立のための犠牲を表すとされます。"
        },
        {
          "color": "黄色",
          "text": "中央の星の色。星は5つの頂点を持ち、労働者・農民・知識人・商人・兵士など、さまざまな人々の団結を表すと一般に説明されます。"
        }
      ]
    },
    "trivia": [
      "南北に細長いため、北部と南部では気候に違いがあります。",
      "練乳を加えたコーヒーが有名で、氷を入れた冷たい飲み方も親しまれています。"
    ],
    "foodCulture": "フォー：米粉の麺を使ったスープ料理。バインミー：外側が香ばしいパンに肉や野菜、香草などを挟む料理。生春巻き：米の薄い皮で野菜やエビなどを包みます。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ハロン湾－カットバ諸島",
        "description": "石灰岩の島々が海から突き出す景観。2000年・2023年に拡張。",
        "illustrationId": null
      },
      {
        "name": "古都ホイアン",
        "description": "海外との交易で栄えた港町。かつて日本人町があり、日本橋など文化交流の跡が残ります。",
        "illustrationId": null
      },
      {
        "name": "フエの建造物群",
        "description": "歴代王朝の宮殿や陵墓などが残ります。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  bj: {
    "catchphrase": "王国の歴史と伝統文化が息づく国",
    "introduction": "西アフリカのギニア湾沿岸に位置する国。南部の海岸から北部のサバンナまで、多様な自然や信仰・文化が見られます。",
    "basicInfo": {
      "population": {
        "display": "約1,481万人",
        "statYear": 2025
      },
      "area": {
        "km2": 112622
      },
      "officialLanguages": [
        "フランス語（公用語）"
      ],
      "currencies": [
        {
          "name": "CFAフラン（西アフリカ）",
          "code": "XOF"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "緑",
          "text": "ベナン政府の説明では、民主主義の再生への希望を表します。"
        },
        {
          "color": "黄",
          "text": "国の貴重な宝を守り伝えることを呼びかけています。"
        },
        {
          "color": "赤",
          "text": "先人たちの勇気を表します。"
        }
      ]
    },
    "trivia": [
      "正式な首都はポルトノボですが、政府の主要機能はコトヌにあります。",
      "かつて国名はダホメでした。",
      "緑・黄・赤は汎アフリカ色として知られます。ベナンでは1975年に別の旗へ変更され、1990年に現在の三色旗が復活しました。"
    ],
    "foodCulture": "アカサ：発酵させたトウモロコシの生地を葉で包む料理。魚や唐辛子のソースなどと食べます。南部ではトウモロコシ、北部ではヤムイモや雑穀を使う料理がよく見られます。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "アボメイの王宮群",
        "description": "ダホメ王国の王たちが築いた宮殿。",
        "illustrationId": null
      },
      {
        "name": "クタマク、バタマリバ人の土地",
        "description": "特徴的な土造りの住居が残るトーゴとの共有遺産。ベナン側は2023年拡張。",
        "illustrationId": null
      },
      {
        "name": "W-アーリー-ペンジャリ保護地域群",
        "description": "ベナン・ブルキナファソ・ニジェールにまたがる保護地域。2017年にベナンなどへ拡張。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  ve: {
    "catchphrase": "天空の滝とカリブの海が出会う国",
    "introduction": "南アメリカ北部にあり、カリブ海沿岸、アンデス山脈、広い平原、ギアナ高地など多様な地形があります。",
    "basicInfo": {
      "population": {
        "display": "約2,646万人",
        "statYear": 2024
      },
      "area": {
        "km2": 912050
      },
      "officialLanguages": [
        "スペイン語（公用語）",
        "先住民族の言語（先住民族にとって公用語）"
      ],
      "currencies": [
        {
          "name": "ボリバル",
          "code": "VES"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "黄",
          "text": "国土の豊かさを表すとされます。"
        },
        {
          "color": "青",
          "text": "海や人々の勇気を表すなど複数の解釈があります。"
        },
        {
          "color": "赤",
          "text": "独立のために流された血を表すとされます。"
        },
        {
          "color": "白",
          "text": "星の色。7つの星は1811年の独立宣言に加わった7州を表します。2006年には、歴史的なグアヤナ州を表す8番目の星が加わりました。"
        }
      ]
    },
    "trivia": [
      "コロンビアやエクアドルの国旗にも黄・青・赤が使われ、大コロンビアなどの歴史的なつながりがあります。",
      "国の正式名称には独立運動の指導者ボリバルの名が入っています。"
    ],
    "foodCulture": "アレパ：トウモロコシの粉で作る丸い生地を焼くなどし、肉やチーズなどを挟むこともあります。パベジョン・クリオージョ：米、黒豆、ほぐした牛肉などを組み合わせる料理。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "カナイマ国立公園",
        "description": "卓状の山々が広がる国立公園。エンジェルフォールはここにある世界有数の落差の滝です。",
        "illustrationId": null
      },
      {
        "name": "コロとその港",
        "description": "土を用いた建築が残る歴史地区。保存上の課題から2005年に危機遺産となり、2026年も指定が続いています。",
        "illustrationId": null
      },
      {
        "name": "カラカスの大学都市",
        "description": "建築と芸術を組み合わせた大学キャンパス。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  by: {
    "catchphrase": "森と湖に受け継がれる中世の歴史",
    "introduction": "東ヨーロッパの国。平坦な地形に森林や湿地、湖が広がります。周辺地域との歴史的なつながりも深い国です。",
    "basicInfo": {
      "population": {
        "display": "約906万人",
        "statYear": 2026
      },
      "area": {
        "km2": 207600
      },
      "officialLanguages": [
        "ベラルーシ語・ロシア語（公用語）"
      ],
      "currencies": [
        {
          "name": "ベラルーシ・ルーブル",
          "code": "BYN"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "歴史や国を守るための犠牲を表すとされます。"
        },
        {
          "color": "緑",
          "text": "森林や自然、生命を象徴するとされます。"
        },
        {
          "text": "旗竿側の白地に赤で描かれた部分は、伝統的な織物の装飾文様(オルナメント)を旗に取り入れたものです。"
        }
      ]
    },
    "trivia": [
      "ミンスクと仙台市は1973年4月6日に姉妹都市提携を結びました。",
      "ベラルーシは海に面していない内陸国です。"
    ],
    "foodCulture": "ドラニキ：すりおろしたジャガイモを生地にし、フライパンで焼く料理。キノコやジャガイモを使う料理が親しまれています。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ミール地方の城と関連建物群",
        "description": "塔と城壁を備えた歴史ある城。 ゴシック様式など複数の時代の建築様式が見られます。",
        "illustrationId": null
      },
      {
        "name": "ネースヴィジのラジヴィール家の建築、住居、文化的複合体",
        "description": "貴族の宮殿とその周辺に残る建築群。",
        "illustrationId": null
      },
      {
        "name": "ビャウォヴィエジャの森",
        "description": "ポーランドとの共有遺産。1992年・2014年に拡張。 ポーランドとの国境をまたいでいます。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  bz: {
    "catchphrase": "サンゴ礁とマヤの歴史が眠る国",
    "introduction": "中央アメリカ北東部に位置し、カリブ海に面する国です。熱帯林には豊かな生物が暮らし、内陸にはマヤ文明の遺跡も残ります。",
    "basicInfo": {
      "population": {
        "display": "約42万人",
        "statYear": 2025
      },
      "area": {
        "km2": 22970
      },
      "officialLanguages": [
        "英語（公用語）"
      ],
      "officialLanguagesNote": "スペイン語、クレオール語、マヤ系言語なども使用されています。",
      "currencies": [
        {
          "name": "ベリーズ・ドル",
          "code": "BZD"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "青",
          "text": "独立運動で用いられた旗の地色に由来します。"
        },
        {
          "color": "赤",
          "text": "独立時に上下の赤い帯が加えられ、異なる政治的立場を含む国の団結を表すデザインになりました。"
        },
        {
          "text": "中央の紋章は、マホガニーの木や木材を扱う道具、2人の人物で林業と人々の歴史を、盾の帆船で海上の歴史を伝えます。"
        },
        {
          "text": "紋章を囲む50枚の葉(scorn-of-the-earthと呼ばれる植物)は、近代の独立運動が始まった1950年を表します。"
        },
        {
          "text": "紋章の下にあるラテン語の標語「SUB UMBRA FLOREO」は「木陰で栄える」という意味です。"
        }
      ]
    },
    "trivia": [
      "沖合のグレート・ブルーホールは、海中にぽっかりと開いた大きな陥没地形。世界遺産の保護区の一部です。",
      "ベルモパンは内陸にあり、旧首都ベリーズ・シティとは別の都市です。"
    ],
    "foodCulture": "ライス・アンド・ビーンズ：米と豆をココナッツミルクなどで炊く料理。フライ・ジャック：小麦粉の生地を揚げた朝食などの定番。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ベリーズのバリア・リーフ保護区",
        "description": "サンゴ礁や環礁、マングローブを含む7つの保護区。保全対策が進み、2018年に危機遺産リストから外れました。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  pe: {
    "catchphrase": "アンデスに刻まれた文明の足跡",
    "introduction": "南アメリカの太平洋側に位置し、海岸の乾燥地帯、アンデス山脈、アマゾンの熱帯林があります。インカ帝国をはじめとする古代文明の遺産や、各地の多様な食文化が魅力です。",
    "basicInfo": {
      "population": {
        "display": "約3,457万人",
        "statYear": 2025
      },
      "area": {
        "km2": 1290000
      },
      "officialLanguages": [
        "スペイン語（公用語）"
      ],
      "officialLanguagesNote": "ケチュア語、アイマラ語などは、主に使われる地域で公用語とされています。",
      "currencies": [
        {
          "name": "ソル",
          "code": "PEN"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "独立のために払われた犠牲を象徴すると説明されます。"
        },
        {
          "color": "白",
          "text": "平和などを象徴するとされます。"
        },
        {
          "text": "一般の国旗は縦3本の帯のみで紋章がなく、政府用などには紋章付きの旗もあります。"
        }
      ]
    },
    "trivia": [
      "チチカカ湖には、トトラという水辺の植物で作られたウロスの浮島があります。",
      "アンデスはジャガイモ栽培の歴史が古い地域です。"
    ],
    "foodCulture": "セビーチェ：生魚などを柑橘果汁、唐辛子、塩などで味付けする料理。その調理や食べ方に関する文化は2023年にUNESCOの無形文化遺産に登録されました。ロモ・サルタード：牛肉と野菜を炒めた料理。多様なジャガイモやトウモロコシが料理に使われます。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "マチュ・ピチュの歴史保護区",
        "description": "山の尾根に築かれたインカ時代の遺構と、周囲の山岳自然を保護する遺産。",
        "illustrationId": null
      },
      {
        "name": "ナスカとパルパの地上絵",
        "description": "乾燥した大地に描かれた、動物や幾何学模様などの巨大な図形。",
        "illustrationId": null
      },
      {
        "name": "クスコ市街",
        "description": "インカ時代の石組みとスペイン統治期の建築が残る都市。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  be: {
    "catchphrase": "三つの言葉と欧州が交わる国",
    "introduction": "西ヨーロッパに位置する国。中世からの歴史を伝える建築や美術など、多様な文化で知られます。",
    "basicInfo": {
      "population": {
        "display": "約1,187万人",
        "statYear": 2026
      },
      "area": {
        "km2": 30528
      },
      "officialLanguages": [
        "オランダ語・フランス語・ドイツ語（公用語）"
      ],
      "currencies": [
        {
          "name": "ユーロ",
          "code": "EUR"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "黒",
          "text": "ブラバント公の紋章に描かれた黒い地に由来します。"
        },
        {
          "color": "黄",
          "text": "同じ紋章の黄色（紋章学上の金色）のライオンに由来します。"
        },
        {
          "color": "赤",
          "text": "ライオンの赤い爪と舌に由来します。"
        }
      ]
    },
    "trivia": [
      "1958年の万国博覧会のために建てられたアトミウムは、鉄の結晶構造を巨大化した9つの球からなる建物です。",
      "ブリュッセルにはEUの主要機関があります。",
      "ブリュッセルの街角には「タンタン」などの漫画の登場人物を描いた壁画が点在しています。"
    ],
    "foodCulture": "ベルギーワッフル：ブリュッセル風やリエージュ風などがあります。フリッツ：揚げたジャガイモ。チョコレート：プラリネなど多彩な菓子があります。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ブリュッセルのグラン・プラス",
        "description": "華やかなギルドハウスなどに囲まれた広場。",
        "illustrationId": null
      },
      {
        "name": "ブルージュ歴史地区",
        "description": "運河と中世の街並みが残る都市。",
        "illustrationId": null
      },
      {
        "name": "ベルギーとフランスの鐘楼群",
        "description": "都市の自治や発展を伝える鐘楼群。2005年拡張。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  pl: {
    "catchphrase": "歴史をつなぎ、よみがえった街並み",
    "introduction": "中央ヨーロッパにあり、北はバルト海、南には山岳地帯があります。長い歴史の中で国の独立を取り戻してきました。",
    "basicInfo": {
      "population": {
        "display": "約3,720万人",
        "statYear": 2026
      },
      "area": {
        "km2": 313900
      },
      "officialLanguages": [
        "ポーランド語（公用語）"
      ],
      "currencies": [
        {
          "name": "ズロチ",
          "code": "PLN"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "白",
          "text": "ポーランドの白いワシと、歴史的なリトアニアの白い騎士の紋章に由来します。"
        },
        {
          "color": "赤",
          "text": "両者の紋章の赤い地に由来します。"
        }
      ]
    },
    "trivia": [
      "白と赤の並びは、インドネシアやモナコの国旗とは上下が逆です。",
      "作曲家ショパンはポーランド出身です。",
      "ドイツやチェコなど、陸上で7か国と国境を接しています。"
    ],
    "foodCulture": "ピエロギ：ジャガイモやチーズ、肉などの具を生地で包む料理。ゆでたり焼いたりして食べます。ビゴス：発酵キャベツと肉などの煮込み料理。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ワルシャワ歴史地区",
        "description": "戦争による破壊から歴史的街並みを復元した地区。",
        "illustrationId": null
      },
      {
        "name": "クラクフ歴史地区",
        "description": "広場や教会、王宮などが残る古都。",
        "illustrationId": null
      },
      {
        "name": "アウシュヴィッツ・ビルケナウ ナチス・ドイツの強制・絶滅収容所（1940–1945年）",
        "description": "迫害と大量虐殺の歴史を伝え、平和と人権について考える遺産。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  ba: {
    "catchphrase": "石橋がつなぐ多彩な文化",
    "introduction": "バルカン半島西部の山がちな国。オスマン帝国やオーストリア・ハンガリー帝国などの影響を受け、多様な文化が交わっています。",
    "basicInfo": {
      "population": {
        "display": "約314万人",
        "statYear": 2025
      },
      "area": {
        "km2": 51000
      },
      "officialLanguages": [
        "ボスニア語・セルビア語・クロアチア語（公用語として使用）"
      ],
      "currencies": [
        {
          "name": "兌換マルク",
          "code": "BAM"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "黄色",
          "text": "三角形の色。1998年の制定時の説明では、3つの頂点はボシュニャク人、クロアチア人、セルビア人という3つの構成民族を表し、希望を象徴する太陽を表すとされます。"
        },
        {
          "color": "青",
          "text": "制定時の説明ではヨーロッパを象徴しています。"
        },
        {
          "color": "白",
          "text": "星の色。制定時の説明ではヨーロッパを表すとされます。上下の端では星が途中で切れ、旗の外へ続くように見えるデザインです。"
        }
      ]
    },
    "trivia": [
      "サラエボでは1984年に冬季オリンピックが開催されました。",
      "ネウム周辺に短いアドリア海沿岸があります。"
    ],
    "foodCulture": "チェヴァピ：細長く形を整えたひき肉を焼く料理。パンやタマネギを添えることもあります。ブレク：薄い生地で肉を包んで焼く料理。チーズや野菜を使う別の種類のパイもあります。ボスニア式コーヒー：細かくひいた豆を煮出す伝統的な飲み方。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "モスタル旧市街の古橋地区",
        "description": "ネレトヴァ川の石橋と歴史地区。古橋は紛争で失われた後、再建されました。",
        "illustrationId": null
      },
      {
        "name": "ヴィシェグラードのメフメド・パシャ・ソコロヴィッチ橋",
        "description": "オスマン帝国時代に築かれた石造アーチ橋。",
        "illustrationId": null
      },
      {
        "name": "中世墓碑ステチュツィの墓所群",
        "description": "彫刻のある中世の石墓碑が残る複数国の共有遺産。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  bw: {
    "catchphrase": "水と野生動物が輝く、ダイヤモンドの国",
    "introduction": "アフリカ南部の内陸国。乾燥したカラハリ地域と、豊かな水をたたえるオカバンゴ・デルタが広がる。ダイヤモンド産業も重要。",
    "basicInfo": {
      "population": {
        "display": "約256万人",
        "statYear": 2025
      },
      "area": {
        "km2": 567000
      },
      "officialLanguages": [
        "英語（公用語）",
        "ツワナ語（国語）"
      ],
      "currencies": [
        {
          "name": "プラ",
          "code": "BWP"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "水色",
          "text": "空と、乾燥した国土で貴重な水や雨を象徴するとされます。"
        },
        {
          "color": "黒",
          "text": "白とともに、多様な人々の共存と調和を表すとされます(政府代表部の説明に基づく)。"
        },
        {
          "color": "白",
          "text": "黒とともに、多様な人々の共存と調和を表すとされます。中央の黒帯を白い細帯が囲むデザインです。"
        }
      ]
    },
    "trivia": [
      "通貨のプラはツワナ語で「雨」を意味する。乾燥した土地では雨が大切な恵みとなる。",
      "オカバンゴ川は海に達せず、カラハリ地域の内陸に大きな湿地をつくる。",
      "ダイヤモンド産業は経済を支える重要な産業の一つ。"
    ],
    "foodCulture": "セスワは牛肉を柔らかく煮てからたたきほぐす料理。穀物粉を煮た主食などと合わせ、祝い事でも食べられる。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ツォディロ",
        "description": "岩絵が残る丘陵地。",
        "illustrationId": null
      },
      {
        "name": "オカバンゴ・デルタ",
        "description": "内陸に広がる湿地と多様な野生動物。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  bo: {
    "catchphrase": "天空の塩原とアンデスの多民族国家",
    "introduction": "アンデス山脈の高地からアマゾン流域の低地まで広がる内陸国。憲法上の首都はスクレで、政府・議会の主な所在地はラパス。",
    "basicInfo": {
      "population": {
        "display": "約1,258万人",
        "statYear": 2025
      },
      "area": {
        "km2": 1100000
      },
      "officialLanguages": [
        "スペイン語（公用語）",
        "憲法で定める36の先住民言語（ケチュア語、アイマラ語などを含む、公用語）"
      ],
      "currencies": [
        {
          "name": "ボリビアーノ",
          "code": "BOB"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "建国と国家を守るために流された英雄たちの血を表すとされます。"
        },
        {
          "color": "黄",
          "text": "鉱物資源などの富を表すとされます。"
        },
        {
          "color": "緑",
          "text": "自然の豊かさと希望を表すとされます。"
        },
        {
          "text": "2009年の政令第241号第6条に基づく説明です。国章を付した旗もあり、先住民族の象徴であるウィパラは、これとは別の国家の象徴です。"
        }
      ]
    },
    "trivia": [
      "ウユニ塩原は雨季に薄く水が張ると、鏡のように空を映すことがある。",
      "スクレは憲法上の首都、ラパスは政府所在地。首都と行政の中心が異なる国の一つ。",
      "ポトシは銀の採掘によって栄え、世界遺産に登録されている。"
    ],
    "foodCulture": "サルテーニャは肉などの具を包んで焼くパイ。高地ではジャガイモやキヌアも食材として親しまれている。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ポトシ市街",
        "description": "銀山の歴史を伝える都市。",
        "illustrationId": null
      },
      {
        "name": "古都スクレ",
        "description": "歴史的建造物が残る憲法上の首都。",
        "illustrationId": null
      },
      {
        "name": "ティワナク：ティワナク文化の宗教的・政治的中心地",
        "description": "アンデスの古代文明の遺跡。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  pt: {
    "catchphrase": "大西洋へと船出した航海の国",
    "introduction": "イベリア半島西部の国。大西洋のアゾレス諸島とマデイラ諸島も領土に含む。海洋探検の歴史やポルトガル語文化で知られる。",
    "basicInfo": {
      "population": {
        "display": "約1,141万人",
        "statYear": 2025
      },
      "area": {
        "km2": 92225
      },
      "officialLanguages": [
        "ポルトガル語（公用語）"
      ],
      "officialLanguagesNote": "ミランダ・ド・ドウロ地域では、ミランダ語も公的に認められています。",
      "currencies": [
        {
          "name": "ユーロ",
          "code": "EUR"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "1910年の共和国成立時の委員会は、血を想起させ、勇気や勝利への意志を奮い立たせる色と説明しました。"
        },
        {
          "color": "緑",
          "text": "希望や未来への発展を表すとされます。"
        },
        {
          "color": "白",
          "text": "調和と平和を表すとされます。盾の白い点は、伝承ではキリストの5つの傷に関連するとされます。"
        },
        {
          "text": "中央の天球儀は航海・海洋探検の歴史を表します。5つの青い盾と7つの金色の城は建国と独立の歴史に結び付くとされ、伝承では盾はオーリケの戦いの5人の王を、城はアルガルヴェ地方の編入に関連するとされます。"
        }
      ]
    },
    "trivia": [
      "ポルトガル語はブラジルなどでも使われており、世界各地に話者がいる。",
      "長崎名物のカステラは、ポルトガルから伝わった南蛮菓子をもとに、日本で独自に発展したとされる。",
      "ファドはギターなどを伴奏に歌う音楽文化で、2011年にUNESCO無形文化遺産に登録された。"
    ],
    "foodCulture": "バカリャウは塩漬けにして乾燥させたタラで、さまざまな料理に使う。パステル・デ・ナタはカスタードを詰めた小さなタルト。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "シントラの文化的景観",
        "description": "宮殿や庭園が丘陵地に広がる。",
        "illustrationId": null
      },
      {
        "name": "ポルト歴史地区、ルイス1世橋およびセラ・ド・ピラール修道院",
        "description": "ドウロ川沿いの歴史的都市景観。",
        "illustrationId": null
      },
      {
        "name": "トマールのキリスト教修道院",
        "description": "騎士団の歴史を伝える建築群。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  hn: {
    "catchphrase": "二つの海とマヤ文明をつなぐ国",
    "introduction": "中央アメリカの山がちな国。カリブ海と太平洋側のフォンセカ湾に面し、マヤ文明の遺跡や熱帯林が残る。",
    "basicInfo": {
      "population": {
        "display": "約1,101万人",
        "statYear": 2025
      },
      "area": {
        "km2": 112490
      },
      "officialLanguages": [
        "スペイン語（公用語）"
      ],
      "currencies": [
        {
          "name": "レンピラ",
          "code": "HNL"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "水色",
          "text": "ターコイズブルー(水色)で、大西洋と太平洋を表すとされます。"
        },
        {
          "color": "白",
          "text": "平和を表すとされます。"
        },
        {
          "text": "5つの星は、かつて中央アメリカ連邦を構成したグアテマラ、エルサルバドル、ホンジュラス、ニカラグア、コスタリカのつながりを表すとされます(国連の説明に基づく)。"
        }
      ]
    },
    "trivia": [
      "コパンのマヤ遺跡には、文字や人物が刻まれた石碑や神殿が残る。",
      "通貨レンピラの名前は、スペインの征服に抵抗した先住民レンカの指導者レンピラに由来する。",
      "コーヒーの生産が盛んで、重要な輸出品の一つ。"
    ],
    "foodCulture": "バレアーダは小麦粉のトルティーヤに豆のペーストやチーズなどをのせ、折りたたんで食べる料理。卵などを加えることもある。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "コパンのマヤ遺跡",
        "description": "マヤ文明の石碑や階段が残る遺跡。",
        "illustrationId": null
      },
      {
        "name": "リオ・プラタノ生物圏保存地域",
        "description": "熱帯林と河川の生態系を守る地域。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mh: {
    "catchphrase": "太平洋に連なるサンゴの輪",
    "introduction": "太平洋のミクロネシアに位置し、低いサンゴ礁の島々や環礁からなる。海面上昇への対応が重要な課題。",
    "basicInfo": {
      "population": {
        "display": "約4万人",
        "statYear": 2025
      },
      "area": {
        "km2": 180
      },
      "officialLanguages": [
        "マーシャル語・英語（公用語）"
      ],
      "currencies": [
        {
          "name": "米ドル",
          "code": "USD"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "紺",
          "text": "太平洋を表すとされます(濃青)。"
        },
        {
          "color": "白",
          "text": "ラタク(日の出)列島と平和を表すとされます。"
        },
        {
          "color": "オレンジ",
          "text": "ラリック(日の入り)列島と勇気を表すとされます。"
        },
        {
          "text": "星はキリスト教の十字架を象徴するとされます。24本の光は地区を、4本の長い光はマジュロ・エバイ・ジャルート・ウォッジェの主要拠点を表します(大使館の国旗説明に基づく)。"
        }
      ]
    },
    "trivia": [
      "環礁はサンゴ礁が輪のように発達し、内側に浅い海（礁湖）を囲む地形。",
      "ビキニ環礁では核実験のために住民が移住を余儀なくされ、長期にわたる影響を受けた。",
      "1954年には、日本の漁船・第五福竜丸の乗組員も核実験の放射性降下物によって被ばくした。"
    ],
    "foodCulture": "伝統的な食生活では魚やパンノキの実が重要で、ココナッツ、パンダナスの実なども活用する。パンノキの実を保存食にする知恵もある。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ビキニ環礁核実験場",
        "description": "核実験の歴史と人々への影響を伝える遺産。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mg: {
    "catchphrase": "ここだけの命が息づく巨大な島",
    "introduction": "アフリカ南東沖のインド洋にある島国。長く大陸から隔たってきたため、キツネザルなど独特の生物が多い。",
    "basicInfo": {
      "population": {
        "display": "約3,274万人",
        "statYear": 2025
      },
      "area": {
        "km2": 587295
      },
      "officialLanguages": [
        "マダガスカル語・フランス語（公用語）"
      ],
      "currencies": [
        {
          "name": "アリアリ",
          "code": "MGA"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "白",
          "text": "旗竿側の縦帯の色です。一般的な解釈では純潔を象徴するとされます。"
        },
        {
          "color": "赤",
          "text": "右上の色です。一般的な解釈では主権を象徴するとされます。"
        },
        {
          "color": "緑",
          "text": "右下の色です。一般的な解釈では希望を象徴するとされます。"
        }
      ]
    },
    "trivia": [
      "キツネザルの仲間が多く生息し、マダガスカル固有の生態系を代表する動物として知られる。",
      "西部の乾燥林には、大きな幹が特徴のバオバブなど、独特の植物が生育する。",
      "バニラは主要な換金作物の一つ。日本の食品にもマダガスカル産のバニラが使われている。"
    ],
    "foodCulture": "米を主食とし、ラヴィトゥトゥという細かくしたキャッサバの葉を豚肉などと煮込む料理が知られる。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "アンブヒマンガの丘の王領地",
        "description": "王国の歴史と信仰を伝える丘。",
        "illustrationId": null
      },
      {
        "name": "アンドレファナの乾燥林",
        "description": "石灰岩の尖った岩山や乾燥林が広がる。1990年登録のツィンギ・デ・ベマラ厳正自然保護区を2023年に拡張・改称。",
        "illustrationId": null
      },
      {
        "name": "アツィナナナの雨林群",
        "description": "固有の動植物が暮らす熱帯雨林。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mw: {
    "catchphrase": "大きな湖と昇る太陽の国",
    "introduction": "アフリカ南東部の内陸国。細長い国土の東側にマラウイ湖が広がり、漁業や農業が暮らしを支える。",
    "basicInfo": {
      "population": {
        "display": "約2,222万人",
        "statYear": 2025
      },
      "area": {
        "km2": 118000
      },
      "officialLanguages": [
        "英語（公用語）"
      ],
      "officialLanguagesNote": "チェワ語は広く使われる共通語です。",
      "currencies": [
        {
          "name": "マラウイ・クワチャ",
          "code": "MWK"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "黒",
          "text": "アフリカ大陸の人々を表すとされます(法令の説明に基づく)。"
        },
        {
          "color": "赤",
          "text": "アフリカの自由のために犠牲となった人々の血を表すとされます。"
        },
        {
          "color": "緑",
          "text": "マラウイの常緑の自然を表すとされます。"
        },
        {
          "text": "赤い昇る太陽は、アフリカ全体に訪れる希望と自由の夜明けを表すとされます。"
        }
      ]
    },
    "trivia": [
      "マラウイ湖にはシクリッド（カワスズメ科）など多様な淡水魚が暮らす。",
      "南部のムランジェ山は地域の人々の信仰と結び付き、2025年に文化遺産として登録された。",
      "1964年にイギリスから独立した。"
    ],
    "foodCulture": "ンシマはトウモロコシ粉を水で煮て練り上げた主食。魚や野菜などを添える。この食文化は2017年にUNESCO無形文化遺産に登録された。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "マラウイ湖国立公園",
        "description": "淡水魚の多様性で知られる湖の保護地域。",
        "illustrationId": null
      },
      {
        "name": "チョンゴニ・ロック-アート地域",
        "description": "岩絵が伝統や暮らしを伝える。",
        "illustrationId": null
      },
      {
        "name": "ムランジェ山の文化的景観",
        "description": "南部のムランジェ山を聖地として大切にする地域の人々の信仰や伝統を伝える文化的景観。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  ml: {
    "catchphrase": "砂漠と大河が育んだ王国の記憶",
    "introduction": "西アフリカの内陸国。北部にサハラ砂漠、南部にニジェール川流域が広がる。交易や学問の中心地として栄えた都市が残る。",
    "basicInfo": {
      "population": {
        "display": "約2,520万人",
        "statYear": 2025
      },
      "area": {
        "km2": 1240000
      },
      "officialLanguages": [
        "国民言語（バンバラ語など、公用語）",
        "フランス語（作業言語）"
      ],
      "officialLanguagesNote": "2023年憲法第31条に基づく区分です。",
      "currencies": [
        {
          "name": "CFAフラン（西アフリカ）",
          "code": "XOF"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "緑",
          "text": "旗竿側の色です。汎アフリカ色として、一般的には自然や希望を表すと解釈されることがあります。"
        },
        {
          "color": "黄",
          "text": "中央の色です。候補データでは金(黄)とも呼ばれます。一般的には富を表すと解釈されることがあります。"
        },
        {
          "color": "赤",
          "text": "旗竿から最も遠い色です。一般的には独立のための犠牲を表すと解釈されることがあります。"
        },
        {
          "text": "配色は憲法で定められています。"
        }
      ]
    },
    "trivia": [
      "2023年の憲法では国民言語を公用語とし、フランス語は作業言語と定めている。",
      "トンブクトゥはサハラを越える交易とイスラムの学問で栄えた。",
      "ジェンネの大モスクは土を使った建築で知られる。"
    ],
    "foodCulture": "トーはミレットやモロコシなどの穀物粉を練った主食で、野菜などのソースを添える。米やピーナッツのソースを使う料理もある。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "トンブクトゥ",
        "description": "交易と学問の歴史を伝える都市。",
        "illustrationId": null
      },
      {
        "name": "ジェンネ旧市街",
        "description": "土の建築で知られる歴史的な町。",
        "illustrationId": null
      },
      {
        "name": "バンディアガラの断崖（ドゴン人の地）",
        "description": "断崖の自然と人々の文化が結びついた景観。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mt: {
    "catchphrase": "地中海に浮かぶ石造りの歴史博物館",
    "introduction": "地中海中央部に位置する小さな島国。古代の巨石神殿や騎士団の城塞が残り、海上交通の要地として発展した。",
    "basicInfo": {
      "population": {
        "display": "約59万人",
        "statYear": 2025
      },
      "area": {
        "km2": 316
      },
      "officialLanguages": [
        "マルタ語（国語・公用語）",
        "英語（公用語）"
      ],
      "currencies": [
        {
          "name": "ユーロ",
          "code": "EUR"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "白",
          "text": "歴史的な伝統色です。白・赤の起源には諸説あります。"
        },
        {
          "color": "赤",
          "text": "歴史的な伝統色です。白・赤の起源には諸説あります。"
        },
        {
          "text": "左上のジョージ・クロスは、1942年4月15日に英国王ジョージ6世がマルタの人々の勇気をたたえて授与した勲章です。勲章の銘文「FOR GALLANTRY」は「勇敢な行為に対して」という意味で、マルタ十字とは異なるものです。"
        }
      ]
    },
    "trivia": [
      "マルタ語はアラビア語などと同じセム語派に属し、ラテン文字を使って表記される。",
      "巨石神殿の一部はエジプトのピラミッドより古い時代に築かれた。",
      "首都バレッタは1566年に建設が始まった城塞都市。"
    ],
    "foodCulture": "パスティッツィはリコッタチーズや豆を詰めたパイ。ウサギ肉の煮込みも知られる。平たいパンのフティラの食文化は2020年に無形文化遺産に登録された。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ヴァレッタ市街",
        "description": "城壁や歴史的建築が残る首都。",
        "illustrationId": null
      },
      {
        "name": "ハル・サフリエニ地下墳墓",
        "description": "岩盤を掘って造られた先史時代の地下施設。",
        "illustrationId": null
      },
      {
        "name": "マルタの巨石神殿群",
        "description": "先史時代の巨石建築群。1992年拡張。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  my: {
    "catchphrase": "熱帯の森と多文化が交差する国",
    "introduction": "マレー半島南部とボルネオ島北部にまたがる連邦国家。多様な民族・言語・食文化が共存し、熱帯雨林と近代都市が広がる。",
    "basicInfo": {
      "population": {
        "display": "約3,440万人",
        "statYear": 2026
      },
      "area": {
        "km2": 330000
      },
      "officialLanguages": [
        "マレー語（国語・連邦の公用語）"
      ],
      "officialLanguagesNote": "中国語、タミール語、英語なども広く使われています。",
      "currencies": [
        {
          "name": "リンギット",
          "code": "MYR"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "勇気を表すとされます。"
        },
        {
          "color": "白",
          "text": "純潔を表すとされます。"
        },
        {
          "text": "14本の赤白の縞と14光条の星は、13州と連邦政府の結び付きを表すとされます。"
        },
        {
          "color": "紺",
          "text": "国民の団結を表すとされます(濃青)。"
        },
        {
          "color": "黄",
          "text": "王室を表すとされます。"
        },
        {
          "text": "三日月はイスラム教を表すとされます。この国旗はジャルル・ゲミラン(栄光の縞)と呼ばれます。"
        }
      ]
    },
    "trivia": [
      "首都はクアラルンプール、連邦政府の行政機能の中心はプトラジャヤ。",
      "マレー半島側とボルネオ島側は南シナ海を隔てている。",
      "クアラルンプールのペトロナス・ツインタワーは、どちらの塔も地上88階建て。"
    ],
    "foodCulture": "ナシレマはココナッツミルクで炊いた米に辛いソースや小魚などを添える料理。サテーは串焼き、ラクサは地域によって味付けが異なる麺料理。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "マラッカとジョージタウン、マラッカ海峡の古都群",
        "description": "交易による多文化の交流を伝える。",
        "illustrationId": null
      },
      {
        "name": "キナバル自然公園",
        "description": "高山と熱帯の多様な生物が見られる。",
        "illustrationId": null
      },
      {
        "name": "グヌン・ムル国立公園",
        "description": "石灰岩の山々と大規模な洞窟群。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  fm: {
    "catchphrase": "青い海に浮かぶ、四つの州の島国",
    "introduction": "太平洋西部に広がる島々からなる連邦国家。ヤップ、チューク、ポンペイ、コスラエの4州が、それぞれの文化や伝統を受け継いでいる。漁業や海との関わりが深い。",
    "basicInfo": {
      "population": {
        "display": "約8万人",
        "statYear": 2023
      },
      "area": {
        "km2": 700
      },
      "officialLanguages": [
        "英語（連邦の公用語）"
      ],
      "currencies": [
        {
          "name": "米ドル",
          "code": "USD"
        }
      ],
      "officialLanguagesNote": "各州では現地の言語も使われます。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "水色",
          "text": "太平洋を表すとされます。"
        },
        {
          "text": "白い4つの星は、ヤップ、チューク、ポンペイ、コスラエの4州を表すとされます(連邦法第501条が意匠を規定。象徴の説明は法文の定義ではありません)。"
        }
      ]
    },
    "trivia": [
      "ヤップ島には石を円盤状に加工した石貨があり、伝統的な財産として扱われてきた。",
      "初代大統領トシヲ・ナカヤマは日系人。日本との歴史的なつながりがある。",
      "1989年に首都がコロニアからパリキールへ移った。"
    ],
    "foodCulture": "パンノキの実は加熱して食べる、島々の伝統的な主食の一つ。タロイモも加熱して食べられ、地域ごとに多くの品種がある。サンゴ礁周辺や外洋でとれる魚を使った料理も親しまれている。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ナン・マドール：東ミクロネシアの祭祀中心地",
        "description": "人工島の上に玄武岩などを積み上げた石造遺跡。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  za: {
    "catchphrase": "多様な文化が交わる、アフリカ大陸南端の国",
    "introduction": "アフリカ大陸南部に位置し、大西洋とインド洋に面する。草原や山地、多様な生物が暮らす自然が広がる。多様な言語や文化を持つ人々が生活している。",
    "basicInfo": {
      "population": {
        "display": "約6,400万人",
        "statYear": 2024
      },
      "area": {
        "km2": 1220000
      },
      "officialLanguages": [
        "英語",
        "アフリカーンス語",
        "ズールー語",
        "コーサ語",
        "南ンデベレ語",
        "スワジ語",
        "北ソト語",
        "ツワナ語",
        "南ソト語",
        "ツォンガ語",
        "ヴェンダ語",
        "南アフリカ手話"
      ],
      "currencies": [
        {
          "name": "ランド",
          "code": "ZAR"
        }
      ],
      "officialLanguagesNote": "2023年に南アフリカ手話が加わり、現在は12言語が公用語です。"
    },
    "flagMeaning": {
      "items": [
        {
          "text": "黒・金色・緑・白・赤・青の6色には、政府が割り当てた共通の固定的な意味はありません。"
        },
        {
          "text": "緑のY字形は、異なる社会の要素が合流し、団結して進む姿を表すと解釈できるとされます(政府の説明)。"
        }
      ]
    },
    "trivia": [
      "行政の中心はプレトリア、立法の中心はケープタウン、伝統的な司法の中心はブルームフォンテーン。",
      "1994年の全人種参加の総選挙の日に現在の国旗が初めて使われた。",
      "2023年に南アフリカ手話が第12の公用語となった。"
    ],
    "foodCulture": "ボボティーは香辛料で味付けしたひき肉に卵液をかけて焼く料理。ビルトンは肉を味付けして乾燥させた食品。ブライは肉などを屋外で焼いて楽しむ食文化。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ロベン島",
        "description": "人種隔離政策の時代に政治犯が収容された島。",
        "illustrationId": null
      },
      {
        "name": "南アフリカの人類化石遺跡群",
        "description": "初期人類の化石などが見つかった遺跡群。2005年拡張。",
        "illustrationId": null
      },
      {
        "name": "ケープ植物区保護地域群",
        "description": "多様な植物が生育する地域。2015年拡張。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  ss: {
    "catchphrase": "白ナイルが流れる、独立の歴史を持つ国",
    "introduction": "アフリカ東部の内陸国。白ナイル川が流れ、広大な湿地や草原が広がる。2011年にスーダンから独立した。多くの民族や言語が存在する。",
    "basicInfo": {
      "population": {
        "display": "約1,194万人",
        "statYear": 2024
      },
      "area": {
        "km2": 640000
      },
      "officialLanguages": [
        "英語（公用語）"
      ],
      "currencies": [
        {
          "name": "南スーダン・ポンド",
          "code": "SSP"
        }
      ],
      "officialLanguagesNote": "アラビア語系の言語や多くの民族言語も使われます。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "黒",
          "text": "南スーダンの人々を表すとされます。"
        },
        {
          "color": "白",
          "text": "平和を表すとされます。"
        },
        {
          "color": "赤",
          "text": "独立・解放のために命を落とした人々の犠牲を表すとされます。"
        },
        {
          "color": "緑",
          "text": "土地、農業、天然資源を表すとされます。"
        },
        {
          "color": "青",
          "text": "水と空、そして団結を表すとされます。"
        },
        {
          "text": "黄色の星は、国家形成の中心と困難を乗り越える力を表すとされます。"
        }
      ]
    },
    "trivia": [
      "2011年7月9日に独立した。",
      "スッドは白ナイル川流域に広がる大規模な湿地。",
      "広大な草原や氾濫原では、レイヨウの仲間などが季節に合わせて大規模に移動する。"
    ],
    "foodCulture": "キスラはソルガム（モロコシ）の粉などで作る薄いパン。アシーダはソルガムなどの穀粉を煮て練り上げる主食。川などでとれた魚を乾燥させたり煙でいぶしたりして保存する干し魚・燻製魚の食文化もある。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ボマとバディンギロにおける動物の渡りの景観",
        "description": "ボマ国立公園とバディンギロ国立公園を含む広大な草原や湿地で、レイヨウなどが季節に応じて大移動する。2026年に危機遺産にも登録された。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mm: {
    "catchphrase": "黄金の仏塔と大河が織りなす国",
    "introduction": "東南アジア西部に位置し、イラワジ川の流域には平野が広がる。仏塔や寺院が各地にあり、多様な民族が独自の言語や文化を受け継いでいる。",
    "basicInfo": {
      "population": {
        "display": "約5,138万人",
        "statYear": 2024
      },
      "area": {
        "km2": 680000
      },
      "officialLanguages": [
        "ミャンマー語（公用語）"
      ],
      "currencies": [
        {
          "name": "チャット",
          "code": "MMK"
        }
      ],
      "officialLanguagesNote": "シャン語、カレン語なども使われます。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "黄色",
          "text": "人々の団結、調和、知恵や幸福を表すとされます。"
        },
        {
          "color": "緑",
          "text": "肥沃な土地、公正さ、平和で緑豊かな国を表すとされます。"
        },
        {
          "color": "赤",
          "text": "勇気と決断力を表すとされます。"
        },
        {
          "text": "白い五つの角を持つ星は、純粋さ・誠実さ・思いやり・力を表すとされる白の意味を体現するとされます。星の形自体に別の意味があるとは断定しません(2010年国旗法第4・5条に基づく)。"
        }
      ]
    },
    "trivia": [
      "現在の国旗は2010年に採用された。",
      "ヤンゴンからネピドーへ行政機能の移転が進められ、2006年に新首都の名称が公表された。",
      "タナカという木の粉を水で練ったものを顔に塗る習慣がある。"
    ],
    "foodCulture": "モヒンガーは魚のだしを使った米麺料理。ラペットゥは発酵させた茶葉を豆やナッツなどと混ぜるサラダ。シャン地方に由来するシャン・ヌードルは、米麺に肉やたれなどを合わせる麺料理。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "バガン",
        "description": "多くの仏塔や寺院が残る古都。",
        "illustrationId": null
      },
      {
        "name": "ピュー古代都市群",
        "description": "古代の城壁都市や仏教文化の遺跡。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mx: {
    "catchphrase": "古代文明と色鮮やかな文化が息づく国",
    "introduction": "北アメリカ南部に位置し、太平洋とメキシコ湾などに面する。マヤ文明やメシカの歴史、スペインの影響を受けた街並み、地域ごとの豊かな食文化が特徴。",
    "basicInfo": {
      "population": {
        "display": "約1億2,601万人",
        "statYear": 2020
      },
      "area": {
        "km2": 1960000
      },
      "officialLanguages": [
        "スペイン語（国語）",
        "法に基づく先住民族の諸言語（国語）"
      ],
      "currencies": [
        {
          "name": "メキシコ・ペソ",
          "code": "MXN"
        }
      ],
      "officialLanguagesNote": "スペイン語は広く使われますが、法律上、認められた先住民族の言語と同じ効力を持つ国語です。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "緑",
          "text": "希望を表すとされます(政府広報で紹介される現代の解釈)。"
        },
        {
          "color": "白",
          "text": "団結を表すとされます(同じ解釈)。"
        },
        {
          "color": "赤",
          "text": "国のために流された血を表すとされます(同じ解釈)。色の解釈は国旗・国章・国歌法の固定的定義とは区別されます。"
        },
        {
          "text": "中央の国章は、湖から出た岩に生えるウチワサボテンにワシがとまり、ヘビをつかむ図柄で、古都テノチティトランの建設伝承に由来するとされます。"
        },
        {
          "text": "国章の下には、オークと月桂樹の枝を三色のリボンで結んだ意匠があります。"
        }
      ]
    },
    "trivia": [
      "メキシコシティはかつてのテノチティトランが築かれた地域に発展した。",
      "トウモロコシは食文化の中心で、トルティーヤの原料にもなる。",
      "オオカバマダラが越冬のために北米からメキシコの森林に移動する。"
    ],
    "foodCulture": "タコスはトルティーヤで肉や野菜などを包む料理。モーレは唐辛子や香辛料などを使った複雑な味わいのソース。タマレスはトウモロコシの生地に具を入れ、トウモロコシやバナナの葉で包んで蒸す料理。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "古代都市チチェン・イッツァ",
        "description": "マヤ文明の建築や天文知識を伝える遺跡。",
        "illustrationId": null
      },
      {
        "name": "古代都市テオティワカン",
        "description": "巨大なピラミッドが残る古代都市。",
        "illustrationId": null
      },
      {
        "name": "オオカバマダラ生物圏保護区",
        "description": "多数のチョウが越冬する森林。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mu: {
    "catchphrase": "インド洋に浮かぶ、四つの色の島国",
    "introduction": "マダガスカルの東に位置するインド洋の島国。サンゴ礁や火山性の地形が見られ、インド、アフリカ、ヨーロッパなどに由来する多様な文化が交わっている。",
    "basicInfo": {
      "population": {
        "display": "約126万人",
        "statYear": 2024
      },
      "area": {
        "km2": 2040
      },
      "officialLanguages": [
        "英語（議会の公用語）"
      ],
      "currencies": [
        {
          "name": "モーリシャス・ルピー",
          "code": "MUR"
        }
      ],
      "officialLanguagesNote": "議会ではフランス語での発言も認められています。日常ではモーリシャス・クレオール語なども使われ、国全体の唯一の法定公用語ではありません。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "自由と独立への闘いを表すとされます。"
        },
        {
          "color": "青",
          "text": "島を囲むインド洋を表すとされます。"
        },
        {
          "color": "黄色",
          "text": "独立による新しい光を表すとされます。"
        },
        {
          "color": "緑",
          "text": "農業と一年を通して見られる緑を表すとされます。"
        }
      ]
    },
    "trivia": [
      "絶滅した鳥ドードーはモーリシャスに生息していた。",
      "サトウキビ栽培は島の経済や景観に大きな影響を与えてきた。",
      "シャマレルには色の異なる土が重なる「七色の大地」と呼ばれる景観がある。"
    ],
    "foodCulture": "ダール・プリは黄色い割り豆を使った薄いパンで、カレーやチャツネなどと食べる。ルガイはトマトや香辛料を使う煮込み料理。インド系の食文化を背景とするカレーは、魚や肉、野菜などを香辛料で煮込む料理。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "アープラヴァシ・ガート",
        "description": "契約労働者の移住の歴史を伝える施設跡。",
        "illustrationId": null
      },
      {
        "name": "ル・モーンの文化的景観",
        "description": "奴隷制から逃れた人々の歴史と自由の記憶を伝える山。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mr: {
    "catchphrase": "サハラの砂漠と大西洋が出会う国",
    "introduction": "アフリカ北西部にあり、国土の多くにサハラ砂漠が広がる。大西洋沿岸では漁業が行われ、内陸にはかつて交易で栄えた砂漠の町が残っている。",
    "basicInfo": {
      "population": {
        "display": "約532万人",
        "statYear": 2025
      },
      "area": {
        "km2": 1030000
      },
      "officialLanguages": [
        "アラビア語（公用語・国語）"
      ],
      "currencies": [
        {
          "name": "ウギア",
          "code": "MRU"
        }
      ],
      "officialLanguagesNote": "プラール語、ソニンケ語、ウォロフ語も国語です。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "緑",
          "text": "イスラムと結びつく色とされます。"
        },
        {
          "text": "金色の三日月と星は、イスラムの伝統的な象徴とされます。"
        },
        {
          "color": "赤",
          "text": "独立のために流された血を表すとされます(2017年の憲法改正で上下に追加された帯)。憲法の意匠と一般的な色の解釈は区別されます。"
        }
      ]
    },
    "trivia": [
      "砂漠の交易路に沿った古い町には、写本や学問の伝統が残る。",
      "鉄鉱石を運ぶ長大な貨物列車が砂漠を横断する。",
      "2018年に通貨の単位が切り替わり、現在のISOコードはMRU。"
    ],
    "foodCulture": "香辛料で味付けした魚と米を組み合わせる料理が親しまれている。クスクスは穀物の粉を粒状にして蒸す料理で、北アフリカの4か国で共有されるこの食文化は2020年にユネスコ無形文化遺産に登録された。ミントティー（エタイ）はミントを加えた緑茶で、伝統的には小さな杯で3回に分けて楽しむ。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ウアダン、シンゲッティ、ティシット、ウアラタの古いクスール",
        "description": "サハラ交易とイスラム文化の歴史を伝える4つの町。",
        "illustrationId": null
      },
      {
        "name": "バン・ダルガン国立公園",
        "description": "砂漠と海が接し、渡り鳥が集まる沿岸の自然保護区。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mz: {
    "catchphrase": "インド洋に面した、海と交易の国",
    "introduction": "アフリカ南東部に位置し、インド洋沿いに長い海岸線を持つ。ザンベジ川が流れ、沿岸にはアフリカやアジア、ヨーロッパの交易の歴史が残る。",
    "basicInfo": {
      "population": {
        "display": "約3,463万人",
        "statYear": 2024
      },
      "area": {
        "km2": 799000
      },
      "officialLanguages": [
        "ポルトガル語（公用語）"
      ],
      "currencies": [
        {
          "name": "メティカル",
          "code": "MZN"
        }
      ],
      "officialLanguagesNote": "マクア語など多くの現地言語も使われます。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "植民地支配への抵抗、独立の闘いと主権の防衛を表すとされます。"
        },
        {
          "color": "緑",
          "text": "土地の豊かさを表すとされます。"
        },
        {
          "color": "黒",
          "text": "アフリカ大陸を表すとされます。"
        },
        {
          "color": "黄",
          "text": "地下資源の豊かさを表すとされます(候補データでは金色とも呼ばれます)。"
        },
        {
          "color": "白",
          "text": "人々の闘いの正当性と平和を表すとされます。"
        },
        {
          "text": "星は国際的な連帯を表すとされます。"
        },
        {
          "text": "本・くわ・銃は、それぞれ学び・生産・防衛を表すとされます。"
        }
      ]
    },
    "trivia": [
      "ポルトガル語を公用語とするアフリカの国の一つで、沿岸の交易都市には多様な文化の影響が残る。",
      "国名と同じ名前のモザンビーク島には、交易の歴史を伝える建築物が残る。",
      "2025年にマプト国立公園が南アフリカ側の既存世界遺産に加わり、国境をまたぐ遺産となった。"
    ],
    "foodCulture": "マタパはキャッサバの葉などをココナッツや落花生と煮込む料理。ピリピリ風味の魚料理は、唐辛子を使ったソースで魚を味付けする沿岸部の料理。シマはトウモロコシ粉やキャッサバ粉などを練った主食で、煮込み料理に添えられる。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "モザンビーク島",
        "description": "インド洋交易で栄えた島の歴史的建造物群。",
        "illustrationId": null
      },
      {
        "name": "イシマンガリソ湿地公園とマプト国立公園",
        "description": "南アフリカの湿地公園とモザンビークのマプト国立公園にまたがる自然遺産。1999年に初回登録され、2025年にモザンビーク側が追加された。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mc: {
    "catchphrase": "地中海に面する、小さな公国",
    "introduction": "フランス南東部に接し、地中海に面する都市国家。小さな国土に住宅や港、歴史的な建築物が集まり、海洋研究や国際的なスポーツイベントでも知られる。",
    "basicInfo": {
      "population": {
        "display": "約4万人",
        "statYear": 2025
      },
      "area": {
        "km2": 2.08
      },
      "officialLanguages": [
        "フランス語（公用語）"
      ],
      "currencies": [
        {
          "name": "ユーロ",
          "code": "EUR"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "text": "赤・白は、グリマルディ家の紋章に由来する歴史的な色とされます。各色に個別の抽象的な意味があるとは断定しません。"
        }
      ]
    },
    "trivia": [
      "国土面積はバチカンに次いで小さい独立国とされる。",
      "インドネシア国旗と同じ赤白の配色だが、公式の縦横比が異なる。",
      "モナコグランプリは市街地の道路を使う自動車レースとして知られる。"
    ],
    "foodCulture": "バルバジュアンはフダンソウなどの野菜や米を生地で包んで揚げた料理。ソッカはひよこ豆の粉で作る薄焼き料理。ストカフィは干しダラをトマトなどと煮込む料理。",
    "heritageStatus": "none_confirmed",
    "heritageSites": [],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mv: {
    "catchphrase": "サンゴ礁と環礁が広がる、インド洋の島国",
    "introduction": "インド洋に浮かぶ多数のサンゴ島からなる国。島々は環礁を形成し、海洋観光や漁業が重要な産業となっている。低い土地が多く、海面上昇への対応が重要な課題。",
    "basicInfo": {
      "population": {
        "display": "約53万人",
        "statYear": 2024
      },
      "area": {
        "km2": 298
      },
      "officialLanguages": [
        "ディベヒ語（国語）"
      ],
      "currencies": [
        {
          "name": "ルフィヤ",
          "code": "MVR"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "国を守るために命を落とした人々の犠牲を表すとされます。"
        },
        {
          "color": "緑",
          "text": "平和と繁栄を表すとされます。"
        },
        {
          "text": "白い三日月は、イスラムを象徴するとされます。"
        }
      ]
    },
    "trivia": [
      "外務省によると1192の島々からなる。",
      "環礁を意味する英語のatollはディベヒ語に由来するとされる。",
      "環礁は輪のように連なるサンゴ礁と、その内側の浅い海（礁湖）からなる地形。"
    ],
    "foodCulture": "マスフニはマグロ、すりおろしたココナッツ、玉ねぎなどを混ぜた朝食の定番。ガルディヤはマグロなどの魚を煮たスープで、米やロシと一緒に食べる。ロシは小麦粉で作る薄いパンで、マスフニなどと組み合わせる。",
    "heritageStatus": "none_confirmed",
    "heritageSites": [],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  md: {
    "catchphrase": "丘陵とぶどう畑が織りなす東欧の国",
    "introduction": "ルーマニアとウクライナに囲まれた内陸国。緩やかな丘陵が広がり、農業やぶどう栽培が盛ん。東部にはトランスニストリア地域をめぐる問題がある。",
    "basicInfo": {
      "population": {
        "display": "約237万人",
        "statYear": 2026,
        "note": "ドニエストル川左岸・ベンデル市など一部地域を除く。"
      },
      "area": {
        "km2": 33843,
        "note": "国全体の面積。人口とは集計範囲が異なる。"
      },
      "officialLanguages": [
        "ルーマニア語"
      ],
      "currencies": [
        {
          "name": "モルドバ・レイ",
          "code": "MDL"
        }
      ],
      "officialLanguagesNote": "ロシア語も広く通用する。ガガウズ自治地域等の言語の扱いは全国の公用語と区別する。"
    },
    "flagMeaning": {
      "items": [
        {
          "text": "青・黄・赤の三色が縦に並ぶ旗で、ルーマニアの国旗と配色が似ているが、中央の国章で区別できる。"
        },
        {
          "text": "大統領府は、国の歩みと将来、民主主義、市民の平等や連帯を象徴すると説明している。"
        },
        {
          "text": "くちばしに金色の十字架、爪に緑のオリーブの枝と金色の王笏を持つワシが描かれている。"
        },
        {
          "text": "上が赤、下が青の盾にオーロックス（野生牛）の頭、八芒星、五弁のバラ、三日月が描かれ、盾の図柄は金色。"
        }
      ]
    },
    "trivia": [
      "1991年8月27日に独立を宣言した。",
      "石灰岩を採掘した地下の通路を利用したワイン貯蔵施設がある。",
      "2026年初め、60歳以上の住民は通常居住人口の約4分の1を占める。"
    ],
    "foodCulture": "ママリガはトウモロコシの粉を煮て練った料理で、チーズなどを添えて食べる。プラチンタは具を包んだ生地を焼く伝統的な料理で、家庭や地域によってさまざまな種類がある。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "シュトゥルーヴェの三角点アーチ観測地点群",
        "description": "19世紀に地球の大きさと形を調べるために設けられた測量地点群。現在の10か国にまたがる。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  ma: {
    "catchphrase": "アトラスの山々と迷宮の街",
    "introduction": "アフリカ北西部にあり、大西洋と地中海に面する。アトラス山脈や乾燥地、歴史ある旧市街が広がる。アラブ文化とアマジク文化などが重なり合う。",
    "basicInfo": {
      "population": {
        "display": "約3,843万人",
        "statYear": 2025,
        "note": "世界銀行の推計。西サハラを含まない。"
      },
      "area": {
        "km2": 446000,
        "note": "西サハラを含まない。"
      },
      "officialLanguages": [
        "アラビア語",
        "アマジク語"
      ],
      "currencies": [
        {
          "name": "モロッコ・ディルハム",
          "code": "MAD"
        }
      ],
      "officialLanguagesNote": "2011年憲法第5条はアラビア語とアマジク語を公用語と定める。フランス語も広く使われるが公用語ではない。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "王朝の歴史と結び付く伝統的な色とされるが、色の象徴は資料によって説明が異なる。"
        },
        {
          "text": "緑の五芒星は、線が交差する五つの先を持つ星で「ソロモンの印」と呼ばれることがある。緑はイスラム文化と関連づけられることがある。"
        }
      ]
    },
    "trivia": [
      "北は地中海、西は大西洋に面し、ジブラルタル海峡の向こうにはヨーロッパがある。",
      "リン鉱石の採掘が主要産業の一つで、肥料などの原料に使われる。"
    ],
    "foodCulture": "クスクスは細かな小麦の粒を蒸し、野菜などと食べる料理で、モロッコなど北アフリカ4か国の製法や食習慣が2020年に無形文化遺産に登録された。タジンは円すい形のふたを持つ鍋で肉や野菜などをじっくり煮る料理で、鍋の名前でもある。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "フェス旧市街",
        "description": "歴史ある建築や路地が残る旧市街。",
        "illustrationId": null
      },
      {
        "name": "マラケシ旧市街",
        "description": "市場や広場、歴史的建造物が集まる旧市街。",
        "illustrationId": null
      },
      {
        "name": "アイット・ベン・ハドゥの集落",
        "description": "土を使った伝統建築が集まる要塞化された集落。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mn: {
    "catchphrase": "果てしない草原と青い空の国",
    "introduction": "ロシアと中国に挟まれた内陸国。広大な草原やゴビ砂漠があり、家畜とともに暮らす遊牧文化が受け継がれている。首都には多くの人口が集まる。",
    "basicInfo": {
      "population": {
        "display": "約359万人",
        "statYear": 2025
      },
      "area": {
        "km2": 1564100
      },
      "officialLanguages": [
        "モンゴル語"
      ],
      "currencies": [
        {
          "name": "トゥグルグ",
          "code": "MNT"
        }
      ],
      "officialLanguagesNote": "国家公用語はモンゴル語。カザフ語なども使われる。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "左右の帯は永続的な繁栄を表すとされる（ICAO解説）。"
        },
        {
          "color": "青",
          "text": "中央の帯は永遠の青空を表すとされる（ICAO解説）。"
        },
        {
          "text": "旗の左側に置かれる伝統的な記号「ソヨンボ」は、ソヨンボ文字の一つに由来する。"
        },
        {
          "text": "炎の図柄は発展や豊かさ、成功を願うもので、三つの先端は過去・現在・未来を表す。"
        },
        {
          "text": "太陽と月の図柄は、国が永く続くことへの願いを表す。"
        },
        {
          "text": "上下に配置された下向きの三角形は、矢や槍の先端を表す。"
        },
        {
          "text": "横の長方形は、人々の誠実さと正義を象徴する。"
        },
        {
          "text": "陰陽の図柄は互いに補い合う関係を表し、かつては警戒を象徴する魚とも解釈された。"
        },
        {
          "text": "縦の長方形は城壁にたとえられ、人々の団結と強さを示す。"
        }
      ]
    },
    "trivia": [
      "2025年の国家統計によると、首都ウランバートルの人口は約179.6万人で、全国人口のおよそ半分を占める。",
      "組み立てや解体ができる伝統的な住居「ゲル」を作る技術とそれにまつわる習慣は、2013年にユネスコ無形文化遺産に登録された。"
    ],
    "foodCulture": "ボーズは肉の具を小麦粉の皮で包み蒸した料理。アイラグは馬の乳を発酵させた飲み物で、革製の容器を使う伝統的製法と関連する習慣は2019年にユネスコ無形文化遺産に登録された。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "オルホン渓谷文化的景観",
        "description": "遊牧社会や歴代の国家の歴史を伝える草原の文化的景観。",
        "illustrationId": null
      },
      {
        "name": "鹿石および青銅器時代の関連遺跡群",
        "description": "動物の文様が刻まれた石碑と関連遺跡群。",
        "illustrationId": null
      },
      {
        "name": "匈奴の貴族の墓地遺跡群",
        "description": "古代の遊牧国家・匈奴の貴族の墓地8か所からなる遺跡群。出土品は当時の社会や暮らしを伝える。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  me: {
    "catchphrase": "黒い山々とアドリア海の青",
    "introduction": "バルカン半島のアドリア海沿岸にある国。険しい山々から海岸の古い街並みまで変化に富む。2006年に独立を宣言した。",
    "basicInfo": {
      "population": {
        "display": "約62万人",
        "statYear": 2025
      },
      "area": {
        "km2": 13812
      },
      "officialLanguages": [
        "モンテネグロ語"
      ],
      "currencies": [
        {
          "name": "ユーロ",
          "code": "EUR"
        }
      ],
      "officialLanguagesNote": "憲法第13条ではセルビア語、ボスニア語、アルバニア語、クロアチア語も公的使用言語。キリル文字とラテン文字は同等とされる。"
    },
    "flagMeaning": {
      "items": [
        {
          "text": "赤地を金色の縁が囲み、中央に国章が置かれる。"
        },
        {
          "text": "国章には、金色の二つの頭を持つ双頭のワシの上に王冠、爪には王笏と宝珠が描かれる。"
        },
        {
          "text": "ワシの胸の盾には、金色のライオンが描かれる。"
        }
      ]
    },
    "trivia": [
      "Montenegroという国名は「黒い山」を意味し、国土には険しい山地が多い。",
      "セルビア・モンテネグロから独立し、2007年に新憲法を制定した。",
      "EUと通貨協定を結んでいないが、国内ではユーロを使用している。"
    ],
    "foodCulture": "カチャマクはジャガイモやトウモロコシなどを使った練り料理で、チーズや乳製品と合わせる。リスナティ・チーズは層のある伝統的なチーズで、山間部の酪農文化と結び付いている。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "コトルの自然と文化・歴史地域",
        "description": "湾と山に囲まれた歴史ある港町や周辺地域。",
        "illustrationId": null
      },
      {
        "name": "ドゥルミトル国立公園",
        "description": "山岳、氷河湖、深い峡谷などの自然景観。",
        "illustrationId": null
      },
      {
        "name": "中世墓碑ステチュツィの墓所群",
        "description": "バルカン半島の複数国に残る中世の石造墓碑群。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  jo: {
    "catchphrase": "砂漠と古代都市が語る歴史",
    "introduction": "西アジアに位置し、乾燥した台地や砂漠が多い。西には死海、南には紅海に面する港町アカバがあり、古代の交易路の歴史が残る。",
    "basicInfo": {
      "population": {
        "display": "約1,152万人",
        "statYear": 2025
      },
      "area": {
        "km2": 89000
      },
      "officialLanguages": [
        "アラビア語"
      ],
      "currencies": [
        {
          "name": "ヨルダン・ディナール",
          "code": "JOD"
        }
      ],
      "officialLanguagesNote": "英語も通用するが、公用語と区別する。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "黒",
          "text": "アッバース朝の旗などに由来する色とされる。"
        },
        {
          "color": "白",
          "text": "ウマイヤ朝の旗に由来する色とされる。"
        },
        {
          "text": "緑はファーティマ朝の旗に由来する色とされる。"
        },
        {
          "text": "赤はハーシム家の旗に由来する色とされ、左側に三角形として置かれる。"
        },
        {
          "text": "白い七芒星は、イスラム教の聖典クルアーンの第1章（開端章）にある七つの節を表すとされる。"
        }
      ]
    },
    "trivia": [
      "死海は塩分濃度が高く、水に体が浮きやすいことで知られる。",
      "現在のデザインは1922年に承認され、1928年に正式採用された。"
    ],
    "foodCulture": "マンサフは羊肉などを発酵乳のソースで調理し、ご飯と食べる祝いの料理で、食事を通じた交流の文化が2022年にユネスコ無形文化遺産に登録された。ファラフェルは豆をすりつぶして香辛料などと混ぜ、丸めて揚げる料理で、中東で広く食べられる。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ペトラ",
        "description": "岩山を削って造った建築が残る古代交易都市。",
        "illustrationId": null
      },
      {
        "name": "ワディ・ラム保護地域",
        "description": "岩山と砂漠の景観、古代の岩絵などを含む保護地域。",
        "illustrationId": null
      },
      {
        "name": "アカバ海洋保護区",
        "description": "紅海の北端に位置し、サンゴ礁や海草が育つ海域を守る自然遺産。2026年登録。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  la: {
    "catchphrase": "メコン川が育む山と祈りの国",
    "introduction": "東南アジアの内陸国で、山地が多く、メコン川が暮らしを支える。仏教寺院や多様な民族文化があり、農村ではもち米を食べる文化が根付いている。",
    "basicInfo": {
      "population": {
        "display": "約787万人",
        "statYear": 2025
      },
      "area": {
        "km2": 240000
      },
      "officialLanguages": [
        "ラオス語"
      ],
      "currencies": [
        {
          "name": "キープ",
          "code": "LAK"
        }
      ],
      "officialLanguagesNote": "ラオ語とも呼ばれる。国内には多様な民族の言語がある。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "上下の赤い帯はそれぞれ青帯の半分の幅で、独立のための犠牲を表すという解釈がある。"
        },
        {
          "text": "中央にある幅広い濃い青の帯は、豊かさやメコン川と結び付ける説明がある。"
        },
        {
          "text": "白い円は憲法上「白い月」と記され、直径は青帯の幅の5分の4。国民の団結を表すという解釈もある。"
        }
      ]
    },
    "trivia": [
      "東南アジアで唯一の内陸国で、周辺国との交通や交易が重要になっている。",
      "竹管を組み合わせた伝統楽器「ケーン」の音楽は、人々のつながりを育む文化としてユネスコ無形文化遺産に登録されている。"
    ],
    "foodCulture": "もち米（カオニャオ）は蒸したもち米を手で小さくまとめ、料理と一緒に食べる習慣がある。ラープは刻んだ肉などをハーブや調味料で和える料理で、もち米と組み合わせることが多い。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ルアン・パバンの町",
        "description": "仏教寺院と伝統的な建物、植民地期の建築が残る町。",
        "illustrationId": null
      },
      {
        "name": "シエンクワーンの巨大石壺遺跡群（ジャール平原）",
        "description": "大きな石の壺が各地に残る考古遺跡。",
        "illustrationId": null
      },
      {
        "name": "フォンニャ＝ケバン国立公園とヒンナムノー国立公園",
        "description": "ベトナムで2003年に登録された石灰岩の山地・洞窟の自然遺産。2015年に拡張され、2025年にはラオスのヒンナムノー国立公園が加わった。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  lv: {
    "catchphrase": "バルト海の森と歴史ある港町",
    "introduction": "バルト三国の中央にある国。バルト海に面し、森林や湖が多い。首都リガは海上交易で発展し、さまざまな時代の建築が残っている。",
    "basicInfo": {
      "population": {
        "display": "約185万人",
        "statYear": 2026
      },
      "area": {
        "km2": 64594
      },
      "officialLanguages": [
        "ラトビア語"
      ],
      "currencies": [
        {
          "name": "ユーロ",
          "code": "EUR"
        }
      ],
      "officialLanguagesNote": "ロシア語などを使う住民もいる。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "えんじ色",
          "text": "深い赤（カーマインレッド）で、1922年の政府文書でオーストリアの旗と区別する色として説明された。"
        },
        {
          "color": "白",
          "text": "中央の白帯は上下の赤帯の半分の幅で、赤・白・赤の比率は2:1:2。"
        },
        {
          "text": "13世紀の年代記に登場する赤白赤の旗の記述に由来し、独立回復運動でも使われた。"
        }
      ]
    },
    "trivia": [
      "首都リガは1282年にハンザ同盟に加盟し、交易都市として発展した。",
      "2014年1月1日にユーロ圏に加わり、ラッツからユーロに切り替えた。"
    ],
    "foodCulture": "ライ麦パンはライ麦を使った色の濃いパンで、さまざまな料理や軽食に合わせる。灰色エンドウ豆とベーコンは、煮た豆をベーコンやタマネギと合わせる料理で、冬や祝いの食卓でも親しまれる。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "リガ歴史地区",
        "description": "中世の街並みやアール・ヌーヴォー建築が残る歴史地区。",
        "illustrationId": null
      },
      {
        "name": "クルディーガ旧市街",
        "description": "歴史ある小都市の街路や伝統建築が残る。",
        "illustrationId": null
      },
      {
        "name": "シュトゥルーヴェの三角点アーチ観測地点群",
        "description": "19世紀に地球の大きさと形を調べるために設けられた測量地点群。現在の10か国にまたがる。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  lt: {
    "catchphrase": "古都と砂丘が息づくバルトの国",
    "introduction": "バルト三国の南端に位置する。森林や湖、バルト海沿岸の砂丘があり、首都ビリニュスには歴史的な建物が集まる。",
    "basicInfo": {
      "population": {
        "display": "約289万人",
        "statYear": 2026
      },
      "area": {
        "km2": 65284
      },
      "officialLanguages": [
        "リトアニア語"
      ],
      "currencies": [
        {
          "name": "ユーロ",
          "code": "EUR"
        }
      ],
      "officialLanguagesNote": "ポーランド語、ロシア語なども使われる。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "黄",
          "text": "議会の解説では、太陽、光、繁栄を表すとされる。"
        },
        {
          "text": "緑は、議会の解説で自然の美しさ、自由、希望を表すとされる。"
        },
        {
          "color": "赤",
          "text": "議会の解説では、大地、勇気、祖国のために流された血を表すとされる。"
        },
        {
          "text": "黄・緑・赤を同じ幅で横に並べる国旗で、1922年の憲法で認められた。"
        }
      ]
    },
    "trivia": [
      "「ソダイ」と呼ばれる立体的なわら飾りの制作技術は、2023年にユネスコ無形文化遺産へ登録された。",
      "1990年3月に独立回復を宣言し、1991年にソ連がバルト三国の独立を承認した。",
      "バルト三国には大人数で歌や踊りを披露する祭典の伝統があり、リトアニアで初めて開かれたのは1924年。共同の無形文化遺産に登録されている。"
    ],
    "foodCulture": "ツェペリナイはジャガイモの生地で肉やチーズなどを包んだ大きな団子状の料理。シャルティバルシュチャイはビーツと発酵乳などを使う鮮やかなピンク色の冷たいスープ。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ヴィルニュスの歴史地区",
        "description": "多様な時代の教会や歴史建築が残る旧市街。",
        "illustrationId": null
      },
      {
        "name": "クルシュー砂州",
        "description": "砂丘と人々の暮らしがつくった細長い砂州の景観。ロシアと共有。",
        "illustrationId": null
      },
      {
        "name": "モダニズム建築の都市カウナス：楽観主義の建築（1919〜1939年）",
        "description": "戦間期に発展したカウナスの近代建築群。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  ly: {
    "catchphrase": "サハラと地中海に残る古代の記憶",
    "introduction": "北アフリカの地中海沿岸に位置し、国土の多くは乾燥した砂漠地帯。沿岸には古代都市の遺跡が残り、石油関連産業も重要である。",
    "basicInfo": {
      "population": {
        "display": "約746万人",
        "statYear": 2025
      },
      "area": {
        "km2": 1760000
      },
      "officialLanguages": [
        "アラビア語"
      ],
      "currencies": [
        {
          "name": "リビア・ディナール",
          "code": "LYD"
        }
      ],
      "officialLanguagesNote": "2011年暫定憲法ではアラビア語を公用語とする。アマジク語など他の文化集団の言語は国語として扱い、公用語と区別する。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "上部の帯で、歴史的な地域フェッザーンとの関連など複数の解釈がある。"
        },
        {
          "color": "黒",
          "text": "中央の黒い帯は赤と緑の帯を合わせた幅と同じで、歴史的にキレナイカの旗の意匠を引き継ぐ。"
        },
        {
          "color": "緑",
          "text": "下部の帯で、トリポリタニアなどとの関連が説明されることがある。"
        },
        {
          "text": "黒い帯にある白い三日月と星は、イスラム文化との関連が一般に説明される。"
        },
        {
          "text": "1951年の独立時に使われた意匠が、2011年に復活した。"
        }
      ]
    },
    "trivia": [
      "石油関連産業が主要産業である。",
      "サハラのオアシスに発展した町ガダーミスの伝統的な建物には、暑さを避ける工夫が見られる。"
    ],
    "foodCulture": "バジンは大麦粉を水と塩で練り煮して作る、かための生地の料理。クスクスは小麦の粒を蒸し、肉や野菜などを合わせる、北アフリカで広く受け継がれてきた料理。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "レプティス・マグナの古代遺跡",
        "description": "地中海交易で栄えた古代ローマ都市の遺跡。2026年の委員会決議では危機遺産指定が継続。",
        "illustrationId": null
      },
      {
        "name": "クーリナの古代遺跡",
        "description": "古代ギリシャ・ローマ時代の建造物や遺構。2026年の委員会決議では危機遺産指定が継続。",
        "illustrationId": null
      },
      {
        "name": "ガダーミスの旧市街",
        "description": "サハラのオアシスに発展した伝統的な街並み。2025年に危機遺産一覧から外れたが、世界遺産登録は継続。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  li: {
    "catchphrase": "アルプスの谷にある小さな公国",
    "introduction": "スイスとオーストリアの間にある小さな内陸国。ライン川沿いの谷とアルプスの山々が広がり、立憲君主制をとる。",
    "basicInfo": {
      "population": {
        "display": "約4万人",
        "statYear": 2025
      },
      "area": {
        "km2": 160
      },
      "officialLanguages": [
        "ドイツ語"
      ],
      "currencies": [
        {
          "name": "スイス・フラン",
          "code": "CHF"
        }
      ],
      "officialLanguagesNote": "日常会話ではアレマン系の方言も使われる。"
    },
    "flagMeaning": {
      "items": [
        {
          "text": "上半分の青は国の色の一つで、空にたとえる一般的な解釈がある。"
        },
        {
          "color": "赤",
          "text": "下半分の赤も国の色で、家庭の炉の火にたとえる一般的な解釈がある。"
        },
        {
          "text": "左上に君主を表す金色の公冠が描かれ、1937年に追加されて以降、似た配色のハイチの旗と見分けやすくなった。"
        }
      ]
    },
    "trivia": [
      "隣接するスイスとオーストリアも内陸国で、海に出るには少なくとも二つの国境を越える必要がある。",
      "1719年にシェレンベルクとファドゥーツが公国に昇格した。"
    ],
    "foodCulture": "ケスクネプフレ（Käsknöpfle）は小さな生地にチーズを絡めた郷土料理で、炒めたタマネギやリンゴのソースを添えることもある。",
    "heritageStatus": "none_confirmed",
    "heritageSites": [],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },

  // ---------------- 第20弾(最終弾): 7か国(No.192-198) ----------------
  lr: {
    "catchphrase": "自由への歩みを刻む西アフリカの国",
    "introduction": "西アフリカの大西洋沿岸に位置し、熱帯雨林が広がる。アメリカから移住した解放奴隷らが建国に関わり、1847年に独立した。天然ゴムや鉄鉱石なども重要な産業資源。",
    "basicInfo": {
      "population": {
        "display": "約573万人",
        "statYear": 2025
      },
      "area": {
        "km2": 111370
      },
      "officialLanguages": [
        "英語（公用語）"
      ],
      "currencies": [
        {
          "name": "リベリア・ドル",
          "code": "LRD"
        },
        {
          "name": "米ドル",
          "code": "USD"
        }
      ],
      "officialLanguagesNote": "クペレ語など多様な地域言語も使われる。"
    },
    "flagMeaning": {
      "items": [
        {
          "text": "赤は独立のために命を落とした人々の血を表す。"
        },
        {
          "color": "白",
          "text": "先人たちの互いへの純粋な心を表す。"
        },
        {
          "text": "青はアフリカ大陸を表す。"
        },
        {
          "text": "赤6本・白5本、合わせて11本の横線は、独立宣言に署名した11人を表す。"
        },
        {
          "text": "青い部分に置かれた一つの白い星は、建国時の独立と主権を象徴する。"
        }
      ]
    },
    "trivia": [
      "モンロビアは米国第5代大統領ジェームズ・モンローの名に由来する。",
      "2011年、エレン・ジョンソン・サーリーフ元大統領と平和活動家レイマ・ボウィは、イエメンのタワックル・カルマンとともにノーベル平和賞を受賞した。"
    ],
    "foodCulture": "パームバターはアブラヤシの果実を使うソース料理で、南東部の伝統料理。主食の米と食べられる。キャッサバの葉の煮込みは北西部の伝統的な食文化の一つで、米とともに食べられる。",
    "heritageStatus": "none_confirmed",
    "heritageSites": [],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  ro: {
    "catchphrase": "カルパチアの山々と中世の街並み",
    "introduction": "ヨーロッパ南東部に位置し、カルパチア山脈や黒海沿岸、ドナウ川下流の湿地を持つ。ロマンス系の言語が使われ、中世の街並みや修道院などの歴史文化が残る。",
    "basicInfo": {
      "population": {
        "display": "約1,904万人",
        "statYear": 2025
      },
      "area": {
        "km2": 238391
      },
      "officialLanguages": [
        "ルーマニア語（公用語）"
      ],
      "currencies": [
        {
          "name": "ルーマニア・レウ",
          "code": "RON"
        }
      ],
      "officialLanguagesNote": "ハンガリー語なども使われる。"
    },
    "flagMeaning": {
      "items": [
        {
          "text": "旗竿側の青は空と自由を表すと説明される。"
        },
        {
          "color": "黄",
          "text": "中央の黄は田畑と正義を表すと説明される。"
        },
        {
          "color": "赤",
          "text": "外側の赤は血と同胞愛を表すと説明される。"
        },
        {
          "text": "青・黄・赤が縦に並ぶ。チャドの国旗とよく似ている。"
        }
      ]
    },
    "trivia": [
      "2007年に欧州連合(EU)へ加盟した。",
      "2025年1月から陸路の国境でもシェンゲン協定が全面適用された。"
    ],
    "foodCulture": "サルマーレはひき肉や米をキャベツの葉などで包んで煮込む料理。ママリガはトウモロコシの粉を煮て作る主食で、サルマーレなどに添える。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ドナウ・デルタ",
        "description": "ドナウ川が黒海に注ぐ広大な湿地。水鳥や魚など多様な生物の生息地。",
        "illustrationId": null
      },
      {
        "name": "シギショアラ歴史地区",
        "description": "塔や城壁、石畳の通りが残る中世の街。",
        "illustrationId": null
      },
      {
        "name": "モルダヴィアの教会群",
        "description": "外壁に宗教画が描かれた教会群。1993年に登録され、2010年にスチェヴィツァ修道院の教会が追加された。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  lu: {
    "catchphrase": "小さな大公国、ヨーロッパをつなぐ街",
    "introduction": "ベルギー、フランス、ドイツに囲まれた内陸国。渓谷に囲まれた首都の旧市街や豊かな緑が特徴で、金融業が盛ん。欧州統合の初期から参加してきた国でもある。",
    "basicInfo": {
      "population": {
        "display": "約69万人",
        "statYear": 2026
      },
      "area": {
        "km2": 2586
      },
      "officialLanguages": [
        "ルクセンブルク語（国語）",
        "フランス語（行政・司法語、法令言語）",
        "ドイツ語（行政・司法語）"
      ],
      "currencies": [
        {
          "name": "ユーロ",
          "code": "EUR"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "上段を構成する国の色。"
        },
        {
          "color": "白",
          "text": "中央を構成する国の色。"
        },
        {
          "text": "下段の明るい青(空色)。オランダ国旗の青と区別するため、政府は空色を採用している。"
        },
        {
          "text": "赤・白・空色を並べた旗。色ごとの抽象的な象徴は政府の説明で確認できない。"
        }
      ]
    },
    "trivia": [
      "2020年2月29日から国内のバス・トラム・鉄道の普通車は原則無料。鉄道の1等車などは有料。",
      "国の君主の称号が国王ではなく大公である、立憲君主制の国。"
    ],
    "foodCulture": "ジュッド・マット・ガールデボーネンは燻製の豚肉にソラマメとジャガイモを添える伝統料理。グロンペレキッシェルヒャーはすりおろしたジャガイモにタマネギやパセリなどを加えて揚げる料理で、祭りや市場で親しまれる。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ルクセンブルク市：その古い街並みと要塞群",
        "description": "深い渓谷と城壁、歴史的な街並みが残る都市遺産。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  rw: {
    "catchphrase": "千の丘が連なる緑の大地",
    "introduction": "アフリカ東部の内陸国で、起伏の多い丘陵や山地が広がる。コーヒーや紅茶の栽培が行われ、森林には多様な野生動物が生息する。1994年のツチに対するジェノサイドの歴史を伝え、社会の再建に取り組んできた。",
    "basicInfo": {
      "population": {
        "display": "約1,457万人",
        "statYear": 2025
      },
      "area": {
        "km2": 26338
      },
      "officialLanguages": [
        "ルワンダ語（キニヤルワンダ語）",
        "英語",
        "フランス語",
        "スワヒリ語"
      ],
      "currencies": [
        {
          "name": "ルワンダ・フラン",
          "code": "RWF"
        }
      ],
      "officialLanguagesNote": "いずれも公用語。ルワンダ語は国語でもある。"
    },
    "flagMeaning": {
      "items": [
        {
          "text": "上半分の青は幸福と平和を象徴する。"
        },
        {
          "color": "黄",
          "text": "経済の発展を象徴する。"
        },
        {
          "text": "緑は人々の力と国内の資源を生かした繁栄への希望を象徴する。"
        },
        {
          "text": "右上の金色の太陽と光線は人々を照らす光を表し、団結、透明性、無知の克服を象徴する。"
        }
      ]
    },
    "trivia": [
      "1962年にベルギーから独立した。",
      "アガセケと呼ばれる手編みのかごは、ルワンダの代表的な工芸品の一つ。"
    ],
    "foodCulture": "イソンベはキャッサバの葉を細かくし、野菜やピーナッツなどと煮込む料理。ウガリ(ウブガリ)はトウモロコシなどの粉を湯で練る主食で、煮込み料理と食べる。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ジェノサイドの記憶の場：ニャマタ、ムランビ、ギソジ、ビセセロ",
        "description": "1994年のツチに対するジェノサイドの犠牲者を追悼し、その歴史と平和への教訓を伝える4つの場所。",
        "illustrationId": null
      },
      {
        "name": "ニュングウェ国立公園",
        "description": "山地の熱帯雨林や湿地が広がる。チンパンジーなど多様な動植物が生息する貴重な自然遺産。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  ls: {
    "catchphrase": "空に近い山の王国",
    "introduction": "南アフリカに全周を囲まれた内陸国。国土の標高が高く、山々や高原が広がる。伝統文化を受け継ぐ立憲君主制の王国で、水資源も重要な役割を担う。",
    "basicInfo": {
      "population": {
        "display": "約236万人",
        "statYear": 2025
      },
      "area": {
        "km2": 30355
      },
      "officialLanguages": [
        "ソト語（セソト語）",
        "英語"
      ],
      "currencies": [
        {
          "name": "ロチ",
          "code": "LSL"
        },
        {
          "name": "南アフリカ・ランド",
          "code": "ZAR"
        }
      ],
      "officialLanguagesNote": "いずれも公用語。"
    },
    "flagMeaning": {
      "items": [
        {
          "text": "青は雨や水を表す。"
        },
        {
          "color": "白",
          "text": "平和を表す。"
        },
        {
          "color": "緑",
          "text": "豊かな植生や繁栄を表す。"
        },
        {
          "text": "モコロトロと呼ばれるバソトの伝統的な編み帽子(黒)。黒はバソトの人々を表すと説明される。"
        }
      ]
    },
    "trivia": [
      "最も低い地点でも標高約1,400m。国土全体が標高1,000mを超える。",
      "現在の国旗は独立40周年に当たる2006年10月4日に採用された。"
    ],
    "foodCulture": "パパはトウモロコシの粉を湯で煮て練った主食。モトホはモロコシ(ソルガム)から作るとろみのある粥で、穀物を発酵させてから調理することもある。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "マロティ＝ドラケンスバーグ公園",
        "description": "山岳の自然環境とサンの人々が残した岩絵を守る、南アフリカとの国境を越える遺産。レソト側は2013年の拡張で加わった。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  lb: {
    "catchphrase": "地中海と杉の山々が育む歴史の国",
    "introduction": "地中海の東岸にあり、海岸の都市とレバノン山脈が近接する。古代フェニキアの港町やさまざまな時代の遺跡が残り、多様な宗教・文化が共存する。近年は紛争や経済危機の影響も受けている。",
    "basicInfo": {
      "population": {
        "display": "約585万人",
        "statYear": 2025
      },
      "area": {
        "km2": 10452
      },
      "officialLanguages": [
        "アラビア語（公用語・国語）"
      ],
      "currencies": [
        {
          "name": "レバノン・ポンド",
          "code": "LBP"
        }
      ],
      "officialLanguagesNote": "フランス語の使用場面は法律で定められる。英語も広く使われる。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "上下の赤は独立や自由のための犠牲を表すとされる。"
        },
        {
          "color": "白",
          "text": "中央の白は上下の赤を合わせた幅と等しい。平和や山の雪、純粋さを表すという解釈がある。"
        },
        {
          "text": "国を象徴する緑のレバノン杉。長く生きる杉は永続性やたくましさの象徴とされる。"
        }
      ]
    },
    "trivia": [
      "1943年にフランスから独立した。",
      "古代の港町ビブロスは、青銅器時代にエジプトや地中海東岸との海上交易で栄えた。"
    ],
    "foodCulture": "マヌーシェはタイムなどを混ぜたザアタルや油をのせて焼く平焼きパンで、朝食によく食べられる。この食文化は2023年にユネスコ無形文化遺産に登録された。タッブーレは刻んだパセリを中心に、トマトやひき割り小麦などをレモン汁とオリーブ油で和えるサラダ。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "バールベック",
        "description": "巨大な石柱を持つ古代ローマ時代の神殿遺跡。",
        "illustrationId": null
      },
      {
        "name": "ビブロス",
        "description": "地中海に面した古代の港町。さまざまな時代の遺跡が重なる。",
        "illustrationId": null
      },
      {
        "name": "カディーシャ渓谷（聖なる谷）と神の杉の森",
        "description": "修道院が点在する渓谷と、歴史的なレバノン杉の森林からなる遺産。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  ru: {
    "catchphrase": "ヨーロッパから太平洋へ広がる大地",
    "introduction": "ヨーロッパ東部からアジア北部にまたがる、世界で最も面積の大きい国。シベリアの森林や広大な平原、湖、火山など多様な自然を持つ。地域によって気候や生活文化も大きく異なる。",
    "basicInfo": {
      "population": {
        "display": "約1億4,351万人",
        "statYear": 2025,
        "note": "世界銀行の推計。クリミアを含まない。"
      },
      "area": {
        "km2": 17098246,
        "note": "国連統計（2023年）。人口とは別の統計。"
      },
      "officialLanguages": [
        "ロシア語（連邦の公用語）"
      ],
      "currencies": [
        {
          "name": "ロシア・ルーブル",
          "code": "RUB"
        }
      ],
      "officialLanguagesNote": "共和国では独自の公用語を定めることができる。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "白",
          "text": "上段の白。高潔さや率直さを表すという解釈がある。"
        },
        {
          "text": "中央の青。忠実さや誠実さを表すという解釈がある。"
        },
        {
          "color": "赤",
          "text": "下段の赤。勇気や大胆さを表すという解釈がある。"
        },
        {
          "text": "同じ幅の白・青・赤の横三色旗。法律は図柄を定めているが、色ごとの公式な意味は定められていない。"
        }
      ]
    },
    "trivia": [
      "帝政期に首都はサンクトペテルブルクへ移り、1918年にモスクワへ戻った。",
      "1991年にソビエト連邦が解体。ロシアはロシア連邦としてその後の歩みを進めた。"
    ],
    "foodCulture": "ペリメニはひき肉などを小麦粉の生地で包み、ゆでて食べる料理。ブリヌイはクレープに似た薄いパンケーキで、バターを塗ったり具を巻いたりして食べる。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "モスクワのクレムリンと赤の広場",
        "description": "歴史的な城塞と大広場を中心とする、ロシアの歴史を伝える建築群。",
        "illustrationId": null
      },
      {
        "name": "バイカル湖",
        "description": "シベリアにある巨大な淡水湖で、独自の生態系を持つ。",
        "illustrationId": null
      },
      {
        "name": "カムチャツカの火山群",
        "description": "半島に広がる火山、温泉や多様な自然環境を含む遺産。",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },

  // ---------- 世界図鑑 特別編第1弾(その他の地域9件) ----------
  gl: {
    "catchphrase": "氷と海が出会う北極の大地",
    "introduction": "デンマーク王国の自治地域で、世界最大の島。国土の大半を氷床が覆い、沿岸部にフィヨルドや集落が点在する。イヌイットの文化を受け継ぐ住民が多い。",
    "basicInfo": {
      "population": {
        "display": "約5.7万人",
        "statYear": 2026,
        "note": "10月1日時点の人口"
      },
      "area": {
        "km2": 2166086,
        "note": "氷床を含む陸地面積（統計資料の値）"
      },
      "officialLanguages": [
        "グリーンランド語（自治法上の公用語）",
        "デンマーク語（行政・教育等で使用）"
      ],
      "currencies": [
        {
          "name": "デンマーク・クローネ",
          "code": "DKK"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "白と赤",
          "text": "デンマークとの歴史的な関係を示す配色。"
        },
        {
          "color": "円",
          "text": "水平線に沈む太陽と、夏至のころに戻る光や暖かさを表す。上下で赤と白が反転する円が特徴。"
        },
        {
          "color": "十字のない構成",
          "text": "北欧十字を用いないデザインは政治的な自立性と北極圏のイヌイットの人々とのつながりを示すと、北欧協力機関は説明する。"
        }
      ]
    },
    "trivia": [
      "海からの移動：南部の一部集落などを除き町同士を結ぶ道路がなく、船や飛行機が重要な移動手段。",
      "白夜と極夜：北極圏では夏に太陽が沈まない白夜、冬に太陽が昇らない極夜が続く。期間は緯度によって異なる。"
    ],
    "foodCulture": "スアーサット（Suaasat）はアザラシの肉などを煮込む伝統的なスープで、北極圏の狩猟文化を背景に持つ。マッタック（Mattak）はクジラの皮と脂肪を食べる伝統食である。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "イルリサット・アイスフィヨルド",
        "description": "氷河から巨大な氷塊が海へ流れ出すフィヨルド。",
        "stateParty": "デンマーク",
        "illustrationId": null
      },
      {
        "name": "クヤター：氷床の縁のノース人とイヌイットの農業景観",
        "description": "異なる時代の農牧文化の痕跡が残る。",
        "stateParty": "デンマーク",
        "illustrationId": null
      },
      {
        "name": "アーシヴィスイト＝ニピサット：氷と海の間のイヌイットの狩猟地",
        "description": "長い狩猟と季節移動の歴史を伝える文化景観。",
        "stateParty": "デンマーク",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  hk: {
    "catchphrase": "摩天楼と緑の山が織りなす港町",
    "introduction": "中華人民共和国の特別行政区。高層ビルが立ち並ぶ港と緑豊かな山地が共存し、基本法に基づく高度な自治のもとで国際金融都市として発展してきた。",
    "basicInfo": {
      "population": {
        "display": "約751.8万人",
        "statYear": 2026,
        "note": "2026年央の暫定推計（通常居住者＋移動居住者）"
      },
      "area": {
        "km2": 1114.57,
        "note": "2026年1月地政総署の陸地面積"
      },
      "officialLanguages": [
        "中国語（公用語）",
        "英語（公用語）"
      ],
      "officialLanguagesNote": "日常の話し言葉では広東語が広く使われる。",
      "currencies": [
        {
          "name": "香港ドル",
          "code": "HKD"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "赤",
          "text": "背景の赤は中華人民共和国の国旗と同じ赤。"
        },
        {
          "color": "白いバウヒニア",
          "text": "中央に白い5枚の花弁が時計回りに並ぶバウヒニアの花を配する。"
        },
        {
          "color": "五つの赤い星",
          "text": "花弁ごとに赤い五芒星と赤い花柱を描く。基本法第10条にも星を配した花の図柄が定められている。"
        }
      ]
    },
    "trivia": [
      "二階建て路面電車：香港島では二階建てのトラムが長く市民の足となっている。",
      "地質公園：西貢の海岸や島には六角形の火山岩の柱が広がる。2022年に国際地質科学連合の最初の100地質遺産に選ばれた。UNESCO世界ジオパークは世界遺産とは別制度。"
    ],
    "foodCulture": "点心は蒸し物や揚げ物などの小皿料理で、茶とともに楽しむ飲茶の文化と結びついている。雲吞麺はエビなどのワンタンを細い麺とスープに合わせる麺料理。",
    "heritageStatus": "unconfirmed_zero",
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  mo: {
    "catchphrase": "東西の歴史が重なる小さな街",
    "introduction": "中華人民共和国の特別行政区。16世紀からポルトガル人の活動拠点となった歴史を持ち、東西の文化が融合した街並みが残る。基本法に基づく高度な自治のもとにある。",
    "basicInfo": {
      "population": {
        "display": "約68.8万人",
        "statYear": 2026,
        "note": "9月30日時点の人口"
      },
      "area": {
        "km2": 33.4,
        "note": "統計局掲載の陸地面積。埋立により変化するため測定時点は別途確認。"
      },
      "officialLanguages": [
        "中国語（基本法上の公用語）",
        "ポルトガル語（基本法上の公用語）"
      ],
      "officialLanguagesNote": "広東語が広く使われ、英語も使用される。",
      "currencies": [
        {
          "name": "マカオ・パタカ",
          "code": "MOP"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "緑",
          "text": "緑地に五つの星、ハス、橋と海水を配する。基本法第10条が区旗の図柄を定めている。"
        },
        {
          "color": "白いハス",
          "text": "中央に三枚の花弁からなる白いハス、その下に白い橋と緑・白で表された海水が描かれる。港町の景観を連想させるが、象徴の意味と法定図柄は区別する。"
        },
        {
          "color": "黄色い五つの星",
          "text": "上部には大きな星一つと小さな星四つが弧を描く。中国の国旗にも五つの星があり、配色・配置は区旗独自のもの。"
        }
      ]
    },
    "trivia": [
      "埋立地のコタイ：タイパとコロアンの間を埋め立てた地区がコタイ。",
      "二言語の街路表示：中国語とポルトガル語を併記した街路名が見られる。"
    ],
    "foodCulture": "ポルトガル風エッグタルトはパイ生地に卵のクリームを入れ表面を香ばしく焼く菓子。ミンチー（Minchi）はひき肉と角切りのジャガイモを炒め、米飯と合わせる家庭料理。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "マカオ歴史地区",
        "description": "寺院、教会、広場などが東西交流の歴史を伝える。",
        "stateParty": "中国",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  fo: {
    "catchphrase": "北大西洋に連なる緑の島々",
    "introduction": "デンマーク王国の自治地域で、北大西洋に浮かぶ火山性の島々からなる。北欧系の人々が定住した歴史を持ち、羊と海に根ざした独自の文化を育んできた。",
    "basicInfo": {
      "population": {
        "display": "約5.6万人",
        "statYear": 2026,
        "note": "住民登録に基づく人口"
      },
      "area": {
        "km2": 1399
      },
      "officialLanguages": [
        "フェロー語（自治法上の主要言語）",
        "デンマーク語（公的な場で使用可）"
      ],
      "currencies": [
        {
          "name": "フェロー・クローナ",
          "code": "DKK"
        }
      ],
      "currenciesNote": "独自図柄の紙幣はデンマーク国立銀行が発行。硬貨はデンマークと共通。独自紙幣はデンマーク国内の法定支払手段ではない。"
    },
    "flagMeaning": {
      "items": [
        {
          "color": "白",
          "text": "白は海の泡、澄んだ空、キリスト教や旗の考案者を象徴すると地域政府の紹介は説明する。"
        },
        {
          "color": "赤と青",
          "text": "赤と青は他の北欧諸地域との歴史的な結びつきを表す。"
        },
        {
          "color": "北欧十字",
          "text": "白地に青い縁取りの赤い北欧十字を配する。メルキズ（Merkið）と呼ばれ、1919年に学生が考案し、1948年の自治法で陸上・海上の旗として定められた。"
        }
      ]
    },
    "trivia": [
      "海底トンネル：島を結ぶ交通網には海底トンネルがある。2023年に開通したサンドイ・トンネルは約10.8kmで、島間の移動を支えている。",
      "草屋根：伝統的な農家などには芝を載せた屋根が見られる。ドゥーヴガルザルの歴史的な農家にも残る。"
    ],
    "foodCulture": "スケルピキョット（Skerpikjøt）は羊肉を風に当てて熟成させる保存食。発酵・乾燥させた魚など、海の食材を保存する文化もある。",
    "heritageStatus": "unconfirmed_zero",
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  hawaii: {
    "catchphrase": "火山が生んだ太平洋の島々",
    "introduction": "アメリカ合衆国の州で、太平洋上の火山島群からなる。ハワイ王国が成立した後、1959年に50番目の州となった。先住ハワイアンの文化が今も息づく。",
    "basicInfo": {
      "population": {
        "display": "約143.3万人",
        "statYear": 2025,
        "note": "7月1日時点の推計人口"
      },
      "area": {
        "km2": 16634.15,
        "note": "陸地面積のみ、海域は含めない（米国国勢調査局換算値）"
      },
      "officialLanguages": [
        "英語（州憲法上の公用語）",
        "ハワイ語（州憲法上の公用語）"
      ],
      "officialLanguagesNote": "ハワイ語の公的使用には法令上の条件がある。",
      "currencies": [
        {
          "name": "米ドル",
          "code": "USD"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "白・赤・青の8本の横線",
          "text": "白・赤・青の8本の横線は主要8島を象徴する。三色は英国旗と米国旗にも共通する。"
        },
        {
          "color": "左上のユニオン・ジャック",
          "text": "左上には英国旗の意匠がある。ハワイ王国時代から使われてきた旗の構成を受け継いでおり、現在の英国領であることを意味しない。"
        }
      ]
    },
    "trivia": [
      "フラ：踊りを通して物語を伝えるハワイの文化。伝統的な宴でも踊りが披露される。",
      "ホットスポット：太平洋プレートがホットスポットの上を移動し、火山島の列が形成された。南東側のハワイ島では現在も火山活動が続く。"
    ],
    "foodCulture": "ポイ（Poi）は加熱したタロイモの球茎をすりつぶして作る伝統食。ポケ（Poke）は魚を一口大に切り、塩や調味料などで味付けする料理。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ハワイ火山国立公園",
        "description": "キラウエアとマウナロアなどの活火山を含む。",
        "stateParty": "アメリカ合衆国",
        "illustrationId": null
      },
      {
        "name": "パパハナウモクアケア",
        "description": "北西ハワイ諸島と周辺海域の広大な複合遺産。先住ハワイアンの文化と海洋生態系の双方が重要。州に関連する遺産として掲載。世界遺産登録範囲と海洋国家記念物の境界は同一ではない。",
        "stateParty": "アメリカ合衆国",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  guam: {
    "catchphrase": "サンゴ礁とチャモロ文化の島",
    "introduction": "アメリカ合衆国の未編入領域（準州）で、自治政府を持つ。チャモロの人々の伝統文化とスペイン・米国・日本の統治を経た歴史が重なる、太平洋の島である。",
    "basicInfo": {
      "population": {
        "display": "約15.4万人",
        "statYear": 2020,
        "note": "国勢調査に基づく人口（4月1日）"
      },
      "area": {
        "km2": 549.08,
        "note": "概数（調査により異なる）"
      },
      "officialLanguages": [
        "英語（グアム法典上の公用語）",
        "チャモロ語（グアム法典上の公用語）"
      ],
      "officialLanguagesNote": "公的な行為・取引の記録にチャモロ語を用いる義務はない。",
      "currencies": [
        {
          "name": "米ドル",
          "code": "USD"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "青地と赤い縁",
          "text": "青地を赤い枠で囲む旗。色ごとの法定の象徴は未確認。"
        },
        {
          "color": "中央の紋章",
          "text": "中央の紋章は伝統的な投石具に使う石をかたどる。ハガニア川の河口、ココヤシ、海岸、伝統的な帆船を描き、島の自然とチャモロ文化を伝える。"
        },
        {
          "color": "GUAM",
          "text": "紋章の中央には地域名「GUAM」が赤い英字で描かれている。"
        }
      ]
    },
    "trivia": [
      "ラッテ・ストーン：柱状の石に笠のような石を載せたラッテ・ストーンは、チャモロの伝統的な建築を伝える遺構。",
      "伝統の航海術：かつてチャモロの人々は、沿岸やミクロネシアの島々を行き来するため、用途の異なる複数の種類のカヌーを造っていた。"
    ],
    "foodCulture": "ケラグエン（Kelaguen）は肉や魚などを柑橘の果汁、ココナッツ、香辛料などで味付けするチャモロ料理。レッドライスはアナトーなどで赤く色付けした米料理で、ケラグエンなどとともに親しまれている。",
    "heritageStatus": "unconfirmed_zero",
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  curacao: {
    "catchphrase": "カリブの陽光に映える色彩の港",
    "introduction": "オランダ王国を構成する4か国の一つで、カリブ海に浮かぶ島国。自治を行う政府を持ち、港町ウィレムスタットの色彩豊かな街並みに多文化の歴史が刻まれている。",
    "basicInfo": {
      "population": {
        "display": "約15.8万人",
        "statYear": 2026,
        "note": "住民登録に基づく人口（1月1日）"
      },
      "area": {
        "km2": 444,
        "note": "統計局掲載面積"
      },
      "officialLanguages": [
        "パピアメント語（公用語）",
        "オランダ語（公用語）",
        "英語（公用語）"
      ],
      "currencies": [
        {
          "name": "カリブ・ギルダー",
          "code": "XCG"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "青",
          "text": "青は上部が空、下部が海を表すという説明がある。"
        },
        {
          "color": "黄",
          "text": "黄色い横線は島を照らす太陽を表すと説明される。"
        },
        {
          "color": "白い二つの星",
          "text": "大小の白い星はキュラソー島と小キュラソー島を表すという解釈がある。五つの角は住民のルーツとなる五大陸を象徴するとされる。"
        }
      ]
    },
    "trivia": [
      "浮橋：ウィレムスタットのクイーン・エマ橋は船を通すために開く浮橋。橋が開いている間は歩行者を渡す小型フェリーも運航される。",
      "青いリキュールの名前：島の名を冠したリキュールは、ララハという柑橘の乾燥した皮を使うことで知られる。"
    ],
    "foodCulture": "ストバ・ディ・カブリト（Stoba di kabritu）はヤギの肉をじっくり煮込む郷土料理。フンチ（Funchi）はトウモロコシ粉を練り固めた付け合わせで、魚料理や豆料理などに添える。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ウィレムスタット歴史地区、中心市街と港",
        "description": "港を挟む歴史地区の建築が多文化の交流を伝える。",
        "stateParty": "オランダ王国",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  nc: {
    "catchphrase": "サンゴの海とカナク文化が息づく島々",
    "introduction": "フランスの特別な地位を持つ地域で、南太平洋に浮かぶ島々からなる。独自の議会・政府を持ち、カナクの伝統文化と多様なサンゴ礁の自然が共存している。",
    "basicInfo": {
      "population": {
        "display": "約26.5万人",
        "statYear": 2025,
        "note": "国勢調査に基づく人口（ISEE/INSEE公表値）"
      },
      "area": {
        "km2": 18575,
        "note": "概数の陸地面積（原典未確認）"
      },
      "officialLanguages": [
        "フランス語（公的な言語）"
      ],
      "officialLanguagesNote": "カナク諸語も文化・教育などで使われる。",
      "currencies": [
        {
          "name": "CFPフラン",
          "code": "XPF"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "青・赤・緑",
          "text": "青・赤・緑の三色の横線が並ぶ。これはカナク独立運動と結びつく旗であり、色の意味は資料によって説明が異なるため断定しない。"
        },
        {
          "color": "黄色い円",
          "text": "中央より左側に黄色い円を配する。太陽とする解釈があるが、公式の象徴説明は未確認。"
        },
        {
          "color": "黒い屋根飾り",
          "text": "カナクの伝統家屋の屋根頂部を飾る彫刻を表した意匠。"
        },
        {
          "color": "フランス国旗との関係",
          "text": "ここに表示している旗はカナク人民旗（FLNKS旗）であり、ニューカレドニアの公式な旗はフランス国旗（三色旗）である。カナク人民旗は2010年以降、フランス国旗とともに掲げられることが認められているが、それ自体が地域の公式な旗ではない。"
        }
      ]
    },
    "trivia": [
      "固有の植物：島には独自に進化した植物が多く見られる。",
      "伝統家屋：ヌメアのチバウ文化センターには、カナクの伝統家屋を着想源とする建築がある。"
    ],
    "foodCulture": "ブーニャ（Bougna）はヤムイモやタロイモ、肉や魚などをココナッツミルクとともに葉で包み加熱する料理。鹿肉を煮込みや焼き物などに使う食文化もある。",
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "ニューカレドニアのラグーン：サンゴ礁の多様性と関連生態系",
        "description": "六つの海域からなる、サンゴ礁と関連生態系の遺産。",
        "stateParty": "フランス",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  fk: {
    "catchphrase": "風の草原と海鳥の島々",
    "introduction": "南大西洋に浮かぶ島々で、英国が海外領土として統治し自治政府を持つ。アルゼンチンも主権を主張しており、両国間の主権問題は未解決である。羊と海鳥が広い草原に息づく。",
    "basicInfo": {
      "population": {
        "display": "約0.4万人",
        "statYear": 2021,
        "note": "国勢調査の通常居住人口。軍関係者等の取扱いの異なる値と区別する。"
      },
      "area": {
        "km2": 12173,
        "note": "概数（原典の単位を再確認中）"
      },
      "officialLanguages": [
        "英語（行政・日常で主に使われる言語）"
      ],
      "currencies": [
        {
          "name": "フォークランド諸島ポンド",
          "code": "FKP"
        }
      ]
    },
    "flagMeaning": {
      "items": [
        {
          "color": "青地・左上の英国旗",
          "text": "英国のブルー・エンサインを基にした旗。"
        },
        {
          "color": "盾の羊",
          "text": "紋章上部には草地の羊が描かれ、牧畜を連想させる。"
        },
        {
          "color": "帆船と波",
          "text": "盾の下部には帆船と波を描く。地域政府は、1592年に英国の航海者ジョン・デービスが乗った船デザイア号に由来すると説明する。"
        },
        {
          "color": "標語",
          "text": "紋章の下には「Desire the Right」（正しいことを求めよ、の意）の標語があり、船名Desireにもかけられている。"
        }
      ]
    },
    "trivia": [
      "ペンギンの繁殖地：島々ではキングペンギン、ジェンツーペンギン、マゼランペンギンなどが繁殖する。",
      "スモコ（Smoko）：お茶やコーヒーと手作りの菓子を囲んで休憩し、会話を楽しむ習慣がある。"
    ],
    "foodCulture": "地元で育てた羊の肉をローストや煮込みなどに使うラム肉料理が親しまれている。マスやボラ、周辺海域のメロなどを使う魚介料理もある。",
    "heritageStatus": "unconfirmed_zero",
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  tf: {
    "catchphrase": "南の海に点在する科学と自然の島々",
    "introduction": "インド洋南部などに離れて分布する島々と、フランスが領有権を主張する南極のアデリーランドからなる。亜南極の島には海鳥や海生哺乳類が多く、科学調査と自然保護が重要な役割を担う。",
    "basicInfo": {
      "population": {
        "display": "定住者なし",
        "note": "恒久的な定住人口なし。研究者・職員の一時滞在は別。"
      },
      "officialLanguages": ["フランス語"],
      "officialLanguagesNote": "フランス本土の公用語であり、行政で使用される。恒久的な住民がいないため地域独自の公用語制度はない。",
      "currencies": [
        { "name": "ユーロ", "code": "EUR" }
      ],
      "currenciesNote": "フランスの行政・会計上の通貨。一般居住地での流通とは区別する。"
    },
    "flagMeaning": {
      "items": [
        { "color": "青地とフランス三色旗", "text": "青地の左上にフランスの三色旗を配した領域旗。" },
        { "color": "白い組み文字", "text": "TAAFはフランス語の領域名の頭文字を組み合わせたもの。" },
        { "color": "白い星", "text": "白い組み文字の周囲に5つの白い星が描かれる。星の個別の象徴は公式資料で確認できていない。" }
      ]
    },
    "trivia": [
      "定住者のいない研究基地：亜南極の各基地では研究者・技術者が交代で数か月から1年ほど滞在する。",
      "海と陸を守る巨大な保護区：クロゼ、ケルゲレン、サンポール・アムステルダムの3地区を含む自然保護区は、陸地約7,700 km²と広大な周辺海域を守っている。アデリーランドや散在諸島を含む領域全体の面積とは異なる。"
    ],
    "heritageStatus": "listed",
    "heritageSites": [
      {
        "name": "フランス領南方地域の陸と海",
        "description": "クロゼ、ケルゲレン、サンポール・アムステルダムなどの島々と周辺海域からなる自然遺産。海鳥や海生哺乳類の繁殖地を含む。アデリーランドや散在諸島はこの資産に含まれない。",
        "stateParty": "フランス",
        "illustrationId": null
      }
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  gs: {
    "catchphrase": "南大西洋の野生生物の楽園",
    "introduction": "寒冷な南大西洋に浮かぶサウスジョージア島と火山島群。氷河や山岳地形が広がり、ペンギン、アザラシ、海鳥などが生息する。",
    "basicInfo": {
      "population": {
        "display": "定住者なし",
        "note": "恒久的な定住人口なし。研究者・行政職員は別。"
      },
      "area": {
        "km2": 3800,
        "note": "地域政府の陸上保護区の説明による領域全体の陸地面積の概数（2022年指定）。海洋保護区面積は含まない。"
      },
      "officialLanguages": ["英語"],
      "officialLanguagesNote": "英国の行政で使用される言語。恒久的な住民がいないため地域独自の公用語制度はない。",
      "currencies": [
        { "name": "英ポンド（スターリング・ポンド）", "code": "GBP" }
      ],
      "currenciesNote": "2024年通貨条例第3条・第5条により法定通貨として規定。恒久的な居住者の有無とは別。"
    },
    "flagMeaning": {
      "items": [
        { "color": "英国旗と青地", "text": "英国のブルー・エンサイン形式に紋章を配する。" },
        { "color": "動物の紋章", "text": "オットセイ、ペンギン、トナカイ、盾のライオンなどが描かれる。" },
        { "color": "標語", "text": "「LEO TERRAM PROPRIAM PROTEGAT」は「ライオンが自らの地を守るように」という趣旨。" }
      ]
    },
    "trivia": [
      "島全体を守る自然保護区：2022年に領域の陸地全体が保護区に指定された。外来のネズミやトナカイの除去などの取り組みにより在来生物の回復が進んでいる。",
      "火山の島々：サウスサンドウィッチ諸島は11の小さな火山島からなる。"
    ],
    "heritageStatus": "unconfirmed_zero",
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  nu: {
    "catchphrase": "サンゴの岩と星空が広がる南太平洋の島",
    "introduction": "ポリネシアに位置する隆起サンゴ礁の島。石灰岩の海岸には洞窟や天然の潮だまりがあり、小規模な集落が広がる。",
    "basicInfo": {
      "population": {
        "display": "約1,564人",
        "statYear": 2022,
        "note": "国勢調査の常住人口。2025年人口動態資料で再掲された2022年値。"
      },
      "area": {
        "km2": 259,
        "note": "外務省掲載の面積"
      },
      "officialLanguages": ["ニウエ語（法律上の公用語）", "英語（議会等で使用）"],
      "officialLanguagesNote": "2012年ニウエ語法第5条によりニウエ語が公用語。同法第6条では議会報告は原則として両言語を用いる。",
      "currencies": [
        { "name": "ニュージーランド・ドル", "code": "NZD" }
      ]
    },
    "flagMeaning": {
      "items": [
        { "color": "金黄色", "text": "明るい日差しとニュージーランドの人々への温かな気持ち。" },
        { "color": "英国旗", "text": "1900年に英国の保護領となった歴史を表す。" },
        { "color": "4つの小さな星", "text": "南十字星とニュージーランドとの関係を表す。" },
        { "color": "青い円と大きな星", "text": "海に囲まれたニウエの自治国としての地位を表す。" }
      ]
    },
    "trivia": [
      "星空を守る島：2020年にDarkSkyの認定を受けた。ポリネシアの航海では星空の知識が大切で、現在は夜空の保全にも取り組む。",
      "海外のニウエ人：ニュージーランドにもニウエ系の人々が多く住んでいる。"
    ],
    "foodCulture": "タキヒ（Takihi）はタロイモ、パパイヤ、ココナツクリームを使う伝統的な料理で、甘みのある組み合わせが特徴である。ウガ（Uga）はヤシガニを使う伝統食で、採取・利用は現地の保護規則に従う必要がある。",
    "heritageStatus": "none_confirmed",
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  ck: {
    "catchphrase": "15の島がつなぐポリネシアの海",
    "introduction": "南太平洋に広く散在する島々からなる。南部には山がちな島があり、北部には環礁が多い。海と島の暮らしに根ざしたポリネシア文化が息づく。",
    "basicInfo": {
      "population": {
        "display": "約17,300人",
        "statYear": 2025,
        "note": "2025年6月四半期の常住人口推計。総人口25,900人には非居住者を含む。"
      },
      "area": {
        "km2": 237,
        "note": "外務省掲載の概数"
      },
      "officialLanguages": ["クック諸島マオリ語", "英語"],
      "officialLanguagesNote": "2003年言語法第4条・第5条による。",
      "currencies": [
        { "name": "ニュージーランド・ドル", "code": "NZD" }
      ],
      "currenciesNote": "独自の硬貨もあるが、独自のISO 4217コードは付けない。"
    },
    "flagMeaning": {
      "items": [
        { "color": "濃青", "text": "広大な太平洋と、島の人々の平和を愛する気質を表す。" },
        { "color": "英国旗", "text": "英国との歴史的な関係と、英国連邦とのつながりを表すと憲法附則に記されている。" },
        { "color": "15個の白い星", "text": "円形に並ぶ15個の白い星は、クック諸島を構成する15の島を表す。" }
      ]
    },
    "trivia": [
      "黒真珠：黒真珠は主要輸出品の一つである。",
      "地中炉：ウムと呼ばれる地中炉で、熱した石を使って食材を蒸し焼きにする伝統的な調理法が受け継がれている。"
    ],
    "foodCulture": "イカ・マタ（Ika Mata）は生魚をライムなどの柑橘果汁とココナツで和える料理である。ルカウ（Rukau）は若いタロイモの葉をココナツクリームと合わせる伝統的な付け合わせである。",
    "heritageStatus": "none_confirmed",
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  eh: {
    "catchphrase": "砂漠と大西洋の間、未来を問う地域",
    "introduction": "アフリカ北西部の大西洋岸に広がる乾燥地域。砂漠や沿岸の町があり、サハラウィの人々の文化が伝わる。",
    "basicInfo": {
      "population": {
        "display": "約60.1万人",
        "statYear": 2025,
        "note": "国連統計の2025年中位推計。地域外の難民キャンプ人口は合算しない。"
      },
      "area": {
        "km2": 266000,
        "note": "国連統計2023年値。旧サギア・エル・ハムラと旧リオ・デ・オロの合計。主権帰属を示さない。"
      },
      "currencies": [
        { "name": "モロッコ・ディルハム", "code": "MAD" }
      ],
      "currenciesNote": "国連統計に掲載された通貨。主にモロッコ統治地域での使用を指し、全域一律の法定通貨という意味ではない。"
    },
    "flagMeaning": {
      "items": [
        { "color": "黒・白・緑・赤", "text": "汎アラブ色の組み合わせ。モロッコが統治する地域全体の唯一の公的な旗とは扱わない。" },
        { "color": "赤い三角形", "text": "旗竿側に赤い三角形がある。" },
        { "color": "赤い三日月と星", "text": "白い帯に描かれるイスラム文化に関連する象徴。" }
      ]
    },
    "trivia": [
      "難民キャンプ：西サハラ出身の人々がアルジェリアのティンドゥフ周辺の難民キャンプなどで生活している。地域内の人口統計とは区別する。",
      "非自治地域という分類：国連の非自治地域一覧に残る地域の一つである。"
    ],
    "foodCulture": "茶を囲む時間はサハラウィの人々の交流や文化の継承と結びつく。",
    "heritageStatus": "unconfirmed_zero",
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  antarctica: {
    "catchphrase": "氷に包まれた平和と科学の大陸",
    "introduction": "地球の最南部に広がる大陸。巨大な氷床が陸地を覆い、極端な寒さと乾燥が特徴。周辺の海にはペンギンやアザラシなどが暮らし、各国の基地で観測が行われる。",
    "basicInfo": {
      "population": {
        "display": "定住者なし",
        "note": "恒久的な住民なし。研究基地の一時滞在者は季節で変動。"
      },
      "area": {
        "km2": 13942065,
        "note": "英国南極調査所2026年2月資料の検索取得値。棚氷・島を含み、季節的な海氷は含めない。"
      }
    },
    "trivia": [
      "巨大な氷の貯蔵庫：南極氷床には地球の淡水の大きな割合が蓄えられている。",
      "海氷の季節変化：冬は周囲の海が凍り、夏に海氷が減る。大陸の陸地面積が増減するわけではない。"
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  cyn: {
    "catchphrase": "地中海の島に残る分断の歴史",
    "introduction": "キプロス島北部に位置する地域。海岸や山地、歴史的な町並みが広がり、トルコ系キプロス人の文化が受け継がれている。",
    "basicInfo": {
      "currencies": [
        { "name": "トルコ・リラ", "code": "TRY" }
      ],
      "currenciesNote": "北部で使われる通貨。現地統治主体の中央銀行法では支払いに用いる通貨と定められている。"
    },
    "trivia": [
      "島を横断する緩衝地帯：グリーンラインとも呼ばれる国連の緩衝地帯は、島を約180 kmにわたって横断する。1974年以降、国連平和維持活動が管理している。",
      "島の共通文化を守る制度：2021年にEUがヘリム（ハルーミ）を原産地名称保護（PDO）の対象に登録した。島の両コミュニティーの生産者が条件を満たせば認証を申請できる。"
    ],
    "foodCulture": "ヘリム（Hellim）は焼いても形が崩れにくい塩味のチーズで、島のギリシャ系・トルコ系双方に親しまれている。ピラヴナ（Pilavuna）はヘリムなどのチーズを生地で包んで焼く料理で、地域によって塩味や甘みが異なり、島の両コミュニティーに伝わる食文化である。",
    "heritageStatus": "unconfirmed_zero",
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  sol: {
    "catchphrase": "アフリカの角に息づく独自の歩み",
    "introduction": "アデン湾に面するアフリカの角の北部に位置し、乾燥した平原や高地が広がる。ソマリ系の言語や文化が生活に根づく。",
    "basicInfo": {
      "officialLanguages": ["ソマリ語（公用語）", "アラビア語（第二言語）"],
      "officialLanguagesNote": "現地統治主体の憲法による規定。英語も行政で用いられる。"
    },
    "trivia": [
      "ラース・ゲールの岩絵：ハルゲイサとベルベラの間にある岩陰には、牛などを描いた古い岩絵が残る。牧畜文化や地域の歴史を知る手がかりになる。",
      "言葉と食文化の広がり：ソマリ系の食文化はアフリカの角だけでなく海外のソマリ系住民にも受け継がれている。",
      "独自通貨ソマリランド・シリング：現地の中央銀行が発行する通貨です。ISO 4217コードは確認できていません。"
    ],
    "foodCulture": "ラホーホ（Laxoox）は発酵生地を薄く焼く、やや酸味のある柔らかなパンで、朝食などで親しまれている。",
    "heritageStatus": "none_confirmed",
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
  kas: {
    "catchphrase": "カラコルムの山々を流れる巨大な氷河",
    "introduction": "カラコルム山脈に位置する高山の氷河。積雪が圧縮されて氷になり、重力によってゆっくりと流れる。厳しい寒さと高地の環境が特徴。",
    "trivia": [
      "全長約75 kmの氷河：NASAの2024年の解説では長さは約75 km。地球の中緯度では2番目に長い氷河とされる。氷河の面積や長さは観測時点と定義によって変わる。",
      "氷河が運ぶ岩石：氷河が運ぶ岩石や土砂が筋状に並ぶ地形をモレーンという。2023年に国際宇宙ステーションから撮影された写真にも、その筋が見える。"
    ],
    "illustrationId": null,
    "illustrations": {
      "food": null
    }
  },
};

// Node(オフライン検証ツール等)からの読み込み用。ブラウザでは
// moduleが未定義のため、この行は何もしない
if (typeof module !== "undefined" && module.exports) {
  module.exports = ENCYCLOPEDIA_PROFILES;
}
