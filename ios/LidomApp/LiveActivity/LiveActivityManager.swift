import ActivityKit
import Foundation

@MainActor
final class LiveActivityManager: ObservableObject {
    @Published var activeGamePks: Set<Int> = []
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
        activeGamePks = Set(Activity<LidomGameAttributes>.activities.map(\.attributes.gamePk))
    }

    func isPinned(gamePk: Int) -> Bool {
        activeGamePks.contains(gamePk)
    }

    func toggle(game: ScoreGame) async {
        if isPinned(gamePk: game.gamePk) {
            await end(gamePk: game.gamePk)
        } else {
            await start(game: game)
        }
    }

    func start(game: ScoreGame) async {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            lastError = "Live Activities are disabled in Settings."
            return
        }

        let attributes = LidomGameAttributes(
            gamePk: game.gamePk,
            awayAbbr: game.away.abbreviation,
            homeAbbr: game.home.abbreviation,
            awayName: game.away.shortName,
            homeName: game.home.shortName,
            awayColorHex: TeamPalette.hex(id: game.away.id, fallback: game.away.primaryColor),
            homeColorHex: TeamPalette.hex(id: game.home.id, fallback: game.home.primaryColor)
        )
        let state = contentState(from: game)

        do {
            let activity = try Activity.request(
                attributes: attributes,
                content: .init(state: state, staleDate: Date().addingTimeInterval(60)),
                pushType: .token
            )
            refreshActive()
            observePushToken(activity)
        } catch {
            lastError = error.localizedDescription
        }
    }

    func updateLocally(game: ScoreGame) async {
        let state = contentState(from: game)
        for activity in Activity<LidomGameAttributes>.activities where activity.attributes.gamePk == game.gamePk {
            await activity.update(.init(state: state, staleDate: Date().addingTimeInterval(60)))
            if game.isFinal {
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

    private func contentState(from game: ScoreGame) -> LidomGameAttributes.ContentState {
        LidomGameAttributes.ContentState(
            awayScore: game.away.score ?? game.linescore?.away.runs ?? 0,
            homeScore: game.home.score ?? game.linescore?.home.runs ?? 0,
            inning: game.linescore?.currentInning ?? 0,
            isTopInning: game.linescore?.isTopInning ?? true,
            outs: game.linescore?.outs ?? 0,
            onFirst: game.linescore?.onFirst ?? false,
            onSecond: game.linescore?.onSecond ?? false,
            onThird: game.linescore?.onThird ?? false,
            status: game.detailedState,
            lastPlay: ""
        )
    }
}
