// Accepted runs from the Submit page, kept in this browser so the Patterns page
// can show a visitor's own most recent solution in place of the curated
// reference, plus the model's verdict on whether it is optimal.
//
// Nothing here is sent anywhere except the code of the one submission being
// rated, which goes to POST /api/patterns/rate-submission.

import { useEffect, useState } from "react";
import { apiUrl } from "./api";
import type { Pattern } from "./patternFile";

export interface AcceptedRun {
  slug: string;
  title: string;
  language: string;
  code: string;
  /** Epoch ms of the accepted run. */
  ts: number;
}

export interface SubmissionRating {
  optimal: boolean;
  time: string;
  space: string;
  reason: string;
}

const RUNS_KEY = "leetcards:submit:accepted:v1";
const RATINGS_KEY = "leetcards:submit:ratings:v1";
const MAX_RATINGS = 60;

function readMap<T>(key: string): Record<string, T> {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "{}") as unknown;
    return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function writeMap<T>(key: string, map: Record<string, T>): void {
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    /* quota or blocked storage: the feature just stays empty */
  }
}

/** Remember the latest fully passing run for a problem (one per problem). */
export function recordAcceptedRun(run: AcceptedRun): void {
  const runs = readMap<AcceptedRun>(RUNS_KEY);
  runs[run.slug] = run;
  writeMap(RUNS_KEY, runs);
}

/** The most recent accepted run among the given problem slugs, if any. */
export function latestAcceptedRun(slugs: string[]): AcceptedRun | null {
  const runs = readMap<AcceptedRun>(RUNS_KEY);
  let latest: AcceptedRun | null = null;
  for (const slug of slugs) {
    const run = runs[slug];
    if (
      run &&
      typeof run.code === "string" &&
      typeof run.ts === "number" &&
      (!latest || run.ts > latest.ts)
    ) {
      latest = run;
    }
  }
  return latest;
}

// A rating belongs to one exact piece of code judged against one target.
function ratingKey(run: AcceptedRun, optimalComplexity: string): string {
  const text = `${run.slug}\n${run.language}\n${optimalComplexity}\n${run.code}`;
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `${run.slug}:${(h >>> 0).toString(36)}:${text.length}`;
}

function cachedRating(key: string): SubmissionRating | null {
  const r = readMap<SubmissionRating>(RATINGS_KEY)[key];
  return r && typeof r.optimal === "boolean" ? r : null;
}

function cacheRating(key: string, rating: SubmissionRating): void {
  const all = readMap<SubmissionRating>(RATINGS_KEY);
  delete all[key];
  all[key] = rating;
  const keys = Object.keys(all);
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_RATINGS))) delete all[old];
  writeMap(RATINGS_KEY, all);
}

async function fetchRating(run: AcceptedRun, optimalComplexity: string): Promise<SubmissionRating | null> {
  try {
    const res = await fetch(apiUrl("/api/patterns/rate-submission"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        code: run.code,
        language: run.language,
        problem: run.title,
        optimalComplexity,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { rating?: SubmissionRating };
    return data.rating && typeof data.rating.optimal === "boolean" ? data.rating : null;
  } catch {
    return null;
  }
}

export type RatingState =
  | { status: "rating" }
  | { status: "rated"; rating: SubmissionRating }
  /** No model configured, the model failed, or the server is unreachable. */
  | { status: "unrated" };

export interface RecentSubmission {
  run: AcceptedRun;
  rating: RatingState;
}

/**
 * The visitor's latest accepted run for any of the pattern's key problems,
 * with its optimality rating (cached per exact code, fetched once otherwise).
 */
export function useRecentSubmission(pattern: Pattern): RecentSubmission | null {
  const [run] = useState(() => latestAcceptedRun(pattern.problems.map((p) => p.slug)));
  const target = pattern.optimalRuntime || pattern.runtime;
  const key = run && target ? ratingKey(run, target) : null;
  const [fetched, setFetched] = useState<{ key: string; rating: SubmissionRating | null } | null>(null);
  const cached = key ? cachedRating(key) : null;

  useEffect(() => {
    if (!run || !key || cached) return;
    let cancelled = false;
    void fetchRating(run, target).then((rating) => {
      if (cancelled) return;
      if (rating) cacheRating(key, rating);
      setFetched({ key, rating });
    });
    return () => {
      cancelled = true;
    };
  }, [run, key, target, cached]);

  if (!run) return null;
  if (!key) return { run, rating: { status: "unrated" } };
  const rating = cached ?? (fetched?.key === key ? fetched.rating : undefined);
  if (rating) return { run, rating: { status: "rated", rating } };
  return { run, rating: { status: rating === null ? "unrated" : "rating" } };
}
