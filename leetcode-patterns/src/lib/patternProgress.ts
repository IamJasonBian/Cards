// Per-visitor progress on the Patterns page: an optional synced LeetCode
// username (public profile only) plus problems ticked by hand.
//
// State lives in ProgressProvider (src/components/pattern/ProgressProvider.tsx);
// this module holds the shared types, the context and the API calls.

import { createContext, useContext } from "react";
import { apiUrl } from "./api";
import type { Pattern } from "./patternFile";

export interface LeetcodeProfile {
  username: string;
  solved: { all: number; easy: number; medium: number; hard: number };
  topics: Record<string, { name: string; solved: number }>;
  recent: { slug: string; title: string; timestamp: number }[];
  fetchedAt: number;
}

export interface SavedProgress {
  leetcodeUsername: string | null;
  solved: string[];
  updatedAt: number;
}

export type SolvedSource = "synced" | "manual";

export interface PatternProgressValue {
  username: string | null;
  profile: LeetcodeProfile | null;
  status: "idle" | "syncing" | "error";
  error: string | null;
  /** Look up a username and, if it exists, start tracking it. */
  connect: (username: string) => Promise<boolean>;
  /** Re-fetch the connected profile, bypassing the server cache. */
  sync: () => Promise<boolean>;
  disconnect: () => void;
  toggleSolved: (slug: string) => void;
  solvedSource: (slug: string) => SolvedSource | null;
  /** How many of the pattern's key problems are solved (synced or ticked). */
  solvedCount: (pattern: Pattern) => number;
  /** Synced solved count for the pattern's first LeetCode topic, if known. */
  topicSolved: (pattern: Pattern) => { name: string; solved: number } | null;
}

export const PatternProgressContext = createContext<PatternProgressValue | null>(null);

/** Null outside a ProgressProvider, so shared components can render without one. */
export function usePatternProgress(): PatternProgressValue | null {
  return useContext(PatternProgressContext);
}

export class ProgressApiError extends Error {}

async function readJson<T>(res: Response): Promise<T & { error?: string }> {
  try {
    return (await res.json()) as T & { error?: string };
  } catch {
    // An HTML body here means this backend predates the route.
    throw new ProgressApiError("LeetCode sync is not available on this server yet.");
  }
}

export async function fetchProfile(username: string, fresh = false): Promise<LeetcodeProfile> {
  let res: Response;
  try {
    res = await fetch(
      apiUrl(`/api/leetcode/profile/${encodeURIComponent(username)}${fresh ? "?fresh=1" : ""}`),
      { credentials: "include" }
    );
  } catch {
    throw new ProgressApiError("Could not reach the server. Check your connection and try again.");
  }
  const body = await readJson<{ profile?: LeetcodeProfile }>(res);
  if (!res.ok || !body.profile) {
    throw new ProgressApiError(body.error ?? `Sync failed (${res.status}).`);
  }
  return body.profile;
}

/** Saved progress for this visitor, or null when the backend has none / cannot store it. */
export async function fetchSavedProgress(): Promise<SavedProgress | null> {
  try {
    const res = await fetch(apiUrl("/api/patterns/progress"), { credentials: "include" });
    if (!res.ok) return null;
    const body = (await res.json()) as { progress?: SavedProgress | null };
    return body.progress ?? null;
  } catch {
    return null;
  }
}

/** Best-effort save; local storage remains the fallback when this fails. */
export async function saveProgress(leetcodeUsername: string | null, solved: string[]): Promise<void> {
  try {
    await fetch(apiUrl("/api/patterns/progress"), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leetcodeUsername, solved }),
    });
  } catch {
    // Offline or backend without storage: nothing to do.
  }
}
