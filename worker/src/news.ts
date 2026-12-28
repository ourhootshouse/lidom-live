import { cachedJson } from "./cache";
import { leagueId, mlbBase, sportId, type AppEnv } from "./env";
import { isLidomTeamId } from "./teams";
import type { NewsCategory, NewsItem, NewsResponse } from "./types";

export type NewsFetch = (input: string, init?: RequestInit) => Promise<Response>;

const RSS_CACHE_KEY = "news:rss:v1";
const RSS_TTL_SECONDS = 900; // 15 minutes
const TX_TTL_SECONDS = 1800; // 30 minutes
const FETCH_TIMEOUT_MS = 8000;
const MAX_SNIPPET_CHARS = 200;

const DIARIO_LIBRE_RSS = "https://www.diariolibre.com/rss/deportes.xml";
const DIARIO_LIBRE_UA = "PelotaInvernal/1.0 (+https://ourhootshouse.github.io/lidom-live/)";
const BING_NEWS_UA = "Mozilla/5.0 (compatible; PelotaInvernal/1.0; +https://ourhootshouse.github.io/lidom-live/)";

const BING_QUERIES: Array<{ q: string; tag: string }> = [
  { q: "LIDOM beisbol", tag: "general" },
  { q: "LIDOM cambio OR dirigente OR gerente", tag: "moves" },
  { q: "Tigres del Licey OR Leones del Escogido LIDOM", tag: "sd" },
  { q: "Aguilas Cibaenas OR Gigantes del Cibao LIDOM", tag: "cibao" },
  { q: "Estrellas Orientales OR Toros del Este LIDOM", tag: "east" },
];

export const VALID_NEWS_CATEGORIES = new Set([
  "all",
  "transactions",
  "trades",
  "trade",
  "roster",
  "front_office",
  "league",
  "game",
  "general",
]);

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
  hellip: "…",
  laquo: "«",
  raquo: "»",
  aacute: "á",
  eacute: "é",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  ntilde: "ñ",
  uuml: "ü",
  Aacute: "Á",
  Eacute: "É",
  Iacute: "Í",
  Oacute: "Ó",
  Uacute: "Ú",
  Ntilde: "Ñ",
  Uuml: "Ü",
  iquest: "¿",
  iexcl: "¡",
};

export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, code: string) => {
    if (code.startsWith("#x") || code.startsWith("#X")) {
      const n = Number.parseInt(code.slice(2), 16);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    if (code.startsWith("#")) {
      const n = Number.parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    return NAMED_ENTITIES[code] ?? match;
  });
}

export function stripHtml(input: string): string {
  let text = input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ");
  // Decode entities once (and a second pass in case RSS double-encoded HTML tags)
  text = decodeHtmlEntities(text);
  if (/<[a-z/!]/i.test(text)) {
    text = text.replace(/<[^>]*>/g, " ");
    text = decodeHtmlEntities(text);
  }
  return text.replace(/\s+/g, " ").trim();
}

export function truncateSnippet(input: string, maxChars = MAX_SNIPPET_CHARS): string {
  const clean = stripHtml(input);
  if (clean.length <= maxChars) return clean;
  const slice = clean.slice(0, maxChars - 1);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > Math.floor(maxChars * 0.6) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[.,;:!?\-–—]+$/, "").trim()}…`;
}

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function unwrapBingUrl(rawUrl: string): string {
  const trimmed = decodeHtmlEntities(rawUrl).trim();
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host.endsWith("bing.com") && parsed.pathname.includes("apiclick")) {
      const target = parsed.searchParams.get("url");
      if (target) {
        const targetParsed = new URL(target);
        if (targetParsed.protocol === "https:" || targetParsed.protocol === "http:") {
          return targetParsed.toString();
        }
      }
    }
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // ignore malformed URL
  }
  return trimmed;
}

export function sanitizeImageUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  let cleaned = decodeHtmlEntities(rawUrl).trim();
  if (!cleaned) return null;
  if (cleaned.startsWith("http://www.bing.com/th") || cleaned.startsWith("http://bing.com/th")) {
    cleaned = cleaned.replace(/^http:\/\//i, "https://");
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractTag(block: string, tagName: string): string | null {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const m = block.match(re);
  return m ? m[1] : null;
}

function extractAllTags(block: string, tagName: string): string[] {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "gi");
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(block)) !== null) {
    out.push(stripHtml(m[1]));
  }
  return out;
}

function extractMediaImage(block: string): string | null {
  const newsImg = extractTag(block, "News:Image");
  if (newsImg) {
    const clean = sanitizeImageUrl(stripHtml(newsImg));
    if (clean) return clean;
  }
  const attrPatterns = [
    /<media:content\b[^>]*\burl=["']([^"']+)["'][^>]*>/i,
    /<media:thumbnail\b[^>]*\burl=["']([^"']+)["'][^>]*>/i,
    /<enclosure\b[^>]*\burl=["']([^"']+)["'][^>]*>/i,
  ];
  for (const re of attrPatterns) {
    const m = block.match(re);
    if (m?.[1]) {
      const clean = sanitizeImageUrl(m[1]);
      if (clean) return clean;
    }
  }
  return null;
}

function parsePubDate(raw: string | null): string {
  if (!raw) return new Date(0).toISOString();
  const parsed = Date.parse(stripHtml(raw));
  if (!Number.isFinite(parsed)) return new Date(0).toISOString();
  return new Date(parsed).toISOString();
}

export interface ParsedRssItem {
  title: string;
  snippet: string;
  url: string | null;
  source: string;
  publishedAt: string;
  imageUrl: string | null;
  categories: string[];
}

export function parseRssXml(xml: string, fallbackSource: string, unwrapBing = false): ParsedRssItem[] {
  const items: ParsedRssItem[] = [];
  const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRe.exec(xml)) !== null) {
    const block = match[1];
    const rawTitle = extractTag(block, "title");
    const title = rawTitle ? stripHtml(rawTitle) : "";
    if (!title) continue;

    const rawLink = extractTag(block, "link");
    let url: string | null = rawLink ? stripHtml(rawLink) : null;
    if (url && unwrapBing) {
      url = unwrapBingUrl(url);
    }
    if (url) {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") url = null;
      } catch {
        url = null;
      }
    }

    const rawDesc = extractTag(block, "description");
    const snippet = rawDesc ? truncateSnippet(rawDesc, MAX_SNIPPET_CHARS) : "";

    const rawSource = extractTag(block, "News:Source");
    let source = rawSource ? stripHtml(rawSource) : fallbackSource;
    if (!source && url) {
      try {
        source = new URL(url).hostname.replace(/^www\./i, "");
      } catch {
        source = fallbackSource;
      }
    }

    const publishedAt = parsePubDate(extractTag(block, "pubDate"));
    const imageUrl = extractMediaImage(block);
    const categories = extractAllTags(block, "category");

    items.push({
      title,
      snippet,
      url,
      source: source || fallbackSource,
      publishedAt,
      imageUrl,
      categories,
    });
  }
  return items;
}

const LIDOM_RELEVANCE_RE =
  /\b(lidom|pelota invernal|beisbol invernal|béisbol invernal|round robin|todos contra todos|serie del caribe|tigres del licey|licey|aguilas cibaenas|aguilas|leones del escogido|escogido|estrellas orientales|toros del este|gigantes del cibao|quisqueya juan marichal|estadio cibao|tetelo vargas|julian javier|francisco micheli|vitelio mejia)\b/i;

export function isLidomRelevant(text: string): boolean {
  return LIDOM_RELEVANCE_RE.test(normalizeText(text));
}

const TEAM_PATTERNS: Array<{ id: number; patterns: RegExp[] }> = [
  {
    id: 672, // Tigres del Licey
    patterns: [/\blicey\b/, /\btigres del licey\b/, /\blos tigres\b/, /\bazules\b/, /\bglorioso\b/],
  },
  {
    id: 667, // Águilas Cibaeñas
    patterns: [/\baguilas\b/, /\bcibaenas\b/, /\bcibaenos\b/, /\bamarillas\b/, /\bamarillos\b/, /\bcuicas\b/],
  },
  {
    id: 671, // Leones del Escogido
    patterns: [/\bescogido\b/, /\bleones del escogido\b/, /\blos leones\b/, /\bescarlatas\b/, /\blos rojos\b/],
  },
  {
    id: 669, // Estrellas Orientales
    patterns: [/\bestrellas orientales\b/, /\bestrellas\b/, /\borientales\b/, /\bpaquidermos\b/, /\blos verdes\b/],
  },
  {
    id: 668, // Toros del Este
    patterns: [/\btoros del este\b/, /\blos toros\b/, /\btoros\b/, /\bromanenses\b/, /\btaurinos\b/, /\blos naranjas\b/],
  },
  {
    id: 670, // Gigantes del Cibao
    patterns: [/\bgigantes del cibao\b/, /\bgigantes\b/, /\bpotros\b/, /\bfrancomacorisanos\b/],
  },
];

const LEAGUE_PATTERNS: RegExp[] = [
  /\bcomisionado\b/,
  /\bpresidente de (la )?lidom\b/,
  /\bvitelio mejia\b/,
  /\bjunta de directores\b/,
  /\bround robin\b/,
  /\btodos contra todos\b/,
  /\bserie del caribe\b/,
  /\bdraft\b/,
  /\bsorteo de reingreso\b/,
  /\breglamento\b/,
  /\bcalendario\b/,
  /\bsuspension\b/,
  /\bexpuls\w+\b/,
  /\bpremio\b/,
  /\bmvp\b/,
  /\bnovato del ano\b/,
  /\bguante de oro\b/,
  /\blidom (revisara|anuncia|informa|suspende|aprueba|confirma|fija|presenta|sanciona)\b/,
  /\bserie final\b/,
  /\bserie regular\b/,
  /\bpelota invernal\b/,
  /\bliga dominicana\b/,
];

const TRADE_RE =
  /\b(cambio|cambios|traspaso|traspasos|trade|intercambio|enviado a|adquieren a|cambia a|traspasa a)\b/;
const FRONT_OFFICE_RE =
  /\b(dirigente|manager|gerente|gerencia|presidente|directiva|directivo|ejecutivo|coach|despid\w+|cesante\w+|renuncia|nombrado|oficina de operaciones|cuerpo tecnico)\b/;
const ROSTER_RE =
  /\b(firma|firman|contrat\w+|refuerzo|refuerzos|importado|importados|roster|inscrib\w+|activ\w+|lesion\w+|debut\w+|asignado|llamado|draft|sorteo de reingreso|reintegr\w+)\b/;

export function tagArticle(title: string, snippet: string, categories: string[] = []): {
  teamIds: number[];
  isLeague: boolean;
  category: NewsCategory;
} {
  // Scrub "estadio cibao" so it never confuses team matching
  const norm = normalizeText(`${title} ${snippet} ${categories.join(" ")}`).replace(/\bestadio cibao\b/g, "estadio");
  const titleSnippetNorm = normalizeText(`${title} ${snippet}`).replace(/\bestadio cibao\b/g, "estadio");

  const teamIds: number[] = [];
  for (const team of TEAM_PATTERNS) {
    if (team.patterns.some((re) => re.test(norm))) {
      teamIds.push(team.id);
    }
  }

  const matchesLeagueKeyword = LEAGUE_PATTERNS.some((re) => re.test(titleSnippetNorm));
  const isLeague = teamIds.length === 0 || teamIds.length >= 3 || matchesLeagueKeyword;

  let category: NewsCategory = "game";
  if (FRONT_OFFICE_RE.test(titleSnippetNorm)) {
    category = "front_office";
  } else if (TRADE_RE.test(titleSnippetNorm)) {
    category = "trade";
  } else if (ROSTER_RE.test(titleSnippetNorm)) {
    category = "roster";
  } else if (isLeague && teamIds.length === 0) {
    category = "league";
  } else if (matchesLeagueKeyword && teamIds.length >= 3) {
    category = "league";
  }

  return { teamIds, isLeague, category };
}

function stableHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function normalizeUrlForDedupe(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const path = parsed.pathname.replace(/\/+$/, "").toLowerCase();
    return `${host}${path}`;
  } catch {
    return null;
  }
}

export function normalizeTitleForDedupe(title: string): string {
  return normalizeText(title)
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 64);
}

export function dedupeNewsItems(items: NewsItem[]): NewsItem[] {
  const sorted = [...items].sort((a, b) => {
    const diff = Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    if (diff !== 0) return diff;
    // Prefer articles over transactions on exact timestamp tie
    if (a.kind !== b.kind) return a.kind === "article" ? -1 : 1;
    return a.id.localeCompare(b.id);
  });

  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const result: NewsItem[] = [];

  for (const item of sorted) {
    if (item.kind === "transaction") {
      if (seenTitles.has(`tx:${item.id}`)) continue;
      seenTitles.add(`tx:${item.id}`);
      result.push(item);
      continue;
    }

    const urlKey = normalizeUrlForDedupe(item.url);
    const titleKey = normalizeTitleForDedupe(item.title);
    if ((urlKey && seenUrls.has(urlKey)) || (titleKey && seenTitles.has(titleKey))) {
      continue;
    }
    if (urlKey) seenUrls.add(urlKey);
    if (titleKey) seenTitles.add(titleKey);
    result.push(item);
  }
  return result;
}

async function fetchWithTimeout(
  url: string,
  headers: Record<string, string>,
  fetchImpl: NewsFetch,
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      headers: { Accept: "application/rss+xml, application/xml, text/xml, application/json, */*", ...headers },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchRssArticles(fetchImpl: NewsFetch = fetch): Promise<NewsItem[]> {
  const jobs: Array<Promise<NewsItem[]>> = [];

  // 1. Diario Libre Deportes RSS (filter to LIDOM-relevant items)
  jobs.push(
    (async () => {
      const xml = await fetchWithTimeout(DIARIO_LIBRE_RSS, { "User-Agent": DIARIO_LIBRE_UA }, fetchImpl);
      if (!xml) return [];
      const parsed = parseRssXml(xml, "Diario Libre", false);
      const out: NewsItem[] = [];
      for (const item of parsed) {
        if (!isLidomRelevant(`${item.title} ${item.snippet} ${item.categories.join(" ")}`)) continue;
        const tagged = tagArticle(item.title, item.snippet, item.categories);
        out.push({
          id: `art-${stableHash(item.url || item.title)}`,
          kind: "article",
          title: item.title,
          snippet: item.snippet,
          source: "Diario Libre",
          url: item.url,
          publishedAt: item.publishedAt,
          teamIds: tagged.teamIds,
          isLeague: tagged.isLeague,
          category: tagged.category,
          imageUrl: item.imageUrl,
        });
      }
      return out;
    })(),
  );

  // 2. Bing News RSS (es-DO)
  for (const entry of BING_QUERIES) {
    const url = `https://www.bing.com/news/search?q=${encodeURIComponent(entry.q)}&format=rss&mkt=es-DO`;
    jobs.push(
      (async () => {
        const xml = await fetchWithTimeout(url, { "User-Agent": BING_NEWS_UA }, fetchImpl);
        if (!xml) return [];
        const parsed = parseRssXml(xml, "Bing News", true);
        const out: NewsItem[] = [];
        for (const item of parsed) {
          if (!isLidomRelevant(`${item.title} ${item.snippet}`)) continue;
          const tagged = tagArticle(item.title, item.snippet, item.categories);
          out.push({
            id: `art-${stableHash(item.url || item.title)}`,
            kind: "article",
            title: item.title,
            snippet: item.snippet,
            source: item.source,
            url: item.url,
            publishedAt: item.publishedAt,
            teamIds: tagged.teamIds,
            isLeague: tagged.isLeague,
            category: tagged.category,
            imageUrl: item.imageUrl,
          });
        }
        return out;
      })(),
    );
  }

  const settled = await Promise.allSettled(jobs);
  const all: NewsItem[] = [];
  for (const res of settled) {
    if (res.status === "fulfilled") all.push(...res.value);
  }
  return dedupeNewsItems(all);
}

interface RawMlbTransaction {
  id?: number;
  date?: string;
  effectiveDate?: string;
  typeDesc?: string;
  description?: string;
  person?: { fullName?: string };
  toTeam?: { id?: number; name?: string };
  fromTeam?: { id?: number; name?: string };
}

export function normalizeTransactions(rawList: RawMlbTransaction[]): NewsItem[] {
  const out: NewsItem[] = [];
  for (const tx of rawList) {
    if (tx.id == null) continue;
    const date = (tx.date || tx.effectiveDate || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;

    const teamIds: number[] = [];
    for (const candidate of [tx.toTeam?.id, tx.fromTeam?.id]) {
      if (typeof candidate === "number" && isLidomTeamId(candidate) && !teamIds.includes(candidate)) {
        teamIds.push(candidate);
      }
    }

    const typeDesc = (tx.typeDesc ?? "").trim();
    const isTrade = /trade/i.test(typeDesc);
    const title =
      (tx.description ?? "").trim() ||
      [tx.person?.fullName, typeDesc, tx.toTeam?.name].filter(Boolean).join(" — ");
    if (!title) continue;

    out.push({
      id: `tx-${tx.id}`,
      kind: "transaction",
      title,
      snippet: "",
      source: "MLB / LIDOM",
      url: null,
      publishedAt: `${date}T16:00:00.000Z`,
      teamIds,
      isLeague: teamIds.length === 0 || teamIds.length >= 3,
      category: isTrade ? "trade" : "roster",
      imageUrl: null,
    });
  }
  return out;
}

export function seasonStartForDate(isoDate: string): string {
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  const startYear = month >= 9 ? year : year - 1;
  return `${startYear}-10-01`;
}

export async function fetchMlbTransactions(
  env: AppEnv,
  todayIso: string,
  fetchImpl: NewsFetch = fetch,
): Promise<NewsItem[]> {
  const startDate = seasonStartForDate(todayIso);
  const url = `${mlbBase(env)}/transactions?sportId=${sportId(env)}&leagueId=${leagueId(env)}&startDate=${startDate}&endDate=${todayIso}`;
  const text = await fetchWithTimeout(url, { "User-Agent": DIARIO_LIBRE_UA }, fetchImpl);
  if (!text) return [];
  try {
    const payload = JSON.parse(text) as { transactions?: RawMlbTransaction[] };
    return normalizeTransactions(payload.transactions ?? []);
  } catch {
    return [];
  }
}

export async function loadCachedNews(
  env: AppEnv,
  todayIso: string,
  fetchImpl: NewsFetch = fetch,
): Promise<{ items: NewsItem[]; articleCount: number; transactionCount: number }> {
  const [articles, transactions] = await Promise.all([
    cachedJson<NewsItem[]>(env.DB, RSS_CACHE_KEY, RSS_TTL_SECONDS, () => fetchRssArticles(fetchImpl)),
    cachedJson<NewsItem[]>(env.DB, `news:tx:${todayIso}`, TX_TTL_SECONDS, () =>
      fetchMlbTransactions(env, todayIso, fetchImpl),
    ),
  ]);
  const merged = dedupeNewsItems([...articles, ...transactions]);
  return {
    items: merged,
    articleCount: articles.length,
    transactionCount: transactions.length,
  };
}

export interface NewsFilterOptions {
  team: "all" | "league" | number;
  includeLeague: boolean;
  category: string;
  limit: number;
  offset: number;
}

export function filterAndPaginateNews(allItems: NewsItem[], options: NewsFilterOptions): NewsResponse {
  const filtered = allItems.filter((item) => {
    if (options.team === "league") {
      if (!item.isLeague) return false;
    } else if (typeof options.team === "number") {
      const matchesTeam = item.teamIds.includes(options.team);
      if (options.includeLeague) {
        if (!matchesTeam && !item.isLeague) return false;
      } else if (!matchesTeam) {
        return false;
      }
    }

    switch (options.category) {
      case "all":
        return true;
      case "transactions":
        return item.kind === "transaction";
      case "trades":
        return item.kind === "transaction" || item.category === "trade" || item.category === "roster";
      case "front_office":
        return item.category === "front_office";
      default:
        return item.category === options.category;
    }
  });

  const page = filtered.slice(options.offset, options.offset + options.limit);
  const nextOffset = options.offset + page.length;
  const nextCursor = nextOffset < filtered.length ? String(nextOffset) : null;

  return {
    items: page,
    nextCursor,
    total: filtered.length,
  };
}
