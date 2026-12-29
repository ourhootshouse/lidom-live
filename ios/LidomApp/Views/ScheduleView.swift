import SwiftUI

struct ScheduleView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @StateObject private var model: ScheduleViewModel
    private let api: APIClient

    init(api: APIClient) {
        self.api = api
        _model = StateObject(wrappedValue: ScheduleViewModel(api: api))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(L10n.tabSchedule)
                        .font(.largeTitle.weight(.heavy))
                        .foregroundStyle(LidomTheme.text)
                        .padding(.top, 8)

                    PillSegmentedControl(
                        options: ScheduleViewModel.Filter.allCases,
                        selection: $model.filter,
                        title: { $0.title }
                    )

                    if model.isLoading && model.games.isEmpty {
                        ScoreCardSkeleton()
                        ScoreCardSkeleton()
                        ScoreCardSkeleton()
                    }

                    if let errorMessage = model.errorMessage {
                        Text(errorMessage).font(.footnote).foregroundStyle(LidomTheme.warning)
                    }

                    ForEach(groupedDates, id: \.self) { date in
                        VStack(alignment: .leading, spacing: 10) {
                            Text(DateFormatting.mediumDate(date).uppercased())
                                .font(.caption.weight(.heavy))
                                .tracking(0.6)
                                .foregroundStyle(LidomTheme.muted)
                            ForEach(games(on: date)) { game in
                                NavigationLink(value: GameRoute(gamePk: game.gamePk)) {
                                    GameRowView(game: game)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }

                    if model.games.isEmpty && !model.isLoading {
                        EmptyStateCard(
                            icon: "calendar",
                            title: L10n.noGamesInWindow,
                            message: model.filter == .myTeam
                                ? L10n.noGamesInWindowTeamMessage
                                : L10n.noGamesInWindowLeagueMessage
                        )
                    }
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 24)
            }
            .lidomRefresh {
                await model.load(preferences: preferences)
            }
            .lidomScreenBackground()
            .navigationBarTitleDisplayMode(.inline)
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: GameRoute.self) { route in
                GameDetailView(gamePk: route.gamePk, api: api, previewGame: model.games.first { $0.gamePk == route.gamePk })
            }
            .onChange(of: model.filter) { _, _ in
                Task { await model.load(preferences: preferences) }
            }
            .onChange(of: preferences.favoriteTeamId) { _, _ in
                Task { await model.load(preferences: preferences) }
            }
        }
    }

    private var groupedDates: [String] {
        var seen: [String] = []
        for game in model.games where !seen.contains(game.officialDate) {
            seen.append(game.officialDate)
        }
        return seen
    }

    private func games(on date: String) -> [ScoreGame] {
        model.games.filter { $0.officialDate == date }
    }
}
