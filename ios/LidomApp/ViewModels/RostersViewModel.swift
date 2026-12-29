import Foundation

@MainActor
final class RostersViewModel: ObservableObject {
    enum PositionFilter: String, CaseIterable, Identifiable, Hashable {
        case all
        case pitchers
        case catchers
        case infielders
        case outfielders
        var id: String { rawValue }
        var title: String {
            switch self {
            case .all: return L10n.all
            case .pitchers: return L10n.pitchers
            case .catchers: return L10n.catchers
            case .infielders: return L10n.infield
            case .outfielders: return L10n.outfield
            }
        }
    }

    @Published var selectedTeamId: Int = 672
    @Published var roster: RosterResponse?
    @Published var query: String = ""
    @Published var positionFilter: PositionFilter = .all
    @Published var mlbOnly: Bool = false
    @Published var isLoading = false
    @Published var errorMessage: String?

    private let api: APIClient
    private var generation = 0
    private var loadedRosterTeamId: Int?

    init(api: APIClient) {
        self.api = api
    }

    var mlbPlayersCount: Int {
        if let count = roster?.mlbCount { return count }
        return roster?.groups.flatMap(\.players).filter { $0.hasMlbExperience == true }.count ?? 0
    }

    var filteredPlayers: [RosterPlayer] {
        guard let roster else { return [] }
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        return roster.groups.flatMap(\.players).filter { player in
            matchesPosition(player)
                && (!mlbOnly || player.hasMlbExperience == true)
                && (trimmed.isEmpty || player.fullName.localizedCaseInsensitiveContains(trimmed))
        }
    }

    var filteredGroups: [RosterGroup] {
        guard let roster else { return [] }
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        return roster.groups.compactMap { group in
            let players = group.players.filter { player in
                matchesPosition(player)
                    && (!mlbOnly || player.hasMlbExperience == true)
                    && (trimmed.isEmpty || player.fullName.localizedCaseInsensitiveContains(trimmed))
            }
            return players.isEmpty ? nil : RosterGroup(name: group.name, players: players)
        }
    }

    func load(preferences: PreferencesStore) async {
        if let favorite = preferences.favoriteTeamId, roster == nil {
            selectedTeamId = favorite
        }
        await load(teamId: selectedTeamId, preferences: preferences)
    }

    func load(teamId: Int, preferences: PreferencesStore) async {
        selectedTeamId = teamId
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        generation += 1
        let current = generation
        isLoading = true
        defer {
            if current == generation { isLoading = false }
        }
        do {
            let response = try await api.roster(teamId: teamId, season: "2026")
            guard current == generation, !Task.isCancelled else { return }
            roster = response
            loadedRosterTeamId = teamId
            errorMessage = nil
        } catch {
            guard current == generation, !Task.isCancelled, !isLidomRefreshCancellation(error) else { return }
            errorMessage = LocalizedErrors.message(for: error)
            if loadedRosterTeamId != teamId {
                roster = MockData.roster
            }
        }
    }

    private func matchesPosition(_ player: RosterPlayer) -> Bool {
        switch positionFilter {
        case .all: return true
        case .pitchers: return player.group == "Pitchers" || player.positionType == "Pitcher" || player.position == "P"
        case .catchers: return player.group == "Catchers" || player.positionType == "Catcher" || player.position == "C"
        case .infielders: return player.group == "Infielders" || player.positionType == "Infielder"
        case .outfielders: return player.group == "Outfielders" || player.positionType == "Outfielder"
        }
    }
}
