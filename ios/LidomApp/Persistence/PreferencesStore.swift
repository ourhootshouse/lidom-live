import Foundation
import Combine

@MainActor
final class PreferencesStore: ObservableObject {
    @Published var favoriteTeamId: Int? {
        didSet { persist() }
    }
    @Published var hasCompletedOnboarding: Bool {
        didSet { persist() }
    }
    @Published var backendURL: String {
        didSet { persist() }
    }
    @Published var useMockData: Bool {
        didSet { persist() }
    }
    @Published var alertGameStart: Bool {
        didSet { persist() }
    }
    @Published var alertScoreChanges: Bool {
        didSet { persist() }
    }
    @Published var alertFinalScore: Bool {
        didSet { persist() }
    }
    @Published var deviceToken: String? {
        didSet { persist() }
    }
    @Published var language: AppLanguage {
        willSet { defaults.set(newValue.rawValue, forKey: PreferenceKey.language) }
        didSet { persist() }
    }
    @Published var nickname: String {
        didSet { defaults.set(nickname, forKey: PreferenceKey.nickname) }
    }

    let pickemDeviceId: String
    private let defaults = AppGroup.defaults

    init() {
        let storedTeam = defaults.object(forKey: PreferenceKey.favoriteTeamId) as? Int
        favoriteTeamId = storedTeam
        hasCompletedOnboarding = defaults.bool(forKey: PreferenceKey.hasCompletedOnboarding)
        backendURL = AppConfig.sanitizedBackendURL(defaults.string(forKey: PreferenceKey.backendURL) ?? AppConfig.defaultBackendURL)
        useMockData = defaults.bool(forKey: PreferenceKey.useMockData)
        alertGameStart = defaults.object(forKey: PreferenceKey.alertGameStart) as? Bool ?? true
        alertScoreChanges = defaults.object(forKey: PreferenceKey.alertScoreChanges) as? Bool ?? true
        alertFinalScore = defaults.object(forKey: PreferenceKey.alertFinalScore) as? Bool ?? true
        deviceToken = KeychainStore.readDeviceToken()
        let storedLanguage = defaults.string(forKey: PreferenceKey.language)
        language = AppLanguage(rawValue: storedLanguage ?? "") ?? .spanish
        if storedLanguage == nil {
            defaults.set(language.rawValue, forKey: PreferenceKey.language)
        }
        nickname = defaults.string(forKey: PreferenceKey.nickname) ?? ""
        if let existingId = defaults.string(forKey: PreferenceKey.pickemDeviceId), existingId.count >= 8 {
            pickemDeviceId = existingId
        } else {
            let generated = UUID().uuidString.replacingOccurrences(of: "-", with: "").lowercased()
            defaults.set(generated, forKey: PreferenceKey.pickemDeviceId)
            pickemDeviceId = generated
        }
        defaults.set(backendURL, forKey: PreferenceKey.backendURL)
    }

    var favoriteTeam: Team? {
        guard let favoriteTeamId else { return nil }
        return MockData.team(favoriteTeamId)
    }

    var effectiveNickname: String {
        let trimmed = nickname.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.count >= 2 ? trimmed : "FanRD"
    }

    func completeOnboarding(teamId: Int) {
        favoriteTeamId = teamId
        hasCompletedOnboarding = true
    }

    func skipOnboarding() {
        hasCompletedOnboarding = true
    }

    private func persist() {
        if let favoriteTeamId {
            defaults.set(favoriteTeamId, forKey: PreferenceKey.favoriteTeamId)
        }
        defaults.set(hasCompletedOnboarding, forKey: PreferenceKey.hasCompletedOnboarding)
        defaults.set(AppConfig.sanitizedBackendURL(backendURL), forKey: PreferenceKey.backendURL)
        defaults.set(useMockData, forKey: PreferenceKey.useMockData)
        defaults.set(alertGameStart, forKey: PreferenceKey.alertGameStart)
        defaults.set(alertScoreChanges, forKey: PreferenceKey.alertScoreChanges)
        defaults.set(alertFinalScore, forKey: PreferenceKey.alertFinalScore)
        defaults.set(language.rawValue, forKey: PreferenceKey.language)
        defaults.set(nickname, forKey: PreferenceKey.nickname)
        KeychainStore.writeDeviceToken(deviceToken)
    }
}
