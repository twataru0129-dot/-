// 販売・課金対応 第4段階A: 購入権利・価格の「順序」の専用テスト(ブラウザ不要)。
//
// js/entitlement.jsの実物をNodeのvmで動かし、時刻・応答・通知の順序を
// テスト側で決める。前半は個別の順序、後半は無作為に作った順序で、最後に
// 必ずストアの実際の状態と一致することを確かめる。
"use strict";

const vm = require("vm");
const fs = require("fs");
const path = require("path");

const source = fs.readFileSync(path.join(__dirname, "../js/entitlement.js"), "utf8") + "\n;EntitlementModule";
const PID = "com.prototype.wfqapp.fullversion";
const owned = (id) => ({ entitled: true, verified: true, reason: "owned", productId: PID, transactionId: String(id || 1) });
const revoked = (id) => ({ entitled: false, verified: false, reason: "revoked", productId: PID, transactionId: String(id || 1) });
const none = () => ({ entitled: false, verified: false, reason: "none", productId: PID });
const unverified = () => ({ ...none(), reason: "unverified" });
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
  let t = await ready();
  let r = t.m.purchaseFullVersion();
  t.emit(revoked(1));
  t.purchases[0].resolve({ status: "purchased", entitlement: owned(1) });
  let out = await r;
  check("A-1 取消 → 古い購入成功: 解放せず、一瞬も解放しない", !t.full() && !t.history.includes(true) && out.reason === "revoked", out);
  check("A-2 食い違いの後、最新の状態を問い合わせ直す", t.queries.length === 1);

  t = await ready();
  r = t.m.purchaseFullVersion();
  t.purchases[0].resolve({ status: "purchased", entitlement: owned(1) });
  out = await r;
  check("A-3 逆順) 購入成功: 解放する", t.full() && out.ok);
  t.emit(revoked(1));
  check("A-4 逆順) 購入成功 → 取消: 失効する", !t.full());

  t = await ready();
  r = t.m.purchaseFullVersion();
  t.emit(revoked(1));
  t.purchases[0].resolve({ status: "purchased", entitlement: owned(2) });
  out = await r;
  check("A-5 以前の取引の取消中に、正規に買い直した取引は解放する", t.full() && out.ok);

  t = await ready(revoked(1));
  r = t.m.restorePurchases();
  t.restores[0].resolve({ status: "restored", entitlement: owned(1) });
  out = await r;
  check("A-6 取消の撤回後に始めた復元は、同じ取引でも解放する", t.full() && out.ok);

  t = await ready();
  r = t.m.restorePurchases();
  t.emit(owned(1));
  t.restores[0].resolve({ status: "nothing_to_restore", entitlement: none() });
  out = await r;
  check("B-1 所有の通知 → 古い「対象なし」: 再ロックせず、成功として案内する", t.full() && !t.history.includes(false) && out.status === "restored", out);
  check("B-2 食い違いの後、最新の状態を問い合わせ直す", t.queries.length === 1);

  t = await ready();
  r = t.m.restorePurchases();
  t.restores[0].resolve({ status: "nothing_to_restore", entitlement: none() });
  out = await r;
  t.emit(owned(1));
  check("B-3 逆順) 「対象なし」 → 所有の通知: 解放する", t.full() && out.reason === "nothing_to_restore");

  t = await ready();
  r = t.m.restorePurchases();
  t.emit(revoked(1));
  t.restores[0].resolve({ status: "restored", entitlement: owned(1) });
  out = await r;
  check("B-4 取消 → 古い復元成功: 解放しない", !t.full() && out.reason === "revoked");

  t = await ready(owned(1));
  r = t.m.restorePurchases();
  t.restores[0].resolve({ status: "nothing_to_restore", entitlement: revoked(1) });
  out = await r;
  check("B-5 復元で返金が判明: 失効し、返金として案内する", !t.full() && out.reason === "revoked");

  for (const result of [{ status: "cancelled" }, { status: "pending" }, { status: "failed", code: "network" }]) {
    t = await ready();
    r = t.m.purchaseFullVersion();
    t.emit(owned(1));
    t.purchases[0].resolve(result);
    out = await r;
    check(`B-6 処理中に購入済みと確定 → 古い「${result.status}」: 失敗と案内しない`, t.full() && out.status === "already_owned", out);
  }

  t = await ready();
  t.m.refreshFromStore();
  r = t.m.purchaseFullVersion();
  t.queries.shift().resolve(none());
  await tick();
  t.purchases[0].resolve({ status: "purchased", entitlement: owned(1) });
  out = await r;
  check("B-7 購入中の再確認が「未購入」でも、検証済みの購入は解放する", t.full() && out.ok);
  check("B-8 その場合も最新の状態を確認し直す", t.queries.length === 1);

  t = await ready();
  t.m.refreshFromStore();
  r = t.m.purchaseFullVersion();
  t.purchases[0].resolve({ status: "purchased", entitlement: owned(1) });
  await r;
  t.queries.shift().resolve(none());
  await tick();
  check("B-9 購入前に始めた確認の「未購入」が購入後に届いても、再ロックしない", t.full());
}

async function queryTests() {
  // 時間切れ後に始め直した確認と、最初の確認の応答が前後する場合
  const late = async (first, second, order) => {
    const t = await ready();
    t.m.refreshFromStore();
    await t.advance(10000);
    await t.advance(2000);
    const [q1, q2] = t.queries;
    if (order === "old-first") { q1.resolve(first); await tick(); t.mid = t.full(); q2.resolve(second); }
    else { q2.resolve(second); await tick(); q1.resolve(first); }
    await tick();
    return t;
  };
  let t = await late(owned(1), revoked(1), "old-first");
  check("C-1 古い所有 → 新しい取消: 一瞬も解放しない", !t.full() && !t.history.includes(true));
  t = await late(owned(1), revoked(1), "new-first");
  check("C-2 新しい取消 → 古い所有: 解放しない", !t.full() && !t.history.includes(true));
  t = await late(none(), owned(1), "old-first");
  check("C-3 古い未購入 → 新しい所有: 解放する", t.full() && t.mid === false);
  t = await late(none(), owned(1), "new-first");
  check("C-4 新しい所有 → 古い未購入: 再ロックしない", t.full());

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
  t.emit(owned(1));
  t.queries[0].resolve(none());
  await tick();
  check("E-5 通知で古くなった応答は捨て、予約した再確認は行う", t.full() && t.queries.length === 2);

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
  for (const [label, bad] of [
    ["別の商品", { ...owned(), productId: "other" }], ["取消なのに所有", { ...owned(), reason: "revoked" }],
    ["未検証なのに所有", { ...owned(), verified: false }], ["取引IDなし", { ...owned(), transactionId: undefined }],
    ["理由なし", { ...owned(), reason: undefined }], ["空の取引ID", { ...owned(), transactionId: " " }],
  ]) {
    const t = await ready();
    t.emit(bad);
    check(`F 解放しない: ${label}`, !t.full() && t.queries.length === 1);
  }
  for (const [label, bad] of [
    ["否定だけ", { entitled: false }], ["別の商品の未購入", { ...none(), productId: "other" }], ["取引IDの無い取消", { ...revoked(), transactionId: undefined }],
    ["検証済みの否定", { ...none(), verified: true }], ["未購入なのに取引ID", { ...none(), transactionId: "1" }], ["未知の理由", { ...none(), reason: "x" }], ["空", null],
  ]) {
    const t = await ready(owned(1));
    t.emit(bad);
    check(`H 失効させず確認し直す: ${label}`, t.full() && t.queries.length === 1);
  }
  for (const [label, entitlement] of [["未検証", unverified()], ["欠落", undefined], ["矛盾", owned(1)]]) {
    const t = await ready();
    const r = t.m.restorePurchases();
    t.restores[0].resolve({ status: "nothing_to_restore", entitlement });
    const out = await r;
    check(`L 復元の「対象なし」が${label}: 確認不能として案内し、確認し直す`,
      out.reason === "verification_failed" && !t.full() && t.status() === "unverified" && t.queries.length === 1, out);
  }
}

async function pendingTests() {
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
}

// ------------------------------------------------------------
// 無作為な順序。ストア側で購入・返金を進めながら、通知・問い合わせ・購入・
// 復元の応答を無作為な順に届け、すべて届いた時点で一致することを確かめる
function random(seed) {
  let x = seed >>> 0;
  return () => { x = (x + 0x6d2b79f5) >>> 0; let y = Math.imul(x ^ (x >>> 15), 1 | x); y ^= y + Math.imul(y ^ (y >>> 7), 61 | y); return ((y ^ (y >>> 14)) >>> 0) / 4294967296; };
}

async function fuzz(seed) {
  const rnd = random(seed);
  const t = createApp();
  const store = { id: 0, state: none() };
  const inbox = []; // 届いていない通知。発生順に届く
  const snapshots = new Map(); // 呼び出し → ネイティブ側で確定した応答
  const change = () => {
    if (store.state.entitled) store.state = revoked(store.id);
    else { store.id += 1; store.state = owned(store.id); }
    inbox.push(store.state);
  };
  const answer = (kind) => {
    if (kind === "queries") return store.state;
    if (kind === "products") return price("¥400");
    if (store.state.entitled) return { status: kind === "restores" ? "restored" : "already_owned", entitlement: store.state };
    return kind === "restores" ? { status: "nothing_to_restore", entitlement: store.state } : { status: "cancelled" };
  };
  const pendingCalls = () => ["queries", "products", "purchases", "restores"].flatMap((kind) => t[kind].map((call) => [kind, call]));
  const settle = (kind, call) => {
    if (!snapshots.has(call)) snapshots.set(call, answer(kind));
    call.resolve(snapshots.get(call));
    t[kind].splice(t[kind].indexOf(call), 1);
  };
  const actions = [
    change, () => { t.m.purchaseFullVersion(); }, () => { t.m.restorePurchases(); }, () => t.events.focus(), () => t.events.online(),
    () => { t.m.refreshFromStore(); }, () => t.emit({ recheck: true }), () => t.advance(rnd() < 0.5 ? 2000 : 11000),
    () => { if (inbox.length) t.emit(inbox.shift()); }, () => { if (inbox.length) t.emit(inbox.shift()); },
    () => { const c = pendingCalls(); if (c.length) { const [k, call] = c[Math.floor(rnd() * c.length)]; if (!snapshots.has(call)) snapshots.set(call, answer(k)); } },
    () => { const c = pendingCalls(); if (c.length) settle(...c[Math.floor(rnd() * c.length)]); },
    () => { const c = pendingCalls(); if (c.length) settle(...c[Math.floor(rnd() * c.length)]); },
  ];
  for (let i = 0; i < 40; i += 1) {
    await actions[Math.floor(rnd() * actions.length)]();
    if (rnd() < 0.7) await tick();
  }
  await tick(); // 最後の応答の処理を終えてから、残りを数える
  let rounds = 0;
  while ((inbox.length || pendingCalls().length) && rounds < 300) {
    rounds += 1;
    const c = pendingCalls();
    if (inbox.length && (rnd() < 0.5 || !c.length)) t.emit(inbox.shift());
    else settle(...c[Math.floor(rnd() * c.length)]);
    await tick();
  }
  return { ok: t.full() === store.state.entitled && rounds < 300 && t.m.getStoreState().operation === null, seed, rounds };
}

(async () => {
  for (const group of [operationTests, queryTests, recheckTests, priceTests, payloadTests, pendingTests]) {
    await group().catch((err) => check(`${group.name}: 最後まで実行できた`, false, String(err)));
  }
  const COUNT = Number(process.env.FUZZ_COUNT) || 3000;
  const bad = [];
  for (let seed = 1; seed <= COUNT; seed += 1) {
    const r = await fuzz(seed);
    if (!r.ok) bad.push(r);
  }
  check(`Z 無作為な順序${COUNT}通りで、最後に必ずストアの状態と一致する`, bad.length === 0, { count: bad.length, first: bad.slice(0, 3) });
  console.log(`\n合計: ${pass + fail}件 / 成功 ${pass}件 / 失敗 ${fail}件`);
  process.exit(fail === 0 ? 0 : 1);
})();
