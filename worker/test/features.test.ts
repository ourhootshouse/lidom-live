import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { COMMENT_RATE_LIMIT } from "../src/rateLimit";
import { handleApi } from "../src/routes";
import { solveTestHumanCheck, testEnv } from "./helpers";

const ctx = {} as ExecutionContext;

async function createTestToken(env: ReturnType<typeof testEnv>, username: string, email: string, ip = "198.51.100.1"): Promise<string> {
  const res = await handleApi(
    new Request("https://lidom.test/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip },
      body: JSON.stringify({ email, password: "Password123!", username, favoriteTeamId: 672, ...(await solveTestHumanCheck(env)) }),
    }),
    env,
  );
  expect(res.status).toBe(201);
  const data = (await res.json()) as { sessionToken: string };
  return data.sessionToken;
}

function sampleSchedule(games: Array<{ gamePk: number; abstractState: string; awayId: number; homeId: number; awayScore?: number; homeScore?: number }>) {
  return {
    dates: [
      {
        date: "2026-12-27",
        games: games.map((g) => ({
          gamePk: g.gamePk,
          gameType: "R",
          gameDate: "2026-12-27T23:00:00Z",
          officialDate: "2026-12-27",
          status: {
            abstractGameState: g.abstractState,
            detailedState: g.abstractState === "Final" ? "Final" : g.abstractState === "Live" ? "In Progress" : "Scheduled",
          },
          teams: {
            away: { team: { id: g.awayId, name: "Away" }, score: g.awayScore },
            home: { team: { id: g.homeId, name: "Home" }, score: g.homeScore },
          },
        })),
      },
    ],
  };
}

describe("game-thread comments", () => {
  it("creates, filters profanity, and lists comments for a game", async () => {
    const env = testEnv();
    const token = await createTestToken(env, "ElTigreRD", "tigre@example.com", "198.51.100.4");
    const gameSchedule = sampleSchedule([{ gamePk: 876312, abstractState: "Live", awayId: 671, homeId: 672 }]);
    const post = await handleApi(
      new Request("https://lidom.test/api/games/876312/comments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "CF-Connecting-IP": "198.51.100.5",
        },
        body: JSON.stringify({
          teamId: 672,
          body: "Coño que jonrón del Licey!",
        }),
      }),
      env,
      { mlb: async () => gameSchedule },
    );
    expect(post.status).toBe(201);
    const created = (await post.json()) as { ok: boolean; comment: { body: string; nickname: string; teamId: number } };
    expect(created.ok).toBe(true);
    expect(created.comment.nickname).toBe("ElTigreRD");
    expect(created.comment.teamId).toBe(672);
    expect(created.comment.body).toContain("****");
    expect(created.comment.body).toContain("jonrón del Licey");

    const get = await worker.fetch(new Request("https://lidom.test/api/games/876312/comments?limit=20"), env, ctx);
    expect(get.status).toBe(200);
    const list = (await get.json()) as { gamePk: number; comments: Array<{ nickname: string }> };
    expect(list.gamePk).toBe(876312);
    expect(list.comments).toHaveLength(1);
    expect(list.comments[0].nickname).toBe("ElTigreRD");
  });

  it("enforces validation and 10/min comment rate limit", async () => {
    const env = testEnv();
    const token = await createTestToken(env, "FanRD", "fanrd@example.com", "198.51.100.8");
    const emptyBody = await handleApi(
      new Request("https://lidom.test/api/games/876312/comments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "CF-Connecting-IP": "198.51.100.9",
        },
        body: JSON.stringify({ body: "   " }),
      }),
      env,
    );
    expect(emptyBody.status).toBe(400);

    const gameSchedule = sampleSchedule([{ gamePk: 876312, abstractState: "Live", awayId: 671, homeId: 672 }]);
    let last = new Response();
    const baseMs = Math.floor(Date.now() / 60_000) * 60_000;
    for (let i = 0; i < COMMENT_RATE_LIMIT + 1; i += 1) {
      last = await handleApi(
        new Request("https://lidom.test/api/games/876312/comments", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            "CF-Connecting-IP": "198.51.100.11",
          },
          body: JSON.stringify({ body: `Comentario ${i}` }),
        }),
        env,
        { mlb: async () => gameSchedule, nowMs: () => baseMs + i * 11_000 },
      );
    }
    expect(last.status).toBe(429);
  });
});

describe("daily pickem & streaks", () => {
  it("accepts scheduled picks, rejects live/final games, and lazily grades picks + leaderboard", async () => {
    const env = testEnv();
    const token = await createTestToken(env, "JoshuaRD", "joshua@example.com", "198.51.100.20");
    const preSchedule = sampleSchedule([
      { gamePk: 900101, abstractState: "Preview", awayId: 672, homeId: 671 },
      { gamePk: 900102, abstractState: "Live", awayId: 667, homeId: 670, awayScore: 2, homeScore: 1 },
    ]);

    const okPick = await handleApi(
      new Request("https://lidom.test/api/pickem", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          gamePk: 900101,
          gameDate: "2026-12-27",
          pickedTeamId: 672,
        }),
      }),
      env,
      { mlb: async () => preSchedule },
    );
    expect(okPick.status).toBe(200);

    const lockedPick = await handleApi(
      new Request("https://lidom.test/api/pickem", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          gamePk: 900102,
          gameDate: "2026-12-27",
          pickedTeamId: 667,
        }),
      }),
      env,
      { mlb: async () => preSchedule },
    );
    expect(lockedPick.status).toBe(409);

    // Clear schedule cache so GET grades against Final game
    await env.DB.prepare("DELETE FROM api_cache").run();
    const finalSchedule = sampleSchedule([
      { gamePk: 900101, abstractState: "Final", awayId: 672, homeId: 671, awayScore: 5, homeScore: 2 },
    ]);

    const getRes = await handleApi(
      new Request("https://lidom.test/api/pickem?date=2026-12-27", {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
      { mlb: async () => finalSchedule },
    );
    expect(getRes.status).toBe(200);
    const data = (await getRes.json()) as {
      picks: Array<{ result: string }>;
      stats: { wins: number; losses: number; streak: number; winPct: number };
      leaderboard: Array<{ nickname: string; wins: number; streak: number }>;
    };
    expect(data.picks[0].result).toBe("win");
    expect(data.stats).toEqual({ wins: 1, losses: 0, pending: 0, winPct: 1, streak: 1 });
    expect(data.leaderboard[0].nickname).toBe("JoshuaRD");
    expect(data.leaderboard[0].wins).toBe(1);
  });
});

describe("MLB-to-LIDOM player watch", () => {
  it("enriches roster and serves /api/mlb-watch with MLB debut and org metadata", async () => {
    const env = testEnv();
    const mlb = async (path: string) => {
      if (path.includes("/roster")) {
        return {
          roster: [
            {
              person: { id: 665742, fullName: "Juan Soto" },
              jerseyNumber: "22",
              position: { abbreviation: "RF", name: "Outfielder", type: "Outfielder" },
              status: { description: "Active" },
            },
            {
              person: { id: 999001, fullName: "Prospecto Local" },
              jerseyNumber: "45",
              position: { abbreviation: "SS", name: "Shortstop", type: "Infielder" },
              status: { description: "Active" },
            },
          ],
        };
      }
      if (path.includes("/people")) {
        return {
          people: [
            {
              id: 665742,
              mlbDebutDate: "2018-05-15",
              currentTeam: { id: 121, name: "New York Mets", abbreviation: "NYM", sport: { id: 1 } },
            },
            {
              id: 999001,
              currentTeam: { id: 672, name: "Tigres del Licey", sport: { id: 17 } },
            },
          ],
        };
      }
      throw new Error(`unexpected path ${path}`);
    };

    const rosterRes = await handleApi(new Request("https://lidom.test/api/teams/672/roster?season=2026"), env, { mlb });
    expect(rosterRes.status).toBe(200);
    const roster = (await rosterRes.json()) as {
      mlbCount: number;
      groups: Array<{ players: Array<{ fullName: string; hasMlbExperience: boolean; mlbDebutYear: number | null; mlbOrg: string | null }> }>;
    };
    expect(roster.mlbCount).toBe(1);
    const allPlayers = roster.groups.flatMap((g) => g.players);
    const soto = allPlayers.find((p) => p.fullName === "Juan Soto");
    expect(soto?.hasMlbExperience).toBe(true);
    expect(soto?.mlbDebutYear).toBe(2018);
    expect(soto?.mlbOrg).toBe("New York Mets");

    const watchRes = await handleApi(new Request("https://lidom.test/api/mlb-watch?season=2026&teamId=672"), env, { mlb });
    expect(watchRes.status).toBe(200);
    const watch = (await watchRes.json()) as { total: number; players: Array<{ fullName: string; teamAbbreviation: string }> };
    expect(watch.total).toBe(1);
    expect(watch.players[0].fullName).toBe("Juan Soto");
    expect(watch.players[0].teamAbbreviation).toBe("LIC");
  });
});
