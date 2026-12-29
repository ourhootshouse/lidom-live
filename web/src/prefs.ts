import type { Language } from "./types";
import { isLidomTeamId } from "./teams";

const KEYS = {
  language: "pelota.language",
  favoriteTeamId: "pelota.favoriteTeamId",
  onboarding: "pelota.hasCompletedOnboarding",
  nickname: "pelota.nickname",
  deviceId: "pelota.deviceId",
  sessionToken: "pelota.sessionToken",
  authUser: "pelota.authUser",
  audioSource: "pelota.audioSource",
  audioSpeed: "pelota.audioSpeed",
  audioDetailLevel: "pelota.audioDetailLevel",
} as const;

export function readLanguage(): Language {
  const raw = localStorage.getItem(KEYS.language);
  return raw === "en" ? "en" : "es";
}

export function writeLanguage(language: Language): void {
  localStorage.setItem(KEYS.language, language);
}

export function readFavoriteTeamId(): number | null {
  const raw = localStorage.getItem(KEYS.favoriteTeamId);
  if (!raw) return null;
  const id = Number(raw);
  return Number.isInteger(id) && isLidomTeamId(id) ? id : null;
}

export function writeFavoriteTeamId(teamId: number | null): void {
  if (teamId == null) {
    localStorage.removeItem(KEYS.favoriteTeamId);
    return;
  }
  if (isLidomTeamId(teamId)) {
    localStorage.setItem(KEYS.favoriteTeamId, String(teamId));
  }
}

export function readOnboardingComplete(): boolean {
  return localStorage.getItem(KEYS.onboarding) === "1";
}

export function writeOnboardingComplete(complete: boolean): void {
  localStorage.setItem(KEYS.onboarding, complete ? "1" : "0");
}

export function readNickname(): string {
  return localStorage.getItem(KEYS.nickname) ?? "";
}

export function writeNickname(nickname: string): void {
  localStorage.setItem(KEYS.nickname, nickname.slice(0, NICKNAME_MAX));
}

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 24;

/** Trimmed nickname from Settings, or "" when unset / too short to be valid. */
export function savedNickname(): string {
  const trimmed = readNickname().trim();
  return trimmed.length >= NICKNAME_MIN ? trimmed.slice(0, NICKNAME_MAX) : "";
}

export const NICKNAME_SETTINGS_HASH = "#/settings?focus=nickname";


export function getOrCreateDeviceId(): string {
  const existing = localStorage.getItem(KEYS.deviceId);
  if (existing && existing.length >= 8) return existing;
  const generated =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "")
      : `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(KEYS.deviceId, generated);
  return generated;
}

export function readSessionToken(): string | null {
  const token = localStorage.getItem(KEYS.sessionToken)?.trim();
  return token && token.length >= 16 ? token : null;
}

export function writeSessionToken(token: string | null): void {
  if (!token) {
    localStorage.removeItem(KEYS.sessionToken);
    return;
  }
  localStorage.setItem(KEYS.sessionToken, token);
}

export function readCachedUser<T = unknown>(): T | null {
  const raw = localStorage.getItem(KEYS.authUser);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeCachedUser(user: unknown | null): void {
  if (!user) {
    localStorage.removeItem(KEYS.authUser);
    return;
  }
  localStorage.setItem(KEYS.authUser, JSON.stringify(user));
}

export type AudioSource = "narration" | "radio";
export type VoiceSpeed = "slow" | "normal" | "fast";
export type AudioDetailLevel = "keyPlays" | "everyPitch";

export function readAudioSource(): AudioSource {
  const raw = localStorage.getItem(KEYS.audioSource);
  return raw === "radio" ? "radio" : "narration";
}

export function writeAudioSource(source: AudioSource): void {
  localStorage.setItem(KEYS.audioSource, source);
}

export function readVoiceSpeed(): VoiceSpeed {
  const raw = localStorage.getItem(KEYS.audioSpeed);
  if (raw === "slow" || raw === "fast") return raw;
  return "normal";
}

export function writeVoiceSpeed(speed: VoiceSpeed): void {
  localStorage.setItem(KEYS.audioSpeed, speed);
}

export function readAudioDetailLevel(): AudioDetailLevel {
  const raw = localStorage.getItem(KEYS.audioDetailLevel);
  return raw === "everyPitch" ? "everyPitch" : "keyPlays";
}

export function writeAudioDetailLevel(level: AudioDetailLevel): void {
  localStorage.setItem(KEYS.audioDetailLevel, level);
}


const BLOCKED_USERS_KEY = "lidom.blockedUsers";
const COMMUNITY_TERMS_KEY = "lidom.acceptedCommunityTerms";

export function readBlockedUsers(): string[] {
  try {
    const raw = localStorage.getItem(BLOCKED_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function blockUserLocally(nickname: string): string[] {
  const key = nickname.trim().toLowerCase();
  const cur = readBlockedUsers();
  if (!key || cur.includes(key)) return cur;
  const next = [...cur, key];
  localStorage.setItem(BLOCKED_USERS_KEY, JSON.stringify(next));
  return next;
}

export function hasAcceptedCommunityTerms(): boolean {
  return localStorage.getItem(COMMUNITY_TERMS_KEY) === "1";
}

export function acceptCommunityTerms(): void {
  localStorage.setItem(COMMUNITY_TERMS_KEY, "1");
}
