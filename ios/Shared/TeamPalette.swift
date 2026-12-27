import SwiftUI

struct TeamIdentity: Hashable {
    let id: Int
    let abbreviation: String
    let shortName: String
    let name: String
    let primaryHex: String
    let secondaryHex: String

    var primary: Color { Color(hex: primaryHex) }
    var secondary: Color { Color(hex: secondaryHex) }
    var onPrimary: Color { primary.contrastingForeground }
}

enum TeamPalette {
    static let licey = TeamIdentity(
        id: 672, abbreviation: "LIC", shortName: "Licey", name: "Tigres del Licey",
        primaryHex: "#0033A0", secondaryHex: "#C8102E"
    )
    static let aguilas = TeamIdentity(
        id: 667, abbreviation: "AGU", shortName: "Águilas", name: "Águilas Cibaeñas",
        primaryHex: "#F5B700", secondaryHex: "#111111"
    )
    static let toros = TeamIdentity(
        id: 668, abbreviation: "TOR", shortName: "Toros", name: "Toros del Este",
        primaryHex: "#E85D04", secondaryHex: "#111111"
    )
    static let estrellas = TeamIdentity(
        id: 669, abbreviation: "EST", shortName: "Estrellas", name: "Estrellas Orientales",
        primaryHex: "#007A33", secondaryHex: "#F5C518"
    )
    static let gigantes = TeamIdentity(
        id: 670, abbreviation: "GIG", shortName: "Gigantes", name: "Gigantes del Cibao",
        primaryHex: "#8B1E2D", secondaryHex: "#F5B700"
    )
    static let escogido = TeamIdentity(
        id: 671, abbreviation: "ESC", shortName: "Escogido", name: "Leones del Escogido",
        primaryHex: "#C8102E", secondaryHex: "#0A2240"
    )

    static let all: [TeamIdentity] = [licey, aguilas, escogido, estrellas, gigantes, toros]

    static func identity(id: Int) -> TeamIdentity? {
        all.first { $0.id == id }
    }

    static func identity(abbreviation: String) -> TeamIdentity? {
        all.first { $0.abbreviation.caseInsensitiveCompare(abbreviation) == .orderedSame }
    }

    static func color(id: Int, fallbackHex: String) -> Color {
        identity(id: id)?.primary ?? Color(hex: fallbackHex)
    }

    static func color(abbreviation: String, fallbackHex: String) -> Color {
        identity(abbreviation: abbreviation)?.primary ?? Color(hex: fallbackHex)
    }

    static func hex(id: Int, fallback: String) -> String {
        identity(id: id)?.primaryHex ?? fallback
    }

    static func hex(abbreviation: String, fallback: String) -> String {
        identity(abbreviation: abbreviation)?.primaryHex ?? fallback
    }
}
