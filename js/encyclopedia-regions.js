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
  tf: {
    uiType: "research",
    statusChip: "フランスの海外領域",
    flagHeading: "領域旗の意味",
    flagAlt: "フランス領南方・南極地域の領域旗",
    administrativeCenter: { label: "行政本部（地域外）", name: "レユニオン島サンピエール" },
    politicalStatus: "フランスが管理する海外領域。アデリーランドには南極条約第4条の枠組みが適用される。散在諸島の一部では、マダガスカルやモーリシャスとの主権問題が残る。南極条約は領有権の主張を承認するものではない。",
    history: "1955年に領域として設置され、現在はクロゼ、ケルゲレン、サンポール・アムステルダム、散在諸島、アデリーランドの5地区を管理する。散在諸島は2007年に加わった。行政本部は2000年からレユニオン島のサンピエールに置かれている。",
    historyTimeline: [
      { year: "1955", text: "領域として設置" },
      { year: "2000", text: "行政本部をレユニオン島サンピエールに設置" },
      { year: "2007", text: "散在諸島が管理下に加わる" },
    ],
    extraSection: {
      heading: "自然環境・科学研究",
      text: "クロゼ、ケルゲレン、サンポール・アムステルダム、散在諸島、アデリーランドの5地区からなり、亜南極の島には海鳥や海生哺乳類が多く生息する。科学調査と自然環境の保護を目的として、研究者や技術者が交代で基地に滞在する。",
    },
  },
  gs: {
    uiType: "research",
    statusChip: "英国の海外領土（主権はアルゼンチンも主張）",
    flagHeading: "海外領土旗の意味",
    flagAlt: "サウスジョージア・サウスサンドウィッチ諸島の海外領土旗",
    administrativeCenter: { label: "現地行政拠点", name: "キング・エドワード・ポイント" },
    politicalStatus: "英国が海外領土として統治し、主権を有するとしている。一方、アルゼンチンも主権を主張している。現在の統治と双方の主張は区別する。",
    history: "英国の統治を経て1985年にフォークランド諸島属領から分離し、別個の海外領土となった。かつて捕鯨が行われ、現在は自然保護や調査が重視される。",
    historyTimeline: [
      { year: "1985", text: "フォークランド諸島属領から分離し、別個の海外領土となる" },
    ],
    sovereigntyClaims: [
      { party: "英国", text: "海外領土として統治し、主権を有すると主張" },
      { party: "アルゼンチン", text: "主権を主張" },
    ],
    extraSection: {
      heading: "自然環境・科学研究",
      text: "2022年に陸地全域が自然保護区に指定され、外来種の除去などの取り組みにより在来の野生生物の回復が進んでいる。ペンギンやアザラシ、海鳥などが生息し、サウスサンドウィッチ諸島は11の火山島からなる。",
    },
  },
  nu: {
    uiType: "governance",
    statusChip: "ニュージーランドとの自由連合による自治国",
    flagHeading: "国旗の意味",
    flagAlt: "ニウエの国旗",
    administrativeCenter: { label: "首都", name: "アロフィ" },
    politicalStatus: "ニュージーランドとの自由連合による自治国。独自の政府を持ち、外交関係を築いている。日本は2015年5月15日に国家承認し、同年8月に外交関係を開設した。国連には加盟していない。アプリのその他の地域という区分は国家承認を否定するものではない。",
    history: "英国の保護領、ニュージーランドの属領を経て、1974年に憲法に基づく自治と自由連合へ移行した。",
    historyTimeline: [
      { year: "1900", text: "英国の保護領となる" },
      { year: "1974", text: "憲法に基づく自治と自由連合へ移行" },
      { year: "2015", text: "5月15日に日本が国家承認、8月に外交関係を開設" },
    ],
  },
  ck: {
    uiType: "governance",
    statusChip: "ニュージーランドとの自由連合による自治国",
    flagHeading: "国旗の意味",
    flagAlt: "クック諸島の国旗",
    administrativeCenter: { label: "首都", name: "アバルア" },
    politicalStatus: "ニュージーランドとの自由連合による自治国。国際法上の主体として独自の外交関係を結ぶ。日本は2011年3月25日に国家承認。",
    history: "1901年にニュージーランドの属領となり、1965年に憲法に基づく自治と自由連合へ移行した。",
    historyTimeline: [
      { year: "1901", text: "ニュージーランドの属領となる" },
      { year: "1965", text: "憲法に基づく自治と自由連合へ移行" },
      { year: "2011", text: "3月25日に日本が国家承認" },
    ],
  },
  eh: {
    uiType: "disputed",
    statusChip: "国連の非自治地域（モロッコが大部分を統治）",
    flagHeading: "SADR（サハラ・アラブ民主共和国）の旗の意味",
    flagAlt: "ポリサリオ戦線が宣言したサハラ・アラブ民主共和国（SADR）が使用する旗",
    administrativeCenter: { label: "主な都市", name: "ラユーン（モロッコ統治下）" },
    politicalStatus: "国連の非自治地域。モロッコが大部分を統治し主権を主張する一方、ポリサリオ戦線は独立を求め、サハラ・アラブ民主共和国を宣言している。最終的な政治的地位は未解決。",
    history: "スペインの統治を経て1975〜1976年に撤退が進み、1976年にサハラ・アラブ民主共和国の樹立が宣言された。1991年に国連住民投票ミッション（MINURSO）が設置されたが、住民投票は実現しなかった。2026年10月31日に任期が満了し、11月1日には撤収に向けた動きが始まった。最終的な政治的地位は未解決である。",
    historyTimeline: [
      { year: "1976", text: "スペインの撤退が進み、サハラ・アラブ民主共和国の樹立が宣言される" },
      { year: "1991", text: "国連住民投票ミッション（MINURSO）が設置" },
      { year: "2026", text: "10月31日に任期が満了、11月1日には撤収に向けた動きが始まる" },
    ],
    sovereigntyClaims: [
      { party: "モロッコ", text: "大部分を統治し、主権を主張" },
      { party: "ポリサリオ戦線", text: "独立を求め、サハラ・アラブ民主共和国の樹立を宣言" },
    ],
  },
  antarctica: {
    uiType: "geography",
    statusChip: "南極条約の枠組みで管理される大陸",
    politicalStatus: "独立国ではない。南極条約は平和的利用と科学調査の自由を重視し、第4条は既存の領有権主張の立場を保全しつつ、新たな主張や拡大を認めない。",
    history: "1957〜1958年の国際地球観測年を背景に1959年に南極条約が署名され、1961年に発効した。1991年には環境保護議定書が採択された。",
    historyTimeline: [
      { year: "1959", text: "南極条約に署名" },
      { year: "1961", text: "条約が発効" },
      { year: "1991", text: "環境保護議定書が採択" },
    ],
    extraSection: {
      heading: "自然環境・科学研究",
      text: "南極氷床には地球の淡水の大きな割合が蓄えられており、周辺の海にはペンギンやアザラシなどが生息する。各国の観測基地で科学調査が行われ、南極条約は平和的利用と科学的調査の自由を重視している。",
    },
  },
  cyn: {
    uiType: "disputed",
    statusChip: "独立を宣言した地域（トルコが国家承認）",
    administrativeCenter: { label: "北部の行政中心", name: "北ニコシア（レフコシャ）" },
    politicalStatus: "1983年に北部の統治主体が独立を宣言し、トルコが国家として承認している。国連安保理は決議541・550で、キプロス共和国以外のキプロス国家を承認しないよう各国に要請している。",
    history: "1974年の紛争以降、島の北部と南部は国連が管理する緩衝地帯で隔てられている。1983年に北部が独立を宣言したが、政治的解決は未達成。",
    historyTimeline: [
      { year: "1974", text: "紛争以降、島の北部と南部が国連管理の緩衝地帯で隔てられる" },
      { year: "1983", text: "北部が独立を宣言" },
    ],
    sovereigntyClaims: [
      { party: "北キプロス（トルコが国家承認）", text: "1983年に独立を宣言し、独自の統治を行う" },
      { party: "国連安全保障理事会", text: "独立宣言を法的に無効とし、キプロス共和国以外のキプロス国家を承認しないよう各国に要請（決議541・550）" },
    ],
  },
  sol: {
    uiType: "disputed",
    statusChip: "独立を宣言した地域（国際的な承認は限定的）",
    administrativeCenter: { label: "行政中心", name: "ハルゲイサ" },
    politicalStatus: "1991年に独立を宣言し、独自の政府などを運営している。2025年12月26日にイスラエルが独立国家として承認したが、ソマリア政府は反対し、アフリカ連合もソマリアの統一と領土保全を支持している。国際的な地位をめぐる立場は分かれる。",
    history: "かつて英国の保護領だった地域が1960年に旧イタリア統治地域と統合し、ソマリアとなった。1991年にソマリランド側が独立を宣言した。",
    historyTimeline: [
      { year: "1960", text: "旧英国保護領が旧イタリア統治地域と統合しソマリアとなる" },
      { year: "1991", text: "ソマリランド側が独立を宣言" },
      { year: "2025", text: "12月26日にイスラエルが独立国家として承認" },
    ],
    sovereigntyClaims: [
      { party: "ソマリランド（イスラエルが国家承認）", text: "1991年に独立を宣言し、独自の政府を運営" },
      { party: "ソマリア政府・アフリカ連合", text: "ソマリア政府は独立に反対。アフリカ連合もソマリアの統一と領土保全を支持" },
    ],
  },
  kas: {
    uiType: "geography",
    statusChip: "インド・パキスタン間の係争地（氷河本体はインド側が実効支配）",
    politicalStatus: "独立国や自治領ではない。カシミールをめぐるインド・パキスタン間の係争に関連し、氷河本体はインド側が実効支配している。実効支配と法的な領有権の確定は異なる。",
    history: "1947年の英領インド分離独立以降のカシミール問題と関連し、1980年代以降この高山地域をめぐる対立が続いてきた。",
    historyTimeline: [
      { year: "1947", text: "英領インドの分離独立に伴いカシミール問題が生じる" },
      { year: "1980年代", text: "以降、この高山地域をめぐる対立が続く" },
    ],
    extraSection: {
      heading: "自然環境・科学研究",
      text: "氷河は標高の高い厳しい自然環境にあり、積雪が圧縮されて氷となり重力でゆっくりと流れる。氷河が運ぶ岩石や土砂はモレーンと呼ばれる筋状の地形をつくる。",
    },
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
  // 特別編第2弾: tf/gsは「複合ラベル/紋章は文章のみ」の方針により採用0。
  // nu/ck/ehは単色+単一図形の単純なラベルのみ採用し、複合(「と」を含む・
  // 複数色の列挙・英国旗/紋章等の図柄名そのもの)は文章のみとする
  tf: { "白い組み文字": "#FFFFFF", "白い星": "#FFFFFF" },
  gs: {},
  nu: { "金黄色": "#FEDD00" },
  ck: { "濃青": "#000066" },
  eh: { "赤い三角形": "#C4111B" },
  // 非旗4件(isFlagImage:false)は採用0。通常編辞書へのフォールバックも
  // 行わない(js/encyclopedia.jsのrenderFlagMeaning参照)
  antarctica: {},
  cyn: {},
  sol: {},
  kas: {},
};

function getRegionFlagSwatch(regionId, label) {
  const table = REGION_FLAG_SWATCHES[regionId];
  return (table && table[label]) || null;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { ENCYCLOPEDIA_REGION_DETAILS, REGION_FLAG_SWATCHES };
}
