import AuthenticationServices
import Combine
import CryptoKit
import Foundation
import Security

@MainActor
final class AuthStore: ObservableObject {
    @Published var currentUser: AuthUser?
    @Published var needsUsernameSetup: Bool = false
    @Published var isBusy: Bool = false
    @Published var errorMessage: String?
    @Published var showAuthSheet: Bool = false

    let api: APIClient
    private var currentAppleNonce: String?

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

    func fetchHumanCheck(preferences: PreferencesStore) async -> HumanCheckChallenge? {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        return try? await api.fetchHumanCheck()
    }

    func prepareAppleSignInRequest(_ request: ASAuthorizationAppleIDRequest) {
        let rawNonce = Self.randomNonceString()
        currentAppleNonce = rawNonce
        request.requestedScopes = [.email]
        request.nonce = Self.sha256Hex(rawNonce)
    }

    private static func randomNonceString(byteCount: Int = 32) -> String {
        var bytes = [UInt8](repeating: 0, count: byteCount)
        let status = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        if status == errSecSuccess {
            return bytes.map { String(format: "%02x", $0) }.joined()
        }
        return UUID().uuidString.replacingOccurrences(of: "-", with: "")
    }

    private static func sha256Hex(_ input: String) -> String {
        let digest = SHA256.hash(data: Data(input.utf8))
        return digest.map { String(format: "%02x", $0) }.joined()
    }

    func register(
        email: String,
        password: String,
        username: String,
        humanCheckToken: String,
        humanCheckAnswer: String,
        preferences: PreferencesStore
    ) async -> Bool {
        api.configure(baseURLString: preferences.backendURL, useMockData: preferences.useMockData)
        isBusy = true
        errorMessage = nil
        defer { isBusy = false }
        do {
            let res = try await api.register(
                email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                password: password,
                username: username.trimmingCharacters(in: .whitespacesAndNewlines),
                favoriteTeamId: preferences.favoriteTeamId,
                humanCheckToken: humanCheckToken,
                humanCheckAnswer: humanCheckAnswer.trimmingCharacters(in: .whitespacesAndNewlines)
            )
            KeychainStore.writeSessionToken(res.sessionToken)
            currentUser = res.user
            needsUsernameSetup = false
            return true
        } catch {
            errorMessage = LocalizedErrors.message(for: error)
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
            errorMessage = LocalizedErrors.message(for: error)
            return false
        }
    }

    func handleAppleAuthorization(_ result: Result<ASAuthorization, Error>, preferences: PreferencesStore) async -> Bool {
        switch result {
        case .failure(let error):
            if let authErr = error as? ASAuthorizationError, authErr.code == .canceled {
                return false
            }
            errorMessage = LocalizedErrors.message(for: error)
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
            let rawNonce = currentAppleNonce
            currentAppleNonce = nil
            do {
                let res = try await api.signInWithApple(
                    identityToken: identityToken,
                    nonce: rawNonce,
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
                errorMessage = LocalizedErrors.message(for: error)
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
            errorMessage = LocalizedErrors.message(for: error)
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
            errorMessage = LocalizedErrors.message(for: error)
            return false
        }
    }
}
