// ==========================================================
// ゲーム結果・ランキングシェア機能(第2弾)。
//
// 対象は国旗クイズ・首都クイズ・世界の国どこかな？(PROモード含む)の
// 3モード。プロフィールシェア(第1弾、js/profileshare.js)と同じ設計
// 方針(Canvas APIで直接描画、1080×1350px、濃紺・ゴールド基調、現在
// アクティブなプロフィールの実データのみ使用、端末内完結)を踏襲し、
// 共通の描画ユーティリティ・モーダル制御・共有/保存/URLコピーは
// js/sharecore.js(共通基盤)を再利用する。
//
// 【重要: ランキングシェアの対象範囲】
// このリポジトリには国旗クイズ・首都クイズ用のランキング画面・保存機能が
// 一切存在しない(ランキングは「世界の国どこかな？」専用、
// screen-findcountry-ranking・Storage.submitFindCountryRecordのみ)。
// そのため、
//   ・ゲーム結果シェア: 3モードすべて(各モードの結果画面に追加)
//   ・ランキングシェア: 「世界の国どこかな？」のランキング画面のみ
//     (存在しない国旗/首都クイズ用のランキングを新設することはしない)
// という範囲で実装している。
//
// ゲーム結果シェアに表示する項目は、各モードの実際のデータ構造・終了
// 条件に厳密に従う(存在しない項目は表示しない、未クリアをクリアとして
// 表示しない)。国旗・首都クイズにはPROモード・スコア・平均回答時間の
// 概念が存在しないため、それらの項目はそもそも描画しない。
// ==========================================================

const GameShareModule = (() => {
  const CARD_W = 1080;
  const CARD_H = 1350;
  const CATCHPHRASE = ShareCore.CATCHPHRASE;
  const FONT_JP = ShareCore.FONT_JP;
  const { loadImage, roundRectPath, drawCover, drawContain, fitTextSize, getGameShareUrl } = ShareCore;

  // js/profileshare.jsのBACKGROUND_IMAGESと全く同じキー→画像URLの
  // テーブル(意図的な重複。1行のテーブルを共有モジュール経由にするために
  // 専用の依存関係を増やすよりも、各機能で素直に持つ方を選んだ。
  // backgroundIdが正式実装された際は両方に1行ずつ追記する)
  const BACKGROUND_IMAGES = {
    default: "./assets/home/hero-background.webp",
  };

  // ---------- 現在のプロフィールの見た目(国旗・ネームフレーム・背景・名前) ----------
  // プロフィールシェア(js/profileshare.js gatherShareData)と同じ解決方法。
  // 他プロフィールの情報・内部ID・未獲得の隠しトロフィー情報は一切含めない
  function resolveProfileVisuals() {
    if (typeof ProfileModule === "undefined") return null;
    const active = ProfileModule.getActiveProfile();
    if (!active) return null;
    const flag = (typeof ProfileModule.flagEntry === "function") ? ProfileModule.flagEntry(active.flagId) : null;
    const frameId = active.nameFrameId;
    const frameUnlocked = !!(frameId && typeof NameFrameModule !== "undefined" && NameFrameModule.isUnlocked(frameId));
    const frameDef = frameUnlocked ? NameFrameModule.getDefinition(frameId) : null;
    const bgKey = active.backgroundId || "default";
    const bgUrl = BACKGROUND_IMAGES[bgKey] || BACKGROUND_IMAGES.default;
    return { profileId: active.id, name: active.name || "", flagUrl: flag ? flag.flag : null, frameDef, bgUrl };
  }

  function formatPlayedDate(iso) {
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return "";
      return new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "long", day: "numeric" }).format(d);
    } catch (e) {
      return "";
    }
  }

  // ---------- カード共通部分(背景・枠・ブランド・国旗・名前) ----------
  // プロフィールシェアと同じビジュアル言語(濃紺×ゴールド、二重枠、
  // 円形金枠バッジの国旗、ネームフレーム対応の名前表示)を再利用しつつ、
  // 称号行は描画しない(ゲーム結果・ランキングカードには不要なため)。
  // 戻り値のcursorYから、呼び出し側(結果/ランキングそれぞれの描画関数)が
  // 続きを描く
  async function drawCardChrome(ctx, subtitle, visuals) {
    const [bgImg, flagImg, frameImg] = await Promise.all([
      loadImage(visuals.bgUrl),
      loadImage(visuals.flagUrl),
      visuals.frameDef ? loadImage(visuals.frameDef.image) : Promise.resolve(null),
    ]);

    ctx.fillStyle = "#060a16";
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    if (!drawCover(ctx, bgImg, 0, 0, CARD_W, CARD_H)) {
      const fallbackGrad = ctx.createLinearGradient(0, 0, 0, CARD_H);
      fallbackGrad.addColorStop(0, "#14234a");
      fallbackGrad.addColorStop(1, "#060a16");
      ctx.fillStyle = fallbackGrad;
      ctx.fillRect(0, 0, CARD_W, CARD_H);
    }
    const overlay = ctx.createLinearGradient(0, 0, 0, CARD_H);
    overlay.addColorStop(0, "rgba(6,10,22,0.62)");
    overlay.addColorStop(0.22, "rgba(6,10,22,0.30)");
    overlay.addColorStop(0.55, "rgba(6,10,22,0.42)");
    overlay.addColorStop(0.8, "rgba(6,10,22,0.60)");
    overlay.addColorStop(1, "rgba(6,10,22,0.85)");
    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    ctx.strokeStyle = "rgba(231,196,104,0.85)";
    ctx.lineWidth = 5;
    ctx.strokeRect(26, 26, CARD_W - 52, CARD_H - 52);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(231,196,104,0.5)";
    ctx.strokeRect(42, 42, CARD_W - 84, CARD_H - 84);

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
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
    ctx.fillText(subtitle, CARD_W / 2, 142);
    ctx.restore();

    const panelX = 70, panelY = 186, panelW = CARD_W - 140, panelH = 230;
    ctx.fillStyle = "rgba(8,14,30,0.55)";
    roundRectPath(ctx, panelX, panelY, panelW, panelH, 28);
    ctx.fill();
    ctx.strokeStyle = "rgba(231,196,104,0.45)";
    ctx.lineWidth = 2;
    roundRectPath(ctx, panelX, panelY, panelW, panelH, 28);
    ctx.stroke();

    const flagCX = panelX + 148, flagCY = panelY + panelH / 2, flagR = 80;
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
    const flagPad = flagR * (10 / 92);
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

    const nameAreaX = flagCX + flagR + 38;
    const frameBoxW = Math.min(panelX + panelW - 40 - nameAreaX, 520);
    const frameBoxH = frameBoxW * 0.3;
    const frameBoxX = nameAreaX;
    const frameBoxY = panelY + (panelH - frameBoxH) / 2;

    const useFrame = !!(frameImg && visuals.frameDef);
    if (useFrame) {
      ctx.drawImage(frameImg, frameBoxX, frameBoxY, frameBoxW, frameBoxH);
      // 2026-12改修: NameFrameModule.getEffectiveTextArea(既存textArea+
      // textAreaVariants.short/longの3候補から、実際の名前・箱サイズで
      // 最大のフォントサイズになる候補を選ぶ)に委譲し、安全表示領域と
      // フォントサイズを同じ結果から一致させる(従来はvisuals.frameDef.
      // textAreaを直接参照+個別のフォールバック既定値を持っていたが、
      // どちらもNameFrameModule側(DEFAULT_TEXT_AREA込み)に一本化した)
      const fit = (typeof NameFrameModule !== "undefined")
        ? NameFrameModule.getEffectiveTextArea(visuals.frameDef.frameId, visuals.name, frameBoxW, frameBoxH, { fontWeight: 800, fontFamily: FONT_JP })
        : { area: { left: 32, right: 32, top: 38, bottom: 32 }, fontPx: 24 };
      const area = fit.area;
      const safeLeft = frameBoxX + frameBoxW * (area.left / 100);
      const safeRight = frameBoxX + frameBoxW * (1 - area.right / 100);
      const safeTop = frameBoxY + frameBoxH * (area.top / 100);
      const safeBottom = frameBoxY + frameBoxH * (1 - area.bottom / 100);
      const safeCX = (safeLeft + safeRight) / 2;
      const safeCY = (safeTop + safeBottom) / 2;
      const fontPx = fit.fontPx;
      ctx.save();
      ctx.font = `800 ${fontPx}px ${FONT_JP}`;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 5;
      ctx.fillText(visuals.name, safeCX, safeCY + 2);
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
      const standardFontCap = 44;
      const fontPx = fitTextSize(ctx, visuals.name, frameBoxW - 56, Math.min(standardFontCap, Math.floor(frameBoxH * 0.5)), 800, 16);
      ctx.font = `800 ${fontPx}px ${FONT_JP}`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText(visuals.name, frameBoxX + frameBoxW / 2, frameBoxY + frameBoxH / 2 + 2);
      ctx.restore();
    }

    return panelY + panelH + 38;
  }

  function drawCatchphraseFooter(ctx) {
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
  }

  function drawStatRow(ctx, x, y, w, label, value) {
    ctx.textAlign = "left";
    ctx.font = `600 22px ${FONT_JP}`;
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillText(label, x, y);
    ctx.textAlign = "right";
    ctx.font = `800 28px ${FONT_JP}`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(value, x + w, y);
  }

  // ---------- ゲーム結果カード ----------
  // data: {
  //   gameTitle, courseLabel, correct, total, rate,
  //   score(null可)、avgElapsedSeconds(null可)、maxStreak(null可)、
  //   clear(真の意味でクリアした場合のみtrue。ゲームオーバー/出題切れは
  //   false)、perfect(真にパーフェクト条件を満たした場合のみtrue)、
  //   endReason("clear"|"gameover"|"pool_exhausted"|null)、playedAt(ISO)
  // }
  async function renderGameResultCanvas(data) {
    const visuals = resolveProfileVisuals();
    if (!visuals) throw new Error("アクティブなプロフィールが見つかりません");

    const canvas = document.createElement("canvas");
    canvas.width = CARD_W;
    canvas.height = CARD_H;
    const ctx = canvas.getContext("2d");
    let cursorY = await drawCardChrome(ctx, "GAME RESULT", visuals);

    // ---- モード・コース ----
    const headerPanelH = 90;
    ctx.fillStyle = "rgba(8,14,30,0.55)";
    roundRectPath(ctx, 70, cursorY, CARD_W - 140, headerPanelH, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(231,196,104,0.4)";
    ctx.lineWidth = 2;
    roundRectPath(ctx, 70, cursorY, CARD_W - 140, headerPanelH, 22);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.font = `800 30px ${FONT_JP}`;
    ctx.fillStyle = "#e7c468";
    ctx.fillText(data.gameTitle, CARD_W / 2, cursorY + 38);
    ctx.font = `600 20px ${FONT_JP}`;
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.fillText(data.courseLabel, CARD_W / 2, cursorY + 68);
    cursorY += headerPanelH + 32;

    // ---- 達成状況バッジ ----
    // 表示文言はdata.badgeText(各モードのgatherXxxResultDataが、その
    // モード自身の既存の結果画面と同じ判定基準で決める)をそのまま使う。
    // ここでは「パーフェクトかどうか(data.perfect)」でのみ見た目を
    // 変える(金色の強調か、それ以外か)。国旗/首都クイズのように
    // 「クリア/ゲームオーバー」という概念自体が存在しないモードで、
    // 低い正答率なのに「クリア！」と表示してしまうことを防ぐため
    const badgeH = 92;
    let badgeColorTop, badgeColorBottom, badgeTextColor;
    if (data.perfect) {
      badgeColorTop = "#fff6c8"; badgeColorBottom = "#d4a017"; badgeTextColor = "#1b1304";
    } else if (data.clear) {
      badgeColorTop = "#e7c468"; badgeColorBottom = "#b8860b"; badgeTextColor = "#1b1304";
    } else {
      badgeColorTop = "rgba(255,255,255,0.12)"; badgeColorBottom = "rgba(255,255,255,0.05)"; badgeTextColor = "#ffffff";
    }
    const badgeText = data.badgeText;
    const badgeGrad = ctx.createLinearGradient(70, cursorY, CARD_W - 70, cursorY);
    badgeGrad.addColorStop(0, badgeColorTop);
    badgeGrad.addColorStop(1, badgeColorBottom);
    roundRectPath(ctx, 70, cursorY, CARD_W - 140, badgeH, badgeH / 2);
    ctx.fillStyle = badgeGrad;
    ctx.fill();
    if (data.perfect) {
      ctx.save();
      ctx.shadowColor = "rgba(255,230,120,0.9)";
      ctx.shadowBlur = 28;
      roundRectPath(ctx, 70, cursorY, CARD_W - 140, badgeH, badgeH / 2);
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
    ctx.textAlign = "center";
    ctx.font = `800 36px ${FONT_JP}`;
    ctx.fillStyle = badgeTextColor;
    ctx.fillText(badgeText, CARD_W / 2, cursorY + badgeH / 2 + 13);
    cursorY += badgeH + 36;

    // ---- 成績パネル(存在する項目だけ表示) ----
    const rows = [];
    rows.push(["正解数", `${data.correct} / ${data.total}問`]);
    rows.push(["正答率", `${data.rate}％`]);
    if (Number.isFinite(data.score)) rows.push(["スコア", `${data.score.toLocaleString("ja-JP")}点`]);
    if (Number.isFinite(data.avgElapsedSeconds)) rows.push(["平均回答時間", `${data.avgElapsedSeconds.toFixed(2)}秒`]);
    if (Number.isFinite(data.maxStreak)) rows.push(["最大連続正解", `${data.maxStreak}問`]);

    const statsPanelH = 56 + rows.length * 58;
    ctx.fillStyle = "rgba(8,14,30,0.55)";
    roundRectPath(ctx, 70, cursorY, CARD_W - 140, statsPanelH, 24);
    ctx.fill();
    ctx.strokeStyle = "rgba(231,196,104,0.4)";
    ctx.lineWidth = 2;
    roundRectPath(ctx, 70, cursorY, CARD_W - 140, statsPanelH, 24);
    ctx.stroke();
    let rowY = cursorY + 50;
    rows.forEach(([label, value]) => {
      drawStatRow(ctx, 104, rowY, CARD_W - 140 - 68, label, value);
      rowY += 58;
    });
    cursorY += statsPanelH + 32;

    // ---- プレイ日 ----
    ctx.textAlign = "center";
    ctx.font = `500 18px ${FONT_JP}`;
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillText(formatPlayedDate(data.playedAt), CARD_W / 2, cursorY + 10);

    drawCatchphraseFooter(ctx);
    return canvas;
  }

  // ---------- ランキングカード ----------
  // data: { courseLabel, rank(1〜5), score, correctCount, answeredCount,
  //          avgElapsedSeconds, maxStreak, playedAt }
  const PODIUM_STYLES = {
    1: { ring: "#ffe89a", ringGlow: "rgba(255,230,120,0.65)", label: "GOLD", labelColor: "#4a3400" },
    2: { ring: "#e4e8ef", ringGlow: "rgba(228,232,239,0.55)", label: "SILVER", labelColor: "#2a2e36" },
    3: { ring: "#e3a36b", ringGlow: "rgba(227,163,107,0.55)", label: "BRONZE", labelColor: "#3a2212" },
  };

  async function renderRankingCanvas(data) {
    const visuals = resolveProfileVisuals();
    if (!visuals) throw new Error("アクティブなプロフィールが見つかりません");

    const canvas = document.createElement("canvas");
    canvas.width = CARD_W;
    canvas.height = CARD_H;
    const ctx = canvas.getContext("2d");
    let cursorY = await drawCardChrome(ctx, "端末内ランキング", visuals);

    // ---- コース ----
    ctx.textAlign = "center";
    ctx.font = `600 22px ${FONT_JP}`;
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.fillText(`世界の国どこかな？・${data.courseLabel}`, CARD_W / 2, cursorY + 20);
    cursorY += 56;

    // ---- 順位バッジ(1〜3位は金/銀/銅で控えめに差別化) ----
    const podium = PODIUM_STYLES[data.rank];
    const badgeH = 150;
    ctx.fillStyle = "rgba(8,14,30,0.55)";
    roundRectPath(ctx, 70, cursorY, CARD_W - 140, badgeH, 28);
    ctx.fill();
    ctx.strokeStyle = podium ? podium.ring : "rgba(231,196,104,0.5)";
    ctx.lineWidth = podium ? 3 : 2;
    roundRectPath(ctx, 70, cursorY, CARD_W - 140, badgeH, 28);
    ctx.stroke();
    if (podium) {
      ctx.save();
      ctx.shadowColor = podium.ringGlow;
      ctx.shadowBlur = 24;
      roundRectPath(ctx, 70, cursorY, CARD_W - 140, badgeH, 28);
      ctx.strokeStyle = podium.ring;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    ctx.textAlign = "center";
    if (podium) {
      ctx.font = `700 20px system-ui, sans-serif`;
      ctx.fillStyle = podium.ring;
      ctx.save();
      ctx.letterSpacing = "4px";
      ctx.fillText(podium.label, CARD_W / 2, cursorY + 38);
      ctx.restore();
    }
    ctx.font = `800 64px ${FONT_JP}`;
    ctx.fillStyle = podium ? podium.ring : "#e7c468";
    ctx.fillText(`第${data.rank}位`, CARD_W / 2, cursorY + (podium ? 108 : 92));
    cursorY += badgeH + 32;

    // ---- 記録パネル ----
    const rows = [
      ["スコア", `${data.score.toLocaleString("ja-JP")}点`],
      ["正解数", `${data.correctCount} / ${data.answeredCount}問`],
    ];
    if (Number.isFinite(data.avgElapsedSeconds)) rows.push(["平均回答時間", `${data.avgElapsedSeconds.toFixed(2)}秒`]);
    if (Number.isFinite(data.maxStreak)) rows.push(["最大連続正解", `${data.maxStreak}問`]);

    const statsPanelH = 56 + rows.length * 58;
    ctx.fillStyle = "rgba(8,14,30,0.55)";
    roundRectPath(ctx, 70, cursorY, CARD_W - 140, statsPanelH, 24);
    ctx.fill();
    ctx.strokeStyle = "rgba(231,196,104,0.4)";
    ctx.lineWidth = 2;
    roundRectPath(ctx, 70, cursorY, CARD_W - 140, statsPanelH, 24);
    ctx.stroke();
    let rowY = cursorY + 50;
    rows.forEach(([label, value]) => {
      drawStatRow(ctx, 104, rowY, CARD_W - 140 - 68, label, value);
      rowY += 58;
    });
    cursorY += statsPanelH + 32;

    ctx.textAlign = "center";
    ctx.font = `500 18px ${FONT_JP}`;
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillText(`達成日: ${formatPlayedDate(data.playedAt)}`, CARD_W / 2, cursorY + 10);

    drawCatchphraseFooter(ctx);
    return canvas;
  }

  // ---------- データ収集: 国旗/首都クイズの結果 ----------
  // state.lastResult(js/app.js finishQuiz()が設定する、今回のプレイの
  // 結果そのもの)をそのまま使う。過去の自己ベスト(lastResult.best)は
  // 混同しないよう参照しない。国旗/首都クイズにはPROモード・スコア・
  // 平均回答時間の概念が存在しないため、それらの項目は生成しない
  function gatherFlagCapitalResultData() {
    if (typeof state === "undefined" || !state.lastResult) return null;
    const { correct, total, rate, mode } = state.lastResult;
    const gameTitle = mode === "capital" ? "首都クイズ" : "国旗クイズ";
    const perfect = correct === total;
    // 国旗/首都クイズには「クリア/ゲームオーバー」という概念自体が
    // 存在しない(常に最後まで回答して結果画面に到達する)。そのため
    // 達成状況バッジは「クリア」という表現ではなく、既存の結果画面
    // (renderResultScreen)が使っているのと全く同じ正答率ベースの
    // 評価文言をそのまま流用する。低い正答率なのに「クリア！」と
    // 表示してしまう誤りを避けるため
    let badgeText;
    if (perfect) badgeText = "🌟 パーフェクト！";
    else if (rate >= 80) badgeText = "✨ すごい！";
    else if (rate >= 60) badgeText = "👍 あと少し！";
    else badgeText = "結果";
    return {
      gameTitle,
      courseLabel: `${total}問モード`,
      correct, total, rate,
      score: null,
      avgElapsedSeconds: null,
      maxStreak: null,
      clear: false, // バッジの金色強調はperfect/badgeTextのみで制御するため常にfalse(クリア演出は使わない)
      perfect,
      badgeText,
      endReason: null,
      playedAt: new Date().toISOString(),
    };
  }

  // ---------- データ収集: 世界の国どこかな？の結果 ----------
  function gatherFindcountryResultData() {
    if (typeof FindCountryModule === "undefined" || typeof FindCountryModule.getLastPlayResultForShare !== "function") return null;
    const r = FindCountryModule.getLastPlayResultForShare();
    if (!r) return null;
    const isPro = r.difficultyId === "pro";
    const courseLabel = isPro ? "PRO(216問固定)" : `${r.questionCount}問モード`;
    // 既存仕様どおり、endReasonが"clear"の場合だけをクリアとして扱う
    // (ゲームオーバー・出題対象切れを誤ってクリア表示しない)
    const clear = r.endReason === "clear";
    const perfect = !!r.perfectClear;
    let badgeText;
    if (perfect) badgeText = "🌟 パーフェクト！";
    else if (clear) badgeText = "🎉 クリア！";
    else if (r.endReason === "gameover") badgeText = "💥 ゲームオーバー";
    else badgeText = "結果";
    return {
      gameTitle: "世界の国どこかな？" + (isPro ? "(PRO)" : ""),
      courseLabel,
      correct: r.correctCount,
      total: r.answeredCount,
      rate: r.answeredCount > 0 ? Math.round((r.correctCount / r.answeredCount) * 100) : 0,
      score: r.score,
      avgElapsedSeconds: r.avgElapsedSeconds,
      maxStreak: r.maxStreak,
      clear, perfect, badgeText,
      endReason: r.endReason,
      playedAt: r.playedAt,
    };
  }

  // 販売前総合点検 第8段階(SHARE-01必須修正): どちらのボタンから
  // 共有が開始されたかをpendingGameResultSourceに明示的に記録し、
  // generateGameResultCanvas()はその値だけで収集関数を選ぶ(||による
  // 「片方がnullなら他方」のフォールバックは行わない)。修正前は
  // gatherFindcountryResultData() || gatherFlagCapitalResultData()という
  // 順序優先のフォールバックだったため、過去に地図モードをプレイした
  // 直後に国旗/首都クイズをプレイして結果画面から共有すると、地図の
  // 古い記録(FindCountryModule側に残り続ける)が優先されてしまい、
  // 今回の国旗/首都クイズの結果とすり替わった画像が生成されていた。
  let pendingGameResultSource = null;

  async function generateGameResultCanvas() {
    const data = pendingGameResultSource === "findcountry" ? gatherFindcountryResultData() : gatherFlagCapitalResultData();
    if (!data) throw new Error("共有できるプレイ結果が見つかりません");
    return renderGameResultCanvas(data);
  }

  // ---------- データ収集: ランキング(世界の国どこかな？専用) ----------
  // record: Storage.getFindCountryRanking()で得られる1件分のレコード
  // (profileId/score/correctCount/answeredCount/avgElapsedSeconds/
  // maxStreak/playedAt)。rankは1〜5(配列のインデックス+1)。courseLabelは
  // 呼び出し側(js/findcountry.js)が既存のランキング画面と全く同じ
  // 表記(難易度アイコン・ラベル・問題数)で組み立てたものをそのまま使う
  // (ここで別途difficultyById等を参照して二重に組み立てない)。
  // 所有者判定(profileIdの完全一致、旧形式=profileId無しは対象外)も
  // 呼び出し側(ランキング行の描画)の責務とし、ここでは「シェア対象として
  // 渡されたレコードを描画するだけ」に徹する
  function gatherRankingShareData(record, rank, courseLabel) {
    if (!record) return null;
    return {
      courseLabel,
      rank,
      score: record.score,
      correctCount: record.correctCount,
      answeredCount: record.answeredCount,
      avgElapsedSeconds: record.avgElapsedSeconds,
      maxStreak: record.maxStreak,
      playedAt: record.playedAt,
    };
  }

  let pendingRankingShareRequest = null;

  async function generateRankingCanvas() {
    if (!pendingRankingShareRequest) throw new Error("シェア対象のランキング記録が見つかりません");
    const { record, rank, courseLabel } = pendingRankingShareRequest;
    const data = gatherRankingShareData(record, rank, courseLabel);
    if (!data) throw new Error("シェア対象のランキング記録が見つかりません");
    return renderRankingCanvas(data);
  }

  // ---------- UI: ゲーム結果シェアのモーダル(共通。3モードで1つ) ----------
  const gameResultController = ShareCore.createShareController({
    ids: {
      modal: "game-result-share-modal",
      loading: "game-result-share-loading",
      ready: "game-result-share-ready",
      error: "game-result-share-error",
      img: "game-result-share-img",
      iosHint: "game-result-share-ios-hint",
      status: "game-result-share-status",
      errorText: "game-result-share-error-text",
      closeX: "game-result-share-close-x",
      closeBtn: "btn-game-result-share-close",
      errorCloseBtn: "btn-game-result-share-error-close",
      retryBtn: "btn-game-result-share-retry",
      sendBtn: "btn-game-result-share-send",
      saveBtn: "btn-game-result-share-save",
      copyBtn: "btn-game-result-share-copy",
    },
    generate: generateGameResultCanvas,
    filename: "world-flag-quiz_result.png",
    shareTitle: "世界の国旗クイズ",
    buildShareText: () => `${CATCHPHRASE}\n${getGameShareUrl()}`,
    onShareSuccess: () => awardGameResultShareTrophy(),
  });

  // ---------- UI: ランキングシェアのモーダル ----------
  const rankingController = ShareCore.createShareController({
    ids: {
      modal: "ranking-share-modal",
      loading: "ranking-share-loading",
      ready: "ranking-share-ready",
      error: "ranking-share-error",
      img: "ranking-share-img",
      iosHint: "ranking-share-ios-hint",
      status: "ranking-share-status",
      errorText: "ranking-share-error-text",
      closeX: "ranking-share-close-x",
      closeBtn: "btn-ranking-share-close",
      errorCloseBtn: "btn-ranking-share-error-close",
      retryBtn: "btn-ranking-share-retry",
      sendBtn: "btn-ranking-share-send",
      saveBtn: "btn-ranking-share-save",
      copyBtn: "btn-ranking-share-copy",
    },
    generate: generateRankingCanvas,
    filename: "world-flag-quiz_ranking.png",
    shareTitle: "世界の国旗クイズ",
    buildShareText: () => `${CATCHPHRASE}\n${getGameShareUrl()}`,
    onShareSuccess: () => awardGameResultShareTrophy(),
  });

  // No.59「栄光の瞬間」: ゲーム結果シェア・ランキングシェアのどちらから
  // 成功しても同じトロフィーを付与する(共有成功、または保存成功=画像保存
  // フォールバックが完了した時点でのみ)。ランキングシェアは既存の所有者判定
  // (profileIdによる本人確認、PR #137)を通過した行からしか開けないため、
  // ここで改めて「本人の記録か」を判定する必要はない。プレビューを開いた
  // だけ・生成失敗・共有キャンセル・共有/保存失敗・URLコピーのみでは
  // 呼ばれない(ShareCore側の各分岐を参照)
  function awardGameResultShareTrophy() {
    try {
      if (typeof TrophyModule === "undefined") return;
      if (!TrophyModule.awardIfNew("trophy_429")) return;
      if (typeof TrophyModule.evaluateCommonTrophiesCatchUp === "function") {
        const newlyAwarded = TrophyModule.evaluateCommonTrophiesCatchUp();
        const ids = ["trophy_429"].concat(Array.isArray(newlyAwarded) ? newlyAwarded.filter((id) => id !== "trophy_429") : []);
        if (typeof notifyNonQuizTrophyAward === "function") notifyNonQuizTrophyAward(ids);
      } else if (typeof notifyNonQuizTrophyAward === "function") {
        notifyNonQuizTrophyAward(["trophy_429"]);
      }
    } catch (e) {
      console.warn("ゲーム結果/ランキングシェア成功後のトロフィー評価に失敗しました", e);
    }
  }

  // sourceは"flagCapital"または"findcountry"。共有開始ボタンを押した
  // まさにその瞬間(非同期のgenerate()が実行される前)に確定させることで、
  // 生成中に他の操作で状況が変わっても取り違えが起きないようにする
  function openGameResultShare(source) {
    pendingGameResultSource = source;
    gameResultController.openPreview();
  }

  // js/findcountry.jsのランキング行描画から、所有者確認済みのレコードと
  // 既存のランキング画面と全く同じ表記のcourseLabelを渡して呼ばれる
  // (所有者判定・ラベル組み立てはjs/findcountry.js側の責務)
  function openRankingShare(record, rank, courseLabel) {
    pendingRankingShareRequest = { record, rank, courseLabel };
    rankingController.openPreview();
  }

  function initUI() {
    const flagCapitalBtn = document.getElementById("btn-result-share");
    if (flagCapitalBtn) flagCapitalBtn.addEventListener("click", () => openGameResultShare("flagCapital"));
    const findcountryBtn = document.getElementById("btn-findcountry-result-share");
    if (findcountryBtn) findcountryBtn.addEventListener("click", () => openGameResultShare("findcountry"));

    gameResultController.initUI();
    rankingController.initUI();
  }

  return {
    initUI,
    generateGameResultCanvas,
    openRankingShare,
    // テスト専用のアクセサ(本番コードからは一切呼ばれない)
    gatherFlagCapitalResultDataForTest: gatherFlagCapitalResultData,
    gatherFindcountryResultDataForTest: gatherFindcountryResultData,
    gatherRankingShareDataForTest: gatherRankingShareData,
  };
})();
