import ActivityKit
import Foundation

struct LidomGameAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var awayScore: Int
        var homeScore: Int
        var inning: Int
        var isTopInning: Bool
        var outs: Int
        var onFirst: Bool
        var onSecond: Bool
        var onThird: Bool
        var status: String
        var lastPlay: String
    }

    var gamePk: Int
    var awayAbbr: String
    var homeAbbr: String
    var awayName: String
    var homeName: String
    var awayColorHex: String
    var homeColorHex: String
}
