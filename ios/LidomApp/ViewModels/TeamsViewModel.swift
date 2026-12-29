import Foundation

@MainActor
final class TeamsViewModel: ObservableObject {
    @Published var teams: [Team] = MockData.teams
    @Published var records: [Int: StandingRow] = [:]
    @Published var isLoading = false
    @Published var errorMessage: String?

    private let api: APIClient
    private var generation = 0

    init(api: APIClient) {
        self.api = api
    }

    func recordText(for teamId: Int) -> String {
        guard let row = records[teamId] else { return "—" }
        return "\(row.wins)-\(row.losses)"
    }

    func load(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        generation += 1
        let current = generation
        isLoading = true
        defer {
            if current == generation { isLoading = false }
        }
        var failure: Error?
        do {
            let response = try await api.fetchTeams(season: "2026")
            guard current == generation, !Task.isCancelled else { return }
            teams = response
        } catch {
            guard current == generation, !Task.isCancelled, !isLidomRefreshCancellation(error) else { return }
            failure = error
        }
        do {
            let standings = try await api.standings(season: "2026")
            guard current == generation, !Task.isCancelled else { return }
            let rows = standings.roundRobin.contains(where: { $0.gamesPlayed > 0 })
                ? standings.roundRobin
                : standings.regularSeason
            records = Dictionary(rows.map { ($0.teamId, $0) }, uniquingKeysWith: { _, last in last })
        } catch {
            guard current == generation, !Task.isCancelled, !isLidomRefreshCancellation(error) else { return }
            if failure == nil { failure = error }
        }
        if let failure {
            errorMessage = LocalizedErrors.message(for: failure)
        } else {
            errorMessage = nil
        }
    }
}
