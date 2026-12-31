import { bundleId, type AppEnv } from "./env";
import { storedLanguage, type PushLanguage } from "./http";
import { teamById } from "./teams";
import { signApnsJwt } from "./jwt";
import type { GameEvent, GameStateSnapshot, LiveActivityContentState } from "./types";

export interface ApnsSendResult {
  ok: boolean;
  status: number;
  reason?: string;
}

export interface ApnsClient {
  sendAlert(token: string, payload: AlertPayload, sandbox: boolean): Promise<ApnsSendResult>;
  sendLiveActivity(
    token: string,
    payload: LiveActivityPayload,
    sandbox: boolean,
    priority?: "5" | "10",
  ): Promise<ApnsSendResult>;
}

export interface AlertPayload {
  aps: {
    alert: { title: string; body: string };
    sound: string;
    "thread-id"?: string;
  };
  gamePk: number;
  eventType: string;
}

export interface LiveActivityPayload {
  aps: {
    timestamp: number;
    event: "update" | "end";
    "content-state": LiveActivityContentState;
    "stale-date"?: number;
    "dismissal-date"?: number;
  };
}

let cachedJwt: { token: string; issuedAt: number } | null = null;

export function resetJwtCache(): void {
  cachedJwt = null;
}

export function missingApnsSecrets(env: AppEnv): string[] {
  const missing: string[] = [];
  if (!env.APNS_KEY) missing.push("APNS_KEY");
  if (!env.APNS_KEY_ID) missing.push("APNS_KEY_ID");
  if (!env.APNS_TEAM_ID) missing.push("APNS_TEAM_ID");
  return missing;
}

export function apnsConfigured(env: AppEnv): boolean {
  return missingApnsSecrets(env).length === 0;
}

async function providerToken(env: AppEnv): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedJwt && now - cachedJwt.issuedAt < 50 * 60) {
    return cachedJwt.token;
  }
  const token = await signApnsJwt({
    privateKeyPem: env.APNS_KEY!,
    keyId: env.APNS_KEY_ID!,
    teamId: env.APNS_TEAM_ID!,
    issuedAt: now,
  });
  cachedJwt = { token, issuedAt: now };
  return token;
}

/**
 * Alert text per language. Spanish matches the app's foreground `localizedAlert`
 * wording ("Comenzó el juego", "Cambio en el marcador", "Final").
 */
export function alertText(
  event: GameEvent,
  language: PushLanguage = "es",
): { title: string; body: string } {
  const lang = storedLanguage(language);
  const score = `${event.awayAbbr} ${event.awayScore}, ${event.homeAbbr} ${event.homeScore}`;
  if (event.type === "gameStart") {
    if (lang === "es") {
      const away = teamById(event.awayTeamId)?.shortName ?? event.awayAbbr;
      const home = teamById(event.homeTeamId)?.shortName ?? event.homeAbbr;
      return { title: "Comenzó el juego", body: `Comenzó el juego ${away} contra ${home}.` };
    }
    return { title: "Game started", body: `${event.awayAbbr} @ ${event.homeAbbr} is underway.` };
  }
  if (event.type === "finalScore") {
    return { title: "Final", body: score };
  }
  if (event.type === "scoreChange") {
    return { title: lang === "es" ? "Cambio en el marcador" : "Score update", body: score };
  }
  // Unknown event types fall back to a neutral score line.
  return { title: lang === "es" ? "Cambio en el marcador" : "Score update", body: score };
}

export function formatAlertPayload(event: GameEvent, language: PushLanguage = "es"): AlertPayload {
  return {
    aps: {
      alert: alertText(event, language),
      sound: "default",
      "thread-id": `game-${event.gamePk}`,
    },
    gamePk: event.gamePk,
    eventType: event.type,
  };
}

export function contentStateFromGame(
  state: GameStateSnapshot,
  nowSeconds = Math.floor(Date.now() / 1000),
  language: PushLanguage = "es",
): LiveActivityContentState {
  return {
    awayScore: state.awayScore,
    homeScore: state.homeScore,
    status: state.status,
    inning: state.inning ?? 0,
    isTopInning: state.isTopInning ?? true,
    outs: state.outs ?? 0,
    balls: state.balls ?? 0,
    strikes: state.strikes ?? 0,
    onFirst: state.onFirst,
    onSecond: state.onSecond,
    onThird: state.onThird,
    batterName: state.batterName ?? null,
    pitcherName: state.pitcherName ?? null,
    lastPlay: state.lastPlay ?? null,
    language: storedLanguage(language),
    updatedAt: nowSeconds,
  };
}

export function formatLiveActivityPayload(
  state: GameStateSnapshot,
  event: "update" | "end",
  nowSeconds = Math.floor(Date.now() / 1000),
  language: PushLanguage = "es",
): LiveActivityPayload {
  const payload: LiveActivityPayload = {
    aps: {
      timestamp: nowSeconds,
      event,
      "content-state": contentStateFromGame(state, nowSeconds, language),
    },
  };
  if (event === "update") {
    payload.aps["stale-date"] = nowSeconds + 180;
  } else {
    payload.aps["dismissal-date"] = nowSeconds + 60 * 30;
  }
  return payload;
}

export function apnsHost(sandbox: boolean): string {
  return sandbox ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
}

export function createApnsClient(env: AppEnv, fetchImpl: typeof fetch = fetch): ApnsClient {
  return {
    async sendAlert(token, payload, sandbox) {
      return send(env, fetchImpl, token, payload, sandbox, {
        "apns-push-type": "alert",
        "apns-topic": bundleId(env),
        "apns-priority": "10",
      });
    },
    async sendLiveActivity(token, payload, sandbox, priority = "10") {
      return send(env, fetchImpl, token, payload, sandbox, {
        "apns-push-type": "liveactivity",
        "apns-topic": `${bundleId(env)}.push-type.liveactivity`,
        "apns-priority": priority,
      });
    },
  };
}

async function send(
  env: AppEnv,
  fetchImpl: typeof fetch,
  token: string,
  payload: unknown,
  sandbox: boolean,
  headers: Record<string, string>,
): Promise<ApnsSendResult> {
  if (!apnsConfigured(env)) {
    return { ok: false, status: 0, reason: "APNs secrets are not configured" };
  }
  const jwt = await providerToken(env);
  const response = await fetchImpl(`${apnsHost(sandbox)}/3/device/${token}`, {
    method: "POST",
    headers: {
      authorization: `bearer ${jwt}`,
      "content-type": "application/json",
      ...headers,
    },
    body: JSON.stringify(payload),
  });
  let reason: string | undefined;
  if (!response.ok) {
    try {
      const body = (await response.json()) as { reason?: string };
      reason = body.reason;
    } catch {
      reason = response.statusText;
    }
  }
  return { ok: response.ok, status: response.status, reason };
}

export function deviceWantsEvent(
  prefs: { gameStart: boolean; scoreChanges: boolean; finalScore: boolean },
  eventType: GameEvent["type"],
): boolean {
  if (eventType === "gameStart") return prefs.gameStart;
  if (eventType === "scoreChange") return prefs.scoreChanges;
  return prefs.finalScore;
}
