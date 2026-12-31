import { describe, expect, it } from "vitest";
import { handleApi } from "../src/routes";
import { parseLanguage, storedLanguage } from "../src/http";
import { devicesForTeam, liveActivitiesForGame } from "../src/db";
import { formatAlertPayload } from "../src/apns";
import { testEnv, TEST_ACTIVITY_TOKEN, TEST_DEVICE_TOKEN } from "./helpers";

const TOKEN_B = "c".repeat(64);

function post(path: string, body: unknown): Request {
  return new Request(`https://lidom.test${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function deviceLang(env: ReturnType<typeof testEnv>, token = TEST_DEVICE_TOKEN) {
  return env.DB.prepare("SELECT language FROM devices WHERE device_token = ?").bind(token).first<string>("language");
}
async function activityLang(env: ReturnType<typeof testEnv>, token = TEST_ACTIVITY_TOKEN) {
  return env.DB.prepare("SELECT language FROM live_activities WHERE activity_push_token = ?")
    .bind(token)
    .first<string>("language");
}

describe("push notification language", () => {
  it("parses language strictly", () => {
    expect(parseLanguage(undefined)).toBe("es");
    expect(parseLanguage(null)).toBe("es");
    expect(parseLanguage("es")).toBe("es");
    expect(parseLanguage("en")).toBe("en");
    for (const bad of ["EN", "es-DO", "fr", "", 1, true, {}, ["en"]]) {
      expect(parseLanguage(bad)).toBeUndefined();
    }
    expect(storedLanguage(null)).toBe("es");
    expect(storedLanguage("fr")).toBe("es");
    expect(storedLanguage("en")).toBe("en");
  });

  it("defaults device language to es and stores en", async () => {
    const env = testEnv();
    let res = await handleApi(post("/api/devices/register", { deviceToken: TEST_DEVICE_TOKEN, favoriteTeamId: 671 }), env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, language: "es" });
    expect(await deviceLang(env)).toBe("es");

    res = await handleApi(
      post("/api/devices/register", { deviceToken: TEST_DEVICE_TOKEN, favoriteTeamId: 671, language: "en" }),
      env,
    );
    expect(res.status).toBe(200);
    expect(await deviceLang(env)).toBe("en");
    const devices = await devicesForTeam(env.DB, 671);
    expect(devices[0].language).toBe("en");

    // Preference update switching back to Spanish.
    res = await handleApi(
      post("/api/devices/register", {
        deviceToken: TEST_DEVICE_TOKEN,
        favoriteTeamId: 671,
        preferences: { gameStart: false },
        language: "es",
      }),
      env,
    );
    expect(res.status).toBe(200);
    expect(await deviceLang(env)).toBe("es");
  });

  it("rejects invalid language values without writing", async () => {
    const env = testEnv();
    for (const bad of ["EN", "fr", "es-DO", 1, { lang: "en" }, "en'; DROP TABLE devices;--"]) {
      const res = await handleApi(post("/api/devices/register", { deviceToken: TEST_DEVICE_TOKEN, language: bad }), env);
      expect(res.status).toBe(400);
      const la = await handleApi(
        post("/api/live-activities/register", { activityPushToken: TEST_ACTIVITY_TOKEN, gamePk: 876312, language: bad }),
        env,
      );
      expect(la.status).toBe(400);
    }
    expect(await deviceLang(env)).toBeNull();
    expect(await activityLang(env)).toBeNull();
  });

  it("stores Live Activity language and follows the device language for older clients", async () => {
    const env = testEnv();
    await handleApi(post("/api/devices/register", { deviceToken: TEST_DEVICE_TOKEN, language: "en" }), env);

    // Older client: no language, but linked device is English.
    let res = await handleApi(
      post("/api/live-activities", {
        activityPushToken: TEST_ACTIVITY_TOKEN,
        gamePk: 876312,
        deviceToken: TEST_DEVICE_TOKEN,
      }),
      env,
    );
    expect(await res.json()).toEqual({ ok: true, language: "en" });
    expect(await activityLang(env)).toBe("en");

    // Explicit language wins.
    res = await handleApi(
      post("/api/live-activities/register", {
        activityPushToken: TEST_ACTIVITY_TOKEN,
        gamePk: 876312,
        deviceToken: TEST_DEVICE_TOKEN,
        language: "es",
      }),
      env,
    );
    expect(await activityLang(env)).toBe("es");

    // Device re-registration with a new language updates its Live Activities.
    await handleApi(post("/api/devices/register", { deviceToken: TEST_DEVICE_TOKEN, language: "en" }), env);
    expect(await activityLang(env)).toBe("en");
    const activities = await liveActivitiesForGame(env.DB, 876312);
    expect(activities[0].language).toBe("en");

    // No language and no known device: Spanish.
    res = await handleApi(post("/api/live-activities", { activityPushToken: TOKEN_B, gamePk: 876312 }), env);
    expect(await res.json()).toEqual({ ok: true, language: "es" });
  });

  it("builds sample alert payloads per language", () => {
    const event = {
      type: "gameStart" as const,
      gamePk: 1,
      awayTeamId: 667,
      homeTeamId: 669,
      awayAbbr: "AGU",
      homeAbbr: "EST",
      awayScore: 0,
      homeScore: 0,
      previous: null,
      current: null as never,
    };
    expect(formatAlertPayload(event, "es").aps.alert.body).toBe("Comenzó el juego Águilas contra Estrellas.");
    expect(formatAlertPayload(event, "en").aps.alert.body).toBe("AGU @ EST is underway.");
  });
});

describe("live activity token rotation", () => {
  it("drops the previous token for the same phone and game", async () => {
    const env = testEnv();
    const device = "a".repeat(64);
    const oldToken = "b".repeat(64);
    const newToken = "c".repeat(64);
    const otherGame = "d".repeat(64);
    await handleApi(
      post("/api/live-activities", { activityPushToken: oldToken, gamePk: 876315, deviceToken: device }),
      env,
    );
    await handleApi(
      post("/api/live-activities", { activityPushToken: otherGame, gamePk: 876316, deviceToken: device }),
      env,
    );
    await handleApi(
      post("/api/live-activities", { activityPushToken: newToken, gamePk: 876315, deviceToken: device }),
      env,
    );
    const sameGame = await liveActivitiesForGame(env.DB, 876315);
    const kept = await liveActivitiesForGame(env.DB, 876316);
    expect(sameGame.map((row) => row.activityPushToken)).toEqual([newToken]);
    expect(kept.map((row) => row.activityPushToken)).toEqual([otherGame]);
  });
});
