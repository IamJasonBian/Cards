// Seasonal effects registry.
//
// Each entry is a decorative effect that switches itself on for an annually
// recurring date window (visitor's local time). To add one (autumn leaves,
// fireworks, ...): add an entry here, then add its component and icon to the
// EFFECTS map in components/seasonal/SeasonalEffects.tsx. The type checker
// flags the map until the new id is covered.
//
// Visitors can turn the active effect off with the corner toggle; the choice
// is kept per effect id in localStorage under `seasonal:<id>` ("on" | "off").
//
// Testing outside a window:
//   ?season=<id>   force that effect on, e.g. https://.../?season=snow#patterns
//   ?season=off    behave as if no window is active
//   localStorage.setItem("seasonal:force", "<id>" | "off")   same, but sticky
// The query parameter wins over the localStorage override.

/** A calendar day, month 1-12. */
export interface MonthDay {
  month: number;
  day: number;
}

export const SEASONS = [
  {
    id: "snow",
    label: "Snow",
    // Inclusive on both ends; wraps the new year.
    start: { month: 12, day: 1 },
    end: { month: 1, day: 5 },
  },
] as const satisfies readonly {
  id: string;
  label: string;
  start: MonthDay;
  end: MonthDay;
}[];

export type Season = (typeof SEASONS)[number];
export type SeasonId = Season["id"];

export const FORCE_PARAM = "season";
export const FORCE_STORAGE_KEY = "seasonal:force";

const ordinal = (d: MonthDay) => d.month * 100 + d.day;

/** True when `date` falls inside the recurring window, both ends inclusive. */
export function isInWindow(start: MonthDay, end: MonthDay, date: Date): boolean {
  const today = date.getMonth() * 100 + 100 + date.getDate();
  const from = ordinal(start);
  const to = ordinal(end);
  return from <= to ? today >= from && today <= to : today >= from || today <= to;
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // storage blocked (private mode, embedded contexts)
  }
}

/** The effect to offer right now: a forced one, else the first whose window is open. */
export function activeSeason(date: Date = new Date()): Season | null {
  const forced =
    new URLSearchParams(window.location.search).get(FORCE_PARAM) ??
    readStorage(FORCE_STORAGE_KEY);
  if (forced === "off") return null;
  return (
    SEASONS.find((s) => s.id === forced) ??
    SEASONS.find((s) => isInWindow(s.start, s.end, date)) ??
    null
  );
}

const prefKey = (id: SeasonId) => `seasonal:${id}`;

/** Visitor's saved choice for an effect; on unless they turned it off. */
export function isSeasonEnabled(id: SeasonId): boolean {
  return readStorage(prefKey(id)) !== "off";
}

export function setSeasonEnabled(id: SeasonId, enabled: boolean): void {
  try {
    window.localStorage.setItem(prefKey(id), enabled ? "on" : "off");
  } catch {
    // Not persisted; the toggle still works for this page view.
  }
}
