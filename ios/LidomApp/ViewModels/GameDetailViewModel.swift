import Foundation

@MainActor
final class GameDetailViewModel: ObservableObject {
    enum Tab: String, CaseIterable, Identifiable {
        case summary = "Linescore"
        case boxscore = "Boxscore"
        case plays = "Play-by-Play"
        var id: String { rawValue }
    }

    @Published var detail: GameDetail?
    @Published var tab: Tab = .summary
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
