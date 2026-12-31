import { describe, expect, it } from "vitest";
import type { ApnsClient } from "../src/apns";
import { runScheduledPoll } from "../src/cron";
import { saveGameState } from "../src/db";
import { snapshotFromScoreGame, normalizeScheduleGame } from "../src/normalize";
import { liveScheduleGame, testEnv } from "./helpers";

describe("scheduled poll", () => {
  it("skips quickly outside the active window", async () => {
    const env = testEnv();
    const result = await runScheduledPoll(env, {
      now: new Date("2026-12-27T12:00:00Z"),
      mlb: async () => {
        throw new Error("should not poll MLB outside the window");
      },
    });
    expect(result.skipped).toBe(true);
    expect(result.reason).toBe("outside-active-window");
  });

  it("prunes expired cache and rate-limit rows even outside the active window", async () => {
    const env = testEnv();
    await env.DB.prepare("INSERT INTO api_cache (cache_key, body, expires_at) VALUES (?, ?, ?)")
      .bind("stale", "{}", Date.now() - 1000)
      .run();
    await env.DB.prepare("INSERT INTO rate_limits (ip, window_start, count) VALUES (?, ?, ?)")
      .bind("203.0.113.9", Date.now() - 10 * 60_000, 4)
      .run();

    const result = await runScheduledPoll(env, {
      now: new Date("2026-12-27T12:00:00Z"),
      mlb: async () => {
        throw new Error("should not poll MLB outside the window");
      },
    });

    expect(result.skipped).toBe(true);
    const cache = await env.DB.prepare("SELECT cache_key FROM api_cache WHERE cache_key = ?").bind("stale").first();
    const rate = await env.DB.prepare("SELECT ip FROM rate_limits WHERE ip = ?").bind("203.0.113.9").first();
    expect(cache).toBeNull();
    expect(rate).toBeNull();
  });

  it("diffs stored state, notifies favorite-team devices, and updates live activities", async () => {
    const env = testEnv();
    const preview = normalizeScheduleGame({
      ...liveScheduleGame,
      status: { abstractGameState: "Preview", detailedState: "Scheduled" },
      teams: {
        away: { score: 0, team: { id: 671, abbreviation: "ESC" } },
        home: { score: 0, team: { id: 672, abbreviation: "LIC" } },
      },
    })!;
    await saveGameState(env.DB, snapshotFromScoreGame(preview));

    await env.DB.prepare(
      `INSERT INTO devices (device_token, favorite_team_id, game_start, score_changes, final_score, sandbox, created_at, updated_at)
       VALUES ('device-licey', 672, 1, 1, 1, 0, 'now', 'now')`,
    ).run();
    await env.DB.prepare(
      `INSERT INTO live_activities (activity_push_token, game_pk, device_token, sandbox, created_at, updated_at)
       VALUES ('activity-1', 876312, 'device-licey', 0, 'now', 'now')`,
    ).run();

    const alerts: string[] = [];
    const activities: string[] = [];
    const apns: ApnsClient = {
      async sendAlert(token) {
        alerts.push(token);
        return { ok: true, status: 200 };
      },
      async sendLiveActivity(token, payload) {
        activities.push(`${token}:${payload.aps.event}`);
        return { ok: true, status: 200 };
      },
    };

    const result = await runScheduledPoll(env, {
      now: new Date("2026-12-27T23:00:00Z"),
      mlb: async () => ({ dates: [{ games: [liveScheduleGame] }] }),
      apns,
    });

    expect(result.skipped).toBe(false);
    expect(result.events).toBeGreaterThan(0);
    expect(alerts).toContain("device-licey");
    expect(activities).toContain("activity-1:update");
  });

  it("deletes dead APNs device and Live Activity tokens", async () => {
    const env = testEnv();
    const preview = normalizeScheduleGame({
      ...liveScheduleGame,
      status: { abstractGameState: "Preview", detailedState: "Scheduled" },
      teams: {
        away: { score: 0, team: { id: 671, abbreviation: "ESC" } },
        home: { score: 0, team: { id: 672, abbreviation: "LIC" } },
      },
    })!;
    await saveGameState(env.DB, snapshotFromScoreGame(preview));

    await env.DB.prepare(
      `INSERT INTO devices (device_token, favorite_team_id, game_start, score_changes, final_score, sandbox, created_at, updated_at)
       VALUES ('device-dead', 672, 1, 1, 1, 0, 'now', 'now')`,
    ).run();
    await env.DB.prepare(
      `INSERT INTO live_activities (activity_push_token, game_pk, device_token, sandbox, created_at, updated_at)
       VALUES ('activity-dead', 876312, 'device-dead', 0, 'now', 'now')`,
    ).run();

    const apns: ApnsClient = {
      async sendAlert() {
        return { ok: false, status: 410, reason: "Unregistered" };
      },
      async sendLiveActivity() {
        return { ok: false, status: 400, reason: "BadDeviceToken" };
      },
    };

    await runScheduledPoll(env, {
      now: new Date("2026-12-27T23:00:00Z"),
      mlb: async () => ({ dates: [{ games: [liveScheduleGame] }] }),
      apns,
    });

    const device = await env.DB.prepare("SELECT device_token FROM devices WHERE device_token = ?").bind("device-dead").first();
    const activity = await env.DB.prepare("SELECT activity_push_token FROM live_activities WHERE activity_push_token = ?")
      .bind("activity-dead")
      .first();
    expect(device).toBeNull();
    expect(activity).toBeNull();
  });
});

describe("live activity refresh", () => {
  it("resends the current live state when nothing changed, at priority 5", async () => {
    const env = testEnv();
    const live = normalizeScheduleGame(liveScheduleGame)!;
    await saveGameState(env.DB, snapshotFromScoreGame(live));
    await env.DB.prepare(
      `INSERT INTO live_activities (activity_push_token, game_pk, device_token, sandbox, created_at, updated_at)
       VALUES ('activity-heartbeat', 876312, 'device-licey', 0, 'now', 'now')`,
    ).run();

    const sent: { token: string; priority?: string; away: number; home: number }[] = [];
    const apns: ApnsClient = {
      async sendAlert() {
        return { ok: true, status: 200 };
      },
      async sendLiveActivity(token, payload, _sandbox, priority) {
        sent.push({
          token,
          priority,
          away: payload.aps["content-state"].awayScore,
          home: payload.aps["content-state"].homeScore,
        });
        return { ok: true, status: 200 };
      },
    };

    const result = await runScheduledPoll(env, {
      now: new Date("2026-12-27T23:00:00Z"),
      mlb: async () => ({ dates: [{ games: [liveScheduleGame] }] }),
      apns,
    });

    expect(result.liveActivitiesSent).toBe(1);
    expect(sent).toEqual([
      {
        token: "activity-heartbeat",
        priority: "5",
        away: liveScheduleGame.teams.away.score,
        home: liveScheduleGame.teams.home.score,
      },
    ]);
  });

  it("uses priority 10 when the score changes", async () => {
    const env = testEnv();
    const preview = normalizeScheduleGame({
      ...liveScheduleGame,
      status: { abstractGameState: "Preview", detailedState: "Scheduled" },
      teams: {
        away: { score: 0, team: { id: 671, abbreviation: "ESC" } },
        home: { score: 0, team: { id: 672, abbreviation: "LIC" } },
      },
    })!;
    await saveGameState(env.DB, snapshotFromScoreGame(preview));
    await env.DB.prepare(
      `INSERT INTO live_activities (activity_push_token, game_pk, device_token, sandbox, created_at, updated_at)
       VALUES ('activity-score', 876312, 'device-licey', 0, 'now', 'now')`,
    ).run();

    const priorities: (string | undefined)[] = [];
    const apns: ApnsClient = {
      async sendAlert() {
        return { ok: true, status: 200 };
      },
      async sendLiveActivity(_token, _payload, _sandbox, priority) {
        priorities.push(priority);
        return { ok: true, status: 200 };
      },
    };

    await runScheduledPoll(env, {
      now: new Date("2026-12-27T23:00:00Z"),
      mlb: async () => ({ dates: [{ games: [liveScheduleGame] }] }),
      apns,
    });
    expect(priorities).toEqual(["10"]);
  });
});
