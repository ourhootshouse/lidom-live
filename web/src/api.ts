import { readSessionToken } from "./prefs";
import type {
  AuthUser,
  GameComment,
  GameCommentsResponse,
  GameDetail,
  HumanCheckChallenge,
  ReactionEmoji,
  PickemPick,
  PickemResponse,
  NewsResponse,
  PickemStats,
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

function authHeaders(extra: Record<string, string> = {}, includeAuth = false): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json", ...extra };
  if (includeAuth) {
    const token = readSessionToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function getJson<T>(path: string, query: Record<string, string> = {}, includeAuth = false): Promise<T> {
  const url = new URL(path, `${API_BASE}/`);
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  const response = await fetch(url.toString(), {
    method: "GET",
    headers: authHeaders({}, includeAuth),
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

async function sendJson<T>(
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  includeAuth = true,
): Promise<T> {
  const url = new URL(path, `${API_BASE}/`);
  const hasBody = body !== undefined;
  const response = await fetch(url.toString(), {
    method,
    headers: authHeaders(hasBody ? { "Content-Type": "application/json" } : {}, includeAuth),
    body: hasBody ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    let msg = `HTTP ${response.status}`;
    try {
      const err = (await response.json()) as { error?: string };
      if (err?.error) msg = err.error;
    } catch {
      // ignore
    }
    throw new ApiError(msg, response.status);
  }
  return (await response.json()) as T;
}

export async function checkUsernameAvailable(
  username: string,
): Promise<{ available: boolean; username?: string; reason?: string }> {
  return getJson<{ available: boolean; username?: string; reason?: string }>(
    "/api/auth/username-available",
    { username },
    true,
  );
}

export async function fetchHumanCheck(): Promise<HumanCheckChallenge> {
  return getJson<HumanCheckChallenge>("/api/auth/human-check");
}

export async function registerAccount(input: {
  email: string;
  password: string;
  username: string;
  favoriteTeamId?: number | null;
  turnstileToken?: string;
  humanCheckToken?: string;
  humanCheckAnswer?: string;
  website?: string;
}): Promise<{ ok: boolean; user: AuthUser; sessionToken: string }> {
  return sendJson("POST", "/api/auth/register", input, false);
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<{ ok: boolean; user: AuthUser; sessionToken: string }> {
  return sendJson("POST", "/api/auth/login", input, false);
}

export async function fetchMe(): Promise<AuthUser> {
  const res = await getJson<{ user: AuthUser }>("/api/auth/me", {}, true);
  return res.user;
}

export async function updateMe(input: {
  username?: string;
  favoriteTeamId?: number | null;
}): Promise<AuthUser> {
  const res = await sendJson<{ ok: boolean; user: AuthUser }>("PATCH", "/api/auth/me", input, true);
  return res.user;
}

export async function logoutAccount(): Promise<void> {
  await sendJson("POST", "/api/auth/logout", undefined, true);
}

export async function deleteAccount(): Promise<void> {
  await sendJson("DELETE", "/api/auth/account", undefined, true);
}

export async function fetchComments(gamePk: number, limit = 50): Promise<GameCommentsResponse> {
  assertGamePk(gamePk);
  return getJson<GameCommentsResponse>(`/api/games/${gamePk}/comments`, { limit: String(limit) }, true);
}

export async function postComment(
  gamePk: number,
  input: { teamId: number | null; body: string; turnstileToken?: string },
): Promise<GameComment> {
  assertGamePk(gamePk);
  const res = await sendJson<{ ok: boolean; comment: GameComment }>("POST", `/api/games/${gamePk}/comments`, input, true);
  return res.comment;
}

export async function reportComment(
  gamePk: number,
  commentId: number,
  reason = "objectionable",
): Promise<{ ok: boolean; commentId: number; reportCount: number; hidden: boolean }> {
  assertGamePk(gamePk);
  return sendJson("POST", `/api/games/${gamePk}/comments/${commentId}/report`, { reason }, true);
}

export async function toggleCommentReaction(
  gamePk: number,
  commentId: number,
  emoji: ReactionEmoji,
): Promise<{ commentId: number; reactions: Record<string, number>; viewerReactions: string[] }> {
  assertGamePk(gamePk);
  return sendJson("POST", `/api/games/${gamePk}/comments/${commentId}/reactions`, { emoji }, true);
}

export async function fetchPickem(date: string, deviceId?: string): Promise<PickemResponse> {
  assertDate(date, "date");
  const query: Record<string, string> = { date };
  if (!readSessionToken() && deviceId) query.deviceId = deviceId;
  return getJson<PickemResponse>("/api/pickem", query, true);
}

export async function submitPick(input: {
  gamePk: number;
  gameDate: string;
  pickedTeamId: number;
}): Promise<{ ok: boolean; pick: PickemPick; stats: PickemStats }> {
  assertGamePk(input.gamePk);
  assertDate(input.gameDate, "gameDate");
  return sendJson<{ ok: boolean; pick: PickemPick; stats: PickemStats }>("POST", "/api/pickem", input, true);
}

export async function fetchNews(params: {
  team?: "all" | "league" | number;
  includeLeague?: boolean;
  category?: string;
  limit?: number;
  cursor?: string | null;
}): Promise<NewsResponse> {
  const query: Record<string, string> = {};
  if (params.team === "league") {
    query.league = "1";
  } else if (typeof params.team === "number") {
    query.team = String(params.team);
    query.includeLeague = params.includeLeague === false ? "0" : "1";
  } else {
    query.team = "all";
  }
  if (params.category && params.category !== "all") {
    query.category = params.category;
  }
  if (params.limit) {
    query.limit = String(params.limit);
  }
  if (params.cursor) {
    query.cursor = params.cursor;
  }
  return getJson<NewsResponse>("/api/news", query);
}
