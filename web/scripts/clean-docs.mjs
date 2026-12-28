import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const docs = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "docs");
const keep = new Set(["github-workflows", ".nojekyll"]);

if (!existsSync(docs)) process.exit(0);

for (const name of readdirSync(docs)) {
  if (keep.has(name)) continue;
  const path = join(docs, name);
  rmSync(path, { recursive: true, force: true });
  if (existsSync(path) && statSync(path).isDirectory()) {
    throw new Error(`Failed to clean docs/${name}`);
  }
}
