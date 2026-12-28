import { useEffect, useRef } from "react";

export const TURNSTILE_SITEKEY = "0x4AAAAAAHFl1K4VQ-eVi7Iq";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          action?: string;
          theme?: "light" | "dark" | "auto";
          size?: "normal" | "compact" | "flexible";
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

export function TurnstileWidget({
  action,
  resetKey,
  onToken,
  onUnavailable,
}: {
  action: "signup" | "comment";
  resetKey: number;
  onToken: (token: string | null) => void;
  onUnavailable?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const onUnavailableRef = useRef(onUnavailable);
  onTokenRef.current = onToken;
  onUnavailableRef.current = onUnavailable;

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;

    function tryRender() {
      if (cancelled || !containerRef.current) return;
      if (window.turnstile) {
        try {
          widgetIdRef.current = window.turnstile.render(containerRef.current, {
            sitekey: TURNSTILE_SITEKEY,
            action,
            theme: "dark",
            size: "flexible",
            callback: (token) => onTokenRef.current(token),
            "expired-callback": () => onTokenRef.current(null),
            "error-callback": () => {
              onTokenRef.current(null);
              onUnavailableRef.current?.();
            },
          });
        } catch {
          onUnavailableRef.current?.();
        }
        return;
      }
      attempts += 1;
      if (attempts < 40) {
        window.setTimeout(tryRender, 200);
      } else {
        onUnavailableRef.current?.();
      }
    }

    tryRender();

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore cleanup errors
        }
        widgetIdRef.current = null;
      }
    };
  }, [action]);

  useEffect(() => {
    if (resetKey === 0) return;
    onTokenRef.current(null);
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // ignore reset errors
      }
    }
  }, [resetKey]);

  return <div ref={containerRef} className="turnstile-slot" />;
}
