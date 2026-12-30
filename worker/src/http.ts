export const MAX_JSON_BODY_BYTES = 2048;
export const PUSH_TOKEN_PATTERN = /^[0-9a-fA-F]{64,200}$/;
export const GAME_PK_PATTERN = /^\d{1,10}$/;
export const DEVICE_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
export const MIN_SEASON = 2015;
export const MAX_SEASON = 2035;
export const MAX_SCHEDULE_SPAN_DAYS = 45;
export const MIN_GAME_PK = 1;
export const MAX_GAME_PK = 9_999_999_999;

export class HttpError extends Error {
  readonly status: number;
  readonly extra?: Record<string, unknown>;

  constructor(status: number, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.extra = extra;
  }
}

export function json(data: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json; charset=utf-8");
  }
  if (!headers.has("Cache-Control")) {
    headers.set("Cache-Control", "no-store");
  }
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function errorResponse(status: number, message: string, extra?: Record<string, unknown>): Response {
  return json({ error: message, ...extra }, { status, headers: { "Cache-Control": "no-store" } });
}

export function withCacheHeaders(response: Response, ttlSeconds: number): Response {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", `public, max-age=${ttlSeconds}, s-maxage=${ttlSeconds}`);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function applySecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  headers.set("Referrer-Policy", "no-referrer");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function isAuthPath(pathname: string): boolean {
  return pathname.startsWith("/api/auth/");
}

export function isCommunityPath(pathname: string): boolean {
  if (pathname === "/api/pickem") return true;
  if (/^\/api\/games\/[^/]+\/comments(\/\d+\/reactions)?$/.test(pathname)) return true;
  return false;
}

export function isPublicReadPath(pathname: string): boolean {
  if (pathname === "/" || pathname === "/api/health" || pathname === "/api/teams") return true;
  if (pathname === "/api/scores" || pathname === "/api/standings" || pathname === "/api/schedule") return true;
  if (pathname === "/api/mlb-watch" || pathname === "/api/news") return true;
  if (isCommunityPath(pathname)) return true;
  if (/^\/api\/games\/[^/]+$/.test(pathname)) return true;
  if (/^\/api\/teams\/[^/]+\/roster$/.test(pathname)) return true;
  return false;
}

export function isWritePath(pathname: string): boolean {
  return (
    pathname === "/api/devices" ||
    pathname === "/api/devices/register" ||
    pathname === "/api/live-activities" ||
    pathname === "/api/live-activities/register"
  );
}

export function applyCorsHeaders(response: Response, request: Request): Response {
  const url = new URL(request.url);
  const headers = new Headers(response.headers);
  const authOrCommunity = isAuthPath(url.pathname) || isCommunityPath(url.pathname);
  const publicRead =
    isPublicReadPath(url.pathname) &&
    (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS");

  if (authOrCommunity) {
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET,HEAD,POST,PATCH,DELETE,OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  } else if (publicRead) {
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET,HEAD,OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
  } else {
    headers.delete("Access-Control-Allow-Origin");
    headers.delete("Access-Control-Allow-Methods");
    headers.delete("Access-Control-Allow-Headers");
  }

  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function emptyHeadResponse(response: Response): Response {
  return new Response(null, { status: response.status, statusText: response.statusText, headers: response.headers });
}

export function httpsRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") return null;
  url.protocol = "https:";
  return Response.redirect(url.toString(), 301);
}

export function parseBoolean(value: unknown, fallback = false): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["1", "true", "yes", "on"].includes(normalized)) return true;
    if (["0", "false", "no", "off"].includes(normalized)) return false;
  }
  return fallback;
}

export function isIsoDate(value: string | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function isValidCalendarDate(value: string | null): value is string {
  if (!isIsoDate(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function calendarDaySpan(startDate: string, endDate: string): number {
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.round((endMs - startMs) / 86_400_000);
}

export function isValidSeason(value: string | null): value is string {
  if (!value || !/^\d{4}$/.test(value)) return false;
  const year = Number(value);
  return year >= MIN_SEASON && year <= MAX_SEASON;
}

export type PushLanguage = "es" | "en";

/**
 * Validates the optional `language` field on device / Live Activity registration.
 * Missing or null means the client did not send one, which defaults to Spanish.
 * Anything other than exactly "es" or "en" is rejected (returns undefined).
 */
export function parseLanguage(value: unknown): PushLanguage | undefined {
  if (value === undefined || value === null) return "es";
  if (value === "es" || value === "en") return value;
  return undefined;
}

/** Normalizes a stored language value; unknown or NULL values fall back to Spanish. */
export function storedLanguage(value: unknown): PushLanguage {
  return value === "en" ? "en" : "es";
}

export function isPushToken(value: unknown): value is string {
  return typeof value === "string" && PUSH_TOKEN_PATTERN.test(value);
}

export function isValidDeviceId(value: unknown): value is string {
  return typeof value === "string" && DEVICE_ID_PATTERN.test(value);
}

export function parseGamePk(value: unknown): number | null {
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < MIN_GAME_PK || value > MAX_GAME_PK) return null;
    return value;
  }
  if (typeof value === "string") {
    if (!GAME_PK_PATTERN.test(value)) return null;
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < MIN_GAME_PK || parsed > MAX_GAME_PK) return null;
    return parsed;
  }
  return null;
}

async function readLimitedText(request: Request, maxBytes: number): Promise<string> {
  const declared = request.headers.get("Content-Length");
  if (declared != null && /^\d+$/.test(declared.trim()) && Number(declared.trim()) > maxBytes) {
    throw new HttpError(413, `Request body exceeds ${maxBytes} bytes`);
  }

  const reader = request.body?.getReader();
  if (!reader) return "";

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new HttpError(413, `Request body exceeds ${maxBytes} bytes`);
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(merged);
}

export async function readJson<T>(request: Request, maxBytes = MAX_JSON_BODY_BYTES): Promise<T> {
  try {
    const raw = await readLimitedText(request, maxBytes);
    if (!raw.trim()) throw new HttpError(400, "JSON body is required");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new HttpError(400, "JSON body must be an object");
    }
    return parsed as T;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "Invalid JSON body");
  }
}

export async function readOptionalJson<T>(request: Request, maxBytes = MAX_JSON_BODY_BYTES): Promise<T | null> {
  try {
    const raw = await readLimitedText(request, maxBytes);
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new HttpError(400, "JSON body must be an object");
    }
    return parsed as T;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "Invalid JSON body");
  }
}
