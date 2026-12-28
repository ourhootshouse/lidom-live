import type { AppEnv } from "../src/env";
import { createMemoryD1 } from "./d1-memory";

export function testEnv(overrides: Partial<AppEnv> = {}): AppEnv {
  return {
    DB: createMemoryD1(),
    MLB_STATS_BASE: "https://statsapi.mlb.com/api/v1",
    LIDOM_SPORT_ID: "17",
    LIDOM_LEAGUE_ID: "131",
    DEFAULT_SEASON: "2026",
    APNS_BUNDLE_ID: "com.ourhootshouse.lidom",
    ...overrides,
  } as AppEnv;
}

export const TEST_DEVICE_TOKEN = "a".repeat(64);
export const TEST_ACTIVITY_TOKEN = "b".repeat(64);

export const sampleScheduleGame = {
  gamePk: 851441,
  gameType: "R",
  gameDate: "2026-12-22T00:05:00Z",
  officialDate: "2026-12-21",
  seriesDescription: "LIDOM Regular Season",
  status: {
    abstractGameState: "Final",
    detailedState: "Final",
  },
  venue: { name: "Estadio Quisqueya Juan Marichal" },
  teams: {
    away: {
      score: 7,
      team: { id: 671, name: "Leones del Escogido", abbreviation: "ESC" },
      probablePitcher: { id: 668676, fullName: "Zach Plesac" },
    },
    home: {
      score: 10,
      team: { id: 672, name: "Tigres del Licey", abbreviation: "LIC" },
      probablePitcher: { id: 641582, fullName: "Matt Foster" },
    },
  },
  linescore: {
    currentInning: 9,
    currentInningOrdinal: "9th",
    inningState: "Top",
    isTopInning: true,
    outs: 3,
    balls: 0,
    strikes: 2,
    scheduledInnings: 9,
    offense: {},
    teams: {
      away: { runs: 7, hits: 10, errors: 0 },
      home: { runs: 10, hits: 10, errors: 2 },
    },
    innings: [
      { num: 1, away: { runs: 0 }, home: { runs: 2 } },
      { num: 2, away: { runs: 1 }, home: { runs: 0 } },
    ],
  },
};

export const liveScheduleGame = {
  ...sampleScheduleGame,
  gamePk: 876312,
  gameType: "L",
  officialDate: "2026-12-27",
  status: { abstractGameState: "Live", detailedState: "In Progress" },
  teams: {
    away: {
      score: 2,
      team: { id: 671, name: "Leones del Escogido", abbreviation: "ESC" },
    },
    home: {
      score: 1,
      team: { id: 672, name: "Tigres del Licey", abbreviation: "LIC" },
    },
  },
  linescore: {
    currentInning: 5,
    currentInningOrdinal: "5th",
    inningState: "Bottom",
    isTopInning: false,
    outs: 1,
    balls: 2,
    strikes: 1,
    scheduledInnings: 9,
    offense: { first: { id: 1 }, third: { id: 2 } },
    teams: {
      away: { runs: 2, hits: 4, errors: 0 },
      home: { runs: 1, hits: 3, errors: 1 },
    },
    innings: [{ num: 1, away: { runs: 1 }, home: { runs: 0 } }],
  },
};

const TEST_ANSWERS: Record<string, string> = {
  "3 outs + 2 outs = ?": "5",
  "How many strikes for a strikeout?": "3",
  "How many balls for a walk?": "4",
  "How many outs per half-inning?": "3",
  "2 runs + 3 runs = ?": "5",
  "4 hits + 2 hits = ?": "6",
  "How many innings in a standard baseball game?": "9",
  "How many bases on a diamond (including home)?": "4",
};

export async function solveTestHumanCheck(env: AppEnv): Promise<{ humanCheckToken: string; humanCheckAnswer: string }> {
  const { createHumanCheck } = await import("../src/humanCheck");
  const challenge = await createHumanCheck(env);
  const answer = TEST_ANSWERS[challenge.promptEn];
  if (!answer) throw new Error(`No test answer for prompt: ${challenge.promptEn}`);
  return { humanCheckToken: challenge.token, humanCheckAnswer: answer };
}
