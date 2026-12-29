import Foundation

@MainActor
final class TeamDetailViewModel: ObservableObject {
    enum Tab: String, CaseIterable, Identifiable, Hashable {
        case roster
        case schedule
        var id: String { rawValue }
        var title: String {
            switch self {
            case .roster: return L10n.roster
            case .schedule: return L10n.schedule
            }
        }
    }

    @Published var tab: Tab = .roster
    @Published var games: [ScoreGame] = []
    @Published var isLoading = false
    @Published var errorMessage: String?

    let team: Team
    private let api: APIClient

    init(team: Team, api: APIClient) {
        self.team = team
        self.api = api
    }

    var recentGames: [ScoreGame] {
        Array(games.filter(\.isFinal).reversed())
    }

    var upcomingGames: [ScoreGame] {
        games.filter { !$0.isFinal }
    }

    func load(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isLoading = true
        errorMessage = nil
        let calendar = DateFormatting.astCalendar
        let start = calendar.date(byAdding: .day, value: -21, to: Date()) ?? Date()
        let end = calendar.date(byAdding: .day, value: 24, to: Date()) ?? Date()
        do {
            let response = try await api.schedule(
                teamId: team.id,
                startDate: DateFormatting.isoDay.string(from: start),
                endDate: DateFormatting.isoDay.string(from: end)
            )
            games = response.games
        } catch {
            errorMessage = LocalizedErrors.message(for: error)
            if games.isEmpty { games = MockData.games.filter { $0.involves(teamId: team.id) } }
        }
        isLoading = false
    }
}
