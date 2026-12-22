// Configurable API base for routing the frontend at a cross-origin backend.
//
// The default points at the backend on coach (Tailscale Funnel) because the
// Netlify Functions backend is not serving `/api` (live `/api/*` calls 404 on
// leetcodecards.com, returning HTML). Set VITE_API_BASE at build time to
// override (e.g. for local/other environments).
export const API_BASE = (
  import.meta.env.VITE_API_BASE ?? "https://queensborough-4.tail70b2c1.ts.net/leetcards"
).replace(/\/$/, "");

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}
