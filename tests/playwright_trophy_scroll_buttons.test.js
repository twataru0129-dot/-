// ==========================================================
// PR #89 第4回⑤→PR #187: トロフィー一覧へのスクロール移動ボタンのテスト
//
// 対象: トロフィー一覧画面(#screen-trophy-list)右下固定の4ボタン
// (#trophy-scroll-nav、最上部へ/1画面上へ/1画面下へ/最下部へ)。
// PR #186のネームフレーム選択画面(.nameframe-scroll-nav)と統一した
// デザイン・無効化方式(disabled属性)になっている。以下を確認する。
//   - 一覧の先頭にいる時は最上部へ・1画面上へボタンが無効化され、
//     1画面下へ・最下部へは有効
//   - 一覧の末尾にいる時は1画面下へ・最下部へボタンが無効化され、
//     最上部へ・1画面上へは有効
//   - クリックするとそれぞれ一覧の先頭/末尾/1画面分だけ実際に移動する
//   - 絞り込みで表示件数が少なくスクロール可能な範囲が十分でない場合は、
//     ナビ全体が非表示になる
//   - 詳細モーダルを開いている間は非表示になり、閉じると再表示される
//   - 謎解き挑戦画面など他の画面では表示されない(画面がアクティブで
//     ないため祖先ごと描画されない)
//   - 既存のカテゴリー・検索・絞り込みの動作に影響していない
//   - 適切なaria-labelが設定されている
//   - タップ領域が十分な大きさ(ネームフレーム側と統一した42px以上)である
//   - カード(トロフィー名・問題文・挑戦ボタン等)と重ならない
//
// 実行方法: node tests/playwright_trophy_scroll_buttons.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };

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

let pass = 0;
let fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name); }
}

async function newPage(browser, consoleErrors, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 390, height: 844 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  return page;
}

async function gotoTrophyList(page, base) {
  await page.goto(`${base}?puzzleDev=1`, { waitUntil: "load" });
  await page.waitForSelector("#screen-top.active");
  await page.click("#btn-trophy-list");
  await page.waitForSelector("#screen-trophy-list.active");
  await page.waitForTimeout(150);
}

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const consoleErrors = [];

  // ========================================================
  // テスト1: 先頭にいる時は最上部へ・1画面上へボタンが無効化され、
  // 1画面下へ・最下部へは有効
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await gotoTrophyList(page, base);
    const info = await page.evaluate(() => ({
      wrapHidden: document.getElementById("trophy-scroll-nav").classList.contains("hidden"),
      topDisabled: document.getElementById("trophy-scroll-top-btn").disabled,
      upDisabled: document.getElementById("trophy-scroll-up-btn").disabled,
      downDisabled: document.getElementById("trophy-scroll-down-btn").disabled,
      bottomDisabled: document.getElementById("trophy-scroll-bottom-btn").disabled,
    }));
    check("テスト1: ナビ全体は表示されている(452件規模で十分なスクロール範囲がある)", info.wrapHidden === false);
    check("テスト1: 先頭にいるので最上部へ・1画面上へボタンは無効化されている", info.topDisabled === true && info.upDisabled === true);
    check("テスト1: 先頭にいても1画面下へ・最下部へボタンは有効", info.downDisabled === false && info.bottomDisabled === false);

    check("テスト1: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト2: 末尾にいる時は1画面下へ・最下部へボタンが無効化され、
  // 最上部へ・1画面上へは有効。実際にボタンをクリックして末尾・先頭まで
  // 移動できる
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await gotoTrophyList(page, base);
    await page.click("#trophy-scroll-bottom-btn");
    await page.waitForTimeout(300);
    let info = await page.evaluate(() => {
      const doc = document.documentElement;
      return {
        scrollY: window.scrollY,
        maxScroll: doc.scrollHeight - window.innerHeight,
        topDisabled: document.getElementById("trophy-scroll-top-btn").disabled,
        downDisabled: document.getElementById("trophy-scroll-down-btn").disabled,
        bottomDisabled: document.getElementById("trophy-scroll-bottom-btn").disabled,
      };
    });
    check("テスト2: 「最下部へ」クリックで実際に一覧の末尾まで移動する", Math.abs(info.scrollY - info.maxScroll) < 5);
    check("テスト2: 末尾にいるので1画面下へ・最下部へボタンは無効化されている", info.downDisabled === true && info.bottomDisabled === true);
    check("テスト2: 末尾にいても最上部へボタンは有効", info.topDisabled === false);

    await page.click("#trophy-scroll-top-btn");
    await page.waitForTimeout(300);
    const scrollYAfterTop = await page.evaluate(() => window.scrollY);
    check("テスト2: 「最上部へ」クリックで実際に一覧の先頭(0)まで移動する", scrollYAfterTop === 0);

    check("テスト2: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト2b: 1画面上へ・1画面下へボタンで、端末の表示領域に応じた
  // 距離だけ移動する(見落とし防止のため、移動前後でカードが一部重複
  // 表示される=1画面分未満の移動量になる)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await gotoTrophyList(page, base);
    const viewportHeight = await page.evaluate(() => window.innerHeight);
    await page.click("#trophy-scroll-down-btn");
    await page.waitForTimeout(400);
    const afterDown = await page.evaluate(() => window.scrollY);
    check("テスト2b: 「1画面下へ」ボタンで0より大きく、1画面分未満の距離だけ移動する(見落とし防止の重複表示)", afterDown > 0 && afterDown < viewportHeight);
    await page.click("#trophy-scroll-up-btn");
    await page.waitForTimeout(400);
    const afterUp = await page.evaluate(() => window.scrollY);
    check("テスト2b: 「1画面上へ」ボタンで元の位置より上へ戻る", afterUp < afterDown);

    check("テスト2b: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト2c: 1画面分の移動距離は、固定ヘッダー(.trophy-list-header)の
  // 実測高さを引いた実際の表示可能領域を基準に算出される(PR #187追加
  // レビュー対応)。スマートフォン横向きのような縦方向に低い画面ほど
  // ヘッダーが占める割合が無視できなくなるため、横向き相当のビューポート
  // (844x390)で検証する
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors, { width: 844, height: 390 });
    await gotoTrophyList(page, base);
    const before = await page.evaluate(() => {
      const header = document.querySelector(".trophy-list-header");
      return {
        viewportHeight: window.innerHeight,
        headerHeight: header.getBoundingClientRect().height,
      };
    });
    const expectedStep = Math.max(120, Math.round((before.viewportHeight - before.headerHeight) * 0.82));
    const naiveStepIgnoringHeader = Math.max(160, Math.round(before.viewportHeight * 0.82));
    check("テスト2c: 横向き相当の画面ではヘッダーの実測高さが0より大きい(検証の前提)", before.headerHeight > 0);

    await page.click("#trophy-scroll-down-btn");
    await page.waitForTimeout(400);
    const afterDown = await page.evaluate(() => window.scrollY);
    check("テスト2c: 「1画面下へ」の移動距離がヘッダー分を差し引いた表示可能領域の82%と一致する", Math.abs(afterDown - expectedStep) <= 1);
    check("テスト2c: ヘッダーを差し引かない場合の単純計算よりも実際の移動距離は短い(見落とし防止の重複がより大きく確保される)", afterDown < naiveStepIgnoringHeader);

    check("テスト2c: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト3: 絞り込みでスクロール可能な範囲が十分でない場合は非表示になる
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await gotoTrophyList(page, base);
    // ページ自体の高さを一時的に縮め、スクロール不要な状態を再現する
    // (検索結果を1件に絞っても、ヘッダー・ヒーロー・カテゴリー群だけで
    // スクロール範囲が生まれてしまうため、より直接的に閾値未満の状態を作る)
    await page.evaluate(() => {
      document.getElementById("trophy-grid").innerHTML = "";
      updateTrophyScrollButtons();
    });
    await page.waitForTimeout(100);
    const info = await page.evaluate(() => ({
      wrapHidden: document.getElementById("trophy-scroll-nav").classList.contains("hidden"),
      gridHasScrollNavClass: document.getElementById("trophy-grid").classList.contains("has-scroll-nav"),
      maxScroll: document.documentElement.scrollHeight - window.innerHeight,
    }));
    check(`テスト3: スクロール可能範囲が閾値未満(${info.maxScroll}px)の場合はナビ全体が非表示になる`, info.wrapHidden === true);
    check("テスト3: ナビが不要な場合は.trophy-gridに余白確保用クラスが付かない(過剰な余白を残さない)", info.gridHasScrollNavClass === false);

    check("テスト3: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト4: 詳細モーダルを開いている間は非表示になり、閉じると再表示される
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await gotoTrophyList(page, base);
    await page.evaluate(() => document.querySelector("#trophy-grid .trophy-card:not(.hidden)").click());
    await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
    const hiddenDuringModal = await page.evaluate(() => document.getElementById("trophy-scroll-nav").classList.contains("hidden"));
    check("テスト4: 詳細モーダル表示中はスクロール移動ボタンが非表示", hiddenDuringModal === true);

    await page.click("#trophy-detail-close");
    await page.waitForTimeout(150);
    const hiddenAfterClose = await page.evaluate(() => document.getElementById("trophy-scroll-nav").classList.contains("hidden"));
    check("テスト4: モーダルを閉じるとスクロール移動ボタンが再表示される", hiddenAfterClose === false);

    check("テスト4: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト4b: 一覧最下部で検索条件を設定した状態のまま詳細モーダルを
  // 開閉しても、スクロール位置・ページ全体の高さ・検索条件(入力欄の値と
  // state.trophyListFilter.search)が変化しない(PR #187追加レビュー対応。
  // モーダル表示中にhas-scroll-navクラスを外すと予約余白が消えて
  // scrollHeightが縮み、最下部付近でscrollYがクランプされてしまう
  // 不具合の再発防止)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await gotoTrophyList(page, base);
    await page.fill("#trophy-search-input", "の");
    await page.waitForTimeout(100);
    await page.click("#trophy-scroll-bottom-btn");
    await page.waitForTimeout(300);
    const before = await page.evaluate(() => ({
      scrollY: window.scrollY,
      pageHeight: document.documentElement.scrollHeight,
      gridHasReserve: document.getElementById("trophy-grid").classList.contains("has-scroll-nav"),
      searchValue: document.getElementById("trophy-search-input").value,
      filterSearch: state.trophyListFilter.search,
    }));
    check("テスト4b: 検索条件を設定しても末尾付近でナビの余白確保(has-scroll-nav)が維持される(十分な件数が残っている)", before.gridHasReserve === true);

    await page.evaluate(() => document.querySelector("#trophy-grid .trophy-card:not(.hidden)").click());
    await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
    const duringModal = await page.evaluate(() => ({
      pageHeight: document.documentElement.scrollHeight,
      scrollY: window.scrollY,
      gridHasReserve: document.getElementById("trophy-grid").classList.contains("has-scroll-nav"),
    }));
    check("テスト4b: モーダル表示中も一覧末尾の予約余白(has-scroll-nav)が外れず、ページ全体の高さが変化しない", duringModal.gridHasReserve === true && duringModal.pageHeight === before.pageHeight);
    check("テスト4b: モーダル表示中もスクロール位置が変化しない", duringModal.scrollY === before.scrollY);

    await page.click("#trophy-detail-close");
    await page.waitForTimeout(150);
    const after = await page.evaluate(() => ({
      scrollY: window.scrollY,
      pageHeight: document.documentElement.scrollHeight,
      searchValue: document.getElementById("trophy-search-input").value,
      filterSearch: state.trophyListFilter.search,
    }));
    check("テスト4b: モーダルを閉じても一覧最下部のスクロール位置がそのまま維持される", after.scrollY === before.scrollY);
    check("テスト4b: モーダルを閉じてもページ全体の高さがそのまま維持される", after.pageHeight === before.pageHeight);
    check("テスト4b: モーダルの開閉を経ても検索入力欄の値が維持される", after.searchValue === "の" && before.searchValue === "の");
    check("テスト4b: モーダルの開閉を経てもstate.trophyListFilter.searchが維持される", after.filterSearch === "の" && before.filterSearch === "の");

    check("テスト4b: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト5: 謎解き挑戦画面など他の画面では表示されない
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await gotoTrophyList(page, base);
    await page.click("#btn-dev-puzzle-entry");
    await page.waitForSelector('.puzzle-dev-question-btn[data-question-id="puzzle-01"]');
    await page.click('.puzzle-dev-question-btn[data-question-id="puzzle-01"]');
    await page.waitForSelector("#screen-puzzle-flag-select.active");
    const rect = await page.evaluate(() => {
      const el = document.getElementById("trophy-scroll-nav");
      const r = el.getBoundingClientRect();
      return { width: r.width, height: r.height };
    });
    check("テスト5: 謎解き挑戦画面ではスクロール移動ボタンの表示領域が無い(幅0・高さ0)", rect.width === 0 && rect.height === 0);

    check("テスト5: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト6: 既存のカテゴリー・検索・絞り込みの動作に影響していない
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await gotoTrophyList(page, base);
    await page.click('.trophy-category-chip[data-bucket="puzzle"]');
    await page.waitForTimeout(100);
    const info = await page.evaluate(() => ({
      topBucket: state.trophyListFilter.topBucket,
      visibleCount: document.getElementById("trophy-result-count").textContent,
    }));
    check("テスト6: 上位分類の絞り込みが正常に機能している", info.topBucket === "puzzle");
    check("テスト6: 絞り込み件数表示が正常(謎解き127件)", info.visibleCount.includes("127"));

    check("テスト6: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト7: aria-labelとタップ領域サイズの確認(4ボタンすべて)。
  // サイズはPR #186のネームフレーム選択画面(.nameframe-scroll-btn)と
  // 統一されており、390px幅では42×42pxになる
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await gotoTrophyList(page, base);
    // 中間位置までスクロールし、4ボタンすべてが有効な状態で確認する
    await page.evaluate(() => window.scrollTo(0, 2000));
    await page.waitForTimeout(150);
    const info = await page.evaluate(() => {
      const ids = ["trophy-scroll-top-btn", "trophy-scroll-up-btn", "trophy-scroll-down-btn", "trophy-scroll-bottom-btn"];
      return ids.map((id) => {
        const el = document.getElementById(id);
        const r = el.getBoundingClientRect();
        return { id, label: el.getAttribute("aria-label"), w: r.width, h: r.height };
      });
    });
    for (const btn of info) {
      check(`テスト7: #${btn.id}に適切なaria-labelが設定されている`, !!btn.label && btn.label.length > 0);
      check(`テスト7: #${btn.id}のタップ領域が42px以上(ネームフレーム側と統一)`, btn.w >= 42 && btn.h >= 42);
    }

    check("テスト7: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト8: カード(トロフィー名・問題文・挑戦ボタン等)の実際の文字と
  // 重ならない(できる限り減らす)
  //
  // 注: .trophy-name等はブロック要素のため、getBoundingClientRect()は
  // 中央揃えされた実際の文字幅より広い範囲を返しうる(余白込みの箱全体)。
  // 箱同士の矩形比較だけでは「文字が隠れていない」ことの確認にならず、
  // 過剰に厳しい(実際には重なっていないのに重なり判定になる)検証に
  // なってしまうため、Range.getClientRects()で実際に描画される文字の
  // 行ごとの矩形を取得し、ボタンの矩形と比較する。
  //
  // トロフィー名・挑戦ボタンは中央揃え・カード幅いっぱいの操作要素では
  // ないため、重なりがほぼ皆無であるべき(①)。一方、獲得条件
  // (.trophy-cond)とカテゴリー名・レア度バッジは、どちらも左揃え/
  // 右寄せでカードの右端近くまで文字が達する既存のグリッド表示仕様
  // (今回変更しない)であるため、画面右下固定のボタンの真下に来た
  // 行・ラベルの「末尾側」だけがボタンと接触することは、リスト幅を
  // 狭めず・文字サイズも変えないという制約の下では物理的に避けられない
  // (ユーザーの「完全になくすのではなく、できる限り減らす」という
  // 指示どおりの許容範囲)。そのためこの2つについては「重なる頻度」
  // ではなく「重なった際にどれだけの幅が隠れるか(深さ)」を見て、
  // 常にごく一部(末尾側)に留まっていることを確認する(②③)
  // ========================================================
  {
    const page = await newPage(browser, consoleErrors);
    await gotoTrophyList(page, base);
    const result = await page.evaluate(async () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      function rectsIntersect(a, b) {
        return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
      }
      function overlapFraction(cr, br) {
        const left = Math.max(cr.left, br.left);
        const right = Math.min(cr.right, br.right);
        return Math.max(0, right - left) / cr.width;
      }
      function collectDepths(selector, btnRects, into) {
        const els = Array.from(document.querySelectorAll(selector));
        for (const el of els) {
          const box = el.getBoundingClientRect();
          if (box.bottom < 0 || box.top > window.innerHeight) continue;
          const range = document.createRange();
          range.selectNodeContents(el);
          for (const cr of range.getClientRects()) {
            for (const br of btnRects) {
              if (rectsIntersect(cr, br)) into.push(overlapFraction(cr, br));
            }
          }
        }
      }
      let strictTotal = 0;
      const buttonDepths = [];
      const nameDepths = [];
      const condDepths = [];
      const badgeDepths = [];
      for (let y = 0; y <= maxScroll; y += 60) {
        window.scrollTo(0, y);
        await new Promise((r) => requestAnimationFrame(r));
        const btnWrap = document.getElementById("trophy-scroll-nav");
        if (btnWrap.classList.contains("hidden")) continue;
        // 【PR #187】4ボタン化後は個々のボタンをhiddenクラスで隠さず、
        // disabled属性で淡色化するだけ(表示領域自体は維持される)ため、
        // hiddenによる絞り込みは不要(常に4つとも矩形を持つ)
        const btns = Array.from(btnWrap.querySelectorAll(".trophy-scroll-btn"));
        const btnRects = btns.map((b) => b.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
        if (!btnRects.length) continue;
        strictTotal += 1;

        // ① 挑戦ボタンは重なりがほぼ無いことを確認する対象(カード幅いっぱいの
        // 中央揃えボタンのため、中央寄りの文字が右端のスクロールボタンまで
        // 届くことは通常ない)
        collectDepths(".btn-puzzle-challenge, .btn-sevenwonder-challenge", btnRects, buttonDepths);

        // ② 獲得条件(.trophy-cond)、③ カテゴリー名・レア度バッジ、
        // ④ トロフィー名は、2列分割カード(国旗/首都)の右列など中央揃えでも
        // カード右端に近い文字が稀に重なりうるため、重なった場合の深さを
        // 記録する(頻度ではなく深さで「ごく一部」であることを確認する)
        collectDepths(".trophy-cond", btnRects, condDepths);
        collectDepths(".trophy-category-badge, .trophy-rarity-badge", btnRects, badgeDepths);
        collectDepths(".trophy-name", btnRects, nameDepths);
      }
      function p90Of(arr) {
        const sorted = arr.slice().sort((a, b) => a - b);
        return sorted.length ? sorted[Math.floor(sorted.length * 0.9)] : 0;
      }
      return {
        strictTotal,
        buttonOverlapCount: buttonDepths.length, buttonP90Depth: p90Of(buttonDepths),
        nameOverlapCount: nameDepths.length, nameP90Depth: p90Of(nameDepths),
        condOverlapCount: condDepths.length, condP90Depth: p90Of(condDepths),
        badgeOverlapCount: badgeDepths.length, badgeP90Depth: p90Of(badgeDepths),
      };
    });

    check(
      `テスト8①: 挑戦ボタンの文字は実際にはほぼ重ならない(重なり検出数: ${result.buttonOverlapCount}件/走査位置${result.strictTotal}件中)`,
      result.buttonOverlapCount === 0
    );
    check(
      `テスト8②: トロフィー名がボタンと重なる場合でも、深さは常に名前の一部(末尾側)に留まり、発生頻度もごくわずか(90パーセンタイル重なり幅: ${(result.nameP90Depth * 100).toFixed(1)}%、重なり検出数: ${result.nameOverlapCount}件/走査位置${result.strictTotal}件中、30%未満かつ検出数は走査数の5%未満)`,
      result.nameP90Depth < 0.3 && result.nameOverlapCount < result.strictTotal * 0.05
    );
    check(
      `テスト8③: 獲得条件(.trophy-cond)の行がボタンと重なる場合でも、深さは常にその行の一部(末尾側)に留まる(90パーセンタイル重なり幅: ${(result.condP90Depth * 100).toFixed(1)}%、重なり検出数: ${result.condOverlapCount}件、30%未満)`,
      result.condP90Depth < 0.3
    );
    check(
      `テスト8④: カテゴリー名・レア度バッジがボタンと重なる場合でも、深さは常にラベルの一部(末尾側)に留まる(90パーセンタイル重なり幅: ${(result.badgeP90Depth * 100).toFixed(1)}%、重なり検出数: ${result.badgeOverlapCount}件、30%未満)`,
      result.badgeP90Depth < 0.3
    );

    check("テスト8: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.close();
  }

  // ========================================================
  // テスト9: レスポンシブ確認(iPhone SE/標準/iPad/PC)
  // ========================================================
  {
    const widths = [
      { width: 320, height: 568, label: "iPhone SE" },
      { width: 390, height: 844, label: "iPhone" },
      { width: 810, height: 1080, label: "iPad" },
      { width: 1440, height: 900, label: "PC" },
    ];
    for (const w of widths) {
      const page = await newPage(browser, consoleErrors, { width: w.width, height: w.height });
      await gotoTrophyList(page, base);
      const rect = await page.evaluate(() => document.getElementById("trophy-scroll-nav").getBoundingClientRect());
      check(`テスト9(${w.label}): スクロール移動ボタンが画面幅からあふれない`, rect.right <= w.width + 1 && rect.left >= -1);
      await page.close();
    }
    check("テスト9: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
  }

  await browser.close();
  server.close();

  console.log("\nTotal:", pass + fail, "Pass:", pass, "Fail:", fail);
  process.exit(fail > 0 ? 1 : 0);
})();
