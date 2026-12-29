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
    @Published var audioDefaultSource: AudioSource {
        didSet { persist() }
    }
    @Published var audioVoiceSpeed: VoiceSpeed {
        didSet { persist() }
    }
    @Published var audioDetailLevel: AudioDetailLevel {
        didSet { persist() }
    }
    @Published var blockedCommentUsers: [String] {
        didSet { defaults.set(blockedCommentUsers, forKey: PreferenceKey.blockedCommentUsers) }
    }
    @Published var acceptedCommunityTerms: Bool {
        didSet { defaults.set(acceptedCommunityTerms, forKey: PreferenceKey.acceptedCommunityTerms) }
    }
    /// Incremented whenever a screen asks to jump to the nickname field in Settings.
    @Published var settingsNicknameRequest: Int = 0
    /// True while Settings should focus the nickname field for the latest request.
    @Published var focusNicknameInSettings: Bool = false
    @Published var openSettingsRequest: Int = 0
    @Published var pendingNewsTeamId: Int? = nil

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
        let resolvedLanguage = AppLanguage(rawValue: storedLanguage ?? "") ?? .spanish
        language = resolvedLanguage
        if storedLanguage == nil {
            defaults.set(resolvedLanguage.rawValue, forKey: PreferenceKey.language)
        }
        nickname = defaults.string(forKey: PreferenceKey.nickname) ?? ""
        audioDefaultSource = AudioSource(rawValue: defaults.string(forKey: PreferenceKey.audioDefaultSource) ?? "") ?? .narration
        audioVoiceSpeed = VoiceSpeed(rawValue: defaults.string(forKey: PreferenceKey.audioVoiceSpeed) ?? "") ?? .normal
        audioDetailLevel = AudioDetailLevel(rawValue: defaults.string(forKey: PreferenceKey.audioDetailLevel) ?? "") ?? .keyPlays
        blockedCommentUsers = defaults.stringArray(forKey: PreferenceKey.blockedCommentUsers) ?? []
        acceptedCommunityTerms = defaults.bool(forKey: PreferenceKey.acceptedCommunityTerms)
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

    static let nicknameMinLength = 2
    static let nicknameMaxLength = 24

    var effectiveNickname: String {
        let trimmed = nickname.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.count >= 2 ? trimmed : "FanRD"
    }

    /// Trimmed nickname saved in Settings, or nil when unset / shorter than 2 characters.
    var savedNickname: String? {
        let trimmed = nickname.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.count >= Self.nicknameMinLength ? String(trimmed.prefix(Self.nicknameMaxLength)) : nil
    }

    /// Ask RootView to switch to the Settings tab and focus the nickname field.
    func requestNicknameSettings() {
        focusNicknameInSettings = true
        settingsNicknameRequest += 1
    }

    func completeOnboarding(teamId: Int) {
        favoriteTeamId = teamId
        hasCompletedOnboarding = true
    }

    func skipOnboarding() {
        hasCompletedOnboarding = true
    }

    func blockCommentUser(_ nickname: String) {
        let key = nickname.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !key.isEmpty, !blockedCommentUsers.contains(key) else { return }
        blockedCommentUsers.append(key)
    }

    func isUserBlocked(_ nickname: String) -> Bool {
        let key = nickname.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return blockedCommentUsers.contains(key)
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
        defaults.set(audioDefaultSource.rawValue, forKey: PreferenceKey.audioDefaultSource)
        defaults.set(audioVoiceSpeed.rawValue, forKey: PreferenceKey.audioVoiceSpeed)
        defaults.set(audioDetailLevel.rawValue, forKey: PreferenceKey.audioDetailLevel)
        KeychainStore.writeDeviceToken(deviceToken)
    }
}
