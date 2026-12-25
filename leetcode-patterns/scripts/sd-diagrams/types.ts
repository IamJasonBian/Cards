// The diagram DSL. Specs are plain data on a coarse grid: no pixel math, no functions.
export type Shape = "box" | "db" | "queue" | "actor" | "cloud" | "note" | "list";
export type Tone = "idle" | "active" | "done" | "dim";

export interface NodeSpec {
  id: string;
  label: string;
  sub?: string;
  shape?: Shape;
  /** Grid cell of the top-left corner. Fractions allowed. */
  col: number;
  row: number;
  /** Span in cells (default 1). */
  w?: number;
  h?: number;
  tone?: Tone;
  /** Only for shape "list": one short row of text per entry (a mini table). */
  lines?: string[];
}

export interface EdgeSpec {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
  /** Arrowheads at both ends. */
  both?: boolean;
  /** Numbered badge (1-9) showing request order. */
  step?: number;
}

export interface GroupSpec {
  label: string;
  nodes: string[];
}

export interface DiagramSpec {
  title: string;
  caption: string;
  nodes: NodeSpec[];
  edges: EdgeSpec[];
  groups?: GroupSpec[];
}

/** One diagram per section, or several in reading order when the section covers more than one mechanism. */
export type ChapterSpecs = Record<string, DiagramSpec | DiagramSpec[]>;
