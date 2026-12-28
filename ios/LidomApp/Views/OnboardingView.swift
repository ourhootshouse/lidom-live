import SwiftUI

struct OnboardingView: View {
    let teams: [Team]
    var onPick: (Team) -> Void
    @State private var selectedTeamId: Int?

    var body: some View {
        ZStack {
            LidomTheme.background.ignoresSafeArea()
            AmbientGlow(color: selectedColor)

            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("PELOTA INVERNAL")
                        .font(.caption.weight(.heavy))
                        .tracking(1.4)
                        .foregroundStyle(LidomTheme.accent)
                    Text("Pick your team")
                        .font(.largeTitle.weight(.heavy))
                        .foregroundStyle(LidomTheme.text)
                    Text("We’ll pin their live score, schedule, and alerts to the top of the app.")
                        .font(.subheadline)
                        .foregroundStyle(LidomTheme.muted)
                }
                .padding(.top, 12)

                ScrollView {
                    VStack(spacing: 10) {
                        ForEach(teams) { team in
                            teamRow(team)
                        }
                    }
                    .padding(.bottom, 12)
                }

                PrimaryCTAButton(
                    title: selectedTeam == nil ? "Choose a team" : "Continue with \(selectedTeam?.shortName ?? "")",
                    fill: selectedTeam == nil ? LidomTheme.cardAlt : selectedColor
                ) {
                    if let selectedTeam {
                        onPick(selectedTeam)
                    }
                }
                .disabled(selectedTeam == nil)
                .opacity(selectedTeam == nil ? 0.55 : 1)
            }
            .padding(20)
        }
    }

    private var selectedTeam: Team? {
        teams.first { $0.id == selectedTeamId }
    }

    private var selectedColor: Color {
        guard let selectedTeam else { return LidomTheme.accent }
        return TeamPalette.color(id: selectedTeam.id, fallbackHex: selectedTeam.primaryColor)
    }

    private func teamRow(_ team: Team) -> some View {
        let selected = selectedTeamId == team.id
        let color = TeamPalette.color(id: team.id, fallbackHex: team.primaryColor)
        return Button {
            withAnimation(.spring(response: 0.3, dampingFraction: 0.84)) {
                selectedTeamId = team.id
            }
        } label: {
            HStack(spacing: 14) {
                TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 48)
                VStack(alignment: .leading, spacing: 3) {
                    Text(team.name)
                        .font(.headline)
                        .foregroundStyle(LidomTheme.text)
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                    Text(team.locationName ?? "")
                        .font(.subheadline)
                        .foregroundStyle(LidomTheme.muted)
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                }
                Spacer(minLength: 8)
                if selected {
                    Image(systemName: "checkmark.circle.fill")
                        .font(.title3)
                        .foregroundStyle(color)
                }
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 14)
            .background(
                selected ? color.opacity(0.16) : LidomTheme.card,
                in: RoundedRectangle(cornerRadius: 18, style: .continuous)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .stroke(selected ? color.opacity(0.85) : LidomTheme.hairline, lineWidth: selected ? 1.5 : 1)
            )
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : AccessibilityTraits())
    }
}
