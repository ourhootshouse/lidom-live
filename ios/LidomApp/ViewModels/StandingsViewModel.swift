import Foundation

@MainActor
final class StandingsViewModel: ObservableObject {
    enum Segment: String, CaseIterable, Identifiable {
        case regular = "Regular Season"
        case roundRobin = "Round Robin"
        var id: String { rawValue }
    }

    @Published var segment: Segment = .regular
    @Published var standings: StandingsResponse?
    @Published var isLoading = false
    @Published var errorMessage: String?

    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    var rows: [StandingRow] {
        guard let standings else { return [] }
        return segment == .regular ? standings.regularSeason : standings.roundRobin
    }

    func load(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isLoading = true
        errorMessage = nil
        do {
            standings = try await api.standings(season: "2026")
        } catch {
            errorMessage = error.localizedDescription
            standings = MockData.standings
        }
        isLoading = false
    }
}
