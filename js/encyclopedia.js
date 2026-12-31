// ==========================================================
// 世界図鑑モード(第1段階): 一覧・検索・地域フィルター・詳細画面
// 国旗クイズ・首都クイズ・世界地図モードとは完全に独立したモジュール。
// js/countries.js(COUNTRIES、198件)とjs/map-regions.js
// (MAP_ONLY_REGIONS、18件)のデータをそのまま参照するだけで、
// 別管理のコピーは持たない(読み仮名だけjs/encyclopedia-data.jsで
// 専用に管理する)。
// ==========================================================

const EncyclopediaModule = (() => {
  // "country" = COUNTRIES(198件) / "region" = MAP_ONLY_REGIONS(18件)
  let category = "country";
  let regionFilter = "all"; // 既存のcountry.region値をそのまま使う("all"は全地域)
  let searchQuery = "";
  // 販売・課金対応 第3段階: 「無料版のみ表示」フィルター。アプリ版・未購入時
  // のみ有効(Web版・購入済みでは、トグルのUI自体が隠れるだけでなく、
  // computeList内でも無条件に無視する=既存のcategory/regionFilter/
  // searchQueryの絞り込み結果に一切影響しない)
  let freeOnlyFilter = false;
  function shouldApplyFreeOnlyFilter() {
    return typeof EntitlementModule !== "undefined"
      && EntitlementModule.isNativeApp() && !EntitlementModule.hasFullVersion();
  }
  let currentListIds = []; // 現在の検索・フィルター結果(五十音順)。一覧画面の描画にのみ使う
  // 現在開いている詳細画面の「前へ/次へ」に使うid列。一覧から開いた場合は
  // currentListIdsと同じ内容になるが、地図から直接開いた場合(openDetailById)は
  // 一覧側のcategory/searchQuery/regionFilterを一切変更せずに独立して計算した
  // 列を入れる。一覧画面の状態(カテゴリー・検索語・地域フィルター・スクロール
  // 位置)を、地図からの表示によって書き換えないようにするための分離
  let detailListIds = [];
  let currentDetailId = null;
  let listScrollTop = 0; // 一覧へ戻った時にスクロール位置を復元するため
  let initialized = false;
  // 世界地図モードとの双方向連携(第2段階)用。詳細画面を開くたびに
  // 無条件で上書きする(前回の値と部分合成しない)ため、戻るボタンが
  // 古い遷移元を指し続けることはない
  let detailBackLabel = "← 図鑑一覧に戻る";
  let detailOnBack = null; // nullなら既定(図鑑一覧)に戻る
  // 世界図鑑トロフィー(No.156・157「復習」)用: 現在開いている詳細画面(前へ/
  // 次への移動を含む)が、復習画面(js/review.js)から開かれたセッションかどうか。
  // openDetail()・openDetailById()(通常の一覧・地図からの直接表示)では常に
  // falseにリセットし、openDetailWithList()にoptions.reviewSessionが
  // 渡された場合のみtrueにする。goAdjacent()はこの変数を一切変更しないため、
  // 復習画面から開いた国を「前へ/次へ」で移動する間はtrueのまま保持される
  let currentSessionIsReview = false;
  // 世界図鑑トロフィー追加分(No.261「知識の道しるべ」)用: 現在開いている
  // 詳細画面が「検索結果から」開かれたかどうか。currentSessionIsReviewと
  // 同じ考え方で、openDetail()(一覧からの通常表示)でのみ、その時点の
  // searchQueryの有無から設定する。openDetailWithList()(地図・復習からの
  // 表示)は常にfalseへリセットする。goAdjacent()はこの変数を一切変更しない
  // ため、検索結果の一覧を「前へ/次へ」で移動する間はtrueのまま保持される
  let lastOpenFromSearch = false;

  const collator = new Intl.Collator("ja");

  function $(id) { return document.getElementById(id); }

  // 販売・課金対応 第2段階A: 世界図鑑の無料対象30か国(確定仕様)。
  // この配列のid以外は、完全版未購入(ネイティブ版のみ)の場合に
  // 詳細の本文・豆知識・世界遺産等をロックパネルに差し替える。
  // 一覧表示そのもの(国旗・国名)は常にすべて表示し、制限しない。
  // 判定ロジックの実体はjs/entitlement.jsに集約し(js/app.jsの地図連携
  // トロフィー記録ガードからも同じ判定を使うため)、ここでは委譲するのみ
  function isEncyclopediaFreeAllowed(id) {
    return EntitlementModule.isEncyclopediaCountryFreeAllowed(id);
  }

  function entriesFor(cat) {
    return cat === "region" ? MAP_ONLY_REGIONS : COUNTRIES;
  }

  function getYomigana(id) {
    return (typeof ENCYCLOPEDIA_YOMIGANA !== "undefined" && ENCYCLOPEDIA_YOMIGANA[id]) || "";
  }

  // ---------- 世界図鑑モード強化(先行実装: アイスランド) ----------
  // js/encyclopedia-profiles.js(ENCYCLOPEDIA_PROFILES)が読み込まれて
  // いない、または対象idのデータが無い場合は必ずnullを返す。呼び出し側は
  // 全てprofileがnullの場合に該当セクションをhiddenのままにするため、
  // 198+18件のうち拡張データが未登録の国・地域では、このファイルの
  // 追加分は一切描画に影響しない
  function getProfile(id) {
    if (typeof ENCYCLOPEDIA_PROFILES === "undefined") return null;
    const p = ENCYCLOPEDIA_PROFILES[id];
    return (p && typeof p === "object") ? p : null;
  }

  // ---------- 世界図鑑 特別編第1弾(その他の地域: gl/hk/mo/fo/hawaii/
  // guam/curacao/nc/fk) ----------
  // js/encyclopedia-regions.js(ENCYCLOPEDIA_REGION_DETAILS)が読み込まれて
  // いない、または対象idのデータが無い場合は必ずnullを返す。呼び出し側は
  // 全てnullの場合、地域専用セクションをhiddenのままにする(=通常編198件・
  // 未登録の残り9地域では一切描画に影響しない)
  function getRegionDetail(id) {
    if (typeof ENCYCLOPEDIA_REGION_DETAILS === "undefined") return null;
    const r = ENCYCLOPEDIA_REGION_DETAILS[id];
    return (r && typeof r === "object") ? r : null;
  }

  // ---------- 世界図鑑専用の画像差し替え(ソマリランド・北キプロス・
  // シアチェン氷河) ----------
  // js/map-regions.js(MAP_ONLY_REGIONS)のflag/isFlagImage/mapOnly/
  // quizEligible/randomEligible等は地図モード用に意図して設定された
  // 中立アイコン仕様であり、ここでは一切変更しない。entryは複数画面で
  // 共有される同一オブジェクトのため、entry.flagを直接書き換える
  // (mutateする)こともしない。図鑑の一覧カード(buildCard)・詳細画面
  // (renderDetail)の2箇所だけ、この解決関数を通して画像のsrc・alt・
  // 画像直下の注記を差し替える。
  // sol/cynは現用の「使用される旗」として掲載するが、既存の政治的地位・
  // 領有権等の説明文(ENCYCLOPEDIA_REGION_DETAILS)は変更しない。画像の
  // 掲載は国家承認の意味を持たない。kasは既存のassets/map/glacier-icon.svg
  // (国旗ではない中立アイコン)をそのまま使うため実質的な差し替えは無く、
  // 画像直下の注記のみ追加する
  // ratio: 画像枠(一覧カード・詳細画面とも共通の既定4:3)をこの比率で
  // 上書きする。object-fit:containのままSVGの実際の縦横比ぴったりの枠に
  // することで、4:3の枠との差分が余白(レターボックス)として表示され、
  // 本来の旗のデザインと誤認されることを防ぐ(北キプロスの上下の白帯等)。
  // kasは国旗ではない中立アイコンのため、従来どおり既定の4:3枠のまま
  // 据え置く(ratio未指定)
  const ENCYCLOPEDIA_IMAGE_OVERRIDES = {
    sol: { src: "./assets/encyclopedia/region-images/sol.svg", alt: "ソマリランドで使用される旗", caption: "", ratio: "2 / 1" },
    cyn: { src: "./assets/encyclopedia/region-images/cyn.svg", alt: "北キプロスで使用される旗", caption: "", ratio: "3 / 2" },
    kas: { src: "./assets/map/glacier-icon.svg", alt: "シアチェン氷河を示す中立的な雪山アイコン(旗ではない)", caption: "独自の旗なし", ratio: null },
  };
  function resolveEncyclopediaImage(entry) {
    const override = ENCYCLOPEDIA_IMAGE_OVERRIDES[entry.id];
    if (override) return override;
    // 特別編の地域旗は、詳細画面と同じflagAlt(地域旗/区旗/州旗等の区別)を
    // 一覧カードのaltにも反映する。regionDetailにflagAltが無い通常編の
    // 198か国やsol/cyn/kas/antarctica等はこれまでどおり既定のalt文言のまま
    const regionDetail = getRegionDetail(entry.id);
    const regionFlagAlt = (regionDetail && typeof regionDetail.flagAlt === "string" && regionDetail.flagAlt.trim())
      ? regionDetail.flagAlt
      : null;
    return {
      src: entry.flag,
      alt: regionFlagAlt || (entry.isFlagImage === false ? `${entry.name}のアイコン` : `${entry.name}の国旗`),
      caption: "",
      ratio: null,
    };
  }

  // プロジェクト指定の統一基準(377,973.68km²)
  const JAPAN_AREA_KM2 = 377973.68;

  // ---------- 面積表示の共通ヘルパー(世界図鑑 面積表示統一仕様) ----------
  // 詳細な仕様・丸め規則・境界値はworld_encyclopedia_area_format_spec.md
  // を参照。国別データ(js/encyclopedia-profiles.js)はkm2の生値だけを
  // 持ち、表示用文字列はここで81か国(将来は198か国)共通のロジックから
  // 自動生成する。手作業での個別書き換えは行わない
  function trimTrailingZero(str) {
    if (str.indexOf(".") === -1) return str;
    return str.replace(/0+$/, "").replace(/\.$/, "");
  }
  function addThousandsComma(str) {
    const parts = str.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }
  // xをn有効桁に丸める(例: roundToSigFigs(6172.6, 2) === 6200)
  function roundToSigFigs(x, n) {
    if (x === 0) return 0;
    const d = Math.ceil(Math.log10(Math.abs(x)));
    const power = n - d;
    const magnitude = Math.pow(10, power);
    return Math.round(x * magnitude) / magnitude;
  }
  // 丸め済みの数値を、末尾の0を残さない最小限の小数桁で文字列化する
  function formatRoundedNumber(value, maxDecimals) {
    let decimals = 0;
    let test = value;
    const cap = typeof maxDecimals === "number" ? maxDecimals : 6;
    while (decimals < cap && Math.abs(test - Math.round(test)) > 1e-9) {
      test *= 10;
      decimals += 1;
    }
    return addThousandsComma(trimTrailingZero(value.toFixed(decimals)));
  }

  // 面積の生値(km2)から、統一仕様の表示文字列を組み立てる。
  // 0以下・NaN・Infinity・非数値などの不正な入力は空文字列を返し、
  // 呼び出し側(renderBasicInfo)で面積カード自体を安全に非表示にする
  //   ・10,000km²以上: 万km²表記(万の値が10未満なら小数2桁、10以上なら
  //     小数1桁を上限に、末尾0を落として表示。万の整数部が1,000以上に
  //     なる場合は桁区切りを付ける)
  //   ・1km²以上10,000km²未満: km²表記(小数1桁を上限に末尾0を落とし、
  //     整数部に桁区切りを付ける)
  //   ・1km²未満: 0km²にならないよう有効2桁を確保して表示
  function formatAreaDisplay(km2) {
    if (typeof km2 !== "number" || !isFinite(km2) || !(km2 > 0)) return "";
    if (km2 >= 10000) {
      const man = km2 / 10000;
      const decimals = man < 10 ? 2 : 1;
      const rounded = Math.round(man * Math.pow(10, decimals)) / Math.pow(10, decimals);
      return `約${formatRoundedNumber(rounded, decimals)}万km²`;
    }
    if (km2 >= 1) {
      const rounded = Math.round(km2 * 10) / 10;
      return `約${formatRoundedNumber(rounded, 1)}km²`;
    }
    // 1km²未満の極小国・地域(今後の登録を想定): 有効2桁を確保する
    const rounded = roundToSigFigs(km2, 2);
    return `約${formatRoundedNumber(rounded, 8)}km²`;
  }

  // 日本との面積比較を表示する。
  //   ・日本より大きい、または日本とほぼ同じ国(比率が0.5倍を超える場合):
  //     「約X倍」の小数表記。有効3桁に丸め、末尾0は落とす(例: 約1.99倍、
  //     約26倍)。日本自身はratio=1となり「約1倍」と表示される
  //   ・日本よりかなり小さい国(比率が0.5倍以下の場合):
  //     「約1/N」という分数表記。分母Nは日本の面積の基準値を対象国の
  //     面積の生値で直接割った正確な値から、有効1桁→2桁→3桁の順に
  //     丸めを試す。採否の基準は「原数値から計算した正確な面積比」と
  //     「丸めた分母から逆算した、実際に表示される面積比」との相対誤差
  //     (分母同士の相対誤差とは異なる)が2%以内かどうかで判定し、
  //     最も単純な(丸めの粗い)桁数を採用する(2%以内に収まらない場合は
  //     有効3桁を上限として採用する)。
  //     0.5倍という閾値は、ratio=0.5ちょうどのとき分母が正確に2になる
  //     (1/0.5=2)ことに基づく。0.5倍を上回る(denominatorが2を下回る)
  //     範囲まで分数表記を続けると、分母が1〜2の間の読みにくい分数
  //     (例: 日本の約0.8倍を「約1/1.25」等)になってしまうため、
  //     その手前の0.5倍を境に小数表記へ切り替えている
  // 0以下・NaN・Infinityなどの不正な入力は空文字列を返す
  function formatAreaRatio(km2) {
    if (typeof km2 !== "number" || !isFinite(km2) || !(km2 > 0)) return "";
    const ratio = km2 / JAPAN_AREA_KM2;
    if (ratio > 0.5) {
      const rounded = roundToSigFigs(ratio, 3);
      return `約${formatRoundedNumber(rounded, 6)}倍`;
    }
    const exact = JAPAN_AREA_KM2 / km2;
    let denom = roundToSigFigs(exact, 3);
    for (let sig = 1; sig <= 2; sig += 1) {
      const candidate = roundToSigFigs(exact, sig);
      // 採否判定は分母同士の誤差ではなく、丸めた分母から逆算される
      // 「実際に表示する面積比」と「原数値から計算した正確な面積比」
      // との相対誤差で行う(正式な許容誤差2%の定義と一致させる)
      const impliedRatio = 1 / candidate;
      const err = Math.abs(impliedRatio - ratio) / ratio;
      if (err <= 0.02) { denom = candidate; break; }
    }
    return `約1/${formatRoundedNumber(denom, 6)}`;
  }

  // 世界図鑑モード強化: 共通アイコンSVGスプライト(index.htmlの#icon-ency-*)
  // を参照する<svg><use>要素を組み立てる。絵文字(端末・フォントによって
  // 見た目が変わる)を使わないための共通ヘルパー
  function buildIconSvg(iconId, className) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    if (className) svg.setAttribute("class", className);
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttributeNS("http://www.w3.org/1999/xlink", "href", `#${iconId}`);
    use.setAttribute("href", `#${iconId}`);
    svg.appendChild(use);
    return svg;
  }

  // 国旗の意味で使う色見本(色名→実際のCSS色)。今回のアイスランド
  // (青・白・赤)以外の色が将来登録された場合にも、共通の仕組みで
  // 色見本を表示できるよう、代表的な色名をあらかじめ登録しておく。
  // 対応していない色名(表記ゆれ等)の場合はnullを返し、呼び出し側は
  // 色見本を出さず通常の文章として安全に表示する
  const FLAG_COLOR_SWATCHES = {
    "赤": "#dc2626", "青": "#1d4ed8", "白": "#ffffff", "黒": "#111827",
    "緑": "#16a34a", "黄": "#facc15", "黄色": "#facc15", "オレンジ": "#f97316",
    "紫": "#7c3aed", "金": "#d4af37", "金色": "#d4af37", "銀": "#c0c0c0", "銀色": "#c0c0c0",
    "水色": "#38bdf8", "紺": "#1e3a8a", "紺色": "#1e3a8a", "茶": "#92400e", "茶色": "#92400e",
    "ピンク": "#ec4899", "灰": "#9ca3af", "灰色": "#9ca3af", "グレー": "#9ca3af",
    "サフラン色": "#ff9933",
    // カタール(qa.svg)の実際の塗り色を実測した値。「赤」とは別の
    // 独立した色名として第4弾で追加(既存の赤系統の色は変更していない)
    "えんじ色": "#8d1b3d",
  };
  // 総合品質点検第2弾: 既存SVGの実際の単色塗り色を確認した通常編のみ。
  // 共通辞書と地域専用辞書は維持し、未登録の色は従来どおり。
  const COUNTRY_FLAG_SWATCH_OVERRIDES = {
    "am": {"青": "#0033a0", "オレンジ": "#f2a800"},
    "az": {"青": "#00b9e4"},
    "bd": {"緑": "#006a4e"},
    "kh": {"青": "#032ea1"},
    "in": {"緑": "#128807"},
    "kz": {"水色": "#00abc2"},
    "kp": {"青": "#3e5698"},
    "my": {"紺": "#000066"},
    "np": {"紺": "#000063"},
    "pk": {"緑": "#0c590b"},
    "ph": {"青": "#0038a8"},
    "sa": {"緑": "#165d31"},
    "lk": {"緑": "#005641"},
    "tw": {"赤": "#ff0000", "青": "#000095"},
    "tj": {"赤": "#cc0000", "緑": "#006600"},
    "th": {"赤": "#a51931", "青": "#2d2a4a"},
    "ae": {"緑": "#00732f", "赤": "#ff0000"},
    "uz": {"青": "#0099b5"},
    "cy": {"緑": "#435125"},
    "ee": {"青": "#1791ff"},
    "fi": {"青": "#002f6c"},
    "fr": {"青": "#000091"},
    "hu": {"緑": "#388d00"},
    "pt": {"赤": "#ff0000", "緑": "#006600"},
    "rs": {"青": "#0c4076"},
    "ch": {"赤": "#ff0000"},
    "ao": {"赤": "#ff0000"},
    "bj": {"緑": "#319400"},
    "bf": {"緑": "#35a100"},
    "cv": {"青": "#081873"},
    "cf": {"青": "#0000ff", "緑": "#009a00"},
    "km": {"青": "#3b5aa3"},
    "cg": {"緑": "#00ca00", "赤": "#ff0000"},
    "cd": {"水色": "#007fff"},
    "ci": {"緑": "#00cd00"},
    "dj": {"水色": "#6699ff"},
    "er": {"青": "#b4d7f4"},
    "sz": {"赤": "#b10c0c"},
    "et": {"緑": "#298c08"},
    "ga": {"緑": "#36a100"},
    "gm": {"赤": "#ff0000", "青": "#000099", "緑": "#009900"},
    "gh": {"緑": "#006b3f"},
    "gn": {"赤": "#ff0000", "緑": "#009900"},
    "ke": {"赤": "#bb0000", "緑": "#006600"},
    "ml": {"緑": "#009a00", "赤": "#ff0000"},
    "mr": {"緑": "#006233"},
    "mu": {"青": "#151f6d"},
    "mz": {"赤": "#ff0000", "緑": "#009a00"},
    "na": {"青": "#3662a2", "緑": "#38a100"},
    "sn": {"緑": "#0b7226", "赤": "#bc0000"},
    "sc": {"青": "#003d88", "黄": "#fcd955"},
    "sl": {"緑": "#00cd00", "青": "#0000cd"},
    "tz": {"緑": "#009900", "青": "#0099ff"},
    "tg": {"緑": "#118600"},
    "zm": {"緑": "#198a00"},
    "zw": {"緑": "#006400", "金色": "#ffd200"},
    "bs": {"水色": "#08ced6", "金色": "#ffe900"},
    "cu": {"青": "#002a8f"},
    "dm": {"緑": "#108c00"},
    "gt": {"水色": "#4997d0"},
    "jm": {"緑": "#009900"},
    "mx": {"緑": "#006847"},
    "kn": {"緑": "#35a100"},
    "vc": {"緑": "#199a00"},
    "us": {"青": "#192f5d"},
    "cl": {"青": "#0039a6"},
    "co": {"青": "#00148e"},
    "ec": {"青": "#00148e"},
    "gy": {"緑": "#399408"},
    "py": {"青": "#0038a8"},
    "uy": {"青": "#0038a8"},
    "ve": {"青": "#00247d"},
    "mh": {"オレンジ": "#e2ae57"},
    "fm": {"水色": "#6797d6"},
    "ws": {"青": "#002b7f"},
    "sb": {"緑": "#006000"},
    "tv": {"水色": "#009fca"},
  };
  function colorNameToSwatch(name, countryId) {
    const countryColors = COUNTRY_FLAG_SWATCH_OVERRIDES[countryId];
    return (countryColors && countryColors[name]) || FLAG_COLOR_SWATCHES[name] || null;
  }

  // 基本情報(人口・面積・公用語・通貨)。4項目のうち実際にデータが
  // 揃っている項目だけをカードとして並べる(一部だけ未入力でも安全)
  function renderBasicInfo(profile, countryId) {
    const section = $("ency-detail-basicinfo");
    const grid = $("ency-detail-basicinfo-grid");
    grid.innerHTML = "";
    const bi = profile && profile.basicInfo;
    const items = [];
    if (bi) {
      if (bi.population && typeof bi.population.display === "string" && bi.population.display.trim()) {
        const popSubs = [];
        if (bi.population.statYear) popSubs.push({ text: `（${bi.population.statYear}年）` });
        // population.noteは地域専用(特別編第1弾)の補足で、国勢調査・住民登録・
        // 推計等、対象年・常住/推計の範囲を示す。未設定の国(既存198件)の
        // 表示には一切影響しない
        if (typeof bi.population.note === "string" && bi.population.note.trim()) popSubs.push({ text: bi.population.note.trim() });
        items.push({
          icon: "icon-ency-person",
          label: "人口",
          value: bi.population.display,
          subList: popSubs,
        });
      }
      // 面積の表示文字列・日本との面積比較は、国別データが持つ
      // area.display(手入力の文章)ではなく、km2の生値から面積表示統一
      // 仕様(formatAreaDisplay/formatAreaRatio)で都度自動生成する。
      // 「倍」やkm²の単位、桁区切り・分数のスラッシュが行末で孤立
      // しないよう、該当トークンだけを折り返し禁止にする(カード全体を
      // 折り返し禁止にはしない。詳細はworld_encyclopedia_area_format_spec.md)
      if (bi.area && typeof bi.area.km2 === "number") {
        const areaText = formatAreaDisplay(bi.area.km2);
        if (areaText) {
          // 第19弾の特例: 日本(id==="jp")自身の面積カードでは、基準との
          // 比較(「日本の約1倍」)に意味がないため、比較文字列を組み立てない。
          // IDのみで判定し、面積値が基準と一致するかどうかでは判定しない
          // (仮に他国が日本と同じ面積値を持っても、その国の比較表示は
          // 維持する)。formatAreaRatio自体・面積の生値・共通計算ロジック・
          // 他国の表示は一切変更しない
          const ratioText = (countryId === "jp") ? "" : formatAreaRatio(bi.area.km2);
          const areaSubs = [];
          if (ratioText) areaSubs.push({ html: `（日本の<span class="ency-nowrap">${ratioText}</span>）` });
          // area.noteは地域専用(特別編第1弾)の補足で、氷床を含む/陸地のみ・
          // 概数等、面積の対象範囲を示す。未設定の国(既存198件)の表示には
          // 一切影響しない
          if (typeof bi.area.note === "string" && bi.area.note.trim()) areaSubs.push({ text: bi.area.note.trim() });
          items.push({
            icon: "icon-ency-mountain",
            label: "面積",
            value: areaText,
            valueHtml: `<span class="ency-nowrap">${areaText}</span>`,
            subList: areaSubs,
          });
        }
      }
      if (Array.isArray(bi.officialLanguages) && bi.officialLanguages.length) {
        const langs = bi.officialLanguages.filter((l) => typeof l === "string" && l.trim());
        // officialLanguagesNoteは既存のsub表示機構(人口の統計年、面積の
        // 日本比)を再利用した汎用の補足説明。簡潔な表示と情報の完全性を
        // 両立させたい国(例: エチオピアの2020年追加言語)だけが設定する
        // 任意項目で、未設定の国の表示には一切影響しない
        const langsNote = (typeof bi.officialLanguagesNote === "string" && bi.officialLanguagesNote.trim()) ? bi.officialLanguagesNote : "";
        if (langs.length) items.push({ icon: "icon-ency-chat", label: "言語", value: langs.join("、"), subList: langsNote ? [{ text: langsNote }] : [] });
      }
      if (Array.isArray(bi.currencies) && bi.currencies.length) {
        const valid = bi.currencies.filter((c) => c && typeof c.name === "string" && c.name.trim());
        if (valid.length) {
          const text = valid.map((c) => (c.code ? `${c.name}（${c.code}）` : c.name)).join("、");
          // currenciesNoteは地域専用(特別編第1弾)の補足で、独自紙幣の
          // 法定通用力等、通貨の実際の法的地位を示す。未設定の国
          // (既存198件)の表示には一切影響しない
          const curNote = (typeof bi.currenciesNote === "string" && bi.currenciesNote.trim()) ? bi.currenciesNote.trim() : "";
          items.push({ icon: "icon-ency-coin", label: "通貨", value: text, subList: curNote ? [{ text: curNote }] : [] });
        }
      }
    }
    if (!items.length) {
      section.classList.add("hidden");
      return;
    }
    items.forEach((item) => {
      const card = document.createElement("div");
      card.className = "ency-detail-basicinfo-item";
      const labelRow = document.createElement("div");
      labelRow.className = "ency-detail-basicinfo-item-label";
      labelRow.appendChild(buildIconSvg(item.icon, "ency-detail-basicinfo-item-icon"));
      const labelText = document.createElement("span");
      labelText.textContent = item.label;
      labelRow.appendChild(labelText);
      const valueDiv = document.createElement("div");
      valueDiv.className = "ency-detail-basicinfo-item-value";
      // valueHtmlは本モジュール自身が生成した安全なマークアップ(nowrap
      // 指定のための<span>のみ)に限って使う。外部由来・自由入力の
      // 文字列を直接innerHTMLに渡すことはない
      if (item.valueHtml) valueDiv.innerHTML = item.valueHtml;
      else valueDiv.textContent = item.value;
      card.appendChild(labelRow);
      card.appendChild(valueDiv);
      // subList: 1項目につき複数行の補足を許可する(特別編第1弾で、
      // 統計年・対象範囲・法的地位等を併記する場合があるため)。各行は
      // {text}(textContent)または{html}(本モジュール生成の安全な
      // マークアップのみ)のいずれか
      (item.subList || []).forEach((sub) => {
        if (!sub || (!sub.text && !sub.html)) return;
        const subDiv = document.createElement("div");
        subDiv.className = "ency-detail-basicinfo-item-sub";
        if (sub.html) subDiv.innerHTML = sub.html;
        else subDiv.textContent = sub.text;
        card.appendChild(subDiv);
      });
      grid.appendChild(card);
    });
    section.classList.remove("hidden");
  }

  // 国旗の意味。色別の説明("青：山の青"のような項目)と、色を持たない
  // 文章だけの項目(「十字は〜」等)の両方を同じ配列で表現できる構造
  function renderFlagMeaning(profile, regionDetail, regionId) {
    const section = $("ency-detail-flagmeaning");
    const list = $("ency-detail-flagmeaning-list");
    const titleEl = $("ency-detail-flagmeaning-title");
    // 見出しは既定で「国旗の意味」のまま。regionDetail.flagHeadingが
    // 設定されている地域(特別編第1弾)だけ「地域旗の意味」「区旗の意味」
    // 「州旗の意味」等に差し替える。通常編198件・未登録の残り9地域の
    // 表示には一切影響しない
    titleEl.textContent = (regionDetail && typeof regionDetail.flagHeading === "string" && regionDetail.flagHeading.trim())
      ? regionDetail.flagHeading
      : "国旗の意味";
    list.innerHTML = "";
    const items = (profile && profile.flagMeaning && Array.isArray(profile.flagMeaning.items))
      ? profile.flagMeaning.items.filter((it) => it && typeof it.text === "string" && it.text.trim())
      : [];
    if (!items.length) {
      section.classList.add("hidden");
      return;
    }
    items.forEach((it) => {
      const li = document.createElement("li");
      if (typeof it.color === "string" && it.color.trim()) {
        // renderDetail()はrenderFlagMeaningの第3引数に常にentryのidを
        // 渡す(通常編198件も含め、regionIdは常にtruthy)。そのため
        // 地域/国の判定はregionIdの有無ではなく、regionDetail(=
        // ENCYCLOPEDIA_REGION_DETAILS[id]、特別編第1弾の9地域にのみ
        // 登録済み)の有無で行う。regionDetailが登録されている地域は、
        // 地域専用の検証済みSVG単色hex(js/encyclopedia-regions.jsの
        // REGION_FLAG_SWATCHES)だけを使い、該当が無い場合は国向け色辞書
        // (FLAG_COLOR_SWATCHES)へフォールバックしない(地域側で検証して
        // いない色を誤って表示することを防ぐため)。regionDetail未登録の
        // 通常編は確認済みの国別色を優先し、未登録色は共通辞書を使う。
        // 地域側の判定と辞書は変更しない。
        const swatchColor = regionDetail
          ? (typeof getRegionFlagSwatch === "function" ? getRegionFlagSwatch(regionId, it.color) : null)
          : colorNameToSwatch(it.color, regionId);
        if (swatchColor) {
          li.classList.add("ency-detail-flagmeaning-item-swatched");
          // 地域(特別編第1弾)の長い図柄名ラベル(例:「白いバウヒニア」
          // 「黄色い五つの星」)は、320/390px幅でラベル+説明文を1行に
          // 収めようとすると説明文が極端に狭い列へ押し込まれるため、
          // 狭い画面幅でのみラベルを単独行・説明文を次の行に積む
          // 専用クラスを付与する。regionDetailが登録されている地域詳細
          // (特別編第1弾の9地域)でのみ判定し、通常編198件(regionDetail
          // 未登録、regionIdは常にtruthyのため判定に使わない)には絶対に
          // 付与しない。しきい値は実測で崩れを確認した項目(6〜7文字の
          // 全角ラベル)と、崩れていない項目(4文字以下)の境界を基に
          // 設定(全角2・半角1換算で10以上)
          if (regionDetail) {
            const visualWidth = Array.from(it.color).reduce(
              (sum, ch) => sum + (ch.codePointAt(0) > 0x2e80 ? 2 : 1), 0
            );
            if (visualWidth >= 10) {
              li.classList.add("ency-detail-flagmeaning-item-longlabel");
            }
          }
          // 色見本+色名+コロンを1つの折り返さないラベルにまとめ、
          // 198か国規模で色名の長さ(例:「赤」「オレンジ」)が様々でも、
          // 色名とコロンの間で改行されたり(過去の不具合)、横に長い
          // 説明文に押されてラベル自体が潰れたりしないようにする。
          // 説明文は別要素(flex:1)にして、ラベルの幅に関わらず
          // 自然に折り返し、折り返した行の開始位置も揃うようにする
          const label = document.createElement("span");
          label.className = "ency-detail-flagmeaning-label";
          const swatch = document.createElement("span");
          swatch.className = "ency-detail-flagmeaning-swatch";
          swatch.style.backgroundColor = swatchColor;
          swatch.setAttribute("aria-hidden", "true");
          label.appendChild(swatch);
          const colorSpan = document.createElement("span");
          colorSpan.className = "ency-detail-flagmeaning-color";
          colorSpan.textContent = `${it.color}：`;
          label.appendChild(colorSpan);
          li.appendChild(label);
          const descSpan = document.createElement("span");
          descSpan.className = "ency-detail-flagmeaning-desc";
          descSpan.textContent = it.text;
          li.appendChild(descSpan);
        } else {
          const colorSpan = document.createElement("span");
          colorSpan.className = "ency-detail-flagmeaning-color";
          colorSpan.textContent = `${it.color}：`;
          li.appendChild(colorSpan);
          li.appendChild(document.createTextNode(it.text));
        }
      } else {
        li.textContent = it.text;
      }
      list.appendChild(li);
    });
    section.classList.remove("hidden");
  }

  // 豆知識。可変長の配列をそのまま箇条書きにする(0件なら非表示)
  function renderTrivia(profile) {
    const section = $("ency-detail-trivia");
    const list = $("ency-detail-trivia-list");
    list.innerHTML = "";
    const items = (profile && Array.isArray(profile.trivia))
      ? profile.trivia.filter((t) => typeof t === "string" && t.trim())
      : [];
    if (!items.length) {
      section.classList.add("hidden");
      return;
    }
    items.forEach((t) => {
      const li = document.createElement("li");
      li.textContent = t;
      list.appendChild(li);
    });
    section.classList.remove("hidden");
  }

  // 食文化(1段落の説明文)
  function renderFoodCulture(profile) {
    const section = $("ency-detail-food");
    const textEl = $("ency-detail-food-text");
    const text = (profile && typeof profile.foodCulture === "string") ? profile.foodCulture.trim() : "";
    textEl.textContent = text;
    section.classList.toggle("hidden", !text);
  }

  // 代表的な世界遺産。「掲載あり(listed)」「無いことを確認済み
  // (none_confirmed)」「未確認(heritageStatus未指定)」の3状態を
  // 明確に区別する。未確認の場合はセクション自体を表示しない(存在しない
  // と断定しないため)。件数は常に最大3件に制限する(データ不整合時の
  // 安全策。本来の上限チェックはtools/validate-encyclopedia-profiles.js
  // が別途行う)
  function renderHeritage(profile) {
    const section = $("ency-detail-heritage");
    const listEl = $("ency-detail-heritage-list");
    const noneEl = $("ency-detail-heritage-none");
    const unconfirmedEl = $("ency-detail-heritage-unconfirmed");
    const countEl = $("ency-detail-heritage-count");
    listEl.innerHTML = "";
    delete listEl.dataset.count;
    noneEl.classList.add("hidden");
    unconfirmedEl.classList.add("hidden");
    countEl.textContent = "";

    const status = profile && profile.heritageStatus;
    if (status === "none_confirmed") {
      noneEl.classList.remove("hidden");
      section.classList.remove("hidden");
      return;
    }
    // 特別編第1弾で追加した第3の状態。「候補0件を確認した(none_confirmed)」
    // とは異なり、「登録資産の所在地精査が未完了で0件と断定できない」
    // 地域(hk/fo/guam/fk)向け。0件断定を禁止する一方、確認が取れるまでは
    // セクション自体を非表示にもしない(spec:「0件未確定なら『掲載情報
    // なし（確認中）』か非表示」のうち前者を採用)
    if (status === "unconfirmed_zero") {
      unconfirmedEl.classList.remove("hidden");
      section.classList.remove("hidden");
      return;
    }
    if (status !== "listed") {
      section.classList.add("hidden");
      return;
    }
    const sites = Array.isArray(profile.heritageSites)
      ? profile.heritageSites.filter((s) => s && typeof s.name === "string" && s.name.trim())
      : [];
    if (!sites.length) {
      section.classList.add("hidden");
      return;
    }
    const shown = sites.slice(0, 3);
    // 「(3件)」のように表記すると、その国の世界遺産の総登録件数だと
    // 誤解される可能性があるため、「厳選して表示している件数」であることが
    // 伝わる文言にする
    countEl.textContent = `（厳選${shown.length}件）`;
    // iPad・PC幅での列数をCSS側(data-count属性セレクタ)に伝える。
    // 件数に関わらず常に3列固定だと、1件・2件の国で広い余白が生じる
    // ため、実際の掲載件数に応じて列数を調整する(198か国規模で
    // 件数が様々になることへの対応)
    listEl.dataset.count = String(shown.length);
    shown.forEach((s) => {
      const item = document.createElement("div");
      item.className = "ency-detail-heritage-item";
      const nameP = document.createElement("p");
      nameP.className = "ency-detail-heritage-item-name";
      nameP.textContent = s.name;
      item.appendChild(nameP);
      // stateParty: 地域専用(特別編第1弾)。所在地(この地域自体)と登録国
      // (世界遺産条約の締約国)が異なる場合に明記する(例: グリーンランド
      // の遺産はデンマークが登録国)。未設定の国(既存198件)の表示には
      // 一切影響しない
      if (typeof s.stateParty === "string" && s.stateParty.trim()) {
        const stateP = document.createElement("p");
        stateP.className = "ency-detail-heritage-item-state";
        stateP.textContent = `登録国：${s.stateParty}`;
        item.appendChild(stateP);
      }
      if (typeof s.description === "string" && s.description.trim()) {
        const descP = document.createElement("p");
        descP.className = "ency-detail-heritage-item-desc";
        descP.textContent = s.description;
        item.appendChild(descP);
      }
      listEl.appendChild(item);
    });
    section.classList.remove("hidden");
  }

  // キャッチコピー(1行)。無ければ常に非表示
  function renderCatchphrase(profile) {
    const el = $("ency-detail-catchphrase");
    const text = (profile && typeof profile.catchphrase === "string") ? profile.catchphrase.trim() : "";
    el.textContent = text;
    el.classList.toggle("hidden", !text);
  }

  // ---------- 世界図鑑 特別編第1弾: 地域専用セクション ----------
  // 以下4関数はregionDetail(js/encyclopedia-regions.jsのENCYCLOPEDIA_
  // REGION_DETAILS)が無ければ必ず全セクションをhiddenに戻す。通常編
  // 198件・未登録の残り9地域(mapOnly===trueだが拡張プロフィールが無い)
  // では一切描画に影響しない

  // 地位チップ(クリック不要の中立的な1行表示)
  function renderStatusChip(regionDetail) {
    const el = $("ency-detail-status-chip");
    const text = (regionDetail && typeof regionDetail.statusChip === "string") ? regionDetail.statusChip.trim() : "";
    el.textContent = text;
    el.classList.toggle("hidden", !text);
  }

  // 地域の位置づけ・国際的な位置づけ
  function renderPoliticalStatus(regionDetail) {
    const section = $("ency-detail-political");
    const textEl = $("ency-detail-political-text");
    const intlWrap = $("ency-detail-international");
    const intlText = $("ency-detail-international-text");
    const text = (regionDetail && typeof regionDetail.politicalStatus === "string") ? regionDetail.politicalStatus.trim() : "";
    textEl.textContent = text;
    const intl = (regionDetail && typeof regionDetail.internationalStatus === "string") ? regionDetail.internationalStatus.trim() : "";
    intlText.textContent = intl;
    intlWrap.classList.toggle("hidden", !intl);
    section.classList.toggle("hidden", !text);
  }

  // 歴史と成り立ち(本文+任意の年表+fk等の主権主張一覧)
  function renderHistory(regionDetail) {
    const section = $("ency-detail-history");
    const textEl = $("ency-detail-history-text");
    const timelineEl = $("ency-detail-history-timeline");
    const sovWrap = $("ency-detail-sovereignty");
    const sovList = $("ency-detail-sovereignty-list");
    timelineEl.innerHTML = "";
    sovList.innerHTML = "";

    const text = (regionDetail && typeof regionDetail.history === "string") ? regionDetail.history.trim() : "";
    textEl.textContent = text;

    // historyTimeline: 原稿にある明示的な年代だけを構造化したもの。
    // 年の捏造はしない(regionDetail作成時に原稿の年表記のみを転記する)
    const timeline = (regionDetail && Array.isArray(regionDetail.historyTimeline))
      ? regionDetail.historyTimeline.filter((t) => t && typeof t.year === "string" && typeof t.text === "string" && t.text.trim())
      : [];
    if (timeline.length) {
      timeline.forEach((t) => {
        const li = document.createElement("li");
        const yearSpan = document.createElement("span");
        yearSpan.className = "ency-detail-history-timeline-year";
        yearSpan.textContent = t.year;
        li.appendChild(yearSpan);
        li.appendChild(document.createTextNode(t.text));
        timelineEl.appendChild(li);
      });
      timelineEl.classList.remove("hidden");
    } else {
      timelineEl.classList.add("hidden");
    }

    // sovereigntyClaims: フォークランド諸島(fk)等、主権が係争中の地域で
    // 各当事者の主張をそのまま併記する(いずれか一方の主張を結論として
    // 採用しない)
    const claims = (regionDetail && Array.isArray(regionDetail.sovereigntyClaims))
      ? regionDetail.sovereigntyClaims.filter((c) => c && typeof c.party === "string" && typeof c.text === "string" && c.text.trim())
      : [];
    if (claims.length) {
      claims.forEach((c) => {
        const li = document.createElement("li");
        const partySpan = document.createElement("span");
        partySpan.className = "ency-detail-sovereignty-party";
        partySpan.textContent = `${c.party}：`;
        li.appendChild(partySpan);
        li.appendChild(document.createTextNode(c.text));
        sovList.appendChild(li);
      });
      sovWrap.classList.remove("hidden");
    } else {
      sovWrap.classList.add("hidden");
    }

    section.classList.toggle("hidden", !text);
  }

  // 自然環境・科学研究等(今回のgovernance/disputed9件には実データを
  // 登録しない。第2弾のresearch/geographyタイプ向けの拡張点のみ)
  function renderRegionExtra(regionDetail) {
    const section = $("ency-detail-regionextra");
    const titleEl = $("ency-detail-regionextra-title");
    const textEl = $("ency-detail-regionextra-text");
    const extra = regionDetail && regionDetail.extraSection;
    const heading = (extra && typeof extra.heading === "string" && extra.heading.trim()) ? extra.heading.trim() : "自然環境・科学研究";
    const text = (extra && typeof extra.text === "string") ? extra.text.trim() : "";
    titleEl.textContent = heading;
    textEl.textContent = text;
    section.classList.toggle("hidden", !text);
  }

  // ---------- 検索の表記ゆれ吸収 ----------
  // カタカナ→ひらがな、全角/半角・大文字小文字の違いを1つの形に揃えてから
  // 比較する。既存の国旗クイズ・首都クイズの出題処理(js/quiz.js)とは
  // 完全に独立した、図鑑専用の検索処理
  function toHiragana(str) {
    return str.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
  }
  function normalizeForSearch(str) {
    return toHiragana(String(str).normalize("NFKC")).toLowerCase();
  }

  const haystackCache = new Map();
  function haystackFor(entry) {
    if (haystackCache.has(entry.id)) return haystackCache.get(entry.id);
    const parts = [entry.name, entry.englishName, getYomigana(entry.id)];
    // 通常の国の首都、特殊な首都事情を持つ国の補足都市名(例: 南アフリカの
    // ケープタウン・ブルームフォンテーン)も検索対象にする。地図専用地域は
    // capitalを持たないため、ここで首都があるかのような誤ったデータを
    // 追加することはない(infoValueは実際の表示値そのもの)
    if (entry.capital) parts.push(entry.capital);
    if (entry.capitals) entry.capitals.forEach((c) => parts.push(c.name));
    if (entry.infoValue) parts.push(entry.infoValue);
    if (entry.aliases) parts.push(...entry.aliases);
    const haystack = normalizeForSearch(parts.filter(Boolean).join(" "));
    haystackCache.set(entry.id, haystack);
    return haystack;
  }

  function matchesSearch(entry, normalizedQuery) {
    return !normalizedQuery || haystackFor(entry).includes(normalizedQuery);
  }

  // 現在のカテゴリー・地域フィルター・検索語に合致する一覧を、
  // 読み仮名を基準にIntl.Collator("ja")で五十音順に並べて返す。
  // overridesを渡すと、一覧側のcategory/regionFilter/searchQuery(モジュール
  // 変数)を一切変更せずに、別条件での一覧を計算できる(地図から直接開いた
  // 詳細画面の「前へ/次へ」用の一覧を、一覧画面の状態を書き換えずに求めるため)
  function computeList(overrides) {
    const cat = (overrides && overrides.category) || category;
    const filter = overrides && "regionFilter" in overrides ? overrides.regionFilter : regionFilter;
    const query = overrides && "searchQuery" in overrides ? overrides.searchQuery : searchQuery;
    const normalizedQuery = query ? normalizeForSearch(query) : "";
    const freeOnly = overrides && "freeOnly" in overrides ? overrides.freeOnly : freeOnlyFilter;
    const applyFreeOnly = freeOnly && shouldApplyFreeOnlyFilter();
    const pool = entriesFor(cat).filter(
      (e) => (filter === "all" || e.region === filter)
        && matchesSearch(e, normalizedQuery)
        && (!applyFreeOnly || isEncyclopediaFreeAllowed(e.id))
    );
    return pool.slice().sort((a, b) => collator.compare(getYomigana(a.id), getYomigana(b.id)));
  }

  // ---------- 一覧画面 ----------
  // entry.id が閲覧済み(Storage.hasEncyclopediaVisited())かどうかを見て、
  // カードの右上にチェックマークを重ねる。MAP_ONLY_REGIONS(地図専用地域)の
  // idはStorage側(COUNTRIES専用の確定id集合)で常にfalseになるため、
  // category==="region"のカードには結果的に一切表示されない(ここでの
  // 分岐は不要)。チェックマークはカードの通常レイアウトに追加するだけで、
  // 既存の国旗画像・国名・クリック領域(ボタン全体)には一切手を加えない
  function buildCard(entry) {
    const { label, value } = resolveCapitalDisplay(entry);
    const card = document.createElement("button");
    card.type = "button";
    card.className = "ency-card";
    card.dataset.id = entry.id;
    const image = resolveEncyclopediaImage(entry);
    // ratio指定時のみ、既定の4:3枠をSVG本来の比率に上書きする(レターボックス
    // となる余白を無くす)。属性値は固定の内部データ("数字 / 数字"形式)のみで、
    // 利用者入力やentry由来の値は含まないため、ここでのHTML生成は安全
    const ratioStyle = image.ratio ? ` style="aspect-ratio:${image.ratio}"` : "";
    const visited = typeof Storage !== "undefined" && Storage.hasEncyclopediaVisited(entry.id);
    // 販売・課金対応 第3段階: アプリ版・未購入時のみ、課金対象の国・地域に
    // 鍵マークを重ねる。国旗画像・国名・カード自体のクリック領域は一切
        // 変更しない(タップすれば従来どおり詳細画面を開き、本文側の既存の
    // ロックパネル表示に委ねる)
    const lockBadge = (shouldApplyFreeOnlyFilter() && !isEncyclopediaFreeAllowed(entry.id))
      ? `<span class="ency-card-lock" aria-label="完全版で閲覧可能" title="完全版で閲覧可能">🔒</span>`
      : "";
    card.innerHTML = `
      <img class="ency-card-flag" src="${image.src}" alt="${image.alt}" loading="lazy"${ratioStyle}>
      ${visited ? `<span class="ency-card-visited" aria-label="閲覧済み" title="閲覧済み">✓</span>` : ""}
      ${lockBadge}
      <span class="ency-card-name">${entry.name}</span>
      <span class="ency-card-capital">${label}：${value}</span>
    `;
    card.addEventListener("click", () => openDetail(entry.id));
    return card;
  }

  // 世界図鑑トロフィー(No.143〜158)用: 一覧画面の進捗表示
  // (「世界図鑑の探索記録 n / 198」+進捗バー、地域フィルター選択時は
  // その地域の進捗も併記)。対象はCOUNTRIES(198件)のみのため、
  // category==="region"(MAP_ONLY_REGIONS、18件)のタブでは非表示にする
  // (地図専用地域は198件の進捗に含まれないことを明確にするため)。
  // 対応するHTML要素が無い場合(将来の変更・テスト環境等)でも例外を
  // 出さずに安全に何もしない
  function renderProgressSummary() {
    const wrap = $("ency-progress-summary");
    if (!wrap) return;
    if (category !== "country" || typeof Storage === "undefined") {
      wrap.classList.add("hidden");
      return;
    }
    wrap.classList.remove("hidden");
    const visited = Storage.getEncyclopediaVisited();
    const visitedCount = Object.keys(visited).length;
    const total = COUNTRIES.length;
    const pct = total > 0 ? Math.round((visitedCount / total) * 100) : 0;
    $("ency-progress-text").textContent = `世界図鑑の探索記録　${visitedCount} / ${total}`;
    const barFill = $("ency-progress-bar-fill");
    barFill.style.width = `${pct}%`;
    const barTrack = $("ency-progress-bar");
    if (barTrack) barTrack.setAttribute("aria-valuenow", String(pct));

    const regionWrap = $("ency-progress-region");
    if (!regionWrap) return;
    if (regionFilter === "all") {
      regionWrap.classList.add("hidden");
      regionWrap.textContent = "";
      return;
    }
    const idsInRegion = COUNTRIES.filter((c) => c.region === regionFilter).map((c) => c.id);
    const regionVisitedCount = idsInRegion.filter((id) => visited[id] === true).length;
    const regionLabel = (REGION_LABELS[regionFilter] || regionFilter).replace(/^[^\s]+\s*/, "");
    regionWrap.textContent = `${regionLabel}　閲覧済み ${regionVisitedCount} / ${idsInRegion.length}`;
    regionWrap.classList.remove("hidden");
  }

  function renderList() {
    const list = computeList();
    currentListIds = list.map((e) => e.id);

    const grid = $("ency-grid");
    grid.innerHTML = "";
    const frag = document.createDocumentFragment();
    list.forEach((entry) => frag.appendChild(buildCard(entry)));
    grid.appendChild(frag);

    $("ency-empty").classList.toggle("hidden", list.length > 0);
    const total = entriesFor(category).length;
    const freeOnlyActive = freeOnlyFilter && shouldApplyFreeOnlyFilter();
    $("ency-result-count").textContent = searchQuery || regionFilter !== "all" || freeOnlyActive
      ? `${list.length}件 / 全${total}件`
      : `全${total}件`;

    const monetizationBar = $("ency-monetization-bar");
    if (monetizationBar) monetizationBar.classList.toggle("hidden", !shouldApplyFreeOnlyFilter());
    const freeOnlyToggle = $("ency-free-only-toggle");
    if (freeOnlyToggle) {
      freeOnlyToggle.classList.toggle("active", freeOnlyActive);
      freeOnlyToggle.setAttribute("aria-pressed", String(freeOnlyActive));
    }

    renderProgressSummary();
  }

  function setCategory(cat) {
    category = cat;
    $("ency-tab-country").classList.toggle("active", cat === "country");
    $("ency-tab-country").setAttribute("aria-selected", String(cat === "country"));
    $("ency-tab-region").classList.toggle("active", cat === "region");
    $("ency-tab-region").setAttribute("aria-selected", String(cat === "region"));
    renderList();
  }

  // ---------- 地域フィルター(世界地図モードと同じregion値・ラベルを再利用) ----------
  const REGION_ORDER = (typeof MapModule !== "undefined" && MapModule.REGION_ORDER) || ["all"];
  const REGION_LABELS = (typeof MapModule !== "undefined" && MapModule.REGION_LABELS) || { all: "🌍 すべての地域" };

  // 選択肢はrole="option"を持つ<li>とし、キーボード操作はWAI-ARIAの
  // listboxパターン(ロービングtabindex)に沿って実装する。スマホでは
  // 従来どおりタップ(click)で選べる
  function selectRegionOption(region, label) {
    regionFilter = region;
    updateRegionHighlight();
    $("ency-region-btn-label").textContent = label;
    closeRegionList();
    renderList();
  }
  function buildRegionList() {
    const list = $("ency-region-list");
    list.innerHTML = "";
    REGION_ORDER.forEach((region) => {
      const li = document.createElement("li");
      li.className = "ency-region-item";
      li.setAttribute("role", "option");
      li.tabIndex = -1;
      const label = region === "all" ? "🌍 すべての地域" : REGION_LABELS[region];
      li.textContent = label;
      li.dataset.region = region;
      li.addEventListener("click", () => selectRegionOption(region, label));
      li.addEventListener("keydown", (e) => handleRegionItemKeydown(e, region, label));
      list.appendChild(li);
    });
    updateRegionHighlight();
  }
  function updateRegionHighlight() {
    Array.from($("ency-region-list").children).forEach((li) => {
      const isActive = li.dataset.region === regionFilter;
      li.classList.toggle("active", isActive);
      li.setAttribute("aria-selected", String(isActive));
    });
  }
  function regionItems() { return Array.from($("ency-region-list").children); }
  function focusRegionItem(li) {
    regionItems().forEach((item) => { item.tabIndex = item === li ? 0 : -1; });
    li.focus();
  }
  function handleRegionItemKeydown(e, region, label) {
    const items = regionItems();
    const currentIdx = items.indexOf(e.currentTarget);
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      selectRegionOption(region, label);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      focusRegionItem(items[Math.min(currentIdx + 1, items.length - 1)]);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusRegionItem(items[Math.max(currentIdx - 1, 0)]);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusRegionItem(items[0]);
    } else if (e.key === "End") {
      e.preventDefault();
      focusRegionItem(items[items.length - 1]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeRegionList();
      $("ency-region-btn").focus();
    }
  }
  function openRegionList() {
    $("ency-region-list").classList.remove("hidden");
    $("ency-region-btn").setAttribute("aria-expanded", "true");
    const items = regionItems();
    const current = items.find((li) => li.dataset.region === regionFilter) || items[0];
    if (current) focusRegionItem(current);
  }
  function closeRegionList() {
    $("ency-region-list").classList.add("hidden");
    $("ency-region-btn").setAttribute("aria-expanded", "false");
  }
  function toggleRegionList() {
    if ($("ency-region-list").classList.contains("hidden")) openRegionList(); else closeRegionList();
  }

  // 世界図鑑トロフィー(No.143〜158)用: 詳細ページが実際に表示される
  // (=呼び出し元のrenderDetail()でentryが実在すると確定した)瞬間だけを
  // 「閲覧した」と記録する唯一の入口。MAP_ONLY_REGIONS(地図専用地域、
  // 18件)のidはStorage側(COUNTRIES専用の確定id集合)で記録されず常に
  // falseが返るため、ここでカテゴリー判定をする必要はない。
  // currentSessionIsReviewがtrueの間(復習画面から開いた国、前へ/次へでの
  // 移動も含む)は復習記録も同時に行う。新しく記録された事実が1件も無い
  // (単なる再訪問・既に全て記録済み)場合は、無駄な判定を一切走らせない。
  // 判定で新規にトロフィーが獲得された場合の通知は、showDetailScreen()の
  // 直後のshowScreen("screen-encyclopedia-detail")呼び出しが先に完了して
  // 画面が確定した後に出す必要があるため、setTimeoutで1tick遅らせて
  // dispatchする(即時dispatchすると、通知画面に切り替わった直後に
  // showDetailScreen()の残りの処理が詳細画面へ戻してしまい、通知が一瞬で
  // 消えてしまう)
  function recordEncyclopediaVisitFacts(id) {
    if (typeof Storage === "undefined") return;
    // 2026-12 総合品質点検第5段階 追加修正(PROFILE-01B関連): 世界図鑑の
    // 詳細閲覧も世界地図の自由探索と同様、閲覧のみでスコア・ランキングを
    // 伴わないため、別タブでの切替・削除中(stale)でも詳細画面自体は
    // 従来どおり開ける。ただしここでの記録(encyclopedia_visited等)は
    // このタブに固定された保存先へ書き込むため、staleな間(特に自分自身が
    // 削除済みの間)は記録だけを静かに省略し、削除済みプロフィールの
    // キーが書き込みで復活しないようにする(画面の中断・警告表示は行わない)
    if (typeof Storage.isActiveProfileStale === "function" && Storage.isActiveProfileStale()) return;
    let changed = false;
    try {
      if (Storage.recordEncyclopediaVisit(id)) changed = true;
      // 世界図鑑トロフィー追加分(No.259「未知なる領域の探究者」)用。
      // idがMAP_ONLY_REGIONS(地図専用地域)でなければStorage側の確定id
      // 集合チェックで常にfalseになるため、ここでカテゴリー判定は不要
      if (Storage.recordEncyclopediaRegionVisit(id)) changed = true;
      // 世界図鑑トロフィー追加分(No.261「知識の道しるべ」)用
      if (lastOpenFromSearch && Storage.recordEncyclopediaSearchOpened(id)) changed = true;
      if (currentSessionIsReview && Storage.recordEncyclopediaReview(id)) changed = true;
    } catch (e) {
      console.warn("世界図鑑の閲覧記録に失敗しました", e);
      return;
    }
    if (!changed) return;
    try {
      if (typeof TrophyModule === "undefined" || typeof TrophyModule.evaluateEncyclopediaVisit !== "function") return;
      const result = TrophyModule.evaluateEncyclopediaVisit();
      if (result && Array.isArray(result.awardedIds) && result.awardedIds.length) {
        const awardedIds = result.awardedIds;
        setTimeout(() => {
          document.dispatchEvent(new CustomEvent("trophymodule:non-quiz-award", { detail: { ids: awardedIds } }));
        }, 0);
      }
    } catch (e) {
      console.warn("世界図鑑トロフィーの判定に失敗しました", e);
    }
  }

  // イギリスを構成する4つの国(世界図鑑専用)の一覧を組み立てる。
  // js/map-uk-regions.js(UK_CONSTITUENT_REGIONS)をそのまま参照する
  // ことで、世界地図モードの紹介カード(js/map.js)と国名・首都・旗が
  // 食い違わないようにする(どちらも同じデータを表示に使うだけの
  // 単一の情報源)。図鑑側はタップ操作・個別強調・カメラ移動を持たない、
  // 読むだけの一覧でよいため、画像+国名+首都のみを並べる
  function renderUkConstituentsInfo() {
    const grid = $("ency-detail-uk-grid");
    grid.innerHTML = "";
    const defs = typeof UK_CONSTITUENT_REGIONS !== "undefined" ? UK_CONSTITUENT_REGIONS : [];
    defs.forEach((def) => {
      const item = document.createElement("div");
      item.className = "ency-detail-uk-item";
      const flagAlt = def.flagHistorical ? `${def.nameJa}の歴史的な旗(アルスター・バナー)` : `${def.nameJa}の旗`;
      item.innerHTML =
        `<span class="ency-detail-uk-item-row1">` +
        `<img class="ency-detail-uk-flag" src="${def.flag}" alt="${flagAlt}">` +
        `<span class="ency-detail-uk-name">${def.nameJa}</span>` +
        `</span>` +
        `<span class="ency-detail-uk-capital">首都：${def.capitalJa}</span>`;
      grid.appendChild(item);
    });
  }

  // ---------- 詳細画面 ----------
  function renderDetail(id) {
    const entry = entriesFor(category).find((e) => e.id === id) || COUNTRIES.find((e) => e.id === id) || MAP_ONLY_REGIONS.find((e) => e.id === id);
    if (!entry) return;
    currentDetailId = id;
    // 販売・課金対応 第2段階A: 無料対象30か国・地域以外は、完全版未購入
    // (ネイティブ版のみ)の場合、詳細の本文・豆知識・世界遺産等を
    // ロックパネルに差し替える。この判定より前に実績を記録すると、
    // ロック中の国・地域を開いただけで訪問実績が進んでしまうため、
    // 判定結果に応じて記録するかどうかを分ける
    const encyclopediaLocked = !isEncyclopediaFreeAllowed(id) && !EntitlementModule.hasFullVersion();
    if (!encyclopediaLocked) recordEncyclopediaVisitFacts(id);
    // 世界図鑑モード強化(先行実装: アイスランド)。対応データが無い
    // 国・地域ではnullになり、以降の各render関数が自動的に該当
    // セクションを非表示のままにする
    const profile = getProfile(id);
    // 世界図鑑 特別編第1弾: mapOnly===trueかつ拡張regionDetailが登録
    // されている地域(gl/hk/mo/fo/hawaii/guam/curacao/nc/fk)でのみ
    // 専用UIを有効にする。カテゴリー(category変数)だけでは判定しない
    // (地図直リンク・前後移動でも必ずid単位で再判定するため)
    const regionDetail = getRegionDetail(id);
    // 拡張データ登録国・地域に限り、iPad・PC等の十分な表示幅で上部レイアウト
    // (国旗+国名を横並び)・コンテナ幅の拡張を有効にする。共通の
    // チップ/カードへの刷新そのものは198+18件全てに共通のテンプレート
    // だが、幅の拡張は今はまだ内容が少ない未登録国・地域には適用しない
    $("ency-detail-wrap").classList.toggle("ency-has-profile", !!profile);

    const flagImg = $("ency-detail-flag");
    const image = resolveEncyclopediaImage(entry);
    flagImg.src = image.src;
    // flagAlt: 特別編第1弾の地域だけ、地域旗/区旗/州旗/国旗等の区別を
    // altにも反映する(regionDetailが無ければ既定のまま変更しない。
    // sol/cyn/kasはregionDetail側にflagAltを持たないため、常に
    // resolveEncyclopediaImage()のaltが使われる)
    flagImg.alt = (regionDetail && typeof regionDetail.flagAlt === "string" && regionDetail.flagAlt.trim())
      ? regionDetail.flagAlt
      : image.alt;
    // スイス(ch)は公式国旗が正方形のため、図鑑詳細画面の表示に限り正方形補正する。
    // 共有SVG・他画面(国旗クイズ/一覧/プロフィール等)の表示には一切影響しない。
    flagImg.classList.toggle("ency-detail-flag-square", id === "ch");
    // image.ratio指定時のみ既定の4:3枠を上書きする(レターボックス状の余白を
    // 無くす)。flagImgは全ID共通で使い回す単一のDOM要素のため、ratio未指定の
    // 国・地域(kas含む全215件)では、前に開いた別の国・地域のインラインスタイル
    // が残らないよう、ここで必ず明示的にクリアする
    flagImg.style.aspectRatio = image.ratio || "";
    // 画像直下の注記(シアチェン氷河の「独自の旗なし」等)。別の国・地域へ
    // 移動した際に前の注記が残らないよう、該当しない場合は必ず空にして隠す
    const flagCaptionEl = $("ency-detail-flag-caption");
    if (flagCaptionEl) {
      flagCaptionEl.textContent = image.caption || "";
      flagCaptionEl.classList.toggle("hidden", !image.caption);
    }
    $("ency-detail-name").textContent = entry.name;
    $("ency-detail-english").textContent = entry.englishName || "";
    renderCatchphrase(profile);
    renderStatusChip(regionDetail);

    const resolved = resolveCapitalDisplay(entry);
    // administrativeCenter(特別編第1弾): 既存のentry.infoLabel/infoValue
    // (「区分：中国の特別行政区」等)と、候補データのadministrativeCenter
    // (「行政中心：香港」等)は異なる情報だが、gl/fo/nc/fkの4地域は
    // infoLabelが既に「中心都市」で同じ都市名を指しており、両方を
    // 表示すると全く同じ情報が重複する。そのためregionDetailが
    // administrativeCenterを持つ場合は、この首都/行政中心ピルの
    // ラベル・値をadministrativeCenterの内容で上書きする(「地域」ピル・
    // supplementEntriesはそのまま維持する。UI_SPECの「区分との重複を
    // 避ける」を、新規カードを増やさずこのピルの上書きで満たす設計)
    const label = (regionDetail && regionDetail.administrativeCenter && typeof regionDetail.administrativeCenter.label === "string")
      ? regionDetail.administrativeCenter.label
      : resolved.label;
    const value = (regionDetail && regionDetail.administrativeCenter && typeof regionDetail.administrativeCenter.name === "string")
      ? regionDetail.administrativeCenter.name
      : resolved.value;
    const supplementEntries = resolved.supplementEntries;
    $("ency-detail-capital-label").textContent = label;
    $("ency-detail-capital-value").textContent = value;
    const supplementEl = $("ency-detail-supplement");
    supplementEl.innerHTML = "";
    if (supplementEntries.length) {
      supplementEntries.forEach((e) => {
        const li = document.createElement("li");
        li.textContent = `${e.type}：${e.name}`;
        supplementEl.appendChild(li);
      });
      supplementEl.classList.remove("hidden");
    } else {
      supplementEl.classList.add("hidden");
    }
    $("ency-detail-region").textContent = entry.regionJa || "";

    // 前へ/次への有効・無効は、一覧画面自体の状態(currentListIds)ではなく、
    // 今開いている詳細画面専用のdetailListIdsで判定する。地図から開いた
    // 詳細画面は、一覧側のcategory/searchQuery/regionFilterを変更しないため、
    // currentListIdsを参照すると一覧側の条件に対象が無く不整合が起きうる。
    // 販売・課金対応 第2段階A: ロック中の国・地域でも前へ/次へは機能する
    // 必要があるため、この判定とwindow.scrollTo(0,0)は、下記のロック判定
    // (早期return)より前に実行する
    const idx = detailListIds.indexOf(id);
    $("ency-detail-prev").disabled = idx <= 0;
    $("ency-detail-next").disabled = idx < 0 || idx >= detailListIds.length - 1;

    // 一覧から開いた場合だけでなく、「前へ/次へ」で画面を切り替えない場合も
    // 必ず先頭までスクロールを戻す
    window.scrollTo(0, 0);

    // 販売・課金対応 第2段階A: ここまでの基本情報(国旗・国名・首都・地域等、
    // 一覧表示と同程度の情報)は常に表示する。ここから先の本文・豆知識・
    // 世界遺産等(ency-detail-richcontent)だけを、ロック時はパネルに
    // 差し替えて非表示にする
    const richContentWrap = $("ency-detail-richcontent");
    const lockPanel = $("ency-detail-lockpanel");
    if (encyclopediaLocked) {
      if (richContentWrap) richContentWrap.classList.add("hidden");
      if (lockPanel) lockPanel.classList.remove("hidden");
      return;
    }
    if (richContentWrap) richContentWrap.classList.remove("hidden");
    if (lockPanel) lockPanel.classList.add("hidden");
    renderDetailRichContent(id);
  }

  // 販売・課金対応 Stage3 追加点検(S3-03): renderDetail()本来の本文描画
  // (紹介文・豆知識・世界遺産・特別編セクション等、ency-detail-richcontent
  // 配下)を独立関数化したもの。元はrenderDetail()内にインライン展開されて
  // いたが、ロック中に開かれた国・地域(renderDetail()のencyclopediaLocked
  // 分岐でここに到達せずreturnしていたケース)で後から権利が復元された場合、
  // refreshDetailLockState()がロックパネルの出し分けを切り替えるだけで
  // この本文描画を一度も呼んでいなかったため、richContentWrapの中身が
  // 「以前に閲覧した別の国・地域の内容」または「初期状態のまま空」の
  // どちらかに留まり、現在のidと一致しない内容が表示されてしまう不具合が
  // あった。この関数を抽出し、renderDetail()とrefreshDetailLockState()の
  // 両方から同じ経路で呼ぶことで、どちらの経路でもidに対応する正しい本文が
  // 必ず再生成されるようにする(entry・profile・regionDetail・
  // supplementEntriesは、呼び出し元の状態に依存せずこの関数内で自己完結的に
  // 再計算する)
  function renderDetailRichContent(id) {
    const entry = entriesFor(category).find((e) => e.id === id) || COUNTRIES.find((e) => e.id === id) || MAP_ONLY_REGIONS.find((e) => e.id === id);
    if (!entry) return;
    const profile = getProfile(id);
    const regionDetail = getRegionDetail(id);
    const resolved = resolveCapitalDisplay(entry);
    const supplementEntries = resolved.supplementEntries;

    // 国の紹介文: 拡張データ(profile.introduction)があればそちらを
    // 優先する。既存COUNTRIES[id].descriptionは一切変更しない
    // (未登録の197か国・地域は従来どおりdescriptionを表示する)
    const introText = (profile && typeof profile.introduction === "string" && profile.introduction.trim())
      ? profile.introduction
      : (entry.description || "");
    $("ency-detail-desc").textContent = introText;
    // 見出しは既定で「国の紹介」のまま。regionDetailが登録されている
    // 9地域だけ「地域の紹介」に差し替える(通常編198件・未登録の残り
    // 9地域の表示には一切影響しない)
    $("ency-detail-intro-title").textContent = regionDetail ? "地域の紹介" : "国の紹介";

    // 首都クイズで使っている既存のcapitalNote(南アフリカ・ボリビア・
    // ナウル等19件)をそのまま表示する。capitals配列による補足(上の
    // ency-detail-supplement)とは別の情報であることが大半のため、
    // 原則としてどちらも維持する。ただし、国マスター側で明示的に
    // capitalNoteCoveredBySupplement: trueが指定されている国(エスワ
    // ティニのみ、2026-12マージ前レビューで対応)に限り、capitals配列の
    // 補足(例:「王室・立法：ロバンバ」)と内容が完全に重複するため、
    // この緑色の注記を二重表示しない。capitalNote自体は削除しておらず、
    // 首都クイズ(js/app.js)の表示には一切影響しない
    const noteEl = $("ency-detail-note");
    const noteRedundant = !!entry.capitalNoteCoveredBySupplement && supplementEntries.length > 0;
    if (entry.capitalNote && !noteRedundant) {
      noteEl.textContent = entry.capitalNote;
      noteEl.classList.remove("hidden");
    } else {
      noteEl.textContent = "";
      noteEl.classList.add("hidden");
    }

    // 世界図鑑モード強化(先行実装: アイスランド)。5セクションとも、
    // 国を切り替えるたびに必ず呼び出し、前の国の内容が残らないように
    // する(各関数の先頭でinnerHTML/textContentを都度リセットしている)
    renderBasicInfo(profile, id);
    renderFlagMeaning(profile, regionDetail, id);
    renderTrivia(profile);
    renderFoodCulture(profile);
    renderHeritage(profile);

    // 世界図鑑 特別編第1弾の地域専用セクション。regionDetailが無い
    // (=通常編198件・未登録の残り9地域)場合は、各関数が自動的に
    // 全セクションをhiddenへ戻すため、無条件で毎回呼び出す
    renderPoliticalStatus(regionDetail);
    renderHistory(regionDetail);
    renderRegionExtra(regionDetail);

    // イギリスを構成する4つの国(世界図鑑専用)。entry.id==="gb"のときだけ
    // 表示し、他の国・地域では必ず非表示にする
    const ukSection = $("ency-detail-uk-constituents");
    if (entry.id === "gb") {
      renderUkConstituentsInfo();
      ukSection.classList.remove("hidden");
    } else {
      ukSection.classList.add("hidden");
    }
  }

  // 詳細画面を表示する低レベル処理(戻り先・前後移動用リストの設定はしない。
  // 一覧側のスクロール位置(listScrollTop)も更新しない)。一覧からの通常の
  // 遷移(openDetail)・地図からの直接表示(openDetailById)のいずれからも使う
  function showDetailScreen(id) {
    renderDetail(id);
    showScreen("screen-encyclopedia-detail");
  }

  // 一覧のカードクリックなど、通常の経路で開く場合は常に既定の戻り先
  // (図鑑一覧)にリセットする。地図から開かれた詳細画面が「前へ/次へ」で
  // 移動してもこの既定には戻らないよう、goAdjacent()はここを経由しない。
  // 一覧から実際に離れるのはこの経路だけなので、スクロール位置の保存と
  // 前後移動用リスト(detailListIds = 一覧と同じ内容)の設定もここで行う
  function openDetail(id) {
    listScrollTop = document.scrollingElement ? document.scrollingElement.scrollTop : 0;
    detailListIds = currentListIds;
    detailBackLabel = "← 図鑑一覧に戻る";
    detailOnBack = null;
    currentSessionIsReview = false; // 通常の一覧からの表示は常に復習扱いしない
    // 世界図鑑トロフィー(No.261「知識の道しるべ」)用: この時点の検索語が
    // 空でなければ「検索結果から開いた」とみなす(検索しただけ・一覧を
    // 検索語なしで見ているだけではカウントしない)
    lastOpenFromSearch = searchQuery.trim().length > 0;
    $("btn-ency-detail-back").textContent = detailBackLabel;
    showDetailScreen(id);
  }

  function defaultDetailOnBack() {
    // 世界図鑑トロフィー(No.143〜158)用: 詳細画面での閲覧(・地図連携・復習)
    // によって閲覧済みチェックマーク・進捗表示が変わっている可能性がある
    // ため、一覧に戻る際は再描画する。検索文字・カテゴリー・地域フィルターは
    // モジュール内の変数のまま(renderList()はそれらをそのまま使って再計算
    // するだけ)なので、一覧の内容・順序自体は変わらない
    renderList();
    showScreen("screen-encyclopedia-list");
    // スクロール位置は再描画後に復元する(再描画でスクロールがリセットされる
    // ため、スクロール位置の復元はこの後で行う必要がある)
    requestAnimationFrame(() => {
      if (document.scrollingElement) document.scrollingElement.scrollTop = listScrollTop;
    });
  }

  function closeDetail() {
    (detailOnBack || defaultDetailOnBack)();
  }

  // id(198件のCOUNTRIES、または18件のMAP_ONLY_REGIONS)がどちらの
  // カテゴリーに属するかを判定する。世界地図モードからの直接表示
  // (openDetailById)で、正しいタブ・データセットを選ぶために使う
  function categoryForId(id) {
    if (COUNTRIES.some((e) => e.id === id)) return "country";
    if (typeof MAP_ONLY_REGIONS !== "undefined" && MAP_ONLY_REGIONS.some((e) => e.id === id)) return "region";
    return null;
  }

  // 世界地図モードから、あいまい検索ではなく正確なidを指定して詳細画面を
  // 直接開く。元の図鑑一覧の状態(カテゴリー・検索語・地域フィルター・
  // スクロール位置・一覧の描画内容)は一切変更しない。前へ/次へ用の一覧
  // (detailListIds)だけは、現在の一覧条件に対象が含まれていればそれを
  // そのまま使い、含まれていなければ一覧側の状態には触れずに対象の
  // カテゴリー全体(フィルター無し)を独立して計算する
  function openDetailById(id, options) {
    const cat = categoryForId(id);
    if (!cat) {
      console.warn(`世界図鑑に存在しないID「${id}」が指定されました`);
      return;
    }

    let list = computeList();
    if (!list.some((e) => e.id === id)) {
      // 販売・課金対応 Stage3 追加修正(S3-04): 「無料版のみ表示」が有効な
      // 状態でこのフォールバックに入った場合、freeOnlyを明示的に指定し
      // 忘れるとこのcomputeList呼び出しでも同じ絞り込みが適用されてしまい、
      // 今まさに表示しようとしているid自体がこの一覧から漏れてしまう
      // (前へ/次への両方が無効になる不具合の直接原因)。この分岐自体が
      // 「一覧側の絞り込み条件を無視した独立計算」を目的としているため、
      // freeOnlyも明示的に無効化する。一覧画面自体のfreeOnlyFilter(トグル
      // の状態)は変更しないため、戻った際の表示には影響しない
      list = computeList({ category: cat, regionFilter: "all", searchQuery: "", freeOnly: false });
    }
    // 地図上で直接選んだ国は、復習対象かどうかに関わらず常に通常の図鑑の
    // 範囲で開く(呼び出し元から渡されたoptionsにreviewSessionが混ざって
    // いても、ここで明示的にfalseに上書きして無視する)
    openDetailWithList(id, list.map((e) => e.id), Object.assign({}, options, { reviewSession: false }));
  }

  // id(前へ/次への移動対象)の集まりを明示して詳細画面を開く低レベル処理。
  // 一覧側の状態(category/searchQuery/regionFilter/currentListIds/
  // listScrollTop)には一切触れない。世界地図からの再表示(detailListIdsの
  // スナップショットをそのまま引き継ぐ場合、js/app.js参照)や、第3段階A案の
  // 復習リスト(間違えた国・地域だけのid列)から詳細画面を開く場合に使う
  function openDetailWithList(id, listIds, options) {
    ensureInitialized();
    detailListIds = listIds;
    const opts = options || {};
    detailBackLabel = opts.backLabel || "← 図鑑一覧に戻る";
    detailOnBack = opts.onBack || null;
    // 世界図鑑トロフィー(No.156・157「復習」)用: 復習画面(js/review.js)から
    // 開かれた場合のみopts.reviewSessionがtrueになる。それ以外(地図からの
    // 再表示等)はfalsyのため、!!で確実にbooleanへ正規化する
    currentSessionIsReview = !!opts.reviewSession;
    // 地図からの直接表示・復習画面からの表示は、検索結果からの表示では
    // ないため、常に「検索由来ではない」とみなす
    lastOpenFromSearch = false;
    $("btn-ency-detail-back").textContent = detailBackLabel;
    showDetailScreen(id);
  }

  // idの集まり(例: 復習リストの対象)を、図鑑の一覧と同じ検索・地域
  // フィルター・五十音順ロジックで絞り込んで返す。一覧側の状態
  // (category/searchQuery/regionFilter)には一切触れない、副作用の無い
  // 関数。第3段階A案の復習リスト画面から、既存の検索・並び替えロジックを
  // 再利用するために公開する
  function filterAndSortByIds(ids, options) {
    const opts = options || {};
    const query = opts.query || "";
    const filter = opts.regionFilter || "all";
    const normalizedQuery = query ? normalizeForSearch(query) : "";
    const entryById = new Map(COUNTRIES.concat(typeof MAP_ONLY_REGIONS !== "undefined" ? MAP_ONLY_REGIONS : []).map((e) => [e.id, e]));
    const pool = ids
      .map((id) => entryById.get(id))
      .filter((e) => e && (filter === "all" || e.region === filter) && matchesSearch(e, normalizedQuery));
    return pool.slice().sort((a, b) => collator.compare(getYomigana(a.id), getYomigana(b.id)));
  }

  function goAdjacent(delta) {
    const idx = detailListIds.indexOf(currentDetailId);
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= detailListIds.length) return;
    renderDetail(detailListIds[nextIdx]);
  }

  // ---------- 初期化 ----------
  // 216件分のカードDOM構築は負荷が小さくないため、国旗クイズ等で遊ぶだけの
  // 利用者には一切コストをかけないよう、実際に図鑑を開いたタイミングで
  // 初めて構築する(世界地図モードのensureReady()と同じ遅延初期化の考え方)
  function ensureInitialized() {
    if (!initialized) {
      initialized = true;
      buildRegionList();
      setCategory("country");
    }
  }

  function open() {
    ensureInitialized();
  }

  function initEvents() {
    $("ency-tab-country").addEventListener("click", () => setCategory("country"));
    $("ency-tab-region").addEventListener("click", () => setCategory("region"));

    // 販売・課金対応 第3段階: 「無料版のみ表示」トグル。既存のcategory/
    // regionFilter/searchQuery/履歴(currentListIds等)には一切触れず、
    // renderList()の再描画だけで反映する
    const freeOnlyToggleBtn = $("ency-free-only-toggle");
    if (freeOnlyToggleBtn) {
      freeOnlyToggleBtn.addEventListener("click", () => {
        freeOnlyFilter = !freeOnlyFilter;
        renderList();
      });
    }

    $("ency-detail-map-btn").addEventListener("click", () => {
      if (!currentDetailId) return;
      // detailListIdsのスナップショットも一緒に渡す。地図から戻ってきた
      // ときに、この詳細画面がどの範囲(通常の図鑑一覧、または復習リスト
      // などの一部)で前へ/次へを行っていたかを正しく引き継ぐため
      document.dispatchEvent(
        new CustomEvent("encyclopediamodule:view-on-map", {
          detail: { id: currentDetailId, listIds: detailListIds.slice(), isReview: currentSessionIsReview },
        })
      );
    });

    $("ency-search-input").addEventListener("input", (e) => {
      searchQuery = e.target.value;
      $("ency-search-clear").classList.toggle("hidden", searchQuery.length === 0);
      renderList();
    });
    $("ency-search-clear").addEventListener("click", () => {
      searchQuery = "";
      $("ency-search-input").value = "";
      $("ency-search-clear").classList.add("hidden");
      $("ency-search-input").focus();
      renderList();
    });

    $("ency-region-btn").addEventListener("click", toggleRegionList);

    $("btn-ency-detail-back").addEventListener("click", closeDetail);
    $("ency-detail-prev").addEventListener("click", () => goAdjacent(-1));
    $("ency-detail-next").addEventListener("click", () => goAdjacent(1));
  }

  // 販売・課金対応 Stage3 追加修正(S3-03): 詳細画面を開いたまま権利が
  // 変化した場合に、本文のロック/解除状態だけをその場で切り替える。
  // renderDetail(id)を丸ごと呼び直すと、前へ/次への有効・無効判定・
  // window.scrollTo(0,0)まで毎回発生してしまうため、それらは行わない
  // 専用関数とする。ただし本文(ency-detail-richcontent)自体は、ロック中に
  // 開かれて一度も描画されていない可能性があるため、解除時は必ず
  // renderDetailRichContent(id)で現在のidに対応する内容を再生成する
  // (Stage3追加点検での修正: 以前はhiddenの切替のみ行っており、無料国
  // 閲覧後に有料国を開いて復元した場合などに、前に開いていた別の国の
  // 内容がそのまま表示される、または初期状態のまま空になる不具合があった)
  function refreshDetailLockState() {
    if (!currentDetailId) return;
    const id = currentDetailId;
    const richContentWrap = $("ency-detail-richcontent");
    const lockPanel = $("ency-detail-lockpanel");
    if (!richContentWrap || !lockPanel) return;
    const nowLocked = !isEncyclopediaFreeAllowed(id) && !EntitlementModule.hasFullVersion();
    if (nowLocked) {
      richContentWrap.classList.add("hidden");
      lockPanel.classList.remove("hidden");
      return;
    }
    richContentWrap.classList.remove("hidden");
    lockPanel.classList.add("hidden");
    renderDetailRichContent(id);
    // ロック中は閲覧実績を記録していないため、権利復元でロックが解除され、
    // 本文が実際に見えるようになった時点で初めて記録する(renderDetail()の
    // 既存方針「ロック中は記録しない」と整合させる)。lastOpenFromSearch・
    // currentSessionIsReviewはこの詳細セッションを開いた時点のまま変えない
    recordEncyclopediaVisitFacts(id);
  }

  // 販売・課金対応 Stage3 追加修正(S3-01): 権利変更時の共通UI更新機構
  // (js/app.js)から、現在アクティブな画面idを渡して呼ばれる。図鑑一覧
  // 表示中は無料版のみ表示バナー・絞り込み結果を再計算し(renderList()は
  // グリッドの中身を作り直すだけでscrollTopには触れない)、詳細画面表示中は
  // 本文のロック/解除状態だけを切り替える。それ以外の画面では何もしない
  function refreshEntitlementUI(activeScreenId) {
    if (!initialized) return;
    if (activeScreenId === "screen-encyclopedia-list") {
      renderList();
    } else if (activeScreenId === "screen-encyclopedia-detail") {
      refreshDetailLockState();
    }
  }

  return {
    open, initEvents, openDetailById, openDetailWithList, filterAndSortByIds,
    refreshEntitlementUI,
    // 以下2つはテスト専用(*ForTest)。面積表示統一仕様の境界値・異常値を
    // 本番データに存在しない値(1km²未満、日本と同じ面積等)も含めて
    // 直接検証するためのアクセサで、本番の描画コードからは呼ばない
    formatAreaDisplayForTest: formatAreaDisplay,
    formatAreaRatioForTest: formatAreaRatio,
  };
})();

document.addEventListener("DOMContentLoaded", () => EncyclopediaModule.initEvents());
