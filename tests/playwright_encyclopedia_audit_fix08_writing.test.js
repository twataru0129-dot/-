// ==========================================================
// 世界図鑑・全216件 総合品質点検 修正第8弾(掲載文章・重複・読みやすさ)。
//
// patch.json(profilesドキュメント25操作+metadataドキュメント25操作、
// 22か国: at,bj,bo,bw,cn,es,fi,gn,id,jm,kn,lk,ly,ma,mk,my,py,sc,se,sm,sr,zw)
// が、js/encyclopedia-profiles.js(ENCYCLOPEDIA_PROFILES)上の実データと
// 独立期待値(writing_expectations.json、本ラウンド実装前に固定した216件
// 分のうち、修正対象22か国+代表6か国分だけをここに埋め込み)に一致する
// ことを、実際の詳細画面DOMで検証する。期待値をレンダラーから再生成する
// ことはしない。
//
// 実行方法: node tests/playwright_encyclopedia_audit_fix08_writing.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp" };

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]);
      if (p === "/") p = "/index.html";
      const full = path.join(ROOT, p);
      fs.readFile(full, (err, data) => {
        if (err) { res.writeHead(404); res.end("not found"); return; }
        res.writeHead(200, { "Content-Type": MIME[path.extname(full)] || "application/octet-stream" });
        res.end(data);
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

// --- 独立期待値(writing_expectations.jsonの該当部分をそのまま埋め込み) ---
const FIXTURE = {
  "profiles": {
    "at": {
      "catchphrase": "音楽とアルプスが彩る国",
      "introduction": "ヨーロッパ中央部の内陸国。アルプスの山々と、宮殿や音楽文化が息づく街並みが魅力。",
      "trivia": [
        "首都ウィーンにはIAEAなどの国際機関が置かれています。",
        "ザルツブルクの歴史地区は音楽家モーツァルトゆかりの街として知られています。"
      ],
      "foodCulture": "ウィーナー・シュニッツェルは薄く伸ばした子牛肉に衣をつけて揚げ焼きにする料理。ザッハトルテはチョコレート生地にアンズジャムを挟み、チョコレートで表面を覆ったウィーンのケーキ。",
      "heritageSites": [
        {
          "name": "シェーンブルン宮殿と庭園",
          "description": "ハプスブルク家の華やかな宮殿と庭園です。",
          "illustrationId": null
        },
        {
          "name": "ザルツブルク市街の歴史地区",
          "description": "バロック建築などが残る歴史ある街並みです。",
          "illustrationId": null
        },
        {
          "name": "ハルシュタット=ダッハシュタイン/ザルツカンマーグートの文化的景観",
          "description": "湖と山、長い製塩の歴史がつくり上げた景観です。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "bj": {
      "catchphrase": "王国の歴史と伝統文化が息づく国",
      "introduction": "西アフリカのギニア湾沿岸に位置する国。南部の海岸から北部のサバンナまで、多様な自然や信仰・文化が見られます。",
      "trivia": [
        "かつて国名はダホメでした。",
        "緑・黄・赤は汎アフリカ色として知られます。ベナンでは1975年に別の旗へ変更され、1990年に現在の三色旗が復活しました。"
      ],
      "foodCulture": "アカサ：発酵させたトウモロコシの生地を葉で包む料理。魚や唐辛子のソースなどと食べます。南部ではトウモロコシ、北部ではヤムイモや雑穀を使う料理がよく見られます。",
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
      "heritageStatus": "listed"
    },
    "bo": {
      "catchphrase": "天空の塩原とアンデスの多民族国家",
      "introduction": "アンデス山脈の高地からアマゾン流域の低地まで広がる内陸国。憲法上の首都はスクレで、政府・議会の主な所在地はラパス。",
      "trivia": [
        "ウユニ塩原は雨季に薄く水が張ると、鏡のように空を映すことがある。",
        "ポトシは銀の採掘によって栄え、世界遺産に登録されている。"
      ],
      "foodCulture": "サルテーニャは肉などの具を包んで焼くパイ。高地ではジャガイモやキヌアも食材として親しまれている。",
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
      "heritageStatus": "listed"
    },
    "bw": {
      "catchphrase": "水と野生動物が輝く、ダイヤモンドの国",
      "introduction": "アフリカ南部の内陸国。乾燥したカラハリ地域と、豊かな水をたたえるオカバンゴ・デルタが広がる。",
      "trivia": [
        "通貨のプラはツワナ語で「雨」を意味する。乾燥した土地では雨が大切な恵みとなる。",
        "オカバンゴ川は海に達せず、カラハリ地域の内陸に大きな湿地をつくる。",
        "ダイヤモンド産業は経済を支える重要な産業の一つ。"
      ],
      "foodCulture": "セスワは牛肉を柔らかく煮てからたたきほぐす料理。穀物粉を煮た主食などと合わせ、祝い事でも食べられる。",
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
      "heritageStatus": "listed"
    },
    "cn": {
      "catchphrase": "悠久の歴史と多彩な文化が広がる大国",
      "introduction": "東アジアに位置し、高山、砂漠、大河、沿岸部の都市など多様な地形を持つ。長い歴史の中で文字、思想、工芸、食文化が発展した。",
      "trivia": [
        "2012年の政府調査で、万里の長城の全長は21,196.18kmと発表された。歴代の城壁・防御施設をすべて合わせた数値である。",
        "兵馬俑は1974年、井戸を掘っていた農民によって偶然発見されたとされる。",
        "古代中国の羅針盤・火薬・製紙・印刷術は「四大発明」と呼ばれ、世界の科学技術史に大きな影響を与えたとされる。"
      ],
      "foodCulture": "北京ダックは焼いたアヒルの皮や肉を薄い皮などで包んで食べる料理。タンフールー（糖葫芦）はサンザシなどの果物を串に刺し、砂糖の飴で包んだ菓子。麻婆豆腐は豆腐やひき肉を辛いソースで煮る四川料理。",
      "heritageSites": [
        {
          "name": "万里の長城",
          "description": "歴代王朝が築いた城壁や防御施設の大規模な遺構。",
          "illustrationId": null
        },
        {
          "name": "秦の始皇帝陵",
          "description": "中国を統一した秦の始皇帝の陵墓。兵馬俑で知られる。",
          "illustrationId": null
        },
        {
          "name": "北京と瀋陽の明・清王朝皇宮",
          "description": "北京の紫禁城と瀋陽の皇宮が伝える明・清の宮廷文化。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "es": {
      "catchphrase": "多彩な文化が交わるイベリアの国",
      "introduction": "イベリア半島の大部分を占め、地中海と大西洋に面する。地域ごとに言語や食文化、建築の特色があり、島々にも多様な自然が広がる。",
      "trivia": [
        "バレンシア州ではバレンシア語、バスク州ではバスク語なども公用語として使われる。地域によって言葉が異なる。",
        "バルセロナのサグラダ・ファミリアは1882年に建設が始まった。世界遺産に含まれるのは降誕のファサードと地下聖堂である。",
        "スペイン領のカナリア諸島はアフリカ北西岸沖の大西洋にあり、ヨーロッパ本土から離れている。"
      ],
      "foodCulture": "パエリアはバレンシア発祥の米料理。伝統的なバレンシア風には鶏肉やウサギ肉、豆類を使い、魚介を使う種類もある。トルティージャはジャガイモと卵を使った厚焼きオムレツ。ガスパチョはトマトなどの野菜で作る冷たいスープ。",
      "heritageSites": [
        {
          "name": "グラナダのアルハンブラ、ヘネラリーフェ、アルバイシン",
          "description": "イスラム王朝時代の宮殿や庭園、歴史地区。",
          "illustrationId": null
        },
        {
          "name": "アントニ・ガウディの作品群",
          "description": "サグラダ・ファミリアの降誕のファサードと地下聖堂など、独創的な建築群。",
          "illustrationId": null
        },
        {
          "name": "テイデ国立公園",
          "description": "カナリア諸島にある火山と溶岩地形が特徴の公園。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "fi": {
      "catchphrase": "森と湖、サウナのある北欧の暮らし",
      "introduction": "北ヨーロッパに位置し、森林と湖が広がる。北部ラップランドでは季節によってオーロラが見られる。自然と身近に暮らす文化やデザインでも知られる。",
      "trivia": [
        "サウナ文化は2020年にUNESCO無形文化遺産に登録された。",
        "北部では夏に太陽が沈まない白夜が見られる。",
        "ムーミンの作者トーベ・ヤンソンはヘルシンキ生まれ。ムーミンの原作はスウェーデン語で書かれた。"
      ],
      "foodCulture": "カレリアパイ：ライ麦生地に米のおかゆなどを詰めた伝統食。サーモンのスープも親しまれている。",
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
      "heritageStatus": "listed"
    },
    "gn": {
      "catchphrase": "西アフリカの川を育む高原の国",
      "introduction": "西アフリカの大西洋岸にあり、内陸にフータ・ジャロン高原が広がる。多くの河川の源流域を持ち、森林や山地には多様な生物が暮らす。",
      "trivia": [
        "フータ・ジャロン高原には、ガンビア川などの源流がある。",
        "ボーキサイトはアルミニウムの原料となる鉱石で、ギニアの重要な鉱産物である。",
        "国名が似ているギニアビサウ、赤道ギニア、パプアニューギニアとは、いずれも異なる国である。"
      ],
      "foodCulture": "ご飯とソース(米は主要な主食で、肉や魚を使うほか、落花生や葉野菜などのソースを添えて食べる)、フォニオ(西アフリカの小粒の穀物。フータ・ジャロン高原でも栽培され、蒸して肉や野菜のソースと食べる)。",
      "heritageSites": [
        {
          "name": "ニンバ山厳正自然保護区",
          "description": "コートジボワールと共有する山岳生態系。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "id": {
      "catchphrase": "島々がつなぐ多彩な自然と文化",
      "introduction": "東南アジアの島々からなる国。多様な民族や文化があり、古くから海上交易が発展しました。",
      "trivia": [
        "インドネシア政府統計(2024年)によると、国内の島の数は約17,001とされています。",
        "2022年に新首都ヌサンタラへの移転を定める法律が制定されました。2026年5月の憲法裁判所の判断により、大統領令による正式な移転が行われるまではジャカルタが引き続き首都としての地位を持つとされています。"
      ],
      "foodCulture": "ルンダン（香辛料を使った肉料理）が親しまれています。",
      "heritageSites": [
        {
          "name": "コモド国立公園",
          "description": "大型のトカゲ、コモドオオトカゲが暮らす島々です。",
          "illustrationId": null
        },
        {
          "name": "ボロブドゥール寺院遺跡群",
          "description": "9世紀ごろに建てられた、仏教の石造寺院遺跡です。",
          "illustrationId": null
        },
        {
          "name": "プランバナン寺院遺跡群",
          "description": "10世紀ごろに建てられた、ヒンドゥー教の寺院遺跡群です。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "jm": {
      "catchphrase": "音楽と疾走する風、カリブの島",
      "introduction": "カリブ海の島国。海岸と緑豊かな山地に恵まれ、レゲエ音楽や陸上競技を通して世界に独自の文化を発信している。1962年にイギリスから独立した。",
      "trivia": [
        "赤・白・青のいずれも使わない国旗として知られる。",
        "レゲエはジャマイカで発展し、2018年にUNESCO無形文化遺産に登録された。",
        "ブルーマウンテン地域では香り高いコーヒーが栽培される。"
      ],
      "foodCulture": "ジャークチキンは唐辛子やオールスパイスなどで味付けした鶏肉を焼く料理。アキー・アンド・ソルトフィッシュはアキーの熟した果実の食用部分と塩漬けのタラなどを調理する、ジャマイカの代表的な国民食。",
      "heritageSites": [
        {
          "name": "ブルー・アンド・ジョン・クロウ・マウンテンズ",
          "description": "固有の動植物が暮らす山地と、自由を求めて移住したマルーンの人々の歴史が評価された複合遺産。",
          "illustrationId": null
        },
        {
          "name": "17世紀のポート・ロイヤルの考古遺跡群",
          "description": "17世紀に栄えた港町の遺跡。1692年の地震で一部が海中に沈み、当時の暮らしを伝える。2025年登録。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "kn": {
      "catchphrase": "二つの島に輝く、希望と自由の星",
      "introduction": "カリブ海東部に浮かぶセントクリストファー島(セントキッツ島)とネービス島からなる連邦国家。火山の山々と海に囲まれ、サトウキビ栽培の歴史を持つ。1983年に英国から独立した。",
      "trivia": [
        "面積・人口ともに、南北アメリカ大陸で最も小さな主権国家とされる。",
        "サトウキビ産業は長く経済を支えたが、セントキッツ島では2005年に製糖産業が終了した。",
        "ネービス島には独自の島政府がある。"
      ],
      "foodCulture": "ソルトフィッシュの煮込みと付け合わせは、塩漬け魚の煮込みに、味付けしたパンノキの実、プランテン、ココナッツ団子を添える国民料理。ゴート・ウォーターはヤギ肉を香辛料などとじっくり煮込む伝統的な料理。",
      "heritageSites": [
        {
          "name": "ブリムストーン・ヒル要塞国立公園",
          "description": "海を見渡す丘に築かれた植民地時代の要塞。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "lk": {
      "catchphrase": "紅茶と古代都市が彩るインド洋の島",
      "introduction": "インドの南東に位置する島国。中央部には高地が広がり、紅茶の栽培が盛んで、古代王国の遺跡や仏教文化も受け継がれている。",
      "trivia": [
        "1972年に国名がセイロンからスリランカになったが、セイロンという名前は現在も紅茶に使われている。",
        "スリジャヤワルダナプラコッテには国会がある。",
        "スリランカでは日本と同じように車が道路の左側を走る。"
      ],
      "foodCulture": "ライス・アンド・カリーは米と複数のカレーや副菜を組み合わせた食事。ホッパーは米粉などの生地を器のような形に焼いた料理。コットゥ・ロティは刻んだロティを野菜や卵などと鉄板で炒める料理。",
      "heritageSites": [
        {
          "name": "古代都市シーギリヤ",
          "description": "巨大な岩山の頂上に王宮跡が残る遺跡。",
          "illustrationId": null
        },
        {
          "name": "聖地キャンディ",
          "description": "仏歯寺を中心に発展した歴史ある仏教の聖地。",
          "illustrationId": null
        },
        {
          "name": "スリランカの中央高地",
          "description": "山地林と固有の動植物が残る高地の自然遺産。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "ly": {
      "catchphrase": "サハラと地中海に残る古代の記憶",
      "introduction": "北アフリカの地中海沿岸に位置し、国土の多くは乾燥した砂漠地帯。沿岸には古代都市の遺跡が残る。",
      "trivia": [
        "石油関連産業が主要産業である。",
        "サハラのオアシスに発展した町ガダーミスの伝統的な建物には、暑さを避ける工夫が見られる。"
      ],
      "foodCulture": "バジンは大麦粉を水と塩で練り煮して作る、かための生地の料理。クスクスは小麦の粒を蒸し、肉や野菜などを合わせる、北アフリカで広く受け継がれてきた料理。",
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
      "heritageStatus": "listed"
    },
    "ma": {
      "catchphrase": "アトラスの山々と迷宮の街",
      "introduction": "アフリカ北西部にあり、大西洋と地中海に面する。アトラス山脈や乾燥地、歴史ある旧市街が広がる。アラブ文化とアマジク文化などが重なり合う。",
      "trivia": [
        "ジブラルタル海峡の向こうにはヨーロッパがある。",
        "リン鉱石の採掘が主要産業の一つで、肥料などの原料に使われる。"
      ],
      "foodCulture": "クスクスは細かな小麦の粒を蒸し、野菜などと食べる料理で、モロッコなど北アフリカ4か国の製法や食習慣が2020年に無形文化遺産に登録された。タジンは円すい形のふたを持つ鍋で肉や野菜などをじっくり煮る料理で、鍋の名前でもある。",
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
      "heritageStatus": "listed"
    },
    "mk": {
      "catchphrase": "自由の太陽と湖が輝くバルカンの国",
      "introduction": "バルカン半島の内陸に位置する山がちな国。アルバニアと共有するオフリド湖には豊かな自然が残り、周辺の街には教会などの歴史的建築物がある。",
      "trivia": [
        "海のない国で、五つの国・地域と接している。",
        "「マザー・テレサ」として知られる修道女は、現在の首都スコピエで生まれた。",
        "2019年に、憲法上の国名を北マケドニア共和国へ変更した。"
      ],
      "foodCulture": "タフチェ・グラフチェ(豆を土鍋などで焼き上げる料理)、アイヴァル(焼いた赤パプリカを中心に作るペーストで、パンなどと一緒に食べる。バルカン各地でも親しまれる)。",
      "heritageSites": [
        {
          "name": "オフリド地域の自然・文化遺産",
          "description": "湖と歴史的な街並みを含むアルバニアとの共有遺産。",
          "illustrationId": null
        },
        {
          "name": "カルパティア山脈などの古代・原生ブナ林",
          "description": "欧州の複数国が共有する遺産で、北マケドニアの構成資産は2021年に追加された。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "my": {
      "catchphrase": "熱帯の森と多文化が交差する国",
      "introduction": "マレー半島南部とボルネオ島北部にまたがる連邦国家。多様な民族・言語・食文化が共存し、熱帯雨林と近代都市が広がる。",
      "trivia": [
        "マレー半島側とボルネオ島側は南シナ海を隔てている。",
        "クアラルンプールのペトロナス・ツインタワーは、どちらの塔も地上88階建て。"
      ],
      "foodCulture": "ナシレマはココナッツミルクで炊いた米に辛いソースや小魚などを添える料理。サテーは串焼き、ラクサは地域によって味付けが異なる麺料理。",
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
      "heritageStatus": "listed"
    },
    "py": {
      "catchphrase": "二つの言語と大河がつなぐ内陸国",
      "introduction": "南アメリカの中央部に位置する内陸国です。パラグアイ川が国土を流れ、東部の農地と西部のチャコ地方に異なる自然が広がっています。",
      "trivia": [
        "ブラジルとの国境のパラナ川に両国共同で建設したイタイプダムは、世界有数の水力発電所です。2025年の年間発電量は約7.29万GWhに達し、同発電所はパラグアイの消費電力の9割近くをまかなっています。",
        "繊細なレース編み「ニャンドゥティ」は2019年、パラグアイ文化省(国家文化事務局)の決議第497号により国家無形文化遺産に指定されました。",
        "日本からの移住者も農業の発展に貢献してきました。"
      ],
      "foodCulture": "ソパ・パラグアージャは、スープという名前ながらトウモロコシ粉やチーズなどを使った焼き料理です。冷たいマテ茶のテレレにまつわる伝統は、2020年にUNESCO無形文化遺産に登録されました。",
      "heritageSites": [
        {
          "name": "ラ・サンティシマ・トリニダード・デ・パラナとヘスース・デ・タバランゲのイエズス会伝道施設群",
          "description": "17～18世紀に築かれたイエズス会の伝道施設で、先住民グアラニーの人々と宣教師の歴史を伝えています。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "sc": {
      "catchphrase": "五色の旗が彩るインド洋の島々",
      "introduction": "インド洋西部に点在する島国。独自の動植物や海洋生態系で知られる。",
      "trivia": [
        "セーシェル固有のヤシ、ココ・デ・メールは植物の中でも最大級の種子を作る。",
        "アルダブラ環礁には多数の野生のアルダブラゾウガメが暮らしている。",
        "中心部の島々には花こう岩でできた島が多く、外側には低いサンゴ礁の島々が点在する。"
      ],
      "foodCulture": "プワソン・グリエ(新鮮な魚を香辛料などで味付けして焼くクレオール料理)、カリ・ズーリット(タコをココナッツミルクと香辛料で煮込むカレー)。",
      "heritageSites": [
        {
          "name": "アルダブラ環礁",
          "description": "巨大な環礁にアルダブラゾウガメなどが暮らす。",
          "illustrationId": null
        },
        {
          "name": "ヴァレ・ド・メ自然保護区",
          "description": "固有のヤシであるココ・デ・メールなどが生育する森。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "se": {
      "catchphrase": "森と湖、北欧の暮らしが息づく国",
      "introduction": "北ヨーロッパのスカンディナビア半島に広がり、森林や湖が豊か。南部と北部では季節の日照時間に大きな違いがあり、デザインやものづくりでも知られる。",
      "trivia": [
        "フィーカはコーヒーなどを飲みながら人と交流する休憩の習慣。シナモンパンは定番のお供で、10月4日にはシナモンパンの日もある。",
        "ノーベル賞の授賞式は主にストックホルムで行われるが、平和賞だけはノルウェーのオスロで行われる。",
        "北極圏より北の地域では夏の一定期間、真夜中にも太陽が沈まない。"
      ],
      "foodCulture": "ショットブッラルはミートボールにマッシュポテトやリンゴンベリー（コケモモ）のジャムを添える料理。カネルブッレはシナモンを使った甘いパン。",
      "heritageSites": [
        {
          "name": "ドロットニングホルムの王領地",
          "description": "宮殿と庭園、劇場などを含む王室ゆかりの建築群。",
          "illustrationId": null
        },
        {
          "name": "ヴィスビューのハンザ同盟都市",
          "description": "バルト海交易で栄えた中世の城壁都市。",
          "illustrationId": null
        },
        {
          "name": "ラポニア地域",
          "description": "北極圏の自然と先住民族サーミのトナカイ放牧文化が共存する地域。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "sm": {
      "catchphrase": "山の上に続く、小さな自由の共和国",
      "introduction": "イタリアに囲まれた小さな内陸国。ティターノ山の城塞と歴史ある街並みが特徴で、古くから共和制と独立を守ってきた国として知られる。",
      "trivia": [
        "建国の伝承では、301年に石工マリーノが共同体を築いたとされる。",
        "国を代表する元首「執政」は同時に2人。任期は半年で、定期的に交代する。",
        "面積は約61km²で、東京都世田谷区と同程度。イタリアに囲まれているが、独立した国である。"
      ],
      "foodCulture": "ピアディーナは薄いパンにチーズや肉などを挟む、周辺のイタリア地方とも共通する料理。トルタ・トレ・モンティは円形のウエハースにココアとヘーゼルナッツのクリームを重ねた菓子。名前は三つの山にちなむ。",
      "heritageSites": [
        {
          "name": "サンマリノ歴史地区とティターノ山",
          "description": "山上の城塞、塔、歴史的な街並みが小さな共和国の歩みを伝える。2008年登録。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "sr": {
      "catchphrase": "熱帯雨林と多文化が出会う南米の国",
      "introduction": "南アメリカ北東部の大西洋沿岸にあり、内陸には広大な熱帯雨林が広がる。アフリカ、アジア、先住民族など多様な文化が共存している。",
      "trivia": [
        "スリナムは南アメリカの独立国で唯一、オランダ語を公用語とする。",
        "インドネシアのジャワ島から渡った人々の子孫が暮らし、スープや麺料理などにジャワ系の食文化が受け継がれている。"
      ],
      "foodCulture": "ロティは薄いパンにカレー味の肉や豆、ジャガイモなどを添える料理。ポムはタヨー（食用の根茎）をすりおろし、鶏肉などと焼くオーブン料理。サオトはジャワ系の食文化に由来する鶏肉などのスープ。",
      "heritageSites": [
        {
          "name": "パラマリボ歴史地区",
          "description": "ヨーロッパと現地の建築文化が融合した木造建築の歴史地区。",
          "illustrationId": null
        },
        {
          "name": "中央スリナム自然保護区",
          "description": "熱帯雨林と豊かな生物多様性を守る広大な保護区。",
          "illustrationId": null
        },
        {
          "name": "ヨーデンサヴァンネ考古遺跡",
          "description": "ユダヤ人の歴史的な居住地と墓地の遺跡。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "zw": {
      "catchphrase": "石の都が語る、アフリカの王国",
      "introduction": "アフリカ南部の内陸国。高原やサバンナが広がり、壮大な滝や野生動物、石造りの古代都市の遺跡で知られる。",
      "trivia": [
        "国名はショナ語の石の家に関わる言葉に由来するとされる。",
        "ビクトリアの滝はザンビアと共有する世界遺産。",
        "2024年に新通貨ジンバブエ・ゴールド(ZiG、コードZWG)が導入された。米ドルなども使われる複数通貨制度がある。"
      ],
      "foodCulture": "サザ(トウモロコシの粉を練った主食。野菜や肉の煮込みと一緒に食べる)。",
      "heritageSites": [
        {
          "name": "グレート・ジンバブエ国立遺跡",
          "description": "石を積み上げた大規模な建造物が、中世の王国の繁栄を伝える。",
          "illustrationId": null
        },
        {
          "name": "マトボの丘群",
          "description": "特徴的な岩山や岩絵があり、人々と自然の長い関わりを示す。",
          "illustrationId": null
        },
        {
          "name": "マナ・プールズ国立公園、サピとチュウォレのサファリ地域",
          "description": "ザンベジ川沿いにゾウやカバなど多くの野生動物が暮らす。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "jp": {
      "catchphrase": "四季と伝統、先端技術が交わる島国",
      "introduction": "東アジアの太平洋に位置する島国。本州・北海道・九州・四国を中心に多くの島から成り、山地や火山が多い。地域ごとに異なる食や祭りの文化がある。",
      "trivia": [
        "国土地理院が2023年に公表した集計では、日本の島は14,125島。地図の精度向上で従来の集計が見直された。",
        "1964年に東海道新幹線が開業し、高速鉄道の発展に大きな影響を与えた。",
        "和食は2013年にユネスコ無形文化遺産に登録された。建物や自然を対象とする世界遺産とは別の制度。"
      ],
      "foodCulture": "寿司(酢飯と魚介類などを組み合わせる料理。握り、巻き寿司など多彩な形がある)、そば(そば粉を使った麺料理。冷たいざるそばや温かいかけそばなどがある)。",
      "heritageSites": [
        {
          "name": "富士山―信仰の対象と芸術の源泉",
          "description": "山への信仰や絵画などの文化を伝える。文化遺産。",
          "illustrationId": null
        },
        {
          "name": "姫路城",
          "description": "白い城壁と優美な姿で知られる近世の城郭。",
          "illustrationId": null
        },
        {
          "name": "屋久島",
          "description": "多雨の山地に樹齢の長いスギなどの森林が広がる。",
          "illustrationId": null
        }
      ],
      "heritageStatus": "listed"
    },
    "za": {
      "catchphrase": "多様な文化が交わる、アフリカ大陸南端の国",
      "introduction": "アフリカ大陸南部に位置し、大西洋とインド洋に面する。草原や山地、多様な生物が暮らす自然が広がる。多様な言語や文化を持つ人々が生活している。",
      "trivia": [
        "行政の中心はプレトリア、立法の中心はケープタウン、伝統的な司法の中心はブルームフォンテーン。",
        "1994年の全人種参加の総選挙の日に現在の国旗が初めて使われた。",
        "2023年に南アフリカ手話が第12の公用語となった。"
      ],
      "foodCulture": "ボボティーは香辛料で味付けしたひき肉に卵液をかけて焼く料理。ビルトンは肉を味付けして乾燥させた食品。ブライは肉などを屋外で焼いて楽しむ食文化。",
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
      "heritageStatus": "listed"
    },
    "gq": {
      "catchphrase": "大陸と島々がつながる熱帯の国",
      "introduction": "アフリカ中西部のギニア湾に面し、大陸部とビオコ島などの島々から成る。2026年には大陸部のシウダ・デ・ラ・パスが新首都となった。",
      "trivia": [
        "大陸部にあるモンテ・アレン国立公園は国内最大級の熱帯雨林保護区で、ニシローランドゴリラやチンパンジーといった希少な野生動物が生息している。",
        "赤道ギニアは、アフリカの独立国の中でスペイン語を公用語とする珍しい国。かつてスペインの植民地だった。",
        "大陸部とビオコ島は赤道より北、アンノボン島は赤道より南にある。国名と地理の関係が面白い。"
      ],
      "foodCulture": "ペペスープ(魚を唐辛子などで煮込む辛いスープ)、落花生のスープ(落花生を使ってコクを出したスープ)。",
      "heritageSites": [],
      "heritageStatus": "none_confirmed"
    },
    "gl": {
      "catchphrase": "氷と海が出会う北極の大地",
      "introduction": "デンマーク王国の自治地域で、世界最大の島。国土の大半を氷床が覆い、沿岸部にフィヨルドや集落が点在する。イヌイットの文化を受け継ぐ住民が多い。",
      "trivia": [
        "海からの移動：南部の一部集落などを除き町同士を結ぶ道路がなく、船や飛行機が重要な移動手段。",
        "白夜と極夜：北極圏では夏に太陽が沈まない白夜、冬に太陽が昇らない極夜が続く。期間は緯度によって異なる。"
      ],
      "foodCulture": "スアーサット（Suaasat）はアザラシの肉などを煮込む伝統的なスープで、北極圏の狩猟文化を背景に持つ。マッタック（Mattak）はクジラの皮と脂肪を食べる伝統食である。",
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
      "heritageStatus": "listed"
    },
    "antarctica": {
      "catchphrase": "氷に包まれた平和と科学の大陸",
      "introduction": "地球の最南部に広がる大陸。巨大な氷床が陸地を覆い、極端な寒さと乾燥が特徴。周辺の海にはペンギンやアザラシなどが暮らし、各国の基地で観測が行われる。",
      "trivia": [
        "巨大な氷の貯蔵庫：南極氷床には地球の淡水の大きな割合が蓄えられている。",
        "海氷の季節変化：冬は周囲の海が凍り、夏に海氷が減る。大陸の陸地面積が増減するわけではない。"
      ]
    },
    "kas": {
      "catchphrase": "カラコルムの山々を流れる巨大な氷河",
      "introduction": "カラコルム山脈に位置する高山の氷河。積雪が圧縮されて氷になり、重力によってゆっくりと流れる。厳しい寒さと高地の環境が特徴。",
      "trivia": [
        "全長約75 kmの氷河：NASAの2024年の解説では長さは約75 km。地球の中緯度では2番目に長い氷河とされる。氷河の面積や長さは観測時点と定義によって変わる。",
        "氷河が運ぶ岩石：氷河が運ぶ岩石や土砂が筋状に並ぶ地形をモレーンという。2023年に国際宇宙ステーションから撮影された写真にも、その筋が見える。"
      ]
    }
  },
  "changed_ids": [
    "at",
    "bj",
    "bo",
    "bw",
    "cn",
    "es",
    "fi",
    "gn",
    "id",
    "jm",
    "kn",
    "lk",
    "ly",
    "ma",
    "mk",
    "my",
    "py",
    "sc",
    "se",
    "sm",
    "sr",
    "zw"
  ],
  "representative_ids": [
    "jp",
    "za",
    "gq",
    "gl",
    "antarctica",
    "kas"
  ],
  "capital_context": {
    "bo": {
      "capital": "スクレ",
      "capitalNote": "実際の政府機関の多くはラパスに置かれています。",
      "capitals": [
        {
          "name": "スクレ",
          "type": "憲法上の首都"
        },
        {
          "name": "ラパス",
          "type": "政府所在地"
        }
      ]
    },
    "my": {
      "capital": "クアラルンプール",
      "capitalNote": "行政機関の多くは計画都市プトラジャヤに置かれています。",
      "capitals": [
        {
          "name": "クアラルンプール",
          "type": "首都"
        },
        {
          "name": "プトラジャヤ",
          "type": "行政の中心地"
        }
      ]
    },
    "bj": {
      "capital": "ポルトノボ",
      "capitalNote": "実際の政府機関や経済活動の中心はコトヌーです。",
      "capitals": [
        {
          "name": "ポルトノボ",
          "type": "憲法上の首都"
        },
        {
          "name": "コトヌー",
          "type": "事実上の中心都市"
        }
      ]
    },
    "lk": {
      "capital": "スリジャヤワルダナプラコッテ",
      "capitalNote": "商業の中心地はコロンボです。",
      "capitals": [
        {
          "name": "スリジャヤワルダナプラコッテ",
          "type": "公式の首都"
        },
        {
          "name": "コロンボ",
          "type": "商業の中心地"
        }
      ]
    }
  }
};
const CHANGED_IDS = FIXTURE.changed_ids;
const REP_IDS = FIXTURE.representative_ids;
const CAPITAL_CONTEXT = FIXTURE.capital_context;
const PROFILES = FIXTURE.profiles;

let pass = 0;
let fail = 0;
const csvRows = []; // id, width, item, result, measured, reason
function check(name, cond, csv) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name, csv && csv.detail ? JSON.stringify(csv.detail) : ""); }
  if (csv) csvRows.push([csv.id, csv.width, csv.item, cond ? "PASS" : "FAIL", csv.measured === false ? "未実測" : "実測", cond ? "" : (csv.reason || name)]);
}

async function dismissAwardIfShown(page) {
  for (let i = 0; i < 10; i += 1) {
    const active = await page.$eval(".screen.active", (el) => el.id).catch(() => null);
    if (active === "screen-trophy-award") { await page.click("#btn-trophy-award-continue"); await page.waitForTimeout(80); }
    else if (active === "screen-trophy-legend") { await page.click("#btn-trophy-legend-continue"); await page.waitForTimeout(80); }
    else break;
  }
}

async function openDetail(page, id) {
  await page.evaluate((id) => { EncyclopediaModule.openDetailById(id); }, id);
  await page.waitForSelector("#screen-trophy-award.active, #screen-encyclopedia-detail.active", { timeout: 5000 }).catch(() => {});
  await dismissAwardIfShown(page);
  await page.waitForSelector("#screen-encyclopedia-detail.active", { timeout: 5000 });
  await page.waitForTimeout(60);
}

async function newPage(browser, consoleErrors, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 1800 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

// 詳細画面の実DOM状態を一括で読み取る(掲載文章・重複・読みやすさ検証用)
async function readWritingDetail(page) {
  return page.evaluate(() => {
    function isVisible(el) {
      if (!el) return false;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }
    const catchphraseEl = document.getElementById("ency-detail-catchphrase");
    const descEl = document.getElementById("ency-detail-desc");
    const triviaSection = document.getElementById("ency-detail-trivia");
    const triviaListEl = document.getElementById("ency-detail-trivia-list");
    const foodSection = document.getElementById("ency-detail-food");
    const foodTextEl = document.getElementById("ency-detail-food-text");
    const heritageSection = document.getElementById("ency-detail-heritage");
    const heritageListEl = document.getElementById("ency-detail-heritage-list");
    const heritageNoneEl = document.getElementById("ency-detail-heritage-none");
    const heritageUnconfirmedEl = document.getElementById("ency-detail-heritage-unconfirmed");
    const capitalLabelEl = document.getElementById("ency-detail-capital-label");
    const capitalValueEl = document.getElementById("ency-detail-capital-value");
    const supplementEl = document.getElementById("ency-detail-supplement");
    const noteEl = document.getElementById("ency-detail-note");
    const politicalSection = document.getElementById("ency-detail-political");

    const triviaItems = Array.from(triviaListEl ? triviaListEl.querySelectorAll("li") : []).map((li) => li.textContent);
    const heritageItems = Array.from(heritageListEl ? heritageListEl.querySelectorAll(".ency-detail-heritage-item-name") : []).map((el) => el.textContent);
    const supplementItems = Array.from(supplementEl ? supplementEl.querySelectorAll("li") : []).map((li) => li.textContent);

    return {
      catchphrase: catchphraseEl ? catchphraseEl.textContent : null,
      introduction: descEl ? descEl.textContent : null,
      triviaSectionHidden: triviaSection ? triviaSection.classList.contains("hidden") : null,
      triviaItems,
      foodSectionHidden: foodSection ? foodSection.classList.contains("hidden") : null,
      foodCultureText: foodTextEl ? foodTextEl.textContent : null,
      heritageSectionVisible: isVisible(heritageSection),
      heritageListVisible: isVisible(heritageListEl),
      heritageNoneVisible: isVisible(heritageNoneEl),
      heritageUnconfirmedVisible: isVisible(heritageUnconfirmedEl),
      heritageItems,
      capitalLabel: capitalLabelEl ? capitalLabelEl.textContent : null,
      capitalValue: capitalValueEl ? capitalValueEl.textContent : null,
      supplementItems,
      noteText: noteEl ? noteEl.textContent : null,
      noteHidden: noteEl ? noteEl.classList.contains("hidden") : null,
      politicalSectionVisible: isVisible(politicalSection),
      docOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
}

const WIDTHS = [320, 390, 820, 1280];

async function main() {
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/`;
  const browser = await chromium.launch();

  // --- テスト1: 修正対象22か国 x 4画面幅 = 88基本ケース ---
  for (const id of CHANGED_IDS) {
    const expected = PROFILES[id];
    for (const width of WIDTHS) {
      const consoleErrors = [];
      const page = await newPage(browser, consoleErrors, { width, height: 1800 });
      await page.goto(base, { waitUntil: "load" });
      await page.evaluate(() => { try { EncyclopediaModule.open(); } catch (e) {} });
      await page.waitForSelector("#screen-encyclopedia-list.active", { timeout: 5000 }).catch(() => {});
      await openDetail(page, id);
      const d = await readWritingDetail(page);

      if (typeof expected.catchphrase === "string") {
        check(`${id}@${width} catchphrase`, d.catchphrase === expected.catchphrase, { id, width, item: "catchphrase", reason: `got="${d.catchphrase}"` });
      }
      if (typeof expected.introduction === "string") {
        check(`${id}@${width} introduction`, d.introduction === expected.introduction, { id, width, item: "introduction", reason: `got="${d.introduction}"` });
        check(`${id}@${width} introduction no overflow marker`, !d.introduction.includes("undefined"), { id, width, item: "introduction-sanity" });
      }
      if (Array.isArray(expected.trivia)) {
        check(`${id}@${width} trivia count=${expected.trivia.length}`, d.triviaItems.length === expected.trivia.length, { id, width, item: "trivia-count", reason: `got ${d.triviaItems.length} items: ${JSON.stringify(d.triviaItems)}` });
        expected.trivia.forEach((t, i) => {
          check(`${id}@${width} trivia[${i}]`, d.triviaItems[i] === t, { id, width, item: `trivia[${i}]`, reason: `got="${d.triviaItems[i]}"` });
        });
      }
      if (typeof expected.foodCulture === "string") {
        check(`${id}@${width} foodCulture`, d.foodCultureText === expected.foodCulture, { id, width, item: "foodCulture", reason: `got="${d.foodCultureText}"` });
        check(`${id}@${width} foodCulture section visible`, d.foodSectionHidden === false, { id, width, item: "foodCulture-visible" });
      }
      if (Array.isArray(expected.heritageSites)) {
        if (expected.heritageStatus === "listed") {
          check(`${id}@${width} heritage count=${expected.heritageSites.length}`, d.heritageItems.length === expected.heritageSites.length, { id, width, item: "heritage-count", reason: `got ${JSON.stringify(d.heritageItems)}` });
          expected.heritageSites.forEach((s, i) => {
            check(`${id}@${width} heritage[${i}] name`, d.heritageItems[i] === s.name, { id, width, item: `heritage[${i}]`, reason: `got="${d.heritageItems[i]}"` });
          });
        }
      }

      // 首都補足が重要なbo/my/bj/lk: #ency-detail-note・補足リスト・首都名を確認
      if (CAPITAL_CONTEXT[id]) {
        const ctx = CAPITAL_CONTEXT[id];
        check(`${id}@${width} capital value`, d.capitalValue === ctx.capital, { id, width, item: "capital-value", reason: `got="${d.capitalValue}"` });
        check(`${id}@${width} capitalNote shown`, d.noteHidden === false && d.noteText === ctx.capitalNote, { id, width, item: "capitalNote", reason: `hidden=${d.noteHidden} text="${d.noteText}"` });
        const expectedSupplement = ctx.capitals.filter((c) => c.name !== ctx.capital).map((c) => `${c.type}：${c.name}`);
        check(`${id}@${width} supplement list`, JSON.stringify(d.supplementItems) === JSON.stringify(expectedSupplement), { id, width, item: "supplement", reason: `got=${JSON.stringify(d.supplementItems)}` });
      }

      // 横溢れ・文字欠け(実測): document幅がビューポート幅を超えていないか
      check(`${id}@${width} no horizontal overflow`, d.docOverflow <= 1, { id, width, item: "overflow", reason: `overflow=${d.docOverflow}px` });
      check(`${id}@${width} no console errors`, consoleErrors.length === 0, { id, width, item: "console", reason: consoleErrors.join(" | ") });

      await page.close();
    }
  }

  // --- テスト2: 代表的な未変更国・地域(jp/za/gq/gl/antarctica/kas) x 390px = 6基本ケース ---
  for (const id of REP_IDS) {
    const expected = PROFILES[id];
    const width = 390;
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width, height: 1800 });
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => { try { EncyclopediaModule.open(); } catch (e) {} });
    await page.waitForSelector("#screen-encyclopedia-list.active", { timeout: 5000 }).catch(() => {});
    await openDetail(page, id);
    const d = await readWritingDetail(page);

    if (typeof expected.catchphrase === "string") {
      check(`[代表/未変更] ${id}@${width} catchphrase unchanged`, d.catchphrase === expected.catchphrase, { id, width, item: "catchphrase", reason: `got="${d.catchphrase}"` });
    }
    if (typeof expected.introduction === "string") {
      check(`[代表/未変更] ${id}@${width} introduction unchanged`, d.introduction === expected.introduction, { id, width, item: "introduction", reason: `got="${d.introduction}"` });
    }
    if (Array.isArray(expected.trivia)) {
      check(`[代表/未変更] ${id}@${width} trivia count unchanged`, d.triviaItems.length === expected.trivia.length, { id, width, item: "trivia-count" });
      expected.trivia.forEach((t, i) => {
        check(`[代表/未変更] ${id}@${width} trivia[${i}] unchanged`, d.triviaItems[i] === t, { id, width, item: `trivia[${i}]`, reason: `got="${d.triviaItems[i]}"` });
      });
    }
    if (typeof expected.foodCulture === "string") {
      check(`[代表/未変更] ${id}@${width} foodCulture unchanged`, d.foodCultureText === expected.foodCulture, { id, width, item: "foodCulture", reason: `got="${d.foodCultureText}"` });
    } else {
      // 特別編の一部地域(gl/antarctica/kas)はfoodCultureを持たないため、
      // 既存どおり非表示であることだけを確認する(新規に表示されていないか)
      check(`[代表/未変更] ${id}@${width} foodCulture section hidden (no data)`, d.foodSectionHidden === true, { id, width, item: "foodCulture-hidden" });
    }
    if (Array.isArray(expected.heritageSites) && expected.heritageStatus === "listed") {
      check(`[代表/未変更] ${id}@${width} heritage count unchanged`, d.heritageItems.length === expected.heritageSites.length, { id, width, item: "heritage-count" });
    }
    check(`[代表/未変更] ${id}@${width} no horizontal overflow`, d.docOverflow <= 1, { id, width, item: "overflow" });
    check(`[代表/未変更] ${id}@${width} no console errors`, consoleErrors.length === 0, { id, width, item: "console", reason: consoleErrors.join(" | ") });
    await page.close();
  }

  // --- テスト3: 画面遷移時の文章残留・特別編/通常編の切替確認 ---
  {
    const consoleErrors = [];
    const page = await newPage(browser, consoleErrors, { width: 390, height: 1800 });
    await page.goto(base, { waitUntil: "load" });
    await page.evaluate(() => { try { EncyclopediaModule.open(); } catch (e) {} });
    await page.waitForSelector("#screen-encyclopedia-list.active", { timeout: 5000 }).catch(() => {});

    const sequence = ["mk", "jp", "sr", "gl", "lk", "za", "cn", "gq"];
    let prevIntro = null;
    for (const id of sequence) {
      await openDetail(page, id);
      const d = await readWritingDetail(page);
      const expected = PROFILES[id];
      if (typeof expected.introduction === "string") {
        check(`[遷移] ${id} introduction matches after navigation (no residue)`, d.introduction === expected.introduction, { id, width: 390, item: "transition-introduction", reason: `got="${d.introduction}"` });
      }
      check(`[遷移] ${id} introduction changed from previous`, d.introduction !== prevIntro || sequence.indexOf(id) === 0, { id, width: 390, item: "transition-changed" });
      // 特別編(gl)→通常編(lk)の切替で、地域専用セクションが正しく非表示に戻ることを確認
      if (id === "lk" || id === "za" || id === "jp" || id === "cn" || id === "gq") {
        check(`[遷移] ${id} regionDetail-only political section hidden on regular country`, d.politicalSectionVisible === false, { id, width: 390, item: "transition-political-hidden" });
      }
      prevIntro = d.introduction;
    }
    check("[遷移] no console errors across sequence", consoleErrors.length === 0, { id: "sequence", width: 390, item: "console", reason: consoleErrors.join(" | ") });
    await page.close();
  }

  await browser.close();
  server.close();

  // 結果CSVを出力
  const csvPath = path.join(__dirname, "audit_fix08_writing_cases.csv");
  const header = "id,width,item,result,measured,reason\n";
  const body = csvRows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  fs.writeFileSync(csvPath, header + body + "\n");

  console.log(`\n合計: ${pass + fail}件 / 成功: ${pass}件 / 失敗: ${fail}件`);
  if (fail > 0) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
