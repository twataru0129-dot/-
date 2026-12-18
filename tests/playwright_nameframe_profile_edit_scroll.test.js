// ==========================================================
// ネームフレーム直接変更(マイプロフィール画面からのタップ)・ネームフレーム
// 選択画面のフローティングスクロールボタン機能(2026-12-18)専用テスト。
// 既存のバッチ専用ファイルが担う「各フレームの非劣化保証」は対象外とし、
// 本ラウンドで新規に変更した挙動(タップ→選択画面遷移→確定/キャンセルの
// 戻り先、4種のスクロールボタン、手動スクロールとの共存、カード操作との
// 非干渉、レスポンシブ)に絞って検証する。
// 実行方法: node tests/playwright_nameframe_profile_edit_scroll.test.js
// ==========================================================
const { chromium } = require("playwright");
const {
  check, getSummary, waitForHomeReady, newPageWithProfiles, baseProfile,
  awardTrophyForTest, startServer,
} = require("./helpers/nameframes_test_helpers");

(async () => {
  const browser = await chromium.launch();
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}/`;

  // ========================================================
  // テスト1: マイプロフィール画面のネームフレーム(標準フレーム状態)を
  // タップすると、既存のネームフレーム選択画面へ直接遷移する。鉛筆アイコン
  // (編集可能であることを示すバッジ)が表示され、名前文字列とは重ならない
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");

    const badgeInfo = await page.evaluate(() => {
      const el = document.getElementById("myprofile-name-frame");
      const badge = document.querySelector(".myprofile-nameframe-edit-badge");
      const name = document.getElementById("myprofile-name");
      const tag = el ? el.tagName : null;
      const badgeRect = badge ? badge.getBoundingClientRect() : null;
      const nameRect = name ? name.getBoundingClientRect() : null;
      const overlap = badgeRect && nameRect
        ? !(badgeRect.right <= nameRect.left || badgeRect.left >= nameRect.right || badgeRect.bottom <= nameRect.top || badgeRect.top >= nameRect.bottom)
        : null;
      return { tag, hasBadge: !!badge, overlap };
    });
    check("テスト1: マイプロフィールのネームフレーム要素がbutton要素になっている(タップ可能)", badgeInfo.tag === "BUTTON");
    check("テスト1: 編集可能であることを示す鉛筆バッジが表示されている", badgeInfo.hasBadge);
    check("テスト1: 鉛筆バッジがプレイヤー名の文字領域と重ならない", badgeInfo.overlap === false);

    await page.click("#myprofile-name-frame");
    await page.waitForSelector("#screen-nameframe-select.active");
    check("テスト1: 標準フレーム状態でもタップでネームフレーム選択画面へ直接遷移できる", true);
    await page.context().close();
  }

  // ========================================================
  // テスト2: マイプロフィールから開いた場合、選択画面でカードを選んで確定
  // すると、ネームフレーム選択画面ではなくマイプロフィール画面へ戻り、
  // 変更内容が即時反映される
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_5");
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#myprofile-name-frame");
    await page.waitForSelector("#screen-nameframe-select.active");

    const idx1 = await page.evaluate(() => NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === "frame_005") + 1);
    await page.locator("#nameframe-select-list .nameframe-option").nth(idx1).click();
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 3000 });
    const after = await page.evaluate(() => ({
      id: ProfileModule.getActiveProfile().nameFrameId,
      imgSrc: document.getElementById("myprofile-name-frame-img").getAttribute("src"),
      hasCustomClass: document.getElementById("myprofile-name-frame").classList.contains("has-custom-frame"),
    }));
    check("テスト2: マイプロフィールから開いた場合、確定後はマイプロフィール画面へ戻る", true);
    check("テスト2: 確定した変更がProfileModuleに即時反映される", after.id === "frame_005");
    check("テスト2: マイプロフィール画面のフレーム画像・見た目も即時反映される", after.imgSrc && after.imgSrc.includes("frame_005") && after.hasCustomClass);
    await page.context().close();
  }

  // ========================================================
  // テスト3: マイプロフィールから開いて「戻る」(キャンセル相当)を押すと、
  // 装備中のフレームは変更されず、マイプロフィール画面へ戻る
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ nameFrameId: null })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#myprofile-name-frame");
    await page.waitForSelector("#screen-nameframe-select.active");
    await page.click("#btn-nameframe-select-back");
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 3000 });
    const id = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト3: マイプロフィールから開いて戻るを押すと、装備フレームは変更されずマイプロフィールへ戻る", id === null);
    await page.context().close();
  }

  // ========================================================
  // テスト4: プロフィール管理画面(既存の「ネームフレームを変更」ボタン)
  // から開いた場合は、従来どおり確定後も選択画面に留まる(マイプロフィール
  // 起点のみ確定後に自動で戻る、という入口ごとの仕様を維持する)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_5");
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active");
    await page.click("#btn-profile-change-nameframe");
    await page.waitForSelector("#screen-nameframe-select.active");
    const idx1 = await page.evaluate(() => NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === "frame_005") + 1);
    await page.locator("#nameframe-select-list .nameframe-option").nth(idx1).click();
    await page.waitForTimeout(150);
    const afterEquip = await page.evaluate(() => ({
      stillOnSelect: document.getElementById("screen-nameframe-select").classList.contains("active"),
      nameFrameId: ProfileModule.getActiveProfile().nameFrameId,
    }));
    check("テスト4: プロフィール管理画面から開いた場合は、確定後も選択画面に留まる(従来どおり)", afterEquip.stillOnSelect);
    check("テスト4: 確定した変更自体はその場でProfileModuleに反映される", afterEquip.nameFrameId === "frame_005");

    await page.click("#btn-nameframe-select-back");
    await page.waitForSelector("#screen-profile-manage.active", { timeout: 3000 });
    check("テスト4: プロフィール管理画面から開いて戻るを押した場合は、プロフィール管理画面へ戻る(従来どおり)", true);
    await page.context().close();
  }

  // ========================================================
  // テスト5〜8: フローティングスクロールボタン(4種)。ネームフレーム選択
  // 画面にのみ表示され、一覧の最上部/最下部への移動・1画面分の上下移動・
  // 端での無効化・手動スクロールとの整合・最下部カードの選択を妨げないこと
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    // 最下部カード選択テストのため、第10弾までの全フレームを解放しておく
    // (position:fixedの.nameframe-scroll-navはoffsetParentが常にnullになる
    // ため、可視判定は祖先.screenのactiveクラス+computed displayで行う)
    const allTrophyIds = await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => d.trophyId));
    for (const tid of allTrophyIds) await awardTrophyForTest(page, tid);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");

    // テスト5: 他の画面(マイプロフィール)にはスクロールボタンが表示されない
    const navVisibleElsewhere = await page.evaluate(() => {
      const nav = document.querySelector(".nameframe-scroll-nav");
      if (!nav) return false;
      const screen = nav.closest(".screen");
      return getComputedStyle(nav).display !== "none" && screen && screen.classList.contains("active");
    });
    check("テスト5: ネームフレーム選択画面以外(マイプロフィール画面)ではスクロールボタンが表示されない", navVisibleElsewhere === false);

    await page.click("#myprofile-name-frame");
    await page.waitForSelector("#screen-nameframe-select.active");
    await page.waitForTimeout(100);

    const navVisible = await page.evaluate(() => {
      const nav = document.querySelector(".nameframe-scroll-nav");
      if (!nav) return false;
      const screen = nav.closest(".screen");
      return getComputedStyle(nav).display !== "none" && screen && screen.classList.contains("active");
    });
    check("テスト5: ネームフレーム選択画面ではスクロールボタンが表示される", navVisible);

    const initialState = await page.evaluate(() => ({
      topDisabled: document.getElementById("btn-nameframe-scroll-top").disabled,
      upDisabled: document.getElementById("btn-nameframe-scroll-up").disabled,
      downDisabled: document.getElementById("btn-nameframe-scroll-down").disabled,
      bottomDisabled: document.getElementById("btn-nameframe-scroll-bottom").disabled,
      scrollTop: document.scrollingElement.scrollTop,
    }));
    check("テスト6: 画面最上部では最上部移動・上移動ボタンが無効化されている", initialState.topDisabled && initialState.upDisabled);
    check("テスト6: 画面最上部では下移動・最下部移動ボタンは有効", !initialState.downDisabled && !initialState.bottomDisabled);
    check("テスト6: 画面遷移直後はスクロール位置が最上部(0)である", initialState.scrollTop === 0);

    // テスト7: 最下部へ移動ボタン→最下部で上方向のボタンが有効化・下方向が無効化される
    await page.click("#btn-nameframe-scroll-bottom");
    await page.waitForFunction(() => {
      const d = document.scrollingElement;
      return d.scrollTop >= d.scrollHeight - d.clientHeight - 2;
    }, { timeout: 3000 });
    const bottomState = await page.evaluate(() => ({
      topDisabled: document.getElementById("btn-nameframe-scroll-top").disabled,
      downDisabled: document.getElementById("btn-nameframe-scroll-down").disabled,
      bottomDisabled: document.getElementById("btn-nameframe-scroll-bottom").disabled,
    }));
    check("テスト7: 最下部移動ボタンで一覧の最下部まで移動できる", true);
    check("テスト7: 最下部では下移動・最下部移動ボタンが無効化され、上方向のボタンは有効になる", bottomState.downDisabled && bottomState.bottomDisabled && !bottomState.topDisabled);

    // テスト7: 最下部のカード(見落とし防止の重複表示を含め)が確実に選択できる
    const lastCardCount = await page.evaluate(() => document.querySelectorAll("#nameframe-select-list .nameframe-option").length);
    await page.locator("#nameframe-select-list .nameframe-option").nth(lastCardCount - 1).click();
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 3000 });
    // 一覧の先頭カード(index 0)は標準フレームのため、DOM上のカード数(n)に
    // 対してフレーム定義配列は1つ少ない(defs[n-2]が最後のカードに対応する)
    const lastEquipped = await page.evaluate((n) => ProfileModule.getActiveProfile().nameFrameId === NameFrameModule.getAllDefinitions()[n - 2].frameId, lastCardCount);
    check("テスト7: スクロールボタンが最下部のカードのタップ操作を妨げない(正しく装備できる)", lastEquipped);

    // テスト8: 最上部へ移動ボタン・手動スクロールとの共存
    await page.click("#myprofile-name-frame");
    await page.waitForSelector("#screen-nameframe-select.active");
    await page.click("#btn-nameframe-scroll-bottom");
    await page.waitForFunction(() => {
      const d = document.scrollingElement;
      return d.scrollTop >= d.scrollHeight - d.clientHeight - 2;
    }, { timeout: 3000 });
    await page.click("#btn-nameframe-scroll-top");
    await page.waitForFunction(() => document.scrollingElement.scrollTop <= 1, { timeout: 3000 });
    const topAgain = await page.evaluate(() => ({
      topDisabled: document.getElementById("btn-nameframe-scroll-top").disabled,
      bottomDisabled: document.getElementById("btn-nameframe-scroll-bottom").disabled,
    }));
    check("テスト8: 最上部へ移動ボタンで一覧の最上部まで戻れる", topAgain.topDisabled && !topAgain.bottomDisabled);

    // 手動スクロール(window.scrollTo相当)後もボタンの有効/無効状態が追従する
    await page.evaluate(() => window.scrollTo(0, 300));
    await page.waitForTimeout(150);
    const afterManualScroll = await page.evaluate(() => ({
      topDisabled: document.getElementById("btn-nameframe-scroll-top").disabled,
      scrollTop: document.scrollingElement.scrollTop,
    }));
    check("テスト8: 手動スクロール(指・マウス操作相当)後もボタンの無効化状態が正しく追従する", afterManualScroll.scrollTop > 0 && !afterManualScroll.topDisabled);

    // 1画面分の上下移動(down→upで概ね元の位置に戻る)
    const beforeStep = await page.evaluate(() => document.scrollingElement.scrollTop);
    await page.click("#btn-nameframe-scroll-down");
    await page.waitForTimeout(500);
    const afterDown = await page.evaluate(() => document.scrollingElement.scrollTop);
    check("テスト8: 下矢印ボタンで1画面分(端末の表示領域に応じた距離)下へ移動する", afterDown > beforeStep);
    await page.click("#btn-nameframe-scroll-up");
    await page.waitForTimeout(500);
    const afterUp = await page.evaluate(() => document.scrollingElement.scrollTop);
    check("テスト8: 上矢印ボタンで1画面分上へ移動する", afterUp < afterDown);

    await page.context().close();
  }

  // ========================================================
  // テスト9: 既存カードの横幅・配置・サイズはスクロールボタン追加前と
  // 変わっていない(専用の列・右側余白が新設されていないこと)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active");
    await page.click("#btn-profile-change-nameframe");
    await page.waitForSelector("#screen-nameframe-select.active");
    const layout = await page.evaluate(() => {
      const list = document.getElementById("nameframe-select-list");
      const card = list.querySelector(".nameframe-option");
      return {
        listWidth: list.getBoundingClientRect().width,
        cardWidth: card.getBoundingClientRect().width,
        viewportWidth: document.documentElement.clientWidth,
      };
    });
    check("テスト9: カード一覧は画面幅いっぱい(専用の右側余白・専用列が追加されていない)", Math.abs(layout.listWidth - layout.viewportWidth) <= 40);
    check("テスト9: カード自体の横幅は一覧のほぼ全幅のまま(スクロールボタン用の列を確保していない)", layout.cardWidth >= layout.listWidth - 2);
    await page.context().close();
  }

  // ========================================================
  // テスト10: iPhone/iPad/PC相当の画面幅でスクロールボタンが崩れず表示され、
  // 横方向のはみ出しが発生しない
  // ========================================================
  {
    const widths = [320, 390, 768, 1024, 1280];
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#btn-myprofile-edit");
    await page.waitForSelector("#screen-profile-manage.active");
    await page.click("#btn-profile-change-nameframe");
    await page.waitForSelector("#screen-nameframe-select.active");
    let allOk = true;
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: 844 });
      await page.waitForTimeout(80);
      const info = await page.evaluate(() => {
        const nav = document.querySelector(".nameframe-scroll-nav");
        const rect = nav.getBoundingClientRect();
        return {
          withinViewport: rect.right <= document.documentElement.clientWidth + 1 && rect.left >= -1,
          hasHorizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        };
      });
      if (!info.withinViewport || info.hasHorizontalOverflow) allOk = false;
    }
    check("テスト10: 320/390/768/1024/1280px幅のいずれでもスクロールボタンが画面内に収まり、横方向のはみ出しが発生しない", allOk);
    await page.context().close();
  }

  // ========================================================
  // テスト11: 複数プロフィール間でのネームフレーム直接変更機能の分離
  // (p1でマイプロフィールから変更してもp2には波及しない)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile(), baseProfile({ id: "p2", name: "別プロフィール" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_5");
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#myprofile-name-frame");
    await page.waitForSelector("#screen-nameframe-select.active");
    const idx1 = await page.evaluate(() => NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === "frame_005") + 1);
    await page.locator("#nameframe-select-list .nameframe-option").nth(idx1).click();
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 3000 });

    await Promise.all([page.waitForEvent("load"), page.evaluate(() => ProfileModule.switchProfile("p2"))]);
    await waitForHomeReady(page);
    const p2Id = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト11: マイプロフィールからの直接変更は、別プロフィール(p2)には波及しない", p2Id === null);
    await page.context().close();
  }

  // ========================================================
  // テスト12: 鉛筆バッジの「枠の外へはみ出した部分」を正確にタップしても、
  // ネームフレーム選択画面が開く(マイプロフィールのネームフレーム要素
  // #myprofile-name-frame自体の外側にあたる座標でクリックする)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    const clickInfo = await page.evaluate(() => {
      const el = document.getElementById("myprofile-name-frame");
      const badge = document.querySelector(".myprofile-nameframe-edit-badge");
      const elRect = el.getBoundingClientRect();
      const badgeRect = badge.getBoundingClientRect();
      // バッジは円形(border-radius:50%)のため、当たり判定も円の内側に
      // 限られる(bounding box の四隅は円の外になりヒットしない)。
      // バッジの垂直中心の高さで、#myprofile-name-frame自体の右端より
      // 外側にある点を選べば、確実に円の内側かつ枠の外側になる
      const cy = badgeRect.top + badgeRect.height / 2;
      const x = elRect.right + 2;
      const y = cy;
      const outsideButton = x > elRect.right || y > elRect.bottom;
      return { x, y, outsideButton };
    });
    check("テスト12: クリック予定の座標が#myprofile-name-frame自体の矩形の外側にある(はみ出し部分の検証になっている)", clickInfo.outsideButton);
    await page.mouse.click(clickInfo.x, clickInfo.y);
    await page.waitForSelector("#screen-nameframe-select.active", { timeout: 3000 });
    check("テスト12: 鉛筆バッジの枠外のはみ出し部分をタップしても選択画面が開く", true);
    await page.context().close();
  }

  // ========================================================
  // テスト13: 鉛筆バッジのクリック動作を追加しても、既存の名前表示領域・
  // フォントサイズ調整(fitNameTextForFrame)には影響しない
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile({ name: "とても長いプレイヤー名のテストです" })], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_5");
    await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_005"));
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    const before = await page.evaluate(() => {
      const name = document.getElementById("myprofile-name");
      const cs = getComputedStyle(name);
      return { fontSize: cs.fontSize, left: cs.getPropertyValue("--frame-text-left") || "" };
    });
    const badge = await page.evaluate(() => {
      const r = document.querySelector(".myprofile-nameframe-edit-badge").getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.mouse.click(badge.x, badge.y);
    await page.waitForSelector("#screen-nameframe-select.active");
    await page.click("#btn-nameframe-select-back");
    await page.waitForSelector("#screen-profile-myprofile.active");
    const after = await page.evaluate(() => {
      const name = document.getElementById("myprofile-name");
      const cs = getComputedStyle(name);
      return { fontSize: cs.fontSize, left: cs.getPropertyValue("--frame-text-left") || "" };
    });
    check("テスト13: 鉛筆バッジのタップ動作を追加しても、名前のフォントサイズ算出結果は変わらない", before.fontSize === after.fontSize);
    check("テスト13: 鉛筆バッジのタップ動作を追加しても、安全表示領域(--frame-text-left)は変わらない", before.left === after.left);
    await page.context().close();
  }

  // ========================================================
  // テスト14: マイプロフィールのネームフレームをタップして開いた場合も、
  // 未解放のフレームは装備できない(既存の保護がそのまま働く)
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#myprofile-name-frame");
    await page.waitForSelector("#screen-nameframe-select.active");
    const idx5 = await page.evaluate(() => NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === "frame_005") + 1);
    const lockedCard = await page.evaluate((n) => {
      const card = document.querySelectorAll("#nameframe-select-list .nameframe-option")[n];
      return { disabled: card.disabled, locked: card.classList.contains("is-locked") };
    }, idx5);
    check("テスト14: マイプロフィール起点でも未獲得フレームはロック表示(押せない)のまま", lockedCard.disabled && lockedCard.locked);
    const idOnActive = await page.evaluate(() => ProfileModule.changeProfileNameFrame("p1", "frame_005"));
    check("テスト14: マイプロフィール起点でも未解放フレームの直接装備(API経由)は拒否される", idOnActive.ok === false);
    await page.context().close();
  }

  // ========================================================
  // テスト15: マイプロフィールからの変更内容は、再読み込み後も保持される
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    await awardTrophyForTest(page, "trophy_5");
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#myprofile-name-frame");
    await page.waitForSelector("#screen-nameframe-select.active");
    const idx5 = await page.evaluate(() => NameFrameModule.getAllDefinitions().findIndex((d) => d.frameId === "frame_005") + 1);
    await page.locator("#nameframe-select-list .nameframe-option").nth(idx5).click();
    await page.waitForSelector("#screen-profile-myprofile.active", { timeout: 3000 });
    await page.reload({ waitUntil: "load" });
    await waitForHomeReady(page);
    const afterReload = await page.evaluate(() => ProfileModule.getActiveProfile().nameFrameId);
    check("テスト15: マイプロフィールから変更した内容は、再読み込み後も保持される", afterReload === "frame_005");
    await page.context().close();
  }

  // ========================================================
  // テスト16: 最下部まで移動した状態で、最後のカードとスクロールボタンが
  // 実際に(矩形として)重ならないことを直接検証する
  // ========================================================
  {
    const page = await newPageWithProfiles(browser, [baseProfile()], "p1");
    await page.goto(base, { waitUntil: "load" });
    await waitForHomeReady(page);
    const allTrophyIds = await page.evaluate(() => NameFrameModule.getAllDefinitions().map((d) => d.trophyId));
    for (const tid of allTrophyIds) await awardTrophyForTest(page, tid);
    await page.click("#btn-profile-open");
    await page.waitForSelector("#screen-profile-myprofile.active");
    await page.click("#myprofile-name-frame");
    await page.waitForSelector("#screen-nameframe-select.active");
    await page.click("#btn-nameframe-scroll-bottom");
    await page.waitForFunction(() => {
      const d = document.scrollingElement;
      return d.scrollTop >= d.scrollHeight - d.clientHeight - 2;
    }, { timeout: 3000 });
    const overlapInfo = await page.evaluate(() => {
      const cards = document.querySelectorAll("#nameframe-select-list .nameframe-option");
      const last = cards[cards.length - 1];
      const nav = document.querySelector(".nameframe-scroll-nav");
      const lastRect = last.getBoundingClientRect();
      const navRect = nav.getBoundingClientRect();
      const overlap = !(lastRect.right <= navRect.left || lastRect.left >= navRect.right || lastRect.bottom <= navRect.top || lastRect.top >= navRect.bottom);
      return { overlap };
    });
    check("テスト16: 一覧の最下部まで移動しても、最後のカードとスクロールボタンの矩形が重ならない", overlapInfo.overlap === false);
    await page.context().close();
  }

  const { pass, fail } = getSummary();
  console.log(`\n合計: ${pass} 件成功 / ${fail} 件失敗`);
  await browser.close();
  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
