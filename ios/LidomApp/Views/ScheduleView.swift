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
            VStack(spacing: 0) {
                Picker("Filter", selection: $model.filter) {
                    ForEach(ScheduleViewModel.Filter.allCases) { filter in
                        Text(filter.rawValue).tag(filter)
                    }
                }
                .pickerStyle(.segmented)
                .padding()

                List {
                    ForEach(model.games) { game in
                        NavigationLink(value: game.gamePk) {
                            VStack(alignment: .leading, spacing: 6) {
                                HStack {
                                    GameTypeBadge(label: game.gameTypeLabel)
                                    Spacer()
                                    Text(game.officialDate)
                                        .font(.caption)
                                        .foregroundStyle(.secondary)
                                }
                                Text("\(game.away.shortName) @ \(game.home.shortName)")
                                    .font(.headline)
                                HStack {
                                    Text(game.isFinal ? "Final \(game.away.score ?? 0)-\(game.home.score ?? 0)" : DateFormatting.localTime(game.startTime))
                                    Spacer()
                                    Text(game.venue ?? "")
                                }
                                .font(.caption)
                                .foregroundStyle(.secondary)
                            }
                            .padding(.vertical, 4)
                        }
                    }
                }
                .listStyle(.plain)
                .scrollContentBackground(.hidden)
            }
            .background(LidomTheme.background.ignoresSafeArea())
            .navigationTitle("Schedule")
            .navigationDestination(for: Int.self) { gamePk in
                GameDetailView(gamePk: gamePk, api: api)
            }
            .task { await model.load(preferences: preferences) }
            .onChange(of: model.filter) { _, _ in
                Task { await model.load(preferences: preferences) }
            }
            .refreshable { await model.load(preferences: preferences) }
        }
    }
}
