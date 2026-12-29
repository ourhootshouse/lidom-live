import SwiftUI

struct PickemBannerCard: View {
    let stats: PickemStats
    let pickedCount: Int
    let totalGames: Int
    let onOpen: () -> Void

    var body: some View {
        Button(action: onOpen) {
            HStack(spacing: 12) {
                ZStack {
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .fill(Color(hex: "#F5B700").opacity(0.18))
                        .frame(width: 42, height: 42)
                    Image(systemName: stats.streak > 0 ? "flame.fill" : "trophy.fill")
                        .font(.title3.weight(.bold))
                        .foregroundStyle(Color(hex: "#F5B700"))
                }

                VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: 6) {
                        Text(L10n.pickemTitle)
                            .font(.subheadline.weight(.heavy))
                            .foregroundStyle(LidomTheme.text)
                        if stats.streak > 0 {
                            Text("🔥 \(stats.streak)")
                                .font(.caption2.weight(.black).monospacedDigit())
                                .foregroundStyle(Color(hex: "#0B101D"))
                                .padding(.horizontal, 6)
                                .padding(.vertical, 2)
                                .background(Color(hex: "#F5B700"), in: Capsule())
                        }
                    }
                    Text("\(stats.wins)-\(stats.losses) · \(pickedCount)/\(totalGames) \(L10n.pickWinner.lowercased())")
                        .font(.caption.monospacedDigit())
                        .foregroundStyle(LidomTheme.muted)
                }

                Spacer()
                Image(systemName: "chevron.right")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(LidomTheme.faint)
            }
            .padding(14)
            .lidomCard()
        }
        .buttonStyle(.plain)
    }
}

struct PickemSheetView: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var auth: AuthStore
    @State private var showLocalAuthSheet = false
    @ObservedObject var pickem: PickemViewModel
    let date: String
    let games: [ScoreGame]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    statsHeader
                    nicknameCard
                    gamesSection
                    leaderboardSection
                    if let error = pickem.errorMessage {
                        Text(error)
                            .font(.footnote)
                            .foregroundStyle(LidomTheme.warning)
                    }
                }
                .padding(16)
            }
            .lidomScreenBackground()
            .navigationTitle(L10n.pickemTitle)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button(L10n.done) { dismiss() }
                        .fontWeight(.bold)
                }
            }
            .refreshable {
                await pickem.load(date: date, preferences: preferences)
            }
            .onChange(of: auth.currentUser?.id) { _, _ in
                Task { await pickem.load(date: date, preferences: preferences) }
            }
            .sheet(isPresented: $showLocalAuthSheet) {
                AuthSheetView()
                    .environmentObject(preferences)
                    .environmentObject(auth)
                    .environment(\.locale, preferences.language.locale)
            }
        }
    }

    private var statsHeader: some View {
        HStack(spacing: 12) {
            statTile(title: L10n.pick("G-P", "W-L"), value: "\(pickem.stats.wins)-\(pickem.stats.losses)")
            statTile(
                title: L10n.streakLabel,
                value: pickem.stats.streak > 0 ? "🔥 \(pickem.stats.streak)" : "0"
            )
            statTile(
                title: L10n.pctAbbr,
                value: String(format: ".%03d", Int((pickem.stats.winPct * 1000).rounded()))
            )
        }
    }

    private func statTile(title: String, value: String) -> some View {
        VStack(spacing: 4) {
            Text(title)
                .font(.caption2.weight(.heavy))
                .foregroundStyle(LidomTheme.muted)
            Text(value)
                .font(.title3.weight(.black).monospacedDigit())
                .foregroundStyle(LidomTheme.text)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 12)
        .lidomCard()
    }

    @ViewBuilder
    private var nicknameCard: some View {
        if let user = auth.currentUser {
            Button {
                dismiss()
                preferences.requestNicknameSettings()
            } label: {
                HStack(spacing: 8) {
                    Image(systemName: "person.crop.circle.fill")
                        .foregroundStyle(Color(hex: "#34D399"))
                    Text(L10n.playingAs(user.username))
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(LidomTheme.text)
                    Spacer()
                    Text(L10n.editNickname)
                        .font(.caption.weight(.bold))
                        .foregroundStyle(LidomTheme.accent)
                }
                .padding(14)
                .lidomCard()
            }
            .buttonStyle(.plain)
        } else {
            Button {
                showLocalAuthSheet = true
            } label: {
                HStack(spacing: 8) {
                    Image(systemName: "person.badge.plus")
                    Text(L10n.signInToPick)
                        .font(.subheadline.weight(.heavy))
                }
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 13)
                .background(LidomTheme.accent, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            .buttonStyle(.plain)
        }
    }

    private var gamesSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L10n.pickemSubtitle)
                .font(.subheadline.weight(.bold))
                .foregroundStyle(LidomTheme.muted)

            ForEach(games) { game in
                let currentPick = pickem.picksByGame[game.gamePk]
                let locked = game.isLive || game.isFinal
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text("\(game.away.abbreviation) @ \(game.home.abbreviation)")
                            .font(.caption.weight(.heavy))
                            .foregroundStyle(LidomTheme.muted)
                        Spacer()
                        if let result = currentPick?.result {
                            Text(result == "win" ? L10n.pickWin : L10n.pickLoss)
                                .font(.caption2.weight(.black))
                                .foregroundStyle(result == "win" ? Color(hex: "#0B101D") : .white)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 3)
                                .background(
                                    result == "win" ? Color(hex: "#22C55E") : Color(hex: "#EF4444"),
                                    in: Capsule()
                                )
                        } else if locked {
                            Text(L10n.pickLocked)
                                .font(.caption2.weight(.bold))
                                .foregroundStyle(LidomTheme.faint)
                        } else {
                            Text(DateFormatting.localTime(game.startTime))
                                .font(.caption2.weight(.bold))
                                .foregroundStyle(LidomTheme.muted)
                        }
                    }

                    HStack(spacing: 10) {
                        pickButton(game: game, team: game.away, selected: currentPick?.pickedTeamId == game.away.id, locked: locked)
                        pickButton(game: game, team: game.home, selected: currentPick?.pickedTeamId == game.home.id, locked: locked)
                    }
                }
                .padding(14)
                .lidomCard()
            }
        }
    }

    private func pickButton(game: ScoreGame, team: ScoreTeam, selected: Bool, locked: Bool) -> some View {
        let color = TeamPalette.color(id: team.id, fallbackHex: team.primaryColor)
        return Button {
            guard auth.isSignedIn else {
                showLocalAuthSheet = true
                return
            }
            Task { await pickem.pick(game: game, teamId: team.id, date: date, preferences: preferences) }
        } label: {
            HStack(spacing: 8) {
                TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 24)
                Text(team.shortName)
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Spacer(minLength: 2)
                if selected {
                    Image(systemName: "checkmark.circle.fill")
                        .foregroundStyle(Color(hex: "#F5B700"))
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
            .background(
                selected ? color.opacity(0.32) : LidomTheme.cardAlt,
                in: RoundedRectangle(cornerRadius: 12, style: .continuous)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .stroke(selected ? Color(hex: "#F5B700") : LidomTheme.hairline, lineWidth: selected ? 1.5 : 1)
            )
            .opacity(locked && !selected ? 0.55 : 1)
        }
        .buttonStyle(.plain)
        .disabled(locked || pickem.submittingGamePk == game.gamePk)
    }

    private var leaderboardSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L10n.leaderboardTitle)
                .font(.headline)
                .foregroundStyle(LidomTheme.text)

            if pickem.leaderboard.isEmpty {
                Text(L10n.noLeaderboardYet)
                    .font(.subheadline)
                    .foregroundStyle(LidomTheme.muted)
                    .padding(14)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .lidomCard()
            } else {
                VStack(spacing: 0) {
                    ForEach(pickem.leaderboard) { entry in
                        HStack(spacing: 10) {
                            Text("#\(entry.rank)")
                                .font(.caption.weight(.black).monospacedDigit())
                                .foregroundStyle(entry.rank <= 3 ? Color(hex: "#F5B700") : LidomTheme.muted)
                                .frame(width: 28, alignment: .leading)
                            Text(entry.nickname)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(LidomTheme.text)
                                .lineLimit(1)
                            Spacer()
                            if entry.streak > 0 {
                                Text("🔥\(entry.streak)")
                                    .font(.caption2.weight(.bold).monospacedDigit())
                                    .foregroundStyle(Color(hex: "#F5B700"))
                            }
                            Text("\(entry.wins)-\(entry.losses)")
                                .font(.subheadline.weight(.bold).monospacedDigit())
                                .foregroundStyle(LidomTheme.text)
                        }
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        if entry.id != pickem.leaderboard.last?.id {
                            Divider().overlay(LidomTheme.hairline)
                        }
                    }
                }
                .lidomCard()
            }
        }
    }
}
