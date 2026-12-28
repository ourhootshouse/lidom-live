import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var push: PushNotificationManager
    @EnvironmentObject private var liveActivities: LiveActivityManager
    @ObservedObject private var ads = AdManager.shared
    @State private var showTeamPicker = false
    @FocusState private var nicknameFocused: Bool

    var body: some View {
        NavigationStack {
            ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(L10n.tabSettings)
                        .font(.largeTitle.weight(.heavy))
                        .foregroundStyle(LidomTheme.text)
                        .padding(.top, 8)

                    profileCard
                        .id("nickname-profile")
                    languageCard
                    favoriteCard
                    alertsCard
                    liveActivitiesCard
                    adsCard
                    #if DEBUG
                    developerCard
                    #endif
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 24)
            }
            .onAppear { focusNicknameIfRequested(proxy) }
            .onChange(of: preferences.settingsNicknameRequest) { _, _ in focusNicknameIfRequested(proxy) }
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
                .environmentObject(preferences)
                .environment(\.locale, preferences.language.locale)
            }
            .task { await push.refreshStatus() }
            .onChange(of: preferences.alertGameStart) { _, _ in Task { await push.syncRegistration() } }
            .onChange(of: preferences.alertScoreChanges) { _, _ in Task { await push.syncRegistration() } }
            .onChange(of: preferences.alertFinalScore) { _, _ in Task { await push.syncRegistration() } }
        }
    }

    private func focusNicknameIfRequested(_ proxy: ScrollViewProxy) {
        guard preferences.focusNicknameInSettings else { return }
        preferences.focusNicknameInSettings = false
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
            withAnimation { proxy.scrollTo("nickname-profile", anchor: .top) }
            nicknameFocused = true
        }
    }

    private var profileCard: some View {
        let trimmedCount = preferences.nickname.trimmingCharacters(in: .whitespacesAndNewlines).count
        let tooShort = trimmedCount > 0 && trimmedCount < PreferencesStore.nicknameMinLength
        return VStack(alignment: .leading, spacing: 10) {
            Text(L10n.profileTitle)
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            Text(L10n.nicknameLabel)
                .font(.caption.weight(.bold))
                .foregroundStyle(LidomTheme.muted)
            TextField(L10n.commentNicknamePlaceholder, text: $preferences.nickname)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .focused($nicknameFocused)
                .submitLabel(.done)
                .padding(10)
                .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .stroke(nicknameFocused ? Color(hex: "#F5B700") : Color.clear, lineWidth: 1.5)
                )
                .foregroundStyle(LidomTheme.text)
                .onChange(of: preferences.nickname) { _, newValue in
                    if newValue.count > PreferencesStore.nicknameMaxLength {
                        preferences.nickname = String(newValue.prefix(PreferencesStore.nicknameMaxLength))
                    }
                }
            Text(tooShort ? "\(L10n.nicknameTooShort) \(L10n.nicknameHelp)" : L10n.nicknameHelp)
                .font(.footnote)
                .foregroundStyle(tooShort ? LidomTheme.warning : LidomTheme.faint)
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .lidomCard()
    }

    private var languageCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(L10n.languageTitle)
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            LanguageSwitcher()
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .lidomCard()
    }

    private var favoriteCard: some View {
        Button {
            showTeamPicker = true
        } label: {
            HStack(spacing: 14) {
                if let team = preferences.favoriteTeam {
                    TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 48)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(L10n.favoriteTeam)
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
                        Text(L10n.favoriteTeam)
                            .font(.caption.weight(.bold))
                            .foregroundStyle(LidomTheme.muted)
                        Text(L10n.chooseATeam)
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
            Text(L10n.notifications)
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            toggleRow(L10n.gameStart, isOn: $preferences.alertGameStart)
            toggleRow(L10n.scoreChanges, isOn: $preferences.alertScoreChanges)
            toggleRow(L10n.finalScore, isOn: $preferences.alertFinalScore)
            HStack {
                Text(L10n.permission)
                    .foregroundStyle(LidomTheme.text)
                Spacer()
                Text(push.statusLabel)
                    .foregroundStyle(LidomTheme.muted)
            }
            .font(.subheadline)
            Button(L10n.requestPushPermission) {
                Task { await push.requestAuthorizationAndRegister() }
            }
            .font(.subheadline.weight(.semibold))
            Button(L10n.syncAlertPreferences) {
                Task { await push.syncRegistration() }
            }
            .font(.subheadline.weight(.semibold))
        }
        .padding(16)
        .lidomCard()
    }

    private var liveActivitiesCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Label(L10n.previewLiveActivityTitle, systemImage: "platter.filled.top.iphone")
                    .font(.headline)
                    .foregroundStyle(LidomTheme.text)
                Spacer()
                if liveActivities.isPreviewActive {
                    Text(L10n.onLockScreen)
                        .font(.caption2.weight(.heavy))
                        .foregroundStyle(Color(hex: "#0B101D"))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Color(hex: "#F5B700"), in: Capsule())
                }
            }

            Text(L10n.previewLiveActivitySubtitle)
                .font(.subheadline)
                .foregroundStyle(LidomTheme.muted)

            VStack(spacing: 8) {
                Button {
                    Task { await liveActivities.startPreview() }
                } label: {
                    Label(L10n.startSampleGame, systemImage: "play.circle.fill")
                        .font(.subheadline.weight(.bold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 11)
                        .background(Color(hex: "#003087"), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                        .foregroundStyle(.white)
                }
                .buttonStyle(.plain)

                HStack(spacing: 8) {
                    Button {
                        Task { await liveActivities.simulateNextPreviewPlay() }
                    } label: {
                        Label(L10n.simulateNextPlay, systemImage: "forward.fill")
                            .font(.caption.weight(.bold))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                            .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 12, style: .continuous)
                                    .stroke(Color(hex: "#F5B700").opacity(0.6), lineWidth: 1)
                            )
                            .foregroundStyle(LidomTheme.text)
                    }
                    .buttonStyle(.plain)

                    Button {
                        Task { await liveActivities.endPreview() }
                    } label: {
                        Label(L10n.endPreview, systemImage: "stop.circle")
                            .font(.caption.weight(.bold))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                            .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 12, style: .continuous)
                                    .stroke(LidomTheme.hairline, lineWidth: 1)
                            )
                            .foregroundStyle(LidomTheme.muted)
                    }
                    .buttonStyle(.plain)
                    .disabled(!liveActivities.isPreviewActive)
                    .opacity(liveActivities.isPreviewActive ? 1 : 0.5)
                }
            }

            if let error = liveActivities.lastError {
                Text(error)
                    .font(.footnote)
                    .foregroundStyle(LidomTheme.warning)
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .lidomCard()
    }

    private var adsCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(L10n.ads)
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            HStack {
                Text(L10n.adsMode)
                    .foregroundStyle(LidomTheme.text)
                Spacer()
                Text(ads.modeLabel)
                    .foregroundStyle(LidomTheme.muted)
            }
            .font(.subheadline)
            Text(L10n.adsMessage)
                .font(.footnote)
                .foregroundStyle(LidomTheme.muted)
            Button(L10n.previewPopUpAd) {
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
            Text(L10n.developer)
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            TextField(L10n.workerURL, text: $preferences.backendURL)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .padding(12)
                .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            Toggle(L10n.useMockPreviewData, isOn: $preferences.useMockData)
                .tint(LidomTheme.accent)
            Text(L10n.productionAPI(AppConfig.defaultBackendURL))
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
