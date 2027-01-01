import Foundation
import StoreKit
import UIKit

/// 完全版(非消費型・買い切り)の購入権利の判定結果。
///
/// 権利の根拠はStoreKit 2が署名検証した取引(`VerificationResult.verified`)
/// だけで、アプリ側では購入済みフラグを一切保存しない。
struct WFQEntitlementSnapshot {
    enum Reason: String {
        case owned
        case none
        case revoked
        case unverified
    }

    /// 判定の通し番号。大きいほど新しい。通知・照会・購入・復元のどれで届いても、
    /// JavaScript側はこの番号だけで新旧を判断する
    let revision: Int
    let reason: Reason
    let productID: String
    let transactionID: String?
    /// 取り消し済みの購入とは別に、署名を検証できない購入情報がある
    let hasUnverified: Bool

    var isEntitled: Bool { reason == .owned }

    /// js/entitlement.jsのparseSnapshot()が検査する形式。
    var payload: [String: Any] {
        var data: [String: Any] = [
            "entitled": isEntitled,
            "verified": isEntitled,
            "reason": reason.rawValue,
            "productId": productID,
            "revision": revision,
            "hasUnverified": hasUnverified
        ]
        if let transactionID {
            data["transactionId"] = transactionID
        }
        return data
    }
}

enum WFQStoreError: Error {
    case productUnavailable
}

/// 購入操作の成否。購入権利の状態は`WFQStoreResult.entitlement`で別に返す。
enum WFQPurchaseOutcome {
    case purchased
    case alreadyOwned
    case priceChanged(Product)
    case cancelled
    case pending
    case failed(String)
}

/// 復元操作の成否。購入権利の状態は`WFQStoreResult.entitlement`で別に返す。
enum WFQRestoreOutcome {
    case restored
    case nothingToRestore
    case cancelled
    case failed(String)
}

struct WFQStoreResult<Outcome> {
    let outcome: Outcome
    /// 結果を返す時点の購入権利。確認する前に処理を断った場合だけ`nil`
    let entitlement: WFQEntitlementSnapshot?
}

/// StoreKit 2とのやり取りをまとめたクラス。Capacitorには依存しない。
@MainActor
final class WFQStoreManager {
    let productID: String
    var onEntitlementChange: ((WFQEntitlementSnapshot) -> Void)?

    private var updatesTask: Task<Void, Never>?
    private var isBusy = false
    /// 検証済みの取引の記録。権利の判定は、必ずこの台帳を通して行う
    private var ledger = WFQEntitlementLedger()
    private var revision = 0

    init(productID: String) {
        self.productID = productID
    }

    deinit {
        updatesTask?.cancel()
    }

    /// アプリ外で発生した変化(承認待ち購入の承認、返金、別端末での購入など)の
    /// 監視を始める。取りこぼしを防ぐため、起動直後に一度だけ呼ぶ。
    func start() {
        guard updatesTask == nil else { return }
        log("監視開始 \(ProcessInfo.processInfo.operatingSystemVersionString)")
        updatesTask = Task { [weak self] in
            for await result in StoreKit.Transaction.updates {
                guard let self else { return }
                await self.handleUpdate(result)
            }
        }
    }

    private func handleUpdate(_ result: VerificationResult<StoreKit.Transaction>) async {
        log("updates \(Self.describe(result))")
        // 検証に失敗した取引では解放せず、finish()もしない
        guard case .verified(let transaction) = result,
              isFullVersion(transaction) else { return }
        ledger.receive(Self.fact(from: transaction))
        // ほかの有効な取引を見落とさないよう、一覧も確認してから知らせる
        onEntitlementChange?(await currentEntitlement())
        await transaction.finish()
    }

    private func isFullVersion(_ transaction: StoreKit.Transaction) -> Bool {
        transaction.productID == productID && transaction.productType == .nonConsumable
    }

    private static func fact(from transaction: StoreKit.Transaction) -> WFQEntitlementLedger.Fact {
        WFQEntitlementLedger.Fact(
            id: transaction.id,
            originalID: transaction.originalID,
            originalPurchaseDate: transaction.originalPurchaseDate,
            signedDate: transaction.signedDate,
            isRevoked: transaction.revocationDate != nil
        )
    }

    /// 現在の購入権利。端末に保存済みの署名付き取引から判定するため、
    /// オフラインでも購入済みの利用者を判定できる。
    func currentEntitlement() async -> WFQEntitlementSnapshot {
        await readTransactions()
        return makeSnapshot()
    }

    private func readTransactions() async {
        // 待っている間に、後から始めた照会が先に終わって結果が食い違ったら、
        // どちらが今の状態かを推測せずに照会し直す(続く場合も3回まで)
        for _ in 0..<3 {
            guard await readOnce() else { return }
        }
    }

    /// 一覧を1回照会して台帳に記録する。返り値は、照会し直す必要があるか。
    private func readOnce() async -> Bool {
        let readID = ledger.beginRead()
        var listed: [WFQEntitlementLedger.Fact] = []
        var latest: WFQEntitlementLedger.Fact?
        var sawUnverified = false
        for await result in StoreKit.Transaction.currentEntitlements {
            log("照会\(readID) currentEntitlements \(Self.describe(result))")
            switch result {
            case .verified(let transaction):
                if isFullVersion(transaction) { listed.append(Self.fact(from: transaction)) }
            case .unverified(let transaction, _):
                if transaction.productID == productID { sawUnverified = true }
            }
        }
        // 取り消された取引はcurrentEntitlementsに載らないため、最新の取引も調べる
        let latestResult = await StoreKit.Transaction.latest(for: productID)
        log("照会\(readID) latest \(latestResult.map(Self.describe) ?? "なし")")
        switch latestResult {
        case .verified(let transaction)?:
            if isFullVersion(transaction) { latest = Self.fact(from: transaction) }
        case .unverified?:
            sawUnverified = true
        case nil:
            break
        }
        return ledger.finishRead(readID, listed: listed, latest: latest, sawUnverified: sawUnverified)
    }

    /// この瞬間の台帳から判定し、通し番号を付ける。awaitを挟まないため、番号が
    /// 大きい判定は、それより前の判定が知っていた事実をすべて踏まえている。
    private func makeSnapshot() -> WFQEntitlementSnapshot {
        revision += 1
        let reason: WFQEntitlementSnapshot.Reason
        var transactionID: UInt64?
        switch ledger.decision {
        case .owned(let id):
            reason = .owned
            transactionID = id
        case .revoked(let id):
            reason = .revoked
            transactionID = id
        case .none:
            reason = ledger.hasUnverified ? .unverified : .none
        }
        log("判定\(revision) \(reason.rawValue) id=\(transactionID.map { String($0) } ?? "なし")")
        return WFQEntitlementSnapshot(
            revision: revision,
            reason: reason,
            productID: productID,
            transactionID: transactionID.map { String($0) },
            hasUnverified: ledger.hasUnverified
        )
    }

    func loadProduct() async throws -> Product {
        let products = try await Product.products(for: [productID])
        guard let product = products.first(where: { $0.id == productID && $0.type == .nonConsumable }) else {
            throw WFQStoreError.productUnavailable
        }
        return product
    }

    /// - Parameter expectedDisplayPrice: 画面に表示していた価格。現在のストア価格と
    ///   違う場合は購入を始めず、新しい価格を返して確認し直してもらう。
    func purchase(
        expectedDisplayPrice: String,
        in scene: UIWindowScene?
    ) async -> WFQStoreResult<WFQPurchaseOutcome> {
        guard !isBusy else { return WFQStoreResult(outcome: .failed("in_progress"), entitlement: nil) }
        isBusy = true
        defer { isBusy = false }

        let current = await currentEntitlement()
        if current.isEntitled { return WFQStoreResult(outcome: .alreadyOwned, entitlement: current) }

        let transaction: StoreKit.Transaction
        switch await requestPurchase(expectedDisplayPrice: expectedDisplayPrice, in: scene) {
        case .success(let purchased):
            transaction = purchased
        case .failure(let stop):
            return WFQStoreResult(outcome: stop.outcome, entitlement: makeSnapshot())
        }

        ledger.receive(Self.fact(from: transaction), isPurchaseResult: true)
        await transaction.finish()
        // finish()を待つ間に取り消された場合も含めて、最新の権利を返す
        let latest = await currentEntitlement()
        if latest.isEntitled { return WFQStoreResult(outcome: .purchased, entitlement: latest) }
        let code = latest.reason == .revoked ? "revoked" : "verification_failed"
        return WFQStoreResult(outcome: .failed(code), entitlement: latest)
    }

    private struct PurchaseStop: Error {
        let outcome: WFQPurchaseOutcome
    }

    /// 購入画面を表示し、検証済みの取引を受け取る。
    private func requestPurchase(
        expectedDisplayPrice: String,
        in scene: UIWindowScene?
    ) async -> Result<StoreKit.Transaction, PurchaseStop> {
        func stop(_ outcome: WFQPurchaseOutcome) -> Result<StoreKit.Transaction, PurchaseStop> {
            .failure(PurchaseStop(outcome: outcome))
        }
        guard AppStore.canMakePayments else { return stop(.failed("payments_not_allowed")) }
        do {
            let product = try await loadProduct()
            guard product.displayPrice == expectedDisplayPrice else { return stop(.priceChanged(product)) }

            let result: Product.PurchaseResult
            if #available(iOS 17.0, *), let scene {
                result = try await product.purchase(confirmIn: scene)
            } else {
                result = try await product.purchase()
            }

            switch result {
            case .success(.verified(let transaction)) where isFullVersion(transaction):
                log("購入結果 success \(Self.describe(.verified(transaction)))")
                return .success(transaction)
            case .success:
                return stop(.failed("verification_failed"))
            case .userCancelled:
                return stop(.cancelled)
            case .pending:
                log("購入結果 pending")
                return stop(.pending)
            @unknown default:
                return stop(.failed("store_error"))
            }
        } catch {
            let code = Self.errorCode(for: error)
            return stop(code == "cancelled" ? .cancelled : .failed(code))
        }
    }

    /// 利用者が「購入を復元する」を押したときだけ呼ぶ
    /// (AppStore.sync()はApple Accountの認証画面を表示することがある)。
    func restore() async -> WFQStoreResult<WFQRestoreOutcome> {
        guard !isBusy else { return WFQStoreResult(outcome: .failed("in_progress"), entitlement: nil) }
        isBusy = true
        defer { isBusy = false }

        let current = await currentEntitlement()
        if current.isEntitled { return WFQStoreResult(outcome: .restored, entitlement: current) }

        do {
            try await AppStore.sync()
        } catch {
            let code = Self.errorCode(for: error)
            return WFQStoreResult(
                outcome: code == "cancelled" ? .cancelled : .failed(code),
                entitlement: makeSnapshot()
            )
        }
        // 同期が終わっても、既知の取り消しは消さない。撤回されていれば、新しい
        // 署名の取引が一覧に載るため、台帳がその取引だけを有効に戻す
        let synced = await currentEntitlement()
        return WFQStoreResult(outcome: synced.isEntitled ? .restored : .nothingToRestore, entitlement: synced)
    }

    static func errorCode(for error: Error) -> String {
        if error is URLError { return "network" }
        if error is WFQStoreError { return "product_unavailable" }
        if let storeError = error as? StoreKitError {
            switch storeError {
            case .networkError: return "network"
            case .userCancelled: return "cancelled"
            case .notAvailableInStorefront: return "product_unavailable"
            default: return "store_error"
            }
        }
        if let purchaseError = error as? Product.PurchaseError {
            switch purchaseError {
            case .productUnavailable: return "product_unavailable"
            case .purchaseNotAllowed: return "payments_not_allowed"
            default: return "store_error"
            }
        }
        return "store_error"
    }

    // MARK: - 診断ログ

    /// 権利の根拠になった情報を、Xcodeのコンソールに残す。開発用ビルドだけで
    /// 動き、配布用(Release)のビルドでは何も出力しない。
    private func log(_ message: @autoclosure () -> String) {
        #if DEBUG
        print("[WFQStoreKit] \(message())")
        #endif
    }

    /// 取引の要約。利用者やアカウントを特定できる値は含めず、署名済みデータに
    /// ついても項目名だけを出す(承認待ちを示す項目が無いかを確かめるため)。
    private static func describe(_ result: VerificationResult<StoreKit.Transaction>) -> String {
        let transaction = result.unsafePayloadValue
        var isVerified = false
        if case .verified = result { isVerified = true }
        let json = try? JSONSerialization.jsonObject(with: transaction.jsonRepresentation) as? [String: Any]
        return [
            "id=\(transaction.id)",
            "original=\(transaction.originalID)",
            "検証=\(isVerified ? "済み" : "失敗")",
            "取消=\(transaction.revocationDate.map { $0.ISO8601Format() } ?? "なし")",
            "購入=\(transaction.purchaseDate.ISO8601Format())",
            "署名=\(transaction.signedDate.ISO8601Format())",
            "環境=\(transaction.environment.rawValue)",
            "項目=\((json ?? [:]).keys.sorted().joined(separator: ","))"
        ].joined(separator: " ")
    }
}
