// Hash routing: every view is `#<view>`; a view may own deeper segments
// (`#patterns/3`, `#popular-lists/grind-75`, `#systems-design/<chapter>/<section>`,
// `#theory/<docId>/<page>`). Landing-page sections are `#<sectionId>` on home.

export const VIEWS = [
  "home",
  "submit",
  "patterns",
  "speed-apps",
  "interview-binaries",
  "popular-lists",
  "flashcards",
  "interview-drill",
  "theory",
  "systems-design",
] as const;
export type View = (typeof VIEWS)[number];

/** Element ids of the landing page's sections, each reachable as `#<id>`. */
export const LANDING_SECTIONS = [
  "topics",
  "stats",
  "features",
  "study-cards",
  "lists",
  "judge",
  "faq",
] as const;
export type LandingSection = (typeof LANDING_SECTIONS)[number];

export type Route = {
  view: View;
  /** Segments after the view, e.g. ["core-concepts", "caching"]. */
  rest: string[];
  landingSection: LandingSection | null;
  /** False when the hash names nothing we know; the caller falls back to home. */
  known: boolean;
};

export function parseRoute(hash: string): Route {
  const [head = "", ...rest] = hash.replace(/^#\/?/, "").split("/");
  if ((VIEWS as readonly string[]).includes(head)) {
    return { view: head as View, rest, landingSection: null, known: true };
  }
  if ((LANDING_SECTIONS as readonly string[]).includes(head)) {
    return { view: "home", rest: [], landingSection: head as LandingSection, known: true };
  }
  return { view: "home", rest: [], landingSection: null, known: head === "" };
}

/** Second segment of the current hash when it belongs to `view`, else null. */
export function routeSegment(view: View, hash: string): string | null {
  const route = parseRoute(hash);
  return route.view === view ? route.rest[0] ?? null : null;
}

/** Adds a history entry, so browser back/forward walk through in-app navigation. */
export function pushHash(hash: string) {
  if (window.location.hash === hash) return;
  window.history.pushState(null, "", hash || window.location.pathname + window.location.search);
}
