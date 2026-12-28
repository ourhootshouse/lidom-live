import Foundation

enum AppLanguage: String, CaseIterable, Identifiable, Sendable {
    case spanish = "es"
    case english = "en"

    var id: String { rawValue }

    var displayName: String {
        switch self {
        case .spanish: return "Español"
        case .english: return "English"
        }
    }

    var locale: Locale {
        switch self {
        case .spanish: return Locale(identifier: "es_DO")
        case .english: return Locale(identifier: "en_US")
        }
    }

    static var storedOrDefault: AppLanguage {
        let raw = UserDefaults.standard.string(forKey: PreferenceKey.language)
        return AppLanguage(rawValue: raw ?? "") ?? .spanish
    }
}
