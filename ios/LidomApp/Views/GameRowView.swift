import SwiftUI

struct GameRowView: View {
    let game: ScoreGame
    var records: [Int: StandingRow] = [:]
    var isPinned: Bool = false
    var onToggleLiveActivity: (() -> Void)? = nil
    var pickedTeamId: Int? = nil
    var pickResult: String? = nil
    var onPickTeam: ((Int) -> Void)? = nil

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
                if !game.isFinal, let onToggleLiveActivity {
                    Button(action: onToggleLiveActivity) {
                        HStack(spacing: 4) {
                            Image(systemName: isPinned ? "checkmark.circle.fill" : "lock.iphone")
                                .font(.caption2.weight(.bold))
                            Text(isPinned ? L10n.onLockScreen : L10n.followLive)
                                .font(.caption2.weight(.heavy))
                                .lineLimit(1)
                        }
                        .foregroundStyle(isPinned ? Color(hex: "#0B101D") : .white)
                        .padding(.horizontal, 9)
                        .padding(.vertical, 5)
                        .background(
                            isPinned ? Color(hex: "#F5B700") : Color.white.opacity(0.12),
                            in: Capsule()
                        )
                    }
                    .buttonStyle(.borderless)
                } else if !game.isLive, !game.isFinal, let pitcher = game.home.probablePitcher ?? game.away.probablePitcher {
                    Text(pitcher.fullName == "TBD" ? L10n.tbd : pitcher.fullName)
                        .font(.caption)
                        .foregroundStyle(LidomTheme.faint)
                        .lineLimit(1)
                }
            }

            if !game.isLive, !game.isFinal, let onPickTeam {
                HStack(spacing: 8) {
                    Text(L10n.pickWinner.uppercased())
                        .font(.system(size: 10, weight: .black))
                        .foregroundStyle(LidomTheme.faint)
                    inlinePickChip(team: game.away, selected: pickedTeamId == game.away.id, onTap: { onPickTeam(game.away.id) })
                    inlinePickChip(team: game.home, selected: pickedTeamId == game.home.id, onTap: { onPickTeam(game.home.id) })
                    Spacer()
                }
                .padding(.top, 2)
            } else if let pickedTeamId {
                let pickedAbbr = pickedTeamId == game.away.id ? game.away.abbreviation : game.home.abbreviation
                HStack(spacing: 6) {
                    Text("\(L10n.pickWinner): \(pickedAbbr)")
                        .font(.caption2.weight(.bold))
                        .foregroundStyle(LidomTheme.muted)
                    if let pickResult {
                        Text(pickResult == "win" ? L10n.pickWin : L10n.pickLoss)
                            .font(.caption2.weight(.black))
                            .foregroundStyle(pickResult == "win" ? Color(hex: "#0B101D") : .white)
                            .padding(.horizontal, 7)
                            .padding(.vertical, 2)
                            .background(
                                pickResult == "win" ? Color(hex: "#22C55E") : Color(hex: "#EF4444"),
                                in: Capsule()
                            )
                    }
                    Spacer()
                }
            }
        }
        .padding(16)
        .lidomCard()
    }

    private func inlinePickChip(team: ScoreTeam, selected: Bool, onTap: @escaping () -> Void) -> some View {
        let color = TeamPalette.color(id: team.id, fallbackHex: team.primaryColor)
        return Button(action: onTap) {
            HStack(spacing: 4) {
                if selected {
                    Image(systemName: "checkmark.circle.fill")
                        .font(.caption2)
                        .foregroundStyle(Color(hex: "#F5B700"))
                }
                Text(team.abbreviation)
                    .font(.caption2.weight(.heavy))
                    .foregroundStyle(.white)
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 5)
            .background(selected ? color.opacity(0.45) : LidomTheme.cardAlt, in: Capsule())
            .overlay(Capsule().stroke(selected ? Color(hex: "#F5B700") : LidomTheme.hairline, lineWidth: selected ? 1.2 : 1))
        }
        .buttonStyle(.borderless)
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
                .font(.system(size: 28, weight: .heavy, design: .rounded).monospacedDigit())
                .foregroundStyle(isLoser ? LidomTheme.loss : LidomTheme.text)
        }
    }

    private func recordText(_ teamId: Int) -> String? {
        guard let row = records[teamId] else { return nil }
        return "\(row.wins)-\(row.losses)"
    }

    private func inningText(_ linescore: LinescoreState) -> String {
        DominicanPlayCopy.inningPill(
            inning: linescore.currentInning ?? 0,
            isTop: linescore.isTopInning ?? true,
            language: L10n.language.rawValue
        )
    }
}
