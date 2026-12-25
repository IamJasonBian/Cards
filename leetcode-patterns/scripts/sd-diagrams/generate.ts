// Usage: npm run build-sd-diagrams [-- --strict]
// Loads specs/<chapterId>.ts, validates, writes public/sd-diagrams/<id>.svg (or <id>-<n>.svg when a section has
// several diagrams) and src/data/systemsDesignDiagrams.json.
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
type Entry = { src: string; caption: string };
const manifest: Record<string, Entry | Entry[]> = {};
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
    const list = Array.isArray(spec) ? spec : [spec];
    const entries: Entry[] = [];
    list.forEach((one, i) => {
      const stem = Array.isArray(spec) ? `${id}-${i + 1}` : id;
      try {
        svgs.set(stem, renderDiagram(one));
        entries.push({ src: `/sd-diagrams/${stem}.svg`, caption: one.caption });
      } catch (err) {
        errors.push(`${where}${Array.isArray(spec) ? ` #${i + 1}` : ""}: ${(err as Error).message}`);
      }
    });
    if (entries.length === list.length && entries.length > 0) manifest[id] = Array.isArray(spec) ? entries : entries[0];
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
for (const [stem, svg] of svgs) writeFileSync(join(outDir, `${stem}.svg`), svg);
const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(manifestPath, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`wrote ${svgs.size} diagrams`);
