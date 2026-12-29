import { flattenSchedule } from "./normalize";
import { LIDOM_TEAMS, teamById } from "./teams";
import type { ScoreGame, StandingRow, StandingsResponse } from "./types";

type Json = Record<string, unknown>;

function asRecord(value: unknown): Json | undefined {
  return value && typeof value === "object" ? (value as Json) : undefined;
}

function pct(wins: number, losses: number): string {
  const games = wins + losses;
  if (games === 0) return ".000";
  return (wins / games).toFixed(3).replace(/^0/, "");
}

export function gamesBack(leaderWins: number, leaderLosses: number, wins: number, losses: number): string {
  const gb = (leaderWins - wins + (losses - leaderLosses)) / 2;
  if (gb === 0) return "-";
  return gb.toFixed(1);
}

function lastTenFromSplit(records: unknown): string {
  const rec = asRecord(records);
  const splits = Array.isArray(rec?.splitRecords) ? rec!.splitRecords : [];
  const lastTen = splits.map(asRecord).find((split) => split?.type === "lastTen");
  if (!lastTen) return "-";
  return `${Number(lastTen.wins ?? 0)}-${Number(lastTen.losses ?? 0)}`;
}

function sortRows(rows: StandingRow[]): StandingRow[] {
  return [...rows].sort((a, b) => {
    const pctDiff = Number(b.pct) - Number(a.pct);
    if (pctDiff !== 0) return pctDiff;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.runDifferential !== a.runDifferential) return b.runDifferential - a.runDifferential;
    return a.abbreviation.localeCompare(b.abbreviation);
  });
}

function withRanksAndGb(rows: StandingRow[]): StandingRow[] {
  const sorted = sortRows(rows);
  if (!sorted.length) return [];
  const leader = sorted[0];
  return sorted.map((row, index) => ({
    ...row,
    rank: index + 1,
    gamesBack: gamesBack(leader.wins, leader.losses, row.wins, row.losses),
    pct: pct(row.wins, row.losses),
  }));
}

export function normalizeMlbStandingsRecords(payload: unknown, standingsType: string): StandingRow[] {
  const data = asRecord(payload);
  const records = Array.isArray(data?.records) ? data!.records : [];
  const block = records.map(asRecord).find((record) => record?.standingsType === standingsType);
  const teamRecords = Array.isArray(block?.teamRecords) ? block!.teamRecords : [];

  const rows: StandingRow[] = teamRecords.map((entry, index) => {
    const rec = asRecord(entry) ?? {};
    const team = asRecord(rec.team) ?? {};
    const teamId = Number(team.id);
    const brand = teamById(teamId);
    const wins = Number(rec.wins ?? 0);
    const losses = Number(rec.losses ?? 0);
    const streak = asRecord(rec.streak);
    return {
      rank: Number(rec.leagueRank ?? index + 1),
      teamId,
      name: brand?.name ?? String(team.name ?? "Unknown"),
      shortName: brand?.shortName ?? String(team.name ?? "Unknown"),
      abbreviation: brand?.abbreviation ?? "UNK",
      wins,
      losses,
      pct: pct(wins, losses),
      gamesBack: "-",
      lastTen: lastTenFromSplit(rec.records),
      streak: streak?.streakCode ? String(streak.streakCode) : "-",
      runDifferential: Number(rec.runDifferential ?? Number(rec.runsScored ?? 0) - Number(rec.runsAllowed ?? 0)),
      runsScored: Number(rec.runsScored ?? 0),
      runsAllowed: Number(rec.runsAllowed ?? 0),
      gamesPlayed: Number(rec.gamesPlayed ?? wins + losses),
    };
  });

  return withRanksAndGb(rows);
}

interface TeamAgg {
  teamId: number;
  wins: number;
  losses: number;
  runsScored: number;
  runsAllowed: number;
  results: Array<{ date: string; win: boolean }>;
}

function emptyAgg(teamId: number): TeamAgg {
  return { teamId, wins: 0, losses: 0, runsScored: 0, runsAllowed: 0, results: [] };
}

function isFinal(game: ScoreGame): boolean {
  return game.abstractState === "Final" || /final/i.test(game.detailedState);
}

export function deriveRoundRobinStandings(games: ScoreGame[]): StandingRow[] {
  const rrGames = games.filter((game) => game.gameType === "L");
  const teamIds = new Set<number>();
  for (const game of rrGames) {
    teamIds.add(game.away.id);
    teamIds.add(game.home.id);
  }

  const aggs = new Map<number, TeamAgg>();
  for (const id of teamIds) aggs.set(id, emptyAgg(id));

  const completed = rrGames
    .filter(isFinal)
    .sort((a, b) => `${a.officialDate}${a.startTime}`.localeCompare(`${b.officialDate}${b.startTime}`));

  for (const game of completed) {
    const awayScore = game.away.score ?? game.linescore?.away.runs ?? 0;
    const homeScore = game.home.score ?? game.linescore?.home.runs ?? 0;
    if (awayScore === homeScore) continue;
    const away = aggs.get(game.away.id) ?? emptyAgg(game.away.id);
    const home = aggs.get(game.home.id) ?? emptyAgg(game.home.id);
    away.runsScored += awayScore;
    away.runsAllowed += homeScore;
    home.runsScored += homeScore;
    home.runsAllowed += awayScore;
    if (awayScore > homeScore) {
      away.wins += 1;
      home.losses += 1;
      away.results.push({ date: game.officialDate, win: true });
      home.results.push({ date: game.officialDate, win: false });
    } else {
      home.wins += 1;
      away.losses += 1;
      home.results.push({ date: game.officialDate, win: true });
      away.results.push({ date: game.officialDate, win: false });
    }
    aggs.set(game.away.id, away);
    aggs.set(game.home.id, home);
  }

  const rows: StandingRow[] = [...aggs.values()].map((agg) => {
    const brand = teamById(agg.teamId) ?? LIDOM_TEAMS.find((team) => team.id === agg.teamId);
    const last = agg.results.slice(-10);
    const lastWins = last.filter((result) => result.win).length;
    const lastLosses = last.length - lastWins;
    let streak = "-";
    if (agg.results.length) {
      const lastWin = agg.results[agg.results.length - 1].win;
      let count = 0;
      for (let i = agg.results.length - 1; i >= 0; i -= 1) {
        if (agg.results[i].win !== lastWin) break;
        count += 1;
      }
      streak = `${lastWin ? "W" : "L"}${count}`;
    }
    return {
      rank: 0,
      teamId: agg.teamId,
      name: brand?.name ?? String(agg.teamId),
      shortName: brand?.shortName ?? String(agg.teamId),
      abbreviation: brand?.abbreviation ?? "UNK",
      wins: agg.wins,
      losses: agg.losses,
      pct: pct(agg.wins, agg.losses),
      gamesBack: "-",
      lastTen: last.length ? `${lastWins}-${lastLosses}` : "-",
      streak,
      runDifferential: agg.runsScored - agg.runsAllowed,
      runsScored: agg.runsScored,
      runsAllowed: agg.runsAllowed,
      gamesPlayed: agg.wins + agg.losses,
    };
  });

  return withRanksAndGb(rows);
}

function playedGames(rows: StandingRow[]): number {
  return rows.reduce((sum, row) => sum + Math.max(Number(row.gamesPlayed) || 0, (Number(row.wins) || 0) + (Number(row.losses) || 0)), 0);
}

export function buildStandings(season: string, mlbStandings: unknown, roundRobinSchedule: unknown): StandingsResponse {
  const regularSeason = normalizeMlbStandingsRecords(mlbStandings, "regularSeason");
  const postseason = normalizeMlbStandingsRecords(mlbStandings, "postseason");
  const derived = deriveRoundRobinStandings(flattenSchedule(roundRobinSchedule));
  const derivedPlayed = playedGames(derived);

  // MLB's postseason table can lag behind completed Round Robin games.
  if (postseason.length > 0 && (derivedPlayed === 0 || playedGames(postseason) > derivedPlayed)) {
    return {
      season,
      regularSeason,
      roundRobin: postseason,
      roundRobinSource: "mlb-postseason",
    };
  }
  return {
    season,
    regularSeason,
    roundRobin: derived,
    roundRobinSource: derived.length ? "derived-from-schedule" : "empty",
  };
}
