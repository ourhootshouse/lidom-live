import SwiftUI

private enum AppTab: Hashable {
    case scores
    case news
    case schedule
    case standings
    case teams
}

struct RootView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var auth: AuthStore
    @EnvironmentObject private var push: PushNotificationManager
    @EnvironmentObject private var liveActivities: LiveActivityManager
    @EnvironmentObject private var narration: NarrationManager
    @State private var selectedTab: AppTab = .scores
    @State private var showSettings = false
    @State private var presentedNarrationGame: IdentifiableGamePk?
    let api: APIClient

    var body: some View {
        TabView(selection: $selectedTab) {
            ScoresView(api: api)
                .tabItem { Label(L10n.tabScores, systemImage: "baseball.fill") }
                .tag(AppTab.scores)
                .adBannerAboveTabBar()
            NewsView(api: api)
                .environment(\.lidomTabActive, selectedTab == .news)
                .tabItem { Label(L10n.tabNews, systemImage: "newspaper.fill") }
                .tag(AppTab.news)
                .adBannerAboveTabBar()
            ScheduleView(api: api)
                .environment(\.lidomTabActive, selectedTab == .schedule)
                .tabItem { Label(L10n.tabSchedule, systemImage: "calendar") }
                .tag(AppTab.schedule)
                .adBannerAboveTabBar()
            StandingsView(api: api)
                .environment(\.lidomTabActive, selectedTab == .standings)
                .tabItem { Label(L10n.tabStandings, systemImage: "chart.bar.fill") }
                .tag(AppTab.standings)
                .adBannerAboveTabBar()
            TeamsView(api: api)
                .environment(\.lidomTabActive, selectedTab == .teams)
                .tabItem { Label(L10n.tabTeams, systemImage: "shield.fill") }
                .tag(AppTab.teams)
                .adBannerAboveTabBar()
        }
        .id(preferences.language)
        .tint(LidomTheme.accent)
        .toolbarBackground(LidomTheme.backgroundElevated, for: .tabBar)
        .toolbarBackground(.visible, for: .tabBar)
        .onChange(of: selectedTab) { _, _ in
            AdManager.shared.maybePresentInterstitial(from: "tab_switch")
        }
        .onChange(of: preferences.settingsNicknameRequest) { _, _ in
            showSettings = true
        }
        .onChange(of: preferences.openSettingsRequest) { _, _ in
            showSettings = true
        }
        .onChange(of: preferences.pendingNewsTeamId) { _, teamId in
            if teamId != nil {
                selectedTab = .news
            }
        }
        .sheet(isPresented: $showSettings) {
            ZStack(alignment: .topTrailing) {
                SettingsView()
                    .environmentObject(preferences)
                    .environmentObject(auth)
                    .environmentObject(push)
                    .environmentObject(liveActivities)
                    .environmentObject(narration)
                    .environment(\.locale, preferences.language.locale)
                Button(L10n.done) {
                    showSettings = false
                }
                .font(.subheadline.weight(.bold))
                .foregroundStyle(Color(hex: "#F5B700"))
                .padding(.horizontal, 14)
                .padding(.vertical, 8)
                .background(LidomTheme.card, in: Capsule())
                .overlay(Capsule().stroke(LidomTheme.hairline, lineWidth: 1))
                .padding(.top, 14)
                .padding(.trailing, 16)
            }
        }
        .onChange(of: narration.openGameRequest) { _, gamePk in
            guard let gamePk else { return }
            presentedNarrationGame = IdentifiableGamePk(gamePk: gamePk)
            narration.openGameRequest = nil
        }
        .sheet(item: $presentedNarrationGame) { item in
            NavigationStack {
                GameDetailView(gamePk: item.gamePk, api: api)
                    .toolbar {
                        ToolbarItem(placement: .topBarLeading) {
                            Button(L10n.close) {
                                presentedNarrationGame = nil
                            }
                        }
                    }
            }
            .environmentObject(preferences)
            .environmentObject(liveActivities)
            .environmentObject(auth)
            .environmentObject(narration)
            .environment(\.locale, preferences.language.locale)
        }
        .sheet(isPresented: $auth.showAuthSheet) {
            AuthSheetView()
                .environmentObject(preferences)
                .environmentObject(auth)
                .environment(\.locale, preferences.language.locale)
        }
        .fullScreenCover(isPresented: Binding(
            get: { !preferences.hasCompletedOnboarding },
            set: { _ in }
        )) {
            OnboardingView(teams: MockData.teams, onSkip: {
                preferences.skipOnboarding()
            }) { team in
                preferences.completeOnboarding(teamId: team.id)
            }
            .interactiveDismissDisabled()
            .environmentObject(preferences)
            .environment(\.locale, preferences.language.locale)
        }
    }
}

private struct IdentifiableGamePk: Identifiable {
    let gamePk: Int
    var id: Int { gamePk }
}
