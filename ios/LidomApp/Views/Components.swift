import SwiftUI

struct LanguageSwitcher: View {
    @EnvironmentObject private var preferences: PreferencesStore
    var compact: Bool = false

    var body: some View {
        HStack(spacing: compact ? 0 : 4) {
            ForEach(AppLanguage.allCases) { language in
                languageButton(language)
            }
        }
        .padding(compact ? 3 : 4)
        .background(LidomTheme.cardAlt, in: Capsule())
        .accessibilityElement(children: .contain)
        .accessibilityLabel(L10n.languageTitle)
    }

    private func languageButton(_ language: AppLanguage) -> some View {
        let selected = preferences.language == language
        let title = compact ? language.rawValue.uppercased() : language.displayName
        return Button {
            preferences.language = language
        } label: {
            Text(title)
                .font(compact ? .caption.weight(.heavy) : .subheadline.weight(.semibold))
                .padding(.horizontal, compact ? 10 : 12)
                .padding(.vertical, compact ? 6 : 9)
                .frame(maxWidth: compact ? nil : .infinity)
                .foregroundStyle(selected ? LidomTheme.text : LidomTheme.muted)
                .background(Capsule().fill(selected ? LidomTheme.card : Color.clear))
                .overlay(
                    Capsule().stroke(selected ? LidomTheme.hairline : Color.clear, lineWidth: 1)
                )
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : AccessibilityTraits())
        .accessibilityLabel(language.displayName)
    }
}

struct LiveStatusPill: View {
    var body: some View {
        HStack(spacing: 6) {
            LivePulseDot()
            Text(L10n.live)
                .font(.caption2.weight(.heavy))
                .tracking(0.8)
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 9)
        .padding(.vertical, 5)
        .background(LidomTheme.live, in: Capsule())
        .accessibilityLabel(L10n.liveAccessibility)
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
        Text(L10n.final)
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
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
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
    @State private var showCalendar = false

    private var isViewingToday: Bool {
        DateFormatting.astCalendar.isDateInToday(selectedDate)
    }

    var body: some View {
        HStack(spacing: 8) {
            ScrollViewReader { proxy in
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(dates, id: \.self) { date in
                            datePill(date)
                                .id(DateFormatting.isoDay.string(from: date))
                        }
                    }
                    .padding(.horizontal, 2)
                    .padding(.vertical, 4)
                }
                .onAppear {
                    scrollToSelected(using: proxy, animated: false)
                }
                .onChange(of: selectedDate) { _, _ in
                    scrollToSelected(using: proxy, animated: true)
                }
            }

            if !isViewingToday {
                Button {
                    jumpToToday()
                } label: {
                    Text(L10n.todayShort)
                        .font(.caption.weight(.bold))
                        .foregroundStyle(LidomTheme.text)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 8)
                        .background(LidomTheme.card, in: Capsule())
                        .overlay(Capsule().stroke(LidomTheme.hairline, lineWidth: 1))
                }
                .buttonStyle(.plain)
                .accessibilityLabel(L10n.jumpToToday)
            }

            Button {
                showCalendar = true
            } label: {
                Image(systemName: "calendar")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(LidomTheme.text)
                    .frame(width: 36, height: 36)
                    .background(LidomTheme.card, in: Circle())
                    .overlay(Circle().stroke(LidomTheme.hairline, lineWidth: 1))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(L10n.pickADate)
        }
        .sheet(isPresented: $showCalendar) {
            DateCalendarSheet(selectedDate: $selectedDate)
        }
    }

    private func scrollToSelected(using proxy: ScrollViewProxy, animated: Bool) {
        let target = DateFormatting.isoDay.string(from: selectedDate)
        if animated {
            withAnimation(.easeInOut(duration: 0.25)) {
                proxy.scrollTo(target, anchor: .center)
            }
        } else {
            proxy.scrollTo(target, anchor: .center)
        }
    }

    private func jumpToToday() {
        withAnimation(.spring(response: 0.3, dampingFraction: 0.86)) {
            selectedDate = DateFormatting.astCalendar.startOfDay(for: Date())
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
                Text(isToday ? L10n.today : weekdayLabel(date))
                    .font(.caption2.weight(.bold))
                    .tracking(0.4)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .foregroundStyle(todayLabelColor(selected: selected, isToday: isToday))
                Text(dayLabel(date))
                    .font(.headline.monospacedDigit().weight(.bold))
                Circle()
                    .fill(isToday ? LidomTheme.accent : Color.clear)
                    .frame(width: 5, height: 5)
                    .shadow(color: isToday ? LidomTheme.accent.opacity(0.85) : .clear, radius: 3)
            }
            .frame(width: 54, height: 64)
            .foregroundStyle(selected ? LidomTheme.background : LidomTheme.text)
            .background(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(selected ? LidomTheme.text : LidomTheme.card)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(pillStroke(selected: selected, isToday: isToday), lineWidth: isToday && !selected ? 1.5 : 1)
            )
        }
        .buttonStyle(.plain)
        .accessibilityLabel(accessibilityLabel(for: date, isToday: isToday, selected: selected))
    }

    private func weekdayLabel(_ date: Date) -> String {
        L10n.weekdayAbbreviation(for: date, calendar: DateFormatting.astCalendar)
    }

    private func dayLabel(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.calendar = DateFormatting.astCalendar
        formatter.timeZone = DateFormatting.astTimeZone
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "d"
        return formatter.string(from: date)
    }

    private func todayLabelColor(selected: Bool, isToday: Bool) -> Color {
        if selected { return LidomTheme.background }
        if isToday { return LidomTheme.accent }
        return LidomTheme.muted
    }

    private func pillStroke(selected: Bool, isToday: Bool) -> Color {
        if selected { return LidomTheme.text.opacity(0.92) }
        if isToday { return LidomTheme.accent.opacity(0.85) }
        return LidomTheme.hairline
    }

    private func accessibilityLabel(for date: Date, isToday: Bool, selected: Bool) -> String {
        let formatter = DateFormatter()
        formatter.calendar = DateFormatting.astCalendar
        formatter.timeZone = DateFormatting.astTimeZone
        formatter.locale = L10n.language.locale
        formatter.dateStyle = .full
        var label = formatter.string(from: date)
        if isToday { label = L10n.todayAccessibility(label) }
        if selected { label += ", \(L10n.selected)" }
        return label
    }
}

struct DateCalendarSheet: View {
    @Binding var selectedDate: Date
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            VStack(spacing: 18) {
                DatePicker(
                    L10n.pickADate,
                    selection: Binding(
                        get: { selectedDate },
                        set: { selectedDate = DateFormatting.astCalendar.startOfDay(for: $0) }
                    ),
                    displayedComponents: .date
                )
                .datePickerStyle(.graphical)
                .labelsHidden()
                .environment(\.calendar, DateFormatting.astCalendar)
                .environment(\.timeZone, DateFormatting.astTimeZone)
                .environment(\.locale, L10n.language.locale)
                .tint(LidomTheme.accent)
                .padding(.horizontal, 8)

                Button {
                    selectedDate = DateFormatting.astCalendar.startOfDay(for: Date())
                    dismiss()
                } label: {
                    Text(L10n.jumpToToday)
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .foregroundStyle(LidomTheme.background)
                        .background(LidomTheme.text, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                .buttonStyle(.plain)
                .padding(.horizontal, 20)

                Spacer(minLength: 0)
            }
            .padding(.top, 8)
            .padding(.bottom, 24)
            .lidomScreenBackground()
            .navigationTitle(L10n.calendar)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        dismiss()
                    } label: {
                        Image(systemName: "xmark")
                            .font(.system(size: 13, weight: .bold))
                            .foregroundStyle(LidomTheme.muted)
                            .frame(width: 32, height: 32)
                            .background(LidomTheme.cardAlt, in: Circle())
                    }
                    .accessibilityLabel(L10n.close)
                }
            }
        }
        .presentationDetents([.large])
        .presentationCornerRadius(28)
        .presentationDragIndicator(.visible)
        .preferredColorScheme(.dark)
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
        .accessibilityLabel("\(countAccessibilityLabel) \(filled)")
    }

    private var countAccessibilityLabel: String {
        switch label {
        case "B": return L10n.balls
        case "S": return L10n.strikes
        case "O": return L10n.outs
        default: return label
        }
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

/// One-tap row that sends the user to the single nickname field in Settings.
struct NicknameSettingsLink: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @Environment(\.dismiss) private var dismiss
    /// Dismisses the sheet (Pick'Em) or pops the pushed screen (Game Detail) so the Settings tab is visible.
    /// Shows the "set your nickname to comment" hint when no nickname is saved.
    var showCommentHint: Bool = false

    var body: some View {
        Button {
            dismiss()
            preferences.requestNicknameSettings()
        } label: {
            HStack(spacing: 10) {
                Image(systemName: "person.crop.circle")
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(Color(hex: "#F5B700"))
                if let nickname = preferences.savedNickname {
                    Text(L10n.nicknameDisplay(nickname))
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(LidomTheme.text)
                        .lineLimit(1)
                    Spacer(minLength: 6)
                    Text(L10n.editNickname)
                        .font(.subheadline.weight(.heavy))
                        .foregroundStyle(Color(hex: "#F5B700"))
                } else {
                    Text(showCommentHint ? "\(L10n.nicknameNeededToComment) \(L10n.setNicknameInSettings)" : L10n.setNicknameInSettings)
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(Color(hex: "#F5B700"))
                        .multilineTextAlignment(.leading)
                    Spacer(minLength: 6)
                }
                Image(systemName: "chevron.right")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(LidomTheme.faint)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
            .background(LidomTheme.cardAlt, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .stroke(showCommentHint && preferences.savedNickname == nil ? Color(hex: "#F5B700").opacity(0.5) : LidomTheme.hairline, lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
        .accessibilityHint(L10n.tabSettings)
    }
}
