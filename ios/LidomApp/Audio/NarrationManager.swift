import AVFoundation
import Combine
import Foundation
import MediaPlayer

@MainActor
final class NarrationManager: NSObject, ObservableObject {
    @Published private(set) var activeGamePk: Int?
    @Published private(set) var activeDetail: GameDetail?
    @Published private(set) var isSpeaking: Bool = false
    @Published private(set) var lastLine: String?
    /// Incremented when the user taps the mini player to open the narrated game.
    @Published var openGameRequest: Int?

    var isRunning: Bool { activeGamePk != nil }

    private let api: APIClient
    private weak var preferences: PreferencesStore?
    private weak var liveActivities: LiveActivityManager?
    private let synthesizer = AVSpeechSynthesizer()
    private var pollTask: Task<Void, Never>?

    private var lastSpokenAtBatIndex: Int = -1
    private var lastAwayScore: Int = 0
    private var lastHomeScore: Int = 0
    private var lastHalfKey: String = ""
    private var lastCountKey: String = ""
    private var remoteCommandsConfigured = false

    init(api: APIClient) {
        self.api = api
        super.init()
        synthesizer.delegate = self
    }

    func attach(preferences: PreferencesStore) {
        self.preferences = preferences
    }

    func attach(liveActivities: LiveActivityManager) {
        self.liveActivities = liveActivities
    }

    func start(detail: GameDetail) {
        pollTask?.cancel()
        synthesizer.stopSpeaking(at: .immediate)

        configureAudioSession(active: true)
        configureRemoteCommandsIfNeeded()

        lastSpokenAtBatIndex = detail.plays.map(\.atBatIndex).max() ?? -1
        lastAwayScore = detail.away.score ?? detail.linescore?.away.runs ?? 0
        lastHomeScore = detail.home.score ?? detail.linescore?.home.runs ?? 0
        lastHalfKey = "\(detail.linescore?.currentInning ?? 0)-\(detail.linescore?.isTopInning ?? true)"
        lastCountKey = "\(detail.linescore?.balls ?? 0)-\(detail.linescore?.strikes ?? 0)"

        activeGamePk = detail.gamePk
        activeDetail = detail
        updateNowPlaying(detail: detail)

        let language = preferences?.language ?? .spanish
        speak(buildOpeningSummary(detail: detail, language: language))

        let gamePk = detail.gamePk
        pollTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: 12_000_000_000)
                if Task.isCancelled { break }
                await self?.pollOnce(gamePk: gamePk)
            }
        }
    }

    func stop() {
        pollTask?.cancel()
        pollTask = nil
        synthesizer.stopSpeaking(at: .immediate)
        activeGamePk = nil
        activeDetail = nil
        isSpeaking = false
        lastLine = nil
        lastSpokenAtBatIndex = -1
        lastHalfKey = ""
        lastCountKey = ""
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
        configureAudioSession(active: false)
    }

    func requestOpenActiveGame() {
        guard let pk = activeGamePk else { return }
        openGameRequest = pk
    }

    private func pollOnce(gamePk: Int) async {
        guard activeGamePk == gamePk else { return }
        if let prefs = preferences {
            api.configure(baseURLString: prefs.backendURL, useMockData: prefs.useMockData)
        }
        do {
            let fresh = try await api.game(gamePk: gamePk)
            guard activeGamePk == gamePk else { return }
            activeDetail = fresh
            updateNowPlaying(detail: fresh)
            if let liveActivities, liveActivities.isPinned(gamePk: gamePk) {
                await liveActivities.updateLocally(detail: fresh)
            }

            let language = preferences?.language ?? .spanish
            let detailLevel = preferences?.audioDetailLevel ?? .keyPlays

            let newPlays = fresh.plays
                .filter { $0.atBatIndex > lastSpokenAtBatIndex }
                .sorted { $0.atBatIndex < $1.atBatIndex }

            for play in newPlays {
                lastSpokenAtBatIndex = max(lastSpokenAtBatIndex, play.atBatIndex)
                if detailLevel == .everyPitch || isKeyPlay(play) {
                    let sentence = formatPlayNarration(
                        play: play,
                        detail: fresh,
                        language: language,
                        prevAwayScore: lastAwayScore,
                        prevHomeScore: lastHomeScore
                    )
                    speak(sentence)
                }
                lastAwayScore = play.awayScore
                lastHomeScore = play.homeScore
            }

            let curHalfKey = "\(fresh.linescore?.currentInning ?? 0)-\(fresh.linescore?.isTopInning ?? true)"
            if newPlays.isEmpty,
               !lastHalfKey.isEmpty,
               curHalfKey != lastHalfKey,
               let inning = fresh.linescore?.currentInning {
                let isTop = fresh.linescore?.isTopInning ?? true
                let half = halfInningPhrase(inning: inning, isTop: isTop, language: language)
                let aScore = fresh.away.score ?? fresh.linescore?.away.runs ?? 0
                let hScore = fresh.home.score ?? fresh.linescore?.home.runs ?? 0
                if language == .spanish {
                    speak("Comienza la \(half). \(fresh.away.shortName) \(aScore), \(fresh.home.shortName) \(hScore).")
                } else {
                    speak("Now in the \(half). \(fresh.away.shortName) \(aScore), \(fresh.home.shortName) \(hScore).")
                }
            }
            lastHalfKey = curHalfKey

            let curCountKey = "\(fresh.linescore?.balls ?? 0)-\(fresh.linescore?.strikes ?? 0)"
            if detailLevel == .everyPitch,
               newPlays.isEmpty,
               fresh.abstractState == "Live",
               curCountKey != lastCountKey {
                let balls = fresh.linescore?.balls ?? 0
                let strikes = fresh.linescore?.strikes ?? 0
                if balls > 0 || strikes > 0 {
                    if language == .spanish {
                        speak("Cuenta en \(balls) bolas y \(strikes) strikes.")
                    } else {
                        speak("Count is \(balls) and \(strikes).")
                    }
                }
            }
            lastCountKey = curCountKey

            if fresh.abstractState == "Final" {
                let aScore = fresh.away.score ?? fresh.linescore?.away.runs ?? 0
                let hScore = fresh.home.score ?? fresh.linescore?.home.runs ?? 0
                if language == .spanish {
                    speak("Final del partido. \(fresh.away.shortName) \(aScore), \(fresh.home.shortName) \(hScore).")
                } else {
                    speak("Final score. \(fresh.away.shortName) \(aScore), \(fresh.home.shortName) \(hScore).")
                }
                pollTask?.cancel()
                pollTask = nil
                activeGamePk = nil
                MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
            }
        } catch {
            // Silently retry on next polling cycle.
        }
    }

    private func speak(_ text: String) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }

        let language = preferences?.language ?? .spanish
        let speed = preferences?.audioVoiceSpeed ?? .normal

        let utterance = AVSpeechUtterance(string: trimmed)
        utterance.voice = preferredVoice(for: language)
        utterance.rate = speed.speechRate
        utterance.pitchMultiplier = 1.0
        utterance.postUtteranceDelay = 0.25

        lastLine = trimmed
        synthesizer.speak(utterance)
    }

    private func preferredVoice(for language: AppLanguage) -> AVSpeechSynthesisVoice? {
        let voices = AVSpeechSynthesisVoice.speechVoices()
        if language == .spanish {
            let preferredTags = ["es-DO", "es-MX", "es-US", "es-ES"]
            for tag in preferredTags {
                if let match = voices.first(where: { $0.language.caseInsensitiveCompare(tag) == .orderedSame }) {
                    return match
                }
            }
            if let anyEs = voices.first(where: { $0.language.lowercased().hasPrefix("es") }) {
                return anyEs
            }
            return AVSpeechSynthesisVoice(language: "es-MX")
        } else {
            if let enUS = voices.first(where: { $0.language.caseInsensitiveCompare("en-US") == .orderedSame }) {
                return enUS
            }
            return AVSpeechSynthesisVoice(language: "en-US")
        }
    }

    private func configureAudioSession(active: Bool) {
        let session = AVAudioSession.sharedInstance()
        do {
            if active {
                try session.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
                try session.setActive(true)
            } else {
                try session.setActive(false, options: .notifyOthersOnDeactivation)
            }
        } catch {
            // Ignore audio session errors in simulator or restricted environments.
        }
    }

    private func configureRemoteCommandsIfNeeded() {
        guard !remoteCommandsConfigured else { return }
        remoteCommandsConfigured = true
        let center = MPRemoteCommandCenter.shared()
        center.pauseCommand.isEnabled = true
        center.pauseCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.stop() }
            return .success
        }
        center.stopCommand.isEnabled = true
        center.stopCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.stop() }
            return .success
        }
        center.togglePlayPauseCommand.isEnabled = true
        center.togglePlayPauseCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.stop() }
            return .success
        }
    }

    private func updateNowPlaying(detail: GameDetail) {
        let awayScore = detail.away.score ?? detail.linescore?.away.runs ?? 0
        let homeScore = detail.home.score ?? detail.linescore?.home.runs ?? 0
        let title = "\(detail.away.abbreviation) \(awayScore) – \(detail.home.abbreviation) \(homeScore)"
        let subtitle: String
        if let inning = detail.linescore?.currentInning {
            let isTop = detail.linescore?.isTopInning ?? true
            subtitle = DominicanPlayCopy.inningLong(
                inning: inning,
                isTop: isTop,
                language: (preferences?.language ?? .spanish).rawValue
            )
        } else {
            subtitle = L10n.audioPlayLive
        }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = [
            MPMediaItemPropertyTitle: title,
            MPMediaItemPropertyArtist: "Pelota Invernal · \(subtitle)",
            MPNowPlayingInfoPropertyPlaybackRate: 1.0,
        ]
    }

    // MARK: - Natural Play-by-Play Phrasing

    private func halfInningPhrase(inning: Int, isTop: Bool, language: AppLanguage) -> String {
        if language == .spanish {
            return "\(isTop ? "alta" : "baja") de la \(inning)ª entrada"
        }
        return "\(isTop ? "top" : "bottom") of the \(DominicanPlayCopy.englishOrdinal(inning))"
    }

    private func buildOpeningSummary(detail: GameDetail, language: AppLanguage) -> String {
        let away = detail.away.shortName
        let home = detail.home.shortName
        let awayScore = detail.away.score ?? detail.linescore?.away.runs ?? 0
        let homeScore = detail.home.score ?? detail.linescore?.home.runs ?? 0

        guard detail.abstractState == "Live" else {
            if language == .spanish {
                return "Narración lista para \(away) contra \(home). Te avisaremos cuando comience el partido."
            }
            return "Play-by-play ready for \(away) versus \(home). We'll call the action once the game begins."
        }

        let inning = detail.linescore?.currentInning ?? 1
        let isTop = detail.linescore?.isTopInning ?? true
        let outs = detail.linescore?.outs ?? 0
        let balls = detail.linescore?.balls ?? 0
        let strikes = detail.linescore?.strikes ?? 0

        if language == .spanish {
            let outWord = outs == 1 ? "1 out" : "\(outs) outs"
            let ballWord = balls == 1 ? "1 bola" : "\(balls) bolas"
            let strikeWord = strikes == 1 ? "1 strike" : "\(strikes) strikes"
            let half = halfInningPhrase(inning: inning, isTop: isTop, language: .spanish)
            let capHalf = half.prefix(1).uppercased() + half.dropFirst()
            return "Narración en vivo. \(capHalf). \(away) \(awayScore), \(home) \(homeScore). \(outWord), cuenta de \(ballWord) y \(strikeWord)."
        } else {
            let outWord = outs == 1 ? "1 out" : "\(outs) outs"
            let ballWord = balls == 1 ? "1 ball" : "\(balls) balls"
            let strikeWord = strikes == 1 ? "1 strike" : "\(strikes) strikes"
            let half = halfInningPhrase(inning: inning, isTop: isTop, language: .english)
            let capHalf = half.prefix(1).uppercased() + half.dropFirst()
            return "Live play-by-play. \(capHalf). \(away) \(awayScore), \(home) \(homeScore). \(outWord), count \(ballWord) and \(strikeWord)."
        }
    }

    private func isKeyPlay(_ play: PlayByPlayItem) -> Bool {
        if play.isScoringPlay { return true }
        if (play.outs ?? 0) >= 3 { return true }
        let combined = "\(play.event ?? "") \(play.description)".lowercased()
        let keywords = [
            "home run", "homer", "jonrón", "triple", "double", "doble",
            "single", "sencillo", "walk", "base on balls", "hit by pitch",
            "strikeout", "strikes out", "ponche", "out", "sac", "error",
            "wild pitch", "passed ball", "stolen base",
        ]
        return keywords.contains(where: { combined.contains($0) })
    }

    private func formatPlayNarration(
        play: PlayByPlayItem,
        detail: GameDetail,
        language: AppLanguage,
        prevAwayScore: Int,
        prevHomeScore: Int
    ) -> String {
        let away = detail.away.shortName
        let home = detail.home.shortName
        let batter = play.batter?.trimmingCharacters(in: .whitespacesAndNewlines).nonEmpty
            ?? (language == .spanish ? "el bateador" : "the batter")
        let desc = play.description.trimmingCharacters(in: .whitespacesAndNewlines)
        let lower = "\(play.event ?? "") \(desc)".lowercased()

        var sentence: String
        if language == .spanish {
            if lower.contains("double play") {
                sentence = "¡Doble matanza! \(batter) batea para doble play."
            } else if lower.contains("home run") || lower.contains("homers") {
                sentence = "¡Jonrón de \(batter)! La sacó del parque."
            } else if lower.contains("triple") {
                sentence = "¡Triple de \(batter)!"
            } else if lower.contains("double") {
                sentence = "Doble de \(batter)."
            } else if lower.contains("single") {
                sentence = "Sencillo de \(batter)."
            } else if lower.contains("strikes out swinging") {
                sentence = "Ponche tirándole para \(batter)."
            } else if lower.contains("called out on strikes") || lower.contains("strikeout") {
                sentence = "Ponche cantado para \(batter)."
            } else if lower.contains("walk") || lower.contains("base on balls") {
                sentence = "Base por bolas para \(batter)."
            } else if lower.contains("hit by pitch") {
                sentence = "Pelotazo a \(batter), va para la primera."
            } else if lower.contains("sac fly") || lower.contains("sacrifice fly") {
                sentence = "Elevado de sacrificio de \(batter)."
            } else if lower.contains("grounds out") || lower.contains("groundout") {
                sentence = "Rola de out de \(batter)."
            } else if lower.contains("flies out") || lower.contains("flyout") {
                sentence = "Elevado de out de \(batter)."
            } else if lower.contains("pops out") || lower.contains("pop out") {
                sentence = "Elevado al cuadro de \(batter), out."
            } else if lower.contains("lines out") || lower.contains("lineout") {
                sentence = "Línea de out de \(batter)."
            } else if lower.contains("stolen base") || lower.contains("steals") {
                sentence = "¡Base robada! \(PlayTranslation.spanish(desc))"
            } else if lower.contains("error") {
                sentence = "Error en la jugada. \(batter) llega a base."
            } else {
                sentence = desc.isEmpty ? "Jugada de \(batter)." : PlayTranslation.spanish(desc)
            }
        } else {
            if lower.contains("double play") {
                sentence = "Double play! \(batter) grounds into a double play."
            } else if lower.contains("home run") || lower.contains("homers") {
                sentence = "Home run by \(batter)! Out of the ballpark."
            } else if lower.contains("triple") {
                sentence = "Triple by \(batter)!"
            } else if lower.contains("double") {
                sentence = "Double by \(batter)."
            } else if lower.contains("single") {
                sentence = "Single by \(batter)."
            } else if lower.contains("strikes out swinging") {
                sentence = "\(batter) strikes out swinging."
            } else if lower.contains("called out on strikes") || lower.contains("strikeout") {
                sentence = "\(batter) called out on strikes."
            } else if lower.contains("walk") || lower.contains("base on balls") {
                sentence = "\(batter) draws a walk."
            } else if lower.contains("hit by pitch") {
                sentence = "\(batter) is hit by a pitch."
            } else {
                sentence = desc.isEmpty ? "Play by \(batter)." : desc
            }
        }

        let scoreChanged = play.isScoringPlay || play.awayScore != prevAwayScore || play.homeScore != prevHomeScore
        if scoreChanged {
            if language == .spanish {
                sentence += " ¡Anotan carrera! Marcador: \(away) \(play.awayScore), \(home) \(play.homeScore)."
            } else {
                sentence += " Run scores! Score is now \(away) \(play.awayScore), \(home) \(play.homeScore)."
            }
        }

        if (play.outs ?? 0) >= 3 {
            let half = halfInningPhrase(inning: play.inning, isTop: play.isTopInning, language: language)
            if language == .spanish {
                sentence += " Termina la \(half). \(away) \(play.awayScore), \(home) \(play.homeScore)."
            } else {
                sentence += " That ends the \(half). \(away) \(play.awayScore), \(home) \(play.homeScore)."
            }
        }

        return sentence
    }
}

extension NarrationManager: AVSpeechSynthesizerDelegate {
    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didStart utterance: AVSpeechUtterance) {
        Task { @MainActor [weak self] in
            self?.isSpeaking = true
        }
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        let stillSpeaking = synthesizer.isSpeaking
        Task { @MainActor [weak self] in
            self?.isSpeaking = stillSpeaking
        }
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        Task { @MainActor [weak self] in
            self?.isSpeaking = false
        }
    }
}

private extension String {
    var nonEmpty: String? {
        isEmpty ? nil : self
    }
}
