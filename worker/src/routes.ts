import { filterAndPaginateNews, loadCachedNews, VALID_NEWS_CATEGORIES, type NewsFetch } from "./news";
import {
  authenticateRequest,
  deleteUserAccount,
  extractBearerToken,
  isUsernameAvailable,
  loginWithEmail,
  registerWithEmail,
  requireAuth,
  revokeSession,
  signInWithApple,
  updateUserProfile,
  type AppleJwksFetcher,
} from "./auth";
import { cachedJson } from "./cache";
import {
  hashIp,
  normalizeCommentForDedupe,
  validateCommentBody,
  validateOptionalTeamId,
  validateReactionEmoji,
} from "./comments";
import {
  commentExistsOnGame,
  deleteDevice,
  deleteLiveActivity,
  deviceLanguage,
  getLatestCommentTimeForUser,
  insertGameComment,
  listGameComments,
  listPicksForDevice,
  listPicksForUser,
  listRecentCommentBodiesForGame,
  listRecentCommentBodiesForUser,
  reportGameComment,
  toggleCommentReaction,
  upsertDevice,
  upsertLiveActivity,
  upsertPickemPick,
} from "./db";
import { currentLidomSeason, defaultSeason, leagueId, turnstileHostnames, type AppEnv } from "./env";
import {
  createHumanCheck,
  verifyRegistrationHumanCheck,
  verifyTurnstileToken,
  type TurnstileFetch,
} from "./humanCheck";
import {
  calendarDaySpan,
  emptyHeadResponse,
  errorResponse,
  HttpError,
  isPushToken,
  isValidCalendarDate,
  isValidDeviceId,
  isValidSeason,
  isWritePath,
  json,
  MAX_SCHEDULE_SPAN_DAYS,
  parseBoolean,
  parseLanguage,
  parseGamePk,
  readJson,
  readOptionalJson,
  withCacheHeaders,
} from "./http";
import {
  boxscorePath,
  createMlbFetcher,
  linescorePath,
  playByPlayPath,
  rosterPath,
  schedulePath,
  seasonDateRange,
  standingsPath,
  teamsPath,
  type MlbFetcher,
} from "./mlb";
import { buildMlbWatch, enrichGameDetailWithMlbWatch, enrichRosterWithMlbWatch } from "./mlbWatch";
import { flattenSchedule, normalizeGameDetail, normalizeRoster } from "./normalize";
import { buildPickemLeaderboard, computeStatsFromPicks, gradePendingPicks } from "./pickem";
import {
  clientIp,
  COMMENT_COOLDOWN_MS,
  COMMENT_HOURLY_LIMIT,
  COMMENT_RATE_LIMIT,
  enforceKeyedRateLimit,
  enforceRateLimit,
  HOUR_WINDOW_MS,
  RATE_LIMIT_WINDOW_MS,
  REACTION_RATE_LIMIT,
} from "./rateLimit";
import { buildStandings } from "./standings";
import { isLidomTeamId, LIDOM_TEAMS } from "./teams";

export interface RouteDeps {
  mlb?: MlbFetcher;
  appleJwks?: AppleJwksFetcher;
  turnstileFetch?: TurnstileFetch;
  newsFetch?: NewsFetch;
  nowMs?: () => number;
}

type GameLookupResult =
  | { ok: true; game: ReturnType<typeof flattenSchedule>[number] }
  | { ok: false; status: number; message: string; code?: string };

async function lookupLidomGameByPk(env: AppEnv, mlb: MlbFetcher, gamePk: number): Promise<GameLookupResult> {
  const expectedLeague = Number(leagueId(env));
  const result = await cachedJson<GameLookupResult>(env.DB, `game-schedule:${gamePk}`, 12, async () => {
    let payload: unknown;
    try {
      payload = await mlb(`/schedule?gamePk=${gamePk}&hydrate=linescore,probablePitcher,flags,team`);
    } catch {
      return { ok: false, status: 404, message: "Game not found", code: "GAME_NOT_FOUND" };
    }

    const dates = ((payload as { dates?: Array<{ games?: Array<Record<string, unknown>> }> })?.dates ?? []);
    let rawGame: Record<string, unknown> | null = null;
    for (const d of dates) {
      for (const g of d.games ?? []) {
        if (Number(g.gamePk) === gamePk) {
          rawGame = g;
          break;
        }
      }
      if (rawGame) break;
    }
    if (!rawGame) {
      return { ok: false, status: 404, message: "Game not found", code: "GAME_NOT_FOUND" };
    }

    const teams = rawGame.teams as
      | {
          away?: { team?: { id?: number; league?: { id?: number } } };
          home?: { team?: { id?: number; league?: { id?: number } } };
        }
      | undefined;
    const rawLeagueIds = [
      (rawGame.league as { id?: number } | undefined)?.id,
      teams?.away?.team?.league?.id,
      teams?.home?.team?.league?.id,
    ].filter((id): id is number => typeof id === "number");

    if (rawLeagueIds.some((id) => id !== expectedLeague)) {
      return { ok: false, status: 400, message: "Game is not a LIDOM game", code: "NOT_LIDOM_GAME" };
    }

    const game = flattenSchedule(payload).find((g) => g.gamePk === gamePk) ?? null;
    if (!game) {
      return { ok: false, status: 404, message: "Game not found", code: "GAME_NOT_FOUND" };
    }
    if (!isLidomTeamId(game.away.id) || !isLidomTeamId(game.home.id)) {
      return { ok: false, status: 400, message: "Game is not a LIDOM game", code: "NOT_LIDOM_GAME" };
    }

    return { ok: true, game };
  });
  return result;
}

function originHost(request: Request): string | null {
  const origin = request.headers.get("Origin")?.trim();
  if (!origin) return null;
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function seasonParam(url: URL, env: AppEnv): string | Response {
  const raw = url.searchParams.get("season");
  if (raw == null || raw === "") {
    return url.searchParams.has("season")
      ? errorResponse(400, "season must be a 4-digit year between 2015 and 2035")
      : defaultSeason(env) || currentLidomSeason();
  }
  if (!isValidSeason(raw)) {
    return errorResponse(400, "season must be a 4-digit year between 2015 and 2035");
  }
  return raw;
}

function todayAst(): string {
  const ast = new Date(Date.now() - 4 * 60 * 60 * 1000);
  return ast.toISOString().slice(0, 10);
}

function isReadMethod(method: string): boolean {
  return method === "GET" || method === "HEAD";
}

async function readDeleteToken(request: Request): Promise<string | Response> {
  const headerToken = request.headers.get("X-Device-Token")?.trim();
  if (headerToken) {
    if (!isPushToken(headerToken)) return errorResponse(400, "token must be a hex string of 64 to 200 characters");
    return headerToken;
  }

  try {
    const body = await readOptionalJson<{ token?: string }>(request);
    if (!body?.token) return errorResponse(400, "token is required");
    if (!isPushToken(body.token)) return errorResponse(400, "token must be a hex string of 64 to 200 characters");
    return body.token;
  } catch (error) {
    if (error instanceof HttpError) return errorResponse(error.status, error.message, error.extra);
    return errorResponse(400, "Invalid JSON body");
  }
}

export async function handleApi(request: Request, env: AppEnv, deps: RouteDeps = {}): Promise<Response> {
  try {
    return await dispatchApi(request, env, deps);
  } catch (error) {
    if (error instanceof HttpError) {
      return errorResponse(error.status, error.message, error.extra);
    }
    throw error;
  }
}

async function dispatchApi(request: Request, env: AppEnv, deps: RouteDeps): Promise<Response> {
  const url = new URL(request.url);
  const mlb = deps.mlb ?? createMlbFetcher(env);
  const nowMs = deps.nowMs ?? (() => Date.now());
  const read = isReadMethod(request.method);
  const head = request.method === "HEAD";

  const finish = (response: Response): Response => (head && read ? emptyHeadResponse(response) : response);

  if (request.method === "OPTIONS") {
    const limited = await enforceRateLimit(env.DB, request, isWritePath(url.pathname) ? "write" : "read");
    if (limited) return limited;
    return json({ ok: true });
  }

  const isCommentPost = request.method === "POST" && /^\/api\/games\/[^/]+\/comments$/.test(url.pathname);
  const isReactionPost =
    request.method === "POST" && /^\/api\/games\/[^/]+\/comments\/\d+\/reactions$/.test(url.pathname);
  const isStrictAuth =
    request.method === "POST" &&
    (url.pathname === "/api/auth/login" ||
      url.pathname === "/api/auth/register" ||
      url.pathname === "/api/auth/apple");
  const isUsernameCheck = read && url.pathname === "/api/auth/username-available";
  if (
    !isReactionPost &&
    (read || request.method === "POST" || request.method === "PATCH" || request.method === "DELETE")
  ) {
    const kind = isStrictAuth
      ? "auth"
      : isCommentPost
        ? "comment"
        : isUsernameCheck ||
            isWritePath(url.pathname) ||
            request.method === "POST" ||
            request.method === "PATCH" ||
            request.method === "DELETE"
          ? "write"
          : "read";
    const limited = await enforceRateLimit(env.DB, request, kind, nowMs());
    if (limited) return finish(limited);
  }

  if (url.pathname === "/api/health" && read) {
    return finish(
      json({
        ok: true,
        service: "lidom-api",
        league: "LIDOM",
        time: new Date().toISOString(),
      }),
    );
  }

  // Optional User Accounts & Unique @username Auth
  if (url.pathname === "/api/auth/username-available" && read) {
    const username = url.searchParams.get("username") ?? "";
    const current = await authenticateRequest(request, env.DB);
    const result = await isUsernameAvailable(env.DB, username, current?.id);
    return finish(json(result));
  }

  if (url.pathname === "/api/auth/human-check" && read) {
    const challenge = await createHumanCheck(env, nowMs());
    return finish(json(challenge));
  }

  if (url.pathname === "/api/auth/register" && request.method === "POST") {
    const body = await readJson<{
      email?: unknown;
      password?: unknown;
      username?: unknown;
      favoriteTeamId?: unknown;
      turnstileToken?: unknown;
      "cf-turnstile-response"?: unknown;
      humanCheckToken?: unknown;
      humanCheckAnswer?: unknown;
      website?: unknown;
      hp?: unknown;
    }>(request, 4096);
    await verifyRegistrationHumanCheck(env, body, {
      remoteIp: clientIp(request),
      fetchImpl: deps.turnstileFetch,
      nowMs: nowMs(),
    });
    const result = await registerWithEmail(env.DB, {
      email: body.email,
      password: body.password,
      username: body.username,
      favoriteTeamId: body.favoriteTeamId,
    });
    return json({ ok: true, ...result }, { status: 201 });
  }

  if (url.pathname === "/api/auth/login" && request.method === "POST") {
    const body = await readJson<{ email?: unknown; password?: unknown }>(request);
    const result = await loginWithEmail(env.DB, { email: body.email, password: body.password });
    return json({ ok: true, ...result });
  }

  if (url.pathname === "/api/auth/apple" && request.method === "POST") {
    const body = await readJson<{
      identityToken?: unknown;
      nonce?: unknown;
      username?: unknown;
      favoriteTeamId?: unknown;
    }>(request, 8192);
    const result = await signInWithApple(
      env.DB,
      {
        identityToken: body.identityToken,
        nonce: body.nonce,
        username: body.username,
        favoriteTeamId: body.favoriteTeamId,
      },
      deps.appleJwks,
    );
    return json({ ok: true, ...result });
  }

  if (url.pathname === "/api/auth/me") {
    if (read) {
      const user = await requireAuth(request, env.DB);
      return finish(json({ user }));
    }
    if (request.method === "PATCH") {
      const user = await requireAuth(request, env.DB);
      const body = await readJson<{ username?: unknown; favoriteTeamId?: unknown }>(request);
      const updated = await updateUserProfile(env.DB, user, {
        username: body.username,
        favoriteTeamId: body.favoriteTeamId,
      });
      return json({ ok: true, user: updated });
    }
  }

  if (url.pathname === "/api/auth/logout" && request.method === "POST") {
    const token = extractBearerToken(request);
    if (token) {
      await revokeSession(env.DB, token);
    }
    return json({ ok: true });
  }

  if (url.pathname === "/api/auth/account" && request.method === "DELETE") {
    const user = await requireAuth(request, env.DB);
    await deleteUserAccount(env.DB, user.id);
    return json({ ok: true });
  }

  if (url.pathname === "/api/news" && read) {
    const rawTeam = (url.searchParams.get("team") ?? "all").trim().toLowerCase();
    const rawLeague = url.searchParams.get("league");
    const rawIncludeLeague = url.searchParams.get("includeLeague");
    const rawCategory = (url.searchParams.get("category") ?? "all").trim().toLowerCase();
    const rawLimit = url.searchParams.get("limit");
    const rawCursor = url.searchParams.get("cursor");

    if (rawLeague != null && rawLeague !== "" && rawLeague !== "0" && rawLeague !== "1") {
      return finish(errorResponse(400, "league must be 0 or 1"));
    }
    if (rawIncludeLeague != null && rawIncludeLeague !== "" && rawIncludeLeague !== "0" && rawIncludeLeague !== "1") {
      return finish(errorResponse(400, "includeLeague must be 0 or 1"));
    }
    if (!VALID_NEWS_CATEGORIES.has(rawCategory)) {
      return finish(errorResponse(400, "Invalid category"));
    }

    let team: "all" | "league" | number = "all";
    if (rawLeague === "1" || rawTeam === "league") {
      team = "league";
    } else if (rawTeam !== "all" && rawTeam !== "") {
      const parsedTeam = Number(rawTeam);
      if (!Number.isInteger(parsedTeam) || !isLidomTeamId(parsedTeam)) {
        return finish(errorResponse(400, "team must be 'all', 'league', or a valid LIDOM team ID"));
      }
      team = parsedTeam;
    }

    let limit = 50;
    if (rawLimit != null && rawLimit !== "") {
      const parsedLimit = Number(rawLimit);
      if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
        return finish(errorResponse(400, "limit must be an integer between 1 and 100"));
      }
      limit = parsedLimit;
    }

    let offset = 0;
    if (rawCursor != null && rawCursor !== "") {
      const parsedCursor = Number(rawCursor);
      if (!Number.isInteger(parsedCursor) || parsedCursor < 0 || parsedCursor > 10000) {
        return finish(errorResponse(400, "cursor must be a non-negative integer"));
      }
      offset = parsedCursor;
    }

    const includeLeague = rawIncludeLeague == null || rawIncludeLeague === "" ? true : rawIncludeLeague === "1";
    const { items } = await loadCachedNews(env, todayAst(), deps.newsFetch ?? fetch);
    const result = filterAndPaginateNews(items, {
      team,
      includeLeague,
      category: rawCategory,
      limit,
      offset,
    });
    return finish(withCacheHeaders(json(result), 300));
  }

  if (url.pathname === "/api/teams" && read) {
    const season = seasonParam(url, env);
    if (season instanceof Response) return finish(season);
    const teams = await cachedJson(env.DB, `teams:${season}`, 3600, async () => {
      try {
        const payload = (await mlb(teamsPath(env, season))) as { teams?: Array<Record<string, unknown>> };
        const byId = new Map((payload.teams ?? []).map((team) => [Number(team.id), team]));
        return LIDOM_TEAMS.map((brand) => {
          const live = byId.get(brand.id);
          const venue = live?.venue as { name?: string } | undefined;
          return {
            ...brand,
            stadium: venue?.name || brand.stadium,
            abbreviation: (live?.abbreviation as string) || brand.abbreviation,
          };
        });
      } catch {
        return LIDOM_TEAMS;
      }
    });
    return finish(withCacheHeaders(json({ season, teams }), 3600));
  }

  if (url.pathname === "/api/scores" && read) {
    const date = url.searchParams.get("date") || todayAst();
    if (!isValidCalendarDate(date)) return finish(errorResponse(400, "date must be a real YYYY-MM-DD calendar date"));
    const games = await cachedJson(env.DB, `scores:${date}`, 12, async () => {
      const payload = await mlb(schedulePath(env, { date }));
      return flattenSchedule(payload);
    });
    const live = games.some((game) => game.abstractState === "Live");
    return finish(withCacheHeaders(json({ date, live, games }), 12));
  }

  // Feature #1c: Comment Reporting (UGC moderation)
  const reportMatch = url.pathname.match(/^\/api\/games\/([^/]+)\/comments\/(\d+)\/report$/);
  if (reportMatch && request.method === "POST") {
    const gamePk = parseGamePk(reportMatch[1]);
    if (gamePk == null) return errorResponse(400, "gamePk must be a positive integer with at most 10 digits");
    const commentId = Number(reportMatch[2]);
    if (!Number.isSafeInteger(commentId) || commentId < 1) {
      return errorResponse(400, "commentId must be a positive integer");
    }
    const exists = await commentExistsOnGame(env.DB, gamePk, commentId);
    if (!exists) {
      return errorResponse(404, "Comment not found");
    }
    const viewer = await authenticateRequest(request, env.DB);
    const reporterKey = viewer ? `user:${viewer.id}` : `ip:${await hashIp(clientIp(request))}`;
    let reason = "objectionable";
    try {
      const body = await readJson<{ reason?: unknown }>(request);
      if (typeof body.reason === "string" && body.reason.trim()) {
        reason = body.reason.trim().slice(0, 100);
      }
    } catch {
      // empty body is fine
    }
    const result = await reportGameComment(env.DB, commentId, reporterKey, reason);
    return json({ ok: true, commentId, ...result });
  }

  // Feature #1b: Comment Reactions
  const reactionMatch = url.pathname.match(/^\/api\/games\/([^/]+)\/comments\/(\d+)\/reactions$/);
  if (reactionMatch && request.method === "POST") {
    const gamePk = parseGamePk(reactionMatch[1]);
    if (gamePk == null) return errorResponse(400, "gamePk must be a positive integer with at most 10 digits");
    const commentId = Number(reactionMatch[2]);
    if (!Number.isSafeInteger(commentId) || commentId < 1) {
      return errorResponse(400, "commentId must be a positive integer");
    }

    const user = await requireAuth(request, env.DB);
    const limited = await enforceKeyedRateLimit(
      env.DB,
      `reaction-user:${user.id}`,
      REACTION_RATE_LIMIT,
      RATE_LIMIT_WINDOW_MS,
      nowMs(),
      { code: "REACTION_RATE_LIMIT", message: "Too many reactions — please slow down" },
    );
    if (limited) return limited;

    const body = await readJson<{ emoji?: unknown }>(request);
    const emoji = validateReactionEmoji(body.emoji);
    const exists = await commentExistsOnGame(env.DB, gamePk, commentId);
    if (!exists) {
      return errorResponse(404, "Comment not found");
    }

    const result = await toggleCommentReaction(env.DB, commentId, user.id, emoji);
    return json({ ok: true, commentId, ...result });
  }

  // Feature #1: Live Game-Thread Comments
  const commentsMatch = url.pathname.match(/^\/api\/games\/([^/]+)\/comments$/);
  if (commentsMatch) {
    const gamePk = parseGamePk(commentsMatch[1]);
    if (gamePk == null) return finish(errorResponse(400, "gamePk must be a positive integer with at most 10 digits"));

    if (read) {
      const limitRaw = url.searchParams.get("limit");
      const limit = limitRaw ? Number(limitRaw) : 50;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        return finish(errorResponse(400, "limit must be an integer between 1 and 100"));
      }
      const viewer = await authenticateRequest(request, env.DB);
      const comments = await listGameComments(env.DB, gamePk, limit, viewer?.id);
      return finish(json({ gamePk, comments }));
    }

    if (request.method === "POST") {
      const user = await requireAuth(request, env.DB);
      const body = await readJson<{
        body?: unknown;
        teamId?: unknown;
        turnstileToken?: unknown;
        "cf-turnstile-response"?: unknown;
      }>(request, 4096);

      const tsToken = body.turnstileToken ?? body["cf-turnstile-response"];
      const reqOriginHost = originHost(request);
      const webOriginRequiresTurnstile =
        Boolean(env.TURNSTILE_SECRET) && reqOriginHost !== null && turnstileHostnames(env).has(reqOriginHost);

      if (typeof tsToken === "string" && tsToken.trim().length > 0 && env.TURNSTILE_SECRET) {
        await verifyTurnstileToken(env, tsToken.trim(), {
          expectedAction: "comment",
          remoteIp: clientIp(request),
          fetchImpl: deps.turnstileFetch,
        });
      } else if (webOriginRequiresTurnstile) {
        return errorResponse(403, "Human verification is required to post comments", {
          code: "TURNSTILE_REQUIRED",
        });
      }

      const text = validateCommentBody(body.body);
      const teamId =
        body.teamId !== undefined ? validateOptionalTeamId(body.teamId) : user.favoriteTeamId;

      // Verify gamePk is a real LIDOM game
      const gameCheck = await lookupLidomGameByPk(env, mlb, gamePk);
      if (!gameCheck.ok) {
        return errorResponse(gameCheck.status, gameCheck.message, gameCheck.code ? { code: gameCheck.code } : undefined);
      }

      const now = nowMs();

      // Anti-spam: 10-second per-user cooldown
      const latestAt = await getLatestCommentTimeForUser(env.DB, user.id);
      if (latestAt) {
        const elapsed = now - Date.parse(latestAt);
        if (elapsed >= 0 && elapsed < COMMENT_COOLDOWN_MS) {
          const retryAfter = Math.max(1, Math.ceil((COMMENT_COOLDOWN_MS - elapsed) / 1000));
          return json(
            {
              error: `Please wait ${retryAfter}s before posting another comment`,
              code: "COMMENT_COOLDOWN",
              retryAfter,
            },
            { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(retryAfter) } },
          );
        }
      }

      // Anti-spam: per-user 5/min & 30/hour + per-IP 30/hour (per-IP 5/min already enforced above)
      const ip = clientIp(request);
      const userMinLimited = await enforceKeyedRateLimit(
        env.DB,
        `comment-user:${user.id}`,
        COMMENT_RATE_LIMIT,
        RATE_LIMIT_WINDOW_MS,
        now,
        { code: "COMMENT_RATE_LIMIT", message: "You are commenting too quickly — please wait a minute" },
      );
      if (userMinLimited) return userMinLimited;

      const userHourLimited = await enforceKeyedRateLimit(
        env.DB,
        `comment-user-hour:${user.id}`,
        COMMENT_HOURLY_LIMIT,
        HOUR_WINDOW_MS,
        now,
        { code: "COMMENT_RATE_LIMIT", message: "Hourly comment limit reached — please try again later" },
      );
      if (userHourLimited) return userHourLimited;

      const ipHourLimited = await enforceKeyedRateLimit(
        env.DB,
        `comment-ip-hour:${ip}`,
        COMMENT_HOURLY_LIMIT,
        HOUR_WINDOW_MS,
        now,
        { code: "COMMENT_RATE_LIMIT", message: "Hourly comment limit reached — please try again later" },
      );
      if (ipHourLimited) return ipHourLimited;

      // Anti-spam: duplicate message blocking (5m per user, 60s global on same game)
      const normalized = normalizeCommentForDedupe(text);
      const userRecent = await listRecentCommentBodiesForUser(
        env.DB,
        user.id,
        new Date(now - 5 * 60 * 1000).toISOString(),
      );
      if (userRecent.some((b) => normalizeCommentForDedupe(b) === normalized)) {
        return errorResponse(409, "You already posted this comment recently", { code: "COMMENT_DUPLICATE" });
      }

      const gameRecent = await listRecentCommentBodiesForGame(
        env.DB,
        gamePk,
        new Date(now - 60 * 1000).toISOString(),
      );
      if (gameRecent.some((b) => normalizeCommentForDedupe(b) === normalized)) {
        return errorResponse(409, "This exact comment was just posted", { code: "COMMENT_DUPLICATE_GLOBAL" });
      }

      const ipHash = await hashIp(ip);
      const comment = await insertGameComment(env.DB, {
        gamePk,
        userId: user.id,
        nickname: user.username,
        teamId,
        body: text,
        ipHash,
      });
      return json({ ok: true, comment }, { status: 201 });
    }
  }

  const gameMatch = url.pathname.match(/^\/api\/games\/([^/]+)$/);
  if (gameMatch && read) {
    const gamePk = parseGamePk(gameMatch[1]);
    if (gamePk == null) return finish(errorResponse(400, "gamePk must be a positive integer with at most 10 digits"));
    const detail = await cachedJson(env.DB, `game:${gamePk}`, 10, async () => {
      const [linescore, boxscore, playByPlay] = await Promise.all([
        mlb(linescorePath(gamePk)),
        mlb(boxscorePath(gamePk)),
        mlb(playByPlayPath(gamePk)),
      ]);
      let scheduleGame = null;
      try {
        const schedule = await mlb(`/schedule?gamePk=${gamePk}&hydrate=linescore,probablePitcher,flags,team`);
        scheduleGame = flattenSchedule(schedule).find((game) => game.gamePk === gamePk) ?? null;
      } catch {
        scheduleGame = null;
      }
      const normalized = normalizeGameDetail({ gamePk, scheduleGame, linescore, boxscore, playByPlay });
      return enrichGameDetailWithMlbWatch(env.DB, mlb, normalized);
    });
    return finish(withCacheHeaders(json(detail), 10));
  }

  if (url.pathname === "/api/standings" && read) {
    const season = seasonParam(url, env);
    if (season instanceof Response) return finish(season);
    const standings = await cachedJson(env.DB, `standings:${season}`, 60, async () => {
      const range = seasonDateRange(season);
      const [mlbStandings, roundRobinSchedule] = await Promise.all([
        mlb(standingsPath(env, season)),
        mlb(schedulePath(env, { startDate: range.startDate, endDate: range.endDate, gameType: "L", hydrate: "linescore,team" })),
      ]);
      return buildStandings(season, mlbStandings, roundRobinSchedule);
    });
    return finish(withCacheHeaders(json(standings), 60));
  }

  if (url.pathname === "/api/schedule" && read) {
    const teamIdRaw = url.searchParams.get("teamId");
    const startDate = url.searchParams.get("startDate") || todayAst();
    const endDate = url.searchParams.get("endDate") || startDate;
    if (!isValidCalendarDate(startDate) || !isValidCalendarDate(endDate)) {
      return finish(errorResponse(400, "startDate and endDate must be real YYYY-MM-DD calendar dates"));
    }
    const span = calendarDaySpan(startDate, endDate);
    if (span < 0) {
      return finish(errorResponse(400, "endDate must be on or after startDate"));
    }
    if (span > MAX_SCHEDULE_SPAN_DAYS) {
      return finish(errorResponse(400, `schedule range cannot exceed ${MAX_SCHEDULE_SPAN_DAYS} days`));
    }
    const teamId = teamIdRaw ? Number(teamIdRaw) : null;
    if (teamId != null && !isLidomTeamId(teamId)) {
      return finish(errorResponse(400, "Unknown LIDOM teamId"));
    }
    const games = await cachedJson(env.DB, `schedule:${startDate}:${endDate}`, 60, async () => {
      const payload = await mlb(schedulePath(env, { startDate, endDate }));
      return flattenSchedule(payload);
    });
    const filtered = teamId == null ? games : games.filter((game) => game.away.id === teamId || game.home.id === teamId);
    return finish(withCacheHeaders(json({ startDate, endDate, teamId, games: filtered }), 60));
  }

  // Feature #3: MLB-to-LIDOM Player Watch (enriched roster + dedicated endpoint)
  const rosterMatch = url.pathname.match(/^\/api\/teams\/(\d+)\/roster$/);
  if (rosterMatch && read) {
    const teamId = Number(rosterMatch[1]);
    if (!isLidomTeamId(teamId)) return finish(errorResponse(404, "Unknown LIDOM team"));
    const season = seasonParam(url, env);
    if (season instanceof Response) return finish(season);
    const roster = await cachedJson(env.DB, `roster-enriched:${teamId}:${season}`, 1800, async () => {
      const payload = await mlb(rosterPath(teamId, season));
      const normalized = normalizeRoster(teamId, season, payload);
      return enrichRosterWithMlbWatch(env.DB, mlb, normalized);
    });
    return finish(withCacheHeaders(json(roster), 1800));
  }

  if (url.pathname === "/api/mlb-watch" && read) {
    const season = seasonParam(url, env);
    if (season instanceof Response) return finish(season);
    const teamIdRaw = url.searchParams.get("teamId");
    const teamId = teamIdRaw ? Number(teamIdRaw) : null;
    if (teamId != null && !isLidomTeamId(teamId)) {
      return finish(errorResponse(400, "Unknown LIDOM teamId"));
    }
    const watch = await cachedJson(env.DB, `mlb-watch:${season}:${teamId ?? "all"}`, 6 * 3600, async () => {
      return buildMlbWatch(env.DB, mlb, season, teamId);
    });
    return finish(withCacheHeaders(json(watch), 1800));
  }

  // Feature #2: Daily Pick'Em & Streaks
  if (url.pathname === "/api/pickem") {
    if (read) {
      const date = url.searchParams.get("date") || todayAst();
      if (!isValidCalendarDate(date)) return finish(errorResponse(400, "date must be a real YYYY-MM-DD calendar date"));
      const deviceId = url.searchParams.get("deviceId")?.trim() || null;
      if (deviceId != null && !isValidDeviceId(deviceId)) {
        return finish(errorResponse(400, "deviceId must be 8 to 64 alphanumeric, dash, or underscore characters"));
      }

      const user = await authenticateRequest(request, env.DB);
      if (deviceId && deviceId.startsWith("usr_")) {
        if (!user || user.id !== deviceId.slice(4)) {
          return finish(errorResponse(401, "Authentication required to view user picks"));
        }
      }

      await gradePendingPicks(env, mlb, todayAst());
      const allUserPicks = user
        ? await listPicksForUser(env.DB, user.id)
        : deviceId
          ? await listPicksForDevice(env.DB, deviceId)
          : [];
      const datePicks = allUserPicks.filter((pick) => pick.gameDate === date);
      const stats = computeStatsFromPicks(allUserPicks);
      const leaderboard = await buildPickemLeaderboard(env.DB, 15);
      return finish(json({ date, picks: datePicks, stats, leaderboard }));
    }

    if (request.method === "POST") {
      const user = await requireAuth(request, env.DB);
      const body = await readJson<{
        gamePk?: unknown;
        gameDate?: unknown;
        pickedTeamId?: unknown;
      }>(request);

      const gamePk = parseGamePk(body.gamePk);
      if (gamePk == null) return errorResponse(400, "gamePk must be a positive integer with at most 10 digits");
      const pickedTeamId = Number(body.pickedTeamId);
      if (!isLidomTeamId(pickedTeamId)) {
        return errorResponse(400, "Unknown LIDOM pickedTeamId");
      }

      // Look up the game directly by gamePk so client gameDate cannot bypass lock or team checks.
      const lookup = await lookupLidomGameByPk(env, mlb, gamePk);
      if (!lookup.ok) {
        return errorResponse(lookup.status, lookup.message, lookup.code ? { code: lookup.code } : undefined);
      }
      const { game } = lookup;

      if (game.away.id !== pickedTeamId && game.home.id !== pickedTeamId) {
        return errorResponse(400, "pickedTeamId must be one of the teams in this game");
      }
      if (game.abstractState === "Live" || game.abstractState === "Final") {
        return errorResponse(409, "Picks are locked once the game has started");
      }

      const officialGameDate =
        (isValidCalendarDate(game.officialDate) ? game.officialDate : null) ??
        (typeof game.startTime === "string" && isValidCalendarDate(game.startTime.slice(0, 10))
          ? game.startTime.slice(0, 10)
          : null);
      if (!officialGameDate) {
        return errorResponse(400, "Unable to determine official game date");
      }

      const pick = await upsertPickemPick(env.DB, {
        deviceId: `usr_${user.id}`,
        userId: user.id,
        nickname: user.username,
        gamePk,
        gameDate: officialGameDate,
        pickedTeamId,
      });
      const allUserPicks = await listPicksForUser(env.DB, user.id);
      const stats = computeStatsFromPicks(allUserPicks);
      return json({ ok: true, pick, stats });
    }
  }

  if (url.pathname === "/api/devices/register" && request.method === "POST") {
    const body = await readJson<{
      deviceToken?: string;
      favoriteTeamId?: number | null;
      preferences?: { gameStart?: boolean; scoreChanges?: boolean; finalScore?: boolean };
      sandbox?: boolean;
      language?: unknown;
    }>(request);
    if (!body.deviceToken) return errorResponse(400, "deviceToken is required");
    if (!isPushToken(body.deviceToken)) {
      return errorResponse(400, "deviceToken must be a hex string of 64 to 200 characters");
    }
    const favoriteTeamId = body.favoriteTeamId == null ? null : Number(body.favoriteTeamId);
    if (favoriteTeamId != null && !isLidomTeamId(favoriteTeamId)) {
      return errorResponse(400, "Unknown favoriteTeamId");
    }
    const language = parseLanguage(body.language);
    if (language === undefined) {
      return errorResponse(400, 'language must be "es" or "en"');
    }
    await upsertDevice(env.DB, {
      deviceToken: body.deviceToken,
      favoriteTeamId,
      gameStart: parseBoolean(body.preferences?.gameStart, true),
      scoreChanges: parseBoolean(body.preferences?.scoreChanges, true),
      finalScore: parseBoolean(body.preferences?.finalScore, true),
      sandbox: parseBoolean(body.sandbox, false),
      language,
    });
    return json({ ok: true, language });
  }

  if (url.pathname === "/api/devices" && request.method === "DELETE") {
    const token = await readDeleteToken(request);
    if (token instanceof Response) return token;
    await deleteDevice(env.DB, token);
    return json({ ok: true });
  }

  if (
    (url.pathname === "/api/live-activities/register" || url.pathname === "/api/live-activities") &&
    request.method === "POST"
  ) {
    const body = await readJson<{
      activityPushToken?: string;
      gamePk?: number;
      deviceToken?: string;
      sandbox?: boolean;
      language?: unknown;
    }>(request);
    if (!body.activityPushToken) return errorResponse(400, "activityPushToken is required");
    if (!isPushToken(body.activityPushToken)) {
      return errorResponse(400, "activityPushToken must be a hex string of 64 to 200 characters");
    }
    const gamePk = parseGamePk(body.gamePk);
    if (gamePk == null) return errorResponse(400, "gamePk must be a positive integer with at most 10 digits");
    if (body.deviceToken && !isPushToken(body.deviceToken)) {
      return errorResponse(400, "deviceToken must be a hex string of 64 to 200 characters");
    }
    let language = parseLanguage(body.language);
    if (language === undefined) {
      return errorResponse(400, 'language must be "es" or "en"');
    }
    // Older app builds do not send a language for Live Activities; follow the phone's saved setting.
    if ((body.language === undefined || body.language === null) && body.deviceToken) {
      language = (await deviceLanguage(env.DB, body.deviceToken)) ?? "es";
    }
    await upsertLiveActivity(env.DB, {
      activityPushToken: body.activityPushToken,
      gamePk,
      deviceToken: body.deviceToken ?? null,
      sandbox: parseBoolean(body.sandbox, false),
      language,
    });
    return json({ ok: true, language });
  }

  if (url.pathname === "/api/live-activities" && request.method === "DELETE") {
    const token = await readDeleteToken(request);
    if (token instanceof Response) return token;
    await deleteLiveActivity(env.DB, token);
    return json({ ok: true });
  }

  return finish(errorResponse(404, "Not found"));
}
