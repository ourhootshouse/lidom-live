import ActivityKit
import SwiftUI
import WidgetKit

struct LidomLiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: LidomGameAttributes.self) { context in
            LockScreenLiveActivityView(context: context)
                .activityBackgroundTint(Color(hex: "#0B0F17").opacity(0.94))
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    islandTeam(
                        abbr: context.attributes.awayAbbr,
                        score: context.state.awayScore,
                        color: context.attributes.awayColorHex
                    )
                }
                DynamicIslandExpandedRegion(.trailing) {
                    islandTeam(
                        abbr: context.attributes.homeAbbr,
                        score: context.state.homeScore,
                        color: context.attributes.homeColorHex
                    )
                }
                DynamicIslandExpandedRegion(.center) {
                    VStack(spacing: 4) {
                        Text(inningLabel(context.state))
                            .font(.caption.weight(.heavy).monospacedDigit())
                        BaseDiamondView(
                            onFirst: context.state.onFirst,
                            onSecond: context.state.onSecond,
                            onThird: context.state.onThird,
                            outs: context.state.outs,
                            size: 11,
                            filled: Color(hex: "#F5B700"),
                            empty: Color.white.opacity(0.28)
                        )
                    }
                    .foregroundStyle(.white)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(context.state.lastPlay.isEmpty ? context.state.status : context.state.lastPlay)
                        .font(.caption2)
                        .lineLimit(2)
                        .foregroundStyle(.white.opacity(0.85))
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            } compactLeading: {
                HStack(spacing: 4) {
                    TeamCrest(
                        abbreviation: context.attributes.awayAbbr,
                        colorHex: context.attributes.awayColorHex,
                        size: 16
                    )
                    Text("\(context.state.awayScore)")
                        .font(.caption.weight(.heavy).monospacedDigit())
                }
            } compactTrailing: {
                HStack(spacing: 4) {
                    Text("\(context.state.homeScore)")
                        .font(.caption.weight(.heavy).monospacedDigit())
                    TeamCrest(
                        abbreviation: context.attributes.homeAbbr,
                        colorHex: context.attributes.homeColorHex,
                        size: 16
                    )
                    Text(inningLabel(context.state))
                        .font(.caption2.weight(.bold).monospacedDigit())
                }
            } minimal: {
                Text(inningLabel(context.state))
                    .font(.caption2.weight(.heavy).monospacedDigit())
            }
        }
    }

    private func islandTeam(abbr: String, score: Int, color: String) -> some View {
        VStack(spacing: 4) {
            TeamCrest(abbreviation: abbr, colorHex: color, size: 22)
            Text("\(score)")
                .font(.title3.weight(.heavy).monospacedDigit())
                .foregroundStyle(.white)
        }
    }

    private func inningLabel(_ state: LidomGameAttributes.ContentState) -> String {
        "\(state.isTopInning ? "▲" : "▼")\(state.inning)"
    }
}

struct LockScreenLiveActivityView: View {
    let context: ActivityViewContext<LidomGameAttributes>

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("PELOTA INVERNAL")
                    .font(.caption2.weight(.heavy))
                    .tracking(0.8)
                    .foregroundStyle(.white.opacity(0.7))
                Spacer()
                Text(L10n.liveActivityStatus(context.state.status))
                    .font(.caption2.weight(.bold))
                    .foregroundStyle(.white.opacity(0.8))
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(Color.white.opacity(0.12), in: Capsule())
            }
            HStack(alignment: .center) {
                teamColumn(
                    abbr: context.attributes.awayAbbr,
                    name: context.attributes.awayName,
                    score: context.state.awayScore,
                    color: context.attributes.awayColorHex
                )
                VStack(spacing: 6) {
                    Text("\(context.state.isTopInning ? "▲" : "▼") \(context.state.inning)")
                        .font(.headline.monospacedDigit().weight(.heavy))
                    Text(context.state.isTopInning ? L10n.top.uppercased() : L10n.bot.uppercased())
                        .font(.caption2.weight(.heavy))
                        .foregroundStyle(.white.opacity(0.75))
                    BaseDiamondView(
                        onFirst: context.state.onFirst,
                        onSecond: context.state.onSecond,
                        onThird: context.state.onThird,
                        outs: context.state.outs,
                        size: 14,
                        filled: Color(hex: "#F5B700"),
                        empty: Color.white.opacity(0.28)
                    )
                    Text("\(L10n.outs) \(context.state.outs)")
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(.white.opacity(0.75))
                }
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity)
                teamColumn(
                    abbr: context.attributes.homeAbbr,
                    name: context.attributes.homeName,
                    score: context.state.homeScore,
                    color: context.attributes.homeColorHex
                )
            }
            if !context.state.lastPlay.isEmpty {
                Text(context.state.lastPlay)
                    .font(.caption)
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(2)
            }
        }
        .padding(14)
    }

    private func teamColumn(abbr: String, name: String, score: Int, color: String) -> some View {
        VStack(spacing: 6) {
            TeamCrest(abbreviation: abbr, colorHex: color, size: 34)
            Text("\(score)")
                .font(.title.weight(.heavy).monospacedDigit())
                .foregroundStyle(.white)
            Text(name)
                .font(.caption2.weight(.semibold))
                .foregroundStyle(.white.opacity(0.7))
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity)
        .overlay(alignment: .top) {
            Capsule()
                .fill(TeamPalette.color(abbreviation: abbr, fallbackHex: color))
                .frame(width: 28, height: 3)
                .offset(y: -8)
        }
    }
}
