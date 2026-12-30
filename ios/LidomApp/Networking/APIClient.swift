import Foundation

enum APIError: LocalizedError {
    case invalidURL
    case badStatus(Int, String?)
    case decoding(Error)

    var statusCode: Int? {
        if case .badStatus(let code, _) = self { return code }
        return nil
    }

    var errorDescription: String? {
        switch self {
        case .invalidURL: return L10n.invalidBackendURL
        case .badStatus(let code, let message):
            if let message, !message.isEmpty { return LocalizedErrors.server(message, status: code) }
            return L10n.serverReturnedHTTP(code)
        case .decoding: return L10n.couldNotDecode(L10n.pick("formato inesperado", "unexpected format"))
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
            return try await fetchTeams(season: season)
        } catch {
            return MockData.teams
        }
    }

    func fetchTeams(season: String = "2026") async throws -> [Team] {
        if useMockData { return MockData.teams }
        let response: TeamsResponse = try await get("/api/teams", query: ["season": season])
        return response.teams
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

    func registerDevice(token: String, favoriteTeamId: Int?, gameStart: Bool, scoreChanges: Bool, finalScore: Bool, sandbox: Bool, language: String) async throws {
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
            "language": language,
        ])
    }

    func unregisterDevice(token: String) async throws {
        if useMockData { return }
        try await delete("/api/devices", token: token)
    }

    func registerLiveActivity(activityPushToken: String, gamePk: Int, deviceToken: String?, sandbox: Bool, language: String) async throws {
        if useMockData { return }
        var body: [String: Any] = [
            "activityPushToken": activityPushToken,
            "gamePk": gamePk,
            "sandbox": sandbox,
            "language": language,
        ]
        if let deviceToken { body["deviceToken"] = deviceToken }
        try await post("/api/live-activities", body: body)
    }

    func comments(gamePk: Int, limit: Int = 50) async throws -> GameCommentsResponse {
        if useMockData { return GameCommentsResponse(gamePk: gamePk, comments: []) }
        return try await get("/api/games/\(gamePk)/comments", query: ["limit": String(limit)], includeAuth: true)
    }

    func toggleCommentReaction(gamePk: Int, commentId: Int, emoji: String) async throws -> ToggleReactionResponse {
        return try await postReturning(
            "/api/games/\(gamePk)/comments/\(commentId)/reactions",
            body: ["emoji": emoji],
            includeAuth: true
        )
    }

    func fetchHumanCheck() async throws -> HumanCheckChallenge {
        return try await get("/api/auth/human-check")
    }

    func checkUsernameAvailable(_ username: String) async throws -> UsernameAvailabilityResponse {
        return try await get("/api/auth/username-available", query: ["username": username], includeAuth: true)
    }

    func register(
        email: String,
        password: String,
        username: String,
        favoriteTeamId: Int?,
        humanCheckToken: String,
        humanCheckAnswer: String
    ) async throws -> AuthSessionResponse {
        var payload: [String: Any] = [
            "email": email,
            "password": password,
            "username": username,
            "humanCheckToken": humanCheckToken,
            "humanCheckAnswer": humanCheckAnswer,
        ]
        if let favoriteTeamId { payload["favoriteTeamId"] = favoriteTeamId }
        return try await postReturning("/api/auth/register", body: payload, includeAuth: false)
    }

    func login(email: String, password: String) async throws -> AuthSessionResponse {
        return try await postReturning("/api/auth/login", body: [
            "email": email,
            "password": password,
        ], includeAuth: false)
    }

    func signInWithApple(
        identityToken: String,
        nonce: String? = nil,
        username: String? = nil,
        favoriteTeamId: Int? = nil
    ) async throws -> AuthSessionResponse {
        var payload: [String: Any] = ["identityToken": identityToken]
        if let nonce, !nonce.isEmpty { payload["nonce"] = nonce }
        if let username, !username.isEmpty { payload["username"] = username }
        if let favoriteTeamId { payload["favoriteTeamId"] = favoriteTeamId }
        return try await postReturning("/api/auth/apple", body: payload, includeAuth: false)
    }

    func fetchMe() async throws -> AuthUser {
        let res: AuthMeResponse = try await get("/api/auth/me", includeAuth: true)
        return res.user
    }

    func updateMe(username: String? = nil, favoriteTeamId: Int? = nil) async throws -> AuthUser {
        var payload: [String: Any] = [:]
        if let username { payload["username"] = username }
        if let favoriteTeamId { payload["favoriteTeamId"] = favoriteTeamId }
        let res: AuthUpdateResponse = try await patchReturning("/api/auth/me", body: payload, includeAuth: true)
        return res.user
    }

    func logout() async throws {
        var request = try makeRequest(path: "/api/auth/logout", query: [:], method: "POST", includeAuth: true)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let (data, response) = try await session.data(for: request)
        try validate(response, data: data)
    }

    func deleteAccount() async throws {
        let request = try makeRequest(path: "/api/auth/account", query: [:], method: "DELETE", includeAuth: true)
        let (data, response) = try await session.data(for: request)
        try validate(response, data: data)
    }

    struct ReportCommentResponse: Codable {
        let ok: Bool
        let commentId: Int
        let reportCount: Int
        let hidden: Bool
    }

    func reportComment(gamePk: Int, commentId: Int, reason: String = "objectionable") async throws -> ReportCommentResponse {
        try await postReturning(
            "/api/games/\(gamePk)/comments/\(commentId)/report",
            body: ["reason": reason],
            includeAuth: true
        )
    }

    func postComment(gamePk: Int, teamId: Int?, body: String) async throws -> GameComment {
        var payload: [String: Any] = ["body": body]
        if let teamId { payload["teamId"] = teamId }
        let res: PostCommentResponse = try await postReturning("/api/games/\(gamePk)/comments", body: payload, includeAuth: true)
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
        var query = ["date": date]
        if KeychainStore.readSessionToken() == nil {
            query["deviceId"] = deviceId
        }
        return try await get("/api/pickem", query: query, includeAuth: true)
    }

    func submitPick(gamePk: Int, gameDate: String, pickedTeamId: Int) async throws -> SubmitPickResponse {
        return try await postReturning("/api/pickem", body: [
            "gamePk": gamePk,
            "gameDate": gameDate,
            "pickedTeamId": pickedTeamId,
        ], includeAuth: true)
    }

    func mlbWatch(season: String = "2026", teamId: Int? = nil) async throws -> MlbWatchResponse {
        var query = ["season": season]
        if let teamId { query["teamId"] = String(teamId) }
        return try await get("/api/mlb-watch", query: query)
    }


    func fetchNews(
        team: String = "all",
        leagueOnly: Bool = false,
        includeLeague: Bool = true,
        category: String = "all",
        limit: Int = 30,
        cursor: String? = nil
    ) async throws -> NewsResponse {
        if useMockData {
            return NewsResponse(items: [], nextCursor: nil, total: 0)
        }
        var query: [String: String] = ["limit": String(limit)]
        if leagueOnly {
            query["league"] = "1"
        } else {
            query["team"] = team
            if team != "all" {
                query["includeLeague"] = includeLeague ? "1" : "0"
            }
        }
        if category != "all" {
            query["category"] = category
        }
        if let cursor, !cursor.isEmpty {
            query["cursor"] = cursor
        }
        return try await get("/api/news", query: query)
    }

    func unregisterLiveActivity(token: String) async throws {
        if useMockData { return }
        try await delete("/api/live-activities", token: token)
    }

    private func get<T: Decodable>(_ path: String, query: [String: String] = [:], includeAuth: Bool = false) async throws -> T {
        let request = try makeRequest(path: path, query: query, method: "GET", includeAuth: includeAuth)
        let (data, response) = try await session.data(for: request)
        try validate(response, data: data)
        do {
            return try decoder.decode(T.self, from: data)
        } catch {
            throw APIError.decoding(error)
        }
    }

    private func postReturning<T: Decodable>(_ path: String, body: [String: Any], includeAuth: Bool = false) async throws -> T {
        var request = try makeRequest(path: path, query: [:], method: "POST", includeAuth: includeAuth)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body, options: [])
        let (data, response) = try await session.data(for: request)
        try validate(response, data: data)
        do {
            return try decoder.decode(T.self, from: data)
        } catch {
            throw APIError.decoding(error)
        }
    }

    private func patchReturning<T: Decodable>(_ path: String, body: [String: Any], includeAuth: Bool = true) async throws -> T {
        var request = try makeRequest(path: path, query: [:], method: "PATCH", includeAuth: includeAuth)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body, options: [])
        let (data, response) = try await session.data(for: request)
        try validate(response, data: data)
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
        let (data, response) = try await session.data(for: request)
        try validate(response, data: data)
    }

    private func delete(_ path: String, token: String) async throws {
        var request = try makeRequest(path: path, query: [:], method: "DELETE")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(token, forHTTPHeaderField: "X-Device-Token")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["token": token], options: [])
        let (data, response) = try await session.data(for: request)
        try validate(response, data: data)
    }

    private func makeRequest(path: String, query: [String: String], method: String, includeAuth: Bool = false) throws -> URLRequest {
        let trimmedBase = baseURL.absoluteString.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let trimmedPath = path.hasPrefix("/") ? path : "/\(path)"
        guard var rebuilt = URLComponents(string: trimmedBase + trimmedPath) else { throw APIError.invalidURL }
        if !query.isEmpty {
            rebuilt.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        }
        guard let url = rebuilt.url else { throw APIError.invalidURL }
        // The server maintains its own short-lived cache. Never reuse a local
        // cached response, including responses stored by earlier app versions.
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        request.httpMethod = method
        if method == "GET" {
            URLCache.shared.removeCachedResponse(for: request)
        }
        if includeAuth, let token = KeychainStore.readSessionToken(), !token.isEmpty {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        return request
    }

    private func validate(_ response: URLResponse, data: Data? = nil) throws {
        guard let http = response as? HTTPURLResponse else { return }
        guard (200..<300).contains(http.statusCode) else {
            var serverMessage: String?
            if let data,
               let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
               let err = obj["error"] as? String {
                serverMessage = err
            }
            throw APIError.badStatus(http.statusCode, serverMessage)
        }
    }
}
