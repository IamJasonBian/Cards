// Validates content/patterns/*.md with the same parser the app uses and fails
// the build on the first malformed file. Run via `npm run check-patterns`
// (also the first step of `npm run build`).
//
// Also exports loadPatternsFromDisk() for other build scripts, which cannot
// import src/data/patterns.ts (it relies on Vite's import.meta.glob).

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadPatterns, type Pattern } from "../src/lib/patternFile.ts";

const CONTENT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "content", "patterns");

export function loadPatternsFromDisk(): Pattern[] {
  const files: Record<string, string> = {};
  for (const name of readdirSync(CONTENT_DIR).sort()) {
    if (!name.endsWith(".md")) continue;
    files[`content/patterns/${name}`] = readFileSync(join(CONTENT_DIR, name), "utf8");
  }
  return loadPatterns(files);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const patterns = loadPatternsFromDisk();
    const problems = patterns.reduce((n, p) => n + p.problems.length, 0);
    console.log(`check-patterns: ${patterns.length} patterns, ${problems} key problems OK`);
  } catch (err) {
    console.error(`check-patterns: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
