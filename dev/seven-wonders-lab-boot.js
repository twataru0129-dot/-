// ==========================================================
// 世界7不思議テストラボ: 起動処理(本番配信物には含めない開発専用ファイル)
//
// 本番(index.html)の<body>をそのまま取得して#wfq-lab-app-rootへ注入し、
// 続けて本番と同じ<script>群を同じ順序で読み込むことで、「共通の画面
// コンポーネント」を複製せずに完全に再利用する。index.html自体への
// 変更はここでは一切行わない。
//
// fetch("index.html")を使うため、file://で直接このファイルを開いても
// 動作しない(多くのブラウザがfile://経由のfetchをブロックするため)。
// 必ずローカルのHTTPサーバー経由で開くこと(完了報告のiPhone/iPad実機
// テスト手順を参照)。
// ==========================================================
(function () {
  "use strict";

  // 本番のスクリプト一覧は、以前はここに手書きで複製した配列
  // (PRODUCTION_SCRIPTS)を保持していたが、index.html側にスクリプトが
  // 追加・削除された際にこちらの更新を忘れると、本番と異なる構成の
  // ページでラボが動いてしまい、不具合の原因になっていた
  // (2026-12 販売前総合品質点検で発覚: nameframes.js・myprofile.js・
  // favoriteselect.js・titleselect.js・encyclopedia-profiles.js・
  // encyclopedia-regions.js・sharecore.js・profileshare.js・gameshare.js
  // の9ファイルが不足していた)。
  // 今後同じ食い違いが再発しないよう、fetchしたindex.html自身が持つ
  // <script src="...">の並びをそのまま読み取って使う(手書きの複製を
  // 廃止し、常にindex.htmlと完全に一致することを構造的に保証する)。
  // このファイルはdev/seven-wonders-lab.htmlの<base href="../">の効果下で
  // 読み込まれるため、相対パスはすべてリポジトリのルート(index.htmlと
  // 同じ階層)基準で解決される

  function loadScriptsSequentially(srcs, index, onDone, onError) {
    if (index >= srcs.length) { onDone(); return; }
    const el = document.createElement("script");
    el.src = srcs[index];
    el.onload = () => loadScriptsSequentially(srcs, index + 1, onDone, onError);
    el.onerror = () => onError(srcs[index]);
    document.body.appendChild(el);
  }

  function showFatalError(message) {
    const panel = document.getElementById("wfq-lab-panel");
    if (panel) {
      panel.innerHTML = `<p class="wfq-lab-error">⚠️ ${message}</p>`;
    }
  }

  async function boot() {
    let html;
    try {
      const res = await fetch("index.html");
      if (!res.ok) throw new Error(`index.htmlの取得に失敗しました(HTTP ${res.status})`);
      html = await res.text();
    } catch (e) {
      showFatalError(
        "index.htmlを取得できませんでした。file://で直接このファイルを開いていませんか？" +
        "ローカルのHTTPサーバー(例: python3 -m http.server)経由で開いてください。" +
        `(詳細: ${e && e.message ? e.message : e})`
      );
      return;
    }

    const parsed = new DOMParser().parseFromString(html, "text/html");
    // index.html自身が読み込んでいる<script src="...">の並びを、本番と
    // 完全に同じ順序でそのまま使う。相対パス("./js/xxx.js")の先頭の
    // "./"は、このページ自体の<base href="../">により解決基準が
    // index.htmlと同じ(リポジトリルート)になるため、素直に取り除くだけでよい
    const scriptEls = Array.from(parsed.querySelectorAll("script"));
    const PRODUCTION_SCRIPTS = scriptEls
      .map((el) => el.getAttribute("src"))
      .filter((src) => !!src)
      .map((src) => src.replace(/^\.\//, ""));
    // scriptタグはこちらで正しいパス("../js/...")に付け替えて自前で
    // 読み込むため、注入前に取り除いておく(そのままinnerHTMLに渡しても
    // 実行はされないが、パスの異なる無効なタグを残さないようにする)
    scriptEls.forEach((el) => el.remove());

    const root = document.getElementById("wfq-lab-app-root");
    root.innerHTML = parsed.body.innerHTML;

    if (PRODUCTION_SCRIPTS.length === 0) {
      showFatalError("index.htmlから読み込むべき本番スクリプトが1件も見つかりませんでした。index.htmlの構造が変わっていないか確認してください。");
      return;
    }

    loadScriptsSequentially(
      PRODUCTION_SCRIPTS,
      0,
      () => {
        // プロフィール機能(第1段階)導入後、initApp()はプロフィールが
        // 1件も無いと強制作成画面を表示してしまう。このラボは本番の
        // プロフィールUIを検証する場ではないため、本物のProfileModule API
        // (createProfile)でラボ専用の名前空間に単一のダミープロフィールを
        // 1件だけ用意する。保存キー接頭辞はスクリプト読み込み時に一度だけ
        // 確定するため、本番のプロフィール作成・切り替えと全く同じ考え方で、
        // 作成直後にページを再読み込みして正しい接頭辞で再初期化させる。
        //
        // js/profile.jsはProfileModuleを`const ProfileModule = {...}`で
        // 宣言しており(トップレベルのconst/letはwindowのプロパティには
        // ならない)、`window.ProfileModule`は常にundefinedになる。
        // このファイル自身も含め、動的に挿入した<script>は同じグローバル
        // スコープ(レキシカル環境)を共有するため、window.を介さずに
        // 素のProfileModuleとして参照する必要がある
        // (2026-12 販売前総合品質点検で発覚: この参照ミスにより、ラボ専用
        // プロフィールが一度も作成されず、保存先の接頭辞が
        // "wfq_v1_lab__pending_"のままとなり、PROFILE-01Dの保護機能に
        // よってラボでのすべての保存操作が拒否されていた)
        if (typeof ProfileModule !== "undefined" && !ProfileModule.hasAnyProfile()) {
          const result = ProfileModule.createProfile({ name: "ラボ", flagId: "jp" });
          if (!result || !result.ok) {
            // 作成に失敗したまま再読み込みすると、再読み込み後も
            // hasAnyProfile()がfalseのままでこの分岐に戻り、無限リロードに
            // 陥ってしまう。失敗時は再読み込みせず、エラーとして表示する
            showFatalError(`ラボ専用プロフィールの作成に失敗しました: ${result && result.error ? result.error : "不明なエラー"}`);
            return;
          }
          window.location.reload();
          return;
        }
        // app.jsはdocument.addEventListener("DOMContentLoaded", initApp)で
        // 初期化される設計だが、このページ自体のDOMContentLoadedはとっくに
        // 発火済みのため、ここで明示的に呼び出す
        if (typeof window.initApp === "function") {
          window.initApp();
        }
        // 世界7不思議テストラボの操作パネルを初期化する
        // (dev/seven-wonders-lab.js、このファイルの直後に読み込む)
        if (typeof window.initSevenWondersLab === "function") {
          window.initSevenWondersLab();
        }
      },
      (failedSrc) => {
        showFatalError(`スクリプトの読み込みに失敗しました: ${failedSrc}`);
      }
    );
  }

  boot();
})();
