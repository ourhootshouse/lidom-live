import { useEffect, useRef, useState } from "react";
import { Crest } from "../components/Crest";
import type { L10n } from "../l10n";
import { NICKNAME_MAX, NICKNAME_MIN, readNickname, writeNickname } from "../prefs";
import type { Language, Team } from "../types";

interface SettingsViewProps {
  l10n: L10n;
  language: Language;
  favoriteTeam: Team | null;
  focusNickname?: boolean;
  onLanguage: (language: Language) => void;
  onOpenPicker: () => void;
}

export function SettingsView({
  l10n,
  language,
  favoriteTeam,
  focusNickname = false,
  onLanguage,
  onOpenPicker,
}: SettingsViewProps) {
  const [nickname, setNickname] = useState(() => readNickname());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!focusNickname) return;
    const input = inputRef.current;
    if (!input) return;
    input.scrollIntoView({ block: "center", behavior: "smooth" });
    // preventScroll keeps the smooth scroll from jumping.
    input.focus({ preventScroll: true });
  }, [focusNickname]);

  const trimmedLength = nickname.trim().length;
  const tooShort = trimmedLength > 0 && trimmedLength < NICKNAME_MIN;

  return (
    <div className="page">
      <h1 className="page-title">{l10n.tabSettings}</h1>
      <div className="card card-pad" style={{ display: "grid", gap: 10 }}>
        <strong>{l10n.profileTitle}</strong>
        <label htmlFor="nickname-input" className="muted" style={{ fontSize: 12, fontWeight: 800 }}>
          {l10n.nicknameLabel}
        </label>
        <input
          id="nickname-input"
          ref={inputRef}
          className="comment-input nickname-field"
          value={nickname}
          onChange={(e) => {
            const next = e.target.value.slice(0, NICKNAME_MAX);
            setNickname(next);
            writeNickname(next);
          }}
          placeholder={l10n.commentNickname}
          maxLength={NICKNAME_MAX}
          minLength={NICKNAME_MIN}
          autoComplete="nickname"
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby="nickname-help"
        />
        <p id="nickname-help" className={tooShort ? "error" : "faint"} style={{ margin: 0, fontSize: 13 }}>
          {tooShort ? l10n.nicknameTooShort + " " : ""}
          {l10n.nicknameHelp}
        </p>
      </div>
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
