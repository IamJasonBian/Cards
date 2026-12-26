# Deploying the leetcards backend to Render

The leetcards backend is a Node/[Hono](https://hono.dev/) server living in
[`leetcode-patterns/`](./leetcode-patterns). It is deployed to
[Render](https://render.com/) as a **Blueprint** described by
[`render.yaml`](./render.yaml) at the repo root.

The frontend stays on **Netlify** — Render only hosts the persistent backend
(API + SQLite). Point the Netlify frontend at the Render service URL.

## What the persistent disk is for

The blueprint provisions a 1 GB persistent disk mounted at `/data`. The SQLite
database lives there (`SQLITE_PATH=/data/leetcards.db`) so review/flashcard data
survives deploys and restarts. Without a persistent disk, Render's filesystem is
ephemeral and the database would be wiped on every deploy.

## One-time setup

1. **Create the Blueprint.** In the Render dashboard choose
   **New → Blueprint**, connect this repository, and select `render.yaml`. This
   creates the `leetcards-backend` web service with the persistent disk.

2. **Set the secret env vars** on the service (these are `sync: false` in
   `render.yaml`, so Render prompts for them and never stores them in git):
   - `ANTHROPIC_API_KEY` — Anthropic API key for the AI features.
   - `JUDGE0_URL` — URL of your Judge0 instance (code execution).
   - `JUDGE0_AUTH_TOKEN` — Judge0 auth token (if your instance requires one).
   - `PORT` — optional; Render injects a port, the server defaults to `3001`.

   `SQLITE_PATH` is already set to `/data/leetcards.db` in the blueprint and
   does not need to be entered manually.

## Triggering deploys

Render auto-deploys on push to the connected branch. To trigger a deploy via
the API instead:

```bash
export RENDER_API_KEY=rnd_xxxxxxxx   # from Render → Account Settings → API Keys
bash scripts/deploy-render.sh
```

The script looks up the `leetcards-backend` service and POSTs a deploy. If
`RENDER_API_KEY` is unset it is a no-op (exits 0), so it is safe in CI. Override
the service name with `RENDER_SERVICE_NAME` if you renamed it. No secrets are
hardcoded.

## Routing the Netlify frontend at the Render backend

By default the frontend calls `/api/*` same-origin (Netlify Functions). To point
it at the Render service instead, set two env vars:

- **Netlify** build environment: `VITE_API_BASE=https://queensborough-4.tail70b2c1.ts.net/leetcards`
  — Vite inlines this at build time so `/api/*` fetches target the Render
  backend. Leave it unset to keep the current same-origin Netlify Functions
  behavior.
- **Render** service env: `ALLOWED_ORIGINS=<your netlify site url>` (e.g.
  `https://your-site.netlify.app`; comma-separated for multiple) so the backend
  reflects that origin on credentialed CORS requests. `http://localhost:5173`
  and `http://localhost:8888` are always allowed for local dev.

The anonymous user cookie is sent cross-site as `SameSite=None; Secure` (both
hosts are https), and the API fetches use `credentials: "include"`.

## Submit languages and the code judge

`POST /api/submissions/run` takes `{ problemId, code, language }`; `language` is
`python` (the default when omitted), `javascript`, `typescript` or `go`. The
server builds one program per submission and sends it to the judge at
`JUDGE0_URL` using the Judge0 `POST /submissions?wait=true` contract:

| language | `language_id` sent | override env var | what the judge runs |
| --- | --- | --- | --- |
| Python | 71 | `JUDGE0_LANG_ID_PYTHON` | `python3 script.py` |
| JavaScript | 102 (Node.js 22) | `JUDGE0_LANG_ID_JAVASCRIPT` | `node script.js` |
| TypeScript | same as JavaScript | (none) | types are stripped on the server, then `node script.js` |
| Go | 107 (Go 1.23) | `JUDGE0_LANG_ID_GO` | `go build main.go` then the binary |

102 and 107 exist on Judge0 CE 1.13.1 and later. On an older instance set the
env vars to 63 (Node.js 12) and 60 (Go 1.13); the generated harnesses avoid
newer syntax, but solutions written with Go generics or `min`/`max` builtins
will not compile there.

A judge that does not run one of these ids must answer `422` with a body that
mentions `language` (Judge0 does: `language with id N doesn't exist`). The
server then reports "language unavailable" for that submission and leaves the
judge circuit breaker closed, so Python keeps working. Any Judge0-compatible
judge needs, per language: the source written to a file, compiled (Go) and run
with no stdin, and a JSON reply with `stdout`, `stderr`, `compile_output`,
`status.id` (3 accepted, 5 time limit, 6 compile error, anything else for a
runtime failure). `leetcode-patterns/scripts/judge-verify/local-judge.ts` is a
small unsandboxed reference of that contract, for local testing only.

To check every problem in every language end to end:

```bash
cd leetcode-patterns
npx tsx scripts/judge-verify/local-judge.ts &          # test only, no sandbox
JUDGE0_URL=http://127.0.0.1:2399 npx tsx scripts/judge-verify/verify.ts --langs python,javascript,typescript,go
```

Point `JUDGE0_URL` (and `JUDGE0_AUTH_TOKEN`) at a real judge instead to check
that one. Deploy the backend before the frontend: an older backend ignores
`language` and would run every submission as Python.

## Health check

Render polls `GET /api/health` (`healthCheckPath` in `render.yaml`) to decide
whether the service is live.

---

_Note on credits: Render's free/starter tier and any credit line cover this
backend service; keep an eye on disk and instance usage so the persistent SQLite
service stays within the available credit._
