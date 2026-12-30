import { describe, expect, it, vi } from "vitest";
import { cachedJson } from "../src/cache";
import { decodeHtmlEntities, loadCachedNews, type NewsFetch } from "../src/news";
import { handleApi } from "../src/routes";
import type { NewsItem, NewsResponse } from "../src/types";
import { testEnv } from "./helpers";

const emptyFetch: NewsFetch = async (url) => {
  if (url.includes("statsapi.mlb.com")) return Response.json({ transactions: [] });
  return new Response("<rss><channel></channel></rss>");
};

function cachedItem(overrides: Partial<NewsItem> = {}): NewsItem {
  return {
    id: "art-cached",
    kind: "article",
    title: "LIDOM",
    snippet: "",
    source: "Diario Libre",
    url: "https://example.com/news?a=1&amp;b=2",
    publishedAt: "2026-12-29T12:00:00.000Z",
    teamIds: [],
    isLeague: true,
    category: "league",
    imageUrl: null,
    ...overrides,
  };
}

async function getNews(env: ReturnType<typeof testEnv>, newsFetch: NewsFetch): Promise<NewsResponse> {
  const res = await handleApi(
    new Request("https://lidom-api.ourhootshouse.workers.dev/api/news"),
    env,
    { newsFetch },
  );
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("application/json");
  return (await res.json()) as NewsResponse;
}

describe("news entity decoding", () => {
  it("decodes decimal, hexadecimal and common named entities in one pass", () => {
    expect(decodeHtmlEntities("54&#37; &#8217; &#x25; &#X2019; &#128512;")).toBe("54% ’ % ’ 😀");
    expect(
      decodeHtmlEntities("&amp; &quot;Q&quot; &apos;A&apos; &QUOT;B&QUOT; &nbsp;&aacute;&Ntilde;&copy;&frac12;&hellip;"),
    ).toBe("& \"Q\" 'A' \"B\"  áÑ©½…");
    expect(decodeHtmlEntities("&#147;&#150;&#148;")).toBe("“–”");
    expect(decodeHtmlEntities("&amp;amp; &amp;#37; &#38;lt;")).toBe("&amp; &#37; &lt;");
  });

  it("leaves unknown, inherited, invalid and control-character entities unchanged", () => {
    const input = [
      "&unknown;", "&constructor;", "&toString;", "&__proto__;", "&hasOwnProperty;",
      "&#0;", "&#x0;", "&#8;", "&#x1B;", "&#x7F;", "&#xD800;", "&#57343;",
      "&#1114112;", "&#x110000;", "&#999999999999999999999;", "R&D", "&#37",
    ].join(" ");
    expect(decodeHtmlEntities(input)).toBe(input);
  });

  it("decodes titles, summaries and sources from feeds without changing URLs", async () => {
    const env = testEnv();
    const newsFetch: NewsFetch = async (url) => {
      if (url.includes("statsapi.mlb.com")) {
        return Response.json({
          transactions: [{
            id: 1,
            date: "2026-12-28",
            typeDesc: "Assigned",
            description: "LIDOM transaction &quot;A&#8221; &amp; B",
            toTeam: { id: 672 },
          }],
        });
      }
      if (url.includes("diariolibre.com")) {
        return new Response("<rss><channel><item>" +
          "<title>El 54 &#38;#37; de planteles en Lidom ha pasado por las Grandes Ligas</title>" +
          "<link>https://www.diariolibre.com/deportes/54/?a=1&amp;b=2</link>" +
          "<description><![CDATA[&amp;quot;LIDOM&amp;quot;&amp;nbsp;&#38;#8217;s &#38;#x41; &amp;amp; more]]></description>" +
          "<pubDate>Tue, 29 Dec 2026 10:00:00 GMT</pubDate>" +
          "</item></channel></rss>");
      }
      if (url.includes("bing.com") && url.includes("LIDOM%20beisbol")) {
        return new Response("<rss><channel><item>" +
          "<title><![CDATA[Tigres del Licey &amp;#x25;noticia]]></title>" +
          "<link>https://example.com/licey</link>" +
          "<description><![CDATA[LIDOM &amp;aacute;rbitro]]></description>" +
          "<News:Source><![CDATA[Diario &amp;amp; Deportes &amp;#8217;]]></News:Source>" +
          "<pubDate>Tue, 29 Dec 2026 09:00:00 GMT</pubDate>" +
          "</item></channel></rss>");
      }
      return emptyFetch(url);
    };

    const first = await getNews(env, newsFetch);
    const byTitle = (prefix: string) => first.items.find((i) => i.title.startsWith(prefix));
    const pct = byTitle("El 54");
    expect(pct?.title).toBe("El 54 % de planteles en Lidom ha pasado por las Grandes Ligas");
    expect(pct?.snippet).toBe('"LIDOM" ’s A & more');
    expect(pct?.url).toBe("https://www.diariolibre.com/deportes/54/?a=1&b=2");

    const licey = byTitle("Tigres");
    expect(licey?.title).toBe("Tigres del Licey %noticia");
    expect(licey?.snippet).toBe("LIDOM árbitro");
    expect(licey?.source).toBe("Diario & Deportes ’");
    expect(byTitle("LIDOM transaction")?.title).toBe('LIDOM transaction "A” & B');

    // Cached items are decoded once per response, and the cached copy is not rewritten.
    const neverFetch = vi.fn(emptyFetch);
    expect(await getNews(env, neverFetch)).toEqual(first);
    expect(neverFetch).not.toHaveBeenCalled();
  });

  it("decodes previously cached items exactly once and keeps markup as plain text", async () => {
    const env = testEnv();
    const item = cachedItem({
      title: "LIDOM &lt;img src=x onerror=&quot;alert(1)&quot;&gt; &#60;b&#62;",
      snippet: "&amp;lt;script&amp;gt; &amp;#37;",
      source: "&quot;Fuente&quot;&nbsp;&amp;&nbsp;Más",
    });
    const tx = cachedItem({
      id: "tx-1",
      kind: "transaction",
      title: "Transaction &#x22;one&#x22;",
      source: "MLB &amp; LIDOM",
      url: null,
    });
    await cachedJson(env.DB, "news:rss:v1", 900, async () => [item]);
    await cachedJson(env.DB, "news:tx:2026-12-29", 900, async () => [tx]);

    const loaded = await loadCachedNews(env, "2026-12-29", emptyFetch);
    const article = loaded.items.find((i) => i.id === item.id)!;
    expect(article.title).toBe('LIDOM <img src=x onerror="alert(1)"> <b>');
    expect(article.snippet).toBe("&lt;script&gt; &#37;");
    expect(article.source).toBe('"Fuente" & Más');
    expect(article.url).toBe(item.url);
    expect(loaded.items.find((i) => i.id === "tx-1")).toMatchObject({
      title: 'Transaction "one"',
      source: "MLB & LIDOM",
    });

    const api = await getNews(env, emptyFetch);
    expect(api.items.find((i) => i.id === item.id)).toEqual(article);
    expect(api.items.find((i) => i.id === item.id)).toEqual((await getNews(env, emptyFetch)).items.find((i) => i.id === item.id));
  });
});
