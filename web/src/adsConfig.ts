// Website ads (Google AdSense) feature switch.
//
// Ads are OFF unless the site is built with VITE_ADS_ENABLED=true. While off, <AdSlot> renders
// nothing and the site makes no requests to Google's ad servers.
//
// To turn ads on after AdSense approves pelotadominicanainvernal.com:
//   1. In AdSense, create one responsive display ad unit per placement below and copy each
//      unit's numeric "data-ad-slot" ID into AD_SLOT_IDS.
//   2. Build with VITE_ADS_ENABLED=true (e.g. `VITE_ADS_ENABLED=true npm run build`).
//   3. Optionally set VITE_ADSENSE_CMP=true to load Google's Privacy & messaging (Funding Choices)
//      consent message for EEA/UK/Switzerland visitors.

export const ADSENSE_CLIENT = "ca-pub-8058787730852888";

export type AdPlacement = "scores" | "standings" | "schedule" | "news" | "teams" | "teamDetail" | "gameDetail";

// Placeholder IDs (not real ad units). Replace with the IDs AdSense generates.
export const AD_SLOT_IDS: Record<AdPlacement, string> = {
  scores: "1000000001",
  standings: "1000000002",
  schedule: "1000000003",
  news: "1000000004",
  teams: "1000000005",
  teamDetail: "1000000006",
  gameDetail: "1000000007",
};

const PLACEHOLDER_SLOT = /^100000000\d$/;

export const ADS_ENABLED: boolean = import.meta.env.VITE_ADS_ENABLED === "true";
export const ADSENSE_CMP_ENABLED: boolean = import.meta.env.VITE_ADSENSE_CMP === "true";

export function isConfiguredSlot(slotId: string): boolean {
  return /^\d{6,20}$/.test(slotId) && !PLACEHOLDER_SLOT.test(slotId);
}
