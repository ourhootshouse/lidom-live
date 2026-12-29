import { describe, expect, it } from "vitest";
import { astHour, diffGameState, isOutsideActiveGameWindow, liveActivityChanged } from "../src/diff";
import type { GameStateSnapshot } from "../src/types";

function state(overrides: Partial<GameStateSnapshot> = {}): GameStateSnapshot {
  return {
    gamePk: 876312,
    officialDate: "2026-12-27",
    abstractState: "Preview",
    detailedState: "Scheduled",
    awayTeamId: 671,
    homeTeamId: 672,
    awayAbbr: "ESC",
    homeAbbr: "LIC",
    awayScore: 0,
    homeScore: 0,
    inning: null,
    isTopInning: null,
    outs: null,
    onFirst: false,
    onSecond: false,
    onThird: false,
    lastPlay: null,
    status: "Scheduled",
    ...overrides,
  };
}

describe("game-state diffing", () => {
  it("does not emit events on first observation", () => {
    expect(diffGameState(null, state({ abstractState: "Live", detailedState: "In Progress" }))).toEqual([]);
  });

  it("detects game start, score change, and final", () => {
    const preview = state();
    const live = state({
      abstractState: "Live",
      detailedState: "In Progress",
      status: "In Progress",
      inning: 1,
      isTopInning: true,
      outs: 0,
    });
    const scored = state({
      ...live,
      awayScore: 1,
    });
    const final = state({
      ...scored,
      abstractState: "Final",
      detailedState: "Final",
      status: "Final",
      homeScore: 2,
      awayScore: 1,
    });

    expect(diffGameState(preview, live).map((event) => event.type)).toEqual(["gameStart"]);
    const scoreEvents = diffGameState(live, scored);
    expect(scoreEvents).toHaveLength(1);
    expect(scoreEvents[0]).toMatchObject({ type: "scoreChange", scoringTeamId: 671, awayScore: 1 });
    expect(diffGameState(scored, final).map((event) => event.type)).toEqual(["scoreChange", "finalScore"]);
  });

  it("detects live activity content changes", () => {
    const previous = state({ abstractState: "Live", detailedState: "In Progress", inning: 4, outs: 1, onFirst: true });
    const current = state({ ...previous, outs: 2, onFirst: false, onSecond: true, lastPlay: "Groundout" });
    expect(liveActivityChanged(previous, current)).toBe(true);
    expect(liveActivityChanged(previous, previous)).toBe(false);
    expect(liveActivityChanged(previous, state({ ...previous, balls: 2 }))).toBe(true);
    expect(liveActivityChanged(previous, state({ ...previous, strikes: 1 }))).toBe(true);
    expect(liveActivityChanged(previous, state({ ...previous, batterName: "Juan Soto" }))).toBe(true);
    expect(liveActivityChanged(previous, state({ ...previous, pitcherName: "Sandy Alcantara" }))).toBe(true);
  });

  it("no-ops outside the AST active window unless a game is live", () => {
    // 12:00 UTC = 08:00 AST
    const morning = new Date("2026-12-27T12:00:00Z");
    expect(astHour(morning)).toBe(8);
    expect(isOutsideActiveGameWindow(morning, [])).toBe(true);

    const live = state({ abstractState: "Live", detailedState: "In Progress" });
    expect(isOutsideActiveGameWindow(morning, [live])).toBe(false);

    // 23:00 UTC = 19:00 AST
    const evening = new Date("2026-12-27T23:00:00Z");
    expect(astHour(evening)).toBe(19);
    expect(isOutsideActiveGameWindow(evening, [])).toBe(false);
  });
});
