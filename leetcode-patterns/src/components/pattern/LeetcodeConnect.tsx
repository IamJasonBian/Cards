import { useState } from "react";
import type { FormEvent } from "react";
import { RefreshCw, UserRound } from "lucide-react";
import { usePatternProgress } from "../../lib/patternProgress";

/**
 * "Connect LeetCode" strip at the top of the Patterns page. Takes a public
 * username only; there is no password or cookie step by design.
 */
export function LeetcodeConnect() {
  const progress = usePatternProgress();
  const [draft, setDraft] = useState("");
  if (!progress) return null;
  const { username, profile, status, error, connect, sync, disconnect } = progress;
  const busy = status === "syncing";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim() || busy) return;
    if (await connect(draft)) setDraft("");
  }

  const panel =
    "mb-6 rounded-2xl border border-slate-900/10 bg-white/85 sm:bg-white/65 backdrop-blur-2xl p-4 sm:p-5";

  if (!username || !profile) {
    return (
      <section className={panel} aria-label="Connect LeetCode">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="min-w-0 flex-1 basis-64">
            <h2 className="text-sm font-semibold text-slate-900">Track your progress</h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Enter your LeetCode username to see your solved counts on every pattern. Public
              profile only: no password.
            </p>
          </div>
          <form onSubmit={onSubmit} className="flex flex-1 basis-64 items-center gap-2">
            <label htmlFor="leetcode-username" className="sr-only">
              LeetCode username
            </label>
            <input
              id="leetcode-username"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="LeetCode username"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={40}
              className="min-w-0 flex-1 rounded-lg border border-slate-900/15 bg-slate-100/70 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
            />
            <button
              type="submit"
              disabled={!draft.trim() || busy}
              className="rounded-full bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {busy ? "Looking up…" : "Connect"}
            </button>
          </form>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-rose-600">
            {error}
          </p>
        )}
      </section>
    );
  }

  const synced = new Date(profile.fetchedAt).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <section className={panel} aria-label="LeetCode progress">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <UserRound size={18} />
          </span>
          <div className="min-w-0">
            <a
              href={`https://leetcode.com/u/${encodeURIComponent(profile.username)}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="block truncate text-sm font-semibold text-slate-900 hover:text-cyan-700"
            >
              {profile.username}
            </a>
            <p className="text-xs text-slate-500">Synced {synced}</p>
          </div>
        </div>

        <dl className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm">
          <div className="flex items-baseline gap-1.5">
            <dd className="text-xl font-semibold text-slate-900">{profile.solved.all}</dd>
            <dt className="text-slate-600">solved</dt>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dd className="font-medium text-emerald-600">{profile.solved.easy}</dd>
            <dt className="text-slate-600">Easy</dt>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dd className="font-medium text-amber-600">{profile.solved.medium}</dd>
            <dt className="text-slate-600">Medium</dt>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dd className="font-medium text-rose-600">{profile.solved.hard}</dd>
            <dt className="text-slate-600">Hard</dt>
          </div>
        </dl>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => void sync()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-cyan-700 hover:bg-slate-900/10 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
            {busy ? "Syncing…" : "Sync now"}
          </button>
          <button
            type="button"
            onClick={disconnect}
            className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-900/10 transition-colors cursor-pointer"
          >
            Disconnect
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-rose-600">
          {error}
        </p>
      )}
      <p className="mt-3 text-xs leading-relaxed text-slate-500">
        {profile.recent.length > 0
          ? `LeetCode only makes your ${profile.recent.length} most recent accepted problems public, so older ones are not ticked automatically.`
          : "This profile does not share its recent accepted problems, so none are ticked automatically."}{" "}
        Tick them yourself and they are saved here. Topic totals on each pattern come straight from
        your profile.
      </p>
    </section>
  );
}
