import { Fragment, useState, useEffect, useRef } from "react";
import { BookOpen, ChevronDown, Code, Filter, FlaskConical, Layers, Network, Play, Sigma, Zap } from "lucide-react";
import { patterns, tags } from "./data/patterns";
import type { Pattern, Problem } from "./data/patterns";
import { PatternCard } from "./components/PatternCard";
import { InterviewChecklist } from "./components/InterviewChecklist";
import { DSReference } from "./components/DSReference";
import { PatternSidebar } from "./components/PatternSidebar";
import { LeetcodeConnect } from "./components/pattern/LeetcodeConnect";
import { PatternsFooter } from "./components/pattern/PatternsFooter";
import { ProgressProvider } from "./components/pattern/ProgressProvider";
import { PracticeSetView } from "./components/PracticeSetView";
import { WordHunt } from "./components/WordHunt";
import { InterviewBinaries } from "./components/InterviewBinaries";
import { RandomProblem } from "./components/RandomProblem";
import { PopularLists } from "./components/PopularLists";
import { Flashcards } from "./components/Flashcards";
import { InterviewDrill } from "./components/InterviewDrill";
import { Theory } from "./components/Theory";
import { SystemsDesign } from "./components/SystemsDesign";
import { Blind75Submit } from "./components/Blind75Submit";
import { Landing } from "./components/Landing";
import { Donate } from "./components/Donate";
import { SeasonalEffects } from "./components/seasonal/SeasonalEffects";
import { parseRoute, pushHash, type LandingSection, type View } from "./lib/hashRoute";
import {
  fetchRandomWallpaper,
  getPreloadedWallpaper,
  prefetchNextWallpaper,
} from "./lib/wallpaper";

/** Pattern id from `#patterns/<id>`, or null. */
function patternIdFromHash(hash: string): number | null {
  const route = parseRoute(hash);
  if (route.view !== "patterns" || !route.rest[0]) return null;
  const id = Number(route.rest[0]);
  return patterns.some((p) => p.id === id) ? id : null;
}

function getRelatedProblems(
  selected: Pattern,
  allPatterns: Pattern[],
  count = 5
): Problem[] {
  const coreSlugs = new Set(selected.problems.slice(0, 10).map((p) => p.slug));
  const pool: Problem[] = [];

  for (const pattern of allPatterns) {
    if (pattern.id === selected.id) continue;
    if (pattern.tag !== selected.tag) continue;
    for (const problem of pattern.problems) {
      if (!coreSlugs.has(problem.slug)) {
        pool.push(problem);
      }
    }
  }

  // Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, count);
}

const EXPERIMENTAL_VIEWS = ["submit", "flashcards", "interview-drill", "theory"] as const;
type ExperimentalView = (typeof EXPERIMENTAL_VIEWS)[number];
const isExperimental = (v: View): v is ExperimentalView =>
  (EXPERIMENTAL_VIEWS as readonly string[]).includes(v);

function App() {
  // The URL hash is the route: `#<view>` (plus view-owned sub-paths) or a
  // landing section id. No hash, or one we do not know, is the landing page.
  const [view, setView] = useState<View>(() => parseRoute(window.location.hash).view);
  const [landingSection, setLandingSection] = useState<LandingSection | null>(
    () => parseRoute(window.location.hash).landingSection
  );
  // Repeat visits render the wallpaper prefetched by the previous visit
  // synchronously — zero network round trips before the background paints.
  const [wallpaper, setWallpaper] = useState<string | null>(getPreloadedWallpaper);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [experimentalOpen, setExperimentalOpen] = useState(false);
  const experimentalRef = useRef<HTMLDivElement | null>(null);
  const [selectedPatternId, setSelectedPatternId] = useState<number | null>(() =>
    patternIdFromHash(window.location.hash)
  );
  const [relatedProblems, setRelatedProblems] = useState<Problem[]>(() => {
    const pattern = patterns.find((p) => p.id === patternIdFromHash(window.location.hash));
    return pattern ? getRelatedProblems(pattern, patterns, 5) : [];
  });
  const [systemsDesignChapter, setSystemsDesignChapter] = useState<string | null>(
    () => /^#systems-design\/([a-z0-9-]+)/.exec(window.location.hash)?.[1] ?? null
  );

  const [theoryLink, setTheoryLink] = useState("");

  // In-app navigation. Clicking the view you are already on keeps its sub-path
  // (chapter, list, page); Patterns is the exception: it returns to the index.
  function go(next: View) {
    setExperimentalOpen(false);
    if (next === view && next !== "patterns") return;
    clearSelection();
    setLandingSection(null);
    if (next === "systems-design") setSystemsDesignChapter(null);
    setView(next);
    pushHash(next === "home" ? "" : `#${next}`);
  }

  function openSystemsDesign(chapterId: string) {
    clearSelection();
    setSystemsDesignChapter(chapterId);
    setView("systems-design");
    pushHash(`#systems-design/${chapterId}`);
  }

  // Fetch a random nature wallpaper on startup for the abyss backdrop (first
  // visits only — repeat visits start with the prefetched one). Once the
  // backdrop is up, warm next visit's wallpaper during idle time.
  useEffect(() => {
    if (!wallpaper) {
      fetchRandomWallpaper().then(setWallpaper).catch(() => {});
      return;
    }
    prefetchNextWallpaper();
  }, [wallpaper]);

  const filtered = activeTag
    ? patterns.filter((p) => p.tag === activeTag)
    : patterns;

  const selectedPattern = selectedPatternId
    ? patterns.find((p) => p.id === selectedPatternId) ?? null
    : null;

  function selectPattern(id: number) {
    const pattern = patterns.find((p) => p.id === id)!;
    setSelectedPatternId(id);
    setRelatedProblems(getRelatedProblems(pattern, patterns, 5));
    pushHash(`#patterns/${id}`);
  }

  function rotateRelatedProblems() {
    if (!selectedPattern) return;
    setRelatedProblems(getRelatedProblems(selectedPattern, patterns, 5));
  }

  function clearSelection() {
    setSelectedPatternId(null);
    setRelatedProblems([]);
  }

  // Close the Experimental dropdown on outside click / Escape.
  useEffect(() => {
    if (!experimentalOpen) return;
    function onMouseDown(e: MouseEvent) {
      if (experimentalRef.current && !experimentalRef.current.contains(e.target as Node)) {
        setExperimentalOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setExperimentalOpen(false);
    }
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [experimentalOpen]);

  // Follow the hash when it changes under us: back/forward, or an edited URL.
  // An unknown hash falls back to the landing page with a clean URL.
  useEffect(() => {
    function dropUnknownHash() {
      if (!parseRoute(window.location.hash).known) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    }
    function sync() {
      dropUnknownHash();
      const route = parseRoute(window.location.hash);
      const patternId = patternIdFromHash(window.location.hash);
      const pattern = patterns.find((p) => p.id === patternId);
      setView(route.view);
      setLandingSection(route.landingSection);
      setSelectedPatternId(patternId);
      setRelatedProblems(pattern ? getRelatedProblems(pattern, patterns, 5) : []);
      if (route.view === "systems-design") setSystemsDesignChapter(route.rest[0] ?? null);
      // Theory reads its #theory/<docId>/<page> link on mount, so remount it on a new one.
      if (route.view === "theory") setTheoryLink(window.location.hash);
    }
    dropUnknownHash();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  // Per-visitor progress (LeetCode sync, solved ticks) is only loaded on the
  // Patterns view, which is the only place it is shown.
  const ProgressShell = view === "patterns" ? ProgressProvider : Fragment;

  return (
    <div className="min-h-screen">
      <div
        className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
        style={wallpaper ? { backgroundImage: `url(${wallpaper})` } : undefined}
      />
      <div className="fixed inset-0 -z-10 bg-gradient-to-b from-black/35 via-black/45 to-black/55 sm:from-black/25 sm:via-black/35 sm:to-black/45" />
      <SeasonalEffects />

      {view !== "home" && (
      <nav className="bg-white/85 backdrop-blur-2xl border-b border-slate-900/10 sticky top-0 z-10">
        <div className="flex flex-wrap items-center justify-center gap-1 px-3 py-2">
            <button
              onClick={() => go("home")}
              className="flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-900/10 cursor-pointer transition-colors"
            >
              <Code size={16} className="text-cyan-700" />
              Home
            </button>
            <button
              onClick={() => go("patterns")}
              className={`flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                view === "patterns"
                  ? "bg-cyan-100 text-cyan-700"
                  : "text-slate-700 hover:bg-slate-900/10"
              }`}
            >
              Patterns
            </button>
            <button
              onClick={() => go("speed-apps")}
              className={`flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                view === "speed-apps"
                  ? "bg-cyan-100 text-cyan-700"
                  : "text-slate-700 hover:bg-slate-900/10"
              }`}
            >
              <Zap size={14} />
              Speed Apps
            </button>
            <button
              onClick={() => go("popular-lists")}
              className={`flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                view === "popular-lists"
                  ? "bg-cyan-100 text-cyan-700"
                  : "text-slate-700 hover:bg-slate-900/10"
              }`}
            >
              <BookOpen size={14} />
              Popular Lists
            </button>
            <button
              onClick={() => go("systems-design")}
              className={`flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                view === "systems-design"
                  ? "bg-cyan-100 text-cyan-700"
                  : "text-slate-700 hover:bg-slate-900/10"
              }`}
            >
              <Network size={14} />
              Systems Design
            </button>

            <div className="relative" ref={experimentalRef}>
              <button
                onClick={() => setExperimentalOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={experimentalOpen}
                className={`flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  isExperimental(view)
                    ? "bg-amber-50 text-amber-700"
                    : "text-slate-700 hover:bg-slate-900/10"
                }`}
              >
                <FlaskConical size={14} />
                Experimental
                <ChevronDown size={14} className={experimentalOpen ? "rotate-180 transition-transform" : "transition-transform"} />
              </button>
              {experimentalOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-48 rounded-xl bg-white/95 backdrop-blur-2xl border border-slate-900/10 shadow-lg p-1 z-20"
                >
                  <button
                    role="menuitem"
                    onClick={() => go("submit")}
                    className={`w-full flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm cursor-pointer transition-colors ${
                      view === "submit" ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-900/5"
                    }`}
                  >
                    <Play size={14} />
                    Submit
                  </button>
                  <button
                    role="menuitem"
                    onClick={() => go("flashcards")}
                    className={`w-full flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm cursor-pointer transition-colors ${
                      view === "flashcards" ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-900/5"
                    }`}
                  >
                    <Layers size={14} />
                    Flashcards
                  </button>
                  <button
                    role="menuitem"
                    onClick={() => go("interview-drill")}
                    className={`w-full flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm cursor-pointer transition-colors ${
                      view === "interview-drill" ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-900/5"
                    }`}
                  >
                    <Code size={14} />
                    Interview Drill
                  </button>
                  <button
                    role="menuitem"
                    onClick={() => go("theory")}
                    className={`w-full flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm cursor-pointer transition-colors ${
                      view === "theory" ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-900/5"
                    }`}
                  >
                    <Sigma size={14} />
                    Theory
                  </button>
                </div>
              )}
            </div>
        </div>
      </nav>
      )}

      {view === "home" ? (
        <Landing
          section={landingSection}
          onNavigate={go}
          onOpenSystemsChapter={openSystemsDesign}
        />
      ) : (
      <ProgressShell>
      <div className="flex">
        {view === "patterns" && (
          <PatternSidebar
            patterns={patterns}
            selectedId={selectedPatternId}
            onSelect={selectPattern}
          />
        )}

        <main className="flex-1 min-w-0 px-4 sm:px-6 py-6 sm:py-8">
          {view === "submit" ? (
            <Blind75Submit />
          ) : view === "speed-apps" ? (
            <WordHunt />
          ) : view === "interview-binaries" ? (
            <InterviewBinaries />
          ) : view === "popular-lists" ? (
            <PopularLists />
          ) : view === "flashcards" ? (
            <Flashcards />
          ) : view === "interview-drill" ? (
            <InterviewDrill />
          ) : view === "theory" ? (
            <Theory key={theoryLink} />
          ) : view === "systems-design" ? (
            <SystemsDesign initialChapterId={systemsDesignChapter} />
          ) : selectedPattern ? (
            <PracticeSetView
              pattern={selectedPattern}
              relatedProblems={relatedProblems}
              onBack={() => go("patterns")}
              onRotate={rotateRelatedProblems}
            />
          ) : (
            <>
              <LeetcodeConnect />

              <RandomProblem />

              <div className="flex items-center gap-2 mb-6">
                <Filter size={16} className="text-slate-500" />
                <div className="flex gap-1.5 flex-wrap">
                  <button
                    onClick={() => setActiveTag(null)}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                      activeTag === null
                        ? "bg-cyan-100 text-cyan-700"
                        : "bg-slate-900/5 text-slate-700 hover:bg-slate-900/10"
                    }`}
                  >
                    All
                  </button>
                  {tags.map((tag) => (
                    <button
                      key={tag}
                      onClick={() =>
                        setActiveTag(activeTag === tag ? null : tag)
                      }
                      className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                        activeTag === tag
                          ? "bg-cyan-100 text-cyan-700"
                          : "bg-slate-900/5 text-slate-700 hover:bg-slate-900/10"
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {filtered.map((pattern) => (
                  <PatternCard key={pattern.id} pattern={pattern} />
                ))}
              </div>

              <DSReference />

              <InterviewChecklist />

              <Donate />

              <PatternsFooter />
            </>
          )}
        </main>
      </div>
      </ProgressShell>
      )}
    </div>
  );
}

export default App;
