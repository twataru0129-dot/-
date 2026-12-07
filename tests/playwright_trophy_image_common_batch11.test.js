// ==========================================================
// 共通トロフィー第11弾(No.411〜425、通常仕様9種類+特別仕様6種類、
// 計15種類)の差分確認テスト。
//
// 共通トロフィーの既存の判定ロジック自体(連鎖判定・各条件のcheck関数)は
// tests/trophy_common_logic.test.js・trophy_common_full_conquest.test.js・
// playwright_common_trophy_lab.test.js・playwright_common_trophy_double_count.test.js
// で既に広く検証済みのため、このテストでは再検証しない。ここでは今回
// 追加した15種類固有の画像登録・秘匿表示・通常仕様(丸型)と特別仕様
// (横長、円形マスクなし)の表示差だけを確認する。
//
// 通常仕様9種類(No.411・413〜420): 既存の共通トロフィー(第10弾)と同じ
// 丸型・透過画像で、buildTrophyMarkHtml()の既存の共通ゲート(imageKeyは
// earned && typeof number === "number"の場合のみ解決)がそのまま適用される。
//
// 特別仕様6種類(No.412・421〜425): 世界7不思議の特別トロフィー(第9弾)と
// 同じく、名称プレート入りの横長の特別画像(背景も含め非透過・無加工)。
// このうちNo.425「世界の真理」はisLegendTrophyNumber()の対象(#142・#158と
// 同じ最高級デザインの仕組み)のため、buildTrophyCardElement()の別分岐
// (isLegend分岐)を通る。この分岐・screen-trophy-legend(獲得演出)にも
// 今回landscape対応を追加しているため、個別に確認する。
//
// 【ユーザーフィードバックによる追加修正】
// 1. 特別6種類(412/421〜425)は初回実装で背景を透過していなかったため、
//    外側の不要な背景だけを透過する再加工を行った(内部の背景・翼・
//    宝石・文字・光のエフェクトは維持)。このテストでは、再加工後の
//    512px画像の四隅のアルファ値が透明に近いことを直接確認する。
// 2. 特別6種類はカード幅いっぱいまで拡大されるため、128px固定ソースでは
//    解像度不足で粗く見えていた。trophyHeroImageHtml()(srcset付き)に
//    切り替えたことを、一覧カードのimg要素のsrcset属性の有無で確認する。
// 3. No.425専用の完全制覇演出(screen-trophy-legend)の「最終獲得数」表示が
//    ハードコードされた「(100%)」ではなく、実際の集計から計算した値に
//    なっていることを確認する。
//
// 実行方法: node tests/playwright_trophy_image_common_batch11.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { seedDefaultProfile } = require("./_profile_test_helper");

const ROOT = path.join(__dirname, "..");
const MIME = {
  ".html": "text/html", ".js": "application/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".webp": "image/webp", ".geojson": "application/json",
};

const NORMAL_NUMBERS = [411, 413, 414, 415, 416, 417, 418, 419, 420];
const LANDSCAPE_NUMBERS = [412, 421, 422, 423, 424, 425];
const ALL_NUMBERS = [...NORMAL_NUMBERS, ...LANDSCAPE_NUMBERS].sort((a, b) => a - b);
const NAMES = {
  411: "知識の大海原", 412: "十万の軌跡", 413: "七日間の旅人", 414: "継続は力なり",
  415: "百日の冒険", 416: "世界一周の旅", 417: "三位一体", 418: "七転び八起き",
  419: "万国の覇者", 420: "万都の支配者", 421: "世界を統べる者", 422: "全知の探究者",
  423: "世界の果てまで", 424: "殿堂入り", 425: "世界の真理 ～アカシック・レコード～",
};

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

(async () => {
  const server = await startServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const consoleErrors = [];
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await seedDefaultProfile(page);
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });

  try {
    await page.goto(baseUrl);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector("#screen-top.active");

    // ---- 登録整合性 ----
    const registry = await page.evaluate((nums) => {
      const keys = Object.keys(TROPHY_IMAGE_ASSETS);
      return {
        count: keys.length,
        newKeysPresent: nums.every((n) => keys.includes(`trophy_${n}`)),
        dupFree: new Set(keys).size === keys.length,
        batch10StillPresent: [395, 403, 410].every((n) => keys.includes(`trophy_${n}`)),
        sevenWondersStillPresent: [386, 393, 394].every((n) => keys.includes(`trophy_${n}`)),
        // #142「都の神話」は本バッチより前のPRで既に画像登録済み(既存仕様)。
        legend142AlreadyRegistered: keys.includes("trophy_142"),
      };
    }, ALL_NUMBERS);
    check("TROPHY_IMAGE_ASSETSが398件以上(383+15)", registry.count >= 398);
    check("重複なし", registry.dupFree === true);
    check("No.411〜425のキーがすべて新規登録されている", registry.newKeysPresent === true);
    check("共通トロフィー第10弾(No.395・403・410)に影響なし", registry.batch10StillPresent === true);
    check("世界7不思議・特別2種(No.386・393・394)に影響なし", registry.sevenWondersStillPresent === true);
    check("No.142は以前のPRで登録済みの画像のまま(今回変更していない)", registry.legend142AlreadyRegistered === true);
    // No.158が当時未登録だったことを確認する項目はここにあったが、第14弾で
    // 正式に画像登録されたため、恒久的に成立しなくなったこのチェックは
    // 撤去した(撤去判断の経緯はPR参照)。

    const totalBefore = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("総数456件のまま", totalBefore === 456);

    await page.click("#btn-trophy-list");
    await page.waitForSelector("#trophy-grid .trophy-card");
    await page.evaluate(() => { state.trophyListFilter = { topBucket: "all", category: "all", status: "all" }; renderTrophyListScreen(); });

    // ---- 未獲得時: 全15種類とも固有画像は表示しない(通常はフォールバック
    // アイコン、No.425はisLegend分岐の🔒ロックアイコン) ----
    const beforeCheck = await page.evaluate((numToName) => {
      const results = {};
      Object.keys(numToName).forEach((numStr) => {
        const n = Number(numStr);
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        const nameEl = card ? card.querySelector(".trophy-name") : null;
        results[n] = { hasImage: !!img, name: nameEl ? nameEl.textContent.trim() : null };
      });
      return results;
    }, NAMES);
    for (const n of ALL_NUMBERS) {
      const info = beforeCheck[n];
      check(`No.${n} 未獲得時: 固有画像を表示しない`, !!info && info.hasImage === false);
      check(`No.${n} 未獲得時: 正式名称が表示される(共通トロフィーの公開仕様)`, !!info && info.name === NAMES[n]);
    }

    // ---- 全15種類を獲得させる(表示確認目的の直接awardIfNew、既存バッチと
    // 同じ手法。判定ロジック自体はtrophy_common_*.test.jsで別途検証済み) ----
    await page.evaluate((nums) => {
      nums.forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
    }, ALL_NUMBERS);

    const totalAfter = await page.evaluate(() => TrophyModule.getProgressSummary().totalCount);
    check("獲得後も総数456件のまま", totalAfter === 456);

    // ---- 獲得後: 一覧カードで固有画像が表示される。通常9種類は丸型
    // (trophy-mark-landscapeなし)、特別6種類は横長(trophy-mark-landscape
    // あり)になっていることを確認する ----
    const afterCheck = await page.evaluate((numToName) => {
      const results = {};
      Object.keys(numToName).forEach((numStr) => {
        const n = Number(numStr);
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        const mark = card ? card.querySelector(".trophy-mark") : null;
        results[n] = {
          earned: card ? card.dataset.earned === "true" : null,
          src: img ? img.getAttribute("src") : null,
          landscape: !!(mark && mark.classList.contains("trophy-mark-landscape")),
        };
      });
      return results;
    }, NAMES);
    for (const n of NORMAL_NUMBERS) {
      const info = afterCheck[n];
      check(`No.${n}(通常仕様) 獲得後: srcが対応するwebpを指す`, !!info && info.earned === true && !!info.src && info.src.includes(`trophy_${n}.webp`));
      check(`No.${n}(通常仕様) 獲得後: 丸型のまま(trophy-mark-landscapeが付いていない)`, info.landscape === false);
    }
    for (const n of LANDSCAPE_NUMBERS) {
      const info = afterCheck[n];
      check(`No.${n}(特別仕様) 獲得後: srcが対応するwebpを指す`, !!info && info.earned === true && !!info.src && info.src.includes(`trophy_${n}.webp`));
      check(`No.${n}(特別仕様) 獲得後: 円形マスクが解除されている(trophy-mark-landscape)`, info.landscape === true);
    }

    // ---- No.425のカードは既存のisLegend分岐(trophy-card-legendクラス)
    // を通っており、今回の画像追加でこの分岐自体は変更されていないことを
    // 確認する ----
    const card425Class = await page.evaluate(() => {
      const card = document.querySelector('#trophy-grid [data-trophy-id="trophy_425"]');
      return card ? card.className : null;
    });
    check("No.425: 既存のtrophy-card-legendクラスが維持されている", !!card425Class && card425Class.includes("trophy-card-legend"));

    // ---- 詳細モーダル: 通常1種類(411)・特別代表3種類(412,422,425) ----
    for (const n of [411, 412, 422, 425]) {
      const cardHandle = await page.evaluateHandle((num) => {
        const el = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${num}"]`);
        if (el) el.scrollIntoView({ block: "center" });
        return el;
      }, n);
      await cardHandle.asElement().click();
      await page.waitForSelector("#trophy-detail-modal:not(.hidden)");
      const detail = await page.evaluate(() => {
        const img = document.querySelector("#trophy-detail-body .trophy-mark-image");
        const mark = document.querySelector("#trophy-detail-body .trophy-mark");
        return { src: img ? img.getAttribute("src") : null, isLandscape: !!(mark && mark.classList.contains("trophy-mark-landscape")) };
      });
      const expectLandscape = LANDSCAPE_NUMBERS.includes(n);
      check(`詳細モーダル(No.${n}): 512px固有画像を表示`, !!detail.src && detail.src.includes(`assets/trophies/512/trophy_${n}.webp`));
      check(`詳細モーダル(No.${n}): 円形マスクの有無が仕様どおり`, detail.isLandscape === expectLandscape);
      await page.click("#trophy-detail-close");
      await page.waitForTimeout(100);
    }

    // ---- 画像デコード成功確認 ----
    const naturalSizes = await page.evaluate(async (nums) => {
      const results = {};
      for (const num of nums) {
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${num}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        if (!img) { results[num] = null; continue; }
        card.scrollIntoView({ block: "center" });
        if (!img.complete) {
          await Promise.race([
            new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); }),
            new Promise((r) => setTimeout(r, 5000)),
          ]);
        }
        results[num] = img.naturalWidth;
      }
      return results;
    }, ALL_NUMBERS);
    ALL_NUMBERS.forEach((n) => check(`No.${n} 画像デコード成功`, naturalSizes[n] > 0));

    // ---- 追加修正1: 特別6種類の背景透過確認。512px画像の四隅ピクセルの
    // アルファ値が透明に近い(=外側の不要な濃紺の背景が透過されている)
    // ことをCanvas経由で直接確認する ----
    const transparencyCheck = await page.evaluate(async (nums) => {
      const results = {};
      for (const n of nums) {
        const img = new Image();
        img.src = `assets/trophies/512/trophy_${n}.webp`;
        await new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; });
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const corners = [
          [2, 2], [canvas.width - 3, 2], [2, canvas.height - 3], [canvas.width - 3, canvas.height - 3],
        ];
        const alphas = corners.map(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3]);
        results[n] = { alphas, maxAlpha: Math.max(...alphas) };
      }
      return results;
    }, LANDSCAPE_NUMBERS);
    for (const n of LANDSCAPE_NUMBERS) {
      check(`No.${n}(特別仕様) 四隅の背景が透過されている(alpha<=40)`, transparencyCheck[n].maxAlpha <= 40);
    }

    // ---- 追加修正2: 特別6種類は一覧カードでsrcset(256w/512w)付きの
    // 高解像度版を使っていることを確認する(通常9種類は従来どおり128px
    // 固定のままで変更していないことも併せて確認する) ----
    const srcsetCheck = await page.evaluate((numToName) => {
      const results = {};
      Object.keys(numToName).forEach((numStr) => {
        const n = Number(numStr);
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        results[n] = img ? img.getAttribute("srcset") : null;
      });
      return results;
    }, NAMES);
    for (const n of LANDSCAPE_NUMBERS) {
      check(`No.${n}(特別仕様) 一覧でsrcset(256w/512w)付きの高解像度版を使用`, !!srcsetCheck[n] && srcsetCheck[n].includes("256w") && srcsetCheck[n].includes("512w"));
    }
    for (const n of NORMAL_NUMBERS) {
      check(`No.${n}(通常仕様) 一覧は従来どおりsrcsetなし(128px固定、既存の丸型トロフィーと同じ読み込み方式)`, !srcsetCheck[n]);
    }

    // ---- 獲得演出(screen-trophy-award、汎用キュー経由): 通常1件(No.413)+
    // 特別1件(No.421)を同時獲得した想定で、横長表示の有無が仕様どおりに
    // なることを確認する ----
    await page.evaluate(() => {
      renderTrophyAwardScreen({ newTrophyIds: ["trophy_413", "trophy_421"], mode: null, total: null, correct: null });
      showScreen("screen-trophy-award");
    });
    await page.waitForSelector("#screen-trophy-award.active");
    const awardInfo = await page.evaluate(() => {
      const marks = Array.from(document.querySelectorAll("#trophy-award-list .trophy-award-mark"));
      const results = {};
      marks.forEach((m) => {
        const numEl = m.closest(".trophy-award-item").querySelector(".trophy-award-number");
        const num = numEl ? numEl.textContent.replace("No.", "") : null;
        const img = m.querySelector(".trophy-mark-image");
        results[num] = { src: img ? img.getAttribute("src") : null, landscape: m.classList.contains("trophy-award-mark-landscape") };
      });
      return results;
    });
    check("獲得演出: No.413(通常)の画像が表示され、横長クラスは付かない", !!awardInfo[413] && awardInfo[413].src.includes("trophy_413.webp") && awardInfo[413].landscape === false);
    check("獲得演出: No.421(特別)の画像が表示され、横長クラスが付く", !!awardInfo[421] && awardInfo[421].src.includes("trophy_421.webp") && awardInfo[421].landscape === true);

    // ---- No.425専用の獲得演出(screen-trophy-legend)でも画像が正しく
    // 表示されることを確認する ----
    await page.evaluate(() => {
      renderLegendAwardScreen(425);
      showScreen("screen-trophy-legend");
    });
    await page.waitForSelector("#screen-trophy-legend.active");
    const legendInfo = await page.evaluate(() => {
      const wrap = document.getElementById("legend-icon-wrap");
      const img = wrap ? wrap.querySelector(".trophy-mark-image") : null;
      const panel = document.querySelector("#screen-trophy-legend .legend-panel");
      return { hasImg: !!img, src: img ? img.getAttribute("src") : null, hasTruthClass: !!(panel && panel.classList.contains("legend-panel-truth")) };
    });
    check("No.425専用演出(screen-trophy-legend): 固有画像が表示される", legendInfo.hasImg === true && legendInfo.src.includes("trophy_425.webp"));
    check("No.425専用演出: 既存のlegend-panel-truthクラスが維持されている", legendInfo.hasTruthClass === true);

    // ---- 追加修正3: 「最終獲得数」の達成率がハードコードされた
    // 「(100%)」ではなく、実際の集計(getProgressSummary())から計算した
    // 値になっていることを確認する。この時点ではまだ15件しか獲得して
    // いないため、正しく計算されていれば100%にはならないはず ----
    // 本番側(renderLegendAwardScreen)はTrophyModule.truncatedPercent()
    // (四捨五入ではなく切り捨て)で%を計算している。このテストはこれまで
    // toFixed(1)(四捨五入)で期待値を計算していたが、分母が452→456に
    // 変わったことで15/452(切り捨てと四捨五入が偶然一致)から15/456
    // (3.289...%、切り捨て=3.2・四捨五入=3.3で不一致)に変わり、
    // テスト側の計算方法が本番の仕様(切り捨て)と食い違っていたことが
    // 露呈した。本番の仕様に合わせてtruncatedPercent()で期待値を
    // 計算するよう修正する(本番コード自体は変更していない)
    const truthPercentInfo = await page.evaluate(() => {
      const text = document.getElementById("trophy-legend-description").textContent;
      const summary = TrophyModule.getProgressSummary();
      const expectedPercent = TrophyModule.truncatedPercent(summary.earnedCount, summary.totalCount).toFixed(1);
      return { text, earnedCount: summary.earnedCount, totalCount: summary.totalCount, expectedPercent };
    });
    check(
      "No.425専用演出: 達成率がハードコードではなく実際の獲得数から計算されている(この時点では100%にならない)",
      truthPercentInfo.totalCount > truthPercentInfo.earnedCount
        && truthPercentInfo.text.includes(`${truthPercentInfo.earnedCount} / ${truthPercentInfo.totalCount}(${truthPercentInfo.expectedPercent}%)`)
        && !truthPercentInfo.text.includes("(100%)")
    );

    // ---- 既存の丸型トロフィー(No.71・159・256・395)・既存のレジェンド
    // (No.142=画像登録済み)には影響がない(回帰確認)。No.158が当時画像
    // 未登録だったことを確認する項目はここにあったが、第14弾で正式に
    // 画像登録されたため、恒久的に成立しなくなったこのチェックは撤去した
    // (撤去判断の経緯はPR参照)。----
    const regression = await page.evaluate(() => {
      [71, 159, 395, 142].forEach((n) => TrophyModule.awardIfNew(`trophy_${n}`));
      TrophyModule.evaluatePuzzleAnswer({ questionId: "puzzle-01", correct: true });
      state.trophyListFilter = { topBucket: "all", category: "all", status: "all" };
      renderTrophyListScreen();
      const results = {};
      [71, 159, 256, 395, 142].forEach((n) => {
        const card = document.querySelector(`#trophy-grid [data-trophy-id="trophy_${n}"]`);
        const img = card ? card.querySelector(".trophy-mark-image") : null;
        results[n] = img ? img.getAttribute("src") : null;
      });
      return results;
    });
    for (const n of [71, 159, 256, 395, 142]) {
      check(`No.${n}(既存): 対応関係に変更なし`, !!regression[n] && regression[n].includes(`trophy_${n}.webp`));
    }

    console.log(`\nconsoleErrors: ${consoleErrors.length}`);
    consoleErrors.forEach((e) => console.log("  -", e));
    check("JSエラーが発生していない", consoleErrors.length === 0);
  } finally {
    await page.close();
    await browser.close();
    server.close();
  }

  console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
  process.exit(fail > 0 ? 1 : 0);
})();
