import type { L10n } from "../l10n";
import { NICKNAME_SETTINGS_HASH, savedNickname } from "../prefs";

/** One-tap link to the single nickname field in Settings. */
export function NicknameSettingsLink({ l10n, hint }: { l10n: L10n; hint?: boolean }) {
  const nickname = savedNickname();
  return (
    <a
      className={"nickname-link" + (hint && !nickname ? " nickname-link-hint" : "")}
      href={NICKNAME_SETTINGS_HASH}
    >
      {nickname ? (
        <>
          <span className="nickname-link-text">
            {l10n.nicknameLabel}: <strong>{nickname}</strong>
          </span>
          <span className="nickname-link-action">{l10n.editNickname} ›</span>
        </>
      ) : (
        <span className="nickname-link-text">
          {hint ? l10n.nicknameNeededToComment + " " : ""}
          {l10n.setNicknameInSettings}
        </span>
      )}
    </a>
  );
}
