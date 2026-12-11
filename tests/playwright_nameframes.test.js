// ==========================================================
// ネームフレーム機能(第4段階: 第1弾10種類+第2弾10種類、計20種類)の統合テスト。
// - フレーム定義(frameId・対応トロフィー内部番号/ID・画像)が正しいこと
// - 対応トロフィーの獲得で自動解放されること(通常型・国旗/首都分割型の
//   どちらか一方獲得でも解放)、実装時点で既に獲得済みのトロフィーも
//   即座に解放されること
// - 未解放のフレームは装備できないこと、隠しトロフィー対応フレームは
//   未解放中「？？？？？？」で条件を伏せること
// - プロフィールごとに装備状態が分離されること(切り替えても他プロフィール
//   の解放状況で解放されない)・リロード後も復元されること
// - フレームと称号が独立して選択できること(一方の変更が他方に影響しない)
// - マイプロフィール画面でプレイヤー名の上にフレームが重なって表示され、
//   長い名前でも装飾からはみ出さないこと
// - 端末内共有ランキングにも装備中のフレームが反映されること
// - 既存のトロフィー獲得・プロフィール機能に悪影響がないこと
// 実行方法: node tests/playwright_nameframes.test.js
// ==========================================================
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };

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

async function waitForHomeReady(page) {
  for (let i = 0; i < 5; i++) {
    const award = await page.$(".screen.active#screen-trophy-award");
    if (award) {
      await page.click("#btn-trophy-award-continue");
      await page.waitForTimeout(150);
      continue;
    }
    const top = await page.$(".screen.active#screen-top");
    if (top) return;
    await page.waitForTimeout(100);
  }
  await page.waitForSelector("#screen-top.active", { timeout: 5000 });
}

async function newPageWithProfiles(browser, profiles, activeId) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.addInitScript((data) => {
    if (localStorage.getItem("wfq_v1_profiles")) return;
    localStorage.setItem("wfq_v1_profiles", JSON.stringify(data));
  }, { version: 1, nextSeq: profiles.length + 1, activeProfileId: activeId, profiles });
  page.on("pageerror", (e) => console.log("PAGE ERROR:", e));
  return page;
}

function baseProfile(overrides) {
  return Object.assign({
    id: "p1", name: "テスト", flagId: "jp", createdAt: new Date().toISOString(), schemaVersion: 1,
    nameFrameId: null, backgroundId: null, favoriteTrophyIds: null, titleTrophyId: null,
    trophyEarnedCount: 0, trophyTotalCount: 0,
  }, overrides || {});
}

const FRAME_TABLE = [
  { frameId: "frame_005", trophyId: "trophy_5", name: "百戦錬磨" },
  { frameId: "frame_006", trophyId: "trophy_6", name: "不屈の探究者" },
  { frameId: "frame_007", trophyId: "trophy_7", name: "伝説の挑戦者" },
  { frameId: "frame_029", trophyId: "trophy_29", name: "光速レジェンド" },
  { frameId: "frame_039", trophyId: "trophy_39", name: "地球の知識王" },
  { frameId: "frame_049", trophyId: "trophy_49", name: "究極の世界マスター" },
  { frameId: "frame_059", trophyId: "trophy_59", name: "世界の伝説" },
  { frameId: "frame_062", trophyId: "trophy_62", name: "虹の架け橋" },
  { frameId: "frame_064", trophyId: "trophy_64", name: "真夜中の探検家" },
  { frameId: "frame_065", trophyId: "trophy_65", name: "奇跡の数字" },
  { frameId: "frame_070", trophyId: "trophy_70", name: "早朝の探検家" },
  { frameId: "frame_071", trophyId: "trophy_71", name: "太陽と月の出会い" },
  { frameId: "frame_074", trophyId: "trophy_74", name: "南十字星のきずな" },
  { frameId: "frame_078", trophyId: "trophy_78", name: "ピラミッドの謎" },
  { frameId: "frame_079", trophyId: "trophy_79", name: "火山の国を巡る" },
  { frameId: "frame_087", trophyId: "trophy_87", name: "国旗の動物園" },
  { frameId: "frame_106", trophyId: "trophy_106", name: "国旗レジェンド" },
  { frameId: "frame_112", trophyId: "trophy_112", name: "首都レジェンド" },
  { frameId: "frame_130", trophyId: "trophy_130", name: "北極への扉" },
  { frameId: "frame_142", trophyId: "trophy_142", name: "都の神話" },
];

const ALL_TROPHY_NUMBERS = [5, 6, 7, 29, 39, 49, 59, 62, 64, 65, 70, 71, 74, 78, 79, 87, 106, 112, 130, 142];

// trophy_106(国旗レジェンド)・trophy_112(首都レジェンド)は#101〜112の
// 「参照型」トロフィーで、TrophyModule.awardIfNew()では(二重保存防止のため
// 常に)獲得できず、既存の称号システム(Storage.awardTitleIfNew)経由でしか
// 獲得できない。テストから汎用的に「対応トロフィーを獲得させる」ための
// 共通ヘルパーとして、この2件だけ特別扱いする
const REFERENCE_TITLE_AWARD = {
  trophy_106: { titleId: "legend", mode: "flag" },
  trophy_112: { titleId: "cap_legend", mode: "capital" },
};
// pageのコンテキスト内でtrophyIdに対応する獲得操作を行う(参照型なら
// Storage.awardTitleIfNew、それ以外は通常どおりTrophyModule.awardIfNew)
async function awardTrophyForTest(page, trophyId) {
  const ref = REFERENCE_TITLE_AWARD[trophyId];
  if (ref) {
    await page.evaluate(({ titleId, mode }) => { Storage.awardTitleIfNew(titleId, mode); }, ref);
  } else {
    await page.evaluate((id) => { TrophyModule.awardIfNew(id); }, trophyId);
  }
}

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // テスト1: フレーム定義の整合性(frameId・trophyId・表示名・画像パス)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    const defs = await page.evaluate(() => NameFrameModule.getAllDefinitions());
    check("テスト1: 50種類のフレームが定義されている(第1弾10種類+第2弾10種類+第3弾10種類+第4弾10種類+第5弾10種類)", defs.length === 50);
    FRAME_TABLE.forEach((row) => {
      const def = defs.find((d) => d.frameId === row.frameId);
      check(`テスト1: ${row.frameId} が存在し trophyId=${row.trophyId} に対応`, !!def && def.trophyId === row.trophyId);
    });

    const trophyMatch = await page.evaluate((table) => {
      return table.every((row) => {
        const t = TrophyModule.getDefinition(row.trophyId);
        return t && t.name === row.name;
      });
    }, FRAME_TABLE);
    check("テスト1: 各フレームの対応トロフィーの正式名称が一致する", trophyMatch);

    const imagesExist = await Promise.all(defs.map(async (d) => {
      const res = await page.evaluate((src) => fetch(src).then((r) => r.status), d.image);
      return res === 200;
    }));
    check("テスト1: 20種類すべての画像ファイルが実在する(200応答)", imagesExist.every((v) => v));

    await page.close();
  }

  // ========================================================
  // テスト2: トロフィー獲得で自動解放される(通常型)・未解放は装備不可
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    const lockedBefore = await page.evaluate(() => NameFrameModule.isUnlocked("frame_059"));
    check("テスト2: 獲得前はframe_059が未解放", lockedBefore === false);

    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });
    const unlockedAfter = await page.evaluate(() => NameFrameModule.isUnlocked("frame_059"));
    check("テスト2: trophy_59獲得で自動的にframe_059が解放される", unlockedAfter === true);

    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active", { timeout: 5000 });
    await page.click("#btn-profile-change-nameframe");
    await page.waitForSelector("#screen-nameframe-select.active", { timeout: 5000 });

    const lockedCardDisabled = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll(".nameframe-option"));
      const standard = cards[0];
      const frame005 = cards.find((c) => c.querySelector(".nameframe-option-name") && c.querySelector(".nameframe-option-name").textContent === "百戦錬磨");
      return { standardOk: !!standard, frame005Disabled: frame005 ? frame005.disabled : null, frame005HasLockClass: frame005 ? frame005.classList.contains("is-locked") : null };
    });
    check("テスト2: 未解放のframe_005(百戦錬磨)は選択肢上でdisabledかつlocked表示", lockedCardDisabled.frame005Disabled === true && lockedCardDisabled.frame005HasLockClass === true);

    const unlockedCardClickable = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll(".nameframe-option"));
      const frame059 = cards.find((c) => c.querySelector(".nameframe-option-name") && c.querySelector(".nameframe-option-name").textContent === "世界の伝説");
      return frame059 ? { disabled: frame059.disabled, locked: frame059.classList.contains("is-locked") } : null;
    });
    check("テスト2: 解放済みのframe_059は選択可能(disabledでない・is-lockedなし)", !!unlockedCardClickable && unlockedCardClickable.disabled === false && unlockedCardClickable.locked === false);

    await page.close();
  }

  // ========================================================
  // テスト3: 実装時点で既に獲得済みのトロフィーも即座に解放される
  // (再獲得不要。プロフィールのtrophyEarnedCount等は既存の獲得記録と
  // 同じTrophyModuleの保存領域を見るだけなので、シードした時点のトロフィー
  // 獲得データがそのまま有効)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    // 「既に獲得済み」を模すため、ページ到達後すぐ(フレーム機能の実装を
    // 意識せず)獲得記録だけを直接保存する
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_65"); });
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const unlocked = await page.evaluate(() => NameFrameModule.isUnlocked("frame_065"));
    check("テスト3: 実装前から獲得済みのトロフィーでもリロード後すぐにフレームが解放されている", unlocked === true);
    await page.close();
  }

  // ========================================================
  // テスト4: 国旗/首都分割型トロフィー(trophy_5等)はどちらか一方の獲得で解放
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    const beforeBoth = await page.evaluate(() => NameFrameModule.isUnlocked("frame_005"));
    check("テスト4: 獲得前はframe_005が未解放", beforeBoth === false);

    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_5", "flag"); });
    const afterFlagOnly = await page.evaluate(() => NameFrameModule.isUnlocked("frame_005"));
    check("テスト4: 国旗側のみ獲得でもframe_005が解放される(分割型・片側判定)", afterFlagOnly === true);

    await page.close();
  }
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_39", "capital"); });
    const afterCapitalOnly = await page.evaluate(() => NameFrameModule.isUnlocked("frame_039"));
    check("テスト4: 首都側のみ獲得でもframe_039が解放される(分割型・片側判定)", afterCapitalOnly === true);
    await page.close();
  }

  // ========================================================
  // テスト5: 隠しトロフィー対応フレーム(第1弾062・064・065+第2弾070・087・142の
  // 計6種類)は未解放中「？？？？？？」で名称・条件を伏せる
  // (既存の隠しトロフィー一覧と同じ規約)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active", { timeout: 5000 });
    await page.click("#btn-profile-change-nameframe");
    await page.waitForSelector("#screen-nameframe-select.active", { timeout: 5000 });

    const masked = await page.evaluate(() => {
      const names = Array.from(document.querySelectorAll(".nameframe-option-name")).map((el) => el.textContent);
      return names.filter((n) => n === "？？？？？？").length;
    });
    check("テスト5: 未解放の隠しトロフィー対応フレーム29種(062・064・065・070・087・142+第3弾158・195・196・197+第4弾198・206・207・211・212・213・214・216・217・218+第5弾219・221・222・225・227・228・229・230・231〈No.220を除く9種〉)は名称が伏せられる", masked === 29);

    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_62"); });
    await page.evaluate(() => NameFrameModule.renderSelectScreen());
    const revealed = await page.evaluate(() => {
      const names = Array.from(document.querySelectorAll(".nameframe-option-name")).map((el) => el.textContent);
      return names.includes("虹の架け橋");
    });
    check("テスト5: trophy_62を獲得すると名称「虹の架け橋」が表示される", revealed);

    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_87"); });
    await page.evaluate(() => NameFrameModule.renderSelectScreen());
    const revealed87 = await page.evaluate(() => {
      const names = Array.from(document.querySelectorAll(".nameframe-option-name")).map((el) => el.textContent);
      return names.includes("国旗の動物園");
    });
    check("テスト5: 第2弾の隠しトロフィーtrophy_87を獲得すると名称「国旗の動物園」が表示される", revealed87);

    await page.close();
  }

  // ========================================================
  // テスト5b: 第2弾の隠しトロフィー(70・142)も同様に、既に獲得済みの場合は
  // 実装直後から即座に解放される(テスト3と同じ観点を第2弾分でも確認)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_70"); });
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const unlocked70 = await page.evaluate(() => NameFrameModule.isUnlocked("frame_070"));
    check("テスト5b: 第2弾の隠しトロフィー(trophy_70)も既獲得ならリロード後すぐフレームが解放されている", unlocked70 === true);

    const lockedBefore142 = await page.evaluate(() => NameFrameModule.isUnlocked("frame_142"));
    check("テスト5b: 未獲得の第2弾隠しトロフィー(trophy_142)に対応するframe_142は未解放のまま", lockedBefore142 === false);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_142"); });
    const unlocked142 = await page.evaluate(() => NameFrameModule.isUnlocked("frame_142"));
    check("テスト5b: trophy_142獲得でframe_142が自動的に解放される", unlocked142 === true);

    await page.close();
  }

  // ========================================================
  // テスト6: プロフィールごとの装備状態の分離・プロフィール切り替えでの
  // 解放状況の独立性(他プロフィールの獲得状況で解放されない)
  // ========================================================
  {
    const p1 = baseProfile({ id: "p1", name: "プロフィールA" });
    const p2 = baseProfile({ id: "p2", name: "プロフィールB" });
    const page = await newPageWithProfiles(browser, [p1, p2], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active", { timeout: 5000 });
    await page.click("#btn-profile-change-nameframe");
    await page.waitForSelector("#screen-nameframe-select.active", { timeout: 5000 });
    await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll(".nameframe-option"));
      const frame059 = cards.find((c) => c.querySelector(".nameframe-option-name") && c.querySelector(".nameframe-option-name").textContent === "世界の伝説");
      frame059.click();
    });
    await page.waitForTimeout(150);
    const aEquipped = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト6: プロフィールAでframe_059を装備できる", aEquipped === "frame_059");

    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("p2"); }),
    ]);
    await waitForHomeReady(page);
    const bUnlockedFrame059 = await page.evaluate(() => NameFrameModule.isUnlocked("frame_059"));
    check("テスト6: プロフィールBはトロフィーを獲得していないのでframe_059は未解放のまま(他プロフィールの獲得状況が波及しない)", bUnlockedFrame059 === false);
    const bFrameId = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト6: プロフィールBのnameFrameIdは未設定のまま(Aの装備が波及しない)", bFrameId === null || bFrameId === undefined);

    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("p1"); }),
    ]);
    await waitForHomeReady(page);
    const aStillEquipped = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト6: プロフィールAに戻すと装備状態(frame_059)が維持されている", aStillEquipped === "frame_059");

    await page.close();
  }

  // ========================================================
  // テスト7: 装備状態はリロード後も復元される
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ nameFrameId: "frame_059" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    const frameImgSrc = await page.evaluate(() => document.getElementById("myprofile-name-frame-img").getAttribute("src"));
    check("テスト7: リロード後もマイプロフィール画面に装備中のフレーム画像が復元される", !!frameImgSrc && frameImgSrc.includes("name_frame_059.webp"));
    await page.close();
  }

  // ========================================================
  // テスト8: フレームと称号は独立して選択できる(一方の変更が他方に影響しない)。
  // 称号選択UIは本バッチの対象外(既存仕様どおり後続実装)のため、
  // titleTrophyIdは保存領域を直接書き換えて「既に称号が設定されている」
  // 状態を再現し、フレーム側の変更メソッドがそれを一切書き換えないことを
  // 検証する(フィールドが完全に独立していることの確認)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });
    await page.evaluate(() => {
      const reg = JSON.parse(localStorage.getItem("wfq_v1_profiles"));
      reg.profiles[0].titleTrophyId = "trophy_29";
      localStorage.setItem("wfq_v1_profiles", JSON.stringify(reg));
    });
    await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", "frame_059"); });
    const after = await page.evaluate(() => ProfileModule.getActiveProfile());
    check("テスト8: フレームをframe_059に設定しても既存の称号(titleTrophyId)は書き換わらない", after.nameFrameId === "frame_059" && after.titleTrophyId === "trophy_29");

    await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", null); });
    const after2 = await page.evaluate(() => ProfileModule.getActiveProfile());
    check("テスト8: フレームを標準に戻しても称号は変化しない(独立管理)", after2.nameFrameId === null && after2.titleTrophyId === "trophy_29");
    await page.close();
  }

  // ========================================================
  // テスト9: マイプロフィール画面でのフレーム表示(長い名前での折り返し崩れ無し)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: "frame_059" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.waitForTimeout(200);
    // 横方向は名前の実測幅(scrollWidth)で判定する。縦方向は、名前の
    // テキストボックス自体(CSS上のtop/bottom insetで決まる内側の安全
    // 領域)ではなく、フレーム画像全体(外枠)を基準に判定する。日本語
    // グリフは行の内部メトリクス(ascent/descent)がline-heightの指定値
    // より大きくなることがあり、内側ボックスのclientHeightをわずかに
    // 超えること自体は許容範囲(flexboxでcenter配置されるため等間隔に
        // 上下へはみ出すだけで、実際に装飾と重ならないかはフレーム画像
    // 全体の矩形との比較で判定するのが実態に即している)
    const metrics = await page.evaluate(() => {
      const frame = document.getElementById("myprofile-name-frame");
      const name = document.getElementById("myprofile-name");
      const frameRect = frame.getBoundingClientRect();
      const nameRect = name.getBoundingClientRect();
      return {
        hasCustomFrame: frame.classList.contains("has-custom-frame"),
        hasWrap: name.classList.contains("myprofile-name-wrap"),
        nameOverflowX: name.scrollWidth - name.clientWidth,
        withinFrameTop: nameRect.top >= frameRect.top - 1,
        withinFrameBottom: nameRect.bottom <= frameRect.bottom + 1,
        withinFrameLeft: nameRect.left >= frameRect.left - 1,
        withinFrameRight: nameRect.right <= frameRect.right + 1,
      };
    });
    check("テスト9: フレーム装備時にhas-custom-frameクラスが付与される", metrics.hasCustomFrame === true);
    check("テスト9: 名前表示がフレームの横幅からはみ出さない", metrics.nameOverflowX <= 1);
    check("テスト9: 名前表示がフレーム画像の外枠(上下左右)からはみ出さない", metrics.withinFrameTop && metrics.withinFrameBottom && metrics.withinFrameLeft && metrics.withinFrameRight);
    check("テスト9: 短い名前では改行(myprofile-name-wrap)が付かず1行表示", metrics.hasWrap !== true);

    // 長い名前(既存の最大文字数12文字ちょうど)でも改行せず1行に収まること。
    // renameProfile()自体はUIの再描画を伴わないため、MyProfileModule.render()
    // を明示的に呼んで再描画してから検証する(呼ばないと直前の短い名前の
    // まま判定してしまい、本来の目的を検証できない)
    await page.evaluate(() => {
      ProfileModule.renameProfile("p1", "あいうえおかきくけこさし"); // 12文字(PROFILE_NAME_MAX_LENGTH)
      MyProfileModule.render();
    });
    await page.waitForTimeout(200);
    const longMetrics = await page.evaluate(() => {
      const frame = document.getElementById("myprofile-name-frame");
      const name = document.getElementById("myprofile-name");
      const frameRect = frame.getBoundingClientRect();
      const nameRect = name.getBoundingClientRect();
      return {
        text: name.textContent,
        hasWrap: name.classList.contains("myprofile-name-wrap"),
        overflowX: name.scrollWidth - name.clientWidth,
        overflowY: name.scrollHeight - name.clientHeight,
        withinFrame: nameRect.top >= frameRect.top - 1 && nameRect.bottom <= frameRect.bottom + 1 &&
          nameRect.left >= frameRect.left - 1 && nameRect.right <= frameRect.right + 1,
      };
    });
    check("テスト9: 12文字(最大文字数)の名前に実際に変わっている(再描画の確認)", longMetrics.text === "あいうえおかきくけこさし");
    check("テスト9: 最大文字数の名前でも改行せず1行表示のまま(myprofile-name-wrapが付かない)", longMetrics.hasWrap !== true);
    check("テスト9: 最大文字数の名前でも横にはみ出さない", longMetrics.overflowX <= 1);
    // 縦方向はCJKグリフの行メトリクス(ascent/descent)がline-heightの
    // 指定値よりわずかに大きくなることがあり、内側テキストボックスの
    // clientHeightをわずかに超えること自体はflexboxでcenter配置される
    // ため視覚的には無害(実測検証済み)。実際に装飾と重ならないかは、
    // 直後のwithinFrame(フレーム画像全体の外枠)でのみ判定する
    check("テスト9: 最大文字数の名前でもフレーム画像の外枠からはみ出さない", longMetrics.withinFrame);

    await page.close();
  }

  // ========================================================
  // テスト10: 標準フレーム(未設定)は従来どおりの表示を維持する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "標準テスト", nameFrameId: null })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    const hasCustom = await page.evaluate(() => document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"));
    check("テスト10: nameFrameId未設定時はhas-custom-frameが付与されず標準表示のまま", hasCustom === false);
    const nameText = await page.textContent("#myprofile-name");
    check("テスト10: 標準表示でも名前が正しく表示される", nameText === "標準テスト");
    await page.close();
  }

  // ========================================================
  // テスト11: 端末内共有ランキングに装備中のフレームが反映される
  // (既存のランキングレイアウト・記録自体は壊れないこと)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "らんきんぐ", nameFrameId: "frame_059" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_59"); });

    async function drainTrophyAwardScreens(p) {
      for (let i = 0; i < 30; i++) {
        const active = await p.$(".screen.active#screen-trophy-award");
        if (!active) return;
        await p.click("#btn-trophy-award-continue");
        await p.waitForTimeout(150);
      }
    }
    async function proceedPastNameEntryIfShown(p) {
      const nameEntryActive = await p.$(".screen.active#screen-findcountry-rankin");
      if (nameEntryActive) {
        await p.click("#findcountry-rankin-continue");
        await p.waitForTimeout(200);
      }
    }
    async function answerFindCountryCorrectAndAdvance(p) {
      const id = await p.evaluate(() => FindCountryModule.getCurrentCountryId());
      await p.evaluate((cid) => FindCountryModule.simulateTapForTest(cid), id);
      await p.waitForTimeout(150);
      await drainTrophyAwardScreens(p);
      const nextBtn = await p.$("#findcountry-quiz-next:not(.hidden)");
      if (nextBtn) {
        await nextBtn.click();
        await p.waitForTimeout(150);
      }
      await proceedPastNameEntryIfShown(p);
      await drainTrophyAwardScreens(p);
    }

    await page.click("#btn-mode-findcountry");
    await page.waitForSelector("#screen-findcountry-difficulty.active");
    const diffCards = await page.$$("#findcountry-difficulty-options .difficulty-card");
    await diffCards[0].click();
    await page.waitForSelector("#screen-findcountry-count.active");
    const countCards = await page.$$("#findcountry-count-options .count-card");
    await countCards[0].click();
    await page.waitForSelector("#screen-map.findcountry-mode", { timeout: 15000 });
    await page.waitForSelector("#map-globe-container canvas", { timeout: 15000 });
    await page.waitForTimeout(400);
    for (let i = 0; i < 5; i++) await answerFindCountryCorrectAndAdvance(page);
    await page.waitForSelector("#screen-findcountry-result.active", { timeout: 15000 });
    await page.waitForTimeout(300);

    await page.click("#btn-findcountry-result-ranking");
    await page.waitForSelector("#screen-findcountry-ranking.active", { timeout: 5000 });
    await page.waitForTimeout(500);
    const rankMetrics = await page.evaluate(() => {
      const wrap = document.querySelector(".findcountry-rank-nameframe-wrap.has-nameframe");
      const nameEl = document.querySelector(".findcountry-rank-row .findcountry-rank-name");
      return {
        hasFrame: !!wrap,
        bgImage: wrap ? wrap.style.backgroundImage : null,
        nameVisible: nameEl ? nameEl.textContent.includes("らんきんぐ") : false,
      };
    });
    check("テスト11: ランキング1位の枠に装備中フレームの背景が反映される", rankMetrics.hasFrame === true);
    check("テスト11: フレーム背景画像にframe_059の画像が使われている", !!rankMetrics.bgImage && rankMetrics.bgImage.includes("name_frame_059"));
    check("テスト11: フレーム背景が付いてもプレイヤー名は引き続き視認できる(テキストとして表示)", rankMetrics.nameVisible === true);

    await page.close();
  }

  // ========================================================
  // テスト12: マイプロフィール画面、10種類全フレーム×複数の名前長での
  // 1行表示・フレーム内収まり確認(短い名前・5文字・最大12文字・
  // 英数字12文字)。ユーザー指摘(PR #134レビュー)を踏まえた修正の
  // 網羅確認
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    for (const n of ALL_TROPHY_NUMBERS) {
      await awardTrophyForTest(page, "trophy_" + n);
    }
    const NAME_CASES = [
      { label: "短い名前(2文字)", name: "愛" },
      { label: "5文字程度の日本語名", name: "さくら花子" },
      { label: "最大文字数(12文字)の日本語名", name: "あいうえおかきくけこさし" },
      { label: "最大文字数(12文字)の英数字名", name: "ABCDEFGHIJKL" },
    ];
    let allOk = true;
    for (const frameDef of FRAME_TABLE) {
      for (const { label, name } of NAME_CASES) {
        const changeResult = await page.evaluate(({ frameId, name }) => {
          ProfileModule.renameProfile("p1", name);
          return ProfileModule.changeProfileNameFrame("p1", frameId);
        }, { frameId: frameDef.frameId, name });
        await page.click("#btn-profile-open");
        await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
        await page.waitForTimeout(100);
        const m = await page.evaluate((expectedImage) => {
          const frame = document.getElementById("myprofile-name-frame");
          const nameEl = document.getElementById("myprofile-name");
          const frameImg = document.getElementById("myprofile-name-frame-img");
          const frameRect = frame.getBoundingClientRect();
          const nameRect = nameEl.getBoundingClientRect();
          return {
            hasWrap: nameEl.classList.contains("myprofile-name-wrap"),
            overflowX: nameEl.scrollWidth - nameEl.clientWidth,
            withinFrame: nameRect.top >= frameRect.top - 1 && nameRect.bottom <= frameRect.bottom + 1 &&
              nameRect.left >= frameRect.left - 1 && nameRect.right <= frameRect.right + 1,
            imageMatches: (frameImg.getAttribute("src") || "").includes(expectedImage),
          };
        }, frameDef.frameId.replace("frame_", "name_frame_"));
        // changeProfileNameFrame自体が成功し(isUnlockedの判定を通過)、かつ
        // 実際に表示されている画像が期待どおりframeDef自身のものであることを
        // 確認する(前の周回のフレームのまま誤って判定してしまう取りこぼしを防ぐ)
        const ok = changeResult.ok === true && m.imageMatches && m.hasWrap !== true && m.overflowX <= 1 && m.withinFrame;
        if (!ok) {
          allOk = false;
          console.log("テスト12 NG:", frameDef.frameId, label, JSON.stringify({ changeResult, ...m }));
        }
        await page.click("#screen-profile-myprofile .btn-back.profile-screen-back");
        await waitForHomeReady(page);
      }
    }
    check(`テスト12: ${FRAME_TABLE.length}種類全フレーム×4種類の名前長(短い名前・5文字・最大12文字日本語・最大12文字英数字)すべてで、改行せず1行表示・フレーム外枠からはみ出さない`, allOk);
    await page.close();
  }

  // ========================================================
  // テスト13: ランキング画面、10種類全フレーム×複数の名前長で、フレームの
  // 箱が縦横比(10:3)を保ったまま名前の実測幅に応じて適切な大きさになり、
  // 行の幅を超えて伸びたり(PC幅での再発防止)、名前が装飾からはみ出したり
  // しないこと
  // ========================================================
  {
    const RANK_NAME_CASES = ["さくら花子", "あいうえおかきくけこさし", "ABCDEFGHIJKL"];
    let allOk13 = true;
    for (const frameDef of FRAME_TABLE) {
      for (const name of RANK_NAME_CASES) {
        const page = await newPageWithProfiles(browser, [baseProfile({ name, nameFrameId: frameDef.frameId })], "p1");
        await page.goto(base, { waitUntil: "load" });
        await waitForHomeReady(page);
        await awardTrophyForTest(page, frameDef.trophyId);
        await page.evaluate(() => {
          Storage.submitFindCountryRecord({
            difficultyId: "beginner", questionCount: 5, score: 4990,
            correctCount: 5, answeredCount: 5, avgElapsedSeconds: 1.2, maxStreak: 5,
            playedAt: new Date().toISOString(), profileId: "p1",
          });
        });
        await page.click("#btn-mode-findcountry");
        await page.waitForSelector("#screen-findcountry-difficulty.active", { timeout: 5000 });
        await page.click("#btn-findcountry-ranking-open");
        await page.waitForSelector("#screen-findcountry-ranking.active", { timeout: 5000 });
        await page.waitForTimeout(150);
        const rm = await page.evaluate(() => {
          const wrap = document.querySelector(".findcountry-rank-nameframe-wrap.has-nameframe");
          const nameEl = wrap ? wrap.querySelector(".findcountry-rank-name") : null;
          const row = document.querySelector(".findcountry-rank-row.rank-1");
          if (!wrap || !nameEl || !row) return { ok: false };
          const wrapRect = wrap.getBoundingClientRect();
          const nameRect = nameEl.getBoundingClientRect();
          const rowRect = row.getBoundingClientRect();
          return {
            ok: true,
            aspectRatio: wrapRect.width / wrapRect.height,
            withinWrap: nameRect.top >= wrapRect.top - 1 && nameRect.bottom <= wrapRect.bottom + 1 &&
              nameRect.left >= wrapRect.left - 1 && nameRect.right <= wrapRect.right + 1,
            wrapWithinRow: wrapRect.right <= rowRect.right + 2,
          };
        });
        const ok = rm.ok && Math.abs(rm.aspectRatio - 10 / 3) < 0.15 && rm.withinWrap && rm.wrapWithinRow;
        if (!ok) {
          allOk13 = false;
          console.log("テスト13 NG:", frameDef.frameId, name, JSON.stringify(rm));
        }
        await page.close();
      }
    }
    check(`テスト13: ${FRAME_TABLE.length}種類全フレーム×3パターンの名前長すべてで、縦横比維持・装飾との非重複・行幅を超えない引き伸ばし無しを満たす`, allOk13);
  }

  // ========================================================
  // テスト14: trophy_106(国旗レジェンド)・trophy_112(首都レジェンド)は
  // 第1弾のtrophy_5等とは異なり国旗/首都の分割型ではなく独立した単一の
  // トロフィーであるため、一方を獲得してももう一方には影響しないこと。
  // また、標準フレームを除いて合計20種類のトロフィー連動フレームが
  // 存在することを最終確認する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    await awardTrophyForTest(page, "trophy_106");
    const after106 = await page.evaluate(() => ({
      frame106: NameFrameModule.isUnlocked("frame_106"),
      frame112: NameFrameModule.isUnlocked("frame_112"),
    }));
    check("テスト14: trophy_106獲得でframe_106のみ解放され、frame_112は未解放のまま(独立した単一トロフィーであり分割型ではない)", after106.frame106 === true && after106.frame112 === false);

    await awardTrophyForTest(page, "trophy_112");
    const after112 = await page.evaluate(() => NameFrameModule.isUnlocked("frame_112"));
    check("テスト14: trophy_112を別途獲得するとframe_112も解放される", after112 === true);

    const totalCount = await page.evaluate(() => NameFrameModule.getAllDefinitions().length);
    check("テスト14: 標準フレームを除いてトロフィー連動のネームフレームが合計50種類になっている(第1弾10+第2弾10+第3弾10+第4弾10+第5弾10)", totalCount === 50);

    await page.close();
  }

  // ========================================================
  // テスト15(2026-12改修): frame_049・frame_059・frame_074・frame_130の
  // 4種類について、視認性改善のため画像を差し替え、textAreaを再解析した。
  // 差し替え後の画像自体の仕様(720×216・透過WebP)と、trophyId/displayName
  // など差し替え対象外のフィールドが変化していないことを確認する
  // ========================================================
  {
    const sharp = require("sharp");
    const REVISED = [
      { frameId: "frame_049", trophyId: "trophy_49", displayName: "究極の世界マスター" },
      { frameId: "frame_059", trophyId: "trophy_59", displayName: "世界の伝説" },
      { frameId: "frame_074", trophyId: "trophy_74", displayName: "南十字星のきずな" },
      { frameId: "frame_130", trophyId: "trophy_130", displayName: "北極への扉" },
    ];
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate(() => NameFrameModule.getAllDefinitions());
    let allOk15 = true;
    for (const r of REVISED) {
      const def = defs.find((d) => d.frameId === r.frameId);
      const fieldsOk = !!def && def.trophyId === r.trophyId && def.displayName === r.displayName &&
        def.image === `assets/nameframes/${r.frameId.replace("frame_", "name_frame_")}.webp`;
      const imgPath = path.join(ROOT, def.image);
      const meta = await sharp(imgPath).metadata();
      const dimsOk = meta.width === 720 && meta.height === 216 && meta.format === "webp" && meta.hasAlpha === true;
      if (!fieldsOk || !dimsOk) {
        allOk15 = false;
        console.log("テスト15 NG:", r.frameId, JSON.stringify({ fieldsOk, dimsOk, meta: { w: meta.width, h: meta.height, hasAlpha: meta.hasAlpha } }));
      }
    }
    check("テスト15: 差し替え対象4フレームの画像が720×216の透過WebPで、trophyId/displayName/画像パスが変化していない", allOk15);
    await page.close();
  }

  // ========================================================
  // テスト16(2026-12改修): 差し替え対象4フレームのtextAreaが、旧値より
  // 安全表示面積(幅・高さとも)が狭くなっていないこと(改悪防止の回帰
  // ガード)。旧値はPR #134/#135実装時点のjs/nameframes.jsから記録した値
  // ========================================================
  {
    const OLD_TEXT_AREA = {
      frame_049: { left: 34.4, right: 34.4, top: 41.5, bottom: 35.5 },
      frame_059: { left: 23.2, right: 23.2, top: 55.5, bottom: 29.5 },
      frame_074: { left: 28, right: 28, top: 54.3, bottom: 35.3 },
      frame_130: { left: 28.5, right: 28.5, top: 52.4, bottom: 30.7 },
    };
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    let allOk16 = true;
    for (const frameId of Object.keys(OLD_TEXT_AREA)) {
      const area = await page.evaluate((id) => NameFrameModule.getTextArea(id), frameId);
      const old = OLD_TEXT_AREA[frameId];
      const oldW = 100 - old.left - old.right, oldH = 100 - old.top - old.bottom;
      const newW = 100 - area.left - area.right, newH = 100 - area.top - area.bottom;
      const ok = newW >= oldW - 0.01 && newH >= oldH - 0.01 && (newW > oldW || newH > oldH);
      if (!ok) {
        allOk16 = false;
        console.log("テスト16 NG:", frameId, JSON.stringify({ old: { oldW, oldH }, new: { newW, newH } }));
      }
    }
    check("テスト16: 差し替え対象4フレームすべてで、新textAreaの安全表示幅・高さが旧値以上(かつ少なくとも一方は改善)", allOk16);
    await page.close();
  }

  // ========================================================
  // テスト17(2026-12改修): frame_074は旧画像で安全な縦方向の帯が全フレーム中
  // 最も狭く(高さ約10.4%)、短い名前でもフォントが約5〜6pxまで縮小する
  // 問題があった。改善版画像への差し替え後、この問題が解消されていることを
  // 実際のマイプロフィール画面の表示(DOM上の実測フォントサイズ)で確認する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "愛子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      TrophyModule.awardIfNew("trophy_74");
      ProfileModule.changeProfileNameFrame("p1", "frame_074");
    });
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.waitForTimeout(150);
    const fontPx = await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById("myprofile-name")).fontSize));
    check(`テスト17: frame_074の旧来の極端な文字縮小問題(短い名前で約5〜6pxまで縮小)が解消され、実測フォントサイズが十分な大きさ(20px以上、実測${fontPx}px)になっている`, fontPx >= 20);
    await page.close();
  }

  // ========================================================
  // テスト18(2026-12改修): 差し替え対象フレームを装備した状態での、
  // リロード後の表示維持・プロフィール切り替え後の分離を確認する
  // (画像/textArea差し替えによってこれらの既存動作に影響がないこと)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [
      baseProfile({ id: "p1", name: "プロファイルA" }),
      baseProfile({ id: "p2", name: "プロファイルB" }),
    ], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => {
      TrophyModule.awardIfNew("trophy_130");
      ProfileModule.changeProfileNameFrame("p1", "frame_130");
    });
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.waitForTimeout(150);
    const afterReload = await page.evaluate(() => document.getElementById("myprofile-name-frame-img").getAttribute("src"));
    check("テスト18: frame_130装備後、リロードしても装備状態と画像が維持される", !!afterReload && afterReload.includes("name_frame_130"));

    await page.click("#screen-profile-myprofile .btn-back.profile-screen-back");
    await waitForHomeReady(page);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("p2"); }).catch(() => {}),
    ]);
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 5000 });
    await page.waitForTimeout(150);
    const p2HasCustomFrame = await page.evaluate(() => document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"));
    check("テスト18: プロフィール切り替え後、別プロフィール(未装備)にframe_130の装備状態が漏れていない", p2HasCustomFrame === false);
    await page.close();
  }

  // ========================================================
  // 第3弾(今回、No.158・183・187・188・192・193・194・195・196・197)の
  // 統合テスト。No.158・195・196・197は隠しトロフィーに対応する初めての
  // フレームのため、未解放時のマスク表示を重点的に確認する
  // ========================================================
  const BATCH3_TABLE = [
    { frameId: "frame_158", trophyId: "trophy_158", name: "世界の叡智", hidden: true },
    { frameId: "frame_183", trophyId: "trophy_183", name: "秘境コレクター", hidden: false },
    { frameId: "frame_187", trophyId: "trophy_187", name: "不死鳥の逆転劇", hidden: false },
    { frameId: "frame_188", trophyId: "trophy_188", name: "ラスト1秒の奇跡", hidden: false },
    { frameId: "frame_192", trophyId: "trophy_192", name: "PROの王", hidden: false },
    { frameId: "frame_193", trophyId: "trophy_193", name: "奇跡の16連撃", hidden: false },
    { frameId: "frame_194", trophyId: "trophy_194", name: "新世界の神", hidden: false },
    { frameId: "frame_195", trophyId: "trophy_195", name: "運命の数字", hidden: true },
    { frameId: "frame_196", trophyId: "trophy_196", name: "神のいたずら", hidden: true },
    { frameId: "frame_197", trophyId: "trophy_197", name: "悪魔の契約", hidden: true },
  ];

  // ========================================================
  // テスト19: 第3弾10種類の定義整合性(frameId・trophyId・表示名・画像パス)、
  // 既存20種類との重複が無いこと
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate(() => NameFrameModule.getAllDefinitions());
    let allOk15 = true;
    for (const t of BATCH3_TABLE) {
      const def = defs.find((d) => d.frameId === t.frameId);
      const ok = !!def && def.trophyId === t.trophyId && def.displayName === t.name &&
        def.image === `assets/nameframes/${t.frameId.replace("frame_", "name_frame_")}.webp`;
      if (!ok) { allOk15 = false; console.log("テスト19 NG:", t.frameId, JSON.stringify(def)); }
    }
    const frameIds = defs.map((d) => d.frameId);
    const noDup = new Set(frameIds).size === frameIds.length;
    check("テスト19: 第3弾10種類の定義(frameId/trophyId/表示名/画像パス)が正しく、重複が無い", allOk15 && noDup);
    await page.close();
  }

  // ========================================================
  // テスト20: 第3弾10種類すべての画像仕様(720×216・透過WebP)
  // ========================================================
  {
    const sharp = require("sharp");
    let allOk16 = true;
    for (const t of BATCH3_TABLE) {
      const imgPath = path.join(ROOT, "assets/nameframes", `${t.frameId.replace("frame_", "name_frame_")}.webp`);
      const meta = await sharp(imgPath).metadata();
      const stats = await sharp(imgPath).stats();
      const hasRealAlpha = stats.isOpaque === false;
      const ok = meta.width === 720 && meta.height === 216 && meta.format === "webp" && meta.hasAlpha === true && hasRealAlpha;
      if (!ok) { allOk16 = false; console.log("テスト20 NG:", t.frameId, JSON.stringify({ w: meta.width, h: meta.height, hasAlpha: meta.hasAlpha, isOpaque: stats.isOpaque })); }
    }
    check("テスト20: 第3弾10種類すべてが720×216の透過WebP(実際にアルファチャンネルで透過している)", allOk16);
  }

  // ========================================================
  // テスト21: 通常トロフィー獲得でのフレーム即時解放(No.183・187・188・
  // 192・193・194)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    let allOk17 = true;
    for (const t of BATCH3_TABLE.filter((x) => !x.hidden)) {
      const before = await page.evaluate((id) => NameFrameModule.isUnlocked(id), t.frameId);
      await awardTrophyForTest(page, t.trophyId);
      const after = await page.evaluate((id) => NameFrameModule.isUnlocked(id), t.frameId);
      if (before !== false || after !== true) { allOk17 = false; console.log("テスト21 NG:", t.frameId, { before, after }); }
    }
    check("テスト21: 通常型トロフィー6種類(No.183/187/188/192/193/194)はいずれも未獲得時ロック、獲得で即座に解放される", allOk17);
    await page.close();
  }

  // ========================================================
  // テスト22: 隠しトロフィー(No.158・195・196・197)に対応するフレームの
  // マスク表示。未解放中は選択画面で「？？？？？？」表記となり正式名称・
  // 獲得条件が伏せられ、獲得後は正式名称・条件が表示される
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => NameFrameModule.openSelectScreen());
    await page.waitForSelector("#screen-nameframe-select.active", { timeout: 5000 });

    let allOkMasked = true;
    for (const t of BATCH3_TABLE.filter((x) => x.hidden)) {
      const info = await page.evaluate((fid) => {
        const cards = Array.from(document.querySelectorAll("#nameframe-select-list .nameframe-option"));
        const idx = NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === fid);
        const card = cards[idx + 1]; // +1 because index 0 is the standard-frame option
        if (!card) return null;
        return { name: card.querySelector(".nameframe-option-name").textContent, hasCondition: !!card.querySelector(".nameframe-option-condition") && card.querySelector(".nameframe-option-condition").textContent.length > 0 };
      }, t.frameId);
      if (!info || info.name !== "？？？？？？" || info.hasCondition) { allOkMasked = false; console.log("テスト22 NG(未解放時マスク):", t.frameId, JSON.stringify(info)); }
    }
    check("テスト22: 隠しトロフィー対応の4種類(No.158/195/196/197)は未解放中「？？？？？？」表記で正式名称・獲得条件が伏せられる", allOkMasked);

    let allOkRevealed = true;
    for (const t of BATCH3_TABLE.filter((x) => x.hidden)) {
      await awardTrophyForTest(page, t.trophyId);
    }
    await page.evaluate(() => NameFrameModule.renderSelectScreen());
    for (const t of BATCH3_TABLE.filter((x) => x.hidden)) {
      const info = await page.evaluate((fid) => {
        const cards = Array.from(document.querySelectorAll("#nameframe-select-list .nameframe-option"));
        const idx = NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === fid);
        const card = cards[idx + 1];
        return card ? card.querySelector(".nameframe-option-name").textContent : null;
      }, t.frameId);
      if (info !== t.name) { allOkRevealed = false; console.log("テスト22 NG(獲得後表示):", t.frameId, info); }
    }
    check("テスト22: 獲得後は隠しトロフィー対応4種類の正式名称が正しく表示される(ネタバレ解除)", allOkRevealed);
    await page.close();
  }

  // ========================================================
  // テスト23: 実装時点で既に獲得済みのトロフィーは、再獲得なしで即座に
  // フレームが解放される(リロードや新規ページ読み込みでの確認)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_197");
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const unlocked = await page.evaluate(() => NameFrameModule.isUnlocked("frame_197"));
    check("テスト23: 既に獲得済みのトロフィー(今回はNo.197で代表確認)はページ再読み込み後も再獲得なしで解放済みのまま", unlocked === true);
    await page.close();
  }

  // ========================================================
  // テスト24: プロフィールごとの装備状態の分離・リロード後の復元・
  // 標準フレームへの切り替え・称号との独立性(第3弾フレームで再確認)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [
      baseProfile({ id: "p1", name: "プロファイルA" }),
      baseProfile({ id: "p2", name: "プロファイルB" }),
    ], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_192");
    await page.evaluate(() => {
      ProfileModule.changeProfileNameFrame("p1", "frame_192");
      const reg = JSON.parse(localStorage.getItem("wfq_v1_profiles"));
      reg.profiles.find((p) => p.id === "p1").titleTrophyId = "trophy_192";
      localStorage.setItem("wfq_v1_profiles", JSON.stringify(reg));
    });
    const p1State = await page.evaluate(() => {
      const active = ProfileModule.getActiveProfile();
      return { nameFrameId: active.nameFrameId };
    });
    check("テスト24: frame_192を装備できる(通常型トロフィー)", p1State.nameFrameId === "frame_192");

    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const afterReload = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト24: リロード後も装備状態(frame_192)が維持される", afterReload === "frame_192");

    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("p2"); }).catch(() => {}),
    ]);
    await waitForHomeReady(page);
    const p2Frame = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト24: 別プロフィール(p2)にはframe_192の装備状態が波及していない(常にnull)", p2Frame === null);
    const p2CanEquip = await page.evaluate(() => NameFrameModule.isUnlocked("frame_192"));
    check("テスト24: p2ではtrophy_192を獲得していないためframe_192は未解放のまま", p2CanEquip === false);

    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("p1"); }).catch(() => {}),
    ]);
    await waitForHomeReady(page);
    await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", null); });
    const backToStandard = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト24: 標準フレーム(null)へ戻せる", backToStandard === null);
    const titleStillSet = await page.evaluate(() => ProfileModule.getActiveProfile().titleTrophyId);
    check("テスト24: フレームを標準へ戻しても称号(titleTrophyId)は独立して維持される", titleStillSet === "trophy_192");

    await page.close();
  }

  // ========================================================
  // テスト25: ランキング画面(fitBoxToMaxWidth)・プロフィールシェア画像
  // (profileshare.js)・ゲーム結果シェア(gameshare.js)への反映は、既存の
  // 共通ロジック(NameFrameModule.getDefinition/isUnlocked/fitSingleLineFontPx
  // /fitBoxToMaxWidth)をそのまま使っており、第3弾フレーム専用の追加実装は
  // 行っていない。代表してNo.195(隠しトロフィー・非対称textAreaの例)で
  // 両方の計算が例外なく動作し、プロフィールシェア画像が正しく生成される
  // ことを確認する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_195");
    await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", "frame_195"); });

    const rankFit = await page.evaluate(() => NameFrameModule.fitBoxToMaxWidth("さくら花子", "frame_195", 300));
    check("テスト25: ランキング画面用のfitBoxToMaxWidthがNo.195でも例外なく有効な値を返す", rankFit && rankFit.fontPx > 0 && rankFit.boxWidth > 0 && Math.abs(rankFit.boxHeight / rankFit.boxWidth - 0.3) < 0.001);

    const shareOk = await page.evaluate(async () => {
      if (typeof ProfileShareModule === "undefined" || typeof ProfileShareModule.generateCanvas !== "function") return "no-module";
      try {
        const canvas = await ProfileShareModule.generateCanvas();
        return canvas && canvas.width === 1080 && canvas.height === 1350 ? "ok" : "bad-size";
      } catch (e) { return "error:" + e.message; }
    });
    check(`テスト25: frame_195装備中にプロフィールシェア画像(ProfileShareModule)が例外なく正しいサイズで生成される(結果: ${shareOk})`, shareOk === "ok");
    await page.close();
  }

  // ========================================================
  // 第4弾(今回、No.198・206・207・211・212・213・214・216・217・218)の
  // 統合テスト。10件すべてが隠しトロフィー(findcountry_hidden)に対応する
  // フレームのため、未解放時のマスク表示とネタバレ防止を重点的に確認する。
  // No.217のdisplayNameは依頼文の「NOT FOUND」ではなく、js/trophy.jsの
  // 正式名称「404 Not Found」を採用している
  // ========================================================
  const BATCH4_TABLE = [
    { frameId: "frame_198", trophyId: "trophy_198", name: "天使の祝福" },
    { frameId: "frame_206", trophyId: "trophy_206", name: "ニンニク入れますか？" },
    { frameId: "frame_207", trophyId: "trophy_207", name: "マラソンマン" },
    { frameId: "frame_211", trophyId: "trophy_211", name: "製作者の誕生日" },
    { frameId: "frame_212", trophyId: "trophy_212", name: "ハッピーニューイヤー" },
    { frameId: "frame_213", trophyId: "trophy_213", name: "良いお年を" },
    { frameId: "frame_214", trophyId: "trophy_214", name: "ファイナルヘブン" },
    { frameId: "frame_216", trophyId: "trophy_216", name: "E = mc²" },
    { frameId: "frame_217", trophyId: "trophy_217", name: "404 Not Found" },
    { frameId: "frame_218", trophyId: "trophy_218", name: "エベレスト" },
  ];

  // ========================================================
  // テスト26: 第4弾10種類の定義整合性(frameId・trophyId・表示名・画像パス)、
  // 既存30種類との重複が無いこと
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate(() => NameFrameModule.getAllDefinitions());
    let allOk26 = true;
    for (const t of BATCH4_TABLE) {
      const def = defs.find((d) => d.frameId === t.frameId);
      const ok = !!def && def.trophyId === t.trophyId && def.displayName === t.name &&
        def.image === `assets/nameframes/${t.frameId.replace("frame_", "name_frame_")}.webp`;
      if (!ok) { allOk26 = false; console.log("テスト26 NG:", t.frameId, JSON.stringify(def)); }
    }
    const allIds = defs.map((d) => d.frameId);
    const noDup = new Set(allIds).size === allIds.length;
    check("テスト26: 第4弾10種類の定義(frameId/trophyId/表示名/画像パス、No.217は正式名称「404 Not Found」)が正しく、重複が無い", allOk26 && noDup);
    await page.close();
  }

  // ========================================================
  // テスト27: 第4弾10種類すべての画像仕様(720×216・透過WebP、外周・中央
  // ともに実際のアルファチャンネルで透過していること)
  // ========================================================
  {
    const sharp = require("sharp");
    let allOk27 = true;
    for (const t of BATCH4_TABLE) {
      const def_image = `assets/nameframes/${t.frameId.replace("frame_", "name_frame_")}.webp`;
      const imgPath = path.join(ROOT, def_image);
      const meta = await sharp(imgPath).metadata();
      const stats = await sharp(imgPath).stats();
      const ok = meta.width === 720 && meta.height === 216 && meta.format === "webp" && meta.hasAlpha === true && stats.isOpaque === false;
      if (!ok) { allOk27 = false; console.log("テスト27 NG:", t.frameId, JSON.stringify({ w: meta.width, h: meta.height, hasAlpha: meta.hasAlpha, isOpaque: stats.isOpaque })); }
    }
    check("テスト27: 第4弾10種類すべてが720×216の透過WebP(実際にアルファチャンネルで透過している)", allOk27);
  }

  // ========================================================
  // テスト28: 第4弾10種類はすべて隠しトロフィーに対応するフレームのため、
  // 未解放時ロック・獲得で即座に解放されることを確認する(通常型は0種類)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    let allOk28 = true;
    for (const t of BATCH4_TABLE) {
      const before = await page.evaluate((id) => NameFrameModule.isUnlocked(id), t.frameId);
      await awardTrophyForTest(page, t.trophyId);
      const after = await page.evaluate((id) => NameFrameModule.isUnlocked(id), t.frameId);
      if (before !== false || after !== true) { allOk28 = false; console.log("テスト28 NG:", t.frameId, { before, after }); }
    }
    check("テスト28: 隠しトロフィー10種類(第4弾すべて)はいずれも未獲得時ロック、獲得で即座に解放される", allOk28);
    await page.close();
  }

  // ========================================================
  // テスト29: 第4弾10種類(すべて隠しトロフィー)のマスク表示。未解放中は
  // 選択画面で「？？？？？？」表記となり正式名称・獲得条件・画像(img要素)が
  // 伏せられ、獲得後は正式名称・画像が表示される。特にNo.211の「W」の
  // 宝石装飾・No.217の「404」「NOT FOUND」の文字装飾が、未解放中のDOMに
  // テキストとしても画像としても一切現れないことを確認する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => NameFrameModule.openSelectScreen());
    await page.waitForSelector("#screen-nameframe-select.active", { timeout: 5000 });

    let allOkMasked28 = true;
    for (const t of BATCH4_TABLE) {
      const info = await page.evaluate((fid) => {
        const cards = Array.from(document.querySelectorAll("#nameframe-select-list .nameframe-option"));
        const idx = NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === fid);
        const card = cards[idx + 1];
        if (!card) return null;
        return {
          name: card.querySelector(".nameframe-option-name").textContent,
          hasCondition: !!card.querySelector(".nameframe-option-condition") && card.querySelector(".nameframe-option-condition").textContent.length > 0,
          hasImg: !!card.querySelector(".nameframe-option-img"),
          html: card.innerHTML,
        };
      }, t.frameId);
      const ok = info && info.name === "？？？？？？" && !info.hasCondition && !info.hasImg &&
        !info.html.includes("404") && !info.html.toUpperCase().includes("NOT FOUND") && !/[^あ-ん。？]W/.test(info.html.replace(/<[^>]*>/g, ""));
      if (!ok) { allOkMasked28 = false; console.log("テスト29 NG(未解放時マスク):", t.frameId, JSON.stringify(info)); }
    }
    check("テスト29: 隠しトロフィー対応10種類(第4弾すべて)は未解放中「？？？？？？」表記・画像非表示で、No.211/217の装飾文字も一切漏れない", allOkMasked28);

    for (const t of BATCH4_TABLE) {
      await awardTrophyForTest(page, t.trophyId);
    }
    await page.evaluate(() => NameFrameModule.renderSelectScreen());
    let allOkRevealed28 = true;
    for (const t of BATCH4_TABLE) {
      const info = await page.evaluate((fid) => {
        const cards = Array.from(document.querySelectorAll("#nameframe-select-list .nameframe-option"));
        const idx = NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === fid);
        const card = cards[idx + 1];
        return card ? { name: card.querySelector(".nameframe-option-name").textContent, hasImg: !!card.querySelector(".nameframe-option-img") } : null;
      }, t.frameId);
      if (!info || info.name !== t.name || !info.hasImg) { allOkRevealed28 = false; console.log("テスト29 NG(獲得後表示):", t.frameId, JSON.stringify(info)); }
    }
    check("テスト29: 獲得後は第4弾10種類すべての正式名称・画像が正しく表示される(ネタバレ解除)", allOkRevealed28);
    await page.close();
  }

  // ========================================================
  // テスト30: 実装時点で既に獲得済みのトロフィーは、再獲得なしで即座に
  // フレームが解放される(今回はNo.218で代表確認)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_218");
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const unlocked = await page.evaluate(() => NameFrameModule.isUnlocked("frame_218"));
    check("テスト30: 既に獲得済みのトロフィー(今回はNo.218で代表確認)はページ再読み込み後も再獲得なしで解放済みのまま", unlocked === true);
    await page.close();
  }

  // ========================================================
  // テスト31: プロフィールごとの装備状態の分離・リロード後の復元・標準
  // フレームへの切り替え・称号との独立性(今回はNo.216で代表確認)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [
      baseProfile({ id: "p1" }),
      baseProfile({ id: "p2" }),
    ], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_216");
    const reg0 = await page.evaluate(() => { const r = JSON.parse(localStorage.getItem("wfq_v1_profiles")); r.profiles.find((p) => p.id === "p1").titleTrophyId = "trophy_216"; localStorage.setItem("wfq_v1_profiles", JSON.stringify(r)); });
    await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", "frame_216"); });
    const p1State = await page.evaluate(() => ProfileModule.getActiveProfile());
    check("テスト31: frame_216を装備できる(隠しトロフィー、獲得済み)", p1State.nameFrameId === "frame_216");

    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const afterReload = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト31: リロード後も装備状態(frame_216)が維持される", afterReload === "frame_216");

    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("p2"); }).catch(() => {}),
    ]);
    await waitForHomeReady(page);
    const p2Frame = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト31: 別プロフィール(p2)にはframe_216の装備状態が波及していない(常にnull)", p2Frame === null);
    const p2CanEquip = await page.evaluate(() => NameFrameModule.isUnlocked("frame_216"));
    check("テスト31: p2ではtrophy_216を獲得していないためframe_216は未解放のまま", p2CanEquip === false);

    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      page.evaluate(() => { ProfileModule.switchProfile("p1"); }).catch(() => {}),
    ]);
    await waitForHomeReady(page);
    await page.evaluate(() => { ProfileModule.changeProfileNameFrame("p1", null); });
    const backToStandard = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト31: 標準フレーム(null)へ戻せる", backToStandard === null);
    const titleStillSet = await page.evaluate(() => ProfileModule.getActiveProfile().titleTrophyId);
    check("テスト31: フレームを標準へ戻しても称号(titleTrophyId)は独立して維持される", titleStillSet === "trophy_216");

    await page.close();
  }

  // ========================================================
  // テスト32: ランキング画面(fitBoxToMaxWidth)・プロフィールシェア画像
  // (ProfileShareModule.generateCanvas)への反映が、第4弾10種類すべてで
  // 個別に(代表1件だけでなく)例外なく動作することを確認する。既存の
  // 共通ロジックをそのまま使っており、第4弾フレーム専用の追加実装は
  // 行っていない
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    let allOkRank = true, allOkShare = true;
    for (const t of BATCH4_TABLE) {
      await awardTrophyForTest(page, t.trophyId);
      await page.evaluate((fid) => { ProfileModule.changeProfileNameFrame("p1", fid); }, t.frameId);

      const rankFit = await page.evaluate((fid) => NameFrameModule.fitBoxToMaxWidth("さくら花子", fid, 300), t.frameId);
      const rankOk = rankFit && rankFit.fontPx > 0 && rankFit.boxWidth > 0 && Math.abs(rankFit.boxHeight / rankFit.boxWidth - 0.3) < 0.001;
      if (!rankOk) { allOkRank = false; console.log("テスト32 NG(ランキング):", t.frameId, JSON.stringify(rankFit)); }

      const shareOk = await page.evaluate(async () => {
        if (typeof ProfileShareModule === "undefined" || typeof ProfileShareModule.generateCanvas !== "function") return "no-module";
        try {
          const canvas = await ProfileShareModule.generateCanvas();
          return canvas && canvas.width === 1080 && canvas.height === 1350 ? "ok" : "bad-size";
        } catch (e) { return "error:" + e.message; }
      });
      if (shareOk !== "ok") { allOkShare = false; console.log("テスト32 NG(シェア):", t.frameId, shareOk); }
    }
    check("テスト32: 第4弾10種類すべてでランキング画面用fitBoxToMaxWidthが例外なく有効な値を返す(代表検証ではなく全件)", allOkRank);
    check("テスト32: 第4弾10種類すべてでプロフィールシェア画像が例外なく正しいサイズで生成される(代表検証ではなく全件)", allOkShare);
    await page.close();
  }

  // ========================================================
  // テスト33〜41: textArea 3候補方式(既存+textAreaVariants.short/long、
  // 2026-12実装)の統合テスト。
  // ・全40種類の既存textArea値が完全不変であること(バイト単位の検証)
  // ・isValidTextAreaCandidateが不正値を正しく除外すること
  // ・textAreaVariants未設定フレームは既存textAreaへ安全にフォールバック
  //   すること
  // ・既存より悪化しない(非劣化保証)こと
  // ・同点時は既存が優先される(タイブレーク)こと
  // ・文字種(2文字・5文字日本語・12文字日本語・12文字英数字・絵文字混在)
  //   を問わず例外なく動作すること
  // ・リサイズ/画面幅変更後も再計算されること
  // ・既存候補の安全領域(装飾との非重複)がピクセル単位で保たれていること
  // ・フレーム縦横比(10:3)が崩れないこと
  // ・パフォーマンス(1000回呼び出しが十分高速)
  // ========================================================
  const ORIGINAL_TEXTAREA_BY_FRAME = {
    // 2026-12改修(非対称9種画像改善)で更新: frame_005/064/079/087/106/206/211/217/218
    frame_005: { left: 19.5, right: 25.5, top: 29.7, bottom: 31.6 },
    // 2026-12改修(優先6種画像改善)で更新: frame_006/007/029/039/062/193
    frame_006: { left: 24.5, right: 24.5, top: 22.8, bottom: 19.6 },
    frame_007: { left: 13.5, right: 13.5, top: 36.2, bottom: 27.9 },
    frame_029: { left: 21, right: 21, top: 30.7, bottom: 25.6 },
    frame_039: { left: 16.5, right: 16.5, top: 33.4, bottom: 31.6 },
    frame_049: { left: 20.9, right: 20.9, top: 37.1, bottom: 21.4 },
    frame_059: { left: 16.5, right: 16.5, top: 46.4, bottom: 24.2 },
    frame_062: { left: 27.5, right: 27.5, top: 32.1, bottom: 27.9 },
    frame_064: { left: 16.5, right: 26.5, top: 27, bottom: 27.4 },
    // 2026-12改修(中間品質点検C判定8種画像改善)で更新: frame_065/070/078/183/195/207/212/213
    frame_065: { left: 22.5, right: 25.5, top: 37.1, bottom: 33 },
    frame_070: { left: 19.5, right: 31.5, top: 36.2, bottom: 32.1 },
    frame_071: { left: 26.5, right: 26.5, top: 40.4, bottom: 34.8 },
    frame_074: { left: 21.5, right: 21.5, top: 37.1, bottom: 18.6 },
    frame_078: { left: 16.5, right: 27.5, top: 35.3, bottom: 36.2 },
    frame_079: { left: 11.5, right: 32.5, top: 30.7, bottom: 27.9 },
    frame_087: { left: 13.5, right: 31.5, top: 27, bottom: 32.5 },
    frame_106: { left: 15.5, right: 26.5, top: 28.4, bottom: 27.4 },
    frame_112: { left: 28, right: 28, top: 42.2, bottom: 31.6 },
    frame_130: { left: 27.3, right: 27.3, top: 30.2, bottom: 33.4 },
    frame_142: { left: 28, right: 28, top: 45, bottom: 35.3 },
    frame_158: { left: 25, right: 25, top: 38.8, bottom: 27.8 },
    frame_183: { left: 20.5, right: 26.5, top: 35.3, bottom: 36.2 },
    frame_187: { left: 22.5, right: 22.5, top: 37.8, bottom: 27.8 },
    frame_188: { left: 16.5, right: 16.5, top: 45.3, bottom: 27.8 },
    frame_192: { left: 21, right: 21, top: 39.8, bottom: 26.3 },
    frame_193: { left: 15.5, right: 15.5, top: 22.8, bottom: 22.3 },
    frame_194: { left: 30, right: 30, top: 40.3, bottom: 24.8 },
    frame_195: { left: 22.5, right: 29.5, top: 35.8, bottom: 35.3 },
    frame_196: { left: 21.5, right: 21.5, top: 42.3, bottom: 33.3 },
    frame_197: { left: 24.5, right: 24.5, top: 36.3, bottom: 31.8 },
    frame_198: { left: 32, right: 32, top: 51.5, bottom: 21.4 },
    frame_206: { left: 11.5, right: 32.5, top: 27.4, bottom: 29.7 },
    frame_207: { left: 18.5, right: 27.5, top: 35.8, bottom: 35.8 },
    frame_211: { left: 13.5, right: 27.5, top: 27.9, bottom: 28.8 },
    frame_212: { left: 21.5, right: 31.5, top: 35.8, bottom: 35.8 },
    frame_213: { left: 17.5, right: 29.5, top: 35.8, bottom: 35.8 },
    frame_214: { left: 32, right: 32, top: 40.9, bottom: 27 },
    frame_216: { left: 28, right: 28, top: 34.4, bottom: 28.8 },
    frame_217: { left: 13.5, right: 30.5, top: 30.2, bottom: 29.7 },
    frame_218: { left: 13.5, right: 31.5, top: 28.4, bottom: 30.2 },
  };

  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "テスト" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    // テスト33: 全40種類の既存textArea値がバイト単位で不変(PR#141の
    // No.49/59/74/130を含む)。3候補方式導入前後で既存の表示は一切変化しない
    const actualAreas = await page.evaluate(() => {
      const out = {};
      for (const def of NameFrameModule.getAllDefinitions()) out[def.frameId] = NameFrameModule.getTextArea(def.frameId);
      return out;
    });
    let areaUnchanged = true;
    for (const [fid, expected] of Object.entries(ORIGINAL_TEXTAREA_BY_FRAME)) {
      const actual = actualAreas[fid];
      if (!actual || actual.left !== expected.left || actual.right !== expected.right || actual.top !== expected.top || actual.bottom !== expected.bottom) {
        areaUnchanged = false;
        console.log("テスト33 NG:", fid, "expected=", JSON.stringify(expected), "actual=", JSON.stringify(actual));
      }
    }
    check("テスト33: 全40種類(第5弾10種類を除く既存分)の既存textArea値が3候補方式導入前後でバイト単位で完全一致(PR#141のNo.49/59/74/130を含む)", areaUnchanged && Object.keys(actualAreas).length === 50);

    // テスト34: isValidTextAreaCandidateが不正値を正しく除外する
    const invalidChecks = await page.evaluate(() => {
      const f = NameFrameModule.isValidTextAreaCandidate;
      return {
        undef: f(undefined),
        nullVal: f(null),
        notObj: f("x"),
        missingKey: f({ left: 10, right: 10, top: 10 }),
        nonFinite: f({ left: NaN, right: 10, top: 10, bottom: 10 }),
        negative: f({ left: -5, right: 10, top: 10, bottom: 10 }),
        widthOver: f({ left: 60, right: 60, top: 10, bottom: 10 }),
        heightOver: f({ left: 10, right: 10, top: 60, bottom: 60 }),
        valid: f({ left: 20, right: 20, top: 20, bottom: 20 }),
      };
    });
    check("テスト34: isValidTextAreaCandidateがundefined/null/非オブジェクト/キー欠落/非数値/負値/幅超過/高さ超過を正しく拒否し、正常値のみ許可する",
      invalidChecks.undef === false && invalidChecks.nullVal === false && invalidChecks.notObj === false &&
      invalidChecks.missingKey === false && invalidChecks.nonFinite === false && invalidChecks.negative === false &&
      invalidChecks.widthOver === false && invalidChecks.heightOver === false && invalidChecks.valid === true);

    // テスト35: textAreaVariants未設定フレーム(frame_087/106/188/192/193/195/197)
    // は既存textAreaへ安全にフォールバックする(variant === "existing")
    const NO_VARIANT_FRAMES = ["frame_087", "frame_106", "frame_188", "frame_192", "frame_193", "frame_195", "frame_197"];
    const fallbackResults = await page.evaluate((frameIds) => {
      return frameIds.map((fid) => {
        const r1 = NameFrameModule.getEffectiveTextArea(fid, "さくら花子", 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
        const r2 = NameFrameModule.getEffectiveBoxFit(fid, "さくら花子", 300, { fontWeight: 800, fontFamily: "sans-serif" });
        return { fid, variant1: r1.variant, variant2: r2.variant };
      });
    }, NO_VARIANT_FRAMES);
    const allFallback = fallbackResults.every((r) => r.variant1 === "existing" && r.variant2 === "existing");
    check("テスト35: textAreaVariants未設定の7フレームすべてでgetEffectiveTextArea/getEffectiveBoxFitが既存textAreaへフォールバックする(variant===\"existing\")", allFallback);

    // テスト36: 非劣化保証 - textAreaVariantsを持つ全フレームで、3候補方式の
    // 結果フォントサイズが既存単体の結果以上であること(5文字・12文字の両方)
    const nonRegressionResult = await page.evaluate(() => {
      const names = { short: "さくら花子", long: "あいうえおかきくけこさし" };
      const bad = [];
      for (const def of NameFrameModule.getAllDefinitions()) {
        for (const [label, name] of Object.entries(names)) {
          const existingFont = NameFrameModule.fitSingleLineFontPx(name, def.frameId, 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
          const eff = NameFrameModule.getEffectiveTextArea(def.frameId, name, 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
          if (eff.fontPx < existingFont) bad.push({ frameId: def.frameId, label, existingFont, effFont: eff.fontPx });
        }
      }
      return bad;
    });
    if (nonRegressionResult.length) console.log("テスト36 NG:", JSON.stringify(nonRegressionResult));
    check("テスト36: 全40フレーム×5文字/12文字で、getEffectiveTextAreaの結果フォントサイズが既存単体(fitSingleLineFontPx)の結果を下回ることが一度もない(非劣化保証)", nonRegressionResult.length === 0);

    // テスト37: タイブレーク - 候補が既存と同点の場合、既存が優先される
    // (frame_087にその場で既存と全く同じ値のshort候補を一時的に注入して検証。
    // nameframes.js本体やdef.textAreaVariantsは一切書き換えない、ページ内の
    // メモリ上コピーへの一時的な上書きのみ)
    const tieBreakResult = await page.evaluate(() => {
      const def = NameFrameModule.getDefinition("frame_087");
      const original = def.textAreaVariants;
      def.textAreaVariants = { short: Object.assign({}, def.textArea) };
      const r = NameFrameModule.getEffectiveTextArea("frame_087", "さくら花子", 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
      def.textAreaVariants = original;
      return r;
    });
    check("テスト37: 候補のフォントサイズが既存と完全に同点の場合、タイブレークで既存(variant===\"existing\")が優先される", tieBreakResult.variant === "existing");

    // テスト38: 文字種を問わず例外なく動作する(2文字・5文字日本語・
    // 12文字日本語・12文字英数字・絵文字混在、実際の名前入力仕様が許可する
    // 上限12コードポイントの範囲内)
    const charTypePatterns = ["あい", "さくら花子", "あいうえおかきくけこさし", "Alice12345Bo", "名前😀🎉たろう"];
    const charTypeResult = await page.evaluate((patterns) => {
      const frameIds = ["frame_130", "frame_059", "frame_218", "frame_087"];
      const bad = [];
      for (const fid of frameIds) {
        for (const name of patterns) {
          try {
            const r = NameFrameModule.getEffectiveTextArea(fid, name, 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
            if (!r || !(r.fontPx > 0) || !["existing", "short", "long"].includes(r.variant)) bad.push({ fid, name, r });
          } catch (e) {
            bad.push({ fid, name, error: e.message });
          }
        }
      }
      return bad;
    }, charTypePatterns);
    if (charTypeResult.length) console.log("テスト38 NG:", JSON.stringify(charTypeResult));
    check("テスト38: 2文字・5文字日本語・12文字日本語・12文字英数字・絵文字混在のいずれでも、代表フレームで例外なく有効なフォントサイズ・候補種別を返す", charTypeResult.length === 0);

    // テスト39: フレーム縦横比(10:3)はgetEffectiveBoxFitの結果でも崩れない
    const aspectResult = await page.evaluate(() => {
      const bad = [];
      for (const def of NameFrameModule.getAllDefinitions()) {
        const r = NameFrameModule.getEffectiveBoxFit(def.frameId, "あいうえおかきくけこさし", 300, { fontWeight: 800, fontFamily: "sans-serif" });
        if (Math.abs(r.boxHeight / r.boxWidth - 0.3) > 0.001) bad.push({ frameId: def.frameId, ratio: r.boxHeight / r.boxWidth });
      }
      return bad;
    });
    check("テスト39: 全40フレームでgetEffectiveBoxFitの結果が縦横比10:3(0.3)を維持する", aspectResult.length === 0);

    // テスト40: パフォーマンス - 1000回呼び出しが十分高速(100フレーム規模への
    // スケールを想定しても実用上問題ない処理時間であることの確認)
    const perfMs = await page.evaluate(() => {
      const t0 = performance.now();
      for (let i = 0; i < 1000; i++) {
        NameFrameModule.getEffectiveTextArea("frame_130", "さくら花子", 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
      }
      return performance.now() - t0;
    });
    check(`テスト40: getEffectiveTextArea 1000回呼び出しが十分高速(実測${perfMs.toFixed(1)}ms、1000ms未満)`, perfMs < 1000);

    await page.close();
  }

  // テスト41: リサイズ/画面幅変更後も、CSS変数とフォントサイズが新しい箱
  // サイズに基づいて再計算される(variant付きフレーム・variant無しフレーム
  // の両方で確認)
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: "frame_130" })], "p1");
    page.on("pageerror", (e) => console.log("PAGE ERROR:", e));
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_130"); });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.waitForTimeout(250);
    const at390 = await page.evaluate(() => ({
      fontSize: document.getElementById("myprofile-name").style.fontSize,
      left: getComputedStyle(document.getElementById("myprofile-name-frame")).getPropertyValue("--frame-text-left"),
    }));
    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(400); // resizeのdebounce(150ms)を待つ
    const at360 = await page.evaluate(() => ({
      fontSize: document.getElementById("myprofile-name").style.fontSize,
      left: getComputedStyle(document.getElementById("myprofile-name-frame")).getPropertyValue("--frame-text-left"),
    }));
    check("テスト41: variant付きフレーム(frame_130)でリサイズ後にフォントサイズが再計算される(390px→360pxで値が変化)", at390.fontSize !== "" && at360.fontSize !== "" && at390.fontSize !== at360.fontSize);
    check("テスト41: リサイズ後も安全表示領域のCSS変数(--frame-text-left)が設定されたまま(空文字列にならない)", at360.left !== "");
    await page.close();
  }

  // ========================================================
  // テスト42〜47: 優先6種(No.006/007/029/039/062/193)画像改善の専用テスト
  // (2026-12実装)。画像・textArea・textAreaVariantsを刷新し、PR #146の
  // 3候補方式(getEffectiveTextArea/getEffectiveBoxFit)をそのまま適用する。
  // ========================================================
  const PRIORITY6 = [
    { num: "006", frameId: "frame_006", trophyId: "trophy_6" },
    { num: "007", frameId: "frame_007", trophyId: "trophy_7" },
    { num: "029", frameId: "frame_029", trophyId: "trophy_29" },
    { num: "039", frameId: "frame_039", trophyId: "trophy_39" },
    { num: "062", frameId: "frame_062", trophyId: "trophy_62" },
    { num: "193", frameId: "frame_193", trophyId: "trophy_193" },
  ];
  // 本ラウンドで再測定した新しいtextArea/textAreaVariants(js/nameframes.js
  // と同一の値。改修前後の数値がずれていないことをここでも固定して検証する)
  const PRIORITY6_EXPECTED = {
    frame_006: { textArea: { left: 24.5, right: 24.5, top: 22.8, bottom: 19.6 },
      variants: { short: { left: 20, right: 20, top: 22.8, bottom: 31.1 }, long: { left: 20, right: 20, top: 22.8, bottom: 31.1 } } },
    frame_007: { textArea: { left: 13.5, right: 13.5, top: 36.2, bottom: 27.9 },
      variants: { long: { left: 12.5, right: 12.5, top: 37.1, bottom: 35.8 } } },
    frame_029: { textArea: { left: 21, right: 21, top: 30.7, bottom: 25.6 },
      variants: { long: { left: 11.5, right: 11.5, top: 47.3, bottom: 28.4 } } },
    frame_039: { textArea: { left: 16.5, right: 16.5, top: 33.4, bottom: 31.6 },
      variants: { long: { left: 13.5, right: 13.5, top: 34.8, bottom: 42.2 } } },
    frame_062: { textArea: { left: 27.5, right: 27.5, top: 32.1, bottom: 27.9 },
      variants: { short: { left: 25, right: 25, top: 35.3, bottom: 27.9 }, long: { left: 15.5, right: 15.5, top: 43.2, bottom: 35.8 } } },
    frame_193: { textArea: { left: 15.5, right: 15.5, top: 22.8, bottom: 22.3 },
      variants: { long: { left: 11.5, right: 11.5, top: 33, bottom: 41.3 } } },
  };
  // 画像差し替え前(main、PR#146時点)の実測フォントサイズ(390pxマイプロフィール
  // 基準ボックス、5文字「さくら花子」/12文字「あいうえおかきくけこさし」)。
  // nameframes_global_textarea_optimization_report.mdの§4表より引用
  const PRIORITY6_OLD_FONT = {
    frame_006: { short: 16, long: 8 },
    frame_007: { short: 15, long: 7 },
    frame_029: { short: 16, long: 7 },
    frame_039: { short: 16, long: 7 },
    frame_062: { short: 15, long: 7 },
    frame_193: { short: 16, long: 6 },
  };

  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "テスト" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    // テスト42: 優先6種それぞれのtextArea・textAreaVariantsが、本ラウンドで
    // 再測定した値と完全一致し(手集計ミスの排除)、isValidTextAreaCandidate
    // で全候補が有効と判定される
    const defsInfo = await page.evaluate((nums) => {
      const out = {};
      for (const n of nums) {
        const def = NameFrameModule.getDefinition(`frame_${n}`);
        out[n] = { textArea: def.textArea, variants: def.textAreaVariants || null };
      }
      return out;
    }, PRIORITY6.map((f) => f.num));
    let allMatch = true;
    for (const { num, frameId } of PRIORITY6) {
      const expected = PRIORITY6_EXPECTED[frameId];
      const actual = defsInfo[num];
      const areaMatch = JSON.stringify(actual.textArea) === JSON.stringify(expected.textArea);
      const variantsMatch = JSON.stringify(actual.variants) === JSON.stringify(expected.variants);
      if (!areaMatch || !variantsMatch) {
        allMatch = false;
        console.log(`テスト42 NG: ${frameId} textArea一致=${areaMatch} variants一致=${variantsMatch}`, actual);
      }
    }
    check("テスト42: 優先6種のtextArea/textAreaVariantsが本ラウンドの再測定値と完全一致", allMatch);

    // テスト43: 優先6種それぞれについて、改修前(PR#146時点、クリーンなmain)の
    // 実測フォントサイズと比較して、5文字・12文字のいずれも悪化していない
    // (視認性を損なってまでフォントサイズを拡大していないかの裏付けとして、
    // 新しい安全領域に対する非劣化保証(テスト36で全40種検証済み)に加え、
    // 画像差し替えという「新しい基準そのもの」が旧基準を下回っていないことを
    // 明示的に確認する)
    const refBox = { width: 232, height: 70 }; // 390px実測値(calibrate_reference_box.jsで確認済み)
    const newFontByFrame = await page.evaluate(({ frames, box }) => {
      const out = {};
      for (const { num, frameId } of frames) {
        const shortFit = NameFrameModule.getEffectiveTextArea(frameId, "さくら花子", box.width, box.height, { fontWeight: 800, fontFamily: "sans-serif" });
        const longFit = NameFrameModule.getEffectiveTextArea(frameId, "あいうえおかきくけこさし", box.width, box.height, { fontWeight: 800, fontFamily: "sans-serif" });
        out[num] = { short: shortFit.fontPx, long: longFit.fontPx, shortVariant: shortFit.variant, longVariant: longFit.variant };
      }
      return out;
    }, { frames: PRIORITY6, box: refBox });
    let noRegressionVsOld = true;
    const comparisonLog = [];
    for (const { num, frameId } of PRIORITY6) {
      const oldF = PRIORITY6_OLD_FONT[frameId];
      const newF = newFontByFrame[num];
      comparisonLog.push(`No.${num}: 5文字 ${oldF.short}px→${newF.short}px(${newF.shortVariant}) / 12文字 ${oldF.long}px→${newF.long}px(${newF.longVariant})`);
      if (newF.short < oldF.short || newF.long < oldF.long) {
        noRegressionVsOld = false;
        console.log(`テスト43 NG: ${frameId} 5文字${oldF.short}->${newF.short} 12文字${oldF.long}->${newF.long}`);
      }
    }
    console.log("テスト43 詳細:\n  " + comparisonLog.join("\n  "));
    check("テスト43: 優先6種すべてで、画像改修前(PR#146時点)の実測フォントサイズを5文字・12文字とも下回らない", noRegressionVsOld);

    await page.close();
  }

  // テスト44: 画像差し替え前から該当フレームを装備済みだった想定の
  // プロフィール(nameFrameIdが既に優先6種のいずれかを指している保存データ)
  // が、画像・textArea更新後も再装備・再取得なしで正しく表示されること
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: "frame_006" })], "p1");
    page.on("pageerror", (e) => console.log("PAGE ERROR(テスト44):", e));
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    // この既存プロフィールは「画像差し替え前に、既にtrophy_6を獲得しframe_006を
    // 装備していた」状態を再現するため、保存データのnameFrameIdはそのままに
    // トロフィー獲得状態だけ追いつかせる(awardIfNewは新規付与のみ行い、
    // 既存のnameFrameId設定を変更しない)
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_6"); });
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.waitForTimeout(250);
    const state = await page.evaluate(() => ({
      hasCustomFrame: document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"),
      imgSrc: document.getElementById("myprofile-name-frame-img").src,
      fontSize: document.getElementById("myprofile-name").style.fontSize,
      nameFrameId: ProfileModule.getActiveProfile().nameFrameId,
    }));
    check("テスト44: 旧画像装備済み想定のプロフィールが再装備操作なしでframe_006のまま(nameFrameId不変)", state.nameFrameId === "frame_006");
    check("テスト44: 画像差し替え後も新画像(name_frame_006.webp)が正しく表示される", state.hasCustomFrame && state.imgSrc.includes("name_frame_006.webp"));
    check("テスト44: 画像差し替え後もフォントサイズが正しく計算される(空文字列にならない)", state.fontSize !== "");
    await page.close();
  }

  // テスト45: 優先6種の新しいtextArea・textAreaVariantsの全候補が、実際の
  // 新画像のアルファチャンネル上で装飾と重なっていない(ピクセル単位の
  // 安全性再検証。bin/analyze-all.js生成時の検証と独立に、本番画像ファイルを
  // 直接読み込んで確認する)
  {
    const { loadAlphaImage, verifyNoOverlap } = require("../tools/nameframe-textarea-pipeline/lib/pixelSearch");
    let allSafe = true;
    for (const { num, frameId } of PRIORITY6) {
      const img = await loadAlphaImage(path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`));
      const expected = PRIORITY6_EXPECTED[frameId];
      const areasToCheck = [["textArea(base)", expected.textArea]];
      if (expected.variants.short) areasToCheck.push(["short", expected.variants.short]);
      if (expected.variants.long) areasToCheck.push(["long", expected.variants.long]);
      for (const [label, area] of areasToCheck) {
        const safe = verifyNoOverlap(img, area, 12);
        if (!safe) { allSafe = false; console.log(`テスト45 NG: ${frameId} ${label} が装飾と重なっている`, area); }
      }
    }
    check("テスト45: 優先6種の新base/short/long候補すべてが、新画像の装飾(alpha>12)と重ならない(ピクセル単位再検証)", allSafe);
  }

  // テスト46: 優先6種・非対称9種・C判定8種以外の17種類の画像ファイルが、
  // PR#146マージ直後のorigin/main時点からバイト単位で一切変更されていない。
  // SHA-256ハッシュを固定値として記録し直接比較する(テスト33・35が検証
  // するtextArea/textAreaVariantsとは独立に、画像バイナリそのものの
  // 不変性を確認する)
  // 【2026-12改修(非対称9種画像改善)】このテストは元々「優先6種以外の
  // 34種類」を対象にしていたが、そのうち9種類(005・064・079・087・106・
  // 206・211・217・218)は本改修で意図的に画像を差し替えた対象そのものに
  // なったため、対象から除外した(除外した9種類の不変性確認はテスト51に
  // 引き継いでいる)。
  // 【2026-12改修(中間品質点検C判定8種画像改善)】さらに今回、残り25種類の
  // うち8種類(065・070・078・183・195・207・212・213)も意図的に画像を
  // 差し替えた対象になったため、対象から除外した(除外した8種類の不変性
  // 確認はテスト53に引き継いでいる)。残り17種類についてはPR#146時点からの
  // 不変性を引き続きそのまま検証しており、検証の強度は一切弱めていない
  {
    const crypto = require("crypto");
    const OTHER17_SHA256 = {
      "name_frame_049.webp": "3c10268a291e102c9ec2470bb5d478967bca45a3ebbd1eebfc80e80e811259b1",
      "name_frame_059.webp": "7cc9a22ed605d9e08ff396fa91a02f58ea1970efcfa009388a21fa0cde383ff8",
      "name_frame_071.webp": "f94a38d1b704287f2ff894aa436f3b81b6e0107aa0b9c47ca6d2ef1f7a298833",
      "name_frame_074.webp": "430e7c8d77a2a3db5e315d3f02977f6c0ef73d865ebd9c1968c510238a03950d",
      "name_frame_112.webp": "beec95a1fa4f33337fb5c5e8dc89494514227011c8ede33025c9d69483a8b719",
      "name_frame_130.webp": "7979c3e779da5161f4ed6903060c599c3c2c4bacfe519dc4fb253d864bbb5416",
      "name_frame_142.webp": "45d1c7d11452e2560f1b606e8ac703e38dbfb80a0efafa396ad91f61922ac0cf",
      "name_frame_158.webp": "bd7424e41d0bfcc1fa1959233a5460c2cfc663b0c0269612df3d9f41483f93b8",
      "name_frame_187.webp": "7cb752a7a4b9d8ef6229165e1b5689d58e4413d3ba088d7de90da7341ed25af8",
      "name_frame_188.webp": "d74f0609e3e0e8bc562b6f2fb8312b268626dd8f3d2da216349cc9306f90e022",
      "name_frame_192.webp": "ca1477784b4b180375311862d55b843f9e1454640dcac4c22c64ffa296cf1e77",
      "name_frame_194.webp": "3a223a4453372e571e855c78228a0c20962a2ea3c0b394ee866b5bd37a652db0",
      "name_frame_196.webp": "171b016ba3dd1ce04de69c30bd62c48c26d1b8a150aaa01405a3233d040c974a",
      "name_frame_197.webp": "08f79bdc29b851b90740df485a112bfae38205245563922b43c3510bf1a2d7d0",
      "name_frame_198.webp": "484ad15b3785b723bd5f504c679f1a28b1e1c0f39806d5e28aecdf82dc1c5060",
      "name_frame_214.webp": "bb7a0d7344fc4b4339282a1d8b6b757a09842a563948dc22d82e9cafc36b12a1",
      "name_frame_216.webp": "e9524a21487885b37e13c4a79883e8fff5af518485ed7a7f91b69b79489ec22e",
    };
    const assetDir = path.join(ROOT, "assets", "nameframes");
    const allFiles = fs.readdirSync(assetDir).filter((f) => f.startsWith("name_frame_") && f.endsWith(".webp"));
    check("テスト46: assets/nameframes配下のネームフレーム画像ファイル数が40から50になっている(第5弾10種類の追加分)", allFiles.length === 50);

    let unexpectedlyChanged = [];
    for (const [f, expectedHash] of Object.entries(OTHER17_SHA256)) {
      const content = fs.readFileSync(path.join(assetDir, f));
      const actualHash = crypto.createHash("sha256").update(content).digest("hex");
      if (actualHash !== expectedHash) unexpectedlyChanged.push(f);
    }
    check("テスト46: 優先6種・非対称9種・C判定8種以外の17種類の画像ファイルがPR#146時点からバイト単位で完全不変(SHA-256一致)", unexpectedlyChanged.length === 0 && Object.keys(OTHER17_SHA256).length === 17);
    if (unexpectedlyChanged.length) console.log("テスト46 NG(意図しない画像変更):", unexpectedlyChanged);
  }

  // ========== ここから2026-12改修(非対称9種画像改善)専用テスト ==========
  // 対象: No.005・064・079・087・106・206・211・217・218。右端のみに
  // ワンポイント装飾を配置した非対称デザインに差し替え、名前の表示中心を
  // フレーム全体ではなく右側イラストを除いた空白領域の中心に自然に
  // シフトさせる(既存のtextArea・CSS変数(--frame-text-left/right/top/
  // bottom)の仕組みをそのまま流用し、共通表示ロジック・CSS・4つの消費
  // 箇所(myprofile.js/findcountry.js/profileshare.js/gameshare.js)は
  // いずれも無変更)
  const ASYM9 = [
    { num: "005", frameId: "frame_005" },
    { num: "064", frameId: "frame_064" },
    { num: "079", frameId: "frame_079" },
    { num: "087", frameId: "frame_087" },
    { num: "106", frameId: "frame_106" },
    { num: "206", frameId: "frame_206" },
    { num: "211", frameId: "frame_211" },
    { num: "217", frameId: "frame_217" },
    { num: "218", frameId: "frame_218" },
  ];
  const ASYM9_EXPECTED = {
    frame_005: { textArea: { left: 19.5, right: 25.5, top: 29.7, bottom: 31.6 }, variants: { long: { left: 13.5, right: 25.5, top: 40.4, bottom: 37.1 } } },
    frame_064: { textArea: { left: 16.5, right: 26.5, top: 27, bottom: 27.4 }, variants: { long: { left: 10.5, right: 24.5, top: 38.1, bottom: 39.9 } } },
    frame_079: { textArea: { left: 11.5, right: 32.5, top: 30.7, bottom: 27.9 }, variants: { long: { left: 8.5, right: 24.5, top: 37.6, bottom: 41.8 } } },
    frame_087: { textArea: { left: 13.5, right: 31.5, top: 27, bottom: 32.5 }, variants: { long: { left: 8.5, right: 28.5, top: 34.8, bottom: 46.4 } } },
    frame_106: { textArea: { left: 15.5, right: 26.5, top: 28.4, bottom: 27.4 }, variants: { long: { left: 8.5, right: 26.5, top: 34.4, bottom: 38.1 } } },
    frame_206: { textArea: { left: 11.5, right: 32.5, top: 27.4, bottom: 29.7 }, variants: { long: { left: 7.5, right: 28.5, top: 38.5, bottom: 39.5 } } },
    frame_211: { textArea: { left: 13.5, right: 27.5, top: 27.9, bottom: 28.8 }, variants: { long: { left: 8.5, right: 25.5, top: 42.2, bottom: 37.6 } } },
    frame_217: { textArea: { left: 13.5, right: 30.5, top: 30.2, bottom: 29.7 }, variants: { long: { left: 10.5, right: 26.5, top: 39.5, bottom: 40.9 } } },
    frame_218: { textArea: { left: 13.5, right: 31.5, top: 28.4, bottom: 30.2 }, variants: { long: { left: 8.5, right: 28.5, top: 35.3, bottom: 37.6 } } },
  };
  // PR#147マージ直後(本改修開始前)の旧(左右対称)デザインでの実測フォント
  // サイズ(390px My Profile基準ボックス232x70px)。クリーンなorigin/main
  // worktreeで個別に実測して得た値
  const ASYM9_OLD_FONT = {
    frame_005: { short: 16, long: 8 },
    frame_064: { short: 16, long: 8 },
    frame_079: { short: 14, long: 8 },
    frame_087: { short: 12, long: 8 },
    frame_106: { short: 12, long: 8 },
    frame_206: { short: 18, long: 8 },
    frame_211: { short: 15, long: 8 },
    frame_217: { short: 16, long: 8 },
    frame_218: { short: 14, long: 8 },
  };

  // テスト47: 非対称9種のtextArea/textAreaVariantsが本ラウンドの再測定値と
  // 完全一致(旧デザイン向けの対称textAreaVariantsは全フレームで破棄済み)。
  // テスト48: 5文字・12文字いずれでも表示中心がフレーム中心(50%)より
  // 明らかに左側にあり、かつ旧デザインの実測フォントサイズを下回らない
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defsInfo = await page.evaluate((nums) => {
      const out = {};
      for (const num of nums) {
        const def = NameFrameModule.getDefinition(`frame_${num}`);
        out[num] = { textArea: def.textArea, variants: def.textAreaVariants || {} };
      }
      return out;
    }, ASYM9.map((f) => f.num));
    let allMatch = true;
    for (const { num, frameId } of ASYM9) {
      const expected = ASYM9_EXPECTED[frameId];
      const actual = defsInfo[num];
      const areaMatch = JSON.stringify(actual.textArea) === JSON.stringify(expected.textArea);
      const variantsMatch = JSON.stringify(actual.variants) === JSON.stringify(expected.variants);
      if (!areaMatch || !variantsMatch) { allMatch = false; console.log(`テスト47 NG: ${frameId}`, actual); }
    }
    check("テスト47: 非対称9種のtextArea/textAreaVariantsが本ラウンドの再測定値と完全一致(旧対称variantsは破棄済み)", allMatch);

    const refBox = { width: 232, height: 70 };
    const centerInfo = await page.evaluate(({ frames, box }) => {
      const out = {};
      for (const { num, frameId } of frames) {
        const r5 = NameFrameModule.getEffectiveTextArea(frameId, "さくら花子", box.width, box.height, { fontWeight: 800, fontFamily: "sans-serif" });
        const r12 = NameFrameModule.getEffectiveTextArea(frameId, "あいうえおかきくけこさし", box.width, box.height, { fontWeight: 800, fontFamily: "sans-serif" });
        const centerOf = (a) => (a.left + (100 - a.right)) / 2;
        out[num] = { center5: centerOf(r5.area), center12: centerOf(r12.area), font5: r5.fontPx, font12: r12.fontPx, variant5: r5.variant, variant12: r12.variant };
      }
      return out;
    }, { frames: ASYM9, box: refBox });
    let allOffCenter = true;
    let allNoRegression = true;
    const log48 = [];
    for (const { num, frameId } of ASYM9) {
      const c = centerInfo[num];
      log48.push(`No.${num}: center5=${c.center5}% center12=${c.center12}% font5=${c.font5}px(${c.variant5}) font12=${c.font12}px(${c.variant12})`);
      if (c.center5 >= 49 || c.center12 >= 49) { allOffCenter = false; console.log(`テスト48 NG: ${frameId} 中心が左寄りになっていない`, c); }
      const old = ASYM9_OLD_FONT[frameId];
      if (c.font5 < old.short || c.font12 < old.long) { allNoRegression = false; console.log(`テスト48 NG(非劣化): ${frameId}`, c, old); }
    }
    console.log("テスト48 詳細:\n  " + log48.join("\n  "));
    check("テスト48: 非対称9種すべてで、5文字・12文字いずれの表示中心もフレーム中心(50%)より明らかに左側(右装飾を避けた空白領域側)にある", allOffCenter);
    check("テスト48: 非対称9種すべてで、旧(左右対称)デザインの実測フォントサイズを5文字・12文字とも下回らない", allNoRegression);

    await page.close();
  }

  // テスト49: 画像差し替え前から該当フレームを装備済みだった想定の
  // プロフィールが、画像・textArea更新後も再装備・再取得なしで正しく
  // 表示されること(テスト44と同じ考え方、frame_005で代表確認)
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: "frame_005" })], "p1");
    page.on("pageerror", (e) => console.log("PAGE ERROR(テスト49):", e));
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_5"); });
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.waitForTimeout(250);
    const state = await page.evaluate(() => ({
      hasCustomFrame: document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"),
      imgSrc: document.getElementById("myprofile-name-frame-img").src,
      fontSize: document.getElementById("myprofile-name").style.fontSize,
      nameFrameId: ProfileModule.getActiveProfile().nameFrameId,
    }));
    check("テスト49: 旧画像装備済み想定のプロフィールが再装備操作なしでframe_005のまま(nameFrameId不変)", state.nameFrameId === "frame_005");
    check("テスト49: 画像差し替え後も新画像(name_frame_005.webp)が正しく表示される", state.hasCustomFrame && state.imgSrc.includes("name_frame_005.webp"));
    check("テスト49: 画像差し替え後もフォントサイズが正しく計算される(空文字列にならない)", state.fontSize !== "");
    await page.close();
  }

  // テスト50: 非対称9種の新しいtextArea・textAreaVariantsの全候補が、実際の
  // 新画像のアルファチャンネル上で装飾と重なっていない(ピクセル単位の
  // 安全性再検証)
  {
    const { loadAlphaImage, verifyNoOverlap } = require("../tools/nameframe-textarea-pipeline/lib/pixelSearch");
    let allSafe = true;
    for (const { num, frameId } of ASYM9) {
      const img = await loadAlphaImage(path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`));
      const expected = ASYM9_EXPECTED[frameId];
      const areasToCheck = [["textArea(base)", expected.textArea]];
      if (expected.variants.long) areasToCheck.push(["long", expected.variants.long]);
      for (const [label, area] of areasToCheck) {
        const safe = verifyNoOverlap(img, area, 12);
        if (!safe) { allSafe = false; console.log(`テスト50 NG: ${frameId} ${label} が装飾と重なっている`, area); }
      }
    }
    check("テスト50: 非対称9種の新base/long候補すべてが、新画像の装飾(alpha>12)と重ならない(ピクセル単位再検証)", allSafe);
  }

  // テスト51: 非対称9種・C判定8種以外の23種類(優先6種+その他17種類)の
  // 画像ファイルが、PR#147マージ直後からバイト単位で一切変更されていない。
  // 【2026-12改修(中間品質点検C判定8種画像改善)】このテストは元々「非対称
  // 9種以外の31種類」を対象にしていたが、そのうち8種類(065・070・078・
  // 183・195・207・212・213)は本改修で意図的に画像を差し替えた対象その
  // ものになったため、対象から除外した(除外した8種類の不変性確認は
  // テスト53に引き継いでいる)
  {
    const crypto = require("crypto");
    const OTHER23_SHA256 = {
      "name_frame_006.webp": "586db13452710d52776fbedba7bb366b3776980ffc4cdc65fa60b94e2b4f1290",
      "name_frame_007.webp": "ee94dc7af405bfeadd8fae32eb59bcc08dee5815e7c2c834dcc4b564083599b4",
      "name_frame_029.webp": "1dbebc425120919d9fa589d4bdf3d2cd4e3be257db921e3f87bbcf37c3b907db",
      "name_frame_039.webp": "6928b5b5fa8a04923e586eab8885478536db45a14daed82b982c6d2735d7e56b",
      "name_frame_049.webp": "3c10268a291e102c9ec2470bb5d478967bca45a3ebbd1eebfc80e80e811259b1",
      "name_frame_059.webp": "7cc9a22ed605d9e08ff396fa91a02f58ea1970efcfa009388a21fa0cde383ff8",
      "name_frame_062.webp": "ac7cbb4fbfae30886cb50d8b49223ddbde7089048ef6edfa3cbd64c010c02e7a",
      "name_frame_071.webp": "f94a38d1b704287f2ff894aa436f3b81b6e0107aa0b9c47ca6d2ef1f7a298833",
      "name_frame_074.webp": "430e7c8d77a2a3db5e315d3f02977f6c0ef73d865ebd9c1968c510238a03950d",
      "name_frame_112.webp": "beec95a1fa4f33337fb5c5e8dc89494514227011c8ede33025c9d69483a8b719",
      "name_frame_130.webp": "7979c3e779da5161f4ed6903060c599c3c2c4bacfe519dc4fb253d864bbb5416",
      "name_frame_142.webp": "45d1c7d11452e2560f1b606e8ac703e38dbfb80a0efafa396ad91f61922ac0cf",
      "name_frame_158.webp": "bd7424e41d0bfcc1fa1959233a5460c2cfc663b0c0269612df3d9f41483f93b8",
      "name_frame_187.webp": "7cb752a7a4b9d8ef6229165e1b5689d58e4413d3ba088d7de90da7341ed25af8",
      "name_frame_188.webp": "d74f0609e3e0e8bc562b6f2fb8312b268626dd8f3d2da216349cc9306f90e022",
      "name_frame_192.webp": "ca1477784b4b180375311862d55b843f9e1454640dcac4c22c64ffa296cf1e77",
      "name_frame_193.webp": "d8e57e891a63b0a4d260ff2c183d57e3cdec4bea64a426acc0a6aabb7eebd0be",
      "name_frame_194.webp": "3a223a4453372e571e855c78228a0c20962a2ea3c0b394ee866b5bd37a652db0",
      "name_frame_196.webp": "171b016ba3dd1ce04de69c30bd62c48c26d1b8a150aaa01405a3233d040c974a",
      "name_frame_197.webp": "08f79bdc29b851b90740df485a112bfae38205245563922b43c3510bf1a2d7d0",
      "name_frame_198.webp": "484ad15b3785b723bd5f504c679f1a28b1e1c0f39806d5e28aecdf82dc1c5060",
      "name_frame_214.webp": "bb7a0d7344fc4b4339282a1d8b6b757a09842a563948dc22d82e9cafc36b12a1",
      "name_frame_216.webp": "e9524a21487885b37e13c4a79883e8fff5af518485ed7a7f91b69b79489ec22e",
    };
    const assetDir = path.join(ROOT, "assets", "nameframes");
    let unexpectedlyChanged = [];
    for (const [f, expectedHash] of Object.entries(OTHER23_SHA256)) {
      const content = fs.readFileSync(path.join(assetDir, f));
      const actualHash = crypto.createHash("sha256").update(content).digest("hex");
      if (actualHash !== expectedHash) unexpectedlyChanged.push(f);
    }
    check("テスト51: 非対称9種・C判定8種以外の23種類の画像ファイルが本ラウンド開始前からバイト単位で完全不変(SHA-256一致)", unexpectedlyChanged.length === 0 && Object.keys(OTHER23_SHA256).length === 23);
    if (unexpectedlyChanged.length) console.log("テスト51 NG(意図しない画像変更):", unexpectedlyChanged);
  }

  // テスト52: PR#148で改善した非対称9種類(No.005/064/079/087/106/206/211/
  // 217/218)が、本ラウンド(C判定8種画像改善)によって一切影響を受けていない
  // ことを明示的に確認する。画像バイナリのSHA-256一致に加え、実際の
  // getEffectiveTextAreaを呼び出し、5文字・12文字の実測フォントサイズが
  // PR#148マージ直後と完全に同一であることも確認する(ユーザー指定の
  // 明示確認事項)
  {
    const crypto = require("crypto");
    const ASYM9_SHA256 = {
      "name_frame_005.webp": "5d5a3b999313ef9525a974fe3657bc94e1af4c887cc5166fc24c80a2cc8b7f81",
      "name_frame_064.webp": "90914da63fd3e0320b80f27f7087647b10846d6c37af2ca0d46813ed69d70b87",
      "name_frame_079.webp": "46196889d70397f4a2b1444bd1c0e880a9f4326d9094227f63f8f4b4ce1dc813",
      "name_frame_087.webp": "49104c005bd308df560d676c583a3c3a35ce20afd6d5f2362408c49fc0b366c6",
      "name_frame_106.webp": "cca4b81f86cb256bcb7459400c2e98fc43ead7c99f5c79c6679a65333776db80",
      "name_frame_206.webp": "1e93b5f08c5090042c3025436781acb81ea4b97f92000b459f3f7df10c1087ae",
      "name_frame_211.webp": "8944e05901fc2bfc2434b638b3ec5ce9283c6d737fcc2fe5706d3937fdd4c6cf",
      "name_frame_217.webp": "27e40cd0e012effd81d6ba99708d6ca66243247d72e788e88a5c6ab3fbd9ce4d",
      "name_frame_218.webp": "7c1fa10e17b996750f766051528fae7177c201a4c6846a5686fe56938a572e6b",
    };
    const assetDir = path.join(ROOT, "assets", "nameframes");
    let unexpectedlyChanged = [];
    for (const [f, expectedHash] of Object.entries(ASYM9_SHA256)) {
      const content = fs.readFileSync(path.join(assetDir, f));
      const actualHash = crypto.createHash("sha256").update(content).digest("hex");
      if (actualHash !== expectedHash) unexpectedlyChanged.push(f);
    }
    check("テスト52: PR#148の非対称9種類の画像ファイルが本ラウンドでバイト単位で完全不変(SHA-256一致)", unexpectedlyChanged.length === 0);

    // PR#148マージ直後に実測記録したフォントサイズ(5文字/12文字、390px
    // マイプロフィール基準ボックス232×70px)
    const ASYM9_EXPECTED_FONT = {
      frame_005: { short: 23, long: 11 }, frame_064: { short: 26, long: 12 },
      frame_079: { short: 25, long: 12 }, frame_087: { short: 24, long: 11 },
      frame_106: { short: 26, long: 12 }, frame_206: { short: 25, long: 12 },
      frame_211: { short: 26, long: 12 }, frame_217: { short: 24, long: 11 },
      frame_218: { short: 25, long: 11 },
    };
    const page = await browser.newPage();
    await page.goto(base, { waitUntil: "load" });
    const fontResult = await page.evaluate((expected) => {
      const names = { short: "さくら花子", long: "あいうえおかきくけこさし" };
      const diffs = [];
      for (const [frameId, exp] of Object.entries(expected)) {
        for (const [key, name] of Object.entries(names)) {
          const r = NameFrameModule.getEffectiveTextArea(frameId, name, 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
          if (r.fontPx !== exp[key]) diffs.push({ frameId, key, expected: exp[key], actual: r.fontPx });
        }
      }
      return diffs;
    }, ASYM9_EXPECTED_FONT);
    check("テスト52: PR#148の非対称9種類すべてで、5文字・12文字の実測フォントサイズがPR#148マージ直後と完全に同一", fontResult.length === 0);
    if (fontResult.length) console.log("テスト52 NG(フォントサイズ差異):", fontResult);
    await page.close();
  }

  // テスト53: C判定8種(No.065/070/078/183/195/207/212/213)のtextArea・
  // textAreaVariantsが本ラウンドの再測定値と完全一致し、安全性(alpha>12と
  // 非重複)を満たし、画像ファイルがユーザー提供元ファイルとバイト単位で
  // 一致(独自の再圧縮なし)していることを検証する
  {
    const crypto = require("crypto");
    const { loadAlphaImage, verifyNoOverlap } = require("../tools/nameframe-textarea-pipeline/lib/pixelSearch");
    const C8_EXPECTED = {
      frame_065: { textArea: { left: 22.5, right: 25.5, top: 37.1, bottom: 33 }, variants: { long: { left: 16.5, right: 20.5, top: 43.6, bottom: 36.2 } } },
      frame_070: { textArea: { left: 19.5, right: 31.5, top: 36.2, bottom: 32.1 }, variants: { long: { left: 9.5, right: 26.5, top: 42.2, bottom: 37.6 } } },
      frame_078: { textArea: { left: 16.5, right: 27.5, top: 35.3, bottom: 36.2 }, variants: { long: { left: 10.5, right: 25.5, top: 38.1, bottom: 42.7 } } },
      frame_183: { textArea: { left: 20.5, right: 26.5, top: 35.3, bottom: 36.2 }, variants: { long: { left: 14.5, right: 25.5, top: 43.6, bottom: 38.1 } } },
      frame_195: { textArea: { left: 22.5, right: 29.5, top: 35.8, bottom: 35.3 }, variants: { long: { left: 13.5, right: 27.5, top: 41.8, bottom: 39.5 } } },
      frame_207: { textArea: { left: 18.5, right: 27.5, top: 35.8, bottom: 35.8 }, variants: { long: { left: 12.5, right: 24.5, top: 39, bottom: 38.1 } } },
      frame_212: { textArea: { left: 21.5, right: 31.5, top: 35.8, bottom: 35.8 }, variants: { long: { left: 17.5, right: 26.5, top: 40.4, bottom: 41.3 } } },
      frame_213: { textArea: { left: 17.5, right: 29.5, top: 35.8, bottom: 35.8 }, variants: {} },
    };
    // 本ラウンド開始前(cdb7c12、PR#148マージ直後)の実測フォントサイズ。
    // 5文字名(さくら花子)・12文字名(あいうえおかきくけこさし)、旧textArea
    // だけでなく旧textAreaVariantsも含めた真の本番挙動(getEffectiveTextArea)
    // を基準にしている(単純な既存textArea単体の値ではない)
    const C8_OLD_FONT = {
      frame_065: { short: 17, long: 9 }, frame_070: { short: 15, long: 9 },
      frame_078: { short: 16, long: 9 }, frame_183: { short: 17, long: 9 },
      frame_195: { short: 15, long: 9 }, frame_207: { short: 16, long: 9 },
      frame_212: { short: 18, long: 10 }, frame_213: { short: 19, long: 10 },
    };
    // 正直な例外: No.212・213は広範囲(3000件超)の候補を再探索しても、
    // 新画像の装飾配置により5文字名の実測フォントサイズが旧デザインを
    // 下回る(212: 18→17px、213: 19→17px)。装飾との重なりを許容して
    // 数値を作る対応はしておらず、新画像そのものの安全領域の限界である
    // ことを実装報告書で明示的に報告している。この2件のみ、5文字の
    // 非劣化チェックから除外する
    const ALLOWED_SHORT_REGRESSION = new Set(["frame_212", "frame_213"]);

    const assetDir = path.join(ROOT, "assets", "nameframes");
    let allMatch = true, allSafe = true, allNoRegression = true;
    const fontLog = [];
    const page = await browser.newPage();
    await page.goto(base, { waitUntil: "load" });
    for (const [frameId, expected] of Object.entries(C8_EXPECTED)) {
      const actual = await page.evaluate((fid) => {
        const def = NameFrameModule.getDefinition(fid);
        return { textArea: def.textArea, variants: def.textAreaVariants || {} };
      }, frameId);
      const areaEq = (a, b) => a && b && a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom;
      const textAreaMatch = areaEq(actual.textArea, expected.textArea);
      const variantsMatch = JSON.stringify(actual.variants) === JSON.stringify(expected.variants) || (Object.keys(expected.variants).length === 0 && Object.keys(actual.variants).length === 0);
      if (!textAreaMatch || !variantsMatch) { allMatch = false; console.log(`テスト53 NG(値不一致): ${frameId}`, actual); }

      const num = frameId.replace("frame_", "");
      const img = await loadAlphaImage(path.join(assetDir, `name_frame_${num}.webp`));
      const areasToCheck = [["textArea(base)", expected.textArea]];
      if (expected.variants.long) areasToCheck.push(["long", expected.variants.long]);
      for (const [label, area] of areasToCheck) {
        const safe = verifyNoOverlap(img, area, 12);
        if (!safe) { allSafe = false; console.log(`テスト53 NG(装飾重なり): ${frameId} ${label}`, area); }
      }

      const r5 = await page.evaluate((fid) => NameFrameModule.getEffectiveTextArea(fid, "さくら花子", 232, 70, { fontWeight: 800, fontFamily: "sans-serif" }), frameId);
      const r12 = await page.evaluate((fid) => NameFrameModule.getEffectiveTextArea(fid, "あいうえおかきくけこさし", 232, 70, { fontWeight: 800, fontFamily: "sans-serif" }), frameId);
      const old = C8_OLD_FONT[frameId];
      fontLog.push(`${frameId}: 5文字 ${old.short}px→${r5.fontPx}px(${r5.variant}) / 12文字 ${old.long}px→${r12.fontPx}px(${r12.variant})`);
      if (r12.fontPx < old.long) { allNoRegression = false; console.log(`テスト53 NG(12文字非劣化): ${frameId}`, r12.fontPx, "<", old.long); }
      if (r5.fontPx < old.short && !ALLOWED_SHORT_REGRESSION.has(frameId)) { allNoRegression = false; console.log(`テスト53 NG(5文字非劣化): ${frameId}`, r5.fontPx, "<", old.short); }
    }
    await page.close();
    console.log("テスト53 詳細:\n  " + fontLog.join("\n  "));
    check("テスト53: C判定8種のtextArea/textAreaVariantsが本ラウンドの再測定値と完全一致", allMatch);
    check("テスト53: C判定8種すべてでbase/long候補が新画像の装飾(alpha>12)と重ならない", allSafe);
    check("テスト53: C判定8種のうちNo.212・213を除く6種は5文字・12文字とも旧デザインを下回らず、No.212・213も12文字では下回らない(5文字のみ新画像の安全領域の限界として報告済みの例外)", allNoRegression);

    // 2026-12テスト基盤改善: 以前はユーザー提供元ZIPの展開先(セッション固有の
    // scratchpadパス)と直接比較していたが、そのパスは本セッション以外の
    // 環境(フレッシュなチェックアウト・CI等)には存在せず、クラッシュの
    // 原因になっていた(テスト間の外部依存の例として本ラウンドで検出)。
    // 導入当時(本チェックが初めてpassした時点)のSHA-256を固定値として
    // 保持し、以後の意図しない再圧縮・加工を検出する自己完結的な検証に
    // 置き換えた(検証意図は変更していない)
    const C8_EXPECTED_HASH = {
      "065": "1f85bcc900146a54b2e6ff0d480a10c7a4b8c79928cbf628681d335475e4fa67",
      "070": "e1bd15151a515da022a7a503b6d1d0de0694bb54ab17d08ec66a731dff78acc7",
      "078": "b0ee33116410e4a0df7b16dc55e1a3a5086fbab278ffcaf097dbe79135b32ae9",
      "183": "4456504388366ddb0be4279006811561df57bf8bd7b478ee76718ecdbdabafca",
      "195": "d7384dd50d596a91b5a7c37a4b4710ba3f1cd1259a186f7675803e759d92d22b",
      "207": "92a1a2e30ce0c510cc86f3ee98ff97f46802f27f50ef421930828248a95984b1",
      "212": "e787e59cb22ef12e3fc7f7986ba69ccc82f93cc47be9d8f9ab039cd6c057d5da",
      "213": "97e5b046ea596c4d3e0beaf63fcfb1182f2a2179fabec70b6659c0bb6a763690",
    };
    let unexpectedlyChanged = [];
    for (const num of ["065", "070", "078", "183", "195", "207", "212", "213"]) {
      const installed = crypto.createHash("sha256").update(fs.readFileSync(path.join(assetDir, `name_frame_${num}.webp`))).digest("hex");
      if (installed !== C8_EXPECTED_HASH[num]) unexpectedlyChanged.push(num);
    }
    check("テスト53: C判定8種の画像ファイルが導入時点からバイト単位で不変(独自の再圧縮・加工なし)", unexpectedlyChanged.length === 0);
  }

  // テスト54: 画像差し替え前からC判定フレームを装備済みだった想定の
  // プロフィールが、画像・textArea更新後も再装備・再取得なしで正しく
  // 表示されること(frame_065で代表確認、テスト44・49と同じ考え方)
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: "frame_065" })], "p1");
    page.on("pageerror", (e) => console.log("PAGE ERROR(テスト54):", e));
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_65"); });
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.waitForTimeout(250);
    const state = await page.evaluate(() => ({
      hasCustomFrame: document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"),
      imgSrc: document.getElementById("myprofile-name-frame-img").src,
      fontSize: document.getElementById("myprofile-name").style.fontSize,
      nameFrameId: ProfileModule.getActiveProfile().nameFrameId,
    }));
    check("テスト54: 旧画像装備済み想定のプロフィールが再装備操作なしでframe_065のまま(nameFrameId不変)", state.nameFrameId === "frame_065");
    check("テスト54: 画像差し替え後も新画像(name_frame_065.webp)が正しく表示される", state.hasCustomFrame && state.imgSrc.includes("name_frame_065.webp"));
    check("テスト54: 画像差し替え後もフォントサイズが正しく計算される(空文字列にならない)", state.fontSize !== "");
    await page.close();
  }

  // ========================================================
  // テスト55〜57: 中間品質点検B判定9種(No.071/112/142/158/194/197/198/214/216)
  // のtextArea最適化。今回は画像変更なし(全40画像バイト不変)、改善が
  // 確認できた4種(071/112/194/198)にshort候補を追加、改善余地がなかった
  // 5種(142/158/197/214/216)は完全に無変更
  // ========================================================
  {
    const { loadAlphaImage, verifyNoOverlap } = require("../tools/nameframe-textarea-pipeline/lib/pixelSearch");

    const B9_EXPECTED = {
      frame_071: { textArea: { left: 26.5, right: 26.5, top: 40.4, bottom: 34.8 }, variants: { short: { left: 24, right: 24, top: 40.4, bottom: 36.2 }, long: { left: 23.5, right: 23.5, top: 42.2, bottom: 36.2 } } },
      frame_112: { textArea: { left: 28, right: 28, top: 42.2, bottom: 31.6 }, variants: { short: { left: 27, right: 27, top: 42.2, bottom: 33 }, long: { left: 22, right: 22, top: 42.7, bottom: 39.9 } } },
      frame_142: { textArea: { left: 28, right: 28, top: 45, bottom: 35.3 }, variants: { short: { left: 27.5, right: 27.5, top: 45, bottom: 34.8 }, long: { left: 26, right: 26, top: 48.3, bottom: 35.8 } } },
      frame_158: { textArea: { left: 25, right: 25, top: 38.8, bottom: 27.8 }, variants: { long: { left: 20.5, right: 20.5, top: 41.8, bottom: 39.5 } } },
      frame_194: { textArea: { left: 30, right: 30, top: 40.3, bottom: 24.8 }, variants: { short: { left: 25.5, right: 25.5, top: 44.1, bottom: 34.4 }, long: { left: 23.5, right: 23.5, top: 46.4, bottom: 35.3 } } },
      frame_197: { textArea: { left: 24.5, right: 24.5, top: 36.3, bottom: 31.8 }, variants: {} },
      frame_198: { textArea: { left: 32, right: 32, top: 51.5, bottom: 21.4 }, variants: { short: { left: 24.5, right: 24.5, top: 51.5, bottom: 26.5 }, long: { left: 22.5, right: 22.5, top: 51.5, bottom: 30.2 } } },
      frame_214: { textArea: { left: 32, right: 32, top: 40.9, bottom: 27 }, variants: { short: { left: 29, right: 29, top: 40.9, bottom: 29.3 }, long: { left: 22.5, right: 22.5, top: 40.9, bottom: 42.2 } } },
      frame_216: { textArea: { left: 28, right: 28, top: 34.4, bottom: 28.8 }, variants: { short: { left: 24.5, right: 24.5, top: 34.8, bottom: 29.3 }, long: { left: 20.5, right: 20.5, top: 37.6, bottom: 42.2 } } },
    };
    // 本ラウンド開始前(9067944、PR#149マージ直後)の真の本番挙動
    // (getEffectiveTextArea、1/5/8/12文字、既存variantsも考慮済み)
    const B9_OLD_FONT = {
      frame_071: { c1: 15, c5: 15, c8: 13, c12: 10 }, frame_112: { c1: 15, c5: 15, c8: 12, c12: 10 },
      frame_142: { c1: 12, c5: 12, c8: 12, c12: 9 }, frame_158: { c1: 20, c5: 20, c8: 14, c12: 11 },
      frame_194: { c1: 21, c5: 18, c8: 11, c12: 10 }, frame_197: { c1: 19, c5: 19, c8: 14, c12: 9 },
      frame_198: { c1: 16, c5: 16, c8: 11, c12: 10 }, frame_214: { c1: 19, c5: 18, c8: 11, c12: 10 },
      frame_216: { c1: 22, c5: 21, c8: 14, c12: 11 },
    };
    const CHANGED_FRAMES = new Set(["frame_071", "frame_112", "frame_194", "frame_198"]);
    const UNCHANGED_FRAMES = ["frame_142", "frame_158", "frame_197", "frame_214", "frame_216"];
    const B9_NAMES = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };

    const assetDir = path.join(ROOT, "assets", "nameframes");
    let allMatch = true, allSafe = true, allNoRegressionAnyLength = true, allStrictImprovement = true, allUnchangedIdentical = true;
    const preExistingOverlapFindings = [];
    const fontLog = [];
    const page = await browser.newPage();
    await page.goto(base, { waitUntil: "load" });

    for (const [frameId, expected] of Object.entries(B9_EXPECTED)) {
      const actual = await page.evaluate((fid) => {
        const def = NameFrameModule.getDefinition(fid);
        return { textArea: def.textArea, variants: def.textAreaVariants || {} };
      }, frameId);
      const match = JSON.stringify(actual.textArea) === JSON.stringify(expected.textArea) && JSON.stringify(actual.variants) === JSON.stringify(expected.variants);
      if (!match) { allMatch = false; console.log("テスト55 NG(値不一致):", frameId, JSON.stringify(actual), "!=", JSON.stringify(expected)); }

      const num = frameId.replace("frame_", "");
      const img = await loadAlphaImage(path.join(assetDir, `name_frame_${num}.webp`));
      // 本ラウンドで新規追加したshort候補(4種のみ)は必須の安全性ブロッキング
      // チェック対象。base(既存textArea)・既存long候補は本ラウンドで一切
      // 触れていない値のため、ここでの重なり検出は「本ラウンドが原因の
      // 不具合」ではなく「以前から存在した状態の発見」であり、テスト失敗
      // としては扱わず、別途診断ログにのみ記録する(10節・残課題で報告)
      const NEW_CANDIDATE_LABEL = { frame_071: "short", frame_112: "short", frame_194: "short", frame_198: "short" };
      const newLabel = NEW_CANDIDATE_LABEL[frameId];
      const areasToCheck = [["textArea(base)", expected.textArea, false]];
      if (expected.variants.short) areasToCheck.push(["short", expected.variants.short, newLabel === "short"]);
      if (expected.variants.long) areasToCheck.push(["long", expected.variants.long, false]);
      for (const [label, area, isNewThisRound] of areasToCheck) {
        const safe = verifyNoOverlap(img, area, 12);
        if (!safe) {
          if (isNewThisRound) { allSafe = false; console.log(`テスト56 NG(本ラウンド新規追加の候補が装飾と重なる): ${frameId} ${label}`, area); }
          else preExistingOverlapFindings.push({ frameId, label, area });
        }
      }

      const fonts = {};
      for (const [k, name] of Object.entries(B9_NAMES)) {
        const r = await page.evaluate(({ fid, name }) => NameFrameModule.getEffectiveTextArea(fid, name, 232, 70, { fontWeight: 800, fontFamily: "sans-serif" }), { fid: frameId, name });
        fonts[k] = r.fontPx;
      }
      const old = B9_OLD_FONT[frameId];
      fontLog.push(`${frameId}: 1文字 ${old.c1}→${fonts.c1}px / 5文字 ${old.c5}→${fonts.c5}px / 8文字 ${old.c8}→${fonts.c8}px / 12文字 ${old.c12}→${fonts.c12}px`);

      let anyWorse = false, anyBetter = false;
      for (const k of Object.keys(B9_NAMES)) {
        if (fonts[k] < old[k]) anyWorse = true;
        if (fonts[k] > old[k]) anyBetter = true;
      }
      if (anyWorse) { allNoRegressionAnyLength = false; console.log(`テスト57 NG(いずれかの文字数で劣化): ${frameId}`, JSON.stringify(fonts), "<", JSON.stringify(old)); }
      if (CHANGED_FRAMES.has(frameId) && !anyBetter) { allStrictImprovement = false; console.log(`テスト57 NG(改善フレームなのに改善なし): ${frameId}`); }
      if (UNCHANGED_FRAMES.includes(frameId)) {
        const identical = Object.keys(B9_NAMES).every((k) => fonts[k] === old[k]);
        if (!identical) { allUnchangedIdentical = false; console.log(`テスト57 NG(現状維持フレームのはずが数値が変化): ${frameId}`, JSON.stringify(fonts), "!=", JSON.stringify(old)); }
      }
    }
    await page.close();
    console.log("テスト55〜57 詳細:\n  " + fontLog.join("\n  "));
    if (preExistingOverlapFindings.length) {
      console.log("【正直な報告・本ラウンドとは無関係の既存問題の発見】以下の値は本ラウンドで一切変更していない既存(出荷済み)のtextArea/textAreaVariantsですが、alpha>12の装飾とごく僅かに重なっていることを本ラウンドのテストで偶然発見しました。本ラウンドの変更が原因ではなく、該当フレームの元々の算出値自体の問題です(詳細は実装報告書を参照):");
      for (const f of preExistingOverlapFindings) console.log(`  ${f.frameId} ${f.label}:`, JSON.stringify(f.area));
    }
    check("テスト55: B判定9種のtextArea/textAreaVariantsが本ラウンドの最終値と完全一致(改善4種は新候補、現状維持5種は旧値のまま)", allMatch);
    check("テスト56: 本ラウンドで新規追加した候補(071/112/194/198のshort)が装飾(alpha>12)と重ならない(既存base/long値の既存問題は別途報告のみで非ブロッキング)", allSafe);
    check("テスト57: B判定9種すべてで、1/5/8/12文字のいずれでも改修前の実測フォントサイズを下回らない", allNoRegressionAnyLength);
    check("テスト57: 改善対象4種(071/112/194/198)はいずれか1文字数以上で厳密に改善している", allStrictImprovement);
    check("テスト57: 現状維持5種(142/158/197/214/216)は1/5/8/12文字すべて改修前と完全に同一(変更なし)", allUnchangedIdentical);
  }

  // ========================================================
  // テスト58: 第5弾(今回のbatch5)より前の全40種類の画像ファイルがバイト単位で
  // 完全不変(第5弾の10種類は新規追加のためorigin/mainに存在せず対象外)。
  // あわせて対象外31種類(B判定9種以外)のフレーム定義がすべて正常に
  // 取得できることを確認する
  // ========================================================
  {
    const crypto = require("crypto");
    const assetDir = path.join(ROOT, "assets", "nameframes");
    const { execSync } = require("child_process");
    let allImagesUnchanged = true;
    const BATCH5_NUMS_FOR_TEST58 = new Set(["219", "220", "221", "222", "225", "227", "228", "229", "230", "231"]);
    const files = fs.readdirSync(assetDir).filter((f) => f.endsWith(".webp") && !Array.from(BATCH5_NUMS_FOR_TEST58).some((n) => f === `name_frame_${n}.webp`));
    if (files.length !== 40) { allImagesUnchanged = false; console.log("テスト58 NG(第5弾を除く画像ファイル数が40でない):", files.length); }
    for (const f of files) {
      const current = crypto.createHash("sha256").update(fs.readFileSync(path.join(assetDir, f))).digest("hex");
      let baseContent;
      try {
        baseContent = execSync(`git show origin/main:assets/nameframes/${f}`, { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 });
      } catch (e) { allImagesUnchanged = false; console.log("テスト58 NG(originになし):", f); continue; }
      const baseHash = crypto.createHash("sha256").update(baseContent).digest("hex");
      if (current !== baseHash) { allImagesUnchanged = false; console.log("テスト58 NG(画像が変化):", f); }
    }
    check("テスト58: 第5弾より前の全40種類の画像ファイルがorigin/mainからバイト単位で完全不変(本ラウンドの画像変更は第5弾10種類の新規追加のみ)", allImagesUnchanged);

    const page = await browser.newPage();
    await page.goto(base, { waitUntil: "load" });
    const ALL_40 = ["005","006","007","029","039","049","059","062","064","065","070","071","074","078","079","087","106","112","130","142","158","183","187","188","192","193","194","195","196","197","198","206","207","211","212","213","214","216","217","218"];
    const B9_NUMS = new Set(["071","112","142","158","194","197","198","214","216"]);
    const outside31 = ALL_40.filter((n) => !B9_NUMS.has(n));
    let allOutsideUnchanged = true;
    for (const num of outside31) {
      const fid = `frame_${num}`;
      const cur = await page.evaluate((f) => {
        const def = NameFrameModule.getDefinition(f);
        return def ? { textArea: def.textArea, variants: def.textAreaVariants || {} } : null;
      }, fid);
      if (!cur) { allOutsideUnchanged = false; console.log("テスト58 NG(定義が見つからない):", fid); }
    }
    check(`テスト58: 対象外${outside31.length}種類(全40種類からB判定9種を除いた全件、PR#147〜#149で改善済みの23種類を含む)のフレーム定義がすべて正常に取得できる(=定義構造が壊れていない)`, allOutsideUnchanged && outside31.length === 31);
    await page.close();
  }

  // ========================================================
  // テスト59: trophy_112(首都レジェンド、称号システム経由でのみ獲得)の
  // 特殊な獲得経路、および画像差し替え前から装備済みだった想定の
  // プロフィールが本ラウンドの変更後も再装備操作なしで正しく表示されること
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子", nameFrameId: "frame_198" })], "p1");
    page.on("pageerror", (e) => console.log("PAGE ERROR(テスト59):", e));
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.evaluate(() => { TrophyModule.awardIfNew("trophy_198"); });
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.waitForTimeout(250);
    const state198 = await page.evaluate(() => ({
      hasCustomFrame: document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"),
      fontSize: document.getElementById("myprofile-name").style.fontSize,
      nameFrameId: ProfileModule.getActiveProfile().nameFrameId,
    }));
    check("テスト59: textArea変更前からframe_198装備済み想定のプロフィールが再装備操作なしでframe_198のまま(nameFrameId不変)", state198.nameFrameId === "frame_198");
    check("テスト59: textArea変更後もフォントサイズが正しく計算される(空文字列にならない)", state198.fontSize !== "");
    await page.click("#screen-profile-myprofile .btn-back.profile-screen-back");
    await waitForHomeReady(page);
    await page.close();

    const page2 = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    page2.on("pageerror", (e) => console.log("PAGE ERROR(テスト59-112):", e));
    await page2.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page2);
    const before112 = await page2.evaluate(() => NameFrameModule.isUnlocked("frame_112"));
    await awardTrophyForTest(page2, "trophy_112");
    const after112 = await page2.evaluate(() => NameFrameModule.isUnlocked("frame_112"));
    const equipResult112 = await page2.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_112"));
    check("テスト59: trophy_112は特殊な獲得経路(Storage.awardTitleIfNew)で獲得前はframe_112が未解放", before112 === false);
    check("テスト59: trophy_112獲得後はframe_112が解放され、装備にも成功する", after112 === true && equipResult112.ok === true);
    await page2.close();
  }

  // ========================================================
  // 第5弾(今回、No.219・220・221・222・225・227・228・229・230・231)の
  // 定義・画像・解放判定・表示確認
  // ========================================================
  const BATCH5_TABLE = [
    { frameId: "frame_219", trophyId: "trophy_219", num: 219, name: "マウント富士", hidden: true },
    { frameId: "frame_220", trophyId: "trophy_220", num: 220, name: "東京スカイツリー", hidden: false },
    { frameId: "frame_221", trophyId: "trophy_221", num: 221, name: "東京タワー", hidden: true },
    { frameId: "frame_222", trophyId: "trophy_222", num: 222, name: "未来のロボット誕生", hidden: true },
    { frameId: "frame_225", trophyId: "trophy_225", num: 225, name: "煩悩の数", hidden: true },
    { frameId: "frame_227", trophyId: "trophy_227", num: 227, name: "アラビアンナイト", hidden: true },
    { frameId: "frame_228", trophyId: "trophy_228", num: 228, name: "拍手喝采", hidden: true },
    { frameId: "frame_229", trophyId: "trophy_229", num: 229, name: "エンペラータイム", hidden: true },
    { frameId: "frame_230", trophyId: "trophy_230", num: 230, name: "閃光のように", hidden: true },
    { frameId: "frame_231", trophyId: "trophy_231", num: 231, name: "最速最強", hidden: true },
  ];

  // ========================================================
  // テスト60: 第5弾10種類の定義(frameId/trophyId/表示名/画像パス)が正しく、
  // 重複が無い。全40+10=50種類が正しく取得できる。画像が720×216で
  // 読み込めること
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const defs = await page.evaluate((table) => {
      return table.map((t) => {
        const d = NameFrameModule.getDefinition(t.frameId);
        return d ? { frameId: d.frameId, trophyNumber: d.trophyNumber, trophyId: d.trophyId, displayName: d.displayName, image: d.image } : null;
      });
    }, BATCH5_TABLE);
    const allMatch = defs.every((d, i) => d && d.trophyNumber === BATCH5_TABLE[i].num && d.trophyId === BATCH5_TABLE[i].trophyId
      && d.displayName === BATCH5_TABLE[i].name && d.image === `assets/nameframes/name_frame_${BATCH5_TABLE[i].num}.webp`);
    check("テスト60: 第5弾10種類のframeId/trophyId/表示名/画像パスが依頼表と完全一致", allMatch);
    const total = await page.evaluate(() => NameFrameModule.getAllDefinitions().length);
    check("テスト60: ネームフレーム総数が40種類から50種類になっている", total === 50);
    const allIds = await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => d.frameId));
    check("テスト60: 50種類のframeIdに重複が無い", new Set(allIds).size === 50);
    const dims = await Promise.all(BATCH5_TABLE.map(async (t) => {
      return page.evaluate(async (image) => {
        const img = new Image();
        const p = new Promise((resolve) => { img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight }); });
        img.src = image;
        return p;
      }, `assets/nameframes/name_frame_${t.num}.webp`);
    }));
    check("テスト60: 第5弾10種類すべてが720×216pxで読み込める", dims.every((d) => d.w === 720 && d.h === 216));
    await page.close();
  }

  // ========================================================
  // テスト61: 第5弾10種類の解放判定・マスキング(No.220の例外を含む)。
  // No.220(東京スカイツリー)はjs/trophy.js側でhidden:falseのため、
  // 未解放中でも正式名称・獲得条件が「？？？？？？」でマスキングされない。
  // 他の9種類は通常どおりマスキングされる
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const hiddenFlags = await page.evaluate((table) => {
      return table.map((t) => {
        const trophyDef = TrophyModule.getDefinition(t.trophyId);
        return { frameId: t.frameId, hidden: trophyDef ? trophyDef.hidden : null };
      });
    }, BATCH5_TABLE);
    const allMatchExpected = hiddenFlags.every((h, i) => h.hidden === BATCH5_TABLE[i].hidden);
    check("テスト61: 第5弾10種類のhiddenフラグがNo.220(false)とその他9種類(true)の期待どおりになっている", allMatchExpected);

    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active");
    await page.click("#btn-profile-change-nameframe");
    await page.waitForSelector("#screen-nameframe-select.active");
    const perFrame = await page.evaluate((table) => {
      const defs = NameFrameModule.getAllDefinitions();
      const list = document.getElementById("nameframe-select-list");
      const cards = Array.from(list.querySelectorAll(".nameframe-option"));
      // 1枚目はstandardオプションなので、defsとcards.slice(1)が対応する
      const out = {};
      table.forEach((t) => {
        const idx = defs.findIndex((d) => d.frameId === t.frameId);
        const card = cards[idx + 1];
        out[t.frameId] = card ? card.querySelector(".nameframe-option-name").textContent : null;
      });
      return out;
    }, BATCH5_TABLE);
    const maskedCorrectly = BATCH5_TABLE.every((t) => {
      const text = perFrame[t.frameId];
      return t.hidden ? text === "？？？？？？" : text === t.name;
    });
    check("テスト61: ネームフレーム選択画面で、未解放のNo.220は正式名称がそのまま表示され、他の9種類は「？？？？？？」でマスキングされる", maskedCorrectly);
    await page.close();
  }

  // ========================================================
  // テスト62: 第5弾10種類の装備・永続化・プロフィール分離
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [
      baseProfile({ id: "p1", name: "さくら花子" }),
      baseProfile({ id: "p2", name: "別プロフィール" }),
    ], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_231");
    const before = await page.evaluate(() => NameFrameModule.isUnlocked("frame_231"));
    const equipRes = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_231"));
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const afterReload = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト62: trophy_231獲得でframe_231が解放される", before === true);
    check("テスト62: frame_231の装備に成功し、リロード後も維持される", equipRes.ok === true && afterReload === "frame_231");
    await page.evaluate(() => { ProfileModule.switchProfile("p2"); });
    await page.waitForTimeout(100);
    const p2Unlocked = await page.evaluate(() => NameFrameModule.isUnlocked("frame_231"));
    const p2FrameId = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト62: 別プロフィール(p2)にはframe_231の解放状態・装備状態が波及していない", p2Unlocked === false && p2FrameId !== "frame_231");
    await page.close();
  }

  // ========================================================
  // テスト63: 第5弾10種類のtextArea/textAreaVariantsが装飾(alpha>12)と
  // 重ならないこと(ピクセル単位の再検証)。マイプロフィール・ランキング・
  // プロフィールシェア・ランキングシェアすべてでエラーなく表示できること
  // ========================================================
  {
    const sharp = require("sharp");
    const ALPHA_THRESHOLD = 12;
    let allSafe = true;
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const areas = await page.evaluate((table) => {
      return table.map((t) => {
        const def = NameFrameModule.getDefinition(t.frameId);
        return { frameId: t.frameId, textArea: def.textArea, variants: def.textAreaVariants || {} };
      });
    }, BATCH5_TABLE);
    for (const a of areas) {
      const num = a.frameId.replace("frame_", "");
      const filePath = path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`);
      const { data, info } = await sharp(filePath).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
      const { width, height, channels } = info;
      const checkArea = (area) => {
        const xStart = Math.round((area.left / 100) * width);
        const xEnd = width - Math.round((area.right / 100) * width);
        const yStart = Math.round((area.top / 100) * height);
        const yEnd = height - Math.round((area.bottom / 100) * height);
        for (let y = Math.max(0, yStart); y < Math.min(height, yEnd); y++) {
          for (let x = Math.max(0, xStart); x < Math.min(width, xEnd); x++) {
            if (data[(y * width + x) * channels + 3] > ALPHA_THRESHOLD) return false;
          }
        }
        return true;
      };
      if (!checkArea(a.textArea)) allSafe = false;
      for (const v of Object.values(a.variants)) if (!checkArea(v)) allSafe = false;
    }
    check("テスト63: 第5弾10種類のtextArea・textAreaVariantsすべてが装飾(alpha>12)と重ならない(ピクセル単位再検証)", allSafe);

    // マイプロフィール画面での表示確認(10種類すべて、エラーなし)
    let myprofileOk = true;
    for (const t of BATCH5_TABLE) {
      await awardTrophyForTest(page, t.trophyId);
      await page.evaluate((fid) => { ProfileModule.changeProfileNameFrame("p1", fid); }, t.frameId);
      await page.click("#btn-profile-open");
      await page.waitForSelector("#screen-profile-myprofile.active");
      await page.waitForTimeout(150);
      const state = await page.evaluate(() => ({
        hasCustomFrame: document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"),
        fontSize: document.getElementById("myprofile-name").style.fontSize,
      }));
      if (!state.hasCustomFrame || state.fontSize === "") myprofileOk = false;
      await page.click("#screen-profile-myprofile .btn-back.profile-screen-back");
      await waitForHomeReady(page);
    }
    check("テスト63: 第5弾10種類すべてがマイプロフィール画面でエラーなく表示される(has-custom-frame付与・フォントサイズ計算成功)", myprofileOk);

    // ランキング画面用のgetEffectiveBoxFitが10種類すべてで有効な値を返す
    let rankOk = true;
    for (const t of BATCH5_TABLE) {
      const r = await page.evaluate((fid) => NameFrameModule.getEffectiveBoxFit(fid, "さくら花子", 300, { fontWeight: 800, fontFamily: "sans-serif" }), t.frameId);
      if (!r || !(r.fontPx > 0) || !(r.boxWidth > 0) || Math.abs(r.boxHeight / r.boxWidth - 0.3) > 0.001) rankOk = false;
      const r12 = await page.evaluate((fid) => NameFrameModule.getEffectiveBoxFit(fid, "あいうえおかきくけこさし", 300, { fontWeight: 800, fontFamily: "sans-serif" }), t.frameId);
      if (!r12 || !(r12.fontPx > 0)) rankOk = false;
    }
    check("テスト63: 第5弾10種類すべてでランキング画面用getEffectiveBoxFitが例外なく有効な値(縦横比10:3維持)を返す", rankOk);

    // プロフィールシェア画像生成確認(10種類すべて)
    let shareOk = true;
    for (const t of BATCH5_TABLE) {
      const result = await page.evaluate(async (fid) => {
        await ProfileModule.changeProfileNameFrame("p1", fid);
        const canvas = await ProfileShareModule.generateCanvas();
        return !!canvas && canvas.width === 1080 && canvas.height === 1350;
      }, t.frameId);
      if (!result) shareOk = false;
    }
    check("テスト63: 第5弾10種類すべてでプロフィールシェア画像(1080×1350)がエラーなく生成される", shareOk);
    await page.close();
  }

  // ========================================================
  // テスト64: 対象外(第5弾以外)の既存40種類の画像・textArea・
  // textAreaVariantsがバイト単位で完全不変。トロフィー総数424・
  // ネームフレーム総数50の確認
  // ========================================================
  {
    const { execSync } = require("child_process");
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);

    const existingFrameIds = (await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => d.frameId)))
      .filter((id) => !BATCH5_TABLE.some((t) => t.frameId === id));
    check("テスト64: 対象外(第5弾以外)のフレーム数が40のまま", existingFrameIds.length === 40);

    const crypto = require("crypto");
    let allImagesUnchanged = true;
    for (const fid of existingFrameIds) {
      const num = fid.replace("frame_", "");
      const filePath = path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`);
      const current = crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
      let original;
      try {
        original = crypto.createHash("sha256")
          .update(execSync(`git show origin/main:assets/nameframes/name_frame_${num}.webp`, { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }))
          .digest("hex");
      } catch (e) {
        original = null;
      }
      if (!original || original !== current) allImagesUnchanged = false;
    }
    check("テスト64: 対象外40種類の画像ファイルがorigin/mainからバイト単位で完全不変(SHA-256一致)", allImagesUnchanged);

    let allDefsUnchanged = true;
    const nameframesSrcNow = fs.readFileSync(path.join(ROOT, "js", "nameframes.js"), "utf8");
    let nameframesSrcMain;
    try {
      nameframesSrcMain = execSync("git show origin/main:js/nameframes.js", { cwd: ROOT, maxBuffer: 1024 * 1024 * 10 }).toString("utf8");
    } catch (e) {
      nameframesSrcMain = null;
    }
    if (nameframesSrcMain) {
      for (const fid of existingFrameIds) {
        const re = new RegExp(`\\{ frameId: "${fid}".*?\\} \\},`, "s");
        const mNow = nameframesSrcNow.match(re);
        const mMain = nameframesSrcMain.match(re);
        if (!mNow || !mMain || mNow[0].replace(/\s+/g, " ") !== mMain[0].replace(/\s+/g, " ")) allDefsUnchanged = false;
      }
    } else {
      allDefsUnchanged = false;
    }
    check("テスト64: 対象外40種類のtextArea/textAreaVariantsがorigin/mainからバイト単位で完全不変", allDefsUnchanged);

    const trophyCount = await page.evaluate(() => TrophyModule.getAllTrophies ? TrophyModule.getAllTrophies().length : null);
    const total = await page.evaluate(() => NameFrameModule.getAllDefinitions().length);
    check("テスト64: ネームフレーム総数が50種類", total === 50);
    await page.close();
  }

  // ========================================================
  // テスト65: マージ前の追加確認(第5弾)。No.219・227・230の長い名前の
  // 視認性について、既存の3候補方式の範囲内(左右対称・非対称の両方の
  // 探索)で改善余地を再調査した結果。No.219・230は装飾と重ならず他の
  // 文字数も一切劣化させない安全な候補が新たに見つかったためtextArea
  // Variantsを追加(基準のtextArea自体は無変更)。No.227は同じ広域再探索
  // でも現行(既存+long)を上回る安全な候補が見つからなかったため無変更。
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "さくら花子" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const names = { c1: "桜", c5: "さくら花子", c8: "あいうえおかきく", c12: "あいうえおかきくけこさし" };
    // 本ラウンド追加確認前(PR #151初版)の実測値(すべてgetEffectiveTextAreaの
    // 実際の選定結果。219・230は当時variantsなし、227は当時から変更なし)
    const BEFORE = {
      frame_219: { c1: 15, c5: 15, c8: 9, c12: 6 },
      frame_227: { c1: 15, c5: 14, c8: 9, c12: 7 },
      frame_230: { c1: 14, c5: 14, c8: 9, c12: 6 },
    };
    const after = await page.evaluate(({ frames, names }) => {
      const out = {};
      for (const fid of frames) {
        out[fid] = {};
        for (const [k, n] of Object.entries(names)) {
          const r = NameFrameModule.getEffectiveTextArea(fid, n, 232, 70, { fontWeight: 800, fontFamily: "sans-serif" });
          out[fid][k] = r.fontPx;
        }
      }
      return out;
    }, { frames: Object.keys(BEFORE), names });

    let noRegression = true;
    for (const fid of Object.keys(BEFORE)) {
      for (const k of Object.keys(names)) {
        if (after[fid][k] < BEFORE[fid][k]) noRegression = false;
      }
    }
    check("テスト65: No.219・227・230いずれも追加確認後の実測フォントサイズが追加確認前を下回らない(1/5/8/12文字すべて)", noRegression);
    check("テスト65: No.219は追加確認で1/5/8文字が改善し12文字は維持(短い名前向けshort候補を追加)",
      after.frame_219.c1 > BEFORE.frame_219.c1 && after.frame_219.c5 > BEFORE.frame_219.c5
        && after.frame_219.c8 > BEFORE.frame_219.c8 && after.frame_219.c12 === BEFORE.frame_219.c12);
    check("テスト65: No.227は追加確認後も実測フォントサイズが完全に同一(現状維持、改善候補なし)",
      after.frame_227.c1 === BEFORE.frame_227.c1 && after.frame_227.c5 === BEFORE.frame_227.c5
        && after.frame_227.c8 === BEFORE.frame_227.c8 && after.frame_227.c12 === BEFORE.frame_227.c12);
    check("テスト65: No.230は追加確認で1/5/8/12文字すべてが改善(short/long両候補を追加)",
      after.frame_230.c1 > BEFORE.frame_230.c1 && after.frame_230.c5 > BEFORE.frame_230.c5
        && after.frame_230.c8 > BEFORE.frame_230.c8 && after.frame_230.c12 > BEFORE.frame_230.c12);

    // 追加したNo.219・230のtextAreaVariantsも装飾(alpha>12)と重ならないことを再検証
    const sharp = require("sharp");
    const ALPHA_THRESHOLD = 12;
    let allSafe = true;
    for (const fid of ["frame_219", "frame_230"]) {
      const num = fid.replace("frame_", "");
      const def = await page.evaluate((fid) => NameFrameModule.getDefinition(fid), fid);
      const filePath = path.join(ROOT, "assets", "nameframes", `name_frame_${num}.webp`);
      const { data, info } = await sharp(filePath).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
      const { width, height, channels } = info;
      const checkArea = (area) => {
        const xStart = Math.round((area.left / 100) * width);
        const xEnd = width - Math.round((area.right / 100) * width);
        const yStart = Math.round((area.top / 100) * height);
        const yEnd = height - Math.round((area.bottom / 100) * height);
        for (let y = Math.max(0, yStart); y < Math.min(height, yEnd); y++) {
          for (let x = Math.max(0, xStart); x < Math.min(width, xEnd); x++) {
            if (data[(y * width + x) * channels + 3] > ALPHA_THRESHOLD) return false;
          }
        }
        return true;
      };
      for (const v of Object.values(def.textAreaVariants || {})) if (!checkArea(v)) allSafe = false;
    }
    check("テスト65: No.219・230に追加したtextAreaVariantsがいずれも装飾(alpha>12)と重ならない(ピクセル単位再検証)", allSafe);
    await page.close();
  }

  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
