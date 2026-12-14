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
};

// Node(オフライン検証ツール等)からの読み込み用。ブラウザでは
// moduleが未定義のため、この行は何もしない
if (typeof module !== "undefined" && module.exports) {
  module.exports = ENCYCLOPEDIA_PROFILES;
}
