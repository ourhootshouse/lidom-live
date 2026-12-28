import type { L10n } from "../l10n";
import type { NarrationState } from "../narration";

interface NarrationMiniPlayerProps {
  narration: NarrationState;
  l10n: L10n;
  onOpenGame: (gamePk: number) => void;
}

export function NarrationMiniPlayer({ narration, l10n, onOpenGame }: NarrationMiniPlayerProps) {
  if (!narration.isRunning || !narration.activeDetail) return null;
  const detail = narration.activeDetail;
  const awayScore = detail.away.score ?? detail.linescore?.away.runs ?? 0;
  const homeScore = detail.home.score ?? detail.linescore?.home.runs ?? 0;

  return (
    <div className="narration-mini-player" role="region" aria-label={l10n.audioNarration}>
      <button
        type="button"
        className="narration-mini-open"
        onClick={() => onOpenGame(detail.gamePk)}
      >
        <i className="audio-live-dot" aria-hidden="true" />
        <span className="narration-mini-matchup">
          {detail.away.abbreviation} {awayScore} – {detail.home.abbreviation} {homeScore}
        </span>
        <span className="narration-mini-sub">{l10n.audioNarrationLiveShort}</span>
      </button>
      <button
        type="button"
        className="narration-mini-stop"
        onClick={narration.stop}
        aria-label={l10n.audioStop}
      >
        ■ {l10n.audioStop}
      </button>
    </div>
  );
}
