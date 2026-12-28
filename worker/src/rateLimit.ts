import { errorResponse } from "./http";

export const RATE_LIMIT_WINDOW_MS = 60_000;
export const WRITE_RATE_LIMIT = 20;
export const READ_RATE_LIMIT = 120;

const CREATE_RATE_LIMITS_SQL = `
CREATE TABLE IF NOT EXISTS rate_limits (
  ip TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (ip, window_start)
)`;

const CREATE_RATE_LIMITS_INDEX_SQL = `
CREATE INDEX IF NOT EXISTS idx_rate_limits_window
  ON rate_limits (window_start)`;

export function clientIp(request: Request): string {
  const connectingIp = request.headers.get("CF-Connecting-IP")?.trim();
  if (connectingIp) return connectingIp;
  return "unknown";
}

export async function ensureRateLimitTable(db: D1Database): Promise<void> {
  await db.prepare(CREATE_RATE_LIMITS_SQL).run();
  await db.prepare(CREATE_RATE_LIMITS_INDEX_SQL).run();
}

export async function pruneExpiredRateLimits(db: D1Database, now = Date.now()): Promise<void> {
  await ensureRateLimitTable(db);
  const cutoff = now - RATE_LIMIT_WINDOW_MS * 2;
  await db.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(cutoff).run();
}

export async function enforceRateLimit(
  db: D1Database,
  request: Request,
  kind: "read" | "write",
  now = Date.now(),
): Promise<Response | null> {
  await ensureRateLimitTable(db);
  const ip = clientIp(request);
  const windowStart = Math.floor(now / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_WINDOW_MS;
  const limit = kind === "write" ? WRITE_RATE_LIMIT : READ_RATE_LIMIT;

  await db
    .prepare(
      `INSERT INTO rate_limits (ip, window_start, count)
       VALUES (?, ?, 1)
       ON CONFLICT(ip, window_start) DO UPDATE SET count = count + 1`,
    )
    .bind(ip, windowStart)
    .run();

  const row = await db
    .prepare("SELECT count FROM rate_limits WHERE ip = ? AND window_start = ?")
    .bind(ip, windowStart)
    .first<{ count: number }>();

  const count = row?.count ?? 1;
  if (count <= limit) return null;

  const retryAfter = Math.max(1, Math.ceil((windowStart + RATE_LIMIT_WINDOW_MS - now) / 1000));
  const response = errorResponse(429, "Too Many Requests", { retryAfter });
  const headers = new Headers(response.headers);
  headers.set("Retry-After", String(retryAfter));
  return new Response(response.body, { status: 429, headers });
}
