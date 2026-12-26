import type { ReactNode } from "react";
import { Check, ExternalLink, Hash } from "lucide-react";
import type { Difficulty, Pattern, Problem } from "../../data/patterns";
import { usePatternProgress } from "../../lib/patternProgress";

const DIFFICULTY: Record<Difficulty, { label: string; text: string; dot: string }> = {
  Easy: { label: "Easy", text: "text-emerald-600", dot: "bg-emerald-500" },
  Medium: { label: "Medium", text: "text-amber-600", dot: "bg-amber-500" },
  Hard: { label: "Hard", text: "text-rose-600", dot: "bg-rose-500" },
};

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{children}</span>
  );
}

/** Tick control for one problem. Synced solves are read-only; manual ticks toggle. */
function SolvedToggle({ problem }: { problem: Problem }) {
  const progress = usePatternProgress();
  if (!progress) {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center">
        <span className={`h-2 w-2 rounded-full ${DIFFICULTY[problem.difficulty].dot}`} />
      </span>
    );
  }
  const source = progress.solvedSource(problem.slug);
  const label =
    source === "synced"
      ? `${problem.name}: solved on LeetCode`
      : source === "manual"
      ? `${problem.name}: marked solved. Click to unmark`
      : `Mark ${problem.name} as solved`;
  return (
    <button
      type="button"
      onClick={() => progress.toggleSolved(problem.slug)}
      disabled={source === "synced"}
      aria-pressed={source !== null}
      aria-label={label}
      title={label}
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full cursor-pointer disabled:cursor-default group/tick"
    >
      {source ? (
        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-slate-950">
          <Check size={11} strokeWidth={3.5} />
        </span>
      ) : (
        <span className="h-4 w-4 rounded-full border border-slate-500 group-hover/tick:border-cyan-400 transition-colors" />
      )}
    </button>
  );
}

/**
 * Problems as a column list of links (they are the only navigable items in a
 * pattern, so they read as links rather than chips). Inside a ProgressProvider
 * each row gets a solved tick; otherwise a difficulty dot fills the slot.
 */
export function ProblemList({ problems }: { problems: Problem[] }) {
  return (
    <div className="@container">
      <ul className="grid gap-x-6 @xl:grid-cols-2 @5xl:grid-cols-3">
        {problems.map((p) => {
          const d = DIFFICULTY[p.difficulty];
          return (
            <li key={p.slug} className="flex min-w-0 items-center gap-1">
              <SolvedToggle problem={p} />
              <a
                href={`https://leetcode.com/problems/${p.slug}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1.5 text-sm text-slate-800 hover:bg-slate-900/5 hover:text-cyan-700 transition-colors"
              >
                <span className="truncate">{p.name}</span>
                <ExternalLink
                  size={12}
                  className="shrink-0 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity"
                />
                <span className={`ml-auto shrink-0 text-xs font-medium ${d.text}`}>{d.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * One-line progress summary under a pattern title: key problems solved, plus
 * the visitor's synced LeetCode total for the pattern's topic when known.
 */
export function PatternProgressLine({ pattern, compact = false }: { pattern: Pattern; compact?: boolean }) {
  const progress = usePatternProgress();
  const total = pattern.problems.length;
  const done = progress?.solvedCount(pattern) ?? 0;
  const topic = progress?.topicSolved(pattern) ?? null;
  const tracking = progress !== null && (done > 0 || progress.profile !== null);

  if (compact) {
    return (
      <span
        className={`flex items-center gap-0.5 text-[10px] ${
          tracking && done === total ? "text-emerald-600" : "text-slate-500"
        }`}
      >
        <Hash size={8} />
        {tracking ? `${done}/${total}` : total}
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
      <span className="flex items-center gap-1">
        <Hash size={12} />
        {tracking ? `${done} of ${total} key problems` : `${total} key problems`}
      </span>
      {topic && (
        <span>
          · <span className="font-medium text-slate-700">{topic.solved}</span> solved in {topic.name}
        </span>
      )}
    </span>
  );
}

/** Techniques are ideas (plain tags); structures are things you type (inline code). */
export function PatternTraits({ pattern }: { pattern: Pattern }) {
  if (pattern.techniques.length === 0 && pattern.dataStructures.length === 0) return null;
  return (
    <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[7rem_1fr] sm:gap-y-3">
      {pattern.techniques.length > 0 && (
        <>
          <dt className="sm:pt-0.5">
            <SectionLabel>Techniques</SectionLabel>
          </dt>
          <dd className="flex flex-wrap gap-1.5">
            {pattern.techniques.map((t) => (
              <span
                key={t}
                className="rounded-md border border-slate-900/15 px-2 py-0.5 text-xs text-slate-700"
              >
                {t}
              </span>
            ))}
          </dd>
        </>
      )}
      {pattern.dataStructures.length > 0 && (
        <>
          <dt className="sm:pt-0.5">
            <SectionLabel>Structures</SectionLabel>
          </dt>
          <dd className="flex flex-wrap gap-1.5">
            {pattern.dataStructures.map((d) => (
              <code
                key={d}
                className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800"
              >
                {d}
              </code>
            ))}
          </dd>
        </>
      )}
    </dl>
  );
}
