import SwiftUI

struct RootView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    let api: APIClient

    var body: some View {
        TabView {
            ScoresView(api: api)
                .tabItem { Label("Scores", systemImage: "sportscourt.fill") }
            ScheduleView(api: api)
                .tabItem { Label("Schedule", systemImage: "calendar") }
            StandingsView(api: api)
                .tabItem { Label("Standings", systemImage: "chart.bar.fill") }
            TeamsView(api: api)
                .tabItem { Label("Teams", systemImage: "shield.fill") }
            SettingsView()
                .tabItem { Label("Settings", systemImage: "gearshape.fill") }
        }
        .tint(LidomTheme.accent)
        .toolbarBackground(LidomTheme.backgroundElevated, for: .tabBar)
        .toolbarBackground(.visible, for: .tabBar)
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
