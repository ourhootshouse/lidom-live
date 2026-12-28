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
import { hashIp, validateCommentBody, validateOptionalTeamId } from "./comments";
import {
  deleteDevice,
  deleteLiveActivity,
  insertGameComment,
  listGameComments,
  listPicksForDevice,
  listPicksForUser,
  upsertDevice,
  upsertLiveActivity,
  upsertPickemPick,
} from "./db";
import { currentLidomSeason, defaultSeason, type AppEnv } from "./env";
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
import { clientIp, enforceRateLimit } from "./rateLimit";
import { buildStandings } from "./standings";
import { isLidomTeamId, LIDOM_TEAMS } from "./teams";

export interface RouteDeps {
  mlb?: MlbFetcher;
  appleJwks?: AppleJwksFetcher;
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
  const read = isReadMethod(request.method);
  const head = request.method === "HEAD";

  const finish = (response: Response): Response => (head && read ? emptyHeadResponse(response) : response);

  if (request.method === "OPTIONS") {
    const limited = await enforceRateLimit(env.DB, request, isWritePath(url.pathname) ? "write" : "read");
    if (limited) return limited;
    return json({ ok: true });
  }

  const isCommentPost = request.method === "POST" && /^\/api\/games\/[^/]+\/comments$/.test(url.pathname);
  const isStrictAuth =
    request.method === "POST" &&
    (url.pathname === "/api/auth/login" ||
      url.pathname === "/api/auth/register" ||
      url.pathname === "/api/auth/apple");
  const isUsernameCheck = read && url.pathname === "/api/auth/username-available";
  if (read || request.method === "POST" || request.method === "PATCH" || request.method === "DELETE") {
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
    const limited = await enforceRateLimit(env.DB, request, kind);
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

  if (url.pathname === "/api/auth/register" && request.method === "POST") {
    const body = await readJson<{
      email?: unknown;
      password?: unknown;
      username?: unknown;
      favoriteTeamId?: unknown;
    }>(request);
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
      username?: unknown;
      favoriteTeamId?: unknown;
    }>(request, 8192);
    const result = await signInWithApple(
      env.DB,
      {
        identityToken: body.identityToken,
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
      const comments = await listGameComments(env.DB, gamePk, limit);
      return finish(json({ gamePk, comments }));
    }

    if (request.method === "POST") {
      const user = await requireAuth(request, env.DB);
      const body = await readJson<{ body?: unknown; teamId?: unknown }>(request);
      const text = validateCommentBody(body.body);
      const teamId =
        body.teamId !== undefined ? validateOptionalTeamId(body.teamId) : user.favoriteTeamId;
      const ipHash = await hashIp(clientIp(request));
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

      await gradePendingPicks(env, mlb, todayAst());
      const user = await authenticateRequest(request, env.DB);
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
      const gameDate = typeof body.gameDate === "string" ? body.gameDate : null;
      if (!isValidCalendarDate(gameDate)) {
        return errorResponse(400, "gameDate must be a real YYYY-MM-DD calendar date");
      }
      const pickedTeamId = Number(body.pickedTeamId);
      if (!isLidomTeamId(pickedTeamId)) {
        return errorResponse(400, "Unknown LIDOM pickedTeamId");
      }

      // Check game lock status via schedule
      const games = await cachedJson(env.DB, `scores:${gameDate}`, 12, async () => {
        const payload = await mlb(schedulePath(env, { date: gameDate }));
        return flattenSchedule(payload);
      });
      const game = games.find((g) => g.gamePk === gamePk);
      if (game) {
        if (game.away.id !== pickedTeamId && game.home.id !== pickedTeamId) {
          return errorResponse(400, "pickedTeamId must be one of the teams in this game");
        }
        if (game.abstractState === "Live" || game.abstractState === "Final") {
          return errorResponse(409, "Picks are locked once the game has started");
        }
      }

      const pick = await upsertPickemPick(env.DB, {
        deviceId: `usr_${user.id}`,
        userId: user.id,
        nickname: user.username,
        gamePk,
        gameDate,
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
    }>(request);
    if (!body.deviceToken) return errorResponse(400, "deviceToken is required");
    if (!isPushToken(body.deviceToken)) {
      return errorResponse(400, "deviceToken must be a hex string of 64 to 200 characters");
    }
    const favoriteTeamId = body.favoriteTeamId == null ? null : Number(body.favoriteTeamId);
    if (favoriteTeamId != null && !isLidomTeamId(favoriteTeamId)) {
      return errorResponse(400, "Unknown favoriteTeamId");
    }
    await upsertDevice(env.DB, {
      deviceToken: body.deviceToken,
      favoriteTeamId,
      gameStart: parseBoolean(body.preferences?.gameStart, true),
      scoreChanges: parseBoolean(body.preferences?.scoreChanges, true),
      finalScore: parseBoolean(body.preferences?.finalScore, true),
      sandbox: parseBoolean(body.sandbox, false),
    });
    return json({ ok: true });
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
    await upsertLiveActivity(env.DB, {
      activityPushToken: body.activityPushToken,
      gamePk,
      deviceToken: body.deviceToken ?? null,
      sandbox: parseBoolean(body.sandbox, false),
    });
    return json({ ok: true });
  }

  if (url.pathname === "/api/live-activities" && request.method === "DELETE") {
    const token = await readDeleteToken(request);
    if (token instanceof Response) return token;
    await deleteLiveActivity(env.DB, token);
    return json({ ok: true });
  }

  return finish(errorResponse(404, "Not found"));
}
