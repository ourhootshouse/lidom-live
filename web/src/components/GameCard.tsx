import { hasStarted, isFinalGame, isLiveGame, visibleScore, winnerIsAway } from "../api";
import { localTime } from "../dates";
import type { L10n } from "../l10n";
import type { ScoreGame, StandingRow } from "../types";
import { BaseDiamond } from "./BaseDiamond";
import { Crest } from "./Crest";

interface GameCardProps {
  game: ScoreGame;
  records?: Record<number, StandingRow>;
  l10n: L10n;
  onOpen: (gamePk: number) => void;
  pickedTeamId?: number | null;
  pickResult?: "win" | "loss" | null;
  onPickTeam?: (game: ScoreGame, teamId: number) => void;
}

export function StatusPill({
  game,
  l10n,
}: {
  game: { abstractState: string; startTime?: string | null };
  l10n: L10n;
}) {
  if (isLiveGame(game)) {
    return (
      <span className="live-pill" aria-label={l10n.liveAccessibility}>
        <span className="pulse" />
        {l10n.live}
      </span>
    );
  }
  if (isFinalGame(game)) return <span className="final-pill">{l10n.final}</span>;
  return <span className="time-pill">{game.startTime ? localTime(game.startTime, l10n.language) : ""}</span>;
}

export function GameCard({ game, records = {}, l10n, onOpen, pickedTeamId, pickResult, onPickTeam }: GameCardProps) {
  const winnerAway = winnerIsAway(game);
  const canPick = !isLiveGame(game) && !isFinalGame(game) && !!onPickTeam;
  return (
    <div className="game-card" role="button" tabIndex={0} onClick={() => onOpen(game.gamePk)} onKeyDown={(e) => e.key === "Enter" && onOpen(game.gamePk)}>
      <div className="game-card-top">
        <span className="badge">{l10n.gameTypeLabel(game.gameTypeLabel).toUpperCase()}</span>
        <div className="game-card-top" style={{ marginLeft: "auto" }}>
          {isLiveGame(game) && game.linescore ? (
            <>
              <span className="live-text">
                {(game.linescore.isTopInning ?? true) ? "▲" : "▼"} {game.linescore.currentInningOrdinal ?? game.linescore.currentInning ?? ""}
              </span>
              <BaseDiamond
                onFirst={game.linescore.onFirst}
                onSecond={game.linescore.onSecond}
                onThird={game.linescore.onThird}
                outs={game.linescore.outs ?? 0}
                l10n={l10n}
              />
            </>
          ) : null}
          <StatusPill game={game} l10n={l10n} />
        </div>
      </div>
      <TeamLine
        team={game.away}
        record={records[game.away.id]}
        winner={winnerAway === true}
        loser={winnerAway === false}
        score={visibleScore(game, game.away.score)}
      />
      <TeamLine
        team={game.home}
        record={records[game.home.id]}
        winner={winnerAway === false}
        loser={winnerAway === true}
        score={visibleScore(game, game.home.score)}
      />
      <div className="game-card-foot">
        {hasStarted(game) && game.linescore ? (
          <span className="muted" style={{ fontSize: 12, fontWeight: 650 }}>
            {l10n.runsAbbr} {game.linescore.away.runs}-{game.linescore.home.runs} · {l10n.hitsAbbr} {game.linescore.away.hits}-
            {game.linescore.home.hits} · {l10n.errorsAbbr} {game.linescore.away.errors}-{game.linescore.home.errors}
          </span>
        ) : (
          <span className="muted" style={{ fontSize: 12 }}>
            {game.venue ?? ""}
          </span>
        )}
        <span style={{ marginLeft: "auto" }} />
        {!isLiveGame(game) && !isFinalGame(game) ? (
          <span className="faint" style={{ fontSize: 12 }}>
            {probableName(game, l10n)}
          </span>
        ) : null}
      </div>
      {canPick ? (
        <div className="inline-pick-row" onClick={(e) => e.stopPropagation()}>
          <span className="faint" style={{ fontSize: 10, fontWeight: 900, textTransform: "uppercase" }}>
            {l10n.pickWinner}
          </span>
          <button
            type="button"
            className={`pick-chip${pickedTeamId === game.away.id ? " selected" : ""}`}
            onClick={() => onPickTeam?.(game, game.away.id)}
          >
            {pickedTeamId === game.away.id ? "✓ " : ""}
            {game.away.abbreviation}
          </button>
          <button
            type="button"
            className={`pick-chip${pickedTeamId === game.home.id ? " selected" : ""}`}
            onClick={() => onPickTeam?.(game, game.home.id)}
          >
            {pickedTeamId === game.home.id ? "✓ " : ""}
            {game.home.abbreviation}
          </button>
        </div>
      ) : pickedTeamId ? (
        <div className="inline-pick-row">
          <span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>
            {l10n.pickWinner}: {pickedTeamId === game.away.id ? game.away.abbreviation : game.home.abbreviation}
          </span>
          {pickResult ? (
            <span className={pickResult === "win" ? "pick-result-win" : "pick-result-loss"}>
              {pickResult === "win" ? l10n.pickWin : l10n.pickLoss}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function probableName(game: ScoreGame, l10n: L10n): string {
  const pitcher = game.home.probablePitcher ?? game.away.probablePitcher;
  if (!pitcher) return "";
  return pitcher.fullName === "TBD" ? l10n.tbd : pitcher.fullName;
}

function TeamLine({
  team,
  record,
  winner,
  loser,
  score,
}: {
  team: ScoreGame["away"];
  record?: StandingRow;
  winner: boolean;
  loser: boolean;
  score: number | null;
}) {
  return (
    <div className="team-line">
      <Crest teamId={team.id} name={team.name} size={36} />
      <div className="meta">
        <div className={`name${loser ? " loss" : ""}`}>{team.shortName}</div>
        {record ? <div className="record">{record.wins}-{record.losses}</div> : null}
      </div>
      <div className={`score${loser ? " loss" : winner ? "" : score == null ? " faint" : ""}`}>
        {score ?? "–"}
      </div>
    </div>
  );
}
