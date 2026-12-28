import type { Language } from "./types";
import { isLidomTeamId } from "./teams";

const KEYS = {
  language: "pelota.language",
  favoriteTeamId: "pelota.favoriteTeamId",
  onboarding: "pelota.hasCompletedOnboarding",
  nickname: "pelota.nickname",
  deviceId: "pelota.deviceId",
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
