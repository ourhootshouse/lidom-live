import { pruneExpiredSessions } from "./auth";
import {
  apnsConfigured,
  createApnsClient,
  deviceWantsEvent,
  formatAlertPayload,
  formatLiveActivityPayload,
  missingApnsSecrets,
  type ApnsClient,
} from "./apns";
import { pruneExpiredCache } from "./cache";
import {
  deleteDevice,
  deleteLiveActivity,
  devicesForTeam,
  getGameState,
  listLiveGameStates,
  liveActivitiesForGame,
  saveGameState,
} from "./db";
import { diffGameState, isFinalState, isOutsideActiveGameWindow, liveActivityChanged } from "./diff";
import type { AppEnv } from "./env";
import { createMlbFetcher, playByPlayPath, schedulePath, type MlbFetcher } from "./mlb";
import { flattenSchedule, lastPlayDescription, normalizePlays, snapshotFromScoreGame } from "./normalize";
import { pruneExpiredRateLimits } from "./rateLimit";
import type { GameStateSnapshot } from "./types";

function isDeadApnsToken(result: { status: number; reason?: string }): boolean {
  return result.status === 410 || (result.status === 400 && result.reason === "BadDeviceToken");
}

async function pruneMaintenance(env: AppEnv): Promise<void> {
  try {
    await pruneExpiredCache(env.DB);
  } catch (error) {
    console.error(JSON.stringify({ message: "cache prune failed", error: String(error) }));
  }
  try {
    await pruneExpiredRateLimits(env.DB);
  } catch (error) {
    console.error(JSON.stringify({ message: "rate limit prune failed", error: String(error) }));
  }
  try {
    await pruneExpiredSessions(env.DB);
  } catch (error) {
    console.error(JSON.stringify({ message: "session prune failed", error: String(error) }));
  }
}

export interface CronResult {
  skipped: boolean;
  reason?: string;
  gamesPolled: number;
  events: number;
  alertsSent: number;
  liveActivitiesSent: number;
}

export interface CronDeps {
  now?: Date;
  mlb?: MlbFetcher;
  apns?: ApnsClient;
}

function todayAst(now: Date): string {
  const ast = new Date(now.getTime() - 4 * 60 * 60 * 1000);
  return ast.toISOString().slice(0, 10);
}

export async function runScheduledPoll(env: AppEnv, deps: CronDeps = {}): Promise<CronResult> {
  const now = deps.now ?? new Date();
  await pruneMaintenance(env);
  const liveStates = await listLiveGameStates(env.DB);
  if (isOutsideActiveGameWindow(now, liveStates)) {
    return {
      skipped: true,
      reason: "outside-active-window",
      gamesPolled: 0,
      events: 0,
      alertsSent: 0,
      liveActivitiesSent: 0,
    };
  }

  const mlb = deps.mlb ?? createMlbFetcher(env);
  const apns = deps.apns ?? createApnsClient(env);
  const canSendApns = Boolean(deps.apns) || apnsConfigured(env);
  if (!canSendApns) {
    console.warn(
      JSON.stringify({
        message: "apns not configured; remote alerts and Live Activity pushes skipped",
        missing: missingApnsSecrets(env),
      }),
    );
  }

  const date = todayAst(now);
  const schedule = await mlb(schedulePath(env, { date }));
  const games = flattenSchedule(schedule);

  let events = 0;
  let alertsSent = 0;
  let liveActivitiesSent = 0;

  for (const game of games) {
    const current = snapshotFromScoreGame(game) as GameStateSnapshot;
    const previous = await getGameState(env.DB, game.gamePk);
    const activities = await liveActivitiesForGame(env.DB, game.gamePk);

    // Enrich pinned live/final games with latest play, batter, and pitcher for Live Activities.
    if (activities.length > 0 && (current.abstractState === "Live" || current.abstractState === "Final" || isFinalState(current))) {
      try {
        const pbp = await mlb(playByPlayPath(game.gamePk));
        const plays = normalizePlays(pbp);
        const latest = plays[0];
        current.lastPlay = lastPlayDescription(plays, pbp) ?? previous?.lastPlay ?? null;
        current.batterName = latest?.batter ?? previous?.batterName ?? null;
        current.pitcherName = latest?.pitcher ?? previous?.pitcherName ?? null;
      } catch (error) {
        console.warn(JSON.stringify({ message: "playByPlay enrichment failed", gamePk: game.gamePk, error: String(error) }));
      }
    }

    const gameEvents = diffGameState(previous, current);
    events += gameEvents.length;

    for (const event of gameEvents) {
      const teamIds = [event.awayTeamId, event.homeTeamId];
      const seen = new Set<string>();
      for (const teamId of teamIds) {
        const devices = await devicesForTeam(env.DB, teamId);
        for (const device of devices) {
          if (seen.has(device.deviceToken)) continue;
          seen.add(device.deviceToken);
          if (!deviceWantsEvent(device, event.type)) continue;
          const result = await apns.sendAlert(device.deviceToken, formatAlertPayload(event, device.language), device.sandbox);
          if (result.ok) alertsSent += 1;
          else if (isDeadApnsToken(result)) await deleteDevice(env.DB, device.deviceToken);
          else if (canSendApns) {
            console.warn(
              JSON.stringify({
                message: "apns alert failed",
                gamePk: game.gamePk,
                status: result.status,
                reason: result.reason,
                sandbox: device.sandbox,
                tokenPrefix: device.deviceToken.slice(0, 8),
              }),
            );
          }
        }
      }
    }

    // Also refresh unchanged live games. The Lock Screen marks a Live Activity stale
    // 180s after the last update, and a dropped push is otherwise never retried
    // until the next state change. Heartbeats use priority 5 so they do not spend
    // the hourly ActivityKit budget. Score, inning, and final updates stay priority 10.
    const changed = liveActivityChanged(previous, current);
    const heartbeat = !changed && current.abstractState === "Live";
    if ((changed || heartbeat) && activities.length > 0) {
      const liveEvent = isFinalState(current) ? "end" : "update";
      if (current.abstractState === "Live" || current.abstractState === "Final" || isFinalState(current)) {
        const scoreOrInningChanged =
          !previous ||
          previous.awayScore !== current.awayScore ||
          previous.homeScore !== current.homeScore ||
          previous.inning !== current.inning ||
          previous.isTopInning !== current.isTopInning ||
          previous.abstractState !== current.abstractState ||
          isFinalState(current);
        const priority: "5" | "10" = scoreOrInningChanged ? "10" : "5";
        for (const activity of activities) {
          const result = await apns.sendLiveActivity(
            activity.activityPushToken,
            formatLiveActivityPayload(current, liveEvent, Math.floor(Date.now() / 1000), activity.language),
            activity.sandbox,
            priority,
          );
          if (result.ok) {
            liveActivitiesSent += 1;
            console.log(
              JSON.stringify({
                message: "apns live activity sent",
                gamePk: game.gamePk,
                status: result.status,
                priority,
                event: liveEvent,
                heartbeat,
                sandbox: activity.sandbox,
                tokenPrefix: activity.activityPushToken.slice(0, 8),
                awayScore: current.awayScore,
                homeScore: current.homeScore,
              }),
            );
          }
          else if (isDeadApnsToken(result)) await deleteLiveActivity(env.DB, activity.activityPushToken);
          else if (canSendApns) {
            console.warn(
              JSON.stringify({
                message: "apns live activity failed",
                gamePk: game.gamePk,
                status: result.status,
                reason: result.reason,
                sandbox: activity.sandbox,
                tokenPrefix: activity.activityPushToken.slice(0, 8),
              }),
            );
          }
        }
      }
    }

    await saveGameState(env.DB, current);
  }

  console.log(
    JSON.stringify({
      message: "lidom cron poll",
      date,
      gamesPolled: games.length,
      events,
      alertsSent,
      liveActivitiesSent,
      apnsConfigured: canSendApns,
    }),
  );

  return {
    skipped: false,
    gamesPolled: games.length,
    events,
    alertsSent,
    liveActivitiesSent,
  };
}
