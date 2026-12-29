import AppTrackingTransparency
import Foundation
import GoogleMobileAds
import UIKit
import UserMessagingPlatform

@MainActor
final class AdManager: NSObject, ObservableObject {
    static let shared = AdManager()

    static let testPublisherID = "ca-app-pub-3940256099942544"
    static let testAppID = "ca-app-pub-3940256099942544~1458002511"
    static let testBannerUnitID = "ca-app-pub-3940256099942544/2435281174"
    static let testInterstitialUnitID = "ca-app-pub-3940256099942544/4411468910"

    /// Joshua's live AdMob units (AdMob app "Pelota Invernal Dominicana").
    static let liveBannerUnitID = "ca-app-pub-8058787730852888/2748036816"
    static let liveInterstitialUnitID = "ca-app-pub-8058787730852888/9121873476"

    /// Minimum time between two automatic pop-up ads.
    static let interstitialCooldown: TimeInterval = 180
    /// Quiet period after launch before any automatic pop-up may appear.
    static let launchQuietPeriod: TimeInterval = 60

    @Published private(set) var isSDKReady = false
    @Published private(set) var isInterstitialReady = false
    @Published private(set) var isPresentingInterstitial = false
    @Published private(set) var lastError: String?
    @Published var suppressRootBanner = false
    /// True once consent (UMP) and the ATT prompt have been handled and ads may be requested.
    @Published private(set) var canServeAds = false
    /// True while the UMP consent form or the ATT prompt is on screen.
    @Published private(set) var isConsentFlowActive = false
    /// True when Google requires a "Privacy options" entry point (e.g. EEA users).
    @Published private(set) var isPrivacyOptionsRequired = false

    let bannerUnitID: String
    let interstitialUnitID: String

    private var didStartSDK = false
    private var didGatherConsent = false
    private var isGatheringConsent = false
    private var interstitialAd: InterstitialAd?
    private var isLoadingInterstitial = false
    private var loadBackoff: TimeInterval = 2
    private var navigationActionCount = 0
    private var actionsSinceLastPresentation = 0
    private var nextPresentationThreshold = Int.random(in: 3...4)
    private var lastInterstitialDate: Date?
    private var pendingPreview = false
    private let launchedAt = Date()
    /// Automatic pop-ups are suppressed for the whole first session after install.
    private let isFirstLaunchSession: Bool

    private static let launchCountKey = "ads.launchCount"

    var usesTestAds: Bool {
        bannerUnitID.contains(Self.testPublisherID) || interstitialUnitID.contains(Self.testPublisherID)
    }

    var modeLabel: String {
        usesTestAds ? L10n.testAdsActive : L10n.liveAdsActive
    }

    private override init() {
        // Debug builds always use Google's test units so development never serves or clicks live ads.
        #if DEBUG
        bannerUnitID = Self.testBannerUnitID
        interstitialUnitID = Self.testInterstitialUnitID
        #else
        bannerUnitID = Self.infoString(for: "AdMobBannerUnitID") ?? Self.liveBannerUnitID
        interstitialUnitID = Self.infoString(for: "AdMobInterstitialUnitID") ?? Self.liveInterstitialUnitID
        #endif
        let defaults = UserDefaults.standard
        let launches = defaults.integer(forKey: Self.launchCountKey)
        isFirstLaunchSession = launches == 0
        defaults.set(launches + 1, forKey: Self.launchCountKey)
        super.init()
    }

    /// Called when the root view appears. Ads are not requested until consent has been gathered.
    func start() {
        if UserDefaults.standard.bool(forKey: PreferenceKey.hasCompletedOnboarding) {
            handleBecameActive(onboardingComplete: true)
        }
    }

    func handleBecameActive(onboardingComplete: Bool) {
        guard onboardingComplete else { return }
        Task { [weak self] in
            guard let self else { return }
            await self.gatherConsentIfNeeded()
            self.preloadInterstitial()
        }
    }

    // MARK: - Consent (Google UMP) and App Tracking Transparency

    private func gatherConsentIfNeeded() async {
        if didGatherConsent && canServeAds {
            // If the ATT prompt could not be shown earlier (app not active), ask on the next activation.
            await requestTrackingIfStillNeeded()
            return
        }
        // Consent was gathered earlier but ads were not allowed yet (e.g. offline at launch): try again.
        guard !isGatheringConsent else { return }
        isGatheringConsent = true
        isConsentFlowActive = true
        defer {
            isGatheringConsent = false
            isConsentFlowActive = false
        }

        // Let the UI settle (and onboarding finish dismissing) before presenting any form.
        try? await Task.sleep(nanoseconds: 700_000_000)

        let parameters = RequestParameters()
        parameters.isTaggedForUnderAgeOfConsent = false
        let updateError: Error? = await withCheckedContinuation { continuation in
            ConsentInformation.shared.requestConsentInfoUpdate(with: parameters) { error in
                continuation.resume(returning: error)
            }
        }
        if let updateError {
            lastError = updateError.localizedDescription
        }

        // Presents the consent form only when required (e.g. EEA/UK). Elsewhere it returns immediately.
        do {
            try await ConsentForm.loadAndPresentIfRequired(from: Self.topViewController())
        } catch {
            lastError = error.localizedDescription
        }

        // ATT after the consent flow. Skipped if UMP's IDFA explainer already asked.
        if ATTrackingManager.trackingAuthorizationStatus == .notDetermined,
           UIApplication.shared.applicationState == .active {
            _ = await ATTrackingManager.requestTrackingAuthorization()
        }

        isPrivacyOptionsRequired = ConsentInformation.shared.privacyOptionsRequirementStatus == .required

        // canRequestAds is true when consent was given, not required, or only non-personalized ads are allowed.
        // If the update failed and a previous session already allowed ads, keep serving them.
        let allowed = ConsentInformation.shared.canRequestAds || (updateError != nil && didStartSDK)
        didGatherConsent = true
        if allowed {
            await startSDKIfNeeded()
        }
    }

    private func requestTrackingIfStillNeeded() async {
        guard ATTrackingManager.trackingAuthorizationStatus == .notDetermined,
              UIApplication.shared.applicationState == .active else { return }
        isConsentFlowActive = true
        _ = await ATTrackingManager.requestTrackingAuthorization()
        isConsentFlowActive = false
    }

    private func startSDKIfNeeded() async {
        if !didStartSDK {
            didStartSDK = true
            _ = await MobileAds.shared.start()
        }
        isSDKReady = true
        canServeAds = true
    }

    /// Settings entry point required by Google where privacy options apply.
    func presentPrivacyOptions() {
        Task { [weak self] in
            guard let self else { return }
            self.isConsentFlowActive = true
            do {
                try await ConsentForm.presentPrivacyOptionsForm(from: Self.topViewController())
            } catch {
                self.lastError = error.localizedDescription
            }
            self.isConsentFlowActive = false
            if ConsentInformation.shared.canRequestAds {
                await self.startSDKIfNeeded()
                self.preloadInterstitial()
            }
        }
    }

    // MARK: - Interstitials

    func preloadInterstitial() {
        guard isSDKReady, canServeAds, !isLoadingInterstitial, interstitialAd == nil else { return }
        isLoadingInterstitial = true
        lastError = nil
        Task { [weak self] in
            guard let self else { return }
            do {
                let ad = try await InterstitialAd.load(with: self.interstitialUnitID, request: Request())
                ad.fullScreenContentDelegate = self
                self.interstitialAd = ad
                self.isInterstitialReady = true
                self.isLoadingInterstitial = false
                self.loadBackoff = 2
                if self.pendingPreview {
                    self.pendingPreview = false
                    self.presentLoadedInterstitial()
                }
            } catch {
                self.interstitialAd = nil
                self.isInterstitialReady = false
                self.isLoadingInterstitial = false
                self.lastError = error.localizedDescription
                let delay = self.loadBackoff
                self.loadBackoff = min(self.loadBackoff * 2, 60)
                try? await Task.sleep(nanoseconds: UInt64(delay * 1_000_000_000))
                self.preloadInterstitial()
            }
        }
    }

    func maybePresentInterstitial(from trigger: String) {
        _ = trigger
        navigationActionCount += 1
        actionsSinceLastPresentation += 1

        guard isSDKReady, canServeAds, !isPresentingInterstitial else { return }
        // Never during the consent / ATT flow, and never during the first session after install.
        guard !isConsentFlowActive, !isFirstLaunchSession else { return }
        // Never right after launch.
        guard Date().timeIntervalSince(launchedAt) >= Self.launchQuietPeriod else { return }

        // Keep the first navigation quiet so ads never fire on launch.
        guard navigationActionCount >= 3, actionsSinceLastPresentation >= 3 else { return }

        if let lastInterstitialDate, Date().timeIntervalSince(lastInterstitialDate) < Self.interstitialCooldown {
            return
        }

        let dueByCount = actionsSinceLastPresentation >= nextPresentationThreshold
        let randomHit = Double.random(in: 0..<1) < 0.35
        guard dueByCount || randomHit else { return }

        presentLoadedInterstitial()
    }

    func recordBannerFailure(_ message: String) {
        lastError = message
    }

    #if DEBUG
    /// Settings "preview" button: user initiated, so only the consent flow blocks it.
    func presentInterstitialNow() {
        guard canServeAds, !isConsentFlowActive else { return }
        pendingPreview = true
        if interstitialAd == nil {
            preloadInterstitial()
            return
        }
        pendingPreview = false
        presentLoadedInterstitial()
    }
    #endif

    static func topViewController() -> UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let window = scenes
            .flatMap(\.windows)
            .first(where: \.isKeyWindow)
            ?? scenes.first?.windows.first
        return topViewController(from: window?.rootViewController)
    }

    static func bannerWidth() -> CGFloat {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        guard let scene = scenes.first(where: { $0.activationState == .foregroundActive }) ?? scenes.first else {
            return 320
        }
        if #available(iOS 26.0, *) {
            return scene.effectiveGeometry.coordinateSpace.bounds.width
        }
        return scene.screen.bounds.width
    }

    private func presentLoadedInterstitial() {
        guard canServeAds, !isConsentFlowActive, !isPresentingInterstitial else { return }
        guard let interstitialAd else {
            preloadInterstitial()
            return
        }
        let presenter = Self.topViewController()
        do {
            try interstitialAd.canPresent(from: presenter)
        } catch {
            lastError = error.localizedDescription
            self.interstitialAd = nil
            isInterstitialReady = false
            preloadInterstitial()
            return
        }
        isPresentingInterstitial = true
        interstitialAd.present(from: presenter)
    }

    private func resetFrequencyWindow() {
        actionsSinceLastPresentation = 0
        nextPresentationThreshold = Int.random(in: 3...4)
        lastInterstitialDate = Date()
    }

    private static func infoString(for key: String) -> String? {
        guard let value = Bundle.main.object(forInfoDictionaryKey: key) as? String else { return nil }
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }

    private static func topViewController(from root: UIViewController?) -> UIViewController? {
        if let navigation = root as? UINavigationController {
            return topViewController(from: navigation.visibleViewController)
        }
        if let tab = root as? UITabBarController {
            return topViewController(from: tab.selectedViewController)
        }
        if let presented = root?.presentedViewController {
            return topViewController(from: presented)
        }
        return root
    }
}

extension AdManager: FullScreenContentDelegate {
    func adWillPresentFullScreenContent(_ ad: FullScreenPresentingAd) {
        isPresentingInterstitial = true
    }

    func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) {
        interstitialAd = nil
        isInterstitialReady = false
        isPresentingInterstitial = false
        resetFrequencyWindow()
        preloadInterstitial()
    }

    func ad(_ ad: FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) {
        interstitialAd = nil
        isInterstitialReady = false
        isPresentingInterstitial = false
        lastError = error.localizedDescription
        preloadInterstitial()
    }
}
