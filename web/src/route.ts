import type { RouteState, TabId } from "./types";
import { isLidomTeamId } from "./teams";
import { isValidCalendarDate } from "./dates";

const TABS: TabId[] = ["scores", "news", "schedule", "standings", "teams", "settings"];

function parseGamePk(value: string | undefined): number | undefined {
  if (!value || !/^\d{1,10}$/.test(value)) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 9_999_999_999) return undefined;
  return parsed;
}

export function parseHash(hash: string): RouteState {
  const rawWithQuery = hash.replace(/^#/, "").replace(/^\//, "");
  const queryIndex = rawWithQuery.indexOf("?");
  const raw = queryIndex >= 0 ? rawWithQuery.slice(0, queryIndex) : rawWithQuery;
  const query = new URLSearchParams(queryIndex >= 0 ? rawWithQuery.slice(queryIndex + 1) : "");
  const parts = raw.split("/").filter(Boolean);
  const head = parts[0] ?? "scores";

  if (head === "game") {
    return { tab: "scores", gamePk: parseGamePk(parts[1]) };
  }

  if (head === "teams" && parts[1]) {
    const teamId = Number(parts[1]);
    return {
      tab: "teams",
      teamId: Number.isInteger(teamId) && isLidomTeamId(teamId) ? teamId : undefined,
      gamePk: parts[2] === "game" ? parseGamePk(parts[3]) : undefined,
    };
  }

  if (head === "scores" && parts[1] && isValidCalendarDate(parts[1])) {
    return {
      tab: "scores",
      date: parts[1],
      gamePk: parts[2] === "game" ? parseGamePk(parts[3]) : undefined,
    };
  }

  if ((head === "schedule" || head === "standings") && parts[1] === "game") {
    return { tab: head, gamePk: parseGamePk(parts[2]) };
  }

  const tab = TABS.includes(head as TabId) ? (head as TabId) : "scores";
  if (tab === "news" && query.get("team")) {
    const teamId = Number(query.get("team"));
    if (Number.isInteger(teamId) && isLidomTeamId(teamId)) return { tab, teamId };
  }
  if (tab === "settings" && query.get("focus") === "nickname") return { tab, focus: "nickname" };
  return { tab };
}

export function toHash(route: RouteState): string {
  if (route.gamePk && route.tab === "teams" && route.teamId) {
    return `#/teams/${route.teamId}/game/${route.gamePk}`;
  }
  if (route.gamePk && route.tab === "scores" && route.date) {
    return `#/scores/${route.date}/game/${route.gamePk}`;
  }
  if (route.gamePk && (route.tab === "schedule" || route.tab === "standings" || route.tab === "scores")) {
    return route.tab === "scores" ? `#/game/${route.gamePk}` : `#/${route.tab}/game/${route.gamePk}`;
  }
  if (route.tab === "teams" && route.teamId) return `#/teams/${route.teamId}`;
  if (route.tab === "news" && route.teamId) return `#/news?team=${route.teamId}`;
  if (route.tab === "scores" && route.date) return `#/scores/${route.date}`;
  return `#/${route.tab}`;
}

export function writeHash(route: RouteState): void {
  const next = toHash(route);
  if (window.location.hash !== next) {
    window.location.hash = next;
  }
}
