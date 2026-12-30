// pelota-web: serves the Pelota Dominicana Invernal web app on pelotadominicanainvernal.com
// and 301-redirects the www and .app hostnames to the apex, keeping path and query.

interface Env {
  ASSETS: Fetcher;
}

const CANONICAL_HOST = "pelotadominicanainvernal.com";
const REDIRECT_HOSTS = new Set([
  "www.pelotadominicanainvernal.com",
  "pelotadominicanainvernal.app",
  "www.pelotadominicanainvernal.app",
]);

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Strict-Transport-Security": "max-age=31536000",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();

    if (REDIRECT_HOSTS.has(host) || (host === CANONICAL_HOST && url.protocol === "http:")) {
      // Fixed destination origin; only the path and query come from the request.
      const target = new URL("https://" + CANONICAL_HOST + "/");
      // A URL pathname always starts with a single "/", so this stays on the canonical host.
      target.pathname = "/" + url.pathname.replace(/^\/+/, "");
      target.search = url.search;
      return new Response(null, {
        status: 301,
        headers: { Location: target.toString(), "Cache-Control": "public, max-age=3600", ...SECURITY_HEADERS },
      });
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD", ...SECURITY_HEADERS } });
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResponse.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
    if (url.pathname === "/ads.txt" || url.pathname === "/app-ads.txt") {
      headers.set("Content-Type", "text/plain; charset=utf-8");
    }
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  },
};
