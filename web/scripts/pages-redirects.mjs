import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Runs after the Vite build lands in docs/. It
//  1. copies the built site (the real app) to web-dist/ for the pelota-web Worker, and
//  2. replaces docs/ with static redirect pages that send GitHub Pages visitors to
//     https://pelotadominicanainvernal.com, keeping the path, query and hash.
// privacy.html and support.html are authored in web/public/ and end up in web-dist/.

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const docs = join(root, "docs");
const dist = join(root, "web-dist");
const keep = new Set(["github-workflows", ".nojekyll"]);

const NEW_ORIGIN = "https://pelotadominicanainvernal.com";
const OLD_PREFIX = "/lidom-live";

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
for (const name of readdirSync(docs)) {
  if (keep.has(name)) continue;
  cpSync(join(docs, name), join(dist, name), { recursive: true });
}

function page(canonicalPath) {
  const canonical = canonicalPath === null ? "" : `<link rel="canonical" href="${NEW_ORIGIN}${canonicalPath}">\n`;
  const fallback = `${NEW_ORIGIN}${canonicalPath ?? "/"}`;
  const label = fallback.replace("https://", "");
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Pelota Dominicana Invernal</title>
${canonical}<script>
(function () {
  var ORIGIN = "${NEW_ORIGIN}";
  var PREFIX = "${OLD_PREFIX}";
  var path = window.location.pathname || "/";
  if (path === PREFIX) {
    path = "/";
  } else if (path.indexOf(PREFIX + "/") === 0) {
    path = path.slice(PREFIX.length);
  } else {
    path = "/";
  }
  // Only ever a path on the new origin: collapse leading slashes/backslashes and drop backslashes.
  var BS = String.fromCharCode(92);
  while (path.charAt(0) === "/" || path.charAt(0) === BS) path = path.slice(1);
  path = "/" + path.split(BS).join("");
  if (path === "/index.html") path = "/";
  window.location.replace(ORIGIN + path + window.location.search + window.location.hash);
})();
</script>
<noscript><meta http-equiv="refresh" content="0; url=${fallback}"></noscript>
</head>
<body>
<p>Nos mudamos a <a href="${fallback}">${label}</a>. / We moved to <a href="${fallback}">${label}</a>.</p>
</body>
</html>
`;
}

for (const name of readdirSync(docs)) {
  if (keep.has(name)) continue;
  rmSync(join(docs, name), { recursive: true, force: true });
}

writeFileSync(join(docs, ".nojekyll"), "\n");
writeFileSync(join(docs, "index.html"), page("/"));
writeFileSync(join(docs, "privacy.html"), page("/privacy.html"));
writeFileSync(join(docs, "support.html"), page("/support.html"));
writeFileSync(join(docs, "404.html"), page(null));
for (const name of ["ads.txt", "app-ads.txt"]) {
  const src = join(dist, name);
  if (existsSync(src)) cpSync(src, join(docs, name));
}

for (const rel of ["index.html", "privacy.html", "support.html", "assets", "ads.txt", "app-ads.txt"]) {
  if (!existsSync(join(dist, rel))) throw new Error(`Missing web-dist/${rel}`);
}
console.log("Worker site copied to web-dist/. docs/ now holds GitHub Pages redirects to " + NEW_ORIGIN);
