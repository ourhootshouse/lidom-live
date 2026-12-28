import SwiftUI

struct BaseDiamondView: View {
    let onFirst: Bool
    let onSecond: Bool
    let onThird: Bool
    var outs: Int? = nil
    var size: CGFloat = 18
    var filled: Color = Color(hex: "#F5B700")
    var empty: Color = Color.white.opacity(0.22)
    var showsOuts: Bool = true

    var body: some View {
        VStack(spacing: max(3, size * 0.18)) {
            ZStack {
                diamond(occupied: onSecond)
                    .offset(y: -size * 0.52)
                diamond(occupied: onThird)
                    .offset(x: -size * 0.52)
                diamond(occupied: onFirst)
                    .offset(x: size * 0.52)
            }
            .frame(width: size * 2.15, height: size * 1.7)

            if showsOuts, let outs {
                HStack(spacing: max(3, size * 0.16)) {
                    ForEach(0..<3, id: \.self) { index in
                        Circle()
                            .fill(index < outs ? filled : empty)
                            .frame(width: max(4, size * 0.28), height: max(4, size * 0.28))
                    }
                }
                .accessibilityLabel(L10n.outsCount(outs))
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel(accessibilityText)
    }

    private func diamond(occupied: Bool) -> some View {
        RoundedRectangle(cornerRadius: 1.2, style: .continuous)
            .fill(occupied ? filled : empty)
            .overlay(
                RoundedRectangle(cornerRadius: 1.2, style: .continuous)
                    .stroke(occupied ? filled.opacity(0.9) : empty.opacity(0.9), lineWidth: 0.6)
            )
            .frame(width: size * 0.52, height: size * 0.52)
            .rotationEffect(.degrees(45))
    }

    private var accessibilityText: String {
        var bases: [String] = []
        if onFirst { bases.append(L10n.firstBase) }
        if onSecond { bases.append(L10n.secondBase) }
        if onThird { bases.append(L10n.thirdBase) }
        let runners = bases.isEmpty ? L10n.basesEmpty : L10n.runnersOn(bases)
        if let outs {
            return "\(runners), \(L10n.outsCount(outs))"
        }
        return runners
    }
}

struct BaseDiamond: View {
    let onFirst: Bool
    let onSecond: Bool
    let onThird: Bool
    var size: CGFloat = 18
    var outs: Int? = nil

    var body: some View {
        BaseDiamondView(
            onFirst: onFirst,
            onSecond: onSecond,
            onThird: onThird,
            outs: outs,
            size: size,
            showsOuts: outs != nil
        )
    }
}
