import { useEffect, useRef, useState } from "react";
import { ADSENSE_CLIENT, ADS_ENABLED, AD_SLOT_IDS, isConfiguredSlot, type AdPlacement } from "../adsConfig";
import type { Language } from "../types";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

const ADSENSE_SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
let adsenseLoader: Promise<void> | null = null;

// The nonce stamped on this page's scripts by the pelota-web Worker. The nonce *property* keeps the
// value even though browsers hide the nonce content attribute from script.
function pageNonce(): string {
  const script = document.querySelector<HTMLScriptElement>("script[nonce]");
  return script?.nonce ?? "";
}

function loadAdSense(): Promise<void> {
  if (adsenseLoader) return adsenseLoader;
  adsenseLoader = new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src^="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]`)) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.src = ADSENSE_SRC;
    script.crossOrigin = "anonymous";
    const nonce = pageNonce();
    if (nonce) script.nonce = nonce;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("AdSense failed to load"));
    document.head.appendChild(script);
  });
  return adsenseLoader;
}

interface AdSlotProps {
  placement: AdPlacement;
  language: Language;
}

/**
 * Manual, responsive AdSense unit. Renders nothing (and loads nothing) unless VITE_ADS_ENABLED=true
 * and the placement has a real slot ID. Requests an ad once per mount; live score polling only
 * re-renders it, so the ad is never reloaded. Collapses silently when AdSense reports no fill.
 */
export function AdSlot({ placement, language }: AdSlotProps) {
  const slotId = AD_SLOT_IDS[placement];
  if (!ADS_ENABLED || !isConfiguredSlot(slotId)) return null;
  return <AdSlotInner slotId={slotId} language={language} />;
}

function AdSlotInner({ slotId, language }: { slotId: string; language: Language }) {
  const insRef = useRef<HTMLModElement | null>(null);
  // AdSense throws if the same <ins> is pushed twice (e.g. React StrictMode re-running effects).
  const pushed = useRef(false);
  const requested = useRef(false);
  const [state, setState] = useState<"loading" | "filled" | "unfilled">("loading");

  useEffect(() => {
    const ins = insRef.current;
    if (!ins) return;
    const check = () => {
      const status = ins.getAttribute("data-ad-status");
      if (status === "unfilled") setState("unfilled");
      else if (status === "filled") setState("filled");
    };
    const observer = new MutationObserver(check);
    observer.observe(ins, { attributes: true, attributeFilter: ["data-ad-status"] });

    if (!requested.current) {
      requested.current = true;
      loadAdSense()
        .then(() => {
          if (pushed.current || !ins.isConnected || ins.getAttribute("data-adsbygoogle-status")) return;
          pushed.current = true;
          try {
            (window.adsbygoogle = window.adsbygoogle || []).push({});
          } catch {
            setState("unfilled");
          }
        })
        .catch(() => setState("unfilled"));
    }
    check();
    return () => observer.disconnect();
  }, []);

  if (state === "unfilled") return null;

  return (
    <aside className={`ad-slot ad-${state}`} aria-label={language === "en" ? "Advertisement" : "Publicidad"}>
      <div className="ad-label">{language === "en" ? "Advertisement" : "Publicidad"}</div>
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
