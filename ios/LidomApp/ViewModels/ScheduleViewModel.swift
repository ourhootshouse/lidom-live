import Foundation

@MainActor
final class ScheduleViewModel: ObservableObject {
    enum Filter: String, CaseIterable, Identifiable, Hashable {
        case myTeam
        case allTeams
        var id: String { rawValue }
        var title: String {
            switch self {
            case .myTeam: return L10n.myTeam
            case .allTeams: return L10n.allTeams
            }
        }
    }

    @Published var filter: Filter = .myTeam
    @Published var games: [ScoreGame] = []
    @Published var isLoading = false
    @Published var errorMessage: String?

    private let api: APIClient
    private var generation = 0
    private var loadedTeamId: Int?
    private var hasLoaded = false

    init(api: APIClient) {
        self.api = api
    }

    func load(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        generation += 1
        let current = generation
        isLoading = true
        defer {
            if current == generation { isLoading = false }
        }
        let calendar = Calendar.current
        let start = calendar.date(byAdding: .day, value: -3, to: Date()) ?? Date()
        let end = calendar.date(byAdding: .day, value: 21, to: Date()) ?? Date()
        let teamId = filter == .myTeam ? preferences.favoriteTeamId : nil
        if hasLoaded && loadedTeamId != teamId {
            games = []
            errorMessage = nil
        }
        loadedTeamId = teamId
        hasLoaded = true
        do {
            let response = try await api.schedule(
                teamId: teamId,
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
