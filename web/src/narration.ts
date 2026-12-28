import { useCallback, useEffect, useRef, useState } from "react";
import { fetchGame, isFinalGame, isLiveGame } from "./api";
import type { AudioDetailLevel, VoiceSpeed } from "./prefs";
import type { GameDetail, Language, PlayByPlayItem } from "./types";

function englishOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function halfInningPhrase(inning: number, isTop: boolean, language: Language): string {
  if (language === "es") {
    return `${isTop ? "alta" : "baja"} de la ${inning}ª entrada`;
  }
  return `${isTop ? "top" : "bottom"} of the ${englishOrdinal(inning)}`;
}

export function buildOpeningSummary(detail: GameDetail, language: Language): string {
  const away = detail.away.shortName;
  const home = detail.home.shortName;
  const awayScore = detail.away.score ?? detail.linescore?.away.runs ?? 0;
  const homeScore = detail.home.score ?? detail.linescore?.home.runs ?? 0;

  if (!isLiveGame(detail)) {
    return language === "es"
      ? `Narración lista para ${away} contra ${home}. Te avisaremos cuando comience el partido.`
      : `Play-by-play ready for ${away} versus ${home}. We'll call the action once the game begins.`;
  }

  const ls = detail.linescore;
  const inning = ls?.currentInning ?? 1;
  const isTop = ls?.isTopInning ?? true;
  const outs = ls?.outs ?? 0;
  const balls = ls?.balls ?? 0;
  const strikes = ls?.strikes ?? 0;

  if (language === "es") {
    const outWord = outs === 1 ? "1 out" : `${outs} outs`;
    const ballWord = balls === 1 ? "1 bola" : `${balls} bolas`;
    const strikeWord = strikes === 1 ? "1 strike" : `${strikes} strikes`;
    const half = halfInningPhrase(inning, isTop, "es");
    const capHalf = half.charAt(0).toUpperCase() + half.slice(1);
    return `Narración en vivo. ${capHalf}. ${away} ${awayScore}, ${home} ${homeScore}. ${outWord}, cuenta de ${ballWord} y ${strikeWord}.`;
  }
  const outWord = outs === 1 ? "1 out" : `${outs} outs`;
  const ballWord = balls === 1 ? "1 ball" : `${balls} balls`;
  const strikeWord = strikes === 1 ? "1 strike" : `${strikes} strikes`;
  const half = halfInningPhrase(inning, isTop, "en");
  const capHalf = half.charAt(0).toUpperCase() + half.slice(1);
  return `Live play-by-play. ${capHalf}. ${away} ${awayScore}, ${home} ${homeScore}. ${outWord}, count ${ballWord} and ${strikeWord}.`;
}

export function isKeyPlay(play: PlayByPlayItem): boolean {
  if (play.isScoringPlay) return true;
  if ((play.outs ?? 0) >= 3) return true;
  const ev = `${play.event ?? ""} ${play.description}`.toLowerCase();
  return (
    ev.includes("home run") ||
    ev.includes("homer") ||
    ev.includes("jonrón") ||
    ev.includes("triple") ||
    ev.includes("double") ||
    ev.includes("doble") ||
    ev.includes("single") ||
    ev.includes("sencillo") ||
    ev.includes("walk") ||
    ev.includes("base on balls") ||
    ev.includes("hit by pitch") ||
    ev.includes("strikeout") ||
    ev.includes("strikes out") ||
    ev.includes("ponche") ||
    ev.includes("out") ||
    ev.includes("sac") ||
    ev.includes("error") ||
    ev.includes("wild pitch") ||
    ev.includes("passed ball") ||
    ev.includes("stolen base")
  );
}

export function formatPlayNarration(
  play: PlayByPlayItem,
  detail: GameDetail,
  language: Language,
  prevAwayScore: number,
  prevHomeScore: number,
): string {
  const away = detail.away.shortName;
  const home = detail.home.shortName;
  const batter = play.batter?.trim() || (language === "es" ? "el bateador" : "the batter");
  const ev = (play.event ?? "").toLowerCase();
  const desc = play.description.trim();
  const lower = `${ev} ${desc.toLowerCase()}`;

  let sentence: string;
  if (language === "es") {
    if (lower.includes("double play")) {
      sentence = `¡Doble matanza! ${batter} batea para doble play.`;
    } else if (lower.includes("home run") || lower.includes("homers")) {
      sentence = `¡Jonrón de ${batter}! La sacó del parque.`;
    } else if (lower.includes("triple")) {
      sentence = `¡Triple de ${batter}!`;
    } else if (lower.includes("double")) {
      sentence = `Doble de ${batter}.`;
    } else if (lower.includes("single")) {
      sentence = `Sencillo de ${batter}.`;
    } else if (lower.includes("strikes out swinging")) {
      sentence = `Ponche tirándole para ${batter}.`;
    } else if (lower.includes("called out on strikes") || lower.includes("strikeout")) {
      sentence = `Ponche cantado para ${batter}.`;
    } else if (lower.includes("walk") || lower.includes("base on balls")) {
      sentence = `Base por bolas para ${batter}.`;
    } else if (lower.includes("hit by pitch")) {
      sentence = `Pelotazo a ${batter}, va para la primera.`;
    } else if (lower.includes("sac fly") || lower.includes("sacrifice fly")) {
      sentence = `Elevado de sacrificio de ${batter}.`;
    } else if (lower.includes("grounds out") || lower.includes("groundout")) {
      sentence = `Rola de out de ${batter}.`;
    } else if (lower.includes("flies out") || lower.includes("flyout")) {
      sentence = `Elevado de out de ${batter}.`;
    } else if (lower.includes("pops out") || lower.includes("pop out")) {
      sentence = `Elevado al cuadro de ${batter}, out.`;
    } else if (lower.includes("lines out") || lower.includes("lineout")) {
      sentence = `Línea de out de ${batter}.`;
    } else if (lower.includes("stolen base") || lower.includes("steals")) {
      sentence = `¡Base robada! ${desc}`;
    } else if (lower.includes("error")) {
      sentence = `Error en la jugada. ${batter} llega a base.`;
    } else {
      sentence = desc || `Jugada de ${batter}.`;
    }
  } else {
    if (lower.includes("double play")) {
      sentence = `Double play! ${batter} grounds into a double play.`;
    } else if (lower.includes("home run") || lower.includes("homers")) {
      sentence = `Home run by ${batter}! Out of the ballpark.`;
    } else if (lower.includes("triple")) {
      sentence = `Triple by ${batter}!`;
    } else if (lower.includes("double")) {
      sentence = `Double by ${batter}.`;
    } else if (lower.includes("single")) {
      sentence = `Single by ${batter}.`;
    } else if (lower.includes("strikes out swinging")) {
      sentence = `${batter} strikes out swinging.`;
    } else if (lower.includes("called out on strikes") || lower.includes("strikeout")) {
      sentence = `${batter} called out on strikes.`;
    } else if (lower.includes("walk") || lower.includes("base on balls")) {
      sentence = `${batter} draws a walk.`;
    } else if (lower.includes("hit by pitch")) {
      sentence = `${batter} is hit by a pitch.`;
    } else {
      sentence = desc || `Play by ${batter}.`;
    }
  }

  const scoreChanged = play.isScoringPlay || play.awayScore !== prevAwayScore || play.homeScore !== prevHomeScore;
  if (scoreChanged) {
    sentence +=
      language === "es"
        ? ` ¡Anotan carrera! Marcador: ${away} ${play.awayScore}, ${home} ${play.homeScore}.`
        : ` Run scores! Score is now ${away} ${play.awayScore}, ${home} ${play.homeScore}.`;
  }

  if ((play.outs ?? 0) >= 3) {
    const half = halfInningPhrase(play.inning, play.isTopInning, language);
    sentence +=
      language === "es"
        ? ` Termina la ${half}. ${away} ${play.awayScore}, ${home} ${play.homeScore}.`
        : ` That ends the ${half}. ${away} ${play.awayScore}, ${home} ${play.homeScore}.`;
  }

  return sentence;
}

function speechRateForSpeed(speed: VoiceSpeed): number {
  switch (speed) {
    case "slow":
      return 0.85;
    case "fast":
      return 1.2;
    default:
      return 1.0;
  }
}

function pickVoice(language: Language): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  if (language === "es") {
    return (
      voices.find((v) => v.lang.toLowerCase() === "es-do") ??
      voices.find((v) => v.lang.toLowerCase() === "es-419") ??
      voices.find((v) => v.lang.toLowerCase() === "es-mx") ??
      voices.find((v) => v.lang.toLowerCase() === "es-us") ??
      voices.find((v) => v.lang.toLowerCase().startsWith("es")) ??
      null
    );
  }
  return (
    voices.find((v) => v.lang.toLowerCase() === "en-us") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ??
    null
  );
}

export interface NarrationState {
  supported: boolean;
  isRunning: boolean;
  isSpeaking: boolean;
  activeGamePk: number | null;
  activeDetail: GameDetail | null;
  lastLine: string | null;
  start: (detail: GameDetail) => void;
  stop: () => void;
}

export function useNarration(
  language: Language,
  speed: VoiceSpeed,
  detailLevel: AudioDetailLevel,
): NarrationState {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [activeGamePk, setActiveGamePk] = useState<number | null>(null);
  const [activeDetail, setActiveDetail] = useState<GameDetail | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastLine, setLastLine] = useState<string | null>(null);

  const lastAtBatRef = useRef<number>(-1);
  const lastAwayScoreRef = useRef<number>(0);
  const lastHomeScoreRef = useRef<number>(0);
  const lastHalfKeyRef = useRef<string>("");
  const lastCountKeyRef = useRef<string>("");
  const langRef = useRef(language);
  const speedRef = useRef(speed);
  const detailLevelRef = useRef(detailLevel);

  langRef.current = language;
  speedRef.current = speed;
  detailLevelRef.current = detailLevel;

  const speak = useCallback(
    (text: string) => {
      if (!supported || !text.trim()) return;
      const synth = window.speechSynthesis;
      const utter = new SpeechSynthesisUtterance(text);
      const voice = pickVoice(langRef.current);
      if (voice) utter.voice = voice;
      utter.lang = voice?.lang ?? (langRef.current === "es" ? "es-DO" : "en-US");
      utter.rate = speechRateForSpeed(speedRef.current);
      utter.onstart = () => setIsSpeaking(true);
      utter.onend = () => setIsSpeaking(synth.speaking || synth.pending);
      utter.onerror = () => setIsSpeaking(synth.speaking || synth.pending);
      setLastLine(text);
      synth.speak(utter);
    },
    [supported],
  );

  const stop = useCallback(() => {
    if (supported) {
      window.speechSynthesis.cancel();
    }
    setActiveGamePk(null);
    setActiveDetail(null);
    setIsSpeaking(false);
    setLastLine(null);
    lastAtBatRef.current = -1;
    lastHalfKeyRef.current = "";
    lastCountKeyRef.current = "";
  }, [supported]);

  const start = useCallback(
    (detail: GameDetail) => {
      if (!supported) return;
      window.speechSynthesis.cancel();
      const maxIdx = detail.plays.reduce((acc, p) => Math.max(acc, p.atBatIndex), -1);
      lastAtBatRef.current = maxIdx;
      lastAwayScoreRef.current = detail.away.score ?? detail.linescore?.away.runs ?? 0;
      lastHomeScoreRef.current = detail.home.score ?? detail.linescore?.home.runs ?? 0;
      lastHalfKeyRef.current = `${detail.linescore?.currentInning ?? 0}-${detail.linescore?.isTopInning ?? true}`;
      lastCountKeyRef.current = `${detail.linescore?.balls ?? 0}-${detail.linescore?.strikes ?? 0}`;
      setActiveGamePk(detail.gamePk);
      setActiveDetail(detail);
      speak(buildOpeningSummary(detail, langRef.current));
    },
    [supported, speak],
  );

  useEffect(() => {
    if (!activeGamePk || !supported) return;
    let cancelled = false;

    const poll = async () => {
      try {
        const fresh = await fetchGame(activeGamePk);
        if (cancelled) return;
        setActiveDetail(fresh);

        const newPlays = fresh.plays
          .filter((p) => p.atBatIndex > lastAtBatRef.current)
          .sort((a, b) => a.atBatIndex - b.atBatIndex);

        for (const play of newPlays) {
          lastAtBatRef.current = Math.max(lastAtBatRef.current, play.atBatIndex);
          if (detailLevelRef.current === "everyPitch" || isKeyPlay(play)) {
            const line = formatPlayNarration(
              play,
              fresh,
              langRef.current,
              lastAwayScoreRef.current,
              lastHomeScoreRef.current,
            );
            speak(line);
          }
          lastAwayScoreRef.current = play.awayScore;
          lastHomeScoreRef.current = play.homeScore;
        }

        const curHalfKey = `${fresh.linescore?.currentInning ?? 0}-${fresh.linescore?.isTopInning ?? true}`;
        if (
          newPlays.length === 0 &&
          lastHalfKeyRef.current &&
          curHalfKey !== lastHalfKeyRef.current &&
          fresh.linescore?.currentInning
        ) {
          const half = halfInningPhrase(
            fresh.linescore.currentInning,
            fresh.linescore.isTopInning ?? true,
            langRef.current,
          );
          const aScore = fresh.away.score ?? fresh.linescore.away.runs;
          const hScore = fresh.home.score ?? fresh.linescore.home.runs;
          speak(
            langRef.current === "es"
              ? `Comienza la ${half}. ${fresh.away.shortName} ${aScore}, ${fresh.home.shortName} ${hScore}.`
              : `Now in the ${half}. ${fresh.away.shortName} ${aScore}, ${fresh.home.shortName} ${hScore}.`,
          );
        }
        lastHalfKeyRef.current = curHalfKey;

        const curCountKey = `${fresh.linescore?.balls ?? 0}-${fresh.linescore?.strikes ?? 0}`;
        if (
          detailLevelRef.current === "everyPitch" &&
          newPlays.length === 0 &&
          isLiveGame(fresh) &&
          curCountKey !== lastCountKeyRef.current
        ) {
          const b = fresh.linescore?.balls ?? 0;
          const s = fresh.linescore?.strikes ?? 0;
          if (b > 0 || s > 0) {
            speak(
              langRef.current === "es"
                ? `Cuenta en ${b} bolas y ${s} strikes.`
                : `Count is ${b} and ${s}.`,
            );
          }
        }
        lastCountKeyRef.current = curCountKey;

        if (isFinalGame(fresh)) {
          const aScore = fresh.away.score ?? fresh.linescore?.away.runs ?? 0;
          const hScore = fresh.home.score ?? fresh.linescore?.home.runs ?? 0;
          speak(
            langRef.current === "es"
              ? `Final del partido. ${fresh.away.shortName} ${aScore}, ${fresh.home.shortName} ${hScore}.`
              : `Final score. ${fresh.away.shortName} ${aScore}, ${fresh.home.shortName} ${hScore}.`,
          );
          setActiveGamePk(null);
        }
      } catch {
        // Retry on next interval
      }
    };

    const timer = window.setInterval(poll, 12_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeGamePk, supported, speak]);

  useEffect(() => {
    return () => {
      if (supported) window.speechSynthesis.cancel();
    };
  }, [supported]);

  return {
    supported,
    isRunning: activeGamePk !== null,
    isSpeaking,
    activeGamePk,
    activeDetail,
    lastLine,
    start,
    stop,
  };
}
