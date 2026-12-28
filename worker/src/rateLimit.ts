import { json } from "./http";

export type RateLimitKind = "read" | "write" | "comment" | "auth";

export const RATE_LIMIT_WINDOW_MS = 60_000;
export const READ_RATE_LIMIT = 120;
export const WRITE_RATE_LIMIT = 20;
export const COMMENT_RATE_LIMIT = 10;
export const AUTH_RATE_LIMIT = 10;

const initializedDbs = new WeakSet<D1Database>();

async function ensureRateLimitTable(db: D1Database): Promise<void> {
  if (initializedDbs.has(db)) return;
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS rate_limits (ip TEXT NOT NULL, window_start INTEGER NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (ip, window_start))",
    )
    .run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON rate_limits (window_start)").run();
  initializedDbs.add(db);
}

export async function pruneExpiredRateLimits(db: D1Database, nowMs = Date.now()): Promise<void> {
  await ensureRateLimitTable(db);
  const cutoff = Math.floor(nowMs / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_WINDOW_MS - RATE_LIMIT_WINDOW_MS * 2;
  await db.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(cutoff).run();
}

export function clientIp(request: Request): string {
  const cf = request.headers.get("CF-Connecting-IP")?.trim();
  if (cf) return cf;
  const forwarded = request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  return "unknown";
}

function limitForKind(kind: RateLimitKind): number {
  if (kind === "auth") return AUTH_RATE_LIMIT;
  if (kind === "comment") return COMMENT_RATE_LIMIT;
  if (kind === "write") return WRITE_RATE_LIMIT;
  return READ_RATE_LIMIT;
}

export async function enforceRateLimit(
  db: D1Database,
  request: Request,
  kind: RateLimitKind,
  nowMs = Date.now(),
): Promise<Response | null> {
  await ensureRateLimitTable(db);

  const windowStart = Math.floor(nowMs / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_WINDOW_MS;
  const key = `${kind}:${clientIp(request)}`;
  const limit = limitForKind(kind);

  await db
    .prepare(
      `INSERT INTO rate_limits (ip, window_start, count)
       VALUES (?, ?, 1)
       ON CONFLICT(ip, window_start) DO UPDATE SET count = count + 1`,
    )
    .bind(key, windowStart)
    .run();

  const row = await db
    .prepare("SELECT count FROM rate_limits WHERE ip = ? AND window_start = ?")
    .bind(key, windowStart)
    .first<{ count: number }>();

  const count = Number(row?.count ?? 1);
  if (count === 1 || count % 50 === 0) {
    await pruneExpiredRateLimits(db, nowMs);
  }

  if (count > limit) {
    const retryAfter = Math.max(1, Math.ceil((windowStart + RATE_LIMIT_WINDOW_MS - nowMs) / 1000));
    return json(
      { error: "Too many requests", retryAfter, limit },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(retryAfter),
        },
      },
    );
  }

  return null;
}
