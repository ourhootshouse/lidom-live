import Foundation

@MainActor
final class PickemViewModel: ObservableObject {
    @Published var picksByGame: [Int: PickemPick] = [:]
    @Published var stats = PickemStats(wins: 0, losses: 0, pending: 0, winPct: 0, streak: 0)
    @Published var leaderboard: [PickemLeaderboardEntry] = []
    @Published var isLoading = false
    @Published var submittingGamePk: Int?
    @Published var errorMessage: String?

    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func load(date: String, preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isLoading = true
        errorMessage = nil
        do {
            let res = try await api.pickem(date: date, deviceId: preferences.pickemDeviceId)
            picksByGame = Dictionary(uniqueKeysWithValues: res.picks.map { ($0.gamePk, $0) })
            stats = res.stats
            leaderboard = res.leaderboard
        } catch {
            errorMessage = error.localizedDescription
        }
        isLoading = false
    }

    func pick(game: ScoreGame, teamId: Int, date: String, preferences: PreferencesStore) async {
        guard !game.isLive, !game.isFinal else { return }
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        submittingGamePk = game.gamePk
        errorMessage = nil
        do {
            let res = try await api.submitPick(
                deviceId: preferences.pickemDeviceId,
                nickname: preferences.effectiveNickname,
                gamePk: game.gamePk,
                gameDate: date,
                pickedTeamId: teamId
            )
            picksByGame[game.gamePk] = res.pick
            stats = res.stats
        } catch {
            errorMessage = error.localizedDescription
        }
        submittingGamePk = nil
    }
}
