import { AdSlot } from "../components/AdSlot";
import { useMemo, useState } from "react";
import { isFinalGame } from "../api";
import { mediumDate } from "../dates";
import { Crest } from "../components/Crest";
import { GameCard } from "../components/GameCard";
import type { L10n } from "../l10n";
import { teamColor } from "../teams";
import type { RosterGroup, RosterPlayer, ScoreGame, Team } from "../types";

type PositionFilter = "all" | "pitchers" | "catchers" | "infielders" | "outfielders";

interface TeamDetailViewProps {
  l10n: L10n;
  team: Team;
  record: string;
  games: ScoreGame[];
  groups: RosterGroup[];
  loading: boolean;
  error: string | null;
  favorite: boolean;
  onBack: () => void;
  onFavorite: () => void;
  onOpenGame: (gamePk: number) => void;
  onOpenNews?: () => void;
  gameOpen?: boolean;
}

export function TeamDetailView({
  l10n,
  team,
  record,
  games,
  groups,
  loading,
  error,
  favorite,
  onBack,
  onFavorite,
  onOpenGame,
  onOpenNews,
  gameOpen = false,
}: TeamDetailViewProps) {
  const [tab, setTab] = useState<"roster" | "schedule">("roster");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<PositionFilter>("all");
  const [mlbOnly, setMlbOnly] = useState(false);
  const color = teamColor(team.id, team.primaryColor);
  const upcoming = games.filter((game) => !isFinalGame(game));
  const recent = [...games.filter((game) => isFinalGame(game))].reverse();

  const mlbCount = useMemo(
    () => groups.reduce((sum, g) => sum + g.players.filter((p) => p.hasMlbExperience).length, 0),
    [groups],
  );

  const filteredGroups = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    return groups
      .map((group) => ({
        ...group,
        players: group.players.filter(
          (player) =>
            matchesPosition(player, filter) &&
            (!mlbOnly || Boolean(player.hasMlbExperience)) &&
            (!trimmed || player.fullName.toLowerCase().includes(trimmed)),
        ),
      }))
      .filter((group) => group.players.length > 0);
  }, [groups, query, filter, mlbOnly]);

  return (
    <div className="page">
      <button className="today-btn" onClick={onBack}>
        ← {l10n.back}
      </button>
      <div className="team-hero" style={{ background: `linear-gradient(135deg, ${color}, ${color}b3, #0B0F17)` }}>
        <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
          <Crest teamId={team.id} name={team.name} size={64} />
          <div style={{ flex: 1 }}>
            <h2 style={{ margin: 0 }}>{team.name}</h2>
            <p style={{ margin: "4px 0", color: "rgba(255,255,255,0.78)" }}>{team.stadium ?? team.locationName ?? ""}</p>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 6 }}>
              <strong>{record}</strong>
              {onOpenNews ? (
                <button className="team-news-btn" onClick={onOpenNews}>
                  {l10n.teamNewsButton} →
                </button>
              ) : null}
            </div>
          </div>
          <button className="icon-btn" onClick={onFavorite} aria-label={l10n.favoriteTeam} style={{ background: "rgba(255,255,255,0.14)" }}>
            {favorite ? "★" : "☆"}
          </button>
        </div>
      </div>
      <div className="segmented">
        <button className={tab === "roster" ? "active" : ""} onClick={() => setTab("roster")}>
          {l10n.roster}
        </button>
        <button className={tab === "schedule" ? "active" : ""} onClick={() => setTab("schedule")}>
          {l10n.schedule}
        </button>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {tab === "roster" ? (
        <>
          <input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={l10n.searchPlayers} />
          <div className="filter-row">
            {(
              [
                ["all", l10n.all],
                ["pitchers", l10n.pitchers],
                ["catchers", l10n.catchers],
                ["infielders", l10n.infield],
                ["outfielders", l10n.outfield],
              ] as const
            ).map(([id, label]) => (
              <button key={id} className={`filter-pill${filter === id ? " active" : ""}`} onClick={() => setFilter(id)}>
                {label}
              </button>
            ))}
          </div>
          <div className="mlb-filter-row">
            <button type="button" className={`mlb-toggle${mlbOnly ? " active" : ""}`} onClick={() => setMlbOnly((v) => !v)}>
              {mlbOnly ? "★ " : "☆ "}
              {l10n.mlbOnlyFilter}
            </button>
            {mlbCount > 0 ? <span className="muted" style={{ fontSize: 12, fontWeight: 650 }}>{l10n.mlbPlayersCount(mlbCount)}</span> : null}
          </div>
          {loading && filteredGroups.length === 0
            ? Array.from({ length: 6 }, (_, index) => <div key={index} className="skeleton" style={{ height: 56, borderRadius: 16 }} />)
            : null}
          {filteredGroups.map((group) => (
            <section key={group.name} style={{ display: "grid", gap: 8 }}>
              <div className="group-label">{l10n.rosterGroup(group.name).toUpperCase()}</div>
              {group.players.map((player) => (
                <div key={player.id} className="player-row">
                  <span className="jersey">{player.jerseyNumber || "—"}</span>
                  <span style={{ flex: 1 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <strong>{player.fullName}</strong>
                      {player.hasMlbExperience ? (
                        <span className="mlb-badge">
                          {player.mlbDebutYear ? `MLB '${String(player.mlbDebutYear).slice(-2)}` : "MLB"}
                        </span>
                      ) : null}
                    </span>
                    <span className="muted" style={{ fontSize: 12 }}>
                      {l10n.positionName(player.positionName)}
                      {player.status ? ` · ${l10n.playerStatus(player.status)}` : ""}
                      {player.hasMlbExperience && player.mlbOrg ? (
                        <span className="mlb-org"> · {player.mlbOrg}</span>
                      ) : null}
                    </span>
                  </span>
                  <span className="muted" style={{ fontWeight: 850, fontSize: 12 }}>
                    {player.position}
                  </span>
                </div>
              ))}
            </section>
          ))}
          {!loading && filteredGroups.length === 0 ? (
            <div className="card empty">
              <div className="icon">☺</div>
              <h3>{l10n.noPlayersInFilter}</h3>
              <p>{l10n.noPlayersInFilterMessage}</p>
            </div>
          ) : null}
        </>
      ) : (
        <>
          {upcoming.length > 0 ? <div className="group-label">{l10n.upcoming}</div> : null}
          {groupByDate(upcoming).map(([date, dateGames]) => (
            <section key={`up-${date}`} style={{ display: "grid", gap: 10 }}>
              <div className="date-group">{mediumDate(date, l10n.language).toUpperCase()}</div>
              {dateGames.map((game) => (
                <GameCard key={game.gamePk} game={game} l10n={l10n} onOpen={onOpenGame} />
              ))}
            </section>
          ))}
          {recent.length > 0 ? <div className="group-label">{l10n.recent}</div> : null}
          {groupByDate(recent).map(([date, dateGames]) => (
            <section key={`re-${date}`} style={{ display: "grid", gap: 10 }}>
              <div className="date-group">{mediumDate(date, l10n.language).toUpperCase()}</div>
              {dateGames.map((game) => (
                <GameCard key={game.gamePk} game={game} l10n={l10n} onOpen={onOpenGame} />
              ))}
            </section>
          ))}
          {!loading && games.length === 0 ? (
            <div className="card empty">
              <div className="icon">📅</div>
              <h3>{l10n.noGamesInWindow}</h3>
              <p>{l10n.noGamesInWindowSeriesMessage}</p>
            </div>
          ) : null}
        </>
      )}
      {!loading && !error && !gameOpen ? <AdSlot placement="teamDetail" language={l10n.language} /> : null}
    </div>
  );
}

function groupByDate(games: ScoreGame[]): Array<[string, ScoreGame[]]> {
  const dates: string[] = [];
  for (const game of games) {
    if (!dates.includes(game.officialDate)) dates.push(game.officialDate);
  }
  return dates.map((date) => [date, games.filter((game) => game.officialDate === date)]);
}

function matchesPosition(player: RosterPlayer, filter: PositionFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "pitchers":
      return player.group === "Pitchers" || player.positionType === "Pitcher" || player.position === "P";
    case "catchers":
      return player.group === "Catchers" || player.positionType === "Catcher" || player.position === "C";
    case "infielders":
      return player.group === "Infielders" || player.positionType === "Infielder";
    case "outfielders":
      return player.group === "Outfielders" || player.positionType === "Outfielder";
  }
}
