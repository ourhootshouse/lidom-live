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
});
