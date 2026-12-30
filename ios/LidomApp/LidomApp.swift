import SwiftUI

@main
struct LidomApp: App {
    @UIApplicationDelegateAdaptor(LidomAppDelegate.self) private var appDelegate
    @Environment(\.scenePhase) private var scenePhase
    @StateObject private var preferences = PreferencesStore()
    @StateObject private var push: PushNotificationManager
    @StateObject private var liveActivities: LiveActivityManager
    @StateObject private var auth: AuthStore
    @StateObject private var narration: NarrationManager
    private let api: APIClient

    init() {
        let client = APIClient()
        api = client
        _push = StateObject(wrappedValue: PushNotificationManager(api: client))
        let laManager = LiveActivityManager(api: client)
        laManager.registerBackgroundRefresh()
        _liveActivities = StateObject(wrappedValue: laManager)
        _auth = StateObject(wrappedValue: AuthStore(api: client))
        _narration = StateObject(wrappedValue: NarrationManager(api: client))
    }

    var body: some Scene {
        WindowGroup {
            RootView(api: api)
                .environmentObject(preferences)
                .environmentObject(push)
                .environmentObject(liveActivities)
                .environmentObject(auth)
                .environmentObject(narration)
                .environmentObject(AdManager.shared)
                .environment(\.locale, preferences.language.locale)
                .tint(LidomTheme.accent)
                .onAppear {
                    push.attach(preferences: preferences)
                    liveActivities.attach(preferences: preferences)
                    narration.attach(preferences: preferences)
                    narration.attach(liveActivities: liveActivities)
                    LidomAppDelegate.pushManager = push
                    api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
                    AdManager.shared.start()
                }
                .task {
                    await auth.restoreSession(preferences: preferences)
                    await push.refreshStatus()
                    if preferences.hasCompletedOnboarding {
                        await push.requestAuthorizationAndRegister()
                    }
                }
                .onChange(of: preferences.language) { _, _ in
                    // Background pushes and Live Activity updates follow the in-app language.
                    Task {
                        await push.syncRegistration()
                        await liveActivities.reregisterForLanguageChange()
                    }
                }
                .onChange(of: scenePhase) { _, phase in
                    if phase == .active {
                        AdManager.shared.handleBecameActive(onboardingComplete: preferences.hasCompletedOnboarding)
                        Task { await liveActivities.handleAppBecameActive() }
                    } else if phase == .background {
                        liveActivities.handleAppEnteredBackground()
                    }
                }
                .onChange(of: preferences.hasCompletedOnboarding) { _, completed in
                    if completed {
                        AdManager.shared.handleBecameActive(onboardingComplete: true)
                    }
                }
        }
    }
}
