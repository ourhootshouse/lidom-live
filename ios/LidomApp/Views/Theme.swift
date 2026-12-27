import SwiftUI

enum LidomTheme {
    static let background = Color(hex: "#0B0F14")
    static let card = Color(hex: "#151B24")
    static let cardAlt = Color(hex: "#1C2430")
    static let text = Color.white
    static let muted = Color.white.opacity(0.62)
    static let live = Color(hex: "#E31837")
    static let accent = Color(hex: "#E32D2D")
}

struct TeamBadge: View {
    let abbreviation: String
    let colorHex: String
    var size: CGFloat = 36

    var body: some View {
        Text(abbreviation)
            .font(.system(size: size * 0.32, weight: .heavy, design: .rounded))
            .foregroundStyle(Color(hex: colorHex) == Color(hex: "#FFD100") ? Color.black : Color.white)
            .frame(width: size, height: size)
            .background(Color(hex: colorHex), in: Circle())
            .overlay(Circle().stroke(Color.white.opacity(0.15), lineWidth: 1))
    }
}

struct GameTypeBadge: View {
    let label: String

    var body: some View {
        Text(label.uppercased())
            .font(.caption2.weight(.bold))
            .padding(.horizontal, 8)
            .padding(.vertical, 4)
            .background(LidomTheme.cardAlt, in: Capsule())
            .foregroundStyle(LidomTheme.muted)
    }
}
