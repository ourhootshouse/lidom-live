import Foundation

enum DominicanPlayCopy {
    static func isSpanish(_ language: String) -> Bool {
        language.lowercased().hasPrefix("es")
    }

    static func isLiveStatus(_ status: String) -> Bool {
        let s = status.lowercased()
        return s == "live" || s.contains("progress") || s.contains("vivo") || s.contains("warmup")
    }

    static func isFinalStatus(_ status: String) -> Bool {
        let s = status.lowercased()
        return s.contains("final") || s.contains("over") || s.contains("completed")
    }

    static func statusBadge(_ status: String, language: String) -> String {
        let es = isSpanish(language)
        if isLiveStatus(status) { return es ? "EN VIVO" : "LIVE" }
        if isFinalStatus(status) { return "FINAL" }
        return es ? "PREVIO" : "PREGAME"
    }

    static func inningPill(inning: Int, isTop: Bool, language: String) -> String {
        guard inning > 0 else { return isSpanish(language) ? "Previo" : "Pre" }
        if isSpanish(language) {
            return "\(isTop ? "▲" : "▼") \(inning)ª"
        }
        return "\(isTop ? "Top" : "Bot") \(englishOrdinal(inning))"
    }

    static func inningCompact(inning: Int, isTop: Bool, language: String) -> String {
        guard inning > 0 else { return "—" }
        return isSpanish(language) ? "\(isTop ? "▲" : "▼")\(inning)ª" : "\(isTop ? "▲" : "▼")\(inning)"
    }

    static func inningLong(inning: Int, isTop: Bool, language: String) -> String {
        guard inning > 0 else { return isSpanish(language) ? "Antes del juego" : "Pregame" }
        if isSpanish(language) {
            return "\(isTop ? "Alta" : "Baja") de la \(inning)ª"
        }
        return "\(isTop ? "Top" : "Bottom") of the \(englishOrdinal(inning))"
    }

    static func englishOrdinal(_ n: Int) -> String {
        let mod100 = n % 100
        if mod100 >= 11 && mod100 <= 13 { return "\(n)th" }
        switch n % 10 {
        case 1: return "\(n)st"
        case 2: return "\(n)nd"
        case 3: return "\(n)rd"
        default: return "\(n)th"
        }
    }

    static func shortName(_ fullName: String?) -> String? {
        guard let raw = fullName?.trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty else {
            return nil
        }
        let parts = raw.split(separator: " ")
        if parts.count >= 2, let first = parts.first?.first {
            return "\(first). \(parts.dropFirst().joined(separator: " "))"
        }
        return raw
    }

    static func matchupLine(pitcher: String?, batter: String?, language: String) -> String? {
        let p = shortName(pitcher)
        let b = shortName(batter)
        let pLabel = isSpanish(language) ? "L" : "P"
        switch (p, b) {
        case let (p?, b?): return "\(pLabel): \(p) · B: \(b)"
        case let (p?, nil): return "\(pLabel): \(p)"
        case let (nil, b?): return "B: \(b)"
        case (nil, nil): return nil
        }
    }

    static func localizePlay(_ raw: String?, language: String) -> String? {
        guard let text = raw?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else {
            return nil
        }
        guard isSpanish(language) else { return text }

        let lower = text.lowercased()
        // If already Dominican Spanish, return as-is.
        if lower.contains("ponche") || lower.contains("jonrón") || lower.contains("doble matanza") ||
            lower.contains("sencillo") || lower.contains("base por bolas") || lower.contains("impulsor") ||
            lower.contains("terreno") || lower.contains("elevado") {
            return text
        }

        if lower.contains("grounded into a double play") || lower.contains("double play") {
            return "Doble matanza — \(text)"
        }
        if lower.contains("homers") || lower.contains("home run") {
            return "Jonrón — \(text)"
        }
        if lower.contains("strikes out swinging") {
            return "Ponche tirándole — \(text)"
        }
        if lower.contains("called out on strikes") || lower.contains("strikes out") {
            return "Ponche — \(text)"
        }
        if lower.contains("walks") || lower.contains("base on balls") {
            return "Base por bolas — \(text)"
        }
        if lower.contains("singles") {
            return "Sencillo — \(text)"
        }
        if lower.contains("doubles") {
            return "Doble — \(text)"
        }
        if lower.contains("triples") {
            return "Triple — \(text)"
        }
        if lower.contains("sac fly") || lower.contains("sacrifice fly") {
            return "Elevado de sacrificio — \(text)"
        }
        if lower.contains("hit by pitch") {
            return "Pelotazo — \(text)"
        }
        if lower.contains("grounds out") {
            return "Rola de out — \(text)"
        }
        if lower.contains("flies out") || lower.contains("pops out") {
            return "Elevado de out — \(text)"
        }
        if lower.contains("lines out") {
            return "Línea de out — \(text)"
        }
        return text
    }

    static func previewStates(language: String) -> [LidomGameAttributes.ContentState] {
        let es = isSpanish(language)
        return [
            // Step 0: Tension in bottom 9th, 2 outs, 1st & 3rd, full count 3-2
            LidomGameAttributes.ContentState(
                awayScore: 4,
                homeScore: 3,
                status: "live",
                inning: 9,
                isTopInning: false,
                outs: 2,
                balls: 3,
                strikes: 2,
                onFirst: true,
                onSecond: false,
                onThird: true,
                batterName: "Junior Caminero",
                pitcherName: "Jairo Asencio",
                lastPlay: es
                    ? "Cuenta llena 3-2 con corredores en 1ª y 3ª en la baja de la 9ª"
                    : "Full count 3-2 with runners on 1st & 3rd in the bottom of the 9th",
                language: language,
                updatedAt: Date()
            ),
            // Step 1: Ponche tirándole
            LidomGameAttributes.ContentState(
                awayScore: 4,
                homeScore: 3,
                status: "live",
                inning: 9,
                isTopInning: false,
                outs: 1,
                balls: 1,
                strikes: 2,
                onFirst: true,
                onSecond: true,
                onThird: false,
                batterName: "Erik González",
                pitcherName: "Jairo Asencio",
                lastPlay: es
                    ? "Ponche tirándole a slider rompiente — 1 out en la 9ª"
                    : "Swinging strikeout on a breaking slider — 1 out in the 9th",
                language: language,
                updatedAt: Date()
            ),
            // Step 2: Sencillo impulsor ties the game
            LidomGameAttributes.ContentState(
                awayScore: 4,
                homeScore: 4,
                status: "live",
                inning: 9,
                isTopInning: false,
                outs: 2,
                balls: 2,
                strikes: 1,
                onFirst: true,
                onSecond: false,
                onThird: true,
                batterName: "Junior Caminero",
                pitcherName: "Jairo Asencio",
                lastPlay: es
                    ? "¡Sencillo impulsor al jardín central! Se empata el juego 4-4"
                    : "RBI single to center field! Game tied 4-4 in the 9th",
                language: language,
                updatedAt: Date()
            ),
            // Step 3: Walk-off HR
            LidomGameAttributes.ContentState(
                awayScore: 4,
                homeScore: 6,
                status: "live",
                inning: 9,
                isTopInning: false,
                outs: 2,
                balls: 0,
                strikes: 0,
                onFirst: false,
                onSecond: false,
                onThird: false,
                batterName: "Junior Caminero",
                pitcherName: "Jairo Asencio",
                lastPlay: es
                    ? "¡JONRÓN al jardín izquierdo para dejarlos en el terreno!"
                    : "WALK-OFF HOME RUN to left field! Escogido wins 6-4!",
                language: language,
                updatedAt: Date()
            ),
            // Step 4: Final
            LidomGameAttributes.ContentState(
                awayScore: 4,
                homeScore: 6,
                status: "final",
                inning: 9,
                isTopInning: false,
                outs: 3,
                balls: 0,
                strikes: 0,
                onFirst: false,
                onSecond: false,
                onThird: false,
                batterName: nil,
                pitcherName: nil,
                lastPlay: es
                    ? "Final en el Quisqueya: Escogido 6, Licey 4"
                    : "Final at Estadio Quisqueya: Escogido 6, Licey 4",
                language: language,
                updatedAt: Date()
            ),
        ]
    }
}
