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

export interface SideTotals {
  runs: number;
  hits: number;
  errors: number;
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

export interface MlbPlayerBadge {
  hasMlbExperience?: boolean;
  mlbDebutDate?: string | null;
  mlbDebutYear?: number | null;
  mlbOrg?: string | null;
  mlbOrgAbbrev?: string | null;
}

export interface BoxscoreBatter extends MlbPlayerBadge {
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

export interface BoxscorePitcher extends MlbPlayerBadge {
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

export interface RosterPlayer extends MlbPlayerBadge {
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
  mlbCount?: number;
  groups: Array<{
    name: RosterPlayer["group"];
    players: RosterPlayer[];
  }>;
}

export interface MlbWatchPlayer extends RosterPlayer {
  teamId: number;
  teamAbbreviation: string;
  teamShortName: string;
  teamColor: string;
}

export interface MlbWatchResponse {
  season: string;
  teamId: number | null;
  total: number;
  players: MlbWatchPlayer[];
}

export interface AuthUser {
  id: string;
  username: string;
  email: string | null;
  hasApple: boolean;
  favoriteTeamId: number | null;
  createdAt: string;
}

export type ReactionEmoji = "🔥" | "⚾" | "👏" | "😂";

export interface GameComment {
  id: number;
  gamePk: number;
  nickname: string;
  teamId: number | null;
  body: string;
  createdAt: string;
  reactions: Record<string, number>;
  viewerReactions: string[];
}

export interface GameCommentsResponse {
  gamePk: number;
  comments: GameComment[];
}

export type PickResult = "win" | "loss" | null;

export interface PickemPick {
  deviceId: string;
  userId?: string | null;
  nickname: string;
  gamePk: number;
  gameDate: string;
  pickedTeamId: number;
  result: PickResult;
  createdAt: string;
  updatedAt: string;
}

export interface PickemStats {
  wins: number;
  losses: number;
  pending: number;
  winPct: number;
  streak: number;
}

export interface PickemLeaderboardEntry {
  rank: number;
  nickname: string;
  wins: number;
  losses: number;
  winPct: number;
  streak: number;
}

export interface PickemResponse {
  date: string;
  picks: PickemPick[];
  stats: PickemStats;
  leaderboard: PickemLeaderboardEntry[];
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
  balls?: number | null;
  strikes?: number | null;
  onFirst: boolean;
  onSecond: boolean;
  onThird: boolean;
  batterName?: string | null;
  pitcherName?: string | null;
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
  status: string;
  inning: number;
  isTopInning: boolean;
  outs: number;
  balls: number;
  strikes: number;
  onFirst: boolean;
  onSecond: boolean;
  onThird: boolean;
  batterName: string | null;
  pitcherName: string | null;
  lastPlay: string | null;
  language: "es" | "en";
  updatedAt: number;
}

export type NewsKind = "article" | "transaction";

export type NewsCategory = "trade" | "roster" | "front_office" | "league" | "game" | "general";

export interface NewsItem {
  id: string;
  kind: NewsKind;
  title: string;
  snippet: string;
  source: string;
  url: string | null;
  publishedAt: string;
  teamIds: number[];
  isLeague: boolean;
  category: NewsCategory;
  imageUrl: string | null;
}

export interface NewsResponse {
  items: NewsItem[];
  nextCursor: string | null;
  total: number;
}
