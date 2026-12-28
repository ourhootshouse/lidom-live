import { describe, expect, it } from "vitest";
import { APPLE_BUNDLE_ID, APPLE_ISSUER, type AppleJwk } from "../src/auth";
import worker from "../src/index";
import { AUTH_RATE_LIMIT } from "../src/rateLimit";
import { handleApi } from "../src/routes";
import { solveTestHumanCheck, testEnv } from "./helpers";

const ctx = {} as ExecutionContext;

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlJson(obj: unknown): string {
  return base64Url(new TextEncoder().encode(JSON.stringify(obj)));
}

async function createAppleTestKeyPair(): Promise<{ privateKey: CryptoKey; jwk: AppleJwk }> {
  const pair = (await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const pubJwk = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as JsonWebKey;
  return {
    privateKey: pair.privateKey,
    jwk: { ...pubJwk, kid: "test-apple-kid-1", kty: "RSA", alg: "RS256", use: "sig" },
  };
}

async function signAppleJwt(
  privateKey: CryptoKey,
  kid: string,
  payload: Record<string, unknown>,
): Promise<string> {
  const headerB64 = base64UrlJson({ alg: "RS256", kid, typ: "JWT" });
  const payloadB64 = base64UrlJson(payload);
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(`${headerB64}.${payloadB64}`),
  );
  return `${headerB64}.${payloadB64}.${base64Url(new Uint8Array(sig))}`;
}

describe("user accounts and auth", () => {
  it("checks username availability, reserved words, and profanity", async () => {
    const env = testEnv();

    const ok = await handleApi(new Request("https://lidom.test/api/auth/username-available?username=ElTigre_24"), env);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ available: true, username: "ElTigre_24" });

    const reserved = await handleApi(new Request("https://lidom.test/api/auth/username-available?username=LIDOM"), env);
    expect(reserved.status).toBe(200);
    const resData = (await reserved.json()) as { available: boolean; reason?: string };
    expect(resData.available).toBe(false);

    const short = await handleApi(new Request("https://lidom.test/api/auth/username-available?username=ab"), env);
    expect(((await short.json()) as { available: boolean }).available).toBe(false);

    const profane = await handleApi(new Request("https://lidom.test/api/auth/username-available?username=fuck_you"), env);
    expect(((await profane.json()) as { available: boolean }).available).toBe(false);
  });

  it("registers, rejects duplicates, logs in, rejects wrong password, and rate-limits login", async () => {
    const env = testEnv();

    const reg = await handleApi(
      new Request("https://lidom.test/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.50" },
        body: JSON.stringify({
          email: "Joshua@Example.com",
          password: "SuperSecret99",
          username: "JoshRD",
          favoriteTeamId: 672,
          ...(await solveTestHumanCheck(env)),
        }),
      }),
      env,
    );
    expect(reg.status).toBe(201);
    const regData = (await reg.json()) as {
      ok: boolean;
      sessionToken: string;
      user: { id: string; username: string; email: string; favoriteTeamId: number; hasApple: boolean };
    };
    expect(regData.ok).toBe(true);
    expect(regData.sessionToken.length).toBeGreaterThanOrEqual(32);
    expect(regData.user.username).toBe("JoshRD");
    expect(regData.user.favoriteTeamId).toBe(672);
    expect(regData.user.hasApple).toBe(false);

    // Duplicate username (case-insensitive)
    const dupUser = await handleApi(
      new Request("https://lidom.test/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.51" },
        body: JSON.stringify({ email: "other@example.com", password: "SuperSecret99", username: "joshrd", ...(await solveTestHumanCheck(env)) }),
      }),
      env,
    );
    expect(dupUser.status).toBe(409);

    // Duplicate email (case-insensitive)
    const dupEmail = await handleApi(
      new Request("https://lidom.test/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.52" },
        body: JSON.stringify({ email: "joshua@example.com", password: "SuperSecret99", username: "OtherFan", ...(await solveTestHumanCheck(env)) }),
      }),
      env,
    );
    expect(dupEmail.status).toBe(409);

    // Login success
    const login = await handleApi(
      new Request("https://lidom.test/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.53" },
        body: JSON.stringify({ email: "joshua@example.com", password: "SuperSecret99" }),
      }),
      env,
    );
    expect(login.status).toBe(200);
    const loginData = (await login.json()) as { sessionToken: string; user: { username: string } };
    expect(loginData.user.username).toBe("JoshRD");

    // Wrong password
    const bad = await handleApi(
      new Request("https://lidom.test/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.54" },
        body: JSON.stringify({ email: "joshua@example.com", password: "WrongPassword" }),
      }),
      env,
    );
    expect(bad.status).toBe(401);

    // Strict login rate limit (10/min per IP)
    let last = new Response();
    for (let i = 0; i < AUTH_RATE_LIMIT + 1; i += 1) {
      last = await handleApi(
        new Request("https://lidom.test/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.99" },
          body: JSON.stringify({ email: "joshua@example.com", password: "WrongPassword" }),
        }),
        env,
      );
    }
    expect(last.status).toBe(429);
  });

  it("requires bearer auth on comments & Pick'Em POST, syncs Pick'Em across devices, updates username, logs out, and deletes account", async () => {
    const env = testEnv();

    // Unauthenticated POSTs return 401
    const unauthComment = await handleApi(
      new Request("https://lidom.test/api/games/900555/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: "Hola!" }),
      }),
      env,
    );
    expect(unauthComment.status).toBe(401);

    const unauthPick = await handleApi(
      new Request("https://lidom.test/api/pickem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gamePk: 900555, gameDate: "2026-12-27", pickedTeamId: 672 }),
      }),
      env,
    );
    expect(unauthPick.status).toBe(401);

    // Register user
    const reg = await handleApi(
      new Request("https://lidom.test/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "sync@example.com",
          password: "Password123!",
          username: "Aguilucho01",
          favoriteTeamId: 667,
          ...(await solveTestHumanCheck(env)),
        }),
      }),
      env,
    );
    const { sessionToken } = (await reg.json()) as { sessionToken: string };

    const schedule = {
      dates: [
        {
          date: "2026-12-27",
          games: [
            {
              gamePk: 900555,
              gameType: "R",
              gameDate: "2026-12-27T23:00:00Z",
              officialDate: "2026-12-27",
              status: { abstractGameState: "Preview", detailedState: "Scheduled" },
              teams: {
                away: { team: { id: 667, name: "Aguilas" } },
                home: { team: { id: 672, name: "Licey" } },
              },
            },
          ],
        },
      ],
    };

    // Post comment (uses verified @username, ignores any spoofed nickname)
    const commentRes = await handleApi(
      new Request("https://lidom.test/api/games/900555/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ nickname: "FakeAdmin", body: "Vamos Aguilas!" }),
      }),
      env,
      { mlb: async () => schedule },
    );
    expect(commentRes.status).toBe(201);
    const cData = (await commentRes.json()) as { comment: { nickname: string; teamId: number } };
    expect(cData.comment.nickname).toBe("Aguilucho01");
    expect(cData.comment.teamId).toBe(667);

    // Submit Pick'Em
    const _unusedSchedule = {
      dates: [
        {
          date: "2026-12-27",
          games: [
            {
              gamePk: 900555,
              gameType: "R",
              gameDate: "2026-12-27T23:00:00Z",
              officialDate: "2026-12-27",
              status: { abstractGameState: "Preview", detailedState: "Scheduled" },
              teams: {
                away: { team: { id: 667, name: "Aguilas" } },
                home: { team: { id: 672, name: "Licey" } },
              },
            },
          ],
        },
      ],
    };
    const pickRes = await handleApi(
      new Request("https://lidom.test/api/pickem", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ gamePk: 900555, gameDate: "2026-12-27", pickedTeamId: 667 }),
      }),
      env,
      { mlb: async () => schedule },
    );
    expect(pickRes.status).toBe(200);

    // Update username via PATCH /api/auth/me
    const patchRes = await handleApi(
      new Request("https://lidom.test/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ username: "CibaoKing", favoriteTeamId: 670 }),
      }),
      env,
    );
    expect(patchRes.status).toBe(200);
    const patchData = (await patchRes.json()) as { user: { username: string; favoriteTeamId: number } };
    expect(patchData.user.username).toBe("CibaoKing");
    expect(patchData.user.favoriteTeamId).toBe(670);

    // Verify comment and pick now show updated username
    const getComments = await handleApi(new Request("https://lidom.test/api/games/900555/comments"), env);
    const commentsJson = (await getComments.json()) as { comments: Array<{ nickname: string }> };
    expect(commentsJson.comments[0].nickname).toBe("CibaoKing");

    const getPicks = await handleApi(
      new Request("https://lidom.test/api/pickem?date=2026-12-27", {
        headers: { Authorization: `Bearer ${sessionToken}` },
      }),
      env,
      { mlb: async () => schedule },
    );
    const picksJson = (await getPicks.json()) as { picks: Array<{ nickname: string }> };
    expect(picksJson.picks).toHaveLength(1);
    expect(picksJson.picks[0].nickname).toBe("CibaoKing");

    // Logout revokes current session
    const logoutRes = await handleApi(
      new Request("https://lidom.test/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${sessionToken}` },
      }),
      env,
    );
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await handleApi(
      new Request("https://lidom.test/api/auth/me", {
        headers: { Authorization: `Bearer ${sessionToken}` },
      }),
      env,
    );
    expect(meAfterLogout.status).toBe(401);

    // Log back in and permanently delete account
    const relogin = await handleApi(
      new Request("https://lidom.test/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "sync@example.com", password: "Password123!" }),
      }),
      env,
    );
    const { sessionToken: token2 } = (await relogin.json()) as { sessionToken: string };

    const delRes = await handleApi(
      new Request("https://lidom.test/api/auth/account", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token2}` },
      }),
      env,
    );
    expect(delRes.status).toBe(200);

    // Token is gone and comments/picks are removed
    const meAfterDelete = await handleApi(
      new Request("https://lidom.test/api/auth/me", {
        headers: { Authorization: `Bearer ${token2}` },
      }),
      env,
    );
    expect(meAfterDelete.status).toBe(401);

    const commentsAfterDelete = await handleApi(new Request("https://lidom.test/api/games/900555/comments"), env);
    expect(((await commentsAfterDelete.json()) as { comments: unknown[] }).comments).toHaveLength(0);
  });

  it("verifies Sign in with Apple JWTs against JWKS and prompts for username on first sign-in", async () => {
    const env = testEnv();
    const { privateKey, jwk } = await createAppleTestKeyPair();
    const jwksFetcher = async () => [jwk];

    const validToken = await signAppleJwt(privateKey, jwk.kid, {
      iss: APPLE_ISSUER,
      aud: APPLE_BUNDLE_ID,
      exp: Math.floor(Date.now() / 1000) + 3600,
      sub: "001234.abcdef9876543210.0001",
      email: "applefan@privaterelay.appleid.com",
    });

    const firstSignIn = await handleApi(
      new Request("https://lidom.test/api/auth/apple", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identityToken: validToken, favoriteTeamId: 671 }),
      }),
      env,
      { appleJwks: jwksFetcher },
    );
    expect(firstSignIn.status).toBe(200);
    const data1 = (await firstSignIn.json()) as {
      needsUsername: boolean;
      sessionToken: string;
      user: { id: string; username: string; hasApple: boolean };
    };
    expect(data1.needsUsername).toBe(true);
    expect(data1.user.hasApple).toBe(true);
    expect(data1.user.username).toMatch(/^fan_[0-9a-f]{6}$/);

    // Set permanent username
    const setHandle = await handleApi(
      new Request("https://lidom.test/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${data1.sessionToken}` },
        body: JSON.stringify({ username: "LeonesEscogido" }),
      }),
      env,
    );
    expect(setHandle.status).toBe(200);

    // Second sign-in returns existing user with needsUsername: false
    const secondSignIn = await handleApi(
      new Request("https://lidom.test/api/auth/apple", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identityToken: validToken }),
      }),
      env,
      { appleJwks: jwksFetcher },
    );
    expect(secondSignIn.status).toBe(200);
    const data2 = (await secondSignIn.json()) as { needsUsername: boolean; user: { id: string; username: string } };
    expect(data2.needsUsername).toBe(false);
    expect(data2.user.id).toBe(data1.user.id);
    expect(data2.user.username).toBe("LeonesEscogido");

    // Wrong audience rejected
    const badAudToken = await signAppleJwt(privateKey, jwk.kid, {
      iss: APPLE_ISSUER,
      aud: "com.evil.otherapp",
      exp: Math.floor(Date.now() / 1000) + 3600,
      sub: "001234.abcdef9876543210.0001",
    });
    const badAud = await handleApi(
      new Request("https://lidom.test/api/auth/apple", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identityToken: badAudToken }),
      }),
      env,
      { appleJwks: jwksFetcher },
    );
    expect(badAud.status).toBe(401);
  });

  it("emits CORS with Authorization on auth/community paths and keeps device routes closed", async () => {
    const env = testEnv();
    const optAuth = await worker.fetch(
      new Request("https://lidom.test/api/auth/me", { method: "OPTIONS" }),
      env,
      ctx,
    );
    expect(optAuth.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(optAuth.headers.get("Access-Control-Allow-Headers")).toContain("Authorization");
    expect(optAuth.headers.get("Access-Control-Allow-Methods")).toContain("DELETE");

    const optDevice = await worker.fetch(
      new Request("https://lidom.test/api/devices/register", { method: "OPTIONS" }),
      env,
      ctx,
    );
    expect(optDevice.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});
