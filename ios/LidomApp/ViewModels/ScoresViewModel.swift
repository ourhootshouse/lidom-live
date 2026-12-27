import Foundation

@MainActor
final class ScoresViewModel: ObservableObject {
    @Published var selectedDate: Date = Date()
    @Published var games: [ScoreGame] = []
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
        let calendar = Calendar.current
        return (-5...5).compactMap { calendar.date(byAdding: .day, value: $0, to: selectedDate) }
    }

    func favoriteGame(teamId: Int?) -> ScoreGame? {
        guard let teamId else { return games.first }
        return games.first { $0.away.id == teamId || $0.home.id == teamId }
    }

    func load(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isLoading = true
        errorMessage = nil
        do {
            let response = try await api.scores(date: dateString)
            games = response.games
        } catch {
            errorMessage = error.localizedDescription
            if games.isEmpty { games = MockData.games }
        }
        isLoading = false
    }
}
