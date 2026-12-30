import { ADSENSE_CLIENT, ADSENSE_CMP_ENABLED } from "./adsConfig";
import type { Language } from "./types";

// Google Privacy & messaging (Funding Choices) and TCF APIs, loaded only when ads/CMP are enabled.
interface GoogleFc {
  callbackQueue?: Array<Record<string, () => void>>;
  showRevocationMessage?: () => void;
}
type TcfApi = (command: string, version: number, callback: (...args: unknown[]) => void, parameter?: unknown) => void;

declare global {
  interface Window {
    googlefc?: GoogleFc;
    __tcfapi?: TcfApi;
  }
}

let cmpLoader: Promise<void> | null = null;

function pageNonce(): string {
  return document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce ?? "";
}

/** Loads Google's consent messaging script once, only when ads or the CMP are enabled. */
export function loadConsentMessaging(): void {
  if (!ADSENSE_CMP_ENABLED || cmpLoader) return;
  cmpLoader = new Promise<void>((resolve) => {
    window.googlefc = window.googlefc || {};
    window.googlefc.callbackQueue = window.googlefc.callbackQueue || [];
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://fundingchoicesmessages.google.com/i/${ADSENSE_CLIENT}?ers=1`;
    const nonce = pageNonce();
    if (nonce) script.nonce = nonce;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
}

export function privacyPolicyAdsHref(language: Language): string {
  return language === "en" ? "/privacy.html#ads-privacy" : "/privacy.html#privacidad-anuncios";
}

/**
 * Opens Google's consent revocation / US-state opt-out UI when the CMP is present.
 * Returns false when no CMP is loaded, so the caller can fall back to the privacy policy.
 */
export function openPrivacyPreferences(): boolean {
  const fc = window.googlefc;
  if (fc && typeof fc.showRevocationMessage === "function") {
    try {
      fc.showRevocationMessage();
      return true;
    } catch {
      return false;
    }
  }
  // TCF-compatible CMP: ask it to re-display the consent UI.
  const tcf = window.__tcfapi;
  if (typeof tcf === "function") {
    try {
      tcf("displayConsentUi", 2, () => {});
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
