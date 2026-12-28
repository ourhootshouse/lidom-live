import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const docs = join(root, "docs");
const keep = new Set(["github-workflows", ".nojekyll"]);

if (!existsSync(docs)) mkdirSync(docs, { recursive: true });

copyFileSync(join(root, "web", "public", ".nojekyll"), join(docs, ".nojekyll"));

const required = [
  "index.html",
  "favicon.png",
  "apple-touch-icon.png",
  "app-icon.png",
  "teams/team-667.png",
  "teams/team-668.png",
  "teams/team-669.png",
  "teams/team-670.png",
  "teams/team-671.png",
  "teams/team-672.png",
];

for (const rel of required) {
  const path = join(docs, rel);
  if (!existsSync(path) || !statSync(path).isFile()) {
    throw new Error(`Missing GitHub Pages asset: docs/${rel}`);
  }
}

const assetsDir = join(docs, "assets");
if (!existsSync(assetsDir) || readdirSync(assetsDir).length === 0) {
  throw new Error("Missing docs/assets build output");
}

console.log("GitHub Pages build verified in docs/");
console.log("Preserved:", [...keep].join(", "));
