import {
  Hash,
  Zap,
  BookOpen,
  Play,
  Layers,
  Code,
  Network,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";

type FeatureBlock = {
  id: string;
  label: string;
  desc: string;
  icon: LucideIcon;
};

const blocks: FeatureBlock[] = [
  { id: "patterns", label: "Patterns", desc: "Browse algorithm patterns", icon: Hash },
  { id: "speed-apps", label: "Speed Apps", desc: "Timed word & pattern drills", icon: Zap },
  { id: "popular-lists", label: "Popular Lists", desc: "Blind 75, NeetCode & more", icon: BookOpen },
  { id: "submit", label: "Submit", desc: "Solve & run against tests", icon: Play },
  { id: "flashcards", label: "Flashcards", desc: "Spaced-repetition review", icon: Layers },
  { id: "interview-drill", label: "Interview Drill", desc: "Mock interview practice", icon: Code },
  { id: "systems-design", label: "Systems Design", desc: "Four-chapter SD study cards", icon: Network },
];

export function FeatureGrid({ onNavigate }: { onNavigate: (view: string) => void }) {
  return (
    <section id="features">
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 pt-16 sm:pt-24 pb-8 text-center">
        <h2 className="inline-block rounded-xl bg-white/95 px-4 py-2 text-3xl sm:bg-transparent sm:px-0 sm:py-0 sm:text-4xl font-bold tracking-tight text-slate-900 sm:[text-shadow:_0_1px_6px_rgb(0_0_0_/_45%)]">
          Everything in one place
        </h2>
      </div>
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
          {blocks.map((block) => (
            <button
              key={block.id}
              type="button"
              onClick={() => onNavigate(block.id)}
              className="rounded-2xl border border-slate-900/10 bg-white/95 sm:bg-white/50 backdrop-blur-sm hover:bg-white/80 p-6 sm:p-8 text-left transition-colors cursor-pointer group flex flex-col items-start gap-3"
            >
              <div className="flex w-full items-center justify-between">
                <block.icon className="text-cyan-700" size={24} />
                <ArrowUpRight
                  className="text-slate-400 group-hover:text-cyan-700 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  size={20}
                />
              </div>
              <span className="text-lg font-semibold text-slate-900">{block.label}</span>
              <span className="text-sm text-slate-600">{block.desc}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
