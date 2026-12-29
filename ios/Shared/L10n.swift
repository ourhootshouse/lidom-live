import Foundation

enum L10n {
    static var language: AppLanguage { AppLanguage.storedOrDefault }

    static func pick(_ spanish: String, _ english: String) -> String {
        language == .english ? english : spanish
    }

    // MARK: - Tabs
    static var tabScores: String { pick("Marcadores", "Scores") }
    static var tabNews: String { pick("Noticias", "News") }
    static var tabStandings: String { pick("Posiciones", "Standings") }
    static var tabTeams: String { pick("Equipos", "Teams") }
    static var tabSchedule: String { pick("Calendario", "Schedule") }
    static var tabSettings: String { pick("Ajustes", "Settings") }

    // MARK: - Scores & Date Strip
    static var scoresSubtitle: String { pick("Marcadores LIDOM en vivo", "LIDOM scores, live") }
    static var yourTeam: String { pick("TU EQUIPO", "YOUR TEAM") }
    static var today: String { pick("HOY", "TODAY") }
    static var todayShort: String { pick("Hoy", "Today") }
    static var jumpToToday: String { pick("Ir a hoy", "Jump to Today") }
    static var pickADate: String { pick("Elegir fecha", "Pick a Date") }
    static var live: String { pick("EN VIVO", "LIVE") }
    static var liveAccessibility: String { pick("En vivo", "Live") }
    static var final: String { pick("FINAL", "FINAL") }
    static var noGamesScheduled: String { pick("No hay juegos programados", "No games scheduled") }
    static var noGamesScheduledMessage: String {
        pick(
            "LIDOM no juega en esta fecha. Desliza la tira de fechas para encontrar la próxima jornada.",
            "LIDOM is off on this date. Swipe the date strip to find the next slate."
        )
    }
    static var pinLiveActivity: String { pick("Fijar Actividad en Vivo", "Pin Live Activity") }
    static var liveActivityActive: String { pick("Actividad en Vivo Activa", "Live Activity Active") }
    static var teamFallback: String { pick("Equipo", "Team") }
    static var close: String { pick("Cerrar", "Close") }
    static var selected: String { pick("seleccionado", "selected") }
    static var calendar: String { pick("Calendario", "Calendar") }

    // MARK: - Favorite Team Picker & Onboarding
    static var favoriteTeam: String { pick("Equipo Favorito", "Favorite Team") }
    static var chooseYourTeam: String { pick("Elige tu equipo", "Choose Your Team") }
    static var chooseATeam: String { pick("Elige un equipo", "Choose a team") }
    static var continueTitle: String { pick("Continuar", "Continue") }
    static var skip: String { pick("Omitir", "Skip") }
    static var onboardingMessage: String {
        pick(
            "Fijaremos su marcador en vivo, calendario y alertas en la parte superior de la app.",
            "We’ll pin their live score, schedule, and alerts to the top of the app."
        )
    }

    static func continueWith(_ teamName: String) -> String {
        pick("Continuar con \(teamName)", "Continue with \(teamName)")
    }

    // MARK: - Game Detail
    static var boxScore: String { pick("Estadísticas", "Box Score") }
    static var playByPlay: String { pick("Jugadas", "Plays") }
    static var info: String { pick("Resumen", "Info") }
    static var batting: String { pick("Bateo", "Batting") }
    static var pitching: String { pick("Pitcheo", "Pitching") }
    static var top: String { pick("Alta", "Top") }
    static var bot: String { pick("Baja", "Bot") }
    static var innings: String { pick("Entradas", "Innings") }
    static var balls: String { pick("Bolas", "Balls") }
    static var strikes: String { "Strikes" }
    static var outs: String { "Outs" }
    static var game: String { pick("Juego", "Game") }
    static var pinToLockScreen: String { pick("Fijar en pantalla de bloqueo", "Pin to Lock Screen") }
    static var unpinFromLockScreen: String { pick("Quitar de pantalla de bloqueo", "Unpin from Lock Screen") }
    static var linescore: String { pick("Pizarra", "Linescore") }
    static var linescorePending: String { pick("Pizarra pendiente", "Linescore pending") }
    static var linescorePendingMessage: String {
        pick("Las estadísticas del juego se llenan después del primer lanzamiento.", "The box score fills in after first pitch.")
    }
    static var playerStatsPending: String { pick("Estadísticas pendientes", "Player stats pending") }
    static var playerStatsPendingMessage: String {
        pick(
            "Las tablas de bateo y pitcheo aparecen cuando se publican las estadísticas del juego.",
            "Batting and pitching tables appear once the box score is posted."
        )
    }
    static var totals: String { pick("Totales", "Totals") }
    static var noPlaysYet: String { pick("Aún no hay jugadas", "No plays yet") }
    static var noPlaysYetMessage: String {
        pick("La jugada a jugada aparece después del primer lanzamiento.", "Play-by-play appears after first pitch.")
    }
    static var scorePlay: String { pick("CARRERA", "SCORE") }
    static var status: String { pick("Estado", "Status") }
    static var type: String { pick("Tipo", "Type") }
    static var date: String { pick("Fecha", "Date") }
    static var firstPitch: String { pick("Primer lanzamiento", "First pitch") }
    static var venue: String { pick("Estadio", "Venue") }
    static var probablePitchers: String { pick("Lanzadores probables", "Probable pitchers") }
    static var lastPlay: String { pick("Última jugada", "Last play") }
    static var tbd: String { pick("Por definir", "TBD") }
    static var inning: String { pick("ENTRADA", "INNING") }
    static var runsAbbr: String { pick("C", "R") }
    static var hitsAbbr: String { "H" }
    static var errorsAbbr: String { "E" }

    static func vsPitcher(_ name: String) -> String {
        pick("vs \(name)", "vs \(name)")
    }

    static func inningHalf(isTop: Bool, inning: Int) -> String {
        "\(isTop ? top.uppercased() : bot.uppercased()) \(inning)"
    }

    // MARK: - Standings
    static var regularSeason: String { pick("Temporada Regular", "Regular Season") }
    static var roundRobin: String { "Round Robin" }
    static var playoffCut: String { pick("Clasifican", "Playoff Cut") }
    static var winsAbbr: String { pick("G", "W") }
    static var lossesAbbr: String { pick("P", "L") }
    static var pctAbbr: String { pick("%", "PCT") }
    static var gamesBackAbbr: String { pick("JD", "GB") }
    static var streakAbbr: String { pick("RACHA", "STRK") }
    static var diffAbbr: String { pick("DIF", "DIFF") }
    static var teamHeader: String { pick("EQUIPO", "TEAM") }
    static var playoffLine: String { pick("LÍNEA DE CLASIFICACIÓN", "PLAYOFF LINE") }
    static var finalLine: String { pick("LÍNEA FINAL", "FINAL LINE") }
    static var roundRobinNotStarted: String { pick("Round Robin no ha comenzado", "Round Robin not started") }
    static var roundRobinNotStartedMessage: String {
        pick("Las posiciones del Round Robin aparecen cuando comienza la serie.", "Round Robin standings appear once the series begins.")
    }
    static var noStandingsYet: String { pick("Aún no hay posiciones", "No standings yet") }
    static var noStandingsYetMessage: String {
        pick("Las posiciones aparecerán cuando comience la temporada.", "Standings will show up when the season is underway.")
    }

    static func diffText(_ value: Int) -> String {
        let signed = value > 0 ? "+\(value)" : "\(value)"
        return "\(signed) \(diffAbbr)"
    }

    static func localizedStreak(_ raw: String) -> String {
        guard language == .spanish else { return raw }
        if raw.hasPrefix("W") { return "G" + raw.dropFirst() }
        if raw.hasPrefix("L") { return "P" + raw.dropFirst() }
        return raw
    }

    // MARK: - Teams & Rosters
    static var roster: String { pick("Plantilla", "Roster") }
    static var schedule: String { pick("Calendario", "Schedule") }
    static var all: String { pick("Todos", "All") }
    static var pitchers: String { pick("Lanzadores", "Pitchers") }
    static var catchers: String { pick("Receptores", "Catchers") }
    static var infield: String { pick("Cuadro", "Infield") }
    static var outfield: String { pick("Jardines", "Outfield") }
    static var batsThrows: String { pick("Batea/Lanza", "B/T") }
    static var teamsSubtitle: String { pick("Plantillas, récords y calendarios de los equipos", "Rosters, records, and club schedules") }
    static var searchPlayers: String { pick("Buscar jugadores", "Search players") }
    static var noPlayersInFilter: String { pick("No hay jugadores en este filtro", "No players in this filter") }
    static var noPlayersInFilterMessage: String {
        pick("Prueba otro grupo de posiciones para ver el resto de la plantilla.", "Try another position group to see the rest of the roster.")
    }
    static var upcoming: String { pick("PRÓXIMOS", "UPCOMING") }
    static var recent: String { pick("RECIENTES", "RECENT") }
    static var noGamesInWindow: String { pick("No hay juegos en este período", "No games in this window") }
    static var noGamesInWindowTeamMessage: String {
        pick("Tu equipo favorito no tiene juegos en las próximas semanas.", "Your favorite team has no games in the next few weeks.")
    }
    static var noGamesInWindowLeagueMessage: String {
        pick("La jornada de LIDOM está vacía en este período.", "The LIDOM slate is empty for this window.")
    }
    static var noGamesInWindowSeriesMessage: String {
        pick("Vuelve cuando se publique la próxima serie.", "Check back when the next series is posted.")
    }
    static var myTeam: String { pick("Mi Equipo", "My Team") }
    static var allTeams: String { pick("Todos los Equipos", "All Teams") }

    // MARK: - Settings & Ads
    static var languageTitle: String { pick("Idioma", "Language") }
    static var notifications: String { pick("Notificaciones", "Notifications") }
    static var ads: String { pick("Anuncios", "Ads") }
    static var testAdsActive: String { pick("Anuncios de Prueba Activos", "Test Ads Active") }
    static var liveAdsActive: String { pick("Anuncios en Vivo Activos", "Live Ads Active") }
    static var privacyOptions: String { pick("Opciones de privacidad de anuncios", "Ad privacy options") }
    static var previewPopUpAd: String { pick("Probar Anuncio Pop-Up", "Preview Pop-Up Ad") }
    static var pushAlerts: String { pick("Alertas push", "Push alerts") }
    static var gameStart: String { pick("Inicio del juego", "Game start") }
    static var scoreChanges: String { pick("Cambios en el marcador", "Score changes") }
    static var finalScore: String { pick("Marcador final", "Final score") }
    static var permission: String { pick("Permiso", "Permission") }
    static var allowed: String { pick("Permitido", "Allowed") }
    static var denied: String { pick("Denegado", "Denied") }
    static var notRequested: String { pick("No solicitado", "Not requested") }
    static var unknown: String { pick("Desconocido", "Unknown") }
    static var requestPushPermission: String { pick("Solicitar permiso de notificaciones", "Request push permission") }
    static var syncAlertPreferences: String { pick("Sincronizar preferencias de alertas", "Sync alert preferences") }
    static var liveActivities: String { pick("Actividades en Vivo", "Live Activities") }
    static var liveActivitiesMessage: String {
        pick(
            "Fija un juego en vivo desde Marcadores o el detalle del juego para seguir la entrada, las bases y el marcador en la pantalla de bloqueo y Dynamic Island.",
            "Pin a live game from Scores or Game Detail to follow the inning, bases, and score on the Lock Screen and Dynamic Island."
        )
    }
    static var adsMode: String { pick("Modo", "Mode") }
    static var adsMessage: String {
        pick(
            "Los banners se quedan fijos encima de la barra de pestañas. Los anuncios pop-up aparecen después de algunas acciones de navegación, con una pausa corta entre cada uno.",
            "Banner ads stay docked above the tab bar. Pop-up ads appear after a few natural navigation actions, with a short cooldown between shows."
        )
    }
    static var developer: String { pick("Desarrollador", "Developer") }
    static var workerURL: String { pick("URL del Worker", "Worker URL") }
    static var useMockPreviewData: String { pick("Usar datos de prueba", "Use mock preview data") }

    static func productionAPI(_ url: String) -> String {
        pick("La API de producción es \(url).", "The production API is \(url).")
    }

    // MARK: - Errors
    static var invalidBackendURL: String { pick("La URL del backend no es válida.", "The backend URL is invalid.") }
    static func serverReturnedHTTP(_ code: Int) -> String {
        pick("El servidor respondió HTTP \(code).", "Server returned HTTP \(code).")
    }
    static func couldNotDecode(_ detail: String) -> String {
        pick("No se pudo leer la respuesta: \(detail)", "Could not decode response: \(detail)")
    }
    static var liveActivitiesDisabled: String {
        pick("Las Actividades en Vivo están desactivadas en Ajustes.", "Live Activities are disabled in Settings.")
    }

    // MARK: - Dates
    static func startsInDays(_ days: Int) -> String {
        if days == 1 {
            return pick("Comienza en 1 día", "Starts in 1 day")
        }
        return pick("Comienza en \(days) días", "Starts in \(days) days")
    }

    static func startsInHoursMinutes(hours: Int, minutes: Int) -> String {
        pick("Comienza en \(hours)h \(minutes)m", "Starts in \(hours)h \(minutes)m")
    }

    static func startsInMinutes(_ minutes: Int) -> String {
        pick("Comienza en \(minutes)m", "Starts in \(minutes)m")
    }

    static func weekdayAbbreviation(for date: Date, calendar: Calendar) -> String {
        if language == .spanish {
            let weekday = calendar.component(.weekday, from: date)
            let labels = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"]
            let index = max(0, min(labels.count - 1, weekday - 1))
            return labels[index]
        }
        let formatter = DateFormatter()
        formatter.calendar = calendar
        formatter.timeZone = calendar.timeZone
        formatter.locale = language.locale
        formatter.dateFormat = "EEE"
        return formatter.string(from: date).uppercased()
    }

    // MARK: - API labels
    static func gameTypeLabel(_ raw: String) -> String {
        switch raw {
        case "Regular", "Regular Season":
            return pick("Regular", "Regular")
        case "Round Robin":
            return roundRobin
        case "Finals":
            return pick("Finales", "Finals")
        case "All-Star":
            return pick("Estrellas", "All-Star")
        case "Game":
            return game
        default:
            return raw
        }
    }

    static func detailedState(_ raw: String) -> String {
        switch raw.lowercased() {
        case "in progress", "live":
            return pick("En juego", "In Progress")
        case "scheduled", "pre-game", "preview":
            return pick("Programado", "Scheduled")
        case "final", "game over", "completed early":
            return pick("Final", "Final")
        case "warmup":
            return pick("Calentamiento", "Warmup")
        case "delayed", "delayed start":
            return pick("Retrasado", "Delayed")
        case "postponed":
            return pick("Pospuesto", "Postponed")
        case "cancelled", "canceled":
            return pick("Cancelado", "Cancelled")
        case "suspended":
            return pick("Suspendido", "Suspended")
        default:
            let value = raw.lowercased()
            if language == .spanish {
                if value.hasPrefix("delayed") { return "Retrasado" }
                if value.hasPrefix("postponed") { return "Pospuesto" }
                if value.hasPrefix("suspended") { return "Suspendido" }
                if value.hasPrefix("cancelled") || value.hasPrefix("canceled") { return "Cancelado" }
                if value.hasPrefix("final") { return "Final" }
                switch value {
                case "manager challenge", "umpire review", "instant challenge": return "Revisión de jugada"
                case "pre-game: warmup", "pregame": return "Antes del juego"
                case "delayed start": return "Inicio retrasado"
                default: return raw
                }
            }
            return raw
        }
    }

    static func liveActivityStatus(_ raw: String) -> String {
        let value = raw.lowercased()
        if value.contains("final") || value.contains("game over") {
            return final
        }
        if value.contains("progress") || value.contains("live") || value.contains("warmup") {
            return live
        }
        return detailedState(raw).uppercased()
    }

    static func rosterGroup(_ raw: String) -> String {
        switch raw {
        case "Pitchers": return pitchers
        case "Catchers": return catchers
        case "Infielders": return infield
        case "Outfielders": return outfield
        case "Other": return pick("Otros", "Other")
        default: return raw
        }
    }

    static func positionName(_ raw: String) -> String {
        switch raw.lowercased() {
        case "pitcher": return pick("Lanzador", "Pitcher")
        case "catcher": return pick("Receptor", "Catcher")
        case "first base", "first baseman": return pick("Primera base", "First Base")
        case "second base", "second baseman": return pick("Segunda base", "Second Base")
        case "third base", "third baseman": return pick("Tercera base", "Third Base")
        case "shortstop": return pick("Campocorto", "Shortstop")
        case "left field", "left fielder": return pick("Jardín izquierdo", "Left Field")
        case "center field", "center fielder": return pick("Jardín central", "Center Field")
        case "right field", "right fielder": return pick("Jardín derecho", "Right Field")
        case "outfielder", "outfield": return pick("Jardinero", "Outfielder")
        case "infielder", "infield": return pick("Cuadro", "Infielder")
        case "designated hitter": return pick("Bateador designado", "Designated Hitter")
        case "pinch hitter": return pick("Bateador emergente", "Pinch Hitter")
        case "pinch runner": return pick("Corredor emergente", "Pinch Runner")
        case "two-way player": return pick("Jugador de dos vías", "Two-Way Player")
        default: return raw
        }
    }

    static func playerStatus(_ raw: String) -> String {
        switch raw.lowercased() {
        case "active": return pick("Activo", "Active")
        case "inactive": return pick("Inactivo", "Inactive")
        case "injured": return pick("Lesionado", "Injured")
        case "released": return pick("Dejado en libertad", "Released")
        case "reserved", "reserve": return pick("Reservado", "Reserved")
        default: return raw
        }
    }

    // MARK: - Accessibility
    static func outsCount(_ count: Int) -> String {
        pick("\(count) outs", "\(count) outs")
    }

    static var basesEmpty: String { pick("bases vacías", "bases empty") }

    static func runnersOn(_ bases: [String]) -> String {
        pick("corredores en \(bases.joined(separator: ", "))", "runners on \(bases.joined(separator: ", "))")
    }

    static var firstBase: String { pick("primera", "first") }
    static var secondBase: String { pick("segunda", "second") }
    static var thirdBase: String { pick("tercera", "third") }

    static func todayAccessibility(_ dateLabel: String) -> String {
        pick("Hoy, \(dateLabel)", "Today, \(dateLabel)")
    }

    // MARK: - Live Activity Follow & Preview
    static var followLive: String { pick("Seguir en vivo", "Follow Live") }
    static var onLockScreen: String { pick("En pantalla de bloqueo", "On Lock Screen") }
    static var previewLiveActivityTitle: String { pick("Prueba una Live Activity", "Try a Live Activity") }
    static var previewLiveActivitySubtitle: String {
        pick(
            "Mira cómo se ve el juego en vivo en tu pantalla de bloqueo y Dynamic Island.",
            "See how a live game looks on your Lock Screen and Dynamic Island."
        )
    }
    static var startSampleGame: String { pick("Iniciar juego de prueba", "Start Sample Game") }
    static var simulateNextPlay: String { pick("Simular siguiente jugada", "Simulate Next Play") }
    static var endPreview: String { pick("Terminar prueba", "End Preview") }

    // MARK: - Comments
    static var commentsTab: String { pick("Comentarios", "Comments") }
    static var commentNicknamePlaceholder: String { pick("Tu apodo (ej. ElTigreRD)", "Your nickname") }
    static var profileTitle: String { pick("Perfil", "Profile") }
    static var nicknameLabel: String { pick("Apodo", "Nickname") }
    static var nicknameHelp: String {
        pick(
            "Se usa en el Pick'Em Diario y en los Comentarios de cada juego. Entre 2 y 24 caracteres.",
            "Used for Daily Pick'Em and game Comments. Between 2 and 24 characters."
        )
    }
    static var nicknameTooShort: String { pick("Usa al menos 2 caracteres.", "Use at least 2 characters.") }
    static var editNickname: String { pick("Cambiar", "Edit") }
    static var setNicknameInSettings: String { pick("Configura tu apodo en Ajustes", "Set nickname in Settings") }
    static var nicknameNeededToComment: String {
        pick("Configura tu apodo en Ajustes para comentar.", "Set your nickname in Settings to comment.")
    }
    static func nicknameDisplay(_ nickname: String) -> String {
        pick("Apodo: \(nickname)", "Nickname: \(nickname)")
    }
    static var commentBodyPlaceholder: String { pick("Escribe tu comentario del juego...", "Drop your take on the game...") }
    static var sendComment: String { pick("Enviar", "Post") }
    static var noCommentsYet: String {
        pick("Sé el primero en comentar este juego.", "Be the first to comment on this game.")
    }

    // MARK: - Pick'Em
    static var pickemTitle: String { pick("Pick'Em Diario", "Daily Pick'Em") }
    static var pickemSubtitle: String { pick("Elige quién gana antes del primer lanzamiento", "Pick winners before first pitch") }
    static var pickWinner: String { pick("Tu pick", "Your pick") }
    static var pickLocked: String { pick("Cerrado", "Locked") }
    static var pickWin: String { pick("Acertado", "Win") }
    static var pickLoss: String { pick("Fallado", "Loss") }
    static var streakLabel: String { pick("Racha", "Streak") }
    static var leaderboardTitle: String { pick("Tabla de líderes", "Leaderboard") }
    static var noLeaderboardYet: String { pick("Aún no hay resultados calificados.", "No graded picks yet.") }

    static var done: String { pick("Listo", "Done") }

    // MARK: - User Accounts & Auth
    static var accountTitle: String { pick("Cuenta", "Account") }
    static var accountGuestDesc: String {
        pick(
            "Opcional: crea tu @usuario único para comentar en los juegos y sincronizar tu Pick'Em entre iPhone y web.",
            "Optional: claim a unique @username to post game comments and sync your Pick'Em across iPhone and web."
        )
    }
    static var signInWithEmail: String { pick("Iniciar sesión con correo", "Sign in with Email") }
    static var signIn: String { pick("Iniciar sesión", "Sign In") }
    static var signUp: String { pick("Crear cuenta", "Create Account") }
    static var signOut: String { pick("Cerrar sesión", "Sign Out") }
    static var deleteAccount: String { pick("Eliminar cuenta", "Delete Account") }
    static var deleteAccountTitle: String { pick("¿Eliminar tu cuenta?", "Delete your account?") }
    static var deleteAccountWarning: String {
        pick(
            "Esta acción es permanente y eliminará tu perfil, tus comentarios y tus picks de Pick'Em.",
            "This action is permanent and will delete your profile, comments, and Pick'Em history."
        )
    }
    static var confirmDelete: String { pick("Eliminar definitivamente", "Delete permanently") }
    static var emailLabel: String { pick("Correo electrónico", "Email") }
    static var passwordLabel: String { pick("Contraseña (mín. 8 caracteres)", "Password (min 8 chars)") }
    static var usernameLabel: String { pick("Usuario único", "Unique @username") }
    static var usernameHint: String { pick("3–20 letras, números o guion bajo", "3–20 letters, numbers, or underscores") }
    static var usernameAvailable: String { pick("Disponible", "Available") }
    static var usernameTaken: String { pick("No disponible", "Unavailable") }
    static var pickYourUsername: String { pick("Elige tu @usuario", "Pick your @username") }
    static var pickYourUsernameDesc: String {
        pick(
            "Este será tu identificador único en Comentarios y en la Tabla de Líderes.",
            "This will be your unique handle in Comments and on the Pick'Em Leaderboard."
        )
    }
    static var saveUsername: String { pick("Guardar usuario", "Save username") }
    static var saved: String { pick("Guardado", "Saved") }
    static var signInToComment: String { pick("Inicia sesión para comentar", "Sign in to comment") }
    static var signInToPick: String { pick("Inicia sesión para jugar Pick'Em", "Sign in to play Pick'Em") }
    static func commentingAs(_ username: String) -> String {
        pick("Comentando como @\(username)", "Commenting as @\(username)")
    }
    static func playingAs(_ username: String) -> String {
        pick("Jugando como @\(username)", "Playing as @\(username)")
    }
    static var appleSignInFailed: String {
        pick("No se pudo completar el inicio con Apple.", "Could not complete Sign in with Apple.")
    }
    static var orDivider: String { pick("o con correo", "or with email") }
    static var humanCheckLabel: String { pick("Verificación humana", "Human check") }
    static var humanCheckPlaceholder: String { pick("Tu respuesta...", "Your answer...") }
    static var humanCheckRefresh: String { pick("Nueva pregunta", "New question") }

    // MARK: - MLB Watch
    static var mlbOnlyFilter: String { pick("Solo MLB", "MLB Only") }
    static func mlbPlayersCount(_ count: Int) -> String {
        pick("\(count) con experiencia MLB", "\(count) with MLB experience")
    }
    static func mlbDebutLabel(_ year: Int) -> String {
        pick("MLB '\(String(year).suffix(2))", "MLB '\(String(year).suffix(2))")
    }

    // MARK: - Gamecast Audio & Radio
    static var audioNarration: String { pick("Narración", "Play-by-Play") }
    static var audioRadio: String { pick("Radio", "Radio") }
    static var audioPlayLive: String { pick("Narración en vivo", "Live Play-by-Play") }
    static var audioStop: String { pick("Detener", "Stop") }
    static var audioListening: String { pick("Escuchando nuevas jugadas en vivo...", "Listening for live plays...") }
    static var audioNarrationHint: String { pick("Toca para escuchar cada jugada nueva en vivo.", "Tap to hear each new play spoken live.") }
    static var audioNarrationLiveShort: String { pick("Narración en vivo", "Live audio") }
    static var audioRadioHubTitle: String { pick("Emisoras oficiales y YouTube", "Official radio & YouTube") }
    static var audioShowRadio: String { pick("Ver emisoras", "Show stations") }
    static var audioHideRadio: String { pick("Ocultar", "Hide") }
    static var audioListenLive: String { pick("Escuchar en vivo", "Listen Live") }
    static var audioOfficialNote: String { pick("Transmisión oficial de la emisora", "Official station broadcast") }
    static var awayLabel: String { pick("Visitante", "Away") }
    static var homeLabel: String { pick("Local", "Home") }
    static var audioSettingsTitle: String { pick("Audio y Narración", "Audio & Play-by-Play") }
    static var audioDefaultSourceLabel: String { pick("Fuente predeterminada", "Default audio source") }
    static var audioVoiceSpeedLabel: String { pick("Velocidad de voz", "Voice speed") }
    static var audioSpeedSlow: String { pick("Lenta", "Slow") }
    static var audioSpeedNormal: String { pick("Normal", "Normal") }
    static var audioSpeedFast: String { pick("Rápida", "Fast") }
    static var audioDetailLevelLabel: String { pick("Nivel de detalle", "Detail level") }
    static func audioDetailTitle(_ level: AudioDetailLevel, language: AppLanguage) -> String {
        switch level {
        case .keyPlays:
            return language == .english ? "Key plays" : "Jugadas clave"
        case .everyPitch:
            return language == .english ? "Every pitch" : "Cada lanzamiento"
        }
    }
    static var audioDetailEveryPitchHint: String {
        pick(
            "Cada lanzamiento anuncia todas las jugadas, la cuenta de bolas y strikes, y el inicio de cada media entrada.",
            "Every pitch announces all plays, the ball and strike count, and the start of each half-inning."
        )
    }
    static var audioDetailHint: String {
        pick(
            "Jugadas clave anuncia hits, carreras, outs, boletos y fin de entrada.",
            "Key plays announces hits, runs, outs, walks, and end of half-innings."
        )
    }

    // MARK: - News
    static var newsTitle: String { pick("Noticias LIDOM", "LIDOM News") }
    static var newsSubtitle: String { pick("Titulares, traspasos y movimientos", "Headlines, trades & roster moves") }
    static var newsAll: String { pick("Todas", "All") }
    static var newsLeague: String { pick("LIDOM", "LIDOM") }
    static var newsIncludeLeague: String { pick("Incluir noticias de LIDOM", "Include LIDOM news") }
    static var newsCatAll: String { pick("Todo", "All") }
    static var newsCatTrades: String { pick("Traspasos", "Trades & moves") }
    static var newsCatFrontOffice: String { pick("Directivos", "Front office") }
    static var newsBadgeTrade: String { pick("Cambio", "Trade") }
    static var newsBadgeRoster: String { pick("Movimiento", "Roster") }
    static var newsBadgeFrontOffice: String { pick("Directivos", "Front office") }
    static var newsEmpty: String { pick("No hay noticias para este filtro.", "No news items match this filter.") }
    static var newsError: String { pick("No se pudieron cargar las noticias.", "Could not load news.") }
    static var newsRetry: String { pick("Reintentar", "Retry") }
    static var newsLoadMore: String { pick("Cargar más", "Load more") }
    static var teamNewsButton: String { pick("Noticias del equipo", "Team news") }

    static func relativeTime(from isoString: String) -> String {
        let f1 = ISO8601DateFormatter()
        f1.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let f2 = ISO8601DateFormatter()
        f2.formatOptions = [.withInternetDateTime]
        guard let date = f1.date(from: isoString) ?? f2.date(from: isoString) else { return "" }
        let diff = max(0, Int(Date().timeIntervalSince(date)))
        if diff < 60 { return pick("ahora", "just now") }
        let mins = diff / 60
        if mins < 60 { return pick("hace \(mins) min", "\(mins)m ago") }
        let hrs = mins / 60
        if hrs < 24 { return pick("hace \(hrs) h", "\(hrs)h ago") }
        let days = hrs / 24
        if days < 7 { return pick("hace \(days) d", "\(days)d ago") }
        let df = DateFormatter()
        df.locale = language.locale
        df.setLocalizedDateFormatFromTemplate("MMMd")
        return df.string(from: date)
    }

    static func localizeTransaction(_ text: String) -> String {
        guard language == .spanish else { return text }
        let replacements: [(String, String)] = [
            ("assigned to", "asignado a"),
            ("released by", "dejado en libertad por"),
            ("activated by", "activado por"),
            ("placed on", "colocado en"),
            ("recalled by", "llamado por"),
            ("optioned to", "enviado a"),
            ("selected the contract of", "seleccionó el contrato de"),
            ("designated for assignment", "designado para asignación"),
            ("traded", "cambió a"),
            ("signed as a free agent", "firmó como agente libre"),
            ("signed free agent", "firmó como agente libre a"),
            ("signed", "firmó a"),
            ("released", "dejado en libertad"),
            ("sent outright to", "enviado directamente a"),
            ("transferred to", "transferido a"),
            ("from the", "de"),
            ("10-day injured list", "lista de lesionados por 10 días"),
            ("7-day injured list", "lista de lesionados por 7 días"),
            ("15-day injured list", "lista de lesionados por 15 días"),
            ("60-day injured list", "lista de lesionados por 60 días"),
            ("injured list", "lista de lesionados"),
            ("disabled list", "lista de lesionados"),
            ("reserve list", "lista de reservas"),
            ("restricted list", "lista de restringidos"),
            ("suspended list", "lista de suspendidos"),
            ("elected free agency", "eligió la agencia libre"),
            ("claimed off waivers by", "reclamado por"),
            ("acquired", "adquirió a"),
            ("activated", "activó a"),
            ("reinstated", "reincorporó a"),
            ("suspended", "suspendido"),
            ("retired", "se retiró"),
            ("returned to", "regresó a"),
            ("recalled", "llamó a"),
            ("optioned", "envió a ligas menores a"),
            ("from", "de"),
            ("to", "a")
        ]
        let keys: [String] = replacements.map { $0.0 }
        let sortedKeys: [String] = keys.sorted { lhs, rhs in
            if lhs.count == rhs.count { return lhs < rhs }
            return lhs.count > rhs.count
        }
        let escaped: [String] = sortedKeys.map { NSRegularExpression.escapedPattern(for: $0) }
        let alternatives: String = escaped.joined(separator: "|")
        let pattern: String = "(?<![\\p{L}\\p{N}])(?:" + alternatives + ")(?![\\p{L}\\p{N}])"
        guard let regex = try? NSRegularExpression(pattern: pattern, options: [.caseInsensitive]) else {
            return text
        }

        var out = text
        var position = ""
        let prefixes: [(String, String)] = [
            ("RHP ", "Lanzador derecho "), ("LHP ", "Lanzador zurdo "),
            ("SS ", "Campocorto "), ("C ", "Receptor "),
            ("1B ", "Primera base "), ("2B ", "Segunda base "), ("3B ", "Tercera base "),
            ("LF ", "Jardinero izquierdo "), ("CF ", "Jardinero central "),
            ("RF ", "Jardinero derecho "), ("OF ", "Jardinero "),
            ("IF ", "Cuadro "), ("DH ", "Bateador designado "), ("P ", "Lanzador ")
        ]
        for (prefix, translated) in prefixes where out.hasPrefix(prefix) {
            position = translated
            out = String(out.dropFirst(prefix.count))
            break
        }

        let source = out as NSString
        let matches = regex.matches(in: out, range: NSRange(location: 0, length: source.length))
        // Leave unrelated headline text alone unless it contains a transaction.
        let actions = Set(replacements.map { $0.0 }).subtracting(["from", "to", "from the"])
        guard matches.contains(where: { actions.contains(source.substring(with: $0.range).lowercased()) }) else {
            return text
        }
        var result = ""
        var offset = 0
        for match in matches {
            result += source.substring(with: NSRange(location: offset, length: match.range.location - offset))
            let key = source.substring(with: match.range).lowercased()
            result += replacements.first(where: { $0.0 == key })?.1 ?? key
            offset = NSMaxRange(match.range)
        }
        result += source.substring(from: offset)
        return position + result
    }

    // MARK: - Comment Moderation (Guideline 1.2)
    static var reportComment: String { pick("Reportar comentario", "Report Comment") }
    static var commentReportedNotice: String { pick("Gracias. El comentario fue reportado y ocultado.", "Thanks. The comment has been reported and hidden.") }
    static func blockUser(_ name: String) -> String { pick("Bloquear a \(name)", "Block \(name)") }
    static func userBlockedNotice(_ name: String) -> String { pick("Has bloqueado a \(name).", "Blocked \(name).") }
    static var communityTermsTitle: String { pick("Normas de la comunidad", "Community Guidelines") }
    static var communityTermsMessage: String {
        pick(
            "Al comentar aceptas tolerancia cero con contenido ofensivo, acoso, spam o enlaces. Los infractores serán removidos.",
            "By commenting you agree to zero tolerance for objectionable content, harassment, spam, or abusive users. Violators will be removed."
        )
    }
    static var acceptAndPost: String { pick("Aceptar y publicar", "Accept & Post") }
    static var cancel: String { pick("Cancelar", "Cancel") }
}
