import AppTrackingTransparency
import Foundation
import GoogleMobileAds
import UIKit

@MainActor
final class AdManager: NSObject, ObservableObject {
    static let shared = AdManager()

    static let testPublisherID = "ca-app-pub-3940256099942544"
    static let testAppID = "ca-app-pub-3940256099942544~1458002511"
    static let testBannerUnitID = "ca-app-pub-3940256099942544/2435281174"
    static let testInterstitialUnitID = "ca-app-pub-3940256099942544/4411468910"

    @Published private(set) var isSDKReady = false
    @Published private(set) var isInterstitialReady = false
    @Published private(set) var isPresentingInterstitial = false
    @Published private(set) var lastError: String?
    @Published var suppressRootBanner = false

    let bannerUnitID: String
    let interstitialUnitID: String

    private var didStart = false
    private var didRequestTracking = false
    private var interstitialAd: InterstitialAd?
    private var isLoadingInterstitial = false
    private var loadBackoff: TimeInterval = 2
    private var navigationActionCount = 0
    private var actionsSinceLastPresentation = 0
    private var nextPresentationThreshold = Int.random(in: 3...4)
    private var lastInterstitialDate: Date?
    private var pendingPreview = false

    var usesTestAds: Bool {
        bannerUnitID.contains(Self.testPublisherID) || interstitialUnitID.contains(Self.testPublisherID)
    }

    var modeLabel: String {
        usesTestAds ? L10n.testAdsActive : L10n.liveAdsActive
    }

    private override init() {
        bannerUnitID = Self.infoString(for: "AdMobBannerUnitID") ?? Self.testBannerUnitID
        interstitialUnitID = Self.infoString(for: "AdMobInterstitialUnitID") ?? Self.testInterstitialUnitID
        super.init()
    }

    func start() {
        guard !didStart else { return }
        didStart = true
        Task { [weak self] in
            guard let self else { return }
            _ = await MobileAds.shared.start()
            self.isSDKReady = true
            self.preloadInterstitial()
        }
    }

    func handleBecameActive(onboardingComplete: Bool) {
        guard onboardingComplete else { return }
        Task { [weak self] in
            await self?.requestTrackingIfNeeded()
            self?.preloadInterstitial()
        }
    }

    func preloadInterstitial() {
        guard isSDKReady, !isLoadingInterstitial, interstitialAd == nil else { return }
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

        guard isSDKReady, !isPresentingInterstitial else { return }

        // Keep the first navigation quiet so ads never fire on launch.
        guard navigationActionCount >= 2, actionsSinceLastPresentation >= 2 else { return }

        if let lastInterstitialDate, Date().timeIntervalSince(lastInterstitialDate) < 60 {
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

    func presentInterstitialNow() {
        pendingPreview = true
        if interstitialAd == nil {
            preloadInterstitial()
            return
        }
        pendingPreview = false
        presentLoadedInterstitial()
    }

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

    private func requestTrackingIfNeeded() async {
        guard !didRequestTracking else { return }
        didRequestTracking = true
        guard ATTrackingManager.trackingAuthorizationStatus == .notDetermined else { return }
        try? await Task.sleep(nanoseconds: 700_000_000)
        _ = await ATTrackingManager.requestTrackingAuthorization()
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
