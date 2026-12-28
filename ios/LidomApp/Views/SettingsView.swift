import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var push: PushNotificationManager
    @ObservedObject private var ads = AdManager.shared
    @State private var showTeamPicker = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Settings")
                        .font(.largeTitle.weight(.heavy))
                        .foregroundStyle(LidomTheme.text)
                        .padding(.top, 8)

                    favoriteCard
                    alertsCard
                    liveActivitiesCard
                    adsCard
                    developerCard
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 24)
            }
            .lidomScreenBackground()
            .navigationBarTitleDisplayMode(.inline)
            .toolbar(.hidden, for: .navigationBar)
            .sheet(isPresented: $showTeamPicker) {
                OnboardingView(teams: MockData.teams) { team in
                    preferences.favoriteTeamId = team.id
                    showTeamPicker = false
                    Task { await push.syncRegistration() }
                }
            }
            .task { await push.refreshStatus() }
            .onChange(of: preferences.alertGameStart) { _, _ in Task { await push.syncRegistration() } }
            .onChange(of: preferences.alertScoreChanges) { _, _ in Task { await push.syncRegistration() } }
            .onChange(of: preferences.alertFinalScore) { _, _ in Task { await push.syncRegistration() } }
        }
    }

    private var favoriteCard: some View {
        Button {
            showTeamPicker = true
        } label: {
            HStack(spacing: 14) {
                if let team = preferences.favoriteTeam {
                    TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 48)
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Favorite team")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(LidomTheme.muted)
                        Text(team.name)
                            .font(.headline)
                            .foregroundStyle(LidomTheme.text)
                            .lineLimit(1)
                            .minimumScaleFactor(0.85)
                    }
                } else {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Favorite team")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(LidomTheme.muted)
                        Text("Choose a team")
                            .font(.headline)
                            .foregroundStyle(LidomTheme.text)
                    }
                }
                Spacer()
                Image(systemName: "chevron.right")
                    .foregroundStyle(LidomTheme.faint)
            }
            .padding(16)
            .lidomCard()
        }
        .buttonStyle(.plain)
    }

    private var alertsCard: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Push alerts")
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            toggleRow("Game start", isOn: $preferences.alertGameStart)
            toggleRow("Score changes", isOn: $preferences.alertScoreChanges)
            toggleRow("Final score", isOn: $preferences.alertFinalScore)
            HStack {
                Text("Permission")
                    .foregroundStyle(LidomTheme.text)
                Spacer()
                Text(push.statusLabel)
                    .foregroundStyle(LidomTheme.muted)
            }
            .font(.subheadline)
            Button("Request push permission") {
                Task { await push.requestAuthorizationAndRegister() }
            }
            .font(.subheadline.weight(.semibold))
            Button("Sync alert preferences") {
                Task { await push.syncRegistration() }
            }
            .font(.subheadline.weight(.semibold))
        }
        .padding(16)
        .lidomCard()
    }

    private var liveActivitiesCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Label("Live Activities", systemImage: "platter.filled.top.iphone")
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            Text("Pin a live game from Scores or Game Detail to follow the inning, bases, and score on the Lock Screen and Dynamic Island.")
                .font(.subheadline)
                .foregroundStyle(LidomTheme.muted)
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .lidomCard()
    }

    private var adsCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Ads")
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            HStack {
                Text("Mode")
                    .foregroundStyle(LidomTheme.text)
                Spacer()
                Text(ads.modeLabel)
                    .foregroundStyle(LidomTheme.muted)
            }
            .font(.subheadline)
            Text("Banner ads stay docked above the tab bar. Pop-up ads appear after a few natural navigation actions, with a short cooldown between shows.")
                .font(.footnote)
                .foregroundStyle(LidomTheme.muted)
            Button("Preview Pop-Up Ad") {
                ads.presentInterstitialNow()
            }
            .font(.subheadline.weight(.semibold))
            if let lastError = ads.lastError {
                Text(lastError)
                    .font(.footnote)
                    .foregroundStyle(LidomTheme.warning)
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .lidomCard()
    }

    private var developerCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Developer")
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            TextField("Worker URL", text: $preferences.backendURL)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .padding(12)
                .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            Toggle("Use mock preview data", isOn: $preferences.useMockData)
                .tint(LidomTheme.accent)
            Text("The production API is \(AppConfig.defaultBackendURL).")
                .font(.footnote)
                .foregroundStyle(LidomTheme.muted)
        }
        .padding(16)
        .lidomCard()
    }

    private func toggleRow(_ title: String, isOn: Binding<Bool>) -> some View {
        Toggle(title, isOn: isOn)
            .tint(LidomTheme.accent)
            .foregroundStyle(LidomTheme.text)
    }
}
