import SwiftUI
import Capacitor

/// アプリ内のネイティブプラグインを登録するためのビューコントローラー。
/// Webページの読み込み前に登録されるため、JavaScriptの起動時から利用できる。
final class WFQBridgeViewController: CAPBridgeViewController {
    #if DEBUG
    private var sandboxRefundTest: WFQSandboxRefundTest?
    #endif

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(WFQStoreKitPlugin())
        #if DEBUG
        // SandboxテストのS10用。起動引数が無ければ何もしない
        sandboxRefundTest = WFQSandboxRefundTest.installIfRequested(on: self)
        #endif
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        WFQBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
