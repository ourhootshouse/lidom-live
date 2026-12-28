import { useState } from "react";
import { Crest } from "../components/Crest";
import type { L10n } from "../l10n";
import { contrastingForeground, teamColor, withAlpha } from "../teams";
import type { Language, Team } from "../types";

interface OnboardingViewProps {
  teams: Team[];
  l10n: L10n;
  language: Language;
  onLanguage: (language: Language) => void;
  onPick: (team: Team) => void;
  onSkip: () => void;
}

export function OnboardingView({ teams, l10n, language, onLanguage, onPick, onSkip }: OnboardingViewProps) {
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const selected = teams.find((team) => team.id === selectedTeamId) ?? null;
  const color = selected ? teamColor(selected.id, selected.primaryColor) : "#7AA2FF";

  return (
    <div className="onboarding">
      <div className="ambient" style={{ background: color }} />
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <div>
          <div className="kicker">PELOTA INVERNAL</div>
          <h1>{l10n.chooseYourTeam}</h1>
          <p className="muted">{l10n.onboardingMessage}</p>
        </div>
        <div className="lang-toggle">
          <button className={language === "es" ? "active" : ""} onClick={() => onLanguage("es")}>
            ES
          </button>
          <button className={language === "en" ? "active" : ""} onClick={() => onLanguage("en")}>
            EN
          </button>
        </div>
      </div>
      <div style={{ display: "grid", gap: 10, overflow: "auto" }}>
        {teams.map((team) => {
          const active = selectedTeamId === team.id;
          const teamHex = teamColor(team.id, team.primaryColor);
          return (
            <button
              key={team.id}
              className={`picker-row${active ? " selected" : ""}`}
              style={active ? { background: withAlpha(teamHex, 0.16), borderColor: withAlpha(teamHex, 0.85) } : undefined}
              onClick={() => setSelectedTeamId(team.id)}
            >
              <Crest teamId={team.id} name={team.name} size={48} />
              <span>
                <strong style={{ display: "block" }}>{team.name}</strong>
                <span className="muted">{team.locationName ?? ""}</span>
              </span>
              {active ? (
                <span className="check" style={{ color: teamHex }}>
                  ✓
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <button
          className="cta"
          disabled={!selected}
          style={{
            background: selected ? color : "var(--card-alt)",
            color: selected ? contrastingForeground(color) : "var(--muted)",
            opacity: selected ? 1 : 0.55,
          }}
          onClick={() => selected && onPick(selected)}
        >
          {selected ? l10n.continueWith(selected.shortName) : l10n.chooseATeam}
        </button>
        <button className="today-btn" style={{ border: 0, background: "transparent" }} onClick={onSkip}>
          {l10n.skip}
        </button>
      </div>
    </div>
  );
}
