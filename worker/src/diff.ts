import type { GameEvent, GameStateSnapshot } from "./types";

function isLive(state: GameStateSnapshot): boolean {
  return state.abstractState === "Live" || /in progress|live|manager challenge/i.test(state.detailedState);
}

function isFinal(state: GameStateSnapshot): boolean {
  return state.abstractState === "Final" || /final|completed|game over/i.test(state.detailedState);
}

function isPreview(state: GameStateSnapshot): boolean {
  return state.abstractState === "Preview" || /scheduled|pre-game|warmup|preview/i.test(state.detailedState);
}

export function diffGameState(previous: GameStateSnapshot | null, current: GameStateSnapshot): GameEvent[] {
  const events: GameEvent[] = [];
  if (!previous) {
    return events;
  }

  const started = (isPreview(previous) || previous.abstractState === "Preview") && isLive(current);
  if (started) {
    events.push(baseEvent("gameStart", previous, current));
  }

  if (current.awayScore !== previous.awayScore || current.homeScore !== previous.homeScore) {
    const scoringTeamId =
      current.awayScore > previous.awayScore
        ? current.awayTeamId
        : current.homeScore > previous.homeScore
          ? current.homeTeamId
          : undefined;
    events.push({
      ...baseEvent("scoreChange", previous, current),
      scoringTeamId,
    });
  }

  if (!isFinal(previous) && isFinal(current)) {
    events.push(baseEvent("finalScore", previous, current));
  }

  return events;
}

function baseEvent(
  type: GameEvent["type"],
  previous: GameStateSnapshot,
  current: GameStateSnapshot,
): GameEvent {
  return {
    type,
    gamePk: current.gamePk,
    awayTeamId: current.awayTeamId,
    homeTeamId: current.homeTeamId,
    awayAbbr: current.awayAbbr,
    homeAbbr: current.homeAbbr,
    awayScore: current.awayScore,
    homeScore: current.homeScore,
    previous,
    current,
  };
}

export function liveActivityChanged(previous: GameStateSnapshot | null, current: GameStateSnapshot): boolean {
  if (!previous) return isLive(current) || isFinal(current);
  return (
    previous.awayScore !== current.awayScore ||
    previous.homeScore !== current.homeScore ||
    previous.inning !== current.inning ||
    previous.isTopInning !== current.isTopInning ||
    previous.outs !== current.outs ||
    (previous.balls ?? null) !== (current.balls ?? null) ||
    (previous.strikes ?? null) !== (current.strikes ?? null) ||
    previous.onFirst !== current.onFirst ||
    previous.onSecond !== current.onSecond ||
    previous.onThird !== current.onThird ||
    (previous.batterName ?? null) !== (current.batterName ?? null) ||
    (previous.pitcherName ?? null) !== (current.pitcherName ?? null) ||
    previous.status !== current.status ||
    previous.lastPlay !== current.lastPlay ||
    previous.abstractState !== current.abstractState
  );
}

export function isFinalState(state: GameStateSnapshot): boolean {
  return isFinal(state);
}

export function isLiveState(state: GameStateSnapshot): boolean {
  return isLive(state);
}

/** Dominican Republic is AST (UTC-4) year-round. LIDOM games typically start late afternoon through night. */
export function astHour(now: Date): number {
  return (now.getUTCHours() + 24 - 4) % 24;
}

export function isOutsideActiveGameWindow(now: Date, liveStates: GameStateSnapshot[]): boolean {
  if (liveStates.some(isLive)) return false;
  const hour = astHour(now);
  // Active window: 15:00–02:00 AST, covering afternoon starts and extra-inning finishes.
  const inWindow = hour >= 15 || hour < 2;
  return !inWindow;
}
