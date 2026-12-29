import Foundation

enum NewsContent {
    static func articleURL(_ raw: String?) -> URL? {
        guard let raw else { return nil }
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty,
              let url = URL(string: trimmed),
              isWebURL(url) else { return nil }
        return url
    }

    static func isWebURL(_ url: URL) -> Bool {
        guard let scheme = url.scheme?.lowercased(),
              scheme == "http" || scheme == "https",
              let host = url.host,
              !host.isEmpty else { return false }
        return true
    }

    private static let entityRegex = try? NSRegularExpression(
        pattern: "&(#[xX][0-9a-fA-F]+|#[0-9]+|[A-Za-z][A-Za-z0-9]*);"
    )

    static func decodeHTMLEntities(_ input: String) -> String {
        var text = input
        // Some feeds double-encode entities. Limit the number of passes.
        for _ in 0..<2 {
            let decoded = decodeOnce(text)
            if decoded == text { break }
            text = decoded
        }
        return text
    }

    private static func decodeOnce(_ input: String) -> String {
        guard input.contains("&"), let regex = entityRegex else { return input }
        let source = input as NSString
        let matches = regex.matches(in: input, range: NSRange(location: 0, length: source.length))
        guard !matches.isEmpty else { return input }
        var result = ""
        var position = 0
        for match in matches {
            result += source.substring(with: NSRange(location: position, length: match.range.location - position))
            let original = source.substring(with: match.range)
            let code = source.substring(with: match.range(at: 1))
            result += replacement(for: code) ?? original
            position = NSMaxRange(match.range)
        }
        result += source.substring(from: position)
        return result
    }

    private static func replacement(for code: String) -> String? {
        guard code.hasPrefix("#") else { return namedEntities[code] }
        let digits: Substring
        let radix: Int
        let body = code.dropFirst()
        if body.hasPrefix("x") || body.hasPrefix("X") {
            digits = body.dropFirst()
            radix = 16
        } else {
            digits = body
            radix = 10
        }
        guard let value = UInt32(digits, radix: radix), value != 0 else { return nil }
        if let legacy = windows1252[value] {
            return String(legacy)
        }
        guard let scalar = Unicode.Scalar(value) else { return nil }
        if value == 160 { return " " }
        return String(scalar)
    }

    private static let windows1252: [UInt32: Character] = [
        128: "€", 130: "‚", 131: "ƒ", 132: "„", 133: "…", 134: "†", 135: "‡",
        136: "ˆ", 137: "‰", 138: "Š", 139: "‹", 140: "Œ", 142: "Ž", 145: "‘",
        146: "’", 147: "“", 148: "”", 149: "•", 150: "–", 151: "—", 152: "˜",
        153: "™", 154: "š", 155: "›", 156: "œ", 158: "ž", 159: "Ÿ"
    ]

    private static let namedEntities: [String: String] = [
        "amp": "&", "AMP": "&", "lt": "<", "LT": "<", "gt": ">", "GT": ">",
        "quot": "\"", "QUOT": "\"", "apos": "'", "nbsp": " ", "ensp": " ", "emsp": " ",
        "thinsp": " ", "percnt": "%",
        "mdash": "—", "ndash": "–", "ldquo": "“", "rdquo": "”", "lsquo": "‘",
        "rsquo": "’", "sbquo": "‚", "bdquo": "„", "hellip": "…", "laquo": "«",
        "raquo": "»", "lsaquo": "‹", "rsaquo": "›", "bull": "•", "middot": "·",
        "iexcl": "¡", "iquest": "¿", "copy": "©", "reg": "®", "trade": "™",
        "deg": "°", "euro": "€", "pound": "£", "cent": "¢", "yen": "¥",
        "ordf": "ª", "ordm": "º", "sect": "§", "para": "¶", "times": "×",
        "divide": "÷", "plusmn": "±", "frac12": "½", "frac14": "¼", "frac34": "¾",
        "sup1": "¹", "sup2": "²", "sup3": "³", "szlig": "ß",
        "aacute": "á", "eacute": "é", "iacute": "í", "oacute": "ó", "uacute": "ú",
        "Aacute": "Á", "Eacute": "É", "Iacute": "Í", "Oacute": "Ó", "Uacute": "Ú",
        "agrave": "à", "egrave": "è", "igrave": "ì", "ograve": "ò", "ugrave": "ù",
        "Agrave": "À", "Egrave": "È", "Igrave": "Ì", "Ograve": "Ò", "Ugrave": "Ù",
        "acirc": "â", "ecirc": "ê", "icirc": "î", "ocirc": "ô", "ucirc": "û",
        "Acirc": "Â", "Ecirc": "Ê", "Icirc": "Î", "Ocirc": "Ô", "Ucirc": "Û",
        "auml": "ä", "euml": "ë", "iuml": "ï", "ouml": "ö", "uuml": "ü",
        "Auml": "Ä", "Euml": "Ë", "Iuml": "Ï", "Ouml": "Ö", "Uuml": "Ü",
        "ntilde": "ñ", "Ntilde": "Ñ", "atilde": "ã", "otilde": "õ",
        "Atilde": "Ã", "Otilde": "Õ", "ccedil": "ç", "Ccedil": "Ç"
    ]
}
