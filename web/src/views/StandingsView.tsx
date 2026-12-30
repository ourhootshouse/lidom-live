import { AdSlot } from "../components/AdSlot";
import type { L10n } from "../l10n";
import { teamColor, withAlpha } from "../teams";
import type { StandingRow } from "../types";
import { Crest } from "../components/Crest";

interface StandingsViewProps {
  l10n: L10n;
  segment: "regular" | "roundRobin";
  rows: StandingRow[];
  loading: boolean;
  error: string | null;
  favoriteTeamId: number | null;
  onSegment: (segment: "regular" | "roundRobin") => void;
  gameOpen?: boolean;
}

export function StandingsView({ l10n, segment, rows, loading, error, favoriteTeamId, onSegment, gameOpen = false }: StandingsViewProps) {
  const cutoff = segment === "regular" ? 4 : 2;
  return (
    <div className="page">
      <h1 className="page-title">{l10n.tabStandings}</h1>
      <div className="segmented">
        <button className={segment === "regular" ? "active" : ""} onClick={() => onSegment("regular")}>
          {l10n.regularSeason}
        </button>
        <button className={segment === "roundRobin" ? "active" : ""} onClick={() => onSegment("roundRobin")}>
          {l10n.roundRobin}
        </button>
      </div>
      {loading && rows.length === 0
        ? Array.from({ length: 6 }, (_, index) => <div key={index} className="skeleton" style={{ height: 58, borderRadius: 16 }} />)
        : null}
      {error ? <p className="error">{error}</p> : null}
      {rows.length > 0 ? (
        <div className="card standings">
          <div className="standings-head">
            <span>#</span>
            <span>{l10n.teamHeader}</span>
            <span>{l10n.winsAbbr}</span>
            <span>{l10n.lossesAbbr}</span>
            <span>{l10n.pctAbbr}</span>
            <span>{l10n.gamesBackAbbr}</span>
            <span>{l10n.lastTenAbbr}</span>
            <span>{l10n.streakAbbr}</span>
          </div>
          {rows.map((row, index) => {
            const favorite = row.teamId === favoriteTeamId;
            const color = teamColor(row.teamId);
            return (
              <div key={row.teamId}>
                <div className="standings-row" style={favorite ? { background: withAlpha(color, 0.16) } : undefined}>
                  <span className="muted">{row.rank}</span>
                  <div className="standings-team">
                    <Crest teamId={row.teamId} name={row.name} size={28} />
                    <span>
                      <strong style={{ fontWeight: favorite ? 850 : 650 }}>{row.shortName}</strong>
                      <small className={row.runDifferential >= 0 ? "diff-pos" : "diff-neg"}>{l10n.diffText(row.runDifferential)}</small>
                    </span>
                  </div>
                  <span>{row.wins}</span>
                  <span>{row.losses}</span>
                  <span>{row.pct}</span>
                  <span>{row.gamesBack}</span>
                  <span>{row.lastTen}</span>
                  <span className={row.streak.startsWith("W") ? "diff-pos" : row.streak.startsWith("L") ? "diff-neg" : "muted"}>
                    {l10n.localizedStreak(row.streak)}
                  </span>
                </div>
                {row.rank === cutoff && index < rows.length - 1 ? (
                  <div className="playoff-line">
                    <i />
                    {segment === "regular" ? l10n.playoffCut.toUpperCase() : l10n.finalLine}
                    <i />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
      {rows.length > 0 && !gameOpen ? <AdSlot placement="standings" language={l10n.language} /> : null}
      {!loading && rows.length === 0 ? (
        <div className="card empty">
          <div className="icon">#</div>
          <h3>{segment === "roundRobin" ? l10n.roundRobinNotStarted : l10n.noStandingsYet}</h3>
          <p>{segment === "roundRobin" ? l10n.roundRobinNotStartedMessage : l10n.noStandingsYetMessage}</p>
        </div>
      ) : null}
    </div>
  );
}
