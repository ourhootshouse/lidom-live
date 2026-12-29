import SwiftUI

struct GameDetailView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var liveActivities: LiveActivityManager
    @EnvironmentObject private var auth: AuthStore
    @EnvironmentObject private var narration: NarrationManager
    @StateObject private var model: GameDetailViewModel
    @Environment(\.scenePhase) private var scenePhase
    @State private var commentDraft = ""
    @State private var showCommunityTermsAlert = false
    @State private var moderationNotice: String? = nil
    @State private var needsNickname = false
    let previewGame: ScoreGame?

    init(gamePk: Int, api: APIClient, previewGame: ScoreGame? = nil) {
        _model = StateObject(wrappedValue: GameDetailViewModel(gamePk: gamePk, api: api))
        self.previewGame = previewGame
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if let detail = model.detail {
                    hero(detail)
                    GameAudioBarView(detail: detail)
                    pinButton(detail)
                    PillSegmentedControl(
                        options: GameDetailViewModel.Tab.allCases,
                        selection: $model.tab,
                        title: { $0.title }
                    )

                    switch model.tab {
                    case .boxScore:
                        boxScore(detail)
                    case .plays:
                        plays(detail)
                    case .comments:
                        commentsSection(detail)
                    case .matchup:
                        matchup(detail)
                    }
                } else if model.isLoading {
                    VStack(spacing: 12) {
                        SkeletonBlock(height: 180, radius: 24)
                        ScoreCardSkeleton()
                    }
                }
                if let errorMessage = model.errorMessage {
                    Text(errorMessage).font(.footnote).foregroundStyle(LidomTheme.warning)
                }
            }
            .padding(16)
        }
        .lidomScreenBackground()
        .navigationTitle(model.detail.map { "\($0.away.abbreviation) @ \($0.home.abbreviation)" } ?? L10n.game)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.visible, for: .navigationBar)
        .toolbar(.hidden, for: .tabBar)
        .safeAreaInset(edge: .bottom, spacing: 0) {
            VStack(spacing: 0) {
                if narration.isRunning && narration.activeGamePk != model.detail?.gamePk {
                    NarrationMiniPlayerView()
                }
                AdBannerDock()
            }
        }
        .onAppear {
            AdManager.shared.suppressRootBanner = true
        }
        .task {
            AdManager.shared.maybePresentInterstitial(from: "game_detail")
            await model.load(preferences: preferences)
            if let detail = model.detail, liveActivities.isPinned(gamePk: detail.gamePk) {
                await liveActivities.updateLocally(detail: detail)
            }
        }
        .onChange(of: auth.currentUser?.id) { _, _ in
            Task { await model.loadComments(preferences: preferences) }
        }
        .onDisappear {
            AdManager.shared.suppressRootBanner = false
        }
        .task {
            // Auto-refresh live games every 15 seconds while this page is visible.
            // The task is cancelled automatically when the view disappears.
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: 15_000_000_000)
                guard !Task.isCancelled else { break }
                await refreshIfLive()
            }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active {
                Task { await refreshIfLive(force: true) }
            }
        }
        .refreshable {
            await model.load(preferences: preferences)
            if let detail = model.detail, liveActivities.isPinned(gamePk: detail.gamePk) {
                await liveActivities.updateLocally(detail: detail)
            }
        }
    }

    private var isLiveGame: Bool {
        if let detail = model.detail { return detail.abstractState == "Live" }
        return previewGame?.isLive ?? false
    }

    /// Refreshes the game while it is live. On returning to the foreground,
    /// also refresh once if the game has not finished, so a game that started while
    /// the app was in the background shows current data.
    private func refreshIfLive(force: Bool = false) async {
        guard scenePhase == .active else { return }
        let shouldRefresh: Bool
        if let detail = model.detail {
            shouldRefresh = detail.abstractState == "Live" || (force && detail.abstractState != "Final")
        } else {
            shouldRefresh = isLiveGame
        }
        guard shouldRefresh else { return }
        await model.refreshLive(preferences: preferences)
        if let detail = model.detail, liveActivities.isPinned(gamePk: detail.gamePk) {
            await liveActivities.updateLocally(detail: detail)
        }
    }

    private func hero(_ detail: GameDetail) -> some View {
        let awayColor = TeamPalette.color(id: detail.away.id, fallbackHex: detail.away.primaryColor)
        let homeColor = TeamPalette.color(id: detail.home.id, fallbackHex: detail.home.primaryColor)
        return VStack(spacing: 16) {
            HStack {
                GameTypeBadge(label: detail.gameTypeLabel)
                Spacer()
                if detail.abstractState == "Live" {
                    LiveStatusPill()
                } else if detail.abstractState == "Final" {
                    FinalStatusPill()
                } else if let start = detail.startTime {
                    TimeStatusPill(text: DateFormatting.localTime(start))
                }
            }

            HStack(alignment: .center) {
                teamHero(detail.away, score: detail.away.score)
                VStack(spacing: 8) {
                    if let linescore = detail.linescore, detail.abstractState == "Live" {
                        Text(DominicanPlayCopy.inningPill(inning: linescore.currentInning ?? 0, isTop: linescore.isTopInning ?? true, language: preferences.language.rawValue))
                            .font(.caption.weight(.heavy).monospacedDigit())
                            .foregroundStyle(.white)
                        BaseDiamondView(
                            onFirst: linescore.onFirst,
                            onSecond: linescore.onSecond,
                            onThird: linescore.onThird,
                            outs: linescore.outs ?? 0,
                            size: 16,
                            filled: Color(hex: "#F5B700"),
                            empty: Color.white.opacity(0.28)
                        )
                        HStack(spacing: 10) {
                            CountDots(label: "B", filled: linescore.balls ?? 0, total: 4, color: .white, labelColor: .white.opacity(0.75), emptyColor: .white.opacity(0.28))
                            CountDots(label: "S", filled: linescore.strikes ?? 0, total: 3, color: .white, labelColor: .white.opacity(0.75), emptyColor: .white.opacity(0.28))
                            CountDots(label: "O", filled: linescore.outs ?? 0, total: 3, color: Color(hex: "#F5B700"), labelColor: .white.opacity(0.75), emptyColor: .white.opacity(0.28))
                        }
                    } else {
                        Text(L10n.detailedState(detail.detailedState).uppercased())
                            .font(.caption.weight(.heavy))
                            .foregroundStyle(.white.opacity(0.8))
                    }
                }
                .frame(maxWidth: .infinity)
                teamHero(detail.home, score: detail.home.score)
            }

            HStack(spacing: 8) {
                if let date = detail.officialDate {
                    Label(DateFormatting.mediumDate(date), systemImage: "calendar")
                }
                if let venue = detail.venue {
                    Label(venue, systemImage: "mappin.and.ellipse")
                        .lineLimit(1)
                }
            }
            .font(.caption.weight(.semibold))
            .foregroundStyle(.white.opacity(0.78))
        }
        .padding(18)
        .background(
            LinearGradient(
                colors: [awayColor, Color(hex: "#0B0F17").opacity(0.35), homeColor],
                startPoint: .leading,
                endPoint: .trailing
            ),
            in: RoundedRectangle(cornerRadius: 24, style: .continuous)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .stroke(Color.white.opacity(0.12), lineWidth: 1)
        )
    }

    private func teamHero(_ team: DetailSide, score: Int?) -> some View {
        VStack(spacing: 8) {
            TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 52)
            Text(team.shortName)
                .font(.subheadline.weight(.bold))
                .foregroundStyle(.white)
            Text(score.map(String.init) ?? "–")
                .font(.system(size: 42, weight: .heavy, design: .rounded).monospacedDigit())
                .foregroundStyle(.white)
        }
        .frame(maxWidth: .infinity)
    }

    private func pinButton(_ detail: GameDetail) -> some View {
        let pinned = liveActivities.isPinned(gamePk: detail.gamePk)
        let latestPlay = detail.plays.first
        return Button {
            Task {
                await liveActivities.toggle(
                    game: scoreGame(from: detail),
                    lastPlay: detail.lastPlay ?? latestPlay?.description,
                    batterName: latestPlay?.batter,
                    pitcherName: latestPlay?.pitcher
                )
            }
        } label: {
            HStack(spacing: 8) {
                Image(systemName: pinned ? "checkmark.circle.fill" : "lock.iphone")
                Text(pinned ? L10n.onLockScreen : L10n.followLive)
                    .font(.subheadline.weight(.heavy))
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 13)
            .foregroundStyle(pinned ? Color(hex: "#0B101D") : Color.white)
            .background(
                pinned ? Color(hex: "#F5B700") : LidomTheme.live,
                in: Capsule()
            )
        }
        .buttonStyle(.plain)
    }

    @ViewBuilder
    private func boxScore(_ detail: GameDetail) -> some View {
        if let linescore = detail.linescore {
            linescoreCard(detail, linescore: linescore)
        } else {
            EmptyStateCard(
                icon: "tablecells",
                title: L10n.linescorePending,
                message: L10n.linescorePendingMessage
            )
        }

        if let boxscore = detail.boxscore {
            PillSegmentedControl(
                options: [false, true],
                selection: $model.boxTeamIsHome,
                title: { $0 ? detail.home.abbreviation : detail.away.abbreviation }
            )
            battingTable(model.boxTeamIsHome ? boxscore.home : boxscore.away)
            pitchingTable(model.boxTeamIsHome ? boxscore.home : boxscore.away)
        } else if detail.linescore != nil {
            EmptyStateCard(
                icon: "person.3",
                title: L10n.playerStatsPending,
                message: L10n.playerStatsPendingMessage
            )
        }
    }

    private func linescoreCard(_ detail: GameDetail, linescore: LinescoreState) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L10n.linescore)
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            ScrollView(.horizontal, showsIndicators: false) {
                Grid(alignment: .center, horizontalSpacing: 12, verticalSpacing: 8) {
                    GridRow {
                        Text("").frame(width: 40, alignment: .leading)
                        ForEach(linescore.innings, id: \.num) { inning in
                            Text("\(inning.num)")
                                .font(.caption.weight(.bold).monospacedDigit())
                                .foregroundStyle(LidomTheme.muted)
                                .frame(minWidth: 16)
                        }
                        Text(L10n.runsAbbr).font(.caption.weight(.heavy)).foregroundStyle(LidomTheme.text)
                        Text("H").font(.caption.weight(.heavy)).foregroundStyle(LidomTheme.text)
                        Text("E").font(.caption.weight(.heavy)).foregroundStyle(LidomTheme.text)
                    }
                    linescoreRow(detail.away.abbreviation, innings: linescore.innings.map(\.away), totals: linescore.away)
                    linescoreRow(detail.home.abbreviation, innings: linescore.innings.map(\.home), totals: linescore.home)
                }
            }
            if let lastPlay = detail.lastPlay {
                Text(DominicanPlayCopy.localizePlay(lastPlay, language: preferences.language.rawValue) ?? lastPlay)
                    .font(.subheadline)
                    .foregroundStyle(LidomTheme.muted)
            }
        }
        .padding(16)
        .lidomCard()
    }

    private func linescoreRow(_ abbr: String, innings: [Int?], totals: SideTotals) -> some View {
        GridRow {
            Text(abbr)
                .font(.caption.weight(.heavy))
                .foregroundStyle(LidomTheme.text)
                .frame(width: 40, alignment: .leading)
            ForEach(Array(innings.enumerated()), id: \.offset) { _, runs in
                Text(runs.map(String.init) ?? "–")
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(LidomTheme.text)
                    .frame(minWidth: 16)
            }
            Text("\(totals.runs)").font(.caption.weight(.heavy).monospacedDigit()).foregroundStyle(LidomTheme.text)
            Text("\(totals.hits)").font(.caption.weight(.bold).monospacedDigit()).foregroundStyle(LidomTheme.muted)
            Text("\(totals.errors)").font(.caption.weight(.bold).monospacedDigit()).foregroundStyle(LidomTheme.muted)
        }
    }

    private func battingTable(_ team: BoxscoreTeam) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L10n.batting)
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            statHeader([L10n.pick("VB", "AB"), L10n.runsAbbr, "H", L10n.pick("CI", "RBI"), "BB", "SO", L10n.pick("AVE", "AVG")])
            ForEach(team.batting) { batter in
                HStack(spacing: 8) {
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: 5) {
                            Text(batter.name)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(LidomTheme.text)
                                .lineLimit(1)
                            if batter.hasMlbExperience == true {
                                MlbBadgeView(debutYear: batter.mlbDebutYear, compact: true)
                            }
                        }
                        Text([batter.jerseyNumber.map { "#\($0)" }, batter.position].compactMap { $0 }.joined(separator: " · "))
                            .font(.caption2)
                            .foregroundStyle(LidomTheme.muted)
                    }
                    Spacer(minLength: 8)
                    statCells([
                        "\(batter.atBats)", "\(batter.runs)", "\(batter.hits)", "\(batter.rbi)",
                        "\(batter.walks)", "\(batter.strikeouts)", batter.avg ?? "—"
                    ])
                }
            }
            Divider().overlay(LidomTheme.hairline)
            HStack {
                Text(L10n.totals).font(.caption.weight(.heavy)).foregroundStyle(LidomTheme.muted)
                Spacer()
                statCells([
                    "", "\(team.battingTotals.runs)", "\(team.battingTotals.hits)", "\(team.battingTotals.rbi)",
                    "\(team.battingTotals.walks)", "\(team.battingTotals.strikeouts)", team.battingTotals.avg ?? "—"
                ])
            }
        }
        .padding(16)
        .lidomCard()
    }

    private func pitchingTable(_ team: BoxscoreTeam) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L10n.pitching)
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            statHeader([L10n.pick("EL", "IP"), "H", L10n.runsAbbr, L10n.pick("CL", "ER"), "BB", "SO", L10n.pick("PCL", "ERA")])
            ForEach(team.pitching) { pitcher in
                HStack(spacing: 8) {
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: 5) {
                            Text(pitcher.name)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(LidomTheme.text)
                                .lineLimit(1)
                            if pitcher.hasMlbExperience == true {
                                MlbBadgeView(debutYear: pitcher.mlbDebutYear, compact: true)
                            }
                        }
                        if let summary = pitcher.summary {
                            Text(L10n.pitchingSummary(summary))
                                .font(.caption2)
                                .foregroundStyle(LidomTheme.muted)
                                .lineLimit(1)
                        }
                    }
                    Spacer(minLength: 8)
                    statCells([
                        pitcher.inningsPitched, "\(pitcher.hits)", "\(pitcher.runs)", "\(pitcher.earnedRuns)",
                        "\(pitcher.walks)", "\(pitcher.strikeouts)", pitcher.era ?? "—"
                    ])
                }
            }
            Divider().overlay(LidomTheme.hairline)
            HStack {
                Text(L10n.totals).font(.caption.weight(.heavy)).foregroundStyle(LidomTheme.muted)
                Spacer()
                statCells([
                    team.pitchingTotals.inningsPitched, "\(team.pitchingTotals.hits)", "\(team.pitchingTotals.runs)",
                    "\(team.pitchingTotals.earnedRuns)", "\(team.pitchingTotals.walks)", "\(team.pitchingTotals.strikeouts)",
                    team.pitchingTotals.era ?? "—"
                ])
            }
        }
        .padding(16)
        .lidomCard()
    }

    private func statHeader(_ labels: [String]) -> some View {
        HStack {
            Spacer()
            ForEach(labels, id: \.self) { label in
                Text(label)
                    .font(.caption2.weight(.heavy))
                    .foregroundStyle(LidomTheme.faint)
                    .frame(width: 32, alignment: .trailing)
            }
        }
    }

    private func statCells(_ values: [String]) -> some View {
        HStack(spacing: 0) {
            ForEach(Array(values.enumerated()), id: \.offset) { _, value in
                Text(value)
                    .font(.caption.monospacedDigit().weight(.semibold))
                    .foregroundStyle(LidomTheme.text)
                    .frame(width: 32, alignment: .trailing)
            }
        }
    }

    private func plays(_ detail: GameDetail) -> some View {
        let grouped = Dictionary(grouping: detail.plays) { play in
            "\(play.inning)-\(play.isTopInning ? "T" : "B")"
        }
        let keys = grouped.keys.sorted { lhs, rhs in
            inningSortKey(lhs) > inningSortKey(rhs)
        }

        return VStack(alignment: .leading, spacing: 12) {
            if detail.plays.isEmpty {
                EmptyStateCard(
                    icon: "text.alignleft",
                    title: L10n.noPlaysYet,
                    message: L10n.noPlaysYetMessage
                )
            } else {
                ForEach(keys, id: \.self) { key in
                    let items = (grouped[key] ?? []).sorted { $0.atBatIndex > $1.atBatIndex }
                    VStack(alignment: .leading, spacing: 10) {
                        Text(inningTitle(items.first))
                            .font(.caption.weight(.heavy))
                            .tracking(0.6)
                            .foregroundStyle(LidomTheme.muted)
                        ForEach(items) { play in
                            playCard(play)
                        }
                    }
                }
            }
        }
    }

    private func playCard(_ play: PlayByPlayItem) -> some View {
        HStack(alignment: .top, spacing: 12) {
            RoundedRectangle(cornerRadius: 2)
                .fill(play.isScoringPlay ? LidomTheme.live : LidomTheme.hairline)
                .frame(width: 4)
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    if play.isScoringPlay {
                        Text(L10n.scorePlay)
                            .font(.caption2.weight(.heavy))
                            .foregroundStyle(LidomTheme.live)
                    } else if let event = play.event {
                        Text(PlayTranslation.event(event, language: preferences.language.rawValue).uppercased())
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(LidomTheme.muted)
                    }
                    Spacer()
                    Text("\(play.awayScore)-\(play.homeScore)")
                        .font(.caption.monospacedDigit().weight(.bold))
                        .foregroundStyle(LidomTheme.text)
                }
                Text(DominicanPlayCopy.localizePlay(play.description, language: preferences.language.rawValue) ?? play.description)
                    .font(.subheadline)
                    .foregroundStyle(LidomTheme.text)
                if let batter = play.batter {
                    Text([batter, play.pitcher.map { L10n.vsPitcher($0) }].compactMap { $0 }.joined(separator: " "))
                        .font(.caption)
                        .foregroundStyle(LidomTheme.muted)
                }
            }
        }
        .padding(14)
        .lidomCard(radius: 16)
    }

    private func commentsSection(_ detail: GameDetail) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text(L10n.commentsTab)
                        .font(.headline)
                        .foregroundStyle(LidomTheme.text)
                    Spacer()
                    Button {
                        Task { await model.loadComments(preferences: preferences) }
                    } label: {
                        Image(systemName: "arrow.clockwise")
                            .font(.subheadline.weight(.bold))
                            .foregroundStyle(LidomTheme.muted)
                    }
                    .buttonStyle(.plain)
                }

                if let user = auth.currentUser {
                    Button {
                        preferences.requestNicknameSettings()
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: "person.crop.circle.fill")
                                .font(.caption)
                                .foregroundStyle(Color(hex: "#34D399"))
                            Text(L10n.commentingAs(user.username))
                                .font(.caption.weight(.bold))
                                .foregroundStyle(LidomTheme.muted)
                            Spacer()
                            Text(L10n.editNickname)
                                .font(.caption.weight(.bold))
                                .foregroundStyle(LidomTheme.accent)
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 8)
                        .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }
                    .buttonStyle(.plain)

                    HStack(spacing: 8) {
                        TextField(L10n.commentBodyPlaceholder, text: $commentDraft, axis: .vertical)
                            .lineLimit(1...3)
                            .padding(10)
                            .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                            .foregroundStyle(LidomTheme.text)

                        Button {
                            let text = commentDraft
                            Task {
                                let ok = await model.postComment(body: text, preferences: preferences)
                                if ok { commentDraft = "" }
                            }
                        } label: {
                            Text(L10n.sendComment)
                                .font(.subheadline.weight(.heavy))
                                .foregroundStyle(.white)
                                .padding(.horizontal, 14)
                                .padding(.vertical, 10)
                                .background(LidomTheme.accent, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }
                        .buttonStyle(.plain)
                        .disabled(model.isPostingComment || commentDraft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                        .opacity(model.isPostingComment || commentDraft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? 0.5 : 1)
                    }
                } else {
                    Button {
                        auth.showAuthSheet = true
                    } label: {
                        HStack(spacing: 8) {
                            Image(systemName: "person.badge.plus")
                            Text(L10n.signInToComment)
                                .font(.subheadline.weight(.heavy))
                        }
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .background(LidomTheme.accent, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }

                if let moderationNotice {
                Text(moderationNotice)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Color(hex: "#F5B700"))
                    .padding(.horizontal, 4)
            }

            if let commentError = model.commentError {
                    Text(commentError)
                        .font(.footnote)
                        .foregroundStyle(LidomTheme.warning)
                }
            }
            .padding(14)
            .lidomCard()

            let visibleComments = model.comments.filter { !preferences.isUserBlocked($0.nickname) }
            if visibleComments.isEmpty && !model.isLoadingComments {
                EmptyStateCard(
                    icon: "bubble.left.and.bubble.right",
                    title: L10n.commentsTab,
                    message: L10n.noCommentsYet
                )
            } else {
                ForEach(visibleComments) { comment in
                    commentRow(comment)
                }
            }
        }
        .alert(L10n.communityTermsTitle, isPresented: $showCommunityTermsAlert) {
            Button(L10n.cancel, role: .cancel) {}
            Button(L10n.acceptAndPost) {
                preferences.acceptedCommunityTerms = true
                let text = commentDraft
                Task {
                    let ok = await model.postComment(body: text, preferences: preferences)
                    if ok { commentDraft = "" }
                }
            }
        } message: {
            Text(L10n.communityTermsMessage)
        }
    }

    private func commentRow(_ comment: GameComment) -> some View {
        let flair = comment.teamId.flatMap { TeamPalette.identity(id: $0) }
        return HStack(alignment: .top, spacing: 10) {
            if let flair {
                TeamCrest(abbreviation: flair.abbreviation, teamId: flair.id, colorHex: flair.primaryHex, size: 30)
            } else {
                Circle()
                    .fill(LidomTheme.cardAlt)
                    .frame(width: 30, height: 30)
                    .overlay(
                        Text(String(comment.nickname.prefix(2)).uppercased())
                            .font(.caption2.weight(.black))
                            .foregroundStyle(LidomTheme.muted)
                    )
            }
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 6) {
                    Text(comment.nickname)
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(LidomTheme.text)
                    if let flair {
                        Text(flair.abbreviation)
                            .font(.system(size: 9, weight: .black))
                            .foregroundStyle(.white)
                            .padding(.horizontal, 5)
                            .padding(.vertical, 1.5)
                            .background(Color(hex: flair.primaryHex), in: Capsule())
                    }
                    Spacer()
                    Text(relativeCommentTime(comment.createdAt))
                        .font(.caption2)
                        .foregroundStyle(LidomTheme.faint)
                    Menu {
                        Button(role: .destructive) {
                            Task {
                                let ok = await model.reportComment(commentId: comment.id, preferences: preferences)
                                if ok {
                                    moderationNotice = L10n.commentReportedNotice
                                }
                            }
                        } label: {
                            Label(L10n.reportComment, systemImage: "flag")
                        }
                        Button(role: .destructive) {
                            preferences.blockCommentUser(comment.nickname)
                            moderationNotice = L10n.userBlockedNotice(comment.nickname)
                        } label: {
                            Label(L10n.blockUser(comment.nickname), systemImage: "hand.raised")
                        }
                    } label: {
                        Image(systemName: "ellipsis")
                            .font(.caption)
                            .foregroundStyle(LidomTheme.faint)
                            .padding(.horizontal, 6)
                            .padding(.vertical, 4)
                    }
                    .buttonStyle(.plain)
                }
                Text(comment.body)
                    .font(.subheadline)
                    .foregroundStyle(LidomTheme.text.opacity(0.92))
                reactionBar(for: comment)
            }
        }
        .padding(12)
        .lidomCard(radius: 16)
    }

    private static let reactionEmojis = ["🔥", "⚾", "👏", "😂"]

    private func reactionBar(for comment: GameComment) -> some View {
        HStack(spacing: 6) {
            ForEach(Self.reactionEmojis, id: \.self) { emoji in
                let count = comment.reactions[emoji] ?? 0
                let active = comment.viewerReactions.contains(emoji)
                Button {
                    if auth.isSignedIn {
                        Task {
                            await model.toggleReaction(commentId: comment.id, emoji: emoji, preferences: preferences)
                        }
                    } else {
                        auth.showAuthSheet = true
                    }
                } label: {
                    HStack(spacing: 4) {
                        Text(emoji)
                            .font(.caption)
                        if count > 0 {
                            Text("\(count)")
                                .font(.caption2.weight(.bold).monospacedDigit())
                        }
                    }
                    .foregroundStyle(active ? Color(hex: "#F5B700") : LidomTheme.muted)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(
                        active ? Color(hex: "#F5B700").opacity(0.16) : LidomTheme.cardAlt,
                        in: Capsule()
                    )
                    .overlay(
                        Capsule()
                            .stroke(active ? Color(hex: "#F5B700") : LidomTheme.hairline, lineWidth: 1)
                    )
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.top, 4)
    }

    private func relativeCommentTime(_ iso: String) -> String {
        guard let date = DateFormatting.parseISO(iso) else { return "" }
        let formatter = RelativeDateTimeFormatter()
        formatter.locale = L10n.language.locale
        formatter.unitsStyle = .abbreviated
        return formatter.localizedString(for: date, relativeTo: Date())
    }

    private func matchup(_ detail: GameDetail) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            infoCard(title: L10n.game, rows: [
                (L10n.status, L10n.detailedState(detail.detailedState)),
                (L10n.type, L10n.gameTypeLabel(detail.gameTypeLabel)),
                (L10n.date, detail.officialDate.map(DateFormatting.mediumDate) ?? "—"),
                (L10n.firstPitch, detail.startTime.map(DateFormatting.localTime) ?? "—"),
                (L10n.venue, detail.venue ?? "—")
            ])

            if let previewGame {
                infoCard(title: L10n.probablePitchers, rows: [
                    (detail.away.shortName, L10n.pitcherName(previewGame.away.probablePitcher?.fullName)),
                    (detail.home.shortName, L10n.pitcherName(previewGame.home.probablePitcher?.fullName))
                ])
            }

            if let lastPlay = detail.lastPlay {
                VStack(alignment: .leading, spacing: 8) {
                    Text(L10n.lastPlay)
                        .font(.headline)
                        .foregroundStyle(LidomTheme.text)
                    Text(DominicanPlayCopy.localizePlay(lastPlay, language: preferences.language.rawValue) ?? lastPlay)
                        .font(.subheadline)
                        .foregroundStyle(LidomTheme.muted)
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .lidomCard()
            }
        }
    }

    private func infoCard(title: String, rows: [(String, String)]) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                HStack {
                    Text(row.0).foregroundStyle(LidomTheme.muted)
                    Spacer()
                    Text(row.1)
                        .fontWeight(.semibold)
                        .foregroundStyle(LidomTheme.text)
                        .multilineTextAlignment(.trailing)
                }
                .font(.subheadline)
            }
        }
        .padding(16)
        .lidomCard()
    }

    private func inningTitle(_ play: PlayByPlayItem?) -> String {
        guard let play else { return L10n.inning }
        return L10n.inningHalf(isTop: play.isTopInning, inning: play.inning)
    }

    private func inningSortKey(_ key: String) -> Int {
        let parts = key.split(separator: "-")
        let inning = Int(parts.first ?? "0") ?? 0
        let half = (parts.last == "B") ? 1 : 0
        return inning * 2 + half
    }

    private func scoreGame(from detail: GameDetail) -> ScoreGame {
        previewGame ?? ScoreGame(
            gamePk: detail.gamePk,
            gameType: detail.gameType,
            gameTypeLabel: detail.gameTypeLabel,
            status: detail.status,
            abstractState: detail.abstractState,
            detailedState: detail.detailedState,
            startTime: detail.startTime ?? "",
            officialDate: detail.officialDate ?? "",
            venue: detail.venue,
            seriesDescription: nil,
            away: ScoreTeam(
                id: detail.away.id,
                name: detail.away.name,
                shortName: detail.away.shortName,
                abbreviation: detail.away.abbreviation,
                primaryColor: detail.away.primaryColor,
                secondaryColor: detail.away.secondaryColor,
                score: detail.away.score,
                probablePitcher: nil
            ),
            home: ScoreTeam(
                id: detail.home.id,
                name: detail.home.name,
                shortName: detail.home.shortName,
                abbreviation: detail.home.abbreviation,
                primaryColor: detail.home.primaryColor,
                secondaryColor: detail.home.secondaryColor,
                score: detail.home.score,
                probablePitcher: nil
            ),
            linescore: detail.linescore
        )
    }
}
