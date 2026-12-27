import SwiftUI

private enum AppTab: Hashable {
    case scores
    case schedule
    case standings
    case teams
    case settings
}

struct RootView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @ObservedObject private var ads = AdManager.shared
    @State private var selectedTab: AppTab = .scores
    let api: APIClient

    var body: some View {
        TabView(selection: $selectedTab) {
            ScoresView(api: api)
                .tabItem { Label("Scores", systemImage: "sportscourt.fill") }
                .tag(AppTab.scores)
            ScheduleView(api: api)
                .tabItem { Label("Schedule", systemImage: "calendar") }
                .tag(AppTab.schedule)
            StandingsView(api: api)
                .tabItem { Label("Standings", systemImage: "chart.bar.fill") }
                .tag(AppTab.standings)
            TeamsView(api: api)
                .tabItem { Label("Teams", systemImage: "shield.fill") }
                .tag(AppTab.teams)
            SettingsView()
                .tabItem { Label("Settings", systemImage: "gearshape.fill") }
                .tag(AppTab.settings)
        }
        .tint(LidomTheme.accent)
        .toolbarBackground(LidomTheme.backgroundElevated, for: .tabBar)
        .toolbarBackground(.visible, for: .tabBar)
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if !ads.suppressRootBanner {
                AdBannerDock()
            }
        }
        .onChange(of: selectedTab) { _, _ in
            AdManager.shared.maybePresentInterstitial(from: "tab_switch")
        }
        .fullScreenCover(isPresented: Binding(
            get: { !preferences.hasCompletedOnboarding },
            set: { _ in }
        )) {
            OnboardingView(teams: MockData.teams) { team in
                preferences.completeOnboarding(teamId: team.id)
            }
            .interactiveDismissDisabled()
        }
    }
}
