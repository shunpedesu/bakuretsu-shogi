import Foundation
import Capacitor
import StoreKit

/// Verified StoreKit 2 subscription state is the only source of paid access.
@objc(IapPlugin)
public class IapPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "IapPlugin"
    public let jsName = "Iap"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getProducts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getEntitlements", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise)
    ]

    private let productIDs: Set<String> = [
        "jp.yorimichi.bakuretsushogi.muki.monthly",
        "jp.yorimichi.bakuretsushogi.kanpeki.monthly"
    ]
    private var updatesTask: Task<Void, Never>?

    override public func load() {
        updatesTask = Task.detached { [weak self] in
            for await result in Transaction.updates {
                guard let self = self else { return }
                if case .verified(let transaction) = result {
                    await transaction.finish()
                    self.notifyListeners("iapUpdated", data: [:])
                }
            }
        }
    }

    deinit { updatesTask?.cancel() }

    private func currentProducts() async -> [[String: Any]] {
        var owned: [[String: Any]] = []
        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result,
                  productIDs.contains(transaction.productID),
                  transaction.revocationDate == nil else { continue }
            owned.append([
                "productId": transaction.productID,
                "expirationDate": transaction.expirationDate?.timeIntervalSince1970 ?? 0
            ])
        }
        return owned
    }

    @objc func getEntitlements(_ call: CAPPluginCall) {
        Task { call.resolve(["products": await currentProducts()]) }
    }

    @objc func getProducts(_ call: CAPPluginCall) {
        Task {
            do {
                let products = try await Product.products(for: Array(productIDs))
                call.resolve(["products": products.map {
                    ["productId": $0.id, "price": $0.displayPrice, "title": $0.displayName]
                }])
            } catch {
                call.reject("Could not load subscription products: \(error.localizedDescription)")
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let id = call.getString("productId"), productIDs.contains(id) else {
            call.reject("Unknown subscription product")
            return
        }
        Task {
            do {
                guard let product = try await Product.products(for: [id]).first else {
                    call.reject("Subscription is unavailable")
                    return
                }
                switch try await product.purchase() {
                case .success(let verification):
                    switch verification {
                    case .verified(let transaction):
                        await transaction.finish()
                        call.resolve(["status": "purchased", "products": await currentProducts()])
                    case .unverified:
                        call.resolve(["status": "unverified"])
                    }
                case .pending:
                    call.resolve(["status": "pending"])
                case .userCancelled:
                    call.resolve(["status": "cancelled"])
                @unknown default:
                    call.resolve(["status": "unknown"])
                }
            } catch {
                call.reject("Purchase failed: \(error.localizedDescription)")
            }
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
                call.resolve(["products": await currentProducts()])
            } catch {
                call.reject("Restore failed: \(error.localizedDescription)")
            }
        }
    }
}
