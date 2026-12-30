import { describe, expect, it } from "vitest";
import { formatAlertPayload, formatLiveActivityPayload, missingApnsSecrets } from "../src/apns";
import { decodeJwtPart, signApnsJwt } from "../src/jwt";
import type { GameEvent, GameStateSnapshot } from "../src/types";

async function generatePkcs8Pem(): Promise<string> {
  const key = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pkcs8 = await crypto.subtle.exportKey("pkcs8", key.privateKey);
  const bytes = new Uint8Array(pkcs8);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const body = btoa(binary).replace(/(.{64})/g, "$1\n");
  return `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----`;
}

const snapshot: GameStateSnapshot = {
  gamePk: 876312,
  officialDate: "2026-12-27",
  abstractState: "Live",
  detailedState: "In Progress",
  awayTeamId: 671,
  homeTeamId: 672,
  awayAbbr: "ESC",
  homeAbbr: "LIC",
  awayScore: 3,
  homeScore: 2,
  inning: 7,
  isTopInning: false,
  outs: 2,
  onFirst: true,
  onSecond: false,
  onThird: true,
  lastPlay: "Single to right",
  status: "In Progress",
};

describe("APNs JWT signing and payload formatting", () => {
  it("signs an ES256 APNs provider token with kid and iss", async () => {
    const pem = await generatePkcs8Pem();
    const jwt = await signApnsJwt({
      privateKeyPem: pem,
      keyId: "ABC123KEY",
      teamId: "TEAMID1234",
      issuedAt: 1_800_000_000,
    });
    const [headerPart, payloadPart, signaturePart] = jwt.split(".");
    expect(signaturePart.length).toBeGreaterThan(20);
    expect(decodeJwtPart(headerPart)).toEqual({ alg: "ES256", kid: "ABC123KEY" });
    expect(decodeJwtPart(payloadPart)).toEqual({ iss: "TEAMID1234", iat: 1_800_000_000 });
  });

  it("formats alert payloads for start, score, and final events", () => {
    const base: GameEvent = {
      type: "gameStart",
      gamePk: 876312,
      awayTeamId: 671,
      homeTeamId: 672,
      awayAbbr: "ESC",
      homeAbbr: "LIC",
      awayScore: 0,
      homeScore: 0,
      previous: null,
      current: snapshot,
    };
    // Default language is Spanish.
    expect(formatAlertPayload(base).aps.alert.title).toBe("Comenzó el juego");
    expect(formatAlertPayload({ ...base, type: "scoreChange", awayScore: 3, homeScore: 2 }).aps.alert.body).toBe(
      "ESC 3, LIC 2",
    );
    expect(formatAlertPayload({ ...base, type: "finalScore", awayScore: 3, homeScore: 2 }).aps.alert.title).toBe("Final");
  });

  it("localizes alert payloads for Spanish and English phones", () => {
    const base: GameEvent = {
      type: "gameStart",
      gamePk: 876312,
      awayTeamId: 671,
      homeTeamId: 672,
      awayAbbr: "ESC",
      homeAbbr: "LIC",
      awayScore: 0,
      homeScore: 0,
      previous: null,
      current: snapshot,
    };
    expect(formatAlertPayload(base, "es").aps.alert).toEqual({
      title: "Comenzó el juego",
      body: "Comenzó el juego Escogido contra Licey.",
    });
    expect(formatAlertPayload(base, "en").aps.alert).toEqual({
      title: "Game started",
      body: "ESC @ LIC is underway.",
    });
    const score = { ...base, type: "scoreChange" as const, awayScore: 3, homeScore: 2 };
    expect(formatAlertPayload(score, "es").aps.alert).toEqual({ title: "Cambio en el marcador", body: "ESC 3, LIC 2" });
    expect(formatAlertPayload(score, "en").aps.alert).toEqual({ title: "Score update", body: "ESC 3, LIC 2" });
    const final = { ...base, type: "finalScore" as const, awayScore: 3, homeScore: 2 };
    expect(formatAlertPayload(final, "es").aps.alert).toEqual({ title: "Final", body: "ESC 3, LIC 2" });
    expect(formatAlertPayload(final, "en").aps.alert).toEqual({ title: "Final", body: "ESC 3, LIC 2" });
    expect(formatAlertPayload(base, "es").eventType).toBe("gameStart");
  });

  it("formats Live Activity update and end payloads with content-state", () => {
    const update = formatLiveActivityPayload(snapshot, "update", 1_800_000_100);
    expect(update.aps.event).toBe("update");
    expect(update.aps.timestamp).toBe(1_800_000_100);
    expect(update.aps["stale-date"]).toBe(1_800_000_100 + 180);
    expect(update.aps["content-state"].updatedAt).toBe(1_800_000_100);
    expect(update.aps["content-state"]).toMatchObject({
      awayScore: 3,
      homeScore: 2,
      inning: 7,
      isTopInning: false,
      outs: 2,
      onFirst: true,
      onThird: true,
      lastPlay: "Single to right",
    });

    const end = formatLiveActivityPayload({ ...snapshot, abstractState: "Final", status: "Final" }, "end", 1_800_000_200);
    expect(end.aps.event).toBe("end");
    expect(end.aps["dismissal-date"]).toBe(1_800_000_200 + 1800);
    expect(end.aps["content-state"].status).toBe("Final");
    expect(update.aps["content-state"].language).toBe("es");
    expect(formatLiveActivityPayload(snapshot, "update", 1, "en").aps["content-state"].language).toBe("en");
    expect(formatLiveActivityPayload(snapshot, "end", 1, "es").aps["content-state"].language).toBe("es");
    expect(end.aps["stale-date"]).toBeUndefined();
  });

  it("reports missing APNs secrets clearly", () => {
    expect(missingApnsSecrets({} as never)).toEqual(["APNS_KEY", "APNS_KEY_ID", "APNS_TEAM_ID"]);
    expect(missingApnsSecrets({ APNS_KEY: "k", APNS_TEAM_ID: "t" } as never)).toEqual(["APNS_KEY_ID"]);
  });
});
