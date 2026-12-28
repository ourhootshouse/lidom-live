import { useEffect, useState } from "react";
import { isFinalGame } from "../api";
import type { L10n } from "../l10n";
import type { NarrationState } from "../narration";
import type { AudioSource } from "../prefs";
import { radioOutletsForTeam, type TeamRadioOutlet } from "../radioStations";
import type { GameDetail } from "../types";
import { Crest } from "./Crest";

interface GameAudioBarProps {
  detail: GameDetail;
  l10n: L10n;
  defaultSource: AudioSource;
  narration: NarrationState;
}

export function GameAudioBar({ detail, l10n, defaultSource, narration }: GameAudioBarProps) {
  const isFinal = isFinalGame(detail);
  const [source, setSource] = useState<AudioSource>(isFinal ? "radio" : defaultSource);
  const [radioExpanded, setRadioExpanded] = useState<boolean>(!isFinal && defaultSource === "radio");

  useEffect(() => {
    setSource(isFinal ? "radio" : defaultSource);
    setRadioExpanded(!isFinal && defaultSource === "radio");
  }, [detail.gamePk, defaultSource, isFinal]);

  const isThisGameNarrating = narration.isRunning && narration.activeGamePk === detail.gamePk;
  const awayOutlets = radioOutletsForTeam(detail.away.id);
  const homeOutlets = radioOutletsForTeam(detail.home.id);

  const handleToggleNarration = () => {
    if (isThisGameNarrating) {
      narration.stop();
    } else {
      setSource("narration");
      narration.start(detail);
    }
  };

  if (isFinal) {
    return (
      <section className="audio-bar" aria-label={l10n.audioRadio}>
        <div className="audio-bar-top">
          <div className="audio-bar-title">
            <span className="audio-icon" aria-hidden="true">🔊</span>
            <span>{l10n.audioRadioHubTitle}</span>
          </div>
          <button
            type="button"
            className="audio-expand-btn"
            onClick={() => setRadioExpanded((v) => !v)}
          >
            {radioExpanded ? l10n.audioHideRadio : l10n.audioShowRadio}
          </button>
        </div>
        {radioExpanded ? (
          <RadioPanel
            detail={detail}
            l10n={l10n}
            awayOutlets={awayOutlets}
            homeOutlets={homeOutlets}
          />
        ) : null}
      </section>
    );
  }

  return (
    <section className="audio-bar" aria-label={l10n.audioBarLabel}>
      <div className="audio-bar-top">
        {source === "narration" ? (
          <button
            type="button"
            className={`audio-play-btn${isThisGameNarrating ? " active" : ""}`}
            onClick={handleToggleNarration}
            disabled={!narration.supported}
          >
            <span aria-hidden="true">{isThisGameNarrating ? "■" : "🔊"}</span>
            <span>{isThisGameNarrating ? l10n.audioStop : l10n.audioPlayLive}</span>
          </button>
        ) : (
          <div className="audio-bar-title">
            <span className="audio-icon" aria-hidden="true">📻</span>
            <span>{l10n.audioRadioHubTitle}</span>
          </div>
        )}

        <div className="audio-seg" role="tablist" aria-label={l10n.audioSourceLabel}>
          <button
            type="button"
            role="tab"
            aria-selected={source === "narration"}
            className={source === "narration" ? "active" : ""}
            onClick={() => setSource("narration")}
          >
            {l10n.audioNarration}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={source === "radio"}
            className={source === "radio" ? "active" : ""}
            onClick={() => {
              setSource("radio");
              setRadioExpanded(true);
            }}
          >
            {l10n.audioRadio}
          </button>
        </div>
      </div>

      {source === "narration" ? (
        <div className="audio-status">
          {!narration.supported ? (
            <span className="audio-status-warn">{l10n.audioUnsupportedWeb}</span>
          ) : isThisGameNarrating ? (
            <span className="audio-status-live">
              <i className="audio-live-dot" aria-hidden="true" />
              <span className="audio-status-text">
                {narration.lastLine || l10n.audioListening}
              </span>
            </span>
          ) : (
            <span className="audio-status-hint">{l10n.audioNarrationHint}</span>
          )}
        </div>
      ) : (
        <RadioPanel
          detail={detail}
          l10n={l10n}
          awayOutlets={awayOutlets}
          homeOutlets={homeOutlets}
        />
      )}
    </section>
  );
}

function RadioPanel({
  detail,
  l10n,
  awayOutlets,
  homeOutlets,
}: {
  detail: GameDetail;
  l10n: L10n;
  awayOutlets: TeamRadioOutlet[];
  homeOutlets: TeamRadioOutlet[];
}) {
  return (
    <div className="audio-radio-panel">
      <TeamRadioGroup
        teamId={detail.away.id}
        teamName={detail.away.shortName}
        tag={l10n.awayLabel}
        outlets={awayOutlets}
        l10n={l10n}
      />
      <TeamRadioGroup
        teamId={detail.home.id}
        teamName={detail.home.shortName}
        tag={l10n.homeLabel}
        outlets={homeOutlets}
        l10n={l10n}
      />
      <p className="audio-official-note">{l10n.audioOfficialNote}</p>
    </div>
  );
}

function TeamRadioGroup({
  teamId,
  teamName,
  tag,
  outlets,
  l10n,
}: {
  teamId: number;
  teamName: string;
  tag: string;
  outlets: TeamRadioOutlet[];
  l10n: L10n;
}) {
  if (!outlets.length) return null;
  return (
    <div className="audio-team-group">
      <div className="audio-team-header">
        <Crest teamId={teamId} name={teamName} size={20} />
        <span className="audio-team-name">{teamName}</span>
        <span className="audio-team-tag">{tag}</span>
      </div>
      <div className="audio-outlet-list">
        {outlets.map((outlet) => (
          <div key={outlet.id} className="audio-outlet-row">
            <div className="audio-outlet-info">
              <span className="audio-outlet-name">{outlet.name}</span>
              <span className="audio-outlet-meta">
                {outlet.frequency ? `${outlet.frequency} · ` : ""}
                {l10n.language === "es" ? outlet.regionEs : outlet.regionEn}
              </span>
            </div>
            {outlet.url ? (
              <a
                className={`audio-listen-btn${outlet.kind === "youtube" ? " yt" : ""}`}
                href={outlet.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {outlet.kind === "youtube" ? "▶ " : "🔊 "}
                {l10n.audioListenLive}
              </a>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
