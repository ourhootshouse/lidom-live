import ActivityKit
import Foundation

struct LidomGameAttributes: ActivityAttributes {
    static let previewGamePk = -999_001
    public struct ContentState: Codable, Hashable {
        var awayScore: Int
        var homeScore: Int
        var status: String
        var inning: Int
        var isTopInning: Bool
        var outs: Int
        var balls: Int
        var strikes: Int
        var onFirst: Bool
        var onSecond: Bool
        var onThird: Bool
        var batterName: String?
        var pitcherName: String?
        var lastPlay: String?
        var language: String
        var updatedAt: Date

        init(
            awayScore: Int,
            homeScore: Int,
            status: String,
            inning: Int,
            isTopInning: Bool,
            outs: Int,
            balls: Int = 0,
            strikes: Int = 0,
            onFirst: Bool,
            onSecond: Bool,
            onThird: Bool,
            batterName: String? = nil,
            pitcherName: String? = nil,
            lastPlay: String? = nil,
            language: String = "es",
            updatedAt: Date = Date()
        ) {
            self.awayScore = awayScore
            self.homeScore = homeScore
            self.status = status
            self.inning = inning
            self.isTopInning = isTopInning
            self.outs = outs
            self.balls = balls
            self.strikes = strikes
            self.onFirst = onFirst
            self.onSecond = onSecond
            self.onThird = onThird
            self.batterName = batterName
            self.pitcherName = pitcherName
            self.lastPlay = lastPlay
            self.language = language
            self.updatedAt = updatedAt
        }

        enum CodingKeys: String, CodingKey {
            case awayScore, homeScore, status, inning, isTopInning, outs, balls, strikes
            case onFirst, onSecond, onThird, batterName, pitcherName, lastPlay, language, updatedAt
        }

        public init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            awayScore = try c.decodeIfPresent(Int.self, forKey: .awayScore) ?? 0
            homeScore = try c.decodeIfPresent(Int.self, forKey: .homeScore) ?? 0
            status = try c.decodeIfPresent(String.self, forKey: .status) ?? "live"
            inning = try c.decodeIfPresent(Int.self, forKey: .inning) ?? 0
            isTopInning = try c.decodeIfPresent(Bool.self, forKey: .isTopInning) ?? true
            outs = try c.decodeIfPresent(Int.self, forKey: .outs) ?? 0
            balls = try c.decodeIfPresent(Int.self, forKey: .balls) ?? 0
            strikes = try c.decodeIfPresent(Int.self, forKey: .strikes) ?? 0
            onFirst = try c.decodeIfPresent(Bool.self, forKey: .onFirst) ?? false
            onSecond = try c.decodeIfPresent(Bool.self, forKey: .onSecond) ?? false
            onThird = try c.decodeIfPresent(Bool.self, forKey: .onThird) ?? false
            batterName = try c.decodeIfPresent(String.self, forKey: .batterName)
            pitcherName = try c.decodeIfPresent(String.self, forKey: .pitcherName)
            lastPlay = try c.decodeIfPresent(String.self, forKey: .lastPlay)
            language = try c.decodeIfPresent(String.self, forKey: .language) ?? "es"
            if let seconds = try? c.decodeIfPresent(Double.self, forKey: .updatedAt) {
                updatedAt = Date(timeIntervalSince1970: seconds)
            } else if let date = try? c.decodeIfPresent(Date.self, forKey: .updatedAt) {
                updatedAt = date
            } else {
                updatedAt = Date()
            }
        }

        public func encode(to encoder: Encoder) throws {
            var c = encoder.container(keyedBy: CodingKeys.self)
            try c.encode(awayScore, forKey: .awayScore)
            try c.encode(homeScore, forKey: .homeScore)
            try c.encode(status, forKey: .status)
            try c.encode(inning, forKey: .inning)
            try c.encode(isTopInning, forKey: .isTopInning)
            try c.encode(outs, forKey: .outs)
            try c.encode(balls, forKey: .balls)
            try c.encode(strikes, forKey: .strikes)
            try c.encode(onFirst, forKey: .onFirst)
            try c.encode(onSecond, forKey: .onSecond)
            try c.encode(onThird, forKey: .onThird)
            try c.encodeIfPresent(batterName, forKey: .batterName)
            try c.encodeIfPresent(pitcherName, forKey: .pitcherName)
            try c.encodeIfPresent(lastPlay, forKey: .lastPlay)
            try c.encode(language, forKey: .language)
            try c.encode(updatedAt.timeIntervalSince1970, forKey: .updatedAt)
        }
    }

    var gamePk: Int
    var awayTeamId: Int
    var awayAbbrev: String
    var awayName: String
    var homeTeamId: Int
    var homeAbbrev: String
    var homeName: String
    var awayColorHex: String
    var homeColorHex: String
    // Static attributes survive server updates, which currently always send Spanish.
    var language: String? = nil
}
