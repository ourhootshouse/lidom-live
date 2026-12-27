export type GameTypeCode = "R" | "L" | "W" | "F" | "A" | string;

export interface TeamSummary {
  id: number;
  name: string;
  shortName: string;
  abbreviation: string;
  primaryColor: string;
  secondaryColor: string;
}

export interface ProbablePitcher {
  id: number;
  fullName: string;
}

export interface LinescoreInning {
  num: number;
  away: number | null;
  home: number | null;
}

export interface LinescoreState {
  currentInning: number | null;
  currentInningOrdinal: string | null;
  inningState: string | null;
  isTopInning: boolean | null;
  outs: number | null;
  balls: number | null;
  strikes: number | null;
  onFirst: boolean;
  onSecond: boolean;
  onThird: boolean;
  scheduledInnings: number;
  innings: LinescoreInning[];
  away: { runs: number; hits: number; errors: number };
  home: { runs: number; hits: number; errors: number };
}

export interface ScoreGame {
  gamePk: number;
  gameType: GameTypeCode;
  gameTypeLabel: string;
  status: string;
  abstractState: string;
  detailedState: string;
  startTime: string;
  officialDate: string;
  venue: string | null;
  seriesDescription: string | null;
  away: TeamSummary & {
    score: number | null;
    probablePitcher: ProbablePitcher | null;
  };
  home: TeamSummary & {
    score: number | null;
    probablePitcher: ProbablePitcher | null;
  };
  linescore: LinescoreState | null;
}

export interface BoxscoreBatter {
  id: number;
  name: string;
  jerseyNumber: string | null;
  position: string | null;
  battingOrder: string | null;
  summary: string | null;
  atBats: number;
  runs: number;
  hits: number;
  rbi: number;
  walks: number;
  strikeouts: number;
  avg: string | null;
}

export interface BoxscorePitcher {
  id: number;
  name: string;
  jerseyNumber: string | null;
  summary: string | null;
  inningsPitched: string;
  hits: number;
  runs: number;
  earnedRuns: number;
  walks: number;
  strikeouts: number;
  era: string | null;
  pitches: number | null;
}

export interface BoxscoreTeam {
  team: TeamSummary;
  batting: BoxscoreBatter[];
  pitching: BoxscorePitcher[];
  battingTotals: {
    runs: number;
    hits: number;
    rbi: number;
    walks: number;
    strikeouts: number;
    avg: string | null;
  };
  pitchingTotals: {
    inningsPitched: string;
    hits: number;
    runs: number;
    earnedRuns: number;
    walks: number;
    strikeouts: number;
    era: string | null;
  };
}

export interface PlayByPlayItem {
  atBatIndex: number;
  inning: number;
  halfInning: "top" | "bottom";
  isTopInning: boolean;
  event: string | null;
  description: string;
  isScoringPlay: boolean;
  awayScore: number;
  homeScore: number;
  outs: number | null;
  batter: string | null;
  pitcher: string | null;
}

export interface GameDetail {
  gamePk: number;
  gameType: GameTypeCode;
  gameTypeLabel: string;
  status: string;
  abstractState: string;
  detailedState: string;
  startTime: string | null;
  officialDate: string | null;
  venue: string | null;
  away: TeamSummary & { score: number | null };
  home: TeamSummary & { score: number | null };
  linescore: LinescoreState | null;
  boxscore: { away: BoxscoreTeam; home: BoxscoreTeam } | null;
  plays: PlayByPlayItem[];
  lastPlay: string | null;
}

export interface StandingRow {
  rank: number;
  teamId: number;
  name: string;
  shortName: string;
  abbreviation: string;
  wins: number;
  losses: number;
  pct: string;
  gamesBack: string;
  lastTen: string;
  streak: string;
  runDifferential: number;
  runsScored: number;
  runsAllowed: number;
  gamesPlayed: number;
}

export interface StandingsResponse {
  season: string;
  regularSeason: StandingRow[];
  roundRobin: StandingRow[];
  roundRobinSource: "mlb-postseason" | "derived-from-schedule" | "empty";
}

export interface RosterPlayer {
  id: number;
  fullName: string;
  jerseyNumber: string | null;
  position: string;
  positionName: string;
  positionType: string;
  group: "Pitchers" | "Catchers" | "Infielders" | "Outfielders" | "Other";
  status: string | null;
}

export interface RosterResponse {
  teamId: number;
  season: string;
  team: TeamSummary;
  groups: Array<{
    name: RosterPlayer["group"];
    players: RosterPlayer[];
  }>;
}

export interface GameStateSnapshot {
  gamePk: number;
  officialDate: string | null;
  abstractState: string;
  detailedState: string;
  awayTeamId: number;
  homeTeamId: number;
  awayAbbr: string;
  homeAbbr: string;
  awayScore: number;
  homeScore: number;
  inning: number | null;
  isTopInning: boolean | null;
  outs: number | null;
  onFirst: boolean;
  onSecond: boolean;
  onThird: boolean;
  lastPlay: string | null;
  status: string;
}

export type GameEventType = "gameStart" | "scoreChange" | "finalScore";

export interface GameEvent {
  type: GameEventType;
  gamePk: number;
  awayTeamId: number;
  homeTeamId: number;
  awayAbbr: string;
  homeAbbr: string;
  awayScore: number;
  homeScore: number;
  scoringTeamId?: number;
  previous: GameStateSnapshot | null;
  current: GameStateSnapshot;
}

export interface LiveActivityContentState {
  awayScore: number;
  homeScore: number;
  inning: number;
  isTopInning: boolean;
  outs: number;
  onFirst: boolean;
  onSecond: boolean;
  onThird: boolean;
  status: string;
  lastPlay: string;
}
