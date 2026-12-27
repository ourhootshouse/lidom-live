import ActivityKit
import SwiftUI
import WidgetKit

struct LidomLiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: LidomGameAttributes.self) { context in
            LockScreenLiveActivityView(context: context)
                .activityBackgroundTint(Color.black.opacity(0.82))
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    islandTeam(abbr: context.attributes.awayAbbr, score: context.state.awayScore, color: context.attributes.awayColorHex)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    islandTeam(abbr: context.attributes.homeAbbr, score: context.state.homeScore, color: context.attributes.homeColorHex)
                }
                DynamicIslandExpandedRegion(.center) {
                    VStack(spacing: 2) {
                        Text(inningLabel(context.state))
                            .font(.caption.weight(.bold))
                        Text("\(context.state.outs) out")
                            .font(.caption2)
                    }
                    .foregroundStyle(.white)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack {
                        BaseDiamond(onFirst: context.state.onFirst, onSecond: context.state.onSecond, onThird: context.state.onThird, size: 12)
                        Text(context.state.lastPlay.isEmpty ? context.state.status : context.state.lastPlay)
                            .font(.caption2)
                            .lineLimit(2)
                            .foregroundStyle(.white.opacity(0.85))
                    }
                }
            } compactLeading: {
                HStack(spacing: 4) {
                    Text(context.attributes.awayAbbr)
                    Text("\(context.state.awayScore)")
                        .fontWeight(.bold)
                }
                .font(.caption2)
            } compactTrailing: {
                HStack(spacing: 4) {
                    Text("\(context.state.homeScore)")
                        .fontWeight(.bold)
                    Text(context.attributes.homeAbbr)
                    Text(inningLabel(context.state))
                        .fontWeight(.semibold)
                }
                .font(.caption2)
            } minimal: {
                Text(inningLabel(context.state))
                    .font(.caption2.weight(.bold))
            }
        }
    }

    private func islandTeam(abbr: String, score: Int, color: String) -> some View {
        VStack {
            Text(abbr).font(.caption.weight(.bold)).foregroundStyle(Color(hex: color))
            Text("\(score)").font(.title3.weight(.heavy)).foregroundStyle(.white)
        }
    }

    private func inningLabel(_ state: LidomGameAttributes.ContentState) -> String {
        "\(state.isTopInning ? "▲" : "▼") \(state.inning)"
    }
}

struct LockScreenLiveActivityView: View {
    let context: ActivityViewContext<LidomGameAttributes>

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("LIDOM")
                    .font(.caption.weight(.heavy))
                    .foregroundStyle(.white.opacity(0.7))
                Spacer()
                Text(context.state.status)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.white.opacity(0.8))
            }
            HStack {
                teamColumn(abbr: context.attributes.awayAbbr, name: context.attributes.awayName, score: context.state.awayScore, color: context.attributes.awayColorHex)
                VStack(spacing: 4) {
                    Text("\(context.state.isTopInning ? "Top" : "Bot") \(context.state.inning)")
                        .font(.headline)
                    Text("\(context.state.outs) out")
                        .font(.caption)
                    BaseDiamond(onFirst: context.state.onFirst, onSecond: context.state.onSecond, onThird: context.state.onThird, size: 14)
                }
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity)
                teamColumn(abbr: context.attributes.homeAbbr, name: context.attributes.homeName, score: context.state.homeScore, color: context.attributes.homeColorHex)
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
        VStack(spacing: 4) {
            Text(abbr)
                .font(.caption.weight(.heavy))
                .padding(8)
                .background(Color(hex: color), in: Circle())
                .foregroundStyle(.white)
            Text("\(score)")
                .font(.title.weight(.heavy))
                .foregroundStyle(.white)
            Text(name)
                .font(.caption2)
                .foregroundStyle(.white.opacity(0.7))
        }
        .frame(maxWidth: .infinity)
    }
}
