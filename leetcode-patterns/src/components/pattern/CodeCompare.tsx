import { Fragment, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Check, Copy, Info } from "lucide-react";
import { diffLines } from "../../lib/lineDiff";
import { highlightPython } from "../../lib/pyHighlight";
import type { TokenKind } from "../../lib/pyHighlight";
import type { Pattern } from "../../data/patterns";
import { useRecentSubmission } from "../../lib/recentSubmissions";
import type { RecentSubmission } from "../../lib/recentSubmissions";

const TOKEN_CLASS: Record<TokenKind, string> = {
  plain: "",
  comment: "text-slate-500 italic",
  string: "text-emerald-700",
  number: "text-orange-700",
  keyword: "text-violet-700",
  builtin: "text-teal-700",
  def: "text-blue-700",
};

type Mark = "added" | "removed";

const MARK_CLASS: Record<Mark, string> = {
  added: "border-emerald-500 bg-emerald-500/10",
  removed: "border-rose-500/70 bg-rose-500/5",
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable (insecure context / denied): leave the label as is.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : "Copy code"}
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-slate-500 hover:bg-slate-900/10 hover:text-slate-800 transition-colors cursor-pointer"
    >
      {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function CodePane({
  title,
  complexity,
  code,
  marks,
  mark,
  className = "",
  badge,
  detail,
  optimal = false,
  plain = false,
}: {
  title: string;
  complexity?: string;
  code: string;
  marks?: Set<number>;
  mark?: Mark;
  className?: string;
  /** Shown next to the title, e.g. the optimality verdict. */
  badge?: ReactNode;
  /** A row under the header, e.g. which problem the submission is for. */
  detail?: ReactNode;
  /** Green frame: this code was rated optimal. */
  optimal?: boolean;
  /** Skip Python highlighting (the code is in another language). */
  plain?: boolean;
}) {
  const lines = useMemo(
    () =>
      plain
        ? code.split("\n").map((text) => [{ kind: "plain" as const, text }])
        : highlightPython(code),
    [code, plain]
  );
  // Long complexity notes get their own row instead of being cut off in the header.
  const longComplexity = (complexity?.length ?? 0) > 36;
  return (
    <div
      className={`min-w-0 overflow-hidden rounded-xl border bg-slate-100/90 ${
        optimal ? "border-emerald-500 ring-1 ring-emerald-500/40" : "border-slate-900/10"
      } ${className}`}
    >
      <div className="flex items-center gap-3 border-b border-slate-900/10 px-3 py-1.5">
        <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-slate-600">{title}</span>
        {badge}
        {complexity && !longComplexity && (
          <span className="min-w-0 truncate font-mono text-xs text-slate-500">{complexity}</span>
        )}
        <span className="ml-auto shrink-0">
          <CopyButton text={code} />
        </span>
      </div>
      {complexity && longComplexity && (
        <p className="border-b border-slate-900/10 px-3 py-1.5 font-mono text-xs leading-relaxed text-slate-500">
          {complexity}
        </p>
      )}
      {detail && (
        <p className="border-b border-slate-900/10 px-3 py-1.5 text-xs leading-relaxed text-slate-500">
          {detail}
        </p>
      )}
      <pre className="overflow-x-auto font-mono text-[13px] leading-relaxed text-slate-900">
        {/* Each line is a full-width inline-block followed by a real newline, so
            a marked line can carry its own background while selecting and
            copying by hand still yields exactly the source text. */}
        <code className="block min-w-max py-3">
          {lines.map((tokens, i) => (
            <Fragment key={i}>
              <span
                className={`inline-block w-full border-l-2 px-4 ${
                  mark && marks?.has(i) ? MARK_CLASS[mark] : "border-transparent"
                }`}
              >
                {tokens.map((t, k) => (
                  <span key={k} className={TOKEN_CLASS[t.kind]}>
                    {t.text}
                  </span>
                ))}
              </span>
              {"\n"}
            </Fragment>
          ))}
        </code>
      </pre>
    </div>
  );
}

/**
 * Reference and optimal solutions for a pattern. Side by side when the
 * container is wide enough, tabbed otherwise. Lines that differ are marked
 * from an automatic diff, so pattern authors annotate nothing.
 */
export function CodeCompare({ pattern }: { pattern: Pattern }) {
  const [tab, setTab] = useState<"reference" | "optimal">("reference");
  const hasOptimal = pattern.optimalCode.trim() !== "";

  // A visitor's latest accepted run for one of this pattern's key problems
  // takes the reference pane; they can switch back to the curated reference.
  const recent = useRecentSubmission(pattern);
  const [showMine, setShowMine] = useState(true);
  const mine = recent && showMine ? recent : null;
  const leftCode = mine ? mine.run.code : pattern.code;
  const leftTitle = mine ? "Your submission" : "Reference";
  const rated = mine?.rating.status === "rated" ? mine.rating.rating : null;
  const leftProps = {
    title: leftTitle,
    code: leftCode,
    badge: mine ? <RatingBadge submission={mine} /> : undefined,
    detail: mine ? <SubmissionDetail submission={mine} /> : undefined,
    optimal: rated?.optimal === true,
    plain: mine !== null && mine.run.language !== "python",
  };
  const switchButton = recent && (
    <button
      type="button"
      onClick={() => setShowMine(!showMine)}
      className="rounded-md px-2 py-1 text-xs text-cyan-700 hover:bg-slate-900/10 transition-colors cursor-pointer"
    >
      {showMine ? "Show reference" : "Show my submission"}
    </button>
  );

  const diff = useMemo(
    () => (hasOptimal ? diffLines(leftCode, pattern.optimalCode) : null),
    [hasOptimal, leftCode, pattern.optimalCode]
  );
  // With almost nothing in common the two are different programs, and marking
  // every line would say nothing.
  const showMarks = diff !== null && diff.shared >= 3;

  const sameComplexity =
    !mine && hasOptimal && pattern.runtime !== "" && pattern.runtime === pattern.optimalRuntime;
  const leftComplexity = mine
    ? rated
      ? `Time: ${rated.time} | Space: ${rated.space}`
      : undefined
    : pattern.runtime;

  if (!hasOptimal) {
    return (
      <div>
        {switchButton && <div className="mb-2 flex justify-end">{switchButton}</div>}
        <CodePane {...leftProps} complexity={leftComplexity} />
        {pattern.optimalNote && <Note text={pattern.optimalNote} />}
      </div>
    );
  }

  const tabClass = (active: boolean) =>
    `rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
      active ? "bg-cyan-100 text-cyan-700" : "text-slate-600 hover:bg-slate-900/10"
    }`;

  return (
    <div className="@container">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2">
        <div role="tablist" aria-label="Solution version" className="flex gap-1 @4xl:hidden">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "reference"}
            onClick={() => setTab("reference")}
            className={tabClass(tab === "reference")}
          >
            {mine ? "Yours" : "Reference"}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "optimal"}
            onClick={() => setTab("optimal")}
            className={tabClass(tab === "optimal")}
          >
            Optimal
          </button>
        </div>
        {sameComplexity && (
          <span className="font-mono text-xs text-slate-500">
            {pattern.runtime} <span className="font-sans">· both versions</span>
          </span>
        )}
        {switchButton}
        {showMarks && (
          <span className="ml-auto hidden items-center gap-3 text-xs text-slate-500 @4xl:flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-0.5 rounded bg-rose-500/70" /> only in {mine ? "yours" : "reference"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-0.5 rounded bg-emerald-500" /> new in optimal
            </span>
          </span>
        )}
      </div>

      <div className="grid gap-3 @4xl:grid-cols-2">
        <CodePane
          {...leftProps}
          complexity={sameComplexity ? undefined : leftComplexity}
          marks={showMarks ? diff.removed : undefined}
          mark="removed"
          className={tab === "reference" ? "" : "hidden @4xl:block"}
        />
        <CodePane
          title="Optimal"
          complexity={sameComplexity ? undefined : pattern.optimalRuntime}
          code={pattern.optimalCode}
          marks={showMarks ? diff.added : undefined}
          mark="added"
          className={tab === "optimal" ? "" : "hidden @4xl:block"}
        />
      </div>

      {pattern.optimalNote && <Note text={pattern.optimalNote} />}
    </div>
  );
}

function RatingBadge({ submission }: { submission: RecentSubmission }) {
  const { rating } = submission;
  if (rating.status === "rated" && rating.rating.optimal) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
        <Check size={12} /> Optimal
      </span>
    );
  }
  const label =
    rating.status === "rated" ? "Not optimal" : rating.status === "rating" ? "Rating…" : "Not rated";
  return (
    <span className="shrink-0 rounded-full bg-slate-900/10 px-2 py-0.5 text-xs font-medium text-slate-600">
      {label}
    </span>
  );
}

function SubmissionDetail({ submission }: { submission: RecentSubmission }) {
  const { run, rating } = submission;
  const when = new Date(run.ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return (
    <>
      {run.title} · {run.language} · accepted {when}
      {rating.status === "rated" && rating.rating.reason && <> · {rating.rating.reason}</>}
      {rating.status === "unrated" && <> · could not be rated right now</>}
    </>
  );
}

function Note({ text }: { text: string }) {
  return (
    <div className="mt-3 flex gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm leading-relaxed text-slate-800">
      <Info size={16} className="mt-0.5 shrink-0 text-emerald-600" />
      <p>
        <span className="font-medium text-emerald-700">Why optimal. </span>
        {text}
      </p>
    </div>
  );
}
