import SwiftUI

struct GameRowView: View {
    let game: ScoreGame

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                GameTypeBadge(label: game.gameTypeLabel)
                Spacer()
                statusLabel
            }
            teamLine(game.away, score: game.away.score)
            teamLine(game.home, score: game.home.score)
            if let venue = game.venue {
                Text(venue)
                    .font(.caption)
                    .foregroundStyle(LidomTheme.muted)
            }
        }
        .padding()
        .background(LidomTheme.card, in: RoundedRectangle(cornerRadius: 16))
    }

    private var statusLabel: some View {
        Group {
            if game.isLive, let linescore = game.linescore {
                HStack(spacing: 8) {
                    Text(inningText(linescore))
                    Text("\(linescore.outs ?? 0) out")
                    BaseDiamond(onFirst: linescore.onFirst, onSecond: linescore.onSecond, onThird: linescore.onThird, size: 12)
                }
                .font(.caption.weight(.semibold))
                .foregroundStyle(LidomTheme.live)
            } else if game.isFinal {
                Text("Final").font(.caption.weight(.bold)).foregroundStyle(LidomTheme.muted)
            } else {
                Text(DateFormatting.localTime(game.startTime))
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(LidomTheme.muted)
            }
        }
    }

    private func teamLine(_ team: ScoreTeam, score: Int?) -> some View {
        HStack {
            TeamBadge(abbreviation: team.abbreviation, colorHex: team.primaryColor, size: 28)
            Text(team.shortName)
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            Spacer()
            Text(score.map(String.init) ?? "–")
                .font(.title3.monospacedDigit().weight(.bold))
                .foregroundStyle(LidomTheme.text)
        }
    }

    private func inningText(_ linescore: LinescoreState) -> String {
        let arrow = (linescore.isTopInning ?? true) ? "▲" : "▼"
        return "\(arrow) \(linescore.currentInningOrdinal ?? "\(linescore.currentInning ?? 0)")"
    }
}
