import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { handleApi } from "../src/routes";
import { READ_RATE_LIMIT, WRITE_RATE_LIMIT } from "../src/rateLimit";
import { TEST_ACTIVITY_TOKEN, TEST_DEVICE_TOKEN, testEnv } from "./helpers";

const ctx = {} as ExecutionContext;

function mlbStub(routes: Record<string, unknown>) {
  return async (path: string) => {
    const match = Object.entries(routes).find(([key]) => path.includes(key));
    if (!match) throw new Error(`unexpected MLB path ${path}`);
    return match[1];
  };
}

describe("request validation", () => {
  it("rejects non-hex or short push tokens", async () => {
    const env = testEnv();
    const short = await handleApi(
      new Request("https://lidom.test/api/devices/register", {
        method: "POST",
        body: JSON.stringify({ deviceToken: "abc123", favoriteTeamId: 672 }),
      }),
      env,
    );
    expect(short.status).toBe(400);

    const nonHex = await handleApi(
      new Request("https://lidom.test/api/live-activities/register", {
        method: "POST",
        body: JSON.stringify({ activityPushToken: "z".repeat(64), gamePk: 876312 }),
      }),
      env,
    );
    expect(nonHex.status).toBe(400);
  });

  it("rejects oversized and invalid JSON bodies without returning 502", async () => {
    const env = testEnv();
    const oversized = await worker.fetch(
      new Request("https://lidom.test/api/devices/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceToken: TEST_DEVICE_TOKEN, pad: "x".repeat(3000) }),
      }),
      env,
      ctx,
    );
    expect(oversized.status).toBe(413);

    const invalid = await worker.fetch(
      new Request("https://lidom.test/api/devices/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{not-json",
      }),
      env,
      ctx,
    );
    expect(invalid.status).toBe(400);
  });

  it("rejects invalid gamePk, season, calendar dates, and long schedule ranges", async () => {
    const env = testEnv();
    const badGame = await handleApi(new Request("https://lidom.test/api/games/abc"), env, { mlb: mlbStub({}) });
    expect(badGame.status).toBe(400);

    const longGame = await handleApi(new Request("https://lidom.test/api/games/12345678901"), env, { mlb: mlbStub({}) });
    expect(longGame.status).toBe(400);

    const badSeason = await handleApi(new Request("https://lidom.test/api/standings?season=abc"), env, { mlb: mlbStub({}) });
    expect(badSeason.status).toBe(400);

    const oldSeason = await handleApi(new Request("https://lidom.test/api/teams?season=2010"), env, { mlb: mlbStub({}) });
    expect(oldSeason.status).toBe(400);

    const impossible = await handleApi(new Request("https://lidom.test/api/scores?date=2026-02-31"), env, { mlb: mlbStub({}) });
    expect(impossible.status).toBe(400);

    const badMonth = await handleApi(
      new Request("https://lidom.test/api/schedule?startDate=2026-13-45&endDate=2026-13-46"),
      env,
      { mlb: mlbStub({}) },
    );
    expect(badMonth.status).toBe(400);

    const reversed = await handleApi(
      new Request("https://lidom.test/api/schedule?startDate=2026-12-27&endDate=2026-12-21"),
      env,
      { mlb: mlbStub({}) },
    );
    expect(reversed.status).toBe(400);

    const tooLong = await handleApi(
      new Request("https://lidom.test/api/schedule?startDate=2026-10-01&endDate=2026-12-01"),
      env,
      { mlb: mlbStub({}) },
    );
    expect(tooLong.status).toBe(400);

    const badLivePk = await handleApi(
      new Request("https://lidom.test/api/live-activities/register", {
        method: "POST",
        body: JSON.stringify({ activityPushToken: TEST_ACTIVITY_TOKEN, gamePk: 0 }),
      }),
      env,
    );
    expect(badLivePk.status).toBe(400);
  });

  it("does not keep tokens in DELETE URL paths", async () => {
    const env = testEnv();
    const legacy = await handleApi(
      new Request(`https://lidom.test/api/devices/${TEST_DEVICE_TOKEN}`, { method: "DELETE" }),
      env,
    );
    expect(legacy.status).toBe(404);
  });
});

describe("rate limiting", () => {
  it("returns 429 with Retry-After after the write limit", async () => {
    const env = testEnv();
    let last = new Response();
    for (let i = 0; i < WRITE_RATE_LIMIT + 1; i += 1) {
      last = await handleApi(
        new Request("https://lidom.test/api/devices/register", {
          method: "POST",
          headers: { "CF-Connecting-IP": "203.0.113.10", "Content-Type": "application/json" },
          body: JSON.stringify({ deviceToken: TEST_DEVICE_TOKEN, favoriteTeamId: 672 }),
        }),
        env,
      );
    }
    expect(last.status).toBe(429);
    expect(last.headers.get("Retry-After")).toBeTruthy();
  });

  it("returns 429 after the public GET limit", async () => {
    const env = testEnv();
    let last = new Response();
    for (let i = 0; i < READ_RATE_LIMIT + 1; i += 1) {
      last = await handleApi(
        new Request("https://lidom.test/api/health", {
          headers: { "CF-Connecting-IP": "203.0.113.20" },
        }),
        env,
      );
    }
    expect(last.status).toBe(429);
    expect(Number(last.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});

describe("HTTP hardening", () => {
  it("supports HEAD on public GET routes with an empty body", async () => {
    const env = testEnv();
    const response = await worker.fetch(new Request("https://lidom.test/api/health", { method: "HEAD" }), env, ctx);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("");
    expect(response.headers.get("Content-Type")).toContain("application/json");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("emits CORS only on public read endpoints and always sets security headers", async () => {
    const env = testEnv();
    const get = await worker.fetch(new Request("https://lidom.test/api/health"), env, ctx);
    expect(get.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(get.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(get.headers.get("Strict-Transport-Security")).toBe("max-age=31536000; includeSubDomains");
    expect(get.headers.get("Referrer-Policy")).toBe("no-referrer");

    const post = await worker.fetch(
      new Request("https://lidom.test/api/devices/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceToken: TEST_DEVICE_TOKEN, favoriteTeamId: 672 }),
      }),
      env,
      ctx,
    );
    expect(post.status).toBe(200);
    expect(post.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(post.headers.get("Cache-Control")).toBe("no-store");
    expect(post.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("sets public cache headers on cached GET endpoints", async () => {
    const env = testEnv();
    const response = await handleApi(new Request("https://lidom.test/api/teams?season=2026"), env, {
      mlb: async () => ({ teams: [] }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600, s-maxage=3600");
  });

  it("redirects plain HTTP to HTTPS except on localhost", async () => {
    const env = testEnv();
    const redirected = await worker.fetch(new Request("http://lidom-api.example/api/health"), env, ctx);
    expect(redirected.status).toBe(301);
    expect(redirected.headers.get("Location")).toBe("https://lidom-api.example/api/health");
    expect(redirected.headers.get("Strict-Transport-Security")).toContain("max-age=31536000");

    const local = await worker.fetch(new Request("http://localhost/api/health"), env, ctx);
    expect(local.status).toBe(200);

    const loopback = await worker.fetch(new Request("http://127.0.0.1/api/health"), env, ctx);
    expect(loopback.status).toBe(200);
  });
});
