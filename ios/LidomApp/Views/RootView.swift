import SwiftUI

struct RootView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    let api: APIClient

    var body: some View {
        TabView {
            ScoresView(api: api)
                .tabItem { Label("Scores", systemImage: "sportscourt") }
            ScheduleView(api: api)
                .tabItem { Label("Schedule", systemImage: "calendar") }
            StandingsView(api: api)
                .tabItem { Label("Standings", systemImage: "list.number") }
            RostersView(api: api)
                .tabItem { Label("Rosters", systemImage: "person.3") }
            SettingsView()
                .tabItem { Label("Settings", systemImage: "gearshape") }
        }
        .tint(LidomTheme.accent)
        .sheet(isPresented: Binding(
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
