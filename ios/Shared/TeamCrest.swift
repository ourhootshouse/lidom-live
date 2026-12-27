import SwiftUI

struct TeamCrest: View {
    let abbreviation: String
    var teamId: Int? = nil
    var colorHex: String = "#334155"
    var size: CGFloat = 36

    private var fill: Color {
        if let teamId {
            return TeamPalette.color(id: teamId, fallbackHex: colorHex)
        }
        return TeamPalette.color(abbreviation: abbreviation, fallbackHex: colorHex)
    }

    private var mark: String {
        if let teamId, let identity = TeamPalette.identity(id: teamId) {
            return identity.abbreviation
        }
        return TeamPalette.identity(abbreviation: abbreviation)?.abbreviation ?? abbreviation
    }

    var body: some View {
        ZStack {
            Circle()
                .fill(
                    LinearGradient(
                        colors: [fill, fill.opacity(0.78)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
            Circle()
                .strokeBorder(Color.white.opacity(0.22), lineWidth: max(1, size * 0.04))
            Circle()
                .strokeBorder(Color.black.opacity(0.12), lineWidth: max(0.5, size * 0.02))
                .padding(size * 0.08)
            Text(mark)
                .font(.system(size: size * 0.30, weight: .heavy, design: .rounded))
                .foregroundStyle(fill.contrastingForeground)
                .minimumScaleFactor(0.6)
                .lineLimit(1)
        }
        .frame(width: size, height: size)
        .shadow(color: fill.opacity(0.35), radius: size * 0.12, y: size * 0.04)
        .accessibilityLabel(mark)
    }
}

struct TeamBadge: View {
    let abbreviation: String
    let colorHex: String
    var size: CGFloat = 36
    var teamId: Int? = nil

    var body: some View {
        TeamCrest(abbreviation: abbreviation, teamId: teamId, colorHex: colorHex, size: size)
    }
}
