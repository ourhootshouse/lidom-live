import SwiftUI

struct ScoresView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var liveActivities: LiveActivityManager
    @StateObject private var model: ScoresViewModel
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
        _model = StateObject(wrappedValue: ScoresViewModel(api: api))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if let hero = model.favoriteGame(teamId: preferences.favoriteTeamId) {
                        NavigationLink(value: hero.gamePk) {
                            FavoriteHeroCard(game: hero, favoriteTeamId: preferences.favoriteTeamId)
                        }
                        .buttonStyle(.plain)
                    }

                    dateSelector

                    if model.isLoading && model.games.isEmpty {
                        ProgressView().tint(.white).frame(maxWidth: .infinity).padding()
                    }

                    if let errorMessage = model.errorMessage {
                        Text(errorMessage).font(.footnote).foregroundStyle(.orange)
                    }

                    ForEach(model.games) { game in
                        NavigationLink(value: game.gamePk) {
                            GameRowView(game: game)
                        }
                        .buttonStyle(.plain)
                    }

                    if model.games.isEmpty && !model.isLoading {
                        Text("No LIDOM games on this date.")
                            .foregroundStyle(LidomTheme.muted)
                            .frame(maxWidth: .infinity)
                            .padding(.top, 24)
                    }
                }
                .padding()
            }
            .background(LidomTheme.background.ignoresSafeArea())
            .navigationTitle("Scores")
            .navigationDestination(for: Int.self) { gamePk in
                GameDetailView(gamePk: gamePk, api: api)
            }
            .refreshable { await model.load(preferences: preferences) }
            .task { await model.load(preferences: preferences) }
            .onChange(of: model.selectedDate) { _, _ in
                Task { await model.load(preferences: preferences) }
            }
        }
    }

    private var dateSelector: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(model.dateStrip, id: \.self) { date in
                    let selected = Calendar.current.isDate(date, inSameDayAs: model.selectedDate)
                    Button {
                        model.selectedDate = date
                    } label: {
                        VStack(spacing: 2) {
                            Text(date.formatted(.dateTime.weekday(.abbreviated)))
                                .font(.caption2)
                            Text(date.formatted(.dateTime.day()))
                                .font(.headline)
                        }
                        .frame(width: 52, height: 56)
                        .background(selected ? LidomTheme.accent : LidomTheme.card, in: RoundedRectangle(cornerRadius: 12))
                        .foregroundStyle(.white)
                    }
                }
            }
        }
    }
}

struct FavoriteHeroCard: View {
    let game: ScoreGame
    let favoriteTeamId: Int?

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("FAVORITE")
                    .font(.caption.weight(.heavy))
                    .foregroundStyle(.white.opacity(0.8))
                Spacer()
                GameTypeBadge(label: game.gameTypeLabel)
            }
            HStack {
                heroTeam(game.away)
                Spacer()
                VStack {
                    if game.isLive, let linescore = game.linescore {
                        Text("\((linescore.isTopInning ?? true) ? "▲" : "▼") \(linescore.currentInningOrdinal ?? "")")
                            .font(.caption.weight(.bold))
                        Text("\(linescore.outs ?? 0) OUT")
                            .font(.caption2)
                        BaseDiamond(onFirst: linescore.onFirst, onSecond: linescore.onSecond, onThird: linescore.onThird)
                    } else if game.isFinal {
                        Text("FINAL").font(.headline)
                    } else {
                        Text(DateFormatting.localTime(game.startTime)).font(.headline)
                    }
                }
                .foregroundStyle(.white)
                Spacer()
                heroTeam(game.home)
            }
        }
        .padding()
        .background(
            LinearGradient(
                colors: [Color(hex: favoriteColor), Color(hex: "#111827")],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: 20)
        )
    }

    private var favoriteColor: String {
        if favoriteTeamId == game.home.id { return game.home.primaryColor }
        return game.away.primaryColor
    }

    private func heroTeam(_ team: ScoreTeam) -> some View {
        VStack(spacing: 8) {
            TeamBadge(abbreviation: team.abbreviation, colorHex: team.primaryColor, size: 52)
            Text(team.abbreviation).font(.headline).foregroundStyle(.white)
            Text(team.score.map(String.init) ?? "–")
                .font(.system(size: 34, weight: .heavy, design: .rounded))
                .foregroundStyle(.white)
        }
        .frame(maxWidth: .infinity)
    }
}
