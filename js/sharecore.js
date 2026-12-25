// ==========================================================
// シェア機能の共通基盤(第2弾で新設)。
//
// プロフィールシェア(第1弾、js/profileshare.js)・ゲーム結果シェア・
// ランキングシェア(いずれも第2弾、js/gameshare.js)の3種類で重複する
// 「画像読み込み・描画ユーティリティ・ゲームURL・モーダル制御
// (ローディング/準備完了/エラー)・共有(Web Share API)/保存/URLコピー・
// 二重生成防止」を必要最小限だけここに集約する。カード自体のデータ収集・
// 描画ロジック(何を・どう表示するか)は各機能側(profileshare.js/
// gameshare.js)に残したまま、この基盤は「DOM要素のid一覧」と
// 「canvasを返す非同期関数」を受け取るだけの薄いコントローラとして動く
// (過剰な抽象化・プラグイン化はしない)。
//
// js/profileshare.js(第1弾、既存)は、このファイルを使うようリファクタリング
// 済みだが、生成される画像の見た目・データの扱い・公開API
// (ProfileShareModule.initUI/generateCanvas/getGameShareUrl)は一切変更
// していない。
// ==========================================================

const ShareCore = (() => {
  const CATCHPHRASE = "世界は広い。君はどこまで知っている？";
  const FONT_JP = '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';

  // ---------- ゲームURL ----------
  // このリポジトリにはog:url等の公式な公開URL設定が存在しないため、
  // 実際に配信されている現在のorigin+pathをそのまま使う(開発環境で
  // 動かしていれば開発環境のURLに、本番で動かしていれば本番URLに、
  // 常に自動的に一致する。ハードコードした推測のドメインを埋め込まない)。
  // 3つのシェア機能すべてがこの1関数を呼ぶため、正式な公開URLが
  // 確定した際はここを1箇所書き換えるだけで全機能に反映される
  // (公開前の残作業。詳細は各報告書参照)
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

  function canvasToFile(canvas, filename) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (!blob) { resolve(null); return; }
        try {
          resolve(new File([blob], filename, { type: "image/png" }));
        } catch (e) {
          // 古い環境でFileコンストラクタが使えない場合はBlobのまま返す
          resolve(blob);
        }
      }, "image/png");
    });
  }

  // ---------- モーダルを持たない画面向けの、共有/保存の薄いユーティリティ
  // (2025年12月13日修正②で追加) ----------
  // createShareController()のhandleShareClick/handleSaveClickと全く同じ
  // 判断ロジック(navigator.share/navigator.canShareの対応確認、File生成、
  // AbortError=キャンセルの正常終了扱い、非対応時の保存フォールバック)を、
  // プレビューモーダルを持たない画面(記念画像作成画面)でも使えるよう
  // 関数として切り出したもの。createShareController自体の実装・公開APIは
  // 一切変更していない(既存のプロフィール/結果/ランキングシェアに影響なし)。
  // 呼び出し元はopts.onStatus(text)で状態表示を、opts.onShareSuccess(kind)
  // でトロフィー付与等の成功コールバックを受け取れる(ただし呼び出すか
  // どうかは呼び出し元の判断に委ねる。このファイル自身はトロフィー判定を
  // 一切行わない)。戻り値は{ status: "shared"|"cancelled"|"saved-ios"|
  // "saved-download"|"error" }
  async function shareOrSaveCanvas(canvas, opts) {
    const options = opts || {};
    const notifyStatus = (text) => { if (typeof options.onStatus === "function") options.onStatus(text); };
    const notifySuccess = (kind) => {
      if (typeof options.onShareSuccess === "function") {
        try { options.onShareSuccess(kind); } catch (e) { console.warn("onShareSuccessコールバックでエラーが発生しました", e); }
      }
    };

    const canShareFiles = (typeof navigator.share === "function" && typeof navigator.canShare === "function");
    if (canShareFiles) {
      try {
        const file = await canvasToFile(canvas, options.filename);
        if (file && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: options.shareTitle || "世界の国旗クイズ",
            text: options.buildShareText ? options.buildShareText() : `${CATCHPHRASE}\n${getGameShareUrl()}`,
          });
          notifyStatus("シェアしました");
          notifySuccess("share");
          return { status: "shared" };
        }
      } catch (e) {
        if (e && e.name === "AbortError") {
          // ユーザーによる共有キャンセルは正常な操作。エラー扱いにしない
          return { status: "cancelled" };
        }
        console.error("シェアに失敗しました", e);
        notifyStatus("シェアに失敗しました。「画像を保存」をお試しください。");
        return { status: "error" };
      }
    }
    // 非対応環境(navigator.share自体が無い、画像ファイル共有に非対応等)は
    // 画像保存にフォールバックする
    notifyStatus("この端末では直接のシェアに対応していないため、画像を保存しました。");
    try {
      const result = (typeof saveCanvasAsPNG === "function") ? await saveCanvasAsPNG(canvas, options.filename) : { status: "error" };
      if (result.status === "ios") {
        notifySuccess("save");
        return { status: "saved-ios", dataUrl: result.dataUrl };
      }
      if (result.status === "download") {
        notifySuccess("save");
        return { status: "saved-download" };
      }
      notifyStatus("画像の保存に失敗しました。もう一度お試しください。");
      return { status: "error" };
    } catch (e) {
      console.error("画像の保存に失敗しました", e);
      notifyStatus("画像の保存に失敗しました。もう一度お試しください。");
      return { status: "error" };
    }
  }

  // ---------- モーダル制御(ローディング/準備完了/エラー、共有/保存/
  // URLコピー、二重生成防止)の汎用コントローラ ----------
  // opts: {
  //   ids: { modal, loading, ready, error, img, iosHint, status, errorText,
  //          openBtn(省略可), closeX, closeBtn, errorCloseBtn, retryBtn,
  //          sendBtn, saveBtn, copyBtn },
  //   generate: () => Promise<HTMLCanvasElement>,
  //   filename: string, shareTitle: string, buildShareText: () => string,
  // }
  function createShareController(opts) {
    const ids = opts.ids;
    let generating = false;
    let currentCanvas = null;
    // 販売前総合点検 第8段階(SHARE-03必須修正): 共有・保存ボタンの
    // どちらにも処理中ガードが一切なく、連打するとnavigator.share()が
    // 複数回呼ばれてしまっていた。sendBtn/saveBtnを共通の1個のフラグで
    // 排他制御し(保存中に共有を、共有中に保存を始めることも防ぐ)、
    // 処理中は両ボタンをdisabledにして連打自体を受け付けないようにする
    let busy = false;

    function $(id) { return id ? document.getElementById(id) : null; }

    function setBusy(value) {
      busy = value;
      const sendBtn = $(ids.sendBtn);
      if (sendBtn) sendBtn.disabled = value;
      const saveBtn = $(ids.saveBtn);
      if (saveBtn) saveBtn.disabled = value;
    }

    function setModalView(view) {
      const loading = $(ids.loading);
      const ready = $(ids.ready);
      const error = $(ids.error);
      if (loading) loading.classList.toggle("hidden", view !== "loading");
      if (ready) ready.classList.toggle("hidden", view !== "ready");
      if (error) error.classList.toggle("hidden", view !== "error");
    }

    function setStatus(text) {
      const el = $(ids.status);
      if (el) el.textContent = text || "";
    }

    // 2026-12 総合品質点検第5段階(PROFILE-01E)修正: プロフィールシェア・
    // ゲーム結果シェア・ランキングシェアのすべてが、このopenPreview()経由で
    // 新しい共有画像の生成を開始する。各データ収集処理(gatherShareData()
    // 等)は、見た目(名前・国旗・ネームフレーム)をProfileModule.
    // getActiveProfile()(常に最新のレジストリを動的に読み直す)から取得する
    // 一方、トロフィー獲得数等の実績はこのタブ自身の固定保存先から読む。
    // 別タブでプロフィールが切替・削除された後にこのタブで新しく共有画像を
    // 生成すると、「今ライブでアクティブな別人の見た目」と「このタブ自身の
    // 実績」が混在したカードが生成されてしまう。この3つの個別入口それぞれに
    // 同じチェックを実装するのではなく、共有画像の生成が必ず経由するこの
    // 1箇所で、新規生成の開始自体を安全に中止する
    async function openPreview() {
      const modal = $(ids.modal);
      if (!modal) return;
      if (typeof Storage !== "undefined" && typeof Storage.isActiveProfileStale === "function" && Storage.isActiveProfileStale()) {
        alert("別のタブでプロフィールが切り替わったか削除されたため、共有画像を作成できませんでした。ページを再読み込みしてから、もう一度お試しください。");
        return;
      }
      modal.classList.remove("hidden");
      setStatus("");
      setModalView("loading");
      setBusy(false); // 前回の共有/保存処理の状態が万一残っていても、新規生成時に必ずリセットする

      if (generating) return; // 二重生成防止(連続タップ対策)
      generating = true;
      try {
        const canvas = await opts.generate();
        currentCanvas = canvas;
        const img = $(ids.img);
        if (img) img.src = canvas.toDataURL("image/png");
        const iosHint = $(ids.iosHint);
        if (iosHint) iosHint.classList.toggle("hidden", !(typeof isIOSDevice === "function" && isIOSDevice()));
        setModalView("ready");
      } catch (e) {
        console.error("シェア画像の生成に失敗しました", e);
        const errText = $(ids.errorText);
        if (errText) errText.textContent = "シェア画像の生成に失敗しました。もう一度お試しください。";
        setModalView("error");
      } finally {
        generating = false;
      }
    }

    function closePreview() {
      const modal = $(ids.modal);
      if (modal) modal.classList.add("hidden");
      currentCanvas = null;
      setBusy(false); // モーダルを閉じた時点で処理中状態を必ず解除する(次に開いた時に引きずらない)
    }

    // 実際の共有処理本体。handleShareClick()からのみ、busyガードを
    // 通過した後に呼ばれる(ここ自身はガードを持たない)
    async function doShare() {
      const canShareFiles = (typeof navigator.share === "function" && typeof navigator.canShare === "function");
      if (canShareFiles) {
        try {
          const file = await canvasToFile(currentCanvas, opts.filename);
          if (file && navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: opts.shareTitle || "世界の国旗クイズ",
              text: opts.buildShareText ? opts.buildShareText() : `${CATCHPHRASE}\n${getGameShareUrl()}`,
            });
            setStatus("シェアしました");
            // navigator.share()が例外を投げずに解決したことは、OSの共有
            // シートが呼び出されエラー・キャンセルが起きなかったことのみを
            // 意味する(実際にSNSへ投稿が完了したかどうかまでは保証しない)。
            // 呼び出し元(プロフィール/ゲーム結果/ランキングの各シェア)が
            // この範囲内でのみトロフィー付与等の判定を行えるよう、必要最小限の
            // 成功通知だけをここから行う(判定ロジック自体はここに持ち込まない)
            if (typeof opts.onShareSuccess === "function") {
              try { opts.onShareSuccess("share"); } catch (e) { console.warn("onShareSuccessコールバックでエラーが発生しました", e); }
            }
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
      await doSave();
    }

    // 実際の保存処理本体。handleSaveClick()、またはdoShare()の非対応
    // フォールバックからのみ呼ばれる(ここ自身はガードを持たない)
    async function doSave() {
      try {
        const result = (typeof saveCanvasAsPNG === "function")
          ? await saveCanvasAsPNG(currentCanvas, opts.filename)
          : { status: "error" };
        if (result.status === "ios") {
          const iosHint = $(ids.iosHint);
          if (iosHint) iosHint.classList.remove("hidden");
          setStatus("画像を長押しして保存してください");
          // iOS Safariでは「長押しして実際に保存を完了したか」をブラウザ側
          // から検知する手段が無い。この分岐は「保存用の画像を正しく表示
          // できた」ことまでを保証する(それ以上は検知できない旨、呼び出し
          // 元のトロフィー判定コメントにも明記する)
          if (typeof opts.onShareSuccess === "function") {
            try { opts.onShareSuccess("save"); } catch (e) { console.warn("onShareSuccessコールバックでエラーが発生しました", e); }
          }
        } else if (result.status === "download") {
          setStatus("画像を保存しました");
          // PC等のダウンロード方式は、実際のファイル書き込み完了まではブラウザ
          // から検知できないため、「有効な画像が生成され、既存のダウンロード
          // 処理が正常に開始されたこと」までを成功とみなす
          if (typeof opts.onShareSuccess === "function") {
            try { opts.onShareSuccess("save"); } catch (e) { console.warn("onShareSuccessコールバックでエラーが発生しました", e); }
          }
        } else {
          setStatus("画像の保存に失敗しました。もう一度お試しください。");
        }
      } catch (e) {
        console.error("画像の保存に失敗しました", e);
        setStatus("画像の保存に失敗しました。もう一度お試しください。");
      }
    }

    // 販売前総合点検 第8段階(SHARE-03必須修正): busyによる処理中ガード。
    // 連打で複数回navigator.share()が呼ばれていた不具合を修正する。
    // 共有・保存は同じcurrentCanvasを対象にした排他的な操作のため、
    // 片方の処理中はもう片方も開始できないようにする(busyを共有)
    async function handleShareClick() {
      if (!currentCanvas || busy) return;
      setBusy(true);
      try {
        await doShare();
      } finally {
        setBusy(false);
      }
    }

    async function handleSaveClick() {
      if (!currentCanvas || busy) return;
      setBusy(true);
      try {
        await doSave();
      } finally {
        setBusy(false);
      }
    }

    async function handleCopyUrlClick() {
      const url = getGameShareUrl();
      // 販売前総合点検 第8段階(SHARE-04推奨修正): 実行前にフォーカスを
      // 記録しておき、フォールバック用の一時textareaを除去した後、
      // モーダル外(BODY)へフォーカスが抜けないよう安全な位置へ復帰させる
      const previousFocus = document.activeElement;
      const restoreFocus = () => {
        const copyBtn = $(ids.copyBtn);
        const target = (previousFocus && document.contains(previousFocus) && typeof previousFocus.focus === "function" && !previousFocus.disabled)
          ? previousFocus
          : copyBtn;
        if (target && typeof target.focus === "function") {
          try { target.focus(); } catch (e) { /* noop */ }
        }
      };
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
          restoreFocus();
          setStatus(ok ? "URLをコピーしました" : "URLのコピーに失敗しました");
        } catch (e2) {
          console.error("URLのコピーに失敗しました", e2);
          restoreFocus();
          setStatus("URLのコピーに失敗しました");
        }
      }
    }

    function initUI() {
      if (ids.openBtn) {
        const openBtn = $(ids.openBtn);
        if (openBtn) openBtn.addEventListener("click", () => { openPreview(); });
      }
      const closeX = $(ids.closeX);
      if (closeX) closeX.addEventListener("click", closePreview);
      const closeBtn = $(ids.closeBtn);
      if (closeBtn) closeBtn.addEventListener("click", closePreview);
      const errorCloseBtn = $(ids.errorCloseBtn);
      if (errorCloseBtn) errorCloseBtn.addEventListener("click", closePreview);

      const retryBtn = $(ids.retryBtn);
      if (retryBtn) retryBtn.addEventListener("click", () => { openPreview(); });

      const sendBtn = $(ids.sendBtn);
      if (sendBtn) sendBtn.addEventListener("click", handleShareClick);
      const saveBtn = $(ids.saveBtn);
      if (saveBtn) saveBtn.addEventListener("click", handleSaveClick);
      const copyBtn = $(ids.copyBtn);
      if (copyBtn) copyBtn.addEventListener("click", handleCopyUrlClick);
    }

    return { initUI, openPreview, closePreview };
  }

  return {
    CATCHPHRASE, FONT_JP,
    getGameShareUrl, loadImage,
    roundRectPath, drawCover, drawContain, fitTextSize, canvasToFile,
    createShareController, shareOrSaveCanvas,
  };
})();
