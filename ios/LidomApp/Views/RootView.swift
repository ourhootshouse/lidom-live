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
    @State private var selectedTab: AppTab = .scores
    let api: APIClient

    var body: some View {
        TabView(selection: $selectedTab) {
            ScoresView(api: api)
                .tabItem { Label("Scores", systemImage: "sportscourt.fill") }
                .tag(AppTab.scores)
                .adBannerAboveTabBar()
            ScheduleView(api: api)
                .tabItem { Label("Schedule", systemImage: "calendar") }
                .tag(AppTab.schedule)
                .adBannerAboveTabBar()
            StandingsView(api: api)
                .tabItem { Label("Standings", systemImage: "chart.bar.fill") }
                .tag(AppTab.standings)
                .adBannerAboveTabBar()
            TeamsView(api: api)
                .tabItem { Label("Teams", systemImage: "shield.fill") }
                .tag(AppTab.teams)
                .adBannerAboveTabBar()
            SettingsView()
                .tabItem { Label("Settings", systemImage: "gearshape.fill") }
                .tag(AppTab.settings)
                .adBannerAboveTabBar()
        }
        .tint(LidomTheme.accent)
        .toolbarBackground(LidomTheme.backgroundElevated, for: .tabBar)
        .toolbarBackground(.visible, for: .tabBar)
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
