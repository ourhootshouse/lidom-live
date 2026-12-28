import { useEffect, useState } from "react";
import { checkUsernameAvailable, loginAccount, registerAccount } from "../api";
import type { L10n } from "../l10n";
import type { AuthUser } from "../types";

interface AuthModalProps {
  l10n: L10n;
  favoriteTeamId: number | null;
  onAuthenticated: (user: AuthUser, token: string) => void;
  onClose: () => void;
}

export function AuthModal({ l10n, favoriteTeamId, onAuthenticated, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [avail, setAvail] = useState<{ checking: boolean; ok: boolean | null; msg?: string }>({
    checking: false,
    ok: null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "signup") return;
    const cleaned = username.trim().replace(/^@/, "");
    if (cleaned.length < 3) {
      setAvail({ checking: false, ok: null });
      return;
    }
    let cancelled = false;
    setAvail({ checking: true, ok: null });
    const timer = window.setTimeout(() => {
      checkUsernameAvailable(cleaned)
        .then((res) => {
          if (cancelled) return;
          setAvail({ checking: false, ok: res.available, msg: res.reason });
        })
        .catch(() => {
          if (!cancelled) setAvail({ checking: false, ok: null });
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, mode]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "signup") {
        const res = await registerAccount({
          email: email.trim(),
          password,
          username: username.trim().replace(/^@/, ""),
          favoriteTeamId,
        });
        onAuthenticated(res.user, res.sessionToken);
      } else {
        const res = await loginAccount({ email: email.trim(), password });
        onAuthenticated(res.user, res.sessionToken);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <strong>{l10n.accountTitle}</strong>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div style={{ padding: "0 18px 18px", display: "grid", gap: 12 }}>
          <div className="segmented">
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

          <form onSubmit={handleSubmit} style={{ display: "grid", gap: 10 }}>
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
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                />
                <div style={{ fontSize: 12 }}>
                  {avail.checking ? (
                    <span className="faint">...</span>
                  ) : avail.ok === true ? (
                    <span style={{ color: "#34d399", fontWeight: 700 }}>✓ @{username.trim().replace(/^@/, "")} · {l10n.usernameAvailable}</span>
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
