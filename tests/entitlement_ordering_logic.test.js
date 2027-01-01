// 販売・課金対応 第4段階A: 購入権利・価格の「順序」の専用テスト(ブラウザ不要)。
//
// js/entitlement.jsの実物をNodeのvmで動かし、時刻・応答・通知の順序を
// テスト側で決める。
//
// 権利の判定(owned()など)は、作った順に通し番号が付く。「古い判定が遅れて
// 届く」状況は、先に作った判定を後から渡して表す。最終状態だけでなく、配送の
// たびに、途中で一瞬でも古い状態へ戻っていないことを確かめる。
"use strict";

const vm = require("vm");
const fs = require("fs");
const path = require("path");

const source = fs.readFileSync(path.join(__dirname, "../js/entitlement.js"), "utf8") + "\n;EntitlementModule";
const PID = "com.prototype.wfqapp.fullversion";
let revision = 0;
const snapshot = (reason, transactionId) => {
  revision += 1;
  const isOwned = reason === "owned";
  const payload = { revision, hasUnverified: false, entitled: isOwned, verified: isOwned, reason, productId: PID };
  if (transactionId !== undefined) payload.transactionId = String(transactionId);
  return payload;
};
const owned = (id) => snapshot("owned", id || 1);
const revoked = (id) => snapshot("revoked", id || 1);
const none = () => snapshot("none");
const unverified = () => ({ ...snapshot("unverified"), hasUnverified: true });
const price = (displayPrice) => ({ productId: PID, displayPrice });

// 待ち続けたまま終了した場合に、成功扱いにしない
process.exitCode = 1;

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log("PASS:", name); }
  else { fail += 1; console.log("FAIL:", name, detail === undefined ? "" : JSON.stringify(detail)); }
}
const tick = () => new Promise(setImmediate);

function createApp(options) {
  const opts = options || {};
  const t = { now: 1e6, timers: [], queries: [], products: [], purchases: [], restores: [], events: {}, docEvents: {}, history: [] };
  const queue = (list) => (arg) => new Promise((resolve, reject) => list.push({ resolve, reject, arg }));
  const bridge = {
    getEntitlement: queue(t.queries), getProduct: queue(t.products), purchase: queue(t.purchases), restore: queue(t.restores),
    addListener: (name, cb) => { t.subscriptions = (t.subscriptions || 0) + 1; t.emit = cb; },
  };
  const window = {
    Capacitor: { isNativePlatform: () => true, getPlatform: () => opts.platform || "ios", Plugins: opts.noPlugin ? {} : { WFQStoreKit: bridge } },
    addEventListener: (n, cb) => { t.events[n] = cb; },
  };
  const document = { visibilityState: "visible", addEventListener: (n, cb) => { t.docEvents[n] = cb; } };
  t.attachPlugin = () => { window.Capacitor.Plugins.WFQStoreKit = bridge; };
  t.m = vm.runInNewContext(source, {
    window, document, Date: { now: () => t.now },
    setTimeout: (f, ms) => { const timer = { f, at: t.now + ms }; t.timers.push(timer); return timer; },
    clearTimeout: (timer) => { if (timer) timer.off = true; },
  });
  t.m.onEntitlementChange(() => t.history.push(t.m.hasFullVersion()));
  // 仮想時刻を進め、期限が来たタイマーを順に実行する
  t.advance = async (ms) => {
    const end = t.now + ms;
    for (;;) {
      const next = t.timers.filter((x) => !x.off && x.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      next.off = true;
      t.now = next.at;
      next.f();
      await tick();
    }
    t.now = end;
    await tick();
  };
  t.full = () => t.m.hasFullVersion();
  t.status = () => t.m.getStoreState().entitlement;
  return t;
}

async function ready(state) {
  const t = createApp();
  t.queries.shift().resolve(state || none());
  t.products.shift().resolve(price("¥400"));
  await tick();
  t.history.length = 0;
  return t;
}

async function operationTests() {
  // [名前, 始める操作, 途中の通知, 操作の結果(通知より古い/新しい判定), 期待]
  const run = async (kind, build) => {
    const t = await ready();
    const r = kind === "restore" ? t.m.restorePurchases() : t.m.purchaseFullVersion();
    const { notice, result } = build();
    t.emit(notice);
    (kind === "restore" ? t.restores : t.purchases)[0].resolve(result);
    t.out = await r;
    return t;
  };
  const success = (kind, entitlement) => ({ status: kind === "restore" ? "restored" : "purchased", entitlement });

  for (const kind of ["purchase", "restore"]) {
    let t = await run(kind, () => { const old = owned(1); return { notice: revoked(1), result: success(kind, old) }; });
    check(`A-1 ${kind}) 取消の後に、同じ取引の古い成功: 一瞬も解放しない`, !t.full() && !t.history.includes(true) && t.out.reason === "revoked", t.out);
    t = await run(kind, () => { const old = owned(1); return { notice: revoked(2), result: success(kind, old) }; });
    check(`A-2 ${kind}) 取消の後に、別の取引の古い成功: 一瞬も解放しない(R2・R34)`, !t.full() && !t.history.includes(true) && t.out.reason === "revoked", t.out);
    t.queries[0].reject({ code: "network" });
    await tick();
    await t.advance(600000);
    check(`A-3 ${kind}) その後の確認がすべて失敗しても、解放しない(R2b)`, !t.full() && !t.history.includes(true));
    t = await run(kind, () => ({ notice: revoked(1), result: success(kind, owned(2)) }));
    check(`A-4 ${kind}) 対照: 取消の後の正規の再購入は解放する(R36)`, t.full() && t.out.ok);
    t = await run(kind, () => ({ notice: revoked(1), result: success(kind, owned(1)) }));
    check(`A-5 ${kind}) 対照: 取消が撤回されれば、同じ取引でも解放する`, t.full() && t.out.ok);
    t.emit(revoked(1));
    check(`A-6 ${kind}) 成功の後の新しい取消で失効する`, !t.full());
  }

  let t = await run("restore", () => { const old = revoked(1); return { notice: owned(1), result: { status: "nothing_to_restore", entitlement: old } }; });
  check("B-1 所有の後に、同じ取引の古い取消: 一瞬もロックしない(R1)", t.full() && !t.history.includes(false));
  check("B-2 権利があっても、復元が成功したとは報告しない", t.out.ok === false && t.out.reason === "revoked", t.out);
  t = await run("restore", () => ({ notice: owned(1), result: { status: "nothing_to_restore", entitlement: revoked(1) } }));
  check("B-3 対照: 所有の後の新しい取消では失効する(R35)", !t.full() && t.out.reason === "revoked");
  t = await run("restore", () => { const old = none(); return { notice: owned(1), result: { status: "nothing_to_restore", entitlement: old } }; });
  check("B-4 所有の後に、古い「対象なし」: 一瞬もロックしない", t.full() && !t.history.includes(false) && !t.out.ok);

  t = await ready();
  let r = t.m.restorePurchases();
  t.emit(owned(1));
  const old = revoked(1);
  const fresh = owned(1);
  await t.advance(5 * 60 * 1000);
  await r;
  t.queries[0].resolve(fresh);
  await tick();
  t.restores[0].resolve({ status: "nothing_to_restore", entitlement: old });
  await tick();
  check("B-5 応答が無かった復元の古い取消が、確認の後に届いてもロックしない(R8)", t.full() && !t.history.includes(false));

  // 権利の状態と操作の成否の分離
  for (const [name, result, reason] of [
    ["purchase", { status: "cancelled" }, "cancelled"], ["purchase", { status: "pending" }, "pending"],
    ["purchase", { status: "failed", code: "network" }, "network"], ["restore", { status: "failed", code: "network" }, "network"],
    ["restore", { status: "cancelled" }, "cancelled"],
  ]) {
    t = await run(name, () => ({ notice: owned(1), result }));
    check(`B-6 ${name}が「${result.status}」なら、別の経路で権利が確定していても成功と報告しない(R25)`, t.full() && !t.out.ok && t.out.reason === reason, t.out);
  }
  t = await run("restore", () => { const u = unverified(); return { notice: owned(1), result: { status: "nothing_to_restore", entitlement: u } }; });
  check("B-7 未検証の復元を、別の経路の権利で成功に変えない(R33)", t.full() && t.out.reason === "verification_failed", t.out);
  t = await run("purchase", () => ({ notice: none(), result: { status: "failed", code: "network", entitlement: owned(1) } }));
  check("B-8 操作が失敗でも、添えられた新しい権利は反映する", t.full() && !t.out.ok && t.out.reason === "network");

  t = await ready();
  t.m.refreshFromStore();
  r = t.m.purchaseFullVersion();
  const before = none();
  t.purchases[0].resolve({ status: "purchased", entitlement: owned(1) });
  await r;
  t.queries.shift().resolve(before);
  await tick();
  check("B-9 購入前の「未購入」が購入後に届いても、再ロックしない", t.full() && !t.history.includes(false));
}

// 発生順に並べた判定を、あらゆる順序・経路で届ける。届けるたびに、それまでに
// 届いた中で最も新しい判定と一致すること
async function permutationTests() {
  const permute = (list) => (list.length < 2 ? [list]
    : list.flatMap((x, i) => permute([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest])));
  const histories = {
    "購入→返金": () => [owned(7), revoked(7)],
    "購入→返金→撤回": () => [owned(7), revoked(7), owned(7)],
    "購入→返金→再購入": () => [owned(7), revoked(7), owned(3)],
    "返金→再購入→再び返金": () => [revoked(7), owned(3), revoked(3)],
    "未購入→購入→返金→再購入": () => [none(), owned(7), revoked(7), owned(3)],
  };
  const asResult = (kind, e) => {
    if (e.entitled) return { status: kind === "restore" ? "restored" : "purchased", entitlement: e };
    return kind === "restore" ? { status: "nothing_to_restore", entitlement: e } : { status: "failed", code: "store_error", entitlement: e };
  };
  for (const [name, build] of Object.entries(histories)) {
    let count = 0;
    const bad = [];
    const size = build().length;
    for (const kind of ["notice", "query", "purchase", "restore"]) {
      for (let index = 0; index < (kind === "notice" ? 1 : size); index += 1) {
        for (const order of permute([...Array(size).keys()])) {
          const t = await ready();
          const events = build();
          if (kind === "query") t.m.refreshFromStore();
          if (kind === "purchase") t.m.purchaseFullVersion();
          if (kind === "restore") t.m.restorePurchases();
          let newest = null;
          for (const k of order) {
            const e = events[k];
            if (kind === "notice" || k !== index) t.emit(e);
            else if (kind === "query") t.queries[0].resolve(e);
            else (kind === "purchase" ? t.purchases : t.restores)[0].resolve(asResult(kind, e));
            await tick();
            if (!newest || e.revision > newest.revision) newest = e;
            if (t.full() !== newest.entitled) bad.push({ kind, index, order });
          }
          // 状態の変化は、新しい判定が届いたときにしか起きない
          count += 1;
        }
      }
    }
    check(`P ${name}: ${count}通りの経路と順序で、途中も含めて常に最新の判定と一致する`, bad.length === 0, { count: bad.length, first: bad[0] });
  }
}

async function queryTests() {
  // 時間切れ後に始め直した確認と、最初の確認の応答が前後する場合
  const late = async (buildFirst, buildSecond, order) => {
    const t = await ready();
    const first = buildFirst();
    const second = buildSecond();
    t.m.refreshFromStore();
    await t.advance(10000);
    await t.advance(2000);
    const [q1, q2] = t.queries;
    if (order === "old-first") { q1.resolve(first); await tick(); t.mid = t.full(); q2.resolve(second); }
    else { q2.resolve(second); await tick(); q1.resolve(first); }
    await tick();
    return t;
  };
  let t = await late(() => owned(1), () => revoked(1), "old-first");
  check("C-1 古い所有 → 新しい取消: 一瞬も解放しない", !t.full() && !t.history.includes(true));
  t = await late(() => owned(1), () => revoked(1), "new-first");
  check("C-2 新しい取消 → 古い所有: 解放しない", !t.full() && !t.history.includes(true));
  t = await late(() => none(), () => owned(1), "old-first");
  check("C-3 古い未購入 → 新しい所有: 解放する", t.full() && t.mid === false);
  t = await late(() => none(), () => owned(1), "new-first");
  check("C-4 新しい所有 → 古い未購入: 再ロックしない", t.full());

  // 先に始めた照会(Q1)が最後に終わり、いちばん新しい判定になる場合(F3)。
  // 番号は判定した順に付くため、Q2の判定をQ1より先に作る
  for (const trigger of ["recheck", "timeout"]) {
    const overtaken = async (initial, buildSecond, buildFirst) => {
      const a = await ready(initial());
      a.m.refreshFromStore();
      if (trigger === "timeout") { await a.advance(10000); await a.advance(2000); }
      else a.emit({ recheck: true });
      a.queries[1].resolve(buildSecond());
      await tick();
      a.mid = a.full();
      a.queries[0].resolve(buildFirst());
      await tick();
      return a;
    };
    t = await overtaken(() => owned(1), () => owned(1), () => revoked(1));
    check(`F3-1 ${trigger}) 先に始めた照会で分かった最新の取消を、すぐに反映する`, t.mid && !t.full() && t.queries.length === 2);
    t = await overtaken(() => owned(1), () => owned(1), () => ({ ...revoked(1), hasUnverified: true }));
    check(`F3-2 ${trigger}) 未検証の購入を伴う取消も反映する`, !t.full() && t.status() === "unverified");
    t = await overtaken(() => owned(1), () => owned(1), none);
    check(`F3-3 ${trigger}) 最新の「権利なし」も反映する`, !t.full() && t.status() === "not_owned");
    t = await overtaken(none, none, () => owned(1));
    check(`F3-4 ${trigger}) 最新の所有では解放せず、1回だけ照会し直す`, !t.full() && !t.history.includes(true) && t.queries.length === 3);
    t.queries[2].resolve(owned(1));
    await tick();
    check(`F3-5 ${trigger}) 照会し直して所有と確定すれば解放する`, t.full() && t.queries.length === 3);
    t = await overtaken(() => owned(1), () => owned(1), () => ({ ...revoked(1), transactionId: undefined }));
    check(`F3-6 ${trigger}) 不正な応答では状態を変えない`, t.full());
    await t.advance(600000);
    check(`F3-7 ${trigger}) 照会を繰り返し続けない`, t.queries.length === 2, t.queries.length);
  }
  // 使わなかった判定(3)より古い判定(2)が、新しい照会の応答として届く場合
  t = await ready();
  t.m.refreshFromStore();
  t.emit({ recheck: true });
  let second = none();
  t.queries[0].resolve(owned(1));
  await tick();
  check("F3-8 新しい照会の応答を待つ間は、解放も照会もしない", !t.full() && t.queries.length === 2);
  t.queries[1].resolve(second);
  await tick();
  check("F3-9 その応答の方が古ければ、もう1回照会する", !t.full() && t.queries.length === 3);
  t.queries[2].resolve(owned(1));
  await tick();
  check("F3-10 その結果を反映する", t.full() && t.queries.length === 3);
  // 取消(3)を反映した後に、それより古い所有(2)が新しい照会の応答として届く場合
  t = await ready(owned(1));
  t.m.refreshFromStore();
  t.emit({ recheck: true });
  second = owned(1);
  t.queries[0].resolve(revoked(1));
  await tick();
  check("F3-11 新しい照会の応答を待たずに、取消を反映する", !t.full());
  t.queries[1].resolve(second);
  await tick();
  check("F3-12 後から届いた古い所有では、解放しない", !t.full() && t.history.join() === "false");
  // 通信復旧の後に始めた照会が終わってから、復旧前に始めた照会が終わる場合
  for (const [name, initial, buildLate] of [["取消", () => owned(1), () => revoked(1)], ["所有", none, () => owned(1)]]) {
    t = await ready(initial());
    const before = t.full();
    t.m.refreshFromStore();
    await t.advance(10000);
    t.events.online();
    t.queries[1].resolve(initial());
    await tick();
    t.queries[0].resolve(buildLate());
    await tick();
    check(`F3-13 復旧前の照会の「${name}」はそのまま使わず、必ず照会し直す`, t.full() === before && t.queries.length === 3);
    t.queries[2].resolve(buildLate());
    await tick();
    check(`F3-14 照会し直した結果(${name})を反映する`, t.full() === !before);
  }

  t = await ready();
  t.m.refreshFromStore();
  await t.advance(10000);
  t.queries[0].resolve(owned(1));
  await tick();
  check("C-5 次の確認を始める前なら、時間切れ後の応答も使う", t.full());
  await t.advance(60000);
  check("C-6 応答を使えた後は、再試行しない", t.queries.length === 1);

  t = await ready();
  t.m.refreshFromStore();
  await t.advance(10000);
  t.queries[0].reject({ code: "network" });
  await tick();
  await t.advance(600000);
  check("C-7 応答が無くても再試行は3回で終わる", t.queries.length === 4, t.queries.length);
  t.queries[3].resolve(owned(1));
  await tick();
  check("C-8 最後の再試行の応答は、遅れて届いても使う", t.full());

  t = await ready(owned(1));
  t.m.refreshFromStore();
  t.queries[0].resolve(unverified());
  await tick();
  check("C-9 検証できない応答では、検証済みの権利を取り消さず、確認し直す", t.full() && t.status() === "owned");
  await t.advance(2000);
  t.queries[1].resolve(revoked(1));
  await tick();
  check("C-10 再確認で取消と確定すれば失効する", !t.full());

  t = await ready();
  t.m.refreshFromStore();
  t.queries[0].resolve(unverified());
  await tick();
  check("C-11 検証できない購入では解放せず、「未購入」とも断定しない", !t.full() && t.status() === "unverified");
}

async function recheckTests() {
  let t = await ready();
  t.m.refreshFromStore();
  t.events.online();
  t.events.focus();
  t.docEvents.visibilitychange();
  check("E-1 確認中の再確認要求では、すぐに問い合わせを重ねない", t.queries.length === 1);
  t.queries[0].resolve(none());
  await tick();
  check("E-2 確認が終わった後、まとめて1回だけ確認し直す", t.queries.length === 2);
  t.queries[1].resolve(owned(1));
  await tick();
  check("E-3 再確認の結果が反映され、それ以上は繰り返さない", t.full() && t.queries.length === 2);

  t = await ready();
  t.m.refreshFromStore();
  t.events.online();
  await t.advance(10000);
  check("E-4 実行中の確認が時間切れになっても、再確認は失われない", t.queries.length === 2);

  t = await ready();
  t.m.refreshFromStore();
  t.events.focus();
  const outdated = none();
  t.emit(owned(1));
  t.queries[0].resolve(outdated);
  await tick();
  check("E-5 通知で古くなった応答は捨て、予約した再確認は行う", t.full() && !t.history.includes(false) && t.queries.length === 2);

  t = await ready();
  t.m.refreshFromStore();
  t.events.online();
  t.queries[0].resolve(owned(1));
  await tick();
  check("E-12 通信復旧の前に始めた照会の「所有」では解放せず、照会し直す(R23)", !t.full() && t.history.length === 0 && t.queries.length === 2);
  for (const wait of [2000, 10000, 30000, 60000]) {
    t.queries[t.queries.length - 1].reject({ code: "network" });
    await tick();
    await t.advance(wait);
  }
  check("E-13 復旧後の確認がすべて失敗しても、復旧前の結果は使わない(R28)", !t.full() && t.queries.length === 5, t.queries.length);
  t = await ready(owned(1));
  t.m.refreshFromStore();
  t.events.online();
  t.queries[0].resolve(revoked(1));
  await tick();
  check("E-14 復旧前の照会の「取消」でも、確認し直すまで状態を変えない", t.full() && t.queries.length === 2);
  t.queries[1].resolve(revoked(1));
  await tick();
  check("E-15 復旧後の照会で取消と確定すれば失効する", !t.full());
  t = await ready();
  t.m.refreshFromStore();
  t.events.online();
  t.queries[0].resolve(owned(1));
  await tick();
  t.queries[1].resolve(owned(1));
  await tick();
  check("E-16 復旧後の照会で所有と確定すれば解放する", t.full());

  t = await ready();
  t.m.refreshFromStore();
  t.events.focus();
  t.emit({ recheck: true });
  check("E-6 ネイティブからの再確認要求は、すぐに確認し直す", t.queries.length === 2);
  t.queries[0].resolve(owned(1));
  t.queries[1].resolve(none());
  await tick();
  check("E-7 予約分は、始め直した確認で兼ねる", !t.full() && t.queries.length === 2);

  t = createApp({ noPlugin: true });
  check("E-8 iOSでプラグインが無ければ解放しない", !t.full() && t.status() === "error");
  t.attachPlugin();
  await t.advance(2000);
  check("E-9 プラグインの準備が遅れても、再試行で接続する", t.queries.length === 1 && t.subscriptions === 1);
  t.emit(owned(1));
  check("E-10 遅れて接続した後も、通知を受け取れる", t.full());

  t = createApp({ noPlugin: true, platform: "android" });
  await t.advance(600000);
  check("E-11 Android版(プラグインなし)では監視も再試行もしない",
    t.status() === "unsupported" && !t.events.focus && t.timers.filter((x) => !x.off).length === 0);
}

async function priceTests() {
  const reload = async (order) => {
    const t = await ready();
    t.m.loadProduct();
    await t.advance(10000);
    check(`D 時間切れでは古い価格を残さない(${order})`, t.m.getFullVersionPriceLabel() === null);
    t.m.loadProduct();
    const [p1, p2] = t.products;
    (order === "old-first" ? p1 : p2).resolve(price(order === "old-first" ? "¥400" : "¥500"));
    await tick();
    t.mid = t.m.getFullVersionPriceLabel();
    (order === "old-first" ? p2 : p1).resolve(price(order === "old-first" ? "¥500" : "¥400"));
    await tick();
    return t;
  };
  let t = await reload("new-first");
  check("D-1 新しい価格 → 古い価格: 新しい価格のまま", t.m.getFullVersionPriceLabel() === "¥500");
  t = await reload("old-first");
  check("D-2 古い価格 → 新しい価格: 古い価格は一度も使わない", t.mid === null && t.m.getFullVersionPriceLabel() === "¥500");

  t = await ready();
  t.m.loadProduct();
  let r = t.m.purchaseFullVersion();
  t.purchases[0].resolve({ status: "price_changed", product: price("¥500") });
  let out = await r;
  check("D-3 購入時の価格変更を反映し、購入は成立しない", out.reason === "price_changed" && t.m.getFullVersionPriceLabel() === "¥500" && !t.full());
  t.products[0].resolve(price("¥400"));
  await tick();
  check("D-4 価格変更の前に始めた取得の応答は使わない", t.m.getFullVersionPriceLabel() === "¥500");

  t = await ready();
  r = t.m.purchaseFullVersion();
  t.m.loadProduct();
  t.products[0].resolve(price("¥600"));
  await tick();
  t.purchases[0].resolve({ status: "price_changed", product: price("¥500") });
  await r;
  check("D-5 処理中に取得し直した価格を、遅れた価格変更で上書きしない", t.m.getFullVersionPriceLabel() === "¥600");
  check("D-6 その場合は価格を取得し直す", t.products.length === 2);

  for (const bad of [{ ...price("¥400"), productId: "other" }, { displayPrice: "¥400" }, price(" "), price(400), null]) {
    t = createApp();
    t.products[0].resolve(bad);
    await tick();
    out = await t.m.purchaseFullVersion();
    check(`D-7 不正な商品情報(${JSON.stringify(bad)})は表示せず、購入も始めない`,
      t.m.getFullVersionPriceLabel() === null && out.reason === "price_unavailable" && t.purchases.length === 0);
  }

  t = createApp();
  t.events.online();
  t.products[0].reject({ code: "network" });
  await tick();
  t.products[1].resolve(price("¥400"));
  await tick();
  check("D-8 価格の取得中に再接続しても、取得し直しが失われない", t.m.getFullVersionPriceLabel() === "¥400");
}

async function payloadTests() {
  const MAX = "18446744073709551615";
  for (const [label, change] of [
    ["別の商品", { productId: "other" }], ["取消なのに所有", { reason: "revoked" }], ["未検証なのに所有", { verified: false }],
    ["entitledが真偽値でない", { entitled: 1 }], ["理由なし", { reason: undefined }], ["取引IDなし", { transactionId: undefined }],
    ["空の取引ID", { transactionId: " " }], ["数字でない取引ID(R11)", { transactionId: "bad" }], ["数値型の取引ID", { transactionId: 1 }],
    ["先頭が0の取引ID", { transactionId: "01" }], ["負の取引ID", { transactionId: "-1" }], ["64ビットを超える取引ID", { transactionId: "18446744073709551616" }],
    ["改行を含む取引ID", { transactionId: "1\n" }], ["通し番号なし", { revision: undefined }], ["通し番号が文字列", { revision: "999999999" }],
    ["通し番号が小数", { revision: 999999999.5 }], ["通し番号が無限大", { revision: Infinity }], ["未検証の有無が無い", { hasUnverified: undefined }],
  ]) {
    const t = await ready();
    t.emit({ ...owned(), ...change });
    check(`F 解放せず確認し直す: ${label}`, !t.full() && t.queries.length === 1);
  }
  for (const id of ["0", "1", "2000000123456789", MAX]) {
    const t = await ready();
    t.emit({ ...owned(), transactionId: id });
    check(`F 対照: 正規の取引ID ${id} は受け付ける`, t.full());
  }
  for (const [label, build] of [
    ["否定だけ", () => ({ entitled: false })], ["別の商品の未購入", () => ({ ...none(), productId: "other" })],
    ["取引IDの無い取消", () => ({ ...revoked(), transactionId: undefined })], ["検証済みの否定", () => ({ ...none(), verified: true })],
    ["未購入なのに取引ID", () => ({ ...none(), transactionId: "1" })], ["未購入なのに数値の取引ID(R12)", () => ({ ...none(), transactionId: 1 })],
    ["未知の理由", () => ({ ...none(), reason: "x" })], ["通し番号の無い取消", () => ({ ...revoked(), revision: undefined })], ["空", () => null],
    ["未購入なのに未検証の購入がある(F4)", () => ({ ...none(), hasUnverified: true })],
    ["未検証なのに未検証の購入が無い(F4)", () => ({ ...unverified(), hasUnverified: false })],
  ]) {
    const t = await ready(owned(1));
    t.emit(build());
    check(`H 失効させず確認し直す: ${label}`, t.full() && t.queries.length === 1);
  }

  for (const [label, build] of [["欠落", () => undefined], ["矛盾", () => owned(1)], ["未検証", unverified]]) {
    const t = await ready();
    const r = t.m.restorePurchases();
    t.restores[0].resolve({ status: "nothing_to_restore", entitlement: build() });
    const out = await r;
    const status = t.status();
    await t.advance(2000);
    check(`L 復元の「対象なし」が${label}: 確認不能として案内し、確認し直す`,
      out.reason === "verification_failed" && !t.full() && status === "unverified" && t.queries.length === 1, out);
  }
  for (const [name, status] of [["restore", "purchased"], ["restore", "already_owned"], ["restore", "pending"], ["restore", "price_changed"],
    ["purchase", "restored"], ["purchase", "nothing_to_restore"], ["purchase", "unknown"], ["purchase", undefined]]) {
    const t = await ready();
    const r = name === "restore" ? t.m.restorePurchases() : t.m.purchaseFullVersion();
    (name === "restore" ? t.restores : t.purchases)[0].resolve({ status, entitlement: owned(1) });
    const out = await r;
    check(`M ${name}に無い結果「${status}」では解放せず、確認し直す(R13)`, !t.full() && out.reason === "store_error" && t.queries.length === 1, out);
  }
  let t = await ready();
  const r = t.m.purchaseFullVersion();
  t.purchases[0].resolve({ status: "purchased", entitlement: none() });
  check("M 「購入成功」に権利が無ければ、成功と報告しない", (await r).reason === "verification_failed" && !t.full());
  t = await ready(owned(1));
  t.emit({ ...revoked(1), hasUnverified: true });
  check("S8 返金に加えて未検証の購入があれば、ロックした上で確認不能と表示する", !t.full() && t.status() === "unverified");
  for (const build of [none, unverified, () => revoked(1), () => ({ ...revoked(1), hasUnverified: true }), () => ({ ...owned(1), hasUnverified: true })]) {
    t = await ready();
    const payload = build();
    t.emit(payload);
    check(`F4 対照: 矛盾の無い ${payload.reason}・未検証${payload.hasUnverified ? "あり" : "なし"} は受け付ける`,
      t.full() === (payload.reason === "owned") && t.queries.length === 0);
  }
}

async function pendingTests() {
  // 承認待ちの制限中なら、購入を始めずにすぐ結果が返る
  const held = (t) => Promise.race([t.m.purchaseFullVersion(), tick().then(() => ({ reason: "購入を始めた" }))]);
  let t = await ready();
  let r = t.m.purchaseFullVersion();
  t.purchases[0].resolve({ status: "pending" });
  let out = await r;
  check("N-1 保留: 解放しない", out.reason === "pending" && !t.full());
  out = await t.m.purchaseFullVersion();
  check("N-2 承認待ちの間は申請を重ねず、権利を確認し直す", out.reason === "pending_hold" && t.purchases.length === 1 && t.queries.length === 1);
  t.emit(owned(1));
  check("N-3 承認の通知で解放する", t.full());
  t.emit(revoked(1));
  t.m.purchaseFullVersion();
  check("N-4 承認後に返金された場合、承認待ちの制限は残らない", t.purchases.length === 2);

  t = await ready();
  r = t.m.purchaseFullVersion();
  t.purchases[0].resolve({ status: "pending" });
  await r;
  await t.advance(5 * 60 * 1000);
  t.m.purchaseFullVersion();
  check("N-5 却下は通知されないため、5分後には再び申請できる", t.purchases.length === 2);

  t = await ready();
  r = t.m.purchaseFullVersion();
  t.purchases[0].resolve({ status: "pending" });
  await r;
  t.now -= 24 * 3600 * 1000;
  t.m.purchaseFullVersion();
  check("N-6 端末の時計を戻しても、制限が続かない", t.purchases.length === 2);

  t = await ready();
  r = t.m.purchaseFullVersion();
  check("K-1 処理中の購入・復元は拒否する",
    (await t.m.purchaseFullVersion()).reason === "in_progress" && (await t.m.restorePurchases()).reason === "in_progress");
  await t.advance(5 * 60 * 1000);
  out = await r;
  check("K-2 応答が無いままでも、操作不能のままにならない", out.reason === "no_response" && t.m.getStoreState().operation === null);
  t.purchases[0].resolve({ status: "purchased", entitlement: owned(1) });
  await tick();
  check("K-3 遅れて届いた購入成功は反映する", t.full());

  // 承認待ちの制限は、別の操作の結果では解除されない(R10)
  for (const result of [{ status: "cancelled" }, { status: "failed", code: "network" }, { status: "price_changed", product: price("¥400") }]) {
    t = await ready();
    r = t.m.purchaseFullVersion();
    await t.advance(5 * 60 * 1000);
    await r;
    r = t.m.purchaseFullVersion();
    t.purchases[1].resolve({ status: "pending" });
    await r;
    t.purchases[0].resolve(result);
    await tick();
    out = await held(t);
    check(`K-4 古い購入の遅れた「${result.status}」で、新しい承認待ちを解除しない`, out.reason === "pending_hold" && t.purchases.length === 2, out);
  }
  t = await ready();
  r = t.m.purchaseFullVersion();
  await t.advance(5 * 60 * 1000);
  await r;
  r = t.m.purchaseFullVersion();
  t.purchases[0].resolve({ status: "pending" });
  await tick();
  t.purchases[1].resolve({ status: "cancelled" });
  await r;
  check("K-5 逆順) 古い購入の承認待ちは、新しい購入のキャンセルでも解除しない", (await held(t)).reason === "pending_hold");
}

// ------------------------------------------------------------
// 無作為な順序。ストア側で購入・返金・撤回を進めながら、通知・照会・購入・復元の
// 結果を無作為な順に届ける(通知は前後が入れ替わり、重複し、失われることもある)。
// ・途中: 状態が変わるのは、それまでに届いたどの通知・操作結果よりも新しい判定が
//   届いたときだけで、変わった先はその判定と一致する
// ・最後: アプリに戻ったときの確認で、ストアの実際の状態と一致する
function random(seed) {
  let x = seed >>> 0;
  return () => { x = (x + 0x6d2b79f5) >>> 0; let y = Math.imul(x ^ (x >>> 15), 1 | x); y ^= y + Math.imul(y ^ (y >>> 7), 61 | y); return ((y ^ (y >>> 14)) >>> 0) / 4294967296; };
}

async function fuzz(seed) {
  const rnd = random(seed);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const t = createApp();
  const store = { id: 500, state: "none" };
  const judge = () => (store.state === "none" ? none() : store.state === "owned" ? owned(store.id) : revoked(store.id));
  const inbox = [];
  const snapshots = new Map(); // 呼び出し → ネイティブ側で確定した応答
  const problems = [];
  let newestApplied = 0; // 必ず反映される経路(通知・操作結果)で届いた最大の番号
  let newestSeen = 0;
  const change = () => {
    // 再購入のIDは、以前より小さいことも大きいこともある
    if (store.state !== "owned" && rnd() < 0.6) { store.state = "owned"; store.id += Math.floor(rnd() * 9) - 4; }
    else if (store.state === "none") store.state = "owned";
    else store.state = store.state === "owned" ? "revoked" : "owned";
    inbox.push(judge());
  };
  const deliver = async (snapshotPayload, ignorable, send) => {
    const before = t.full();
    t.history.length = 0;
    send();
    await tick();
    if (!snapshotPayload) {
      if (t.full() !== before || t.history.some((x) => x !== before)) problems.push("判定が無いのに変化した");
      return;
    }
    const { revision: n, entitled } = snapshotPayload;
    const changed = t.full() !== before || t.history.some((x) => x !== before);
    if (changed && (n <= newestApplied || t.full() !== entitled)) problems.push("古い判定で変化した");
    if (!ignorable && n > newestSeen && t.full() !== entitled) problems.push("最新の判定が反映されない");
    if (!ignorable) newestApplied = Math.max(newestApplied, n);
    newestSeen = Math.max(newestSeen, n);
  };
  const answer = (kind) => {
    if (kind === "products") return price("¥400");
    const entitlement = judge();
    if (kind === "queries") return entitlement;
    if (rnd() < 0.2) return { status: "failed", code: "network", entitlement };
    if (entitlement.entitled) return { status: kind === "restores" ? "restored" : "already_owned", entitlement };
    return { status: kind === "restores" ? "nothing_to_restore" : "cancelled", entitlement };
  };
  const pendingCalls = () => ["queries", "products", "purchases", "restores"].flatMap((kind) => t[kind].map((call) => [kind, call]));
  const fix = (kind, call) => { if (!snapshots.has(call)) snapshots.set(call, answer(kind)); return snapshots.get(call); };
  const settle = async ([kind, call]) => {
    const value = fix(kind, call);
    t[kind].splice(t[kind].indexOf(call), 1);
    await deliver(kind === "queries" ? value : value.entitlement, kind === "queries", () => call.resolve(value));
  };
  const notify = async () => {
    if (!inbox.length) return;
    const index = Math.floor(rnd() * inbox.length);
    const payload = inbox[index];
    if (rnd() < 0.8) inbox.splice(index, 1);
    if (rnd() < 0.9) await deliver(payload, false, () => t.emit(payload));
  };
  const answerOne = async () => { const c = pendingCalls(); if (c.length) await settle(pick(c)); };
  const actions = [
    change, () => { t.m.purchaseFullVersion(); }, () => { t.m.restorePurchases(); }, () => t.events.focus(), () => t.events.online(),
    () => { t.m.refreshFromStore(); }, () => t.emit({ recheck: true }), () => t.advance(rnd() < 0.5 ? 2000 : 11000),
    notify, notify, () => { const c = pendingCalls(); if (c.length) fix(...pick(c)); }, answerOne, answerOne,
  ];
  for (let i = 0; i < 40; i += 1) await pick(actions)();
  await tick();
  let rounds = 0;
  const drain = async () => {
    while ((inbox.length || pendingCalls().length) && rounds < 400) {
      rounds += 1;
      await (inbox.length && rnd() < 0.5 ? notify() : answerOne());
    }
  };
  await drain();
  t.events.focus();
  await drain();
  if (t.full() !== (store.state === "owned")) problems.push("最後に実際の状態と一致しない");
  if (rounds >= 400 || t.m.getStoreState().operation !== null) problems.push("処理が終わらない");
  return { ok: problems.length === 0, seed, problems };
}

(async () => {
  for (const group of [operationTests, permutationTests, queryTests, recheckTests, priceTests, payloadTests, pendingTests]) {
    await group().catch((err) => check(`${group.name}: 最後まで実行できた`, false, String(err)));
  }
  const COUNT = Number(process.env.FUZZ_COUNT) || 3000;
  const bad = [];
  for (let seed = 1; seed <= COUNT; seed += 1) {
    const r = await fuzz(seed);
    if (!r.ok) bad.push(r);
  }
  check(`Z 無作為な順序${COUNT}通りで、途中で古い状態へ戻らず、最後にストアの状態と一致する`, bad.length === 0, { count: bad.length, first: bad.slice(0, 3) });
  console.log(`\n合計: ${pass + fail}件 / 成功 ${pass}件 / 失敗 ${fail}件`);
  process.exit(fail === 0 ? 0 : 1);
})();
