#if DEBUG
import StoreKit
import UIKit

/// SandboxテストのS10(返金 → 無料版に戻る → 再購入)で、返金を申請するための
/// 開発専用の画面。
///
/// - このファイル全体が`#if DEBUG`の中にあり、Releaseビルドには含まれない。
/// - 開発用ビルドでも、Xcodeのスキーム`App-SandboxRefundTest`で起動したときだけ
///   ボタンを表示する。
/// - 申請するのは、`WFQSandboxRefundGate`の条件をすべて満たす取引だけ。
/// - 購入権利の判定には関わらない。返金の結果は、ほかの取引と同じく
///   `WFQStoreManager`がStoreKitから受け取る。JavaScriptには公開しない。
@MainActor
final class WFQSandboxRefundTest {
    private let productID: String
    private weak var host: UIViewController?
    private var isBusy = false

    private init(productID: String, host: UIViewController) {
        self.productID = productID
        self.host = host
    }

    /// 起動引数が付いているときだけ、画面の右下にボタンを置く
    static func installIfRequested(on host: UIViewController) -> WFQSandboxRefundTest? {
        guard WFQSandboxRefundGate.isRequested(by: ProcessInfo.processInfo.arguments),
              let productID = Bundle.main.object(forInfoDictionaryKey: "WFQFullVersionProductID") as? String else { return nil }
        let test = WFQSandboxRefundTest(productID: productID, host: host)
        test.addButton(to: host.view)
        return test
    }

    private func addButton(to view: UIView) {
        var configuration = UIButton.Configuration.filled()
        configuration.title = "返金テスト(開発用)"
        configuration.baseBackgroundColor = .systemRed
        configuration.buttonSize = .small
        let button = UIButton(configuration: configuration, primaryAction: UIAction { [weak self] _ in
            self?.run { await self?.showStatus() }
        })
        button.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(button)
        NSLayoutConstraint.activate([
            button.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -8),
            button.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -8)
        ])
    }

    /// 連打で申請が重ならないよう、同時に1つだけ実行する
    private func run(_ body: @escaping @MainActor () async -> Void) {
        guard !isBusy else { return }
        isBusy = true
        Task { @MainActor in
            await body()
            isBusy = false
        }
    }

    /// 最新の取引と、申請できない理由。申請してよい取引だけを返す
    private func readLatest() async -> (transaction: StoreKit.Transaction?, refusal: WFQSandboxRefundGate.Refusal?, summary: String) {
        guard let result = await StoreKit.Transaction.latest(for: productID) else {
            return (nil, .noPurchase, "取引: なし")
        }
        let transaction = result.unsafePayloadValue
        var isVerified = false
        if case .verified = result { isVerified = true }
        let refusal = WFQSandboxRefundGate.refusal(
            for: WFQSandboxRefundGate.Candidate(
                isVerified: isVerified,
                isSandbox: transaction.environment == .sandbox,
                productID: transaction.productID,
                isNonConsumable: transaction.productType == .nonConsumable,
                isRevoked: transaction.revocationDate != nil
            ),
            productID: productID
        )
        let summary = [
            "取引: \(transaction.id)",
            "環境: \(transaction.environment.rawValue)",
            "署名の検証: \(isVerified ? "済み" : "失敗")",
            "購入: \(transaction.purchaseDate.ISO8601Format())",
            "返金: \(transaction.revocationDate.map { $0.ISO8601Format() } ?? "なし")"
        ].joined(separator: "\n")
        return (refusal == nil ? transaction : nil, refusal, summary)
    }

    private func showStatus() async {
        let (_, refusal, summary) = await readLatest()
        guard refusal == nil else {
            show(title: "返金テスト(開発用)", message: "\(summary)\n\n\(refusal?.rawValue ?? "")")
            return
        }
        show(
            title: "返金テスト(開発用)",
            message: "\(summary)\n\nこのSandboxの購入について、返金を申請します。",
            action: UIAlertAction(title: "返金を申請する", style: .destructive) { [weak self] _ in
                self?.run { await self?.requestRefund() }
            }
        )
    }

    private func requestRefund() async {
        // 画面を表示している間に状態が変わることがあるため、申請の直前に
        // もう一度取引を読み、条件を確かめ直す
        let (transaction, refusal, summary) = await readLatest()
        guard let transaction, refusal == nil else {
            show(title: "申請しませんでした", message: "\(summary)\n\n\(refusal?.rawValue ?? "")")
            return
        }
        guard let scene = host?.view.window?.windowScene else {
            show(title: "申請しませんでした", message: "画面を取得できませんでした。")
            return
        }
        do {
            switch try await transaction.beginRefundRequest(in: scene) {
            case .success:
                // 受付だけで、返金の承認ではない。承認されると、StoreKitから
                // 取り消しの入った取引が届く
                show(title: "返金の申請を受け付けました", message: "承認されると、アプリの画面が無料版に戻ります。このボタンで返金の日時を確認できます。")
            case .userCancelled:
                show(title: "申請を取りやめました", message: "購入の状態は変わりません。")
            @unknown default:
                show(title: "結果を確認できません", message: "もう一度このボタンで状態を確認してください。")
            }
        } catch StoreKit.Transaction.RefundRequestError.duplicateRequest {
            show(title: "申請済みです", message: "この購入の返金は、すでに申請されています。")
        } catch {
            show(title: "申請できませんでした", message: "\(error)")
        }
    }

    private func show(title: String, message: String, action: UIAlertAction? = nil) {
        let alert = UIAlertController(title: title, message: message, preferredStyle: .alert)
        if let action { alert.addAction(action) }
        alert.addAction(UIAlertAction(title: "閉じる", style: .cancel))
        host?.present(alert, animated: true)
    }
}
#endif
