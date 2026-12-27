export async function cachedJson<T>(
  db: D1Database,
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  const now = Date.now();
  try {
    const row = await db
      .prepare("SELECT body, expires_at FROM api_cache WHERE cache_key = ?")
      .bind(key)
      .first<{ body: string; expires_at: number }>();
    if (row && row.expires_at > now) {
      return JSON.parse(row.body) as T;
    }
  } catch (error) {
    console.error(JSON.stringify({ message: "cache read failed", key, error: String(error) }));
  }

  const value = await loader();
  try {
    await db
      .prepare(
        `INSERT INTO api_cache (cache_key, body, expires_at)
         VALUES (?, ?, ?)
         ON CONFLICT(cache_key) DO UPDATE SET body = excluded.body, expires_at = excluded.expires_at`,
      )
      .bind(key, JSON.stringify(value), now + ttlSeconds * 1000)
      .run();
  } catch (error) {
    console.error(JSON.stringify({ message: "cache write failed", key, error: String(error) }));
  }
  return value;
}

export async function pruneExpiredCache(db: D1Database): Promise<void> {
  await db.prepare("DELETE FROM api_cache WHERE expires_at < ?").bind(Date.now()).run();
}
