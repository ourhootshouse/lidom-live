import { Crest } from "../components/Crest";
import type { L10n } from "../l10n";
import type { Language, Team } from "../types";

interface SettingsViewProps {
  l10n: L10n;
  language: Language;
  favoriteTeam: Team | null;
  onLanguage: (language: Language) => void;
  onOpenPicker: () => void;
}

export function SettingsView({ l10n, language, favoriteTeam, onLanguage, onOpenPicker }: SettingsViewProps) {
  return (
    <div className="page">
      <h1 className="page-title">{l10n.tabSettings}</h1>
      <div className="card card-pad" style={{ display: "grid", gap: 12 }}>
        <strong>{l10n.languageTitle}</strong>
        <div className="segmented">
          <button className={language === "es" ? "active" : ""} onClick={() => onLanguage("es")}>
            Español
          </button>
          <button className={language === "en" ? "active" : ""} onClick={() => onLanguage("en")}>
            English
          </button>
        </div>
      </div>
      <button className="setting-row" onClick={onOpenPicker}>
        {favoriteTeam ? <Crest teamId={favoriteTeam.id} name={favoriteTeam.name} size={48} /> : null}
        <span style={{ flex: 1 }}>
          <span className="muted" style={{ display: "block", fontSize: 12, fontWeight: 800 }}>
            {l10n.favoriteTeam}
          </span>
          <strong>{favoriteTeam?.name ?? l10n.chooseATeam}</strong>
        </span>
        <span className="faint">›</span>
      </button>
      <div className="card card-pad" style={{ display: "grid", gap: 8 }}>
        <strong>{l10n.appInfo}</strong>
        <p className="muted" style={{ margin: 0 }}>
          {l10n.appInfoMessage}
        </p>
        <p className="faint" style={{ margin: 0, fontSize: 13 }}>
          {l10n.dataSource}: lidom-api.ourhootshouse.workers.dev
        </p>
      </div>
    </div>
  );
}
