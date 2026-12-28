import Foundation

enum APIError: LocalizedError {
    case invalidURL
    case badStatus(Int)
    case decoding(Error)

    var errorDescription: String? {
        switch self {
        case .invalidURL: return L10n.invalidBackendURL
        case .badStatus(let code): return L10n.serverReturnedHTTP(code)
        case .decoding(let error): return L10n.couldNotDecode(error.localizedDescription)
        }
    }
}

final class APIClient {
    var baseURL: URL
    var useMockData: Bool
    private let session: URLSession
    private let decoder = JSONDecoder()

    init(baseURL: URL = URL(string: AppConfig.defaultBackendURL)!, useMockData: Bool = false, session: URLSession = .shared) {
        self.baseURL = baseURL
        self.useMockData = useMockData
        self.session = session
    }

    func configure(baseURLString: String, useMockData: Bool) {
        let sanitized = AppConfig.sanitizedBackendURL(baseURLString)
        if let url = URL(string: sanitized) {
            self.baseURL = url
        }
        self.useMockData = useMockData
    }

    func teams(season: String = "2026") async throws -> [Team] {
        if useMockData { return MockData.teams }
        do {
            let response: TeamsResponse = try await get("/api/teams", query: ["season": season])
            return response.teams
        } catch {
            return MockData.teams
        }
    }

    func scores(date: String) async throws -> ScoresResponse {
        if useMockData { return ScoresResponse(date: date, live: true, games: MockData.games) }
        return try await get("/api/scores", query: ["date": date])
    }

    func game(gamePk: Int) async throws -> GameDetail {
        if useMockData { return MockData.gameDetail }
        return try await get("/api/games/\(gamePk)")
    }

    func standings(season: String = "2026") async throws -> StandingsResponse {
        if useMockData { return MockData.standings }
        return try await get("/api/standings", query: ["season": season])
    }

    func schedule(teamId: Int?, startDate: String, endDate: String) async throws -> ScheduleResponse {
        if useMockData {
            let games = teamId == nil ? MockData.games : MockData.games.filter { $0.away.id == teamId || $0.home.id == teamId }
            return ScheduleResponse(startDate: startDate, endDate: endDate, teamId: teamId, games: games)
        }
        var query = ["startDate": startDate, "endDate": endDate]
        if let teamId { query["teamId"] = String(teamId) }
        return try await get("/api/schedule", query: query)
    }

    func roster(teamId: Int, season: String = "2026") async throws -> RosterResponse {
        if useMockData { return MockData.roster }
        return try await get("/api/teams/\(teamId)/roster", query: ["season": season])
    }

    func registerDevice(token: String, favoriteTeamId: Int?, gameStart: Bool, scoreChanges: Bool, finalScore: Bool, sandbox: Bool) async throws {
        if useMockData { return }
        try await post("/api/devices/register", body: [
            "deviceToken": token,
            "favoriteTeamId": favoriteTeamId as Any,
            "preferences": [
                "gameStart": gameStart,
                "scoreChanges": scoreChanges,
                "finalScore": finalScore,
            ],
            "sandbox": sandbox,
        ])
    }

    func unregisterDevice(token: String) async throws {
        if useMockData { return }
        try await delete("/api/devices", token: token)
    }

    func registerLiveActivity(activityPushToken: String, gamePk: Int, deviceToken: String?, sandbox: Bool) async throws {
        if useMockData { return }
        var body: [String: Any] = [
            "activityPushToken": activityPushToken,
            "gamePk": gamePk,
            "sandbox": sandbox,
        ]
        if let deviceToken { body["deviceToken"] = deviceToken }
        try await post("/api/live-activities", body: body)
    }

    func comments(gamePk: Int, limit: Int = 50) async throws -> GameCommentsResponse {
        if useMockData { return GameCommentsResponse(gamePk: gamePk, comments: []) }
        return try await get("/api/games/\(gamePk)/comments", query: ["limit": String(limit)])
    }

    func postComment(gamePk: Int, nickname: String, teamId: Int?, body: String) async throws -> GameComment {
        var payload: [String: Any] = ["nickname": nickname, "body": body]
        if let teamId { payload["teamId"] = teamId }
        let res: PostCommentResponse = try await postReturning("/api/games/\(gamePk)/comments", body: payload)
        return res.comment
    }

    func pickem(date: String, deviceId: String) async throws -> PickemResponse {
        if useMockData {
            return PickemResponse(
                date: date,
                picks: [],
                stats: PickemStats(wins: 0, losses: 0, pending: 0, winPct: 0, streak: 0),
                leaderboard: []
            )
        }
        return try await get("/api/pickem", query: ["date": date, "deviceId": deviceId])
    }

    func submitPick(deviceId: String, nickname: String, gamePk: Int, gameDate: String, pickedTeamId: Int) async throws -> SubmitPickResponse {
        return try await postReturning("/api/pickem", body: [
            "deviceId": deviceId,
            "nickname": nickname,
            "gamePk": gamePk,
            "gameDate": gameDate,
            "pickedTeamId": pickedTeamId,
        ])
    }

    func mlbWatch(season: String = "2026", teamId: Int? = nil) async throws -> MlbWatchResponse {
        var query = ["season": season]
        if let teamId { query["teamId"] = String(teamId) }
        return try await get("/api/mlb-watch", query: query)
    }

    func unregisterLiveActivity(token: String) async throws {
        if useMockData { return }
        try await delete("/api/live-activities", token: token)
    }

    private func get<T: Decodable>(_ path: String, query: [String: String] = [:]) async throws -> T {
        let request = try makeRequest(path: path, query: query, method: "GET")
        let (data, response) = try await session.data(for: request)
        try validate(response)
        do {
            return try decoder.decode(T.self, from: data)
        } catch {
            throw APIError.decoding(error)
        }
    }

    private func postReturning<T: Decodable>(_ path: String, body: [String: Any]) async throws -> T {
        var request = try makeRequest(path: path, query: [:], method: "POST")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body, options: [])
        let (data, response) = try await session.data(for: request)
        try validate(response)
        do {
            return try decoder.decode(T.self, from: data)
        } catch {
            throw APIError.decoding(error)
        }
    }

    private func post(_ path: String, body: [String: Any]) async throws {
        var request = try makeRequest(path: path, query: [:], method: "POST")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body, options: [])
        let (_, response) = try await session.data(for: request)
        try validate(response)
    }

    private func delete(_ path: String, token: String) async throws {
        var request = try makeRequest(path: path, query: [:], method: "DELETE")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(token, forHTTPHeaderField: "X-Device-Token")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["token": token], options: [])
        let (_, response) = try await session.data(for: request)
        try validate(response)
    }

    private func makeRequest(path: String, query: [String: String], method: String) throws -> URLRequest {
        let trimmedBase = baseURL.absoluteString.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let trimmedPath = path.hasPrefix("/") ? path : "/\(path)"
        guard var rebuilt = URLComponents(string: trimmedBase + trimmedPath) else { throw APIError.invalidURL }
        if !query.isEmpty {
            rebuilt.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        }
        guard let url = rebuilt.url else { throw APIError.invalidURL }
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.timeoutInterval = 20
        return request
    }

    private func validate(_ response: URLResponse) throws {
        guard let http = response as? HTTPURLResponse else { return }
        guard (200..<300).contains(http.statusCode) else { throw APIError.badStatus(http.statusCode) }
    }
}
