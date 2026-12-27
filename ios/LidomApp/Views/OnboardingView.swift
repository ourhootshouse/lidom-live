import SwiftUI

struct OnboardingView: View {
    let teams: [Team]
    var onPick: (Team) -> Void

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Pick your LIDOM team")
                        .font(.largeTitle.bold())
                    Text("We’ll pin their live score, schedule, and alerts to the top of the app.")
                        .foregroundStyle(.secondary)
                    ForEach(teams) { team in
                        Button {
                            onPick(team)
                        } label: {
                            HStack(spacing: 14) {
                                TeamBadge(abbreviation: team.abbreviation, colorHex: team.primaryColor, size: 48)
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(team.name).font(.headline).foregroundStyle(.primary)
                                    Text(team.stadium ?? team.locationName ?? "")
                                        .font(.subheadline)
                                        .foregroundStyle(.secondary)
                                }
                                Spacer()
                                Image(systemName: "chevron.right")
                                    .foregroundStyle(.secondary)
                            }
                            .padding()
                            .background(Color(hex: team.primaryColor).opacity(0.12), in: RoundedRectangle(cornerRadius: 16))
                        }
                    }
                }
                .padding()
            }
            .navigationTitle("Pelota Invernal")
        }
    }
}
