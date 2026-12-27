// ==========================================================
// ランキング画面の長い名前がネームフレームの安全領域からはみ出す
// 既存不具合の修正用テスト(2026-12 ranking-nameframe-overflow-fix)。
//
// 背景: ランキング画面の名前欄(.findcountry-rank-main)は、修正前は
// 得点・正解数等と同じ列幅(320px幅で約140px、390px幅で約161px)しか
// 持たず、8〜12文字の長い名前はフォントサイズの下限(10px)でもなお
// 安全領域からはみ出していた(全100種類の機械的検証: 320px幅で
// 12文字名が100/100種類、8文字名が64/100種類ではみ出し)。
//
// 修正方針: 480px以下の狭い画面幅に限定し、CSSの `display:contents`
// (.findcountry-rank-main) + grid-area(.findcountry-rank-row.has-
// nameframe-row) により、ネームフレーム表示部分だけを順位・国旗・
// 得点等とは別の、行全体の幅を使える専用行として配置し直す
// (js/findcountry.js の rankingNameFrameWidthBudget/
// applyRankingNameFrameSizing、css/findcountry.css の
// @media (max-width: 480px) ブロック)。
// ランキング全体が必要以上に縦長にならないよう、箱の高さには
// RANKING_FULLWIDTH_HEIGHT_CAP_PX(80px)の上限を設けている。
//
// 既知の残存課題(今回の修正対象外、実装報告書に記載):
//  - 極端に左右余白の大きいフレーム(例: No.219/227/230等)は、
//    全幅行にしても12文字名が収まりきらない場合がある(既に第5弾
//    時点で調査済み・改善不可と報告済みの既存課題の延長)。
//  - 縦方向の余白が極端に大きいフレーム(例: No.130/142等)では、
//    共通の箱算出式が仮定する行送り係数(fontPx*1.15, nameframes.js
//    のlineHeightFactor既定値)が実際のレンダリング結果よりわずかに
//    小さく、1〜2px未満の微小な縦方向のはみ出しが生じることがある。
//    この特性は本修正が導入したものではなく、820px/1280px幅(本修正の
//    grid分岐が働かない、修正前と同じコードパス)でも同一の現象が
//    再現することを本ファイルのテスト7で確認しており、画面幅に
//    依存しない、既存の共通算出式自体が持つ特性である。
//
// 実行方法: node tests/playwright_ranking_nameframe_overflow_fix.test.js
// ==========================================================
const { chromium } = require("playwright");
const {
  check, getSummary, waitForHomeReady, newPageWithProfiles, baseProfile,
  awardTrophyForTest, startServer,
} = require("./helpers/nameframes_test_helpers");

const NAME_K12 = "あいうえおかきくけこさし";
// 既に調査済みで、全幅行化してもなお12文字名が収まりきらないことが
// 分かっている極端な左右余白を持つフレーム(実装報告書に記載)
const KNOWN_EXTREME_MARGIN_FRAMES = new Set([
  "frame_142", "frame_219", "frame_220", "frame_221", "frame_222", "frame_225",
  "frame_227", "frame_228", "frame_230", "frame_386", "frame_389", "frame_390",
  "frame_391", "frame_393", "frame_412", "frame_414", "frame_415", "frame_422",
]);

async function openRankingWithFrame(browser, base, frameId, name, width, opts) {
  const o = opts || {};
  const profiles = [baseProfile({ name, nameFrameId: frameId })];
  if (o.secondProfile) profiles.push(baseProfile({ id: "p2", name: "別プロフィール十二文字名前" }));
  const page = await newPageWithProfiles(browser, profiles, "p1");
  await page.setViewportSize({ width, height: 900 });
  await page.goto(base, { waitUntil: "load" });
  await waitForHomeReady(page);
  const defTrophyId = await page.evaluate((fid) => {
    const def = NameFrameModule.getAllDefinitions().find((d) => d.frameId === fid);
    return def ? def.trophyId : null;
  }, frameId);
  await awardTrophyForTest(page, defTrophyId);
  await page.evaluate(({ fid, secondProfile }) => {
    const prof1 = ProfileModule.getActiveProfile();
    Storage.submitFindCountryRecord({
      difficultyId: "pro", questionCount: 216, score: 216000, correctCount: 216, answeredCount: 216,
      avgElapsedSeconds: 3, maxStreak: 216, perfectClear: true, endReason: "clear", isProComplete: true,
      playedAt: new Date().toISOString(), profileId: prof1.id, playerName: prof1.name, nameFrameId: fid,
    });
    if (secondProfile) {
      const p2 = ProfileModule.listProfiles().find((p) => p.id !== prof1.id);
      if (p2) {
        Storage.submitFindCountryRecord({
          difficultyId: "pro", questionCount: 216, score: 215000, correctCount: 216, answeredCount: 216,
          avgElapsedSeconds: 3, maxStreak: 216, perfectClear: true, endReason: "clear", isProComplete: true,
          playedAt: new Date().toISOString(), profileId: p2.id, playerName: p2.name, nameFrameId: fid,
        });
      }
    }
  }, { fid: frameId, secondProfile: o.secondProfile });
  await page.click("#btn-mode-findcountry");
  await page.waitForSelector("#screen-findcountry-difficulty.active");
  await page.click("#btn-findcountry-ranking-open");
  await page.waitForSelector("#screen-findcountry-ranking.active");
  await page.evaluate(() => {
    for (const t of document.querySelectorAll("#findcountry-ranking-difficulty-tabs button")) {
      if (t.textContent.includes("PRO")) t.click();
    }
  });
  await page.waitForTimeout(250);
  return page;
}

async function readRowGeometry(page, { skipOverflow } = {}) {
  return page.evaluate((skipOverflow) => {
    const rows = Array.from(document.querySelectorAll(".findcountry-rank-row")).filter((r) => r.querySelector(".findcountry-rank-nameframe-wrap"));
    return rows.map((row) => {
      const wrapEl = row.querySelector(".findcountry-rank-nameframe-wrap");
      const nameEl = wrapEl.querySelector(".findcountry-rank-name");
      const mainEl = row.querySelector(".findcountry-rank-main");
      const shareBtn = row.querySelector(".findcountry-rank-share-btn");
      const numEl = row.querySelector(".findcountry-rank-num");
      const flagWrap = row.querySelector(".findcountry-rank-flag-wrap");
      const rowStyle = getComputedStyle(row);
      const wrapRect = wrapEl.getBoundingClientRect();
      let maxOver = null;
      if (!skipOverflow) {
        const cs = getComputedStyle(wrapEl);
        const area = {
          left: parseFloat(cs.getPropertyValue("--frame-text-left")), right: parseFloat(cs.getPropertyValue("--frame-text-right")),
          top: parseFloat(cs.getPropertyValue("--frame-text-top")), bottom: parseFloat(cs.getPropertyValue("--frame-text-bottom")),
        };
        const safeArea = {
          left: wrapRect.left + wrapRect.width * (area.left / 100), right: wrapRect.right - wrapRect.width * (area.right / 100),
          top: wrapRect.top + wrapRect.height * (area.top / 100), bottom: wrapRect.bottom - wrapRect.height * (area.bottom / 100),
        };
        const range = document.createRange();
        range.selectNodeContents(nameEl);
        const textRect = range.getBoundingClientRect();
        maxOver = Math.max(0, safeArea.left - textRect.left, textRect.right - safeArea.right, safeArea.top - textRect.top, textRect.bottom - safeArea.bottom);
      }
      return {
        rowDisplay: rowStyle.display, mainDisplay: getComputedStyle(mainEl).display,
        hasNameframeRowClass: row.classList.contains("has-nameframe-row"),
        wrapWidth: wrapRect.width, wrapHeight: wrapRect.height,
        shareBtnVisible: shareBtn ? shareBtn.offsetParent !== null : null,
        numVisible: numEl ? numEl.offsetParent !== null : null,
        flagVisible: flagWrap ? flagWrap.offsetParent !== null : null,
        maxOver,
      };
    });
  }, !!skipOverflow);
}

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // テスト1-4: 320px幅で、全幅行化によって8〜12文字名のはみ出しが
  // 大幅に解消されることを確認(修正前は320px幅のmainEl.clientWidthが
  // 約140pxしかなく、どのフレームでも12文字名がフォント下限(10px)でも
  // 大きく(数十px単位で)はみ出していた)
  for (const frameId of ["frame_005", "frame_130", "frame_233", "frame_158"]) {
    const page = await openRankingWithFrame(browser, base, frameId, NAME_K12, 320);
    const [row] = await readRowGeometry(page);
    check(`${frameId} 320px: has-nameframe-row全幅grid行が有効`, row.rowDisplay === "grid" && row.hasNameframeRowClass);
    check(`${frameId} 320px: .findcountry-rank-mainがdisplay:contentsで透過`, row.mainDisplay === "contents");
    check(`${frameId} 320px: 箱の高さが高さ上限(80px)を大きく超えない`, row.wrapHeight <= 82);
    // 既知の極端余白フレーム以外は、全幅行化により数px未満の小さな
    // はみ出し(縦方向の行送り係数の特性、既存課題)に収まることを確認
    check(`${frameId} 320px: はみ出しが実用上十分小さい(<3px)`, row.maxOver < 3);
    await page.close();
  }

  // テスト5: 既知の極端余白フレーム(例: No.219)は、全幅行化してもなお
  // 完全には収まらないが、修正前の「約140px幅に収めようとして発生する
  // 壊滅的なはみ出し」と比べ、はみ出し幅が明らかに縮小していること、
  // かつ箱の高さが高さ上限の範囲内に収まっていることを確認する
  // (無理な成功扱いはしない。実装報告書に既知の残存課題として記載)
  {
    const page = await openRankingWithFrame(browser, base, "frame_219", NAME_K12, 320);
    const [row] = await readRowGeometry(page);
    check("frame_219(既知の極端余白) 320px: 箱の高さは高さ上限内", row.wrapHeight <= 82);
    check("frame_219(既知の極端余白) 320px: はみ出しは記録済みの範囲(0〜25px)", row.maxOver >= 0 && row.maxOver < 25);
    await page.close();
  }

  // テスト6: 480px超では修正前と同じ元のflexレイアウトに戻り、
  // gridやdisplay:contentsが一切適用されないことを確認(保護範囲の限定)
  for (const width of [481, 820, 1280]) {
    const page = await openRankingWithFrame(browser, base, "frame_130", NAME_K12, width);
    const [row] = await readRowGeometry(page, { skipOverflow: true });
    check(`frame_130 ${width}px: 元のflexレイアウトのまま(grid化しない)`, row.rowDisplay !== "grid" && row.mainDisplay !== "contents");
    await page.close();
  }

  // テスト7: 縦方向余白が極端なフレーム(frame_130)の微小なはみ出しは
  // 画面幅に依存しない(820/1280pxでも同一の現象が起きる = 本修正の
  // grid分岐が無関係な、既存の共通算出式自体の特性であることの確認)
  {
    const page320 = await openRankingWithFrame(browser, base, "frame_130", NAME_K12, 320);
    const [row320] = await readRowGeometry(page320);
    await page320.close();
    const page1280 = await openRankingWithFrame(browser, base, "frame_130", NAME_K12, 1280);
    const [row1280] = await readRowGeometry(page1280);
    await page1280.close();
    check("frame_130: 320pxと1280pxで縦方向はみ出しの大きさが同程度(画面幅非依存)", Math.abs(row320.maxOver - row1280.maxOver) < 1.0);
  }

  // テスト8: 順位・国旗・シェアボタンの可視性・操作性が維持されている
  {
    const page = await openRankingWithFrame(browser, base, "frame_233", NAME_K12, 320);
    const [row] = await readRowGeometry(page, { skipOverflow: true });
    check("frame_233 320px: 順位番号が表示されている", row.numVisible === true);
    check("frame_233 320px: 国旗が表示されている", row.flagVisible === true);
    check("frame_233 320px: シェアボタンが表示されている(自分の記録)", row.shareBtnVisible === true);
    await page.close();
  }

  // テスト9: 他プロフィールの記録にはシェアボタンが表示されない
  // (既存仕様の維持。自分の記録とフレーム表示自体は両方とも正常)
  {
    const page = await openRankingWithFrame(browser, base, "frame_233", NAME_K12, 320, { secondProfile: true });
    const rows = await page.evaluate(() => {
      return Array.from(document.querySelectorAll(".findcountry-rank-row")).filter((r) => r.querySelector(".findcountry-rank-nameframe-wrap")).map((row) => ({
        hasShareBtn: !!row.querySelector(".findcountry-rank-share-btn"),
      }));
    });
    check("他プロフィール記録にシェアボタンなし、自分の記録にはあり", rows.length >= 2 && rows[0].hasShareBtn === true && rows.some((r) => r.hasShareBtn === false));
    await page.close();
  }

  // テスト10: 国旗画像(SVG)が正しくデコードされる(先行調査で判明した
  // 検証スクリプト側のMIMEタイプ不備との混同を避けるための確認。
  // tests/helpers/nameframes_test_helpers.js は元々.svgのMIMEタイプを
  // 正しく保持しているため、この経路では常にデコード成功するはずである)
  {
    const page = await openRankingWithFrame(browser, base, "frame_130", NAME_K12, 320);
    const decodeResults = await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll(".findcountry-rank-flag-img:not(.hidden)"));
      const out = [];
      for (const img of imgs) {
        let ok = true;
        try { await img.decode(); } catch (e) { ok = false; }
        out.push({ ok, w: img.naturalWidth, h: img.naturalHeight });
      }
      return out;
    });
    check("国旗SVGが全て正常デコードされる", decodeResults.length > 0 && decodeResults.every((d) => d.ok && d.w > 0 && d.h > 0));
    await page.close();
  }

  // テスト11: 参照型トロフィー(称号経由で解放するNo.106・112)が正しい
  // 解放条件(Storage.awardTitleIfNew)で解放された場合に、他の通常フレームと
  // 同様にはみ出し対策が機能していることを確認(マージ前追加確認事項)
  for (const frameId of ["frame_106", "frame_112"]) {
    const page = await openRankingWithFrame(browser, base, frameId, NAME_K12, 320);
    const [row] = await readRowGeometry(page);
    check(`${frameId}(参照型トロフィー) 320px: 正しく解放されネームフレームが表示される`, row.hasNameframeRowClass);
    check(`${frameId}(参照型トロフィー) 320px: はみ出しが実用上十分小さい(<3px)`, row.maxOver < 3);
    await page.close();
  }

  // テスト12: ランキング画面を開いたまま画面幅を480px境界をまたいで
  // ライブリサイズしても、箱サイズ・フォントサイズが新しい幅に追従して
  // 再計算されることを確認(マージ前追加確認事項。修正前は1280px等の
  // 広い画面で開いた後320pxへリサイズすると、箱サイズが広い画面時点の
  // 値のまま取り残され、約17pxの新規はみ出しが発生していた)
  {
    const page = await openRankingWithFrame(browser, base, "frame_130", NAME_K12, 1280);
    const wideState = await readRowGeometry(page);
    await page.setViewportSize({ width: 320, height: 900 });
    await page.waitForTimeout(400); // デバウンス(150ms)を超えて待機
    const narrowState = await readRowGeometry(page);
    check("frame_130: 1280px表示時はワイド画面用の箱サイズ", wideState[0].wrapWidth > 300);
    check("frame_130: 320pxへライブリサイズ後、箱サイズが狭い画面用に再計算される", narrowState[0].wrapWidth < 260);
    check("frame_130: ライブリサイズ後のはみ出しが実用上十分小さい(<3px、修正前は約17px)", narrowState[0].maxOver < 3);
    await page.close();
  }

  await browser.close();
  server.close();
  const { pass, fail } = getSummary();
  console.log(`\n結果: ${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
})();
