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
              transaction.productID == productID else { return }
        var snapshot = await currentEntitlement()
        if snapshot.reason == .none, transaction.revocationDate == nil {
            // currentEntitlementsへの反映が遅れている場合に備え、いま届いた
            // 検証済みの取引そのものを根拠にする
            snapshot = ownedSnapshot(transaction)
        }
        onEntitlementChange?(snapshot)
        await transaction.finish()
    }

    /// 現在の購入権利。端末に保存済みの署名付き取引から判定するため、
    /// オフラインでも購入済みの利用者を判定できる。
    func currentEntitlement() async -> WFQEntitlementSnapshot {
        var sawUnverified = false
        for await result in StoreKit.Transaction.currentEntitlements {
            switch result {
            case .verified(let transaction):
                if transaction.productID == productID, transaction.revocationDate == nil {
                    return ownedSnapshot(transaction)
                }
            case .unverified(let transaction, _):
                if transaction.productID == productID {
                    sawUnverified = true
                }
            }
        }

        // 返金・取り消しの判別と、currentEntitlementsの反映遅れへの備え
        if let latest = await StoreKit.Transaction.latest(for: productID) {
            switch latest {
            case .verified(let transaction):
                if transaction.revocationDate == nil {
                    return ownedSnapshot(transaction)
                }
                return snapshot(.revoked, transactionID: String(transaction.id))
            case .unverified:
                sawUnverified = true
            }
        }
        return snapshot(sawUnverified ? .unverified : .none)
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
                      transaction.productID == productID,
                      transaction.revocationDate == nil else {
                    return .failed("verification_failed")
                }
                let owned = ownedSnapshot(transaction)
                await transaction.finish()
                return .purchased(owned)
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

    private func ownedSnapshot(_ transaction: StoreKit.Transaction) -> WFQEntitlementSnapshot {
        snapshot(.owned, transactionID: String(transaction.id))
    }

    private func snapshot(_ reason: WFQEntitlementSnapshot.Reason, transactionID: String? = nil) -> WFQEntitlementSnapshot {
        WFQEntitlementSnapshot(reason: reason, productID: productID, transactionID: transactionID)
    }
}
