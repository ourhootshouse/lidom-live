import SwiftUI

struct ScoresView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var liveActivities: LiveActivityManager
    @EnvironmentObject private var push: PushNotificationManager
    @StateObject private var model: ScoresViewModel
    @State private var showTeamSwitcher = false
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
        _model = StateObject(wrappedValue: ScoresViewModel(api: api))
    }

    var body: some View {
        NavigationStack {
            ZStack(alignment: .topTrailing) {
                AmbientGlow(color: favoriteGlow)
                ScrollView {
                    VStack(alignment: .leading, spacing: 18) {
                        header
                        DateStripView(dates: model.dateStrip, selectedDate: $model.selectedDate)

                        if let hero = model.favoriteGame(teamId: preferences.favoriteTeamId) {
                            FavoriteHeroCard(
                                game: hero,
                                favoriteTeamId: preferences.favoriteTeamId,
                                records: model.records,
                                isPinned: liveActivities.isPinned(gamePk: hero.gamePk),
                                onToggleLiveActivity: {
                                    Task { await liveActivities.toggle(game: hero) }
                                }
                            )
                        }

                        if model.isLoading && model.games.isEmpty {
                            VStack(spacing: 12) {
                                ScoreCardSkeleton()
                                ScoreCardSkeleton()
                                ScoreCardSkeleton()
                            }
                        }

                        if let errorMessage = model.errorMessage {
                            Text(errorMessage)
                                .font(.footnote)
                                .foregroundStyle(LidomTheme.warning)
                        }

                        ForEach(model.games) { game in
                            NavigationLink(value: GameRoute(gamePk: game.gamePk)) {
                                GameRowView(game: game, records: model.records)
                            }
                            .buttonStyle(.plain)
                        }

                        if model.games.isEmpty && !model.isLoading {
                            EmptyStateCard(
                                icon: "moon.stars",
                                title: "No games scheduled",
                                message: "LIDOM is off on this date. Swipe the date strip to find the next slate."
                            )
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.bottom, 24)
                }
            }
            .lidomScreenBackground()
            .navigationBarTitleDisplayMode(.inline)
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: GameRoute.self) { route in
                GameDetailView(gamePk: route.gamePk, api: api, previewGame: model.games.first { $0.gamePk == route.gamePk })
            }
            .refreshable { await model.load(preferences: preferences) }
            .task { await model.load(preferences: preferences) }
            .onChange(of: model.selectedDate) { _, _ in
                Task { await model.load(preferences: preferences) }
            }
            .sheet(isPresented: $showTeamSwitcher) {
                FavoriteTeamSwitcher { team in
                    preferences.favoriteTeamId = team.id
                    showTeamSwitcher = false
                    Task { await push.syncRegistration() }
                }
                .presentationDetents([.medium, .large])
            }
        }
    }

    private var header: some View {
        HStack(alignment: .center, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text("Pelota Invernal")
                    .font(.largeTitle.weight(.heavy))
                    .foregroundStyle(LidomTheme.text)
                Text("LIDOM scores, live")
                    .font(.subheadline)
                    .foregroundStyle(LidomTheme.muted)
            }
            Spacer()
            Button {
                showTeamSwitcher = true
            } label: {
                HStack(spacing: 8) {
                    if let team = preferences.favoriteTeam {
                        TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 26)
                        Text(team.shortName)
                            .font(.caption.weight(.bold))
                    } else {
                        Image(systemName: "star")
                        Text("Team")
                            .font(.caption.weight(.bold))
                    }
                    Image(systemName: "chevron.down")
                        .font(.caption2.weight(.bold))
                }
                .foregroundStyle(LidomTheme.text)
                .padding(.horizontal, 10)
                .padding(.vertical, 8)
                .background(LidomTheme.card, in: Capsule())
                .overlay(Capsule().stroke(LidomTheme.hairline, lineWidth: 1))
            }
            .buttonStyle(.plain)
        }
        .padding(.top, 8)
    }

    private var favoriteGlow: Color {
        if let team = preferences.favoriteTeam {
            return TeamPalette.color(id: team.id, fallbackHex: team.primaryColor)
        }
        return LidomTheme.accent
    }
}

struct FavoriteHeroCard: View {
    let game: ScoreGame
    let favoriteTeamId: Int?
    var records: [Int: StandingRow] = [:]
    var isPinned: Bool = false
    var onToggleLiveActivity: (() -> Void)? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text("YOUR TEAM")
                    .font(.caption.weight(.heavy))
                    .tracking(0.8)
                    .foregroundStyle(.white.opacity(0.78))
                Spacer()
                if game.isLive {
                    LiveStatusPill()
                } else if game.isFinal {
                    Text("FINAL")
                        .font(.caption2.weight(.heavy))
                        .foregroundStyle(.white.opacity(0.8))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(Color.white.opacity(0.14), in: Capsule())
                } else {
                    Text(DateFormatting.localTime(game.startTime))
                        .font(.caption.weight(.bold).monospacedDigit())
                        .foregroundStyle(.white)
                }
            }

            NavigationLink(value: GameRoute(gamePk: game.gamePk)) {
                HStack(alignment: .center) {
                    heroTeam(game.away)
                    centerStatus
                    heroTeam(game.home)
                }
            }
            .buttonStyle(.plain)

            if let onToggleLiveActivity {
                Button(action: onToggleLiveActivity) {
                    HStack(spacing: 8) {
                        Image(systemName: isPinned ? "pin.slash.fill" : "pin.fill")
                        Text(isPinned ? "Live Activity On" : "Pin Live Activity")
                            .font(.subheadline.weight(.bold))
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 11)
                    .foregroundStyle(.white)
                    .background(Color.white.opacity(isPinned ? 0.22 : 0.14), in: Capsule())
                }
                .buttonStyle(.plain)
            }
        }
        .padding(18)
        .background(
            LinearGradient(
                colors: [favoriteColor, favoriteColor.opacity(0.55), Color(hex: "#0B0F17")],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: 24, style: .continuous)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .stroke(Color.white.opacity(0.12), lineWidth: 1)
        )
    }

    private var favoriteColor: Color {
        if favoriteTeamId == game.home.id {
            return TeamPalette.color(id: game.home.id, fallbackHex: game.home.primaryColor)
        }
        return TeamPalette.color(id: game.away.id, fallbackHex: game.away.primaryColor)
    }

    private var centerStatus: some View {
        VStack(spacing: 6) {
            if game.isLive, let linescore = game.linescore {
                Text("\((linescore.isTopInning ?? true) ? "▲" : "▼") \(linescore.currentInningOrdinal ?? "")")
                    .font(.caption.weight(.heavy).monospacedDigit())
                BaseDiamondView(
                    onFirst: linescore.onFirst,
                    onSecond: linescore.onSecond,
                    onThird: linescore.onThird,
                    outs: linescore.outs ?? 0,
                    size: 14,
                    filled: Color(hex: "#F5B700"),
                    empty: Color.white.opacity(0.28)
                )
            } else if game.isFinal {
                Text("FINAL")
                    .font(.headline.weight(.heavy))
            } else {
                Text(DateFormatting.countdown(to: game.startTime) ?? DateFormatting.localTime(game.startTime))
                    .font(.caption.weight(.bold))
                    .multilineTextAlignment(.center)
            }
        }
        .foregroundStyle(.white)
        .frame(width: 108)
    }

    private func heroTeam(_ team: ScoreTeam) -> some View {
        VStack(spacing: 8) {
            TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 54)
            Text(team.shortName)
                .font(.subheadline.weight(.bold))
                .foregroundStyle(.white)
            if let row = records[team.id] {
                Text("\(row.wins)-\(row.losses)")
                    .font(.caption.monospacedDigit().weight(.semibold))
                    .foregroundStyle(.white.opacity(0.7))
            }
            Text(team.score.map(String.init) ?? "–")
                .font(.system(size: 40, weight: .heavy, design: .rounded).monospacedDigit())
                .foregroundStyle(.white)
        }
        .frame(maxWidth: .infinity)
    }
}

struct FavoriteTeamSwitcher: View {
    var onPick: (Team) -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
                    ForEach(MockData.teams) { team in
                        Button {
                            onPick(team)
                        } label: {
                            VStack(spacing: 10) {
                                TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 52)
                                Text(team.shortName)
                                    .font(.headline)
                                    .foregroundStyle(LidomTheme.text)
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 18)
                            .background(
                                TeamPalette.color(id: team.id, fallbackHex: team.primaryColor).opacity(0.16),
                                in: RoundedRectangle(cornerRadius: 18, style: .continuous)
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: 18, style: .continuous)
                                    .stroke(LidomTheme.hairline, lineWidth: 1)
                            )
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding()
            }
            .lidomScreenBackground()
            .navigationTitle("Favorite Team")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                }
            }
        }
    }
}
