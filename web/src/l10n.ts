import type { Language } from "./types";

function weekdayIndex(isoDay: string): number {
  const [year, month, day] = isoDay.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function localeFor(language: Language): string {
  return language === "en" ? "en-US" : "es-DO";
}

export function pick(language: Language, spanish: string, english: string): string {
  return language === "en" ? english : spanish;
}

export function createL10n(language: Language) {
  const t = (spanish: string, english: string) => pick(language, spanish, english);

  return {
    language,
    locale: localeFor(language),
    tabScores: t("Marcadores", "Scores"),
    tabNews: t("Noticias", "News"),
    tabStandings: t("Posiciones", "Standings"),
    tabTeams: t("Equipos", "Teams"),
    tabSchedule: t("Calendario", "Schedule"),
    tabSettings: t("Ajustes", "Settings"),
    scoresSubtitle: t("Marcadores LIDOM en vivo", "LIDOM scores, live"),
    yourTeam: t("TU EQUIPO", "YOUR TEAM"),
    today: t("HOY", "TODAY"),
    todayShort: t("Hoy", "Today"),
    jumpToToday: t("Ir a hoy", "Jump to Today"),
    pickADate: t("Elegir fecha", "Pick a Date"),
    live: t("EN VIVO", "LIVE"),
    liveAccessibility: t("En vivo", "Live"),
    final: "FINAL",
    noGamesScheduled: t("No hay juegos programados", "No games scheduled"),
    noGamesScheduledMessage: t(
      "LIDOM no juega en esta fecha. Desliza la tira de fechas para encontrar la próxima jornada.",
      "LIDOM is off on this date. Swipe the date strip to find the next slate.",
    ),
    teamFallback: t("Equipo", "Team"),
    close: t("Cerrar", "Close"),
    selected: t("seleccionado", "selected"),
    calendar: t("Calendario", "Calendar"),
    favoriteTeam: t("Equipo Favorito", "Favorite Team"),
    chooseYourTeam: t("Elige tu equipo", "Choose Your Team"),
    chooseATeam: t("Elige un equipo", "Choose a team"),
    continueTitle: t("Continuar", "Continue"),
    skip: t("Omitir", "Skip"),
    onboardingMessage: t(
      "Fijaremos su marcador en vivo, calendario y alertas en la parte superior de la app.",
      "We’ll pin their live score, schedule, and alerts to the top of the app.",
    ),
    continueWith: (teamName: string) => t(`Continuar con ${teamName}`, `Continue with ${teamName}`),
    boxScore: "Box Score",
    playByPlay: t("Jugadas", "Plays"),
    info: t("Resumen", "Info"),
    batting: t("Bateo", "Batting"),
    pitching: t("Pitcheo", "Pitching"),
    top: t("Alta", "Top"),
    bot: t("Baja", "Bot"),
    innings: t("Entradas", "Innings"),
    balls: t("Bolas", "Balls"),
    strikes: "Strikes",
    outs: "Outs",
    game: t("Juego", "Game"),
    linescore: t("Pizarra", "Linescore"),
    linescorePending: t("Pizarra pendiente", "Linescore pending"),
    linescorePendingMessage: t(
      "El box score se llena después del primer lanzamiento.",
      "The box score fills in after first pitch.",
    ),
    playerStatsPending: t("Estadísticas pendientes", "Player stats pending"),
    playerStatsPendingMessage: t(
      "Las tablas de bateo y pitcheo aparecen cuando se publica el box score.",
      "Batting and pitching tables appear once the box score is posted.",
    ),
    totals: t("Totales", "Totals"),
    noPlaysYet: t("Aún no hay jugadas", "No plays yet"),
    noPlaysYetMessage: t(
      "La jugada a jugada aparece después del primer lanzamiento.",
      "Play-by-play appears after first pitch.",
    ),
    scorePlay: t("CARRERA", "SCORE"),
    status: t("Estado", "Status"),
    type: t("Tipo", "Type"),
    date: t("Fecha", "Date"),
    firstPitch: t("Primer lanzamiento", "First pitch"),
    venue: t("Estadio", "Venue"),
    probablePitchers: t("Lanzadores probables", "Probable pitchers"),
    lastPlay: t("Última jugada", "Last play"),
    tbd: t("Por definir", "TBD"),
    inning: t("ENTRADA", "INNING"),
    runsAbbr: t("C", "R"),
    hitsAbbr: "H",
    errorsAbbr: "E",
    vsPitcher: (name: string) => `vs ${name}`,
    inningHalf: (isTop: boolean, inning: number) =>
      `${(isTop ? t("Alta", "Top") : t("Baja", "Bot")).toUpperCase()} ${inning}`,
    regularSeason: t("Temporada Regular", "Regular Season"),
    roundRobin: "Round Robin",
    playoffCut: t("Clasifican", "Playoff Cut"),
    winsAbbr: t("G", "W"),
    lossesAbbr: t("P", "L"),
    pctAbbr: "PCT",
    gamesBackAbbr: t("JD", "GB"),
    lastTenAbbr: "L10",
    streakAbbr: t("RACHA", "STRK"),
    diffAbbr: t("DIF", "DIFF"),
    teamHeader: t("EQUIPO", "TEAM"),
    playoffLine: t("LÍNEA DE CLASIFICACIÓN", "PLAYOFF LINE"),
    finalLine: t("LÍNEA FINAL", "FINAL LINE"),
    roundRobinNotStarted: t("Round Robin no ha comenzado", "Round Robin not started"),
    roundRobinNotStartedMessage: t(
      "Las posiciones del Round Robin aparecen cuando comienza la serie.",
      "Round Robin standings appear once the series begins.",
    ),
    noStandingsYet: t("Aún no hay posiciones", "No standings yet"),
    noStandingsYetMessage: t(
      "Las posiciones aparecerán cuando comience la temporada.",
      "Standings will show up when the season is underway.",
    ),
    diffText: (value: number) => `${value > 0 ? `+${value}` : `${value}`} ${t("DIF", "DIFF")}`,
    localizedStreak: (raw: string) => {
      if (language !== "es") return raw;
      if (raw.startsWith("W")) return `G${raw.slice(1)}`;
      if (raw.startsWith("L")) return `P${raw.slice(1)}`;
      return raw;
    },
    roster: "Roster",
    schedule: t("Calendario", "Schedule"),
    all: t("Todos", "All"),
    pitchers: t("Lanzadores", "Pitchers"),
    catchers: t("Receptores", "Catchers"),
    infield: "Infield",
    outfield: "Outfield",
    teamsSubtitle: t("Rosters, récords y calendarios de los equipos", "Rosters, records, and club schedules"),
    searchPlayers: t("Buscar jugadores", "Search players"),
    noPlayersInFilter: t("No hay jugadores en este filtro", "No players in this filter"),
    noPlayersInFilterMessage: t(
      "Prueba otro grupo de posiciones para ver el resto del roster.",
      "Try another position group to see the rest of the roster.",
    ),
    upcoming: t("PRÓXIMOS", "UPCOMING"),
    recent: t("RECIENTES", "RECENT"),
    noGamesInWindow: t("No hay juegos en este período", "No games in this window"),
    noGamesInWindowTeamMessage: t(
      "Tu equipo favorito no tiene juegos en las próximas semanas.",
      "Your favorite team has no games in the next few weeks.",
    ),
    noGamesInWindowLeagueMessage: t(
      "La jornada de LIDOM está vacía en este período.",
      "The LIDOM slate is empty for this window.",
    ),
    noGamesInWindowSeriesMessage: t(
      "Vuelve cuando se publique la próxima serie.",
      "Check back when the next series is posted.",
    ),
    myTeam: t("Mi Equipo", "My Team"),
    allTeams: t("Todos los Equipos", "All Teams"),
    languageTitle: t("Idioma", "Language"),
    appInfo: t("Acerca de", "About"),
    appInfoMessage: t(
      "Pelota Invernal muestra marcadores, calendario, posiciones y rosters de LIDOM con datos públicos de la API.",
      "Pelota Invernal shows LIDOM scores, schedule, standings, and rosters from the public API.",
    ),
    dataSource: t("Fuente de datos", "Data source"),
    invalidBackendURL: t("La URL del backend no es válida.", "The backend URL is invalid."),
    serverReturnedHTTP: (code: number) => t(`El servidor respondió HTTP ${code}.`, `Server returned HTTP ${code}.`),
    couldNotDecode: (detail: string) => t(`No se pudo leer la respuesta: ${detail}`, `Could not decode response: ${detail}`),
    loadError: t("No se pudieron cargar los datos.", "Could not load data."),
    startsInDays: (days: number) =>
      days === 1 ? t("Comienza en 1 día", "Starts in 1 day") : t(`Comienza en ${days} días`, `Starts in ${days} days`),
    startsInHoursMinutes: (hours: number, minutes: number) =>
      t(`Comienza en ${hours}h ${minutes}m`, `Starts in ${hours}h ${minutes}m`),
    startsInMinutes: (minutes: number) => t(`Comienza en ${minutes}m`, `Starts in ${minutes}m`),
    weekdayAbbreviation: (isoDay: string) => {
      const weekday = weekdayIndex(isoDay);
      if (language === "es") {
        return ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"][weekday] ?? "DOM";
      }
      return ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][weekday] ?? "SUN";
    },
    gameTypeLabel: (raw: string) => {
      switch (raw) {
        case "Regular":
        case "Regular Season":
          return t("Regular", "Regular");
        case "Round Robin":
          return "Round Robin";
        case "Finals":
          return t("Finales", "Finals");
        case "All-Star":
          return t("Estrellas", "All-Star");
        case "Game":
          return t("Juego", "Game");
        default:
          return raw;
      }
    },
    detailedState: (raw: string) => {
      switch (raw.toLowerCase()) {
        case "in progress":
        case "live":
          return t("En juego", "In Progress");
        case "scheduled":
        case "pre-game":
        case "preview":
          return t("Programado", "Scheduled");
        case "final":
        case "game over":
        case "completed early":
          return t("Final", "Final");
        case "warmup":
          return t("Calentamiento", "Warmup");
        case "delayed":
        case "delayed start":
          return t("Retrasado", "Delayed");
        case "postponed":
          return t("Pospuesto", "Postponed");
        case "cancelled":
        case "canceled":
          return t("Cancelado", "Cancelled");
        case "suspended":
          return t("Suspendido", "Suspended");
        default:
          return raw;
      }
    },
    rosterGroup: (raw: string) => {
      switch (raw) {
        case "Pitchers":
          return t("Lanzadores", "Pitchers");
        case "Catchers":
          return t("Receptores", "Catchers");
        case "Infielders":
          return "Infield";
        case "Outfielders":
          return "Outfield";
        case "Other":
          return t("Otros", "Other");
        default:
          return raw;
      }
    },
    positionName: (raw: string) => {
      switch (raw.toLowerCase()) {
        case "pitcher":
          return t("Lanzador", "Pitcher");
        case "catcher":
          return t("Receptor", "Catcher");
        case "first base":
        case "first baseman":
          return t("Primera base", "First Base");
        case "second base":
        case "second baseman":
          return t("Segunda base", "Second Base");
        case "third base":
        case "third baseman":
          return t("Tercera base", "Third Base");
        case "shortstop":
          return t("Campocorto", "Shortstop");
        case "left field":
        case "left fielder":
          return t("Jardín izquierdo", "Left Field");
        case "center field":
        case "center fielder":
          return t("Jardín central", "Center Field");
        case "right field":
        case "right fielder":
          return t("Jardín derecho", "Right Field");
        case "outfielder":
        case "outfield":
          return t("Jardinero", "Outfielder");
        case "infielder":
        case "infield":
          return t("Cuadro", "Infielder");
        case "designated hitter":
          return t("Bateador designado", "Designated Hitter");
        default:
          return raw;
      }
    },
    playerStatus: (raw: string) => {
      switch (raw.toLowerCase()) {
        case "active":
          return t("Activo", "Active");
        case "inactive":
          return t("Inactivo", "Inactive");
        default:
          return raw;
      }
    },
    outsCount: (count: number) => `${count} outs`,
    basesEmpty: t("bases vacías", "bases empty"),
    runnersOn: (bases: string[]) => t(`corredores en ${bases.join(", ")}`, `runners on ${bases.join(", ")}`),
    firstBase: t("primera", "first"),
    secondBase: t("segunda", "second"),
    thirdBase: t("tercera", "third"),
    todayAccessibility: (dateLabel: string) => t(`Hoy, ${dateLabel}`, `Today, ${dateLabel}`),
    back: t("Atrás", "Back"),
    refresh: t("Actualizar", "Refresh"),
    commentsTab: t("Comentarios", "Comments"),
    commentNickname: t("Tu apodo (ej. ElTigreRD)", "Your nickname"),
    profileTitle: t("Perfil", "Profile"),
    accountTitle: t("Cuenta", "Account"),
    accountGuestDesc: t(
      "Opcional: crea tu @usuario único para comentar en los juegos y sincronizar tu Pick'Em entre iPhone y web.",
      "Optional: claim a unique @username to post game comments and sync your Pick'Em across iPhone and web.",
    ),
    signIn: t("Iniciar sesión", "Sign In"),
    signUp: t("Crear cuenta", "Create Account"),
    signOut: t("Cerrar sesión", "Sign Out"),
    deleteAccount: t("Eliminar cuenta", "Delete Account"),
    deleteAccountTitle: t("¿Eliminar tu cuenta?", "Delete your account?"),
    deleteAccountWarning: t(
      "Esta acción es permanente y eliminará tu perfil, tus comentarios y tus picks de Pick'Em.",
      "This action is permanent and will delete your profile, comments, and Pick'Em history.",
    ),
    confirmDelete: t("Sí, eliminar cuenta", "Yes, delete account"),
    cancel: t("Cancelar", "Cancel"),
    emailLabel: t("Correo electrónico", "Email"),
    passwordLabel: t("Contraseña (mín. 8 caracteres)", "Password (min 8 chars)"),
    usernameLabel: t("Usuario único", "Unique @username"),
    usernameHint: t("3–20 letras, números o guion bajo", "3–20 letters, numbers, or underscores"),
    usernameAvailable: t("Disponible", "Available"),
    usernameTaken: t("No disponible", "Unavailable"),
    saveUsername: t("Guardar usuario", "Save username"),
    saved: t("Guardado", "Saved"),
    signInToComment: t("Inicia sesión para comentar", "Sign in to comment"),
    signInToPick: t("Inicia sesión para jugar Pick'Em", "Sign in to play Pick'Em"),
    commentingAs: t("Comentando como", "Commenting as"),
    playingAs: t("Jugando como", "Playing as"),
    nicknameLabel: t("Apodo", "Nickname"),
    nicknameHelp: t(
      "Se usa en el Pick'Em Diario y en los Comentarios de cada juego. Entre 2 y 24 caracteres.",
      "Used for Daily Pick'Em and game Comments. Between 2 and 24 characters.",
    ),
    nicknameTooShort: t("Usa al menos 2 caracteres.", "Use at least 2 characters."),
    editNickname: t("Cambiar", "Edit"),
    setNicknameInSettings: t("Configura tu apodo en Ajustes →", "Set your nickname in Settings →"),
    nicknameNeededToComment: t(
      "Configura tu apodo en Ajustes para comentar.",
      "Set your nickname in Settings to comment.",
    ),
    commentPlaceholder: t("Escribe tu comentario del juego...", "Drop your take on the game..."),
    sendComment: t("Enviar", "Post"),
    humanCheckLabel: t("Verificación humana", "Human check"),
    humanCheckPlaceholder: t("Tu respuesta...", "Your answer..."),
    humanCheckRequired: t("Completa la verificación humana antes de continuar.", "Complete the human check before continuing."),
    humanCheckRefresh: t("Nueva pregunta", "New question"),
    noCommentsYet: t("Sé el primero en comentar este juego.", "Be the first to comment on this game."),
    reportComment: t("Reportar", "Report"),
    blockUser: t("Bloquear", "Block"),
    commentReportedNotice: t("Gracias. El comentario fue reportado y ocultado.", "Thanks. Comment reported and hidden."),
    userBlockedNotice: t("Usuario bloqueado.", "User blocked."),
    communityTermsPrompt: t(
      "Normas de la comunidad: al comentar aceptas tolerancia cero con contenido ofensivo, acoso, spam o enlaces. ¿Aceptas?",
      "Community Guidelines: by commenting you agree to zero tolerance for objectionable content, harassment, spam, or abusive users. Accept?"
    ),
    pickemTitle: t("Pick'Em Diario", "Daily Pick'Em"),
    pickemSubtitle: t("Elige quién gana antes del primer lanzamiento", "Pick winners before first pitch"),
    pickWinner: t("Tu pick", "Your pick"),
    pickLocked: t("Cerrado", "Locked"),
    pickWin: t("Acertado", "Win"),
    pickLoss: t("Fallado", "Loss"),
    streakLabel: t("Racha", "Streak"),
    newsTitle: t("Noticias LIDOM", "LIDOM News"),
    newsSubtitle: t("Titulares, traspasos y movimientos", "Headlines, trades & roster moves"),
    newsAll: t("Todas", "All"),
    newsLeague: t("LIDOM", "LIDOM"),
    newsIncludeLeague: t("Incluir noticias de LIDOM", "Include LIDOM news"),
    newsCatAll: t("Todo", "All"),
    newsCatTrades: t("Traspasos", "Trades & moves"),
    newsCatFrontOffice: t("Directivos", "Front office"),
    newsBadgeTrade: t("Cambio", "Trade"),
    newsBadgeRoster: t("Movimiento", "Roster"),
    newsBadgeFrontOffice: t("Directivos", "Front office"),
    newsBadgeLeague: t("LIDOM", "LIDOM"),
    newsRefresh: t("Actualizar", "Refresh"),
    newsLoadMore: t("Cargar más", "Load more"),
    newsLoadingMore: t("Cargando…", "Loading…"),
    newsEmpty: t("No hay noticias para este filtro.", "No news items match this filter."),
    newsError: t("No se pudieron cargar las noticias.", "Could not load news."),
    newsRetry: t("Reintentar", "Retry"),
    teamNewsButton: t("Noticias del equipo", "Team news"),
    formatRelativeTime: (iso: string) => {
      const ts = Date.parse(iso);
      if (!Number.isFinite(ts)) return "";
      const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
      if (diffSec < 60) return t("ahora", "just now");
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return t(`hace ${diffMin} min`, `${diffMin}m ago`);
      const diffHr = Math.floor(diffMin / 60);
      if (diffHr < 24) return t(`hace ${diffHr} h`, `${diffHr}h ago`);
      const diffDays = Math.floor(diffHr / 24);
      if (diffDays < 7) return t(`hace ${diffDays} d`, `${diffDays}d ago`);
      return new Date(ts).toLocaleDateString(language === "es" ? "es-DO" : "en-US", {
        month: "short",
        day: "numeric",
      });
    },
    localizeTransaction: (text: string) => {
      if (language !== "es") return text;
      return text
        .replace(/\bassigned to\b/i, "asignado a")
        .replace(/\btraded\b/i, "cambió a")
        .replace(/\bsigned\b/i, "firmó a")
        .replace(/\breleased by\b/i, "dejado en libertad por")
        .replace(/\breleased\b/i, "dejado en libertad")
        .replace(/\bactivated by\b/i, "activado por")
        .replace(/\bplaced on\b/i, "colocado en")
        .replace(/\brecalled by\b/i, "llamado por")
        .replace(/\boptioned to\b/i, "enviado a")
        .replace(/\bselected the contract of\b/i, "seleccionó el contrato de")
        .replace(/\bdesignated for assignment\b/i, "designado para asignación");
    },
    leaderboardTitle: t("Tabla de líderes", "Leaderboard"),
    noLeaderboardYet: t("Aún no hay resultados calificados.", "No graded picks yet."),
    mlbOnlyFilter: t("Solo MLB", "MLB Only"),
    mlbPlayersCount: (count: number) => t(`${count} con experiencia MLB`, `${count} with MLB experience`),
    audioBarLabel: t("Audio del juego", "Game audio"),
    audioSourceLabel: t("Fuente de audio", "Audio source"),
    audioNarration: t("Narración", "Play-by-Play"),
    audioRadio: t("Radio", "Radio"),
    audioPlayLive: t("Narración en vivo", "Live Play-by-Play"),
    audioStop: t("Detener", "Stop"),
    audioListening: t("Escuchando nuevas jugadas en vivo...", "Listening for live plays..."),
    audioNarrationHint: t("Toca para escuchar cada jugada nueva en vivo.", "Tap to hear each new play spoken live."),
    audioNarrationLiveShort: t("Narración en vivo", "Live audio"),
    audioUnsupportedWeb: t("Tu navegador no admite narración por voz. Usa Radio oficial.", "Voice narration isn't supported in this browser. Switch to Radio."),
    audioRadioHubTitle: t("Emisoras oficiales y YouTube", "Official radio & YouTube"),
    audioShowRadio: t("Ver emisoras", "Show stations"),
    audioHideRadio: t("Ocultar", "Hide"),
    audioListenLive: t("Escuchar en vivo", "Listen Live"),
    audioOfficialNote: t("Transmisión oficial de la emisora", "Official station broadcast"),
    awayLabel: t("Visitante", "Away"),
    homeLabel: t("Local", "Home"),
    audioSettingsTitle: t("Audio y Narración", "Audio & Play-by-Play"),
    audioDefaultSourceLabel: t("Fuente predeterminada", "Default audio source"),
    audioVoiceSpeedLabel: t("Velocidad de voz", "Voice speed"),
    audioSpeedSlow: t("Lenta", "Slow"),
    audioSpeedNormal: t("Normal", "Normal"),
    audioSpeedFast: t("Rápida", "Fast"),
    audioDetailLevelLabel: t("Nivel de detalle", "Detail level"),
    audioDetailKeyPlays: t("Jugadas clave", "Key plays"),
    audioDetailEveryPitch: t("Cada lanzamiento", "Every pitch"),
    audioDetailHint: t("Jugadas clave anuncia hits, carreras, outs, boletos y fin de entrada.", "Key plays announces hits, runs, outs, walks, and end of half-innings."),
    localizePlay: (text: string) => {
      if (language !== "es") return text;
      const lower = text.toLowerCase();
      if (lower.includes("ponche") || lower.includes("jonrón") || lower.includes("doble matanza") || lower.includes("sencillo")) return text;
      if (lower.includes("double play")) return `Doble matanza — ${text}`;
      if (lower.includes("homers") || lower.includes("home run")) return `Jonrón — ${text}`;
      if (lower.includes("strikes out swinging")) return `Ponche tirándole — ${text}`;
      if (lower.includes("strikes out") || lower.includes("called out on strikes")) return `Ponche — ${text}`;
      if (lower.includes("walks") || lower.includes("base on balls")) return `Base por bolas — ${text}`;
      if (lower.includes("singles")) return `Sencillo — ${text}`;
      if (lower.includes("doubles")) return `Doble — ${text}`;
      if (lower.includes("triples")) return `Triple — ${text}`;
      if (lower.includes("sac fly") || lower.includes("sacrifice fly")) return `Elevado de sacrificio — ${text}`;
      if (lower.includes("hit by pitch")) return `Pelotazo — ${text}`;
      if (lower.includes("grounds out")) return `Rola de out — ${text}`;
      if (lower.includes("flies out") || lower.includes("pops out")) return `Elevado de out — ${text}`;
      if (lower.includes("lines out")) return `Línea de out — ${text}`;
      return text;
    },
  };
}

export type L10n = ReturnType<typeof createL10n>;
