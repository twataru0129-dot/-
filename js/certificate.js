// ==========================================================
// メダル画像・認定証画像の生成(Canvas APIで直接描画)
// 端末間の安定性を優先し、html2canvas等の外部ライブラリに
// 依存しない構成にしている
// ==========================================================

const MEDAL_COLORS = {
  "medal-bronze": ["#e6b27e", "#a9642e"],
  "medal-green": ["#9be89b", "#2f9e44"],
  "medal-blue": ["#9ccbff", "#1f6fd6"],
  "medal-purple": ["#d9b8ff", "#7c3aed"],
  "medal-gold": ["#ffe89a", "#d4a017"],
  "medal-legend": ["#fff6c8", "#d4a017"],
};

function isIOSDevice() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
}

function formatJapaneseDate(date) {
  try {
    return new Intl.DateTimeFormat("ja-JP", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(date);
  } catch (e) {
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawMedalCircle(ctx, cx, cy, radius, medalClass) {
  const colors = MEDAL_COLORS[medalClass] || MEDAL_COLORS["medal-gold"];
  const grad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(1, colors[1]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = radius * 0.09;
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.stroke();
  ctx.font = `${Math.floor(radius * 0.9)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("🏅", cx, cy + radius * 0.05);
  if (medalClass === "medal-legend") {
    ctx.font = `${Math.floor(radius * 0.6)}px system-ui, sans-serif`;
    ctx.fillText("👑", cx, cy - radius * 1.15);
  }
  ctx.restore();
}

function fitText(ctx, text, maxWidth, baseSize, fontWeight = "800") {
  let size = baseSize;
  ctx.font = `${fontWeight} ${size}px "Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif`;
  while (ctx.measureText(text).width > maxWidth && size > 12) {
    size -= 2;
    ctx.font = `${fontWeight} ${size}px "Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif`;
  }
  return size;
}

// ---------- メダル画像 ----------
function renderMedalCanvas({ titleName, medalClass, name, questionCount, dateStr, brand = "WORLD FLAG QUIZ" }) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const W = 720, H = 960;
  const canvas = document.createElement("canvas");
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  // 背景グラデーション
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#1f3a8f");
  bg.addColorStop(0.6, "#2f6fed");
  bg.addColorStop(1, "#7fb8ff");
  ctx.fillStyle = bg;
  roundRect(ctx, 0, 0, W, H, 36);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";

  ctx.font = "700 22px system-ui, sans-serif";
  ctx.globalAlpha = 0.85;
  ctx.save();
  ctx.letterSpacing = "6px";
  ctx.fillText(brand, W / 2, 130);
  ctx.restore();
  ctx.globalAlpha = 1;

  drawMedalCircle(ctx, W / 2, 320, 130, medalClass);

  const titleSize = fitText(ctx, titleName, W - 120, 46);
  ctx.font = `800 ${titleSize}px "Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif`;
  ctx.fillStyle = "#ffe27a";
  ctx.fillText(titleName, W / 2, 540);

  const nameText = name ? `${name} さん` : "挑戦者 さん";
  const nameSize = fitText(ctx, nameText, W - 120, 34);
  ctx.font = `700 ${nameSize}px "Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(nameText, W / 2, 610);

  ctx.font = "600 26px system-ui, sans-serif";
  ctx.fillText(`${questionCount}問`, W / 2, 680);
  ctx.font = "800 28px system-ui, sans-serif";
  ctx.fillStyle = "#ffe27a";
  ctx.fillText("PERFECT!", W / 2, 720);

  ctx.font = "500 20px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText(dateStr, W / 2, 900);

  return canvas;
}

// ---------- 認定証画像 ----------
function renderCertificateCanvas({ certTitle, bodyLines, dateStr, appName = "世界の国旗クイズ" }) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const W = 900, H = 1273; // A4比率に近い縦長
  const canvas = document.createElement("canvas");
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  ctx.fillStyle = "#fffaf0";
  ctx.fillRect(0, 0, W, H);

  // 二重の金色枠
  ctx.strokeStyle = "#d4a017";
  ctx.lineWidth = 6;
  ctx.strokeRect(30, 30, W - 60, H - 60);
  ctx.lineWidth = 2;
  ctx.strokeRect(46, 46, W - 92, H - 92);

  ctx.textAlign = "center";
  ctx.fillStyle = "#3a2c00";

  ctx.font = "800 52px \"Noto Sans JP\", \"Hiragino Sans\", \"Yu Gothic\", system-ui, sans-serif";
  ctx.fillText(certTitle, W / 2, 160);

  ctx.font = "500 30px \"Noto Sans JP\", \"Hiragino Sans\", \"Yu Gothic\", system-ui, sans-serif";
  let y = 300;
  const lineHeight = 58;
  bodyLines.forEach((line) => {
    ctx.fillText(line, W / 2, y);
    y += lineHeight;
  });

  ctx.font = "500 26px system-ui, sans-serif";
  ctx.fillText(dateStr, W / 2, H - 140);
  ctx.font = "600 22px system-ui, sans-serif";
  ctx.fillStyle = "#8a6100";
  ctx.fillText(appName, W / 2, H - 95);

  return canvas;
}

function buildCertificateBodyLines(titleObj, questionCount, name, mode = "flag") {
  const nameText = name ? `${name} 様` : "挑戦者 様";
  const appName = mode === "capital" ? "世界の首都クイズ" : "世界の国旗クイズ";
  if (questionCount === 198) {
    if (mode === "capital") {
      return [
        nameText,
        "",
        `あなたは『${appName}』において、`,
        "198の国・地域すべての首都を見事正解し、",
        "完全制覇を達成しました。",
        "その卓越した知識と努力をたたえ、",
        "ここに最高位称号",
        "『首都レジェンド』",
        "を認定します。",
      ];
    }
    return [
      nameText,
      "",
      `あなたは『${appName}』において、`,
      "198の国・地域すべての国旗を見事正解し、",
      "完全制覇を達成しました。",
      "その卓越した知識と努力をたたえ、",
      "ここに最高位称号",
      "『国旗レジェンド』",
      "を認定します。",
    ];
  }
  return [
    nameText,
    "",
    `あなたは『${appName}』において、`,
    `${questionCount}問コースを見事全問正解しました。`,
    "その努力とすぐれた知識をたたえ、",
    `ここに『${titleObj.name}』の称号を認定します。`,
  ];
}

// キャンバスをPNGとして保存する。
// iOSでは window.open() でタブを開こうとすると、ポップアップとして
// ブロックされた場合に window.location.href で画面全体を画像に置き換えてしまい、
// アプリ(SPA)に戻れなくなる不具合があったため、新しいタブは開かず、
// アプリ内に画像を表示して長押し保存してもらう方式にする。
// 戻り値はPromise<{ status: "ios"|"download"|"error", dataUrl?, filename? }>。
//
// 販売前総合点検 第8段階(SHARE-02必須修正): 修正前はcanvas.toBlob()の
// コールバック(非同期)が終わるのを待たず、呼び出し直後に同期的に
// { status: "download" }を返していたため、toBlob()がnullを返した場合
// (環境によるcanvas汚染・メモリ不足等)でも呼び出し元は常に成功扱いになり、
// 実際のダウンロードが始まっていないのに「画像を保存しました」という
// 成功通知・共有トロフィーの付与が行われていた。非空のPNG Blobが実際に
// 生成され、ダウンロード(アンカー要素のクリック)が例外なく開始されたことを
// 確認してから初めて成功として解決するようにする。iOS側の仕様
// (toDataURLは同期APIのため挙動は変わらない)・戻り値の形は変更していない
//
// 同段階 独立検証の追加指摘(必須1): 上記の修正ではtoBlob(null)しか
// 弾いておらず、サイズ0のBlob・PNG以外のMIME型のBlob・iOS側の無効な
// data URL(例: 汚染されたcanvasやブラウザのバグでtoDataURL()が
// "data:,"のような空文字列を返す場合)は依然として成功として扱われて
// いた。ダウンロード/iOSのどちらの経路も、実際に中身のあるPNGデータが
// 得られたことを明示的に確認してから初めて成功を返すようにする
function isUsablePngBlob(blob) {
  return !!(blob && typeof blob.size === "number" && blob.size > 0
    && typeof blob.type === "string" && blob.type.indexOf("image/png") === 0);
}

function isUsablePngDataUrl(dataUrl) {
  if (typeof dataUrl !== "string") return false;
  const m = /^data:image\/png;base64,([A-Za-z0-9+/]+=*)$/.exec(dataUrl);
  return !!(m && m[1].length > 0);
}

function saveCanvasAsPNG(canvas, filename) {
  return new Promise((resolve) => {
    try {
      if (isIOSDevice()) {
        const dataUrl = canvas.toDataURL("image/png");
        if (!isUsablePngDataUrl(dataUrl)) {
          // toBlob(null)のような明確な失敗シグナルと異なり、無効なdata URLは
          // 異常系というより「想定内の失敗結果」として扱い、console.error
          // (ページエラー検知対象)ではなくconsole.warnで記録するにとどめる
          console.warn("画像の保存に失敗しました: toDataURL()が有効なPNGを返しませんでした");
          resolve({ status: "error" });
          return;
        }
        resolve({ status: "ios", dataUrl, filename });
        return;
      }
      // data:URLだとブラウザによってファイル名(download属性)が無視されるため
      // Blob + ObjectURLを使ってファイル名を確実に反映させる
      canvas.toBlob((blob) => {
        if (!isUsablePngBlob(blob)) {
          console.warn("画像の保存に失敗しました: toBlob()が有効なPNG Blobを返しませんでした", blob);
          resolve({ status: "error" });
          return;
        }
        let url;
        let a;
        try {
          url = URL.createObjectURL(blob);
          a = document.createElement("a");
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          resolve({ status: "download" });
        } catch (e) {
          console.error("画像の保存に失敗しました", e);
          resolve({ status: "error" });
        } finally {
          // 同段階 独立検証の追加指摘(推奨2): アンカー要素のクリック等で
          // 例外が発生した場合でも、一時要素とObjectURLは必ず解放する
          // (成功時は即時removeChild、ObjectURLは従来どおり遅延revokeで、
          // ダウンロード開始前にURLが無効化されるのを避ける)
          if (a && a.parentNode) { try { a.parentNode.removeChild(a); } catch (e3) { /* noop */ } }
          if (url) { setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e2) { /* noop */ } }, 4000); }
        }
      }, "image/png");
    } catch (e) {
      console.error("画像の保存に失敗しました", e);
      resolve({ status: "error" });
    }
  });
}
