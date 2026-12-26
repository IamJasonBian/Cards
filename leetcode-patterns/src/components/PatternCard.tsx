import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { tagColor } from "../data/patterns";
import type { Pattern } from "../data/patterns";
import { CodeCompare } from "./pattern/CodeCompare";
import { PatternProgressLine, PatternTraits, ProblemList, SectionLabel } from "./pattern/PatternDetails";

export function PatternCard({ pattern }: { pattern: Pattern }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-white/85 sm:bg-white/65 backdrop-blur-2xl rounded-2xl shadow-sm border border-slate-900/10 hover:shadow-md transition-shadow">
      <button
        onClick={() => setOpen(!open)}
        className="w-full p-5 flex items-center justify-between text-left cursor-pointer"
      >
        <div className="flex items-center gap-4">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-slate-100/90 sm:bg-slate-100/70 text-slate-500 font-mono text-sm font-bold">
            {pattern.id}
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              {pattern.name}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-medium ${tagColor(pattern.tag)}`}
              >
                {pattern.tag}
              </span>
              <PatternProgressLine pattern={pattern} />
            </div>
          </div>
        </div>
        {open ? (
          <ChevronUp size={20} className="text-slate-500" />
        ) : (
          <ChevronDown size={20} className="text-slate-500" />
        )}
      </button>

      {open && (
        <div className="space-y-5 border-t border-slate-900/5 px-5 pb-5 pt-4">
          <div>
            <div className="mb-1.5">
              <SectionLabel>Key Problems</SectionLabel>
            </div>
            <ProblemList problems={pattern.problems} />
          </div>
          <PatternTraits pattern={pattern} />
          <CodeCompare pattern={pattern} />
        </div>
      )}
    </div>
  );
}
