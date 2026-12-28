import SwiftUI

enum LidomTheme {
    static let background = Color.adaptive(light: Color(hex: "#F3F5F9"), dark: Color(hex: "#0B0F17"))
    static let backgroundElevated = Color.adaptive(light: Color.white, dark: Color(hex: "#101624"))
    static let card = Color.adaptive(light: Color.white, dark: Color(hex: "#141B29"))
    static let cardAlt = Color.adaptive(light: Color(hex: "#E8EDF5"), dark: Color(hex: "#1B2434"))
    static let hairline = Color.adaptive(light: Color.black.opacity(0.08), dark: Color.white.opacity(0.08))
    static let text = Color.adaptive(light: Color(hex: "#0B1220"), dark: Color.white)
    static let muted = Color.adaptive(light: Color(hex: "#5B6578"), dark: Color.white.opacity(0.62))
    static let faint = Color.adaptive(light: Color(hex: "#8A93A5"), dark: Color.white.opacity(0.38))
    static let live = Color(hex: "#FF3B4A")
    static let accent = Color.adaptive(light: Color(hex: "#1D4ED8"), dark: Color(hex: "#7AA2FF"))
    static let win = Color.adaptive(light: Color(hex: "#0B1220"), dark: Color.white)
    static let loss = Color.adaptive(light: Color(hex: "#8A93A5"), dark: Color.white.opacity(0.42))
    static let positive = Color(hex: "#22C55E")
    static let warning = Color(hex: "#F59E0B")

    static let cardRadius: CGFloat = 22
    static let pillRadius: CGFloat = 999
}

struct GameTypeBadge: View {
    let label: String

    var body: some View {
        Text(L10n.gameTypeLabel(label).uppercased())
            .font(.caption2.weight(.bold))
            .tracking(0.6)
            .padding(.horizontal, 8)
            .padding(.vertical, 4)
            .background(LidomTheme.cardAlt, in: Capsule())
            .foregroundStyle(LidomTheme.muted)
    }
}

extension View {
    func lidomCard(radius: CGFloat = LidomTheme.cardRadius) -> some View {
        background(LidomTheme.card, in: RoundedRectangle(cornerRadius: radius, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: radius, style: .continuous)
                    .stroke(LidomTheme.hairline, lineWidth: 1)
            )
    }

    func lidomScreenBackground() -> some View {
        background(LidomTheme.background.ignoresSafeArea())
    }
}
