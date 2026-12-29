import { bundleId, type AppEnv } from "./env";
import { signApnsJwt } from "./jwt";
import type { GameEvent, GameStateSnapshot, LiveActivityContentState } from "./types";

export interface ApnsSendResult {
  ok: boolean;
  status: number;
  reason?: string;
}

export interface ApnsClient {
  sendAlert(token: string, payload: AlertPayload, sandbox: boolean): Promise<ApnsSendResult>;
  sendLiveActivity(token: string, payload: LiveActivityPayload, sandbox: boolean): Promise<ApnsSendResult>;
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

export function formatAlertPayload(event: GameEvent): AlertPayload {
  const score = `${event.awayAbbr} ${event.awayScore}, ${event.homeAbbr} ${event.homeScore}`;
  if (event.type === "gameStart") {
    return {
      aps: {
        alert: {
          title: "Game started",
          body: `${event.awayAbbr} @ ${event.homeAbbr} is underway.`,
        },
        sound: "default",
        "thread-id": `game-${event.gamePk}`,
      },
      gamePk: event.gamePk,
      eventType: event.type,
    };
  }
  if (event.type === "finalScore") {
    return {
      aps: {
        alert: {
          title: "Final",
          body: `${score}`,
        },
        sound: "default",
        "thread-id": `game-${event.gamePk}`,
      },
      gamePk: event.gamePk,
      eventType: event.type,
    };
  }
  return {
    aps: {
      alert: {
        title: "Score update",
        body: score,
      },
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
    language: "es",
    updatedAt: nowSeconds,
  };
}

export function formatLiveActivityPayload(
  state: GameStateSnapshot,
  event: "update" | "end",
  nowSeconds = Math.floor(Date.now() / 1000),
): LiveActivityPayload {
  const payload: LiveActivityPayload = {
    aps: {
      timestamp: nowSeconds,
      event,
      "content-state": contentStateFromGame(state, nowSeconds),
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
    async sendLiveActivity(token, payload, sandbox) {
      return send(env, fetchImpl, token, payload, sandbox, {
        "apns-push-type": "liveactivity",
        "apns-topic": `${bundleId(env)}.push-type.liveactivity`,
        "apns-priority": "10",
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
