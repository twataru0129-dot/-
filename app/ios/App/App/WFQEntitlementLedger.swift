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
/// 3. 一覧に載っていた取引が、後から始めた照会に無ければ、消えたとみなす。
///    照会が終わった順序は使わない。
/// 4. `latest(for:)`だけにある有効な取引は、購入の根拠にしない。取り消しの検出と、
///    すでに有効と分かっている購入の確認だけに使う。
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

    /// 時点はすべて`clock`の値。照会の時点は、終わった順ではなく始めた順で表す
    private struct Entry {
        var fact: Fact
        /// 一覧に載っていた照会のうち、最後に始めたもの
        var listedAt = 0
        /// 一覧に無かった照会のうち、最後に始めたもの
        var absentAt: Int
        /// 購入結果や新しい署名の通知で、有効だと分かった時点
        var confirmedAt = 0
        var isPurchaseResult = false
        /// 上の根拠を得てから、一覧に載ったことがあるか。購入直後は一覧への反映が
        /// 遅れることがあるため、一度載るまでは、一覧に無くても消えたとみなさない
        var isReflected: Bool

        var isMissing: Bool { isReflected && absentAt > max(listedAt, confirmedAt) }
    }

    /// originalIDごとの記録
    private var entries: [UInt64: Entry] = [:]
    private var clock = 0
    private var lastReadID = 0
    /// 「一覧に無い」と言い切れる照会のうち、最後に始めたもの
    private var lastConclusiveReadID = 0
    /// 最後の照会に、署名を検証できない購入情報があったか
    private(set) var hasUnverified = false

    /// 更新通知や購入結果として、StoreKitから直接受け取った取引を記録する。
    ///
    /// 既知のものより古い署名や、同じ内容の重複した通知は、新しい根拠にならない。
    /// 一覧に載っていた履歴も、一覧から消えたという記録も変えない。
    /// - Parameter isPurchaseResult: 利用者の購入操作への応答。同じ署名でも、
    ///   App Storeがいま有効だと答えたものとして扱う
    mutating func receive(_ fact: Fact, isPurchaseResult: Bool = false) {
        clock += 1
        guard var entry = entries[fact.originalID] else {
            entries[fact.originalID] = Entry(
                fact: fact, absentAt: lastConclusiveReadID, confirmedAt: clock,
                isPurchaseResult: isPurchaseResult, isReflected: false
            )
            return
        }
        let isNewer = fact.signedDate > entry.fact.signedDate
        entry.fact = Self.latest(entry.fact, fact)
        if isNewer || (isPurchaseResult && entry.fact == fact) {
            entry.confirmedAt = clock
            entry.isPurchaseResult = isPurchaseResult
            entry.isReflected = false
        }
        entries[fact.originalID] = entry
    }

    /// 一覧の照会を始める。返り値を`finishRead`に渡す。
    mutating func beginRead() -> Int {
        clock += 1
        return clock
    }

    /// 一覧の照会結果を記録する。照会がどの順に終わっても、最後の結論は変わらない。
    /// - Parameters:
    ///   - listed: `currentEntitlements`にあった取引
    ///   - latest: `latest(for:)`の取引。利用する権利があることまでは示さない
    /// - Returns: 照会し直す必要があるか。一覧にあった有効な取引が、後から始めて
    ///   先に終わった照会には無かった場合に`true`になる
    mutating func finishRead(_ readID: Int, listed: [Fact], latest: Fact?, sawUnverified: Bool) -> Bool {
        var facts = listed
        if let latest, latest.isRevoked || entries[latest.originalID]?.fact.isRevoked == false {
            facts.append(latest)
        }
        for fact in facts {
            guard var entry = entries[fact.originalID] else {
                entries[fact.originalID] = Entry(
                    fact: fact, listedAt: readID, absentAt: lastConclusiveReadID, isReflected: true
                )
                continue
            }
            // 一覧で分かっていた内容の通知は、先に届いていても新しい根拠ではなかった
            if fact.signedDate > entry.fact.signedDate
                || (fact.signedDate == entry.fact.signedDate && !entry.isPurchaseResult) {
                entry.confirmedAt = 0
            }
            if readID > entry.confirmedAt { entry.isReflected = true }
            entry.fact = Self.latest(entry.fact, fact)
            entry.listedAt = max(entry.listedAt, readID)
            entries[fact.originalID] = entry
        }
        if readID > lastReadID {
            lastReadID = readID
            hasUnverified = sawUnverified
        }
        let listedIDs = Set(facts.map(\.originalID))
        // 検証できない購入情報があれば、一覧に無いとは言い切れない
        if !sawUnverified {
            lastConclusiveReadID = max(lastConclusiveReadID, readID)
            for (id, entry) in entries where !listedIDs.contains(id) {
                entries[id]?.absentAt = max(entry.absentAt, readID)
            }
        }
        return listedIDs.contains { id in
            entries[id].map { $0.isMissing && !$0.fact.isRevoked } ?? false
        }
    }

    /// 署名日時が同じで内容が違うことは本来ないが、その場合は解放しない側を採る
    private static func latest(_ known: Fact, _ new: Fact) -> Fact {
        new.signedDate > known.signedDate || (new.signedDate == known.signedDate && new.isRevoked) ? new : known
    }

    var decision: Decision {
        let valid = entries.values.filter { entry in
            !entry.fact.isRevoked && !entry.isMissing && !entries.values.contains { other in
                // 一覧から消えた買い直しも、通知だけで知った古い購入の根拠は打ち消す
                other.fact.originalID != entry.fact.originalID
                    && other.fact.originalPurchaseDate >= entry.fact.signedDate
                    && (other.fact.isRevoked || !other.isMissing || !entry.isReflected)
            }
        }.map(\.fact)
        if let latest = valid.max(by: Self.isOlder) { return .owned(latest.id) }
        // 取り消しは、一覧から消えても事実として残す
        let revoked = entries.values.map(\.fact).filter(\.isRevoked)
        if let latest = revoked.max(by: Self.isOlder) { return .revoked(latest.id) }
        return .none
    }

    /// 最後のIDの比較は、日時がすべて同じ場合に結果を一定にするためだけのもの
    private static func isOlder(_ lhs: Fact, _ rhs: Fact) -> Bool {
        (lhs.originalPurchaseDate, lhs.signedDate, lhs.id) < (rhs.originalPurchaseDate, rhs.signedDate, rhs.id)
    }
}
