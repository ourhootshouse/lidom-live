import SwiftUI

struct ScoresView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var auth: AuthStore
    @EnvironmentObject private var liveActivities: LiveActivityManager
    @EnvironmentObject private var push: PushNotificationManager
    @StateObject private var model: ScoresViewModel
    @Environment(\.scenePhase) private var scenePhase
    @StateObject private var pickem: PickemViewModel
    @State private var showTeamSwitcher = false
    @State private var showPickemSheet = false
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
        _model = StateObject(wrappedValue: ScoresViewModel(api: api))
        _pickem = StateObject(wrappedValue: PickemViewModel(api: api))
    }

    var body: some View {
        NavigationStack {
            ZStack(alignment: .topTrailing) {
                AmbientGlow(color: favoriteGlow)
                ScrollView {
                    VStack(alignment: .leading, spacing: 18) {
                        header
                        DateStripView(dates: model.dateStrip, selectedDate: $model.selectedDate)

                        PickemBannerCard(
                            stats: pickem.stats,
                            pickedCount: pickem.picksByGame.count,
                            totalGames: model.games.count,
                            onOpen: { showPickemSheet = true }
                        )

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
                            let gamePick = pickem.picksByGame[game.gamePk]
                            NavigationLink(value: GameRoute(gamePk: game.gamePk)) {
                                GameRowView(
                                    game: game,
                                    records: model.records,
                                    isPinned: liveActivities.isPinned(gamePk: game.gamePk),
                                    onToggleLiveActivity: {
                                        Task { await liveActivities.toggle(game: game) }
                                    },
                                    pickedTeamId: gamePick?.pickedTeamId,
                                    pickResult: gamePick?.result,
                                    onPickTeam: { teamId in
                                        Task {
                                            await pickem.pick(
                                                game: game,
                                                teamId: teamId,
                                                date: DateFormatting.isoDay.string(from: model.selectedDate),
                                                preferences: preferences
                                            )
                                        }
                                    }
                                )
                            }
                            .buttonStyle(.plain)
                        }

                        if model.games.isEmpty && !model.isLoading {
                            EmptyStateCard(
                                icon: "moon.stars",
                                title: L10n.noGamesScheduled,
                                message: L10n.noGamesScheduledMessage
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
            .refreshable {
                await model.load(preferences: preferences)
                await pickem.load(date: DateFormatting.isoDay.string(from: model.selectedDate), preferences: preferences)
                for game in model.games where liveActivities.isPinned(gamePk: game.gamePk) {
                    await liveActivities.updateLocally(game: game)
                }
            }
            .task {
                await model.load(preferences: preferences)
                await pickem.load(date: DateFormatting.isoDay.string(from: model.selectedDate), preferences: preferences)
                for game in model.games where liveActivities.isPinned(gamePk: game.gamePk) {
                    await liveActivities.updateLocally(game: game)
                }
            }
            .task {
                // Auto-refresh the score list every 30 seconds while games on this date
                // are live or still to be played. Cancelled when the view disappears.
                while !Task.isCancelled {
                    try? await Task.sleep(nanoseconds: 30_000_000_000)
                    guard !Task.isCancelled else { break }
                    await refreshLiveScores()
                }
            }
            .onChange(of: scenePhase) { _, phase in
                if phase == .active {
                    Task { await refreshLiveScores() }
                }
            }
            .onChange(of: model.selectedDate) { _, newDate in
                Task {
                    await model.load(preferences: preferences)
                    await pickem.load(date: DateFormatting.isoDay.string(from: newDate), preferences: preferences)
                }
            }
            .onChange(of: auth.currentUser?.id) { _, _ in
                Task {
                    await pickem.load(date: DateFormatting.isoDay.string(from: model.selectedDate), preferences: preferences)
                }
            }
            .sheet(isPresented: $showPickemSheet) {
                PickemSheetView(
                    pickem: pickem,
                    date: DateFormatting.isoDay.string(from: model.selectedDate),
                    games: model.games
                )
                .environmentObject(preferences)
                .environmentObject(auth)
            }
            .sheet(isPresented: $showTeamSwitcher) {
                FavoriteTeamSwitcher(selectedTeamId: preferences.favoriteTeamId) { team in
                    preferences.favoriteTeamId = team.id
                    showTeamSwitcher = false
                    Task { await push.syncRegistration() }
                }
            }
        }
    }

    private var header: some View {
        HStack(alignment: .center, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text("Pelota Invernal")
                    .font(.system(size: 22, weight: .bold))
                    .foregroundStyle(LidomTheme.text)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                Text(L10n.scoresSubtitle)
                    .font(.subheadline)
                    .foregroundStyle(LidomTheme.muted)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
            Spacer(minLength: 10)
            Button {
                showTeamSwitcher = true
            } label: {
                HStack(spacing: 6) {
                    if let team = preferences.favoriteTeam {
                        TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 22)
                        Text(team.shortName)
                            .font(.subheadline.weight(.bold))
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                    } else {
                        Image(systemName: "star")
                        Text(L10n.teamFallback)
                            .font(.subheadline.weight(.bold))
                            .lineLimit(1)
                    }
                    Image(systemName: "chevron.down")
                        .font(.caption2.weight(.bold))
                }
                .foregroundStyle(LidomTheme.text)
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(LidomTheme.card, in: Capsule())
                .overlay(Capsule().stroke(LidomTheme.hairline, lineWidth: 1))
                .fixedSize(horizontal: true, vertical: false)
            }
            .buttonStyle(.plain)
            .layoutPriority(1)
            .fixedSize(horizontal: true, vertical: false)
            Button {
                preferences.openSettingsRequest += 1
            } label: {
                Image(systemName: "gearshape.fill")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(LidomTheme.muted)
                    .frame(width: 34, height: 34)
                    .background(LidomTheme.card, in: Circle())
                    .overlay(Circle().stroke(LidomTheme.hairline, lineWidth: 1))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(L10n.tabSettings)
        }
        .padding(.top, 8)
    }

    private var favoriteGlow: Color {
        if let team = preferences.favoriteTeam {
            return TeamPalette.color(id: team.id, fallbackHex: team.primaryColor)
        }
        return LidomTheme.accent
    }
    private func refreshLiveScores() async {
        guard scenePhase == .active, model.hasGamesToWatch else { return }
        await model.refreshScores(preferences: preferences)
        for game in model.games where liveActivities.isPinned(gamePk: game.gamePk) {
            await liveActivities.updateLocally(game: game)
        }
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
                Text(L10n.yourTeam)
                    .font(.caption.weight(.heavy))
                    .tracking(0.8)
                    .foregroundStyle(.white.opacity(0.78))
                Spacer()
                if game.isLive {
                    LiveStatusPill()
                } else if game.isFinal {
                    Text(L10n.final)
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
                        Text(isPinned ? L10n.liveActivityActive : L10n.pinLiveActivity)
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
                Text(DominicanPlayCopy.inningPill(inning: linescore.currentInning ?? 0, isTop: linescore.isTopInning ?? true, language: L10n.language.rawValue))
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
                Text(L10n.final)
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
                .lineLimit(1)
                .minimumScaleFactor(0.8)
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
    var selectedTeamId: Int? = nil
    var onPick: (Team) -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack(alignment: .center, spacing: 12) {
                Text(L10n.favoriteTeam)
                    .font(.title3.weight(.bold))
                    .foregroundStyle(LidomTheme.text)
                Spacer()
                Button {
                    dismiss()
                } label: {
                    Image(systemName: "xmark")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundStyle(LidomTheme.muted)
                        .frame(width: 32, height: 32)
                        .background(LidomTheme.cardAlt, in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(L10n.close)
            }
            .padding(.horizontal, 20)
            .padding(.top, 18)

            ScrollView {
                VStack(spacing: 10) {
                    ForEach(MockData.teams) { team in
                        teamRow(team)
                    }
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 28)
            }
            .safeAreaPadding(.bottom, 12)
        }
        .lidomScreenBackground()
        .presentationDetents([.medium, .large])
        .presentationCornerRadius(28)
        .presentationDragIndicator(.visible)
    }

    private func teamRow(_ team: Team) -> some View {
        let selected = selectedTeamId == team.id
        let color = TeamPalette.color(id: team.id, fallbackHex: team.primaryColor)
        return Button {
            onPick(team)
        } label: {
            HStack(spacing: 14) {
                TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 42)
                VStack(alignment: .leading, spacing: 3) {
                    Text(team.name)
                        .font(.headline)
                        .foregroundStyle(LidomTheme.text)
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                    Text(team.locationName ?? "")
                        .font(.subheadline)
                        .foregroundStyle(LidomTheme.muted)
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                }
                .layoutPriority(1)
                Spacer(minLength: 8)
                if selected {
                    Image(systemName: "checkmark.circle.fill")
                        .font(.title3)
                        .foregroundStyle(color)
                        .fixedSize()
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 16)
            .background(
                selected ? color.opacity(0.16) : LidomTheme.card,
                in: RoundedRectangle(cornerRadius: 18, style: .continuous)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .stroke(selected ? color.opacity(0.85) : LidomTheme.hairline, lineWidth: selected ? 1.5 : 1)
            )
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : AccessibilityTraits())
    }
}
