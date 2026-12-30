import { AdSlot } from "../components/AdSlot";
import { useEffect, useMemo, useState } from "react";
import {fetchComments, hasStarted, isFinalGame, isLiveGame, postComment, reportComment, visibleScore, toggleCommentReaction } from "../api";
import { TurnstileWidget } from "../components/TurnstileWidget";
import { BaseDiamond } from "../components/BaseDiamond";
import { GameAudioBar } from "../components/GameAudioBar";
import type { NarrationState } from "../narration";
import type { AudioSource } from "../prefs";
import { Crest } from "../components/Crest";
import { StatusPill } from "../components/GameCard";
import { localTime, mediumDate } from "../dates";
import type { L10n } from "../l10n";
import { acceptCommunityTerms, blockUserLocally, hasAcceptedCommunityTerms, readBlockedUsers, readFavoriteTeamId } from "../prefs";
import { identityFor, teamColor } from "../teams";
import type {AuthUser, BoxscoreTeam, GameComment, GameDetail, PlayByPlayItem, ScoreGame, ReactionEmoji } from "../types";


interface GameDetailViewProps {
  l10n: L10n;
  detail: GameDetail | null;
  previewGame: ScoreGame | null;
  loading: boolean;
  error: string | null;
  authUser: AuthUser | null;
  defaultAudioSource: AudioSource;
  narration: NarrationState;
  onOpenAuth: () => void;
  onClose: () => void;
}

export function GameDetailView({ l10n, detail, previewGame, loading, error, authUser, defaultAudioSource, narration, onOpenAuth, onClose }: GameDetailViewProps) {
  const [tab, setTab] = useState<"box" | "plays" | "comments" | "info">("box");
  const [homeBox, setHomeBox] = useState(false);

  return (
    <div className="drawer" role="dialog" aria-modal="true">
      <div className="drawer-bar">
        <button className="today-btn" onClick={onClose}>
          ← {l10n.back}
        </button>
        <h1>{detail ? `${detail.away.abbreviation} @ ${detail.home.abbreviation}` : l10n.game}</h1>
        <button className="close-btn" onClick={onClose} aria-label={l10n.close}>
          ×
        </button>
      </div>
      <div className="drawer-body">
        {loading && !detail ? <div className="skeleton" style={{ height: 180, borderRadius: 24 }} /> : null}
        {error ? <p className="error">{error}</p> : null}
        {detail ? (
          <>
            <GameHero detail={detail} l10n={l10n} />
            <GameAudioBar
              detail={detail}
              l10n={l10n}
              defaultSource={defaultAudioSource}
              narration={narration}
            />
            <div className="segmented">
              <button className={tab === "box" ? "active" : ""} onClick={() => setTab("box")}>
                {l10n.boxScore}
              </button>
              <button className={tab === "plays" ? "active" : ""} onClick={() => setTab("plays")}>
                {l10n.playByPlay}
              </button>
              <button className={tab === "comments" ? "active" : ""} onClick={() => setTab("comments")}>
                {l10n.commentsTab}
              </button>
              <button className={tab === "info" ? "active" : ""} onClick={() => setTab("info")}>
                {l10n.info}
              </button>
            </div>
            {tab === "box" ? (
              <>
                <BoxScore detail={detail} l10n={l10n} homeBox={homeBox} onHomeBox={setHomeBox} />
                <AdSlot placement="gameDetail" language={l10n.language} />
              </>
            ) : null}
            {tab === "plays" ? <Plays detail={detail} l10n={l10n} /> : null}
            {tab === "comments" ? <CommentsTab gamePk={detail.gamePk} l10n={l10n} authUser={authUser} onOpenAuth={onOpenAuth} /> : null}
            {tab === "info" ? (
              <>
                <InfoTab detail={detail} previewGame={previewGame} l10n={l10n} />
                <AdSlot placement="gameDetail" language={l10n.language} />
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

function GameHero({ detail, l10n }: { detail: GameDetail; l10n: L10n }) {
  const awayColor = teamColor(detail.away.id, detail.away.primaryColor);
  const homeColor = teamColor(detail.home.id, detail.home.primaryColor);
  const asGame = {
    abstractState: detail.abstractState,
    startTime: detail.startTime ?? "",
  };
  return (
    <div className="game-hero" style={{ background: `linear-gradient(90deg, ${awayColor}, rgba(11,15,23,0.35), ${homeColor})` }}>
      <div className="hero-kicker">
        <span className="badge">{l10n.gameTypeLabel(detail.gameTypeLabel).toUpperCase()}</span>
        {isLiveGame(detail) ? (
          <StatusPill game={asGame} l10n={l10n} />
        ) : isFinalGame(detail) ? (
          <span className="final-pill">{l10n.final}</span>
        ) : detail.startTime ? (
          <span className="time-pill">{localTime(detail.startTime, l10n.language)}</span>
        ) : null}
      </div>
      <div className="hero-match">
        <HeroSide team={detail.away} score={visibleScore(detail, detail.away.score)} />
        <div className="hero-center">
          {detail.linescore && isLiveGame(detail) ? (
            <>
              <span>
                {(detail.linescore.isTopInning ?? true) ? "▲" : "▼"} {detail.linescore.currentInningOrdinal ?? detail.linescore.currentInning ?? 0}
              </span>
              <BaseDiamond
                onFirst={detail.linescore.onFirst}
                onSecond={detail.linescore.onSecond}
                onThird={detail.linescore.onThird}
                outs={detail.linescore.outs ?? 0}
                l10n={l10n}
              />
              <div className="count-dots">
                <Count label="B" filled={detail.linescore.balls ?? 0} total={4} />
                <Count label="S" filled={detail.linescore.strikes ?? 0} total={3} />
                <Count label="O" filled={detail.linescore.outs ?? 0} total={3} outs />
              </div>
            </>
          ) : (
            <span>{l10n.detailedState(detail.detailedState).toUpperCase()}</span>
          )}
        </div>
        <HeroSide team={detail.home} score={visibleScore(detail, detail.home.score)} />
      </div>
      <p style={{ margin: "14px 0 0", color: "rgba(255,255,255,0.78)", fontSize: 12, fontWeight: 650 }}>
        {detail.officialDate ? mediumDate(detail.officialDate, l10n.language) : ""}
        {detail.venue ? ` · ${detail.venue}` : ""}
      </p>
    </div>
  );
}

function HeroSide({ team, score }: { team: GameDetail["away"]; score: number | null }) {
  return (
    <div className="hero-team">
      <Crest teamId={team.id} name={team.name} size={52} />
      <div className="name">{team.shortName}</div>
      <div className="score">{score ?? "–"}</div>
    </div>
  );
}

function Count({ label, filled, total, outs = false }: { label: string; filled: number; total: number; outs?: boolean }) {
  return (
    <span className={outs ? "outs-count" : ""}>
      {label}
      {Array.from({ length: total }, (_, index) => (
        <i key={index} className={index < filled ? "on" : ""} />
      ))}
    </span>
  );
}

function BoxScore({
  detail,
  l10n,
  homeBox,
  onHomeBox,
}: {
  detail: GameDetail;
  l10n: L10n;
  homeBox: boolean;
  onHomeBox: (value: boolean) => void;
}) {
  return (
    <>
      {detail.linescore && hasStarted(detail) ? (
        <div className="card card-pad">
          <strong>{l10n.linescore}</strong>
          <div className="linescore-wrap" style={{ marginTop: 10 }}>
            <div className="linescore">
              <div className="linescore-row">
                <span className="abbr" />
                {detail.linescore.innings.map((inning) => (
                  <span key={inning.num} className="muted">
                    {inning.num}
                  </span>
                ))}
                <span>{l10n.runsAbbr}</span>
                <span>H</span>
                <span>E</span>
              </div>
              <LinescoreRow abbr={detail.away.abbreviation} innings={detail.linescore.innings.map((inning) => inning.away)} totals={detail.linescore.away} />
              <LinescoreRow abbr={detail.home.abbreviation} innings={detail.linescore.innings.map((inning) => inning.home)} totals={detail.linescore.home} />
            </div>
          </div>
          {detail.lastPlay ? <p className="muted">{detail.lastPlay}</p> : null}
        </div>
      ) : (
        <div className="card empty">
          <h3>{l10n.linescorePending}</h3>
          <p>{l10n.linescorePendingMessage}</p>
        </div>
      )}
      {detail.boxscore && hasStarted(detail) ? (
        <>
          <div className="segmented">
            <button className={!homeBox ? "active" : ""} onClick={() => onHomeBox(false)}>
              {detail.away.abbreviation}
            </button>
            <button className={homeBox ? "active" : ""} onClick={() => onHomeBox(true)}>
              {detail.home.abbreviation}
            </button>
          </div>
          <BattingTable team={homeBox ? detail.boxscore.home : detail.boxscore.away} l10n={l10n} />
          <PitchingTable team={homeBox ? detail.boxscore.home : detail.boxscore.away} l10n={l10n} />
        </>
      ) : hasStarted(detail) && detail.linescore ? (
        <div className="card empty">
          <h3>{l10n.playerStatsPending}</h3>
          <p>{l10n.playerStatsPendingMessage}</p>
        </div>
      ) : null}
    </>
  );
}

function LinescoreRow({
  abbr,
  innings,
  totals,
}: {
  abbr: string;
  innings: Array<number | null>;
  totals: { runs: number; hits: number; errors: number };
}) {
  return (
    <div className="linescore-row">
      <span className="abbr">{abbr}</span>
      {innings.map((runs, index) => (
        <span key={index}>{runs ?? "–"}</span>
      ))}
      <strong>{totals.runs}</strong>
      <span className="muted">{totals.hits}</span>
      <span className="muted">{totals.errors}</span>
    </div>
  );
}

function BattingTable({ team, l10n }: { team: BoxscoreTeam; l10n: L10n }) {
  return (
    <div className="card card-pad stat-table">
      <strong>{l10n.batting}</strong>
      <div className="stat-head">
        <span className="who" />
        {["AB", l10n.runsAbbr, "H", "RBI", "BB", "SO", "AVG"].map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      {team.batting.filter((batter) => batter.battingOrder || batter.atBats || batter.walks || batter.hits || batter.runs).map((batter) => (
        <div key={batter.id} className="stat-row">
          <span className="who">
            <strong>{batter.name}</strong>
            <div className="muted" style={{ fontSize: 11 }}>
              {[batter.jerseyNumber ? `#${batter.jerseyNumber}` : null, batter.position].filter(Boolean).join(" · ")}
            </div>
          </span>
          <span>{batter.atBats}</span>
          <span>{batter.runs}</span>
          <span>{batter.hits}</span>
          <span>{batter.rbi}</span>
          <span>{batter.walks}</span>
          <span>{batter.strikeouts}</span>
          <span>{batter.avg ?? "—"}</span>
        </div>
      ))}
      <div className="stat-row">
        <span className="who muted">{l10n.totals}</span>
        <span>{team.batting.reduce((sum, batter) => sum + batter.atBats, 0)}</span>
        <span>{team.battingTotals.runs}</span>
        <span>{team.battingTotals.hits}</span>
        <span>{team.battingTotals.rbi}</span>
        <span>{team.battingTotals.walks}</span>
        <span>{team.battingTotals.strikeouts}</span>
        <span>{team.battingTotals.avg ?? "—"}</span>
      </div>
    </div>
  );
}

function PitchingTable({ team, l10n }: { team: BoxscoreTeam; l10n: L10n }) {
  return (
    <div className="card card-pad stat-table">
      <strong>{l10n.pitching}</strong>
      <div className="stat-head">
        <span className="who" />
        {["IP", "H", l10n.runsAbbr, "ER", "BB", "SO", "ERA"].map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      {team.pitching.map((pitcher) => (
        <div key={pitcher.id} className="stat-row">
          <span className="who">
            <strong>{pitcher.name}</strong>
            {pitcher.summary ? (
              <div className="muted" style={{ fontSize: 11 }}>
                {pitcher.summary}
              </div>
            ) : null}
          </span>
          <span>{pitcher.inningsPitched}</span>
          <span>{pitcher.hits}</span>
          <span>{pitcher.runs}</span>
          <span>{pitcher.earnedRuns}</span>
          <span>{pitcher.walks}</span>
          <span>{pitcher.strikeouts}</span>
          <span>{pitcher.era ?? "—"}</span>
        </div>
      ))}
      <div className="stat-row">
        <span className="who muted">{l10n.totals}</span>
        <span>{team.pitchingTotals.inningsPitched}</span>
        <span>{team.pitchingTotals.hits}</span>
        <span>{team.pitchingTotals.runs}</span>
        <span>{team.pitchingTotals.earnedRuns}</span>
        <span>{team.pitchingTotals.walks}</span>
        <span>{team.pitchingTotals.strikeouts}</span>
        <span>{team.pitchingTotals.era ?? "—"}</span>
      </div>
    </div>
  );
}

function Plays({ detail, l10n }: { detail: GameDetail; l10n: L10n }) {
  const groups = useMemo(() => groupPlays(detail.plays), [detail.plays]);
  if (detail.plays.length === 0) {
    return (
      <div className="card empty">
        <h3>{l10n.noPlaysYet}</h3>
        <p>{l10n.noPlaysYetMessage}</p>
      </div>
    );
  }
  return (
    <>
      {groups.map((group) => (
        <section key={group.key} style={{ display: "grid", gap: 10 }}>
          <div className="group-label">{group.title(l10n)}</div>
          {group.items.map((play) => (
            <div key={play.atBatIndex} className={`card play-card${play.isScoringPlay ? " scoring" : ""}`}>
              <div className="rail" />
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span className={play.isScoringPlay ? "live-text" : "muted"} style={{ fontSize: 11, fontWeight: 850 }}>
                    {play.isScoringPlay ? l10n.scorePlay : (play.event ?? "").toUpperCase()}
                  </span>
                  <strong>
                    {play.awayScore}-{play.homeScore}
                  </strong>
                </div>
                <p style={{ margin: "6px 0" }}>{play.description}</p>
                {play.batter ? (
                  <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                    {play.batter}
                    {play.pitcher ? ` ${l10n.vsPitcher(play.pitcher)}` : ""}
                  </p>
                ) : null}
              </div>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

function InfoTab({ detail, previewGame, l10n }: { detail: GameDetail; previewGame: ScoreGame | null; l10n: L10n }) {
  const rows: Array<[string, string]> = [
    [l10n.status, l10n.detailedState(detail.detailedState)],
    [l10n.type, l10n.gameTypeLabel(detail.gameTypeLabel)],
    [l10n.date, detail.officialDate ? mediumDate(detail.officialDate, l10n.language) : "—"],
    [l10n.firstPitch, detail.startTime ? localTime(detail.startTime, l10n.language) : "—"],
    [l10n.venue, detail.venue ?? "—"],
  ];
  return (
    <>
      <div className="card card-pad" style={{ display: "grid", gap: 12 }}>
        <strong>{l10n.game}</strong>
        {rows.map(([label, value]) => (
          <div key={label} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
            <span className="muted">{label}</span>
            <strong style={{ textAlign: "right" }}>{value}</strong>
          </div>
        ))}
      </div>
      {previewGame && !isFinalGame(detail) ? (
        <div className="card card-pad" style={{ display: "grid", gap: 12 }}>
          <strong>{l10n.probablePitchers}</strong>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span className="muted">{detail.away.shortName}</span>
            <strong>{previewGame.away.probablePitcher?.fullName ?? l10n.tbd}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span className="muted">{detail.home.shortName}</span>
            <strong>{previewGame.home.probablePitcher?.fullName ?? l10n.tbd}</strong>
          </div>
        </div>
      ) : null}
      {detail.lastPlay ? (
        <div className="card card-pad">
          <strong>{l10n.lastPlay}</strong>
          <p className="muted">{detail.lastPlay}</p>
        </div>
      ) : null}
    </>
  );
}

function groupPlays(plays: PlayByPlayItem[]) {
  const map = new Map<string, PlayByPlayItem[]>();
  for (const play of plays) {
    const key = `${play.inning}-${play.isTopInning ? "T" : "B"}`;
    const list = map.get(key) ?? [];
    list.push(play);
    map.set(key, list);
  }
  return [...map.entries()]
    .sort((a, b) => sortKey(b[0]) - sortKey(a[0]))
    .map(([key, items]) => ({
      key,
      items: [...items].sort((a, b) => b.atBatIndex - a.atBatIndex),
      title: (l10n: L10n) => {
        const first = items[0];
        return first ? l10n.inningHalf(first.isTopInning, first.inning) : l10n.inning;
      },
    }));
}

function sortKey(key: string): number {
  const [inning, half] = key.split("-");
  return Number(inning) * 2 + (half === "B" ? 1 : 0);
}

const REACTION_EMOJIS: readonly ReactionEmoji[] = ["🔥", "⚾", "👏", "😂"] as const;

function CommentsTab({
  gamePk,
  l10n,
  authUser,
  onOpenAuth,
}: {
  gamePk: number;
  l10n: L10n;
  authUser: AuthUser | null;
  onOpenAuth: () => void;
}) {
  const [comments, setComments] = useState<GameComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [tsReset, setTsReset] = useState(0);
  const [blockedUsers, setBlockedUsers] = useState<string[]>(() => readBlockedUsers());
  const [notice, setNotice] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchComments(gamePk, 50);
      setComments(res.comments);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [gamePk, authUser?.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!authUser) {
      onOpenAuth();
      return;
    }
    const trimmed = body.trim();
    if (!trimmed) return;
    if (!hasAcceptedCommunityTerms()) {
      if (!window.confirm(l10n.communityTermsPrompt)) return;
      acceptCommunityTerms();
    }
    setPosting(true);
    setError(null);
    try {
      const created = await postComment(gamePk, {
        teamId: readFavoriteTeamId(),
        body: trimmed,
        turnstileToken: turnstileToken ?? undefined,
      });
      setComments((prev) => [created, ...prev]);
      setBody("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setPosting(false);
      setTsReset((n) => n + 1);
    }
  }

  async function handleReaction(comment: GameComment, emoji: ReactionEmoji) {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    const prevComments = comments;
    const currentViewer = comment.viewerReactions ?? [];
    const active = currentViewer.includes(emoji);
    const nextViewer = active ? currentViewer.filter((e) => e !== emoji) : [...currentViewer, emoji];
    const nextReactions = { ...(comment.reactions ?? {}) };
    const nextCount = (nextReactions[emoji] ?? 0) + (active ? -1 : 1);
    if (nextCount > 0) nextReactions[emoji] = nextCount;
    else delete nextReactions[emoji];

    setComments((list) =>
      list.map((c) => (c.id === comment.id ? { ...c, reactions: nextReactions, viewerReactions: nextViewer } : c)),
    );

    try {
      const synced = await toggleCommentReaction(gamePk, comment.id, emoji);
      setComments((list) =>
        list.map((c) =>
          c.id === comment.id
            ? { ...c, reactions: synced.reactions, viewerReactions: synced.viewerReactions }
            : c,
        ),
      );
    } catch (err) {
      setComments(prevComments);
      setError(err instanceof Error ? err.message : "Error");
    }
  }

  async function handleReport(comment: GameComment) {
    try {
      await reportComment(gamePk, comment.id);
      setComments((list) => list.filter((c) => c.id !== comment.id));
      setNotice(l10n.commentReportedNotice);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    }
  }

  function handleBlock(nickname: string) {
    setBlockedUsers(blockUserLocally(nickname));
    setNotice(l10n.userBlockedNotice);
  }

  const visibleComments = comments.filter((c) => !blockedUsers.includes(c.nickname.trim().toLowerCase()));

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <form className="card comment-composer" onSubmit={handleSubmit}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <strong>{l10n.commentsTab}</strong>
          <button type="button" className="today-btn" onClick={() => void refresh()}>
            ↻
          </button>
        </div>
        {authUser ? (
          <>
            <a href="#/settings" className="nickname-link">
              <span className="muted" style={{ fontSize: 12 }}>
                {l10n.commentingAs} <strong style={{ color: "var(--text)" }}>@{authUser.username}</strong>
              </span>
              <span className="faint" style={{ fontSize: 12 }}>{l10n.editNickname} ›</span>
            </a>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="comment-input"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={l10n.commentPlaceholder}
                maxLength={280}
              />
              <button type="submit" className="primary-btn" style={{ width: "auto", padding: "10px 16px" }} disabled={posting || !body.trim()}>
                {l10n.sendComment}
              </button>
            </div>
            <TurnstileWidget action="comment" resetKey={tsReset} onToken={setTurnstileToken} />
          </>
        ) : (
          <button type="button" className="primary-btn" onClick={onOpenAuth}>
            {l10n.signInToComment}
          </button>
        )}
        {error ? <p className="error" style={{ margin: 0 }}>{error}</p> : null}
      </form>
      {notice ? <p style={{ margin: "0 4px", fontSize: 12, color: "#F5B700" }}>{notice}</p> : null}
      {!loading && visibleComments.length === 0 ? (
        <div className="card empty">
          <div className="icon">💬</div>
          <h3>{l10n.commentsTab}</h3>
          <p>{l10n.noCommentsYet}</p>
        </div>
      ) : (
        visibleComments.map((comment) => {
          const flair = comment.teamId ? identityFor(comment.teamId) : undefined;
          const reactions = comment.reactions ?? {};
          const viewerReactions = comment.viewerReactions ?? [];
          return (
            <div key={comment.id} className="comment-row">
              {flair ? (
                <Crest teamId={flair.id} name={flair.name} size={30} />
              ) : (
                <span className="jersey" style={{ width: 30, height: 30, fontSize: 11 }}>
                  {comment.nickname.slice(0, 2).toUpperCase()}
                </span>
              )}
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <strong>{comment.nickname}</strong>
                  {flair ? (
                    <span className="badge" style={{ background: flair.primaryHex, color: "#fff" }}>
                      {flair.abbreviation}
                    </span>
                  ) : null}
                  <span className="faint" style={{ marginLeft: "auto", fontSize: 11 }}>
                    {new Date(comment.createdAt).toLocaleTimeString(l10n.language === "es" ? "es-DO" : "en-US", {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p style={{ margin: "4px 0 0", fontSize: 14 }}>{comment.body}</p>
                <div className="reaction-bar">
                  <button
                    type="button"
                    onClick={() => void handleReport(comment)}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "var(--faint)",
                      fontSize: 11,
                      cursor: "pointer",
                      padding: "2px 6px",
                    }}
                  >
                    ⚑ {l10n.reportComment}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBlock(comment.nickname)}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "var(--faint)",
                      fontSize: 11,
                      cursor: "pointer",
                      padding: "2px 6px",
                    }}
                  >
                    ⊘ {l10n.blockUser}
                  </button>
                  {REACTION_EMOJIS.map((emoji) => {
                    const count = reactions[emoji] ?? 0;
                    const active = viewerReactions.includes(emoji);
                    return (
                      <button
                        key={emoji}
                        type="button"
                        className={`reaction-pill${active ? " active" : ""}`}
                        onClick={() => void handleReaction(comment, emoji)}
                        aria-pressed={active}
                      >
                        <span>{emoji}</span>
                        {count > 0 ? <span className="reaction-count">{count}</span> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
