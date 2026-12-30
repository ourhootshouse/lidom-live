import { AdSlot } from "../components/AdSlot";
import { GameCard } from "../components/GameCard";
import { mediumDate } from "../dates";
import type { L10n } from "../l10n";
import type { ScoreGame, Team } from "../types";
import { Crest } from "../components/Crest";

interface ScheduleViewProps {
  l10n: L10n;
  teams: Team[];
  games: ScoreGame[];
  loading: boolean;
  error: string | null;
  filterTeamId: number | "all" | "mine";
  favoriteTeamId: number | null;
  onFilter: (value: number | "all" | "mine") => void;
  onOpenGame: (gamePk: number) => void;
  gameOpen?: boolean;
}

export function ScheduleView({
  l10n,
  teams,
  games,
  loading,
  error,
  filterTeamId,
  favoriteTeamId,
  onFilter,
  onOpenGame,
  gameOpen = false,
}: ScheduleViewProps) {
  const dates: string[] = [];
  for (const game of games) {
    if (!dates.includes(game.officialDate)) dates.push(game.officialDate);
  }

  return (
    <div className="page">
      <h1 className="page-title">{l10n.tabSchedule}</h1>
      <div className="segmented">
        <button className={filterTeamId === "mine" ? "active" : ""} onClick={() => onFilter("mine")} disabled={!favoriteTeamId}>
          {l10n.myTeam}
        </button>
        <button className={filterTeamId === "all" ? "active" : ""} onClick={() => onFilter("all")}>
          {l10n.allTeams}
        </button>
      </div>
      <div className="filter-row">
        {teams.map((team) => (
          <button
            key={team.id}
            className={`filter-pill${filterTeamId === team.id ? " active" : ""}`}
            onClick={() => onFilter(team.id)}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Crest teamId={team.id} name={team.name} size={16} />
              {team.shortName}
            </span>
          </button>
        ))}
      </div>
      {loading && games.length === 0 ? <p className="muted">{l10n.refresh}…</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {dates.map((date, index) => (
        <section key={date} style={{ display: "grid", gap: 10 }}>
          <div className="date-group">{mediumDate(date, l10n.language).toUpperCase()}</div>
          {games
            .filter((game) => game.officialDate === date)
            .map((game) => (
              <GameCard key={game.gamePk} game={game} l10n={l10n} onOpen={onOpenGame} />
            ))}
          {index === Math.floor((dates.length - 1) / 2) && !gameOpen ? <AdSlot placement="schedule" language={l10n.language} /> : null}
        </section>
      ))}
      {!loading && games.length === 0 ? (
        <div className="card empty">
          <div className="icon">📅</div>
          <h3>{l10n.noGamesInWindow}</h3>
          <p>{filterTeamId === "mine" ? l10n.noGamesInWindowTeamMessage : l10n.noGamesInWindowLeagueMessage}</p>
        </div>
      ) : null}
    </div>
  );
}
