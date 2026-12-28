import { describe, expect, it } from "vitest";
import { handleApi } from "../src/routes";
import { liveScheduleGame, sampleScheduleGame, TEST_ACTIVITY_TOKEN, TEST_DEVICE_TOKEN, testEnv } from "./helpers";

function mlbStub(routes: Record<string, unknown>) {
  return async (path: string) => {
    const match = Object.entries(routes).find(([key]) => path.includes(key));
    if (!match) throw new Error(`unexpected MLB path ${path}`);
    return match[1];
  };
}

describe("D1 route handlers", () => {
  it("returns health", async () => {
    const env = testEnv();
    const response = await handleApi(new Request("https://lidom.test/api/health"), env);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { ok: boolean; service: string };
    expect(body.ok).toBe(true);
    expect(body.service).toBe("lidom-api");
  });

  it("returns branded teams and caches the payload in D1", async () => {
    const env = testEnv();
    const mlb = mlbStub({
      "/teams?": {
        teams: [
          { id: 672, abbreviation: "LIC", venue: { name: "Estadio Quisqueya Juan Marichal" } },
          { id: 667, abbreviation: "AGU", venue: { name: "Estadio Cibao" } },
        ],
      },
    });
    const first = await handleApi(new Request("https://lidom.test/api/teams?season=2026"), env, { mlb });
    const body = (await first.json()) as { teams: Array<{ id: number; primaryColor: string; stadium: string }> };
    expect(body.teams).toHaveLength(6);
    expect(body.teams.find((team) => team.id === 672)?.primaryColor).toBe("#002D72");

    const cached = await env.DB.prepare("SELECT cache_key FROM api_cache WHERE cache_key = ?")
      .bind("teams:2026")
      .first<{ cache_key: string }>();
    expect(cached?.cache_key).toBe("teams:2026");
  });

  it("normalizes scores for a date", async () => {
    const env = testEnv();
    const mlb = mlbStub({
      "/schedule?": { dates: [{ games: [liveScheduleGame] }] },
    });
    const response = await handleApi(new Request("https://lidom.test/api/scores?date=2026-12-27"), env, { mlb });
    const body = (await response.json()) as {
      live: boolean;
      games: Array<{ gamePk: number; linescore: { onFirst: boolean; outs: number } }>;
    };
    expect(body.live).toBe(true);
    expect(body.games[0].gamePk).toBe(876312);
    expect(body.games[0].linescore.onFirst).toBe(true);
    expect(body.games[0].linescore.outs).toBe(1);
  });

  it("registers, updates, and deletes devices", async () => {
    const env = testEnv();
    const register = await handleApi(
      new Request("https://lidom.test/api/devices/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceToken: TEST_DEVICE_TOKEN,
          favoriteTeamId: 672,
          preferences: { gameStart: true, scoreChanges: false, finalScore: true },
          sandbox: true,
        }),
      }),
      env,
    );
    expect(register.status).toBe(200);

    const row = await env.DB.prepare("SELECT favorite_team_id, score_changes, sandbox FROM devices WHERE device_token = ?")
      .bind(TEST_DEVICE_TOKEN)
      .first<{ favorite_team_id: number; score_changes: number; sandbox: number }>();
    expect(row).toMatchObject({ favorite_team_id: 672, score_changes: 0, sandbox: 1 });

    const del = await handleApi(
      new Request("https://lidom.test/api/devices", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: TEST_DEVICE_TOKEN }),
      }),
      env,
    );
    expect(del.status).toBe(200);
    const gone = await env.DB.prepare("SELECT device_token FROM devices WHERE device_token = ?").bind(TEST_DEVICE_TOKEN).first();
    expect(gone).toBeNull();
  });

  it("registers and deletes live activities", async () => {
    const env = testEnv();
    const register = await handleApi(
      new Request("https://lidom.test/api/live-activities/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityPushToken: TEST_ACTIVITY_TOKEN,
          gamePk: 876312,
          deviceToken: TEST_DEVICE_TOKEN,
          sandbox: false,
        }),
      }),
      env,
    );
    expect(register.status).toBe(200);
    const row = await env.DB.prepare("SELECT game_pk FROM live_activities WHERE activity_push_token = ?")
      .bind(TEST_ACTIVITY_TOKEN)
      .first<{ game_pk: number }>();
    expect(row?.game_pk).toBe(876312);

    await handleApi(
      new Request("https://lidom.test/api/live-activities", {
        method: "DELETE",
        headers: { "X-Device-Token": TEST_ACTIVITY_TOKEN },
      }),
      env,
    );
    const gone = await env.DB.prepare("SELECT activity_push_token FROM live_activities WHERE activity_push_token = ?")
      .bind(TEST_ACTIVITY_TOKEN)
      .first();
    expect(gone).toBeNull();
  });

  it("rejects unknown favorite teams and bad dates", async () => {
    const env = testEnv();
    const badTeam = await handleApi(
      new Request("https://lidom.test/api/devices/register", {
        method: "POST",
        body: JSON.stringify({ deviceToken: TEST_DEVICE_TOKEN, favoriteTeamId: 999 }),
      }),
      env,
    );
    expect(badTeam.status).toBe(400);

    const badDate = await handleApi(new Request("https://lidom.test/api/scores?date=12-27-2026"), env, {
      mlb: mlbStub({}),
    });
    expect(badDate.status).toBe(400);
  });

  it("filters schedule by team", async () => {
    const env = testEnv();
    const mlb = mlbStub({
      "/schedule?": { dates: [{ games: [sampleScheduleGame, liveScheduleGame] }] },
    });
    const response = await handleApi(
      new Request("https://lidom.test/api/schedule?teamId=667&startDate=2026-12-21&endDate=2026-12-27"),
      env,
      { mlb },
    );
    const body = (await response.json()) as { games: unknown[] };
    expect(body.games).toHaveLength(0);

    const licey = await handleApi(
      new Request("https://lidom.test/api/schedule?teamId=672&startDate=2026-12-21&endDate=2026-12-27"),
      env,
      { mlb: mlbStub({ "/schedule?": { dates: [{ games: [sampleScheduleGame, liveScheduleGame] }] } }) },
    );
    const liceyBody = (await licey.json()) as { games: Array<{ gamePk: number }> };
    expect(liceyBody.games.map((game) => game.gamePk).sort()).toEqual([851441, 876312]);
  });
});
