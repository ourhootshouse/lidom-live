export const RADIO_STATIONS_VERSION = "2026.1";

export type RadioOutletKind = "radio" | "youtube";

export interface TeamRadioOutlet {
  id: string;
  name: string;
  frequency?: string;
  regionEs: string;
  regionEn: string;
  kind: RadioOutletKind;
  /** Verified official station or team URL only. Omit when no official web player is verified. */
  url?: string;
}

/**
 * Official LIDOM team radio affiliates and team YouTube channels.
 * Verified Dec 2026 against lidom.com, CDN Radio, Telemicro, La 98 FM, and official YouTube channels.
 * Never embed raw Icecast/HLS stream URLs here — link only to official station or team pages.
 */
export const RADIO_OUTLETS_BY_TEAM: Record<number, TeamRadioOutlet[]> = {
  // Tigres del Licey
  672: [
    {
      id: "lic-independencia",
      name: "Independencia 93.3 FM",
      frequency: "93.3 FM",
      regionEs: "Santo Domingo y Este",
      regionEn: "Santo Domingo & East",
      kind: "radio",
      url: "https://telemicro.com.do/independencia-93-3/",
    },
    {
      id: "lic-kebuena",
      name: "KeBuena 105.7 FM",
      frequency: "105.7 FM",
      regionEs: "Cibao",
      regionEn: "Cibao",
      kind: "radio",
    },
    {
      id: "lic-sur",
      name: "Cadena Azul 103.9 FM",
      frequency: "103.9 FM",
      regionEs: "Región Sur",
      regionEn: "South Region",
      kind: "radio",
    },
    {
      id: "lic-youtube",
      name: "LiceyTube (YouTube)",
      regionEs: "Canal oficial",
      regionEn: "Official channel",
      kind: "youtube",
      url: "https://www.youtube.com/@TigresDelLicey1",
    },
  ],
  // Leones del Escogido
  671: [
    {
      id: "esc-independencia",
      name: "Independencia 93.3 FM",
      frequency: "93.3 FM",
      regionEs: "Santo Domingo y Este",
      regionEn: "Santo Domingo & East",
      kind: "radio",
      url: "https://telemicro.com.do/independencia-93-3/",
    },
    {
      id: "esc-youtube",
      name: "Escogido Baseball Club (YouTube)",
      regionEs: "Canal oficial",
      regionEn: "Official channel",
      kind: "youtube",
      url: "https://www.youtube.com/@escogidotv",
    },
  ],
  // Águilas Cibaeñas
  667: [
    {
      id: "agu-cdn",
      name: "CDN Radio 92.5 FM",
      frequency: "92.5 FM",
      regionEs: "Round Robin 2026 · Nacional",
      regionEn: "Round Robin 2026 · National",
      kind: "radio",
      url: "https://cdnradio.com.do/",
    },
    {
      id: "agu-ffaa",
      name: "La Voz de las Fuerzas Armadas 88.7 FM",
      frequency: "88.7 FM",
      regionEs: "Santiago · Cadena Aguilucha",
      regionEn: "Santiago · Cadena Aguilucha",
      kind: "radio",
    },
    {
      id: "agu-youtube",
      name: "Águilas Cibaeñas Oficial (YouTube)",
      regionEs: "Canal oficial",
      regionEn: "Official channel",
      kind: "youtube",
      url: "https://www.youtube.com/@%C3%81guilasCibae%C3%B1asoficial",
    },
  ],
  // Estrellas Orientales
  669: [
    {
      id: "est-la98",
      name: "La 98 FM",
      frequency: "98.7 FM",
      regionEs: "Emisora matriz · San Pedro de Macorís",
      regionEn: "Flagship · San Pedro de Macorís",
      kind: "radio",
      url: "https://la98fm.com/",
    },
    {
      id: "est-dial",
      name: "Radio Dial 670 AM",
      frequency: "670 AM",
      regionEs: "San Pedro de Macorís y Este",
      regionEn: "San Pedro de Macorís & East",
      kind: "radio",
    },
    {
      id: "est-ffaa",
      name: "La Voz de las Fuerzas Armadas 106.9 FM",
      frequency: "106.9 FM",
      regionEs: "Cobertura nacional",
      regionEn: "National coverage",
      kind: "radio",
    },
    {
      id: "est-youtube",
      name: "Estrellas Baseball Club (YouTube)",
      regionEs: "Canal oficial",
      regionEn: "Official channel",
      kind: "youtube",
      url: "https://www.youtube.com/@EstrellasBaseballClub",
    },
  ],
  // Gigantes del Cibao
  670: [
    {
      id: "gig-cdn-sd",
      name: "CDN Radio 92.5 FM",
      frequency: "92.5 FM",
      regionEs: "Santo Domingo, Este y Sur",
      regionEn: "Santo Domingo, East & South",
      kind: "radio",
      url: "https://cdnradio.com.do/",
    },
    {
      id: "gig-cdn-norte",
      name: "CDN Radio 89.7 FM",
      frequency: "89.7 FM",
      regionEs: "Zona Norte / Cibao",
      regionEn: "North / Cibao",
      kind: "radio",
      url: "https://cdnradio.com.do/",
    },
    {
      id: "gig-cdn-pc",
      name: "CDN Radio 89.9 FM",
      frequency: "89.9 FM",
      regionEs: "Punta Cana",
      regionEn: "Punta Cana",
      kind: "radio",
      url: "https://cdnradio.com.do/",
    },
    {
      id: "gig-youtube",
      name: "Gigantes del Cibao (YouTube)",
      regionEs: "Canal oficial",
      regionEn: "Official channel",
      kind: "youtube",
      url: "https://www.youtube.com/c/GigantesCibao",
    },
  ],
  // Toros del Este
  668: [
    {
      id: "tor-ffaa",
      name: "La Voz de las Fuerzas Armadas 107.5 FM",
      frequency: "107.5 FM",
      regionEs: "Cadena Naranja · Nacional",
      regionEn: "Cadena Naranja · National",
      kind: "radio",
    },
    {
      id: "tor-ultra",
      name: "Ultra 93.7 FM",
      frequency: "93.7 FM",
      regionEs: "La Romana y Este",
      regionEn: "La Romana & East",
      kind: "radio",
    },
    {
      id: "tor-youtube",
      name: "Toros del Este (YouTube)",
      regionEs: "Canal oficial",
      regionEn: "Official channel",
      kind: "youtube",
      url: "https://www.youtube.com/@torosdeleste",
    },
  ],
};

export function radioOutletsForTeam(teamId: number): TeamRadioOutlet[] {
  return RADIO_OUTLETS_BY_TEAM[teamId] ?? [];
}
