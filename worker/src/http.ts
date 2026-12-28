export const MAX_JSON_BODY_BYTES = 2048;
export const PUSH_TOKEN_PATTERN = /^[0-9a-fA-F]{64,200}$/;
export const GAME_PK_PATTERN = /^\d{1,10}$/;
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

export function isPublicReadPath(pathname: string): boolean {
  if (pathname === "/" || pathname === "/api/health" || pathname === "/api/teams") return true;
  if (pathname === "/api/scores" || pathname === "/api/standings" || pathname === "/api/schedule") return true;
  if (/^\/api\/games\/[^/]+$/.test(pathname)) return true;
  if (/^\/api\/teams\/[^/]+\/roster$/.test(pathname)) return true;
  return false;
}

export function isWritePath(pathname: string): boolean {
  return pathname === "/api/devices" || pathname === "/api/devices/register" || pathname === "/api/live-activities" || pathname === "/api/live-activities/register";
}

export function applyCorsHeaders(response: Response, request: Request): Response {
  const url = new URL(request.url);
  const headers = new Headers(response.headers);
  const publicRead =
    isPublicReadPath(url.pathname) &&
    (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS");

  if (publicRead) {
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
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function calendarDaySpan(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
}

export function isValidSeason(value: string): boolean {
  if (!/^\d{4}$/.test(value)) return false;
  const year = Number(value);
  return year >= MIN_SEASON && year <= MAX_SEASON;
}

export function isPushToken(value: unknown): value is string {
  return typeof value === "string" && PUSH_TOKEN_PATTERN.test(value);
}

export function parseGamePk(value: unknown): number | null {
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < MIN_GAME_PK || value > MAX_GAME_PK) return null;
    return value;
  }
  if (typeof value === "string" && GAME_PK_PATTERN.test(value)) {
    const parsed = Number(value);
    if (parsed < MIN_GAME_PK || parsed > MAX_GAME_PK) return null;
    return parsed;
  }
  return null;
}

async function readBodyLimited(request: Request, maxBytes: number): Promise<Uint8Array> {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    received += value.byteLength;
    if (received > maxBytes) {
      try {
        await reader.cancel();
      } catch {
        // Ignore cancel failures after rejecting an oversized body.
      }
      throw new HttpError(413, "Payload Too Large");
    }
    chunks.push(value);
  }

  const body = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function readJson<T>(request: Request): Promise<T> {
  const declared = request.headers.get("content-length");
  if (declared != null && declared !== "") {
    const length = Number(declared);
    if (!Number.isFinite(length) || length < 0) {
      throw new HttpError(400, "Invalid Content-Length");
    }
    if (length > MAX_JSON_BODY_BYTES) {
      throw new HttpError(413, "Payload Too Large");
    }
  }

  let bytes: Uint8Array;
  try {
    bytes = await readBodyLimited(request, MAX_JSON_BODY_BYTES);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "Invalid request body");
  }

  if (bytes.byteLength === 0) {
    throw new HttpError(400, "Invalid JSON body");
  }

  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
}

export async function readOptionalJson<T>(request: Request): Promise<T | null> {
  const declared = request.headers.get("content-length");
  if ((declared == null || declared === "" || declared === "0") && !request.body) {
    return null;
  }
  if (declared === "0") return null;

  const clone = request.clone();
  const declaredLength = clone.headers.get("content-length");
  if (declaredLength != null && declaredLength !== "") {
    const length = Number(declaredLength);
    if (Number.isFinite(length) && length === 0) return null;
  }

  try {
    const bytes = await readBodyLimited(request, MAX_JSON_BODY_BYTES);
    if (bytes.byteLength === 0) return null;
    try {
      return JSON.parse(new TextDecoder().decode(bytes)) as T;
    } catch {
      throw new HttpError(400, "Invalid JSON body");
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "Invalid request body");
  }
}
