import { describe, expect, it } from "vitest";
import { createMemoryD1 } from "./d1-memory";
import { handleApi } from "../src/routes";
import { insertGameComment, listGameComments, AUTO_HIDE_REPORT_THRESHOLD } from "../src/db";
import type { AppEnv } from "../src/env";

function makeEnv(db: D1Database): AppEnv {
  return {
    DB: db,
    MLB_BASE_URL: "https://statsapi.mlb.com/api",
    LIDOM_SPORT_ID: "17",
    AUTH_SECRET: "test-secret-0123456789abcdef0123456789abcdef",
  };
}

describe("Comment reporting & auto-hide (UGC moderation)", () => {
  it("reports a comment idempotently per reporter and auto-hides at threshold", async () => {
    const db = createMemoryD1();
    const env = makeEnv(db);
    const gamePk = 777123;

    const c = await insertGameComment(db, {
      gamePk,
      userId: "u1",
      nickname: "fan1",
      teamId: 667,
      body: "Test comment",
      ipHash: "hash1",
    });

    // First report from IP 1
    const r1 = await handleApi(
      new Request(`https://api.test/api/games/${gamePk}/comments/${c.id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "1.1.1.1" },
        body: JSON.stringify({ reason: "spam" }),
      }),
      env,
    );
    expect(r1.status).toBe(200);
    const j1 = (await r1.json()) as { reportCount: number; hidden: boolean };
    expect(j1.reportCount).toBe(1);
    expect(j1.hidden).toBe(false);

    // Duplicate report from same IP does not increment count
    const r1dup = await handleApi(
      new Request(`https://api.test/api/games/${gamePk}/comments/${c.id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "1.1.1.1" },
        body: JSON.stringify({ reason: "spam" }),
      }),
      env,
    );
    expect(((await r1dup.json()) as { reportCount: number }).reportCount).toBe(1);

    // Visible while below threshold
    expect((await listGameComments(db, gamePk)).length).toBe(1);

    // Additional unique reporters reach threshold
    for (let i = 2; i <= AUTO_HIDE_REPORT_THRESHOLD; i++) {
      const r = await handleApi(
        new Request(`https://api.test/api/games/${gamePk}/comments/${c.id}/report`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "CF-Connecting-IP": `1.1.1.${i}` },
          body: JSON.stringify({ reason: "abuse" }),
        }),
        env,
      );
      expect(r.status).toBe(200);
      const j = (await r.json()) as { reportCount: number; hidden: boolean };
      expect(j.reportCount).toBe(i);
      expect(j.hidden).toBe(i >= AUTO_HIDE_REPORT_THRESHOLD);
    }

    // Comment is now auto-hidden from listing
    expect((await listGameComments(db, gamePk)).length).toBe(0);

    // Non-existent comment returns 404
    const r404 = await handleApi(
      new Request(`https://api.test/api/games/${gamePk}/comments/999999/report`, {
        method: "POST",
        headers: { "CF-Connecting-IP": "2.2.2.2" },
      }),
      env,
    );
    expect(r404.status).toBe(404);
  });
});
