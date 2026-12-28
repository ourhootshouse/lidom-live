import SwiftUI

struct GameRowView: View {
    let game: ScoreGame
    var records: [Int: StandingRow] = [:]

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 8) {
                GameTypeBadge(label: game.gameTypeLabel)
                Spacer()
                if game.isLive, let linescore = game.linescore {
                    Text(inningText(linescore))
                        .font(.caption.weight(.bold).monospacedDigit())
                        .foregroundStyle(LidomTheme.live)
                    BaseDiamondView(
                        onFirst: linescore.onFirst,
                        onSecond: linescore.onSecond,
                        onThird: linescore.onThird,
                        outs: linescore.outs ?? 0,
                        size: 11,
                        filled: LidomTheme.live,
                        empty: LidomTheme.faint
                    )
                }
                GameStatusPill(game: game)
            }

            teamLine(game.away, isWinner: game.winnerIsAway == true, isLoser: game.winnerIsAway == false)
            teamLine(game.home, isWinner: game.winnerIsAway == false, isLoser: game.winnerIsAway == true)

            HStack {
                if let linescore = game.linescore {
                    Text("\(L10n.runsAbbr) \(linescore.away.runs)-\(linescore.home.runs)  ·  \(L10n.hitsAbbr) \(linescore.away.hits)-\(linescore.home.hits)  ·  \(L10n.errorsAbbr) \(linescore.away.errors)-\(linescore.home.errors)")
                        .font(.caption.monospacedDigit().weight(.semibold))
                        .foregroundStyle(LidomTheme.muted)
                } else if let venue = game.venue {
                    Text(venue)
                        .font(.caption)
                        .foregroundStyle(LidomTheme.muted)
                        .lineLimit(1)
                }
                Spacer()
                if !game.isLive, !game.isFinal, let pitcher = game.home.probablePitcher ?? game.away.probablePitcher {
                    Text(pitcher.fullName == "TBD" ? L10n.tbd : pitcher.fullName)
                        .font(.caption)
                        .foregroundStyle(LidomTheme.faint)
                        .lineLimit(1)
                }
            }
        }
        .padding(16)
        .lidomCard()
    }

    private func teamLine(_ team: ScoreTeam, isWinner: Bool, isLoser: Bool) -> some View {
        HStack(spacing: 12) {
            TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 36)
            VStack(alignment: .leading, spacing: 2) {
                Text(team.shortName)
                    .font(.headline)
                    .foregroundStyle(isLoser ? LidomTheme.loss : LidomTheme.text)
                RecordLabel(record: recordText(team.id))
            }
            Spacer()
            Text(team.score.map(String.init) ?? "–")
                .font(.title2.monospacedDigit().weight(.heavy))
                .foregroundStyle(scoreColor(isWinner: isWinner, isLoser: isLoser, hasScore: team.score != nil))
        }
    }

    private func recordText(_ teamId: Int) -> String? {
        guard let row = records[teamId] else { return nil }
        return "\(row.wins)-\(row.losses)"
    }

    private func scoreColor(isWinner: Bool, isLoser: Bool, hasScore: Bool) -> Color {
        if !hasScore { return LidomTheme.faint }
        if isWinner { return LidomTheme.win }
        if isLoser { return LidomTheme.loss }
        return LidomTheme.text
    }

    private func inningText(_ linescore: LinescoreState) -> String {
        let arrow = (linescore.isTopInning ?? true) ? "▲" : "▼"
        return "\(arrow) \(linescore.currentInningOrdinal ?? "\(linescore.currentInning ?? 0)")"
    }
}
