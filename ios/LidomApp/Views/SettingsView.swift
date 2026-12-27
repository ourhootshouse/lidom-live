import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var push: PushNotificationManager
    @State private var showTeamPicker = false

    var body: some View {
        NavigationStack {
            Form {
                Section("Favorite Team") {
                    Button {
                        showTeamPicker = true
                    } label: {
                        HStack {
                            if let team = preferences.favoriteTeam {
                                TeamBadge(abbreviation: team.abbreviation, colorHex: team.primaryColor, size: 32)
                                Text(team.name)
                            } else {
                                Text("Choose a team")
                            }
                            Spacer()
                            Image(systemName: "chevron.right").foregroundStyle(.secondary)
                        }
                    }
                }

                Section("Push Alerts") {
                    Toggle("Game Start", isOn: $preferences.alertGameStart)
                    Toggle("Score Changes", isOn: $preferences.alertScoreChanges)
                    Toggle("Final Score", isOn: $preferences.alertFinalScore)
                    HStack {
                        Text("Permission")
                        Spacer()
                        Text(push.statusLabel).foregroundStyle(.secondary)
                    }
                    Button("Request Push Permission") {
                        Task { await push.requestAuthorizationAndRegister() }
                    }
                    Button("Sync Alert Preferences") {
                        Task { await push.syncRegistration() }
                    }
                }

                Section("Backend") {
                    TextField("Worker URL", text: $preferences.backendURL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    Toggle("Use mock preview data", isOn: $preferences.useMockData)
                    Text("Point this at your deployed Cloudflare Worker, for example https://lidom-api.<account>.workers.dev")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Settings")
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
}
