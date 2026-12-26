import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  fetchProfile,
  fetchSavedProgress,
  PatternProgressContext,
  ProgressApiError,
  saveProgress,
} from "../../lib/patternProgress";
import type { LeetcodeProfile, PatternProgressValue } from "../../lib/patternProgress";

const STORAGE_KEY = "lc.patternProgress.v1";

interface Stored {
  username: string | null;
  solved: string[];
  profile: LeetcodeProfile | null;
}

function readStored(): Stored {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<Stored> | null;
    return {
      username: typeof raw?.username === "string" ? raw.username : null,
      solved: Array.isArray(raw?.solved) ? raw.solved.filter((s) => typeof s === "string") : [],
      profile: raw?.profile ?? null,
    };
  } catch {
    return { username: null, solved: [], profile: null };
  }
}

function message(err: unknown): string {
  return err instanceof ProgressApiError ? err.message : "Sync failed. Try again.";
}

/**
 * Holds the visitor's Patterns-page progress. Local storage gives an instant
 * first paint and an offline fallback; the backend (keyed by the anonymous
 * visitor cookie) is the copy that follows them across reloads and devices
 * sharing that cookie.
 */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(readStored);
  const [username, setUsername] = useState(initial.username);
  const [manual, setManual] = useState(() => new Set(initial.solved));
  const [profile, setProfile] = useState(initial.profile);
  const [status, setStatus] = useState<PatternProgressValue["status"]>("idle");
  const [error, setError] = useState<string | null>(null);
  // Backend writes wait until the saved copy has been merged in, so a fresh
  // tab cannot overwrite it with an empty state.
  const [hydrated, setHydrated] = useState(false);
  const startedWith = useRef(initial);

  const load = useCallback(async (name: string, fresh: boolean): Promise<boolean> => {
    setStatus("syncing");
    setError(null);
    try {
      const next = await fetchProfile(name, fresh);
      setProfile(next);
      setUsername(next.username);
      setStatus("idle");
      return true;
    } catch (err) {
      setError(message(err));
      setStatus("error");
      return false;
    }
  }, []);

  // On mount: merge the backend copy, then refresh the connected profile.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const saved = await fetchSavedProgress();
      if (cancelled) return;
      const local = startedWith.current;
      if (saved) {
        setManual((prev) => new Set([...prev, ...saved.solved]));
      }
      const name = local.username ?? saved?.leetcodeUsername ?? null;
      setHydrated(true);
      if (name) {
        if (!local.username) setUsername(name);
        await load(name, false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ username, solved: [...manual], profile } satisfies Stored)
      );
    } catch {
      // Storage full or blocked: progress still lives in memory and the backend.
    }
  }, [username, manual, profile]);

  useEffect(() => {
    if (!hydrated) return;
    void saveProgress(username, [...manual]);
  }, [hydrated, username, manual]);

  const value = useMemo<PatternProgressValue>(() => {
    const synced = new Set(profile?.recent.map((r) => r.slug) ?? []);
    const solvedSource: PatternProgressValue["solvedSource"] = (slug) =>
      synced.has(slug) ? "synced" : manual.has(slug) ? "manual" : null;
    return {
      username,
      profile,
      status,
      error,
      connect: (name) => load(name.trim(), false),
      sync: () => (username ? load(username, true) : Promise.resolve(false)),
      disconnect: () => {
        setUsername(null);
        setProfile(null);
        setError(null);
        setStatus("idle");
      },
      toggleSolved: (slug) =>
        setManual((prev) => {
          const next = new Set(prev);
          if (next.has(slug)) next.delete(slug);
          else next.add(slug);
          return next;
        }),
      solvedSource,
      solvedCount: (pattern) => pattern.problems.filter((p) => solvedSource(p.slug)).length,
      topicSolved: (pattern) => {
        const topic = pattern.topics[0];
        return (topic && profile?.topics[topic]) || null;
      },
    };
  }, [username, profile, status, error, manual, load]);

  return <PatternProgressContext.Provider value={value}>{children}</PatternProgressContext.Provider>;
}
