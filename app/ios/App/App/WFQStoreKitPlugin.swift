import Foundation
import Capacitor
import StoreKit
import UIKit

/// js/entitlement.jsとStoreKit 2をつなぐCapacitorプラグイン。
///
/// JavaScriptへ返すのは検証済みの判定結果だけで、JavaScript側から購入権利を
/// 書き込むメソッドは用意しない。
///
/// 商品IDはInfo.plistの`WFQFullVersionProductID`で指定する。
@objc(WFQStoreKitPlugin)
public class WFQStoreKitPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WFQStoreKitPlugin"
    public let jsName = "WFQStoreKit"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getEntitlement", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getProduct", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise)
    ]

    private static let productIDKey = "WFQFullVersionProductID"
    private static let changeEvent = "entitlementChanged"

    @MainActor private lazy var manager: WFQStoreManager? = WFQStoreKitPlugin.makeManager()
    private var foregroundObserver: NSObjectProtocol?

    @MainActor private static func makeManager() -> WFQStoreManager? {
        let value = Bundle.main.object(forInfoDictionaryKey: productIDKey) as? String
        let productID = (value ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !productID.isEmpty else {
            CAPLog.print("⚠️  WFQStoreKit: Info.plist has no \(productIDKey)")
            return nil
        }
        return WFQStoreManager(productID: productID)
    }

    override public func load() {
        Task { @MainActor [weak self] in
            guard let self, let manager = self.manager else { return }
            manager.onEntitlementChange = { [weak self] snapshot in
                self?.notifyListeners(Self.changeEvent, data: snapshot.payload)
            }
            manager.start()
        }
        // バックグラウンドからの復帰時は、JavaScript側に再確認を促す
        foregroundObserver = NotificationCenter.default.addObserver(
            forName: UIApplication.willEnterForegroundNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.notifyListeners(Self.changeEvent, data: ["recheck": true])
        }
    }

    deinit {
        if let foregroundObserver {
            NotificationCenter.default.removeObserver(foregroundObserver)
        }
    }

    @objc func getEntitlement(_ call: CAPPluginCall) {
        withManager(call) { manager in
            call.resolve(await manager.currentEntitlement().payload)
        }
    }

    @objc func getProduct(_ call: CAPPluginCall) {
        withManager(call) { manager in
            do {
                call.resolve(Self.productPayload(try await manager.loadProduct()))
            } catch {
                call.reject("Product could not be loaded", WFQStoreManager.errorCode(for: error), error)
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let expectedDisplayPrice = call.getString("expectedDisplayPrice"), !expectedDisplayPrice.isEmpty else {
            call.reject("expectedDisplayPrice is required", "price_unavailable")
            return
        }
        withManager(call) { manager in
            let scene = self.bridge?.viewController?.view.window?.windowScene
            switch await manager.purchase(expectedDisplayPrice: expectedDisplayPrice, in: scene) {
            case .purchased(let snapshot):
                call.resolve(["status": "purchased", "entitlement": snapshot.payload])
            case .alreadyOwned(let snapshot):
                call.resolve(["status": "already_owned", "entitlement": snapshot.payload])
            case .priceChanged(let product):
                call.resolve(["status": "price_changed", "product": Self.productPayload(product)])
            case .cancelled:
                call.resolve(["status": "cancelled"])
            case .pending:
                call.resolve(["status": "pending"])
            case .failed(let code):
                call.resolve(["status": "failed", "code": code])
            }
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        withManager(call) { manager in
            switch await manager.restore() {
            case .restored(let snapshot):
                call.resolve(["status": "restored", "entitlement": snapshot.payload])
            case .nothingToRestore(let snapshot):
                call.resolve(["status": "nothing_to_restore", "entitlement": snapshot.payload])
            case .cancelled:
                call.resolve(["status": "cancelled"])
            case .failed(let code):
                call.resolve(["status": "failed", "code": code])
            }
        }
    }

    private func withManager(_ call: CAPPluginCall, _ body: @escaping @MainActor (WFQStoreManager) async -> Void) {
        Task { @MainActor in
            guard let manager = self.manager else {
                call.reject("\(Self.productIDKey) is not configured", "misconfigured")
                return
            }
            await body(manager)
        }
    }

    private static func productPayload(_ product: Product) -> [String: Any] {
        [
            "productId": product.id,
            "displayName": product.displayName,
            "displayPrice": product.displayPrice
        ]
    }
}
