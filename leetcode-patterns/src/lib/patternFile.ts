// Parser for one-pattern-per-file content under content/patterns/*.md.
//
// Pure string-in / object-out so the same code runs in the browser (via
// import.meta.glob in src/data/patterns.ts) and in Node (scripts/check-patterns.ts,
// which fails the build on a malformed file). See content/patterns/README.md
// for the authoring format.

export type Difficulty = "Easy" | "Medium" | "Hard";

export interface Problem {
  name: string;
  slug: string;
  difficulty: Difficulty;
}

export interface Pattern {
  id: number;
  /** File-derived identifier, e.g. "dfs-on-graph". Stable key for per-user data. */
  slug: string;
  name: string;
  tag: string;
  /** LeetCode topic-tag slugs used to show a synced "solved" count. May be empty. */
  topics: string[];
  problems: Problem[];
  techniques: string[];
  dataStructures: string[];
  code: string;
  runtime: string;
  /** Empty string when the pattern has no separate optimal version. */
  optimalCode: string;
  optimalRuntime: string;
  optimalNote: string;
}

export class PatternFileError extends Error {
  constructor(file: string, message: string) {
    super(`${file}: ${message}`);
    this.name = "PatternFileError";
  }
}

const SECTIONS = ["key problems", "techniques", "structures", "reference", "optimal"] as const;
type SectionName = (typeof SECTIONS)[number];

interface Section {
  items: string[];
  prose: string[];
  complexity: string;
  code: string | null;
}

const FRONTMATTER_KEYS = ["id", "name", "tag", "topics"];
const PROBLEM_RE =
  /^\[(.+)\]\(https:\/\/leetcode\.com\/problems\/([a-z0-9-]+)\/?\) \((Easy|Medium|Hard)\)$/;
const FENCE_RE = /^(`{3,})[\w-]*\s*$/;

function slugFromPath(file: string): string {
  const base = file.split("/").pop() ?? file;
  return base.replace(/\.md$/, "").replace(/^\d+-/, "");
}

export function parsePatternFile(raw: string, file: string): Pattern {
  const fail = (message: string): never => {
    throw new PatternFileError(file, message);
  };
  const lines = raw.replace(/\r\n/g, "\n").split("\n");

  // ---- Frontmatter: single-line `key: value` pairs between two `---` lines.
  if (lines[0] !== "---") fail("must start with a `---` frontmatter block");
  const end = lines.indexOf("---", 1);
  if (end === -1) fail("frontmatter block is not closed with `---`");
  const meta: Record<string, string> = {};
  for (const line of lines.slice(1, end)) {
    if (!line.trim()) continue;
    const m = /^([A-Za-z]+):\s*(.*)$/.exec(line);
    if (!m) fail(`frontmatter line is not \`key: value\`: "${line}"`);
    const [, key, value] = m!;
    if (!FRONTMATTER_KEYS.includes(key)) {
      fail(`unknown frontmatter key "${key}" (allowed: ${FRONTMATTER_KEYS.join(", ")})`);
    }
    meta[key] = value.trim();
  }

  const id = Number(meta.id);
  if (!meta.id || !Number.isInteger(id) || id < 1) fail("frontmatter `id` must be a positive integer");
  if (!meta.name) fail("frontmatter `name` is required");
  if (!meta.tag) fail("frontmatter `tag` is required");
  const topics = (meta.topics ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  for (const t of topics) {
    if (!/^[a-z0-9-]+$/.test(t)) fail(`topic "${t}" must be a LeetCode tag slug like "depth-first-search"`);
  }

  // ---- Body: `## Heading` sections; fenced code is opaque (may contain `##`).
  const sections = new Map<SectionName, Section>();
  let current: Section | null = null;
  let currentName = "";
  let fence: string | null = null;
  let codeLines: string[] = [];

  for (const line of lines.slice(end + 1)) {
    if (fence) {
      if (line.trimEnd() === fence) {
        if (current!.code !== null) fail(`section "${currentName}" has more than one code block`);
        current!.code = codeLines.join("\n");
        fence = null;
        codeLines = [];
      } else {
        codeLines.push(line);
      }
      continue;
    }
    const heading = /^##\s+(.+?)\s*$/.exec(line);
    if (heading) {
      const name = heading[1].toLowerCase() as SectionName;
      if (!SECTIONS.includes(name)) {
        fail(`unknown section "## ${heading[1]}" (allowed: ${SECTIONS.join(", ")})`);
      }
      if (sections.has(name)) fail(`section "## ${heading[1]}" appears twice`);
      current = { items: [], prose: [], complexity: "", code: null };
      currentName = heading[1];
      sections.set(name, current);
      continue;
    }
    if (!line.trim()) continue;
    if (!current) fail(`text before the first section: "${line}"`);
    const open = FENCE_RE.exec(line);
    if (open) {
      fence = open[1];
      continue;
    }
    const complexity = /^Complexity:\s*(.+)$/.exec(line);
    if (complexity) {
      current!.complexity = complexity[1].trim();
    } else if (line.startsWith("- ")) {
      current!.items.push(line.slice(2).trim());
    } else {
      current!.prose.push(line.trim());
    }
  }
  if (fence) fail(`code block in section "${currentName}" is never closed`);

  const section = (name: SectionName): Section =>
    sections.get(name) ?? { items: [], prose: [], complexity: "", code: null };

  const problems: Problem[] = section("key problems").items.map((item) => {
    const m = PROBLEM_RE.exec(item);
    if (!m) {
      fail(
        `key problem "${item}" must look like ` +
          "`- [Two Sum](https://leetcode.com/problems/two-sum/) (Easy)`"
      );
    }
    return { name: m![1], slug: m![2], difficulty: m![3] as Difficulty };
  });
  if (problems.length === 0) fail("`## Key problems` needs at least one problem");
  const seen = new Set<string>();
  for (const p of problems) {
    if (seen.has(p.slug)) fail(`key problem "${p.slug}" is listed twice`);
    seen.add(p.slug);
  }

  const reference = section("reference");
  if (!reference.code || !reference.code.trim()) fail("`## Reference` needs a code block");
  const optimal = section("optimal");

  return {
    id,
    slug: slugFromPath(file),
    name: meta.name,
    tag: meta.tag,
    topics,
    problems,
    techniques: section("techniques").items,
    dataStructures: section("structures").items,
    code: reference.code!,
    runtime: reference.complexity,
    optimalCode: optimal.code ?? "",
    optimalRuntime: optimal.complexity,
    optimalNote: optimal.prose.join("\n"),
  };
}

/** Parse every file, enforce cross-file rules, and return patterns ordered by id. */
export function loadPatterns(files: Record<string, string>): Pattern[] {
  const byId = new Map<number, string>();
  const bySlug = new Map<string, string>();
  const patterns = Object.entries(files)
    .filter(([file]) => !/(^|\/)README\.md$/i.test(file))
    .map(([file, raw]) => {
      const pattern = parsePatternFile(raw, file);
      const sameId = byId.get(pattern.id);
      if (sameId) throw new PatternFileError(file, `id ${pattern.id} is already used by ${sameId}`);
      const sameSlug = bySlug.get(pattern.slug);
      if (sameSlug) throw new PatternFileError(file, `file name clashes with ${sameSlug}`);
      byId.set(pattern.id, file);
      bySlug.set(pattern.slug, file);
      return pattern;
    });
  return patterns.sort((a, b) => a.id - b.id);
}
