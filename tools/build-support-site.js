// ==========================================================
// 公開用のサポートページとプライバシーポリシーを作る(販売・課金対応
// 第4段階B-3)。
//
// - プライバシーポリシーの本文は、アプリの画面(index.htmlのpolicy:start〜
//   policy:end)をそのまま使う。原本は1つだけなので、アプリと公開ページで
//   内容がずれない
// - 無料版と完全版の違いも、アプリの比較画面から取り出す
// - 運営者名・連絡先・制定日などは、js/app-info.jsのRELEASE_VALUESを使う。
//   未確定の間は「準備中」と「公開前の確認用」を表示し、検索にも載せない
//
// 使い方:
//   node tools/build-support-site.js          support-site/public/ を作り直す
//   node tools/build-support-site.js --check  最新かどうかだけを調べる(古ければ終了コード1)
// ==========================================================
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const OUT = "support-site/public";
const PREVIEW_MARK = "公開前の確認用";

const readRepoFile = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// js/app-info.jsの検査済みの値と、値から決まる表示
function loadAppInfo(readFile) {
  const context = vm.createContext({ URL });
  vm.runInContext(`${readFile("js/app-info.js")};globalThis.__info = AppInfoModule;`, context);
  const values = context.__info.getValues();
  return { values, texts: context.__info.getPolicyTexts(values) };
}

function policyHtml(indexHtml, texts) {
  const parts = indexHtml.match(/<!-- policy:start [\s\S]*?-->\n([\s\S]*?)\n *<!-- policy:end -->/);
  if (!parts) throw new Error("index.htmlにpolicy:start〜policy:endが無い");
  return parts[1].replace(/<p id="([\w-]+)"><\/p>/g, (_, id) => {
    if (!texts[id]) throw new Error(`プライバシーポリシーの${id}に入れる文章が無い`);
    return `<p>${escapeHtml(texts[id])}</p>`;
  }).replace(/^ {6}/gm, "    ");
}

// アプリの比較画面の一覧を、[項目, 無料版, 完全版]の表にする
function comparisonRows(indexHtml) {
  const lists = [...indexHtml.matchAll(/<ul class="purchase-compare-feature-list">([\s\S]*?)<\/ul>/g)]
    .map(([, list]) => [...list.matchAll(/<li[^>]*>([^<：]+)：([^<]+)<\/li>/g)].map(([, name, text]) => [name, text]));
  const [free, full] = lists;
  if (lists.length !== 2 || !free.length || free.length !== full.length || free.some(([name], i) => name !== full[i][0])) {
    throw new Error("index.htmlの無料版と完全版の一覧を読み取れない");
  }
  return free.map(([name, text], i) => [name, text, full[i][1]]);
}

function layout({ title, description, heading, lead, preview, body, other }) {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
${preview ? '<meta name="robots" content="noindex">\n' : ""}<title>${title}</title>
<meta name="description" content="${description}">
<link rel="icon" href="./favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="./assets/icon-192.png">
<link rel="stylesheet" href="./style.css">
</head>
<body>
<!-- このファイルは tools/build-support-site.js が作ります。直接編集しないでください -->
<header class="hero">
  <div class="wrap">
    <img src="./assets/icon-192.png" alt="" width="84" height="84">
    <p class="hero-app">世界の国旗クイズ</p>
    <h1>${heading}</h1>
    <p class="hero-lead">${lead}</p>
  </div>
</header>
<main class="wrap">
${preview ? `  <p class="note preview">${PREVIEW_MARK}のページです。「準備中」の項目は、正式公開までに掲載します。</p>\n` : ""}${body}
</main>
<footer>
  <div class="wrap">
    <p><a href="${other.href}">${other.label}</a></p>
    <p>世界の国旗クイズ</p>
  </div>
</footer>
</body>
</html>
`;
}

function contactHtml({ contactEmail, contactFormUrl }) {
  if (!contactEmail && !contactFormUrl) return "    <p>お問い合わせ先：準備中</p>";
  const links = [];
  if (contactFormUrl) links.push(`<a class="button" href="${escapeHtml(contactFormUrl)}">お問い合わせフォームを開く</a>`);
  if (contactEmail) links.push(`<a class="button" href="mailto:${escapeHtml(contactEmail)}">メールを作成する</a>`);
  return `    <p class="actions">${links.join("\n      ")}</p>${contactEmail ? `\n    <p>メールアドレス：${escapeHtml(contactEmail)}</p>` : ""}`;
}

function supportBody(rows, values) {
  const faq = [
    ["購入したのに、完全版になりません。", `<p>購入したときと同じApple Accountを使っていることと、インターネットにつながっていることを確かめてから、「<a href="#restore">購入の復元</a>」をお試しください。</p>`],
    ["お子さまの購入に、承認が必要と表示されました。", "<p>ファミリー共有の「承認と購入のリクエスト」を使っている場合は、保護者の方の承認が必要です。承認された後、自動的に完全版が使えるようになります。</p>"],
    ["購入を取り消して、返金を受けたいです。", '<p>返金の受付と判断は、Appleが行います。<a href="https://reportaproblem.apple.com/">Appleの「問題を報告する」ページ</a>から申請してください。返金されると、完全版の機能は使えなくなります。</p>'],
    ["家族にも完全版を共有できますか？", "<p>ファミリー共有には対応していません。同じ端末であれば、プロフィールを最大10人まで作り、完全版を一緒に使えます。</p>"],
    ["月額料金や広告はありますか？", "<p>どちらもありません。無料版にも、期限や回数の制限はありません。</p>"],
    ["記録を消して、最初からやり直したいです。", "<p>ホーム画面の「データをリセット」で、使用中のプロフィールの記録を削除できます。プレイヤー名や国旗、ほかのプロフィールの記録、完全版の購入は残ります。削除した記録は元に戻せません。</p>"],
  ];
  return `  <nav class="card toc" aria-label="目次">
    <a href="#about">アプリについて</a>
    <a href="#compare">無料版と完全版</a>
    <a href="#restore">購入の復元</a>
    <a href="#transfer">機種変更</a>
    <a href="#offline">オフライン</a>
    <a href="#faq">よくある質問</a>
    <a href="#contact">お問い合わせ</a>
  </nav>

  <section id="about" class="card">
    <h2>アプリについて</h2>
    <p>国旗クイズ、首都クイズ、地球儀で国を探す「世界の国どこかな？」で、世界の国を楽しく覚えられるアプリです。世界地図や世界図鑑で調べたり、謎解きやトロフィー集めに挑戦したりできます。</p>
    <p>対応機種は、iOS 16・iPadOS 16以降のiPhoneとiPadです。</p>
  </section>

  <section id="compare" class="card">
    <h2>無料版と完全版の違い</h2>
    <p>完全版は<strong>400円の買い切り</strong>です。一度購入すると、追加の料金なしで使い続けられます。</p>
    <table>
      <thead><tr><th scope="col">内容</th><th scope="col">無料版</th><th scope="col">完全版</th></tr></thead>
      <tbody>
${rows.map(([name, free, full]) => `        <tr><th scope="row">${name}</th><td>${free}</td><td>${full}</td></tr>`).join("\n")}
      </tbody>
    </table>
    <p class="small">PRO、世界七不思議、トロフィーには、それぞれ達成条件があります。お支払いの金額は、購入のときにApp Storeの画面でご確認ください。</p>
  </section>

  <section id="restore" class="card">
    <h2>購入の復元</h2>
    <p>アプリを入れ直したときや、別の端末で使うときは、追加の料金なしで完全版に戻せます。</p>
    <ol>
      <li>購入したときと同じApple Accountで、App Storeにサインインします。</li>
      <li>インターネットにつなぎます。</li>
      <li>アプリのホーム画面の下にある「購入情報」を開きます。</li>
      <li>「購入を復元する」を押します。</li>
    </ol>
  </section>

  <section id="transfer" class="card">
    <h2>機種変更のとき</h2>
    <ul>
      <li><strong>完全版の購入</strong>：同じApple Accountを使えば、新しい端末でも「購入の復元」で使えます。</li>
      <li><strong>プロフィールとプレイ記録</strong>：端末の中だけに保存しているため、アプリを入れ直しただけでは引き継がれません。アプリ自体に、記録を別の端末へ移す機能はありません。</li>
    </ul>
    <p class="note">新しい端末で記録を確認できるまで、古い端末のアプリを削除しないでください。</p>
  </section>

  <section id="offline" class="card">
    <h2>オフラインでの利用</h2>
    <p>クイズ、世界地図、世界図鑑、謎解きのデータは、アプリの中に入っています。</p>
    <p>次のときは、インターネットにつないでください。</p>
    <ul>
      <li>アプリを入れて、初めて起動するとき</li>
      <li>完全版を購入するとき、購入を復元するとき</li>
    </ul>
  </section>

  <section id="faq" class="card">
    <h2>よくある質問</h2>
${faq.map(([q, a]) => `    <details>\n      <summary>${q}</summary>\n      ${a}\n    </details>`).join("\n")}
  </section>

  <section id="contact" class="card">
    <h2>お問い合わせ</h2>
    <p>端末の種類、OSのバージョン、起きたことと直前の操作を書いてお送りください。クレジットカード番号などの支払い情報は送らないでください。</p>
${contactHtml(values)}
    <p>運営者：${escapeHtml(values.operatorName || "準備中")}</p>
    <p>お送りいただいた情報の取り扱いは、<a href="./privacy.html">プライバシーポリシー</a>をご覧ください。</p>
  </section>`;
}

// 作るファイルの一覧(リポジトリ内のパス→内容)と、未確定の項目があるかどうか
function buildSite(readFile = readRepoFile) {
  const indexHtml = readFile("index.html");
  const { values, texts } = loadAppInfo(readFile);
  const preview = !!texts["privacy-draft-note"];
  return {
    preview,
    files: {
      [`${OUT}/index.html`]: layout({
        title: "サポート｜世界の国旗クイズ", description: "世界の国旗クイズのサポートページです。無料版と完全版の違い、購入の復元、機種変更、よくある質問を案内します。",
        heading: "サポート", lead: "使い方と、購入についてのご案内", preview,
        body: supportBody(comparisonRows(indexHtml), values), other: { href: "./privacy.html", label: "プライバシーポリシー" },
      }),
      [`${OUT}/privacy.html`]: layout({
        title: "プライバシーポリシー｜世界の国旗クイズ", description: "世界の国旗クイズのプライバシーポリシーです。",
        heading: "プライバシーポリシー", lead: "情報の取り扱いについて", preview,
        body: `  <article class="card policy">\n${policyHtml(indexHtml, texts)}\n${contactHtml(values)}\n  </article>`,
        other: { href: "./index.html", label: "サポートページへ戻る" },
      }),
    },
  };
}

// 保存されているページが、今の原本と値から作ったものと違えば、そのパスを返す
function findOutdated(readFile = readRepoFile) {
  return Object.entries(buildSite(readFile).files).filter(([file, content]) => {
    try { return readFile(file) !== content; } catch (e) { return true; }
  }).map(([file]) => file);
}

if (require.main === module) {
  const { files, preview } = buildSite();
  if (process.argv.includes("--check")) {
    const outdated = findOutdated();
    console.log(outdated.length ? `作り直しが必要です: ${outdated.join("、")}` : "公開ページは最新です。");
    process.exit(outdated.length ? 1 : 0);
  }
  for (const [file, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(ROOT, file), content);
    console.log(`作成: ${file}`);
  }
  if (preview) console.log("未確定の項目があるため、公開前の確認用として作りました。");
}

module.exports = { PREVIEW_MARK, buildSite, findOutdated, loadAppInfo, readRepoFile };
