import { describe, expect, it } from "vitest";
import {
  flattenSchedule,
  gameTypeLabel,
  normalizeGameDetail,
  normalizeLinescore,
  normalizeRoster,
  normalizeScheduleGame,
} from "../src/normalize";
import { liveScheduleGame, sampleScheduleGame } from "./helpers";

describe("API normalization", () => {
  it("maps LIDOM game types to labels", () => {
    expect(gameTypeLabel("R")).toBe("Regular");
    expect(gameTypeLabel("L")).toBe("Round Robin");
    expect(gameTypeLabel("W")).toBe("Finals");
    expect(gameTypeLabel("F")).toBe("Finals");
  });

  it("normalizes a schedule game with brand names, scores, and probable pitchers", () => {
    const game = normalizeScheduleGame(sampleScheduleGame);
    expect(game).not.toBeNull();
    expect(game?.gamePk).toBe(851441);
    expect(game?.away.name).toBe("Leones del Escogido");
    expect(game?.home.abbreviation).toBe("LIC");
    expect(game?.away.score).toBe(7);
    expect(game?.home.score).toBe(10);
    expect(game?.away.probablePitcher?.fullName).toBe("Zach Plesac");
    expect(game?.venue).toBe("Estadio Quisqueya Juan Marichal");
    expect(game?.gameTypeLabel).toBe("Regular");
  });

  it("normalizes live linescore inning state, outs, and runners", () => {
    const linescore = normalizeLinescore(liveScheduleGame.linescore);
    expect(linescore?.currentInning).toBe(5);
    expect(linescore?.isTopInning).toBe(false);
    expect(linescore?.outs).toBe(1);
    expect(linescore?.onFirst).toBe(true);
    expect(linescore?.onSecond).toBe(false);
    expect(linescore?.onThird).toBe(true);
    expect(linescore?.home.runs).toBe(1);
  });

  it("flattens schedule date buckets", () => {
    const games = flattenSchedule({
      dates: [{ date: "2026-12-21", games: [sampleScheduleGame] }, { date: "2026-12-27", games: [liveScheduleGame] }],
    });
    expect(games).toHaveLength(2);
    expect(games[1].gameType).toBe("L");
  });

  it("normalizes boxscore batting/pitching and play-by-play", () => {
    const detail = normalizeGameDetail({
      gamePk: 851441,
      scheduleGame: normalizeScheduleGame(sampleScheduleGame),
      linescore: sampleScheduleGame.linescore,
      boxscore: {
        teams: {
          away: {
            team: { id: 671, abbreviation: "ESC" },
            batters: [593523],
            pitchers: [668676],
            players: {
              ID593523: {
                person: { id: 593523, fullName: "Marco Hernández", boxscoreName: "Hernandez, M" },
                jerseyNumber: "29",
                position: { abbreviation: "2B" },
                battingOrder: "100",
                stats: { batting: { summary: "2-4", atBats: 4, runs: 1, hits: 2, rbi: 1, baseOnBalls: 1, strikeOuts: 2 } },
                seasonStats: { batting: { avg: ".353" } },
              },
              ID668676: {
                person: { id: 668676, fullName: "Zach Plesac", boxscoreName: "Plesac, Z" },
                jerseyNumber: "34",
                stats: {
                  pitching: {
                    summary: "3.1 IP, 4 ER",
                    inningsPitched: "3.1",
                    hits: 4,
                    runs: 4,
                    earnedRuns: 4,
                    baseOnBalls: 1,
                    strikeOuts: 4,
                    pitchesThrown: 53,
                  },
                },
                seasonStats: { pitching: { era: "4.10" } },
              },
            },
            teamStats: {
              batting: { runs: 7, hits: 10, rbi: 6, baseOnBalls: 7, strikeOuts: 6, avg: ".257" },
              pitching: { inningsPitched: "8.0", hits: 10, runs: 10, earnedRuns: 10, baseOnBalls: 3, strikeOuts: 7, era: "4.84" },
            },
          },
          home: {
            team: { id: 672, abbreviation: "LIC" },
            batters: [],
            pitchers: [],
            players: {},
            teamStats: {
              batting: { runs: 10, hits: 10, rbi: 9, baseOnBalls: 3, strikeOuts: 7, avg: ".280" },
              pitching: { inningsPitched: "9.0", hits: 10, runs: 7, earnedRuns: 7, baseOnBalls: 7, strikeOuts: 6, era: "3.50" },
            },
          },
        },
      },
      playByPlay: {
        allPlays: [
          {
            result: { event: "Single", description: "Hernandez singles.", awayScore: 1, homeScore: 2 },
            about: { atBatIndex: 0, inning: 2, halfInning: "top", isTopInning: true, isScoringPlay: true },
            count: { outs: 1 },
            matchup: { batter: { fullName: "Marco Hernández" }, pitcher: { fullName: "Matt Foster" } },
          },
        ],
        currentPlay: { result: { description: "Hernandez singles." } },
      },
    });

    expect(detail.boxscore?.away.batting[0].name).toBe("Hernandez, M");
    expect(detail.boxscore?.away.pitching[0].inningsPitched).toBe("3.1");
    expect(detail.plays[0].isScoringPlay).toBe(true);
    expect(detail.lastPlay).toBe("Hernandez singles.");
    expect(detail.home.abbreviation).toBe("LIC");
  });

  it("groups roster players by position", () => {
    const roster = normalizeRoster(672, "2026", {
      roster: [
        {
          person: { id: 1, fullName: "Abner Uribe" },
          jerseyNumber: "55",
          position: { abbreviation: "P", name: "Pitcher", type: "Pitcher" },
          status: { description: "Active" },
        },
        {
          person: { id: 2, fullName: "Sample Catcher" },
          jerseyNumber: "12",
          position: { abbreviation: "C", name: "Catcher", type: "Catcher" },
        },
        {
          person: { id: 3, fullName: "Sample Shortstop" },
          jerseyNumber: "2",
          position: { abbreviation: "SS", name: "Shortstop", type: "Infielder" },
        },
        {
          person: { id: 4, fullName: "Sample Outfielder" },
          jerseyNumber: "23",
          position: { abbreviation: "OF", name: "Outfielder", type: "Outfielder" },
        },
      ],
    });

    expect(roster.team.abbreviation).toBe("LIC");
    expect(roster.groups.map((group) => group.name)).toEqual(["Pitchers", "Catchers", "Infielders", "Outfielders"]);
    expect(roster.groups[0].players[0].fullName).toBe("Abner Uribe");
  });
});
