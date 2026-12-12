// ==========================================================
// 「世界の国どこかな？」ランキング: 他のプレイヤーのネームフレーム表示
// 実行方法: node tests/playwright_ranking_nameframe_other_profiles.test.js
//
// 不具合: ランキングの各行のネームフレームを、記録を持つプロフィールではなく
// 閲覧中(アクティブ)のプロフィールのトロフィー獲得状況で解放判定していた
// (js/findcountry.js resolveFindCountryRankDisplay → NameFrameModule.isUnlocked)。
// そのため、閲覧者が未獲得のフレームは、他のプレイヤーが正当に獲得・装備して
// いても表示されなかった。修正後は記録保持者自身の獲得状況で判定する
// (NameFrameModule.isUnlockedForProfile / TrophyModule.isEarnedAnySideForProfile)。
//
// プロフィールA・B・C・Dは、すべて実際のAPI(トロフィー獲得→
// ProfileModule.changeProfileNameFrame→Storage.submitFindCountryRecord)で
// 用意する。強制解放・本番コードへのテスト用分岐は使わない。
// ==========================================================
const { chromium } = require("playwright");
const {
  check, getSummary, waitForHomeReady, baseProfile, awardTrophyForTest, startServer,
} = require("./helpers/nameframes_test_helpers");

// A: frame_232(第6弾・通常トロフィー)、B: frame_244、C: frame_106(参照型称号
// 「レジェンド」=既存称号データ経由の解放経路)、D: フレーム未設定
const PLAYERS = [
  { id: "p1", label: "A", name: "あおいさん", flagId: "jp", frame: "frame_232", trophy: "trophy_232", score: 5000 },
  { id: "p2", label: "B", name: "ベンジャミン", flagId: "fr", frame: "frame_244", trophy: "trophy_244", score: 4700 },
  { id: "p3", label: "C", name: "ちからもちの太郎", flagId: "br", frame: "frame_106", trophy: "trophy_106", score: 4400 },
  { id: "p4", label: "D", name: "だいち", flagId: "ke", frame: null, trophy: null, score: 4100 },
];
const EXPECTED = { "あおいさん": "frame_232", "ベンジャミン": "frame_244", "ちからもちの太郎": "frame_106", "だいち": null };

async function setActive(page, id) {
  await page.evaluate((id) => {
    const k = "wfq_v1_profiles"; const r = JSON.parse(localStorage.getItem(k));
    r.activeProfileId = id; r.rev = (r.rev || 0) + 1; localStorage.setItem(k, JSON.stringify(r));
  }, id);
  await page.reload({ waitUntil: "load" });
  await waitForHomeReady(page);
}
async function openRanking(page) {
  await page.click("#btn-mode-findcountry");
  await page.waitForSelector("#screen-findcountry-difficulty.active");
  await page.click("#btn-findcountry-ranking-open");
  await page.waitForSelector("#screen-findcountry-ranking.active");
  await page.waitForTimeout(300);
}
async function backHome(page) {
  await page.goto(page.url().split("#")[0], { waitUntil: "load" });
  await waitForHomeReady(page);
}
async function readRows(page) {
  return page.evaluate(() => Array.from(document.querySelectorAll(".findcountry-rank-row")).map((r) => {
    const wrap = r.querySelector(".findcountry-rank-nameframe-wrap");
    const nm = r.querySelector(".findcountry-rank-name");
    const m = (wrap ? wrap.outerHTML : "").match(/name_frame_(\d+)\.webp/);
    const rect = wrap ? wrap.getBoundingClientRect() : null;
    return {
      name: nm ? nm.textContent : null, frame: m ? `frame_${m[1]}` : null,
      ratio: rect ? rect.height / rect.width : null, font: nm ? parseFloat(nm.style.fontSize) || null : null,
      hasShare: !!r.querySelector(".findcountry-rank-share-btn"),
    };
  }).filter((r) => r.name));
}
function rowsMatch(rows, expected) {
  return rows.length === Object.keys(expected).length && rows.every((r) => expected[r.name] === r.frame);
}

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // シェア画像の描画で読み込まれたネームフレーム画像を記録する(観測のみ)
  await page.addInitScript(() => {
    window.__frameLoads = [];
    const desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      configurable: true, get() { return desc.get.call(this); },
      set(v) { if (/name_frame_\d+\.webp/.test(String(v))) window.__frameLoads.push(String(v).match(/name_frame_\d+/)[0]); desc.set.call(this, v); },
    });
  });
  await page.addInitScript((d) => { if (!localStorage.getItem("wfq_v1_profiles")) localStorage.setItem("wfq_v1_profiles", JSON.stringify(d)); },
    { version: 1, nextSeq: 5, activeProfileId: "p1", rev: 0, profiles: PLAYERS.map((p) => baseProfile({ id: p.id, name: p.name, flagId: p.flagId })) });
  await page.goto(base, { waitUntil: "load" });
  await waitForHomeReady(page);

  // ---- 準備: 各プロフィールが自分でトロフィーを獲得→装備→記録を登録 ----
  let setupOk = true;
  for (const p of PLAYERS) {
    await setActive(page, p.id);
    if (p.frame) {
      await awardTrophyForTest(page, p.trophy);
      const r = await page.evaluate(({ id, f }) => ProfileModule.changeProfileNameFrame(id, f), { id: p.id, f: p.frame });
      if (!r.ok) setupOk = false;
    }
    await page.evaluate((p) => Storage.submitFindCountryRecord({ difficultyId: "beginner", questionCount: 5, score: p.score, correctCount: 5,
      answeredCount: 5, avgElapsedSeconds: 1.5, maxStreak: 5, playedAt: new Date().toISOString(), profileId: p.id }), p);
  }
  check("準備: A・B・Cがそれぞれ自分のトロフィーを獲得してフレームを装備し、A〜Dの記録が登録できた", setupOk);

  // ---- 1・2. どのプロフィールから閲覧しても各プレイヤーの正しいフレーム ----
  for (const viewer of PLAYERS) {
    await setActive(page, viewer.id);
    const viewerOwns = await page.evaluate(() => ["frame_232", "frame_244", "frame_106"].filter((f) => NameFrameModule.isUnlocked(f)));
    await openRanking(page);
    const rows = await readRows(page);
    check(`テスト1: 閲覧者${viewer.label}のランキングで、A=frame_232・B=frame_244・C=frame_106・D=フレームなしが表示される`, rowsMatch(rows, EXPECTED));
    if (!rowsMatch(rows, EXPECTED)) console.log("  rows:", JSON.stringify(rows));
    const othersShown = rows.filter((r) => r.frame && !viewerOwns.includes(r.frame)).length;
    check(`テスト2: 閲覧者${viewer.label}が未獲得のフレーム(${3 - viewerOwns.length}種)も、記録保持者が正当に装備していれば表示される`, othersShown === 3 - viewerOwns.length);
    // シェアボタンは自分の記録の行にだけ表示される(既存仕様の維持)
    check(`テスト6: 閲覧者${viewer.label}のランキングで、シェアボタンは自分の記録の行にだけ表示される`,
      rows.filter((r) => r.hasShare).length === 1 && rows.find((r) => r.hasShare).name === viewer.name);
    await backHome(page);
  }

  // ---- 4. フレーム未設定の行 ----
  await setActive(page, "p1");
  await openRanking(page);
  const dRow = await page.evaluate(() => {
    const row = Array.from(document.querySelectorAll(".findcountry-rank-row")).find((r) => (r.querySelector(".findcountry-rank-name") || {}).textContent === "だいち");
    if (!row) return null;
    const wrap = row.querySelector(".findcountry-rank-nameframe-wrap");
    const flag = row.querySelector(".findcountry-rank-flag-img");
    return { framed: wrap.classList.contains("has-nameframe"), bg: wrap.style.backgroundImage,
      flagShown: !!flag && !flag.classList.contains("hidden") && /flags?\//.test(flag.getAttribute("src") || "") };
  });
  check("テスト4: フレーム未設定のDの行は、名前・国旗が通常どおり表示され、フレーム(has-nameframe・背景画像)は付かない",
    !!dRow && !dRow.framed && dRow.bg === "" && dRow.flagShown);
  if (!dRow || dRow.framed || dRow.bg || !dRow.flagShown) console.log("  dRow:", JSON.stringify(dRow));
  await backHome(page);

  // ---- 3. フレーム変更後、過去の記録にも最新の設定が反映される ----
  await setActive(page, "p2");
  await awardTrophyForTest(page, "trophy_246");
  const changed = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p2", "frame_246"));
  await setActive(page, "p3");
  await openRanking(page);
  let rows = await readRows(page);
  check("テスト3: Bがframe_244→frame_246に変更すると、Cから見たBの過去の記録にもframe_246が反映される",
    changed.ok && rowsMatch(rows, Object.assign({}, EXPECTED, { "ベンジャミン": "frame_246" })));
  await backHome(page);
  // Bがフレームを外した場合
  await setActive(page, "p2");
  const cleared = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p2", null));
  await setActive(page, "p1");
  await openRanking(page);
  rows = await readRows(page);
  check("テスト3: Bがフレームを外すと、Aから見たBの記録もフレームなしになる",
    cleared.ok && rowsMatch(rows, Object.assign({}, EXPECTED, { "ベンジャミン": null })));
  await backHome(page);
  await setActive(page, "p2");
  await page.evaluate(() => ProfileModule.changeProfileNameFrame("p2", "frame_244"));

  // ---- 5. プロフィール切替・再読み込み後 ----
  await setActive(page, "p4");
  await page.reload({ waitUntil: "load" });
  await waitForHomeReady(page);
  await openRanking(page);
  rows = await readRows(page);
  check("テスト5: プロフィール切替(D)とページ再読み込みの後も、全員のフレームが正しく表示される", rowsMatch(rows, EXPECTED));
  await page.reload({ waitUntil: "load" });
  await waitForHomeReady(page);
  await openRanking(page);
  rows = await readRows(page);
  check("テスト5: 2回目の再読み込み後も同じ表示", rowsMatch(rows, EXPECTED));
  await backHome(page);

  // ---- 6. ランキングのシェア画像 ----
  for (const viewer of PLAYERS) {
    await setActive(page, viewer.id);
    await openRanking(page);
    await page.evaluate(() => { window.__frameLoads = []; });
    await page.locator(".findcountry-rank-share-btn").first().click();
    let ok = false, loads = [];
    try {
      await page.waitForSelector("#ranking-share-ready:not(.hidden)", { timeout: 15000 });
      loads = await page.evaluate(() => window.__frameLoads.slice());
      const src = await page.evaluate(() => document.getElementById("ranking-share-img").src);
      const expectLoads = viewer.frame ? [viewer.frame.replace("frame_", "name_frame_")] : [];
      ok = src.startsWith("data:image/png") && JSON.stringify(Array.from(new Set(loads))) === JSON.stringify(expectLoads);
    } catch (e) { ok = false; }
    check(`テスト6: ${viewer.label}の記録のシェア画像は${viewer.frame || "フレームなし"}で描画される(他のプレイヤーのフレームは混ざらない)`, ok);
    if (!ok) console.log("  loads:", JSON.stringify(loads));
    await backHome(page);
  }

  // ---- 不正防止: 未獲得フレームは表示されない・設定できない ----
  // Dのレジストリを直接書き換えて未獲得のframe_232を装備した状態にしても、
  // D自身が未獲得のためランキングには表示されない(他プロフィールの獲得は流用されない)
  await page.evaluate(() => {
    const k = "wfq_v1_profiles"; const r = JSON.parse(localStorage.getItem(k));
    r.profiles.find((p) => p.id === "p4").nameFrameId = "frame_232"; localStorage.setItem(k, JSON.stringify(r));
  });
  for (const viewerId of ["p1", "p3"]) {
    await setActive(page, viewerId);
    await openRanking(page);
    rows = await readRows(page);
    check(`不正防止: 未獲得のframe_232を保存データ改変で装備したDは、閲覧者(${viewerId === "p1" ? "frame_232獲得済みのA" : "C"})から見てもフレームなし`, rowsMatch(rows, EXPECTED));
    await backHome(page);
  }
  await setActive(page, "p4");
  const equipUnearned = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p4", "frame_244"));
  check("不正防止: 未獲得フレームの装備はこれまでどおり拒否される", equipUnearned.ok === false);
  await page.evaluate(() => {
    const k = "wfq_v1_profiles"; const r = JSON.parse(localStorage.getItem(k));
    r.profiles.find((p) => p.id === "p4").nameFrameId = null; localStorage.setItem(k, JSON.stringify(r));
  });

  // ---- 判定関数の単体確認(読み取り専用・壊れたデータ・片側獲得) ----
  await setActive(page, "p1");
  const unit = await page.evaluate(() => {
    const before = JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]));
    const r = {
      ownViaActive: NameFrameModule.isUnlockedForProfile("frame_232", "p1"),
      otherEarned: NameFrameModule.isUnlockedForProfile("frame_244", "p2"),
      refEarned: NameFrameModule.isUnlockedForProfile("frame_106", "p3"),
      otherNotEarned: NameFrameModule.isUnlockedForProfile("frame_232", "p2"),
      unknownProfile: NameFrameModule.isUnlockedForProfile("frame_232", "p999"),
      badFrame: NameFrameModule.isUnlockedForProfile("frame_xxx", "p2"),
      badProfileArg: NameFrameModule.isUnlockedForProfile("frame_244", null),
    };
    r.readOnly = before === JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]));
    return r;
  });
  check("単体: アクティブ(A)は既存のisUnlockedと同じ判定でtrue", unit.ownViaActive === true);
  check("単体: 非アクティブのBが獲得済みのframe_244はtrue", unit.otherEarned === true);
  check("単体: 参照型称号(No.106、Cの既存称号データ)経由の解放もtrue", unit.refEarned === true);
  check("単体: Bが未獲得のframe_232はfalse(Aの獲得は流用しない)", unit.otherNotEarned === false);
  check("単体: 存在しないプロフィール・不正なframeId・不正な引数はfalse", !unit.unknownProfile && !unit.badFrame && !unit.badProfileArg);
  check("単体: 判定は読み取り専用(localStorageを一切変更しない)", unit.readOnly === true);
  const corrupt = await page.evaluate(() => {
    const k = "wfq_v1_p2_trophy_earned"; const orig = localStorage.getItem(k);
    const res = {};
    localStorage.setItem(k, "{broken"); res.broken = NameFrameModule.isUnlockedForProfile("frame_244", "p2");
    localStorage.setItem(k, JSON.stringify({ version: 999, earned: { trophy_244: { earnedAt: "2026-01-01T00:00:00.000Z" } } })); res.badVersion = NameFrameModule.isUnlockedForProfile("frame_244", "p2");
    const v = JSON.parse(orig).version;
    localStorage.setItem(k, JSON.stringify({ version: v, earned: { trophy_244: { flag: { earnedAt: "2026-01-01T00:00:00.000Z" } } } })); res.flagSide = NameFrameModule.isUnlockedForProfile("frame_244", "p2");
    localStorage.setItem(k, JSON.stringify({ version: v, earned: { trophy_244: { earnedAt: 12345 } } })); res.badEntry = NameFrameModule.isUnlockedForProfile("frame_244", "p2");
    localStorage.setItem(k, orig);
    return res;
  });
  check("単体: 壊れたJSON・形式違い(version不一致)・不正なエントリーは未獲得扱い(例外を出さない)", !corrupt.broken && !corrupt.badVersion && !corrupt.badEntry);
  check("単体: 国旗・首都分割の片側獲得(entry.flag)はisEarnedAnySideと同じく獲得扱い", corrupt.flagSide === true);

  // ---- ランキング保存データ・プロフィールデータを変更していない ----
  const snapshot = await page.evaluate(() => JSON.stringify([localStorage.getItem("wfq_v1_findcountry_ranking"), localStorage.getItem("wfq_v1_profiles")]));
  await openRanking(page);
  await backHome(page);
  const snapshot2 = await page.evaluate(() => JSON.stringify([localStorage.getItem("wfq_v1_findcountry_ranking"), localStorage.getItem("wfq_v1_profiles")]));
  check("回帰: ランキングを表示してもランキング記録・プロフィール一覧の保存データは変化しない", snapshot === snapshot2);
  check("回帰: 一連の操作でページエラーが発生していない", errors.length === 0);
  if (errors.length) console.log("  errors:", errors.slice(0, 3));
  await context.close();

  // ---- 7. スマートフォン・iPad・PCで表示崩れがない ----
  for (const width of [360, 390, 820, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: width >= 800 ? 1100 : 844 } });
    const pg = await ctx.newPage();
    await pg.addInitScript((d) => { if (!localStorage.getItem("wfq_v1_profiles")) localStorage.setItem("wfq_v1_profiles", JSON.stringify(d)); },
      { version: 1, nextSeq: 5, activeProfileId: "p4", rev: 0, profiles: PLAYERS.map((p) => baseProfile({ id: p.id, name: p.name, flagId: p.flagId })) });
    await pg.goto(base, { waitUntil: "load" });
    await waitForHomeReady(pg);
    for (const p of PLAYERS) {
      await setActive(pg, p.id);
      if (p.frame) {
        await awardTrophyForTest(pg, p.trophy);
        await pg.evaluate(({ id, f }) => ProfileModule.changeProfileNameFrame(id, f), { id: p.id, f: p.frame });
      }
      await pg.evaluate((p) => Storage.submitFindCountryRecord({ difficultyId: "beginner", questionCount: 5, score: p.score, correctCount: 5,
        answeredCount: 5, avgElapsedSeconds: 1.5, maxStreak: 5, playedAt: new Date().toISOString(), profileId: p.id }), p);
    }
    await setActive(pg, "p4");
    await openRanking(pg);
    const rs = await readRows(pg);
    const layout = await pg.evaluate(() => {
      const scr = document.getElementById("screen-findcountry-ranking");
      const rowsEl = Array.from(document.querySelectorAll(".findcountry-rank-row"));
      return {
        noHScroll: document.documentElement.scrollWidth <= window.innerWidth + 1,
        rowsInside: rowsEl.every((r) => { const b = r.getBoundingClientRect(); const s = scr.getBoundingClientRect(); return b.left >= s.left - 1 && b.right <= s.right + 1; }),
      };
    });
    const ok = rowsMatch(rs, EXPECTED) && layout.noHScroll && layout.rowsInside
      && rs.filter((r) => r.frame).every((r) => Math.abs(r.ratio - 0.3) < 0.02 && r.font >= 10);
    check(`テスト7: ${width}px幅でも全員のフレームが正しく表示され、横はみ出し・行の崩れがない(フレームは10:3・10px以上)`, ok);
    if (!ok) console.log("  ", width, JSON.stringify(rs), JSON.stringify(layout));
    await ctx.close();
  }

  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
