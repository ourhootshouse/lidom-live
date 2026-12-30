import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchGame,
  fetchMe,
  updateMe,
  fetchRoster,
  fetchSchedule,
  fetchScores,
  fetchStandings,
  fetchTeams,
  isLiveGame,
} from "./api";
import { Crest } from "./components/Crest";
import { SiteFooter } from "./components/SiteFooter";
import { loadConsentMessaging } from "./privacyPreferences";
import { AuthModal } from "./components/AuthModal";
import { NarrationMiniPlayer } from "./components/NarrationMiniPlayer";
import { useNarration } from "./narration";
import { CalendarSheet, FavoriteTeamPicker } from "./components/Sheets";
import { addDaysIso, isValidCalendarDate, todayIso } from "./dates";
import { createL10n } from "./l10n";
import {
  readAudioDetailLevel,
  readAudioSource,
  readCachedUser,
  readFavoriteTeamId,
  readLanguage,
  readOnboardingComplete,
  readSessionToken,
  readVoiceSpeed,
  writeAudioDetailLevel,
  writeAudioSource,
  writeCachedUser,
  writeFavoriteTeamId,
  writeLanguage,
  writeOnboardingComplete,
  writeSessionToken,
  writeVoiceSpeed,
  type AudioDetailLevel,
  type AudioSource,
  type VoiceSpeed,
} from "./prefs";
import { parseHash, writeHash } from "./route";
import { FALLBACK_TEAMS } from "./teams";
import type {
  AuthUser,
  GameDetail,
  Language,
  RouteState,
  RosterGroup,
  ScoreGame,
  StandingRow,
  StandingsResponse,
  TabId,
  Team,
} from "./types";
import { GameDetailView } from "./views/GameDetailView";
import { NewsView } from "./views/NewsView";
import { OnboardingView } from "./views/OnboardingView";
import { ScheduleView } from "./views/ScheduleView";
import { ScoresView } from "./views/ScoresView";
import { SettingsView } from "./views/SettingsView";
import { StandingsView } from "./views/StandingsView";
import { TeamDetailView } from "./views/TeamDetailView";
import { TeamsView } from "./views/TeamsView";

const SETTINGS_ICON = "M12 8.5A3.5 3.5 0 1 0 12 15.5 3.5 3.5 0 0 0 12 8.5zM4 12h2m12 0h2M12 4v2m0 12v2M6.3 6.3l1.4 1.4m8.6 8.6 1.4 1.4m0-11.4-1.4 1.4M7.7 16.3 6.3 17.7";

const TABS: Array<{ id: TabId; icon: string }> = [
  { id: "scores", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M6.2 6.8c2.2 2.4 2.2 8 0 10.4 M17.8 6.8c-2.2 2.4-2.2 8 0 10.4" },
  { id: "news", icon: "M4 6h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6zm14 4h2v8a2 2 0 0 1-2 2M8 10h6M8 14h6M8 18h4" },
  { id: "schedule", icon: "M7 3v3M17 3v3M4 9h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" },
  { id: "standings", icon: "M5 19V9m7 10V5m7 14v-7" },
  { id: "teams", icon: "M12 3 4 7v6c0 5 3.5 7.5 8 9 4.5-1.5 8-4 8-9V7z" },
];

function TabIcon({ d }: { d: string }) {
  return (
    <svg className="glyph" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function App() {
  const [language, setLanguage] = useState<Language>(() => readLanguage());
  const [audioSource, setAudioSource] = useState<AudioSource>(() => readAudioSource());
  const [voiceSpeed, setVoiceSpeed] = useState<VoiceSpeed>(() => readVoiceSpeed());
  const [audioDetailLevel, setAudioDetailLevel] = useState<AudioDetailLevel>(() => readAudioDetailLevel());
  const narration = useNarration(language, voiceSpeed, audioDetailLevel);
  const [favoriteTeamId, setFavoriteTeamId] = useState<number | null>(() => readFavoriteTeamId());
  const [onboarded, setOnboarded] = useState(() => readOnboardingComplete());
  const [authUser, setAuthUser] = useState<AuthUser | null>(() =>
    readSessionToken() ? readCachedUser<AuthUser>() : null,
  );
  const [authOpen, setAuthOpen] = useState(false);

  // No-op unless Google consent messaging is enabled at build time (VITE_ADSENSE_CMP=true).
  useEffect(() => {
    loadConsentMessaging();
  }, []);

  useEffect(() => {
    if (!readSessionToken()) return;
    fetchMe()
      .then((user) => {
        setAuthUser(user);
        writeCachedUser(user);
      })
      .catch((err) => {
        if (err && typeof err === "object" && "status" in err && (err as { status?: number }).status === 401) {
          writeSessionToken(null);
          writeCachedUser(null);
          setAuthUser(null);
        }
      });
  }, []);
  const [route, setRoute] = useState<RouteState>(() => parseHash(window.location.hash));
  const [teams, setTeams] = useState<Team[]>(FALLBACK_TEAMS);
  const [selectedDate, setSelectedDate] = useState(() =>
    route.date && isValidCalendarDate(route.date) ? route.date : todayIso(),
  );
  const [games, setGames] = useState<ScoreGame[]>([]);
  const [scoresLive, setScoresLive] = useState(false);
  const [scoresLoading, setScoresLoading] = useState(true);
  const [scoresError, setScoresError] = useState<string | null>(null);
  const [standings, setStandings] = useState<StandingsResponse | null>(null);
  const [standingsLoading, setStandingsLoading] = useState(true);
  const [standingsError, setStandingsError] = useState<string | null>(null);
  const [segment, setSegment] = useState<"regular" | "roundRobin">("regular");
  const [didAutoSegment, setDidAutoSegment] = useState(false);
  const [scheduleFilter, setScheduleFilter] = useState<number | "all" | "mine">(favoriteTeamId ? "mine" : "all");
  const [scheduleGames, setScheduleGames] = useState<ScoreGame[]>([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [teamGames, setTeamGames] = useState<ScoreGame[]>([]);
  const [rosterGroups, setRosterGroups] = useState<RosterGroup[]>([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [detail, setDetail] = useState<GameDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const l10n = useMemo(() => createL10n(language), [language]);
  const favoriteTeam = teams.find((team) => team.id === favoriteTeamId) ?? FALLBACK_TEAMS.find((team) => team.id === favoriteTeamId) ?? null;
  const records = useMemo(() => recordsFromStandings(standings), [standings]);

  const navigate = useCallback((next: RouteState) => {
    setRoute(next);
    writeHash(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === "en" ? "en" : "es-DO";
  }, [language]);


  useEffect(() => {
    const onHash = () => {
      const parsed = parseHash(window.location.hash);
      setRoute(parsed);
      if (parsed.date && isValidCalendarDate(parsed.date)) setSelectedDate(parsed.date);
    };
    window.addEventListener("hashchange", onHash);
    if (!window.location.hash) writeHash({ tab: "scores", date: selectedDate });
    return () => window.removeEventListener("hashchange", onHash);
  }, [selectedDate]);

  useEffect(() => {
    let cancelled = false;
    fetchTeams()
      .then((next) => {
        if (!cancelled && next.length > 0) setTeams(next);
      })
      .catch(() => {
        if (!cancelled) setTeams(FALLBACK_TEAMS);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadScores = useCallback(async (date: string, silent = false) => {
    if (!silent) setScoresLoading(true);
    setScoresError(null);
    try {
      const payload = await fetchScores(date);
      setGames(payload.games);
      setScoresLive(payload.live || payload.games.some(isLiveGame));
    } catch (error) {
      setScoresError(error instanceof Error ? error.message : l10n.loadError);
    } finally {
      setScoresLoading(false);
    }
  }, [l10n.loadError]);

  const loadStandings = useCallback(async () => {
    setStandingsLoading(true);
    setStandingsError(null);
    try {
      const payload = await fetchStandings();
      setStandings(payload);
      if (!didAutoSegment) {
        const roundRobinActive = payload.roundRobin.some((row) => row.gamesPlayed > 0);
        if (roundRobinActive) setSegment("roundRobin");
        else if (payload.regularSeason.length === 0 && payload.roundRobin.length > 0) setSegment("roundRobin");
        setDidAutoSegment(true);
      }
    } catch (error) {
      setStandingsError(error instanceof Error ? error.message : l10n.loadError);
    } finally {
      setStandingsLoading(false);
    }
  }, [didAutoSegment, l10n.loadError]);

  useEffect(() => {
    void loadScores(selectedDate);
    void loadStandings();
  }, [selectedDate, loadScores, loadStandings]);

  useEffect(() => {
    if (!scoresLive && !(detail && isLiveGame(detail))) return;
    const timer = window.setInterval(() => {
      void loadScores(selectedDate, true);
      if (route.gamePk) {
        void fetchGame(route.gamePk)
          .then(setDetail)
          .catch(() => undefined);
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [scoresLive, detail, selectedDate, route.gamePk, loadScores]);

  useEffect(() => {
    if (route.tab !== "schedule") return;
    let cancelled = false;
    const today = todayIso();
    const startDate = addDaysIso(today, -14);
    const endDate = addDaysIso(today, 30);
    const teamId = scheduleFilter === "all" ? null : scheduleFilter === "mine" ? favoriteTeamId : scheduleFilter;
    setScheduleLoading(true);
    setScheduleError(null);
    fetchSchedule({ teamId, startDate, endDate })
      .then((payload) => {
        if (!cancelled) setScheduleGames(payload.games);
      })
      .catch((error: unknown) => {
        if (!cancelled) setScheduleError(error instanceof Error ? error.message : l10n.loadError);
      })
      .finally(() => {
        if (!cancelled) setScheduleLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [route.tab, scheduleFilter, favoriteTeamId, l10n.loadError]);

  useEffect(() => {
    if (route.tab !== "teams" || !route.teamId) return;
    let cancelled = false;
    const today = todayIso();
    setTeamLoading(true);
    setTeamError(null);
    Promise.all([
      fetchRoster(route.teamId),
      fetchSchedule({ teamId: route.teamId, startDate: addDaysIso(today, -21), endDate: addDaysIso(today, 24) }),
    ])
      .then(([roster, schedule]) => {
        if (cancelled) return;
        setRosterGroups(roster.groups);
        setTeamGames(schedule.games);
      })
      .catch((error: unknown) => {
        if (!cancelled) setTeamError(error instanceof Error ? error.message : l10n.loadError);
      })
      .finally(() => {
        if (!cancelled) setTeamLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [route.tab, route.teamId, l10n.loadError]);

  useEffect(() => {
    if (!route.gamePk) {
      setDetail(null);
      setDetailError(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);
    fetchGame(route.gamePk)
      .then((payload) => {
        if (!cancelled) setDetail(payload);
      })
      .catch((error: unknown) => {
        if (!cancelled) setDetailError(error instanceof Error ? error.message : l10n.loadError);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [route.gamePk, l10n.loadError]);

  const applyLanguage = (next: Language) => {
    setLanguage(next);
    writeLanguage(next);
  };

  const applyFavorite = (teamId: number) => {
    setFavoriteTeamId(teamId);
    writeFavoriteTeamId(teamId);
    setPickerOpen(false);
    if (readSessionToken()) {
      updateMe({ favoriteTeamId: teamId })
        .then((u) => {
          setAuthUser(u);
          writeCachedUser(u);
        })
        .catch(() => {});
    }
  };

  const handleAuthenticated = (user: AuthUser, token: string) => {
    writeSessionToken(token);
    writeCachedUser(user);
    setAuthUser(user);
    if (user.favoriteTeamId && !favoriteTeamId) {
      setFavoriteTeamId(user.favoriteTeamId);
      writeFavoriteTeamId(user.favoriteTeamId);
    }
  };

  const handleSignedOut = () => {
    writeSessionToken(null);
    writeCachedUser(null);
    setAuthUser(null);
  };

  const openGame = (gamePk: number) => {
    navigate({ ...route, gamePk, date: route.tab === "scores" ? selectedDate : route.date });
  };

  const closeGame = () => {
    navigate({ tab: route.tab, teamId: route.teamId, date: route.tab === "scores" ? selectedDate : undefined });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && route.gamePk) closeGame();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const tabLabel = (tab: TabId) => {
    switch (tab) {
      case "scores":
        return l10n.tabScores;
      case "news":
        return l10n.tabNews;
      case "schedule":
        return l10n.tabSchedule;
      case "standings":
        return l10n.tabStandings;
      case "teams":
        return l10n.tabTeams;
      case "settings":
        return l10n.tabSettings;
    }
  };

  if (!onboarded) {
    return (
      <OnboardingView
        teams={teams}
        l10n={l10n}
        language={language}
        onLanguage={applyLanguage}
        onPick={(team) => {
          applyFavorite(team.id);
          setOnboarded(true);
          writeOnboardingComplete(true);
        }}
        onSkip={() => {
          setOnboarded(true);
          writeOnboardingComplete(true);
        }}
      />
    );
  }

  const previewGame =
    games.find((game) => game.gamePk === route.gamePk) ??
    scheduleGames.find((game) => game.gamePk === route.gamePk) ??
    teamGames.find((game) => game.gamePk === route.gamePk) ??
    null;

  const currentTeam = route.teamId ? teams.find((team) => team.id === route.teamId) ?? FALLBACK_TEAMS.find((team) => team.id === route.teamId) : null;
  const standingRows = standings ? (segment === "regular" ? standings.regularSeason : standings.roundRobin) : [];

  return (
    <div className="app-shell">
      <nav className="desktop-nav">
        <div className="brand">
          <img src="./app-icon.png" alt="" />
          <div className="brand-copy">
            <div className="brand-title">Pelota Invernal</div>
            <div className="brand-sub">{l10n.scoresSubtitle}</div>
          </div>
        </div>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            className={route.tab === tab.id ? "active" : ""}
            onClick={() => navigate({ tab: tab.id, date: tab.id === "scores" ? selectedDate : undefined })}
          >
            {tabLabel(tab.id)}
          </button>
        ))}
        <button
          className={route.tab === "settings" ? "active" : ""}
          onClick={() => navigate({ tab: "settings" })}
        >
          {tabLabel("settings")}
        </button>
      </nav>

      <div className="main-col">
        <header className="topbar">
          <div className="brand">
            <img src="./app-icon.png" alt="" />
            <div className="brand-copy">
              <div className="brand-title">Pelota Invernal</div>
              <div className="brand-sub">{l10n.scoresSubtitle}</div>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="lang-toggle" aria-label={l10n.languageTitle}>
              <button className={language === "es" ? "active" : ""} onClick={() => applyLanguage("es")}>
                ES
              </button>
              <button className={language === "en" ? "active" : ""} onClick={() => applyLanguage("en")}>
                EN
              </button>
            </div>
            <button className="fav-pill" onClick={() => setPickerOpen(true)}>
              {favoriteTeam ? (
                <>
                  <Crest teamId={favoriteTeam.id} name={favoriteTeam.name} size={22} />
                  <span>{favoriteTeam.shortName}</span>
                </>
              ) : (
                <span>{l10n.teamFallback}</span>
              )}
              <span className="chevron">▾</span>
            </button>
            <button
              className={route.tab === "settings" ? "topbar-settings-btn active" : "topbar-settings-btn"}
              onClick={() => navigate({ tab: "settings" })}
              aria-label={l10n.tabSettings}
              title={l10n.tabSettings}
            >
              <TabIcon d={SETTINGS_ICON} />
            </button>
          </div>
        </header>

        {route.tab === "scores" ? (
          <ScoresView
            l10n={l10n}
            selectedDate={selectedDate}
            games={games}
            records={records}
            loading={scoresLoading}
            error={scoresError}
            favoriteTeam={favoriteTeam}
            authUser={authUser}
            onOpenAuth={() => setAuthOpen(true)}
            onSelectDate={(date) => {
              setSelectedDate(date);
              navigate({ tab: "scores", date });
            }}
            onOpenCalendar={() => setCalendarOpen(true)}
            onOpenGame={openGame}
            gameOpen={Boolean(route.gamePk)}
          />
        ) : null}

        {route.tab === "news" ? (
          <NewsView
            l10n={l10n}
            teams={teams}
            favoriteTeamId={favoriteTeamId}
            initialTeamId={route.teamId}
            gameOpen={Boolean(route.gamePk)}
          />
        ) : null}

        {route.tab === "schedule" ? (
          <ScheduleView
            l10n={l10n}
            teams={teams}
            games={scheduleGames}
            loading={scheduleLoading}
            error={scheduleError}
            filterTeamId={scheduleFilter}
            favoriteTeamId={favoriteTeamId}
            onFilter={setScheduleFilter}
            onOpenGame={openGame}
            gameOpen={Boolean(route.gamePk)}
          />
        ) : null}

        {route.tab === "standings" ? (
          <StandingsView
            l10n={l10n}
            segment={segment}
            rows={standingRows}
            loading={standingsLoading}
            error={standingsError}
            favoriteTeamId={favoriteTeamId}
            onSegment={setSegment}
            gameOpen={Boolean(route.gamePk)}
          />
        ) : null}

        {route.tab === "teams" && currentTeam ? (
          <TeamDetailView
            l10n={l10n}
            team={currentTeam}
            record={records[currentTeam.id] ? `${records[currentTeam.id].wins}-${records[currentTeam.id].losses}` : "—"}
            games={teamGames}
            groups={rosterGroups}
            loading={teamLoading}
            error={teamError}
            favorite={favoriteTeamId === currentTeam.id}
            onBack={() => navigate({ tab: "teams" })}
            onFavorite={() => applyFavorite(currentTeam.id)}
            onOpenGame={openGame}
            onOpenNews={() => navigate({ tab: "news", teamId: currentTeam.id })}
            gameOpen={Boolean(route.gamePk)}
          />
        ) : null}

        {route.tab === "teams" && !currentTeam ? (
          <TeamsView
            l10n={l10n}
            teams={teams}
            records={records}
            loading={false}
            error={null}
            favoriteTeamId={favoriteTeamId}
            onOpenTeam={(teamId) => navigate({ tab: "teams", teamId })}
            onFavorite={applyFavorite}
            gameOpen={Boolean(route.gamePk)}
          />
        ) : null}

        {route.tab === "settings" ? (
          <SettingsView
            l10n={l10n}
            language={language}
            favoriteTeam={favoriteTeam}
            authUser={authUser}
            onOpenAuth={() => setAuthOpen(true)}
            onUserUpdated={(u) => {
              setAuthUser(u);
              writeCachedUser(u);
            }}
            onSignedOut={handleSignedOut}
            onLanguage={applyLanguage}
            onOpenPicker={() => setPickerOpen(true)}
            audioSource={audioSource}
            voiceSpeed={voiceSpeed}
            audioDetailLevel={audioDetailLevel}
            onAudioSource={(s) => {
              setAudioSource(s);
              writeAudioSource(s);
            }}
            onVoiceSpeed={(s) => {
              setVoiceSpeed(s);
              writeVoiceSpeed(s);
            }}
            onAudioDetailLevel={(l) => {
              setAudioDetailLevel(l);
              writeAudioDetailLevel(l);
            }}
          />
        ) : null}

        <SiteFooter language={language} />
      </div>

      {narration.isRunning && route.gamePk !== narration.activeGamePk ? (
        <NarrationMiniPlayer
          narration={narration}
          l10n={l10n}
          onOpenGame={openGame}
        />
      ) : null}

      <nav className="tabbar">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            className={route.tab === tab.id ? "active" : ""}
            onClick={() => navigate({ tab: tab.id, date: tab.id === "scores" ? selectedDate : undefined })}
          >
            <TabIcon d={tab.icon} />
            {tabLabel(tab.id)}
          </button>
        ))}
      </nav>

      {authOpen ? (
        <AuthModal
          l10n={l10n}
          favoriteTeamId={favoriteTeamId}
          onAuthenticated={handleAuthenticated}
          onClose={() => setAuthOpen(false)}
        />
      ) : null}

      {pickerOpen ? (
        <FavoriteTeamPicker
          teams={teams}
          selectedTeamId={favoriteTeamId}
          l10n={l10n}
          onPick={(team) => applyFavorite(team.id)}
          onClose={() => setPickerOpen(false)}
        />
      ) : null}

      {calendarOpen ? (
        <CalendarSheet
          selectedDate={selectedDate}
          l10n={l10n}
          onSelect={(date) => {
            setSelectedDate(date);
            navigate({ tab: "scores", date });
          }}
          onClose={() => setCalendarOpen(false)}
        />
      ) : null}

      {route.gamePk ? (
        <>
          <div className="drawer-backdrop" onClick={closeGame} />
          <GameDetailView
            l10n={l10n}
            detail={detail}
            previewGame={previewGame}
            loading={detailLoading}
            error={detailError}
            authUser={authUser}
            defaultAudioSource={audioSource}
            narration={narration}
            onOpenAuth={() => setAuthOpen(true)}
            onClose={closeGame}
          />
        </>
      ) : null}
    </div>
  );
}

function recordsFromStandings(standings: StandingsResponse | null): Record<number, StandingRow> {
  if (!standings) return {};
  return Object.fromEntries(standings.regularSeason.map((row) => [row.teamId, row]));
}
