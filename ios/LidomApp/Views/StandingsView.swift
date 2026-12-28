import SwiftUI

struct StandingsView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @StateObject private var model: StandingsViewModel

    init(api: APIClient) {
        _model = StateObject(wrappedValue: StandingsViewModel(api: api))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(L10n.tabStandings)
                        .font(.largeTitle.weight(.heavy))
                        .foregroundStyle(LidomTheme.text)
                        .padding(.top, 8)

                    PillSegmentedControl(
                        options: StandingsViewModel.Segment.allCases,
                        selection: $model.segment,
                        title: { $0.title }
                    )

                    if model.isLoading && model.rows.isEmpty {
                        VStack(spacing: 10) {
                            ForEach(0..<6, id: \.self) { _ in
                                SkeletonBlock(height: 58, radius: 16)
                            }
                        }
                    }

                    if let errorMessage = model.errorMessage {
                        Text(errorMessage).font(.footnote).foregroundStyle(LidomTheme.warning)
                    }

                    if !model.rows.isEmpty {
                        standingsCard
                    }

                    if model.rows.isEmpty && !model.isLoading {
                        EmptyStateCard(
                            icon: "list.number",
                            title: model.segment == .roundRobin ? L10n.roundRobinNotStarted : L10n.noStandingsYet,
                            message: model.segment == .roundRobin
                                ? L10n.roundRobinNotStartedMessage
                                : L10n.noStandingsYetMessage
                        )
                    }
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 24)
            }
            .lidomScreenBackground()
            .navigationBarTitleDisplayMode(.inline)
            .toolbar(.hidden, for: .navigationBar)
            .task { await model.load(preferences: preferences) }
            .refreshable { await model.load(preferences: preferences) }
        }
    }

    private var standingsCard: some View {
        VStack(spacing: 0) {
            header
            ForEach(Array(model.rows.enumerated()), id: \.element.id) { index, row in
                standingRow(row)
                if row.rank == model.playoffCutoff && index < model.rows.count - 1 {
                    playoffDivider
                } else if index < model.rows.count - 1 {
                    Divider().overlay(LidomTheme.hairline).padding(.leading, 52)
                }
            }
        }
        .padding(.vertical, 6)
        .lidomCard()
    }

    private var header: some View {
        HStack(spacing: 6) {
            Text("#").frame(width: 22, alignment: .leading)
            Text(L10n.teamHeader).frame(maxWidth: .infinity, alignment: .leading)
            Text(L10n.winsAbbr).frame(width: 28)
            Text(L10n.lossesAbbr).frame(width: 28)
            Text(L10n.pctAbbr).frame(width: 42)
            Text(L10n.gamesBackAbbr).frame(width: 34)
            Text(L10n.streakAbbr).frame(width: 48)
        }
        .font(.caption2.weight(.heavy))
        .foregroundStyle(LidomTheme.faint)
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
    }

    private func standingRow(_ row: StandingRow) -> some View {
        let favorite = row.teamId == preferences.favoriteTeamId
        let teamColor = TeamPalette.color(id: row.teamId, fallbackHex: "#334155")
        return HStack(spacing: 6) {
            Text("\(row.rank)")
                .font(.subheadline.monospacedDigit().weight(.bold))
                .foregroundStyle(LidomTheme.muted)
                .frame(width: 22, alignment: .leading)
            HStack(spacing: 8) {
                TeamCrest(abbreviation: row.abbreviation, teamId: row.teamId, size: 28)
                VStack(alignment: .leading, spacing: 1) {
                    Text(row.shortName)
                        .font(.subheadline.weight(favorite ? .heavy : .semibold))
                        .foregroundStyle(LidomTheme.text)
                        .lineLimit(1)
                    Text(diffText(row.runDifferential))
                        .font(.caption2.monospacedDigit().weight(.semibold))
                        .foregroundStyle(row.runDifferential >= 0 ? LidomTheme.positive : LidomTheme.live)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Text("\(row.wins)").frame(width: 28)
            Text("\(row.losses)").frame(width: 28)
            Text(row.pct).frame(width: 42)
            Text(row.gamesBack).frame(width: 34)
            Text(L10n.localizedStreak(row.streak))
                .frame(width: 48)
                .foregroundStyle(row.streak.hasPrefix("W") ? LidomTheme.positive : (row.streak.hasPrefix("L") ? LidomTheme.live : LidomTheme.muted))
        }
        .font(.caption.monospacedDigit().weight(.semibold))
        .foregroundStyle(LidomTheme.text)
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background(favorite ? teamColor.opacity(0.16) : Color.clear)
    }

    private var playoffDivider: some View {
        HStack(spacing: 8) {
            dashedLine
            Text(model.segment == .regular ? L10n.playoffCut.uppercased() : L10n.finalLine)
                .font(.caption2.weight(.heavy))
                .tracking(0.6)
                .foregroundStyle(LidomTheme.faint)
            dashedLine
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 6)
    }

    private var dashedLine: some View {
        Rectangle()
            .stroke(style: StrokeStyle(lineWidth: 1, dash: [4, 4]))
            .foregroundStyle(LidomTheme.faint)
            .frame(height: 1)
    }

    private func diffText(_ value: Int) -> String {
        L10n.diffText(value)
    }
}
