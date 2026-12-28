import { describe, expect, it } from "vitest";
import { applyCorsHeaders } from "../src/http";
import {
  dedupeNewsItems,
  filterAndPaginateNews,
  isLidomRelevant,
  normalizeTransactions,
  parseRssXml,
  stripHtml,
  tagArticle,
  truncateSnippet,
  unwrapBingUrl,
} from "../src/news";
import { handleApi } from "../src/routes";
import type { NewsItem } from "../src/types";
import { testEnv } from "./helpers";

describe("RSS parsing and sanitization", () => {
  it("strips HTML, unwraps CDATA, decodes entities, and caps snippets at 200 chars", () => {
    const raw =
      "<![CDATA[<p>En los 50 juegos de la <strong>LIDOM</strong>, los &aacute;guilas &amp; Tigres del Licey luchan por el t&#237;tulo con mucha pasi&#xF3;n. <script>alert(1)</script>" +
      "Texto adicional muy largo para superar los doscientos caracteres y asegurar que el recorte ocurra limpiamente sin dejar etiquetas HTML rotas.</p>]]>";
    const clean = stripHtml(raw);
    expect(clean).not.toContain("<");
    expect(clean).not.toContain("alert(1)");
    expect(clean).toContain("águilas & Tigres del Licey");
    expect(clean).toContain("título");
    expect(clean).toContain("pasión");

    const snippet = truncateSnippet(raw, 200);
    expect(snippet.length).toBeLessThanOrEqual(200);
    expect(snippet.endsWith("…")).toBe(true);
  });

  it("unwraps Bing News redirect URLs and upgrades Bing thumbnail http to https", () => {
    const bingXml = `<?xml version="1.0" encoding="utf-8"?>
      <rss version="2.0" xmlns:News="https://www.bing.com/news">
        <channel>
          <item>
            <title>Tras expulsar a Trevor Bauer, LIDOM revisar&#225; a los lanzadores</title>
            <link>http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;url=https%3a%2f%2frevistamercado.do%2flidom-bauer%2f&amp;mkt=es-xl</link>
            <description><![CDATA[<b>LIDOM</b> revisar&aacute; a los lanzadores en el Round Robin.]]></description>
            <pubDate>Mon, 28 Dec 2026 02:36:00 GMT</pubDate>
            <News:Source>Revista Mercado</News:Source>
            <News:Image>http://www.bing.com/th?id=ONUT.abc&amp;pid=News</News:Image>
          </item>
        </channel>
      </rss>`;

    const items = parseRssXml(bingXml, "Bing News", true);
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("Tras expulsar a Trevor Bauer, LIDOM revisará a los lanzadores");
    expect(items[0].url).toBe("https://revistamercado.do/lidom-bauer/");
    expect(items[0].source).toBe("Revista Mercado");
    expect(items[0].snippet).toBe("LIDOM revisará a los lanzadores en el Round Robin.");
    expect(items[0].imageUrl).toBe("https://www.bing.com/th?id=ONUT.abc&pid=News");
  });

  it("keeps non-Bing URLs intact", () => {
    expect(unwrapBingUrl("https://www.diariolibre.com/deportes/beisbol/123")).toBe(
      "https://www.diariolibre.com/deportes/beisbol/123",
    );
  });
});

describe("LIDOM relevance and tagging", () => {
  it("filters out non-LIDOM sports articles from Diario Libre", () => {
    expect(isLidomRelevant("Rafael Castro estira a 18 los dominicanos con paso por la NBA")).toBe(false);
    expect(isLidomRelevant("Lidom: Tigres del Licey vencen a las Águilas en el Estadio Cibao")).toBe(true);
  });

  it("tags teams accurately and does not false-positive Gigantes on Estadio Cibao", () => {
    const res = tagArticle(
      "Águilas Cibaeñas derrotan al Licey en el Estadio Cibao",
      "Gran duelo en Santiago entre cibaeñas y azules.",
    );
    expect(res.teamIds).toContain(667); // Águilas
    expect(res.teamIds).toContain(672); // Licey
    expect(res.teamIds).not.toContain(670); // NOT Gigantes!
    expect(res.isLeague).toBe(false);
  });

  it("tags front office and trade categories and league-level items", () => {
    const fo = tagArticle(
      "Leones del Escogido anuncian nuevo dirigente y gerente general",
      "La gerencia escarlata realiza cambios en su cuerpo técnico.",
    );
    expect(fo.teamIds).toEqual([671]);
    expect(fo.category).toBe("front_office");

    const trade = tagArticle(
      "Toros del Este y Estrellas Orientales acuerdan cambio de tres jugadores",
      "El traspaso envía un lanzador a La Romana.",
    );
    expect(trade.teamIds).toContain(668);
    expect(trade.teamIds).toContain(669);
    expect(trade.category).toBe("trade");

    const league = tagArticle(
      "LIDOM revisará a los lanzadores en el Round Robin",
      "El presidente de LIDOM Vitelio Mejía informó nuevas medidas del reglamento.",
    );
    expect(league.isLeague).toBe(true);
    expect(league.teamIds).toEqual([]);
  });
});

describe("Deduplication and filtering", () => {
  const sampleItems: NewsItem[] = [
    {
      id: "art-1",
      kind: "article",
      title: "Tigres del Licey anuncian refuerzo",
      snippet: "Nuevo lanzador para los azules.",
      source: "Diario Libre",
      url: "https://www.diariolibre.com/deportes/licey-refuerzo/?utm_source=rss",
      publishedAt: "2026-12-28T15:00:00.000Z",
      teamIds: [672],
      isLeague: false,
      category: "roster",
      imageUrl: null,
    },
    {
      id: "art-1-dup",
      kind: "article",
      title: "Tigres del Licey anuncian refuerzo!",
      snippet: "Duplicado de Bing.",
      source: "Diario Libre",
      url: "https://diariolibre.com/deportes/licey-refuerzo",
      publishedAt: "2026-12-28T14:55:00.000Z",
      teamIds: [672],
      isLeague: false,
      category: "roster",
      imageUrl: null,
    },
    {
      id: "art-league",
      kind: "article",
      title: "LIDOM anuncia calendario del Round Robin",
      snippet: "La liga define los horarios.",
      source: "Listín Diario",
      url: "https://listindiario.com/lidom-round-robin",
      publishedAt: "2026-12-28T13:00:00.000Z",
      teamIds: [],
      isLeague: true,
      category: "league",
      imageUrl: null,
    },
    {
      id: "tx-953374",
      kind: "transaction",
      title: "RF Edward Olivares assigned to Tigres del Licey.",
      snippet: "",
      source: "MLB / LIDOM",
      url: null,
      publishedAt: "2026-12-27T16:00:00.000Z",
      teamIds: [672],
      isLeague: false,
      category: "roster",
      imageUrl: null,
    },
    {
      id: "art-agu-fo",
      kind: "article",
      title: "Águilas Cibaeñas nombran nuevo gerente",
      snippet: "Movimiento en la directiva.",
      source: "El Caribe",
      url: "https://elcaribe.com.do/aguilas-gerente",
      publishedAt: "2026-12-26T12:00:00.000Z",
      teamIds: [667],
      isLeague: false,
      category: "front_office",
      imageUrl: null,
    },
  ];

  it("deduplicates by normalized URL and title while preserving newest-first order", () => {
    const deduped = dedupeNewsItems(sampleItems);
    expect(deduped).toHaveLength(4);
    expect(deduped.map((i) => i.id)).toEqual(["art-1", "art-league", "tx-953374", "art-agu-fo"]);
  });

  it("filters by team with includeLeague=true vs false, league-only, transactions, and front_office", () => {
    const deduped = dedupeNewsItems(sampleItems);

    const teamWithLeague = filterAndPaginateNews(deduped, {
      team: 672,
      includeLeague: true,
      category: "all",
      limit: 50,
      offset: 0,
    });
    expect(teamWithLeague.items.map((i) => i.id)).toEqual(["art-1", "art-league", "tx-953374"]);

    const teamOnly = filterAndPaginateNews(deduped, {
      team: 672,
      includeLeague: false,
      category: "all",
      limit: 50,
      offset: 0,
    });
    expect(teamOnly.items.map((i) => i.id)).toEqual(["art-1", "tx-953374"]);

    const leagueOnly = filterAndPaginateNews(deduped, {
      team: "league",
      includeLeague: true,
      category: "all",
      limit: 50,
      offset: 0,
    });
    expect(leagueOnly.items.map((i) => i.id)).toEqual(["art-league"]);

    const txOnly = filterAndPaginateNews(deduped, {
      team: "all",
      includeLeague: true,
      category: "transactions",
      limit: 50,
      offset: 0,
    });
    expect(txOnly.items.map((i) => i.id)).toEqual(["tx-953374"]);

    const foOnly = filterAndPaginateNews(deduped, {
      team: "all",
      includeLeague: true,
      category: "front_office",
      limit: 50,
      offset: 0,
    });
    expect(foOnly.items.map((i) => i.id)).toEqual(["art-agu-fo"]);
  });

  it("normalizes MLB transactions and classifies trades vs roster moves", () => {
    const txs = normalizeTransactions([
      {
        id: 101,
        date: "2026-12-28",
        typeDesc: "Trade",
        description: "Tigres del Licey traded RHP Juan Perez to Aguilas Cibaenas.",
        fromTeam: { id: 672 },
        toTeam: { id: 667 },
      },
      {
        id: 102,
        date: "2026-12-27",
        typeDesc: "Assigned",
        description: "RF Edward Olivares assigned to Tigres del Licey.",
        toTeam: { id: 672 },
      },
    ]);
    expect(txs).toHaveLength(2);
    expect(txs[0].category).toBe("trade");
    expect(txs[0].teamIds).toEqual([667, 672]);
    expect(txs[1].category).toBe("roster");
    expect(txs[1].teamIds).toEqual([672]);
  });
});

describe("GET /api/news route", () => {
  const mockNewsFetch = async (url: string): Promise<Response> => {
    if (url.includes("statsapi.mlb.com")) {
      return new Response(
        JSON.stringify({
          transactions: [
            {
              id: 953374,
              date: "2026-12-27",
              typeDesc: "Assigned",
              description: "RF Edward Olivares assigned to Tigres del Licey.",
              toTeam: { id: 672 },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (url.includes("diariolibre.com")) {
      return new Response(
        `<rss version="2.0"><channel>
          <item>
            <title>LIDOM anuncia medidas para el Round Robin</title>
            <link>https://www.diariolibre.com/deportes/lidom-medidas/1</link>
            <description><![CDATA[<p>La liga dominicana fija reglas del Round Robin.</p>]]></description>
            <pubDate>Mon, 28 Dec 2026 10:00:00 GMT</pubDate>
          </item>
          <item>
            <title>NBA: partido de anoche</title>
            <link>https://www.diariolibre.com/deportes/nba/2</link>
            <description>Baloncesto NBA</description>
            <pubDate>Mon, 28 Dec 2026 09:00:00 GMT</pubDate>
          </item>
        </channel></rss>`,
        { status: 200, headers: { "Content-Type": "application/xml" } },
      );
    }
    return new Response("<rss version=\"2.0\"><channel></channel></rss>", {
      status: 200,
      headers: { "Content-Type": "application/xml" },
    });
  };

  it("returns merged items, supports filters, pagination, validation, and CORS", async () => {
    const env = testEnv();
    const reqAll = new Request("https://lidom-api.ourhootshouse.workers.dev/api/news");
    const resAll = applyCorsHeaders(await handleApi(reqAll, env, { newsFetch: mockNewsFetch }), reqAll);
    expect(resAll.status).toBe(200);
    expect(resAll.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const bodyAll = (await resAll.json()) as { items: NewsItem[]; nextCursor: string | null; total: number };
    expect(bodyAll.total).toBe(2);
    expect(bodyAll.items.map((i) => i.kind)).toEqual(["article", "transaction"]);

    // team=672 with includeLeague=0 excludes the league article
    const resTeamOnly = await handleApi(
      new Request("https://lidom-api.ourhootshouse.workers.dev/api/news?team=672&includeLeague=0"),
      env,
      { newsFetch: mockNewsFetch },
    );
    const bodyTeamOnly = (await resTeamOnly.json()) as { items: NewsItem[]; total: number };
    expect(bodyTeamOnly.total).toBe(1);
    expect(bodyTeamOnly.items[0].id).toBe("tx-953374");

    // league=1 returns only league items
    const resLeague = await handleApi(
      new Request("https://lidom-api.ourhootshouse.workers.dev/api/news?league=1"),
      env,
      { newsFetch: mockNewsFetch },
    );
    const bodyLeague = (await resLeague.json()) as { items: NewsItem[]; total: number };
    expect(bodyLeague.total).toBe(1);
    expect(bodyLeague.items[0].isLeague).toBe(true);

    // pagination
    const resPage1 = await handleApi(
      new Request("https://lidom-api.ourhootshouse.workers.dev/api/news?limit=1"),
      env,
      { newsFetch: mockNewsFetch },
    );
    const bodyPage1 = (await resPage1.json()) as { items: NewsItem[]; nextCursor: string | null };
    expect(bodyPage1.items).toHaveLength(1);
    expect(bodyPage1.nextCursor).toBe("1");

    // validation errors
    const resBadTeam = await handleApi(
      new Request("https://lidom-api.ourhootshouse.workers.dev/api/news?team=999"),
      env,
      { newsFetch: mockNewsFetch },
    );
    expect(resBadTeam.status).toBe(400);

    const resBadCat = await handleApi(
      new Request("https://lidom-api.ourhootshouse.workers.dev/api/news?category=bogus"),
      env,
      { newsFetch: mockNewsFetch },
    );
    expect(resBadCat.status).toBe(400);
  });
});

describe("RSS parser resilience", () => {
  it("handles adversarial unclosed-tag input in linear time", () => {
    const n = 200000;
    const inputs = [
      "<script ".repeat(n),
      "<style ".repeat(n),
      "<![CDATA[".repeat(n),
      "<a ".repeat(n),
    ];
    const start = performance.now();
    for (const input of inputs) stripHtml(input);
    parseRssXml("<item>".repeat(n), "S");
    parseRssXml("<item>" + "<title ".repeat(n) + "</item>", "S");
    parseRssXml("<item><title>x</title>" + "<media:content ".repeat(n) + ' url="' + "</item>", "S");
    const elapsed = performance.now() - start;
    // The previous regex parser took >20s on a single one of these inputs.
    expect(elapsed).toBeLessThan(3000);
  });

  it("keeps index alignment when text contains length-changing lowercase characters", () => {
    const xml = "<item><TITLE>İstanbul LIDOM İ</TITLE><link>https://example.com/i</link></item>";
    const items = parseRssXml(xml, "S");
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("İstanbul LIDOM İ");
    expect(items[0].url).toBe("https://example.com/i");
  });

  it("caps the number of parsed items", () => {
    const xml = "<item><title>LIDOM</title></item>".repeat(500);
    expect(parseRssXml(xml, "S").length).toBeLessThanOrEqual(200);
  });
});
