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
    ledger.finishRead(id, facts: facts, sawUnverified: unverified)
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
ledger.finishRead(oldRead, facts: [x], sawUnverified: false)
check("照会の途中で返金されたら、その照会の古い「所有」は使わない", ledger.decision == .revoked(90))
read(&ledger, [])
check("返金された取引が一覧から消えても、返金として扱う", ledger.decision == .revoked(90))

ledger = Ledger()
read(&ledger, [x])
oldRead = ledger.beginRead()
ledger.receive(x)
ledger.finishRead(oldRead, facts: [], sawUnverified: false)
check("照会の開始後に受け取った取引は、その照会に無くても消さない", ledger.decision == .owned(90))

ledger = Ledger()
read(&ledger, [xRefunded])
read(&ledger, [])
check("一覧で返金と分かった取引が一覧から消えても、返金として扱う", ledger.decision == .revoked(90))

ledger = Ledger()
oldRead = ledger.beginRead()
read(&ledger, [x])
ledger.finishRead(oldRead, facts: [], sawUnverified: false)
check("先に始めた照会に無くても、後から始めた照会で確認した取引は消さない", ledger.decision == .owned(90))

ledger = Ledger()
read(&ledger, [x])
oldRead = ledger.beginRead()
read(&ledger, [])
ledger.finishRead(oldRead, facts: [x], sawUnverified: true)
check("先に始めた照会が後から終わっても、新しい照会の結果を覆さない", ledger.decision == .none && !ledger.hasUnverified)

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

print("\n合計: \(pass + failures)件 / 成功 \(pass)件 / 失敗 \(failures)件")
exit(failures == 0 ? 0 : 1)
