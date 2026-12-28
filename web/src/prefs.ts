import type { Language } from "./types";
import { isLidomTeamId } from "./teams";

const KEYS = {
  language: "pelota.language",
  favoriteTeamId: "pelota.favoriteTeamId",
  onboarding: "pelota.hasCompletedOnboarding",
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
