import { HttpError } from "./http";
import { storedLanguage, type PushLanguage } from "./http";
import type { GameComment, GameStateSnapshot, PickemPick, PickResult } from "./types";

export interface DeviceRecord {
  deviceToken: string;
  favoriteTeamId: number | null;
  gameStart: boolean;
  scoreChanges: boolean;
  finalScore: boolean;
  sandbox: boolean;
  language: PushLanguage;
}

export interface LiveActivityRecord {
  activityPushToken: string;
  gamePk: number;
  deviceToken: string | null;
  sandbox: boolean;
  language: PushLanguage;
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
    language: PushLanguage;
  },
): Promise<void> {
  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO devices (
         device_token, favorite_team_id, game_start, score_changes, final_score, sandbox, language, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(device_token) DO UPDATE SET
         favorite_team_id = excluded.favorite_team_id,
         game_start = excluded.game_start,
         score_changes = excluded.score_changes,
         final_score = excluded.final_score,
         sandbox = excluded.sandbox,
         language = excluded.language,
         updated_at = excluded.updated_at`,
    )
    .bind(
      input.deviceToken,
      input.favoriteTeamId,
      input.gameStart ? 1 : 0,
      input.scoreChanges ? 1 : 0,
      input.finalScore ? 1 : 0,
      input.sandbox ? 1 : 0,
      input.language,
      ts,
      ts,
    )
    .run();
  // Keep this phone's Live Activities in the same language as its alerts.
  await db
    .prepare("UPDATE live_activities SET language = ?, updated_at = ? WHERE device_token = ?")
    .bind(input.language, ts, input.deviceToken)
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
    language: PushLanguage;
  },
): Promise<void> {
  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO live_activities (
         activity_push_token, game_pk, device_token, sandbox, language, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(activity_push_token) DO UPDATE SET
         game_pk = excluded.game_pk,
         device_token = excluded.device_token,
         sandbox = excluded.sandbox,
         language = excluded.language,
         updated_at = excluded.updated_at`,
    )
    .bind(
      input.activityPushToken,
      input.gamePk,
      input.deviceToken,
      input.sandbox ? 1 : 0,
      input.language,
      ts,
      ts,
    )
    .run();
  // A Live Activity push token can rotate. Once this phone registers a new token
  // for the same game, stop pushing the previous token for that activity.
  if (input.deviceToken) {
    await db
      .prepare(
        `DELETE FROM live_activities
         WHERE device_token = ? AND game_pk = ? AND activity_push_token != ?`,
      )
      .bind(input.deviceToken, input.gamePk, input.activityPushToken)
      .run();
  }
}

/** Language saved for a registered device, or null when the device is unknown. */
export async function deviceLanguage(db: D1Database, deviceToken: string): Promise<PushLanguage | null> {
  const row = await db
    .prepare("SELECT language FROM devices WHERE device_token = ?")
    .bind(deviceToken)
    .first<{ language: string | null }>();
  if (!row) return null;
  return storedLanguage(row.language);
}

export async function deleteLiveActivity(db: D1Database, activityPushToken: string): Promise<void> {
  await db.prepare("DELETE FROM live_activities WHERE activity_push_token = ?").bind(activityPushToken).run();
}

export async function devicesForTeam(db: D1Database, teamId: number): Promise<DeviceRecord[]> {
  const result = await db
    .prepare(
      `SELECT device_token, favorite_team_id, game_start, score_changes, final_score, sandbox, language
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
      language: string | null;
    }>();

  return (result.results ?? []).map((row) => ({
    deviceToken: row.device_token,
    favoriteTeamId: row.favorite_team_id,
    gameStart: !!row.game_start,
    scoreChanges: !!row.score_changes,
    finalScore: !!row.final_score,
    sandbox: !!row.sandbox,
    language: storedLanguage(row.language),
  }));
}

export async function liveActivitiesForGame(db: D1Database, gamePk: number): Promise<LiveActivityRecord[]> {
  const result = await db
    .prepare(
      `SELECT activity_push_token, game_pk, device_token, sandbox, language
       FROM live_activities WHERE game_pk = ?`,
    )
    .bind(gamePk)
    .all<{
      activity_push_token: string;
      game_pk: number;
      device_token: string | null;
      sandbox: number;
      language: string | null;
    }>();

  return (result.results ?? []).map((row) => ({
    activityPushToken: row.activity_push_token,
    gamePk: row.game_pk,
    deviceToken: row.device_token,
    sandbox: !!row.sandbox,
    language: storedLanguage(row.language),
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


const communityTablesReady = new WeakSet<D1Database>();

export async function ensureCommunityTables(db: D1Database): Promise<void> {
  if (communityTablesReady.has(db)) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS game_comments (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         game_pk INTEGER NOT NULL,
         nickname TEXT NOT NULL,
         team_id INTEGER,
         body TEXT NOT NULL,
         created_at TEXT NOT NULL,
         ip_hash TEXT
       )`,
    )
    .run();
  await db
    .prepare(
      "CREATE INDEX IF NOT EXISTS idx_game_comments_game_created ON game_comments (game_pk, created_at DESC)",
    )
    .run();
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS pickem_picks (
         device_id TEXT NOT NULL,
         nickname TEXT NOT NULL,
         game_pk INTEGER NOT NULL,
         game_date TEXT NOT NULL,
         picked_team_id INTEGER NOT NULL,
         result TEXT,
         created_at TEXT NOT NULL,
         updated_at TEXT NOT NULL,
         PRIMARY KEY (device_id, game_pk)
       )`,
    )
    .run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_pickem_picks_date ON pickem_picks (game_date)").run();
  await db
    .prepare("CREATE INDEX IF NOT EXISTS idx_pickem_picks_device_date ON pickem_picks (device_id, game_date DESC)")
    .run();
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS comment_reactions (
         comment_id INTEGER NOT NULL,
         user_id TEXT NOT NULL,
         emoji TEXT NOT NULL,
         created_at TEXT NOT NULL DEFAULT (datetime('now')),
         PRIMARY KEY (comment_id, user_id, emoji)
       )`,
    )
    .run();
  await db
    .prepare("CREATE INDEX IF NOT EXISTS idx_comment_reactions_comment ON comment_reactions (comment_id)")
    .run();
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS comment_reports (
         comment_id INTEGER NOT NULL,
         reporter_key TEXT NOT NULL,
         reason TEXT NOT NULL DEFAULT 'objectionable',
         created_at TEXT NOT NULL DEFAULT (datetime('now')),
         PRIMARY KEY (comment_id, reporter_key)
       )`,
    )
    .run();
  await db
    .prepare("CREATE INDEX IF NOT EXISTS idx_comment_reports_comment ON comment_reports (comment_id)")
    .run();
  communityTablesReady.add(db);
}

export async function listGameComments(
  db: D1Database,
  gamePk: number,
  limit = 50,
  viewerUserId?: string | null,
): Promise<GameComment[]> {
  await ensureCommunityTables(db);
  const clamped = Math.max(1, Math.min(100, limit));
  const result = await db
    .prepare(
      `SELECT id, game_pk, nickname, team_id, body, created_at
       FROM game_comments
       WHERE game_pk = ?
       ORDER BY created_at DESC, id DESC
       LIMIT ?`,
    )
    .bind(gamePk, clamped)
    .all<{
      id: number;
      game_pk: number;
      nickname: string;
      team_id: number | null;
      body: string;
      created_at: string;
    }>();

  const rawRows = result.results ?? [];
  if (rawRows.length === 0) return [];

  // Exclude comments auto-hidden by community reports (>= AUTO_HIDE_REPORT_THRESHOLD)
  const rawIds = rawRows.map((r) => Number(r.id));
  const rawPlaceholders = rawIds.map(() => "?").join(", ");
  const reportRes = await db
    .prepare(
      `SELECT comment_id, COUNT(*) AS cnt
       FROM comment_reports
       WHERE comment_id IN (${rawPlaceholders})
       GROUP BY comment_id`,
    )
    .bind(...rawIds)
    .all<{ comment_id: number; cnt: number }>();
  const hiddenIds = new Set<number>();
  for (const r of reportRes.results ?? []) {
    if (Number(r.cnt) >= AUTO_HIDE_REPORT_THRESHOLD) {
      hiddenIds.add(Number(r.comment_id));
    }
  }
  const rows = rawRows.filter((r) => !hiddenIds.has(Number(r.id)));
  if (rows.length === 0) return [];

  const ids = rows.map((r) => Number(r.id));
  const placeholders = ids.map(() => "?").join(", ");
  const reactionsMap = new Map<number, Record<string, number>>();
  const viewerMap = new Map<number, string[]>();

  const countsRes = await db
    .prepare(
      `SELECT comment_id, emoji, COUNT(*) AS cnt
       FROM comment_reactions
       WHERE comment_id IN (${placeholders})
       GROUP BY comment_id, emoji`,
    )
    .bind(...ids)
    .all<{ comment_id: number; emoji: string; cnt: number }>();

  for (const r of countsRes.results ?? []) {
    const cid = Number(r.comment_id);
    const map = reactionsMap.get(cid) ?? {};
    map[r.emoji] = Number(r.cnt);
    reactionsMap.set(cid, map);
  }

  if (viewerUserId) {
    const viewerRes = await db
      .prepare(
        `SELECT comment_id, emoji
         FROM comment_reactions
         WHERE user_id = ? AND comment_id IN (${placeholders})`,
      )
      .bind(viewerUserId, ...ids)
      .all<{ comment_id: number; emoji: string }>();

    for (const r of viewerRes.results ?? []) {
      const cid = Number(r.comment_id);
      const list = viewerMap.get(cid) ?? [];
      list.push(r.emoji);
      viewerMap.set(cid, list);
    }
  }

  return rows.map((row) => {
    const cid = Number(row.id);
    return {
      id: cid,
      gamePk: Number(row.game_pk),
      nickname: row.nickname,
      teamId: row.team_id == null ? null : Number(row.team_id),
      body: row.body,
      createdAt: row.created_at,
      reactions: reactionsMap.get(cid) ?? {},
      viewerReactions: viewerMap.get(cid) ?? [],
    };
  });
}

export async function insertGameComment(
  db: D1Database,
  input: {
    gamePk: number;
    userId?: string | null;
    nickname: string;
    teamId: number | null;
    body: string;
    ipHash: string;
  },
): Promise<GameComment> {
  await ensureCommunityTables(db);
  const createdAt = nowIso();
  await db
    .prepare(
      `INSERT INTO game_comments (game_pk, user_id, nickname, team_id, body, created_at, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(input.gamePk, input.userId ?? null, input.nickname, input.teamId, input.body, createdAt, input.ipHash)
    .run();

  const inserted = await db
    .prepare(
      `SELECT id, game_pk, nickname, team_id, body, created_at
       FROM game_comments
       WHERE game_pk = ? AND nickname = ? AND created_at = ?
       ORDER BY id DESC
       LIMIT 1`,
    )
    .bind(input.gamePk, input.nickname, createdAt)
    .first<{
      id: number;
      game_pk: number;
      nickname: string;
      team_id: number | null;
      body: string;
      created_at: string;
    }>();

  return {
    id: Number(inserted?.id ?? 0),
    gamePk: input.gamePk,
    nickname: input.nickname,
    teamId: input.teamId,
    body: input.body,
    createdAt,
    reactions: {},
    viewerReactions: [],
  };
}

export async function getLatestCommentTimeForUser(db: D1Database, userId: string): Promise<string | null> {
  await ensureCommunityTables(db);
  const row = await db
    .prepare("SELECT created_at FROM game_comments WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 1")
    .bind(userId)
    .first<{ created_at: string }>();
  return row?.created_at ?? null;
}

export async function listRecentCommentBodiesForUser(
  db: D1Database,
  userId: string,
  sinceIso: string,
): Promise<string[]> {
  await ensureCommunityTables(db);
  const res = await db
    .prepare("SELECT body FROM game_comments WHERE user_id = ? AND created_at >= ? ORDER BY created_at DESC LIMIT 20")
    .bind(userId, sinceIso)
    .all<{ body: string }>();
  return (res.results ?? []).map((r) => r.body);
}

export async function listRecentCommentBodiesForGame(
  db: D1Database,
  gamePk: number,
  sinceIso: string,
): Promise<string[]> {
  await ensureCommunityTables(db);
  const res = await db
    .prepare("SELECT body FROM game_comments WHERE game_pk = ? AND created_at >= ? ORDER BY created_at DESC LIMIT 30")
    .bind(gamePk, sinceIso)
    .all<{ body: string }>();
  return (res.results ?? []).map((r) => r.body);
}

export async function commentExistsOnGame(db: D1Database, gamePk: number, commentId: number): Promise<boolean> {
  await ensureCommunityTables(db);
  const row = await db
    .prepare("SELECT id FROM game_comments WHERE id = ? AND game_pk = ?")
    .bind(commentId, gamePk)
    .first<{ id: number }>();
  return Boolean(row);
}

export async function getCommentReactions(
  db: D1Database,
  commentId: number,
  viewerUserId?: string | null,
): Promise<{ reactions: Record<string, number>; viewerReactions: string[] }> {
  await ensureCommunityTables(db);
  const countsRes = await db
    .prepare("SELECT emoji, COUNT(*) AS cnt FROM comment_reactions WHERE comment_id = ? GROUP BY emoji")
    .bind(commentId)
    .all<{ emoji: string; cnt: number }>();
  const reactions: Record<string, number> = {};
  for (const r of countsRes.results ?? []) {
    reactions[r.emoji] = Number(r.cnt);
  }
  let viewerReactions: string[] = [];
  if (viewerUserId) {
    const viewerRes = await db
      .prepare("SELECT emoji FROM comment_reactions WHERE comment_id = ? AND user_id = ?")
      .bind(commentId, viewerUserId)
      .all<{ emoji: string }>();
    viewerReactions = (viewerRes.results ?? []).map((r) => r.emoji);
  }
  return { reactions, viewerReactions };
}

export async function toggleCommentReaction(
  db: D1Database,
  commentId: number,
  userId: string,
  emoji: string,
): Promise<{ reactions: Record<string, number>; viewerReactions: string[] }> {
  await ensureCommunityTables(db);
  const existing = await db
    .prepare("SELECT 1 AS present FROM comment_reactions WHERE comment_id = ? AND user_id = ? AND emoji = ?")
    .bind(commentId, userId, emoji)
    .first<{ present: number }>();

  if (existing) {
    await db
      .prepare("DELETE FROM comment_reactions WHERE comment_id = ? AND user_id = ? AND emoji = ?")
      .bind(commentId, userId, emoji)
      .run();
  } else {
    await db
      .prepare("INSERT INTO comment_reactions (comment_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?)")
      .bind(commentId, userId, emoji, nowIso())
      .run();
  }

  return getCommentReactions(db, commentId, userId);
}

function mapPickRow(row: {
  device_id: string;
  user_id?: string | null;
  nickname: string;
  game_pk: number;
  game_date: string;
  picked_team_id: number;
  result: string | null;
  created_at: string;
  updated_at: string;
}): PickemPick {
  return {
    deviceId: row.device_id,
    userId: row.user_id ?? null,
    nickname: row.nickname,
    gamePk: Number(row.game_pk),
    gameDate: row.game_date,
    pickedTeamId: Number(row.picked_team_id),
    result: (row.result === "win" || row.result === "loss" ? row.result : null) as PickResult,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function upsertPickemPick(
  db: D1Database,
  input: {
    deviceId: string;
    userId?: string | null;
    nickname: string;
    gamePk: number;
    gameDate: string;
    pickedTeamId: number;
  },
): Promise<PickemPick> {
  await ensureCommunityTables(db);
  const existing = await db
    .prepare("SELECT result FROM pickem_picks WHERE device_id = ? AND game_pk = ?")
    .bind(input.deviceId, input.gamePk)
    .first<{ result: string | null }>();
  if (existing && existing.result !== null) {
    throw new HttpError(409, "Graded picks cannot be modified", { code: "PICK_ALREADY_GRADED" });
  }
  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO pickem_picks (
         device_id, user_id, nickname, game_pk, game_date, picked_team_id, result, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)
       ON CONFLICT(device_id, game_pk) DO UPDATE SET
         user_id = COALESCE(excluded.user_id, pickem_picks.user_id),
         nickname = excluded.nickname,
         game_date = excluded.game_date,
         picked_team_id = excluded.picked_team_id,
         updated_at = excluded.updated_at`,
    )
    .bind(input.deviceId, input.userId ?? null, input.nickname, input.gamePk, input.gameDate, input.pickedTeamId, ts, ts)
    .run();

  const row = await db
    .prepare(
      `SELECT device_id, user_id, nickname, game_pk, game_date, picked_team_id, result, created_at, updated_at
       FROM pickem_picks
       WHERE device_id = ? AND game_pk = ?`,
    )
    .bind(input.deviceId, input.gamePk)
    .first<{
      device_id: string;
      user_id?: string | null;
      nickname: string;
      game_pk: number;
      game_date: string;
      picked_team_id: number;
      result: string | null;
      created_at: string;
      updated_at: string;
    }>();

  if (row) return mapPickRow(row);
  return {
    deviceId: input.deviceId,
    userId: input.userId ?? null,
    nickname: input.nickname,
    gamePk: input.gamePk,
    gameDate: input.gameDate,
    pickedTeamId: input.pickedTeamId,
    result: null,
    createdAt: ts,
    updatedAt: ts,
  };
}

export async function listPicksForUser(db: D1Database, userId: string): Promise<PickemPick[]> {
  await ensureCommunityTables(db);
  const deviceKey = `usr_${userId}`;
  const result = await db
    .prepare(
      `SELECT device_id, user_id, nickname, game_pk, game_date, picked_team_id, result, created_at, updated_at
       FROM pickem_picks
       WHERE user_id = ? OR device_id = ?
       ORDER BY game_date DESC, updated_at DESC`,
    )
    .bind(userId, deviceKey)
    .all<{
      device_id: string;
      user_id?: string | null;
      nickname: string;
      game_pk: number;
      game_date: string;
      picked_team_id: number;
      result: string | null;
      created_at: string;
      updated_at: string;
    }>();
  return (result.results ?? []).map(mapPickRow);
}

export async function listPicksForDevice(db: D1Database, deviceId: string): Promise<PickemPick[]> {
  await ensureCommunityTables(db);
  const result = await db
    .prepare(
      `SELECT device_id, nickname, game_pk, game_date, picked_team_id, result, created_at, updated_at
       FROM pickem_picks
       WHERE device_id = ?
       ORDER BY game_date DESC, updated_at DESC`,
    )
    .bind(deviceId)
    .all<{
      device_id: string;
      nickname: string;
      game_pk: number;
      game_date: string;
      picked_team_id: number;
      result: string | null;
      created_at: string;
      updated_at: string;
    }>();
  return (result.results ?? []).map(mapPickRow);
}

export async function listAllPickemPicks(db: D1Database): Promise<PickemPick[]> {
  await ensureCommunityTables(db);
  const result = await db
    .prepare(
      `SELECT device_id, user_id, nickname, game_pk, game_date, picked_team_id, result, created_at, updated_at
       FROM pickem_picks
       ORDER BY game_date DESC, updated_at DESC`,
    )
    .all<{
      device_id: string;
      nickname: string;
      game_pk: number;
      game_date: string;
      picked_team_id: number;
      result: string | null;
      created_at: string;
      updated_at: string;
    }>();
  return (result.results ?? []).map(mapPickRow);
}

export async function listUngradedPickemDates(db: D1Database, upToDate: string): Promise<string[]> {
  await ensureCommunityTables(db);
  const result = await db
    .prepare(
      `SELECT DISTINCT game_date
       FROM pickem_picks
       WHERE result IS NULL AND game_date <= ?
       ORDER BY game_date DESC`,
    )
    .bind(upToDate)
    .all<{ game_date: string }>();
  return (result.results ?? []).map((r) => r.game_date);
}

export async function listUngradedPicksForDate(db: D1Database, gameDate: string): Promise<PickemPick[]> {
  await ensureCommunityTables(db);
  const result = await db
    .prepare(
      `SELECT device_id, nickname, game_pk, game_date, picked_team_id, result, created_at, updated_at
       FROM pickem_picks
       WHERE result IS NULL AND game_date = ?`,
    )
    .bind(gameDate)
    .all<{
      device_id: string;
      nickname: string;
      game_pk: number;
      game_date: string;
      picked_team_id: number;
      result: string | null;
      created_at: string;
      updated_at: string;
    }>();
  return (result.results ?? []).map(mapPickRow);
}

export async function updatePickResult(
  db: D1Database,
  deviceId: string,
  gamePk: number,
  result: "win" | "loss",
): Promise<void> {
  await ensureCommunityTables(db);
  await db
    .prepare("UPDATE pickem_picks SET result = ?, updated_at = ? WHERE device_id = ? AND game_pk = ?")
    .bind(result, nowIso(), deviceId, gamePk)
    .run();
}


export const AUTO_HIDE_REPORT_THRESHOLD = 3;

export async function reportGameComment(
  db: D1Database,
  commentId: number,
  reporterKey: string,
  reason = "objectionable",
): Promise<{ reportCount: number; hidden: boolean }> {
  await ensureCommunityTables(db);
  const cleanReason = reason.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, 100) || "objectionable";
  const existing = await db
    .prepare("SELECT 1 AS present FROM comment_reports WHERE comment_id = ? AND reporter_key = ?")
    .bind(commentId, reporterKey)
    .first<{ present: number }>();

  if (!existing) {
    await db
      .prepare("INSERT INTO comment_reports (comment_id, reporter_key, reason, created_at) VALUES (?, ?, ?, ?)")
      .bind(commentId, reporterKey, cleanReason, nowIso())
      .run();
  }

  const countRow = await db
    .prepare("SELECT COUNT(*) AS cnt FROM comment_reports WHERE comment_id = ?")
    .bind(commentId)
    .first<{ cnt: number }>();
  const reportCount = Number(countRow?.cnt ?? 0);
  return {
    reportCount,
    hidden: reportCount >= AUTO_HIDE_REPORT_THRESHOLD,
  };
}
