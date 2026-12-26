import { useEffect } from "react";
import type { LandingSection } from "../lib/hashRoute";
import { Hero } from "./landing/Hero";
import { TagRail } from "./landing/TagRail";
import { StatBand } from "./landing/StatBand";
import { FeatureGrid } from "./landing/FeatureGrid";
import { PostList } from "./landing/PostList";
import { SplitFeature } from "./landing/SplitFeature";
import { SystemsDesignChapterList } from "./landing/SystemsDesignChapterList";
import { Faq } from "./landing/Faq";
import { SiteFooter } from "./landing/SiteFooter";

export type LandingView =
  | "patterns"
  | "speed-apps"
  | "popular-lists"
  | "submit"
  | "flashcards"
  | "interview-drill"
  | "systems-design";

// Galaxy.com-style product landing: stacked full-width sections. Each section is
// a self-contained component under ./landing; this just orders them and threads
// navigation. Sections receive a loose (view: string) callback; we narrow here.
export function Landing({
  section,
  onNavigate,
  onOpenSystemsChapter,
}: {
  /** Section to bring into view, from a `#<sectionId>` link. */
  section?: LandingSection | null;
  onNavigate: (view: LandingView) => void;
  onOpenSystemsChapter: (chapterId: string) => void;
}) {
  const nav = (view: string) => onNavigate(view as LandingView);
  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView({ block: "start" });
  }, [section]);
  return (
    <div>
      <Hero onNavigate={nav} />
      <TagRail onNavigate={nav} />
      <StatBand />
      <FeatureGrid onNavigate={nav} />
      <SystemsDesignChapterList onNavigate={nav} onOpenChapter={onOpenSystemsChapter} />
      <PostList onNavigate={nav} />
      <SplitFeature onNavigate={nav} />
      <Faq />
      <SiteFooter onNavigate={nav} />
    </div>
  );
}
