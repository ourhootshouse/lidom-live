import { leagueId, mlbBase, sportId, type AppEnv } from "./env";

export type MlbFetcher = (url: string) => Promise<unknown>;

export function createMlbFetcher(env: AppEnv, fetchImpl: typeof fetch = fetch): MlbFetcher {
  return async (path: string) => {
    const url = path.startsWith("http") ? path : `${mlbBase(env)}${path}`;
    const response = await fetchImpl(url, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error(`MLB Stats API ${response.status} for ${url}`);
    }
    return response.json();
  };
}

export function teamsPath(env: AppEnv, season: string): string {
  return `/teams?sportId=${sportId(env)}&leagueIds=${leagueId(env)}&season=${season}`;
}

export function schedulePath(
  env: AppEnv,
  params: { date?: string; startDate?: string; endDate?: string; gameType?: string; hydrate?: string },
): string {
  const search = new URLSearchParams({
    sportId: sportId(env),
    leagueId: leagueId(env),
  });
  if (params.date) search.set("date", params.date);
  if (params.startDate) search.set("startDate", params.startDate);
  if (params.endDate) search.set("endDate", params.endDate);
  if (params.gameType) search.set("gameType", params.gameType);
  search.set("hydrate", params.hydrate ?? "linescore,probablePitcher,flags,team");
  return `/schedule?${search.toString()}`;
}

export function standingsPath(env: AppEnv, season: string): string {
  return `/standings?leagueId=${leagueId(env)}&season=${season}&standingsTypes=regularSeason,postseason`;
}

export function boxscorePath(gamePk: number): string {
  return `/game/${gamePk}/boxscore`;
}

export function linescorePath(gamePk: number): string {
  return `/game/${gamePk}/linescore`;
}

export function playByPlayPath(gamePk: number): string {
  return `/game/${gamePk}/playByPlay`;
}

export function rosterPath(teamId: number, season: string): string {
  return `/teams/${teamId}/roster?season=${season}&rosterType=active`;
}

export function seasonDateRange(season: string): { startDate: string; endDate: string } {
  const year = Number(season);
  return {
    startDate: `${year}-10-01`,
    endDate: `${year + 1}-02-15`,
  };
}
