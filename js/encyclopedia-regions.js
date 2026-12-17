// ==========================================================
// 世界図鑑 特別編第1弾: その他の地域(mapOnly)専用の拡張データ。
//
// js/encyclopedia-profiles.js(ENCYCLOPEDIA_PROFILES、国・地域共通の
// 掲載項目)に9件(gl/hk/mo/fo/hawaii/guam/curacao/nc/fk)を追加した上で、
// 国には無い地域専用の項目(行政中心・地位・歴史年表・主権主張等)を
// このファイルのENCYCLOPEDIA_REGION_DETAILSに分離して持つ。
//
// 4タイプ(governance/research/disputed/geography)のうち、今回は
// governance(gl/hk/mo/fo/hawaii/guam/curacao/nc)とdisputed(fk)のみ
// 実データを登録する。research/geography(第2弾のtf/gs/antarctica/kas)は
// 本ファイルでは一切登録しない(js/encyclopedia.js側の描画処理は
// フィールド未設定を安全に非表示へフォールバックするため、第2弾で
// 追加する際もこのファイルへのエントリ追加だけで対応できる)。
//
// 本番の画面描画(index.html)からそのまま読み込まれるため、出典URL等の
// 管理情報は一切含めない(出典管理はjs/encyclopedia-profiles-meta.jsと
// 同様、本番読み込み対象外の専用ファイルで別管理する)。
// ==========================================================
const ENCYCLOPEDIA_REGION_DETAILS = {
  gl: {
    uiType: "governance",
    statusChip: "デンマーク王国の自治地域",
    flagHeading: "地域旗の意味",
    flagAlt: "グリーンランドの地域旗",
    administrativeCenter: { label: "行政中心地", name: "ヌーク" },
    politicalStatus: "デンマーク王国の自治地域。独自の議会と政府があり、移管された分野を自治政府が担う。外交・防衛などには王国としての枠組みがある。",
    history: "1979年に自治制度が始まり、2009年の自治法で権限が拡大した。同法は住民が独立を選択した場合の手続も定める。",
    historyTimeline: [
      { year: "1979", text: "自治制度が始まる" },
      { year: "2009", text: "自治法により権限が拡大。住民が独立を選択した場合の手続も規定" },
    ],
  },
  hk: {
    uiType: "governance",
    statusChip: "中華人民共和国の特別行政区",
    flagHeading: "区旗の意味",
    flagAlt: "香港の区旗",
    administrativeCenter: { label: "行政中心", name: "香港（行政機関は中環・添馬など）" },
    politicalStatus: "中華人民共和国の特別行政区。基本法に基づき、外交・防衛などを除く分野で高度な自治を行う制度が設けられている。",
    history: "英国の統治を経て、1997年7月1日に中国へ返還された。基本法により特別行政区が発足した。",
    historyTimeline: [
      { year: "1997", text: "7月1日に中国へ返還。基本法により特別行政区が発足" },
    ],
  },
  mo: {
    uiType: "governance",
    statusChip: "中華人民共和国の特別行政区",
    flagHeading: "区旗の意味",
    flagAlt: "マカオの区旗",
    administrativeCenter: { label: "行政中心", name: "マカオ（半島部に行政機関）" },
    politicalStatus: "中華人民共和国の特別行政区。基本法により高度な自治を行う制度が設けられ、行政・立法・司法を担う。外交と防衛は中央政府が担当し、中国本土とは異なる通貨も用いる。",
    history: "16世紀からポルトガル人の活動拠点となり、長くポルトガルの統治下にあった。1999年12月20日に中国へ返還され、特別行政区となった。",
    historyTimeline: [
      { year: "1999", text: "12月20日に中国へ返還。特別行政区となる" },
    ],
  },
  fo: {
    uiType: "governance",
    statusChip: "デンマーク王国の自治地域",
    flagHeading: "地域旗の意味",
    flagAlt: "フェロー諸島の地域旗",
    administrativeCenter: { label: "行政中心地", name: "トースハウン" },
    politicalStatus: "デンマーク王国の自治地域。独自の議会・政府を持ち、移管された分野を担う。EUには加盟していない。",
    history: "北欧系の人々が定住した歴史を持ち、1948年の自治法で自治制度が確立した。",
    historyTimeline: [
      { year: "1948", text: "自治法により自治制度が確立" },
    ],
  },
  hawaii: {
    uiType: "governance",
    statusChip: "アメリカ合衆国の州",
    flagHeading: "州旗の意味",
    flagAlt: "ハワイの州旗",
    administrativeCenter: { label: "州都", name: "ホノルル" },
    politicalStatus: "アメリカ合衆国の州。連邦の一部として州政府・州議会を持つ。",
    history: "ハワイ王国が成立した後、1893年の王政転覆、1898年の米国による併合を経て、1959年に50番目の州となった。",
    historyTimeline: [
      { year: "1893", text: "ハワイ王国の王政が転覆" },
      { year: "1898", text: "米国がハワイを併合" },
      { year: "1959", text: "50番目の州となる" },
    ],
  },
  guam: {
    uiType: "governance",
    statusChip: "アメリカ合衆国の未編入領域（準州）",
    flagHeading: "地域旗の意味",
    flagAlt: "グアムの地域旗",
    administrativeCenter: { label: "行政中心地", name: "ハガニア" },
    politicalStatus: "米国の未編入領域で、自治政府を持つ準州。国連の非自治地域リストにも掲載されている。",
    history: "スペインの統治を経て1898年に米国の統治下となった。第二次世界大戦中は日本が占領し、1950年の基本法（Organic Act）で自治制度の枠組みが整った。",
    historyTimeline: [
      { year: "1898", text: "米国の統治下となる" },
      { year: "1950", text: "基本法（Organic Act）により自治制度の枠組みが整う" },
    ],
  },
  curacao: {
    uiType: "governance",
    statusChip: "オランダ王国を構成する国",
    flagHeading: "国旗の意味",
    flagAlt: "キュラソーの国旗",
    administrativeCenter: { label: "首都（構成国）", name: "ウィレムスタット" },
    politicalStatus: "オランダ王国を構成する4か国の一つ。自治を行う政府を持つが、独立した主権国家として王国から分離しているわけではない。",
    history: "オランダの植民地支配と奴隷制の歴史を経て、オランダ領アンティルの一部となった。2010年10月10日の同組織の解体により現在の構成国となった。",
    historyTimeline: [
      { year: "2010", text: "10月10日、オランダ領アンティルの解体により現在の構成国となる" },
    ],
  },
  nc: {
    uiType: "governance",
    statusChip: "フランスの特別な地位を持つ地域",
    flagHeading: "地域旗の意味（カナク人民旗）",
    flagAlt: "ニューカレドニアで用いられるカナク人民旗（FLNKS旗）",
    administrativeCenter: { label: "行政中心地", name: "ヌメア" },
    politicalStatus: "フランスの特別な地位を持つ地域。独自の議会・政府があり、1998年のヌメア協定と1999年の組織法に基づく制度を持つ。国連の非自治地域リストに掲載され、将来の制度について政治的な協議が続く。",
    history: "1853年にフランスが領有を宣言。1998年のヌメア協定以降、権限移管や将来の地位をめぐる議論が続く。2025年のブージヴァル合意と2026年1月のエリゼ＝ウディノ補完合意を受けた憲法改正案は、2月24日に上院で可決されたが4月2日に国民議会で否決された。制度の成立・施行とは区別する。2026年12月16日の上院公開ページでは、引き続き審議中とされている。",
    historyTimeline: [
      { year: "1853", text: "フランスが領有を宣言" },
      { year: "1998", text: "ヌメア協定を締結" },
      { year: "1999", text: "組織法を制定" },
      { year: "2025", text: "ブージヴァル合意" },
      { year: "2026", text: "1月の補完合意を受けた憲法改正案が2月24日に上院で可決、4月2日に国民議会で否決（成立・施行はしていない）" },
    ],
  },
  fk: {
    uiType: "disputed",
    statusChip: "英国の海外領土（主権は係争中）",
    flagHeading: "地域旗の意味",
    flagAlt: "フォークランド諸島の地域旗",
    administrativeCenter: { label: "行政中心地", name: "スタンリー" },
    politicalStatus: "英国が海外領土として統治し、自治政府を持つ。英国政府は主権と住民の自決権を主張する。一方、アルゼンチンはマルビナス諸島と呼び、自国の領土として主権を主張する。国連は非自治地域に掲載し、両国間の主権問題は未解決である。",
    history: "英国とアルゼンチンなどの歴史的な主張があり、1833年以降は英国の統治が続く（1982年の紛争期を除く）。1982年に武力紛争が起きた後も、主権問題は解決していない。",
    historyTimeline: [
      { year: "1833", text: "以降、英国の統治が続く（1982年の紛争期を除く）" },
      { year: "1982", text: "武力紛争が発生。主権問題は未解決のまま" },
    ],
    sovereigntyClaims: [
      { party: "英国", text: "主権と住民の自決権を主張" },
      { party: "アルゼンチン", text: "マルビナス諸島と呼び、自国の領土として主権を主張" },
    ],
  },
};

// ---------- 地域専用の国旗色見本(検証済みSVG単色hex) ----------
// 既存のFLAG_COLOR_SWATCHES(国向け、55.5閾値の辞書引き)は一切変更しない。
// 地域9件だけ、実際のassets/flags/配下のSVGをfill/stroke/stop-color属性
// レベルで直接確認した上で、単色・単純な図柄の項目に限って採用する
// (複雑な紋章(グアムの紋章内部、フォークランドの紋章細部等)には
// 一律適用しない)。キーは各地域のflagMeaning項目のlabelと完全一致する
// 文字列のみ(部分一致・色名の推測は行わない)。実装報告書に、採用した
// 項目と見送った項目の両方を一覧化して報告する
const REGION_FLAG_SWATCHES = {
  gl: {},
  hk: { "赤": "#EC1B2E", "白いバウヒニア": "#FFFFFF", "五つの赤い星": "#EC1B2E" },
  mo: { "緑": "#00785E", "白いハス": "#FFFFFF", "黄色い五つの星": "#FBD116" },
  fo: { "白": "#FFFFFF" },
  hawaii: {},
  guam: { "GUAM": "#BD0728" },
  curacao: { "青": "#002B7F", "黄": "#F9E814", "白い二つの星": "#FFFFFF" },
  nc: { "黄色い円": "#FAE600", "黒い屋根飾り": "#000001" },
  fk: {},
};

function getRegionFlagSwatch(regionId, label) {
  const table = REGION_FLAG_SWATCHES[regionId];
  return (table && table[label]) || null;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { ENCYCLOPEDIA_REGION_DETAILS, REGION_FLAG_SWATCHES };
}
