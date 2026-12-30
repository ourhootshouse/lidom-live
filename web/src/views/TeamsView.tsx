import { AdSlot } from "../components/AdSlot";
import { Crest } from "../components/Crest";
import type { L10n } from "../l10n";
import { teamColor, withAlpha } from "../teams";
import type { StandingRow, Team } from "../types";

interface TeamsViewProps {
  l10n: L10n;
  teams: Team[];
  records: Record<number, StandingRow>;
  loading: boolean;
  error: string | null;
  favoriteTeamId: number | null;
  onOpenTeam: (teamId: number) => void;
  onFavorite: (teamId: number) => void;
  gameOpen?: boolean;
}

export function TeamsView({ l10n, teams, records, loading, error, favoriteTeamId, onOpenTeam, onFavorite, gameOpen = false }: TeamsViewProps) {
  return (
    <div className="page">
      <h1 className="page-title">{l10n.tabTeams}</h1>
      <p className="page-sub">{l10n.teamsSubtitle}</p>
      {loading && teams.length === 0 ? (
        <div className="teams-grid">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="skeleton" style={{ height: 150, borderRadius: 22 }} />
          ))}
        </div>
      ) : (
        <div className="teams-grid">
          {teams.map((team) => {
            const color = teamColor(team.id, team.primaryColor);
            const favorite = favoriteTeamId === team.id;
            const record = records[team.id];
            return (
              <div
                key={team.id}
                className="team-card"
                style={{
                  background: `linear-gradient(135deg, ${withAlpha(color, 0.28)}, var(--card))`,
                  borderColor: favorite ? withAlpha(color, 0.7) : undefined,
                }}
              >
                <button style={{ all: "unset", cursor: "pointer", display: "grid", gap: 14 }} onClick={() => onOpenTeam(team.id)}>
                  <Crest teamId={team.id} name={team.name} size={46} />
                  <div>
                    <h3>{team.shortName}</h3>
                    <p>{team.locationName ?? team.name}</p>
                  </div>
                  <div className="record-lg">{record ? `${record.wins}-${record.losses}` : "—"}</div>
                </button>
                <button
                  className={`star${favorite ? " on" : ""}`}
                  onClick={() => onFavorite(team.id)}
                  aria-label={l10n.favoriteTeam}
                >
                  {favorite ? "★" : "☆"}
                </button>
              </div>
            );
          })}
        </div>
      )}
      {error ? <p className="error">{error}</p> : null}
      {teams.length > 0 && !gameOpen ? <AdSlot placement="teams" language={l10n.language} /> : null}
    </div>
  );
}
