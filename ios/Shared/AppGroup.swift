import Foundation

enum AppGroup {
    static var defaults: UserDefaults {
        .standard
    }
}

enum PreferenceKey {
    static let favoriteTeamId = "favoriteTeamId"
    static let hasCompletedOnboarding = "hasCompletedOnboarding"
    static let backendURL = "backendURL"
    static let useMockData = "useMockData"
    static let alertGameStart = "alertGameStart"
    static let alertScoreChanges = "alertScoreChanges"
    static let alertFinalScore = "alertFinalScore"
    static let deviceToken = "deviceToken"
    static let language = "language"
}

enum AppConfig {
    static let defaultBackendURL = "https://lidom-api.ourhootshouse.workers.dev"
}
