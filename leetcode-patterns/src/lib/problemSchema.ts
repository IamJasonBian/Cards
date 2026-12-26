import type { ProblemSignature } from "./submitLanguages";

export type Difficulty = "Easy" | "Medium" | "Hard";

export interface ManifestEntry {
  slug: string;
  number: number;
  title: string;
  difficulty: Difficulty;
  category?: string;
}

export interface ProblemManifest {
  problems: ManifestEntry[];
}

export interface Example {
  input: Record<string, unknown>;
  output: unknown;
  explanation?: string;
}

export interface PublicProblem {
  slug: string;
  number: number;
  title: string;
  url: string;
  difficulty: Difficulty;
  category: string;
  statement: string;
  constraints: string[];
  /** Python starter. Other languages derive theirs from `signature`. */
  starterCode: string;
  signature?: ProblemSignature;
  visibleExamples: Example[];
  hiddenCount: number;
}

export interface CaseResult {
  name: string;
  input?: Record<string, unknown>;
  expected: unknown;
  actual: unknown;
  passed: boolean;
  visible: boolean;
  error?: string;
}

export type RunStatus =
  | "accepted"
  | "time-limit"
  | "compile-error"
  | "runtime-error"
  | "judge-unavailable"
  | "language-unavailable"
  | "wrong-answer";

export interface RunResult {
  status: RunStatus;
  cases: CaseResult[];
  passed: number;
  total: number;
  visiblePassed: number;
  visibleTotal: number;
  hiddenPassed: number;
  hiddenTotal: number;
  durationMs?: number;
  fatal?: string;
}
