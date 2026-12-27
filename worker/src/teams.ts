export interface TeamBrand {
  id: number;
  mlbTeamId: number;
  name: string;
  shortName: string;
  abbreviation: string;
  locationName: string;
  stadium: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export const LIDOM_TEAMS: TeamBrand[] = [
  {
    id: 672,
    mlbTeamId: 672,
    name: "Tigres del Licey",
    shortName: "Licey",
    abbreviation: "LIC",
    locationName: "Santo Domingo",
    stadium: "Estadio Quisqueya Juan Marichal",
    primaryColor: "#002D72",
    secondaryColor: "#C8102E",
    accentColor: "#FFFFFF",
  },
  {
    id: 667,
    mlbTeamId: 667,
    name: "Águilas Cibaeñas",
    shortName: "Águilas",
    abbreviation: "AGU",
    locationName: "Santiago",
    stadium: "Estadio Cibao",
    primaryColor: "#FFD100",
    secondaryColor: "#111111",
    accentColor: "#111111",
  },
  {
    id: 668,
    mlbTeamId: 668,
    name: "Toros del Este",
    shortName: "Toros",
    abbreviation: "TOR",
    locationName: "La Romana",
    stadium: "Estadio Francisco A. Micheli",
    primaryColor: "#F15A22",
    secondaryColor: "#111111",
    accentColor: "#FFFFFF",
  },
  {
    id: 669,
    mlbTeamId: 669,
    name: "Estrellas Orientales",
    shortName: "Estrellas",
    abbreviation: "EST",
    locationName: "San Pedro de Macorís",
    stadium: "Estadio Tetelo Vargas",
    primaryColor: "#007A33",
    secondaryColor: "#FFFFFF",
    accentColor: "#F5C518",
  },
  {
    id: 670,
    mlbTeamId: 670,
    name: "Gigantes del Cibao",
    shortName: "Gigantes",
    abbreviation: "GIG",
    locationName: "San Francisco de Macorís",
    stadium: "Estadio Julián Javier",
    primaryColor: "#FF6A00",
    secondaryColor: "#1A1A1A",
    accentColor: "#FFFFFF",
  },
  {
    id: 671,
    mlbTeamId: 671,
    name: "Leones del Escogido",
    shortName: "Escogido",
    abbreviation: "ESC",
    locationName: "Santo Domingo",
    stadium: "Estadio Quisqueya Juan Marichal",
    primaryColor: "#E31837",
    secondaryColor: "#FFFFFF",
    accentColor: "#0A2240",
  },
];

const BY_ID = new Map(LIDOM_TEAMS.map((team) => [team.id, team]));

export function teamById(id: number | undefined | null): TeamBrand | undefined {
  if (id == null) return undefined;
  return BY_ID.get(id);
}

export function isLidomTeamId(id: number): boolean {
  return BY_ID.has(id);
}
