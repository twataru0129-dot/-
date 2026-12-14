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
};

// Node(オフライン検証ツール等)からの読み込み用。ブラウザでは
// moduleが未定義のため、この行は何もしない
if (typeof module !== "undefined" && module.exports) {
  module.exports = ENCYCLOPEDIA_PROFILES;
}
