// pelota-web: serves the Pelota Dominicana Invernal web app on pelotadominicanainvernal.com
// and 301-redirects the www and .app hostnames to the apex, keeping path and query.
// HTML responses get a fresh CSP nonce per request, stamped on every <script> tag.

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

// Strict CSP compatible with Google AdSense (nonce + strict-dynamic), plus the API and Turnstile.
// Host allowlists in script-src are ignored by browsers that support strict-dynamic; they remain as a
// fallback for older browsers. Scripts loaded by a nonce-approved script are trusted via strict-dynamic.
function contentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'nonce-${nonce}' 'strict-dynamic' 'unsafe-inline' https: http:`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://lidom-api.ourhootshouse.workers.dev https://challenges.cloudflare.com https://cloudflareinsights.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.googleadservices.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com",
    "frame-src https://challenges.cloudflare.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com",
    "media-src 'self' blob: data:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

class ScriptNonce {
  constructor(private readonly nonce: string) {}
  element(element: Element): void {
    element.setAttribute("nonce", this.nonce);
  }
}

// Drop any static CSP <meta> so it cannot conflict with (or be stricter than) the header policy.
class RemoveMetaCsp {
  element(element: Element): void {
    const equiv = element.getAttribute("http-equiv");
    if (equiv && equiv.trim().toLowerCase() === "content-security-policy") element.remove();
  }
}

function isHtml(response: Response): boolean {
  return (response.headers.get("Content-Type") ?? "").toLowerCase().includes("text/html");
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();

    if (REDIRECT_HOSTS.has(host) || (host === CANONICAL_HOST && url.protocol === "http:")) {
      // Fixed destination origin; only the path and query come from the request.
      const target = new URL("https://" + CANONICAL_HOST + "/");
      // A URL pathname always starts with a single "/", so this stays on the canonical host.
      target.pathname = "/" + url.pathname.replace(/^\/+/g, "");
      target.search = url.search;
      return new Response(null, {
        status: 301,
        headers: { Location: target.toString(), "Cache-Control": "public, max-age=3600", ...SECURITY_HEADERS },
      });
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD", ...SECURITY_HEADERS } });
    }

    // Never forward validators: a 304 from the asset store would pair a fresh nonce header with a cached body.
    const assetRequest = new Request(request);
    assetRequest.headers.delete("If-None-Match");
    assetRequest.headers.delete("If-Modified-Since");
    const assetResponse = await env.ASSETS.fetch(assetRequest);
    const headers = new Headers(assetResponse.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
    if (url.pathname === "/ads.txt" || url.pathname === "/app-ads.txt") {
      headers.set("Content-Type", "text/plain; charset=utf-8");
    } else if (url.pathname === "/sitemap.xml") {
      headers.set("Content-Type", "application/xml; charset=utf-8");
    } else if (url.pathname === "/robots.txt") {
      headers.set("Content-Type", "text/plain; charset=utf-8");
    }

    if (isHtml(assetResponse)) {
      const nonce = createNonce();
      headers.set("Content-Security-Policy", contentSecurityPolicy(nonce));
      // A nonce must never be reused, so HTML must not be stored by browsers or shared caches.
      headers.set("Cache-Control", "no-store");
      const transformed = new HTMLRewriter()
        .on("script", new ScriptNonce(nonce))
        .on("meta[http-equiv]", new RemoveMetaCsp())
        .transform(new Response(assetResponse.body, { status: assetResponse.status, headers }));
      return new Response(request.method === "HEAD" ? null : transformed.body, {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers,
      });
    }

    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  },
};
