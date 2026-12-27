import SwiftUI

struct BaseDiamond: View {
    let onFirst: Bool
    let onSecond: Bool
    let onThird: Bool
    var size: CGFloat = 18

    var body: some View {
        ZStack {
            diamond(filled: onSecond)
                .offset(y: -size * 0.55)
            diamond(filled: onThird)
                .offset(x: -size * 0.55)
            diamond(filled: onFirst)
                .offset(x: size * 0.55)
        }
        .frame(width: size * 2.2, height: size * 2.2)
    }

    private func diamond(filled: Bool) -> some View {
        Rectangle()
            .fill(filled ? Color.yellow : Color.white.opacity(0.18))
            .frame(width: size * 0.55, height: size * 0.55)
            .rotationEffect(.degrees(45))
    }
}
