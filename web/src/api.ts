import type {
  GameDetail,
  RosterResponse,
  ScheduleResponse,
  ScoresResponse,
  StandingsResponse,
  Team,
} from "./types";
import { SEASON, isLidomTeamId } from "./teams";
import { calendarDaySpan, isValidCalendarDate } from "./dates";

export const API_BASE = "https://lidom-api.ourhootshouse.workers.dev";

export class ApiError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function assertSeason(season: string): void {
  if (!/^\d{4}$/.test(season)) {
    throw new ApiError("season must be a 4-digit year");
  }
}

function assertDate(value: string, label: string): void {
  if (!isValidCalendarDate(value)) {
    throw new ApiError(`${label} must be a real YYYY-MM-DD calendar date`);
  }
}

function assertGamePk(gamePk: number): void {
  if (!Number.isInteger(gamePk) || gamePk < 1 || gamePk > 9_999_999_999) {
    throw new ApiError("gamePk must be a positive integer");
  }
}

async function getJson<T>(path: string, query: Record<string, string> = {}): Promise<T> {
  const url = new URL(path, `${API_BASE}/`);
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  const response = await fetch(url.toString(), {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new ApiError(`HTTP ${response.status}`, response.status);
  }
  try {
    return (await response.json()) as T;
  } catch (error) {
    throw new ApiError(error instanceof Error ? error.message : "Invalid JSON");
  }
}

export async function fetchTeams(season = SEASON): Promise<Team[]> {
  assertSeason(season);
  const payload = await getJson<{ teams: Team[] }>("/api/teams", { season });
  return payload.teams;
}

export async function fetchScores(date: string): Promise<ScoresResponse> {
  assertDate(date, "date");
  return getJson<ScoresResponse>("/api/scores", { date });
}

export async function fetchGame(gamePk: number): Promise<GameDetail> {
  assertGamePk(gamePk);
  return getJson<GameDetail>(`/api/games/${gamePk}`);
}

export async function fetchStandings(season = SEASON): Promise<StandingsResponse> {
  assertSeason(season);
  return getJson<StandingsResponse>("/api/standings", { season });
}

export async function fetchSchedule(options: {
  teamId?: number | null;
  startDate: string;
  endDate: string;
}): Promise<ScheduleResponse> {
  assertDate(options.startDate, "startDate");
  assertDate(options.endDate, "endDate");
  const span = calendarDaySpan(options.startDate, options.endDate);
  if (span < 0) throw new ApiError("endDate must be on or after startDate");
  if (span > 45) throw new ApiError("schedule range cannot exceed 45 days");
  const query: Record<string, string> = {
    startDate: options.startDate,
    endDate: options.endDate,
  };
  if (options.teamId != null) {
    if (!isLidomTeamId(options.teamId)) throw new ApiError("Unknown LIDOM teamId");
    query.teamId = String(options.teamId);
  }
  return getJson<ScheduleResponse>("/api/schedule", query);
}

export async function fetchRoster(teamId: number, season = SEASON): Promise<RosterResponse> {
  if (!isLidomTeamId(teamId)) throw new ApiError("Unknown LIDOM team");
  assertSeason(season);
  return getJson<RosterResponse>(`/api/teams/${teamId}/roster`, { season });
}

export function isLiveGame(game: { abstractState: string }): boolean {
  return game.abstractState === "Live";
}

export function isFinalGame(game: { abstractState: string }): boolean {
  return game.abstractState === "Final";
}

export function hasStarted(game: { abstractState: string }): boolean {
  return isLiveGame(game) || isFinalGame(game);
}

export function visibleScore(game: { abstractState: string }, score: number | null): number | null {
  return hasStarted(game) ? score : null;
}

export function winnerIsAway(game: { abstractState: string; away: { score: number | null }; home: { score: number | null } }): boolean | null {
  if (game.abstractState !== "Final" || game.away.score == null || game.home.score == null || game.away.score === game.home.score) {
    return null;
  }
  return game.away.score > game.home.score;
}

export function involvesTeam(game: { away: { id: number }; home: { id: number } }, teamId: number): boolean {
  return game.away.id === teamId || game.home.id === teamId;
}
