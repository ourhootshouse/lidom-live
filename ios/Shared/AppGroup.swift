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
    static let nickname = "nickname"
    static let pickemDeviceId = "pickemDeviceId"
    static let audioDefaultSource = "audioDefaultSource"
    static let audioVoiceSpeed = "audioVoiceSpeed"
    static let audioDetailLevel = "audioDetailLevel"
    static let blockedCommentUsers = "blockedCommentUsers"
    static let acceptedCommunityTerms = "acceptedCommunityTerms"
}

enum AppConfig {
    static let defaultBackendURL = "https://lidom-api.ourhootshouse.workers.dev"

    static func sanitizedBackendURL(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: trimmed),
              url.scheme?.lowercased() == "https",
              let host = url.host,
              !host.isEmpty
        else {
            return defaultBackendURL
        }
        return trimmed
    }
}
