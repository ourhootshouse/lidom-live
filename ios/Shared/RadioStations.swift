import Foundation

enum AudioSource: String, CaseIterable, Identifiable, Hashable {
    case narration
    case radio

    var id: String { rawValue }
}

enum VoiceSpeed: String, CaseIterable, Identifiable, Hashable {
    case slow
    case normal
    case fast

    var id: String { rawValue }

    var speechRate: Float {
        switch self {
        case .slow: return 0.42
        case .normal: return 0.50
        case .fast: return 0.58
        }
    }
}

enum AudioDetailLevel: String, CaseIterable, Identifiable, Hashable {
    case keyPlays
    case everyPitch

    var id: String { rawValue }
}

enum RadioOutletKind: String, Hashable {
    case radio
    case youtube
}

struct TeamRadioOutlet: Identifiable, Hashable {
    let id: String
    let name: String
    let frequency: String?
    let regionEs: String
    let regionEn: String
    let kind: RadioOutletKind
    /// Verified official station or team URL only. Nil when no official web player is verified.
    let urlString: String?

    var url: URL? {
        guard let urlString else { return nil }
        return URL(string: urlString)
    }

    func region(for language: AppLanguage) -> String {
        language == .english ? regionEn : regionEs
    }
}

/// Official LIDOM team radio affiliates and team YouTube channels.
/// Mirrored from web/src/radioStations.ts (version 2026.1).
/// Never embed raw Icecast/HLS stream URLs here — link only to official station or team pages.
enum RadioStations {
    static let version = "2026.1"

    static let outletsByTeam: [Int: [TeamRadioOutlet]] = [
        // Tigres del Licey
        672: [
            TeamRadioOutlet(
                id: "lic-independencia",
                name: "Independencia 93.3 FM",
                frequency: "93.3 FM",
                regionEs: "Santo Domingo y Este",
                regionEn: "Santo Domingo & East",
                kind: .radio,
                urlString: "https://telemicro.com.do/independencia-93-3/"
            ),
            TeamRadioOutlet(
                id: "lic-kebuena",
                name: "KeBuena 105.7 FM",
                frequency: "105.7 FM",
                regionEs: "Cibao",
                regionEn: "Cibao",
                kind: .radio,
                urlString: nil
            ),
            TeamRadioOutlet(
                id: "lic-sur",
                name: "Cadena Azul 103.9 FM",
                frequency: "103.9 FM",
                regionEs: "Región Sur",
                regionEn: "South Region",
                kind: .radio,
                urlString: nil
            ),
            TeamRadioOutlet(
                id: "lic-youtube",
                name: "LiceyTube (YouTube)",
                frequency: nil,
                regionEs: "Canal oficial",
                regionEn: "Official channel",
                kind: .youtube,
                urlString: "https://www.youtube.com/@TigresDelLicey1"
            ),
        ],
        // Leones del Escogido
        671: [
            TeamRadioOutlet(
                id: "esc-independencia",
                name: "Independencia 93.3 FM",
                frequency: "93.3 FM",
                regionEs: "Santo Domingo y Este",
                regionEn: "Santo Domingo & East",
                kind: .radio,
                urlString: "https://telemicro.com.do/independencia-93-3/"
            ),
            TeamRadioOutlet(
                id: "esc-youtube",
                name: "Escogido Baseball Club (YouTube)",
                frequency: nil,
                regionEs: "Canal oficial",
                regionEn: "Official channel",
                kind: .youtube,
                urlString: "https://www.youtube.com/@escogidotv"
            ),
        ],
        // Águilas Cibaeñas
        667: [
            TeamRadioOutlet(
                id: "agu-cdn",
                name: "CDN Radio 92.5 FM",
                frequency: "92.5 FM",
                regionEs: "Round Robin 2026 · Nacional",
                regionEn: "Round Robin 2026 · National",
                kind: .radio,
                urlString: "https://cdnradio.com.do/"
            ),
            TeamRadioOutlet(
                id: "agu-ffaa",
                name: "La Voz de las Fuerzas Armadas 88.7 FM",
                frequency: "88.7 FM",
                regionEs: "Santiago · Cadena Aguilucha",
                regionEn: "Santiago · Cadena Aguilucha",
                kind: .radio,
                urlString: nil
            ),
            TeamRadioOutlet(
                id: "agu-youtube",
                name: "Águilas Cibaeñas Oficial (YouTube)",
                frequency: nil,
                regionEs: "Canal oficial",
                regionEn: "Official channel",
                kind: .youtube,
                urlString: "https://www.youtube.com/@%C3%81guilasCibae%C3%B1asoficial"
            ),
        ],
        // Estrellas Orientales
        669: [
            TeamRadioOutlet(
                id: "est-la98",
                name: "La 98 FM",
                frequency: "98.7 FM",
                regionEs: "Emisora matriz · San Pedro de Macorís",
                regionEn: "Flagship · San Pedro de Macorís",
                kind: .radio,
                urlString: "https://la98fm.com/"
            ),
            TeamRadioOutlet(
                id: "est-dial",
                name: "Radio Dial 670 AM",
                frequency: "670 AM",
                regionEs: "San Pedro de Macorís y Este",
                regionEn: "San Pedro de Macorís & East",
                kind: .radio,
                urlString: nil
            ),
            TeamRadioOutlet(
                id: "est-ffaa",
                name: "La Voz de las Fuerzas Armadas 106.9 FM",
                frequency: "106.9 FM",
                regionEs: "Cobertura nacional",
                regionEn: "National coverage",
                kind: .radio,
                urlString: nil
            ),
            TeamRadioOutlet(
                id: "est-youtube",
                name: "Estrellas Baseball Club (YouTube)",
                frequency: nil,
                regionEs: "Canal oficial",
                regionEn: "Official channel",
                kind: .youtube,
                urlString: "https://www.youtube.com/@EstrellasBaseballClub"
            ),
        ],
        // Gigantes del Cibao
        670: [
            TeamRadioOutlet(
                id: "gig-cdn-sd",
                name: "CDN Radio 92.5 FM",
                frequency: "92.5 FM",
                regionEs: "Santo Domingo, Este y Sur",
                regionEn: "Santo Domingo, East & South",
                kind: .radio,
                urlString: "https://cdnradio.com.do/"
            ),
            TeamRadioOutlet(
                id: "gig-cdn-norte",
                name: "CDN Radio 89.7 FM",
                frequency: "89.7 FM",
                regionEs: "Zona Norte / Cibao",
                regionEn: "North / Cibao",
                kind: .radio,
                urlString: "https://cdnradio.com.do/"
            ),
            TeamRadioOutlet(
                id: "gig-cdn-pc",
                name: "CDN Radio 89.9 FM",
                frequency: "89.9 FM",
                regionEs: "Punta Cana",
                regionEn: "Punta Cana",
                kind: .radio,
                urlString: "https://cdnradio.com.do/"
            ),
            TeamRadioOutlet(
                id: "gig-youtube",
                name: "Gigantes del Cibao (YouTube)",
                frequency: nil,
                regionEs: "Canal oficial",
                regionEn: "Official channel",
                kind: .youtube,
                urlString: "https://www.youtube.com/c/GigantesCibao"
            ),
        ],
        // Toros del Este
        668: [
            TeamRadioOutlet(
                id: "tor-ffaa",
                name: "La Voz de las Fuerzas Armadas 107.5 FM",
                frequency: "107.5 FM",
                regionEs: "Cadena Naranja · Nacional",
                regionEn: "Cadena Naranja · National",
                kind: .radio,
                urlString: nil
            ),
            TeamRadioOutlet(
                id: "tor-ultra",
                name: "Ultra 93.7 FM",
                frequency: "93.7 FM",
                regionEs: "La Romana y Este",
                regionEn: "La Romana & East",
                kind: .radio,
                urlString: nil
            ),
            TeamRadioOutlet(
                id: "tor-youtube",
                name: "Toros del Este (YouTube)",
                frequency: nil,
                regionEs: "Canal oficial",
                regionEn: "Official channel",
                kind: .youtube,
                urlString: "https://www.youtube.com/@torosdeleste"
            ),
        ],
    ]

    static func outlets(for teamId: Int) -> [TeamRadioOutlet] {
        outletsByTeam[teamId] ?? []
    }
}
