import SwiftUI

struct LiveStatusPill: View {
    var body: some View {
        HStack(spacing: 6) {
            LivePulseDot()
            Text("LIVE")
                .font(.caption2.weight(.heavy))
                .tracking(0.8)
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 9)
        .padding(.vertical, 5)
        .background(LidomTheme.live, in: Capsule())
        .accessibilityLabel("Live")
    }
}

struct LivePulseDot: View {
    @State private var pulsing = false

    var body: some View {
        ZStack {
            Circle()
                .fill(Color.white.opacity(0.35))
                .frame(width: 10, height: 10)
                .scaleEffect(pulsing ? 1.7 : 0.8)
                .opacity(pulsing ? 0 : 0.8)
            Circle()
                .fill(Color.white)
                .frame(width: 6, height: 6)
        }
        .onAppear {
            withAnimation(.easeOut(duration: 1.1).repeatForever(autoreverses: false)) {
                pulsing = true
            }
        }
    }
}

struct FinalStatusPill: View {
    var body: some View {
        Text("FINAL")
            .font(.caption2.weight(.heavy))
            .tracking(0.7)
            .foregroundStyle(LidomTheme.muted)
            .padding(.horizontal, 9)
            .padding(.vertical, 5)
            .background(LidomTheme.cardAlt, in: Capsule())
    }
}

struct TimeStatusPill: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.caption.weight(.semibold).monospacedDigit())
            .foregroundStyle(LidomTheme.text)
            .padding(.horizontal, 9)
            .padding(.vertical, 5)
            .background(LidomTheme.cardAlt, in: Capsule())
    }
}

struct GameStatusPill: View {
    let game: ScoreGame

    var body: some View {
        if game.isLive {
            LiveStatusPill()
        } else if game.isFinal {
            FinalStatusPill()
        } else {
            TimeStatusPill(text: DateFormatting.localTime(game.startTime))
        }
    }
}

struct PillSegmentedControl<Option: Hashable>: View {
    let options: [Option]
    @Binding var selection: Option
    let title: (Option) -> String

    var body: some View {
        HStack(spacing: 4) {
            ForEach(options, id: \.self) { option in
                let selected = option == selection
                Button {
                    withAnimation(.spring(response: 0.32, dampingFraction: 0.86)) {
                        selection = option
                    }
                } label: {
                    Text(title(option))
                        .font(.subheadline.weight(.semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .foregroundStyle(selected ? LidomTheme.text : LidomTheme.muted)
                        .background(
                            Capsule().fill(selected ? LidomTheme.card : Color.clear)
                        )
                        .overlay(
                            Capsule().stroke(selected ? LidomTheme.hairline : Color.clear, lineWidth: 1)
                        )
                }
                .buttonStyle(.plain)
            }
        }
        .padding(4)
        .background(LidomTheme.cardAlt, in: Capsule())
    }
}

struct FilterPill: View {
    let title: String
    let selected: Bool
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.caption.weight(.bold))
                .padding(.horizontal, 12)
                .padding(.vertical, 7)
                .foregroundStyle(selected ? LidomTheme.accent.contrastingForeground : LidomTheme.muted)
                .background(selected ? LidomTheme.accent : LidomTheme.cardAlt, in: Capsule())
        }
        .buttonStyle(.plain)
    }
}

struct EmptyStateCard: View {
    let icon: String
    let title: String
    let message: String

    var body: some View {
        VStack(spacing: 12) {
            Image(systemName: icon)
                .font(.system(size: 28, weight: .semibold))
                .foregroundStyle(LidomTheme.accent)
                .frame(width: 56, height: 56)
                .background(LidomTheme.cardAlt, in: Circle())
            Text(title)
                .font(.headline)
                .foregroundStyle(LidomTheme.text)
            Text(message)
                .font(.subheadline)
                .foregroundStyle(LidomTheme.muted)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 28)
        .padding(.horizontal, 20)
        .lidomCard()
    }
}

struct SkeletonBlock: View {
    var height: CGFloat = 16
    var width: CGFloat? = nil
    var radius: CGFloat = 8
    @State private var pulse = false

    var body: some View {
        RoundedRectangle(cornerRadius: radius, style: .continuous)
            .fill(LidomTheme.cardAlt)
            .frame(width: width, height: height)
            .opacity(pulse ? 0.45 : 1)
            .onAppear {
                withAnimation(.easeInOut(duration: 0.9).repeatForever(autoreverses: true)) {
                    pulse = true
                }
            }
    }
}

struct ScoreCardSkeleton: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                SkeletonBlock(height: 18, width: 72, radius: 9)
                Spacer()
                SkeletonBlock(height: 18, width: 54, radius: 9)
            }
            skeletonTeam
            skeletonTeam
        }
        .padding(16)
        .lidomCard()
    }

    private var skeletonTeam: some View {
        HStack(spacing: 12) {
            SkeletonBlock(height: 36, width: 36, radius: 18)
            SkeletonBlock(height: 16, width: 110)
            Spacer()
            SkeletonBlock(height: 22, width: 28)
        }
    }
}

struct DateStripView: View {
    let dates: [Date]
    @Binding var selectedDate: Date

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(dates, id: \.self) { date in
                        datePill(date)
                            .id(DateFormatting.isoDay.string(from: date))
                    }
                }
                .padding(.horizontal, 2)
            }
            .onAppear {
                proxy.scrollTo(DateFormatting.isoDay.string(from: selectedDate), anchor: .center)
            }
            .onChange(of: selectedDate) { _, newValue in
                withAnimation(.easeInOut(duration: 0.25)) {
                    proxy.scrollTo(DateFormatting.isoDay.string(from: newValue), anchor: .center)
                }
            }
        }
    }

    private func datePill(_ date: Date) -> some View {
        let selected = DateFormatting.astCalendar.isDate(date, inSameDayAs: selectedDate)
        let isToday = DateFormatting.astCalendar.isDateInToday(date)
        return Button {
            withAnimation(.spring(response: 0.3, dampingFraction: 0.86)) {
                selectedDate = date
            }
        } label: {
            VStack(spacing: 3) {
                Text(isToday ? "TODAY" : date.formatted(.dateTime.weekday(.abbreviated)).uppercased())
                    .font(.caption2.weight(.bold))
                    .tracking(0.4)
                Text(date.formatted(.dateTime.day()))
                    .font(.headline.monospacedDigit().weight(.bold))
            }
            .frame(width: 58, height: 62)
            .foregroundStyle(selected ? LidomTheme.accent.contrastingForeground : LidomTheme.text)
            .background(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(selected ? LidomTheme.accent : LidomTheme.card)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(selected ? Color.clear : (isToday ? LidomTheme.accent.opacity(0.55) : LidomTheme.hairline), lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
    }
}

struct CountDots: View {
    let label: String
    let filled: Int
    let total: Int
    var color: Color = LidomTheme.accent
    var labelColor: Color = LidomTheme.muted
    var emptyColor: Color = LidomTheme.faint.opacity(0.45)

    var body: some View {
        HStack(spacing: 5) {
            Text(label)
                .font(.caption2.weight(.heavy))
                .foregroundStyle(labelColor)
            HStack(spacing: 3) {
                ForEach(0..<total, id: \.self) { index in
                    Circle()
                        .fill(index < filled ? color : emptyColor)
                        .frame(width: 6, height: 6)
                }
            }
        }
        .accessibilityLabel("\(label) \(filled)")
    }
}

struct RecordLabel: View {
    let record: String?

    var body: some View {
        if let record, !record.isEmpty {
            Text(record)
                .font(.caption.monospacedDigit().weight(.semibold))
                .foregroundStyle(LidomTheme.muted)
        }
    }
}

struct PrimaryCTAButton: View {
    let title: String
    var systemImage: String? = nil
    var fill: Color = LidomTheme.accent
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 8) {
                if let systemImage {
                    Image(systemName: systemImage)
                }
                Text(title)
                    .font(.headline)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 14)
            .foregroundStyle(fill.contrastingForeground)
            .background(fill, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

struct AmbientGlow: View {
    let color: Color

    var body: some View {
        Circle()
            .fill(color.opacity(0.28))
            .frame(width: 220, height: 220)
            .blur(radius: 50)
            .offset(x: 90, y: -80)
            .allowsHitTesting(false)
    }
}
