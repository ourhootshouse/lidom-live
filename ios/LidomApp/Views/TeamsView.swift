import SwiftUI

struct TeamsView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var push: PushNotificationManager
    @StateObject private var model: TeamsViewModel
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
        _model = StateObject(wrappedValue: TeamsViewModel(api: api))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Teams")
                        .font(.largeTitle.weight(.heavy))
                        .foregroundStyle(LidomTheme.text)
                        .padding(.top, 8)
                    Text("Rosters, records, and club schedules")
                        .font(.subheadline)
                        .foregroundStyle(LidomTheme.muted)

                    if model.isLoading && model.teams.isEmpty {
                        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
                            ForEach(0..<6, id: \.self) { _ in
                                SkeletonBlock(height: 150, radius: 22)
                            }
                        }
                    }

                    LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
                        ForEach(model.teams) { team in
                            teamCard(team)
                        }
                    }

                    if let errorMessage = model.errorMessage {
                        Text(errorMessage).font(.footnote).foregroundStyle(LidomTheme.warning)
                    }
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 24)
            }
            .lidomScreenBackground()
            .navigationBarTitleDisplayMode(.inline)
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: TeamRoute.self) { route in
                let team = model.teams.first(where: { $0.id == route.teamId })
                    ?? MockData.teams.first(where: { $0.id == route.teamId })
                    ?? MockData.team(route.teamId)
                TeamDetailView(team: team, api: api, record: model.recordText(for: route.teamId))
            }
            .task { await model.load(preferences: preferences) }
            .refreshable { await model.load(preferences: preferences) }
        }
    }

    private func teamCard(_ team: Team) -> some View {
        let color = TeamPalette.color(id: team.id, fallbackHex: team.primaryColor)
        let favorite = preferences.favoriteTeamId == team.id
        return ZStack(alignment: .topTrailing) {
            NavigationLink(value: TeamRoute(teamId: team.id)) {
                VStack(alignment: .leading, spacing: 14) {
                    TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 46)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(team.shortName)
                            .font(.headline)
                            .foregroundStyle(LidomTheme.text)
                        Text(team.locationName ?? team.name)
                            .font(.caption)
                            .foregroundStyle(LidomTheme.muted)
                            .lineLimit(1)
                    }
                    Text(model.recordText(for: team.id))
                        .font(.title3.monospacedDigit().weight(.heavy))
                        .foregroundStyle(LidomTheme.text)
                }
                .padding(16)
                .frame(maxWidth: .infinity, minHeight: 158, alignment: .topLeading)
                .background(
                    LinearGradient(
                        colors: [color.opacity(0.28), LidomTheme.card],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    in: RoundedRectangle(cornerRadius: 22, style: .continuous)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 22, style: .continuous)
                        .stroke(favorite ? color.opacity(0.7) : LidomTheme.hairline, lineWidth: 1)
                )
            }
            .buttonStyle(.plain)

            Button {
                preferences.favoriteTeamId = team.id
                Task { await push.syncRegistration() }
            } label: {
                Image(systemName: favorite ? "star.fill" : "star")
                    .font(.body.weight(.semibold))
                    .foregroundStyle(favorite ? Color(hex: "#F5B700") : LidomTheme.muted)
                    .padding(8)
                    .background(LidomTheme.cardAlt, in: Circle())
            }
            .buttonStyle(.plain)
            .padding(12)
        }
    }
}
