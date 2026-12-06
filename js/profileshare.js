// ==========================================================
// プロフィールシェア機能(第1弾)。
//
// 現在アクティブなプロフィールの実データ(名前・国旗・称号・ネームフレーム・
// 背景・コレクターランク・トロフィー獲得数・お気に入りトロフィー)から、
// 1080×1350px(縦4:5)のシェア専用カード画像をCanvas APIで直接描画する。
// js/certificate.jsと同じ方針(html2canvas等のDOM screenshot系ライブラリに
// 依存せず、端末間の表示差異を避ける)を踏襲し、既存のsaveCanvasAsPNG/
// isIOSDeviceをそのまま再利用する(保存処理を重複実装しない)。
//
// 画像生成・共有・保存はすべて端末内で完結し、外部サーバーへの送信は
// 一切行わない。表示するのは常に「現在選択中のプロフィール」のデータのみで、
// 内部ID・セーブデータ本体・未獲得の隠しトロフィー情報・謎解きの答え等は
// 一切含めない(称号・お気に入りは、マイプロフィール画面と全く同じ
// resolveEarnedTrophyDefinition相当の安全な解決(isEarnedAnySide経由)を
// 通すため、未獲得トロフィーの名称が漏れることはない)。
//
// 今回はプロフィールシェアのみ。ゲーム結果・ランキングシェア用の
// カードは別PRで追加する前提で、カード生成処理は「データオブジェクトを
// 受け取ってcanvasを返す」形に素直に分けてあるが、過剰な抽象化(プラグイン化等)は
// 行っていない。
// ==========================================================

const ProfileShareModule = (() => {
  const CARD_W = 1080;
  const CARD_H = 1350;
  const CATCHPHRASE = "世界は広い。君はどこまで知っている？";
  const FONT_JP = '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';

  // マイプロフィール画面(js/myprofile.js renderProfileCardBackground)と
  // 全く同じキー→画像URLのテーブル。backgroundIdが正式実装された際も
  // ここだけ追記すればよく、二重管理にならないようにする
  const BACKGROUND_IMAGES = {
    default: "./assets/home/hero-background.webp",
  };

  let generating = false;
  let currentCanvas = null;

  // ---------- ゲームURL ----------
  // このリポジトリにはog:url等の公式な公開URL設定が存在しないため、
  // 実際に配信されている現在のorigin+pathをそのまま使う(開発環境で
  // 動かしていれば開発環境のURLに、本番で動かしていれば本番URLに、
  // 常に自動的に一致する。ハードコードした推測のドメインを埋め込まない)
  function getGameShareUrl() {
    try {
      let path = location.pathname || "/";
      if (!path.endsWith("/")) {
        const idx = path.lastIndexOf("/");
        path = idx >= 0 ? path.slice(0, idx + 1) : "/";
      }
      return `${location.origin}${path}`;
    } catch (e) {
      return location.href;
    }
  }

  // ---------- 画像読み込み ----------
  // 読み込んだ画像を、必ず専用の真っさらなcanvasへ等倍でラスタライズしてから
  // 返す(戻り値はHTMLImageElementではなくHTMLCanvasElementになるが、
  // drawImage/drawCoverはどちらも同じように扱えるため呼び出し側の変更は不要)。
  // 検証の結果、この環境では「大きな画像(背景)を描画した直後に、SVG画像を
  // 部分ソース矩形(cover切り抜き)で描画する」と、SVGの一部の要素(背景色の
  // みなど)しか描画されない現象が再現した。各画像を単独のcanvasで先に
  // ラスタライズしておけば、本番canvasへは常にラスタ画像(キャンバス)からの
  // 単純なコピーになり、この現象を避けられる
  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onerror = () => resolve(null);
      img.onload = () => {
        const finish = () => {
          try {
            const raster = document.createElement("canvas");
            raster.width = img.naturalWidth || img.width || 1;
            raster.height = img.naturalHeight || img.height || 1;
            raster.getContext("2d").drawImage(img, 0, 0, raster.width, raster.height);
            resolve(raster);
          } catch (e) {
            resolve(img);
          }
        };
        if (typeof img.decode === "function") {
          img.decode().then(finish).catch(finish);
        } else {
          finish();
        }
      };
      img.src = src;
    });
  }

  // ---------- 描画ユーティリティ ----------
  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  // object-fit: cover相当の描画(アスペクト比を保ったまま指定枠を埋める)
  function drawCover(ctx, img, x, y, w, h) {
    if (!img || !img.width || !img.height) return false;
    const ir = img.width / img.height;
    const r = w / h;
    let sx, sy, sw, sh;
    if (ir > r) {
      sh = img.height;
      sw = sh * r;
      sx = (img.width - sw) / 2;
      sy = 0;
    } else {
      sw = img.width;
      sh = sw / r;
      sx = 0;
      sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    return true;
  }

  // object-fit: contain相当の描画(アスペクト比を保ったまま、画像全体を
  // 指定枠内に収める。はみ出す部分を切り抜かない)。ネパール(縦長の
  // 吹き流し形)・スイス/バチカン(正方形)など4:3以外の比率の国旗でも
  // 欠けさせないよう、国旗の描画だけはdrawCoverではなくこちらを使う
  // (マイプロフィール画面の.myprofile-flag-imgがobject-fit:containなのと同じ)
  function drawContain(ctx, img, x, y, w, h) {
    if (!img || !img.width || !img.height) return false;
    const ir = img.width / img.height;
    const r = w / h;
    let dw, dh;
    if (ir > r) {
      dw = w;
      dh = w / ir;
    } else {
      dh = h;
      dw = h * ir;
    }
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
    return true;
  }

  // 指定した最大幅に収まるまでフォントサイズを縮小する(certificate.jsの
  // fitTextと同じ考え方。プレイヤー名・称号・トロフィー名が長くても
  // 文字切れ・はみ出しが起きないようにする)
  function fitTextSize(ctx, text, maxWidth, baseSize, fontWeight, minSize) {
    let size = baseSize;
    const weight = fontWeight || 700;
    const min = minSize || 12;
    ctx.font = `${weight} ${size}px ${FONT_JP}`;
    while (ctx.measureText(text || "").width > maxWidth && size > min) {
      size -= 1;
      ctx.font = `${weight} ${size}px ${FONT_JP}`;
    }
    return size;
  }

  // ---------- 現在のプロフィールから安全にデータを集める ----------
  // マイプロフィール画面(js/myprofile.js)のresolveEarnedTrophyDefinitionと
  // 全く同じ安全確認(isEarnedAnySide経由)。未獲得・不正なIDは常にnullになる
  function resolveEarnedTrophyDefSafe(trophyId) {
    if (!trophyId || typeof TrophyModule === "undefined" || typeof TrophyModule.isEarnedAnySide !== "function") return null;
    if (!TrophyModule.isEarnedAnySide(trophyId)) return null;
    return (typeof TrophyModule.getDefinition === "function") ? TrophyModule.getDefinition(trophyId) : null;
  }

  // 国旗・首都分割カードの画像キー解決(js/myprofile.js resolveTrophyImageSideと同じロジック)
  function resolveTrophyImageUrl(def) {
    if (!def || typeof resolveTrophyImageAssets !== "function" || typeof trophyImageKey !== "function") return null;
    let side;
    if (typeof TrophyModule !== "undefined" && typeof TrophyModule.isDualSplitCardNumber === "function" && TrophyModule.isDualSplitCardNumber(def.number)) {
      if (TrophyModule.isEarned(def.id, "flag")) side = "flag";
      else if (TrophyModule.isEarned(def.id, "capital")) side = "capital";
      else side = "flag";
    }
    const key = trophyImageKey(def.number, side);
    const assets = resolveTrophyImageAssets(key, def.number);
    if (!assets) return null;
    return assets[512] || assets[256] || assets[128] || null;
  }

  function rankTrophyImageUrl(rankTrophyNumber) {
    if (!rankTrophyNumber || typeof resolveTrophyImageAssets !== "function" || typeof trophyImageKey !== "function") return null;
    const assets = resolveTrophyImageAssets(trophyImageKey(rankTrophyNumber), rankTrophyNumber);
    if (!assets) return null;
    return assets[512] || assets[256] || assets[128] || null;
  }

  // 現在アクティブなプロフィールだけを参照する(他プロフィールの情報・
  // 内部ID・未獲得の隠しトロフィー情報・謎解きの答え等は一切含めない)
  function gatherShareData() {
    if (typeof ProfileModule === "undefined") return null;
    const active = ProfileModule.getActiveProfile();
    if (!active) return null;

    const flag = (typeof ProfileModule.flagEntry === "function") ? ProfileModule.flagEntry(active.flagId) : null;
    const titleDef = resolveEarnedTrophyDefSafe(active.titleTrophyId);

    const frameId = active.nameFrameId;
    const frameUnlocked = !!(frameId && typeof NameFrameModule !== "undefined" && NameFrameModule.isUnlocked(frameId));
    const frameDef = frameUnlocked ? NameFrameModule.getDefinition(frameId) : null;

    const rankInfo = (typeof TrophyModule !== "undefined" && typeof TrophyModule.getCollectorRankInfo === "function")
      ? TrophyModule.getCollectorRankInfo()
      : { earnedCount: 0, totalCount: 0, currentRankName: null, currentRankTrophyNumber: null, isMaxRank: false };

    const favIds = Array.isArray(active.favoriteTrophyIds) ? active.favoriteTrophyIds.slice(0, 3) : [];
    const favorites = favIds.map(resolveEarnedTrophyDefSafe).filter(Boolean);

    const bgKey = active.backgroundId || "default";
    const bgUrl = BACKGROUND_IMAGES[bgKey] || BACKGROUND_IMAGES.default;

    // お気に入りトロフィーが0件の場合、同じ枠に生涯プレイ記録(2×2)を
    // 表示する。マイプロフィール画面のrenderLifetimeStats()と全く同じ
    // データソース(TrophyModule.getLifetimeStats())を再利用し、
    // 固定値・別計算を持ち込まない
    const lifetimeStats = (typeof TrophyModule !== "undefined" && typeof TrophyModule.getLifetimeStats === "function")
      ? TrophyModule.getLifetimeStats()
      : null;

    return {
      name: active.name || "",
      flagUrl: flag ? flag.flag : null,
      titleName: titleDef ? titleDef.name : null,
      frameDef,
      rankInfo,
      favorites,
      bgUrl,
      lifetimeStats,
    };
  }

  // ---------- カード描画本体 ----------
  async function renderShareCanvas(data) {
    const canvas = document.createElement("canvas");
    canvas.width = CARD_W;
    canvas.height = CARD_H;
    const ctx = canvas.getContext("2d");

    const favoriteUrls = data.favorites.map(resolveTrophyImageUrl);
    const [bgImg, flagImg, frameImg, rankImg, ...favImgs] = await Promise.all([
      loadImage(data.bgUrl),
      loadImage(data.flagUrl),
      data.frameDef ? loadImage(data.frameDef.image) : Promise.resolve(null),
      loadImage(rankTrophyImageUrl(data.rankInfo.currentRankTrophyNumber)),
      ...favoriteUrls.map(loadImage),
    ]);

    // ---- 背景(宇宙から見た地球、既存素材) ----
    ctx.fillStyle = "#060a16";
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    if (!drawCover(ctx, bgImg, 0, 0, CARD_W, CARD_H)) {
      const fallbackGrad = ctx.createLinearGradient(0, 0, 0, CARD_H);
      fallbackGrad.addColorStop(0, "#14234a");
      fallbackGrad.addColorStop(1, "#060a16");
      ctx.fillStyle = fallbackGrad;
      ctx.fillRect(0, 0, CARD_W, CARD_H);
    }

    // 背景画像の種類によらず各要素が読みやすいよう、濃紺のグラデーションを
    // 重ねる(既存の.myprofile-card-overlayと同系統の配色)
    const overlay = ctx.createLinearGradient(0, 0, 0, CARD_H);
    overlay.addColorStop(0, "rgba(6,10,22,0.62)");
    overlay.addColorStop(0.22, "rgba(6,10,22,0.30)");
    overlay.addColorStop(0.55, "rgba(6,10,22,0.42)");
    overlay.addColorStop(0.8, "rgba(6,10,22,0.60)");
    overlay.addColorStop(1, "rgba(6,10,22,0.85)");
    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    // 高級感のある二重のゴールド枠(認定証画像と同系統のデザイン言語)
    ctx.strokeStyle = "rgba(231,196,104,0.85)";
    ctx.lineWidth = 5;
    ctx.strokeRect(26, 26, CARD_W - 52, CARD_H - 52);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(231,196,104,0.5)";
    ctx.strokeRect(42, 42, CARD_W - 84, CARD_H - 84);

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    // ---- ブランド ----
    ctx.save();
    ctx.fillStyle = "#e7c468";
    ctx.font = `700 32px ${FONT_JP}`;
    ctx.letterSpacing = "6px";
    ctx.fillText("世界の国旗クイズ", CARD_W / 2, 108);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = `600 18px system-ui, sans-serif`;
    ctx.letterSpacing = "4px";
    ctx.fillText("PLAYER PROFILE", CARD_W / 2, 142);
    ctx.restore();

    // ---- アイデンティティ(国旗・ネームフレーム・名前・称号) ----
    const panelX = 70, panelY = 186, panelW = CARD_W - 140, panelH = 300;
    ctx.fillStyle = "rgba(8,14,30,0.55)";
    roundRectPath(ctx, panelX, panelY, panelW, panelH, 28);
    ctx.fill();
    ctx.strokeStyle = "rgba(231,196,104,0.45)";
    ctx.lineWidth = 2;
    roundRectPath(ctx, panelX, panelY, panelW, panelH, 28);
    ctx.stroke();

    const flagCX = panelX + 148, flagCY = panelY + panelH / 2, flagR = 92;
    // 円形の金枠バッジは.myprofile-flag-wrapと同じ配色・構造(radial-gradient
    // の濃紺円+ゴールドリング)。中の国旗はdrawCover(切り抜き)ではなく
    // drawContain(.myprofile-flag-imgのobject-fit:containと同じ)で描画し、
    // ネパール(縦長の吹き流し形)・スイス/バチカン(正方形)等、4:3以外の
    // 比率の国旗でも全体をトリミングせず表示する
    const flagGrad = ctx.createRadialGradient(
      flagCX - flagR * 0.3, flagCY - flagR * 0.4, flagR * 0.1,
      flagCX, flagCY, flagR
    );
    flagGrad.addColorStop(0, "#1c2748");
    flagGrad.addColorStop(1, "#0c1226");
    ctx.save();
    ctx.beginPath();
    ctx.arc(flagCX, flagCY, flagR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = flagGrad;
    ctx.fill();
    ctx.clip();
    const flagPad = flagR * (10 / 92); // .myprofile-flag-wrap(92px径, 10pxパディング)と同じ比率
    const hasFlagImage = drawContain(
      ctx, flagImg,
      flagCX - flagR + flagPad, flagCY - flagR + flagPad,
      (flagR - flagPad) * 2, (flagR - flagPad) * 2
    );
    if (!hasFlagImage) {
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.font = `${Math.floor(flagR)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🌐", flagCX, flagCY + 4);
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(231,196,104,0.85)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(flagCX, flagCY, flagR, 0, Math.PI * 2);
    ctx.stroke();

    const nameAreaX = flagCX + flagR + 42;
    const frameBoxW = Math.min(panelX + panelW - 40 - nameAreaX, 560);
    const frameBoxH = frameBoxW * 0.3; // NameFrameModuleのFRAME_ASPECT_HEIGHT_RATIOと同じ720:216比率
    const frameBoxX = nameAreaX;
    const frameBoxY = panelY + 48;

    const useFrame = !!(frameImg && data.frameDef);
    if (useFrame) {
      ctx.drawImage(frameImg, frameBoxX, frameBoxY, frameBoxW, frameBoxH);
      const area = (data.frameDef.textArea) || { left: 32, right: 32, top: 38, bottom: 32 };
      const safeLeft = frameBoxX + frameBoxW * (area.left / 100);
      const safeRight = frameBoxX + frameBoxW * (1 - area.right / 100);
      const safeTop = frameBoxY + frameBoxH * (area.top / 100);
      const safeBottom = frameBoxY + frameBoxH * (1 - area.bottom / 100);
      const safeCX = (safeLeft + safeRight) / 2;
      const safeCY = (safeTop + safeBottom) / 2;
      const fontPx = (typeof NameFrameModule !== "undefined")
        ? NameFrameModule.fitSingleLineFontPx(data.name, data.frameDef.frameId, frameBoxW, frameBoxH, { fontWeight: 800, fontFamily: FONT_JP })
        : 24;
      ctx.save();
      ctx.font = `800 ${fontPx}px ${FONT_JP}`;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 5;
      ctx.fillText(data.name, safeCX, safeCY + 2);
      ctx.restore();
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      roundRectPath(ctx, frameBoxX, frameBoxY, frameBoxW, frameBoxH, frameBoxH / 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(231,196,104,0.6)";
      ctx.lineWidth = 2;
      roundRectPath(ctx, frameBoxX, frameBoxY, frameBoxW, frameBoxH, frameBoxH / 2);
      ctx.stroke();
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      // 標準フレーム(未装備)はframeBoxHの半分(84px相当)まで素直に大きく
      // できてしまい、専用フレーム装備時(NameFrameModule.fitSingleLineFontPx、
      // この画像サイズでは短い名前でもおおむね36〜46px程度)と並べたときに
      // 差が大きくなりすぎていた。装飾のない標準フレームでも、専用フレーム
      // 装備時の一般的な上限に近い値を上限として採用し、両モードの見た目を
      // 近づける(長い名前は従来どおりmaxWidthで自動的に縮小される)
      const standardFontCap = 44;
      const fontPx = fitTextSize(ctx, data.name, frameBoxW - 56, Math.min(standardFontCap, Math.floor(frameBoxH * 0.5)), 800, 16);
      ctx.font = `800 ${fontPx}px ${FONT_JP}`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText(data.name, frameBoxX + frameBoxW / 2, frameBoxY + frameBoxH / 2 + 2);
      ctx.restore();
    }

    const titleY = frameBoxY + frameBoxH + 54;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    if (data.titleName) {
      const fontPx = fitTextSize(ctx, `「${data.titleName}」`, frameBoxW, 28, 700, 16);
      ctx.font = `700 ${fontPx}px ${FONT_JP}`;
      ctx.fillStyle = "#e7c468";
      ctx.fillText(`「${data.titleName}」`, frameBoxX + frameBoxW / 2, titleY);
    } else {
      ctx.font = `500 22px ${FONT_JP}`;
      ctx.fillStyle = "rgba(255,255,255,0.38)";
      ctx.fillText("称号未設定", frameBoxX + frameBoxW / 2, titleY);
    }

    // ---- コレクターランク ----
    let cursorY = panelY + panelH + 38;
    const rankPanelH = 216;
    ctx.fillStyle = "rgba(8,14,30,0.55)";
    roundRectPath(ctx, panelX, cursorY, panelW, rankPanelH, 24);
    ctx.fill();
    ctx.strokeStyle = "rgba(231,196,104,0.4)";
    ctx.lineWidth = 2;
    roundRectPath(ctx, panelX, cursorY, panelW, rankPanelH, 24);
    ctx.stroke();

    const badgeCX = panelX + 118, badgeCY = cursorY + 92, badgeR = 72;
    const hasRankImage = drawCover(ctx, rankImg, badgeCX - badgeR, badgeCY - badgeR, badgeR * 2, badgeR * 2);
    if (!hasRankImage) {
      const rg = ctx.createLinearGradient(badgeCX - badgeR, badgeCY - badgeR, badgeCX + badgeR, badgeCY + badgeR);
      rg.addColorStop(0, "#ffe89a");
      rg.addColorStop(1, "#d4a017");
      ctx.save();
      ctx.beginPath();
      ctx.arc(badgeCX, badgeCY, badgeR, 0, Math.PI * 2);
      ctx.fillStyle = rg;
      ctx.fill();
      ctx.font = `${Math.floor(badgeR * 0.9)}px system-ui, sans-serif`;
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🏅", badgeCX, badgeCY + badgeR * 0.05);
      ctx.restore();
    }
    ctx.strokeStyle = "rgba(231,196,104,0.75)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(badgeCX, badgeCY, badgeR, 0, Math.PI * 2);
    ctx.stroke();

    const rankTextX = badgeCX + badgeR + 36;
    const rankTextMaxW = panelX + panelW - 40 - rankTextX;
    ctx.textAlign = "left";
    ctx.font = `600 20px ${FONT_JP}`;
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillText("コレクターランク", rankTextX, cursorY + 50);

    const rankName = data.rankInfo.currentRankName || "ランク未認定";
    const rankFontPx = fitTextSize(ctx, rankName, rankTextMaxW, 40, 800, 20);
    ctx.font = `800 ${rankFontPx}px ${FONT_JP}`;
    ctx.fillStyle = "#e7c468";
    ctx.fillText(rankName, rankTextX, cursorY + 92);

    const earned = data.rankInfo.earnedCount || 0;
    const total = data.rankInfo.totalCount || 0;
    ctx.font = `600 24px ${FONT_JP}`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`トロフィー ${earned} / ${total}`, rankTextX, cursorY + 132);

    // 進捗バー
    const barX = rankTextX, barY = cursorY + 154, barW = rankTextMaxW, barH = 16;
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    roundRectPath(ctx, barX, barY, barW, barH, barH / 2);
    ctx.fill();
    const percent = total > 0 ? Math.max(0, Math.min(100, Math.floor((earned / total) * 100))) : 0;
    // 獲得数0件の場合は、最小幅(barH)の塗りつぶし(丸い点に見える)すら
    // 描画しない。1件以上獲得している場合のみ、従来どおり最小幅を保証する
    if (earned > 0) {
      const fillW = Math.max(barH, (barW * percent) / 100);
      const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      barGrad.addColorStop(0, "#ffe89a");
      barGrad.addColorStop(1, "#d4a017");
      ctx.fillStyle = barGrad;
      roundRectPath(ctx, barX, barY, fillW, barH, barH / 2);
      ctx.fill();
    }

    cursorY += rankPanelH;

    // ---- お気に入りトロフィー(1〜3件)、または0件時は同じ枠に
    // 生涯プレイ記録(2×2)を表示する。いずれの場合も同じ高さの
    // パネルを描画するため、キャッチコピーの位置は上のセクション量に
    // 関わらず変わらない ----
    if (data.favorites.length > 0) {
      cursorY += 36;
      const favPanelH = 254;
      ctx.fillStyle = "rgba(8,14,30,0.55)";
      roundRectPath(ctx, panelX, cursorY, panelW, favPanelH, 24);
      ctx.fill();
      ctx.strokeStyle = "rgba(231,196,104,0.4)";
      ctx.lineWidth = 2;
      roundRectPath(ctx, panelX, cursorY, panelW, favPanelH, 24);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.font = `600 20px ${FONT_JP}`;
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.fillText("お気に入りトロフィー", panelX + panelW / 2, cursorY + 40);

      const count = data.favorites.length;
      const slotW = panelW / count;
      const iconR = 70;
      const slotY = cursorY + 66;
      for (let i = 0; i < count; i++) {
        const def = data.favorites[i];
        const img = favImgs[i];
        const cx = panelX + slotW * i + slotW / 2;
        const cy = slotY + iconR;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, iconR, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.fillStyle = "#11203f";
        ctx.fillRect(cx - iconR, cy - iconR, iconR * 2, iconR * 2);
        if (!drawCover(ctx, img, cx - iconR, cy - iconR, iconR * 2, iconR * 2)) {
          ctx.fillStyle = "rgba(255,255,255,0.7)";
          ctx.font = `${Math.floor(iconR * 0.9)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("🏆", cx, cy + 4);
        }
        ctx.restore();
        ctx.strokeStyle = "rgba(231,196,104,0.7)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, iconR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        const nameMaxW = slotW - 28;
        const nameFontPx = fitTextSize(ctx, def.name, nameMaxW, 20, 700, 12);
        ctx.font = `700 ${nameFontPx}px ${FONT_JP}`;
        ctx.fillStyle = "#ffffff";
        ctx.fillText(def.name, cx, cy + iconR + 34);
      }
      cursorY += favPanelH;
    } else {
      // お気に入り0件時は、生涯プレイ記録(2×2)を同じ枠に表示する。
      // TrophyModule.getLifetimeStats()は、マイプロフィール画面の
      // 「生涯プレイ記録」パネル(renderLifetimeStats)と全く同じ
      // データソースで、固定値や別計算を持ち込まない
      cursorY += 36;
      const statsPanelH = 254;
      ctx.fillStyle = "rgba(8,14,30,0.55)";
      roundRectPath(ctx, panelX, cursorY, panelW, statsPanelH, 24);
      ctx.fill();
      ctx.strokeStyle = "rgba(231,196,104,0.4)";
      ctx.lineWidth = 2;
      roundRectPath(ctx, panelX, cursorY, panelW, statsPanelH, 24);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.font = `600 20px ${FONT_JP}`;
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.fillText("生涯プレイ記録", panelX + panelW / 2, cursorY + 40);

      const stats = data.lifetimeStats || { totalPlays: 0, totalCorrect: 0, bestStreak: 0, totalDaysPlayed: 0 };
      const statCells = [
        { label: "総プレイ回数", value: stats.totalPlays, unit: "回" },
        { label: "累計正解数", value: stats.totalCorrect, unit: "問" },
        { label: "最高連続正解", value: stats.bestStreak, unit: "問" },
        { label: "プレイ日数", value: stats.totalDaysPlayed, unit: "日" },
      ];
      const gridX = panelX + 28, gridY = cursorY + 60, gridW = panelW - 56, gridH = statsPanelH - 84;
      const cellGap = 16;
      const cellW = (gridW - cellGap) / 2;
      const cellH = (gridH - cellGap) / 2;
      statCells.forEach((cell, i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const cx = gridX + col * (cellW + cellGap);
        const cy = gridY + row * (cellH + cellGap);
        ctx.fillStyle = "rgba(255,255,255,0.05)";
        roundRectPath(ctx, cx, cy, cellW, cellH, 14);
        ctx.fill();
        ctx.strokeStyle = "rgba(231,196,104,0.25)";
        ctx.lineWidth = 1.5;
        roundRectPath(ctx, cx, cy, cellW, cellH, 14);
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.font = `600 16px ${FONT_JP}`;
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.fillText(cell.label, cx + cellW / 2, cy + 30);

        ctx.font = `800 30px ${FONT_JP}`;
        ctx.fillStyle = "#e7c468";
        const valueText = `${(cell.value || 0).toLocaleString("ja-JP")}${cell.unit}`;
        ctx.fillText(valueText, cx + cellW / 2, cy + cellH - 18);
      });

      cursorY += statsPanelH;
    }

    // ---- キャッチコピー(下部固定。上のセクション量に関わらず同じ位置) ----
    const ruleY = CARD_H - 208;
    ctx.strokeStyle = "rgba(231,196,104,0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(CARD_W / 2 - 120, ruleY);
    ctx.lineTo(CARD_W / 2 + 120, ruleY);
    ctx.stroke();

    ctx.textAlign = "center";
    const catchFontPx = fitTextSize(ctx, CATCHPHRASE, CARD_W - 200, 30, 600, 18);
    ctx.font = `600 ${catchFontPx}px ${FONT_JP}`;
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillText(CATCHPHRASE, CARD_W / 2, CARD_H - 172);

    ctx.font = `600 16px system-ui, sans-serif`;
    ctx.fillStyle = "rgba(231,196,104,0.75)";
    ctx.save();
    ctx.letterSpacing = "3px";
    ctx.fillText("WORLD FLAG QUIZ", CARD_W / 2, CARD_H - 110);
    ctx.restore();

    return canvas;
  }

  // テスト・将来のゲーム結果/ランキングシェア再利用のため、データ取得と
  // 描画を分けて公開する(今回はプロフィールカードのみを実装)
  async function generateProfileShareCanvas() {
    const data = gatherShareData();
    if (!data) throw new Error("アクティブなプロフィールが見つかりません");
    return renderShareCanvas(data);
  }

  // ---------- UI(プレビューモーダル) ----------
  function setModalView(view) {
    const loading = $("profile-share-loading");
    const ready = $("profile-share-ready");
    const error = $("profile-share-error");
    if (loading) loading.classList.toggle("hidden", view !== "loading");
    if (ready) ready.classList.toggle("hidden", view !== "ready");
    if (error) error.classList.toggle("hidden", view !== "error");
  }

  function setStatus(text) {
    const el = $("profile-share-status");
    if (el) el.textContent = text || "";
  }

  async function openSharePreview() {
    const modal = $("profile-share-modal");
    if (!modal) return;
    modal.classList.remove("hidden");
    setStatus("");
    setModalView("loading");

    if (generating) return; // 二重生成防止(連続タップ対策)
    generating = true;
    try {
      const canvas = await generateProfileShareCanvas();
      currentCanvas = canvas;
      const img = $("profile-share-img");
      if (img) img.src = canvas.toDataURL("image/png");
      const iosHint = $("profile-share-ios-hint");
      if (iosHint) iosHint.classList.toggle("hidden", !(typeof isIOSDevice === "function" && isIOSDevice()));
      setModalView("ready");
    } catch (e) {
      console.error("シェア画像の生成に失敗しました", e);
      const errText = $("profile-share-error-text");
      if (errText) errText.textContent = "シェア画像の生成に失敗しました。もう一度お試しください。";
      setModalView("error");
    } finally {
      generating = false;
    }
  }

  function closeSharePreview() {
    const modal = $("profile-share-modal");
    if (modal) modal.classList.add("hidden");
    currentCanvas = null;
  }

  function canvasToFile(canvas) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (!blob) { resolve(null); return; }
        try {
          resolve(new File([blob], "world-flag-quiz_profile.png", { type: "image/png" }));
        } catch (e) {
          // 古い環境でFileコンストラクタが使えない場合はBlobのまま返す
          resolve(blob);
        }
      }, "image/png");
    });
  }

  async function handleShareClick() {
    if (!currentCanvas) return;
    const canShareFiles = (typeof navigator.share === "function" && typeof navigator.canShare === "function");
    if (canShareFiles) {
      try {
        const file = await canvasToFile(currentCanvas);
        if (file && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: "世界の国旗クイズ",
            text: `${CATCHPHRASE}\n${getGameShareUrl()}`,
          });
          setStatus("シェアしました");
          return;
        }
      } catch (e) {
        if (e && e.name === "AbortError") {
          // ユーザーによるキャンセルは正常な操作。エラー表示しない
          return;
        }
        console.error("シェアに失敗しました", e);
        setStatus("シェアに失敗しました。「画像を保存」をお試しください。");
        return;
      }
    }
    // 非対応環境(navigator.share自体がない、画像ファイル共有に非対応等)は
    // 画像保存にフォールバックする
    setStatus("この端末では直接のシェアに対応していないため、画像を保存しました。");
    handleSaveClick();
  }

  function handleSaveClick() {
    if (!currentCanvas) return;
    try {
      const result = (typeof saveCanvasAsPNG === "function")
        ? saveCanvasAsPNG(currentCanvas, "world-flag-quiz_profile.png")
        : { status: "error" };
      if (result.status === "ios") {
        const iosHint = $("profile-share-ios-hint");
        if (iosHint) iosHint.classList.remove("hidden");
        setStatus("画像を長押しして保存してください");
      } else if (result.status === "download") {
        setStatus("画像を保存しました");
      } else {
        setStatus("画像の保存に失敗しました。もう一度お試しください。");
      }
    } catch (e) {
      console.error("画像の保存に失敗しました", e);
      setStatus("画像の保存に失敗しました。もう一度お試しください。");
    }
  }

  async function handleCopyUrlClick() {
    const url = getGameShareUrl();
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(url);
        setStatus("URLをコピーしました");
        return;
      }
      throw new Error("Clipboard API unavailable");
    } catch (e) {
      // Clipboard APIが使えない環境向けのフォールバック
      try {
        const textarea = document.createElement("textarea");
        textarea.value = url;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(textarea);
        setStatus(ok ? "URLをコピーしました" : "URLのコピーに失敗しました");
      } catch (e2) {
        console.error("URLのコピーに失敗しました", e2);
        setStatus("URLのコピーに失敗しました");
      }
    }
  }

  function initUI() {
    const shareBtn = $("btn-myprofile-share");
    if (shareBtn) {
      shareBtn.addEventListener("click", () => { openSharePreview(); });
    }

    const closeX = $("profile-share-close-x");
    if (closeX) closeX.addEventListener("click", closeSharePreview);
    const closeBtn = $("btn-profile-share-close");
    if (closeBtn) closeBtn.addEventListener("click", closeSharePreview);
    const errorCloseBtn = $("btn-profile-share-error-close");
    if (errorCloseBtn) errorCloseBtn.addEventListener("click", closeSharePreview);

    const retryBtn = $("btn-profile-share-retry");
    if (retryBtn) retryBtn.addEventListener("click", () => { openSharePreview(); });

    const sendBtn = $("btn-profile-share-send");
    if (sendBtn) sendBtn.addEventListener("click", handleShareClick);
    const saveBtn = $("btn-profile-share-save");
    if (saveBtn) saveBtn.addEventListener("click", handleSaveClick);
    const copyBtn = $("btn-profile-share-copy");
    if (copyBtn) copyBtn.addEventListener("click", handleCopyUrlClick);
  }

  return {
    initUI,
    generateCanvas: generateProfileShareCanvas,
    getGameShareUrl,
  };
})();
