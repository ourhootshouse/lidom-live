import type { GameStateSnapshot } from "./types";

export interface DeviceRecord {
  deviceToken: string;
  favoriteTeamId: number | null;
  gameStart: boolean;
  scoreChanges: boolean;
  finalScore: boolean;
  sandbox: boolean;
}

export interface LiveActivityRecord {
  activityPushToken: string;
  gamePk: number;
  deviceToken: string | null;
  sandbox: boolean;
}

function nowIso(): string {
  return new Date().toISOString();
}

export async function upsertDevice(
  db: D1Database,
  input: {
    deviceToken: string;
    favoriteTeamId: number | null;
    gameStart: boolean;
    scoreChanges: boolean;
    finalScore: boolean;
    sandbox: boolean;
  },
): Promise<void> {
  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO devices (
         device_token, favorite_team_id, game_start, score_changes, final_score, sandbox, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(device_token) DO UPDATE SET
         favorite_team_id = excluded.favorite_team_id,
         game_start = excluded.game_start,
         score_changes = excluded.score_changes,
         final_score = excluded.final_score,
         sandbox = excluded.sandbox,
         updated_at = excluded.updated_at`,
    )
    .bind(
      input.deviceToken,
      input.favoriteTeamId,
      input.gameStart ? 1 : 0,
      input.scoreChanges ? 1 : 0,
      input.finalScore ? 1 : 0,
      input.sandbox ? 1 : 0,
      ts,
      ts,
    )
    .run();
}

export async function deleteDevice(db: D1Database, deviceToken: string): Promise<void> {
  await db.prepare("DELETE FROM live_activities WHERE device_token = ?").bind(deviceToken).run();
  await db.prepare("DELETE FROM devices WHERE device_token = ?").bind(deviceToken).run();
}

export async function upsertLiveActivity(
  db: D1Database,
  input: {
    activityPushToken: string;
    gamePk: number;
    deviceToken: string | null;
    sandbox: boolean;
  },
): Promise<void> {
  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO live_activities (
         activity_push_token, game_pk, device_token, sandbox, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(activity_push_token) DO UPDATE SET
         game_pk = excluded.game_pk,
         device_token = excluded.device_token,
         sandbox = excluded.sandbox,
         updated_at = excluded.updated_at`,
    )
    .bind(input.activityPushToken, input.gamePk, input.deviceToken, input.sandbox ? 1 : 0, ts, ts)
    .run();
}

export async function deleteLiveActivity(db: D1Database, activityPushToken: string): Promise<void> {
  await db.prepare("DELETE FROM live_activities WHERE activity_push_token = ?").bind(activityPushToken).run();
}

export async function devicesForTeam(db: D1Database, teamId: number): Promise<DeviceRecord[]> {
  const result = await db
    .prepare(
      `SELECT device_token, favorite_team_id, game_start, score_changes, final_score, sandbox
       FROM devices WHERE favorite_team_id = ?`,
    )
    .bind(teamId)
    .all<{
      device_token: string;
      favorite_team_id: number | null;
      game_start: number;
      score_changes: number;
      final_score: number;
      sandbox: number;
    }>();

  return (result.results ?? []).map((row) => ({
    deviceToken: row.device_token,
    favoriteTeamId: row.favorite_team_id,
    gameStart: !!row.game_start,
    scoreChanges: !!row.score_changes,
    finalScore: !!row.final_score,
    sandbox: !!row.sandbox,
  }));
}

export async function liveActivitiesForGame(db: D1Database, gamePk: number): Promise<LiveActivityRecord[]> {
  const result = await db
    .prepare(
      `SELECT activity_push_token, game_pk, device_token, sandbox
       FROM live_activities WHERE game_pk = ?`,
    )
    .bind(gamePk)
    .all<{
      activity_push_token: string;
      game_pk: number;
      device_token: string | null;
      sandbox: number;
    }>();

  return (result.results ?? []).map((row) => ({
    activityPushToken: row.activity_push_token,
    gamePk: row.game_pk,
    deviceToken: row.device_token,
    sandbox: !!row.sandbox,
  }));
}

export async function getGameState(db: D1Database, gamePk: number): Promise<GameStateSnapshot | null> {
  const row = await db
    .prepare("SELECT payload FROM game_states WHERE game_pk = ?")
    .bind(gamePk)
    .first<{ payload: string | null }>();
  if (!row?.payload) return null;
  return JSON.parse(row.payload) as GameStateSnapshot;
}

export async function listLiveGameStates(db: D1Database): Promise<GameStateSnapshot[]> {
  const result = await db
    .prepare("SELECT payload FROM game_states WHERE abstract_state = 'Live'")
    .all<{ payload: string | null }>();
  return (result.results ?? [])
    .map((row) => (row.payload ? (JSON.parse(row.payload) as GameStateSnapshot) : null))
    .filter((row): row is GameStateSnapshot => row != null);
}

export async function saveGameState(db: D1Database, state: GameStateSnapshot): Promise<void> {
  await db
    .prepare(
      `INSERT INTO game_states (
         game_pk, official_date, abstract_state, detailed_state, away_team_id, home_team_id,
         away_score, home_score, inning, is_top_inning, outs, on_first, on_second, on_third,
         last_play, payload, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(game_pk) DO UPDATE SET
         official_date = excluded.official_date,
         abstract_state = excluded.abstract_state,
         detailed_state = excluded.detailed_state,
         away_team_id = excluded.away_team_id,
         home_team_id = excluded.home_team_id,
         away_score = excluded.away_score,
         home_score = excluded.home_score,
         inning = excluded.inning,
         is_top_inning = excluded.is_top_inning,
         outs = excluded.outs,
         on_first = excluded.on_first,
         on_second = excluded.on_second,
         on_third = excluded.on_third,
         last_play = excluded.last_play,
         payload = excluded.payload,
         updated_at = excluded.updated_at`,
    )
    .bind(
      state.gamePk,
      state.officialDate,
      state.abstractState,
      state.detailedState,
      state.awayTeamId,
      state.homeTeamId,
      state.awayScore,
      state.homeScore,
      state.inning,
      state.isTopInning == null ? null : state.isTopInning ? 1 : 0,
      state.outs,
      state.onFirst ? 1 : 0,
      state.onSecond ? 1 : 0,
      state.onThird ? 1 : 0,
      state.lastPlay,
      JSON.stringify(state),
      nowIso(),
    )
    .run();
}
