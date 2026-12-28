import SwiftUI

struct MlbBadgeView: View {
    let debutYear: Int?
    var org: String? = nil
    var compact: Bool = false

    private let gold = Color(hex: "#F5B700")

    var body: some View {
        HStack(spacing: 4) {
            Text(debutYear.map { L10n.mlbDebutLabel($0) } ?? "MLB")
                .font(.system(size: compact ? 9 : 10, weight: .black))
                .tracking(0.4)
                .foregroundStyle(Color(hex: "#0B101D"))
                .padding(.horizontal, compact ? 5 : 6)
                .padding(.vertical, compact ? 2 : 2.5)
                .background(gold, in: Capsule())

            if !compact, let org, !org.isEmpty {
                Text(org)
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(gold.opacity(0.9))
                    .lineLimit(1)
            }
        }
    }
}
