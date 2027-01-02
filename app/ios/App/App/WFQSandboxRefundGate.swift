#if DEBUG
import Foundation

/// 返金テスト(SandboxテストのS10)で、申請してよい取引かを決める条件。
///
/// StoreKitにもUIKitにも依存しない値型で、単体で検証できる
/// (tests/swift/refund_gate/main.swift)。どれか1つでも満たさなければ断る。
struct WFQSandboxRefundGate {
    struct Candidate: Equatable {
        /// StoreKitが署名を検証できた
        let isVerified: Bool
        /// App Storeが署名した取引の環境がSandboxである(本番とXcodeの
        /// ローカルテストはfalse)
        let isSandbox: Bool
        let productID: String
        let isNonConsumable: Bool
        let isRevoked: Bool
    }

    enum Refusal: String, CaseIterable {
        case noPurchase = "完全版の購入が見つかりません。先に購入してください。"
        case unverified = "署名を検証できない取引のため、申請できません。"
        case notSandbox = "Sandboxの取引ではないため、申請できません。"
        case otherProduct = "完全版の取引ではないため、申請できません。"
        case alreadyRefunded = "返金済みです。アプリの画面が無料版に戻ったことを確認してください。"
    }

    /// Xcodeの起動引数。ホーム画面から起動したときには付かない
    static let launchArgument = "-WFQSandboxRefundTest"

    static func isRequested(by arguments: [String]) -> Bool {
        arguments.contains(launchArgument)
    }

    /// 申請できない理由。`nil`のときだけ申請してよい
    static func refusal(for candidate: Candidate?, productID: String) -> Refusal? {
        guard let candidate else { return .noPurchase }
        guard candidate.isVerified else { return .unverified }
        guard candidate.isSandbox else { return .notSandbox }
        guard candidate.isNonConsumable, !productID.isEmpty, candidate.productID == productID else { return .otherProduct }
        guard !candidate.isRevoked else { return .alreadyRefunded }
        return nil
    }
}
#endif
