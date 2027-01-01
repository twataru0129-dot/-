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

    let reason: Reason
    let productID: String
    let transactionID: String?
    /// 判定を始めた時点の`WFQStoreManager.changeCount`
    let changeCount: Int

    var isEntitled: Bool { reason == .owned }

    /// js/entitlement.jsのparseEntitlement()が検査する形式。
    var payload: [String: Any] {
        var data: [String: Any] = [
            "entitled": isEntitled,
            "verified": isEntitled,
            "reason": reason.rawValue,
            "productId": productID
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

enum WFQPurchaseOutcome {
    case purchased(WFQEntitlementSnapshot)
    case alreadyOwned(WFQEntitlementSnapshot)
    case priceChanged(Product)
    case cancelled
    case pending
    case failed(String)
}

enum WFQRestoreOutcome {
    case restored(WFQEntitlementSnapshot)
    case nothingToRestore(WFQEntitlementSnapshot)
    case cancelled
    case failed(String)
}

/// StoreKit 2とのやり取りをまとめたクラス。Capacitorには依存しない。
@MainActor
final class WFQStoreManager {
    let productID: String
    var onEntitlementChange: ((WFQEntitlementSnapshot) -> Void)?

    private var updatesTask: Task<Void, Never>?
    private var isBusy = false
    /// 取引の更新・購入完了を受け取るたびに増やす。判定の途中で変わったら判定し直す。
    private var changeCount = 0
    /// この起動中に取り消しを確認した取引。StoreKitの一覧に古い「所有」が残って
    /// いても解放しない。取り消しが撤回された場合は、更新通知で取り除く。
    private var revokedTransactionIDs: Set<UInt64> = []
    /// この起動中に検証済みとして受け取った有効な取引。購入直後に
    /// currentEntitlementsとlatestへの反映が遅れている場合だけ使う。
    private var confirmedTransaction: StoreKit.Transaction?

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
        updatesTask = Task { [weak self] in
            for await result in StoreKit.Transaction.updates {
                guard let self else { return }
                await self.handleUpdate(result)
            }
        }
    }

    private func handleUpdate(_ result: VerificationResult<StoreKit.Transaction>) async {
        // 検証に失敗した取引では解放せず、finish()もしない
        guard case .verified(let transaction) = result,
              isFullVersion(transaction) else { return }
        record(transaction)
        // 取り消し後に正規に買い直していれば、新しい取引により「所有」になる
        onEntitlementChange?(await currentEntitlement())
        await transaction.finish()
    }

    /// 検証済みの取引を受け取ったことを記録する。awaitを挟まずに呼ぶこと。
    private func record(_ transaction: StoreKit.Transaction) {
        changeCount += 1
        if transaction.revocationDate == nil {
            revokedTransactionIDs.remove(transaction.id)
            confirmedTransaction = transaction
        } else {
            markRevoked(transaction)
        }
    }

    private func markRevoked(_ transaction: StoreKit.Transaction) {
        revokedTransactionIDs.insert(transaction.id)
        if confirmedTransaction?.id == transaction.id {
            confirmedTransaction = nil
        }
    }

    private func isFullVersion(_ transaction: StoreKit.Transaction) -> Bool {
        transaction.productID == productID && transaction.productType == .nonConsumable
    }

    /// 完全版を解放してよい取引かどうか。署名の検証は呼び出し元で済ませておく。
    private func isValid(_ transaction: StoreKit.Transaction) -> Bool {
        isFullVersion(transaction)
            && transaction.revocationDate == nil
            && !revokedTransactionIDs.contains(transaction.id)
    }

    /// 現在の購入権利。端末に保存済みの署名付き取引から判定するため、
    /// オフラインでも購入済みの利用者を判定できる。
    func currentEntitlement() async -> WFQEntitlementSnapshot {
        var snapshot = await evaluateEntitlement()
        // 判定中に更新が届いた場合、その結果は古い可能性がある。更新が続いても
        // 終わらなくならないよう、回数を限る
        for _ in 0..<3 {
            guard snapshot.changeCount != changeCount else { break }
            snapshot = await evaluateEntitlement()
        }
        return snapshot
    }

    private func evaluateEntitlement() async -> WFQEntitlementSnapshot {
        let startCount = changeCount
        var sawUnverified = false
        var owned: StoreKit.Transaction?
        for await result in StoreKit.Transaction.currentEntitlements {
            switch result {
            case .verified(let transaction):
                if isValid(transaction) { owned = transaction }
            case .unverified(let transaction, _):
                if transaction.productID == productID { sawUnverified = true }
            }
        }

        // 取り消しの判別と、currentEntitlementsの反映遅れへの備え
        var revokedID: UInt64?
        if let latest = await StoreKit.Transaction.latest(for: productID) {
            switch latest {
            case .verified(let transaction):
                if isFullVersion(transaction) {
                    if transaction.revocationDate != nil { markRevoked(transaction) }
                    if isValid(transaction) {
                        owned = owned ?? transaction
                    } else {
                        revokedID = transaction.id
                    }
                }
            case .unverified:
                sawUnverified = true
            }
        }

        // ここから先はawaitを挟まない。待っている間に取り消された取引を除く
        if let transaction = owned ?? confirmedTransaction, isValid(transaction) {
            return snapshot(.owned, transactionID: transaction.id, changeCount: startCount)
        }
        // 取り消した取引がStoreKitの一覧から消えていても、「未購入」ではなく
        // 「取り消し」として返す
        if let revokedID = revokedID ?? owned?.id ?? revokedTransactionIDs.max() {
            return snapshot(.revoked, transactionID: revokedID, changeCount: startCount)
        }
        return snapshot(sawUnverified ? .unverified : .none, changeCount: startCount)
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
    func purchase(expectedDisplayPrice: String, in scene: UIWindowScene?) async -> WFQPurchaseOutcome {
        guard !isBusy else { return .failed("in_progress") }
        isBusy = true
        defer { isBusy = false }

        let current = await currentEntitlement()
        if current.isEntitled { return .alreadyOwned(current) }
        guard AppStore.canMakePayments else { return .failed("payments_not_allowed") }

        do {
            let product = try await loadProduct()
            guard product.displayPrice == expectedDisplayPrice else {
                return .priceChanged(product)
            }

            let result: Product.PurchaseResult
            if #available(iOS 17.0, *), let scene {
                result = try await product.purchase(confirmIn: scene)
            } else {
                result = try await product.purchase()
            }

            switch result {
            case .success(let verification):
                guard case .verified(let transaction) = verification,
                      isFullVersion(transaction),
                      transaction.revocationDate == nil else {
                    return .failed("verification_failed")
                }
                // 更新通知で先に取り消しを受け取っていれば、この結果の方が古い
                if !revokedTransactionIDs.contains(transaction.id) { record(transaction) }
                await transaction.finish()
                // finish()を待つ間の変化も含めて、最新の権利を返す
                let latest = await currentEntitlement()
                return latest.isEntitled ? .purchased(latest) : .failed("revoked")
            case .userCancelled:
                return .cancelled
            case .pending:
                return .pending
            @unknown default:
                return .failed("store_error")
            }
        } catch {
            let code = Self.errorCode(for: error)
            return code == "cancelled" ? .cancelled : .failed(code)
        }
    }

    /// 利用者が「購入を復元する」を押したときだけ呼ぶ
    /// (AppStore.sync()はApple Accountの認証画面を表示することがある)。
    func restore() async -> WFQRestoreOutcome {
        guard !isBusy else { return .failed("in_progress") }
        isBusy = true
        defer { isBusy = false }

        let current = await currentEntitlement()
        if current.isEntitled { return .restored(current) }

        do {
            try await AppStore.sync()
        } catch {
            let code = Self.errorCode(for: error)
            return code == "cancelled" ? .cancelled : .failed(code)
        }
        // App Storeと同期した直後なので、起動中に覚えた取り消しより新しい。
        // 取り消しが撤回されていれば解放し、取り消されたままなら下の判定で
        // 改めて取り消しと分かる
        revokedTransactionIDs.removeAll()
        let synced = await currentEntitlement()
        return synced.isEntitled ? .restored(synced) : .nothingToRestore(synced)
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

    private func snapshot(
        _ reason: WFQEntitlementSnapshot.Reason,
        transactionID: UInt64? = nil,
        changeCount: Int
    ) -> WFQEntitlementSnapshot {
        WFQEntitlementSnapshot(
            reason: reason,
            productID: productID,
            transactionID: transactionID.map { String($0) },
            changeCount: changeCount
        )
    }
}
