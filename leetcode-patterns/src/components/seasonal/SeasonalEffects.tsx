import { useState, type ComponentType } from "react";
import { Snowflake, type LucideIcon } from "lucide-react";
import {
  activeSeason,
  isSeasonEnabled,
  setSeasonEnabled,
  type SeasonId,
} from "../../lib/seasons";
import { Snow } from "./Snow";

// One entry per id in lib/seasons.ts.
const EFFECTS: Record<SeasonId, { Effect: ComponentType; Icon: LucideIcon }> = {
  snow: { Effect: Snow, Icon: Snowflake },
};

/**
 * Renders the seasonal effect whose window is open (see lib/seasons.ts) and a
 * small corner toggle for it. Renders nothing the rest of the year.
 */
export function SeasonalEffects() {
  const [season] = useState(() => activeSeason());
  const [enabled, setEnabled] = useState(() => (season ? isSeasonEnabled(season.id) : false));
  if (!season) return null;

  const { Effect, Icon } = EFFECTS[season.id];
  const label = `${season.label} effect`;

  function toggle() {
    const next = !enabled;
    setEnabled(next);
    setSeasonEnabled(season!.id, next);
  }

  return (
    <>
      {enabled && <Effect />}
      <button
        type="button"
        onClick={toggle}
        aria-pressed={enabled}
        aria-label={label}
        title={`${label}: ${enabled ? "on" : "off"}`}
        className={`fixed bottom-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-slate-900/10 bg-white/85 backdrop-blur-2xl cursor-pointer transition-colors hover:bg-slate-900/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
          enabled ? "text-cyan-700" : "text-slate-500"
        }`}
      >
        <Icon size={15} />
      </button>
    </>
  );
}
