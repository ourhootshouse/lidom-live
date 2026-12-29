import GoogleMobileAds
import SwiftUI
import UIKit

struct AdBannerDock: View {
    /// Standard compact mobile banner (320x50). Google Mobile Ads SDK 13's
    /// largeAnchoredAdaptiveBanner can return banners up to 150pt tall, so it is not used here.
    private static let compactBannerHeight: CGFloat = 50
    @State private var isAdLoaded = false

    var body: some View {
        let adSize = AdSizeBanner
        let height = min(max(adSize.size.height, Self.compactBannerHeight), 60)
        // Keep the banner mounted while collapsed so it can retry silently.
        AdBannerRepresentable(adSize: adSize, isAdLoaded: $isAdLoaded)
            .frame(width: adSize.size.width, height: height)
            .clipped()
            .frame(maxWidth: .infinity)
            .frame(height: isAdLoaded ? height : 0)
            .clipped()
            .padding(.vertical, isAdLoaded ? 4 : 0)
            .background(LidomTheme.backgroundElevated.opacity(isAdLoaded ? 1 : 0))
            .overlay(alignment: .top) {
                if isAdLoaded {
                    Rectangle()
                        .fill(LidomTheme.hairline)
                        .frame(height: 1)
                }
            }
            .clipped()
            .opacity(isAdLoaded ? 1 : 0)
            .allowsHitTesting(isAdLoaded)
            .accessibilityHidden(!isAdLoaded)
    }
}

/// Docks the compact banner at the bottom of a tab's own content, so it sits
/// directly above the tab bar instead of covering it.
private struct AdBannerAboveTabBar: ViewModifier {
    @ObservedObject private var ads = AdManager.shared
    @EnvironmentObject private var narration: NarrationManager

    func body(content: Content) -> some View {
        content.safeAreaInset(edge: .bottom, spacing: 0) {
            VStack(spacing: 0) {
                if !ads.suppressRootBanner && narration.isRunning {
                    NarrationMiniPlayerView()
                }
                if !ads.suppressRootBanner {
                    AdBannerDock()
                }
            }
        }
    }
}

extension View {
    func adBannerAboveTabBar() -> some View {
        modifier(AdBannerAboveTabBar())
    }
}

private struct AdBannerRepresentable: UIViewRepresentable {
    let adSize: AdSize
    @Binding var isAdLoaded: Bool
    @ObservedObject private var ads = AdManager.shared

    func makeCoordinator() -> Coordinator {
        Coordinator(isAdLoaded: $isAdLoaded)
    }

    func makeUIView(context: Context) -> BannerView {
        let banner = BannerView(adSize: adSize)
        banner.adUnitID = AdManager.shared.bannerUnitID
        banner.delegate = context.coordinator
        banner.rootViewController = AdManager.topViewController()
        // Don't request ads until the consent (UMP) and ATT flow has finished.
        if ads.canServeAds {
            banner.load(Request())
            context.coordinator.didLoad = true
        }
        return banner
    }

    func updateUIView(_ banner: BannerView, context: Context) {
        context.coordinator.isAdLoaded = $isAdLoaded
        if banner.rootViewController == nil {
            banner.rootViewController = AdManager.topViewController()
        }
        guard ads.canServeAds else { return }
        if !context.coordinator.didLoad {
            context.coordinator.didLoad = true
            banner.load(Request())
            return
        }
        if abs(banner.adSize.size.width - adSize.size.width) > 0.5 {
            banner.adSize = adSize
            banner.load(Request())
        }
    }

    static func dismantleUIView(_ banner: BannerView, coordinator: Coordinator) {
        coordinator.cancel()
        banner.delegate = nil
    }

    final class Coordinator: NSObject, BannerViewDelegate {
        var isAdLoaded: Binding<Bool>
        var didLoad = false
        private var retryTask: Task<Void, Never>?
        private var retryDelay: TimeInterval = 30
        private var isDismantled = false

        init(isAdLoaded: Binding<Bool>) {
            self.isAdLoaded = isAdLoaded
        }

        func cancel() {
            isDismantled = true
            retryTask?.cancel()
            retryTask = nil
        }

        func bannerViewDidReceiveAd(_ bannerView: BannerView) {
            Task { @MainActor [weak self] in
                guard let self, !self.isDismantled else { return }
                self.retryTask?.cancel()
                self.retryTask = nil
                self.retryDelay = 30
                if !self.isAdLoaded.wrappedValue {
                    self.isAdLoaded.wrappedValue = true
                }
            }
        }

        func bannerView(_ bannerView: BannerView, didFailToReceiveAdWithError error: Error) {
            let message = error.localizedDescription
            Task { @MainActor [weak self, weak bannerView] in
                guard let self, !self.isDismantled else { return }
                AdManager.shared.recordBannerFailure(message)
                if self.isAdLoaded.wrappedValue {
                    self.isAdLoaded.wrappedValue = false
                }
                if let bannerView {
                    self.scheduleRetry(for: bannerView)
                }
            }
        }

        @MainActor
        private func scheduleRetry(for banner: BannerView) {
            guard retryTask == nil else { return }
            let delay = retryDelay
            retryDelay = min(retryDelay * 2, 300)
            retryTask = Task { @MainActor [weak self, weak banner] in
                var wait = delay
                while !Task.isCancelled {
                    try? await Task.sleep(nanoseconds: UInt64(wait * 1_000_000_000))
                    guard !Task.isCancelled, let self, let banner, !self.isDismantled else { return }
                    wait = 30
                    guard UIApplication.shared.applicationState == .active,
                          banner.window != nil,
                          AdManager.shared.canServeAds else { continue }
                    self.retryTask = nil
                    banner.load(Request())
                    return
                }
            }
        }
    }
}
