import ActivityKit
import SwiftUI
import WidgetKit

struct LidomLiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: LidomGameAttributes.self) { context in
            LockScreenLiveActivityView(context: context)
                .activityBackgroundTint(Color(hex: "#0B101D"))
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    ExpandedTeamColumn(
                        teamId: context.attributes.awayTeamId,
                        abbrev: context.attributes.awayAbbrev,
                        name: context.attributes.awayName,
                        colorHex: context.attributes.awayColorHex,
                        score: context.state.awayScore,
                        isDimmed: DominicanPlayCopy.isFinalStatus(context.state.status) && context.state.awayScore < context.state.homeScore
                    )
                }
                DynamicIslandExpandedRegion(.trailing) {
                    ExpandedTeamColumn(
                        teamId: context.attributes.homeTeamId,
                        abbrev: context.attributes.homeAbbrev,
                        name: context.attributes.homeName,
                        colorHex: context.attributes.homeColorHex,
                        score: context.state.homeScore,
                        isDimmed: DominicanPlayCopy.isFinalStatus(context.state.status) && context.state.homeScore < context.state.awayScore
                    )
                }
                DynamicIslandExpandedRegion(.center) {
                    VStack(spacing: 5) {
                        if context.attributes.gamePk == LidomGameAttributes.previewGamePk {
                            Text("DEMO")
                                .font(.caption2.weight(.heavy))
                                .foregroundStyle(Color(hex: "#F5B700"))
                        }
                        HStack(spacing: 4) {
                            if DominicanPlayCopy.isLiveStatus(context.state.status) {
                                Circle()
                                    .fill(Color(hex: "#FF3B30"))
                                    .frame(width: 6, height: 6)
                            }
                            Text(
                                DominicanPlayCopy.isFinalStatus(context.state.status)
                                    ? "FINAL"
                                    : DominicanPlayCopy.inningPill(
                                        inning: context.state.inning,
                                        isTop: context.state.isTopInning,
                                        language: (context.attributes.language ?? context.state.language)
                                    )
                            )
                            .font(.caption.weight(.heavy).monospacedDigit())
                            .foregroundStyle(.white)
                        }

                        if !DominicanPlayCopy.isFinalStatus(context.state.status) {
                            LiveDiamondCluster(
                                onFirst: context.state.onFirst,
                                onSecond: context.state.onSecond,
                                onThird: context.state.onThird,
                                outs: context.state.outs,
                                balls: context.state.balls,
                                strikes: context.state.strikes,
                                compact: true
                            )
                        }
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 3) {
                        if let matchup = DominicanPlayCopy.matchupLine(
                            pitcher: context.state.pitcherName,
                            batter: context.state.batterName,
                            language: (context.attributes.language ?? context.state.language)
                        ) {
                            Text(matchup)
                                .font(.system(size: 11, weight: .semibold))
                                .foregroundStyle(Color.white.opacity(0.68))
                                .lineLimit(1)
                        }
                        if let play = DominicanPlayCopy.localizePlay(context.state.lastPlay, language: (context.attributes.language ?? context.state.language)) {
                            Text(play)
                                .font(.caption2.weight(.medium))
                                .foregroundStyle(.white.opacity(0.94))
                                .lineLimit(2)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.top, 2)
                }
            } compactLeading: {
                HStack(spacing: 5) {
                    TeamCrest(
                        abbreviation: context.attributes.awayAbbrev,
                        teamId: context.attributes.awayTeamId,
                        colorHex: context.attributes.awayColorHex,
                        size: 18
                    )
                    Text("\(context.state.awayScore)")
                        .font(.system(size: 14, weight: .heavy, design: .rounded).monospacedDigit())
                        .foregroundStyle(.white)
                }
            } compactTrailing: {
                HStack(spacing: 5) {
                    if context.attributes.gamePk == LidomGameAttributes.previewGamePk {
                        Text("DEMO")
                            .font(.system(size: 9, weight: .heavy))
                            .foregroundStyle(Color(hex: "#F5B700"))
                    }
                    Text("\(context.state.homeScore)")
                        .font(.system(size: 14, weight: .heavy, design: .rounded).monospacedDigit())
                        .foregroundStyle(.white)
                    TeamCrest(
                        abbreviation: context.attributes.homeAbbrev,
                        teamId: context.attributes.homeTeamId,
                        colorHex: context.attributes.homeColorHex,
                        size: 18
                    )
                }
            } minimal: {
                ZStack(alignment: .topTrailing) {
                    let homeLeads = context.state.homeScore > context.state.awayScore
                    TeamCrest(
                        abbreviation: homeLeads ? context.attributes.homeAbbrev : context.attributes.awayAbbrev,
                        teamId: homeLeads ? context.attributes.homeTeamId : context.attributes.awayTeamId,
                        colorHex: homeLeads ? context.attributes.homeColorHex : context.attributes.awayColorHex,
                        size: 20
                    )
                    if DominicanPlayCopy.isLiveStatus(context.state.status) {
                        Circle()
                            .fill(Color(hex: "#FF3B30"))
                            .frame(width: 6, height: 6)
                            .overlay(Circle().stroke(Color(hex: "#0B101D"), lineWidth: 1))
                            .offset(x: 2, y: -2)
                    }
                }
                .overlay(alignment: .bottom) {
                    if context.attributes.gamePk == LidomGameAttributes.previewGamePk {
                        Text("DEMO")
                            .font(.system(size: 7, weight: .black))
                            .foregroundStyle(.black)
                            .padding(.horizontal, 1)
                            .background(Color(hex: "#F5B700"), in: RoundedRectangle(cornerRadius: 2))
                            .fixedSize()
                    }
                }
            }
            .keylineTint(Color(hex: "#F5B700"))
        }
    }
}

// MARK: - Lock Screen / StandBy Banner (Apple Sports Caliber)

struct LockScreenLiveActivityView: View {
    let context: ActivityViewContext<LidomGameAttributes>

    private var state: LidomGameAttributes.ContentState { context.state }
    private var attrs: LidomGameAttributes { context.attributes }
    private var displayLanguage: String { attrs.language ?? context.state.language }
    private var isLive: Bool { DominicanPlayCopy.isLiveStatus(state.status) }
    private var isFinal: Bool { DominicanPlayCopy.isFinalStatus(state.status) }
    private var showStale: Bool { context.isStale && !isFinal }

    var body: some View {
        ZStack {
            LinearGradient(
                colors: [Color(hex: "#0B101D"), Color(hex: "#121A2E")],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )

            VStack(spacing: 10) {
                // Top Bar: Pulsing Live Dot + Status | Inning Pill | LIDOM tag
                HStack(spacing: 8) {
                    HStack(spacing: 5) {
                        if showStale {
                            Circle()
                                .fill(Color(hex: "#F5B700"))
                                .frame(width: 7, height: 7)
                        } else if isLive {
                            Circle()
                                .fill(Color(hex: "#FF3B30"))
                                .frame(width: 7, height: 7)
                                .shadow(color: Color(hex: "#FF3B30").opacity(0.85), radius: 4)
                        }
                        Text(
                            showStale
                                ? (DominicanPlayCopy.isSpanish(displayLanguage) ? "SIN ACTUALIZAR" : "STALE")
                                : DominicanPlayCopy.statusBadge(state.status, language: displayLanguage)
                        )
                        .font(.system(size: 10, weight: .heavy))
                        .tracking(0.8)
                        .foregroundStyle(
                            showStale
                                ? Color(hex: "#F5B700")
                                : (isLive ? Color(hex: "#FF5E57") : Color.white.opacity(0.75))
                        )
                    }
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3.5)
                    .background(
                        (showStale
                            ? Color(hex: "#F5B700").opacity(0.16)
                            : (isLive ? Color(hex: "#FF3B30").opacity(0.16) : Color.white.opacity(0.09))),
                        in: Capsule()
                    )

                    if state.inning > 0 && !isFinal {
                        Text(
                            DominicanPlayCopy.inningPill(
                                inning: state.inning,
                                isTop: state.isTopInning,
                                language: displayLanguage
                            )
                        )
                        .font(.system(size: 11, weight: .heavy, design: .rounded).monospacedDigit())
                        .foregroundStyle(.white)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3.5)
                        .background(Color.white.opacity(0.12), in: Capsule())
                    }

                    Spacer()

                    Text(attrs.gamePk == LidomGameAttributes.previewGamePk
                         ? (DominicanPlayCopy.isSpanish(displayLanguage) ? "DEMO · NO ES EN VIVO" : "DEMO · NOT LIVE")
                         : "LIDOM")
                        .font(.system(size: 10, weight: .black))
                        .tracking(1.1)
                        .foregroundStyle(attrs.gamePk == LidomGameAttributes.previewGamePk ? Color(hex: "#F5B700") : Color.white.opacity(0.45))
                }

                // Center Scoreboard: Away | Diamond + Outs + Count | Home
                HStack(alignment: .center, spacing: 6) {
                    // Away Side
                    HStack(spacing: 9) {
                        VStack(spacing: 4) {
                            TeamCrest(
                                abbreviation: attrs.awayAbbrev,
                                teamId: attrs.awayTeamId,
                                colorHex: attrs.awayColorHex,
                                size: 38
                            )
                            Text(attrs.awayName)
                                .font(.system(size: 11, weight: .bold))
                                .foregroundStyle(Color.white.opacity(0.78))
                                .lineLimit(1)
                                .minimumScaleFactor(0.8)
                        }
                        .frame(width: 58)

                        Text("\(state.awayScore)")
                            .font(.system(size: 36, weight: .black, design: .rounded).monospacedDigit())
                            .foregroundStyle(isFinal && state.awayScore < state.homeScore ? Color.white.opacity(0.55) : .white)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)

                    // Center Diamond Cluster
                    if isFinal {
                        VStack(spacing: 3) {
                            Text("FINAL")
                                .font(.system(size: 11, weight: .black))
                                .tracking(0.9)
                                .foregroundStyle(Color(hex: "#F5B700"))
                            if state.inning > 9 {
                                Text(DominicanPlayCopy.isSpanish(displayLanguage) ? "\(state.inning)ª ENT." : "\(state.inning) INN")
                                    .font(.system(size: 10, weight: .bold).monospacedDigit())
                                    .foregroundStyle(Color.white.opacity(0.6))
                            }
                        }
                        .frame(width: 68)
                    } else {
                        LiveDiamondCluster(
                            onFirst: state.onFirst,
                            onSecond: state.onSecond,
                            onThird: state.onThird,
                            outs: state.outs,
                            balls: state.balls,
                            strikes: state.strikes,
                            compact: false
                        )
                        .frame(width: 74)
                    }

                    // Home Side
                    HStack(spacing: 9) {
                        Text("\(state.homeScore)")
                            .font(.system(size: 36, weight: .black, design: .rounded).monospacedDigit())
                            .foregroundStyle(isFinal && state.homeScore < state.awayScore ? Color.white.opacity(0.55) : .white)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)

                        VStack(spacing: 4) {
                            TeamCrest(
                                abbreviation: attrs.homeAbbrev,
                                teamId: attrs.homeTeamId,
                                colorHex: attrs.homeColorHex,
                                size: 38
                            )
                            Text(attrs.homeName)
                                .font(.system(size: 11, weight: .bold))
                                .foregroundStyle(Color.white.opacity(0.78))
                                .lineLimit(1)
                                .minimumScaleFactor(0.8)
                        }
                        .frame(width: 58)
                    }
                    .frame(maxWidth: .infinity, alignment: .trailing)
                }

                // Bottom Live Strip: Matchup + 1-line Last Play Ticker
                let matchup = DominicanPlayCopy.matchupLine(
                    pitcher: state.pitcherName,
                    batter: state.batterName,
                    language: displayLanguage
                )
                let playText = DominicanPlayCopy.localizePlay(state.lastPlay, language: displayLanguage)

                if matchup != nil || playText != nil {
                    VStack(alignment: .leading, spacing: 3) {
                        Rectangle()
                            .fill(Color.white.opacity(0.1))
                            .frame(height: 0.7)
                            .padding(.bottom, 2)

                        if let matchup {
                            Text(matchup)
                                .font(.system(size: 11, weight: .bold))
                                .foregroundStyle(Color(hex: "#93C5FD"))
                                .lineLimit(1)
                        }
                        if let playText {
                            Text(playText)
                                .font(.system(size: 12, weight: .medium))
                                .foregroundStyle(Color.white.opacity(0.92))
                                .lineLimit(1)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 13)
        }
    }
}

// MARK: - Subcomponents

private struct ExpandedTeamColumn: View {
    let teamId: Int
    let abbrev: String
    let name: String
    let colorHex: String
    let score: Int
    let isDimmed: Bool

    var body: some View {
        VStack(spacing: 4) {
            TeamCrest(abbreviation: abbrev, teamId: teamId, colorHex: colorHex, size: 28)
            Text("\(score)")
                .font(.system(size: 24, weight: .black, design: .rounded).monospacedDigit())
                .foregroundStyle(isDimmed ? Color.white.opacity(0.55) : .white)
            Text(name)
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(Color.white.opacity(0.7))
                .lineLimit(1)
        }
    }
}

private struct LiveDiamondCluster: View {
    let onFirst: Bool
    let onSecond: Bool
    let onThird: Bool
    let outs: Int
    let balls: Int
    let strikes: Int
    let compact: Bool

    private let baseGold = Color(hex: "#F5B700")
    private let outGlow = Color(hex: "#FF5A36")

    var body: some View {
        let baseSize: CGFloat = compact ? 9 : 11.5
        let offsetVal: CGFloat = compact ? 8.5 : 10.5
        let dotSize: CGFloat = compact ? 5.5 : 6.5

        VStack(spacing: compact ? 4 : 5.5) {
            // Custom Baseball Diamond (1st, 2nd, 3rd)
            ZStack {
                baseSquare(occupied: onSecond, size: baseSize)
                    .offset(y: -offsetVal * 0.78)
                baseSquare(occupied: onThird, size: baseSize)
                    .offset(x: -offsetVal, y: offsetVal * 0.22)
                baseSquare(occupied: onFirst, size: baseSize)
                    .offset(x: offsetVal, y: offsetVal * 0.22)
            }
            .frame(width: offsetVal * 2 + baseSize + 4, height: offsetVal * 1.55 + baseSize)

            // 3 Outs Dots
            HStack(spacing: compact ? 4 : 5) {
                ForEach(0..<3, id: \.self) { index in
                    let recorded = index < min(3, max(0, outs))
                    Circle()
                        .fill(recorded ? outGlow : Color.clear)
                        .overlay(
                            Circle()
                                .stroke(recorded ? outGlow : Color.white.opacity(0.32), lineWidth: 1.1)
                        )
                        .shadow(color: recorded ? outGlow.opacity(0.7) : .clear, radius: 3)
                        .frame(width: dotSize, height: dotSize)
                }
            }

            // Ball-Strike Count
            Text("\(max(0, min(4, balls)))-\(max(0, min(3, strikes)))")
                .font(.system(size: compact ? 10 : 11, weight: .heavy, design: .rounded).monospacedDigit())
                .foregroundStyle(Color.white.opacity(0.85))
                .padding(.horizontal, compact ? 5 : 7)
                .padding(.vertical, 1.5)
                .background(Color.white.opacity(0.1), in: Capsule())
        }
    }

    private func baseSquare(occupied: Bool, size: CGFloat) -> some View {
        RoundedRectangle(cornerRadius: 1.8, style: .continuous)
            .fill(occupied ? baseGold : Color.white.opacity(0.08))
            .overlay(
                RoundedRectangle(cornerRadius: 1.8, style: .continuous)
                    .stroke(occupied ? baseGold : Color.white.opacity(0.34), lineWidth: occupied ? 1.2 : 1)
            )
            .shadow(color: occupied ? baseGold.opacity(0.75) : .clear, radius: 4)
            .frame(width: size, height: size)
            .rotationEffect(.degrees(45))
    }
}
