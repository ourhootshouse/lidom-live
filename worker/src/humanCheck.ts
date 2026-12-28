import type { AppEnv } from "./env";
import { turnstileHostnames } from "./env";
import { HttpError } from "./http";

export const HUMAN_CHECK_TTL_MS = 5 * 60 * 1000;
const DEV_HUMAN_CHECK_FALLBACK = "lidom-dev-human-check-secret-v1";

interface BaseballChallenge {
  promptEn: string;
  promptEs: string;
  answers: string[];
}

const CHALLENGES: readonly BaseballChallenge[] = [
  {
    promptEn: "3 outs + 2 outs = ?",
    promptEs: "3 outs + 2 outs = ?",
    answers: ["5", "five", "cinco"],
  },
  {
    promptEn: "How many strikes for a strikeout?",
    promptEs: "¿Cuántos strikes para poncharse?",
    answers: ["3", "three", "tres"],
  },
  {
    promptEn: "How many balls for a walk?",
    promptEs: "¿Cuántas bolas para base por bolas?",
    answers: ["4", "four", "cuatro"],
  },
  {
    promptEn: "How many outs per half-inning?",
    promptEs: "¿Cuántos outs por media entrada?",
    answers: ["3", "three", "tres"],
  },
  {
    promptEn: "2 runs + 3 runs = ?",
    promptEs: "2 carreras + 3 carreras = ?",
    answers: ["5", "five", "cinco"],
  },
  {
    promptEn: "4 hits + 2 hits = ?",
    promptEs: "4 hits + 2 hits = ?",
    answers: ["6", "six", "seis"],
  },
  {
    promptEn: "How many innings in a standard baseball game?",
    promptEs: "¿Cuántas entradas tiene un juego estándar de béisbol?",
    answers: ["9", "nine", "nueve"],
  },
  {
    promptEn: "How many bases on a diamond (including home)?",
    promptEs: "¿Cuántas bases hay en el diamante (incluyendo home)?",
    answers: ["4", "four", "cuatro"],
  },
];

export interface HumanCheckChallenge {
  challengeId: string;
  promptEn: string;
  promptEs: string;
  token: string;
}

interface HumanCheckPayload {
  id: string;
  iat: number;
  exp: number;
  hashes: string[];
}

export type TurnstileFetch = typeof fetch;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return toHex(new Uint8Array(digest));
}

async function hmacSign(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return new Uint8Array(sig);
}

function normalizeAnswer(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function signingSecret(env: AppEnv): string {
  return env.HUMAN_CHECK_SECRET || DEV_HUMAN_CHECK_FALLBACK;
}

export async function createHumanCheck(env: AppEnv, nowMs = Date.now()): Promise<HumanCheckChallenge> {
  const rand = new Uint8Array(1);
  crypto.getRandomValues(rand);
  const item = CHALLENGES[rand[0] % CHALLENGES.length];
  const challengeId = crypto.randomUUID();
  const hashes = await Promise.all(item.answers.map((ans) => sha256Hex(`${challengeId}:${normalizeAnswer(ans)}`)));
  const payload: HumanCheckPayload = {
    id: challengeId,
    iat: nowMs,
    exp: nowMs + HUMAN_CHECK_TTL_MS,
    hashes,
  };
  const payloadB64 = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmacSign(signingSecret(env), payloadB64);
  const token = `${payloadB64}.${bytesToBase64Url(sig)}`;
  return {
    challengeId,
    promptEn: item.promptEn,
    promptEs: item.promptEs,
    token,
  };
}

export async function verifyHumanCheck(
  env: AppEnv,
  token: unknown,
  answer: unknown,
  nowMs = Date.now(),
): Promise<void> {
  if (typeof token !== "string" || token.length < 20 || token.length > 2048) {
    throw new HttpError(400, "Human verification challenge is required", { code: "HUMAN_CHECK_REQUIRED" });
  }
  if (typeof answer !== "string" || answer.trim().length === 0 || answer.trim().length > 64) {
    throw new HttpError(400, "Human verification answer is required", { code: "HUMAN_CHECK_INVALID" });
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    throw new HttpError(400, "Invalid human verification token", { code: "HUMAN_CHECK_INVALID" });
  }
  const [payloadB64, sigB64] = parts;

  let actualSig: Uint8Array;
  let payload: HumanCheckPayload;
  try {
    actualSig = base64UrlToBytes(sigB64);
    payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadB64))) as HumanCheckPayload;
  } catch {
    throw new HttpError(400, "Invalid human verification token", { code: "HUMAN_CHECK_INVALID" });
  }

  const expectedSig = await hmacSign(signingSecret(env), payloadB64);
  if (!constantTimeEqual(actualSig, expectedSig)) {
    throw new HttpError(400, "Invalid human verification signature", { code: "HUMAN_CHECK_INVALID" });
  }

  if (typeof payload.exp !== "number" || nowMs > payload.exp) {
    throw new HttpError(400, "Human verification expired — please try a new question", {
      code: "HUMAN_CHECK_EXPIRED",
    });
  }
  if (typeof payload.iat !== "number" || payload.iat > nowMs + 5000) {
    throw new HttpError(400, "Invalid human verification timestamp", { code: "HUMAN_CHECK_INVALID" });
  }
  if (typeof payload.id !== "string" || !Array.isArray(payload.hashes) || payload.hashes.length === 0) {
    throw new HttpError(400, "Invalid human verification payload", { code: "HUMAN_CHECK_INVALID" });
  }

  const providedHash = await sha256Hex(`${payload.id}:${normalizeAnswer(answer)}`);
  const providedBytes = new TextEncoder().encode(providedHash);
  const matched = payload.hashes.some((h) => {
    if (typeof h !== "string") return false;
    return constantTimeEqual(providedBytes, new TextEncoder().encode(h));
  });

  if (!matched) {
    throw new HttpError(400, "Incorrect human verification answer — please try again", {
      code: "HUMAN_CHECK_WRONG",
    });
  }
}

export async function verifyTurnstileToken(
  env: AppEnv,
  token: unknown,
  options: {
    expectedAction: string;
    remoteIp: string;
    fetchImpl?: TurnstileFetch;
  },
): Promise<void> {
  const secret = env.TURNSTILE_SECRET;
  const expectedHostnames = turnstileHostnames(env);
  if (!secret || expectedHostnames.size === 0) {
    throw new HttpError(403, "Human verification unavailable", { code: "TURNSTILE_UNAVAILABLE" });
  }
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    throw new HttpError(403, "Human verification failed", { code: "TURNSTILE_INVALID" });
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  let result: { success?: boolean; action?: string; hostname?: string };
  try {
    const response = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        secret,
        response: token,
        remoteip: options.remoteIp,
      }),
    });
    if (!response.ok) {
      throw new Error(`siteverify ${response.status}`);
    }
    result = (await response.json()) as { success?: boolean; action?: string; hostname?: string };
  } catch {
    throw new HttpError(403, "Human verification failed — please retry", { code: "TURNSTILE_FAILED" });
  }

  const host = typeof result.hostname === "string" ? result.hostname.trim().toLowerCase() : "";
  if (!result.success || result.action !== options.expectedAction || !expectedHostnames.has(host)) {
    throw new HttpError(403, "Human verification failed — please retry", { code: "TURNSTILE_FAILED" });
  }
}

export async function verifyRegistrationHumanCheck(
  env: AppEnv,
  body: {
    turnstileToken?: unknown;
    "cf-turnstile-response"?: unknown;
    humanCheckToken?: unknown;
    humanCheckAnswer?: unknown;
    website?: unknown;
    hp?: unknown;
  },
  options: { remoteIp: string; fetchImpl?: TurnstileFetch; nowMs?: number },
): Promise<void> {
  // Honeypot must always be empty
  if (
    (typeof body.website === "string" && body.website.trim().length > 0) ||
    (typeof body.hp === "string" && body.hp.trim().length > 0)
  ) {
    throw new HttpError(400, "Human verification failed", { code: "HONEYPOT_TRIGGERED" });
  }

  const tsToken = body.turnstileToken ?? body["cf-turnstile-response"];
  if (typeof tsToken === "string" && tsToken.trim().length > 0 && env.TURNSTILE_SECRET) {
    await verifyTurnstileToken(env, tsToken.trim(), {
      expectedAction: "signup",
      remoteIp: options.remoteIp,
      fetchImpl: options.fetchImpl,
    });
    return;
  }

  if (body.humanCheckToken !== undefined || body.humanCheckAnswer !== undefined) {
    await verifyHumanCheck(env, body.humanCheckToken, body.humanCheckAnswer, options.nowMs);
    return;
  }

  throw new HttpError(400, "Human verification is required", { code: "HUMAN_CHECK_REQUIRED" });
}
