// Usage: npm run build-sd-diagrams [-- --strict]
// Loads specs/<chapterId>.ts, validates, writes public/sd-diagrams/<id>.svg and src/data/systemsDesignDiagrams.json.
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chapters } from "../../src/data/systemsDesign.ts";
import { renderDiagram } from "./render.ts";
import type { ChapterSpecs } from "./types.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const specsDir = join(root, "scripts", "sd-diagrams", "specs");
const outDir = join(root, "public", "sd-diagrams");
const manifestPath = join(root, "src", "data", "systemsDesignDiagrams.json");
const strict = process.argv.includes("--strict");

const errors: string[] = [];
const manifest: Record<string, { src: string; caption: string }> = {};
const svgs = new Map<string, string>();
const known = new Map(chapters.flatMap((c) => c.sections.map((s) => [s.id, c.id] as const)));

for (const chapter of chapters) {
  const file = join(specsDir, `${chapter.id}.ts`);
  if (!existsSync(file)) continue;
  const specs = ((await import(pathToFileURL(file).href)) as { default: ChapterSpecs }).default;
  for (const [id, spec] of Object.entries(specs)) {
    const where = `${chapter.id}.ts [${id}]`;
    if (!known.has(id)) {
      errors.push(`${where}: no section with this id in systemsDesign.ts`);
      continue;
    }
    if (known.get(id) !== chapter.id) {
      errors.push(`${where}: section belongs to chapter "${known.get(id)}", not "${chapter.id}"`);
      continue;
    }
    try {
      svgs.set(id, renderDiagram(spec));
      manifest[id] = { src: `/sd-diagrams/${id}.svg`, caption: spec.caption };
    } catch (err) {
      errors.push(`${where}: ${(err as Error).message}`);
    }
  }
}

const missing = [...known.keys()].filter((id) => !(id in manifest));
if (missing.length > 0 && errors.length === 0) {
  const msg = `${missing.length} of ${known.size} sections have no spec yet: ${missing.join(", ")}`;
  if (strict) errors.push(msg);
  else console.warn(`warning: ${msg}`);
}

if (errors.length > 0) {
  console.error(errors.map((e) => `error: ${e}`).join("\n"));
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) if (f.endsWith(".svg") && !svgs.has(f.slice(0, -4))) rmSync(join(outDir, f));
for (const [id, svg] of svgs) writeFileSync(join(outDir, `${id}.svg`), svg);
const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(manifestPath, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`wrote ${svgs.size} diagrams`);
