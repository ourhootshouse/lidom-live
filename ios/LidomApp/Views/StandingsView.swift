import SwiftUI

struct StandingsView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @StateObject private var model: StandingsViewModel

    init(api: APIClient) {
        _model = StateObject(wrappedValue: StandingsViewModel(api: api))
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                Picker("Standings", selection: $model.segment) {
                    ForEach(StandingsViewModel.Segment.allCases) { segment in
                        Text(segment.rawValue).tag(segment)
                    }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal)

                header
                ScrollView {
                    LazyVStack(spacing: 8) {
                        ForEach(model.rows) { row in
                            standingRow(row)
                        }
                        if model.rows.isEmpty && !model.isLoading {
                            Text(model.segment == .roundRobin ? "Round Robin standings will appear once the series begins." : "No standings available.")
                                .foregroundStyle(LidomTheme.muted)
                                .padding()
                        }
                    }
                    .padding()
                }
            }
            .background(LidomTheme.background.ignoresSafeArea())
            .navigationTitle("Standings")
            .task { await model.load(preferences: preferences) }
            .refreshable { await model.load(preferences: preferences) }
        }
    }

    private var header: some View {
        HStack {
            Text("#").frame(width: 22, alignment: .leading)
            Text("TEAM").frame(maxWidth: .infinity, alignment: .leading)
            Text("W").frame(width: 28)
            Text("L").frame(width: 28)
            Text("PCT").frame(width: 42)
            Text("GB").frame(width: 36)
            Text("L10").frame(width: 36)
            Text("STRK").frame(width: 40)
            Text("DIFF").frame(width: 40)
        }
        .font(.caption2.weight(.bold))
        .foregroundStyle(LidomTheme.muted)
        .padding(.horizontal)
    }

    private func standingRow(_ row: StandingRow) -> some View {
        let favorite = row.teamId == preferences.favoriteTeamId
        return HStack {
            Text("\(row.rank)").frame(width: 22, alignment: .leading)
            Text(row.abbreviation).frame(maxWidth: .infinity, alignment: .leading).fontWeight(favorite ? .heavy : .semibold)
            Text("\(row.wins)").frame(width: 28)
            Text("\(row.losses)").frame(width: 28)
            Text(row.pct).frame(width: 42)
            Text(row.gamesBack).frame(width: 36)
            Text(row.lastTen).frame(width: 36)
            Text(row.streak).frame(width: 40)
            Text(row.runDifferential > 0 ? "+\(row.runDifferential)" : "\(row.runDifferential)").frame(width: 40)
        }
        .font(.caption.monospacedDigit())
        .foregroundStyle(.white)
        .padding(.vertical, 10)
        .padding(.horizontal, 8)
        .background(favorite ? LidomTheme.accent.opacity(0.28) : LidomTheme.card, in: RoundedRectangle(cornerRadius: 10))
    }
}
