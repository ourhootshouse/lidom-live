
extension L10n {
    static func pitcherName(_ name: String?) -> String {
        guard let name, !name.isEmpty, name != "TBD" else { return tbd }
        return name
    }

    static func pitchingSummary(_ summary: String) -> String {
        guard language == .spanish else { return summary }
        return summary.components(separatedBy: ", ").map { part in
            var pieces = part.components(separatedBy: " ")
            let index = pieces.count - 1
            switch pieces[index] {
            case "IP": pieces[index] = "EL"
            case "ER": pieces[index] = "CL"
            case "R": pieces[index] = "C"
            case "HR": pieces[index] = "HR"
            default: break
            }
            return pieces.joined(separator: " ")
        }.joined(separator: ", ")
    }
}
