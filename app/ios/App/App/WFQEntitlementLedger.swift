import Foundation

/// App Storeが署名した取引情報だけから、完全版の購入権利を決める台帳。
///
/// StoreKitにもCapacitorにも依存しない値型で、単体で検証できる
/// (tests/swift/entitlement_ledger/main.swift)。署名の検証と商品の照合は
/// 呼び出し元(`WFQStoreManager`)が済ませておく。
///
/// 新旧の判断(届いた順序や取引IDの大小は使わない):
/// 1. 同じ購入(復元でIDが変わった取引を含む)の情報は、App Storeが署名した
///    日時が新しいものを採用する。返金も返金の撤回も、新しい署名で届く。
/// 2. 買い直しは、以前の購入が無効になった後にしか起きない。そのため、以前の
///    購入の「有効」という情報は、買い直しより後に署名されたものだけを使う。
struct WFQEntitlementLedger {
    struct Fact: Equatable {
        let id: UInt64
        /// 最初の取引のID。復元で作られた取引でも変わらない
        let originalID: UInt64
        let originalPurchaseDate: Date
        let signedDate: Date
        let isRevoked: Bool
    }

    enum Decision: Equatable {
        case owned(UInt64)
        case revoked(UInt64)
        case none
    }

    private struct Entry {
        var fact: Fact
        /// 最後に存在を確認した時点
        var lastSeen: Int
        /// StoreKitの一覧に載ったことがあるか。購入直後は反映が遅れることがある
        var wasListed: Bool
        /// StoreKitの一覧から消えたと分かった時点
        var missingSince: Int?
    }

    /// originalIDごとの記録
    private var entries: [UInt64: Entry] = [:]
    private var clock = 0
    private var lastReadID = 0
    /// 最後の照会に、署名を検証できない購入情報があったか
    private(set) var hasUnverified = false

    /// 更新通知や購入結果として、StoreKitから直接受け取った取引を記録する。
    mutating func receive(_ fact: Fact) {
        clock += 1
        merge(fact, seenAt: clock, isListed: false)
    }

    /// 一覧の照会を始める。返り値を`finishRead`に渡す。
    mutating func beginRead() -> Int {
        clock += 1
        return clock
    }

    /// 一覧の照会結果を記録する。
    mutating func finishRead(_ readID: Int, facts: [Fact], sawUnverified: Bool) {
        for fact in facts {
            merge(fact, seenAt: readID, isListed: true)
        }
        if readID > lastReadID {
            lastReadID = readID
            hasUnverified = sawUnverified
        }
        // 検証できない購入情報があれば、一覧に無いとは言い切れない
        guard !sawUnverified else { return }
        let listedIDs = Set(facts.map(\.originalID))
        for (id, entry) in entries
        where !listedIDs.contains(id) && entry.wasListed && entry.lastSeen < readID && entry.missingSince == nil {
            entries[id]?.missingSince = readID
        }
    }

    private mutating func merge(_ fact: Fact, seenAt: Int, isListed: Bool) {
        guard var entry = entries[fact.originalID] else {
            entries[fact.originalID] = Entry(fact: fact, lastSeen: seenAt, wasListed: isListed, missingSince: nil)
            return
        }
        let isNewer = fact.signedDate > entry.fact.signedDate
        // 署名日時が同じで内容が違うことは本来ないが、その場合は解放しない側を採る
        if isNewer || (fact.signedDate == entry.fact.signedDate && fact.isRevoked) {
            entry.fact = fact
        }
        if let missingSince = entry.missingSince, isNewer || seenAt > missingSince {
            entry.missingSince = nil
        }
        if seenAt > entry.lastSeen {
            entry.lastSeen = seenAt
            entry.wasListed = isListed
        }
        entries[fact.originalID] = entry
    }

    var decision: Decision {
        // 取り消しは、一覧から消えても事実として残す
        let facts = entries.values.filter { $0.missingSince == nil || $0.fact.isRevoked }.map(\.fact)
        let valid = facts.filter { fact in
            !fact.isRevoked && !facts.contains {
                $0.originalID != fact.originalID && $0.originalPurchaseDate >= fact.signedDate
            }
        }
        if let latest = valid.max(by: Self.isOlder) { return .owned(latest.id) }
        if let latest = facts.filter(\.isRevoked).max(by: Self.isOlder) { return .revoked(latest.id) }
        return .none
    }

    /// 最後のIDの比較は、日時がすべて同じ場合に結果を一定にするためだけのもの
    private static func isOlder(_ lhs: Fact, _ rhs: Fact) -> Bool {
        (lhs.originalPurchaseDate, lhs.signedDate, lhs.id) < (rhs.originalPurchaseDate, rhs.signedDate, rhs.id)
    }
}
