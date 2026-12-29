import Foundation

enum LocalizedErrors {
    static func server(_ message: String, status: Int? = nil) -> String {
        guard L10n.language == .spanish else { return message }
        if let translated = spanish[message] { return translated }
        if message.hasPrefix("Please wait "), message.hasSuffix("s before posting another comment") {
            let seconds = message.dropFirst("Please wait ".count).dropLast("s before posting another comment".count)
            if let n = Int(seconds) {
                return "Espera \(n) segundos antes de publicar otro comentario."
            }
        }
        if message.lowercased().contains("human verification") {
            return "La verificación humana falló. Inténtalo de nuevo."
        }
        if message.contains("Apple") || message == "identityToken is required" {
            return L10n.appleSignInFailed
        }
        if let status {
            if status == 400 || status == 413 || status == 422 {
                return "La solicitud no es válida. Revisa los datos e inténtalo de nuevo."
            }
            if status == 401 || status == 403 {
                return "No tienes autorización para realizar esta acción."
            }
            if status == 404 { return "No se encontró la información solicitada." }
            if status == 429 { return "Demasiadas solicitudes. Inténtalo de nuevo más tarde." }
            if status >= 500 {
                return "El servicio no está disponible en este momento. Inténtalo de nuevo."
            }
        }
        return L10n.pick("No se pudo completar la solicitud.", "The request could not be completed.")
    }

    static func message(for error: Error) -> String {
        if let api = error as? APIError {
            return api.errorDescription ?? generic
        }
        let ns = error as NSError
        if ns.domain == NSURLErrorDomain {
            switch ns.code {
            case NSURLErrorNotConnectedToInternet, NSURLErrorNetworkConnectionLost, NSURLErrorDataNotAllowed:
                return L10n.pick("No hay conexión a internet. Revisa tu conexión e inténtalo de nuevo.", "There is no internet connection. Check your connection and try again.")
            case NSURLErrorTimedOut:
                return L10n.pick("La conexión tardó demasiado. Inténtalo de nuevo.", "The connection timed out. Try again.")
            case NSURLErrorCancelled:
                return L10n.pick("La solicitud fue cancelada.", "The request was cancelled.")
            default:
                return L10n.pick("No se pudo conectar con el servidor. Inténtalo de nuevo.", "Could not connect to the server. Try again.")
            }
        }
        return generic
    }

    private static var generic: String {
        L10n.pick("Ocurrió un error. Inténtalo de nuevo.", "Something went wrong. Try again.")
    }

    private static let spanish: [String: String] = [
        "username is required": "Escribe un nombre de usuario.",
        "username must be 3 to 20 letters, numbers, or underscores": "El nombre de usuario debe tener entre 3 y 20 letras, números o guiones bajos.",
        "This username is reserved": "Este nombre de usuario está reservado.",
        "Username contains prohibited language": "El nombre de usuario contiene lenguaje prohibido.",
        "email is required": "Escribe tu correo electrónico.",
        "Please enter a valid email address": "Escribe un correo electrónico válido.",
        "password is required": "Escribe tu contraseña.",
        "Password must be at least 8 characters": "La contraseña debe tener al menos 8 caracteres.",
        "Authentication required": "Inicia sesión para continuar.",
        "Invalid username": "Nombre de usuario no válido.",
        "Username is already taken": "Este nombre de usuario ya está en uso.",
        "An account with this email already exists": "Ya existe una cuenta con este correo electrónico.",
        "Invalid email or password": "Correo electrónico o contraseña incorrectos.",
        "Comment contains prohibited language": "El comentario contiene lenguaje prohibido.",
        "nickname is required": "Escribe un apodo.",
        "nickname must be between 2 and 24 characters": "El apodo debe tener entre 2 y 24 caracteres.",
        "body is required": "Escribe un comentario.",
        "Links and URLs are not allowed in comments": "No se permiten enlaces ni direcciones web en los comentarios.",
        "Please avoid repeating the same character excessively": "Evita repetir el mismo carácter en exceso.",
        "body must be between 1 and 280 characters": "El comentario debe tener entre 1 y 280 caracteres.",
        "Unsupported reaction emoji": "Esta reacción no está disponible.",
        "Graded picks cannot be modified": "No se pueden modificar las selecciones ya calificadas.",
        "Human verification challenge is required": "Completa la verificación humana.",
        "Human verification answer is required": "Escribe la respuesta de la verificación humana.",
        "Human verification expired — please try a new question": "La verificación humana venció. Responde una nueva pregunta.",
        "Incorrect human verification answer — please try again": "La respuesta de verificación es incorrecta. Inténtalo de nuevo.",
        "Human verification unavailable": "La verificación humana no está disponible.",
        "Human verification is required": "Debes completar la verificación humana.",
        "Human verification is required to post comments": "Debes completar la verificación humana para comentar.",
        "Too many requests": "Demasiadas solicitudes. Inténtalo de nuevo más tarde.",
        "Game not found": "No se encontró el juego.",
        "Game is not a LIDOM game": "Este juego no pertenece a LIDOM.",
        "Comment not found": "No se encontró el comentario.",
        "Too many reactions — please slow down": "Demasiadas reacciones. Espera un momento.",
        "You are commenting too quickly — please wait a minute": "Estás comentando demasiado rápido. Espera un minuto.",
        "Hourly comment limit reached — please try again later": "Alcanzaste el límite de comentarios por hora. Inténtalo más tarde.",
        "You already posted this comment recently": "Ya publicaste este comentario hace poco.",
        "This exact comment was just posted": "Este mismo comentario se acaba de publicar.",
        "Unknown LIDOM team": "Equipo de LIDOM desconocido.",
        "Authentication required to view user picks": "Inicia sesión para ver tus selecciones.",
        "Picks are locked once the game has started": "No se pueden cambiar las selecciones después de comenzar el juego.",
        "Unable to determine official game date": "No se pudo determinar la fecha oficial del juego.",
        "Not found": "No se encontró la información solicitada.",
        "Upstream or internal error": "El servicio no está disponible en este momento. Inténtalo de nuevo.",
        "pickedTeamId must be one of the teams in this game": "Elige uno de los equipos de este juego."
    ]
}
