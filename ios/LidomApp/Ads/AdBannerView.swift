import GoogleMobileAds
import SwiftUI
import UIKit

struct AdBannerDock: View {
    /// Standard compact mobile banner (320x50). Google Mobile Ads SDK 13's
    /// largeAnchoredAdaptiveBanner can return banners up to 150pt tall, so it is not used here.
    private static let compactBannerHeight: CGFloat = 50

    var body: some View {
        let adSize = AdSizeBanner
        let height = min(max(adSize.size.height, Self.compactBannerHeight), 60)
        AdBannerRepresentable(adSize: adSize)
            .frame(width: adSize.size.width, height: height)
            .clipped()
            .frame(maxWidth: .infinity)
            .frame(height: height)
            .clipped()
            .padding(.vertical, 4)
            .background(LidomTheme.backgroundElevated)
            .overlay(alignment: .top) {
                Rectangle()
                    .fill(LidomTheme.hairline)
                    .frame(height: 1)
            }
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
    @ObservedObject private var ads = AdManager.shared

    func makeCoordinator() -> Coordinator {
        Coordinator()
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

    final class Coordinator: NSObject, BannerViewDelegate {
        var didLoad = false

        func bannerViewDidReceiveAd(_ bannerView: BannerView) {}

        func bannerView(_ bannerView: BannerView, didFailToReceiveAdWithError error: Error) {
            Task { @MainActor in
                AdManager.shared.recordBannerFailure(error.localizedDescription)
            }
        }
    }
}
