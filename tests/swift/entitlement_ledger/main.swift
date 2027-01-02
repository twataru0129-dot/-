// 販売・課金対応 第4段階A: 購入権利の台帳(WFQEntitlementLedger)の単体テスト。
//
// StoreKitもXcodeも使わない。Swiftコンパイラだけで実行できる:
//   swiftc app/ios/App/App/WFQEntitlementLedger.swift \
//     tests/swift/entitlement_ledger/main.swift -o /tmp/wfq_ledger_test && /tmp/wfq_ledger_test
import Foundation

typealias Ledger = WFQEntitlementLedger
typealias Fact = Ledger.Fact

var pass = 0
var failures = 0
func check(_ name: String, _ condition: Bool, _ detail: @autoclosure () -> String = "") {
    if condition { pass += 1; print("PASS:", name) } else { failures += 1; print("FAIL:", name, detail()) }
}

func fact(_ id: UInt64, bought: Int, signed: Int, revoked: Bool = false, original: UInt64? = nil) -> Fact {
    Fact(id: id, originalID: original ?? id, originalPurchaseDate: Date(timeIntervalSince1970: Double(bought)),
         signedDate: Date(timeIntervalSince1970: Double(signed)), isRevoked: revoked)
}

func permutations<T>(_ items: [T]) -> [[T]] {
    guard items.count > 1 else { return [items] }
    return items.indices.flatMap { index -> [[T]] in
        var rest = items
        let item = rest.remove(at: index)
        return permutations(rest).map { [item] + $0 }
    }
}

/// どの順序で届いても同じ結論になることを確かめる
func checkAnyOrder(_ name: String, _ facts: [Fact], _ expected: Ledger.Decision) {
    let results = permutations(facts).map { order -> Ledger.Decision in
        var ledger = Ledger()
        order.forEach { ledger.receive($0) }
        return ledger.decision
    }
    check("\(name)(\(results.count)通りの順序)", results.allSatisfy { $0 == expected }, "\(results)")
}

// 取引IDは、大小が新旧と逆になるようにしてある
let x = fact(90, bought: 100, signed: 101)
let xRefunded = fact(90, bought: 100, signed: 201, revoked: true)
let xReversed = fact(90, bought: 100, signed: 401)
let y = fact(20, bought: 300, signed: 301)
let yRefunded = fact(20, bought: 300, signed: 501, revoked: true)

checkAnyOrder("購入だけ", [x], .owned(90))
checkAnyOrder("購入 → 返金", [x, xRefunded], .revoked(90))
checkAnyOrder("返金 → 返金の撤回", [x, xRefunded, xReversed], .owned(90))
checkAnyOrder("返金 → 再購入", [x, xRefunded, y], .owned(20))
checkAnyOrder("再購入後の返金", [x, xRefunded, y, yRefunded], .revoked(20))
checkAnyOrder("以前の返金を受け取れていなくても、古い購入では解放しない", [x, yRefunded], .revoked(20))
checkAnyOrder("再購入 → 以前の返金の撤回 → 再購入分の返金: 以前の購入が有効", [x, xRefunded, xReversed, y, yRefunded], .owned(90))
checkAnyOrder("復元でIDが変わった取引の返金は、元の取引にも及ぶ",
              [x, fact(91, bought: 100, signed: 501, revoked: true, original: 90)], .revoked(91))
checkAnyOrder("同じ署名日時で内容が食い違う場合は解放しない", [x, fact(90, bought: 100, signed: 101, revoked: true)], .revoked(90))
check("何も受け取っていない", Ledger().decision == .none)

/// 一覧の照会を1回行う
func read(_ ledger: inout Ledger, _ facts: [Fact], unverified: Bool = false) {
    let id = ledger.beginRead()
    _ = ledger.finishRead(id, listed: facts, latest: nil, sawUnverified: unverified)
}

var ledger = Ledger()
ledger.receive(y)
read(&ledger, [])
check("購入直後に一覧への反映が遅れても、権利を保つ", ledger.decision == .owned(20))
read(&ledger, [y])
read(&ledger, [], unverified: true)
check("検証できない購入情報が混ざっていても、権利を保つ", ledger.decision == .owned(20) && ledger.hasUnverified)
read(&ledger, [])
check("一度載った取引が一覧から消えたら、権利なし", ledger.decision == .none && !ledger.hasUnverified)
read(&ledger, [y])
check("一覧に戻れば、権利あり", ledger.decision == .owned(20))

ledger = Ledger()
read(&ledger, [x])
var oldRead = ledger.beginRead()
ledger.receive(xRefunded)
_ = ledger.finishRead(oldRead, listed: [x], latest: nil, sawUnverified: false)
check("照会の途中で返金されたら、その照会の古い「所有」は使わない", ledger.decision == .revoked(90))
read(&ledger, [])
check("返金された取引が一覧から消えても、返金として扱う", ledger.decision == .revoked(90))

// 照会の開始後に受け取った取引は、新しい根拠であれば、その照会に無くても消さない
for (name, known, notice, expected) in [
    ("未登録の取引", [Fact](), x, Ledger.Decision.owned(90)), ("新しい署名", [x], xReversed, .owned(90)),
    ("重複した通知は、新しい根拠にならない", [x], x, .none),
] {
    ledger = Ledger()
    read(&ledger, known)
    oldRead = ledger.beginRead()
    ledger.receive(notice)
    _ = ledger.finishRead(oldRead, listed: [], latest: nil, sawUnverified: false)
    check("照会の開始後に受け取った取引 / \(name)", ledger.decision == expected, "\(ledger.decision)")
}

ledger = Ledger()
read(&ledger, [xRefunded])
read(&ledger, [])
check("一覧で返金と分かった取引が一覧から消えても、返金として扱う", ledger.decision == .revoked(90))

ledger = Ledger()
oldRead = ledger.beginRead()
read(&ledger, [x])
_ = ledger.finishRead(oldRead, listed: [], latest: nil, sawUnverified: false)
check("先に始めた照会に無くても、後から始めた照会で確認した取引は消さない", ledger.decision == .owned(90))

ledger = Ledger()
read(&ledger, [x])
oldRead = ledger.beginRead()
read(&ledger, [])
_ = ledger.finishRead(oldRead, listed: [x], latest: nil, sawUnverified: true)
check("先に始めた照会が後から終わっても、新しい照会の結果を覆さない", ledger.decision == .none && !ledger.hasUnverified)

// 照会が始めた順と違う順序で終わる場合(F1)
let xLater = fact(90, bought: 100, signed: 151)
for (name, known, listed, expected) in [
    ("未登録の取引", [Fact](), x, Ledger.Decision.none), ("登録済みの取引", [x], x, .none),
    ("登録済みの取引の、より新しい署名", [x], xLater, .none), ("より新しい返金", [x], xRefunded, .revoked(90)),
    ("未登録の取引の返金", [], xRefunded, .revoked(90)),
] {
    for isReversed in [false, true] {
        ledger = Ledger()
        read(&ledger, known)
        let first = ledger.beginRead()
        let second = ledger.beginRead()
        var needsReread = false
        var wasOwnedAfterSecond = false
        if isReversed {
            _ = ledger.finishRead(second, listed: [], latest: nil, sawUnverified: false)
            needsReread = ledger.finishRead(first, listed: [listed], latest: nil, sawUnverified: false)
            if case .owned = ledger.decision { wasOwnedAfterSecond = true }
        } else {
            _ = ledger.finishRead(first, listed: [listed], latest: nil, sawUnverified: false)
            _ = ledger.finishRead(second, listed: [], latest: nil, sawUnverified: false)
        }
        let order = isReversed ? "後の空の照会が先に終わる" : "始めた順に終わる"
        check("F1 \(name) / \(order)", ledger.decision == expected && !wasOwnedAfterSecond, "\(ledger.decision)")
        if isReversed {
            check("F1 \(name) / 有効な取引で食い違ったときだけ、照会し直す", needsReread == !listed.isRevoked)
            read(&ledger, [xReversed])
            check("F1 \(name) / 照会し直して新しい署名が載っていれば、権利あり", ledger.decision == .owned(90))
        }
    }
}

// 一覧から消えた後の通知(F2)
let xOlder = fact(90, bought: 100, signed: 100)
for (name, notice, isPurchase, expected) in [
    ("古い署名の通知", xOlder, false, Ledger.Decision.none), ("重複した通知", x, false, .none),
    ("新しい署名の通知", xReversed, false, .owned(90)), ("返金の通知", xRefunded, false, .revoked(90)),
    ("別の取引での買い直し", y, false, .owned(20)), ("購入操作への応答", x, true, .owned(90)),
    ("購入操作への応答でも、古い署名", xOlder, true, .none),
] {
    ledger = Ledger()
    read(&ledger, [x])
    read(&ledger, [])
    ledger.receive(notice, isPurchaseResult: isPurchase)
    let atOnce = ledger.decision
    read(&ledger, [])
    read(&ledger, [])
    check("F2 消えた後に\(name)", atOnce == expected && ledger.decision == expected, "\(atOnce) \(ledger.decision)")
}
for notice in [xOlder, x] {
    ledger = Ledger()
    read(&ledger, [x])
    ledger.receive(notice)
    check("F2 載っている間の古い・重複した通知では、権利を保つ", ledger.decision == .owned(90))
    read(&ledger, [])
    check("F2 その通知で、載っていた履歴は消えない", ledger.decision == .none)
}
ledger = Ledger()
read(&ledger, [x])
read(&ledger, [])
ledger.receive(xReversed)
read(&ledger, [xReversed])
read(&ledger, [])
check("F2 新しい署名で戻った取引も、再び載ってから消えれば権利なし", ledger.decision == .none)
ledger = Ledger()
read(&ledger, [y])
read(&ledger, [])
ledger.receive(x)
check("F2 買い直しが消えた後に、それより古い購入の通知が届いても解放しない", ledger.decision == .none)

ledger = Ledger()
read(&ledger, [x, yRefunded])
read(&ledger, [x])
check("返金された買い直しが一覧から消えても、それより前の購入の古い署名では解放しない", ledger.decision == .revoked(20))

// latest(for:)だけにある有効な取引。Xcodeのテスト環境では、承認待ち(Ask to Buy)の
// 取引が有効な取引として返ることがあるため、購入の根拠にしない
let pending = fact(99, bought: 900, signed: 901)
ledger = Ledger()
_ = ledger.finishRead(ledger.beginRead(), listed: [], latest: pending, sawUnverified: false)
check("承認待ち: latestだけにある取引では解放しない", ledger.decision == .none)
read(&ledger, [])
check("承認待ち: 拒否されて取引が無くなっても無料版のまま", ledger.decision == .none)
ledger.receive(fact(99, bought: 900, signed: 950))
check("承認待ち: 承認の通知(updates)で解放する", ledger.decision == .owned(99))

ledger = Ledger()
_ = ledger.finishRead(ledger.beginRead(), listed: [], latest: pending, sawUnverified: false)
read(&ledger, [pending])
check("承認待ち: 一覧に載れば、承認の通知を逃していても解放する", ledger.decision == .owned(99))

ledger = Ledger()
read(&ledger, [xRefunded])
_ = ledger.finishRead(ledger.beginRead(), listed: [], latest: pending, sawUnverified: false)
check("承認待ち: 返金後の買い直しが承認待ちでも解放しない", ledger.decision == .revoked(90))
_ = ledger.finishRead(ledger.beginRead(), listed: [], latest: xReversed, sawUnverified: false)
check("返金済みの購入は、latestだけでは有効に戻さない", ledger.decision == .revoked(90))

ledger = Ledger()
read(&ledger, [x])
_ = ledger.finishRead(ledger.beginRead(), listed: [x], latest: pending, sawUnverified: false)
check("承認待ち: 既存の購入は有効なまま、その購入で判定する", ledger.decision == .owned(90))
_ = ledger.finishRead(ledger.beginRead(), listed: [], latest: x, sawUnverified: false)
check("一覧が空でも、latestが既知の購入を有効と示せば維持する", ledger.decision == .owned(90))
_ = ledger.finishRead(ledger.beginRead(), listed: [], latest: xRefunded, sawUnverified: false)
check("返金はlatestだけでも検出する", ledger.decision == .revoked(90))

ledger = Ledger()
_ = ledger.finishRead(ledger.beginRead(), listed: [], latest: xRefunded, sawUnverified: false)
check("起動直後でも、latestだけで返金済みと分かる", ledger.decision == .revoked(90))

for newerFirst in [false, true] {
    ledger = Ledger()
    let older = ledger.beginRead()
    let newer = ledger.beginRead()
    var needsReread = false
    if newerFirst { _ = ledger.finishRead(newer, listed: [], latest: x, sawUnverified: false) }
    needsReread = ledger.finishRead(older, listed: [x], latest: x, sawUnverified: false)
    if !newerFirst { _ = ledger.finishRead(newer, listed: [], latest: x, sawUnverified: false) }
    if needsReread { _ = ledger.finishRead(ledger.beginRead(), listed: [], latest: x, sawUnverified: false) }
    check("一覧とlatestが食い違う照会の終わる順を変えても、購入を失わない(\(newerFirst ? "後の照会が先" : "始めた順"))",
          ledger.decision == .owned(90))
}

// 無作為な履歴。購入・返金・返金の撤回を進め、署名済みの情報を無作為な順序で
// (重複も含めて)渡す。すべて渡し終えたら、App Store側の実際の状態と一致すること
struct Random: RandomNumberGenerator {
    var state: UInt64
    mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }
}
struct Purchase { let id: UInt64; let date: Int; var isRevoked = false }

var mismatches: [UInt64] = []
let rounds = 50_000
for seed in 1...UInt64(rounds) {
    var random = Random(state: seed)
    var purchases: [Purchase] = []
    var facts: [Fact] = []
    var now = 100
    for _ in 0..<Int.random(in: 1...7, using: &random) {
        now += 10
        if !purchases.contains(where: { !$0.isRevoked }) && Bool.random(using: &random) {
            purchases.append(Purchase(id: .random(in: 1...1_000_000, using: &random), date: now))
        } else if let index = purchases.indices.randomElement(using: &random) {
            purchases[index].isRevoked.toggle()
        } else {
            continue
        }
        // 変化した取引だけでなく、全取引が署名し直されることもある
        let changed = Bool.random(using: &random) ? purchases : purchases.filter { purchase in
            facts.last(where: { $0.id == purchase.id }).map { $0.isRevoked != purchase.isRevoked } ?? true
        }
        facts += changed.map { fact($0.id, bought: $0.date, signed: now + 1, revoked: $0.isRevoked) }
    }
    var ledger = Ledger()
    for fact in (facts + facts.shuffled(using: &random).prefix(2)).shuffled(using: &random) { ledger.receive(fact) }
    let isOwned: Bool
    if case .owned = ledger.decision { isOwned = true } else { isOwned = false }
    if isOwned != purchases.contains(where: { !$0.isRevoked }) { mismatches.append(seed) }
}
check("無作為な履歴と配送順序\(rounds)通りで、実際の状態と一致する", mismatches.isEmpty, "\(mismatches.count)件 \(mismatches.prefix(5))")

// 照会を無作為に重ねる。通知は決まった時点で届き、照会は任意の順序で終わる。
// 全部終われば、照会を1回ずつ順に行った場合と同じ結論になること。さらに通知が
// 無い場合は、途中でも、終わった照会のうち最後に始めたものの内容と一致すること。
// 重ねた側の照会には、latestだけにある承認待ちの取引も混ぜ、結論に影響しないことを確かめる
enum Step { case begin(Int), finish(Int), notice(Fact, Bool) }
var orderMismatches: [UInt64] = []
var midMismatches: [UInt64] = []
var ownedEnds = 0
for seed in 1...UInt64(rounds) {
    var random = Random(state: seed &* 7919)
    let usesNotices = Bool.random(using: &random)
    let known = [xOlder, x, xLater, xRefunded, xReversed, y, yRefunded]
    var lists: [(facts: [Fact], unverified: Bool)] = []
    var pendings: [Fact?] = []
    var atomic: [Step] = []
    var mixed: [Step] = []
    var open: [Int] = []
    for _ in 0..<Int.random(in: 2...8, using: &random) {
        if usesNotices && Int.random(in: 0..<3, using: &random) == 0 {
            let notice = Step.notice(known.randomElement(using: &random)!, Int.random(in: 0..<4, using: &random) == 0)
            atomic.append(notice)
            mixed.append(notice)
        } else {
            let index = lists.count
            let facts = usesNotices ? known.filter { _ in Int.random(in: 0..<5, using: &random) == 0 } : (Bool.random(using: &random) ? [x] : [])
            lists.append((facts, usesNotices && Int.random(in: 0..<5, using: &random) == 0))
            pendings.append(Bool.random(using: &random) ? pending : nil)
            atomic += [.begin(index), .finish(index)]
            mixed.append(.begin(index))
            open.append(index)
        }
        while !open.isEmpty && Bool.random(using: &random) {
            mixed.append(.finish(open.remove(at: .random(in: open.indices, using: &random))))
        }
    }
    mixed += open.shuffled(using: &random).map { .finish($0) }
    func run(_ steps: [Step], isChecked: Bool) -> Ledger {
        var ledger = Ledger()
        var ids: [Int: Int] = [:]
        var lastFinished = -1
        for step in steps {
            switch step {
            case .begin(let index): ids[index] = ledger.beginRead()
            case .notice(let fact, let isPurchase): ledger.receive(fact, isPurchaseResult: isPurchase)
            case .finish(let index):
                _ = ledger.finishRead(ids[index]!, listed: lists[index].facts, latest: isChecked ? pendings[index] : nil,
                                      sawUnverified: lists[index].unverified)
                lastFinished = max(lastFinished, index)
                if isChecked && !usesNotices && ledger.decision != (lists[lastFinished].facts.isEmpty ? .none : .owned(90)) {
                    midMismatches.append(seed)
                }
            }
        }
        return ledger
    }
    let expected = run(atomic, isChecked: false)
    let actual = run(mixed, isChecked: true)
    if case .owned = actual.decision { ownedEnds += 1 }
    if actual.decision != expected.decision || actual.hasUnverified != expected.hasUnverified { orderMismatches.append(seed) }
}
check("照会が終わる順序を変えた\(rounds)通りで、結論が変わらない", orderMismatches.isEmpty && ownedEnds > 1000, "\(orderMismatches.count)件 \(orderMismatches.prefix(5))")
check("照会だけの場合は、途中の結論も最後に始めた照会と一致する", midMismatches.isEmpty, "\(midMismatches.count)件 \(midMismatches.prefix(5))")

print("\n合計: \(pass + failures)件 / 成功 \(pass)件 / 失敗 \(failures)件")
exit(failures == 0 ? 0 : 1)
