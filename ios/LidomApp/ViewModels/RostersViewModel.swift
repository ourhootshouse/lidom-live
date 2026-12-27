import Foundation

@MainActor
final class RostersViewModel: ObservableObject {
    @Published var selectedTeamId: Int = 672
    @Published var roster: RosterResponse?
    @Published var query: String = ""
    @Published var isLoading = false
    @Published var errorMessage: String?

    private let api: APIClient

    init(api: APIClient) {
        self.api = api
    }

    var filteredGroups: [RosterGroup] {
        guard let roster else { return [] }
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return roster.groups }
        return roster.groups.compactMap { group in
            let players = group.players.filter { $0.fullName.localizedCaseInsensitiveContains(trimmed) }
            return players.isEmpty ? nil : RosterGroup(name: group.name, players: players)
        }
    }

    func load(preferences: PreferencesStore) async {
        if let favorite = preferences.favoriteTeamId, roster == nil {
            selectedTeamId = favorite
        }
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isLoading = true
        errorMessage = nil
        do {
            roster = try await api.roster(teamId: selectedTeamId, season: "2026")
        } catch {
            errorMessage = error.localizedDescription
            roster = MockData.roster
        }
        isLoading = false
    }
}
