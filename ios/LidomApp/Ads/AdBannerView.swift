import GoogleMobileAds
import SwiftUI
import UIKit

struct AdBannerDock: View {
    var body: some View {
        let width = AdManager.bannerWidth()
        let adSize = largeAnchoredAdaptiveBanner(width: width)
        AdBannerRepresentable(adSize: adSize)
            .frame(width: adSize.size.width, height: adSize.size.height)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 4)
            .background(LidomTheme.backgroundElevated)
            .overlay(alignment: .top) {
                Rectangle()
                    .fill(LidomTheme.hairline)
                    .frame(height: 1)
            }
    }
}

private struct AdBannerRepresentable: UIViewRepresentable {
    let adSize: AdSize

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> BannerView {
        let banner = BannerView(adSize: adSize)
        banner.adUnitID = AdManager.shared.bannerUnitID
        banner.delegate = context.coordinator
        banner.rootViewController = AdManager.topViewController()
        banner.load(Request())
        return banner
    }

    func updateUIView(_ banner: BannerView, context: Context) {
        if banner.rootViewController == nil {
            banner.rootViewController = AdManager.topViewController()
        }
        if abs(banner.adSize.size.width - adSize.size.width) > 0.5 {
            banner.adSize = adSize
            banner.load(Request())
        }
    }

    final class Coordinator: NSObject, BannerViewDelegate {
        func bannerViewDidReceiveAd(_ bannerView: BannerView) {}

        func bannerView(_ bannerView: BannerView, didFailToReceiveAdWithError error: Error) {
            Task { @MainActor in
                AdManager.shared.recordBannerFailure(error.localizedDescription)
            }
        }
    }
}
