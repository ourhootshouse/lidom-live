import SwiftUI

@main
struct LidomApp: App {
    @UIApplicationDelegateAdaptor(LidomAppDelegate.self) private var appDelegate
    @StateObject private var preferences = PreferencesStore()
    @StateObject private var push: PushNotificationManager
    @StateObject private var liveActivities: LiveActivityManager
    private let api: APIClient

    init() {
        let client = APIClient()
        api = client
        _push = StateObject(wrappedValue: PushNotificationManager(api: client))
        _liveActivities = StateObject(wrappedValue: LiveActivityManager(api: client))
    }

    var body: some Scene {
        WindowGroup {
            RootView(api: api)
                .environmentObject(preferences)
                .environmentObject(push)
                .environmentObject(liveActivities)
                .preferredColorScheme(.dark)
                .onAppear {
                    push.attach(preferences: preferences)
                    liveActivities.attach(preferences: preferences)
                    LidomAppDelegate.pushManager = push
                    api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
                }
                .task {
                    await push.refreshStatus()
                    if preferences.hasCompletedOnboarding {
                        await push.requestAuthorizationAndRegister()
                    }
                }
        }
    }
}
