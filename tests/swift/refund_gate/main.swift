// 販売・課金対応 第4段階B-5: 返金テストで申請してよい取引の条件
// (WFQSandboxRefundGate)の単体テスト。
//
// StoreKitもXcodeも使わない。Swiftコンパイラだけで実行できる:
//   swiftc -D DEBUG app/ios/App/App/WFQSandboxRefundGate.swift \
//     tests/swift/refund_gate/main.swift -o /tmp/wfq_refund_gate && /tmp/wfq_refund_gate
import Foundation

typealias Gate = WFQSandboxRefundGate
typealias Candidate = Gate.Candidate

let product = "com.example.app.fullversion"
var pass = 0
var failures = 0
func check(_ name: String, _ condition: Bool) {
    if condition { pass += 1; print("PASS:", name) } else { failures += 1; print("FAIL:", name) }
}
func candidate(verified: Bool = true, sandbox: Bool = true, id: String = product, nonConsumable: Bool = true,
               revoked: Bool = false) -> Candidate {
    Candidate(isVerified: verified, isSandbox: sandbox, productID: id, isNonConsumable: nonConsumable, isRevoked: revoked)
}

check("検証済み・Sandbox・完全版・返金前の取引は申請できる", Gate.refusal(for: candidate(), productID: product) == nil)
check("購入が無ければ断る", Gate.refusal(for: nil, productID: product) == .noPurchase)
check("署名を検証できない取引は断る", Gate.refusal(for: candidate(verified: false), productID: product) == .unverified)
check("本番・Xcodeのローカルテストの取引は断る", Gate.refusal(for: candidate(sandbox: false), productID: product) == .notSandbox)
check("別の商品は断る", Gate.refusal(for: candidate(id: product + ".other"), productID: product) == .otherProduct)
check("非消費型でない商品は断る", Gate.refusal(for: candidate(nonConsumable: false), productID: product) == .otherProduct)
check("商品IDが設定されていなければ断る", Gate.refusal(for: candidate(id: ""), productID: "") == .otherProduct)
check("返金済みの取引は断る", Gate.refusal(for: candidate(revoked: true), productID: product) == .alreadyRefunded)

// 条件の組み合わせを総当たりし、申請できるのは1通りだけであることを確かめる
var allowed: [Candidate] = []
var total = 0
for v in [true, false] { for s in [true, false] { for id in [product, "other", ""] { for n in [true, false] { for r in [true, false] {
    let c = candidate(verified: v, sandbox: s, id: id, nonConsumable: n, revoked: r)
    total += 1
    if Gate.refusal(for: c, productID: product) == nil { allowed.append(c) }
} } } } }
check("全\(total)通りのうち、申請できるのは条件をすべて満たす1通りだけ", total == 48 && allowed == [candidate()])

check("起動引数が無ければボタンを出さない", !Gate.isRequested(by: ["/path/App"]) && !Gate.isRequested(by: []))
check("似た起動引数では反応しない", !Gate.isRequested(by: ["/path/App", "-WFQSandboxRefundTest2", "WFQSandboxRefundTest"]))
check("専用の起動引数があればボタンを出す", Gate.isRequested(by: ["/path/App", "-WFQSandboxRefundTest"]))

print("\n合計: \(pass + failures)件 / 成功 \(pass)件 / 失敗 \(failures)件")
exit(failures == 0 ? 0 : 1)
