import { cachedJson } from "./cache";
import { deleteDevice, deleteLiveActivity, upsertDevice, upsertLiveActivity } from "./db";
import { currentLidomSeason, defaultSeason, type AppEnv } from "./env";
import {
  calendarDaySpan,
  emptyHeadResponse,
  errorResponse,
  HttpError,
  isPushToken,
  isValidCalendarDate,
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
import { flattenSchedule, normalizeGameDetail, normalizeRoster } from "./normalize";
import { enforceRateLimit } from "./rateLimit";
import { buildStandings } from "./standings";
import { isLidomTeamId, LIDOM_TEAMS } from "./teams";

export interface RouteDeps {
  mlb?: MlbFetcher;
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

  if (read || request.method === "POST" || request.method === "DELETE") {
    const kind = isWritePath(url.pathname) || request.method === "POST" || request.method === "DELETE" ? "write" : "read";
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
      return normalizeGameDetail({ gamePk, scheduleGame, linescore, boxscore, playByPlay });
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

  const rosterMatch = url.pathname.match(/^\/api\/teams\/(\d+)\/roster$/);
  if (rosterMatch && read) {
    const teamId = Number(rosterMatch[1]);
    if (!isLidomTeamId(teamId)) return finish(errorResponse(404, "Unknown LIDOM team"));
    const season = seasonParam(url, env);
    if (season instanceof Response) return finish(season);
    const roster = await cachedJson(env.DB, `roster:${teamId}:${season}`, 1800, async () => {
      const payload = await mlb(rosterPath(teamId, season));
      return normalizeRoster(teamId, season, payload);
    });
    return finish(withCacheHeaders(json(roster), 1800));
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

  if (url.pathname === "/api/live-activities/register" && request.method === "POST") {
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
    if (gamePk == null) return errorResponse(400, "gamePk must be a positive integer between 1 and 9999999999");
    if (body.deviceToken != null && body.deviceToken !== "" && !isPushToken(body.deviceToken)) {
      return errorResponse(400, "deviceToken must be a hex string of 64 to 200 characters");
    }
    await upsertLiveActivity(env.DB, {
      activityPushToken: body.activityPushToken,
      gamePk,
      deviceToken: body.deviceToken ? body.deviceToken : null,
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

  if (url.pathname === "/" && read) {
    return finish(
      json({
        service: "lidom-api",
        docs: [
          "GET /api/health",
          "GET /api/teams",
          "GET /api/scores?date=YYYY-MM-DD",
          "GET /api/games/:gamePk",
          "GET /api/standings?season=YYYY",
          "GET /api/schedule?teamId=&startDate=&endDate=",
          "GET /api/teams/:teamId/roster?season=YYYY",
        ],
      }),
    );
  }

  return finish(errorResponse(404, "Not found"));
}
