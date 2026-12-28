export interface ApnsSecrets {
  APNS_KEY?: string;
  APNS_KEY_ID?: string;
  APNS_TEAM_ID?: string;
  APNS_BUNDLE_ID?: string;
}

export type AppEnv = Env & ApnsSecrets;

export function mlbBase(env: AppEnv): string {
  return env.MLB_STATS_BASE || "https://statsapi.mlb.com/api/v1";
}

export function sportId(env: AppEnv): string {
  return env.LIDOM_SPORT_ID || "17";
}

export function leagueId(env: AppEnv): string {
  return env.LIDOM_LEAGUE_ID || "131";
}

export function defaultSeason(env: AppEnv): string {
  return env.DEFAULT_SEASON || currentLidomSeason();
}

export function currentLidomSeason(now = new Date()): string {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  return String(month >= 9 ? year : year - 1);
}

export function bundleId(env: AppEnv): string {
  return env.APNS_BUNDLE_ID || "com.ourhootshouse.lidom";
}
