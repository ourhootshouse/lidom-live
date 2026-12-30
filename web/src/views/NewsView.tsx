import { AdSlot } from "../components/AdSlot";
import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchNews } from "../api";
import { Crest } from "../components/Crest";
import type { L10n } from "../l10n";
import type { NewsCategory, NewsItem, Team } from "../types";

type TeamFilter = "all" | "league" | number;
type CategoryFilter = "all" | "trades" | "front_office";

interface NewsViewProps {
  l10n: L10n;
  teams: Team[];
  favoriteTeamId: number | null;
  initialTeamId?: number;
  gameOpen?: boolean;
}

export function NewsView({ l10n, teams, favoriteTeamId, initialTeamId, gameOpen = false }: NewsViewProps) {
  const [teamFilter, setTeamFilter] = useState<TeamFilter>(() => initialTeamId ?? "all");
  const [includeLeague, setIncludeLeague] = useState(true);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [items, setItems] = useState<NewsItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hiddenImages, setHiddenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialTeamId != null) {
      setTeamFilter(initialTeamId);
    }
  }, [initialTeamId]);

  const orderedTeams = useMemo(() => {
    if (!favoriteTeamId) return teams;
    const fav = teams.find((t) => t.id === favoriteTeamId);
    if (!fav) return teams;
    return [fav, ...teams.filter((t) => t.id !== favoriteTeamId)];
  }, [teams, favoriteTeamId]);

  const teamsById = useMemo(() => Object.fromEntries(teams.map((t) => [t.id, t])), [teams]);

  const load = useCallback(
    async (cursor: string | null = null) => {
      if (cursor) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await fetchNews({
          team: teamFilter,
          includeLeague,
          category,
          limit: 30,
          cursor,
        });
        setItems((prev) => (cursor ? [...prev, ...res.items] : res.items));
        setNextCursor(res.nextCursor);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : l10n.newsError);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [teamFilter, includeLeague, category, l10n.newsError],
  );

  useEffect(() => {
    void load(null);
  }, [load]);

  const categoryLabel = (cat: NewsCategory): string | null => {
    if (cat === "trade") return l10n.newsBadgeTrade;
    if (cat === "roster") return l10n.newsBadgeRoster;
    if (cat === "front_office") return l10n.newsBadgeFrontOffice;
    return null;
  };

  return (
    <main className="page news-view">
      <div className="news-header">
        <div>
          <h1 className="page-title">{l10n.newsTitle}</h1>
          <p className="page-sub">{l10n.newsSubtitle}</p>
        </div>
        <button
          className="news-refresh-btn"
          onClick={() => void load(null)}
          disabled={loading}
          aria-label={l10n.newsRefresh}
        >
          ↻ {l10n.newsRefresh}
        </button>
      </div>

      <div className="news-chip-row" role="tablist" aria-label={l10n.newsTitle}>
        <button
          className={teamFilter === "all" ? "news-chip active" : "news-chip"}
          onClick={() => setTeamFilter("all")}
        >
          {l10n.newsAll}
        </button>
        <button
          className={teamFilter === "league" ? "news-chip active" : "news-chip"}
          onClick={() => setTeamFilter("league")}
        >
          <span className="news-chip-dot" />
          {l10n.newsLeague}
        </button>
        {orderedTeams.map((team) => (
          <button
            key={team.id}
            className={teamFilter === team.id ? "news-chip active" : "news-chip"}
            onClick={() => setTeamFilter(team.id)}
          >
            <Crest teamId={team.id} name={team.name} size={18} />
            <span>{team.abbreviation}</span>
          </button>
        ))}
      </div>

      {typeof teamFilter === "number" ? (
        <label className="news-toggle-row">
          <span>{l10n.newsIncludeLeague}</span>
          <input
            type="checkbox"
            className="news-switch"
            checked={includeLeague}
            onChange={(e) => setIncludeLeague(e.target.checked)}
          />
        </label>
      ) : null}

      <div className="news-cat-row" role="group">
        {(
          [
            ["all", l10n.newsCatAll],
            ["trades", l10n.newsCatTrades],
            ["front_office", l10n.newsCatFrontOffice],
          ] as Array<[CategoryFilter, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            className={category === id ? "news-cat-btn active" : "news-cat-btn"}
            onClick={() => setCategory(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <div className="news-error-box">
          <span>{error}</span>
          <button className="news-refresh-btn" onClick={() => void load(null)}>
            {l10n.newsRetry}
          </button>
        </div>
      ) : null}

      {loading && items.length === 0 ? (
        <div className="news-list">
          <div className="news-skeleton-card" />
          <div className="news-skeleton-card" />
          <div className="news-skeleton-card" />
          <div className="news-skeleton-card" />
        </div>
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <div className="news-empty-box">{l10n.newsEmpty}</div>
      ) : null}

      <div className="news-list">
        {items.map((item) => {
          const catText = categoryLabel(item.category);
          const relTime = l10n.formatRelativeTime(item.publishedAt);
          if (item.kind === "transaction") {
            return (
              <div key={item.id} className="news-tx-row">
                <div className="news-tx-meta">
                  {catText ? <span className={`news-cat-pill cat-${item.category}`}>{catText}</span> : null}
                  <span className="news-source">{item.source}</span>
                  {relTime ? <span className="news-time">· {relTime}</span> : null}
                </div>
                <div className="news-tx-text">{l10n.localizeTransaction(item.title)}</div>
                {item.teamIds.length > 0 ? (
                  <div className="news-badges">
                    {item.teamIds.map((tid) => {
                      const t = teamsById[tid];
                      if (!t) return null;
                      return (
                        <span key={tid} className="news-badge">
                          <Crest teamId={t.id} name={t.name} size={16} />
                          <span>{t.abbreviation}</span>
                        </span>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          }

          const showThumb = Boolean(item.imageUrl && !hiddenImages[item.id]);
          const CardTag = item.url ? "a" : "div";
          const linkProps = item.url
            ? { href: item.url, target: "_blank", rel: "noopener noreferrer" }
            : {};

          return (
            <CardTag key={item.id} className="news-card" {...linkProps}>
              <div className="news-card-meta">
                <span className="news-source">{item.source}</span>
                {relTime ? <span className="news-time">· {relTime}</span> : null}
                {catText ? <span className={`news-cat-pill cat-${item.category}`}>{catText}</span> : null}
              </div>
              <div className="news-card-body">
                <div className="news-card-text">
                  <h2 className="news-title">{item.title}</h2>
                  {item.snippet ? <p className="news-snippet">{item.snippet}</p> : null}
                </div>
                {showThumb ? (
                  <img
                    className="news-thumb"
                    src={item.imageUrl!}
                    alt=""
                    loading="lazy"
                    onError={() => setHiddenImages((prev) => ({ ...prev, [item.id]: true }))}
                  />
                ) : null}
              </div>
              {item.teamIds.length > 0 || item.isLeague ? (
                <div className="news-badges">
                  {item.isLeague ? <span className="news-badge news-badge-lidom">LIDOM</span> : null}
                  {item.teamIds.slice(0, 4).map((tid) => {
                    const t = teamsById[tid];
                    if (!t) return null;
                    return (
                      <span key={tid} className="news-badge">
                        <Crest teamId={t.id} name={t.name} size={16} />
                        <span>{t.abbreviation}</span>
                      </span>
                    );
                  })}
                </div>
              ) : null}
            </CardTag>
          );
        })}
      </div>

      {nextCursor ? (
        <button
          className="news-load-more"
          onClick={() => void load(nextCursor)}
          disabled={loadingMore}
        >
          {loadingMore ? l10n.newsLoadingMore : l10n.newsLoadMore}
        </button>
      ) : null}

      {items.length > 0 && !gameOpen ? <AdSlot placement="news" language={l10n.language} /> : null}
    </main>
  );
}
