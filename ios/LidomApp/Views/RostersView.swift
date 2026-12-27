import SwiftUI

struct RostersView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @StateObject private var model: RostersViewModel

    init(api: APIClient) {
        _model = StateObject(wrappedValue: RostersViewModel(api: api))
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                Picker("Team", selection: $model.selectedTeamId) {
                    ForEach(MockData.teams) { team in
                        Text(team.abbreviation).tag(team.id)
                    }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal)

                List {
                    ForEach(model.filteredGroups, id: \.name) { group in
                        Section(group.name) {
                            ForEach(group.players) { player in
                                HStack {
                                    Text(player.jerseyNumber ?? "—")
                                        .font(.headline.monospacedDigit())
                                        .frame(width: 36, alignment: .leading)
                                    VStack(alignment: .leading) {
                                        Text(player.fullName)
                                        Text(player.positionName)
                                            .font(.caption)
                                            .foregroundStyle(.secondary)
                                    }
                                }
                            }
                        }
                    }
                }
                .searchable(text: $model.query, prompt: "Search players")
                .scrollContentBackground(.hidden)
            }
            .background(LidomTheme.background.ignoresSafeArea())
            .navigationTitle("Rosters")
            .task { await model.load(preferences: preferences) }
            .onChange(of: model.selectedTeamId) { _, _ in
                Task { await model.load(preferences: preferences) }
            }
            .onAppear {
                if let favorite = preferences.favoriteTeamId {
                    model.selectedTeamId = favorite
                }
            }
        }
    }
}
