import { sanitizeCommentText, validateOptionalTeamId } from "./comments";
import { HttpError } from "./http";
import type { AuthUser } from "./types";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const APPLE_BUNDLE_ID = "com.ourhootshouse.lidom";
export const APPLE_ISSUER = "https://appleid.apple.com";
export const APPLE_JWKS_URL = "https://appleid.apple.com/auth/keys";

const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PBKDF2_ITERATIONS = 100_000;

const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "lidom",
  "official",
  "oficial",
  "support",
  "soporte",
  "mod",
  "moderator",
  "moderador",
  "staff",
  "system",
  "pelotainvernal",
  "pelota_invernal",
  "root",
  "api",
  "auth",
  "help",
  "ayuda",
  "owner",
]);

export interface AppleJwk extends JsonWebKey {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
}

export type AppleJwksFetcher = () => Promise<AppleJwk[]>;

interface UserRow {
  id: string;
  username: string;
  username_lower: string;
  email: string | null;
  email_lower: string | null;
  password_hash: string | null;
  apple_sub: string | null;
  favorite_team_id: number | null;
  created_at: string;
  updated_at: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error("Invalid hex");
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function mapAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    hasApple: Boolean(row.apple_sub),
    favoriteTeamId: row.favorite_team_id == null ? null : Number(row.favorite_team_id),
    createdAt: row.created_at,
  };
}

export function normalizeUsernameInput(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new HttpError(400, "username is required");
  }
  let trimmed = raw.trim();
  if (trimmed.startsWith("@")) {
    trimmed = trimmed.slice(1).trim();
  }
  return trimmed;
}

export function validateUsername(raw: unknown): { username: string; usernameLower: string } {
  const username = normalizeUsernameInput(raw);
  if (!USERNAME_PATTERN.test(username)) {
    throw new HttpError(400, "username must be 3 to 20 letters, numbers, or underscores");
  }
  const usernameLower = username.toLowerCase();
  if (RESERVED_USERNAMES.has(usernameLower)) {
    throw new HttpError(400, "This username is reserved");
  }
  // Profanity & slur check (also check underscores replaced by spaces)
  const spaced = username.replace(/_/g, " ");
  const cleaned = sanitizeCommentText(spaced);
  if (cleaned !== spaced.replace(/\s+/g, " ").trim() || cleaned.includes("*")) {
    throw new HttpError(400, "Username contains prohibited language");
  }
  return { username, usernameLower };
}

export function validateEmail(raw: unknown): { email: string; emailLower: string } {
  if (typeof raw !== "string") {
    throw new HttpError(400, "email is required");
  }
  const email = raw.trim();
  if (email.length < 5 || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new HttpError(400, "Please enter a valid email address");
  }
  return { email, emailLower: email.toLowerCase() };
}

export function validatePassword(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new HttpError(400, "password is required");
  }
  if (raw.length < 8 || raw.length > 128) {
    throw new HttpError(400, "Password must be at least 8 characters");
  }
  return raw;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITERATIONS },
    keyMaterial,
    256,
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(new Uint8Array(bits))}`;
}

export async function verifyPassword(password: string, storedHash: string | null): Promise<boolean> {
  if (!storedHash) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 500_000) return false;
  let salt: Uint8Array;
  let expected: Uint8Array;
  try {
    salt = fromHex(parts[2]);
    expected = fromHex(parts[3]);
  } catch {
    return false;
  }
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    keyMaterial,
    expected.length * 8,
  );
  return constantTimeEqual(new Uint8Array(bits), expected);
}

const DUMMY_PASSWORD_HASH =
  "pbkdf2_sha256$100000$00112233445566778899aabbccddeeff$00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff";

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return toHex(new Uint8Array(digest));
}

export async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return toHex(new Uint8Array(digest));
}

export function generateSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("Authorization")?.trim();
  if (!header) return null;
  const match = header.match(/^Bearer\s+([A-Za-z0-9._~+/-]+=*)$/i);
  if (!match) return null;
  const token = match[1].trim();
  return token.length >= 16 && token.length <= 256 ? token : null;
}

export async function createSession(db: D1Database, userId: string): Promise<string> {
  const token = generateSessionToken();
  const tokenHash = await hashSessionToken(token);
  const now = Date.now();
  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();
  await db
    .prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(tokenHash, userId, createdAt, expiresAt)
    .run();
  return token;
}

export async function revokeSession(db: D1Database, token: string): Promise<void> {
  const tokenHash = await hashSessionToken(token);
  await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
}

export async function pruneExpiredSessions(db: D1Database, now = new Date()): Promise<void> {
  const cutoffIso = now.toISOString();
  await db.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(cutoffIso).run();
}

export async function authenticateRequest(request: Request, db: D1Database): Promise<AuthUser | null> {
  const token = extractBearerToken(request);
  if (!token) return null;
  const tokenHash = await hashSessionToken(token);
  const row = await db
    .prepare(
      `SELECT u.id, u.username, u.username_lower, u.email, u.email_lower,
              u.password_hash, u.apple_sub, u.favorite_team_id, u.created_at, u.updated_at,
              s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .bind(tokenHash)
    .first<UserRow & { expires_at: string }>();

  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }
  return mapAuthUser(row);
}

export async function requireAuth(request: Request, db: D1Database): Promise<AuthUser> {
  const user = await authenticateRequest(request, db);
  if (!user) {
    throw new HttpError(401, "Authentication required");
  }
  return user;
}

export async function isUsernameAvailable(
  db: D1Database,
  rawUsername: unknown,
  excludeUserId?: string,
): Promise<{ available: boolean; username?: string; reason?: string }> {
  let validated: { username: string; usernameLower: string };
  try {
    validated = validateUsername(rawUsername);
  } catch (error) {
    if (error instanceof HttpError) {
      return { available: false, reason: error.message };
    }
    return { available: false, reason: "Invalid username" };
  }

  const existing = await db
    .prepare("SELECT id FROM users WHERE username_lower = ?")
    .bind(validated.usernameLower)
    .first<{ id: string }>();

  if (existing && existing.id !== excludeUserId) {
    return { available: false, username: validated.username, reason: "Username is already taken" };
  }
  return { available: true, username: validated.username };
}

export async function registerWithEmail(
  db: D1Database,
  input: {
    email: unknown;
    password: unknown;
    username: unknown;
    favoriteTeamId?: unknown;
  },
): Promise<{ user: AuthUser; sessionToken: string }> {
  const { email, emailLower } = validateEmail(input.email);
  const password = validatePassword(input.password);
  const { username, usernameLower } = validateUsername(input.username);
  const favoriteTeamId = validateOptionalTeamId(input.favoriteTeamId);

  const existingEmail = await db
    .prepare("SELECT id FROM users WHERE email_lower = ?")
    .bind(emailLower)
    .first<{ id: string }>();
  if (existingEmail) {
    throw new HttpError(409, "An account with this email already exists");
  }

  const existingUser = await db
    .prepare("SELECT id FROM users WHERE username_lower = ?")
    .bind(usernameLower)
    .first<{ id: string }>();
  if (existingUser) {
    throw new HttpError(409, "Username is already taken");
  }

  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(password);
  const ts = nowIso();

  try {
    await db
      .prepare(
        `INSERT INTO users (
           id, username, username_lower, email, email_lower, password_hash,
           apple_sub, favorite_team_id, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
      )
      .bind(id, username, usernameLower, email, emailLower, passwordHash, favoriteTeamId, ts, ts)
      .run();
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes("username_lower")) throw new HttpError(409, "Username is already taken");
    if (msg.includes("email_lower")) throw new HttpError(409, "An account with this email already exists");
    throw error;
  }

  const sessionToken = await createSession(db, id);
  const user: AuthUser = {
    id,
    username,
    email,
    hasApple: false,
    favoriteTeamId,
    createdAt: ts,
  };
  return { user, sessionToken };
}

export async function loginWithEmail(
  db: D1Database,
  input: { email: unknown; password: unknown },
): Promise<{ user: AuthUser; sessionToken: string }> {
  const { emailLower } = validateEmail(input.email);
  if (typeof input.password !== "string" || input.password.length === 0) {
    throw new HttpError(400, "password is required");
  }

  const row = await db
    .prepare(
      `SELECT id, username, username_lower, email, email_lower,
              password_hash, apple_sub, favorite_team_id, created_at, updated_at
       FROM users WHERE email_lower = ?`,
    )
    .bind(emailLower)
    .first<UserRow>();

  const passwordValid = await verifyPassword(input.password, row?.password_hash ?? DUMMY_PASSWORD_HASH);
  if (!row || !row.password_hash || !passwordValid) {
    throw new HttpError(401, "Invalid email or password");
  }

  const sessionToken = await createSession(db, row.id);
  return { user: mapAuthUser(row), sessionToken };
}

let cachedAppleKeys: { keys: AppleJwk[]; fetchedAt: number } | null = null;
const APPLE_JWKS_TTL_MS = 60 * 60 * 1000;

async function fetchAppleJwksDefault(): Promise<AppleJwk[]> {
  const response = await fetch(APPLE_JWKS_URL, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new HttpError(502, "Failed to fetch Apple public keys");
  }
  const data = (await response.json()) as { keys?: AppleJwk[] };
  if (!Array.isArray(data.keys) || data.keys.length === 0) {
    throw new HttpError(502, "Apple public keys unavailable");
  }
  return data.keys;
}

async function getAppleJwk(kid: string, fetcher?: AppleJwksFetcher): Promise<AppleJwk | null> {
  if (fetcher) {
    const keys = await fetcher();
    return keys.find((k) => k.kid === kid) ?? null;
  }
  const now = Date.now();
  if (cachedAppleKeys && now - cachedAppleKeys.fetchedAt < APPLE_JWKS_TTL_MS) {
    const hit = cachedAppleKeys.keys.find((k) => k.kid === kid);
    if (hit) return hit;
  }
  const fresh = await fetchAppleJwksDefault();
  cachedAppleKeys = { keys: fresh, fetchedAt: now };
  return fresh.find((k) => k.kid === kid) ?? null;
}

export interface VerifiedAppleClaims {
  sub: string;
  email: string | null;
}

export async function verifyAppleIdentityToken(
  identityToken: string,
  fetcher?: AppleJwksFetcher,
  expectedRawNonce?: string | null,
): Promise<VerifiedAppleClaims> {
  const parts = identityToken.split(".");
  if (parts.length !== 3) {
    throw new HttpError(401, "Invalid Apple identity token");
  }
  const [headerB64, payloadB64, signatureB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: {
    iss?: string;
    aud?: string | string[];
    exp?: number;
    iat?: number;
    nbf?: number;
    nonce?: string;
    sub?: string;
    email?: string;
  };
  try {
    header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(headerB64)));
    payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadB64)));
  } catch {
    throw new HttpError(401, "Malformed Apple identity token");
  }

  if (header.alg !== "RS256" || !header.kid) {
    throw new HttpError(401, "Unsupported Apple token algorithm");
  }

  const jwk = await getAppleJwk(header.kid, fetcher);
  if (!jwk) {
    throw new HttpError(401, "Unknown Apple signing key");
  }

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signatureBytes = base64UrlToBytes(signatureB64);
  const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signatureBytes, signedData);
  if (!valid) {
    throw new HttpError(401, "Invalid Apple token signature");
  }

  if (payload.iss !== APPLE_ISSUER) {
    throw new HttpError(401, "Invalid Apple token issuer");
  }
  const audValid = Array.isArray(payload.aud)
    ? payload.aud.includes(APPLE_BUNDLE_ID)
    : payload.aud === APPLE_BUNDLE_ID;
  if (!audValid) {
    throw new HttpError(401, "Invalid Apple token audience");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    throw new HttpError(401, "Apple identity token has expired");
  }
  if (typeof payload.iat === "number" && payload.iat > nowSec + 60) {
    throw new HttpError(401, "Apple identity token issued in the future");
  }
  if (typeof payload.nbf === "number" && payload.nbf > nowSec + 60) {
    throw new HttpError(401, "Apple identity token is not yet valid");
  }
  if (expectedRawNonce && expectedRawNonce.length > 0) {
    const expectedNonceHash = await sha256Hex(expectedRawNonce);
    if (
      typeof payload.nonce !== "string" ||
      !constantTimeEqual(
        new TextEncoder().encode(payload.nonce),
        new TextEncoder().encode(expectedNonceHash),
      )
    ) {
      throw new HttpError(401, "Invalid Apple sign-in nonce");
    }
  } else if (typeof payload.nonce === "string" && payload.nonce.length > 0) {
    throw new HttpError(401, "Apple sign-in nonce is required");
  }
  if (typeof payload.sub !== "string" || payload.sub.trim().length === 0) {
    throw new HttpError(401, "Missing Apple subject");
  }

  const email = typeof payload.email === "string" && EMAIL_PATTERN.test(payload.email.trim())
    ? payload.email.trim()
    : null;
  return { sub: payload.sub.trim(), email };
}

async function generateTemporaryUsername(db: D1Database): Promise<{ username: string; usernameLower: string }> {
  for (let i = 0; i < 8; i += 1) {
    const rand = new Uint8Array(4);
    crypto.getRandomValues(rand);
    const username = `fan_${toHex(rand).slice(0, 6)}`;
    const usernameLower = username.toLowerCase();
    const existing = await db
      .prepare("SELECT id FROM users WHERE username_lower = ?")
      .bind(usernameLower)
      .first<{ id: string }>();
    if (!existing) return { username, usernameLower };
  }
  const fallback = `fan_${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
  return { username: fallback, usernameLower: fallback.toLowerCase() };
}

export async function signInWithApple(
  db: D1Database,
  input: {
    identityToken: unknown;
    nonce?: unknown;
    username?: unknown;
    favoriteTeamId?: unknown;
  },
  jwksFetcher?: AppleJwksFetcher,
): Promise<{ user: AuthUser; sessionToken: string; needsUsername: boolean }> {
  if (typeof input.identityToken !== "string" || input.identityToken.trim().length < 20) {
    throw new HttpError(400, "identityToken is required");
  }
  let rawNonce: string | null = null;
  if (input.nonce !== undefined && input.nonce !== null && input.nonce !== "") {
    if (typeof input.nonce !== "string" || input.nonce.length < 8 || input.nonce.length > 256) {
      throw new HttpError(400, "Invalid Apple sign-in nonce");
    }
    rawNonce = input.nonce;
  }
  const claims = await verifyAppleIdentityToken(input.identityToken.trim(), jwksFetcher, rawNonce);

  const existing = await db
    .prepare(
      `SELECT id, username, username_lower, email, email_lower,
              password_hash, apple_sub, favorite_team_id, created_at, updated_at
       FROM users WHERE apple_sub = ?`,
    )
    .bind(claims.sub)
    .first<UserRow>();

  if (existing) {
    const sessionToken = await createSession(db, existing.id);
    const needsUsername = /^fan_[0-9a-f]{6,10}$/i.test(existing.username);
    return { user: mapAuthUser(existing), sessionToken, needsUsername };
  }

  let username: string;
  let usernameLower: string;
  let needsUsername = false;

  if (typeof input.username === "string" && input.username.trim().length > 0) {
    const validated = validateUsername(input.username);
    const taken = await db
      .prepare("SELECT id FROM users WHERE username_lower = ?")
      .bind(validated.usernameLower)
      .first<{ id: string }>();
    if (taken) {
      throw new HttpError(409, "Username is already taken");
    }
    username = validated.username;
    usernameLower = validated.usernameLower;
  } else {
    const temp = await generateTemporaryUsername(db);
    username = temp.username;
    usernameLower = temp.usernameLower;
    needsUsername = true;
  }

  const favoriteTeamId = validateOptionalTeamId(input.favoriteTeamId);

  // Only store Apple email if it isn't already claimed by another user
  let email: string | null = claims.email;
  let emailLower: string | null = claims.email ? claims.email.toLowerCase() : null;
  if (emailLower) {
    const emailTaken = await db
      .prepare("SELECT id FROM users WHERE email_lower = ?")
      .bind(emailLower)
      .first<{ id: string }>();
    if (emailTaken) {
      email = null;
      emailLower = null;
    }
  }

  const id = crypto.randomUUID();
  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO users (
         id, username, username_lower, email, email_lower, password_hash,
         apple_sub, favorite_team_id, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
    )
    .bind(id, username, usernameLower, email, emailLower, claims.sub, favoriteTeamId, ts, ts)
    .run();

  const sessionToken = await createSession(db, id);
  const user: AuthUser = {
    id,
    username,
    email,
    hasApple: true,
    favoriteTeamId,
    createdAt: ts,
  };
  return { user, sessionToken, needsUsername };
}

export async function updateUserProfile(
  db: D1Database,
  user: AuthUser,
  input: { username?: unknown; favoriteTeamId?: unknown },
): Promise<AuthUser> {
  let nextUsername = user.username;
  let nextUsernameLower = user.username.toLowerCase();
  let usernameChanged = false;

  if (input.username !== undefined) {
    const validated = validateUsername(input.username);
    if (validated.usernameLower !== nextUsernameLower) {
      const taken = await db
        .prepare("SELECT id FROM users WHERE username_lower = ? AND id != ?")
        .bind(validated.usernameLower, user.id)
        .first<{ id: string }>();
      if (taken) {
        throw new HttpError(409, "Username is already taken");
      }
      usernameChanged = true;
    } else if (validated.username !== user.username) {
      usernameChanged = true;
    }
    nextUsername = validated.username;
    nextUsernameLower = validated.usernameLower;
  }

  const nextFavoriteTeamId =
    input.favoriteTeamId !== undefined ? validateOptionalTeamId(input.favoriteTeamId) : user.favoriteTeamId;

  const ts = nowIso();
  await db
    .prepare(
      `UPDATE users
       SET username = ?, username_lower = ?, favorite_team_id = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(nextUsername, nextUsernameLower, nextFavoriteTeamId, ts, user.id)
    .run();

  if (usernameChanged) {
    const userDeviceKey = `usr_${user.id}`;
    await db.prepare("UPDATE game_comments SET nickname = ? WHERE user_id = ?").bind(nextUsername, user.id).run();
    await db
      .prepare("UPDATE pickem_picks SET nickname = ? WHERE user_id = ? OR device_id = ?")
      .bind(nextUsername, user.id, userDeviceKey)
      .run();
  }

  return {
    ...user,
    username: nextUsername,
    favoriteTeamId: nextFavoriteTeamId,
  };
}

export async function deleteUserAccount(db: D1Database, userId: string): Promise<void> {
  const userDeviceKey = `usr_${userId}`;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS comment_reactions (
         comment_id INTEGER NOT NULL,
         user_id TEXT NOT NULL,
         emoji TEXT NOT NULL,
         created_at TEXT NOT NULL DEFAULT (datetime('now')),
         PRIMARY KEY (comment_id, user_id, emoji)
       )`,
    )
    .run();
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM comment_reactions WHERE user_id = ?").bind(userId),
    db
      .prepare("DELETE FROM comment_reactions WHERE comment_id IN (SELECT id FROM game_comments WHERE user_id = ?)")
      .bind(userId),
    db.prepare("DELETE FROM pickem_picks WHERE user_id = ? OR device_id = ?").bind(userId, userDeviceKey),
    db.prepare("DELETE FROM game_comments WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM users WHERE id = ?").bind(userId),
  ]);
}
