import { useEffect, useState } from "react";
import { checkUsernameAvailable, deleteAccount, logoutAccount, updateMe } from "../api";
import { Crest } from "../components/Crest";
import type { L10n } from "../l10n";
import type { AudioDetailLevel, AudioSource, VoiceSpeed } from "../prefs";
import type { AuthUser, Language, Team } from "../types";

interface SettingsViewProps {
  l10n: L10n;
  language: Language;
  favoriteTeam: Team | null;
  authUser: AuthUser | null;
  onOpenAuth: () => void;
  onUserUpdated: (user: AuthUser) => void;
  onSignedOut: () => void;
  onLanguage: (language: Language) => void;
  onOpenPicker: () => void;
  audioSource: AudioSource;
  voiceSpeed: VoiceSpeed;
  audioDetailLevel: AudioDetailLevel;
  onAudioSource: (source: AudioSource) => void;
  onVoiceSpeed: (speed: VoiceSpeed) => void;
  onAudioDetailLevel: (level: AudioDetailLevel) => void;
}

export function SettingsView({
  l10n,
  language,
  favoriteTeam,
  authUser,
  onOpenAuth,
  onUserUpdated,
  onSignedOut,
  onLanguage,
  onOpenPicker,
  audioSource,
  voiceSpeed,
  audioDetailLevel,
  onAudioSource,
  onVoiceSpeed,
  onAudioDetailLevel,
}: SettingsViewProps) {
  const [usernameDraft, setUsernameDraft] = useState(authUser?.username ?? "");
  const [avail, setAvail] = useState<{ checking: boolean; ok: boolean | null; msg?: string }>({
    checking: false,
    ok: null,
  });
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setUsernameDraft(authUser?.username ?? "");
    setAvail({ checking: false, ok: null });
    setSavedFlag(false);
  }, [authUser?.id, authUser?.username]);

  useEffect(() => {
    if (!authUser) return;
    const cleaned = usernameDraft.trim().replace(/^@/, "");
    if (!cleaned || cleaned.toLowerCase() === authUser.username.toLowerCase()) {
      setAvail({ checking: false, ok: null });
      return;
    }
    if (cleaned.length < 3) {
      setAvail({ checking: false, ok: false, msg: l10n.usernameHint });
      return;
    }
    let cancelled = false;
    setAvail({ checking: true, ok: null });
    const timer = window.setTimeout(() => {
      checkUsernameAvailable(cleaned)
        .then((res) => {
          if (!cancelled) setAvail({ checking: false, ok: res.available, msg: res.reason });
        })
        .catch(() => {
          if (!cancelled) setAvail({ checking: false, ok: null });
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [usernameDraft, authUser, l10n.usernameHint]);

  async function handleSaveUsername(e: React.FormEvent) {
    e.preventDefault();
    if (!authUser) return;
    const cleaned = usernameDraft.trim().replace(/^@/, "");
    if (!cleaned || cleaned === authUser.username) return;
    setSaving(true);
    setAccountError(null);
    setSavedFlag(false);
    try {
      const updated = await updateMe({ username: cleaned });
      onUserUpdated(updated);
      setSavedFlag(true);
    } catch (err) {
      setAccountError(err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setAccountError(null);
    try {
      await logoutAccount();
    } catch {
      // clear local session regardless
    }
    onSignedOut();
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    setAccountError(null);
    try {
      await deleteAccount();
      setConfirmDeleteOpen(false);
      onSignedOut();
    } catch (err) {
      setAccountError(err instanceof Error ? err.message : "Error");
    } finally {
      setDeleting(false);
    }
  }

  const cleanedDraft = usernameDraft.trim().replace(/^@/, "");
  const usernameChanged = Boolean(authUser && cleanedDraft && cleanedDraft !== authUser.username);

  return (
    <div className="page">
      <h1 className="page-title">{l10n.tabSettings}</h1>

      <div className="card card-pad" style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <strong>{l10n.accountTitle}</strong>
          {authUser ? (
            <span className="badge" style={{ background: "rgba(52,211,153,0.16)", color: "#34d399" }}>
              @{authUser.username}
            </span>
          ) : null}
        </div>

        {!authUser ? (
          <>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              {l10n.accountGuestDesc}
            </p>
            <button type="button" className="primary-btn" onClick={onOpenAuth}>
              {l10n.signIn} / {l10n.signUp}
            </button>
          </>
        ) : (
          <>
            {authUser.email ? (
              <div className="faint" style={{ fontSize: 13 }}>
                {authUser.email}
              </div>
            ) : null}

            <form onSubmit={handleSaveUsername} style={{ display: "grid", gap: 8 }}>
              <label htmlFor="username-input" className="muted" style={{ fontSize: 12, fontWeight: 800 }}>
                {l10n.usernameLabel}
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  id="username-input"
                  className="comment-input"
                  value={usernameDraft}
                  onChange={(e) => {
                    setUsernameDraft(e.target.value.slice(0, 21));
                    setSavedFlag(false);
                  }}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                />
                <button
                  type="submit"
                  className="primary-btn"
                  style={{ width: "auto", padding: "10px 14px" }}
                  disabled={saving || !usernameChanged || avail.ok === false}
                >
                  {saving ? "..." : l10n.saveUsername}
                </button>
              </div>
              <div style={{ fontSize: 12 }}>
                {savedFlag ? (
                  <span style={{ color: "#34d399", fontWeight: 700 }}>✓ {l10n.saved}</span>
                ) : avail.checking ? (
                  <span className="faint">...</span>
                ) : avail.ok === true ? (
                  <span style={{ color: "#34d399", fontWeight: 700 }}>✓ @{cleanedDraft} · {l10n.usernameAvailable}</span>
                ) : avail.ok === false ? (
                  <span className="error">✕ {avail.msg || l10n.usernameTaken}</span>
                ) : (
                  <span className="faint">{l10n.usernameHint}</span>
                )}
              </div>
            </form>

            {accountError ? <p className="error" style={{ margin: 0, fontSize: 13 }}>{accountError}</p> : null}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 4 }}>
              <button
                type="button"
                className="today-btn"
                style={{ padding: "8px 14px" }}
                onClick={() => void handleLogout()}
              >
                {l10n.signOut}
              </button>
              <button
                type="button"
                className="today-btn"
                style={{ padding: "8px 14px", color: "#f87171", borderColor: "rgba(248,113,113,0.35)" }}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                {l10n.deleteAccount}
              </button>
            </div>
          </>
        )}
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
      <div className="card card-pad audio-settings-card">
        <strong>🔊 {l10n.audioSettingsTitle}</strong>
        <div className="audio-settings-row">
          <span className="audio-settings-label">{l10n.audioDefaultSourceLabel}</span>
          <div className="segmented">
            <button type="button" className={audioSource === "narration" ? "active" : ""} onClick={() => onAudioSource("narration")}>
              {l10n.audioNarration}
            </button>
            <button type="button" className={audioSource === "radio" ? "active" : ""} onClick={() => onAudioSource("radio")}>
              {l10n.audioRadio}
            </button>
          </div>
        </div>
        <div className="audio-settings-row">
          <span className="audio-settings-label">{l10n.audioVoiceSpeedLabel}</span>
          <div className="segmented">
            <button type="button" className={voiceSpeed === "slow" ? "active" : ""} onClick={() => onVoiceSpeed("slow")}>
              {l10n.audioSpeedSlow}
            </button>
            <button type="button" className={voiceSpeed === "normal" ? "active" : ""} onClick={() => onVoiceSpeed("normal")}>
              {l10n.audioSpeedNormal}
            </button>
            <button type="button" className={voiceSpeed === "fast" ? "active" : ""} onClick={() => onVoiceSpeed("fast")}>
              {l10n.audioSpeedFast}
            </button>
          </div>
        </div>
        <div className="audio-settings-row">
          <span className="audio-settings-label">{l10n.audioDetailLevelLabel}</span>
          <div className="segmented">
            <button type="button" className={audioDetailLevel === "keyPlays" ? "active" : ""} onClick={() => onAudioDetailLevel("keyPlays")}>
              {l10n.audioDetailKeyPlays}
            </button>
            <button type="button" className={audioDetailLevel === "everyPitch" ? "active" : ""} onClick={() => onAudioDetailLevel("everyPitch")}>
              {l10n.audioDetailEveryPitch}
            </button>
          </div>
          <p className="faint" style={{ margin: 0, fontSize: 12 }}>{l10n.audioDetailHint}</p>
        </div>
      </div>

      <div className="card card-pad" style={{ display: "grid", gap: 8 }}>
        <strong>{l10n.appInfo}</strong>
        <p className="muted" style={{ margin: 0 }}>
          {l10n.appInfoMessage}
        </p>
        <p className="faint" style={{ margin: 0, fontSize: 13 }}>
          {l10n.dataSource}: lidom-api.ourhootshouse.workers.dev
        </p>
      </div>

      {confirmDeleteOpen ? (
        <div className="modal-backdrop" onClick={() => !deleting && setConfirmDeleteOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div className="modal-header">
              <strong>{l10n.deleteAccountTitle}</strong>
              <button
                type="button"
                className="icon-btn"
                onClick={() => !deleting && setConfirmDeleteOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div style={{ padding: "0 18px 18px", display: "grid", gap: 14 }}>
              <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                {l10n.deleteAccountWarning}
              </p>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="today-btn"
                  style={{ padding: "10px 14px" }}
                  disabled={deleting}
                  onClick={() => setConfirmDeleteOpen(false)}
                >
                  {l10n.cancel}
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  style={{ width: "auto", padding: "10px 16px", background: "#dc2626" }}
                  disabled={deleting}
                  onClick={() => void handleDeleteAccount()}
                >
                  {deleting ? "..." : l10n.confirmDelete}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
