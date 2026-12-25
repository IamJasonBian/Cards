// Usage: npm run preview-sd-diagrams
// Rasterises public/sd-diagrams/*.svg to .preview/<id>.png plus one contact sheet per chapter.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chapters } from "../../src/data/systemsDesign.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const svgDir = join(root, "public", "sd-diagrams");
const out = join(root, "scripts", "sd-diagrams", ".preview");
const bin = (name: string) => [`/opt/homebrew/bin/${name}`, name].find((p) => p.startsWith("/") ? existsSync(p) : true)!;

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const have = new Set(existsSync(svgDir) ? readdirSync(svgDir).filter((f) => f.endsWith(".svg")).map((f) => f.slice(0, -4)) : []);
if (have.size === 0) {
  console.error("no SVGs in public/sd-diagrams; run npm run build-sd-diagrams first");
  process.exit(1);
}
for (const id of have) {
  execFileSync(bin("rsvg-convert"), ["-z", "1.5", "-b", "#fffdf7", "-o", join(out, `${id}.png`), join(svgDir, `${id}.svg`)]);
}
for (const chapter of chapters) {
  // A section owns <id>.svg, or <id>-1.svg, <id>-2.svg, ... when it has several diagrams.
  const pngs = chapter.sections.flatMap((s) => {
    const stems = have.has(s.id) ? [s.id] : [];
    for (let i = 1; have.has(`${s.id}-${i}`); i++) stems.push(`${s.id}-${i}`);
    return stems.map((stem) => join(out, `${stem}.png`));
  });
  if (pngs.length === 0) continue;
  // montage needs fonts, so build rows of two with +append and stack them with -append.
  const cell = ["-resize", "1000x700", "-background", "#d8d8d8", "-gravity", "center", "-extent", "1032x732"];
  const rows: string[] = [];
  for (let i = 0; i < pngs.length; i += 2) {
    const row = join(out, `_row-${chapter.id}-${i}.png`);
    execFileSync(bin("magick"), [...pngs.slice(i, i + 2), ...cell, "+append", row]);
    rows.push(row);
  }
  execFileSync(bin("magick"), [...rows, "-background", "#d8d8d8", "-append", join(out, `_sheet-${chapter.id}.png`)]);
  for (const row of rows) rmSync(row);
}
console.log(`previews in ${out}`);
