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
    private var generation = 0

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
        generation += 1
        let current = generation
        isLoading = true
        defer {
            if current == generation { isLoading = false }
        }
        let calendar = DateFormatting.astCalendar
        let start = calendar.date(byAdding: .day, value: -21, to: Date()) ?? Date()
        let end = calendar.date(byAdding: .day, value: 24, to: Date()) ?? Date()
        do {
            let response = try await api.schedule(
                teamId: team.id,
                startDate: DateFormatting.isoDay.string(from: start),
                endDate: DateFormatting.isoDay.string(from: end)
            )
            guard current == generation, !Task.isCancelled else { return }
            games = response.games
            errorMessage = nil
        } catch {
            guard current == generation, !Task.isCancelled, !isLidomRefreshCancellation(error) else { return }
            errorMessage = LocalizedErrors.message(for: error)
        }
    }
}
