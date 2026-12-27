import SwiftUI

struct GameDetailView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var liveActivities: LiveActivityManager
    @StateObject private var model: GameDetailViewModel
    let previewGame: ScoreGame?

    init(gamePk: Int, api: APIClient, previewGame: ScoreGame? = nil) {
        _model = StateObject(wrappedValue: GameDetailViewModel(gamePk: gamePk, api: api))
        self.previewGame = previewGame
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if let detail = model.detail {
                    header(detail)
                    pinButton(detail)
                    Picker("Tab", selection: $model.tab) {
                        ForEach(GameDetailViewModel.Tab.allCases) { tab in
                            Text(tab.rawValue).tag(tab)
                        }
                    }
                    .pickerStyle(.segmented)

                    switch model.tab {
                    case .summary:
                        summary(detail)
                    case .boxscore:
                        boxscore(detail)
                    case .plays:
                        plays(detail)
                    }
                } else if model.isLoading {
                    ProgressView().tint(.white).frame(maxWidth: .infinity).padding()
                }
                if let errorMessage = model.errorMessage {
                    Text(errorMessage).font(.footnote).foregroundStyle(.orange)
                }
            }
            .padding()
        }
        .background(LidomTheme.background.ignoresSafeArea())
        .navigationTitle(model.detail.map { "\($0.away.abbreviation) @ \($0.home.abbreviation)" } ?? "Game")
        .navigationBarTitleDisplayMode(.inline)
        .task { await model.load(preferences: preferences) }
        .refreshable { await model.load(preferences: preferences) }
    }

    private func header(_ detail: GameDetail) -> some View {
        VStack(spacing: 12) {
            HStack {
                teamHeader(detail.away)
                VStack {
                    Text(detail.detailedState).font(.caption.weight(.bold)).foregroundStyle(LidomTheme.muted)
                    if let linescore = detail.linescore, detail.abstractState == "Live" {
                        Text("\((linescore.isTopInning ?? true) ? "Top" : "Bot") \(linescore.currentInning ?? 0)")
                        Text("\(linescore.outs ?? 0) out · \(linescore.balls ?? 0)-\(linescore.strikes ?? 0)")
                            .font(.caption)
                        BaseDiamond(onFirst: linescore.onFirst, onSecond: linescore.onSecond, onThird: linescore.onThird)
                    }
                }
                .foregroundStyle(.white)
                teamHeader(detail.home)
            }
            if let venue = detail.venue {
                Text(venue).font(.caption).foregroundStyle(LidomTheme.muted)
            }
        }
        .padding()
        .background(LidomTheme.card, in: RoundedRectangle(cornerRadius: 16))
    }

    private func teamHeader(_ team: DetailSide) -> some View {
        VStack {
            TeamBadge(abbreviation: team.abbreviation, colorHex: team.primaryColor, size: 44)
            Text(team.abbreviation).font(.headline).foregroundStyle(.white)
            Text(team.score.map(String.init) ?? "–")
                .font(.largeTitle.bold())
                .foregroundStyle(.white)
        }
        .frame(maxWidth: .infinity)
    }

    private func pinButton(_ detail: GameDetail) -> some View {
        Button {
            Task {
                let game = previewGame ?? ScoreGame(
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
                    away: ScoreTeam(id: detail.away.id, name: detail.away.name, shortName: detail.away.shortName, abbreviation: detail.away.abbreviation, primaryColor: detail.away.primaryColor, secondaryColor: detail.away.secondaryColor, score: detail.away.score, probablePitcher: nil),
                    home: ScoreTeam(id: detail.home.id, name: detail.home.name, shortName: detail.home.shortName, abbreviation: detail.home.abbreviation, primaryColor: detail.home.primaryColor, secondaryColor: detail.home.secondaryColor, score: detail.home.score, probablePitcher: nil),
                    linescore: detail.linescore
                )
                await liveActivities.toggle(game: game)
            }
        } label: {
            Label(
                liveActivities.isPinned(gamePk: detail.gamePk) ? "Unpin Live Activity" : "Pin Live Activity",
                systemImage: liveActivities.isPinned(gamePk: detail.gamePk) ? "pin.slash" : "pin.fill"
            )
            .frame(maxWidth: .infinity)
            .padding()
            .background(LidomTheme.accent, in: RoundedRectangle(cornerRadius: 12))
            .foregroundStyle(.white)
        }
    }

    @ViewBuilder
    private func summary(_ detail: GameDetail) -> some View {
        if let linescore = detail.linescore {
            VStack(alignment: .leading, spacing: 8) {
                Text("Linescore").font(.headline).foregroundStyle(.white)
                ScrollView(.horizontal, showsIndicators: false) {
                    Grid(alignment: .center, horizontalSpacing: 10, verticalSpacing: 8) {
                        GridRow {
                            Text("").frame(width: 36, alignment: .leading)
                            ForEach(linescore.innings, id: \.num) { inning in
                                Text("\(inning.num)").font(.caption.weight(.bold)).foregroundStyle(LidomTheme.muted)
                            }
                            Text("R").font(.caption.weight(.bold))
                            Text("H").font(.caption.weight(.bold))
                            Text("E").font(.caption.weight(.bold))
                        }
                        .foregroundStyle(.white)
                        linescoreRow(detail.away.abbreviation, innings: linescore.innings.map(\.away), totals: linescore.away)
                        linescoreRow(detail.home.abbreviation, innings: linescore.innings.map(\.home), totals: linescore.home)
                    }
                }
                if let lastPlay = detail.lastPlay {
                    Text(lastPlay).font(.subheadline).foregroundStyle(LidomTheme.muted)
                }
            }
            .padding()
            .background(LidomTheme.card, in: RoundedRectangle(cornerRadius: 16))
        } else {
            Text("Linescore will appear once the game starts.")
                .foregroundStyle(LidomTheme.muted)
        }
    }

    private func linescoreRow(_ abbr: String, innings: [Int?], totals: SideTotals) -> some View {
        GridRow {
            Text(abbr).font(.caption.weight(.bold)).frame(width: 36, alignment: .leading)
            ForEach(Array(innings.enumerated()), id: \.offset) { _, runs in
                Text(runs.map(String.init) ?? "–").font(.caption.monospacedDigit())
            }
            Text("\(totals.runs)").font(.caption.weight(.bold))
            Text("\(totals.hits)").font(.caption.weight(.bold))
            Text("\(totals.errors)").font(.caption.weight(.bold))
        }
        .foregroundStyle(.white)
    }

    @ViewBuilder
    private func boxscore(_ detail: GameDetail) -> some View {
        if let boxscore = detail.boxscore {
            boxTeam(boxscore.away)
            boxTeam(boxscore.home)
        } else {
            Text("Boxscore is not available yet.").foregroundStyle(LidomTheme.muted)
        }
    }

    private func boxTeam(_ team: BoxscoreTeam) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(team.team.name).font(.headline).foregroundStyle(.white)
            Text("Batting").font(.subheadline.weight(.bold)).foregroundStyle(LidomTheme.muted)
            ForEach(team.batting) { batter in
                HStack {
                    Text("\(batter.name) \(batter.position ?? "")")
                    Spacer()
                    Text("\(batter.hits)-\(batter.atBats)  RBI \(batter.rbi)")
                        .font(.caption.monospacedDigit())
                }
                .foregroundStyle(.white)
                .font(.subheadline)
            }
            Text("Pitching").font(.subheadline.weight(.bold)).foregroundStyle(LidomTheme.muted)
            ForEach(team.pitching) { pitcher in
                HStack {
                    Text(pitcher.name)
                    Spacer()
                    Text("\(pitcher.inningsPitched) IP  \(pitcher.earnedRuns) ER  \(pitcher.strikeouts) K")
                        .font(.caption.monospacedDigit())
                }
                .foregroundStyle(.white)
                .font(.subheadline)
            }
        }
        .padding()
        .background(LidomTheme.card, in: RoundedRectangle(cornerRadius: 16))
    }

    private func plays(_ detail: GameDetail) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(detail.plays.reversed()) { play in
                VStack(alignment: .leading, spacing: 4) {
                    HStack {
                        Text("\(play.isTopInning ? "Top" : "Bot") \(play.inning)")
                            .font(.caption.weight(.bold))
                        if play.isScoringPlay {
                            Text("SCORE").font(.caption2.weight(.heavy)).foregroundStyle(LidomTheme.live)
                        }
                        Spacer()
                        Text("\(play.awayScore)-\(play.homeScore)")
                            .font(.caption.monospacedDigit())
                    }
                    .foregroundStyle(LidomTheme.muted)
                    Text(play.description).foregroundStyle(.white)
                }
                .padding(.vertical, 6)
            }
            if detail.plays.isEmpty {
                Text("Play-by-play will appear after first pitch.")
                    .foregroundStyle(LidomTheme.muted)
            }
        }
        .padding()
        .background(LidomTheme.card, in: RoundedRectangle(cornerRadius: 16))
    }
}
