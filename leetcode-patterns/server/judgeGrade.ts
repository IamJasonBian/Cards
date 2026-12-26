// Grades the output of the JavaScript / TypeScript / Go harnesses
// (judgeLanguages.ts). The sandboxed program reports what each case returned;
// this module decides pass/fail with the same rules the Python harness
// applies in-sandbox (`__lc_check` in judgeHarness.ts).

import { parseType, type TypeNode } from "../src/lib/submitLanguages.ts";
import { JUDGE0_STATUS, type Judge0Result } from "./judge0Client.ts";
import type { CaseReport, Equality, RunReport, ServerProblem } from "./problemSchema.ts";

// ── comparison ─────────────────────────────────────────────────────────────

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
  }
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const ka = Object.keys(a as object).sort();
    const kb = Object.keys(b as object).sort();
    return (
      deepEqual(ka, kb) &&
      ka.every((k) => deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
    );
  }
  return false;
}

// Total order over JSON values, used to sort before order-insensitive compares.
function rank(v: unknown): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === "boolean") return 1;
  if (typeof v === "number") return 2;
  if (typeof v === "string") return 3;
  if (Array.isArray(v)) return 4;
  return 5;
}

function compareValues(a: unknown, b: unknown): number {
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  if (typeof a === "string" && typeof b === "string") return a < b ? -1 : a > b ? 1 : 0;
  if (Array.isArray(a) && Array.isArray(b)) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const c = compareValues(a[i], b[i]);
      if (c !== 0) return c;
    }
    return a.length - b.length;
  }
  const sa = JSON.stringify(a) ?? "";
  const sb = JSON.stringify(b) ?? "";
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

const sorted = (xs: unknown[]): unknown[] => [...xs].sort(compareValues);

/** Mirror of the Python harness's `__lc_check`. */
export function checkResult(
  actual: unknown,
  expected: unknown,
  equality: Equality,
  input: Record<string, unknown>
): { ok: boolean; why?: string } {
  if (equality === "set") {
    if (!Array.isArray(actual)) return { ok: false, why: "expected a list" };
    if (!Array.isArray(expected)) return { ok: deepEqual(actual, expected) };
    return { ok: deepEqual(sorted(actual), sorted(expected)) };
  }
  if (equality === "set-of-sets") {
    if (!Array.isArray(actual) || !actual.every(Array.isArray) || !Array.isArray(expected)) {
      return { ok: false, why: "result is not a list of lists" };
    }
    const canon = (xs: unknown[]) => sorted(xs.map((x) => (Array.isArray(x) ? sorted(x) : x)));
    return { ok: deepEqual(canon(actual), canon(expected)) };
  }
  if (equality === "two-sum-pair") {
    const nums = input.nums as number[];
    const target = input.target as number;
    if (!Array.isArray(actual) || actual.length !== 2) return { ok: false, why: "expected a list of two indices" };
    const [i, j] = actual as unknown[];
    if (!Number.isInteger(i) || !Number.isInteger(j)) return { ok: false, why: "indices must be integers" };
    const a = i as number;
    const b = j as number;
    if (a === b) return { ok: false, why: "indices must be distinct" };
    if (a < 0 || b < 0 || a >= nums.length || b >= nums.length) return { ok: false, why: "indices out of range" };
    if (nums[a] + nums[b] !== target) {
      return { ok: false, why: `nums[${a}] + nums[${b}] = ${nums[a] + nums[b]}, expected ${target}` };
    }
    return { ok: true };
  }
  return { ok: deepEqual(actual, expected) };
}

// ── in-place problems ──────────────────────────────────────────────────────
//
// A problem that returns nothing stores `expected: null`, so there is nothing
// to compare the mutated argument against. For the slugs below we derive the
// expected final state of the first argument from the input. A void problem
// without an entry here passes whenever it finishes without an error, which
// is what the Python harness does for all of them.

type Matrix = number[][];

const IN_PLACE_EXPECTED: Record<string, (input: Record<string, unknown>) => unknown> = {
  "rotate-image": (input) => {
    const m = input.matrix as Matrix;
    const n = m.length;
    return m.map((_, r) => m.map((__, c) => m[n - 1 - c][r]));
  },
  "set-matrix-zeroes": (input) => {
    const m = input.matrix as Matrix;
    const zeroRow = m.map((row) => row.includes(0));
    const zeroCol = (m[0] ?? []).map((_, c) => m.some((row) => row[c] === 0));
    return m.map((row, r) => row.map((v, c) => (zeroRow[r] || zeroCol[c] ? 0 : v)));
  },
};

// ── value normalisation ────────────────────────────────────────────────────

/** Go marshals a nil slice as `null`; where a list is declared, read it as []. */
function nilSlicesToEmpty(v: unknown, t: TypeNode | null): unknown {
  if (!t || t.kind !== "list") return v;
  if (v === null || v === undefined) return [];
  if (!Array.isArray(v)) return v;
  return v.map((x) => nilSlicesToEmpty(x, t.of));
}

// ── report ─────────────────────────────────────────────────────────────────

interface HarnessLine {
  i?: number;
  ms?: number;
  actual?: unknown;
  error?: string;
  fatal?: string;
}

function parseMarkedLines(stdout: string, mark: string): HarnessLine[] {
  const out: HarnessLine[] = [];
  for (const line of stdout.split("\n")) {
    if (!line.startsWith(mark)) continue;
    try {
      out.push(JSON.parse(line.slice(mark.length)) as HarnessLine);
    } catch {
      // A truncated line (the program was killed mid-write) counts as missing.
    }
  }
  return out;
}

function emptyReport(
  problem: ServerProblem,
  durationMs: number,
  status: RunReport["status"],
  fatal: string
): RunReport {
  const visibleTotal = problem.visibleExamples.length;
  const hiddenTotal = problem.hiddenCases.length;
  return {
    passed: 0,
    total: visibleTotal + hiddenTotal,
    visiblePassed: 0,
    visibleTotal,
    hiddenPassed: 0,
    hiddenTotal,
    durationMs,
    cases: [],
    fatal: fatal.trim().slice(0, 2000),
    status,
  };
}

export function compileErrorReport(problem: ServerProblem, message: string, durationMs = 0): RunReport {
  return emptyReport(problem, durationMs, "compile-error", message);
}

export function gradeHarnessOutput(
  problem: ServerProblem,
  judge: Judge0Result,
  mark: string,
  language: "javascript" | "typescript" | "go",
  durationMs: number
): RunReport {
  if (judge.status.id === JUDGE0_STATUS.COMPILE_ERROR || judge.compileOutput) {
    return compileErrorReport(problem, judge.compileOutput ?? judge.message ?? "Compile error", durationMs);
  }
  if (judge.status.id === JUDGE0_STATUS.TIME_LIMIT) {
    return emptyReport(problem, durationMs, "time-limit", "Time limit exceeded.");
  }

  const lines = parseMarkedLines(judge.stdout ?? "", mark);
  const crashOutput = (judge.stderr ?? judge.message ?? "").trim().slice(0, 2000);
  const harnessFatal = lines.find((l) => typeof l.fatal === "string")?.fatal;
  const byIndex = new Map<number, HarnessLine>();
  for (const l of lines) if (typeof l.i === "number") byIndex.set(l.i, l);

  if (harnessFatal || byIndex.size === 0) {
    return emptyReport(problem, durationMs, "runtime-error", harnessFatal ?? (crashOutput || "Judge produced no output."));
  }

  const returns = parseType(problem.signature.returns);
  const inPlace = returns?.kind === "void";
  const firstParam = problem.signature.params[0];
  const inPlaceExpected = inPlace ? IN_PLACE_EXPECTED[problem.slug] : undefined;
  const actualType = inPlace ? (firstParam ? parseType(firstParam.pyType) : null) : returns;

  const specs = [
    ...problem.visibleExamples.map((v, i) => ({
      name: `Example ${i + 1}`,
      input: v.input,
      expected: v.output,
      visible: true,
    })),
    ...problem.hiddenCases.map((h) => ({ name: h.name, input: h.input, expected: h.expected, visible: false })),
  ];

  let missing = 0;
  let errored = 0;
  const cases: CaseReport[] = specs.map((spec, i) => {
    const line = byIndex.get(i);
    const base = { name: spec.name, visible: spec.visible, input: spec.input };
    if (!line) {
      missing++;
      return { ...base, passed: false, durationMs: 0, expected: spec.expected, error: "The program stopped before this case ran." };
    }
    const ms = Number(line.ms ?? 0);
    if (typeof line.error === "string") {
      errored++;
      return { ...base, passed: false, durationMs: ms, expected: spec.expected, error: line.error };
    }
    let actual: unknown = line.actual ?? null;
    if (language === "go") actual = nilSlicesToEmpty(actual, actualType);
    if (inPlace) {
      // No derivable expectation: finishing without an error is a pass.
      if (!inPlaceExpected) return { ...base, passed: true, durationMs: ms, expected: spec.expected, actual: null };
      const expected = inPlaceExpected(spec.input);
      return { ...base, passed: deepEqual(actual, expected), durationMs: ms, expected, actual };
    }
    const { ok, why } = checkResult(actual, spec.expected, problem.equality, spec.input);
    return { ...base, passed: ok, durationMs: ms, expected: spec.expected, actual, ...(why && !ok ? { error: why } : {}) };
  });

  const visibleResults = cases.filter((c) => c.visible);
  const hiddenResults = cases.filter((c) => !c.visible);
  const visiblePassed = visibleResults.filter((c) => c.passed).length;
  const hiddenPassed = hiddenResults.filter((c) => c.passed).length;
  const passed = visiblePassed + hiddenPassed;

  // Reveal only the FIRST failing hidden case to the client.
  const firstFailingHidden = hiddenResults.find((c) => !c.passed);
  const fatal = missing > 0 ? crashOutput || "The program exited before finishing all test cases." : undefined;

  let status: RunReport["status"] = "accepted";
  if (passed < cases.length) status = "wrong-answer";
  // A crash or a thrown error is a runtime error, not a wrong answer.
  if (fatal || errored > 0) status = "runtime-error";
  if (passed === cases.length) status = "accepted";

  return {
    passed,
    total: cases.length,
    visiblePassed,
    visibleTotal: visibleResults.length,
    hiddenPassed,
    hiddenTotal: hiddenResults.length,
    durationMs,
    cases: [...visibleResults, ...(firstFailingHidden ? [firstFailingHidden] : [])],
    fatal,
    status,
  };
}
