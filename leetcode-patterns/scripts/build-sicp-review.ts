// Builds src/data/sicpReview.json: per-section exercises and declared
// functions of SICP JS, with 1-based viewer pages for the Theory reader.
//
//   npm run build-sicp-review -- /path/to/sicpjs.pdf
//
// Needs `pdftotext` (poppler). The PDF is not committed (book copy).
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

interface Item {
  kind: "exercise" | "function";
  label: string;
  page: number;
}
interface Section {
  id: string;
  title: string;
  page: number;
  items: Item[];
}

const pdf = process.argv[2];
if (!pdf) throw new Error("usage: build-sicp-review <sicpjs.pdf>");

const text = execFileSync("pdftotext", ["-layout", pdf, "-"], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});

// A heading has one space after its number and a capitalized title; running
// headers pad with spaces, and wrapped prose ("1.1.7 and ...") is lowercase.
const HEADING = /^([1-5]\.\d(?:\.\d)?) ([A-Z]\S*(?: \S+)*)$/;
const EXERCISE = /^Exercise (\d+\.\d+)$/;
const FUNCTION = /^function (\w+)\s*\(/;

const sections: Section[] = [];
let current: Section | undefined;
const seen = new Set<string>();

text.split("\f").forEach((pageText, i) => {
  const page = i + 1;
  const lines = pageText.split("\n");
  lines.forEach((line, n) => {
    const h = HEADING.exec(line);
    if (h) {
      current = { id: h[1], title: h[2], page, items: [] };
      sections.push(current);
      seen.clear();
      return;
    }
    if (!current) return;
    const ex = EXERCISE.exec(line);
    if (ex) {
      current.items.push({ kind: "exercise", label: `Exercise ${ex[1]}`, page });
      return;
    }
    const fn = FUNCTION.exec(line);
    if (fn && !seen.has(fn[1])) {
      seen.add(fn[1]);
      // Parameter lists can wrap; join lines until the closing paren.
      let sig = line;
      for (let k = n + 1; !sig.includes(")") && k < n + 4 && k < lines.length; k++) {
        sig += " " + lines[k].trim();
      }
      const params = sig.slice(sig.indexOf("(") + 1, sig.indexOf(")")).replace(/\s+/g, " ");
      current.items.push({ kind: "function", label: `${fn[1]}(${params})`, page });
    }
  });
});

const out = fileURLToPath(new URL("../src/data/sicpReview.json", import.meta.url));
writeFileSync(out, JSON.stringify(sections.filter((s) => s.items.length > 0)) + "\n");

const count = (kind: Item["kind"]) =>
  sections.reduce((a, s) => a + s.items.filter((it) => it.kind === kind).length, 0);
console.log(
  `${sections.length} sections, ${count("exercise")} exercises, ${count("function")} functions -> ${out}`
);
