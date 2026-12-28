import Foundation

@MainActor
final class GameDetailViewModel: ObservableObject {
    enum Tab: String, CaseIterable, Identifiable, Hashable {
        case boxScore
        case plays
        case matchup
        var id: String { rawValue }
        var title: String {
            switch self {
            case .boxScore: return L10n.boxScore
            case .plays: return L10n.playByPlay
            case .matchup: return L10n.info
            }
        }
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
