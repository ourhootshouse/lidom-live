import { Fragment } from "react";
import { AdSlot } from "../components/AdSlot";
import { useEffect, useState } from "react";
import { fetchPickem, isFinalGame, isLiveGame, submitPick, visibleScore } from "../api";
import { DateStrip } from "../components/Sheets";
import { BaseDiamond } from "../components/BaseDiamond";
import { Crest } from "../components/Crest";
import { GameCard, StatusPill } from "../components/GameCard";
import { dateStrip, localTime, todayIso } from "../dates";
import type { L10n } from "../l10n";
import { teamColor, withAlpha } from "../teams";
import { getOrCreateDeviceId } from "../prefs";
import type { AuthUser, PickemLeaderboardEntry, PickemPick, PickemStats, ScoreGame, StandingRow, Team } from "../types";

interface ScoresViewProps {
  l10n: L10n;
  selectedDate: string;
  games: ScoreGame[];
  records: Record<number, StandingRow>;
  loading: boolean;
  error: string | null;
  favoriteTeam: Team | null;
  authUser: AuthUser | null;
  onOpenAuth: () => void;
  onSelectDate: (date: string) => void;
  onOpenCalendar: () => void;
  onOpenGame: (gamePk: number) => void;
  gameOpen?: boolean;
}

export function ScoresView({
  l10n,
  selectedDate,
  games,
  records,
  loading,
  error,
  favoriteTeam,
  authUser,
  onOpenAuth,
  onSelectDate,
  onOpenCalendar,
  onOpenGame,
  gameOpen = false,
}: ScoresViewProps) {
  const today = todayIso();
  const dates = dateStrip(selectedDate, today);
  const favoriteGame = favoriteTeam ? games.find((game) => game.away.id === favoriteTeam.id || game.home.id === favoriteTeam.id) : undefined;
  const glow = favoriteTeam ? teamColor(favoriteTeam.id, favoriteTeam.primaryColor) : "#7AA2FF";
  const [pickemOpen, setPickemOpen] = useState(false);
  const [picksByGame, setPicksByGame] = useState<Record<number, PickemPick>>({});
  const [pickStats, setPickStats] = useState<PickemStats>({ wins: 0, losses: 0, pending: 0, winPct: 0, streak: 0 });
  const [leaderboard, setLeaderboard] = useState<PickemLeaderboardEntry[]>([]);
  const [pickError, setPickError] = useState<string | null>(null);

  useEffect(() => {
    document.getElementById(`date-${selectedDate}`)?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [selectedDate, dates.length]);

  useEffect(() => {
    let cancelled = false;
    const deviceId = getOrCreateDeviceId();
    fetchPickem(selectedDate, deviceId)
      .then((res) => {
        if (cancelled) return;
        const map: Record<number, PickemPick> = {};
        for (const p of res.picks) map[p.gamePk] = p;
        setPicksByGame(map);
        setPickStats(res.stats);
        setLeaderboard(res.leaderboard);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedDate, authUser?.id]);

  async function handlePick(game: ScoreGame, teamId: number) {
    if (isLiveGame(game) || isFinalGame(game)) return;
    if (!authUser) {
      onOpenAuth();
      return;
    }
    setPickError(null);
    try {
      const res = await submitPick({
        gamePk: game.gamePk,
        gameDate: selectedDate,
        pickedTeamId: teamId,
      });
      setPicksByGame((prev) => ({ ...prev, [game.gamePk]: res.pick }));
      setPickStats(res.stats);
    } catch (err) {
      setPickError(err instanceof Error ? err.message : "Error");
    }
  }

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
      <button type="button" className="pickem-banner" onClick={() => setPickemOpen((v) => !v)}>
        <div className="pickem-icon">{pickStats.streak > 0 ? "🔥" : "🏆"}</div>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <strong>{l10n.pickemTitle}</strong>
            {pickStats.streak > 0 ? <span className="streak-pill">🔥 {pickStats.streak}</span> : null}
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            {pickStats.wins}-{pickStats.losses} · {Object.keys(picksByGame).length}/{games.length} {l10n.pickWinner.toLowerCase()}
          </div>
        </div>
        <span className="faint" style={{ fontWeight: 800 }}>{pickemOpen ? "▲" : "▼"}</span>
      </button>
      {pickemOpen ? (
        <div className="pickem-panel">
          <div className="pickem-stats-grid">
            <div className="pickem-stat-box">
              <div className="faint" style={{ fontSize: 10, fontWeight: 800 }}>W-L</div>
              <strong>{pickStats.wins}-{pickStats.losses}</strong>
            </div>
            <div className="pickem-stat-box">
              <div className="faint" style={{ fontSize: 10, fontWeight: 800 }}>{l10n.streakLabel.toUpperCase()}</div>
              <strong>{pickStats.streak > 0 ? `🔥 ${pickStats.streak}` : "0"}</strong>
            </div>
            <div className="pickem-stat-box">
              <div className="faint" style={{ fontSize: 10, fontWeight: 800 }}>PCT</div>
              <strong>.{String(Math.round(pickStats.winPct * 1000)).padStart(3, "0")}</strong>
            </div>
          </div>
          {authUser ? (
            <a href="#/settings" className="nickname-link">
              <span className="muted" style={{ fontSize: 12 }}>
                {l10n.playingAs} <strong style={{ color: "var(--text)" }}>@{authUser.username}</strong>
              </span>
              <span className="faint" style={{ fontSize: 12 }}>{l10n.editNickname} ›</span>
            </a>
          ) : (
            <button type="button" className="primary-btn" onClick={onOpenAuth}>
              {l10n.signInToPick}
            </button>
          )}
          {pickError ? <p className="error" style={{ margin: 0 }}>{pickError}</p> : null}
          <div>
            <div className="group-label" style={{ marginBottom: 6 }}>{l10n.leaderboardTitle.toUpperCase()}</div>
            {leaderboard.length === 0 ? (
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>{l10n.noLeaderboardYet}</p>
            ) : (
              <div style={{ display: "grid", gap: 6 }}>
                {leaderboard.map((row) => (
                  <div key={row.rank} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                    <span style={{ width: 26, fontWeight: 900, color: row.rank <= 3 ? "#f5b700" : "var(--muted)" }}>#{row.rank}</span>
                    <span style={{ flex: 1, fontWeight: 650 }}>{row.nickname}</span>
                    {row.streak > 0 ? <span style={{ color: "#f5b700", fontSize: 12, fontWeight: 800 }}>🔥{row.streak}</span> : null}
                    <strong>{row.wins}-{row.losses}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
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
      {games.map((game, index) => {
        const pick = picksByGame[game.gamePk];
        return (
          <Fragment key={game.gamePk}>
          <GameCard
            game={game}
            records={records}
            l10n={l10n}
            onOpen={onOpenGame}
            pickedTeamId={pick?.pickedTeamId ?? null}
            pickResult={pick?.result ?? null}
            onPickTeam={handlePick}
          />
          {index === Math.min(2, games.length - 1) && !gameOpen ? <AdSlot placement="scores" language={l10n.language} /> : null}
          </Fragment>
        );
      })}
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
