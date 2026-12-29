import Foundation

struct Team: Codable, Identifiable, Hashable {
    let id: Int
    let mlbTeamId: Int?
    let name: String
    let shortName: String
    let abbreviation: String
    let locationName: String?
    let stadium: String?
    let primaryColor: String
    let secondaryColor: String
    let accentColor: String?
}

struct TeamsResponse: Codable {
    let season: String
    let teams: [Team]
}

struct ProbablePitcher: Codable, Hashable {
    let id: Int
    let fullName: String
}

struct LinescoreInning: Codable, Hashable {
    let num: Int
    let away: Int?
    let home: Int?
}

struct SideTotals: Codable, Hashable {
    let runs: Int
    let hits: Int
    let errors: Int
}

struct LinescoreState: Codable, Hashable {
    let currentInning: Int?
    let currentInningOrdinal: String?
    let inningState: String?
    let isTopInning: Bool?
    let outs: Int?
    let balls: Int?
    let strikes: Int?
    let onFirst: Bool
    let onSecond: Bool
    let onThird: Bool
    let scheduledInnings: Int
    let innings: [LinescoreInning]
    let away: SideTotals
    let home: SideTotals
}

struct ScoreTeam: Codable, Hashable {
    let id: Int
    let name: String
    let shortName: String
    let abbreviation: String
    let primaryColor: String
    let secondaryColor: String
    let score: Int?
    let probablePitcher: ProbablePitcher?
}

struct ScoreGame: Codable, Identifiable, Hashable {
    var id: Int { gamePk }
    let gamePk: Int
    let gameType: String
    let gameTypeLabel: String
    let status: String
    let abstractState: String
    let detailedState: String
    let startTime: String
    let officialDate: String
    let venue: String?
    let seriesDescription: String?
    let away: ScoreTeam
    let home: ScoreTeam
    let linescore: LinescoreState?

    var isLive: Bool { abstractState == "Live" }
    var isFinal: Bool { abstractState == "Final" }
}

struct ScoresResponse: Codable {
    let date: String
    let live: Bool
    let games: [ScoreGame]
}

struct BoxscoreBatter: Codable, Identifiable, Hashable {
    let id: Int
    let name: String
    let jerseyNumber: String?
    let position: String?
    let battingOrder: String?
    let summary: String?
    let atBats: Int
    let runs: Int
    let hits: Int
    let rbi: Int
    let walks: Int
    let strikeouts: Int
    let avg: String?
    var hasMlbExperience: Bool? = nil
    var mlbDebutDate: String? = nil
    var mlbDebutYear: Int? = nil
    var mlbOrg: String? = nil
    var mlbOrgAbbrev: String? = nil
}

struct BoxscorePitcher: Codable, Identifiable, Hashable {
    let id: Int
    let name: String
    let jerseyNumber: String?
    let summary: String?
    let inningsPitched: String
    let hits: Int
    let runs: Int
    let earnedRuns: Int
    let walks: Int
    let strikeouts: Int
    let era: String?
    let pitches: Int?
    var hasMlbExperience: Bool? = nil
    var mlbDebutDate: String? = nil
    var mlbDebutYear: Int? = nil
    var mlbOrg: String? = nil
    var mlbOrgAbbrev: String? = nil
}

struct TeamSummary: Codable, Hashable {
    let id: Int
    let name: String
    let shortName: String
    let abbreviation: String
    let primaryColor: String
    let secondaryColor: String
}

struct BattingTotals: Codable, Hashable {
    let runs: Int
    let hits: Int
    let rbi: Int
    let walks: Int
    let strikeouts: Int
    let avg: String?
}

struct PitchingTotals: Codable, Hashable {
    let inningsPitched: String
    let hits: Int
    let runs: Int
    let earnedRuns: Int
    let walks: Int
    let strikeouts: Int
    let era: String?
}

struct BoxscoreTeam: Codable, Hashable {
    let team: TeamSummary
    let batting: [BoxscoreBatter]
    let pitching: [BoxscorePitcher]
    let battingTotals: BattingTotals
    let pitchingTotals: PitchingTotals
}

struct BoxscorePair: Codable, Hashable {
    let away: BoxscoreTeam
    let home: BoxscoreTeam
}

struct PlayByPlayItem: Codable, Identifiable, Hashable {
    var id: Int { atBatIndex }
    let atBatIndex: Int
    let inning: Int
    let halfInning: String
    let isTopInning: Bool
    let event: String?
    let description: String
    let isScoringPlay: Bool
    let awayScore: Int
    let homeScore: Int
    let outs: Int?
    let batter: String?
    let pitcher: String?
}

struct DetailSide: Codable, Hashable {
    let id: Int
    let name: String
    let shortName: String
    let abbreviation: String
    let primaryColor: String
    let secondaryColor: String
    let score: Int?
}

struct GameDetail: Codable, Hashable {
    let gamePk: Int
    let gameType: String
    let gameTypeLabel: String
    let status: String
    let abstractState: String
    let detailedState: String
    let startTime: String?
    let officialDate: String?
    let venue: String?
    let away: DetailSide
    let home: DetailSide
    let linescore: LinescoreState?
    let boxscore: BoxscorePair?
    let plays: [PlayByPlayItem]
    let lastPlay: String?
}

struct StandingRow: Codable, Identifiable, Hashable {
    var id: Int { teamId }
    let rank: Int
    let teamId: Int
    let name: String
    let shortName: String
    let abbreviation: String
    let wins: Int
    let losses: Int
    let pct: String
    let gamesBack: String
    let lastTen: String
    let streak: String
    let runDifferential: Int
    let runsScored: Int
    let runsAllowed: Int
    let gamesPlayed: Int
}

struct StandingsResponse: Codable {
    let season: String
    let regularSeason: [StandingRow]
    let roundRobin: [StandingRow]
    let roundRobinSource: String
}

struct ScheduleResponse: Codable {
    let startDate: String
    let endDate: String
    let teamId: Int?
    let games: [ScoreGame]
}

struct RosterPlayer: Codable, Identifiable, Hashable {
    let id: Int
    let fullName: String
    let jerseyNumber: String?
    let position: String
    let positionName: String
    let positionType: String
    let group: String
    let status: String?
    var hasMlbExperience: Bool? = nil
    var mlbDebutDate: String? = nil
    var mlbDebutYear: Int? = nil
    var mlbOrg: String? = nil
    var mlbOrgAbbrev: String? = nil
}

struct RosterGroup: Codable, Hashable {
    let name: String
    let players: [RosterPlayer]
}

struct RosterResponse: Codable {
    let teamId: Int
    let season: String
    let team: TeamSummary
    var mlbCount: Int? = nil
    let groups: [RosterGroup]
}

struct GameComment: Codable, Identifiable, Hashable {
    let id: Int
    let gamePk: Int
    let nickname: String
    let teamId: Int?
    let body: String
    let createdAt: String
    var reactions: [String: Int]
    var viewerReactions: [String]

    enum CodingKeys: String, CodingKey {
        case id, gamePk, nickname, teamId, body, createdAt, reactions, viewerReactions
    }

    init(
        id: Int,
        gamePk: Int,
        nickname: String,
        teamId: Int?,
        body: String,
        createdAt: String,
        reactions: [String: Int] = [:],
        viewerReactions: [String] = []
    ) {
        self.id = id
        self.gamePk = gamePk
        self.nickname = nickname
        self.teamId = teamId
        self.body = body
        self.createdAt = createdAt
        self.reactions = reactions
        self.viewerReactions = viewerReactions
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(Int.self, forKey: .id)
        gamePk = try c.decode(Int.self, forKey: .gamePk)
        nickname = try c.decode(String.self, forKey: .nickname)
        teamId = try c.decodeIfPresent(Int.self, forKey: .teamId)
        body = try c.decode(String.self, forKey: .body)
        createdAt = try c.decode(String.self, forKey: .createdAt)
        reactions = try c.decodeIfPresent([String: Int].self, forKey: .reactions) ?? [:]
        viewerReactions = try c.decodeIfPresent([String].self, forKey: .viewerReactions) ?? []
    }
}

struct HumanCheckChallenge: Codable, Hashable {
    let challengeId: String
    let promptEn: String
    let promptEs: String
    let token: String
}

struct ToggleReactionResponse: Codable {
    let ok: Bool
    let commentId: Int
    let reactions: [String: Int]
    let viewerReactions: [String]
}

struct GameCommentsResponse: Codable {
    let gamePk: Int
    let comments: [GameComment]
}

struct PostCommentResponse: Codable {
    let ok: Bool
    let comment: GameComment
}

struct PickemPick: Codable, Identifiable, Hashable {
    var id: String { "\(deviceId)-\(gamePk)" }
    let deviceId: String
    let nickname: String
    let gamePk: Int
    let gameDate: String
    let pickedTeamId: Int
    let result: String?
    let createdAt: String
    let updatedAt: String
}

struct PickemStats: Codable, Hashable {
    let wins: Int
    let losses: Int
    let pending: Int
    let winPct: Double
    let streak: Int
}

struct PickemLeaderboardEntry: Codable, Identifiable, Hashable {
    var id: Int { rank }
    let rank: Int
    let nickname: String
    let wins: Int
    let losses: Int
    let winPct: Double
    let streak: Int
}

struct PickemResponse: Codable {
    let date: String
    let picks: [PickemPick]
    let stats: PickemStats
    let leaderboard: [PickemLeaderboardEntry]
}

struct SubmitPickResponse: Codable {
    let ok: Bool
    let pick: PickemPick
    let stats: PickemStats
}

struct MlbWatchPlayer: Codable, Identifiable, Hashable {
    let id: Int
    let fullName: String
    let jerseyNumber: String?
    let position: String
    let positionName: String
    let positionType: String
    let group: String
    let status: String?
    var hasMlbExperience: Bool? = nil
    var mlbDebutDate: String? = nil
    var mlbDebutYear: Int? = nil
    var mlbOrg: String? = nil
    var mlbOrgAbbrev: String? = nil
    let teamId: Int
    let teamAbbreviation: String
    let teamShortName: String
    let teamColor: String
}

struct MlbWatchResponse: Codable {
    let season: String
    let teamId: Int?
    let total: Int
    let players: [MlbWatchPlayer]
}

enum DateFormatting {
    static let astTimeZone = TimeZone(identifier: "America/Santo_Domingo") ?? .current

    static var astCalendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = astTimeZone
        return calendar
    }

    static let isoDay: DateFormatter = {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(identifier: "America/Santo_Domingo")
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter
    }()

    static func parseISO(_ value: String) -> Date? {
        let withFraction = ISO8601DateFormatter()
        withFraction.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = withFraction.date(from: value) { return date }
        let basic = ISO8601DateFormatter()
        basic.formatOptions = [.withInternetDateTime]
        return basic.date(from: value)
    }

    static func localTime(_ iso: String) -> String {
        guard let date = parseISO(iso) else { return iso }
        let formatter = DateFormatter()
        formatter.locale = L10n.language.locale
        formatter.timeStyle = .short
        formatter.dateStyle = .none
        return formatter.string(from: date)
    }

    static func todayAST() -> String {
        isoDay.string(from: Date())
    }

    static func mediumDate(_ isoDayValue: String) -> String {
        guard let date = isoDay.date(from: isoDayValue) else { return isoDayValue }
        let formatter = DateFormatter()
        formatter.calendar = astCalendar
        formatter.timeZone = astTimeZone
        formatter.locale = L10n.language.locale
        formatter.dateFormat = "EEE, MMM d"
        return formatter.string(from: date)
    }

    static func countdown(to iso: String) -> String? {
        guard let date = parseISO(iso) else { return nil }
        let interval = date.timeIntervalSinceNow
        guard interval > 0 else { return nil }
        let hours = Int(interval) / 3600
        let minutes = (Int(interval) % 3600) / 60
        if hours >= 24 {
            let days = hours / 24
            return L10n.startsInDays(days)
        }
        if hours > 0 {
            return L10n.startsInHoursMinutes(hours: hours, minutes: minutes)
        }
        return L10n.startsInMinutes(max(minutes, 1))
    }
}

struct GameRoute: Hashable {
    let gamePk: Int
}

struct TeamRoute: Hashable {
    let teamId: Int
}

extension ScoreGame {
    var winnerIsAway: Bool? {
        guard isFinal, let awayScore = away.score, let homeScore = home.score, awayScore != homeScore else { return nil }
        return awayScore > homeScore
    }

    func involves(teamId: Int) -> Bool {
        away.id == teamId || home.id == teamId
    }
}


// MARK: - User Accounts & Auth

struct AuthUser: Codable, Equatable, Identifiable {
    let id: String
    let username: String
    let email: String?
    let hasApple: Bool
    let favoriteTeamId: Int?
    let createdAt: String
}

struct AuthSessionResponse: Codable {
    let ok: Bool
    let user: AuthUser
    let sessionToken: String
    let needsUsername: Bool?
}

struct AuthMeResponse: Codable {
    let user: AuthUser
}

struct AuthUpdateResponse: Codable {
    let ok: Bool
    let user: AuthUser
}

struct UsernameAvailabilityResponse: Codable {
    let available: Bool
    let username: String?
    let reason: String?
}

struct NewsItem: Codable, Identifiable, Hashable {
    let id: String
    let kind: String
    let title: String
    let snippet: String
    let source: String
    let url: String?
    let publishedAt: String
    let teamIds: [Int]
    let isLeague: Bool
    let category: String
    let imageUrl: String?

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decode(String.self, forKey: .id)
        kind = try container.decode(String.self, forKey: .kind)
        title = NewsContent.decodeHTMLEntities(try container.decode(String.self, forKey: .title))
        snippet = NewsContent.decodeHTMLEntities(try container.decode(String.self, forKey: .snippet))
        source = try container.decode(String.self, forKey: .source)
        url = try container.decodeIfPresent(String.self, forKey: .url)
        publishedAt = try container.decode(String.self, forKey: .publishedAt)
        teamIds = try container.decode([Int].self, forKey: .teamIds)
        isLeague = try container.decode(Bool.self, forKey: .isLeague)
        category = try container.decode(String.self, forKey: .category)
        imageUrl = try container.decodeIfPresent(String.self, forKey: .imageUrl)
    }
}

struct NewsResponse: Codable {
    let items: [NewsItem]
    let nextCursor: String?
    let total: Int
}
