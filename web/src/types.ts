export type Language = "es" | "en";

export type TabId = "scores" | "news" | "schedule" | "standings" | "teams" | "settings";

export interface Team {
  id: number;
  mlbTeamId?: number | null;
  name: string;
  shortName: string;
  abbreviation: string;
  locationName?: string | null;
  stadium?: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor?: string | null;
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
  away: SideTotals;
  home: SideTotals;
}

export interface ScoreTeam {
  id: number;
  name: string;
  shortName: string;
  abbreviation: string;
  primaryColor: string;
  secondaryColor: string;
  score: number | null;
  probablePitcher: ProbablePitcher | null;
}

export interface ScoreGame {
  gamePk: number;
  gameType: string;
  gameTypeLabel: string;
  status: string;
  abstractState: string;
  detailedState: string;
  startTime: string;
  officialDate: string;
  venue: string | null;
  seriesDescription: string | null;
  away: ScoreTeam;
  home: ScoreTeam;
  linescore: LinescoreState | null;
}

export interface ScoresResponse {
  date: string;
  live: boolean;
  games: ScoreGame[];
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
  roundRobinSource: string;
}

export interface ScheduleResponse {
  startDate: string;
  endDate: string;
  teamId: number | null;
  games: ScoreGame[];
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

export interface TeamSummary {
  id: number;
  name: string;
  shortName: string;
  abbreviation: string;
  primaryColor: string;
  secondaryColor: string;
}

export interface BattingTotals {
  runs: number;
  hits: number;
  rbi: number;
  walks: number;
  strikeouts: number;
  avg: string | null;
}

export interface PitchingTotals {
  inningsPitched: string;
  hits: number;
  runs: number;
  earnedRuns: number;
  walks: number;
  strikeouts: number;
  era: string | null;
}

export interface BoxscoreTeam {
  team: TeamSummary;
  batting: BoxscoreBatter[];
  pitching: BoxscorePitcher[];
  battingTotals: BattingTotals;
  pitchingTotals: PitchingTotals;
}

export interface PlayByPlayItem {
  atBatIndex: number;
  inning: number;
  halfInning: string;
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

export interface DetailSide {
  id: number;
  name: string;
  shortName: string;
  abbreviation: string;
  primaryColor: string;
  secondaryColor: string;
  score: number | null;
}

export interface GameDetail {
  gamePk: number;
  gameType: string;
  gameTypeLabel: string;
  status: string;
  abstractState: string;
  detailedState: string;
  startTime: string | null;
  officialDate: string | null;
  venue: string | null;
  away: DetailSide;
  home: DetailSide;
  linescore: LinescoreState | null;
  boxscore: { away: BoxscoreTeam; home: BoxscoreTeam } | null;
  plays: PlayByPlayItem[];
  lastPlay: string | null;
}

export interface RosterPlayer extends MlbPlayerBadge {
  id: number;
  fullName: string;
  jerseyNumber: string | null;
  position: string;
  positionName: string;
  positionType: string;
  group: string;
  status: string | null;
}

export interface RosterGroup {
  name: string;
  players: RosterPlayer[];
}

export interface RosterResponse {
  teamId: number;
  season: string;
  team: TeamSummary;
  mlbCount?: number;
  groups: RosterGroup[];
}

export type ReactionEmoji = "🔥" | "⚾" | "👏" | "😂";

export interface GameComment {
  id: number;
  gamePk: number;
  nickname: string;
  teamId: number | null;
  body: string;
  createdAt: string;
  reactions?: Record<string, number>;
  viewerReactions?: string[];
}

export interface HumanCheckChallenge {
  challengeId: string;
  promptEn: string;
  promptEs: string;
  token: string;
}

export interface GameCommentsResponse {
  gamePk: number;
  comments: GameComment[];
}

export interface PickemPick {
  deviceId: string;
  nickname: string;
  gamePk: number;
  gameDate: string;
  pickedTeamId: number;
  result: "win" | "loss" | null;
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

export interface RouteState {
  tab: TabId;
  focus?: "nickname";
  date?: string;
  teamId?: number;
  gamePk?: number;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string | null;
  hasApple: boolean;
  favoriteTeamId: number | null;
  createdAt: string;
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
