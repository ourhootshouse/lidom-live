import { describe, expect, it } from "vitest";
import { APPLE_BUNDLE_ID, APPLE_ISSUER, pruneExpiredSessions, sha256Hex, type AppleJwk } from "../src/auth";
import { runScheduledPoll } from "../src/cron";
import { handleApi } from "../src/routes";
import { solveTestHumanCheck, testEnv } from "./helpers";

function lidomGameSchedule(opts: {
  gamePk: number;
  officialDate?: string;
  abstractState?: "Preview" | "Live" | "Final";
  awayId?: number;
  homeId?: number;
  awayScore?: number;
  homeScore?: number;
  leagueId?: number;
}) {
  const date = opts.officialDate ?? "2026-12-27";
  const league = opts.leagueId ?? 131;
  return {
    dates: [
      {
        date,
        games: [
          {
            gamePk: opts.gamePk,
            gameType: "R",
            gameDate: `${date}T23:00:00Z`,
            officialDate: date,
            league: { id: league },
            status: {
              abstractGameState: opts.abstractState ?? "Preview",
              detailedState: opts.abstractState === "Final" ? "Final" : opts.abstractState === "Live" ? "In Progress" : "Scheduled",
            },
            teams: {
              away: { team: { id: opts.awayId ?? 672, name: "Licey", league: { id: league } }, score: opts.awayScore },
              home: { team: { id: opts.homeId ?? 671, name: "Escogido", league: { id: league } }, score: opts.homeScore },
            },
          },
        ],
      },
    ],
  };
}

async function registerUser(
  env: ReturnType<typeof testEnv>,
  username: string,
  email: string,
  ip = "198.51.100.1",
): Promise<{ token: string; userId: string }> {
  const hc = await solveTestHumanCheck(env);
  const res = await handleApi(
    new Request("https://lidom.test/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip },
      body: JSON.stringify({ email, password: "Password123!", username, favoriteTeamId: 672, ...hc }),
    }),
    env,
  );
  expect(res.status).toBe(201);
  const data = (await res.json()) as { sessionToken: string; user: { id: string } };
  return { token: data.sessionToken, userId: data.user.id };
}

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
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const pubJwk = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as JsonWebKey;
  return { privateKey: pair.privateKey, jwk: { ...pubJwk, kid: "sec-kid-1", kty: "RSA", alg: "RS256", use: "sig" } };
}

async function signAppleJwt(privateKey: CryptoKey, kid: string, payload: Record<string, unknown>): Promise<string> {
  const headerB64 = base64UrlJson({ alg: "RS256", kid, typ: "JWT" });
  const payloadB64 = base64UrlJson(payload);
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(`${headerB64}.${payloadB64}`),
  );
  return `${headerB64}.${payloadB64}.${base64Url(new Uint8Array(sig))}`;
}

describe("security audit fixes", () => {
  it("blocks Pick'Em gameDate spoofing, stores official MLB date, and blocks updating graded picks", async () => {
    const env = testEnv();
    const { token } = await registerUser(env, "PickGuard", "pickguard@example.com");

    // 1. Live game cannot be bypassed by sending a spoofed future gameDate
    const liveSchedule = lidomGameSchedule({ gamePk: 910001, officialDate: "2026-12-27", abstractState: "Live" });
    const spoofLive = await handleApi(
      new Request("https://lidom.test/api/pickem", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ gamePk: 910001, gameDate: "2099-01-01", pickedTeamId: 672 }),
      }),
      env,
      { mlb: async () => liveSchedule },
    );
    expect(spoofLive.status).toBe(409);

    // 2. Non-LIDOM game is rejected
    const mlbGame = lidomGameSchedule({
      gamePk: 910002,
      officialDate: "2026-12-27",
      abstractState: "Preview",
      awayId: 147,
      homeId: 111,
      leagueId: 103,
    });
    const nonLidom = await handleApi(
      new Request("https://lidom.test/api/pickem", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ gamePk: 910002, gameDate: "2026-12-27", pickedTeamId: 672 }),
      }),
      env,
      { mlb: async () => mlbGame },
    );
    expect(nonLidom.status).toBe(400);

    // 3. Preview game stores official MLB date even if client sends wrong gameDate
    const previewSchedule = lidomGameSchedule({ gamePk: 910003, officialDate: "2026-12-27", abstractState: "Preview" });
    const okPick = await handleApi(
      new Request("https://lidom.test/api/pickem", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ gamePk: 910003, gameDate: "2099-12-31", pickedTeamId: 672 }),
      }),
      env,
      { mlb: async () => previewSchedule },
    );
    expect(okPick.status).toBe(200);
    const okData = (await okPick.json()) as { pick: { gameDate: string } };
    expect(okData.pick.gameDate).toBe("2026-12-27");

    // 4. Once graded, updating the pick is rejected (even if schedule were Preview)
    await env.DB.prepare("UPDATE pickem_picks SET result = 'loss' WHERE game_pk = ?").bind(910003).run();
    const retryGraded = await handleApi(
      new Request("https://lidom.test/api/pickem", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ gamePk: 910003, gameDate: "2026-12-27", pickedTeamId: 671 }),
      }),
      env,
      { mlb: async () => previewSchedule },
    );
    expect(retryGraded.status).toBe(409);
  });

  it("omits userId from public comments and rejects unauthenticated usr_ Pick'Em lookups", async () => {
    const env = testEnv();
    const { token, userId } = await registerUser(env, "PrivacyFan", "privacy@example.com");
    const sched = lidomGameSchedule({ gamePk: 910010, abstractState: "Preview" });

    const postComment = await handleApi(
      new Request("https://lidom.test/api/games/910010/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ body: "Que buen juego!" }),
      }),
      env,
      { mlb: async () => sched },
    );
    expect(postComment.status).toBe(201);
    const postJson = (await postComment.json()) as { comment: Record<string, unknown> };
    expect("userId" in postJson.comment).toBe(false);

    const getComments = await handleApi(new Request("https://lidom.test/api/games/910010/comments"), env);
    expect(getComments.status).toBe(200);
    const listJson = (await getComments.json()) as { comments: Array<Record<string, unknown>> };
    expect(listJson.comments).toHaveLength(1);
    expect("userId" in listJson.comments[0]).toBe(false);

    // Unauthenticated usr_ lookup -> 401
    const unauthUsr = await handleApi(
      new Request(`https://lidom.test/api/pickem?date=2026-12-27&deviceId=usr_${userId}`),
      env,
      { mlb: async () => sched },
    );
    expect(unauthUsr.status).toBe(401);

    // Another signed-in user trying to read victim's usr_ -> 401
    const other = await registerUser(env, "OtherViewer", "otherviewer@example.com", "198.51.100.2");
    const wrongUser = await handleApi(
      new Request(`https://lidom.test/api/pickem?date=2026-12-27&deviceId=usr_${userId}`, {
        headers: { Authorization: `Bearer ${other.token}` },
      }),
      env,
      { mlb: async () => sched },
    );
    expect(wrongUser.status).toBe(401);

    // Matching signed-in user -> 200
    const selfUser = await handleApi(
      new Request(`https://lidom.test/api/pickem?date=2026-12-27&deviceId=usr_${userId}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
      { mlb: async () => sched },
    );
    expect(selfUser.status).toBe(200);
  });

  it("verifies Apple Sign-In nonce and rejects future iat/nbf", async () => {
    const env = testEnv();
    const { privateKey, jwk } = await createAppleTestKeyPair();
    const jwks = async () => [jwk];
    const nowSec = Math.floor(Date.now() / 1000);
    const rawNonce = "super-random-apple-nonce-123456";
    const hashedNonce = await sha256Hex(rawNonce);

    // Valid nonce succeeds
    const validToken = await signAppleJwt(privateKey, jwk.kid, {
      iss: APPLE_ISSUER,
      aud: APPLE_BUNDLE_ID,
      sub: "apple-sub-nonce-ok",
      iat: nowSec,
      exp: nowSec + 3600,
      nonce: hashedNonce,
    });
    const okRes = await handleApi(
      new Request("https://lidom.test/api/auth/apple", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.30" },
        body: JSON.stringify({ identityToken: validToken, nonce: rawNonce }),
      }),
      env,
      { appleJwks: jwks },
    );
    expect(okRes.status).toBe(200);

    // Wrong nonce fails
    const badNonce = await handleApi(
      new Request("https://lidom.test/api/auth/apple", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.31" },
        body: JSON.stringify({ identityToken: validToken, nonce: "wrong-nonce-value" }),
      }),
      env,
      { appleJwks: jwks },
    );
    expect(badNonce.status).toBe(401);

    // Missing nonce when token carries nonce fails
    const missingNonce = await handleApi(
      new Request("https://lidom.test/api/auth/apple", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.32" },
        body: JSON.stringify({ identityToken: validToken }),
      }),
      env,
      { appleJwks: jwks },
    );
    expect(missingNonce.status).toBe(401);

    // Future iat > 60s fails
    const futureIat = await signAppleJwt(privateKey, jwk.kid, {
      iss: APPLE_ISSUER,
      aud: APPLE_BUNDLE_ID,
      sub: "apple-sub-future",
      iat: nowSec + 180,
      exp: nowSec + 3600,
    });
    const futureRes = await handleApi(
      new Request("https://lidom.test/api/auth/apple", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.33" },
        body: JSON.stringify({ identityToken: futureIat }),
      }),
      env,
      { appleJwks: jwks },
    );
    expect(futureRes.status).toBe(401);
  });

  it("prunes expired sessions during cron maintenance", async () => {
    const env = testEnv();
    const { userId } = await registerUser(env, "SessionPrune", "prune@example.com");
    await env.DB.prepare(
      "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    )
      .bind("expired-hash-1", userId, "2020-01-01T00:00:00.000Z", "2020-01-02T00:00:00.000Z")
      .run();

    await runScheduledPoll(env, { now: new Date("2026-12-28T10:00:00.000Z") });

    const expired = await env.DB.prepare("SELECT token_hash FROM sessions WHERE token_hash = ?")
      .bind("expired-hash-1")
      .first();
    expect(expired).toBeNull();
    // Active session should still exist
    await pruneExpiredSessions(env.DB);
    const active = await env.DB.prepare("SELECT COUNT(*) AS c FROM sessions WHERE user_id = ?")
      .bind(userId)
      .first<{ c: number }>();
    expect(Number(active?.c ?? 0)).toBe(1);
  });
});

describe("human check & anti-bot comment spam protection", () => {
  it("enforces human check + honeypot + Turnstile Siteverify on registration", async () => {
    const env = testEnv({ TURNSTILE_SECRET: "test-secret", TURNSTILE_HOSTNAMES: "ourhootshouse.github.io" });

    // GET /api/auth/human-check returns signed challenge
    const hcRes = await handleApi(new Request("https://lidom.test/api/auth/human-check"), env);
    expect(hcRes.status).toBe(200);
    const hc = (await hcRes.json()) as { challengeId: string; promptEn: string; promptEs: string; token: string };
    expect(hc.challengeId).toBeTruthy();
    expect(hc.promptEn).toBeTruthy();
    expect(hc.promptEs).toBeTruthy();
    expect(hc.token.split(".")).toHaveLength(2);

    // Wrong answer rejected
    const wrongAns = await handleApi(
      new Request("https://lidom.test/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.40" },
        body: JSON.stringify({
          email: "wrong@example.com",
          password: "Password123!",
          username: "WrongAnsFan",
          humanCheckToken: hc.token,
          humanCheckAnswer: "999",
        }),
      }),
      env,
    );
    expect(wrongAns.status).toBe(400);

    // Honeypot filled rejected even with valid human check
    const validHc = await solveTestHumanCheck(env);
    const hpRes = await handleApi(
      new Request("https://lidom.test/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.41" },
        body: JSON.stringify({
          email: "bot@example.com",
          password: "Password123!",
          username: "BotAccount",
          website: "https://spam.example",
          ...validHc,
        }),
      }),
      env,
    );
    expect(hpRes.status).toBe(400);

    // Valid Turnstile token passes
    const tsPass = await handleApi(
      new Request("https://lidom.test/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.42" },
        body: JSON.stringify({
          email: "tsfan@example.com",
          password: "Password123!",
          username: "TurnstileFan",
          turnstileToken: "valid-ts-token",
        }),
      }),
      env,
      {
        turnstileFetch: async () =>
          new Response(
            JSON.stringify({ success: true, action: "signup", hostname: "ourhootshouse.github.io" }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      },
    );
    expect(tsPass.status).toBe(201);

    // Turnstile hostname mismatch rejected
    const tsBadHost = await handleApi(
      new Request("https://lidom.test/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.43" },
        body: JSON.stringify({
          email: "badhost@example.com",
          password: "Password123!",
          username: "BadHostFan",
          turnstileToken: "bad-host-token",
        }),
      }),
      env,
      {
        turnstileFetch: async () =>
          new Response(
            JSON.stringify({ success: true, action: "signup", hostname: "evil.example.com" }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      },
    );
    expect(tsBadHost.status).toBe(403);
  });

  it("blocks URL spam, char repetition, 10s cooldown, and duplicate comments", async () => {
    const env = testEnv();
    const user1 = await registerUser(env, "AntiSpam1", "as1@example.com", "198.51.100.60");
    const user2 = await registerUser(env, "AntiSpam2", "as2@example.com", "198.51.100.61");
    const sched = lidomGameSchedule({ gamePk: 910020, abstractState: "Live" });

    // URL link rejected
    const urlRes = await handleApi(
      new Request("https://lidom.test/api/games/910020/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user1.token}` },
        body: JSON.stringify({ body: "Check out https://spam.xyz for free tickets!" }),
      }),
      env,
      { mlb: async () => sched },
    );
    expect(urlRes.status).toBe(400);

    // Bare domain rejected
    const domainRes = await handleApi(
      new Request("https://lidom.test/api/games/910020/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user1.token}` },
        body: JSON.stringify({ body: "Visit freebet.io right now" }),
      }),
      env,
      { mlb: async () => sched },
    );
    expect(domainRes.status).toBe(400);

    // Excessive character repetition rejected
    const repRes = await handleApi(
      new Request("https://lidom.test/api/games/910020/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user1.token}` },
        body: JSON.stringify({ body: "Goooooooooooal!" }),
      }),
      env,
      { mlb: async () => sched },
    );
    expect(repRes.status).toBe(400);

    // Non-existent gamePk rejected
    const fakeGame = await handleApi(
      new Request("https://lidom.test/api/games/9999999/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user1.token}` },
        body: JSON.stringify({ body: "Hola mundo!" }),
      }),
      env,
      { mlb: async () => ({ dates: [] }) },
    );
    expect(fakeGame.status).toBe(404);

    // First valid comment succeeds
    const baseMs = Date.now();
    const first = await handleApi(
      new Request("https://lidom.test/api/games/910020/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user1.token}`, "CF-Connecting-IP": "198.51.100.62" },
        body: JSON.stringify({ body: "Tremendo batazo del Licey!" }),
      }),
      env,
      { mlb: async () => sched, nowMs: () => baseMs },
    );
    expect(first.status).toBe(201);

    // Second comment within 10s hits cooldown
    const tooFast = await handleApi(
      new Request("https://lidom.test/api/games/910020/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user1.token}`, "CF-Connecting-IP": "198.51.100.62" },
        body: JSON.stringify({ body: "Otro hit!" }),
      }),
      env,
      { mlb: async () => sched, nowMs: () => baseMs + 3_000 },
    );
    expect(tooFast.status).toBe(429);

    // Identical text from same user after cooldown (within 5 min) -> 409 duplicate
    const dupUser = await handleApi(
      new Request("https://lidom.test/api/games/910020/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user1.token}`, "CF-Connecting-IP": "198.51.100.62" },
        body: JSON.stringify({ body: "tremendo   batazo del licey!" }),
      }),
      env,
      { mlb: async () => sched, nowMs: () => baseMs + 15_000 },
    );
    expect(dupUser.status).toBe(409);

    // Identical text from another user on same game within 60s -> 409 global duplicate
    const dupGlobal = await handleApi(
      new Request("https://lidom.test/api/games/910020/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user2.token}`, "CF-Connecting-IP": "198.51.100.63" },
        body: JSON.stringify({ body: "Tremendo batazo del Licey!" }),
      }),
      env,
      { mlb: async () => sched, nowMs: () => baseMs + 20_000 },
    );
    expect(dupGlobal.status).toBe(409);
  });
});

describe("comment reactions & account deletion cleanup", () => {
  it("toggles reactions, enforces whitelist & auth, exposes viewerReactions, and cleans up on account delete", async () => {
    const env = testEnv();
    const author = await registerUser(env, "AuthorRD", "author@example.com", "198.51.100.70");
    const reactor = await registerUser(env, "ReactorRD", "reactor@example.com", "198.51.100.71");
    const sched = lidomGameSchedule({ gamePk: 910030, abstractState: "Live" });

    const created = await handleApi(
      new Request("https://lidom.test/api/games/910030/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${author.token}` },
        body: JSON.stringify({ body: "Jonrón descomunal!" }),
      }),
      env,
      { mlb: async () => sched },
    );
    expect(created.status).toBe(201);
    const { comment } = (await created.json()) as { comment: { id: number } };

    // Unauthenticated reaction -> 401
    const unauth = await handleApi(
      new Request(`https://lidom.test/api/games/910030/comments/${comment.id}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji: "🔥" }),
      }),
      env,
    );
    expect(unauth.status).toBe(401);

    // Invalid emoji -> 400
    const badEmoji = await handleApi(
      new Request(`https://lidom.test/api/games/910030/comments/${comment.id}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${reactor.token}` },
        body: JSON.stringify({ emoji: "💩" }),
      }),
      env,
    );
    expect(badEmoji.status).toBe(400);

    // Add 🔥 reaction
    const addFire = await handleApi(
      new Request(`https://lidom.test/api/games/910030/comments/${comment.id}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${reactor.token}` },
        body: JSON.stringify({ emoji: "🔥" }),
      }),
      env,
    );
    expect(addFire.status).toBe(200);
    const fireData = (await addFire.json()) as { reactions: Record<string, number>; viewerReactions: string[] };
    expect(fireData.reactions["🔥"]).toBe(1);
    expect(fireData.viewerReactions).toEqual(["🔥"]);

    // Add ⚾ reaction from author too
    await handleApi(
      new Request(`https://lidom.test/api/games/910030/comments/${comment.id}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${author.token}` },
        body: JSON.stringify({ emoji: "⚾" }),
      }),
      env,
    );

    // GET as guest -> reactions populated, viewerReactions empty
    const guestGet = await handleApi(new Request("https://lidom.test/api/games/910030/comments"), env);
    const guestList = (await guestGet.json()) as {
      comments: Array<{ reactions: Record<string, number>; viewerReactions: string[] }>;
    };
    expect(guestList.comments[0].reactions).toEqual({ "🔥": 1, "⚾": 1 });
    expect(guestList.comments[0].viewerReactions).toEqual([]);

    // GET as reactor -> viewerReactions contains 🔥
    const viewerGet = await handleApi(
      new Request("https://lidom.test/api/games/910030/comments", {
        headers: { Authorization: `Bearer ${reactor.token}` },
      }),
      env,
    );
    const viewerList = (await viewerGet.json()) as {
      comments: Array<{ reactions: Record<string, number>; viewerReactions: string[] }>;
    };
    expect(viewerList.comments[0].viewerReactions).toEqual(["🔥"]);

    // Toggle 🔥 off
    const removeFire = await handleApi(
      new Request(`https://lidom.test/api/games/910030/comments/${comment.id}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${reactor.token}` },
        body: JSON.stringify({ emoji: "🔥" }),
      }),
      env,
    );
    const afterRemove = (await removeFire.json()) as { reactions: Record<string, number>; viewerReactions: string[] };
    expect(afterRemove.reactions["🔥"]).toBeUndefined();
    expect(afterRemove.viewerReactions).toEqual([]);

    // Re-add 🔥 from reactor, then delete author's account -> both author's comment AND reactor's reaction on it must be wiped
    await handleApi(
      new Request(`https://lidom.test/api/games/910030/comments/${comment.id}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${reactor.token}` },
        body: JSON.stringify({ emoji: "🔥" }),
      }),
      env,
    );
    const delAuthor = await handleApi(
      new Request("https://lidom.test/api/auth/account", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${author.token}` },
      }),
      env,
    );
    expect(delAuthor.status).toBe(200);

    const remainingReactions = await env.DB.prepare(
      "SELECT COUNT(*) AS c FROM comment_reactions WHERE comment_id = ?",
    )
      .bind(comment.id)
      .first<{ c: number }>();
    expect(Number(remainingReactions?.c ?? 0)).toBe(0);
  });
});
