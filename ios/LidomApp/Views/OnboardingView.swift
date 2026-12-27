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
                    LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
                        ForEach(teams) { team in
                            teamCard(team)
                        }
                    }
                    .padding(.bottom, 8)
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

    private func teamCard(_ team: Team) -> some View {
        let selected = selectedTeamId == team.id
        let color = TeamPalette.color(id: team.id, fallbackHex: team.primaryColor)
        return Button {
            withAnimation(.spring(response: 0.3, dampingFraction: 0.84)) {
                selectedTeamId = team.id
            }
        } label: {
            VStack(spacing: 12) {
                ZStack(alignment: .topTrailing) {
                    TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 58)
                    if selected {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.title3)
                            .foregroundStyle(.white, color)
                            .offset(x: 10, y: -8)
                    }
                }
                Text(team.shortName)
                    .font(.headline)
                    .foregroundStyle(LidomTheme.text)
                Text(team.locationName ?? "")
                    .font(.caption)
                    .foregroundStyle(LidomTheme.muted)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 18)
            .background(
                LinearGradient(
                    colors: [color.opacity(selected ? 0.34 : 0.16), LidomTheme.card],
                    startPoint: .top,
                    endPoint: .bottom
                ),
                in: RoundedRectangle(cornerRadius: 22, style: .continuous)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 22, style: .continuous)
                    .stroke(selected ? color : LidomTheme.hairline, lineWidth: selected ? 2 : 1)
            )
        }
        .buttonStyle(.plain)
    }
}
