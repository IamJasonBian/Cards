import { usePatternProgress } from "../../lib/patternProgress";

/** Patterns page footer: shows the connected visitor's total instead of a fixed number. */
export function PatternsFooter() {
  const profile = usePatternProgress()?.profile ?? null;
  return (
    <footer className="mt-12 pb-8 text-center text-xs text-slate-500">
      {profile && `${profile.solved.all} problems solved by ${profile.username} | `}
      Data from LeetCode via alfa-leetcode-api and neetcode-gh
    </footer>
  );
}
