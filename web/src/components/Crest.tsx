import type { CSSProperties } from "react";
import { contrastingForeground, identityFor } from "../teams";

interface CrestProps {
  teamId: number;
  name: string;
  size?: number;
}

interface BadgeStyle {
  abbreviation: string;
  primary: string;
  text: string;
  ring: string;
}

/** Original letter-acronym badges in team colors. No official team crests are bundled or loaded. */
const BADGES: Record<number, BadgeStyle> = {
  667: { abbreviation: "AGU", primary: "#F5B700", text: "#111111", ring: "#111111" },
  668: { abbreviation: "TOR", primary: "#F26522", text: "#FFFFFF", ring: "#1A1A1A" },
  669: { abbreviation: "EST", primary: "#00853E", text: "#FFFFFF", ring: "#C9F2D8" },
  670: { abbreviation: "GIG", primary: "#8C1D40", text: "#FFFFFF", ring: "#E5C158" },
  671: { abbreviation: "ESC", primary: "#CE1126", text: "#FFFFFF", ring: "#FFFFFF" },
  672: { abbreviation: "LIC", primary: "#0046AD", text: "#FFFFFF", ring: "#A9D4FF" },
};

function badgeFor(teamId: number, name: string): BadgeStyle {
  const known = BADGES[teamId];
  if (known) return known;
  const identity = identityFor(teamId);
  const primary = identity?.primaryHex ?? "#334155";
  const text = contrastingForeground(primary) === "#ffffff" ? "#FFFFFF" : "#111111";
  return {
    abbreviation: (identity?.abbreviation ?? name.slice(0, 3)).toUpperCase(),
    primary,
    text,
    ring: text,
  };
}

export function Crest({ teamId, name, size = 36 }: CrestProps) {
  const badge = badgeFor(teamId, name);
  return (
    <span
      className="crest"
      style={
        {
          width: size,
          height: size,
          "--crest-size": `${size}px`,
          "--crest-primary": badge.primary,
          "--crest-text": badge.text,
          "--crest-ring": badge.ring,
        } as CSSProperties
      }
      role="img"
      title={name}
      aria-label={name}
    >
      <span className="crest-mark" aria-hidden="true">
        {badge.abbreviation}
      </span>
    </span>
  );
}
