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

    init(api: APIClient) {
        self.api = api
    }

    func load(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isLoading = true
        errorMessage = nil
        let calendar = Calendar.current
        let start = calendar.date(byAdding: .day, value: -3, to: Date()) ?? Date()
        let end = calendar.date(byAdding: .day, value: 21, to: Date()) ?? Date()
        let teamId = filter == .myTeam ? preferences.favoriteTeamId : nil
        do {
            let response = try await api.schedule(
                teamId: teamId,
                startDate: DateFormatting.isoDay.string(from: start),
                endDate: DateFormatting.isoDay.string(from: end)
            )
            games = response.games
        } catch {
            errorMessage = LocalizedErrors.message(for: error)
        }
        isLoading = false
    }
}
