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
    private var generation = 0
    private var loadedFilter: String?

    init(api: APIClient) {
        self.api = api
    }

    func load(preferences: PreferencesStore, reset: Bool = true) async {
        await fetch(preferences: preferences, reset: reset, preservePages: false)
    }

    func refreshPeriodically(preferences: PreferencesStore) async {
        guard !isLoading, !isLoadingMore else { return }
        await fetch(preferences: preferences, reset: true, preservePages: true)
    }

    private func fetch(preferences: PreferencesStore, reset: Bool, preservePages: Bool) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)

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
        let includeLeagueNow = includeLeague
        let categoryNow = category.rawValue
        let filterKey = "\(teamParam)|\(includeLeagueNow)|\(categoryNow)|\(preferences.backendURL)|\(preferences.useMockData)"

        let cursorToUse: String?
        if reset {
            generation += 1
            isLoading = true
            isLoadingMore = false
            cursorToUse = nil
            if loadedFilter != filterKey {
                items = []
                nextCursor = nil
                errorMessage = nil
                loadedFilter = filterKey
            }
        } else {
            guard let nextCursor, !isLoadingMore, !isLoading else { return }
            isLoadingMore = true
            cursorToUse = nextCursor
        }
        let current = generation
        defer {
            if current == generation {
                if reset {
                    isLoading = false
                } else {
                    isLoadingMore = false
                }
            }
        }

        do {
            let response = try await api.fetchNews(
                team: teamParam,
                leagueOnly: leagueOnly,
                includeLeague: includeLeagueNow,
                category: categoryNow,
                limit: 30,
                cursor: cursorToUse
            )
            guard current == generation, !Task.isCancelled else { return }
            if reset {
                if preservePages, items.count > 30,
                   let last = response.items.last,
                   let index = items.firstIndex(where: { $0.id == last.id }) {
                    var merged = response.items
                    var seen = Set(merged.map(\.id))
                    for item in items.dropFirst(index + 1) where seen.insert(item.id).inserted {
                        merged.append(item)
                    }
                    items = merged
                } else {
                    items = response.items
                    nextCursor = response.nextCursor
                }
            } else {
                var seen = Set(items.map(\.id))
                items.append(contentsOf: response.items.filter { seen.insert($0.id).inserted })
                nextCursor = response.nextCursor
            }
            errorMessage = nil
        } catch {
            guard current == generation, !Task.isCancelled, !isLidomRefreshCancellation(error) else { return }
            errorMessage = L10n.newsError
        }
    }
}
