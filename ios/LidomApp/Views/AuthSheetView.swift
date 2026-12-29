import AuthenticationServices
import SwiftUI

struct AuthSheetView: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var auth: AuthStore

    @State private var mode: AuthMode = .signUp
    @State private var email: String = ""
    @State private var password: String = ""
    @State private var username: String = ""
    @State private var availability: UsernameAvailabilityResponse?
    @State private var checkingAvailability = false
    @State private var checkTask: Task<Void, Never>?
    @State private var humanCheck: HumanCheckChallenge?
    @State private var humanCheckAnswer: String = ""

    private enum AuthMode: String, CaseIterable {
        case signUp
        case logIn
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    if auth.needsUsernameSetup, auth.isSignedIn {
                        usernamePickerSection
                    } else {
                        appleSignInSection
                        dividerRow
                        emailAuthSection
                    }

                    if let error = auth.errorMessage {
                        Text(error)
                            .font(.footnote.weight(.semibold))
                            .foregroundStyle(LidomTheme.warning)
                    }
                }
                .padding(20)
            }
            .lidomScreenBackground()
            .navigationTitle(L10n.accountTitle)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button(L10n.done) { dismiss() }
                        .fontWeight(.bold)
                }
            }
            .onAppear {
                auth.errorMessage = nil
            }
            .task {
                if humanCheck == nil {
                    humanCheck = await auth.fetchHumanCheck(preferences: preferences)
                }
            }
        }
    }

    private var appleSignInSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L10n.accountGuestDesc)
                .font(.footnote)
                .foregroundStyle(LidomTheme.muted)

            SignInWithAppleButton(.continue) { request in
                auth.prepareAppleSignInRequest(request)
            } onCompletion: { result in
                Task {
                    let ok = await auth.handleAppleAuthorization(result, preferences: preferences)
                    if ok && !auth.needsUsernameSetup {
                        dismiss()
                    }
                }
            }
            .signInWithAppleButtonStyle(.white)
            .frame(height: 48)
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            .disabled(auth.isBusy)
        }
    }

    private var dividerRow: some View {
        HStack(spacing: 12) {
            Rectangle().fill(LidomTheme.hairline).frame(height: 1)
            Text(L10n.orDivider)
                .font(.caption.weight(.bold))
                .foregroundStyle(LidomTheme.faint)
            Rectangle().fill(LidomTheme.hairline).frame(height: 1)
        }
    }

    private var emailAuthSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            Picker("", selection: $mode) {
                Text(L10n.signUp).tag(AuthMode.signUp)
                Text(L10n.signIn).tag(AuthMode.logIn)
            }
            .pickerStyle(.segmented)
            .onChange(of: mode) { _, _ in
                auth.errorMessage = nil
            }

            if mode == .signUp {
                usernameFieldBlock
            }

            VStack(alignment: .leading, spacing: 6) {
                Text(L10n.emailLabel)
                    .font(.caption.weight(.bold))
                    .foregroundStyle(LidomTheme.muted)
                TextField(L10n.pick("nombre@ejemplo.com", "name@example.com"), text: $email)
                    .textContentType(.emailAddress)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .padding(12)
                    .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .foregroundStyle(LidomTheme.text)
            }

            VStack(alignment: .leading, spacing: 6) {
                Text(L10n.passwordLabel)
                    .font(.caption.weight(.bold))
                    .foregroundStyle(LidomTheme.muted)
                SecureField("••••••••", text: $password)
                    .textContentType(mode == .signUp ? .newPassword : .password)
                    .padding(12)
                    .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .foregroundStyle(LidomTheme.text)
            }

            if mode == .signUp {
                humanCheckBlock
            }

            Button {
                Task {
                    let ok: Bool
                    if mode == .signUp {
                        guard let hc = humanCheck else { return }
                        ok = await auth.register(
                            email: email,
                            password: password,
                            username: cleanedUsername,
                            humanCheckToken: hc.token,
                            humanCheckAnswer: humanCheckAnswer,
                            preferences: preferences
                        )
                        if !ok {
                            humanCheckAnswer = ""
                            humanCheck = await auth.fetchHumanCheck(preferences: preferences)
                        }
                    } else {
                        ok = await auth.login(email: email, password: password, preferences: preferences)
                    }
                    if ok { dismiss() }
                }
            } label: {
                HStack {
                    if auth.isBusy {
                        ProgressView().tint(.white)
                    } else {
                        Text(mode == .signUp ? L10n.signUp : L10n.signIn)
                            .font(.subheadline.weight(.heavy))
                    }
                }
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 13)
                .background(LidomTheme.accent, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            .buttonStyle(.plain)
            .disabled(submitDisabled)
            .opacity(submitDisabled ? 0.5 : 1)
        }
        .padding(16)
        .lidomCard()
    }

    private var usernamePickerSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(L10n.pickYourUsername)
                .font(.title3.weight(.heavy))
                .foregroundStyle(LidomTheme.text)
            Text(L10n.pickYourUsernameDesc)
                .font(.subheadline)
                .foregroundStyle(LidomTheme.muted)

            usernameFieldBlock

            Button {
                Task {
                    let ok = await auth.updateUsername(cleanedUsername, preferences: preferences)
                    if ok { dismiss() }
                }
            } label: {
                HStack {
                    if auth.isBusy {
                        ProgressView().tint(.white)
                    } else {
                        Text(L10n.saveUsername)
                            .font(.subheadline.weight(.heavy))
                    }
                }
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 13)
                .background(LidomTheme.accent, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            .buttonStyle(.plain)
            .disabled(auth.isBusy || cleanedUsername.count < 3 || availability?.available == false)
            .opacity(auth.isBusy || cleanedUsername.count < 3 || availability?.available == false ? 0.5 : 1)
        }
        .padding(16)
        .lidomCard()
    }

    private var humanCheckBlock: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("⚾ \(L10n.humanCheckLabel)")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(LidomTheme.muted)
                Spacer()
                Button {
                    Task {
                        humanCheckAnswer = ""
                        humanCheck = await auth.fetchHumanCheck(preferences: preferences)
                    }
                } label: {
                    Text("↻ \(L10n.humanCheckRefresh)")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(LidomTheme.accent)
                }
                .buttonStyle(.plain)
            }

            if let hc = humanCheck {
                Text(L10n.language == .spanish ? hc.promptEs : hc.promptEn)
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(LidomTheme.text)
            } else {
                ProgressView()
                    .tint(LidomTheme.muted)
            }

            TextField(L10n.humanCheckPlaceholder, text: $humanCheckAnswer)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .padding(12)
                .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .foregroundStyle(LidomTheme.text)
        }
        .padding(12)
        .background(LidomTheme.cardAlt.opacity(0.5), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    private var usernameFieldBlock: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(L10n.usernameLabel)
                .font(.caption.weight(.bold))
                .foregroundStyle(LidomTheme.muted)
            TextField("ElTigreRD", text: $username)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .padding(12)
                .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .foregroundStyle(LidomTheme.text)
                .onChange(of: username) { _, newVal in
                    if newVal.count > 21 {
                        username = String(newVal.prefix(21))
                    }
                    scheduleAvailabilityCheck()
                }
            availabilityLabel
        }
    }

    @ViewBuilder
    private var availabilityLabel: some View {
        if checkingAvailability {
            Text("...")
                .font(.caption)
                .foregroundStyle(LidomTheme.faint)
        } else if let res = availability {
            if res.available {
                Text("✓ @\(cleanedUsername) · \(L10n.usernameAvailable)")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(Color(hex: "#34D399"))
            } else {
                Text("✕ \(res.reason.map { LocalizedErrors.server($0) } ?? L10n.usernameTaken)")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(LidomTheme.warning)
            }
        } else {
            Text(L10n.usernameHint)
                .font(.caption)
                .foregroundStyle(LidomTheme.faint)
        }
    }

    private var cleanedUsername: String {
        let trimmed = username.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.hasPrefix("@") ? String(trimmed.dropFirst()).trimmingCharacters(in: .whitespacesAndNewlines) : trimmed
    }

    private var submitDisabled: Bool {
        if auth.isBusy { return true }
        if email.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || password.count < 8 { return true }
        if mode == .signUp {
            if cleanedUsername.count < 3 { return true }
            if availability?.available == false { return true }
            if humanCheck == nil || humanCheckAnswer.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return true }
        }
        return false
    }

    private func scheduleAvailabilityCheck() {
        checkTask?.cancel()
        let candidate = cleanedUsername
        guard candidate.count >= 3 else {
            availability = nil
            checkingAvailability = false
            return
        }
        checkingAvailability = true
        checkTask = Task {
            try? await Task.sleep(nanoseconds: 300_000_000)
            guard !Task.isCancelled else { return }
            let res = await auth.checkUsername(candidate, preferences: preferences)
            guard !Task.isCancelled else { return }
            availability = res
            checkingAvailability = false
        }
    }
}
