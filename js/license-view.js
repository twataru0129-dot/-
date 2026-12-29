// ==========================================================
// 著作権・ライセンス表示画面(第4弾)。
//
// THIRD_PARTY_LICENSES.md(リポジトリ直下、Web版・iOS/Android版の配布
// データ双方に同梱される)を実行時にfetchし、簡易Markdownパーサーで
// DOMへ変換して表示する。THIRD_PARTY_LICENSES.mdを更新すれば、この画面の
// 表示も自動的に追従するため、文書とアプリ内表示が二重管理で食い違う
// ことを防ぐ(単一の根拠データから生成する)。
// ==========================================================
const LicenseViewModule = (() => {
  const SOURCE_PATH = "./THIRD_PARTY_LICENSES.md";
  let cachedText = null;

  // ------------------------------------------------------------
  // 簡易Markdownパーサー。本ファイルが実際に使う記法(#/##/###見出し、
  // 空行区切りの段落、-箇条書きとその字下げ継続行、**強調**、
  // `コード`、[リンク文字](URL))のみに対応する。innerHTMLへの
  // フェッチ結果の直接書き込みは行わず、すべてDOM APIで安全に構築する
  // ------------------------------------------------------------
  // javascript:/data:等の危険なURLスキームでリンクを生成しないための許可リスト。
  // http/https/mailtoのみをクリック可能なリンクにし、それ以外(相対パスを
  // 含む、コロンを含まない文字列も含む)は安全側としてリンク化せず、
  // テキストのみ表示する(fetch元のMarkdown内容を将来的に信頼できない
  // ソースへ差し替えても、リンク経由のコード実行を許さない設計)
  const SAFE_LINK_SCHEMES = ["http:", "https:", "mailto:"];
  function isSafeLinkUrl(url) {
    try {
      const u = new URL(url, window.location.href);
      return SAFE_LINK_SCHEMES.indexOf(u.protocol) !== -1;
    } catch (e) {
      return false;
    }
  }

  function renderInline(parent, text) {
    // `code`・**bold**・[text](url) を同時に処理するため、まとめて分割する
    const re = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
    let last = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      if (m[1] !== undefined) {
        const code = document.createElement("code");
        code.textContent = m[1];
        parent.appendChild(code);
      } else if (m[2] !== undefined) {
        const strong = document.createElement("strong");
        strong.textContent = m[2];
        parent.appendChild(strong);
      } else if (isSafeLinkUrl(m[4])) {
        const a = document.createElement("a");
        a.textContent = m[3];
        a.href = m[4];
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        parent.appendChild(a);
      } else {
        parent.appendChild(document.createTextNode(m[3]));
      }
      last = re.lastIndex;
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
  }

  function renderMarkdown(src) {
    const root = document.createDocumentFragment();
    const lines = src.replace(/\r\n/g, "\n").split("\n");
    let i = 0;
    let paraBuf = [];
    let listBuf = [];

    function flushParagraph() {
      if (!paraBuf.length) return;
      const p = document.createElement("p");
      renderInline(p, paraBuf.join(" "));
      root.appendChild(p);
      paraBuf = [];
    }
    function flushList() {
      if (!listBuf.length) return;
      const ul = document.createElement("ul");
      for (const item of listBuf) {
        const li = document.createElement("li");
        renderInline(li, item);
        ul.appendChild(li);
      }
      root.appendChild(ul);
      listBuf = [];
    }

    while (i < lines.length) {
      const line = lines[i];
      const headingMatch = /^(#{1,3})\s+(.*)$/.exec(line);
      const listItemMatch = /^-\s+(.*)$/.exec(line);

      if (line.trim() === "") {
        flushParagraph();
        flushList();
      } else if (headingMatch) {
        flushParagraph();
        flushList();
        const level = headingMatch[1].length;
        const h = document.createElement(level === 1 ? "h2" : level === 2 ? "h3" : "h4");
        renderInline(h, headingMatch[2]);
        root.appendChild(h);
      } else if (listItemMatch) {
        flushParagraph();
        listBuf.push(listItemMatch[1]);
      } else if (listBuf.length > 0 && /^\s+\S/.test(line)) {
        // 箇条書きの継続行(字下げされた非"-"行)。直前の項目に連結する
        listBuf[listBuf.length - 1] += line.trim();
      } else {
        flushList();
        paraBuf.push(line.trim());
      }
      i += 1;
    }
    flushParagraph();
    flushList();
    return root;
  }

  async function render(container) {
    container.textContent = "";
    const loading = document.createElement("p");
    loading.className = "license-status-text";
    loading.textContent = "読み込み中…";
    container.appendChild(loading);

    try {
      if (cachedText === null) {
        const res = await fetch(SOURCE_PATH, { cache: "no-store" });
        if (!res.ok) throw new Error("HTTPステータス " + res.status);
        cachedText = await res.text();
      }
      container.textContent = "";
      container.appendChild(renderMarkdown(cachedText));
    } catch (e) {
      container.textContent = "";
      const errWrap = document.createElement("div");
      errWrap.className = "license-status-text license-error";
      const p = document.createElement("p");
      p.textContent = "ライセンス情報の読み込みに失敗しました。通信環境をご確認のうえ、再読み込みしてください。";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn license-retry-btn";
      btn.textContent = "再読み込み";
      btn.addEventListener("click", () => render(container));
      errWrap.appendChild(p);
      errWrap.appendChild(btn);
      container.appendChild(errWrap);
    }
  }

  return { render };
})();
