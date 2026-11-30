// renderDiagram(spec) -> self-contained static SVG string. Pure and deterministic.
import type { DiagramSpec, EdgeSpec, NodeSpec, Shape } from "./types.ts";

export const INK = "#1e1e1e";
export const PAPER = "#fffdf7";
export const GRAY = "#9a9a9a";
const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif';

// Grid: one cell is CW x CH px; a node spanning n cells is n*pitch - gap (GAPX across, GAP down), leaving a corridor for edges and their labels.
const CW = 264;
const CH = 128;
const GAPX = 104;
const GAP = 48;
const MARGIN = 28;
const TITLE_H = 38;

export const LIMITS = { label: 28, sub: 40, edgeLabel: 24, groupLabel: 32, title: 60, caption: 240, listLine: 40, listLines: 6 };

type Rect = { x: number; y: number; w: number; h: number };
type Pt = { x: number; y: number };

const r1 = (n: number) => Math.round(n * 10) / 10;
const f = (n: number) => String(r1(n) === 0 ? 0 : r1(n));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function rng(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Estimated text width in px; deliberately a little generous so text never touches the border. */
export function textWidth(s: string, size: number, bold = false): number {
  let w = 0;
  for (const ch of s) {
    if (ch === " ") w += 0.28;
    else if ("ijl.,:;'|!tfI1()[]/".includes(ch)) w += 0.32;
    else if ("mwMW@".includes(ch)) w += 0.85;
    else if (/[A-Z0-9]/.test(ch)) w += 0.64;
    else w += 0.55;
  }
  return w * size * (bold ? 1.06 : 1) + 1;
}

function wrap(text: string, size: number, maxW: number, bold: boolean): string[] | null {
  const lines: string[] = [];
  let cur = "";
  for (const word of text.split(/\s+/)) {
    if (textWidth(word, size, bold) > maxW) return null;
    const next = cur ? `${cur} ${word}` : word;
    if (textWidth(next, size, bold) <= maxW) cur = next;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

interface TextBlock { label: string[]; sub: string[]; size: number; subSize: number; height: number }

function fitText(node: NodeSpec, maxW: number, maxH: number): TextBlock {
  for (const size of [15, 14, 13, 12]) {
    const subSize = Math.max(11, size - 3);
    const label = wrap(node.label, size, maxW, true);
    const sub = node.sub ? wrap(node.sub, subSize, maxW, false) : [];
    if (!label || !sub || label.length > 3 || sub.length > 2) continue;
    const height = label.length * (size + 3) + (sub.length ? 3 + sub.length * (subSize + 3) : 0);
    if (height <= maxH) return { label, sub, size, subSize, height };
  }
  throw new Error(
    `node "${node.id}": text "${node.label}${node.sub ? ` / ${node.sub}` : ""}" does not fit a ${Math.round(maxW)}x${Math.round(maxH)}px area; shorten it or give the node more w/h`
  );
}

// ---- geometry ----
function rectOf(n: NodeSpec): Rect {
  return { x: n.col * CW, y: n.row * CH, w: (n.w ?? 1) * CW - GAPX, h: (n.h ?? 1) * CH - GAP };
}
const center = (r: Rect): Pt => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const inflate = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d });
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Parameter t (0..1) at which the segment p->q leaves rect r, given p is inside r. */
function exitT(p: Pt, q: Pt, r: Rect): number {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  let t = 1;
  if (dx > 0) t = Math.min(t, (r.x + r.w - p.x) / dx);
  else if (dx < 0) t = Math.min(t, (r.x - p.x) / dx);
  if (dy > 0) t = Math.min(t, (r.y + r.h - p.y) / dy);
  else if (dy < 0) t = Math.min(t, (r.y - p.y) / dy);
  return Math.max(0, t);
}

function segHitsRect(a: Pt, b: Pt, r: Rect): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  for (const [p, q] of [[-dx, a.x - r.x], [dx, r.x + r.w - a.x], [-dy, a.y - r.y], [dy, r.y + r.h - a.y]] as const) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
    }
  }
  return t0 <= t1;
}

function lerp(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Rounded polyline/polygon path; corners are jittered by `j` px for the hand-drawn feel. */
function roundedPath(pts: Pt[], radius: number, closed: boolean): string {
  const n = pts.length;
  const out: string[] = [];
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  const idx = closed ? [...Array(n).keys()] : [...Array(Math.max(0, n - 2)).keys()].map((i) => i + 1);
  if (!closed) out.push(`M${f(pts[0].x)} ${f(pts[0].y)}`);
  for (const i of idx) {
    const prev = pts[(i - 1 + n) % n];
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    const rad = Math.min(radius, dist(prev, cur) / 2, dist(cur, next) / 2);
    const a = lerp(cur, prev, rad / dist(cur, prev));
    const b = lerp(cur, next, rad / dist(cur, next));
    out.push(`${out.length === 0 ? "M" : "L"}${f(a.x)} ${f(a.y)}Q${f(cur.x)} ${f(cur.y)} ${f(b.x)} ${f(b.y)}`);
  }
  if (!closed) out.push(`L${f(pts[n - 1].x)} ${f(pts[n - 1].y)}`);
  else out.push("Z");
  return out.join("");
}

function wobblyRect(r: Rect, radius: number, seed: string): string {
  const rand = rng(seed);
  const j = () => (rand() - 0.5) * 2.4;
  const pts = [
    { x: r.x + j(), y: r.y + j() },
    { x: r.x + r.w + j(), y: r.y + j() },
    { x: r.x + r.w + j(), y: r.y + r.h + j() },
    { x: r.x + j(), y: r.y + r.h + j() },
  ];
  return roundedPath(pts, radius, true);
}

// ---- nodes ----
function textArea(shape: Shape, r: Rect): Rect {
  switch (shape) {
    case "db": return { x: r.x + 10, y: r.y + 20, w: r.w - 20, h: r.h - 28 };
    case "queue": return { x: r.x + 24, y: r.y + 6, w: r.w - 48, h: r.h - 12 };
    case "actor": return { x: r.x + 8, y: r.y + 36, w: r.w - 16, h: r.h - 40 };
    case "cloud": return { x: r.x + 26, y: r.y + 12, w: r.w - 52, h: r.h - 24 };
    default: return { x: r.x + 10, y: r.y + 6, w: r.w - 20, h: r.h - 12 };
  }
}

function drawNode(n: NodeSpec): string {
  const shape = n.shape ?? "box";
  const tone = n.tone ?? "idle";
  const r = rectOf(n);
  const stroke = tone === "dim" ? GRAY : INK;
  const sw = tone === "active" ? 2.4 : 1.6;
  const fill = tone === "done" ? INK : tone === "active" ? "url(#sd-hatch)" : shape === "note" ? "#f6f2e4" : PAPER;
  const textFill = tone === "done" ? PAPER : tone === "dim" ? GRAY : INK;
  const dash = tone === "dim" || shape === "note" ? ' stroke-dasharray="6 5"' : "";
  const attrs = `fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash} stroke-linejoin="round" stroke-linecap="round"`;
  const seed = n.id;
  let body = "";

  if (shape === "db") {
    const ry = 9;
    const x2 = r.x + r.w;
    const y2 = r.y + r.h;
    body =
      `<path d="M${f(r.x)} ${f(r.y + ry)}A${f(r.w / 2)} ${ry} 0 0 1 ${f(x2)} ${f(r.y + ry)}V${f(y2 - ry)}A${f(r.w / 2)} ${ry} 0 0 1 ${f(r.x)} ${f(y2 - ry)}Z" ${attrs}/>` +
      `<path d="M${f(r.x)} ${f(r.y + ry)}A${f(r.w / 2)} ${ry} 0 0 0 ${f(x2)} ${f(r.y + ry)}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash}/>`;
  } else if (shape === "queue") {
    body = `<path d="${wobblyRect(r, 6, seed)}" ${attrs}/>`;
    for (const x of [r.x + 16, r.x + r.w - 16]) {
      body += `<path d="M${f(x)} ${f(r.y + 8)}V${f(r.y + r.h - 8)}" stroke="${stroke}" stroke-width="1.2" fill="none"/>`;
    }
  } else if (shape === "cloud") {
    const { x, y, w, h } = r;
    body =
      `<path d="M${f(x + w * 0.22)} ${f(y + h)}C${f(x - w * 0.04)} ${f(y + h)} ${f(x - w * 0.04)} ${f(y + h * 0.38)} ${f(x + w * 0.2)} ${f(y + h * 0.4)}` +
      `C${f(x + w * 0.2)} ${f(y - h * 0.04)} ${f(x + w * 0.58)} ${f(y - h * 0.08)} ${f(x + w * 0.62)} ${f(y + h * 0.26)}` +
      `C${f(x + w * 0.78)} ${f(y + h * 0.04)} ${f(x + w * 1.04)} ${f(y + h * 0.2)} ${f(x + w * 0.96)} ${f(y + h * 0.52)}` +
      `C${f(x + w * 1.06)} ${f(y + h * 0.84)} ${f(x + w * 0.98)} ${f(y + h)} ${f(x + w * 0.8)} ${f(y + h)}Z" ${attrs}/>`;
  } else if (shape === "actor") {
    const cx = r.x + r.w / 2;
    body =
      `<path d="${wobblyRect(r, 10, seed)}" fill="none" stroke="${GRAY}" stroke-width="1" stroke-dasharray="2 4"/>` +
      `<circle cx="${f(cx)}" cy="${f(r.y + 12)}" r="7.5" ${attrs}/>` +
      `<path d="M${f(cx - 16)} ${f(r.y + 32)}Q${f(cx - 16)} ${f(r.y + 21)} ${f(cx)} ${f(r.y + 21)}Q${f(cx + 16)} ${f(r.y + 21)} ${f(cx + 16)} ${f(r.y + 32)}" ${attrs}/>`;
  } else if (shape === "note") {
    const fold = 12;
    body =
      `<path d="M${f(r.x)} ${f(r.y)}H${f(r.x + r.w - fold)}L${f(r.x + r.w)} ${f(r.y + fold)}V${f(r.y + r.h)}H${f(r.x)}Z" ${attrs}/>` +
      `<path d="M${f(r.x + r.w - fold)} ${f(r.y)}V${f(r.y + fold)}H${f(r.x + r.w)}" fill="none" stroke="${stroke}" stroke-width="1.2"/>`;
  } else {
    body = `<path d="${wobblyRect(r, 8, seed)}" ${attrs}/>`;
  }

  const halo = tone === "done" ? "" : ` stroke="${PAPER}" stroke-width="3" paint-order="stroke" stroke-linejoin="round"`;
  let text = "";

  if (shape === "list") {
    const lines = n.lines ?? [];
    if (lines.length === 0) throw new Error(`node "${n.id}": shape "list" needs a non-empty lines array`);
    const area = { x: r.x + 12, y: r.y + 8, w: r.w - 24, h: r.h - 16 };
    const head = fitText({ ...n, sub: undefined }, area.w, 40);
    const rowH = 17;
    const total = head.height + 6 + lines.length * rowH;
    if (total > area.h) throw new Error(`node "${n.id}": ${lines.length} list lines do not fit height ${Math.round(area.h)}px; raise h or drop lines`);
    for (const l of lines) {
      if (textWidth(l, 12) > area.w) throw new Error(`node "${n.id}": list line "${l}" is wider than the node; shorten it or raise w`);
    }
    let y = area.y + (area.h - total) / 2;
    for (const l of head.label) {
      y += head.size + 3;
      text += `<text x="${f(area.x)}" y="${f(y - 3)}" font-size="${head.size}" font-weight="600" fill="${textFill}"${halo}>${esc(l)}</text>`;
    }
    text += `<path d="M${f(area.x)} ${f(y + 1)}H${f(area.x + area.w)}" stroke="${GRAY}" stroke-width="1"/>`;
    y += 6;
    for (const l of lines) {
      y += rowH;
      text += `<text x="${f(area.x)}" y="${f(y - 4)}" font-size="12" fill="${textFill}"${halo}>${esc(l)}</text>`;
    }
  } else {
    const area = textArea(shape, r);
    const block = fitText(n, area.w, area.h);
    const cx = area.x + area.w / 2;
    let y = area.y + (area.h - block.height) / 2;
    for (const l of block.label) {
      y += block.size + 3;
      text += `<text x="${f(cx)}" y="${f(y - 3)}" text-anchor="middle" font-size="${block.size}" font-weight="600" fill="${textFill}"${halo}>${esc(l)}</text>`;
    }
    if (block.sub.length) y += 3;
    for (const l of block.sub) {
      y += block.subSize + 3;
      text += `<text x="${f(cx)}" y="${f(y - 3)}" text-anchor="middle" font-size="${block.subSize}" fill="${tone === "done" ? PAPER : tone === "dim" ? GRAY : "#4a4a4a"}"${halo}>${esc(l)}</text>`;
    }
  }
  return `<g>${body}${text}</g>`;
}

// ---- edges ----
interface Route { pts: Pt[]; bends: number; len: number }

function routeLen(pts: Pt[]) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return s;
}

/** Clip a centre-to-centre polyline so it starts/ends on the border of the two nodes. */
function clip(pts: Pt[], from: Rect, to: Rect): Pt[] | null {
  const out = pts.map((p) => ({ ...p }));
  const t0 = exitT(out[0], out[1], from);
  out[0] = lerp(out[0], out[1], t0);
  const n = out.length;
  const t1 = exitT(out[n - 1], out[n - 2], to);
  out[n - 1] = lerp(out[n - 1], out[n - 2], t1);
  // A first/last segment that never leaves its own node is degenerate.
  if (Math.hypot(out[0].x - out[1].x, out[0].y - out[1].y) < 1) return null;
  return out;
}

function routeFor(e: EdgeSpec, nodes: Map<string, NodeSpec>, offset: number, ys: number[], xs: number[]): Route {
  const a = rectOf(nodes.get(e.from)!);
  const b = rectOf(nodes.get(e.to)!);
  const ca = center(a);
  const cb = center(b);
  const dx = cb.x - ca.x;
  const dy = cb.y - ca.y;
  const len = Math.hypot(dx, dy) || 1;
  const nrm = { x: (-dy / len) * offset, y: (dx / len) * offset };
  const p0 = { x: ca.x + nrm.x, y: ca.y + nrm.y };
  const p1 = { x: cb.x + nrm.x, y: cb.y + nrm.y };
  const obstacles = [...nodes.values()]
    .filter((n) => n.id !== e.from && n.id !== e.to)
    .map((n) => inflate(rectOf(n), 6));

  const cands: Pt[][] = [[p0, p1]];
  cands.push([p0, { x: p1.x, y: p0.y }, p1], [p0, { x: p0.x, y: p1.y }, p1]);
  for (const y of ys) cands.push([p0, { x: p0.x, y }, { x: p1.x, y }, p1]);
  for (const x of xs) cands.push([p0, { x, y: p0.y }, { x, y: p1.y }, p1]);

  const good: Route[] = [];
  for (const raw of cands) {
    // drop zero-length bends
    const pts = raw.filter((p, i) => i === 0 || Math.hypot(p.x - raw[i - 1].x, p.y - raw[i - 1].y) > 0.5);
    if (pts.length < 2) continue;
    const clipped = clip(pts, a, b);
    if (!clipped) continue;
    let ok = true;
    for (let i = 1; i < clipped.length && ok; i++) {
      for (const o of obstacles) if (segHitsRect(clipped[i - 1], clipped[i], o)) { ok = false; break; }
      // bends must not run back through the endpoints' own boxes
      if (ok && i > 1 && i < clipped.length - 1) {
        // middle segments may not touch from/to rect interiors
        const inner = [inflate(a, -1), inflate(b, -1)];
        for (const o of inner) if (segHitsRect(clipped[i - 1], clipped[i], o)) { ok = false; break; }
      }
    }
    if (ok) good.push({ pts: clipped, bends: clipped.length - 2, len: routeLen(clipped) });
  }
  if (good.length === 0) {
    throw new Error(`edge ${e.from} -> ${e.to}: every route is blocked by other nodes; move a node out of the way`);
  }
  good.sort((x, y) => x.bends - y.bends || x.len - y.len);
  // Prefer a modest detour over a crooked many-bend path: first lowest-bend route wins.
  return good[0];
}

function arrowHead(tip: Pt, from: Pt): string {
  const d = Math.hypot(tip.x - from.x, tip.y - from.y) || 1;
  const ux = (tip.x - from.x) / d;
  const uy = (tip.y - from.y) / d;
  const bx = tip.x - ux * 10;
  const by = tip.y - uy * 10;
  return `M${f(tip.x)} ${f(tip.y)}L${f(bx - uy * 4.5)} ${f(by + ux * 4.5)}L${f(bx + uy * 4.5)} ${f(by - ux * 4.5)}Z`;
}

function drawEdgePath(e: EdgeSpec, pts: Pt[]): string {
  const rand = rng(`${e.from}>${e.to}`);
  let d: string;
  if (pts.length === 2) {
    const [a, b] = pts;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const bow = (rand() - 0.5) * Math.min(4, len / 30);
    const m = lerp(a, b, 0.5);
    const c = { x: m.x + (-(b.y - a.y) / len) * bow, y: m.y + ((b.x - a.x) / len) * bow };
    d = `M${f(a.x)} ${f(a.y)}Q${f(c.x)} ${f(c.y)} ${f(b.x)} ${f(b.y)}`;
  } else {
    d = roundedPath(pts, 12, false);
  }
  const dash = e.dashed ? ' stroke-dasharray="6 5"' : "";
  let out = `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"${dash}/>`;
  const n = pts.length;
  out += `<path d="${arrowHead(pts[n - 1], pts[n - 2])}" fill="${INK}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`;
  if (e.both) out += `<path d="${arrowHead(pts[0], pts[1])}" fill="${INK}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`;
  return out;
}

function placeLabel(e: EdgeSpec, pts: Pt[], taken: Rect[]): { rect: Rect; svg: string }[] {
  const out: { rect: Rect; svg: string }[] = [];
  const segs = pts.slice(1).map((p, i) => ({ a: pts[i], b: p, len: Math.hypot(p.x - pts[i].x, p.y - pts[i].y) }));
  const longest = [...segs].sort((x, y) => y.len - x.len);
  const place = (w: number, h: number, draw: (c: Pt) => string, ts: number[], from: typeof segs, sides: number[] = [0]) => {
    for (const side of sides) {
      for (const seg of from) {
        const nx = -(seg.b.y - seg.a.y) / (seg.len || 1);
        const ny = (seg.b.x - seg.a.x) / (seg.len || 1);
        for (const t of ts) {
          const m = lerp(seg.a, seg.b, t);
          // off-line spots sit just beside the stroke, further out the larger the box
          const d = side * (Math.abs(ny) * h / 2 + Math.abs(nx) * w / 2 + 3);
          const c = { x: m.x + nx * d, y: m.y + ny * d };
          const rect = { x: c.x - w / 2, y: c.y - h / 2, w, h };
          if (taken.some((o) => overlaps(rect, o))) continue;
          taken.push(inflate(rect, 1));
          out.push({ rect, svg: draw(c) });
          return true;
        }
      }
    }
    return false;
  };
  if (e.step) {
    // Badge sits just outside the source node, on the line.
    const first = segs[0];
    const t = Math.min(0.45, (e.both ? 32 : 16) / (first.len || 1));
    const ok = place(18, 18, (c) =>
      `<circle cx="${f(c.x)}" cy="${f(c.y)}" r="8.5" fill="${INK}"/><text x="${f(c.x)}" y="${f(c.y + 4)}" text-anchor="middle" font-size="11" font-weight="700" fill="${PAPER}">${e.step}</text>`,
      [t, Math.min(0.6, t * 2)], [first]);
    if (!ok) throw new Error(`edge ${e.from} -> ${e.to}: no free spot for its step badge; space the nodes out`);
  }
  if (e.label) {
    const text = e.label;
    const lineSvg = (c: Pt, lines: string[]) =>
      lines.map((l, i) =>
        `<text x="${f(c.x)}" y="${f(c.y + 4 + (i - (lines.length - 1) / 2) * 14)}" text-anchor="middle" font-size="12" fill="${INK}" stroke="${PAPER}" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${esc(l)}</text>`
      ).join("");
    const ts = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74];
    const one = [text];
    const words = text.split(/\s+/);
    let two: string[] | null = null;
    for (let i = 1; i < words.length; i++) {
      const cand = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
      const worst = Math.max(...cand.map((l) => textWidth(l, 12)));
      if (!two || worst < Math.max(...two.map((l) => textWidth(l, 12)))) two = cand;
    }
    const variants = [one, ...(two ? [two] : [])];
    const done = [[0], [1, -1]].some((sides) =>
      variants.some((lines) => {
        const w = Math.max(...lines.map((l) => textWidth(l, 12))) + 8;
        return place(w, lines.length * 14 + 6, (c) => lineSvg(c, lines), ts, longest, sides);
      })
    );
    if (!done) throw new Error(`edge ${e.from} -> ${e.to}: no free spot for its label "${text}"; shorten it or space the nodes out`);
  }
  return out;
}

// ---- main ----
export function validateSpec(spec: DiagramSpec): void {
  const fail = (m: string) => { throw new Error(m); };
  if (!spec.caption.trim()) fail("caption is empty");
  if (spec.caption.length > LIMITS.caption) fail(`caption is ${spec.caption.length} chars (max ${LIMITS.caption})`);
  if (!spec.title.trim() || spec.title.length > LIMITS.title) fail(`title must be 1-${LIMITS.title} chars`);
  if (spec.nodes.length === 0) fail("no nodes");
  const ids = new Set<string>();
  for (const n of spec.nodes) {
    if (ids.has(n.id)) fail(`duplicate node id "${n.id}"`);
    ids.add(n.id);
    if (n.label.length > LIMITS.label) fail(`node "${n.id}": label is ${n.label.length} chars (max ${LIMITS.label})`);
    if (n.sub && n.sub.length > LIMITS.sub) fail(`node "${n.id}": sub is ${n.sub.length} chars (max ${LIMITS.sub})`);
    if ((n.w ?? 1) <= 0 || (n.h ?? 1) <= 0) fail(`node "${n.id}": w/h must be positive`);
    if ((n.lines?.length ?? 0) > LIMITS.listLines) fail(`node "${n.id}": at most ${LIMITS.listLines} list lines`);
    for (const l of n.lines ?? []) if (l.length > LIMITS.listLine) fail(`node "${n.id}": list line "${l}" is over ${LIMITS.listLine} chars`);
  }
  for (let i = 0; i < spec.nodes.length; i++) {
    for (let j = i + 1; j < spec.nodes.length; j++) {
      const a = spec.nodes[i];
      const b = spec.nodes[j];
      const ca = { x: a.col, y: a.row, w: a.w ?? 1, h: a.h ?? 1 };
      const cb = { x: b.col, y: b.row, w: b.w ?? 1, h: b.h ?? 1 };
      if (overlaps(ca, cb)) fail(`nodes "${a.id}" and "${b.id}" overlap on the grid`);
    }
  }
  for (const e of spec.edges) {
    if (!ids.has(e.from)) fail(`edge ${e.from} -> ${e.to}: unknown node "${e.from}"`);
    if (!ids.has(e.to)) fail(`edge ${e.from} -> ${e.to}: unknown node "${e.to}"`);
    if (e.from === e.to) fail(`edge ${e.from} -> ${e.to}: self edges are not supported`);
    if (e.label && e.label.length > LIMITS.edgeLabel) fail(`edge ${e.from} -> ${e.to}: label is ${e.label.length} chars (max ${LIMITS.edgeLabel})`);
    if (e.step !== undefined && !(Number.isInteger(e.step) && e.step >= 1 && e.step <= 9)) fail(`edge ${e.from} -> ${e.to}: step must be an integer 1-9`);
  }
  for (const g of spec.groups ?? []) {
    if (g.label.length > LIMITS.groupLabel) fail(`group "${g.label}": label over ${LIMITS.groupLabel} chars`);
    if (g.nodes.length === 0) fail(`group "${g.label}": no nodes`);
    for (const id of g.nodes) if (!ids.has(id)) fail(`group "${g.label}": unknown node "${id}"`);
  }
}

function groupRect(spec: DiagramSpec, nodeIds: string[]): Rect {
  const rs = spec.nodes.filter((n) => nodeIds.includes(n.id)).map(rectOf);
  const x0 = Math.min(...rs.map((r) => r.x)) - 16;
  const y0 = Math.min(...rs.map((r) => r.y)) - 32;
  const x1 = Math.max(...rs.map((r) => r.x + r.w)) + 16;
  const y1 = Math.max(...rs.map((r) => r.y + r.h)) + 14;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function renderDiagram(spec: DiagramSpec): string {
  validateSpec(spec);
  const nodes = new Map(spec.nodes.map((n) => [n.id, n]));
  const groups = (spec.groups ?? []).map((g) => ({ g, rect: groupRect(spec, g.nodes) }));
  for (const { g, rect } of groups) {
    for (const n of spec.nodes) {
      if (!g.nodes.includes(n.id) && overlaps(rect, rectOf(n))) {
        throw new Error(`group "${g.label}" would swallow node "${n.id}"; reposition it outside the group's bounds`);
      }
    }
    if (textWidth(g.label, 12, true) + 24 > rect.w) throw new Error(`group "${g.label}": label wider than the group`);
  }

  const all = [...spec.nodes.map(rectOf), ...groups.map((x) => x.rect)];
  const minX = Math.min(...all.map((r) => r.x));
  const minY = Math.min(...all.map((r) => r.y));
  const maxX = Math.max(...all.map((r) => r.x + r.w));
  const maxY = Math.max(...all.map((r) => r.y + r.h));
  const titleW = textWidth(spec.title, 16, true);
  const width = Math.max(maxX - minX, titleW) + 2 * MARGIN;
  const height = maxY - minY + 2 * MARGIN + TITLE_H;
  const ox = MARGIN - minX;
  const oy = MARGIN + TITLE_H - minY;

  // corridor candidates for detour routes, in diagram space
  const ys = [...new Set(all.flatMap((r) => [r.y - GAP / 2, r.y + r.h + GAP / 2]).map(r1))].sort((a, b) => a - b);
  const xs = [...new Set(all.flatMap((r) => [r.x - GAPX / 2, r.x + r.w + GAPX / 2]).map(r1))].sort((a, b) => a - b);

  const pairKey = (e: EdgeSpec) => `${e.from}|${e.to}`;
  const hasReverse = (e: EdgeSpec) => spec.edges.some((o) => o.from === e.to && o.to === e.from);

  const edgeSvg: string[] = [];
  const labelSvg: string[] = [];
  const taken: Rect[] = spec.nodes.map((n) => inflate(rectOf(n), 3));
  for (const { rect: g } of groups) {
    // the dashed boundary is an obstacle for labels too
    taken.push({ x: g.x - 5, y: g.y - 5, w: g.w + 10, h: 10 }, { x: g.x - 5, y: g.y + g.h - 5, w: g.w + 10, h: 10 },
      { x: g.x - 5, y: g.y - 5, w: 10, h: g.h + 10 }, { x: g.x + g.w - 5, y: g.y - 5, w: 10, h: g.h + 10 });
  }
  const seen = new Set<string>();
  for (const e of spec.edges) {
    if (seen.has(pairKey(e))) throw new Error(`duplicate edge ${e.from} -> ${e.to}`);
    seen.add(pairKey(e));
    const offset = hasReverse(e) ? 12 : 0;
    const route = routeFor(e, nodes, offset, ys, xs);
    edgeSvg.push(drawEdgePath(e, route.pts));
    if (e.label || e.step) {
      for (const { svg } of placeLabel(e, route.pts, taken)) labelSvg.push(svg);
    }
  }

  const needHatch = spec.nodes.some((n) => n.tone === "active");
  const groupSvg = groups
    .map(({ g, rect }) =>
      `<path d="${wobblyRect(rect, 14, `g:${g.label}`)}" fill="none" stroke="${GRAY}" stroke-width="1.5" stroke-dasharray="7 5"/>` +
      `<text x="${f(rect.x + 14)}" y="${f(rect.y + 20)}" font-size="12" font-weight="700" letter-spacing="0.6" fill="#6b6b6b">${esc(g.label.toUpperCase())}</text>`
    )
    .join("");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" role="img" width="${f(width)}" height="${f(height)}" viewBox="0 0 ${f(width)} ${f(height)}" font-family='${FONT}'>`,
    `<title>${esc(spec.title)}</title>`,
    needHatch
      ? `<defs><pattern id="sd-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="${PAPER}"/><line x1="0" y1="0" x2="0" y2="7" stroke="#cfcfcf" stroke-width="2.2"/></pattern></defs>`
      : "",
    `<rect width="${f(width)}" height="${f(height)}" fill="${PAPER}"/>`,
    `<text x="${MARGIN}" y="${MARGIN + 14}" font-size="16" font-weight="700" fill="${INK}">${esc(spec.title)}</text>`,
    `<g transform="translate(${f(ox)} ${f(oy)})">`,
    groupSvg,
    edgeSvg.join(""),
    spec.nodes.map(drawNode).join(""),
    labelSvg.join(""),
    `</g>`,
    `</svg>`,
    "",
  ].join("\n");
}
