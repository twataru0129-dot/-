// ==========================================================
// ネームフレーム機能(第4段階: 第1弾、10種類)。
//
// 既存のプロフィール管理(ProfileModule、nameFrameId)・トロフィー管理
// (TrophyModule、isEarned/isEarnedAnySide)をそのまま再利用し、同じ
// データを重複して管理しない。このファイルが持つのは「フレームの定義
// (どの画像がどのトロフィーに対応するか)」と「解放判定」だけで、
// 獲得状況そのものの保存はすべて既存のTrophyModuleに委譲する。
//
// 第2弾以降の追加方法: NAME_FRAME_DEFINITIONSに定義を追記し、対応する
// 画像をassets/nameframes/に追加するだけでよい。解放判定・表示処理・
// 選択画面はすべてこの一覧を介して動くため、個別実装は不要
// (【8. 今後の追加実装を考慮した設計】要件)。
// ==========================================================

const NameFrameModule = (() => {
  // フレームID・対応トロフィーの内部番号/ID・表示名称・画像アセットを
  // 一元管理する。trophyNumberは内部番号(js/trophy.jsのTROPHIES配列の
  // キーそのもの)であり、一覧画面等に表示される番号(displayNumber、
  // 欠番調整で内部番号とずれている場合がある)とは別概念。displayNumberは
  // ここでは保持せず、表示が必要な場面ではTrophyModule.getDefinition()
  // から都度取得する(重複管理しない)。
  //
  // 【第1弾(今回、No.5・6・7・29・39・49・59・62・64・65)】
  // 対応するトロフィーの内部番号・正式名称は、実装前にjs/trophy.jsの
  // TROPHIES定義と1件ずつ照合済み。すべて一致したが、1件だけ注意点が
  // ある: 内部番号59「世界の伝説」は、トロフィー一覧画面等に表示される
  // displayNumber(欠番調整後の表示上の番号)は55であり、「No.59」としては
  // 表示されない(表示上のNo.56〜59は、将来の新規トロフィー追加に備えた
  // 予約欠番として空けてあるため)。依頼文中の「No.59 世界の伝説」は
  // 内部番号としては正しく実在するトロフィーと一致するため、本バッチでは
  // 内部番号59のまま採用している。表示上の番号をご希望の場合はご連絡ください。
  // textArea: 画像内でプレイヤー名を重ねても装飾と重ならない安全領域を、
  // 画像サイズに対するinset(上下左右)の%で指定する。フレームごとに
  // 透過(中抜き)部分の形・位置が異なるため(例: frame_059は上部に地球儀が
  // 張り出しているため中心がそのままでは使えない)、各画像を実際に解析し
  // (アルファチャンネルの非透過領域を避ける安全な矩形を計算)、重ならない
  // ことを確認した値を個別に設定している。省略した場合はrenderNameFrame側の
  // 既定値にフォールバックする(【8.今後の追加実装】要件: 必要な場合だけ
  // 個別設定すればよく、全フレームに必須ではない)
  // textAreaは、各画像のアルファチャンネルを実際に走査し(中心から左右・
  // 上下に広げて不透明ピクセルに当たらない最大の矩形を探索)、装飾と
  // 重ならないことをピクセル単位で検証したうえで、アンチエイリアスの
  // 縁に対する安全マージン(上下左右とも1.5ポイント)を内側に加えた値。
  // マイプロフィール画面のフレーム表示は国旗アイコンの右側(横幅が
  // 限られる)に収まる箱のため、同じ箱幅では「幅」より「高さ」が
  // フォントサイズの主な制約になりやすい。そのため探索は、5文字程度の
  // 典型的な名前が実用上十分な幅(34%以上)を確保できることを満たした
  // 上で、縦方向の帯をできるだけ広く取るようにしている(幅を必要以上に
  // 犠牲にしない範囲で、短い名前をより大きく表示できるようにするため)
  const NAME_FRAME_DEFINITIONS = [
    // 2026-12改修(非対称9種画像改善): 右端のみにワンポイント装飾を配置した
    // 非対称デザインに差し替え。textAreaは新画像のアルファチャンネルを左右
    // 独立に再解析して算出し直した値(旧: left/right 32.2, top 37.5,
    // bottom 30.5 → 左右非対称化により名前の表示幅を拡大、中心は右装飾を
    // 避けて左寄り(約47%)に自然とシフトする)
    { frameId: "frame_005", trophyNumber: 5, trophyId: "trophy_5", displayName: "百戦錬磨", image: "assets/nameframes/name_frame_005.webp",
      textArea: { left: 19.5, right: 25.5, top: 29.7, bottom: 31.6 },
      textAreaVariants: { long: { left: 13.5, right: 25.5, top: 40.4, bottom: 37.1 } } },
    // 2026-12改修(優先6種画像改善): 画像を視認性改善版に差し替え、textAreaは
    // この新しい画像のアルファチャンネルを実際に再解析して算出し直した値
    // (旧: left/right 33.3, top 35.5, bottom 33.5 → 横方向の帯を拡大)。
    // 旧画像向けのtextAreaVariantsは新しい装飾配置と対応しないため破棄し、
    // 新画像を対象に1-6節の手順で再生成した
    { frameId: "frame_006", trophyNumber: 6, trophyId: "trophy_6", displayName: "不屈の探究者", image: "assets/nameframes/name_frame_006.webp",
      textArea: { left: 24.5, right: 24.5, top: 22.8, bottom: 19.6 },
      textAreaVariants: { short: { left: 20, right: 20, top: 22.8, bottom: 31.1 }, long: { left: 20, right: 20, top: 22.8, bottom: 31.1 } } },
    // 2026-12改修(優先6種画像改善): 画像を視認性改善版に差し替え、textAreaを
    // 再解析(旧: left/right 33.4, top 45.5, bottom 29.5 → 横方向の帯を拡大)
    { frameId: "frame_007", trophyNumber: 7, trophyId: "trophy_7", displayName: "伝説の挑戦者", image: "assets/nameframes/name_frame_007.webp",
      textArea: { left: 13.5, right: 13.5, top: 36.2, bottom: 27.9 },
      textAreaVariants: { long: { left: 12.5, right: 12.5, top: 37.1, bottom: 35.8 } } },
    // 2026-12改修(優先6種画像改善): 画像を視認性改善版に差し替え、textAreaを
    // 再解析(旧: left/right 32.7, top 40.5, bottom 30.5 → 横方向の帯を拡大)
    { frameId: "frame_029", trophyNumber: 29, trophyId: "trophy_29", displayName: "光速レジェンド", image: "assets/nameframes/name_frame_029.webp",
      textArea: { left: 21, right: 21, top: 30.7, bottom: 25.6 },
      textAreaVariants: { long: { left: 11.5, right: 11.5, top: 47.3, bottom: 28.4 } } },
    // 2026-12改修(優先6種画像改善): 画像を視認性改善版に差し替え、textAreaを
    // 再解析(旧: left/right 34.3, top 32.5, bottom 35.5 → 横方向の帯を拡大。
    // ただし制作目標の横75%・縦45%にはなお未達。詳細は実装報告書を参照)
    { frameId: "frame_039", trophyNumber: 39, trophyId: "trophy_39", displayName: "地球の知識王", image: "assets/nameframes/name_frame_039.webp",
      textArea: { left: 16.5, right: 16.5, top: 33.4, bottom: 31.6 },
      textAreaVariants: { long: { left: 13.5, right: 13.5, top: 34.8, bottom: 42.2 } } },
    // 2026-12改修: 画像を視認性改善版に差し替え、textAreaはこの新しい画像の
    // アルファチャンネルを実際に再解析して算出し直した値(旧: left/right
    // 34.4, top 41.5, bottom 35.5 → 安全領域が大幅に拡大)
    { frameId: "frame_049", trophyNumber: 49, trophyId: "trophy_49", displayName: "究極の世界マスター", image: "assets/nameframes/name_frame_049.webp",
      textArea: { left: 20.9, right: 20.9, top: 37.1, bottom: 21.4 },
      textAreaVariants: { long: { left: 15.5, right: 15.5, top: 39.9, bottom: 36.7 } } },
    // 2026-12改修: 画像を視認性改善版に差し替え、textAreaを再解析(旧: left/right
    // 23.2, top 55.5, bottom 29.5 → 縦方向の帯も拡大)。装飾(上部の地球儀)が
    // なお中央寄りのため、他フレームに比べると高さはやや控えめ
    { frameId: "frame_059", trophyNumber: 59, trophyId: "trophy_59", displayName: "世界の伝説", image: "assets/nameframes/name_frame_059.webp",
      textArea: { left: 16.5, right: 16.5, top: 46.4, bottom: 24.2 },
      textAreaVariants: { short: { left: 16.5, right: 16.5, top: 45.9, bottom: 24.2 }, long: { left: 13.5, right: 13.5, top: 45.9, bottom: 32.5 } } },
    // 2026-12改修(優先6種画像改善): 画像を視認性改善版に差し替え、textAreaを
    // 再解析(旧: left/right 34.3, top 39.5, bottom 30.5 → 横方向の帯を拡大)
    { frameId: "frame_062", trophyNumber: 62, trophyId: "trophy_62", displayName: "虹の架け橋", image: "assets/nameframes/name_frame_062.webp",
      textArea: { left: 27.5, right: 27.5, top: 32.1, bottom: 27.9 },
      textAreaVariants: { short: { left: 25, right: 25, top: 35.3, bottom: 27.9 }, long: { left: 15.5, right: 15.5, top: 43.2, bottom: 35.8 } } },
    // 2026-12改修(非対称9種画像改善): 右端のみにワンポイント装飾を配置した
    // 非対称デザインに差し替え。textAreaを左右独立に再解析(旧: left/right
    // 31.9, top 38.5, bottom 35.5 → 中心は約45%へ左寄りにシフト)。旧画像
    // 向けのtextAreaVariantsは新しい装飾配置と対応しないため破棄し、新画像
    // を対象に再生成した
    { frameId: "frame_064", trophyNumber: 64, trophyId: "trophy_64", displayName: "真夜中の探検家", image: "assets/nameframes/name_frame_064.webp",
      textArea: { left: 16.5, right: 26.5, top: 27, bottom: 27.4 },
      textAreaVariants: { long: { left: 10.5, right: 24.5, top: 38.1, bottom: 39.9 } } },
    // 2026-12改修(中間品質点検C判定8種画像改善): 画像を視認性改善版に差し替え、
    // textAreaを再解析(旧: left/right 27.5, top 33.5, bottom 37.5)。旧
    // textAreaVariantsは新しい装飾配置と対応しないため破棄し再生成した
    { frameId: "frame_065", trophyNumber: 65, trophyId: "trophy_65", displayName: "奇跡の数字", image: "assets/nameframes/name_frame_065.webp",
      textArea: { left: 22.5, right: 25.5, top: 37.1, bottom: 33 },
      textAreaVariants: { long: { left: 16.5, right: 20.5, top: 43.6, bottom: 36.2 } } },

    // 【第2弾(今回、No.70・71・74・78・79・87・106・112・130・142)】
    // 対応するトロフィーの内部番号・正式名称は、実装前にjs/trophy.jsの
    // TROPHIES定義と1件ずつ照合済み。10件すべて内部番号=表示番号で一致し、
    // 依頼文の正式名称とも完全に一致したため、本バッチでは番号・名称の
    // 不一致はなし。trophy_106(国旗レジェンド)とtrophy_112(首都レジェンド)
    // は、第1弾のtrophy_5等とは異なり国旗/首都の分割型トロフィーではなく、
    // それぞれ独立した単一のトロフィー(198問完全制覇の国旗版/首都版)
    // であるため、解放判定(isUnlocked)に特別な分岐は不要で、既存の
    // isEarnedAnySide呼び出しがそのまま使える。
    // 2026-12改修(中間品質点検C判定8種画像改善): 画像を視認性改善版に差し替え、
    // textAreaを再解析(旧: left/right 29.5, top 47.3, bottom 27.4)。旧
    // textAreaVariantsは破棄し再生成した
    { frameId: "frame_070", trophyNumber: 70, trophyId: "trophy_70", displayName: "早朝の探検家", image: "assets/nameframes/name_frame_070.webp",
      textArea: { left: 19.5, right: 31.5, top: 36.2, bottom: 32.1 },
      textAreaVariants: { long: { left: 9.5, right: 26.5, top: 42.2, bottom: 37.6 } } },
    // 2026-12改修(中間品質点検B判定9種textArea最適化): 画像は無変更。8文字名
    // (あいうえおかきく)のフォントサイズが13px→14pxに改善するshort候補を
    // 追加(既存のtextArea・long候補は無変更、1/5/12文字での劣化なしを確認済み)
    { frameId: "frame_071", trophyNumber: 71, trophyId: "trophy_71", displayName: "太陽と月の出会い", image: "assets/nameframes/name_frame_071.webp",
      textArea: { left: 26.5, right: 26.5, top: 40.4, bottom: 34.8 },
      textAreaVariants: { short: { left: 24, right: 24, top: 40.4, bottom: 36.2 }, long: { left: 23.5, right: 23.5, top: 42.2, bottom: 36.2 } } },
    // 2026-12改修: 旧画像は中央上部の星型メダリオン・下部の菱形装飾が水平
    // 中心近くまで張り出し、安全な縦方向の帯が全フレーム中最も狭かった
    // (高さ約10.4%、短い名前でもフォントが約5〜6pxまで縮小する問題が
    // あった)。装飾配置を見直した改善版画像に差し替え、textAreaを再解析
    // (旧: left/right 28, top 54.3, bottom 35.3 → 高さ約44%まで拡大、
    // 本バッチ内でも最も改善幅が大きい)
    { frameId: "frame_074", trophyNumber: 74, trophyId: "trophy_74", displayName: "南十字星のきずな", image: "assets/nameframes/name_frame_074.webp",
      textArea: { left: 21.5, right: 21.5, top: 37.1, bottom: 18.6 },
      textAreaVariants: { long: { left: 15.5, right: 15.5, top: 44.6, bottom: 32.5 } } },
    // 2026-12改修(中間品質点検C判定8種画像改善): 画像を視認性改善版に差し替え、
    // textAreaを再解析(旧: left/right 29.5, top 37.6, bottom 35.3)。旧
    // textAreaVariantsは破棄し再生成した
    { frameId: "frame_078", trophyNumber: 78, trophyId: "trophy_78", displayName: "ピラミッドの謎", image: "assets/nameframes/name_frame_078.webp",
      textArea: { left: 16.5, right: 27.5, top: 35.3, bottom: 36.2 },
      textAreaVariants: { long: { left: 10.5, right: 25.5, top: 38.1, bottom: 42.7 } } },
    // 2026-12改修(非対称9種画像改善): 右端のみにワンポイント装飾(火山)を
    // 配置した非対称デザインに差し替え。textAreaを左右独立に再解析(旧:
    // left/right 34.5, top 35.8, bottom 38.1 → 中心は約39.5%へ左寄りに
    // シフト)。旧textAreaVariantsは破棄し新画像を対象に再生成した
    { frameId: "frame_079", trophyNumber: 79, trophyId: "trophy_79", displayName: "火山の国を巡る", image: "assets/nameframes/name_frame_079.webp",
      textArea: { left: 11.5, right: 32.5, top: 30.7, bottom: 27.9 },
      textAreaVariants: { long: { left: 8.5, right: 24.5, top: 37.6, bottom: 41.8 } } },
    // 2026-12改修(非対称9種画像改善): 右端のみにワンポイント装飾(動物たち)
    // を配置した非対称デザインに差し替え。textAreaを左右独立に再解析(旧:
    // left/right 28.5, top 49.6, bottom 29.7 → 中心は約41%へ左寄りにシフト)
    { frameId: "frame_087", trophyNumber: 87, trophyId: "trophy_87", displayName: "国旗の動物園", image: "assets/nameframes/name_frame_087.webp",
      textArea: { left: 13.5, right: 31.5, top: 27, bottom: 32.5 },
      textAreaVariants: { long: { left: 8.5, right: 28.5, top: 34.8, bottom: 46.4 } } },
    // 2026-12改修(非対称9種画像改善): 右端のみにワンポイント装飾(地球儀)を
    // 配置した非対称デザインに差し替え。textAreaを左右独立に再解析(旧:
    // left/right 28, top 50.1, bottom 28.8 → 中心は約44.5%へ左寄りにシフト)
    { frameId: "frame_106", trophyNumber: 106, trophyId: "trophy_106", displayName: "国旗レジェンド", image: "assets/nameframes/name_frame_106.webp",
      textArea: { left: 15.5, right: 26.5, top: 28.4, bottom: 27.4 },
      textAreaVariants: { long: { left: 8.5, right: 26.5, top: 34.4, bottom: 38.1 } } },
    // 2026-12改修(中間品質点検B判定9種textArea最適化): 画像は無変更。8文字名
    // のフォントサイズが12px→13pxに改善するshort候補を追加(既存のtextArea・
    // long候補は無変更、1/5/12文字での劣化なしを確認済み)
    { frameId: "frame_112", trophyNumber: 112, trophyId: "trophy_112", displayName: "首都レジェンド", image: "assets/nameframes/name_frame_112.webp",
      textArea: { left: 28, right: 28, top: 42.2, bottom: 31.6 },
      textAreaVariants: { short: { left: 27, right: 27, top: 42.2, bottom: 33 }, long: { left: 22, right: 22, top: 42.7, bottom: 39.9 } } },
    // 2026-12改修: 画像を視認性改善版に差し替え、textAreaを再解析(旧: left/right
    // 28.5, top 52.4, bottom 30.7 → 縦方向の帯を約2倍に拡大)
    { frameId: "frame_130", trophyNumber: 130, trophyId: "trophy_130", displayName: "北極への扉", image: "assets/nameframes/name_frame_130.webp",
      textArea: { left: 27.3, right: 27.3, top: 30.2, bottom: 33.4 },
      textAreaVariants: { short: { left: 25.5, right: 25.5, top: 31.6, bottom: 33.4 }, long: { left: 16, right: 16, top: 43.6, bottom: 34.8 } } },
    { frameId: "frame_142", trophyNumber: 142, trophyId: "trophy_142", displayName: "都の神話", image: "assets/nameframes/name_frame_142.webp",
      textArea: { left: 28, right: 28, top: 45, bottom: 35.3 },
      textAreaVariants: { short: { left: 27.5, right: 27.5, top: 45, bottom: 34.8 }, long: { left: 26, right: 26, top: 48.3, bottom: 35.8 } } },

    // 【第3弾(今回、No.158・183・187・188・192・193・194・195・196・197)】
    // 対応するトロフィーの内部番号・正式名称は、実装前にjs/trophy.jsの
    // TROPHIES定義と1件ずつ照合済み。10件すべて内部番号=表示番号で一致し、
    // 依頼文の正式名称とも完全に一致した。No.158・195・196・197は隠し
    // トロフィーに対応するフレームで、frame_062・064・065・070・087・142
    // (第1弾・第2弾)と同様にbuildFrameOption側の既存マスク表示
    // (「未解放中は？？？？？？で伏せる」)をそのまま利用している。No.193は、依頼文で
    // 明示された「赤と金の連打ボタン」の正式画像を採用しており、以前存在した
    // (不採用の)別デザイン案とは別物。
    // textAreaは上下(top/bottom)を左右非対称に算出している: No.158・188・
    // 192・194・196は上部中央の装飾(地球儀、時計、王冠、天空の光、仮面と
    // 光輪)が下部中央の装飾より大きく張り出しており、上下対称のinsetでは
    // 安全領域が不必要に狭くなる(実際、対称探索では一部のフレームで高さが
    // 10%未満まで落ち込んだ)。既存のframe_039等と同じく、上下を独立に
    // 解析して装飾と重ならない最大の帯を個別に確保している
    { frameId: "frame_158", trophyNumber: 158, trophyId: "trophy_158", displayName: "世界の叡智", image: "assets/nameframes/name_frame_158.webp",
      textArea: { left: 25, right: 25, top: 38.8, bottom: 27.8 },
      textAreaVariants: { long: { left: 20.5, right: 20.5, top: 41.8, bottom: 39.5 } } },
    // 2026-12改修(中間品質点検C判定8種画像改善): 画像を視認性改善版に差し替え、
    // textAreaを再解析(旧: left/right 31, top 41.3, bottom 27.8)。旧
    // textAreaVariantsは破棄し再生成した
    { frameId: "frame_183", trophyNumber: 183, trophyId: "trophy_183", displayName: "秘境コレクター", image: "assets/nameframes/name_frame_183.webp",
      textArea: { left: 20.5, right: 26.5, top: 35.3, bottom: 36.2 },
      textAreaVariants: { long: { left: 14.5, right: 25.5, top: 43.6, bottom: 38.1 } } },
    { frameId: "frame_187", trophyNumber: 187, trophyId: "trophy_187", displayName: "不死鳥の逆転劇", image: "assets/nameframes/name_frame_187.webp",
      textArea: { left: 22.5, right: 22.5, top: 37.8, bottom: 27.8 },
      textAreaVariants: { long: { left: 19.5, right: 19.5, top: 47.8, bottom: 32.5 } } },
    { frameId: "frame_188", trophyNumber: 188, trophyId: "trophy_188", displayName: "ラスト1秒の奇跡", image: "assets/nameframes/name_frame_188.webp",
      textArea: { left: 16.5, right: 16.5, top: 45.3, bottom: 27.8 } },
    { frameId: "frame_192", trophyNumber: 192, trophyId: "trophy_192", displayName: "PROの王", image: "assets/nameframes/name_frame_192.webp",
      textArea: { left: 21, right: 21, top: 39.8, bottom: 26.3 } },
    // 2026-12改修(優先6種画像改善): 画像を視認性改善版に差し替え(赤いボタン・
    // 連続動作を示す光の演出は維持)、textAreaを再解析(旧: left/right 32.5,
    // top 30.3, bottom 29.3 → 横方向の帯を拡大)
    { frameId: "frame_193", trophyNumber: 193, trophyId: "trophy_193", displayName: "奇跡の16連撃", image: "assets/nameframes/name_frame_193.webp",
      textArea: { left: 15.5, right: 15.5, top: 22.8, bottom: 22.3 },
      textAreaVariants: { long: { left: 11.5, right: 11.5, top: 33, bottom: 41.3 } } },
    // 2026-12改修(中間品質点検B判定9種textArea最適化): 画像は無変更。8文字名
    // のフォントサイズが11px→13pxに改善するshort候補を追加(既存のtextArea・
    // long候補は無変更、1/5/12文字での劣化なしを確認済み)
    { frameId: "frame_194", trophyNumber: 194, trophyId: "trophy_194", displayName: "新世界の神", image: "assets/nameframes/name_frame_194.webp",
      textArea: { left: 30, right: 30, top: 40.3, bottom: 24.8 },
      textAreaVariants: { short: { left: 25.5, right: 25.5, top: 44.1, bottom: 34.4 }, long: { left: 23.5, right: 23.5, top: 46.4, bottom: 35.3 } } },
    // 2026-12改修(中間品質点検C判定8種画像改善): 画像を視認性改善版に差し替え、
    // textAreaを再解析(旧: left/right 26, top 44.8, bottom 29.3)。新画像を
    // 対象に候補を新規生成した
    { frameId: "frame_195", trophyNumber: 195, trophyId: "trophy_195", displayName: "運命の数字", image: "assets/nameframes/name_frame_195.webp",
      textArea: { left: 22.5, right: 29.5, top: 35.8, bottom: 35.3 },
      textAreaVariants: { long: { left: 13.5, right: 27.5, top: 41.8, bottom: 39.5 } } },
    { frameId: "frame_196", trophyNumber: 196, trophyId: "trophy_196", displayName: "神のいたずら", image: "assets/nameframes/name_frame_196.webp",
      textArea: { left: 21.5, right: 21.5, top: 42.3, bottom: 33.3 },
      textAreaVariants: { long: { left: 19.5, right: 19.5, top: 45.5, bottom: 36.2 } } },
    { frameId: "frame_197", trophyNumber: 197, trophyId: "trophy_197", displayName: "悪魔の契約", image: "assets/nameframes/name_frame_197.webp",
      textArea: { left: 24.5, right: 24.5, top: 36.3, bottom: 31.8 } },

    // 【第4弾(今回、No.198・206・207・211・212・213・214・216・217・218)】
    // 対応するトロフィーの内部番号・正式名称は、実装前にjs/trophy.jsの
    // TROPHIES定義と1件ずつ照合済み。10件すべて内部番号=表示番号で一致。
    // No.217のみ、依頼文の表記「NOT FOUND」と公式定義の正式名称「404 Not
    // Found」に差異があったため、既存の正式名称を優先してdisplayNameに
    // 採用している。10件すべて隠しトロフィー(findcountry_hidden)に対応する
    // フレームであり、分割型トロフィーは含まれない
    // 2026-12改修(中間品質点検B判定9種textArea最適化): 画像は無変更。8文字名
    // のフォントサイズが11px→13pxに改善するshort候補を追加(既存のtextArea・
    // long候補は無変更、1/5/12文字での劣化なしを確認済み)
    { frameId: "frame_198", trophyNumber: 198, trophyId: "trophy_198", displayName: "天使の祝福", image: "assets/nameframes/name_frame_198.webp",
      textArea: { left: 32, right: 32, top: 51.5, bottom: 21.4 },
      textAreaVariants: { short: { left: 24.5, right: 24.5, top: 51.5, bottom: 26.5 }, long: { left: 22.5, right: 22.5, top: 51.5, bottom: 30.2 } } },
    // 2026-12改修(非対称9種画像改善): 右端のみにワンポイント装飾(ラーメン)
    // を配置した非対称デザインに差し替え。textAreaを左右独立に再解析(旧:
    // left/right 31.5, top 35.8, bottom 22.8 → 中心は約39.5%へ左寄りに
    // シフト)。旧textAreaVariantsは破棄し新画像を対象に再生成した
    { frameId: "frame_206", trophyNumber: 206, trophyId: "trophy_206", displayName: "ニンニク入れますか？", image: "assets/nameframes/name_frame_206.webp",
      textArea: { left: 11.5, right: 32.5, top: 27.4, bottom: 29.7 },
      textAreaVariants: { long: { left: 7.5, right: 28.5, top: 38.5, bottom: 39.5 } } },
    // 2026-12改修(中間品質点検C判定8種画像改善): 画像を視認性改善版に差し替え、
    // textAreaを再解析(旧: left/right 34.5, top 34.4, bottom 33.4)。旧
    // textAreaVariantsは破棄し再生成した
    { frameId: "frame_207", trophyNumber: 207, trophyId: "trophy_207", displayName: "マラソンマン", image: "assets/nameframes/name_frame_207.webp",
      textArea: { left: 18.5, right: 27.5, top: 35.8, bottom: 35.8 },
      textAreaVariants: { long: { left: 12.5, right: 24.5, top: 39, bottom: 38.1 } } },
    // 2026-12改修(非対称9種画像改善): 右端のみに赤い宝石+金の「W」装飾を
    // 配置した非対称デザインに差し替え(意図したデザインを維持)。textAreaを
    // 左右独立に再解析(旧: left/right 33.5, top 46.4, bottom 27 → 中心は
    // 約43%へ左寄りにシフト)
    { frameId: "frame_211", trophyNumber: 211, trophyId: "trophy_211", displayName: "製作者の誕生日", image: "assets/nameframes/name_frame_211.webp",
      textArea: { left: 13.5, right: 27.5, top: 27.9, bottom: 28.8 },
      textAreaVariants: { long: { left: 8.5, right: 25.5, top: 42.2, bottom: 37.6 } } },
    // 2026-12改修(中間品質点検C判定8種画像改善): 画像を視認性改善版に差し替え、
    // textAreaを再解析(旧: left/right 33, top 39.5, bottom 25.1)。旧
    // textAreaVariantsは破棄し再生成した。
    // 正直な報告: 新画像は左右の梅・富士山の装飾が中心寄りに配置されており、
    // 広範囲(3000件超)の候補を探索しても、5文字名の実測フォントサイズは
    // 旧デザイン(既存+旧short候補)の18pxに対し新デザインでは17pxが上限
    // (-1px)、12文字名は旧10px→新10pxで同点(改善なし)という結果になった。
    // 装飾との重なりを許容して数値を作る対応は行っておらず、これが新画像
    // そのものの安全領域の限界である。詳細は実装報告書を参照
    { frameId: "frame_212", trophyNumber: 212, trophyId: "trophy_212", displayName: "ハッピーニューイヤー", image: "assets/nameframes/name_frame_212.webp",
      textArea: { left: 21.5, right: 31.5, top: 35.8, bottom: 35.8 },
      textAreaVariants: { long: { left: 17.5, right: 26.5, top: 40.4, bottom: 41.3 } } },
    // 2026-12改修(中間品質点検C判定8種画像改善): 画像を視認性改善版に差し替え、
    // textAreaを再解析(旧: left/right 29.5, top 38.1, bottom 27.9)。
    // 正直な報告: 新画像は左右の雪・鳥居・鐘の装飾が中心寄りに配置されており、
    // 広範囲(3000件超)の候補を探索しても、5文字名の実測フォントサイズは
    // 旧デザイン(既存+旧short候補)の19pxに対し新デザインでは17pxが上限
    // (-2px)、12文字名は旧10px→新10pxで同点(改善なし)という結果になった。
    // 装飾との重なりを許容して数値を作る対応は行っておらず、これが新画像
    // そのものの安全領域の限界である。short/long候補は広い範囲で探索しても
    // 既存のtextArea自体を上回る候補が見つからなかったため追加していない。
    // 詳細は実装報告書を参照
    { frameId: "frame_213", trophyNumber: 213, trophyId: "trophy_213", displayName: "良いお年を", image: "assets/nameframes/name_frame_213.webp",
      textArea: { left: 17.5, right: 29.5, top: 35.8, bottom: 35.8 } },
    { frameId: "frame_214", trophyNumber: 214, trophyId: "trophy_214", displayName: "ファイナルヘブン", image: "assets/nameframes/name_frame_214.webp",
      textArea: { left: 32, right: 32, top: 40.9, bottom: 27 },
      textAreaVariants: { short: { left: 29, right: 29, top: 40.9, bottom: 29.3 }, long: { left: 22.5, right: 22.5, top: 40.9, bottom: 42.2 } } },
    { frameId: "frame_216", trophyNumber: 216, trophyId: "trophy_216", displayName: "E = mc²", image: "assets/nameframes/name_frame_216.webp",
      textArea: { left: 28, right: 28, top: 34.4, bottom: 28.8 },
      textAreaVariants: { short: { left: 24.5, right: 24.5, top: 34.8, bottom: 29.3 }, long: { left: 20.5, right: 20.5, top: 37.6, bottom: 42.2 } } },
    // No.217: 2026-12改修(非対称9種画像改善): 右端のみに「404」エラー装飾を
    // 配置した非対称デザインに差し替え(意図したデザインを維持)。textAreaを
    // 左右独立に再解析(旧: left/right 34, top 30.7, bottom 31.1 → 中心は
    // 約41.5%へ左寄りにシフト)。旧textAreaVariantsは破棄し新画像を対象に
    // 再生成した
    { frameId: "frame_217", trophyNumber: 217, trophyId: "trophy_217", displayName: "404 Not Found", image: "assets/nameframes/name_frame_217.webp",
      textArea: { left: 13.5, right: 30.5, top: 30.2, bottom: 29.7 },
      textAreaVariants: { long: { left: 10.5, right: 26.5, top: 39.5, bottom: 40.9 } } },
    // No.218: 2026-12改修(非対称9種画像改善): 右端のみに登山装備(ピッケル・
    // ザック)の装飾を配置した非対称デザインに差し替え。textAreaを左右独立に
    // 再解析(旧: left/right 34.5, top 32.1, bottom 41.3 → 中心は約41%へ
    // 左寄りにシフト)。旧textAreaVariantsは破棄し新画像を対象に再生成した
    { frameId: "frame_218", trophyNumber: 218, trophyId: "trophy_218", displayName: "エベレスト", image: "assets/nameframes/name_frame_218.webp",
      textArea: { left: 13.5, right: 31.5, top: 28.4, bottom: 30.2 },
      textAreaVariants: { long: { left: 8.5, right: 28.5, top: 35.3, bottom: 37.6 } } },

    // 【第5弾(今回、No.219・220・221・222・225・227・228・229・230・231)】
    // 対応するトロフィーの内部番号・正式名称は、実装前にjs/trophy.jsの
    // TROPHIES定義と1件ずつ照合済み。10件すべて内部番号=表示番号で一致し、
    // 依頼文の正式名称とも完全に一致したため、本バッチでは番号・名称の
    // 不一致はなし。10件すべて隠しトロフィー61種類(#195〜255)の範囲に
    // 属するが、No.220(東京スカイツリー)だけはjs/trophy.js側で
    // HIDDEN61_NOW_VISIBLE_NUMBER=220として明示的にhidden:falseとされており、
    // 未解放中でも正式名称・獲得条件がマスキングされない(他の9件は通常どおり
    // 「？？？？？？」表記)。この区別は既存のbuildFrameOption側の汎用ロジック
    // (trophyDef.hiddenを見るだけ)でそのまま正しく処理されるため、本ファイル
    // 側の特別な分岐は不要。
    // textAreaはPR#146以降の3候補方式(修正済みの目的関数: 代表的な名前長
    // (5文字・12文字)での実際のフォントサイズを直接最大化)で算出。基準の
    // textArea自体は、No.229(エンペラータイム。左側装飾がコンパクトで
    // 右側の赤いカーテンが比較的張り出しているため左右独立に解析)を除き、
    // 左右対称デザインのため不要な中心位置の移動を避け対称探索を用いた。
    // 2026-12追加確認: マージ前の最終確認で、No.219・230について左右
    // 非対称探索まで範囲を広げたところ、装飾と重ならず他の文字数も一切
    // 劣化させない安全な改善候補が新たに見つかったため、textAreaVariants
    // として追加した(基準のtextArea自体は無変更、既存の非劣化保証の仕組み
    // により常にフォールバックとして残る)。No.227は同じ広域再探索でも
    // 装飾と重ならずに現行(既存+long)を上回る候補が見つからなかったため、
    // 無変更のまま現状維持とした。
    { frameId: "frame_219", trophyNumber: 219, trophyId: "trophy_219", displayName: "マウント富士", image: "assets/nameframes/name_frame_219.webp",
      textArea: { left: 33.5, right: 33.5, top: 34.4, bottom: 39.5 },
      textAreaVariants: { short: { left: 29, right: 35, top: 37.6, bottom: 34.8 } } },
    { frameId: "frame_220", trophyNumber: 220, trophyId: "trophy_220", displayName: "東京スカイツリー", image: "assets/nameframes/name_frame_220.webp",
      textArea: { left: 28, right: 28, top: 31.6, bottom: 43.6 },
      textAreaVariants: { long: { left: 24.5, right: 24.5, top: 31.6, bottom: 47.3 } } },
    { frameId: "frame_221", trophyNumber: 221, trophyId: "trophy_221", displayName: "東京タワー", image: "assets/nameframes/name_frame_221.webp",
      textArea: { left: 31.5, right: 31.5, top: 36.2, bottom: 36.2 },
      textAreaVariants: { long: { left: 25.5, right: 25.5, top: 37.6, bottom: 41.8 } } },
    { frameId: "frame_222", trophyNumber: 222, trophyId: "trophy_222", displayName: "未来のロボット誕生", image: "assets/nameframes/name_frame_222.webp",
      textArea: { left: 31, right: 31, top: 34.8, bottom: 38.1 },
      textAreaVariants: { long: { left: 21.5, right: 21.5, top: 39, bottom: 45 } } },
    { frameId: "frame_225", trophyNumber: 225, trophyId: "trophy_225", displayName: "煩悩の数", image: "assets/nameframes/name_frame_225.webp",
      textArea: { left: 32.5, right: 32.5, top: 36.2, bottom: 39 },
      textAreaVariants: { long: { left: 25.5, right: 25.5, top: 40.4, bottom: 43.6 } } },
    { frameId: "frame_227", trophyNumber: 227, trophyId: "trophy_227", displayName: "アラビアンナイト", image: "assets/nameframes/name_frame_227.webp",
      textArea: { left: 34.5, right: 34.5, top: 32.5, bottom: 41.8 },
      textAreaVariants: { long: { left: 29.5, right: 29.5, top: 37.1, bottom: 47.8 } } },
    { frameId: "frame_228", trophyNumber: 228, trophyId: "trophy_228", displayName: "拍手喝采", image: "assets/nameframes/name_frame_228.webp",
      textArea: { left: 32, right: 32, top: 36.7, bottom: 33.9 },
      textAreaVariants: { long: { left: 27, right: 27, top: 42.2, bottom: 42.2 } } },
    // No.229: 皇帝をイメージした特別フレーム。左側のコンパクトな王冠装飾・
    // 右側の赤いカーテンという非対称デザインのため左右独立に解析した
    { frameId: "frame_229", trophyNumber: 229, trophyId: "trophy_229", displayName: "エンペラータイム", image: "assets/nameframes/name_frame_229.webp",
      textArea: { left: 24.5, right: 17.5, top: 44.6, bottom: 32.1 },
      textAreaVariants: { long: { left: 23.5, right: 14.5, top: 44.6, bottom: 36.7 } } },
    { frameId: "frame_230", trophyNumber: 230, trophyId: "trophy_230", displayName: "閃光のように", image: "assets/nameframes/name_frame_230.webp",
      textArea: { left: 33, right: 33, top: 33, bottom: 43.2 },
      textAreaVariants: { short: { left: 18.5, right: 39.5, top: 36.7, bottom: 36.7 }, long: { left: 18.5, right: 38, top: 36.7, bottom: 39 } } },
    // No.231: 特別仕様フレーム。上部中央の鳳凰・左右の「最速」「最強」の
    // 金文字・下部中央の宝石はすべて画像の一部として維持し、textAreaは
    // これらと重ならない中央の帯のみを対象に算出した
    { frameId: "frame_231", trophyNumber: 231, trophyId: "trophy_231", displayName: "最速最強", image: "assets/nameframes/name_frame_231.webp",
      textArea: { left: 23.5, right: 23.5, top: 40.4, bottom: 33 },
      textAreaVariants: { long: { left: 19, right: 19, top: 42.7, bottom: 37.6 } } },

    // 【第6弾(今回、No.232・233・234・235・236・237・238・242・244・246)】
    // 対応するトロフィーの内部番号・正式名称は、実装前にjs/trophy.jsの
    // TROPHIES定義と1件ずつ照合済み。10件すべて内部番号=表示番号で一致し、
    // すべて隠しトロフィー61種類(#195〜255)の範囲に属する(hidden:true、
    // 未解放中は既存のbuildFrameOptionの汎用ロジックで「？？？？？？」表記)。
    // No.232のみ、依頼文の表記「WWL」と正式名称「WWL（ワールド・ワイド・ラブ）」
    // に差異があったため、No.217と同様に既存の正式名称をdisplayNameに採用した。
    // 画像は採用済みの一覧画像から切り出し、白背景からのアルファ逆算で背景と
    // 中央を透過したもの(デザインの変更・再生成はしていない。10種類共通の
    // 等倍率で縮小し縦横比を保持)。No.244は三角形中央の空洞と円形メダリオン
    // 内側、No.242は天秤の隙間に見えていた背景も透過している。
    // textAreaは3候補方式(PR#146〜)の候補比較で算出: 左右対称・左右独立の
    // 探索を複数の基準行で行い(No.235の看板・No.242のGUILTYのように上に
    // 張り出す装飾があるため)、装飾と重ならない候補の中から、実際の
    // フォントサイズ(1・5・8・12文字)で基準(8文字向け)・short(5文字向け)・
    // long(12文字向け)を選んだ。基準textAreaは、ランキング画面(390px幅)で
    // 12文字名が安全領域内に収まる候補から選んでいる。算出手順は
    // tools/nameframe-textarea-pipeline/analyze-batch6.js を参照
    { frameId: "frame_232", trophyNumber: 232, trophyId: "trophy_232", displayName: "WWL（ワールド・ワイド・ラブ）", image: "assets/nameframes/name_frame_232.webp",
      textArea: { left: 21.5, right: 14.5, top: 34.4, bottom: 33 },
      textAreaVariants: { short: { left: 21.5, right: 18.5, top: 29.7, bottom: 33 }, long: { left: 18.5, right: 13.5, top: 35.3, bottom: 37.6 } } },
    // No.233のlongのみ総合品質点検の最終補足調査(12文字名が390px相当で
    // 11px基準をわずかに下回る問題)を受けて再探索・更新。既存textArea/
    // shortは変更せず、longのみ全候補から退行なし(c1/c5/c8は現状維持)で
    // c12が10→11pxに改善する候補に差し替えている。算出手順は
    // tools/nameframe-textarea-pipeline/reoptimize-batch6-233-235-246.js
    // と reoptimize-batch6-233-235-246-merge.js を参照
    { frameId: "frame_233", trophyNumber: 233, trophyId: "trophy_233", displayName: "新たなる伝説へ", image: "assets/nameframes/name_frame_233.webp",
      textArea: { left: 14.5, right: 29.5, top: 33.4, bottom: 33.9 },
      textAreaVariants: { short: { left: 17.5, right: 32.5, top: 32.1, bottom: 28.4 }, long: { left: 13, right: 28, top: 36.2, bottom: 36.7 } } },
    { frameId: "frame_234", trophyNumber: 234, trophyId: "trophy_234", displayName: "遥かなる時の彼方へ", image: "assets/nameframes/name_frame_234.webp",
      textArea: { left: 19.5, right: 7.5, top: 35.8, bottom: 28.8 },
      textAreaVariants: { short: { left: 21.5, right: 17.5, top: 27, bottom: 24.6 } } },
    { frameId: "frame_235", trophyNumber: 235, trophyId: "trophy_235", displayName: "やきとり", image: "assets/nameframes/name_frame_235.webp",
      textArea: { left: 15.5, right: 28.5, top: 41.8, bottom: 21.9 },
      textAreaVariants: { short: { left: 17.5, right: 31.5, top: 41.8, bottom: 18.2 }, long: { left: 14.5, right: 28.5, top: 44.6, bottom: 23.3 } } },
    { frameId: "frame_236", trophyNumber: 236, trophyId: "trophy_236", displayName: "ハットトリック", image: "assets/nameframes/name_frame_236.webp",
      textArea: { left: 11.5, right: 29.5, top: 35.3, bottom: 35.8 },
      textAreaVariants: { short: { left: 15.5, right: 32.5, top: 30.2, bottom: 29.7 } } },
    { frameId: "frame_237", trophyNumber: 237, trophyId: "trophy_237", displayName: "ロスタイムの奇跡", image: "assets/nameframes/name_frame_237.webp",
      textArea: { left: 12.5, right: 20.5, top: 34.4, bottom: 32.5 },
      textAreaVariants: { short: { left: 16.5, right: 22.5, top: 32.5, bottom: 27.9 }, long: { left: 12.5, right: 19.5, top: 34.4, bottom: 33.9 } } },
    { frameId: "frame_238", trophyNumber: 238, trophyId: "trophy_238", displayName: "サイクルヒット", image: "assets/nameframes/name_frame_238.webp",
      textArea: { left: 14.5, right: 19.5, top: 28.8, bottom: 32.5 },
      textAreaVariants: { short: { left: 14.5, right: 20.5, top: 28.8, bottom: 30.2 }, long: { left: 10.5, right: 16.5, top: 34.8, bottom: 39.5 } } },
    { frameId: "frame_242", trophyNumber: 242, trophyId: "trophy_242", displayName: "ギルティ", image: "assets/nameframes/name_frame_242.webp",
      textArea: { left: 9.5, right: 21.5, top: 38.5, bottom: 28.4 },
      textAreaVariants: { short: { left: 13.5, right: 29.5, top: 33.4, bottom: 21.9 } } },
    { frameId: "frame_244", trophyNumber: 244, trophyId: "trophy_244", displayName: "神々の力", image: "assets/nameframes/name_frame_244.webp",
      // 著作権・素材ライセンス点検 第2弾(2026-12)で画像を差し替えたため、
      // 新しい意匠(森の中の剣)の透過領域をピクセル単位で再計測し、
      // 装飾(alpha>12)と重ならない最大安全領域をブルートフォース探索した上で
      // 余裕を持たせた値に設定した(left/rightを0.5%刻みで総当たりし、
      // 12文字名のフォントサイズが最大になる安全な矩形を採用)
      textArea: { left: 28.5, right: 12.5, top: 33, bottom: 32 },
      textAreaVariants: { short: { left: 28.5, right: 12.5, top: 33, bottom: 32 }, long: { left: 28.5, right: 12.5, top: 33, bottom: 32 } } },
    { frameId: "frame_246", trophyNumber: 246, trophyId: "trophy_246", displayName: "光と闇", image: "assets/nameframes/name_frame_246.webp",
      textArea: { left: 13.5, right: 30.5, top: 36.2, bottom: 39.5 },
      textAreaVariants: { short: { left: 16.5, right: 35.5, top: 31.6, bottom: 29.7 }, long: { left: 12.5, right: 30.5, top: 38.5, bottom: 39.5 } } },

    // 【第7弾(今回、No.249・250・251・256・262・274・299・302・325・328)】
    // textAreaはPR#146以降の3候補方式(修正済みの目的関数: 代表的な名前長
    // (5文字・12文字)での実際のフォントサイズを直接最大化)で算出。手順は
    // tools/nameframe-textarea-pipeline/analyze-batch7.js参照。
    // No.249・251・256は上部中央の紋章に加え下部中央にも小さな装飾があり、
    // 縦方向の安全領域が他フレームより狭いため1・5・8文字の目標px(24/24/18)
    // に届かない(詳細は実装報告書参照、装飾との重なりを許容する対応は
    // 行っていない)。No.262・274・299・302・325・328は上部中央のエンブレムの
    // 下端とフレームごとに異なる実測クリアランスを個別に確保した。No.250は
    // 左側装飾(野球選手)がコンパクトなため左右独立に解析した
    { frameId: "frame_249", trophyNumber: 249, trophyId: "trophy_249", displayName: "チート疑惑", image: "assets/nameframes/name_frame_249.webp",
      textArea: { left: 11.5, right: 11.5, top: 47.3, bottom: 22.3 },
      // 画像修正(外周の白フリンジ残留除去)で右上の警告マーク周りに余白が
      // 生まれたため、短い名前向けの非対称候補を追加した(1/5文字で+1px、
      // 8/12文字は既存のまま劣化なし)
      textAreaVariants: { short: { left: 40.5, right: 12.5, top: 46.9, bottom: 21.4 }, long: { left: 10, right: 10, top: 47.3, bottom: 25.6 } } },
    { frameId: "frame_250", trophyNumber: 250, trophyId: "trophy_250", displayName: "グランドスラム", image: "assets/nameframes/name_frame_250.webp",
      textArea: { left: 20.5, right: 11.5, top: 37.1, bottom: 26.5 },
      textAreaVariants: { short: { left: 23.5, right: 16.5, top: 31.6, bottom: 21.9 }, long: { left: 19.5, right: 11.5, top: 39.5, bottom: 26.5 } } },
    { frameId: "frame_251", trophyNumber: 251, trophyId: "trophy_251", displayName: "大航海時代", image: "assets/nameframes/name_frame_251.webp",
      textArea: { left: 11.5, right: 11.5, top: 48.7, bottom: 22.8 },
      textAreaVariants: { long: { left: 10, right: 10, top: 48.7, bottom: 25.6 } } },
    { frameId: "frame_256", trophyNumber: 256, trophyId: "trophy_256", displayName: "世界三大料理", image: "assets/nameframes/name_frame_256.webp",
      textArea: { left: 19.5, right: 11.5, top: 48.3, bottom: 21.9 },
      textAreaVariants: { long: { left: 10, right: 10, top: 48.3, bottom: 26 } } },
    { frameId: "frame_262", trophyNumber: 262, trophyId: "trophy_262", displayName: "世界の大賢者", image: "assets/nameframes/name_frame_262.webp",
      textArea: { left: 12.5, right: 12.5, top: 48.3, bottom: 16.3 },
      textAreaVariants: { short: { left: 13, right: 13, top: 48.3, bottom: 13.1 }, long: { left: 10, right: 10, top: 51.5, bottom: 19.1 } } },
    { frameId: "frame_274", trophyNumber: 274, trophyId: "trophy_274", displayName: "雷龍の王国", image: "assets/nameframes/name_frame_274.webp",
      textArea: { left: 14, right: 14, top: 51.5, bottom: 12.1 },
      textAreaVariants: { long: { left: 10, right: 10, top: 51.5, bottom: 18.6 } } },
    { frameId: "frame_299", trophyNumber: 299, trophyId: "trophy_299", displayName: "コーヒーの道", image: "assets/nameframes/name_frame_299.webp",
      textArea: { left: 10.5, right: 10.5, top: 41.3, bottom: 18.6 },
      textAreaVariants: { short: { left: 13.5, right: 13.5, top: 41.3, bottom: 13.1 }, long: { left: 10, right: 10, top: 41.3, bottom: 19.6 } } },
    { frameId: "frame_302", trophyNumber: 302, trophyId: "trophy_302", displayName: "チョコの山", image: "assets/nameframes/name_frame_302.webp",
      textArea: { left: 10.5, right: 10.5, top: 42.7, bottom: 18.6 },
      textAreaVariants: { short: { left: 14, right: 14, top: 42.7, bottom: 12.6 }, long: { left: 10, right: 10, top: 42.7, bottom: 19.6 } } },
    { frameId: "frame_325", trophyNumber: 325, trophyId: "trophy_325", displayName: "F1の伝説", image: "assets/nameframes/name_frame_325.webp",
      // 著作権・素材ライセンス点検 第2弾(2026-12)で画像(F1ロゴ→無地の
      // ステアリングホイール+スピード装飾)を差し替えたため、新しい意匠の
      // 透過領域をピクセル単位でブルートフォース再計測し、装飾(alpha>12)と
      // 重ならない安全領域にtextArea/textAreaVariantsを再設定した
      textArea: { left: 16, right: 16, top: 35.5, bottom: 18 },
      textAreaVariants: { short: { left: 16, right: 16, top: 35.5, bottom: 18 } } },
    { frameId: "frame_328", trophyNumber: 328, trophyId: "trophy_328", displayName: "鍵盤に刻まれた三つの栄冠", image: "assets/nameframes/name_frame_328.webp",
      textArea: { left: 9.5, right: 9.5, top: 39.5, bottom: 22.3 },
      textAreaVariants: { short: { left: 14, right: 14, top: 38.1, bottom: 14.9 } } },
    // ---- 第8弾(No.370・386-394、謎解き/世界7不思議トロフィー) ----
    // 画像は2枚のシート(sheet1:370/386-389、sheet2:390-394)から実測alpha
    // バウンディングボックスで切り出し、720×216(10:3、既存70種と同一仕様)の
    // 透過キャンバスへ「変形させず収める(contain)」方式で配置した。元絵の
    // 縦横比が10:3と異なるため、各フレームとも上下または左右に自然な透過
    // 余白(レターボックス/ピラーボックス)が生じている(詳細は報告書参照)。
    // textAreaはanalyze-batch8.js(analyze-batch7.jsと同一方式)で実測・算出
    { frameId: "frame_370", trophyNumber: 370, trophyId: "trophy_370", displayName: "星の階段", image: "assets/nameframes/name_frame_370.webp",
      textArea: { left: 24.5, right: 24.5, top: 47.3, bottom: 27.4 },
      textAreaVariants: { short: { left: 28.5, right: 28.5, top: 47.3, bottom: 19.1 }, long: { left: 23.5, right: 23.5, top: 47.3, bottom: 31.1 } } },
    { frameId: "frame_386", trophyNumber: 386, trophyId: "trophy_386", displayName: "暗号作戦634", image: "assets/nameframes/name_frame_386.webp",
      textArea: { left: 29.5, right: 30.5, top: 44.1, bottom: 27.4 },
      textAreaVariants: { long: { left: 28.5, right: 28.5, top: 44.1, bottom: 41.3 } } },
    { frameId: "frame_387", trophyNumber: 387, trophyId: "trophy_387", displayName: "沈黙のエニグマ", image: "assets/nameframes/name_frame_387.webp",
      textArea: { left: 21.5, right: 21.5, top: 38.5, bottom: 27.4 },
      textAreaVariants: { short: { left: 24.5, right: 24.5, top: 37.6, bottom: 21.4 } } },
    { frameId: "frame_388", trophyNumber: 388, trophyId: "trophy_388", displayName: "第五の王座", image: "assets/nameframes/name_frame_388.webp",
      textArea: { left: 24.5, right: 24.5, top: 45, bottom: 31.6 },
      textAreaVariants: { long: { left: 23.5, right: 23.5, top: 46.9, bottom: 36.2 } } },
    { frameId: "frame_389", trophyNumber: 389, trophyId: "trophy_389", displayName: "時の羅針盤", image: "assets/nameframes/name_frame_389.webp",
      textArea: { left: 25.5, right: 28.5, top: 39.5, bottom: 36.2 },
      textAreaVariants: { short: { left: 29.5, right: 30.5, top: 39, bottom: 27.9 } } },
    // No.390: ユーザー指摘の要注意3種の1つ。改訂で確保した中央帯の縦余白を
    // 保つため、上(楽譜・ト音記号・星)/下(ピアノ鍵盤)の装飾から独立に
    // 最大の安全高さを取った(上下非対称)
    { frameId: "frame_390", trophyNumber: 390, trophyId: "trophy_390", displayName: "星を継ぐ者", image: "assets/nameframes/name_frame_390.webp",
      textArea: { left: 31.5, right: 31.5, top: 44.1, bottom: 38.5 },
      textAreaVariants: { long: { left: 31, right: 31, top: 45, bottom: 38.5 } } },
    // No.391: ユーザー指摘の要注意3種の1つ。上部中央の封蝋入り封筒・下部中央の
    // 紫の宝石と、alpha>12画素単位で非重なりを確認済み(overlay_batch8_391.png)
    { frameId: "frame_391", trophyNumber: 391, trophyId: "trophy_391", displayName: "沈黙の密書", image: "assets/nameframes/name_frame_391.webp",
      textArea: { left: 27, right: 27, top: 41.3, bottom: 37.1 },
      textAreaVariants: { short: { left: 29.5, right: 27.5, top: 40.9, bottom: 31.1 }, long: { left: 26.5, right: 25.5, top: 44.1, bottom: 39 } } },
    { frameId: "frame_392", trophyNumber: 392, trophyId: "trophy_392", displayName: "始まりの六旗", image: "assets/nameframes/name_frame_392.webp",
      textArea: { left: 22.5, right: 20.5, top: 52.9, bottom: 33.4 },
      textAreaVariants: { long: { left: 22.5, right: 22.5, top: 52.9, bottom: 30.2 } } },
    // No.393: ユーザー指摘の要注意3種の1つ。上部中央のコンパス・下部中央の
    // 宝石と、alpha>12画素単位で非重なりを確認済み(overlay_batch8_393.png)
    { frameId: "frame_393", trophyNumber: 393, trophyId: "trophy_393", displayName: "ミステリーハンター", image: "assets/nameframes/name_frame_393.webp",
      textArea: { left: 29, right: 29, top: 42.7, bottom: 33 },
      textAreaVariants: { long: { left: 28, right: 28, top: 42.7, bottom: 39.5 } } },
    // No.394「全知全能の神」: 他の9種・既存70種と異なり、中央を貫く光条
    // (階段奥の後光)の淡いグローが内側帯のほぼ全域(alpha>12)を覆っており、
    // 装飾と完全に重ならない候補が実在しない(anchorY 5〜210・幅下限5%まで
    // 緩めた総当たりでも0件。詳細はbatch8実装報告書を参照)。そのため
    // この1枠のみ、実測で装飾との重なりを概ね最小化しつつ実用的なフォント
    // サイズが得られる帯を採用した(帯内のalpha>200画素は約4.6%のみ=
    // クラウン/地球儀本体の輪郭にはほぼかからない。1/5/8文字で13px、
    // 12文字で11px)。他フレームと異なりtextAreaVariantsは追加していない
    // (この帯自体が1/5/8/12文字でほぼ同等の実効フォントサイズになるため)
    { frameId: "frame_394", trophyNumber: 394, trophyId: "trophy_394", displayName: "全知全能の神", image: "assets/nameframes/name_frame_394.webp",
      textArea: { left: 20, right: 20, top: 41, bottom: 37 } },
    // 【第9弾(今回、No.395-402・405・406)】トロフィー累計コレクターランク
    // 7段階(396-402、js/trophy.jsのCOLLECTOR_RANK_NUMBERS_ASC)+395(最初の
    // 累計トロフィー)+405「三冠王」+406「四天王」。画像は提供元で960×240px
    // (4:1)に統一されていたが、既存80種類の正式仕様(720×216px、10:3)に
    // 合わせ、全体を変形せず等比縮小(720÷4=180px)して720×216の透過
    // キャンバスへ上下均等(18px）のレターボックスで配置した(詳細は
    // batch9実装報告書を参照)。
    // textAreaは本弾の最優先事項(ユーザー指示: 名前領域の横幅を70-75%以上に
    // 広く取る)を反映し、分析スクリプト(analyze-batch9.js)の全候補のうち、
    // 装飾(alpha>12)と重ならない候補の中からフォントサイズ優先・同点時は
    // 横幅優先でタイブレークして選定した。
    { frameId: "frame_395", trophyNumber: 395, trophyId: "trophy_395", displayName: "チュートリアルは終わりだ", image: "assets/nameframes/name_frame_395.webp",
      textArea: { left: 11, right: 11, top: 43.6, bottom: 21.4 },
      textAreaVariants: { long: { left: 7.5, right: 7.5, top: 43.6, bottom: 27.4 } } },
    { frameId: "frame_396", trophyNumber: 396, trophyId: "trophy_396", displayName: "駆け出しハンター", image: "assets/nameframes/name_frame_396.webp",
      textArea: { left: 12.5, right: 12.5, top: 54.3, bottom: 22.3 } },
    { frameId: "frame_397", trophyNumber: 397, trophyId: "trophy_397", displayName: "シングルハンター", image: "assets/nameframes/name_frame_397.webp",
      textArea: { left: 13, right: 13, top: 46.9, bottom: 27.9 },
      textAreaVariants: { long: { left: 11.5, right: 11.5, top: 46.9, bottom: 29.7 } } },
    { frameId: "frame_398", trophyNumber: 398, trophyId: "trophy_398", displayName: "ダブルハンター", image: "assets/nameframes/name_frame_398.webp",
      textArea: { left: 12, right: 12, top: 45.9, bottom: 28.8 } },
    { frameId: "frame_399", trophyNumber: 399, trophyId: "trophy_399", displayName: "トリプルハンター", image: "assets/nameframes/name_frame_399.webp",
      textArea: { left: 12, right: 12, top: 46.4, bottom: 30.2 } },
    // No.400-402(エピック/レジェンド/ミシック)は中央装飾が一切ない採用
    // デザイン(意図的、再加工していない)。装飾との重なりは構造上発生しない
    // ため、本弾の最優先事項である横幅70-75%+をそのままbaseで追求できる。
    // ただしリング状の縁取り自体の形状(角が丸いスタジアム型)により、横に
    // 広げるほど上下の安全な帯が幾何学的に狭くなる(装飾ではなく縁取り自体
    // の形による制約)。横幅58-61%なら1/5文字18-20px・8文字16-17pxまで
    // 伸ばせる一方、baseの75-76%幅では14-15pxへ下がる明確なトレードオフが
    // ある。
    // 【修正ラウンド(PR#156レビュー後、高さ方向の再探索)】当初はこの
    // 「より狭いが大きい文字」候補をshort変異体として追加していなかった
    // (getEffectiveTextAreaが常にフォントサイズ最大の候補を自動選択する
    // 構造のため、追加すると実際の名前の多くがそちらを選んでしまい、横幅
    // 優先の方針と矛盾すると判断していたため)。しかし本ラウンドでは、
    // 1/5/8/12文字の表示サイズを(マイプロフィール・ランキング画面の
    // 視認性を優先して)可能な限り大きくすることが明示的な優先事項となり、
    // getEffectiveTextArea/getEffectiveBoxFitは「名前ごとに既存/short/long
    // のうちフォントサイズが最大になる候補を選ぶ」非劣化保証つきの構造
    // (existingが必ず下限として残る)であることを踏まえ、この狭いが
    // 大きい文字になる候補をshortとして追加した。これにより1/5/8文字の
    // 名前は自動的に短縮候補(大きい文字)を使うようになり、12文字名は
    // 引き続きbase(75-76%幅)を使う(短縮候補のc12フォントはbaseより
    // 小さいため、既存ロジックにより自動的にbaseが選ばれる)。base自体は
    // 無変更のため、横幅70-75%+の達成状況・12文字名の表示は一切変わらない
    // (非劣化: tools/nameframe-textarea-pipeline/find-short-opportunities.js
    // で実機検証済み)。
    { frameId: "frame_400", trophyNumber: 400, trophyId: "trophy_400", displayName: "エピックハンター", image: "assets/nameframes/name_frame_400.webp",
      textArea: { left: 12.5, right: 12.5, top: 39.9, bottom: 33.9 },
      textAreaVariants: { short: { left: 21.5, right: 21.5, top: 33.9, bottom: 33 } } },
    { frameId: "frame_401", trophyNumber: 401, trophyId: "trophy_401", displayName: "レジェンドハンター", image: "assets/nameframes/name_frame_401.webp",
      textArea: { left: 12, right: 12, top: 39.5, bottom: 37.1 },
      textAreaVariants: { short: { left: 22, right: 22, top: 33.9, bottom: 34.4 } } },
    { frameId: "frame_402", trophyNumber: 402, trophyId: "trophy_402", displayName: "ミシックハンター", image: "assets/nameframes/name_frame_402.webp",
      textArea: { left: 12.5, right: 12.5, top: 39.5, bottom: 34.8 },
      textAreaVariants: { short: { left: 19.5, right: 19.5, top: 35.8, bottom: 34.4 } } },
    { frameId: "frame_405", trophyNumber: 405, trophyId: "trophy_405", displayName: "三冠王", image: "assets/nameframes/name_frame_405.webp",
      textArea: { left: 12.5, right: 12.5, top: 51, bottom: 27.4 } },
    // No.406「四天王」: 左右対称に4個の宝石(赤・青・緑・紫)が配置され、
    // 397-399の星クラスタより横方向に広く張り出すデザインのため、実測の結果
    // 装飾に重ならない横幅の上限は約67%に留まる(70%以上にするには装飾へ
    // 重なってしまうことを実測で確認済み。400-402と異なり、こちらは本当に
    // 装飾による構造的な制約)。
    { frameId: "frame_406", trophyNumber: 406, trophyId: "trophy_406", displayName: "四天王", image: "assets/nameframes/name_frame_406.webp",
      textArea: { left: 16.5, right: 16.5, top: 48.7, bottom: 29.7 } },

    // 【第10弾(今回、最終弾)】No.412・414・415・419・420・421・422・423・
    // 424・425。既存90種類に追加し合計100種類となる。全10件、実装前に
    // js/trophy.jsのSTAGE_COMMON_DEFINITIONSと番号・正式名称・条件文・
    // hidden状態(全てfalse)を1件ずつ突合し完全一致を確認済み(専用テストの
    // テスト103)。textArea初期値はtools/nameframe-textarea-pipeline/
    // analyze-batch10.jsによる候補探索・本番の計算式での評価を経て決定した
    // 値(詳細はPR報告書参照)。No.425「世界の真理」は全ネームフレームの
    // 最上位にあたる特別仕様で、安全な表示領域の確保状況の詳細な実測値・
    // 判断根拠は該当エントリ直前のコメントに記載する。
    // No.412「十万の軌跡」: PR #158修正ラウンドで、採用アートワークに
    // 元々描かれていた不透明な(alpha約250〜253)アイボリー系の「名札
    // プレート」を透過処理した(詳細はtools/nameframe-textarea-pipeline/
    // fix-batch10-transparency.js・PR報告書「透過処理」節を参照。周囲の
    // 金属装飾・宝石等は一切変更していない)。これに伴い、他96種類と同じ
    // 標準の安全領域探索(alpha>12を装飾境界とみなす)が使えるようになった
    // ため、textAreaは改めてtools/nameframe-textarea-pipeline/
    // reoptimize-batch10-fontsize.jsで再探索した値を使用する。短い名前
    // (1〜8文字程度)向けに、より縦方向の安全帯を広げたtextAreaVariants.
    // shortを追加(12文字名の表示はこのtextArea=baseが引き続き担当。
    // 非劣化はgetEffectiveTextAreaの最大選択により構造的に保証される)。
    // なお本textArea(base)は元の名札プレート実測範囲を踏襲した値のため、
    // 標準マージン1.5%の候補に置き換えるとc8(8文字)が1px縮む(実際に検証
    // 済み)。実測クリアランスは約0.76%(約1.6px)あり装飾と重ならないことを
    // 独立検証済みのため、フォントサイズを犠牲にしてまで置き換えていない
    // (tests/playwright_nameframes_batch10.test.jsのテスト106で、この3件
    // (412/414/415)のみ検証マージンを0.6%として明記・検証する)。
    { frameId: "frame_412", trophyNumber: 412, trophyId: "trophy_412", displayName: "十万の軌跡", image: "assets/nameframes/name_frame_412.webp",
      textArea: { left: 27.8, right: 27.5, top: 47.2, bottom: 32.4 },
      textAreaVariants: { short: { left: 29, right: 29, top: 45, bottom: 32.1 } } },
    // No.414「継続は力なり」: No.412と同じく、PR #158修正ラウンドで名札
    // プレートを透過処理した(詳細はNo.412のコメントを参照)。短い名前向けの
    // textAreaVariants.shortも同様に再探索の上追加した。textArea(base)の
    // 実測クリアランスは約0.64%(約1.4px)で、No.412と同じ理由により
    // 標準マージン1.5%の候補への置き換えは行っていない(置き換えるとc8が
    // 13→12pxに縮む)。
    { frameId: "frame_414", trophyNumber: 414, trophyId: "trophy_414", displayName: "継続は力なり", image: "assets/nameframes/name_frame_414.webp",
      textArea: { left: 28.9, right: 25.1, top: 43.1, bottom: 34.3 },
      textAreaVariants: { short: { left: 30, right: 30, top: 41.3, bottom: 33.9 } } },
    // No.415「百日の冒険」: No.412と同じく、PR #158修正ラウンドで名札
    // プレートを透過処理した(詳細はNo.412のコメントを参照)。再探索の結果、
    // 既存のtextAreaが装飾(alpha>12)と重ならない範囲で到達可能な最大の
    // 縦横比(幅38%・高さ約22%)に既に達しており、short/long候補を追加しても
    // いずれの文字数でも改善しないことを確認したため、textArea自体は変更して
    // いない(無理にvariantsを追加しない)。実測クリアランスは約0.73%
    // (約1.6px)で、No.412/414と同じ理由により標準マージン1.5%の候補への
    // 置き換えは行っていない(置き換えるとc8が11→10pxに縮む)。
    { frameId: "frame_415", trophyNumber: 415, trophyId: "trophy_415", displayName: "百日の冒険", image: "assets/nameframes/name_frame_415.webp",
      textArea: { left: 28.3, right: 31.7, top: 42.1, bottom: 35.2 } },
    // No.419「万国の覇者」【2026-12 新アートワーク差し替え】: ユーザーが
    // 新たに制作した代替アートワーク(nameframe_419_transparent.png、
    // 1536x512・3:1)へ差し替えた。旧アートワークは上部中央の王冠・地球儀と
    // 下部中央の宝石飾りが画像の縦中央で大きく張り出す「ピンチ」構造を持ち、
    // textAreaの高さが構造的に16%程度までしか取れなかったが、新アートワーク
    // は中央列の実測クリアランスが44.5%(旧18〜22%程度から大幅改善、
    // No.423/424級)まで拡大しており、この構造的制約は解消されている。
    // 720x216へのcontain-fit変換はtools/nameframe-textarea-pipeline/
    // convert-batch10-remake.js(変形なし、トリミング+等縮尺配置のみ)。
    // textArea/textAreaVariantsは旧アートワーク向けの値を一切引き継がず、
    // tools/nameframe-textarea-pipeline/reoptimize-batch10-remake-fontsize.js
    // で新画像の全域をゼロから総当たり再探索した(ALPHA_THRESHOLD=12、
    // 安全マージン1.5%、verifyNoOverlapで非重なりを検証済み)。
    { frameId: "frame_419", trophyNumber: 419, trophyId: "trophy_419", displayName: "万国の覇者", image: "assets/nameframes/name_frame_419.webp",
      textArea: { left: 15.5, right: 15.5, top: 50.6, bottom: 27 },
      textAreaVariants: { short: { left: 31.5, right: 31.5, top: 36.2, bottom: 20.5 }, long: { left: 18.5, right: 18.5, top: 46.9, bottom: 21.9 } } },
    // No.420「万都の支配者」【2026-12 新アートワーク差し替え】: ユーザーが
    // 新たに制作した代替アートワーク(nameframe_420_transparent.png、
    // 1536x512・3:1)へ差し替えた。旧アートワークの中央列クリアランスは
    // 実測21.8%相当だったのに対し、新アートワークは39.5%まで改善している
    // (ただし今回4枚の中では相対的に最も控えめな改善幅であり、12文字名の
    // フォントサイズは目標値(ja約10〜11px/Latin14〜15px)にわずかに届かない
    // 9px/13pxが装飾(alpha>12)と重ならない範囲での構造的な天井であることを
    // 画像全域の総当たり再探索で確認済み)。変換・再探索の方法はNo.419と同じ
    // (convert-batch10-remake.js・reoptimize-batch10-remake-fontsize.js)。
    { frameId: "frame_420", trophyNumber: 420, trophyId: "trophy_420", displayName: "万都の支配者", image: "assets/nameframes/name_frame_420.webp",
      textArea: { left: 26, right: 26, top: 41.8, bottom: 39.5 },
      textAreaVariants: { short: { left: 30.5, right: 30.5, top: 39.5, bottom: 25.6 }, long: { left: 25.5, right: 27.5, top: 41.8, bottom: 36.7 } } },
    // No.421「世界を統べる者」【2026-12 新アートワーク差し替え】: ユーザーが
    // 新たに制作した代替アートワーク(nameframe_421_transparent.png、
    // 1536x512・3:1)へ差し替えた。旧アートワークは左右の地図/コンパス・
    // 船/地球儀イラストが縦方向に大きく張り出し、中央列クリアランスが
    // 実測18.5%程度に留まっていたが、新アートワークは44.1%まで改善して
    // おり(No.423級)、旧来の構造的制約は解消された。変換・再探索の方法は
    // No.419と同じ。画像全域の総当たり再探索の結果、短い名前向けの
    // textAreaVariants.shortのみが既存のtextArea(base)を上回り、longに
    // 相当する候補はbaseを上回らなかったため採用していない。
    { frameId: "frame_421", trophyNumber: 421, trophyId: "trophy_421", displayName: "世界を統べる者", image: "assets/nameframes/name_frame_421.webp",
      textArea: { left: 20.5, right: 24.5, top: 36.2, bottom: 39 },
      textAreaVariants: { short: { left: 29.5, right: 29.5, top: 36.2, bottom: 19.1 } } },
    // No.422「全知の探究者」: 左右の書物/コンパス・天球儀/望遠鏡のイラストと
    // 重ならない帯を採用。PR #158修正ラウンドでも再探索したが、現状の
    // textArea+shortが既に最良であることを確認し、変更していない。
    { frameId: "frame_422", trophyNumber: 422, trophyId: "trophy_422", displayName: "全知の探究者", image: "assets/nameframes/name_frame_422.webp",
      textArea: { left: 27.5, right: 27.5, top: 39.9, bottom: 36.7 },
      textAreaVariants: { short: { left: 29, right: 29, top: 38.5, bottom: 36.7 } } },
    // No.423「世界の果てまで」: 上部中央の翼、左右の世界遺産イラスト群と
    // 重ならない帯を採用
    { frameId: "frame_423", trophyNumber: 423, trophyId: "trophy_423", displayName: "世界の果てまで", image: "assets/nameframes/name_frame_423.webp",
      textArea: { left: 21.5, right: 21.5, top: 36.7, bottom: 41.8 },
      textAreaVariants: { short: { left: 28, right: 28, top: 35.8, bottom: 28.4 }, long: { left: 22.5, right: 24.5, top: 35.8, bottom: 39 } } },
    // No.424「殿堂入り」: 上部中央の王冠、左の神殿、右のトロフィーと
    // 重ならない帯を採用
    { frameId: "frame_424", trophyNumber: 424, trophyId: "trophy_424", displayName: "殿堂入り", image: "assets/nameframes/name_frame_424.webp",
      textArea: { left: 23.5, right: 23.5, top: 40.9, bottom: 29.7 },
      textAreaVariants: { short: { left: 27.5, right: 27.5, top: 40.4, bottom: 26.5 } } },
    // No.425「世界の真理 ～アカシック・レコード～」【2026-12 新アートワーク
    // 差し替え】: 全ネームフレームの頂点となる特別仕様(宇宙を思わせる深い
    // 色彩・紫/青/虹色の光沢・神秘的な書物・鳳凰と光の階段)。ユーザーが
    // 新たに制作した代替アートワーク(nameframe_425_transparent.png、
    // 1536x512・3:1)へ差し替えた。旧アートワークは発光のハロー表現が
    // 中央列に張り出し、中央列クリアランスが実測20%前後に留まっていたが、
    // 新アートワークは42.4%まで改善しており(No.423級)、旧来の構造的制約は
    // 解消された。変換・再探索の方法はNo.419と同じ(低αのソフトな発光・
    // 光彩縁(alpha 1〜40)を多数含むが、近白色のフリンジ(白浮き残留)は
    // ゼロであることを目視・画素走査の双方で確認済み)。textAreaVariants の
    // longは1〜8文字・12文字(ja/Latin)のいずれの代表名でもshortを上回る
    // ことはないが、9文字名ではshortより+1px有利になる(1〜8文字・12文字の
    // 間に挟まれる中間の文字数での取りこぼしを防ぐための安全網として採用)。
    { frameId: "frame_425", trophyNumber: 425, trophyId: "trophy_425", displayName: "世界の真理 ～アカシック・レコード～", image: "assets/nameframes/name_frame_425.webp",
      textArea: { left: 22.5, right: 24.5, top: 38.1, bottom: 41.8 },
      textAreaVariants: { short: { left: 24.5, right: 24.5, top: 34.8, bottom: 22.3 }, long: { left: 23.5, right: 24.5, top: 34.8, bottom: 25.6 } } },
  ];

  const DEFAULT_TEXT_AREA = { left: 32, right: 32, top: 38, bottom: 32 };

  function getTextArea(frameId) {
    const def = getDefinition(frameId);
    return (def && def.textArea) ? def.textArea : DEFAULT_TEXT_AREA;
  }

  // ---------- 名前表示の最適化(3候補方式): 既存textArea + textAreaVariants
  // (short/long)。2026-12実装。各フレームの既存textAreaは不変のまま、
  // 追加の候補(5文字程度向けのshort、12文字向けのlong)を任意で持てるように
  // する(【省略時は既存のtextAreaのみにフォールバック】要件)。
  // 選定は「実際のフォントサイズ計算式(fitSingleLineFontPxForArea/
  // fitBoxToMaxWidthForArea)で結果のフォントサイズが最大になる候補」を
  // 都度計算して選ぶ(文字数のしきい値による簡易判定ではない)。
  // existingを基準値として開始し、厳密に上回った場合のみ candidate に
  // 入れ替えるため、(1)既存より悪化することは構造上あり得ない
  // (非劣化保証)、(2)同点のときは既存(またはより先に調べた候補)が残る
  // (タイブレークは既存優先)。候補を調べる順序はshort→longに固定している
  // ため、short・long同点の場合はshortが優先される(この順序自体は仕様
  // 判断であり、恣意的な順序依存を避けるためここに明記する)。
  function isValidTextAreaCandidate(area) {
    if (!area || typeof area !== "object") return false;
    const keys = ["left", "right", "top", "bottom"];
    for (const k of keys) {
      const v = area[k];
      if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return false;
    }
    if (area.left + area.right >= 100) return false;
    if (area.top + area.bottom >= 100) return false;
    return true;
  }

  // name/boxWidthPx/boxHeightPxが固定(マイプロフィール画面・シェア画像の
  // ように、箱のサイズを先に決めてフォントサイズ側を解く画面)で使う選定。
  // 戻り値 {area, fontPx, variant} のうち、areaはCSS変数/Canvas座標の
  // どちらにも使える%インセット、fontPxはそのまま適用できるpx値
  function getEffectiveTextArea(frameId, name, boxWidthPx, boxHeightPx, opts) {
    const existingArea = getTextArea(frameId);
    let best = {
      area: existingArea,
      fontPx: fitSingleLineFontPxForArea(name, existingArea, boxWidthPx, boxHeightPx, opts),
      variant: "existing",
    };
    const def = getDefinition(frameId);
    const variants = (def && def.textAreaVariants) || {};
    for (const key of ["short", "long"]) {
      const candidate = variants[key];
      if (!isValidTextAreaCandidate(candidate)) continue;
      const fontPx = fitSingleLineFontPxForArea(name, candidate, boxWidthPx, boxHeightPx, opts);
      if (fontPx > best.fontPx) best = { area: candidate, fontPx, variant: key };
    }
    return best;
  }

  // maxWidthPxが固定(ランキング画面のように、行の空き幅を上限としてフォント
  // サイズ・箱の大きさの両方を解く画面)で使う選定。構造・非劣化保証・
  // タイブレークの考え方はgetEffectiveTextAreaと同一
  function getEffectiveBoxFit(frameId, name, maxWidthPx, opts) {
    const existingArea = getTextArea(frameId);
    const existingFit = fitBoxToMaxWidthForArea(name, existingArea, maxWidthPx, opts);
    let best = { area: existingArea, fontPx: existingFit.fontPx, boxWidth: existingFit.boxWidth, boxHeight: existingFit.boxHeight, variant: "existing" };
    const def = getDefinition(frameId);
    const variants = (def && def.textAreaVariants) || {};
    for (const key of ["short", "long"]) {
      const candidate = variants[key];
      if (!isValidTextAreaCandidate(candidate)) continue;
      const fit = fitBoxToMaxWidthForArea(name, candidate, maxWidthPx, opts);
      if (fit.fontPx > best.fontPx) best = { area: candidate, fontPx: fit.fontPx, boxWidth: fit.boxWidth, boxHeight: fit.boxHeight, variant: key };
    }
    return best;
  }

  // ---------- 名前の表示処理(共通化): マイプロフィール画面・ランキング
  // 画面の両方から使う、フレーム上に重ねるプレイヤー名のフォントサイズ
  // 計算ロジック。プロフィール名は最大12文字(PROFILE_NAME_MAX_LENGTH、
  // js/profile.js)まで許可されるため、その上限まで1行表示(改行しない)
  // を維持できるよう、実測した文字幅から必要なフォントサイズを逆算する。
  // DOM要素のscrollWidth等に頼らずcanvasで直接文字幅を測るため、画面に
  // 挿入する前(ランキングの動的な枠サイズ決定など)でも使える
  let measureCanvas = null;
  function measureTextWidthPx(text, fontPx, fontWeight, fontFamily) {
    if (!measureCanvas) measureCanvas = document.createElement("canvas");
    const ctx = measureCanvas.getContext("2d");
    ctx.font = `${fontWeight || 800} ${fontPx}px ${fontFamily || "sans-serif"}`;
    return ctx.measureText(text || "").width;
  }

  // 全フレーム画像共通の縦横比(720:216 = 10:3 → height = width×0.3)。
  // マイプロフィール画面(固定サイズの箱に収まるフォントサイズを逆算)・
  // ランキング画面(フォントサイズに収まる箱の大きさを逆算)の両方で同じ
  // 定数を使うことで、画像サイズの仕様(【2.画像処理】項)を一箇所にまとめる
  const FRAME_ASPECT_HEIGHT_RATIO = 0.3;

  // 名前(1行)が指定フォントサイズで収まるために必要な最小ボックス幅(px)を
  // 返す、両画面共通の下請け計算。横方向(実測した文字幅をtextAreaの横幅
  // 比率で割り戻す)・縦方向(行の高さをtextAreaの縦幅比率で割り戻し、
  // フレームの縦横比から対応する幅に換算する)の両方の制約を満たす幅のうち
  // 大きい方を返す(どちらか一方だけでは不十分なため)
  // areaを直接受け取る下請け本体(textAreaVariants候補の評価にも使う共通
  // 処理)。requiredBoxWidthForFontはこれにgetTextArea(frameId)を渡すだけの
  // 薄いラッパーとして後方互換を保つ
  function requiredBoxWidthForArea(name, area, fontPx, opts) {
    const o = opts || {};
    const horizFrac = Math.max(0.05, 1 - (area.left + area.right) / 100);
    const vertFrac = Math.max(0.05, 1 - (area.top + area.bottom) / 100);
    const lineHeightFactor = o.lineHeightFactor || 1.15;
    const fontWeight = o.fontWeight || 800;
    const fontFamily = o.fontFamily || "sans-serif";

    const textW = measureTextWidthPx(name, fontPx, fontWeight, fontFamily);
    const neededByWidth = textW / horizFrac;
    const lineH = fontPx * lineHeightFactor;
    const neededByHeight = (lineH / vertFrac) / FRAME_ASPECT_HEIGHT_RATIO;
    return Math.max(neededByWidth, neededByHeight);
  }

  function requiredBoxWidthForFont(name, frameId, fontPx, opts) {
    return requiredBoxWidthForArea(name, getTextArea(frameId), fontPx, opts);
  }

  // 指定したボックスサイズ(boxWidthPx×boxHeightPx、フレーム画像の表示
  // サイズそのもの)とフレームのtextArea(安全表示領域)に対して、名前が
  // 改行せず1行に収まる最大のフォントサイズ(px)を返す(マイプロフィール
  // 画面用: 箱のサイズは固定し、フォントサイズ側を解く)。どれだけ縮小
  // しても収まらない極端なケース(非常に長い名前×非常に狭いフレーム)では、
  // 最後まで縮小した結果をそのまま返す(呼び出し側で改行フォールバックを
  // 行わないことを前提に、装飾の外側にはみ出さない範囲で可能な限り小さくする)
  function fitSingleLineFontPxForArea(name, area, boxWidthPx, boxHeightPx, opts) {
    const o = opts || {};
    const minFontPx = o.minFontPx || 7;
    let fontPx = o.maxFontPx || Math.floor(boxHeightPx);
    if (fontPx < 1) fontPx = 1;

    while (fontPx > minFontPx && requiredBoxWidthForArea(name, area, fontPx, o) > boxWidthPx) {
      fontPx -= 1;
    }
    while (fontPx > 1 && requiredBoxWidthForArea(name, area, fontPx, o) > boxWidthPx) {
      fontPx -= 1;
    }
    return fontPx;
  }

  function fitSingleLineFontPx(name, frameId, boxWidthPx, boxHeightPx, opts) {
    return fitSingleLineFontPxForArea(name, getTextArea(frameId), boxWidthPx, boxHeightPx, opts);
  }

  // 指定したフォントサイズの範囲(target→min)の中で、名前が利用可能幅
  // (maxWidthPx)に収まる最大のフォントサイズと、そのときに必要な
  // ボックスの大きさ(縦横比はFRAME_ASPECT_HEIGHT_RATIOで固定)を返す
  // (ランキング画面用: フォントサイズ側を先に決め、箱のサイズを解く)。
  // 改行は行わない前提のため、下限まで縮めても収まらない場合は
  // maxWidthPxぴったりの箱で返す(装飾との重なりより、行の幅を超える
  // ことの回避を優先する)
  function fitBoxToMaxWidthForArea(name, area, maxWidthPx, opts) {
    const o = opts || {};
    const targetFontPx = o.targetFontPx || 20;
    const minFontPx = o.minFontPx || 10;

    let fontPx = targetFontPx;
    let boxWidth = requiredBoxWidthForArea(name, area, fontPx, o);
    while (boxWidth > maxWidthPx && fontPx > minFontPx) {
      fontPx -= 1;
      boxWidth = requiredBoxWidthForArea(name, area, fontPx, o);
    }
    boxWidth = Math.min(boxWidth, maxWidthPx);
    return { fontPx, boxWidth, boxHeight: boxWidth * FRAME_ASPECT_HEIGHT_RATIO };
  }

  function fitBoxToMaxWidth(name, frameId, maxWidthPx, opts) {
    return fitBoxToMaxWidthForArea(name, getTextArea(frameId), maxWidthPx, opts);
  }

  function getAllDefinitions() {
    return NAME_FRAME_DEFINITIONS.slice();
  }

  function getDefinition(frameId) {
    return NAME_FRAME_DEFINITIONS.find((f) => f.frameId === frameId) || null;
  }

  // 解放判定: 対応トロフィーが現在のプロフィール(＝現在ロード中の
  // TrophyModule、STORAGE_PREFIXが切り替わっているため常に「現在選択中の
  // プロフィール」のデータを見る)で獲得済みかどうかだけで決まる。国旗・
  // 首都で獲得状況が分かれるトロフィー(mode:"both")は、どちらか一方の
  // 獲得で解放する(TrophyModule.isEarnedAnySide、称号・お気に入りと同じ
  // 共通ロジック)。これ以外の解放条件(フレーム専用の達成・課金等)は
  // 存在せず、フレームの解放によって新たにトロフィーが付与されることもない
  function isUnlocked(frameId) {
    const def = getDefinition(frameId);
    if (!def || typeof TrophyModule === "undefined" || typeof TrophyModule.isEarnedAnySide !== "function") return false;
    return TrophyModule.isEarnedAnySide(def.trophyId);
  }

  // ランキング等、アクティブ以外のプロフィールの装備フレームを表示する
  // ための解放判定。判定対象は「そのフレームを装備しているプロフィール
  // 自身」の獲得状況で、閲覧中(アクティブ)のプロフィールの獲得状況には
  // 依存しない。未獲得のフレームは従来どおり表示しない(読み取り専用)
  function isUnlockedForProfile(frameId, profileId) {
    const def = getDefinition(frameId);
    if (!def || typeof TrophyModule === "undefined" || typeof TrophyModule.isEarnedAnySideForProfile !== "function") return false;
    return TrophyModule.isEarnedAnySideForProfile(def.trophyId, profileId);
  }

  function getUnlockedDefinitions() {
    return NAME_FRAME_DEFINITIONS.filter((f) => isUnlocked(f.frameId));
  }

  // ---------- ネームフレーム選択画面 ----------
  // 100種類まで増える前提のため、縦一列のスクロールリストにする(グリッドで
  // 列数を増減させる必要がなく、件数が増えても操作性が変わらない)。
  // 隠しトロフィー(def.hidden)に対応するフレームは、未解放の間は既存の
  // トロフィー一覧画面と同じ「？？？？？？」表記で名称・獲得条件を伏せる
  // (第1弾の10種類はすべて非隠しトロフィーのため実際には発動しないが、
  // 今後のバッチで隠しトロフィー対応フレームを追加した場合に備える)
  function buildStandardOption(currentFrameId) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "nameframe-option" + (currentFrameId === null ? " is-equipped" : "");
    card.setAttribute("role", "option");
    card.setAttribute("aria-selected", String(currentFrameId === null));
    card.innerHTML =
      `<span class="nameframe-option-preview nameframe-option-preview-standard" aria-hidden="true">標準</span>` +
      `<span class="nameframe-option-info">` +
      `<span class="nameframe-option-name">標準フレーム</span>` +
      `<span class="nameframe-option-status">${currentFrameId === null ? "装備中" : "枠線のみの標準デザイン"}</span>` +
      `</span>`;
    card.addEventListener("click", () => equipFrame(null));
    return card;
  }

  function buildFrameOption(def, currentFrameId) {
    const unlocked = isUnlocked(def.frameId);
    const trophyDef = (typeof TrophyModule !== "undefined" && typeof TrophyModule.getDefinition === "function")
      ? TrophyModule.getDefinition(def.trophyId) : null;
    const isSecretHidden = !unlocked && trophyDef && trophyDef.hidden;
    const equipped = currentFrameId === def.frameId;
    const displayName = isSecretHidden ? "？？？？？？" : def.displayName;
    const condition = isSecretHidden ? "" : (trophyDef ? trophyDef.condition : "");

    const card = document.createElement("button");
    card.type = "button";
    card.className = "nameframe-option" + (equipped ? " is-equipped" : "") + (unlocked ? "" : " is-locked");
    card.disabled = !unlocked;
    card.setAttribute("role", "option");
    card.setAttribute("aria-selected", String(equipped));

    const previewHtml = unlocked
      ? `<img src="${def.image}" alt="" class="nameframe-option-img">`
      : `<span class="nameframe-option-locked-icon" aria-hidden="true"><svg class="icon-svg" viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="9.5" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.8"></rect><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"></path></svg></span>`;

    const statusHtml = equipped
      ? `<span class="nameframe-option-status">装備中</span>`
      : (unlocked ? "" : `<span class="nameframe-option-condition">${condition}</span>`);

    card.innerHTML =
      `<span class="nameframe-option-preview${unlocked ? "" : " is-locked"}">${previewHtml}</span>` +
      `<span class="nameframe-option-info">` +
      `<span class="nameframe-option-name">${displayName}</span>` +
      statusHtml +
      `</span>`;

    if (unlocked) card.addEventListener("click", () => equipFrame(def.frameId));
    return card;
  }

  // この画面を閉じた時にどこへ戻るか("screen-profile-manage"または
  // "screen-profile-myprofile")。プロフィール編集画面の「ネームフレームを
  // 変更」ボタン・マイプロフィール画面のネームフレームタップのどちらから
  // 開いた場合でも、正しい入口へ戻れるようにする(js/profile.jsの
  // changeFlagモード・js/titleselect.jsのreturnScreenと同じ仕組み)
  let nameFrameSelectReturnTo = "screen-profile-manage";

  // フレームを選択(標準フレームを含む)した直後、またはこの画面の
  // 「戻る」を押した際に呼ぶ共通の終了処理。装備の確定・取消にかかわらず
  // 常に入口へ戻る(ネームフレーム選択はタップ即時適用のUIのため、
  // 「戻る」=キャンセル、フレームをタップ=確定、という単純な対応にする)
  function closeSelectScreen() {
    const target = nameFrameSelectReturnTo;
    nameFrameSelectReturnTo = "screen-profile-manage";
    if (target === "screen-profile-myprofile" && typeof MyProfileModule !== "undefined" && typeof MyProfileModule.open === "function") {
      MyProfileModule.open();
    } else if (typeof showScreen === "function") {
      showScreen(target);
    }
  }

  function equipFrame(frameId) {
    if (typeof ProfileModule === "undefined") return;
    const active = ProfileModule.getActiveProfile();
    if (!active) return;
    const result = ProfileModule.changeProfileNameFrame(active.id, frameId);
    if (!result.ok) {
      alert(result.error || "ネームフレームの変更に失敗しました");
      return;
    }
    if (typeof MyProfileModule !== "undefined") MyProfileModule.render();
    // マイプロフィール画面から開いた場合のみ、確定後にマイプロフィールへ
    // 自動的に戻る。従来どおりプロフィール編集画面から開いた場合は、
    // 確定後も選択画面に留まり一覧を再描画する(既存仕様を維持)
    if (nameFrameSelectReturnTo === "screen-profile-myprofile") {
      closeSelectScreen();
    } else {
      renderSelectScreen();
      updateScrollNavState();
    }
  }

  function renderSelectScreen() {
    const list = document.getElementById("nameframe-select-list");
    if (!list || typeof ProfileModule === "undefined") return;
    const active = ProfileModule.getActiveProfile();
    const currentFrameId = active ? (active.nameFrameId || null) : null;
    list.innerHTML = "";
    list.appendChild(buildStandardOption(currentFrameId));
    NAME_FRAME_DEFINITIONS.forEach((def) => {
      list.appendChild(buildFrameOption(def, currentFrameId));
    });
  }

  // options.returnTo: 呼び出し元の画面ID(省略時は既存どおり
  // "screen-profile-manage")。マイプロフィール画面のネームフレーム
  // タップから開く場合は"screen-profile-myprofile"を指定する
  function openSelectScreen(options) {
    nameFrameSelectReturnTo = (options && typeof options.returnTo === "string") ? options.returnTo : "screen-profile-manage";
    renderSelectScreen();
    if (typeof showScreen === "function") showScreen("screen-nameframe-select");
    updateScrollNavState();
  }

  // ---------- 一覧の縦スクロール用フローティングボタン(4種類) ----------
  // この画面(screen-nameframe-select)専用。他の一覧画面(トロフィー一覧等)
  // には一切追加しない。.screen自体がスクロールコンテナ(window/body、
  // 既存のcss/style.css上の設計方針)であるため、ここでもwindowをスクロール
  // させる(一覧のコンテナ自身にoverflowを持たせる変更はしない)。
  function isNameFrameSelectScreenActive() {
    const el = document.getElementById("screen-nameframe-select");
    return !!(el && el.classList.contains("active"));
  }

  function getScrollMetrics() {
    const doc = document.scrollingElement || document.documentElement;
    const scrollTop = doc.scrollTop;
    const maxScroll = Math.max(0, doc.scrollHeight - doc.clientHeight);
    return { scrollTop, maxScroll, viewportHeight: doc.clientHeight };
  }

  // 1画面分の移動距離。端末の実際の表示領域(clientHeight)から算出し、
  // 常に viewportHeight の一部を重複させる(移動前後で同じカードの一部が
  // 見えるようにし、見落としを防ぐ)。極端に低いviewport(横向きの
  // スマートフォン等)でも最低限の移動距離を確保する
  function getScrollStep(viewportHeight) {
    return Math.max(160, Math.round(viewportHeight * 0.82));
  }

  function updateScrollNavState() {
    if (!isNameFrameSelectScreenActive()) return;
    const topBtn = document.getElementById("btn-nameframe-scroll-top");
    const upBtn = document.getElementById("btn-nameframe-scroll-up");
    const downBtn = document.getElementById("btn-nameframe-scroll-down");
    const bottomBtn = document.getElementById("btn-nameframe-scroll-bottom");
    if (!topBtn || !upBtn || !downBtn || !bottomBtn) return;
    const { scrollTop, maxScroll } = getScrollMetrics();
    // 1px未満の誤差(サブピクセル・ブラウザによる丸め)を許容するための
    // 小さな許容値
    const epsilon = 1.5;
    const atTop = scrollTop <= epsilon;
    const atBottom = scrollTop >= maxScroll - epsilon;
    topBtn.disabled = atTop;
    upBtn.disabled = atTop;
    downBtn.disabled = atBottom;
    bottomBtn.disabled = atBottom;
  }

  function scrollNavTo(top) {
    const doc = document.scrollingElement || document.documentElement;
    if (typeof window.scrollTo === "function") {
      window.scrollTo({ top, left: 0, behavior: "smooth" });
    } else {
      doc.scrollTop = top;
    }
  }

  function initScrollNavUI() {
    const topBtn = document.getElementById("btn-nameframe-scroll-top");
    const upBtn = document.getElementById("btn-nameframe-scroll-up");
    const downBtn = document.getElementById("btn-nameframe-scroll-down");
    const bottomBtn = document.getElementById("btn-nameframe-scroll-bottom");
    if (!topBtn || !upBtn || !downBtn || !bottomBtn) return;

    topBtn.addEventListener("click", () => scrollNavTo(0));
    bottomBtn.addEventListener("click", () => scrollNavTo(getScrollMetrics().maxScroll));
    upBtn.addEventListener("click", () => {
      const { scrollTop, viewportHeight } = getScrollMetrics();
      scrollNavTo(Math.max(0, scrollTop - getScrollStep(viewportHeight)));
    });
    downBtn.addEventListener("click", () => {
      const { scrollTop, maxScroll, viewportHeight } = getScrollMetrics();
      scrollNavTo(Math.min(maxScroll, scrollTop + getScrollStep(viewportHeight)));
    });

    // 手動スクロール(指・マウス・既存のsmoothスクロール完了後を含む)の
    // たびに有効/無効状態を更新する。他の画面が表示されている間は
    // isNameFrameSelectScreenActive()で早期returnするため、常時監視しても
    // 他画面のスクロール性能への影響は無視できる
    window.addEventListener("scroll", updateScrollNavState, { passive: true });
    window.addEventListener("resize", updateScrollNavState);
  }

  function initUI() {
    const btn = document.getElementById("btn-profile-change-nameframe");
    if (btn) btn.addEventListener("click", () => openSelectScreen({ returnTo: "screen-profile-manage" }));

    // 「戻る」(#btn-nameframe-select-back)自体は、既存のdata-back汎用
    // ハンドラ(js/app.js)側でclosedSelectScreen()を呼ぶよう個別に
    // 分岐させている(そちらが唯一のクリックハンドラになるようにし、
    // 二重登録による競合を避けるため、ここでは登録しない)。

    initScrollNavUI();
  }

  return {
    getAllDefinitions, getDefinition, getTextArea, isUnlocked, getUnlockedDefinitions,
    isUnlockedForProfile,
    openSelectScreen, renderSelectScreen, closeSelectScreen, initUI,
    measureTextWidthPx, fitSingleLineFontPx, fitBoxToMaxWidth,
    DEFAULT_TEXT_AREA, isValidTextAreaCandidate, getEffectiveTextArea, getEffectiveBoxFit,
  };
})();
