import Foundation

@MainActor
final class TeamsViewModel: ObservableObject {
    @Published var teams: [Team] = MockData.teams
    @Published var records: [Int: StandingRow] = [:]
    @Published var isLoading = false
    @Published var errorMessage: String?

    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func recordText(for teamId: Int) -> String {
        guard let row = records[teamId] else { return "—" }
        return "\(row.wins)-\(row.losses)"
    }

    func load(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isLoading = true
        errorMessage = nil
        do {
            async let teamsTask = api.teams(season: "2026")
            async let standingsTask = api.standings(season: "2026")
            teams = try await teamsTask
            if let standings = try? await standingsTask {
                let rows = standings.roundRobin.contains(where: { $0.gamesPlayed > 0 })
                    ? standings.roundRobin
                    : standings.regularSeason
                records = Dictionary(rows.map { ($0.teamId, $0) }, uniquingKeysWith: { _, last in last })
            }
        } catch {
            errorMessage = LocalizedErrors.message(for: error)
            if teams.isEmpty { teams = MockData.teams }
        }
        isLoading = false
    }
}
