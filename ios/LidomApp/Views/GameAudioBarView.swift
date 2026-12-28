import SafariServices
import SwiftUI

private let audioGold = Color(hex: "#F5B700")

private struct IdentifiableURL: Identifiable {
    let id = UUID()
    let url: URL
}

struct SafariSheetView: UIViewControllerRepresentable {
    let url: URL

    func makeUIViewController(context: Context) -> SFSafariViewController {
        let vc = SFSafariViewController(url: url)
        vc.preferredBarTintColor = UIColor(red: 11/255, green: 15/255, blue: 23/255, alpha: 1)
        vc.preferredControlTintColor = UIColor(red: 245/255, green: 183/255, blue: 0/255, alpha: 1)
        return vc
    }

    func updateUIViewController(_ uiViewController: SFSafariViewController, context: Context) {}
}

struct GameAudioBarView: View {
    @EnvironmentObject private var preferences: PreferencesStore
    @EnvironmentObject private var narration: NarrationManager
    let detail: GameDetail

    @State private var selectedSource: AudioSource = .narration
    @State private var showRadioForFinal: Bool = false
    @State private var safariItem: IdentifiableURL?
    @State private var didInitializeSource: Bool = false

    private var isFinal: Bool { detail.abstractState == "Final" }
    private var isThisGameNarrating: Bool {
        narration.isRunning && narration.activeGamePk == detail.gamePk
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if isFinal {
                finalRadioHeader
                if showRadioForFinal {
                    radioPanel
                }
            } else {
                liveAndUpcomingHeader
                if selectedSource == .narration {
                    narrationStatusLine
                } else {
                    radioPanel
                }
            }
        }
        .padding(12)
        .lidomCard(radius: 18)
        .onAppear {
            if !didInitializeSource {
                selectedSource = isFinal ? .radio : preferences.audioDefaultSource
                didInitializeSource = true
            }
        }
        .sheet(item: $safariItem) { item in
            SafariSheetView(url: item.url)
                .ignoresSafeArea()
        }
    }

    private var finalRadioHeader: some View {
        HStack(spacing: 10) {
            Label(L10n.audioRadioHubTitle, systemImage: "radio.fill")
                .font(.footnote.weight(.bold))
                .foregroundStyle(LidomTheme.text)
            Spacer()
            Button {
                withAnimation(.easeInOut(duration: 0.2)) {
                    showRadioForFinal.toggle()
                }
            } label: {
                Text(showRadioForFinal ? L10n.audioHideRadio : L10n.audioShowRadio)
                    .font(.caption.weight(.bold))
                    .foregroundStyle(audioGold)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 6)
                    .background(audioGold.opacity(0.14), in: Capsule())
            }
        }
    }

    private var liveAndUpcomingHeader: some View {
        HStack(spacing: 10) {
            if selectedSource == .narration {
                Button {
                    if isThisGameNarrating {
                        narration.stop()
                    } else {
                        narration.start(detail: detail)
                    }
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: isThisGameNarrating ? "stop.fill" : "speaker.wave.2.fill")
                            .font(.caption.weight(.bold))
                        Text(isThisGameNarrating ? L10n.audioStop : L10n.audioPlayLive)
                            .font(.caption.weight(.heavy))
                    }
                    .foregroundStyle(isThisGameNarrating ? Color.red : Color(hex: "#0B0F17"))
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(
                        isThisGameNarrating ? Color.red.opacity(0.16) : audioGold,
                        in: Capsule()
                    )
                    .overlay(
                        Capsule().stroke(isThisGameNarrating ? Color.red.opacity(0.45) : .clear, lineWidth: 1)
                    )
                }
            } else {
                HStack(spacing: 6) {
                    Image(systemName: "radio.fill")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(audioGold)
                    Text(L10n.audioRadioHubTitle)
                        .font(.caption.weight(.bold))
                        .foregroundStyle(LidomTheme.text)
                        .lineLimit(1)
                }
            }

            Spacer(minLength: 6)

            // Compact Narración | Radio segmented toggle
            HStack(spacing: 2) {
                sourceSegmentButton(.narration, title: L10n.audioNarration)
                sourceSegmentButton(.radio, title: L10n.audioRadio)
            }
            .padding(3)
            .background(LidomTheme.backgroundElevated, in: Capsule())
            .overlay(Capsule().stroke(LidomTheme.hairline, lineWidth: 1))
        }
    }

    private func sourceSegmentButton(_ source: AudioSource, title: String) -> some View {
        let isSelected = selectedSource == source
        return Button {
            withAnimation(.easeInOut(duration: 0.16)) {
                selectedSource = source
            }
        } label: {
            Text(title)
                .font(.caption2.weight(.heavy))
                .foregroundStyle(isSelected ? Color(hex: "#0B0F17") : LidomTheme.muted)
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
                .background(isSelected ? audioGold : Color.clear, in: Capsule())
        }
        .buttonStyle(.plain)
    }

    private var narrationStatusLine: some View {
        Group {
            if isThisGameNarrating {
                HStack(spacing: 8) {
                    Circle()
                        .fill(audioGold)
                        .frame(width: 8, height: 8)
                    Text(narration.lastLine ?? L10n.audioListening)
                        .font(.caption)
                        .foregroundStyle(LidomTheme.text)
                        .lineLimit(2)
                }
            } else {
                Text(L10n.audioNarrationHint)
                    .font(.caption)
                    .foregroundStyle(LidomTheme.muted)
            }
        }
    }

    private var radioPanel: some View {
        VStack(alignment: .leading, spacing: 12) {
            Divider().overlay(LidomTheme.hairline)

            teamRadioGroup(
                team: detail.away,
                tag: L10n.awayLabel,
                outlets: RadioStations.outlets(for: detail.away.id)
            )
            teamRadioGroup(
                team: detail.home,
                tag: L10n.homeLabel,
                outlets: RadioStations.outlets(for: detail.home.id)
            )

            Text(L10n.audioOfficialNote)
                .font(.caption2)
                .foregroundStyle(LidomTheme.faint)
                .frame(maxWidth: .infinity, alignment: .trailing)
        }
    }

    @ViewBuilder
    private func teamRadioGroup(team: DetailSide, tag: String, outlets: [TeamRadioOutlet]) -> some View {
        if !outlets.isEmpty {
            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 8) {
                    TeamCrest(abbreviation: team.abbreviation, teamId: team.id, colorHex: team.primaryColor, size: 22)
                    Text(team.shortName)
                        .font(.footnote.weight(.bold))
                        .foregroundStyle(LidomTheme.text)
                    Text(tag)
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(LidomTheme.muted)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 2)
                        .background(LidomTheme.backgroundElevated, in: Capsule())
                }

                ForEach(outlets) { outlet in
                    HStack(spacing: 10) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(outlet.name)
                                .font(.caption.weight(.bold))
                                .foregroundStyle(LidomTheme.text)
                                .lineLimit(1)
                            Text(outletSubtitle(outlet))
                                .font(.caption2)
                                .foregroundStyle(LidomTheme.muted)
                                .lineLimit(1)
                        }
                        Spacer(minLength: 6)
                        if let url = outlet.url {
                            Button {
                                safariItem = IdentifiableURL(url: url)
                            } label: {
                                HStack(spacing: 4) {
                                    Image(systemName: outlet.kind == .youtube ? "play.fill" : "speaker.wave.2.fill")
                                        .font(.system(size: 10, weight: .bold))
                                    Text(L10n.audioListenLive)
                                        .font(.caption2.weight(.heavy))
                                }
                                .foregroundStyle(outlet.kind == .youtube ? Color.red : audioGold)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 6)
                                .background(
                                    (outlet.kind == .youtube ? Color.red : audioGold).opacity(0.15),
                                    in: Capsule()
                                )
                                .overlay(
                                    Capsule().stroke(
                                        (outlet.kind == .youtube ? Color.red : audioGold).opacity(0.4),
                                        lineWidth: 1
                                    )
                                )
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 8)
                    .background(LidomTheme.backgroundElevated, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .stroke(LidomTheme.hairline, lineWidth: 1)
                    )
                }
            }
        }
    }

    private func outletSubtitle(_ outlet: TeamRadioOutlet) -> String {
        let region = outlet.region(for: preferences.language)
        if let freq = outlet.frequency {
            return "\(freq) · \(region)"
        }
        return region
    }
}

struct NarrationMiniPlayerView: View {
    @EnvironmentObject private var narration: NarrationManager

    var body: some View {
        if narration.isRunning, let detail = narration.activeDetail {
            let awayScore = detail.away.score ?? detail.linescore?.away.runs ?? 0
            let homeScore = detail.home.score ?? detail.linescore?.home.runs ?? 0

            HStack(spacing: 10) {
                Button {
                    narration.requestOpenActiveGame()
                } label: {
                    HStack(spacing: 8) {
                        Circle()
                            .fill(audioGold)
                            .frame(width: 8, height: 8)
                        Text("\(detail.away.abbreviation) \(awayScore) – \(detail.home.abbreviation) \(homeScore)")
                            .font(.caption.weight(.heavy))
                            .foregroundStyle(LidomTheme.text)
                            .lineLimit(1)
                        Text(L10n.audioNarrationLiveShort)
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(audioGold)
                            .lineLimit(1)
                        Spacer(minLength: 4)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)

                Button {
                    narration.stop()
                } label: {
                    HStack(spacing: 4) {
                        Image(systemName: "stop.fill")
                            .font(.system(size: 10, weight: .bold))
                        Text(L10n.audioStop)
                            .font(.caption2.weight(.heavy))
                    }
                    .foregroundStyle(Color.red)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(Color.red.opacity(0.16), in: Capsule())
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .background(LidomTheme.backgroundElevated)
            .overlay(alignment: .top) {
                Rectangle()
                    .fill(audioGold.opacity(0.45))
                    .frame(height: 1)
            }
        }
    }
}
