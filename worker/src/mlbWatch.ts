import { cachedJson } from "./cache";
import { rosterPath, type MlbFetcher } from "./mlb";
import { normalizeRoster } from "./normalize";
import { LIDOM_TEAMS, teamById } from "./teams";
import type { GameDetail, MlbPlayerBadge, MlbWatchPlayer, MlbWatchResponse, RosterResponse } from "./types";

const MLB_PEOPLE_TTL_SECONDS = 6 * 60 * 60; // 6 hours
const CHUNK_SIZE = 50;

type Json = Record<string, unknown>;

function asRecord(value: unknown): Json | undefined {
  return value && typeof value === "object" ? (value as Json) : undefined;
}

function parseDebutYear(debutDate: string | null): number | null {
  if (!debutDate) return null;
  const m = debutDate.match(/^(\d{4})/);
  return m ? Number(m[1]) : null;
}

function extractMlbBadge(person: Json): MlbPlayerBadge {
  const debutDate = typeof person.mlbDebutDate === "string" && person.mlbDebutDate.trim() ? person.mlbDebutDate.trim() : null;
  const currentTeam = asRecord(person.currentTeam);
  const parentOrg = asRecord(currentTeam?.parentOrg);
  const sport = asRecord(currentTeam?.sport);
  const sportId = Number(sport?.id ?? 0);

  let mlbOrg: string | null = null;
  let mlbOrgAbbrev: string | null = null;
  if (sportId === 1 && currentTeam?.name) {
    mlbOrg = String(currentTeam.name);
    mlbOrgAbbrev = currentTeam.abbreviation ? String(currentTeam.abbreviation) : null;
  } else if (parentOrg?.name) {
    mlbOrg = String(parentOrg.name);
    mlbOrgAbbrev = parentOrg.abbreviation ? String(parentOrg.abbreviation) : null;
  } else if (typeof currentTeam?.parentOrgName === "string" && currentTeam.parentOrgName) {
    mlbOrg = currentTeam.parentOrgName;
  }

  return {
    hasMlbExperience: Boolean(debutDate),
    mlbDebutDate: debutDate,
    mlbDebutYear: parseDebutYear(debutDate),
    mlbOrg,
    mlbOrgAbbrev,
  };
}

export async function fetchMlbBadges(
  db: D1Database,
  mlb: MlbFetcher,
  personIds: number[],
): Promise<Map<number, MlbPlayerBadge>> {
  const unique = Array.from(new Set(personIds.filter((id) => Number.isInteger(id) && id > 0))).sort((a, b) => a - b);
  const result = new Map<number, MlbPlayerBadge>();
  if (unique.length === 0) return result;

  for (let i = 0; i < unique.length; i += CHUNK_SIZE) {
    const chunk = unique.slice(i, i + CHUNK_SIZE);
    const cacheKey = `mlb-people:${chunk.join(",")}`;
    try {
      const entries = await cachedJson<Record<string, MlbPlayerBadge>>(
        db,
        cacheKey,
        MLB_PEOPLE_TTL_SECONDS,
        async () => {
          const payload = asRecord(await mlb(`/people?personIds=${chunk.join(",")}&hydrate=currentTeam`));
          const people = Array.isArray(payload?.people) ? payload!.people : [];
          const map: Record<string, MlbPlayerBadge> = {};
          for (const raw of people) {
            const rec = asRecord(raw);
            if (!rec?.id) continue;
            map[String(rec.id)] = extractMlbBadge(rec);
          }
          return map;
        },
      );
      for (const [idStr, badge] of Object.entries(entries)) {
        result.set(Number(idStr), badge);
      }
    } catch {
      // Non-fatal: return roster/game without MLB badges if MLB people lookup fails.
    }
  }

  return result;
}

export async function enrichRosterWithMlbWatch(
  db: D1Database,
  mlb: MlbFetcher,
  roster: RosterResponse,
): Promise<RosterResponse> {
  const ids = roster.groups.flatMap((g) => g.players.map((p) => p.id));
  const badges = await fetchMlbBadges(db, mlb, ids);
  let mlbCount = 0;
  const groups = roster.groups.map((group) => ({
    ...group,
    players: group.players.map((player) => {
      const badge = badges.get(player.id);
      const hasMlbExperience = Boolean(badge?.hasMlbExperience);
      if (hasMlbExperience) mlbCount += 1;
      return {
        ...player,
        hasMlbExperience,
        mlbDebutDate: badge?.mlbDebutDate ?? null,
        mlbDebutYear: badge?.mlbDebutYear ?? null,
        mlbOrg: badge?.mlbOrg ?? null,
        mlbOrgAbbrev: badge?.mlbOrgAbbrev ?? null,
      };
    }),
  }));
  return { ...roster, mlbCount, groups };
}

export async function enrichGameDetailWithMlbWatch(
  db: D1Database,
  mlb: MlbFetcher,
  detail: GameDetail,
): Promise<GameDetail> {
  if (!detail.boxscore) return detail;
  const ids: number[] = [];
  for (const side of [detail.boxscore.away, detail.boxscore.home]) {
    for (const b of side.batting) ids.push(b.id);
    for (const p of side.pitching) ids.push(p.id);
  }
  if (ids.length === 0) return detail;
  const badges = await fetchMlbBadges(db, mlb, ids);
  const attach = <T extends { id: number }>(item: T): T & MlbPlayerBadge => {
    const badge = badges.get(item.id);
    return {
      ...item,
      hasMlbExperience: Boolean(badge?.hasMlbExperience),
      mlbDebutDate: badge?.mlbDebutDate ?? null,
      mlbDebutYear: badge?.mlbDebutYear ?? null,
      mlbOrg: badge?.mlbOrg ?? null,
      mlbOrgAbbrev: badge?.mlbOrgAbbrev ?? null,
    };
  };
  return {
    ...detail,
    boxscore: {
      away: {
        ...detail.boxscore.away,
        batting: detail.boxscore.away.batting.map(attach),
        pitching: detail.boxscore.away.pitching.map(attach),
      },
      home: {
        ...detail.boxscore.home,
        batting: detail.boxscore.home.batting.map(attach),
        pitching: detail.boxscore.home.pitching.map(attach),
      },
    },
  };
}

export async function buildMlbWatch(
  db: D1Database,
  mlb: MlbFetcher,
  season: string,
  teamId: number | null,
): Promise<MlbWatchResponse> {
  const teamIds = teamId != null ? [teamId] : LIDOM_TEAMS.map((t) => t.id);
  const players: MlbWatchPlayer[] = [];

  const rosters = await Promise.all(
    teamIds.map(async (id) => {
      try {
        const base = await cachedJson(db, `roster-enriched:${id}:${season}`, MLB_PEOPLE_TTL_SECONDS, async () => {
          const payload = await mlb(rosterPath(id, season));
          const normalized = normalizeRoster(id, season, payload);
          return enrichRosterWithMlbWatch(db, mlb, normalized);
        });
        return base;
      } catch {
        return null;
      }
    }),
  );

  for (const roster of rosters) {
    if (!roster) continue;
    const brand = teamById(roster.teamId);
    for (const group of roster.groups) {
      for (const player of group.players) {
        if (!player.hasMlbExperience) continue;
        players.push({
          ...player,
          teamId: roster.teamId,
          teamAbbreviation: brand?.abbreviation ?? roster.team.abbreviation,
          teamShortName: brand?.shortName ?? roster.team.shortName,
          teamColor: brand?.primaryColor ?? roster.team.primaryColor,
        });
      }
    }
  }

  players.sort((a, b) => {
    const ya = a.mlbDebutYear ?? 0;
    const yb = b.mlbDebutYear ?? 0;
    if (yb !== ya) return yb - ya;
    return a.fullName.localeCompare(b.fullName);
  });

  return {
    season,
    teamId,
    total: players.length,
    players,
  };
}
