import Foundation

enum NewsTeamFilter: Hashable {
    case all
    case league
    case team(Int)
}

enum NewsCategoryFilter: String, CaseIterable, Hashable {
    case all = "all"
    case trades = "trades"
    case frontOffice = "front_office"

    var title: String {
        switch self {
        case .all: return L10n.newsCatAll
        case .trades: return L10n.newsCatTrades
        case .frontOffice: return L10n.newsCatFrontOffice
        }
    }
}

@MainActor
final class NewsViewModel: ObservableObject {
    @Published var teamFilter: NewsTeamFilter = .all
    @Published var includeLeague: Bool = true
    @Published var category: NewsCategoryFilter = .all
    @Published var items: [NewsItem] = []
    @Published var nextCursor: String? = nil
    @Published var isLoading = false
    @Published var isLoadingMore = false
    @Published var errorMessage: String? = nil

    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    func load(preferences: PreferencesStore, reset: Bool = true) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        let cursorToUse: String?
        if reset {
            isLoading = true
            errorMessage = nil
            cursorToUse = nil
        } else {
            guard let nextCursor, !isLoadingMore else { return }
            isLoadingMore = true
            cursorToUse = nextCursor
        }

        defer {
            isLoading = false
            isLoadingMore = false
        }

        do {
            let teamParam: String
            let leagueOnly: Bool
            switch teamFilter {
            case .all:
                teamParam = "all"
                leagueOnly = false
            case .league:
                teamParam = "league"
                leagueOnly = true
            case .team(let id):
                teamParam = String(id)
                leagueOnly = false
            }

            let response = try await api.fetchNews(
                team: teamParam,
                leagueOnly: leagueOnly,
                includeLeague: includeLeague,
                category: category.rawValue,
                limit: 30,
                cursor: cursorToUse
            )
            if reset {
                items = response.items
            } else {
                items.append(contentsOf: response.items)
            }
            nextCursor = response.nextCursor
            errorMessage = nil
        } catch {
            errorMessage = L10n.newsError
        }
    }
}
