import Foundation

@MainActor
final class StandingsViewModel: ObservableObject {
    enum Segment: String, CaseIterable, Identifiable, Hashable {
        case regular
        case roundRobin
        var id: String { rawValue }
        var title: String {
            switch self {
            case .regular: return L10n.regularSeason
            case .roundRobin: return L10n.roundRobin
            }
        }
    }

    @Published var segment: Segment = .regular
    @Published var standings: StandingsResponse?
    @Published var isLoading = false
    @Published var errorMessage: String?

    private let api: APIClient
    private var didAutoSelect = false

    init(api: APIClient) {
        self.api = api
    }

    var rows: [StandingRow] {
        guard let standings else { return [] }
        return segment == .regular ? standings.regularSeason : standings.roundRobin
    }

    var playoffCutoff: Int {
        segment == .regular ? 4 : 2
    }

    func load(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isLoading = true
        errorMessage = nil
        do {
            standings = try await api.standings(season: "2026")
        } catch {
            errorMessage = LocalizedErrors.message(for: error)
            standings = MockData.standings
        }
        autoSelectSegmentIfNeeded()
        isLoading = false
    }

    private func autoSelectSegmentIfNeeded() {
        guard !didAutoSelect, let standings else { return }
        let roundRobinActive = standings.roundRobin.contains { $0.gamesPlayed > 0 }
        if roundRobinActive {
            segment = .roundRobin
        } else if standings.regularSeason.isEmpty, !standings.roundRobin.isEmpty {
            segment = .roundRobin
        } else if !standings.regularSeason.isEmpty {
            segment = .regular
        } else if !standings.roundRobin.isEmpty {
            segment = .roundRobin
        }
        didAutoSelect = true
    }
}
