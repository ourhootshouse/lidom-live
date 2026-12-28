import ActivityKit
import Foundation

@MainActor
final class LiveActivityManager: ObservableObject {
    static let previewGamePk = -999_001

    @Published var activeGamePks: Set<Int> = []
    @Published var isPreviewActive: Bool = false
    @Published var previewStepIndex: Int = 0
    @Published var lastError: String?

    private let api: APIClient
    private weak var preferences: PreferencesStore?
    private var tokenTasks: [Int: Task<Void, Never>] = [:]

    init(api: APIClient) {
        self.api = api
        refreshActive()
    }

    func attach(preferences: PreferencesStore) {
        self.preferences = preferences
    }

    func refreshActive() {
        let pks = Set(Activity<LidomGameAttributes>.activities.map(\.attributes.gamePk))
        activeGamePks = pks
        isPreviewActive = pks.contains(Self.previewGamePk)
    }

    func isPinned(gamePk: Int) -> Bool {
        activeGamePks.contains(gamePk)
    }

    func toggle(game: ScoreGame, lastPlay: String? = nil, batterName: String? = nil, pitcherName: String? = nil) async {
        if isPinned(gamePk: game.gamePk) {
            await end(gamePk: game.gamePk)
        } else {
            await start(game: game, lastPlay: lastPlay, batterName: batterName, pitcherName: pitcherName)
        }
    }

    func start(
        game: ScoreGame,
        lastPlay: String? = nil,
        batterName: String? = nil,
        pitcherName: String? = nil
    ) async {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            lastError = L10n.liveActivitiesDisabled
            return
        }

        let attributes = LidomGameAttributes(
            gamePk: game.gamePk,
            awayTeamId: game.away.id,
            awayAbbrev: game.away.abbreviation,
            awayName: game.away.shortName,
            homeTeamId: game.home.id,
            homeAbbrev: game.home.abbreviation,
            homeName: game.home.shortName,
            awayColorHex: TeamPalette.hex(id: game.away.id, fallback: game.away.primaryColor),
            homeColorHex: TeamPalette.hex(id: game.home.id, fallback: game.home.primaryColor)
        )
        let state = contentState(from: game, lastPlay: lastPlay, batterName: batterName, pitcherName: pitcherName)

        do {
            let activity = try Activity.request(
                attributes: attributes,
                content: .init(state: state, staleDate: Date().addingTimeInterval(90)),
                pushType: .token
            )
            lastError = nil
            refreshActive()
            observePushToken(activity)
        } catch {
            lastError = error.localizedDescription
        }
    }

    func updateLocally(
        game: ScoreGame,
        lastPlay: String? = nil,
        batterName: String? = nil,
        pitcherName: String? = nil
    ) async {
        let state = contentState(from: game, lastPlay: lastPlay, batterName: batterName, pitcherName: pitcherName)
        for activity in Activity<LidomGameAttributes>.activities where activity.attributes.gamePk == game.gamePk {
            await activity.update(.init(state: state, staleDate: Date().addingTimeInterval(90)))
            if game.isFinal {
                await activity.end(.init(state: state, staleDate: nil), dismissalPolicy: .default)
            }
        }
        refreshActive()
    }

    func updateLocally(detail: GameDetail) async {
        let latestPlay = detail.plays.first
        let state = LidomGameAttributes.ContentState(
            awayScore: detail.away.score ?? detail.linescore?.away.runs ?? 0,
            homeScore: detail.home.score ?? detail.linescore?.home.runs ?? 0,
            status: detail.abstractState == "Live" ? "live" : detail.abstractState == "Final" ? "final" : "pre",
            inning: detail.linescore?.currentInning ?? 0,
            isTopInning: detail.linescore?.isTopInning ?? true,
            outs: detail.linescore?.outs ?? 0,
            balls: detail.linescore?.balls ?? 0,
            strikes: detail.linescore?.strikes ?? 0,
            onFirst: detail.linescore?.onFirst ?? false,
            onSecond: detail.linescore?.onSecond ?? false,
            onThird: detail.linescore?.onThird ?? false,
            batterName: latestPlay?.batter,
            pitcherName: latestPlay?.pitcher,
            lastPlay: detail.lastPlay ?? latestPlay?.description,
            language: currentLanguageCode,
            updatedAt: Date()
        )
        for activity in Activity<LidomGameAttributes>.activities where activity.attributes.gamePk == detail.gamePk {
            await activity.update(.init(state: state, staleDate: Date().addingTimeInterval(90)))
            if detail.abstractState == "Final" {
                await activity.end(.init(state: state, staleDate: nil), dismissalPolicy: .default)
            }
        }
        refreshActive()
    }

    func end(gamePk: Int) async {
        for activity in Activity<LidomGameAttributes>.activities where activity.attributes.gamePk == gamePk {
            if let token = activity.pushToken {
                let hex = token.map { String(format: "%02x", $0) }.joined()
                try? await api.unregisterLiveActivity(token: hex)
            }
            await activity.end(nil, dismissalPolicy: .immediate)
        }
        tokenTasks[gamePk]?.cancel()
        tokenTasks[gamePk] = nil
        refreshActive()
    }

    // MARK: - Settings Preview Tool (works offline / between live games)

    func startPreview() async {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            lastError = L10n.liveActivitiesDisabled
            return
        }
        await endPreview()

        let states = DominicanPlayCopy.previewStates(language: currentLanguageCode)
        guard let initial = states.first else { return }

        let attributes = LidomGameAttributes(
            gamePk: Self.previewGamePk,
            awayTeamId: 672,
            awayAbbrev: "LIC",
            awayName: "Licey",
            homeTeamId: 671,
            homeAbbrev: "ESC",
            homeName: "Escogido",
            awayColorHex: TeamPalette.hex(id: 672, fallback: "#003087"),
            homeColorHex: TeamPalette.hex(id: 671, fallback: "#C8102E")
        )

        do {
            _ = try Activity.request(
                attributes: attributes,
                content: .init(state: initial, staleDate: Date().addingTimeInterval(3600)),
                pushType: nil
            )
            previewStepIndex = 0
            lastError = nil
            refreshActive()
        } catch {
            lastError = error.localizedDescription
        }
    }

    func simulateNextPreviewPlay() async {
        let states = DominicanPlayCopy.previewStates(language: currentLanguageCode)
        guard !states.isEmpty else { return }
        if !isPreviewActive {
            await startPreview()
            return
        }
        previewStepIndex = (previewStepIndex + 1) % states.count
        let nextState = states[previewStepIndex]
        for activity in Activity<LidomGameAttributes>.activities where activity.attributes.gamePk == Self.previewGamePk {
            await activity.update(.init(state: nextState, staleDate: Date().addingTimeInterval(3600)))
        }
        refreshActive()
    }

    func endPreview() async {
        for activity in Activity<LidomGameAttributes>.activities where activity.attributes.gamePk == Self.previewGamePk {
            await activity.end(nil, dismissalPolicy: .immediate)
        }
        previewStepIndex = 0
        refreshActive()
    }

    // MARK: - Helpers

    private var currentLanguageCode: String {
        preferences?.language.rawValue ?? AppLanguage.current.rawValue
    }

    private func observePushToken(_ activity: Activity<LidomGameAttributes>) {
        let gamePk = activity.attributes.gamePk
        tokenTasks[gamePk]?.cancel()
        tokenTasks[gamePk] = Task { [weak self] in
            for await tokenData in activity.pushTokenUpdates {
                guard let self else { return }
                let hex = tokenData.map { String(format: "%02x", $0) }.joined()
                await self.register(token: hex, gamePk: gamePk)
            }
        }
    }

    private func register(token: String, gamePk: Int) async {
        guard let preferences else { return }
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        do {
            try await api.registerLiveActivity(
                activityPushToken: token,
                gamePk: gamePk,
                deviceToken: preferences.deviceToken,
                sandbox: {
                    #if DEBUG
                    return true
                    #else
                    return false
                    #endif
                }()
            )
        } catch {
            lastError = error.localizedDescription
        }
    }

    private func contentState(
        from game: ScoreGame,
        lastPlay: String?,
        batterName: String?,
        pitcherName: String?
    ) -> LidomGameAttributes.ContentState {
        LidomGameAttributes.ContentState(
            awayScore: game.away.score ?? game.linescore?.away.runs ?? 0,
            homeScore: game.home.score ?? game.linescore?.home.runs ?? 0,
            status: game.isLive ? "live" : game.isFinal ? "final" : "pre",
            inning: game.linescore?.currentInning ?? 0,
            isTopInning: game.linescore?.isTopInning ?? true,
            outs: game.linescore?.outs ?? 0,
            balls: game.linescore?.balls ?? 0,
            strikes: game.linescore?.strikes ?? 0,
            onFirst: game.linescore?.onFirst ?? false,
            onSecond: game.linescore?.onSecond ?? false,
            onThird: game.linescore?.onThird ?? false,
            batterName: batterName,
            pitcherName: pitcherName,
            lastPlay: lastPlay,
            language: currentLanguageCode,
            updatedAt: Date()
        )
    }
}
