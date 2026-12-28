import { useEffect } from "react";
import { isFinalGame, isLiveGame, visibleScore } from "../api";
import { DateStrip } from "../components/Sheets";
import { BaseDiamond } from "../components/BaseDiamond";
import { Crest } from "../components/Crest";
import { GameCard, StatusPill } from "../components/GameCard";
import { dateStrip, localTime, todayIso } from "../dates";
import type { L10n } from "../l10n";
import { teamColor, withAlpha } from "../teams";
import type { ScoreGame, StandingRow, Team } from "../types";

interface ScoresViewProps {
  l10n: L10n;
  selectedDate: string;
  games: ScoreGame[];
  records: Record<number, StandingRow>;
  loading: boolean;
  error: string | null;
  favoriteTeam: Team | null;
  onSelectDate: (date: string) => void;
  onOpenCalendar: () => void;
  onOpenGame: (gamePk: number) => void;
}

export function ScoresView({
  l10n,
  selectedDate,
  games,
  records,
  loading,
  error,
  favoriteTeam,
  onSelectDate,
  onOpenCalendar,
  onOpenGame,
}: ScoresViewProps) {
  const today = todayIso();
  const dates = dateStrip(selectedDate, today);
  const favoriteGame = favoriteTeam ? games.find((game) => game.away.id === favoriteTeam.id || game.home.id === favoriteTeam.id) : undefined;
  const glow = favoriteTeam ? teamColor(favoriteTeam.id, favoriteTeam.primaryColor) : "#7AA2FF";

  useEffect(() => {
    document.getElementById(`date-${selectedDate}`)?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [selectedDate, dates.length]);

  return (
    <div className="page">
      <div className="ambient" style={{ background: glow }} />
      <DateStrip
        dates={dates}
        selectedDate={selectedDate}
        l10n={l10n}
        onSelect={onSelectDate}
        onOpenCalendar={onOpenCalendar}
      />
      {favoriteGame && favoriteTeam ? (
        <FavoriteHero game={favoriteGame} favoriteTeam={favoriteTeam} records={records} l10n={l10n} onOpen={onOpenGame} />
      ) : null}
      {loading && games.length === 0 ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
      {games.map((game) => (
        <GameCard key={game.gamePk} game={game} records={records} l10n={l10n} onOpen={onOpenGame} />
      ))}
      {!loading && games.length === 0 ? (
        <div className="card empty">
          <div className="icon">☾</div>
          <h3>{l10n.noGamesScheduled}</h3>
          <p>{l10n.noGamesScheduledMessage}</p>
        </div>
      ) : null}
    </div>
  );
}

function FavoriteHero({
  game,
  favoriteTeam,
  records,
  l10n,
  onOpen,
}: {
  game: ScoreGame;
  favoriteTeam: Team;
  records: Record<number, StandingRow>;
  l10n: L10n;
  onOpen: (gamePk: number) => void;
}) {
  const color = teamColor(favoriteTeam.id, favoriteTeam.primaryColor);
  return (
    <button
      className="hero-card"
      style={{
        width: "100%",
        textAlign: "left",
        background: `linear-gradient(135deg, ${color}, ${withAlpha(color, 0.55)}, #0B0F17)`,
      }}
      onClick={() => onOpen(game.gamePk)}
    >
      <div className="hero-kicker">
        <span>{l10n.yourTeam}</span>
        {isLiveGame(game) ? (
          <StatusPill game={game} l10n={l10n} />
        ) : isFinalGame(game) ? (
          <span className="final-pill">{l10n.final}</span>
        ) : (
          <span className="time-pill">{localTime(game.startTime, l10n.language)}</span>
        )}
      </div>
      <div className="hero-match">
        <HeroTeam team={game.away} record={records[game.away.id]} score={visibleScore(game, game.away.score)} />
        <div className="hero-center">
          {isLiveGame(game) && game.linescore ? (
            <>
              <span>
                {(game.linescore.isTopInning ?? true) ? "▲" : "▼"} {game.linescore.currentInningOrdinal ?? ""}
              </span>
              <BaseDiamond
                onFirst={game.linescore.onFirst}
                onSecond={game.linescore.onSecond}
                onThird={game.linescore.onThird}
                outs={game.linescore.outs ?? 0}
                l10n={l10n}
              />
            </>
          ) : isFinalGame(game) ? (
            <strong>{l10n.final}</strong>
          ) : (
            <span>{countdown(game.startTime, l10n) ?? localTime(game.startTime, l10n.language)}</span>
          )}
        </div>
        <HeroTeam team={game.home} record={records[game.home.id]} score={visibleScore(game, game.home.score)} />
      </div>
    </button>
  );
}

function HeroTeam({ team, record, score }: { team: ScoreGame["away"]; record?: StandingRow; score: number | null }) {
  return (
    <div className="hero-team">
      <Crest teamId={team.id} name={team.name} size={54} />
      <div className="name">{team.shortName}</div>
      {record ? <div className="record">{record.wins}-{record.losses}</div> : null}
      <div className="score">{score ?? "–"}</div>
    </div>
  );
}

function countdown(iso: string, l10n: L10n): string | null {
  const start = new Date(iso).getTime();
  if (Number.isNaN(start)) return null;
  const interval = start - Date.now();
  if (interval <= 0) return null;
  const hours = Math.floor(interval / 3_600_000);
  const minutes = Math.floor((interval % 3_600_000) / 60_000);
  if (hours >= 24) return l10n.startsInDays(Math.floor(hours / 24));
  if (hours > 0) return l10n.startsInHoursMinutes(hours, minutes);
  return l10n.startsInMinutes(Math.max(minutes, 1));
}

function SkeletonCard() {
  return (
    <div className="card card-pad" style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div className="skeleton" style={{ width: 72, height: 18, borderRadius: 9 }} />
        <div className="skeleton" style={{ width: 54, height: 18, borderRadius: 9 }} />
      </div>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <div className="skeleton" style={{ width: 36, height: 36, borderRadius: 18 }} />
        <div className="skeleton" style={{ width: 110, height: 16 }} />
      </div>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <div className="skeleton" style={{ width: 36, height: 36, borderRadius: 18 }} />
        <div className="skeleton" style={{ width: 110, height: 16 }} />
      </div>
    </div>
  );
}
