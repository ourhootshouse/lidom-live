import SwiftUI

struct TeamDetailView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var push: PushNotificationManager
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.lidomTabActive) private var isTabActive
    @State private var visible = false
    @State private var refreshedRecord: String?
    @StateObject private var model: TeamDetailViewModel
    @StateObject private var rosterModel: RostersViewModel
    let record: String
    private let api: APIClient

    init(team: Team, api: APIClient, record: String) {
        self.api = api
        self.record = record
        _model = StateObject(wrappedValue: TeamDetailViewModel(team: team, api: api))
        _rosterModel = StateObject(wrappedValue: RostersViewModel(api: api))
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                hero
                PillSegmentedControl(
                    options: TeamDetailViewModel.Tab.allCases,
                    selection: $model.tab,
                    title: { $0.title }
                )

                switch model.tab {
                case .roster:
                    rosterSection
                case .schedule:
                    scheduleSection
                }

                if let errorMessage = model.errorMessage ?? rosterModel.errorMessage {
                    Text(errorMessage).font(.footnote).foregroundStyle(LidomTheme.warning)
                }
            }
            .padding(16)
        }
        .lidomScreenBackground()
        .navigationTitle(model.team.shortName)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.visible, for: .navigationBar)
        .navigationDestination(for: GameRoute.self) { route in
            GameDetailView(gamePk: route.gamePk, api: api, previewGame: model.games.first { $0.gamePk == route.gamePk })
        }
        .scrollBounceBehavior(.always, axes: .vertical)
        .refreshable {
            await refresh()
        }
        .onAppear { visible = true }
        .onDisappear { visible = false }
        .task {
            AdManager.shared.maybePresentInterstitial(from: "team_detail")
            await refresh()
        }
        .onChange(of: scenePhase) { _, phase in
            guard phase == .active, visible, isTabActive else { return }
            Task { @MainActor in
                await refresh()
            }
        }
        .onChange(of: isTabActive) { _, active in
            guard active, visible else { return }
            Task { @MainActor in
                await refresh()
            }
        }
    }

    private func refresh() async {
        await rosterModel.load(teamId: model.team.id, preferences: preferences)
        guard !Task.isCancelled else { return }
        await model.load(preferences: preferences)
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        do {
            let standings = try await api.standings(season: "2026")
            guard !Task.isCancelled else { return }
            let rows = standings.roundRobin.contains(where: { $0.gamesPlayed > 0 })
                ? standings.roundRobin
                : standings.regularSeason
            if let row = rows.last(where: { $0.teamId == model.team.id }) {
                refreshedRecord = "\(row.wins)-\(row.losses)"
            } else {
                refreshedRecord = "—"
            }
        } catch {
            // Keep the last displayed record if the request fails.
        }
    }

    private var hero: some View {
        let color = TeamPalette.color(id: model.team.id, fallbackHex: model.team.primaryColor)
        let favorite = preferences.favoriteTeamId == model.team.id
        return VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .top) {
                TeamCrest(abbreviation: model.team.abbreviation, teamId: model.team.id, colorHex: model.team.primaryColor, size: 64)
                VStack(alignment: .leading, spacing: 4) {
                    Text(model.team.name)
                        .font(.title2.weight(.heavy))
                        .foregroundStyle(.white)
                    Text(model.team.stadium ?? model.team.locationName ?? "")
                        .font(.subheadline)
                        .foregroundStyle(.white.opacity(0.78))
                    HStack(spacing: 10) {
                        Text(refreshedRecord ?? record)
                            .font(.title3.monospacedDigit().weight(.heavy))
                            .foregroundStyle(.white)
                        Button {
                            preferences.pendingNewsTeamId = model.team.id
                        } label: {
                            Text("\(L10n.teamNewsButton) →")
                                .font(.caption.weight(.bold))
                                .foregroundStyle(Color(hex: "#F5B700"))
                                .padding(.horizontal, 10)
                                .padding(.vertical, 5)
                                .background(Color(hex: "#F5B700").opacity(0.16), in: Capsule())
                                .overlay(Capsule().stroke(Color(hex: "#F5B700").opacity(0.45), lineWidth: 1))
                        }
                        .buttonStyle(.plain)
                    }
                }
                Spacer()
                Button {
                    preferences.favoriteTeamId = model.team.id
                    Task { await push.syncRegistration() }
                } label: {
                    Image(systemName: favorite ? "star.fill" : "star")
                        .font(.title3)
                        .foregroundStyle(favorite ? Color(hex: "#F5B700") : .white)
                        .padding(10)
                        .background(Color.white.opacity(0.14), in: Circle())
                }
                .buttonStyle(.plain)
            }
        }
        .padding(18)
        .background(
            LinearGradient(
                colors: [color, color.opacity(0.7), Color(hex: "#0B0F17")],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: 24, style: .continuous)
        )
    }

    private var rosterSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            TextField(L10n.searchPlayers, text: $rosterModel.query)
                .textInputAutocapitalization(.words)
                .padding(12)
                .background(LidomTheme.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                        .stroke(LidomTheme.hairline, lineWidth: 1)
                )

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(RostersViewModel.PositionFilter.allCases) { filter in
                        FilterPill(title: filter.title, selected: rosterModel.positionFilter == filter) {
                            rosterModel.positionFilter = filter
                        }
                    }
                }
            }

            HStack(spacing: 10) {
                Button {
                    rosterModel.mlbOnly.toggle()
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: rosterModel.mlbOnly ? "star.fill" : "star")
                            .font(.caption.weight(.bold))
                        Text(L10n.mlbOnlyFilter)
                            .font(.caption.weight(.heavy))
                    }
                    .foregroundStyle(rosterModel.mlbOnly ? Color(hex: "#0B101D") : Color(hex: "#F5B700"))
                    .padding(.horizontal, 12)
                    .padding(.vertical, 7)
                    .background(
                        rosterModel.mlbOnly ? Color(hex: "#F5B700") : Color(hex: "#F5B700").opacity(0.14),
                        in: Capsule()
                    )
                }
                .buttonStyle(.plain)

                if rosterModel.mlbPlayersCount > 0 {
                    Text(L10n.mlbPlayersCount(rosterModel.mlbPlayersCount))
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(LidomTheme.muted)
                }
                Spacer()
            }

            if rosterModel.isLoading && rosterModel.filteredPlayers.isEmpty {
                ForEach(0..<6, id: \.self) { _ in
                    SkeletonBlock(height: 56, radius: 16)
                }
            }

            ForEach(rosterModel.filteredGroups, id: \.name) { group in
                VStack(alignment: .leading, spacing: 8) {
                    Text(L10n.rosterGroup(group.name).uppercased())
                        .font(.caption.weight(.heavy))
                        .tracking(0.6)
                        .foregroundStyle(LidomTheme.muted)
                    ForEach(group.players) { player in
                        playerRow(player)
                    }
                }
            }

            if rosterModel.filteredPlayers.isEmpty && !rosterModel.isLoading {
                EmptyStateCard(
                    icon: "person.crop.circle.badge.questionmark",
                    title: L10n.noPlayersInFilter,
                    message: L10n.noPlayersInFilterMessage
                )
            }
        }
    }

    private func playerRow(_ player: RosterPlayer) -> some View {
        HStack(spacing: 12) {
            Text(player.jerseyNumber ?? "—")
                .font(.subheadline.monospacedDigit().weight(.heavy))
                .foregroundStyle(LidomTheme.text)
                .frame(width: 42, height: 32)
                .background(LidomTheme.cardAlt, in: Capsule())
            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 6) {
                    Text(player.fullName)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(LidomTheme.text)
                        .lineLimit(1)
                    if player.hasMlbExperience == true {
                        MlbBadgeView(debutYear: player.mlbDebutYear, compact: true)
                    }
                }
                HStack(spacing: 6) {
                    Text(playerMeta(player))
                        .font(.caption)
                        .foregroundStyle(LidomTheme.muted)
                    if player.hasMlbExperience == true, let org = player.mlbOrg, !org.isEmpty {
                        Text("· \(org)")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(Color(hex: "#F5B700").opacity(0.9))
                            .lineLimit(1)
                    }
                }
            }
            Spacer()
            Text(player.position)
                .font(.caption.weight(.heavy))
                .foregroundStyle(LidomTheme.muted)
        }
        .padding(12)
        .lidomCard(radius: 16)
    }

    private func playerMeta(_ player: RosterPlayer) -> String {
        var parts = [L10n.positionName(player.positionName)]
        if let status = player.status, !status.isEmpty {
            parts.append(L10n.playerStatus(status))
        }
        return parts.joined(separator: " · ")
    }

    private var scheduleSection: some View {
        VStack(alignment: .leading, spacing: 16) {
            if model.isLoading && model.games.isEmpty {
                ScoreCardSkeleton()
                ScoreCardSkeleton()
            }

            if !model.upcomingGames.isEmpty {
                Text(L10n.upcoming)
                    .font(.caption.weight(.heavy))
                    .tracking(0.6)
                    .foregroundStyle(LidomTheme.muted)
                ForEach(model.upcomingGames) { game in
                    NavigationLink(value: GameRoute(gamePk: game.gamePk)) {
                        GameRowView(game: game)
                    }
                    .buttonStyle(.plain)
                }
            }

            if !model.recentGames.isEmpty {
                Text(L10n.recent)
                    .font(.caption.weight(.heavy))
                    .tracking(0.6)
                    .foregroundStyle(LidomTheme.muted)
                ForEach(model.recentGames) { game in
                    NavigationLink(value: GameRoute(gamePk: game.gamePk)) {
                        GameRowView(game: game)
                    }
                    .buttonStyle(.plain)
                }
            }

            if model.games.isEmpty && !model.isLoading {
                EmptyStateCard(
                    icon: "calendar",
                    title: L10n.noGamesInWindow,
                    message: L10n.noGamesInWindowSeriesMessage
                )
            }
        }
    }
}
