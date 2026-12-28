import { useEffect, useState } from "react";
import { checkUsernameAvailable, fetchHumanCheck, loginAccount, registerAccount } from "../api";
import type { L10n } from "../l10n";
import type { AuthUser, HumanCheckChallenge } from "../types";
import { TurnstileWidget } from "./TurnstileWidget";

export function AuthModal({
  l10n,
  favoriteTeamId,
  onClose,
  onAuthenticated,
}: {
  l10n: L10n;
  favoriteTeamId: number | null;
  onClose: () => void;
  onAuthenticated: (user: AuthUser, sessionToken: string) => void;
}) {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [tsReset, setTsReset] = useState(0);
  const [useFallback, setUseFallback] = useState(false);
  const [challenge, setChallenge] = useState<HumanCheckChallenge | null>(null);
  const [challengeAnswer, setChallengeAnswer] = useState("");
  const [avail, setAvail] = useState<{ checking: boolean; ok: boolean | null; msg?: string }>({
    checking: false,
    ok: null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanedUsername = username.trim().replace(/^@/, "").trim();

  async function loadChallenge() {
    try {
      const next = await fetchHumanCheck();
      setChallenge(next);
      setChallengeAnswer("");
    } catch {
      // ignore transient errors
    }
  }

  useEffect(() => {
    if (mode !== "signup" || !useFallback) return;
    if (!challenge) void loadChallenge();
  }, [mode, useFallback, challenge]);

  useEffect(() => {
    if (mode !== "signup") return;
    if (cleanedUsername.length < 3) {
      setAvail({ checking: false, ok: null });
      return;
    }
    let cancelled = false;
    setAvail({ checking: true, ok: null });
    const timer = window.setTimeout(async () => {
      try {
        const res = await checkUsernameAvailable(cleanedUsername);
        if (!cancelled) {
          setAvail({ checking: false, ok: res.available, msg: res.reason });
        }
      } catch {
        if (!cancelled) setAvail({ checking: false, ok: null });
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cleanedUsername, mode]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === "signup") {
      if (!useFallback && !turnstileToken) {
        setError(l10n.humanCheckRequired);
        return;
      }
      if (useFallback && (!challenge || !challengeAnswer.trim())) {
        setError(l10n.humanCheckRequired);
        return;
      }
    }
    setSubmitting(true);
    try {
      if (mode === "signup") {
        const res = await registerAccount({
          email: email.trim(),
          password,
          username: cleanedUsername,
          favoriteTeamId,
          website: honeypot,
          ...(useFallback && challenge
            ? { humanCheckToken: challenge.token, humanCheckAnswer: challengeAnswer.trim() }
            : { turnstileToken: turnstileToken ?? undefined }),
        });
        onAuthenticated(res.user, res.sessionToken);
        onClose();
      } else {
        const res = await loginAccount({ email: email.trim(), password });
        onAuthenticated(res.user, res.sessionToken);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
      if (mode === "signup") {
        setTsReset((n) => n + 1);
        if (useFallback) void loadChallenge();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <strong>{l10n.accountTitle}</strong>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="modal-body" style={{ display: "grid", gap: 14 }}>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {l10n.accountGuestDesc}
          </p>

          <div className="segment">
            <button
              type="button"
              className={mode === "signup" ? "active" : ""}
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
            >
              {l10n.signUp}
            </button>
            <button
              type="button"
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                setError(null);
              }}
            >
              {l10n.signIn}
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
            {/* Honeypot field hidden from human users */}
            <input
              type="text"
              name="website"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              style={{ position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden", clipPath: "inset(50%)", pointerEvents: "none" }}
            />

            {mode === "signup" ? (
              <div style={{ display: "grid", gap: 4 }}>
                <label className="muted" style={{ fontSize: 12, fontWeight: 800 }}>
                  {l10n.usernameLabel}
                </label>
                <input
                  className="comment-input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.slice(0, 21))}
                  placeholder="ElTigreRD"
                  autoComplete="username"
                  required
                />
                <div style={{ fontSize: 12 }}>
                  {avail.checking ? (
                    <span className="faint">...</span>
                  ) : avail.ok === true ? (
                    <span style={{ color: "#34D399", fontWeight: 700 }}>
                      ✓ @{cleanedUsername} · {l10n.usernameAvailable}
                    </span>
                  ) : avail.ok === false ? (
                    <span className="error">✕ {avail.msg || l10n.usernameTaken}</span>
                  ) : (
                    <span className="faint">{l10n.usernameHint}</span>
                  )}
                </div>
              </div>
            ) : null}

            <div style={{ display: "grid", gap: 4 }}>
              <label className="muted" style={{ fontSize: 12, fontWeight: 800 }}>
                {l10n.emailLabel}
              </label>
              <input
                type="email"
                className="comment-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@ejemplo.com"
                autoComplete="email"
                required
              />
            </div>

            <div style={{ display: "grid", gap: 4 }}>
              <label className="muted" style={{ fontSize: 12, fontWeight: 800 }}>
                {l10n.passwordLabel}
              </label>
              <input
                type="password"
                className="comment-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                required
              />
            </div>

            {mode === "signup" ? (
              useFallback ? (
                <div className="human-check-box">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <label className="muted" style={{ fontSize: 12, fontWeight: 800 }}>
                      ⚾ {l10n.humanCheckLabel}
                    </label>
                    <button type="button" className="link-btn" onClick={() => void loadChallenge()}>
                      ↻ {l10n.humanCheckRefresh}
                    </button>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>
                    {challenge ? (l10n.language === "es" ? challenge.promptEs : challenge.promptEn) : "..."}
                  </div>
                  <input
                    className="comment-input"
                    value={challengeAnswer}
                    onChange={(e) => setChallengeAnswer(e.target.value)}
                    placeholder={l10n.humanCheckPlaceholder}
                    required
                  />
                </div>
              ) : (
                <TurnstileWidget
                  action="signup"
                  resetKey={tsReset}
                  onToken={setTurnstileToken}
                  onUnavailable={() => setUseFallback(true)}
                />
              )
            ) : null}

            {error ? <p className="error" style={{ margin: 0, fontSize: 13 }}>{error}</p> : null}

            <button
              type="submit"
              className="primary-btn"
              disabled={submitting || (mode === "signup" && avail.ok === false)}
            >
              {submitting ? "..." : mode === "signup" ? l10n.signUp : l10n.signIn}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
