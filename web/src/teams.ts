import type { Team } from "./types";

export const SEASON = "2026";
export const LIDOM_TEAM_IDS = [667, 668, 669, 670, 671, 672] as const;

export interface TeamIdentity {
  id: number;
  abbreviation: string;
  shortName: string;
  name: string;
  locationName: string;
  stadium: string;
  primaryHex: string;
  secondaryHex: string;
}

export const TEAM_PALETTE: TeamIdentity[] = [
  {
    id: 672,
    abbreviation: "LIC",
    shortName: "Licey",
    name: "Tigres del Licey",
    locationName: "Santo Domingo",
    stadium: "Estadio Quisqueya Juan Marichal",
    primaryHex: "#0033A0",
    secondaryHex: "#C8102E",
  },
  {
    id: 667,
    abbreviation: "AGU",
    shortName: "Águilas",
    name: "Águilas Cibaeñas",
    locationName: "Santiago",
    stadium: "Estadio Cibao",
    primaryHex: "#F5B700",
    secondaryHex: "#111111",
  },
  {
    id: 671,
    abbreviation: "ESC",
    shortName: "Escogido",
    name: "Leones del Escogido",
    locationName: "Santo Domingo",
    stadium: "Estadio Quisqueya Juan Marichal",
    primaryHex: "#C8102E",
    secondaryHex: "#0A2240",
  },
  {
    id: 669,
    abbreviation: "EST",
    shortName: "Estrellas",
    name: "Estrellas Orientales",
    locationName: "San Pedro de Macorís",
    stadium: "Estadio Tetelo Vargas",
    primaryHex: "#007A33",
    secondaryHex: "#F5C518",
  },
  {
    id: 670,
    abbreviation: "GIG",
    shortName: "Gigantes",
    name: "Gigantes del Cibao",
    locationName: "San Francisco de Macorís",
    stadium: "Estadio Julián Javier",
    primaryHex: "#8B1E2D",
    secondaryHex: "#F5B700",
  },
  {
    id: 668,
    abbreviation: "TOR",
    shortName: "Toros",
    name: "Toros del Este",
    locationName: "La Romana",
    stadium: "Estadio Francisco A. Micheli",
    primaryHex: "#E85D04",
    secondaryHex: "#111111",
  },
];

export const FALLBACK_TEAMS: Team[] = TEAM_PALETTE.map((team) => ({
  id: team.id,
  mlbTeamId: team.id,
  name: team.name,
  shortName: team.shortName,
  abbreviation: team.abbreviation,
  locationName: team.locationName,
  stadium: team.stadium,
  primaryColor: team.primaryHex,
  secondaryColor: team.secondaryHex,
}));

const HEX = /^#[0-9A-Fa-f]{6}$/;

export function isHexColor(value: string | null | undefined): value is string {
  return typeof value === "string" && HEX.test(value);
}

export function safeHex(value: string | null | undefined, fallback = "#334155"): string {
  return isHexColor(value) ? value : fallback;
}

export function identityFor(id: number): TeamIdentity | undefined {
  return TEAM_PALETTE.find((team) => team.id === id);
}

export function teamColor(id: number, fallbackHex?: string | null): string {
  return identityFor(id)?.primaryHex ?? safeHex(fallbackHex);
}

export function isLidomTeamId(id: number): boolean {
  return LIDOM_TEAM_IDS.includes(id as (typeof LIDOM_TEAM_IDS)[number]);
}

export function logoSrc(teamId: number): string | null {
  return isLidomTeamId(teamId) ? `./teams/team-${teamId}.png` : null;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  if (!isHexColor(hex)) return null;
  return {
    r: Number.parseInt(hex.slice(1, 3), 16),
    g: Number.parseInt(hex.slice(3, 5), 16),
    b: Number.parseInt(hex.slice(5, 7), 16),
  };
}

export function contrastingForeground(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return "#ffffff";
  const luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  return luminance > 0.62 ? "rgba(0,0,0,0.86)" : "#ffffff";
}

export function withAlpha(hex: string, alpha: number): string {
  const rgb = hexToRgb(safeHex(hex));
  if (!rgb) return `rgba(51,65,85,${alpha})`;
  return `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;
}
