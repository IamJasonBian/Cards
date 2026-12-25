# Systems Design diagrams (AI)

Each Systems Design section can carry one original diagram, or a short list of them, shown on the page in a collapsed "Diagrams (AI)" row. You write a small spec as data; `generate.ts` turns it into a static SVG with consistent style. You never touch pixels.

Worked examples: `specs/core-concepts.ts` (`caching`) and `specs/key-technologies.ts` (`queue`). Copy their shape.

## Fences

- Edit only your chapter's file: `specs/<chapterId>.ts`. Do not edit the generator, types, page, or another chapter's spec. If the DSL cannot express something, work around it and say so in your report.
- Draw from general knowledge of the topic. Never read anything under a `leetcode-cards-context/` directory and never fetch hellointerview.com. The diagrams must be original.
- Do not commit generated files (`public/sd-diagrams/*.svg`, `src/data/systemsDesignDiagrams.json`). The parent regenerates them after merging. Commit only your spec file.

## Spec file

```ts
import type { ChapterSpecs } from "../types.ts";
const specs: ChapterSpecs = { "<sectionId>": { title, caption, nodes, edges, groups } };
export default specs;
```

A section that covers several mechanisms (a problem breakdown's deep dives, say) can map to an array of specs in reading order: `"<sectionId>": [spec1, spec2]`. They are written as `<sectionId>-1.svg`, `<sectionId>-2.svg`, ... and the manifest entry becomes a list. Start each caption with the sub-topic it belongs to, since the row shows them one under another.

Section ids are the `id` fields in `src/data/systemsDesign.ts`. A spec for an id outside your chapter is an error.

## DSL

```ts
type Shape = "box" | "db" | "queue" | "actor" | "cloud" | "note" | "list";
interface NodeSpec { id; label; sub?; shape?; col; row; w?; h?; tone?; lines? }
interface EdgeSpec { from; to; label?; dashed?; both?; step? }
interface GroupSpec { label; nodes: string[] }
interface DiagramSpec { title; caption; nodes; edges; groups? }
```

Nodes
- `id` unique within the diagram. `label` is the bold name, `sub` an optional one-line gloss.
- `shape`: `box` (default; service or component), `db` (datastore), `queue` (queue or stream), `actor` (user or client), `cloud` (external system or the internet), `note` (dashed sticky for a rule or caveat; connect it to what it explains with a dashed edge), `list` (a mini table: `label` is the header and `lines` holds up to 6 short rows such as `"L1 cache hit: 1 ns"`; use for "numbers to know" style content).
- `col`, `row`: grid cell of the top-left corner, starting at 0. Fractions are allowed (`row: 0.5` centres a node between two rows).
- `w`, `h`: span in cells, default 1. A 1x1 node is 160x80 px; each extra cell adds 264 px across or 128 px down. Give a node more cells when its text needs room, or a `list` needs rows.
- `tone`: `idle` (default), `active` (hatched, heavy outline: the thing the diagram is about, use on one or two nodes), `done` (solid ink), `dim` (dashed gray: optional or failure path).

Edges
- Straight lines between node borders, routed around other nodes automatically (a bend appears if a straight line would cross a node). Arrowhead at `to`; `both` adds one at `from`.
- `label`: at most 24 chars. `dashed`: async, optional or control-plane flow. `step`: integer 1 to 9, a numbered badge near the source showing order.
- A pair with edges in both directions is drawn as two parallel lines; list each direction as its own edge, or use `both`.
- One edge per ordered pair.

Groups
- A dashed boundary with a caps label around the listed nodes (a region, a tier, a service boundary). Its bounds are the member nodes' bounding box plus padding, so no non-member may sit inside that box. Leave one empty cell of room around groups.

Grid and gaps
- Leave a full empty column or row only when you need room; adjacent cells already have a 104 px horizontal and 48 px vertical corridor for edges. Labels on edges between side-by-side nodes must fit that corridor: keep them short (about 12 characters on one line, up to 24 as two lines) or the generator fails.
- Whole diagram: aim for at most 4 columns by 3 rows (about 1060x420 px).

## Style rules for a good diagram

- Teach one idea at a glance: show the mechanism (what talks to what, in what order, what is stored where), not a decorated outline of the section.
- 6 to 12 nodes. Fewer than 6 usually says too little; more than 12 is unreadable.
- Label every arrow with the verb or payload ("publish", "GET item", "miss: read"). Use `step` when order matters.
- Use `active` on the focus node, `dim` for failure or optional paths, `note` for one or two rules of thumb, a group when a boundary teaches something (cache tier, consumer group, availability zone).
- Label at most 28 chars; `sub` at most 40; `title` at most 60; `caption` is one or two sentences (max 240 chars) saying what to take away.
- Plain ASCII punctuation. No em dashes.

## Generate and preview

From `leetcode-patterns/`:

```
npm run build-sd-diagrams            # validate, write SVGs + manifest; lists sections with no spec yet
npm run build-sd-diagrams -- --strict   # missing specs become an error
npm run preview-sd-diagrams          # PNG per diagram plus _sheet-<chapterId>.png in scripts/sd-diagrams/.preview/ (gitignored)
```

Open the PNGs with the image-reading tool and fix what looks wrong (crowded labels, edges bending oddly, text too small) before you finish. The generator accepts anything that fits, so only your eyes check that it reads well.

## What the validator rejects (exit code 1, message names the spec and node/edge)

- a section id not in `systemsDesign.ts`, or one from another chapter
- an empty caption, an over-long caption, title, label, sub or edge label
- duplicate node ids; an edge or group naming an unknown node; a duplicate or self edge; a `step` outside 1 to 9
- nodes whose grid cells overlap
- text that cannot fit its node (shorten it or raise `w`/`h`); a `list` without `lines`
- a group whose box would swallow a non-member node
- an edge with no route that avoids other nodes, or a label or badge with no free spot
