import Foundation

@MainActor
final class GameDetailViewModel: ObservableObject {
    enum Tab: String, CaseIterable, Identifiable, Hashable {
        case boxScore = "Box Score"
        case plays = "Play-by-Play"
        case matchup = "Matchup"
        var id: String { rawValue }
    }

    @Published var detail: GameDetail?
    @Published var tab: Tab = .boxScore
    @Published var boxTeamIsHome = false
    @Published var isLoading = false
    @Published var errorMessage: String?

    let gamePk: Int
    private let api: APIClient

    init(gamePk: Int, api: APIClient) {
        self.gamePk = gamePk
        self.api = api
    }

    func load(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isLoading = true
        errorMessage = nil
        do {
            detail = try await api.game(gamePk: gamePk)
        } catch {
            errorMessage = error.localizedDescription
            detail = MockData.gameDetail
        }
        isLoading = false
    }
}
