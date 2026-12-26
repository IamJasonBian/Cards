import { useCallback, useEffect, useMemo, useState } from "react";
import { Layers, Eye, EyeOff, Sparkles, RotateCcw, X } from "lucide-react";
import {
  flashcards,
  flashcardTags,
  tagStyles,
  type Flashcard,
  type FlashcardProblem,
  type FlashcardTag,
  type VizKind,
} from "../data/flashcards";
import { AlgoViz } from "./algo-viz";
import { apiUrl } from "../lib/api";


type Grade = "again" | "hard" | "good" | "easy";

interface ReviewState {
  cardId: string;
  ease: number;
  interval: number;
  reps: number;
  lapses: number;
  due: number;
  lastReviewed: number | null;
}

interface Stats {
  total: number;
  due: number;
  learning: number;
  mature: number;
  lapsed: number;
}

type Mode = "all" | "due";

interface CardGroup {
  problem: FlashcardProblem | null;
  items: { card: Flashcard; index: number }[];
}

/** Split cards into runs that share a problem, keeping each card's position in the pool. */
function groupByProblem(cards: Flashcard[]): CardGroup[] {
  const groups: CardGroup[] = [];
  cards.forEach((card, index) => {
    const problem = card.problem ?? null;
    const last = groups[groups.length - 1];
    if (last && last.problem === problem) last.items.push({ card, index });
    else groups.push({ problem, items: [{ card, index }] });
  });
  return groups;
}

function formatInterval(days: number): string {
  if (days < 1 / 24) return `${Math.max(1, Math.round(days * 24 * 60))}m`;
  if (days < 1) return `${Math.round(days * 24)}h`;
  if (days < 30) return `${Math.round(days)}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}

const gradeMeta: Record<
  Grade,
  { label: string; hint: string; cls: string; key: string }
> = {
  again: {
    label: "Again",
    hint: "< 10m",
    cls: "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100",
    key: "1",
  },
  hard: {
    label: "Hard",
    hint: "~1d",
    cls: "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100",
    key: "2",
  },
  good: {
    label: "Good",
    hint: "3d+",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
    key: "3",
  },
  easy: {
    label: "Easy",
    hint: "4d+",
    cls: "bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100",
    key: "4",
  },
};

export function Flashcards() {
  const [reviews, setReviews] = useState<Record<string, ReviewState>>({});
  const [stats, setStats] = useState<Stats | null>(null);
  const [serverUp, setServerUp] = useState<boolean | null>(null);
  const [activeTag, setActiveTag] = useState<FlashcardTag | "all">("all");
  const [mode, setMode] = useState<Mode>("all");
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [vizOpen, setVizOpen] = useState<VizKind | null>(null);

  const refreshReviews = useCallback(async () => {
    try {
      const [rRes, sRes] = await Promise.all([
        fetch(apiUrl("/api/reviews"), { credentials: "include" }),
        fetch(apiUrl("/api/stats"), { credentials: "include" }),
      ]);
      if (!rRes.ok || !sRes.ok) throw new Error("bad status");
      const rData = (await rRes.json()) as { reviews: ReviewState[] };
      const sData = (await sRes.json()) as Stats;
      const map: Record<string, ReviewState> = {};
      for (const r of rData.reviews) map[r.cardId] = r;
      setReviews(map);
      setStats(sData);
      setServerUp(true);
    } catch {
      setServerUp(false);
    }
  }, []);

  useEffect(() => {
    void refreshReviews();
  }, [refreshReviews]);

  // Cards the current mode allows, across every tag. The pill counts come from here.
  const available = useMemo<Flashcard[]>(() => {
    if (mode === "all") return flashcards;
    const now = Date.now();
    return flashcards.filter((c) => {
      const r = reviews[c.id];
      return !r || r.due <= now;
    });
  }, [mode, reviews]);

  const pool = useMemo<Flashcard[]>(
    () => (activeTag === "all" ? available : available.filter((c) => c.tag === activeTag)),
    [activeTag, available]
  );

  const selectTag = (tag: FlashcardTag | "all") => {
    setActiveTag(tag);
    setFlipped(false);
    setIdx(0);
  };

  useEffect(() => {
    if (idx >= pool.length) setIdx(0);
  }, [pool.length, idx]);

  const card = pool[idx] ?? null;
  const cardReview = card ? reviews[card.id] ?? null : null;

  const grade = useCallback(
    async (g: Grade) => {
      if (!card) return;
      // optimistic: move forward
      const nextIdx = Math.min(pool.length - 1, idx + 1);
      setFlipped(false);
      setIdx(idx + 1 >= pool.length ? 0 : nextIdx);
      try {
        const res = await fetch(apiUrl("/api/reviews"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ cardId: card.id, grade: g }),
        });
        if (!res.ok) throw new Error("bad");
        const data = (await res.json()) as { state: ReviewState };
        setReviews((prev) => ({ ...prev, [card.id]: data.state }));
        // refresh stats lazily
        void fetch(apiUrl("/api/stats"), { credentials: "include" })
          .then((r) => r.json())
          .then((s) => setStats(s as Stats))
          .catch(() => {});
      } catch {
        setServerUp(false);
      }
    },
    [card, idx, pool.length]
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (vizOpen) {
        if (e.key === "Escape") setVizOpen(null);
        return;
      }
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === "ArrowLeft") {
        setFlipped(false);
        setIdx((i) => (i - 1 + pool.length) % Math.max(1, pool.length));
      } else if (e.key === "ArrowRight") {
        setFlipped(false);
        setIdx((i) => (i + 1) % Math.max(1, pool.length));
      } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
        const map: Record<string, Grade> = { "1": "again", "2": "hard", "3": "good", "4": "easy" };
        void grade(map[e.key]);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flipped, pool.length, grade, vizOpen]);

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900 mb-2 flex items-center gap-3">
          <Layers className="text-cyan-600" size={28} />
          Flashcards
        </h1>
        <p className="text-slate-700 text-sm">
          Anki-style spaced-repetition deck. Rate each card to schedule the next
          review. Linked to local backend at <code className="bg-slate-100/90 sm:bg-slate-100/70 px-1 rounded text-xs">/api</code>.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        <StatPill label="Deck" value={flashcards.length} color="text-slate-700" />
        <StatPill label="Reviewed" value={stats?.total ?? 0} color="text-cyan-600" />
        <StatPill label="Due" value={stats?.due ?? 0} color="text-rose-600" />
        <StatPill label="Learning" value={stats?.learning ?? 0} color="text-amber-700" />
        <StatPill label="Mature" value={stats?.mature ?? 0} color="text-emerald-700" />
      </div>

      {serverUp === false && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
          Backend unreachable at <code>/api</code>. Run{" "}
          <code className="bg-amber-50 px-1 rounded">npm run server</code> in a separate terminal — reviews won't persist without it.
        </div>
      )}

      {/* Filter row */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button
          onClick={() => {
            setMode(mode === "due" ? "all" : "due");
            setIdx(0);
          }}
          className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors cursor-pointer ${
            mode === "due"
              ? "bg-rose-50 text-rose-700 border-rose-200"
              : "bg-slate-100/90 sm:bg-slate-100/70 text-slate-700 border-slate-900/10 hover:bg-slate-900/5"
          }`}
        >
          {mode === "due" ? "Due only" : "All cards"}
        </button>
        <div className="w-px h-5 bg-slate-900/10 mx-1" />
        <button
          onClick={() => selectTag("all")}
          className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
            activeTag === "all"
              ? "bg-cyan-100 text-cyan-700 border-cyan-500/30"
              : "bg-slate-100/90 sm:bg-slate-100/70 text-slate-500 border-slate-900/10 hover:bg-slate-900/5"
          }`}
        >
          all <span className="opacity-60 tabular-nums">{available.length}</span>
        </button>
        {flashcardTags.map((t) => (
          <button
            key={t}
            onClick={() => selectTag(activeTag === t ? "all" : t)}
            aria-pressed={activeTag === t}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
              activeTag === t
                ? tagStyles[t]
                : "bg-slate-100/90 sm:bg-slate-100/70 text-slate-500 border-slate-900/10 hover:bg-slate-900/5"
            }`}
          >
            {t}{" "}
            <span className="opacity-60 tabular-nums">
              {available.filter((c) => c.tag === t).length}
            </span>
          </button>
        ))}
      </div>

      {/* Cards held by the selected pill */}
      {activeTag !== "all" && pool.length > 0 && (
        <div className="mb-4 rounded-2xl border border-slate-900/10 bg-white/85 sm:bg-white/65 backdrop-blur-2xl p-3 flex flex-col gap-3">
          {groupByProblem(pool).map((group) => (
            <div key={group.items[0].card.id}>
              {group.problem && (
                <a
                  href={group.problem.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block mb-1.5 text-xs font-medium text-slate-500 hover:text-cyan-700 hover:underline"
                >
                  {group.problem.title} ↗
                </a>
              )}
              <div className="flex flex-wrap gap-2">
                {group.items.map(({ card: c, index }) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setFlipped(false);
                      setIdx(index);
                    }}
                    aria-current={index === idx ? "true" : undefined}
                    className={`px-3 py-1.5 rounded-xl text-xs text-left font-medium transition-colors cursor-pointer ${
                      index === idx
                        ? tagStyles[c.tag]
                        : "border border-slate-900/10 text-slate-700 hover:bg-slate-900/5"
                    }`}
                  >
                    {c.q}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Card */}
      {card ? (
        <>
          <div
            className="relative mx-auto mb-3"
            style={{ perspective: "1200px", maxWidth: "720px", minHeight: "360px" }}
          >
            <div
              onClick={() => setFlipped((f) => !f)}
              className="relative w-full cursor-pointer transition-transform duration-500"
              style={{
                transformStyle: "preserve-3d",
                transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
                minHeight: "360px",
              }}
            >
              {/* Front */}
              <div
                className="absolute inset-0 bg-white/85 sm:bg-white/65 backdrop-blur-2xl rounded-2xl border border-slate-900/10 shadow-sm flex flex-col items-center justify-center p-8"
                style={{ backfaceVisibility: "hidden" }}
              >
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold mb-4 ${tagStyles[card.tag]}`}
                >
                  {card.tag}
                </span>
                {card.problem && (
                  <p className="text-xs text-slate-500 text-center mb-1">{card.problem.title}</p>
                )}
                <h2 className="text-2xl font-semibold text-slate-900 text-center mb-2">
                  {card.q}
                </h2>
                <p className="text-sm text-slate-500 text-center">{card.hint}</p>
                <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
                  <EyeOff size={12} />
                  click / space to flip
                </div>
              </div>

              {/* Back */}
              <div
                className="absolute inset-0 bg-[#3a3a3c]/55 backdrop-blur-2xl rounded-2xl border border-slate-900/10 shadow-sm p-5 overflow-auto"
                style={{
                  backfaceVisibility: "hidden",
                  transform: "rotateY(180deg)",
                }}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                    Implementation
                  </span>
                  <div className="flex items-center gap-2">
                    {card.viz && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setVizOpen(card.viz ?? null);
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded-full text-xs text-violet-700 hover:bg-violet-50 border border-violet-200 transition-colors cursor-pointer"
                      >
                        <Sparkles size={12} />
                        Visualize
                      </button>
                    )}
                    <Eye size={12} className="text-slate-500" />
                  </div>
                </div>
                <pre className="bg-white/[0.08] text-slate-900 rounded-xl p-3 text-xs overflow-auto font-mono leading-relaxed border border-slate-900/5">
                  <code>{card.code}</code>
                </pre>
                <p className="text-xs text-slate-500 mt-3 italic">{card.note}</p>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="max-w-[720px] mx-auto">
            <div className="flex items-center justify-between mb-3 text-xs text-slate-500">
              <span>
                {idx + 1} / {pool.length}
              </span>
              <span>
                {cardReview
                  ? `reps ${cardReview.reps} · ease ${cardReview.ease.toFixed(2)} · next ${formatInterval(cardReview.interval)}`
                  : "new card"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setFlipped(false);
                    setIdx((i) => (i - 1 + pool.length) % pool.length);
                  }}
                  className="px-2.5 py-1 rounded-full border border-slate-900/10 hover:bg-slate-900/5 transition-colors cursor-pointer"
                >
                  ←
                </button>
                <button
                  onClick={() => {
                    setFlipped(false);
                    setIdx((i) => (i + 1) % pool.length);
                  }}
                  className="px-2.5 py-1 rounded-full border border-slate-900/10 hover:bg-slate-900/5 transition-colors cursor-pointer"
                >
                  →
                </button>
              </div>
            </div>

            {flipped ? (
              <div className="grid grid-cols-4 gap-2">
                {(Object.keys(gradeMeta) as Grade[]).map((g) => (
                  <button
                    key={g}
                    onClick={() => grade(g)}
                    className={`flex flex-col items-center justify-center gap-0.5 py-3 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${gradeMeta[g].cls}`}
                  >
                    <span>{gradeMeta[g].label}</span>
                    <span className="text-[10px] opacity-70">
                      {gradeMeta[g].key} · {gradeMeta[g].hint}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <button
                onClick={() => setFlipped(true)}
                className="w-full py-3 rounded-xl bg-cyan-600 text-white font-medium hover:bg-cyan-700 transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw size={16} />
                Show answer
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="text-center text-sm text-slate-500 py-12 bg-white/85 sm:bg-white/65 backdrop-blur-2xl rounded-2xl border border-slate-900/10">
          Nothing to review here.{" "}
          <button
            onClick={() => {
              setMode("all");
              selectTag("all");
            }}
            className="text-cyan-600 hover:underline cursor-pointer"
          >
            Show all cards
          </button>
        </div>
      )}

      {/* Viz modal */}
      {vizOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setVizOpen(null)}
        >
          <div
            className="bg-[#fffdf7] rounded-md shadow-[6px_6px_0_#1e1e1e] w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden relative border-2 border-[#1e1e1e]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setVizOpen(null)}
              className="absolute top-2 right-2 z-10 p-1.5 rounded text-[#1e1e1e] hover:bg-[#1e1e1e]/10 cursor-pointer"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <AlgoViz kind={vizOpen} />
          </div>
        </div>
      )}
    </div>
  );
}

function StatPill({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="bg-white/85 sm:bg-white/65 backdrop-blur-2xl rounded-xl border border-slate-900/10 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wide text-slate-500 font-medium">
        {label}
      </p>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
    </div>
  );
}
