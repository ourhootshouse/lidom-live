import { cachedJson } from "./cache";
import {
  listAllPickemPicks,
  listUngradedPickemDates,
  listUngradedPicksForDate,
  updatePickResult,
} from "./db";
import type { AppEnv } from "./env";
import { schedulePath, type MlbFetcher } from "./mlb";
import { flattenSchedule } from "./normalize";
import type { PickemLeaderboardEntry, PickemPick, PickemStats, ScoreGame } from "./types";

function winningTeamId(game: ScoreGame): number | null {
  if (game.abstractState !== "Final") return null;
  const awayScore = game.away.score ?? game.linescore?.away.runs ?? null;
  const homeScore = game.home.score ?? game.linescore?.home.runs ?? null;
  if (awayScore == null || homeScore == null || awayScore === homeScore) return null;
  return awayScore > homeScore ? game.away.id : game.home.id;
}

export async function gradePendingPicks(
  env: AppEnv,
  mlb: MlbFetcher,
  todayDate: string,
): Promise<number> {
  const dates = await listUngradedPickemDates(env.DB, todayDate);
  let graded = 0;

  for (const date of dates.slice(0, 5)) {
    let games: ScoreGame[] = [];
    try {
      games = await cachedJson(env.DB, `scores:${date}`, 30, async () => {
        const payload = await mlb(schedulePath(env, { date }));
        return flattenSchedule(payload);
      });
    } catch {
      continue;
    }

    const winners = new Map<number, number>();
    for (const game of games) {
      const winner = winningTeamId(game);
      if (winner != null) winners.set(game.gamePk, winner);
    }
    if (winners.size === 0) continue;

    const pending = await listUngradedPicksForDate(env.DB, date);
    for (const pick of pending) {
      const winner = winners.get(pick.gamePk);
      if (winner == null) continue;
      const result = pick.pickedTeamId === winner ? "win" : "loss";
      await updatePickResult(env.DB, pick.deviceId, pick.gamePk, result);
      graded += 1;
    }
  }

  return graded;
}

export function computeStatsFromPicks(picks: PickemPick[]): PickemStats {
  let wins = 0;
  let losses = 0;
  let pending = 0;
  const graded = picks
    .filter((p) => p.result === "win" || p.result === "loss")
    .sort((a, b) => {
      if (a.gameDate !== b.gameDate) return b.gameDate.localeCompare(a.gameDate);
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  for (const pick of picks) {
    if (pick.result === "win") wins += 1;
    else if (pick.result === "loss") losses += 1;
    else pending += 1;
  }

  let streak = 0;
  for (const pick of graded) {
    if (pick.result === "win") streak += 1;
    else break;
  }

  const total = wins + losses;
  const winPct = total > 0 ? Math.round((wins / total) * 1000) / 1000 : 0;
  return { wins, losses, pending, winPct, streak };
}

export async function buildPickemLeaderboard(db: D1Database, limit = 15): Promise<PickemLeaderboardEntry[]> {
  const all = await listAllPickemPicks(db);
  const byDevice = new Map<string, PickemPick[]>();
  for (const pick of all) {
    const key = pick.userId ? `user:${pick.userId}` : `device:${pick.deviceId}`;
    const arr = byDevice.get(key) ?? [];
    arr.push(pick);
    byDevice.set(key, arr);
  }

  const entries: Omit<PickemLeaderboardEntry, "rank">[] = [];
  for (const [, picks] of byDevice) {
    const stats = computeStatsFromPicks(picks);
    if (stats.wins + stats.losses === 0) continue;
    const latest = picks.reduce((a, b) => (a.updatedAt > b.updatedAt ? a : b));
    entries.push({
      nickname: latest.nickname,
      wins: stats.wins,
      losses: stats.losses,
      winPct: stats.winPct,
      streak: stats.streak,
    });
  }

  entries.sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.winPct !== a.winPct) return b.winPct - a.winPct;
    if (b.streak !== a.streak) return b.streak - a.streak;
    return a.nickname.localeCompare(b.nickname);
  });

  return entries.slice(0, limit).map((entry, idx) => ({
    rank: idx + 1,
    ...entry,
  }));
}
