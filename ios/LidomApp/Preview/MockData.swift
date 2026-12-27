import Foundation

enum MockData {
    static let teams: [Team] = [
        Team(id: 672, mlbTeamId: 672, name: "Tigres del Licey", shortName: "Licey", abbreviation: "LIC", locationName: "Santo Domingo", stadium: "Estadio Quisqueya Juan Marichal", primaryColor: "#0033A0", secondaryColor: "#C8102E", accentColor: "#FFFFFF"),
        Team(id: 667, mlbTeamId: 667, name: "Águilas Cibaeñas", shortName: "Águilas", abbreviation: "AGU", locationName: "Santiago", stadium: "Estadio Cibao", primaryColor: "#F5B700", secondaryColor: "#111111", accentColor: "#111111"),
        Team(id: 668, mlbTeamId: 668, name: "Toros del Este", shortName: "Toros", abbreviation: "TOR", locationName: "La Romana", stadium: "Estadio Francisco A. Micheli", primaryColor: "#E85D04", secondaryColor: "#111111", accentColor: "#FFFFFF"),
        Team(id: 669, mlbTeamId: 669, name: "Estrellas Orientales", shortName: "Estrellas", abbreviation: "EST", locationName: "San Pedro de Macorís", stadium: "Estadio Tetelo Vargas", primaryColor: "#007A33", secondaryColor: "#FFFFFF", accentColor: "#F5C518"),
        Team(id: 670, mlbTeamId: 670, name: "Gigantes del Cibao", shortName: "Gigantes", abbreviation: "GIG", locationName: "San Francisco de Macorís", stadium: "Estadio Julián Javier", primaryColor: "#8B1E2D", secondaryColor: "#F5B700", accentColor: "#FFFFFF"),
        Team(id: 671, mlbTeamId: 671, name: "Leones del Escogido", shortName: "Escogido", abbreviation: "ESC", locationName: "Santo Domingo", stadium: "Estadio Quisqueya Juan Marichal", primaryColor: "#C8102E", secondaryColor: "#FFFFFF", accentColor: "#0A2240"),
    ]

    static func team(_ id: Int) -> Team {
        teams.first { $0.id == id } ?? teams[0]
    }

    static let liveGame = ScoreGame(
        gamePk: 876312,
        gameType: "L",
        gameTypeLabel: "Round Robin",
        status: "In Progress",
        abstractState: "Live",
        detailedState: "In Progress",
        startTime: "2026-12-28T00:05:00Z",
        officialDate: "2026-12-27",
        venue: "Estadio Quisqueya Juan Marichal",
        seriesDescription: "LIDOM Round Robin",
        away: ScoreTeam(id: 671, name: "Leones del Escogido", shortName: "Escogido", abbreviation: "ESC", primaryColor: "#C8102E", secondaryColor: "#FFFFFF", score: 3, probablePitcher: ProbablePitcher(id: 1, fullName: "Raul Valdes")),
        home: ScoreTeam(id: 672, name: "Tigres del Licey", shortName: "Licey", abbreviation: "LIC", primaryColor: "#0033A0", secondaryColor: "#C8102E", score: 2, probablePitcher: ProbablePitcher(id: 2, fullName: "Cesar Valdez")),
        linescore: LinescoreState(
            currentInning: 7,
            currentInningOrdinal: "7th",
            inningState: "Bottom",
            isTopInning: false,
            outs: 1,
            balls: 2,
            strikes: 1,
            onFirst: true,
            onSecond: false,
            onThird: true,
            scheduledInnings: 9,
            innings: [
                LinescoreInning(num: 1, away: 0, home: 1),
                LinescoreInning(num: 2, away: 2, home: 0),
                LinescoreInning(num: 3, away: 0, home: 0),
                LinescoreInning(num: 4, away: 1, home: 0),
                LinescoreInning(num: 5, away: 0, home: 1),
                LinescoreInning(num: 6, away: 0, home: 0),
                LinescoreInning(num: 7, away: 0, home: nil),
            ],
            away: SideTotals(runs: 3, hits: 7, errors: 0),
            home: SideTotals(runs: 2, hits: 6, errors: 1)
        )
    )

    static let upcomingGame = ScoreGame(
        gamePk: 876321,
        gameType: "L",
        gameTypeLabel: "Round Robin",
        status: "Scheduled",
        abstractState: "Preview",
        detailedState: "Scheduled",
        startTime: "2026-12-27T21:00:00Z",
        officialDate: "2026-12-27",
        venue: "Estadio Tetelo Vargas",
        seriesDescription: "LIDOM Round Robin",
        away: ScoreTeam(id: 667, name: "Águilas Cibaeñas", shortName: "Águilas", abbreviation: "AGU", primaryColor: "#F5B700", secondaryColor: "#111111", score: nil, probablePitcher: ProbablePitcher(id: 3, fullName: "TBD")),
        home: ScoreTeam(id: 669, name: "Estrellas Orientales", shortName: "Estrellas", abbreviation: "EST", primaryColor: "#007A33", secondaryColor: "#FFFFFF", score: nil, probablePitcher: nil),
        linescore: nil
    )

    static let games = [liveGame, upcomingGame]

    static let standings = StandingsResponse(
        season: "2026",
        regularSeason: [
            StandingRow(rank: 1, teamId: 669, name: "Estrellas Orientales", shortName: "Estrellas", abbreviation: "EST", wins: 30, losses: 20, pct: ".600", gamesBack: "-", lastTen: "6-4", streak: "W1", runDifferential: 37, runsScored: 287, runsAllowed: 250, gamesPlayed: 50),
            StandingRow(rank: 2, teamId: 671, name: "Leones del Escogido", shortName: "Escogido", abbreviation: "ESC", wins: 27, losses: 23, pct: ".540", gamesBack: "3.0", lastTen: "6-4", streak: "L1", runDifferential: -6, runsScored: 267, runsAllowed: 273, gamesPlayed: 50),
            StandingRow(rank: 3, teamId: 672, name: "Tigres del Licey", shortName: "Licey", abbreviation: "LIC", wins: 27, losses: 23, pct: ".540", gamesBack: "3.0", lastTen: "5-5", streak: "W3", runDifferential: 28, runsScored: 260, runsAllowed: 232, gamesPlayed: 50),
            StandingRow(rank: 4, teamId: 667, name: "Águilas Cibaeñas", shortName: "Águilas", abbreviation: "AGU", wins: 24, losses: 26, pct: ".480", gamesBack: "6.0", lastTen: "6-4", streak: "L2", runDifferential: 17, runsScored: 253, runsAllowed: 236, gamesPlayed: 50),
            StandingRow(rank: 5, teamId: 670, name: "Gigantes del Cibao", shortName: "Gigantes", abbreviation: "GIG", wins: 22, losses: 28, pct: ".440", gamesBack: "8.0", lastTen: "2-8", streak: "L2", runDifferential: -46, runsScored: 267, runsAllowed: 313, gamesPlayed: 50),
            StandingRow(rank: 6, teamId: 668, name: "Toros del Este", shortName: "Toros", abbreviation: "TOR", wins: 20, losses: 30, pct: ".400", gamesBack: "10.0", lastTen: "5-5", streak: "W2", runDifferential: -30, runsScored: 268, runsAllowed: 298, gamesPlayed: 50),
        ],
        roundRobin: [
            StandingRow(rank: 1, teamId: 671, name: "Leones del Escogido", shortName: "Escogido", abbreviation: "ESC", wins: 0, losses: 0, pct: ".000", gamesBack: "-", lastTen: "-", streak: "-", runDifferential: 0, runsScored: 0, runsAllowed: 0, gamesPlayed: 0),
            StandingRow(rank: 2, teamId: 672, name: "Tigres del Licey", shortName: "Licey", abbreviation: "LIC", wins: 0, losses: 0, pct: ".000", gamesBack: "-", lastTen: "-", streak: "-", runDifferential: 0, runsScored: 0, runsAllowed: 0, gamesPlayed: 0),
            StandingRow(rank: 3, teamId: 667, name: "Águilas Cibaeñas", shortName: "Águilas", abbreviation: "AGU", wins: 0, losses: 0, pct: ".000", gamesBack: "-", lastTen: "-", streak: "-", runDifferential: 0, runsScored: 0, runsAllowed: 0, gamesPlayed: 0),
            StandingRow(rank: 4, teamId: 669, name: "Estrellas Orientales", shortName: "Estrellas", abbreviation: "EST", wins: 0, losses: 0, pct: ".000", gamesBack: "-", lastTen: "-", streak: "-", runDifferential: 0, runsScored: 0, runsAllowed: 0, gamesPlayed: 0),
        ],
        roundRobinSource: "derived-from-schedule"
    )

    static let roster = RosterResponse(
        teamId: 672,
        season: "2026",
        team: TeamSummary(id: 672, name: "Tigres del Licey", shortName: "Licey", abbreviation: "LIC", primaryColor: "#0033A0", secondaryColor: "#C8102E"),
        groups: [
            RosterGroup(name: "Pitchers", players: [
                RosterPlayer(id: 1, fullName: "Cesar Valdez", jerseyNumber: "55", position: "P", positionName: "Pitcher", positionType: "Pitcher", group: "Pitchers", status: "Active")
            ]),
            RosterGroup(name: "Catchers", players: [
                RosterPlayer(id: 2, fullName: "Sample Catcher", jerseyNumber: "12", position: "C", positionName: "Catcher", positionType: "Catcher", group: "Catchers", status: "Active")
            ]),
            RosterGroup(name: "Infielders", players: [
                RosterPlayer(id: 3, fullName: "Sample Shortstop", jerseyNumber: "2", position: "SS", positionName: "Shortstop", positionType: "Infielder", group: "Infielders", status: "Active")
            ]),
            RosterGroup(name: "Outfielders", players: [
                RosterPlayer(id: 4, fullName: "Sample Outfielder", jerseyNumber: "23", position: "OF", positionName: "Outfielder", positionType: "Outfielder", group: "Outfielders", status: "Active")
            ]),
        ]
    )

    static let gameDetail = GameDetail(
        gamePk: liveGame.gamePk,
        gameType: liveGame.gameType,
        gameTypeLabel: liveGame.gameTypeLabel,
        status: liveGame.status,
        abstractState: liveGame.abstractState,
        detailedState: liveGame.detailedState,
        startTime: liveGame.startTime,
        officialDate: liveGame.officialDate,
        venue: liveGame.venue,
        away: DetailSide(id: 671, name: liveGame.away.name, shortName: liveGame.away.shortName, abbreviation: "ESC", primaryColor: liveGame.away.primaryColor, secondaryColor: liveGame.away.secondaryColor, score: 3),
        home: DetailSide(id: 672, name: liveGame.home.name, shortName: liveGame.home.shortName, abbreviation: "LIC", primaryColor: liveGame.home.primaryColor, secondaryColor: liveGame.home.secondaryColor, score: 2),
        linescore: liveGame.linescore,
        boxscore: BoxscorePair(
            away: BoxscoreTeam(
                team: TeamSummary(id: 671, name: liveGame.away.name, shortName: "Escogido", abbreviation: "ESC", primaryColor: "#C8102E", secondaryColor: "#FFFFFF"),
                batting: [BoxscoreBatter(id: 10, name: "Marte, K", jerseyNumber: "6", position: "CF", battingOrder: "100", summary: "2-3", atBats: 3, runs: 1, hits: 2, rbi: 1, walks: 0, strikeouts: 1, avg: ".312")],
                pitching: [BoxscorePitcher(id: 11, name: "Valdes, R", jerseyNumber: "47", summary: "6.0 IP, 2 ER", inningsPitched: "6.0", hits: 5, runs: 2, earnedRuns: 2, walks: 1, strikeouts: 5, era: "2.90", pitches: 88)],
                battingTotals: BattingTotals(runs: 3, hits: 7, rbi: 3, walks: 2, strikeouts: 5, avg: ".270"),
                pitchingTotals: PitchingTotals(inningsPitched: "6.1", hits: 6, runs: 2, earnedRuns: 2, walks: 2, strikeouts: 6, era: "3.10")
            ),
            home: BoxscoreTeam(
                team: TeamSummary(id: 672, name: liveGame.home.name, shortName: "Licey", abbreviation: "LIC", primaryColor: "#0033A0", secondaryColor: "#C8102E"),
                batting: [BoxscoreBatter(id: 12, name: "Bonifacio, E", jerseyNumber: "1", position: "2B", battingOrder: "100", summary: "1-3", atBats: 3, runs: 1, hits: 1, rbi: 0, walks: 1, strikeouts: 0, avg: ".288")],
                pitching: [BoxscorePitcher(id: 13, name: "Valdez, C", jerseyNumber: "55", summary: "5.0 IP, 3 ER", inningsPitched: "5.0", hits: 6, runs: 3, earnedRuns: 3, walks: 2, strikeouts: 4, era: "3.40", pitches: 79)],
                battingTotals: BattingTotals(runs: 2, hits: 6, rbi: 2, walks: 3, strikeouts: 4, avg: ".265"),
                pitchingTotals: PitchingTotals(inningsPitched: "6.0", hits: 7, runs: 3, earnedRuns: 3, walks: 2, strikeouts: 5, era: "3.40")
            )
        ),
        plays: [
            PlayByPlayItem(atBatIndex: 1, inning: 7, halfInning: "bottom", isTopInning: false, event: "Single", description: "Bonifacio singles to right, runner to third.", isScoringPlay: false, awayScore: 3, homeScore: 2, outs: 1, batter: "Emilio Bonifacio", pitcher: "Raul Valdes")
        ],
        lastPlay: "Bonifacio singles to right, runner to third."
    )
}
