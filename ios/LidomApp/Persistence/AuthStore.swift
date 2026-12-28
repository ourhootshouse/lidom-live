import AuthenticationServices
import Combine
import Foundation

@MainActor
final class AuthStore: ObservableObject {
    @Published var currentUser: AuthUser?
    @Published var needsUsernameSetup: Bool = false
    @Published var isBusy: Bool = false
    @Published var errorMessage: String?
    @Published var showAuthSheet: Bool = false

    let api: APIClient

    var isSignedIn: Bool { currentUser != nil }

    init(api: APIClient) {
        self.api = api
    }

    func restoreSession(preferences: PreferencesStore) async {
        guard KeychainStore.readSessionToken() != nil else {
            currentUser = nil
            return
        }
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        do {
            let user = try await api.fetchMe()
            currentUser = user
            if let fav = user.favoriteTeamId, preferences.favoriteTeamId == nil {
                preferences.favoriteTeamId = fav
            }
        } catch let err as APIError where err.statusCode == 401 {
            KeychainStore.writeSessionToken(nil)
            currentUser = nil
        } catch {
            // Keep token for transient network failures
        }
    }

    func checkUsername(_ username: String, preferences: PreferencesStore) async -> UsernameAvailabilityResponse? {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        return try? await api.checkUsernameAvailable(username)
    }

    func register(email: String, password: String, username: String, preferences: PreferencesStore) async -> Bool {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isBusy = true
        errorMessage = nil
        defer { isBusy = false }
        do {
            let res = try await api.register(
                email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                password: password,
                username: username.trimmingCharacters(in: .whitespacesAndNewlines),
                favoriteTeamId: preferences.favoriteTeamId
            )
            KeychainStore.writeSessionToken(res.sessionToken)
            currentUser = res.user
            needsUsernameSetup = false
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func login(email: String, password: String, preferences: PreferencesStore) async -> Bool {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isBusy = true
        errorMessage = nil
        defer { isBusy = false }
        do {
            let res = try await api.login(
                email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                password: password
            )
            KeychainStore.writeSessionToken(res.sessionToken)
            currentUser = res.user
            needsUsernameSetup = false
            if let fav = res.user.favoriteTeamId, preferences.favoriteTeamId == nil {
                preferences.favoriteTeamId = fav
            }
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func handleAppleAuthorization(_ result: Result<ASAuthorization, Error>, preferences: PreferencesStore) async -> Bool {
        switch result {
        case .failure(let error):
            if let authErr = error as? ASAuthorizationError, authErr.code == .canceled {
                return false
            }
            errorMessage = error.localizedDescription
            return false
        case .success(let auth):
            guard let credential = auth.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let identityToken = String(data: tokenData, encoding: .utf8) else {
                errorMessage = L10n.appleSignInFailed
                return false
            }
            api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
            isBusy = true
            errorMessage = nil
            defer { isBusy = false }
            do {
                let res = try await api.signInWithApple(
                    identityToken: identityToken,
                    favoriteTeamId: preferences.favoriteTeamId
                )
                KeychainStore.writeSessionToken(res.sessionToken)
                currentUser = res.user
                needsUsernameSetup = res.needsUsername ?? false
                if let fav = res.user.favoriteTeamId, preferences.favoriteTeamId == nil {
                    preferences.favoriteTeamId = fav
                }
                return true
            } catch {
                errorMessage = error.localizedDescription
                return false
            }
        }
    }

    func updateUsername(_ username: String, preferences: PreferencesStore) async -> Bool {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isBusy = true
        errorMessage = nil
        defer { isBusy = false }
        do {
            let updated = try await api.updateMe(username: username.trimmingCharacters(in: .whitespacesAndNewlines))
            currentUser = updated
            needsUsernameSetup = false
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func syncFavoriteTeam(_ teamId: Int?, preferences: PreferencesStore) async {
        guard isSignedIn, let teamId else { return }
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        if let updated = try? await api.updateMe(favoriteTeamId: teamId) {
            currentUser = updated
        }
    }

    func signOut(preferences: PreferencesStore) async {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isBusy = true
        defer { isBusy = false }
        try? await api.logout()
        KeychainStore.writeSessionToken(nil)
        currentUser = nil
        needsUsernameSetup = false
        errorMessage = nil
    }

    func deleteAccount(preferences: PreferencesStore) async -> Bool {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isBusy = true
        errorMessage = nil
        defer { isBusy = false }
        do {
            try await api.deleteAccount()
            KeychainStore.writeSessionToken(nil)
            currentUser = nil
            needsUsernameSetup = false
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }
}
