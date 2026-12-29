import { seasonDateRange } from "../src/mlb";
import { describe, expect, it } from "vitest";
import { flattenSchedule } from "../src/normalize";
import { buildStandings, deriveRoundRobinStandings, gamesBack, normalizeMlbStandingsRecords } from "../src/standings";

function rrGame(
  gamePk: number,
  date: string,
  awayId: number,
  awayScore: number,
  homeId: number,
  homeScore: number,
  state = "Final",
) {
  return {
    gamePk,
    gameType: "L",
    officialDate: date,
    gameDate: `${date}T23:00:00Z`,
    status: { abstractGameState: state, detailedState: state === "Final" ? "Final" : "Scheduled" },
    teams: {
      away: { score: awayScore, team: { id: awayId } },
      home: { score: homeScore, team: { id: homeId } },
    },
  };
}

describe("Round Robin standings derivation", () => {
  it("computes games back from the leader", () => {
    expect(gamesBack(12, 6, 12, 6)).toBe("-");
    expect(gamesBack(12, 6, 10, 8)).toBe("2.0");
    expect(gamesBack(12, 6, 2, 16)).toBe("10.0");
  });

  it("derives W-L, PCT, GB, L10, STRK, and DIFF from gameType L results", () => {
    const games = flattenSchedule({
      dates: [
        {
          games: [
            rrGame(1, "2026-12-27", 671, 12, 667, 2),
            rrGame(2, "2026-12-27", 670, 3, 668, 11),
            rrGame(3, "2026-12-28", 668, 7, 671, 8),
            rrGame(4, "2026-12-29", 667, 5, 670, 1),
            rrGame(5, "2026-12-30", 671, 4, 668, 3),
            rrGame(6, "2026-12-31", 667, 0, 668, 0, "Preview"),
          ],
        },
      ],
    });

    const rows = deriveRoundRobinStandings(games);
    expect(rows.map((row) => row.abbreviation)).toEqual(["ESC", "AGU", "TOR", "GIG"]);
    expect(rows[0]).toMatchObject({
      abbreviation: "ESC",
      wins: 3,
      losses: 0,
      pct: "1.000",
      gamesBack: "-",
      streak: "W3",
      lastTen: "3-0",
      runDifferential: 12,
    });
    expect(rows[1]).toMatchObject({ abbreviation: "AGU", wins: 1, losses: 1, gamesBack: "1.5" });
    expect(rows[2]).toMatchObject({ abbreviation: "TOR", wins: 1, losses: 2, gamesBack: "2.0", streak: "L2" });
    expect(rows[3]).toMatchObject({ abbreviation: "GIG", wins: 0, losses: 2, gamesBack: "2.5", streak: "L2" });
  });

  it("prefers MLB postseason standings when present", () => {
    const mlb = {
      records: [
        {
          standingsType: "regularSeason",
          teamRecords: [
            {
              team: { id: 669, name: "Estrellas" },
              wins: 30,
              losses: 20,
              leagueRank: "1",
              runDifferential: 37,
              runsScored: 287,
              runsAllowed: 250,
              gamesPlayed: 50,
              streak: { streakCode: "W1" },
              records: { splitRecords: [{ type: "lastTen", wins: 6, losses: 4 }] },
            },
            {
              team: { id: 672, name: "Tigres" },
              wins: 27,
              losses: 23,
              leagueRank: "3",
              runDifferential: 28,
              runsScored: 260,
              runsAllowed: 232,
              gamesPlayed: 50,
              streak: { streakCode: "W3" },
              records: { splitRecords: [{ type: "lastTen", wins: 5, losses: 5 }] },
            },
          ],
        },
        {
          standingsType: "postseason",
          teamRecords: [
            {
              team: { id: 671, name: "Leones" },
              wins: 12,
              losses: 6,
              runDifferential: 31,
              runsScored: 90,
              runsAllowed: 59,
              gamesPlayed: 18,
              streak: { streakCode: "L1" },
              records: { splitRecords: [{ type: "lastTen", wins: 6, losses: 4 }] },
            },
          ],
        },
      ],
    };

    const result = buildStandings("2025", mlb, { dates: [] });
    expect(result.roundRobinSource).toBe("mlb-postseason");
    expect(result.roundRobin[0].abbreviation).toBe("ESC");
    expect(result.regularSeason[0].abbreviation).toBe("EST");
    expect(result.regularSeason[0].gamesBack).toBe("-");
    expect(result.regularSeason[1].gamesBack).toBe("3.0");
    expect(result.regularSeason[0].lastTen).toBe("6-4");
  });

  it("falls back to derived Round Robin standings when MLB omits postseason", () => {
    const mlb = {
      records: [
        {
          standingsType: "regularSeason",
          teamRecords: [
            {
              team: { id: 669 },
              wins: 30,
              losses: 20,
              runDifferential: 37,
              streak: { streakCode: "W1" },
              records: { splitRecords: [{ type: "lastTen", wins: 6, losses: 4 }] },
            },
          ],
        },
      ],
    };
    const schedule = {
      dates: [{ games: [rrGame(1, "2026-12-27", 671, 5, 672, 3)] }],
    };
    const result = buildStandings("2026", mlb, schedule);
    expect(result.roundRobinSource).toBe("derived-from-schedule");
    expect(result.roundRobin).toHaveLength(2);
    expect(normalizeMlbStandingsRecords(mlb, "postseason")).toEqual([]);
  });
});

describe("Round Robin standings source selection", () => {
  const schedule = {
    dates: [
      {
        games: [
          rrGame(1, "2026-12-27", 667, 1, 669, 5),
          rrGame(2, "2026-12-27", 671, 7, 672, 4),
        ],
      },
      {
        games: [
          rrGame(3, "2026-12-28", 669, 3, 671, 4),
          rrGame(4, "2026-12-28", 672, 6, 667, 10),
        ],
      },
      {
        games: [rrGame(5, "2027-01-02", 671, 0, 669, 0, "Preview")],
      },
    ],
  };

  function mlb(post: Array<[number, number, number]>) {
    return {
      records: [
        {
          standingsType: "regularSeason",
          teamRecords: [{ team: { id: 669 }, wins: 30, losses: 20 }],
        },
        {
          standingsType: "postseason",
          teamRecords: post.map(([id, wins, losses]) => ({
            team: { id },
            wins,
            losses,
            gamesPlayed: wins + losses,
          })),
        },
      ],
    };
  }

  const zero = mlb([[667, 0, 0], [671, 0, 0], [669, 0, 0], [672, 0, 0]]);

  it("uses completed schedule results when MLB postseason records are stale zeros", () => {
    const result = buildStandings("2026", zero, schedule);
    expect(result.roundRobinSource).toBe("derived-from-schedule");
    expect(result.roundRobin.map((row) => [row.abbreviation, row.wins, row.losses, row.runDifferential])).toEqual([
      ["ESC", 2, 0, 4],
      ["EST", 1, 1, 3],
      ["AGU", 1, 1, 0],
      ["LIC", 0, 2, -7],
    ]);
    expect(result.regularSeason).toEqual(normalizeMlbStandingsRecords(zero, "regularSeason"));
  });

  it("prefers schedule results when both sources have the same games played", () => {
    const result = buildStandings("2026", mlb([[667, 1, 1], [671, 2, 0], [669, 1, 1], [672, 0, 2]]), schedule);
    expect(result.roundRobinSource).toBe("derived-from-schedule");
  });

  it("uses MLB postseason records when they are ahead of the schedule", () => {
    const result = buildStandings("2026", mlb([[667, 2, 1], [671, 2, 1], [669, 1, 1], [672, 0, 2]]), schedule);
    expect(result.roundRobinSource).toBe("mlb-postseason");
    expect(result.roundRobin[0]).toMatchObject({ abbreviation: "AGU", wins: 2, losses: 1 });
  });

  it("keeps MLB records before any Round Robin game is final", () => {
    const before = { dates: [{ games: [rrGame(5, "2027-01-02", 671, 0, 669, 0, "Preview")] }] };
    expect(buildStandings("2026", zero, before).roundRobinSource).toBe("mlb-postseason");
  });

  it("queries Round Robin games across December and January", () => {
    const range = seasonDateRange("2026");
    expect(range.startDate <= "2026-12-01").toBe(true);
    expect(range.endDate >= "2027-01-31").toBe(true);
  });
});
