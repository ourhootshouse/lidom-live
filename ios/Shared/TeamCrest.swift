import SwiftUI

struct TeamCrest: View {
    let abbreviation: String
    var teamId: Int? = nil
    var colorHex: String = "#334155"
    var size: CGFloat = 36

    private var resolvedTeamId: Int? {
        if let teamId {
            return teamId
        }
        return TeamPalette.identity(abbreviation: abbreviation)?.id
    }

    private var fill: Color {
        if let resolvedTeamId {
            return TeamPalette.color(id: resolvedTeamId, fallbackHex: colorHex)
        }
        return TeamPalette.color(abbreviation: abbreviation, fallbackHex: colorHex)
    }

    private var mark: String {
        if let resolvedTeamId, let identity = TeamPalette.identity(id: resolvedTeamId) {
            return identity.abbreviation
        }
        return TeamPalette.identity(abbreviation: abbreviation)?.abbreviation ?? abbreviation
    }

    private var bundledLogoName: String? {
        guard let resolvedTeamId, TeamPalette.identity(id: resolvedTeamId) != nil else {
            return nil
        }
        return "team-\(resolvedTeamId)"
    }

    private var accessibilityName: String {
        if let resolvedTeamId, let identity = TeamPalette.identity(id: resolvedTeamId) {
            return identity.name
        }
        return TeamPalette.identity(abbreviation: abbreviation)?.name ?? mark
    }

    var body: some View {
        Group {
            if let bundledLogoName {
                officialLogo(bundledLogoName)
            } else {
                monogram
            }
        }
        .frame(width: size, height: size)
        .accessibilityLabel(accessibilityName)
    }

    private func officialLogo(_ name: String) -> some View {
        ZStack {
            Circle()
                .fill(Color(hex: "#121826"))
            Image(name)
                .resizable()
                .scaledToFit()
                .padding(size * 0.04)
        }
        .clipShape(Circle())
        .overlay(
            Circle()
                .strokeBorder(Color.white.opacity(0.22), lineWidth: max(0.8, size * 0.035))
        )
        .overlay(
            Circle()
                .strokeBorder(Color.black.opacity(0.18), lineWidth: max(0.5, size * 0.018))
                .padding(size * 0.045)
        )
        .shadow(color: Color.black.opacity(0.28), radius: size * 0.10, y: size * 0.03)
    }

    private var monogram: some View {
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
        .shadow(color: fill.opacity(0.35), radius: size * 0.12, y: size * 0.04)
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
