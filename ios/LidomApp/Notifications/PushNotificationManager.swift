import Foundation
import UIKit
import UserNotifications

@MainActor
final class PushNotificationManager: NSObject, ObservableObject, UNUserNotificationCenterDelegate {
    @Published var authorizationStatus: UNAuthorizationStatus = .notDetermined
    @Published var lastError: String?

    private let api: APIClient
    private weak var preferences: PreferencesStore?

    init(api: APIClient) {
        self.api = api
        super.init()
        UNUserNotificationCenter.current().delegate = self
    }

    func attach(preferences: PreferencesStore) {
        self.preferences = preferences
    }

    func refreshStatus() async {
        let settings = await UNUserNotificationCenter.current().notificationSettings()
        authorizationStatus = settings.authorizationStatus
    }

    func requestAuthorizationAndRegister() async {
        do {
            let granted = try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound])
            await refreshStatus()
            if granted {
                UIApplication.shared.registerForRemoteNotifications()
            }
        } catch {
            lastError = LocalizedErrors.message(for: error)
        }
    }

    func handleDeviceToken(_ tokenData: Data) {
        let token = tokenData.map { String(format: "%02x", $0) }.joined()
        preferences?.deviceToken = token
        Task { await syncRegistration() }
    }

    func syncRegistration() async {
        guard let preferences, let token = preferences.deviceToken else { return }
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        do {
            try await api.registerDevice(
                token: token,
                favoriteTeamId: preferences.favoriteTeamId,
                gameStart: preferences.alertGameStart,
                scoreChanges: preferences.alertScoreChanges,
                finalScore: preferences.alertFinalScore,
                sandbox: isSandbox,
                language: preferences.language.rawValue
            )
        } catch {
            lastError = LocalizedErrors.message(for: error)
        }
    }

    var statusLabel: String {
        switch authorizationStatus {
        case .authorized, .provisional, .ephemeral: return L10n.allowed
        case .denied: return L10n.denied
        case .notDetermined: return L10n.notRequested
        @unknown default: return L10n.unknown
        }
    }

    private var isSandbox: Bool {
        #if DEBUG
        return true
        #else
        return false
        #endif
    }

    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification
    ) async -> UNNotificationPresentationOptions {
        let original = notification.request.content
        guard notification.request.trigger is UNPushNotificationTrigger,
              let localized = Self.localizedAlert(original) else {
            return [.banner, .sound, .badge]
        }
        let content = UNMutableNotificationContent()
        content.title = localized.0
        content.body = localized.1
        content.sound = original.sound
        content.threadIdentifier = original.threadIdentifier
        content.userInfo = original.userInfo
        do {
            try await center.add(UNNotificationRequest(
                identifier: notification.request.identifier + ".localized",
                content: content,
                trigger: nil
            ))
            return []
        } catch {
            return [.banner, .sound, .badge]
        }
    }

    private nonisolated static func localizedAlert(_ content: UNNotificationContent) -> (String, String)? {
        guard L10n.language == .spanish,
              let type = content.userInfo["eventType"] as? String else { return nil }
        switch type {
        case "gameStart":
            var body = content.body
            if body.hasSuffix(" is underway.") {
                let matchup = String(body.dropLast(" is underway.".count))
                    .replacingOccurrences(of: " @ ", with: " contra ")
                body = "Comenzó el juego \(matchup)."
            }
            return ("Comenzó el juego", body)
        case "scoreChange":
            return ("Cambio en el marcador", content.body)
        case "finalScore":
            return ("Final", content.body)
        default:
            return nil
        }
    }
}

final class LidomAppDelegate: NSObject, UIApplicationDelegate {
    static var pushManager: PushNotificationManager?

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        Task { @MainActor in
            LidomAppDelegate.pushManager?.handleDeviceToken(deviceToken)
        }
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        Task { @MainActor in
            LidomAppDelegate.pushManager?.lastError = LocalizedErrors.message(for: error)
        }
    }
}
