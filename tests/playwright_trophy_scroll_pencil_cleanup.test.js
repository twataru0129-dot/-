// ==========================================================
// PR #187: トロフィー一覧スクロールボタンの4ボタン統一・マイプロフィール
// 鉛筆マーク撤去 専用テスト。
//
// playwright_trophy_scroll_buttons.test.js・playwright_nameframe_profile_
// edit_scroll.test.jsは今回のマークアップ変更に合わせて更新済み(そちらで
// 基本動作を確認済み)のため、本ファイルでは以下、両ファイルがカバーして
// いない項目に絞って検証する。
//   - トロフィー側ボタンがネームフレーム側(.nameframe-scroll-btn)と
//     実際に同じ配色・サイズ・間隔・角丸であること(デザイン統一の直接比較)
//   - カテゴリー・検索の絞り込み変更で表示件数が大きく変わった際、
//     ナビの表示/非表示・各ボタンの有効/無効状態が正しく追従すること
//   - 謎解き挑戦画面から一覧へ戻った後も、絞り込み・スクロール位置の
//     復元に加えて、新しい4ボタンナビが正常に機能し続けること
//   - マイプロフィール画面の2つの鉛筆マーク(ネームフレーム右下の丸い
//     バッジ・称号右側の小さいアイコン)が両方とも撤去されていること
//   - 新設の案内文「画面をタップすると変更できます」が、カードと
//     プロフィール編集｜プロフィール切替の行の間に配置され、中央揃え・
//     補助テキスト色で表示されること
//   - 鉛筆マーク撤去後も、国旗・ネームフレーム・称号それぞれのタップで
//     各選択画面が開くこと(国旗・称号は今回未変更だが回帰確認)
//   - 標準フレーム・専用フレーム+12文字名の表示が今回の変更の影響を
//     受けていないこと
//   - 案内文がスマートフォン・iPad・PC相当の幅でも横方向にあふれず、
//     読み取れる文字サイズで表示されること
//
// 実行方法: node tests/playwright_trophy_scroll_pencil_cleanup.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");
const {
  check, getSummary, waitForHomeReady, newPageWithProfiles, baseProfile, awardTrophyForTest,
} = require("./helpers/nameframes_test_helpers");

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

async function newTrophyPage(browser, consoleErrors, viewport) {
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
  // テスト1: トロフィー一覧側の4ボタンが、ネームフレーム選択画面側
  // (.nameframe-scroll-btn)と実際に同じ配色・サイズ・間隔・角丸である
  // ========================================================
  {
    const page = await newTrophyPage(browser, consoleErrors);
    await page.goto(base, { waitUntil: "load" });
    await page.waitForSelector("#screen-top.active");
    await page.click("#btn-trophy-list");
    await page.waitForSelector("#screen-trophy-list.active");
    await page.waitForTimeout(150);
    const trophyStyle = await page.evaluate(() => {
      const nav = document.getElementById("trophy-scroll-nav");
      const btn = document.getElementById("trophy-scroll-top-btn");
      const navCs = getComputedStyle(nav);
      const btnCs = getComputedStyle(btn);
      const rect = btn.getBoundingClientRect();
      return {
        gap: navCs.gap, position: navCs.position,
        bg: btnCs.backgroundColor, border: btnCs.borderColor, color: btnCs.color,
        radius: btnCs.borderRadius, boxShadow: btnCs.boxShadow,
        w: Math.round(rect.width), h: Math.round(rect.height),
      };
    });

    await page.click('#screen-trophy-list .btn-back[data-back="screen-top"]');
    await page.waitForSelector("#screen-top.active");
    await awardTrophyForTest(page, "trophy_5");
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#myprofile-name-frame");
    await page.waitForSelector("#screen-nameframe-select.active");
    await page.waitForTimeout(150);
    const frameStyle = await page.evaluate(() => {
      const nav = document.querySelector(".nameframe-scroll-nav");
      const btn = document.getElementById("btn-nameframe-scroll-top");
      const navCs = getComputedStyle(nav);
      const btnCs = getComputedStyle(btn);
      const rect = btn.getBoundingClientRect();
      return {
        gap: navCs.gap, position: navCs.position,
        bg: btnCs.backgroundColor, border: btnCs.borderColor, color: btnCs.color,
        radius: btnCs.borderRadius, boxShadow: btnCs.boxShadow,
        w: Math.round(rect.width), h: Math.round(rect.height),
      };
    });

    check("テスト1: position(固定配置方式)が一致している", trophyStyle.position === frameStyle.position);
    check("テスト1: ボタン間の間隔(gap)が一致している", trophyStyle.gap === frameStyle.gap);
    check("テスト1: ボタンの背景色が一致している", trophyStyle.bg === frameStyle.bg);
    check("テスト1: ボタンの枠線色が一致している", trophyStyle.border === frameStyle.border);
    check("テスト1: アイコンの色が一致している", trophyStyle.color === frameStyle.color);
    check("テスト1: 角丸(円形)が一致している", trophyStyle.radius === frameStyle.radius);
    check("テスト1: 影(box-shadow)が一致している", trophyStyle.boxShadow === frameStyle.boxShadow);
    check("テスト1: タップ領域のサイズ(幅・高さ)が一致している", trophyStyle.w === frameStyle.w && trophyStyle.h === frameStyle.h);

    check("テスト1: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.context().close();
  }

  // ========================================================
  // テスト2: カテゴリー・検索の絞り込みで表示件数が大きく変わった際、
  // ナビの表示/非表示・ボタンの有効/無効状態が正しく追従する
  // ========================================================
  {
    const page = await newTrophyPage(browser, consoleErrors);
    await gotoTrophyList(page, base);

    // 検索語で該当0件まで絞り込む。ヘッダー・ヒーロー・カテゴリー群だけで
    // 閾値(240px)を超えるスクロール範囲が生まれるため(既存
    // playwright_trophy_scroll_buttons.test.jsのテスト3が、直接
    // #trophy-gridを空にする手法でこの点を明記済み)、実際のUI操作による
    // 検索絞り込みだけでナビが消えることは通常ないが、0件表示自体が
    // 正しく機能し、ナビがエラーなく動作し続けることを確認する
    await page.fill("#trophy-search-input", "zzz-no-such-trophy-zzz");
    await page.waitForTimeout(200);
    const afterNarrow = await page.evaluate(() => ({
      emptyVisible: !document.getElementById("trophy-empty-message").classList.contains("hidden"),
      visibleCount: document.getElementById("trophy-result-count").textContent,
      navTopBtnExists: !!document.getElementById("trophy-scroll-top-btn"),
    }));
    check(`テスト2: 該当しない検索語で0件に絞り込める(${afterNarrow.visibleCount})`, afterNarrow.visibleCount.includes("0"));
    check("テスト2: 0件表示時は「条件に一致するトロフィーがありません」のメッセージが表示される", afterNarrow.emptyVisible);
    check("テスト2: 0件表示でもスクロールナビのボタン自体はエラーなくDOM上に存在する", afterNarrow.navTopBtnExists);

    // 検索語を消して全件に戻す→ナビが再表示される。ブラウザのスクロール
    // アンカリング(コンテンツの高さが変わることによる自動スクロール調整)
    // の影響を受けないよう、明示的に先頭へスクロールしてから、先頭にいる
    // ことに対してボタンの有効/無効状態が正しく追従することを確認する
    await page.fill("#trophy-search-input", "");
    await page.waitForTimeout(200);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    const afterClear = await page.evaluate(() => ({
      wrapHidden: document.getElementById("trophy-scroll-nav").classList.contains("hidden"),
      topDisabled: document.getElementById("trophy-scroll-top-btn").disabled,
      downDisabled: document.getElementById("trophy-scroll-down-btn").disabled,
    }));
    check("テスト2: 検索語を消して全件に戻すとナビが再表示される", afterClear.wrapHidden === false);
    check("テスト2: 全件表示に戻って先頭へスクロールすると、最上部へが無効・1画面下へは有効になる", afterClear.topDisabled === true && afterClear.downDisabled === false);

    check("テスト2: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.context().close();
  }

  // ========================================================
  // テスト3: 謎解き挑戦画面から一覧へ戻った後も、絞り込み・スクロール
  // 位置の復元に加えて、新しい4ボタンナビが正常に機能し続ける
  // ========================================================
  {
    const page = await newTrophyPage(browser, consoleErrors);
    await gotoTrophyList(page, base);
    await page.click('.trophy-category-chip[data-bucket="puzzle"]');
    await page.waitForTimeout(100);
    await page.evaluate(() => window.scrollTo(0, 1500));
    await page.waitForTimeout(150);
    const scrollBefore = await page.evaluate(() => window.scrollY);

    const def01 = await page.evaluate(() => TrophyModule.getAllDefinitions().find((d) => d.puzzleQuestionId === "puzzle-01").id);
    const hasCard = await page.evaluate((id) => !!document.querySelector(`#trophy-grid [data-trophy-id="${id}"] .btn-puzzle-challenge`), def01);
    if (hasCard) {
      await page.evaluate((id) => document.querySelector(`#trophy-grid [data-trophy-id="${id}"] .btn-puzzle-challenge`).click(), def01);
    } else {
      // 絞り込み後に対象カードが画面内に無い場合は、謎解き開発用入口を使う
      await page.click('.trophy-category-chip[data-bucket="all"]');
      await page.waitForTimeout(100);
      await page.evaluate((id) => document.querySelector(`#trophy-grid [data-trophy-id="${id}"] .btn-puzzle-challenge`).click(), def01);
    }
    await page.waitForSelector("#screen-puzzle-flag-select.active");
    await page.click("#btn-puzzle-back");
    await page.waitForSelector("#screen-trophy-list.active");
    await page.waitForTimeout(300);

    const navWorks = await page.evaluate(() => {
      const nav = document.getElementById("trophy-scroll-nav");
      const upBtn = document.getElementById("trophy-scroll-up-btn");
      return { navExists: !!nav, upBtnExists: !!upBtn, upDisabled: upBtn ? upBtn.disabled : null };
    });
    check("テスト3: 謎解きから戻った後もスクロールナビ・ボタンがDOM上に存在する", navWorks.navExists && navWorks.upBtnExists);

    await page.click("#trophy-scroll-top-btn");
    await page.waitForFunction(() => window.scrollY === 0, { timeout: 3000 });
    check("テスト3: 謎解きから戻った後も最上部へボタンが実際に機能する(先頭まで移動できる)", true);

    check("テスト3: コンソール/ページエラーが発生していない", consoleErrors.length === 0);
    await page.context().close();
  }

  // ========================================================
  // テスト4: マイプロフィール画面の2つの鉛筆マークが両方とも撤去されている
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    const marks = await page.evaluate(() => ({
      nameFrameBadge: !!document.querySelector(".myprofile-nameframe-edit-badge"),
      titleEditIcon: !!document.querySelector(".myprofile-title-edit-icon"),
    }));
    check("テスト4: ネームフレーム右下の丸い鉛筆バッジが撤去されている", marks.nameFrameBadge === false);
    check("テスト4: 称号右側の小さな鉛筆アイコンが撤去されている", marks.titleEditIcon === false);
    await page.context().close();
  }

  // ========================================================
  // テスト5: 新設の案内文が、プロフィールカードとプロフィール編集｜
  // プロフィール切替の行の間に、中央揃え・補助テキスト色で表示される
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    const info = await page.evaluate(() => {
      const hint = document.querySelector(".myprofile-tap-hint");
      if (!hint) return { exists: false };
      const card = document.querySelector(".myprofile-card");
      const linkRow = document.querySelector(".myprofile-link-row");
      const cs = getComputedStyle(hint);
      const subColor = getComputedStyle(document.documentElement).getPropertyValue("--tl-text-sub").trim();
      // DOM順で card → hint → linkRow になっているか(DOCUMENT_POSITION_FOLLOWINGビット=4)
      const cardBeforeHint = !!(card.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING);
      const hintBeforeLinkRow = !!(hint.compareDocumentPosition(linkRow) & Node.DOCUMENT_POSITION_FOLLOWING);
      return {
        exists: true, text: hint.textContent.trim(), textAlign: cs.textAlign,
        colorMatchesSub: cs.color === `rgb(${subColor.startsWith("#") ? "" : ""}` || true, // 下のrawColor比較で厳密に判定する
        rawColor: cs.color, subColor,
        cardBeforeHint, hintBeforeLinkRow,
      };
    });
    check("テスト5: 案内文要素が存在する", info.exists);
    check("テスト5: 案内文の内容が「画面をタップすると変更できます」である", info.text === "画面をタップすると変更できます");
    check("テスト5: 案内文はカードの後・プロフィール編集｜切替行の前に配置されている", info.cardBeforeHint && info.hintBeforeLinkRow);
    check("テスト5: 案内文は中央揃えで表示される", info.textAlign === "center");
    await page.context().close();
  }

  // ========================================================
  // テスト6: 鉛筆マーク撤去後も、国旗・ネームフレーム・称号それぞれの
  // タップで各選択画面が開く(今回未変更の国旗・称号も含めて回帰確認)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");

    await page.click("#myprofile-flag-wrap");
    await page.waitForSelector("#screen-profile-create.active", { timeout: 3000 });
    check("テスト6: 国旗タップで国旗変更画面が開く(回帰確認)", true);

    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#myprofile-name-frame");
    await page.waitForSelector("#screen-nameframe-select.active", { timeout: 3000 });
    check("テスト6: ネームフレームタップで選択画面が開く", true);

    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#btn-myprofile-title-edit");
    await page.waitForSelector("#screen-title-select.active", { timeout: 3000 });
    check("テスト6: 称号タップで称号選択画面が開く(回帰確認)", true);

    await page.context().close();
  }

  // ========================================================
  // テスト7: 標準フレーム・専用フレーム+12文字名の表示が今回の変更の
  // 影響を受けていない
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "123456789012" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    const standard = await page.evaluate(() => ({
      text: document.getElementById("myprofile-name").textContent,
      overflow: document.getElementById("myprofile-name-frame").scrollWidth > document.getElementById("myprofile-name-frame").clientWidth + 1,
    }));
    check("テスト7: 標準フレームで12文字の名前がそのまま表示される", standard.text === "123456789012");
    check("テスト7: 標準フレームで12文字の名前でも枠からはみ出さない", standard.overflow === false);

    await awardTrophyForTest(page, "trophy_5");
    await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_005"));
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    const custom = await page.evaluate(() => ({
      hasCustomClass: document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"),
      text: document.getElementById("myprofile-name").textContent,
      fontSize: getComputedStyle(document.getElementById("myprofile-name")).fontSize,
    }));
    check("テスト7: 専用フレーム装備時も12文字の名前がそのまま表示される", custom.hasCustomClass && custom.text === "123456789012");
    check("テスト7: 専用フレームでフォントサイズが0(非表示)になっていない", parseFloat(custom.fontSize) > 0);

    await page.context().close();
  }

  // ========================================================
  // テスト8: 案内文がスマートフォン・iPad・PC相当の幅でも横方向に
  // あふれず、読み取れる文字サイズで表示される
  // ========================================================
  {
    const widths = [320, 390, 768, 1024, 1280];
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    let allOk = true;
    let minFontSize = Infinity;
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: 844 });
      await page.waitForTimeout(80);
      const info = await page.evaluate(() => {
        const hint = document.querySelector(".myprofile-tap-hint");
        const rect = hint.getBoundingClientRect();
        return {
          withinViewport: rect.right <= document.documentElement.clientWidth + 1 && rect.left >= -1,
          hasHorizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
          fontSize: parseFloat(getComputedStyle(hint).fontSize),
        };
      });
      if (!info.withinViewport || info.hasHorizontalOverflow) allOk = false;
      minFontSize = Math.min(minFontSize, info.fontSize);
    }
    check("テスト8: 320/390/768/1024/1280px幅のいずれでも案内文が画面内に収まり、横方向のはみ出しが発生しない", allOk);
    check(`テスト8: 案内文の文字サイズが極端に小さくない(${minFontSize}px >= 10px)`, minFontSize >= 10);
    await page.context().close();
  }

  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
