import { cachedJson } from "./cache";
import { deleteDevice, deleteLiveActivity, upsertDevice, upsertLiveActivity } from "./db";
import { currentLidomSeason, defaultSeason, type AppEnv } from "./env";
import { errorResponse, isIsoDate, json, parseBoolean, readJson } from "./http";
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
import { buildStandings } from "./standings";
import { isLidomTeamId, LIDOM_TEAMS } from "./teams";

export interface RouteDeps {
  mlb?: MlbFetcher;
}

function seasonParam(url: URL, env: AppEnv): string {
  return url.searchParams.get("season") || defaultSeason(env) || currentLidomSeason();
}

function todayAst(): string {
  const ast = new Date(Date.now() - 4 * 60 * 60 * 1000);
  return ast.toISOString().slice(0, 10);
}

export async function handleApi(request: Request, env: AppEnv, deps: RouteDeps = {}): Promise<Response> {
  const url = new URL(request.url);
  const mlb = deps.mlb ?? createMlbFetcher(env);

  if (request.method === "OPTIONS") {
    return json({ ok: true });
  }

  if (url.pathname === "/api/health" && request.method === "GET") {
    return json({
      ok: true,
      service: "lidom-api",
      league: "LIDOM",
      time: new Date().toISOString(),
    });
  }

  if (url.pathname === "/api/teams" && request.method === "GET") {
    const season = seasonParam(url, env);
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
    return json({ season, teams });
  }

  if (url.pathname === "/api/scores" && request.method === "GET") {
    const date = url.searchParams.get("date") || todayAst();
    if (!isIsoDate(date)) return errorResponse(400, "date must be YYYY-MM-DD");
    const games = await cachedJson(env.DB, `scores:${date}`, 12, async () => {
      const payload = await mlb(schedulePath(env, { date }));
      return flattenSchedule(payload);
    });
    const live = games.some((game) => game.abstractState === "Live");
    return json({ date, live, games });
  }

  const gameMatch = url.pathname.match(/^\/api\/games\/(\d+)$/);
  if (gameMatch && request.method === "GET") {
    const gamePk = Number(gameMatch[1]);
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
    return json(detail);
  }

  if (url.pathname === "/api/standings" && request.method === "GET") {
    const season = seasonParam(url, env);
    const standings = await cachedJson(env.DB, `standings:${season}`, 60, async () => {
      const range = seasonDateRange(season);
      const [mlbStandings, roundRobinSchedule] = await Promise.all([
        mlb(standingsPath(env, season)),
        mlb(schedulePath(env, { startDate: range.startDate, endDate: range.endDate, gameType: "L", hydrate: "linescore,team" })),
      ]);
      return buildStandings(season, mlbStandings, roundRobinSchedule);
    });
    return json(standings);
  }

  if (url.pathname === "/api/schedule" && request.method === "GET") {
    const teamIdRaw = url.searchParams.get("teamId");
    const startDate = url.searchParams.get("startDate") || todayAst();
    const endDate = url.searchParams.get("endDate") || startDate;
    if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
      return errorResponse(400, "startDate and endDate must be YYYY-MM-DD");
    }
    const teamId = teamIdRaw ? Number(teamIdRaw) : null;
    if (teamId != null && !isLidomTeamId(teamId)) {
      return errorResponse(400, "Unknown LIDOM teamId");
    }
    const games = await cachedJson(env.DB, `schedule:${startDate}:${endDate}`, 60, async () => {
      const payload = await mlb(schedulePath(env, { startDate, endDate }));
      return flattenSchedule(payload);
    });
    const filtered = teamId == null ? games : games.filter((game) => game.away.id === teamId || game.home.id === teamId);
    return json({ startDate, endDate, teamId, games: filtered });
  }

  const rosterMatch = url.pathname.match(/^\/api\/teams\/(\d+)\/roster$/);
  if (rosterMatch && request.method === "GET") {
    const teamId = Number(rosterMatch[1]);
    if (!isLidomTeamId(teamId)) return errorResponse(404, "Unknown LIDOM team");
    const season = seasonParam(url, env);
    const roster = await cachedJson(env.DB, `roster:${teamId}:${season}`, 1800, async () => {
      const payload = await mlb(rosterPath(teamId, season));
      return normalizeRoster(teamId, season, payload);
    });
    return json(roster);
  }

  if (url.pathname === "/api/devices/register" && request.method === "POST") {
    const body = await readJson<{
      deviceToken?: string;
      favoriteTeamId?: number | null;
      preferences?: { gameStart?: boolean; scoreChanges?: boolean; finalScore?: boolean };
      sandbox?: boolean;
    }>(request);
    if (!body.deviceToken) return errorResponse(400, "deviceToken is required");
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

  const deviceMatch = url.pathname.match(/^\/api\/devices\/([^/]+)$/);
  if (deviceMatch && request.method === "DELETE") {
    await deleteDevice(env.DB, decodeURIComponent(deviceMatch[1]));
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
    if (!body.gamePk) return errorResponse(400, "gamePk is required");
    await upsertLiveActivity(env.DB, {
      activityPushToken: body.activityPushToken,
      gamePk: Number(body.gamePk),
      deviceToken: body.deviceToken ?? null,
      sandbox: parseBoolean(body.sandbox, false),
    });
    return json({ ok: true });
  }

  const activityMatch = url.pathname.match(/^\/api\/live-activities\/([^/]+)$/);
  if (activityMatch && request.method === "DELETE") {
    await deleteLiveActivity(env.DB, decodeURIComponent(activityMatch[1]));
    return json({ ok: true });
  }

  if (url.pathname === "/" && request.method === "GET") {
    return json({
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
    });
  }

  return errorResponse(404, "Not found");
}
