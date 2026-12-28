import { teamById } from "./teams";
import type {
  BoxscoreBatter,
  BoxscorePitcher,
  BoxscoreTeam,
  GameDetail,
  GameTypeCode,
  LinescoreState,
  PlayByPlayItem,
  ProbablePitcher,
  RosterPlayer,
  RosterResponse,
  ScoreGame,
  TeamSummary,
} from "./types";

type Json = Record<string, unknown>;

export function gameTypeLabel(gameType: GameTypeCode | undefined): string {
  switch (gameType) {
    case "R":
      return "Regular";
    case "L":
      return "Round Robin";
    case "W":
    case "F":
      return "Finals";
    case "A":
      return "All-Star";
    default:
      return "Game";
  }
}

export function summarizeTeam(raw: Json | undefined, fallbackId?: number): TeamSummary {
  const id = Number(raw?.id ?? fallbackId ?? 0);
  const brand = teamById(id);
  return {
    id,
    name: brand?.name ?? String(raw?.name ?? "Unknown"),
    shortName: brand?.shortName ?? String(raw?.shortName ?? raw?.teamName ?? raw?.name ?? "Unknown"),
    abbreviation: brand?.abbreviation ?? String(raw?.abbreviation ?? "UNK"),
    primaryColor: brand?.primaryColor ?? "#333333",
    secondaryColor: brand?.secondaryColor ?? "#FFFFFF",
  };
}

function asRecord(value: unknown): Json | undefined {
  return value && typeof value === "object" ? (value as Json) : undefined;
}

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function optionalNum(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function probablePitcher(raw: unknown): ProbablePitcher | null {
  const rec = asRecord(raw);
  if (!rec?.id) return null;
  return { id: Number(rec.id), fullName: String(rec.fullName ?? rec.name ?? "TBD") };
}

export function normalizeLinescore(raw: unknown): LinescoreState | null {
  const data = asRecord(raw);
  if (!data) return null;
  const offense = asRecord(data.offense) ?? {};
  const teams = asRecord(data.teams) ?? {};
  const away = asRecord(teams.away) ?? {};
  const home = asRecord(teams.home) ?? {};
  const inningsRaw = Array.isArray(data.innings) ? data.innings : [];

  return {
    currentInning: optionalNum(data.currentInning),
    currentInningOrdinal: data.currentInningOrdinal ? String(data.currentInningOrdinal) : null,
    inningState: data.inningState ? String(data.inningState) : data.inningHalf ? String(data.inningHalf) : null,
    isTopInning: typeof data.isTopInning === "boolean" ? data.isTopInning : null,
    outs: optionalNum(data.outs),
    balls: optionalNum(data.balls),
    strikes: optionalNum(data.strikes),
    onFirst: Boolean(offense.first),
    onSecond: Boolean(offense.second),
    onThird: Boolean(offense.third),
    scheduledInnings: num(data.scheduledInnings, 9),
    innings: inningsRaw.map((inning) => {
      const row = asRecord(inning) ?? {};
      const awayInn = asRecord(row.away) ?? {};
      const homeInn = asRecord(row.home) ?? {};
      return {
        num: num(row.num),
        away: optionalNum(awayInn.runs),
        home: optionalNum(homeInn.runs),
      };
    }),
    away: {
      runs: num(away.runs),
      hits: num(away.hits),
      errors: num(away.errors),
    },
    home: {
      runs: num(home.runs),
      hits: num(home.hits),
      errors: num(home.errors),
    },
  };
}

function scoreFromSide(side: Json | undefined, linescore: LinescoreState | null, which: "away" | "home"): number | null {
  if (side && side.score != null) return num(side.score);
  if (linescore) return linescore[which].runs;
  return null;
}

export function normalizeScheduleGame(raw: unknown): ScoreGame | null {
  const game = asRecord(raw);
  if (!game?.gamePk) return null;
  const teams = asRecord(game.teams) ?? {};
  const awaySide = asRecord(teams.away) ?? {};
  const homeSide = asRecord(teams.home) ?? {};
  const status = asRecord(game.status) ?? {};
  const venue = asRecord(game.venue);
  const linescore = normalizeLinescore(game.linescore);
  const gameType = String(game.gameType ?? "R");

  return {
    gamePk: Number(game.gamePk),
    gameType,
    gameTypeLabel: gameTypeLabel(gameType),
    status: String(status.detailedState ?? status.abstractGameState ?? "Scheduled"),
    abstractState: String(status.abstractGameState ?? "Preview"),
    detailedState: String(status.detailedState ?? "Scheduled"),
    startTime: String(game.gameDate ?? ""),
    officialDate: String(game.officialDate ?? ""),
    venue: venue?.name ? String(venue.name) : null,
    seriesDescription: game.seriesDescription ? String(game.seriesDescription) : game.description ? String(game.description) : null,
    away: {
      ...summarizeTeam(asRecord(awaySide.team)),
      score: scoreFromSide(awaySide, linescore, "away"),
      probablePitcher: probablePitcher(awaySide.probablePitcher),
    },
    home: {
      ...summarizeTeam(asRecord(homeSide.team)),
      score: scoreFromSide(homeSide, linescore, "home"),
      probablePitcher: probablePitcher(homeSide.probablePitcher),
    },
    linescore,
  };
}

export function flattenSchedule(payload: unknown): ScoreGame[] {
  const data = asRecord(payload);
  const dates = Array.isArray(data?.dates) ? data!.dates : [];
  const games: ScoreGame[] = [];
  for (const date of dates) {
    const rec = asRecord(date);
    const list = Array.isArray(rec?.games) ? rec!.games : [];
    for (const game of list) {
      const normalized = normalizeScheduleGame(game);
      if (normalized) games.push(normalized);
    }
  }
  return games;
}

function playerName(player: Json): string {
  const person = asRecord(player.person);
  return String(person?.boxscoreName ?? person?.fullName ?? "Unknown");
}

function normalizeBatter(player: Json): BoxscoreBatter {
  const stats = asRecord(asRecord(player.stats)?.batting) ?? {};
  const season = asRecord(asRecord(player.seasonStats)?.batting) ?? {};
  const position = asRecord(player.position);
  const person = asRecord(player.person);
  return {
    id: num(person?.id),
    name: playerName(player),
    jerseyNumber: player.jerseyNumber != null ? String(player.jerseyNumber) : null,
    position: position?.abbreviation ? String(position.abbreviation) : null,
    battingOrder: player.battingOrder != null ? String(player.battingOrder) : null,
    summary: stats.summary ? String(stats.summary) : null,
    atBats: num(stats.atBats),
    runs: num(stats.runs),
    hits: num(stats.hits),
    rbi: num(stats.rbi),
    walks: num(stats.baseOnBalls),
    strikeouts: num(stats.strikeOuts),
    avg: season.avg ? String(season.avg) : stats.avg ? String(stats.avg) : null,
  };
}

function normalizePitcher(player: Json): BoxscorePitcher {
  const stats = asRecord(asRecord(player.stats)?.pitching) ?? {};
  const season = asRecord(asRecord(player.seasonStats)?.pitching) ?? {};
  const person = asRecord(player.person);
  return {
    id: num(person?.id),
    name: playerName(player),
    jerseyNumber: player.jerseyNumber != null ? String(player.jerseyNumber) : null,
    summary: stats.summary ? String(stats.summary) : null,
    inningsPitched: String(stats.inningsPitched ?? "0.0"),
    hits: num(stats.hits),
    runs: num(stats.runs),
    earnedRuns: num(stats.earnedRuns),
    walks: num(stats.baseOnBalls),
    strikeouts: num(stats.strikeOuts),
    era: season.era ? String(season.era) : stats.era ? String(stats.era) : null,
    pitches: optionalNum(stats.pitchesThrown ?? stats.numberOfPitches),
  };
}

export function normalizeBoxscoreTeam(raw: unknown): BoxscoreTeam | null {
  const side = asRecord(raw);
  if (!side) return null;
  const players = asRecord(side.players) ?? {};
  const batters = Array.isArray(side.batters) ? side.batters.map(Number) : [];
  const pitchers = Array.isArray(side.pitchers) ? side.pitchers.map(Number) : [];
  const battingTotals = asRecord(asRecord(side.teamStats)?.batting) ?? {};
  const pitchingTotals = asRecord(asRecord(side.teamStats)?.pitching) ?? {};

  const batting = batters
    .map((id) => asRecord(players[`ID${id}`]))
    .filter((player): player is Json => !!player)
    .map(normalizeBatter);

  const pitching = pitchers
    .map((id) => asRecord(players[`ID${id}`]))
    .filter((player): player is Json => !!player)
    .map(normalizePitcher);

  return {
    team: summarizeTeam(asRecord(side.team)),
    batting,
    pitching,
    battingTotals: {
      runs: num(battingTotals.runs),
      hits: num(battingTotals.hits),
      rbi: num(battingTotals.rbi),
      walks: num(battingTotals.baseOnBalls),
      strikeouts: num(battingTotals.strikeOuts),
      avg: battingTotals.avg ? String(battingTotals.avg) : null,
    },
    pitchingTotals: {
      inningsPitched: String(pitchingTotals.inningsPitched ?? "0.0"),
      hits: num(pitchingTotals.hits),
      runs: num(pitchingTotals.runs),
      earnedRuns: num(pitchingTotals.earnedRuns),
      walks: num(pitchingTotals.baseOnBalls),
      strikeouts: num(pitchingTotals.strikeOuts),
      era: pitchingTotals.era ? String(pitchingTotals.era) : null,
    },
  };
}

export function normalizePlays(payload: unknown): PlayByPlayItem[] {
  const data = asRecord(payload);
  const plays = Array.isArray(data?.allPlays) ? data!.allPlays : [];
  return plays
    .map((play) => {
      const rec = asRecord(play) ?? {};
      const about = asRecord(rec.about) ?? {};
      const result = asRecord(rec.result) ?? {};
      const matchup = asRecord(rec.matchup) ?? {};
      const count = asRecord(rec.count) ?? {};
      const description = String(result.description ?? result.event ?? "").trim();
      if (!description) return null;
      return {
        atBatIndex: num(about.atBatIndex ?? rec.atBatIndex),
        inning: num(about.inning),
        halfInning: about.halfInning === "bottom" ? "bottom" : "top",
        isTopInning: Boolean(about.isTopInning ?? about.halfInning !== "bottom"),
        event: result.event ? String(result.event) : null,
        description,
        isScoringPlay: Boolean(about.isScoringPlay),
        awayScore: num(result.awayScore),
        homeScore: num(result.homeScore),
        outs: optionalNum(count.outs),
        batter: asRecord(matchup.batter)?.fullName ? String(asRecord(matchup.batter)!.fullName) : null,
        pitcher: asRecord(matchup.pitcher)?.fullName ? String(asRecord(matchup.pitcher)!.fullName) : null,
      } satisfies PlayByPlayItem;
    })
    .filter((play): play is PlayByPlayItem => play != null);
}

export function lastPlayDescription(plays: PlayByPlayItem[], playByPlay: unknown): string | null {
  const current = asRecord(asRecord(playByPlay)?.currentPlay);
  const currentDesc = asRecord(current?.result)?.description;
  if (currentDesc) return String(currentDesc);
  return plays.length ? plays[plays.length - 1].description : null;
}

export function normalizeGameDetail(input: {
  gamePk: number;
  scheduleGame?: ScoreGame | null;
  linescore: unknown;
  boxscore: unknown;
  playByPlay: unknown;
}): GameDetail {
  const linescore = normalizeLinescore(input.linescore);
  const box = asRecord(input.boxscore);
  const teams = asRecord(box?.teams);
  const awayBox = normalizeBoxscoreTeam(teams?.away);
  const homeBox = normalizeBoxscoreTeam(teams?.home);
  const plays = normalizePlays(input.playByPlay);
  const schedule = input.scheduleGame;

  const awayTeam = schedule?.away ?? awayBox?.team ?? summarizeTeam(undefined);
  const homeTeam = schedule?.home ?? homeBox?.team ?? summarizeTeam(undefined);

  return {
    gamePk: input.gamePk,
    gameType: schedule?.gameType ?? "R",
    gameTypeLabel: schedule?.gameTypeLabel ?? gameTypeLabel(schedule?.gameType),
    status: schedule?.status ?? "Unknown",
    abstractState: schedule?.abstractState ?? "Preview",
    detailedState: schedule?.detailedState ?? schedule?.status ?? "Unknown",
    startTime: schedule?.startTime ?? null,
    officialDate: schedule?.officialDate ?? null,
    venue: schedule?.venue ?? null,
    away: {
      ...summarizeTeam({ id: awayTeam.id, name: awayTeam.name, abbreviation: awayTeam.abbreviation }),
      score: schedule?.away.score ?? linescore?.away.runs ?? null,
    },
    home: {
      ...summarizeTeam({ id: homeTeam.id, name: homeTeam.name, abbreviation: homeTeam.abbreviation }),
      score: schedule?.home.score ?? linescore?.home.runs ?? null,
    },
    linescore,
    boxscore: awayBox && homeBox ? { away: awayBox, home: homeBox } : null,
    plays,
    lastPlay: lastPlayDescription(plays, input.playByPlay),
  };
}

const POSITION_GROUP: Record<string, RosterPlayer["group"]> = {
  P: "Pitchers",
  C: "Catchers",
  "1B": "Infielders",
  "2B": "Infielders",
  "3B": "Infielders",
  SS: "Infielders",
  IF: "Infielders",
  LF: "Outfielders",
  CF: "Outfielders",
  RF: "Outfielders",
  OF: "Outfielders",
};

export function rosterGroup(abbreviation: string, type?: string): RosterPlayer["group"] {
  if (POSITION_GROUP[abbreviation]) return POSITION_GROUP[abbreviation];
  if (type === "Pitcher") return "Pitchers";
  if (type === "Catcher") return "Catchers";
  if (type === "Infielder") return "Infielders";
  if (type === "Outfielder") return "Outfielders";
  return "Other";
}

export function normalizeRoster(teamId: number, season: string, payload: unknown): RosterResponse {
  const data = asRecord(payload);
  const roster = Array.isArray(data?.roster) ? data!.roster : [];
  const players: RosterPlayer[] = roster.map((entry) => {
    const rec = asRecord(entry) ?? {};
    const person = asRecord(rec.person) ?? {};
    const position = asRecord(rec.position) ?? {};
    const status = asRecord(rec.status);
    const abbreviation = String(position.abbreviation ?? "");
    return {
      id: num(person.id),
      fullName: String(person.fullName ?? "Unknown"),
      jerseyNumber: rec.jerseyNumber != null ? String(rec.jerseyNumber) : null,
      position: abbreviation,
      positionName: String(position.name ?? abbreviation),
      positionType: String(position.type ?? ""),
      group: rosterGroup(abbreviation, position.type ? String(position.type) : undefined),
      status: status?.description ? String(status.description) : null,
    };
  });

  players.sort((a, b) => {
    const ja = Number(a.jerseyNumber ?? 999);
    const jb = Number(b.jerseyNumber ?? 999);
    if (ja !== jb) return ja - jb;
    return a.fullName.localeCompare(b.fullName);
  });

  const order: RosterPlayer["group"][] = ["Pitchers", "Catchers", "Infielders", "Outfielders", "Other"];
  const groups = order
    .map((name) => ({ name, players: players.filter((player) => player.group === name) }))
    .filter((group) => group.players.length > 0);

  return {
    teamId,
    season,
    team: summarizeTeam({ id: teamId }),
    groups,
  };
}

export function snapshotFromScoreGame(game: ScoreGame, lastPlay: string | null = null) {
  return {
    gamePk: game.gamePk,
    officialDate: game.officialDate || null,
    abstractState: game.abstractState,
    detailedState: game.detailedState,
    awayTeamId: game.away.id,
    homeTeamId: game.home.id,
    awayAbbr: game.away.abbreviation,
    homeAbbr: game.home.abbreviation,
    awayScore: game.away.score ?? game.linescore?.away.runs ?? 0,
    homeScore: game.home.score ?? game.linescore?.home.runs ?? 0,
    inning: game.linescore?.currentInning ?? null,
    isTopInning: game.linescore?.isTopInning ?? null,
    outs: game.linescore?.outs ?? null,
    balls: game.linescore?.balls ?? null,
    strikes: game.linescore?.strikes ?? null,
    onFirst: game.linescore?.onFirst ?? false,
    onSecond: game.linescore?.onSecond ?? false,
    onThird: game.linescore?.onThird ?? false,
    lastPlay,
    status: game.detailedState || game.status,
  };
}
