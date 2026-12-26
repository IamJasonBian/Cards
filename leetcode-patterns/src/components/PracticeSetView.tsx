import { ArrowLeft, ExternalLink, RotateCw } from "lucide-react";
import { useRef, useState } from "react";
import { tagColor } from "../data/patterns";
import type { Pattern, Problem } from "../data/patterns";
import { CodeCompare } from "./pattern/CodeCompare";
import { PatternProgressLine, PatternTraits, ProblemList } from "./pattern/PatternDetails";

export function PracticeSetView({
  pattern,
  relatedProblems,
  onBack,
  onRotate,
}: {
  pattern: Pattern;
  relatedProblems: Problem[];
  onBack: () => void;
  onRotate: () => void;
}) {
  const coreProblems = pattern.problems.slice(0, 10);
  const [spinning, setSpinning] = useState(false);
  const spinTimer = useRef<number | undefined>(undefined);

  // Spin the rotate icon for 500ms on each rotation. Driven by the click handler
  // (an event) rather than an effect reacting to the relatedProblems prop.
  function handleRotate() {
    onRotate();
    setSpinning(true);
    window.clearTimeout(spinTimer.current);
    spinTimer.current = window.setTimeout(() => setSpinning(false), 500);
  }

  return (
    <div>
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-4 cursor-pointer"
      >
        <ArrowLeft size={14} />
        Back to all patterns
      </button>

      <div className="flex items-center gap-3 mb-6">
        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-slate-100/90 sm:bg-slate-100/70 text-slate-500 font-mono text-sm font-bold">
          {pattern.id}
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">{pattern.name}</h2>
          <div className="flex items-center gap-2 mt-0.5">
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-medium ${tagColor(pattern.tag)}`}
            >
              {pattern.tag}
            </span>
            <PatternProgressLine pattern={pattern} />
          </div>
        </div>
      </div>

      <div className="bg-white/85 sm:bg-white/65 backdrop-blur-2xl rounded-2xl border border-slate-900/10 p-5 mb-4">
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-3">
          Core Problems ({coreProblems.length})
        </p>
        <ProblemList problems={coreProblems} />
      </div>

      {relatedProblems.length > 0 && (
        <div className="bg-white/85 sm:bg-white/65 backdrop-blur-2xl rounded-2xl border border-slate-900/10 p-5 mb-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Related Problems — {pattern.tag} tag ({relatedProblems.length})
            </p>
            <button
              onClick={handleRotate}
              title="Rotate to a new set"
              className="flex items-center gap-1 px-2 py-1 rounded-full text-xs text-cyan-600 hover:text-cyan-700 hover:bg-slate-900/5 border border-transparent hover:border-cyan-500/30 transition-colors cursor-pointer"
            >
              <RotateCw size={12} className={spinning ? "animate-spin" : ""} />
              Rotate
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {relatedProblems.map((p) => (
              <a
                key={p.slug}
                href={`https://leetcode.com/problems/${p.slug}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-cyan-100 border border-cyan-500/30 rounded-full text-xs text-cyan-700 hover:bg-cyan-200 hover:border-cyan-500/40 transition-colors"
              >
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full ${
                    p.difficulty === "Easy"
                      ? "bg-emerald-500"
                      : p.difficulty === "Medium"
                      ? "bg-amber-500"
                      : "bg-rose-500"
                  }`}
                />
                {p.name}
                <ExternalLink size={10} />
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white/85 sm:bg-white/65 backdrop-blur-2xl rounded-2xl border border-slate-900/10 p-5 mb-4">
        <PatternTraits pattern={pattern} />
      </div>

      <div className="bg-white/85 sm:bg-white/65 backdrop-blur-2xl rounded-2xl border border-slate-900/10 p-5">
        <CodeCompare pattern={pattern} />
      </div>
    </div>
  );
}
