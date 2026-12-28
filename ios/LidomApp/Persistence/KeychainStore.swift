import Foundation
import Security

enum KeychainStore {
    private static let service = "com.ourhootshouse.lidom"
    private static let deviceTokenAccount = "deviceToken"
    private static let sessionTokenAccount = "authSessionToken"

    static func readSessionToken() -> String? {
        read(account: sessionTokenAccount)
    }

    static func writeSessionToken(_ token: String?) {
        guard let token, !token.isEmpty else {
            delete(account: sessionTokenAccount)
            return
        }
        upsert(account: sessionTokenAccount, value: token)
    }

    static func readDeviceToken() -> String? {
        if let stored = read(account: deviceTokenAccount) {
            clearLegacyUserDefaultsCopy()
            return stored
        }

        if let legacy = AppGroup.defaults.string(forKey: PreferenceKey.deviceToken), !legacy.isEmpty {
            writeDeviceToken(legacy)
            clearLegacyUserDefaultsCopy()
            return legacy
        }

        return nil
    }

    static func writeDeviceToken(_ token: String?) {
        guard let token, !token.isEmpty else {
            delete(account: deviceTokenAccount)
            clearLegacyUserDefaultsCopy()
            return
        }
        upsert(account: deviceTokenAccount, value: token)
        clearLegacyUserDefaultsCopy()
    }

    private static func clearLegacyUserDefaultsCopy() {
        AppGroup.defaults.removeObject(forKey: PreferenceKey.deviceToken)
    }

    private static func read(account: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]

        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        guard status == errSecSuccess, let data = item as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    private static func upsert(account: String, value: String) {
        let data = Data(value.utf8)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        let attributes: [String: Any] = [
            kSecValueData as String: data,
        ]

        let updateStatus = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
        if updateStatus == errSecSuccess { return }

        var add = query
        add[kSecValueData as String] = data
        add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(add as CFDictionary, nil)
    }

    private static func delete(account: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        SecItemDelete(query as CFDictionary)
    }
}
