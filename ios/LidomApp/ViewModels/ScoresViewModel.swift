import Foundation

@MainActor
final class ScoresViewModel: ObservableObject {
    @Published var selectedDate: Date = DateFormatting.astCalendar.startOfDay(for: Date())
    @Published var games: [ScoreGame] = []
    @Published var records: [Int: StandingRow] = [:]
    @Published var isLoading = false
    @Published var errorMessage: String?

    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    var dateString: String {
        DateFormatting.isoDay.string(from: selectedDate)
    }

    var dateStrip: [Date] {
        let calendar = DateFormatting.astCalendar
        let today = calendar.startOfDay(for: Date())
        let selected = calendar.startOfDay(for: selectedDate)
        let selectedOffset = calendar.dateComponents([.day], from: today, to: selected).day ?? 0
        let startOffset = min(-7, selectedOffset - 3)
        let endOffset = max(10, selectedOffset + 3)
        return (startOffset...endOffset).compactMap { calendar.date(byAdding: .day, value: $0, to: today) }
    }

    func favoriteGame(teamId: Int?) -> ScoreGame? {
        guard let teamId else { return nil }
        return games.first { $0.involves(teamId: teamId) }
    }

    func recordText(for teamId: Int) -> String? {
        guard let row = records[teamId] else { return nil }
        return "\(row.wins)-\(row.losses)"
    }

    func load(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isLoading = true
        errorMessage = nil
        do {
            async let scoresTask = api.scores(date: dateString)
            async let standingsTask = api.standings(season: "2026")
            let response = try await scoresTask
            games = response.games
            if let standings = try? await standingsTask {
                let rows = standings.roundRobin.contains(where: { $0.gamesPlayed > 0 })
                    ? standings.roundRobin
                    : standings.regularSeason
                records = Dictionary(rows.map { ($0.teamId, $0) }, uniquingKeysWith: { _, last in last })
            }
        } catch {
            errorMessage = LocalizedErrors.message(for: error)
            if games.isEmpty { games = MockData.games }
        }
        isLoading = false
    }

    /// Background refresh of the score list only (standings/records are static and not refetched).
    /// Keeps the current list if the request fails and avoids republishing identical data.
    func refreshScores(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        let requestedDate = dateString
        do {
            let response = try await api.scores(date: requestedDate)
            guard !Task.isCancelled, requestedDate == dateString else { return }
            if response.games != games { games = response.games }
            if errorMessage != nil { errorMessage = nil }
        } catch {
            // Keep the last good list.
        }
    }

    /// True when something on this date can still change: a live game, or a game not yet final.
    var hasGamesToWatch: Bool {
        games.contains { !$0.isFinal }
    }
}
