import AuthenticationServices
import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var push: PushNotificationManager
    @EnvironmentObject private var liveActivities: LiveActivityManager
    @EnvironmentObject private var auth: AuthStore
    @State private var usernameDraft: String = ""
    @State private var usernameAvailability: UsernameAvailabilityResponse?
    @State private var checkingUsername = false
    @State private var usernameCheckTask: Task<Void, Never>?
    @State private var usernameSaved = false
    @State private var showDeleteConfirm = false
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

                    accountCard
                        .id("nickname-profile")
                    languageCard
                    audioCard
                    favoriteCard
                    alertsCard
                    #if DEBUG
                    adsCard
                    developerCard
                    #else
                    // Google UMP requires a consent entry point in some regions.
                    if ads.isPrivacyOptionsRequired {
                        Button(L10n.privacyOptions) {
                            ads.presentPrivacyOptions()
                        }
                        .font(.subheadline.weight(.semibold))
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(16)
                        .lidomCard()
                    }
                    #endif
                    liveActivitiesCard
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
                    Task {
                        await push.syncRegistration()
                        await auth.syncFavoriteTeam(team.id, preferences: preferences)
                    }
                }
                .environmentObject(preferences)
                .environment(\.locale, preferences.language.locale)
            }
            .task {
                await push.refreshStatus()
                usernameDraft = auth.currentUser?.username ?? ""
            }
            .onChange(of: auth.currentUser) { _, newUser in
                usernameDraft = newUser?.username ?? ""
                usernameAvailability = nil
                usernameSaved = false
            }
            .alert(L10n.deleteAccountTitle, isPresented: $showDeleteConfirm) {
                Button(L10n.cancel, role: .cancel) {}
                Button(L10n.confirmDelete, role: .destructive) {
                    Task { _ = await auth.deleteAccount(preferences: preferences) }
                }
            } message: {
                Text(L10n.deleteAccountWarning)
            }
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

    private var accountCard: some View {
        let cleanedDraft: String = {
            let trimmed = usernameDraft.trimmingCharacters(in: .whitespacesAndNewlines)
            return trimmed.hasPrefix("@") ? String(trimmed.dropFirst()).trimmingCharacters(in: .whitespacesAndNewlines) : trimmed
        }()
        let changed = auth.currentUser != nil && !cleanedDraft.isEmpty && cleanedDraft != auth.currentUser?.username

        return VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text(L10n.accountTitle)
                    .font(.headline)
                    .foregroundStyle(LidomTheme.text)
                Spacer()
                if let user = auth.currentUser {
                    Text("@\(user.username)")
                        .font(.caption.weight(.heavy))
                        .foregroundStyle(Color(hex: "#34D399"))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Color(hex: "#34D399").opacity(0.16), in: Capsule())
                }
            }

            if let user = auth.currentUser {
                HStack(spacing: 8) {
                    if user.hasApple {
                        Label("Apple ID", systemImage: "apple.logo")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(LidomTheme.muted)
                    }
                    if let email = user.email, !email.isEmpty {
                        Text(email)
                            .font(.caption)
                            .foregroundStyle(LidomTheme.faint)
                            .lineLimit(1)
                    }
                }

                Text(L10n.usernameLabel)
                    .font(.caption.weight(.bold))
                    .foregroundStyle(LidomTheme.muted)

                HStack(spacing: 8) {
                    TextField("ElTigreRD", text: $usernameDraft)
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
                        .onChange(of: usernameDraft) { _, newValue in
                            if newValue.count > 21 {
                                usernameDraft = String(newValue.prefix(21))
                            }
                            usernameSaved = false
                            scheduleSettingsUsernameCheck(current: user.username)
                        }

                    Button {
                        Task {
                            let ok = await auth.updateUsername(cleanedDraft, preferences: preferences)
                            if ok { usernameSaved = true }
                        }
                    } label: {
                        Text(L10n.saveUsername)
                            .font(.caption.weight(.heavy))
                            .foregroundStyle(.white)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 10)
                            .background(LidomTheme.accent, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                    .buttonStyle(.plain)
                    .disabled(auth.isBusy || !changed || cleanedDraft.count < 3 || usernameAvailability?.available == false)
                    .opacity(auth.isBusy || !changed || cleanedDraft.count < 3 || usernameAvailability?.available == false ? 0.45 : 1)
                }

                if usernameSaved {
                    Text("✓ \(L10n.saved)")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(Color(hex: "#34D399"))
                } else if checkingUsername {
                    Text("...")
                        .font(.caption)
                        .foregroundStyle(LidomTheme.faint)
                } else if let res = usernameAvailability {
                    Text(res.available ? "✓ @\(cleanedDraft) · \(L10n.usernameAvailable)" : "✕ \(res.reason.map { LocalizedErrors.server($0) } ?? L10n.usernameTaken)")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(res.available ? Color(hex: "#34D399") : LidomTheme.warning)
                } else {
                    Text(L10n.usernameHint)
                        .font(.caption)
                        .foregroundStyle(LidomTheme.faint)
                }

                if let error = auth.errorMessage {
                    Text(error)
                        .font(.footnote)
                        .foregroundStyle(LidomTheme.warning)
                }

                HStack(spacing: 10) {
                    Button {
                        Task { await auth.signOut(preferences: preferences) }
                    } label: {
                        Text(L10n.signOut)
                            .font(.caption.weight(.bold))
                            .foregroundStyle(LidomTheme.text)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }
                    .buttonStyle(.plain)

                    Button {
                        showDeleteConfirm = true
                    } label: {
                        Text(L10n.deleteAccount)
                            .font(.caption.weight(.bold))
                            .foregroundStyle(Color(hex: "#F87171"))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(Color(hex: "#F87171").opacity(0.12), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
                .padding(.top, 2)
            } else {
                Text(L10n.accountGuestDesc)
                    .font(.footnote)
                    .foregroundStyle(LidomTheme.muted)

                SignInWithAppleButton(.continue) { request in
                    request.requestedScopes = [.email]
                } onCompletion: { result in
                    Task {
                        let ok = await auth.handleAppleAuthorization(result, preferences: preferences)
                        if ok && auth.needsUsernameSetup {
                            auth.showAuthSheet = true
                        }
                    }
                }
                .signInWithAppleButtonStyle(.white)
                .frame(height: 46)
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                .disabled(auth.isBusy)

                Button {
                    auth.showAuthSheet = true
                } label: {
                    HStack {
                        Image(systemName: "envelope.fill")
                        Text(L10n.signInWithEmail)
                            .font(.subheadline.weight(.bold))
                    }
                    .foregroundStyle(LidomTheme.text)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                }
                .buttonStyle(.plain)

                if let error = auth.errorMessage {
                    Text(error)
                        .font(.footnote)
                        .foregroundStyle(LidomTheme.warning)
                }
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .lidomCard()
    }

    private func scheduleSettingsUsernameCheck(current: String) {
        usernameCheckTask?.cancel()
        let trimmed = usernameDraft.trimmingCharacters(in: .whitespacesAndNewlines)
        let candidate = trimmed.hasPrefix("@") ? String(trimmed.dropFirst()).trimmingCharacters(in: .whitespacesAndNewlines) : trimmed
        guard candidate.count >= 3, candidate.lowercased() != current.lowercased() else {
            usernameAvailability = nil
            checkingUsername = false
            return
        }
        checkingUsername = true
        usernameCheckTask = Task {
            try? await Task.sleep(nanoseconds: 300_000_000)
            guard !Task.isCancelled else { return }
            let res = await auth.checkUsername(candidate, preferences: preferences)
            guard !Task.isCancelled else { return }
            usernameAvailability = res
            checkingUsername = false
        }
    }

    private var audioCard: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 8) {
                Image(systemName: "speaker.wave.2.fill")
                    .foregroundStyle(Color(hex: "#F5B700"))
                Text(L10n.audioSettingsTitle)
                    .font(.headline.weight(.bold))
                    .foregroundStyle(LidomTheme.text)
            }

            VStack(alignment: .leading, spacing: 6) {
                Text(L10n.audioDefaultSourceLabel)
                    .font(.caption.weight(.bold))
                    .foregroundStyle(LidomTheme.muted)
                PillSegmentedControl(
                    options: AudioSource.allCases,
                    selection: $preferences.audioDefaultSource,
                    title: { $0 == .narration ? L10n.audioNarration : L10n.audioRadio }
                )
            }

            VStack(alignment: .leading, spacing: 6) {
                Text(L10n.audioVoiceSpeedLabel)
                    .font(.caption.weight(.bold))
                    .foregroundStyle(LidomTheme.muted)
                PillSegmentedControl(
                    options: VoiceSpeed.allCases,
                    selection: $preferences.audioVoiceSpeed,
                    title: {
                        switch $0 {
                        case .slow: return L10n.audioSpeedSlow
                        case .normal: return L10n.audioSpeedNormal
                        case .fast: return L10n.audioSpeedFast
                        }
                    }
                )
            }

            VStack(alignment: .leading, spacing: 6) {
                Text(L10n.audioDetailLevelLabel)
                    .font(.caption.weight(.bold))
                    .foregroundStyle(LidomTheme.muted)
                PillSegmentedControl(
                    options: AudioDetailLevel.allCases,
                    selection: $preferences.audioDetailLevel,
                    title: { [language = preferences.language] in
                        L10n.audioDetailTitle($0, language: language)
                    }
                )
                .id(preferences.language)
                Text(preferences.audioDetailLevel == .everyPitch ? L10n.audioDetailEveryPitchHint : L10n.audioDetailHint)
                    .font(.caption2)
                    .foregroundStyle(LidomTheme.faint)
            }
        }
        .padding(16)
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
                Text("DEMO")
                    .font(.caption2.weight(.heavy))
                    .foregroundStyle(Color(hex: "#F5B700"))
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

    #if DEBUG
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
            if ads.isPrivacyOptionsRequired {
                Button(L10n.privacyOptions) {
                    ads.presentPrivacyOptions()
                }
                .font(.subheadline.weight(.semibold))
            }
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

    #endif

    #if DEBUG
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

    #endif

    private func toggleRow(_ title: String, isOn: Binding<Bool>) -> some View {
        Toggle(title, isOn: isOn)
            .tint(LidomTheme.accent)
            .foregroundStyle(LidomTheme.text)
    }
}
