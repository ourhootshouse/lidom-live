import SwiftUI
import UIKit

/// Original letter-acronym badge in team colors. No official team crests are bundled or loaded.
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

    private var identity: TeamIdentity? {
        if let resolvedTeamId, let byId = TeamPalette.identity(id: resolvedTeamId) {
            return byId
        }
        return TeamPalette.identity(abbreviation: abbreviation)
    }

    private var style: TeamBadgeStyle {
        if let identity, let known = TeamBadgeStyle.known(id: identity.id) {
            return known
        }
        return TeamBadgeStyle.fallback(primaryHex: colorHex)
    }

    private var mark: String {
        (identity?.abbreviation ?? abbreviation).uppercased()
    }

    private var accessibilityName: String {
        identity?.name ?? mark
    }

    private var outerRingWidth: CGFloat { max(1, size * 0.045) }
    private var innerRingWidth: CGFloat { max(0.5, size * 0.018) }

    var body: some View {
        ZStack {
            Circle()
                .fill(
                    LinearGradient(
                        colors: [style.primary.lightened(0.14), style.primary, style.primary.darkened(0.18)],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )
            // Soft top highlight for a glossy, sports-native finish.
            Circle()
                .fill(
                    LinearGradient(
                        colors: [Color.white.opacity(0.28), Color.white.opacity(0)],
                        startPoint: .top,
                        endPoint: .center
                    )
                )
                .padding(size * 0.06)
            // Outer accent ring.
            Circle()
                .strokeBorder(style.ring, lineWidth: outerRingWidth)
                .padding(size * 0.025)
            // Crisp inner highlight.
            Circle()
                .strokeBorder(Color.white.opacity(style.lightRing ? 0.55 : 0.35), lineWidth: innerRingWidth)
                .padding(size * 0.025 + outerRingWidth + size * 0.02)
            Text(mark)
                .font(.system(size: size * 0.34, weight: .black, design: .rounded))
                .fontWidth(.condensed)
                .tracking(size * 0.005)
                .foregroundStyle(style.text)
                .shadow(color: style.textShadow, radius: size * 0.02, y: size * 0.012)
                .minimumScaleFactor(0.4)
                .lineLimit(1)
                .padding(.horizontal, size * 0.17)
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .shadow(color: Color.black.opacity(0.28), radius: size * 0.10, y: size * 0.03)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilityName)
    }
}

struct TeamBadgeStyle {
    let primary: Color
    let text: Color
    let ring: Color
    let lightRing: Bool

    var textShadow: Color {
        // Dark text on a light badge gets no shadow; white text gets a subtle dark one.
        lightText ? Color.black.opacity(0.25) : Color.clear
    }

    private let lightText: Bool

    init(primaryHex: String, textHex: String, ringHex: String, lightRing: Bool) {
        self.primary = Color(hex: primaryHex)
        self.text = Color(hex: textHex)
        self.ring = Color(hex: ringHex)
        self.lightRing = lightRing
        self.lightText = textHex.uppercased() != "#111111"
    }

    static func known(id: Int) -> TeamBadgeStyle? {
        switch id {
        case 667: // Águilas Cibaeñas
            return TeamBadgeStyle(primaryHex: "#F5B700", textHex: "#111111", ringHex: "#111111", lightRing: false)
        case 668: // Toros del Este
            return TeamBadgeStyle(primaryHex: "#F26522", textHex: "#FFFFFF", ringHex: "#1A1A1A", lightRing: false)
        case 669: // Estrellas Orientales
            return TeamBadgeStyle(primaryHex: "#00853E", textHex: "#FFFFFF", ringHex: "#C9F2D8", lightRing: true)
        case 670: // Gigantes del Cibao
            return TeamBadgeStyle(primaryHex: "#8C1D40", textHex: "#FFFFFF", ringHex: "#E5C158", lightRing: true)
        case 671: // Leones del Escogido
            return TeamBadgeStyle(primaryHex: "#CE1126", textHex: "#FFFFFF", ringHex: "#FFFFFF", lightRing: true)
        case 672: // Tigres del Licey
            return TeamBadgeStyle(primaryHex: "#0046AD", textHex: "#FFFFFF", ringHex: "#A9D4FF", lightRing: true)
        default:
            return nil
        }
    }

    static func fallback(primaryHex: String) -> TeamBadgeStyle {
        let primary = Color(hex: primaryHex)
        let dark = primary.isLight
        return TeamBadgeStyle(
            primaryHex: primaryHex,
            textHex: dark ? "#111111" : "#FFFFFF",
            ringHex: dark ? "#111111" : "#FFFFFF",
            lightRing: !dark
        )
    }
}

private extension Color {
    func lightened(_ amount: Double) -> Color { mixed(with: .white, amount: amount) }
    func darkened(_ amount: Double) -> Color { mixed(with: .black, amount: amount) }

    private func mixed(with other: Color, amount: Double) -> Color {
        let a = UIColor(self)
        let b = UIColor(other)
        var r1: CGFloat = 0, g1: CGFloat = 0, b1: CGFloat = 0, a1: CGFloat = 0
        var r2: CGFloat = 0, g2: CGFloat = 0, b2: CGFloat = 0, a2: CGFloat = 0
        guard a.getRed(&r1, green: &g1, blue: &b1, alpha: &a1),
              b.getRed(&r2, green: &g2, blue: &b2, alpha: &a2) else { return self }
        let t = CGFloat(amount)
        return Color(
            red: Double(r1 + (r2 - r1) * t),
            green: Double(g1 + (g2 - g1) * t),
            blue: Double(b1 + (b2 - b1) * t)
        )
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
