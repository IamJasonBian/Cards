import Anthropic from "@anthropic-ai/sdk";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import {
  schedule,
  type Grade,
  type PatternProgress,
  type Storage,
  type TheoryBookmark,
} from "./storage.ts";
import { getProblem } from "./problemLoader.ts";
import { buildProgram } from "./judgeHarness.ts";
import {
  runPython,
  runSource,
  Judge0Unavailable,
  Judge0LanguageUnsupported,
  JUDGE0_LANGUAGE_IDS,
  JUDGE0_STATUS,
  type Judge0Result,
} from "./judge0Client.ts";
import { buildGoProgram, buildJsProgram, harnessSupports, transpileToJs } from "./judgeLanguages.ts";
import { compileErrorReport, gradeHarnessOutput } from "./judgeGrade.ts";
import { isSubmitLanguage, languageLabel, type SubmitLanguage } from "../src/lib/submitLanguages.ts";
import { getOrSetUserId } from "./userId.ts";
import { preflight, recordSuccess, recordFailure, CircuitOpen } from "./circuit.ts";
import { reviewWithLLM, ReviewUnavailable } from "./reviewClient.ts";
import { rateSubmission, ratingConfigured, RatingUnavailable } from "./complexityRater.ts";
import { queryHermesCloud, HermesUnavailable, type HermesMessage } from "./hermesCloudClient.ts";
import type { CaseReport, RunReport } from "./problemSchema.ts";
import {
  fetchLeetcodeProfile,
  LeetcodeUserNotFound,
  LEETCODE_USERNAME_RE,
  type LeetcodeProfile,
} from "./leetcodeClient.ts";

const anthropic = new Anthropic();

const PARSE_PROMPTS = {
  problem:
    "Extract the LeetCode problem statement from this image exactly as written. Include the description, constraints, and all examples. Return only the problem text — no commentary.",
  code:
    "Extract all code visible in this image exactly as written, preserving indentation and syntax. Return only the code — no commentary or markdown fences.",
};

const RATE_LIMIT = 10;          // max parses per IP
const RATE_WINDOW_MS = 60 * 60 * 1000; // per hour
const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB base64 (~1 MB raw)

const REVIEW_RATE_LIMIT = 40;              // max LLM code reviews per IP
const REVIEW_RATE_WINDOW_MS = 60 * 60 * 1000; // per hour
const MAX_REVIEW_CODE_BYTES = 24 * 1024;   // 24 KB of pasted code

const HERMES_RATE_LIMIT = 60;                 // max Hermes cloud queries per IP
const HERMES_RATE_WINDOW_MS = 60 * 60 * 1000; // per hour
const MAX_HERMES_BODY_BYTES = 32 * 1024;      // total message content per query

const SUBMIT_RATE_LIMIT = 120;           // max submission writes per IP
const SUBMIT_RATE_WINDOW_MS = 60 * 60 * 1000;

// Layered limits for /api/submissions/run:
//   global per-user/hour       — overall budget
//   per-user/per-problem/5s    — kills compile-error storms + auto-retry loops
//   per-IP/hour                — coarse fence behind cookie clearing
const RUN_RATE_LIMIT_USER = 60;          // submissions/hour/user (cookie)
const RUN_RATE_LIMIT_IP = 200;           // submissions/hour/IP (NAT-tolerant)
const RUN_RATE_WINDOW_MS = 60 * 60 * 1000;
const RUN_PAIR_LIMIT = 3;                // submissions per problem in 5s
const GO_JUDGE_TIMEOUT_MS = 20_000;      // Go compiles before it runs
const RUN_PAIR_WINDOW_MS = 5_000;
const MAX_CODE_BYTES = 32 * 1024;

// Theory PDF bookmarks — write limits keep one user/IP from flooding the store.
const BOOKMARK_RATE_LIMIT = 120;               // writes per IP
const BOOKMARK_RATE_WINDOW_MS = 60 * 60 * 1000; // per hour
const MAX_BOOKMARKS_PER_DOC = 100;
const MAX_BOOKMARK_LABEL = 120;
const MAX_BOOKMARK_PAGE = 10_000;
const DOC_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

// LeetCode public-profile sync (Patterns page). Lookups hit leetcode.com, so
// they are cached per username and rate-limited per IP.
const LEETCODE_RATE_LIMIT = 30;                 // uncached lookups per IP
const LEETCODE_RATE_WINDOW_MS = 60 * 60 * 1000;  // per hour
const LEETCODE_CACHE_TTL_MS = 10 * 60 * 1000;
const LEETCODE_CACHE_MAX = 500;
const PROGRESS_RATE_LIMIT = 600;                // progress writes per IP
const PROGRESS_RATE_WINDOW_MS = 60 * 60 * 1000;  // per hour
const MAX_SOLVED_SLUGS = 4000;
const PROBLEM_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;
const BOOKMARK_ID_RE = /^[a-zA-Z0-9-]{1,64}$/;

const DEFAULT_USER = "local";

// Origins allowed to make credentialed cross-origin /api/* calls. Configured via
// the comma-separated ALLOWED_ORIGINS env var (e.g. your Netlify site URL); local
// dev origins are always allowed so same-origin and `npm run dev` keep working.
const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:5173", "http://localhost:8888"];

function allowedOrigins(): string[] {
  const fromEnv = (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set([...DEFAULT_ALLOWED_ORIGINS, ...fromEnv])];
}

export function buildApp(store: Storage): Hono {
  const app = new Hono();

  // Request logging — surfaces method/path/status/latency in Render & Netlify
  // function logs. Registered first so every request (including preflights and
  // rejections) is logged.
  app.use("*", logger());

  // Safe response headers (X-Content-Type-Options: nosniff, X-Frame-Options,
  // Referrer-Policy, etc.). Defaults only — the default Strict-Transport-Security
  // header is ignored by browsers over plain http://, so local development is
  // unaffected, and it only takes effect once served over https in production.
  app.use("*", secureHeaders());

  // CORS for the API surface only. We use credentialed requests (the anonymous
  // user cookie), so we reflect the request origin only when it is in the
  // allowlist — never a wildcard. Same-origin requests carry no Origin header
  // (or a matching one) and are unaffected. Preflight (OPTIONS) is handled by
  // this middleware.
  const origins = allowedOrigins();
  app.use(
    "/api/*",
    cors({
      origin: (origin) => (origins.includes(origin) ? origin : null),
      credentials: true,
      allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type"],
    })
  );

  app.get("/api/health", (c) => c.json({ ok: true }));

  app.get("/api/reviews", async (c) => {
    const user = c.req.query("user") ?? DEFAULT_USER;
    return c.json({ reviews: await store.listAllReviews(user) });
  });

  app.get("/api/reviews/due", async (c) => {
    const user = c.req.query("user") ?? DEFAULT_USER;
    const now = Date.now();
    const ids = await store.listDue(user, now, 200);
    return c.json({ due: ids, now });
  });

  app.post("/api/reviews", async (c) => {
    const body = (await c.req.json()) as { cardId?: string; grade?: Grade; user?: string };
    if (!body.cardId || !body.grade) {
      return c.json({ error: "cardId and grade required" }, 400);
    }
    const user = body.user ?? DEFAULT_USER;
    const now = Date.now();
    const prev = await store.getReview(user, body.cardId);
    const next = schedule(prev, body.grade, body.cardId, now);
    await store.saveReview(user, next);
    return c.json({ state: next });
  });

  // ---- Theory PDF bookmarks ----
  // Identity comes from the anonymous user cookie (same mechanism as
  // /api/submissions/run) so bookmarks are per-visitor without accounts.

  app.get("/api/theory/bookmarks", async (c) => {
    const docId = c.req.query("docId") ?? "";
    if (!DOC_ID_RE.test(docId)) {
      return c.json({ error: "valid docId query param required" }, 400);
    }
    const { userId } = getOrSetUserId(c);
    const bookmarks = (await store.listBookmarks?.(userId, docId)) ?? [];
    return c.json({ bookmarks });
  });

  app.post("/api/theory/bookmarks", async (c) => {
    const body = (await c.req.json().catch(() => null)) as
      | { docId?: string; page?: number; label?: string }
      | null;
    if (!body || !DOC_ID_RE.test(body.docId ?? "")) {
      return c.json({ error: "valid docId required" }, 400);
    }
    const page = body.page;
    if (typeof page !== "number" || !Number.isInteger(page) || page < 1 || page > MAX_BOOKMARK_PAGE) {
      return c.json({ error: `page must be an integer between 1 and ${MAX_BOOKMARK_PAGE}` }, 400);
    }
    const label = (body.label ?? "").trim().slice(0, MAX_BOOKMARK_LABEL);

    const { userId, ip } = getOrSetUserId(c);
    const bucket = await store.incrementRateLimit(
      `bookmark:${ip}`,
      BOOKMARK_RATE_WINDOW_MS,
      Date.now()
    );
    if (bucket.count > BOOKMARK_RATE_LIMIT) {
      return c.json({ error: "Rate limit exceeded." }, 429);
    }

    const existing = (await store.listBookmarks?.(userId, body.docId!)) ?? [];
    if (existing.length >= MAX_BOOKMARKS_PER_DOC) {
      return c.json({ error: `Bookmark limit reached (${MAX_BOOKMARKS_PER_DOC} per document).` }, 400);
    }

    const bookmark: TheoryBookmark = {
      id: crypto.randomUUID().replace(/-/g, ""),
      docId: body.docId!,
      page,
      label,
      createdAt: Date.now(),
    };
    await store.saveBookmark?.(userId, bookmark);
    return c.json({ bookmark });
  });

  app.delete("/api/theory/bookmarks/:docId/:id", async (c) => {
    const docId = c.req.param("docId");
    const id = c.req.param("id");
    if (!DOC_ID_RE.test(docId) || !BOOKMARK_ID_RE.test(id)) {
      return c.json({ error: "invalid docId or id" }, 400);
    }
    const { userId } = getOrSetUserId(c);
    await store.deleteBookmark?.(userId, docId, id);
    return c.json({ ok: true });
  });

  // ---- Patterns page: LeetCode public profile + per-visitor progress ----

  const leetcodeCache = new Map<string, { profile: LeetcodeProfile; expires: number }>();

  // Public profile for a LeetCode username: solved totals, per-topic counts and
  // the most recent accepted problems. `?fresh=1` bypasses the cache ("Sync now").
  app.get("/api/leetcode/profile/:username", async (c) => {
    const username = c.req.param("username");
    if (!LEETCODE_USERNAME_RE.test(username)) {
      return c.json({ error: "That does not look like a LeetCode username." }, 400);
    }
    const key = username.toLowerCase();
    const now = Date.now();
    const cached = leetcodeCache.get(key);
    if (cached && cached.expires > now && c.req.query("fresh") !== "1") {
      return c.json({ profile: cached.profile, cached: true });
    }

    const { ip } = getOrSetUserId(c);
    const bucket = await store.incrementRateLimit(`leetcode:${ip}`, LEETCODE_RATE_WINDOW_MS, now);
    if (bucket.count > LEETCODE_RATE_LIMIT) {
      return c.json({ error: "Too many LeetCode lookups. Try again later." }, 429);
    }

    try {
      const profile = await fetchLeetcodeProfile(username);
      if (leetcodeCache.size >= LEETCODE_CACHE_MAX) {
        leetcodeCache.delete(leetcodeCache.keys().next().value!);
      }
      leetcodeCache.set(key, { profile, expires: now + LEETCODE_CACHE_TTL_MS });
      return c.json({ profile, cached: false });
    } catch (err) {
      if (err instanceof LeetcodeUserNotFound) {
        return c.json({ error: `No LeetCode user named "${username}".` }, 404);
      }
      console.warn(`[leetcode] profile lookup failed: ${err instanceof Error ? err.message : err}`);
      // Serve a stale copy rather than nothing when LeetCode is unreachable.
      if (cached) return c.json({ profile: cached.profile, cached: true, stale: true });
      return c.json({ error: "LeetCode is not responding right now. Try again shortly." }, 502);
    }
  });

  // The visitor's saved username and manually ticked problems. `persisted`
  // tells the client whether this backend can store progress at all.
  app.get("/api/patterns/progress", async (c) => {
    const { userId } = getOrSetUserId(c);
    const persisted = typeof store.getPatternProgress === "function";
    const progress = (await store.getPatternProgress?.(userId)) ?? null;
    return c.json({ progress, persisted });
  });

  app.post("/api/patterns/progress", async (c) => {
    const body = (await c.req.json().catch(() => null)) as
      | { leetcodeUsername?: unknown; solved?: unknown }
      | null;
    if (!body) return c.json({ error: "JSON body required" }, 400);

    const username = body.leetcodeUsername ?? null;
    if (username !== null && (typeof username !== "string" || !LEETCODE_USERNAME_RE.test(username))) {
      return c.json({ error: "leetcodeUsername must be a LeetCode username or null" }, 400);
    }
    if (
      !Array.isArray(body.solved) ||
      body.solved.length > MAX_SOLVED_SLUGS ||
      !body.solved.every((s) => typeof s === "string" && PROBLEM_SLUG_RE.test(s))
    ) {
      return c.json({ error: `solved must be an array of up to ${MAX_SOLVED_SLUGS} problem slugs` }, 400);
    }

    const { userId, ip } = getOrSetUserId(c);
    const bucket = await store.incrementRateLimit(
      `progress:${ip}`,
      PROGRESS_RATE_WINDOW_MS,
      Date.now()
    );
    if (bucket.count > PROGRESS_RATE_LIMIT) {
      return c.json({ error: "Rate limit exceeded." }, 429);
    }
    if (!store.savePatternProgress) {
      return c.json({ error: "Progress storage is not available on this backend." }, 501);
    }

    const progress: PatternProgress = {
      leetcodeUsername: username,
      solved: [...new Set(body.solved as string[])].sort(),
      updatedAt: Date.now(),
    };
    await store.savePatternProgress(userId, progress);
    return c.json({ progress, persisted: true });
  });

  // parse-image carries base64 image payloads — the only large body in the API.
  // Cap it before Hono buffers/parses the JSON so oversized uploads are rejected
  // cheaply. Other routes carry small JSON and are left uncapped.
  app.use(
    "/api/parse-image",
    bodyLimit({
      maxSize: 10 * 1024 * 1024,
      onError: (c) => c.json({ error: "payload too large" }, 413),
    })
  );

  app.post("/api/parse-image", async (c) => {
    const body = (await c.req.json()) as {
      image?: string;
      mimeType?: string;
      mode?: "problem" | "code";
    };
    if (!body.image || !body.mimeType || !body.mode) {
      return c.json({ error: "image, mimeType, and mode are required" }, 400);
    }
    if (!PARSE_PROMPTS[body.mode]) {
      return c.json({ error: "mode must be 'problem' or 'code'" }, 400);
    }
    if (body.image.length > MAX_IMAGE_BYTES) {
      return c.json({ error: "Image too large — maximum 1 MB." }, 413);
    }

    const ip =
      c.req.header("x-nf-client-connection-ip") ??   // Netlify real IP header
      c.req.header("x-forwarded-for")?.split(",")[0].trim() ??
      "unknown";
    const bucket = await store.incrementRateLimit(`parse:${ip}`, RATE_WINDOW_MS, Date.now());
    if (bucket.count > RATE_LIMIT) {
      return c.json({ error: "Rate limit exceeded — max 10 parses per hour." }, 429);
    }

    const message = await anthropic.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: body.mimeType as "image/jpeg" | "image/png" | "image/gif" | "image/webp", data: body.image },
            },
            { type: "text", text: PARSE_PROMPTS[body.mode] },
          ],
        },
      ],
    });
    const text = message.content.find((b) => b.type === "text")?.text ?? "";
    return c.json({ text });
  });

  // LLM-backed code review for the Interview Drill. Proxies to a self-hosted
  // model gateway (keeps the bearer token server-side). On any failure it
  // returns 502 with { error } so the client falls back to its local heuristic —
  // the "Review my code" button must never hard-fail.
  app.post("/api/review-code", async (c) => {
    const body = (await c.req.json().catch(() => null)) as {
      code?: string;
      patterns?: string[];
      problem?: string;
    } | null;
    if (!body?.code?.trim()) {
      return c.json({ error: "code is required" }, 400);
    }
    if (body.code.length > MAX_REVIEW_CODE_BYTES) {
      return c.json({ error: "Code too large — maximum 24 KB." }, 413);
    }

    const ip =
      c.req.header("x-nf-client-connection-ip") ??
      c.req.header("x-forwarded-for")?.split(",")[0].trim() ??
      "unknown";
    const bucket = await store.incrementRateLimit(`review:${ip}`, REVIEW_RATE_WINDOW_MS, Date.now());
    if (bucket.count > REVIEW_RATE_LIMIT) {
      return c.json({ error: `Rate limit exceeded — max ${REVIEW_RATE_LIMIT} reviews per hour.` }, 429);
    }

    try {
      const review = await reviewWithLLM({
        code: body.code,
        patterns: Array.isArray(body.patterns) ? body.patterns.slice(0, 20) : undefined,
        problem: typeof body.problem === "string" ? body.problem.slice(0, 8_000) : undefined,
      });
      return c.json({ review, source: "llm" });
    } catch (e) {
      const detail = e instanceof ReviewUnavailable ? e.message : "review failed";
      return c.json({ error: detail }, 502);
    }
  });

  // Rate a visitor's submission against a pattern's optimal complexity (Patterns
  // page "Your submission" pane). 502 means "not rated": no model configured,
  // the model failed, or its answer was not a rating.
  app.post("/api/patterns/rate-submission", async (c) => {
    const body = (await c.req.json().catch(() => null)) as {
      code?: string;
      language?: string;
      problem?: string;
      optimalComplexity?: string;
    } | null;
    if (!body || typeof body.code !== "string" || !body.code.trim()) {
      return c.json({ error: "code is required" }, 400);
    }
    if (typeof body.optimalComplexity !== "string" || !body.optimalComplexity.trim()) {
      return c.json({ error: "optimalComplexity is required" }, 400);
    }
    if (body.code.length > MAX_REVIEW_CODE_BYTES) {
      return c.json({ error: "Code too large — maximum 24 KB." }, 413);
    }
    if (!ratingConfigured()) {
      return c.json({ error: "no rating model configured" }, 502);
    }

    const ip =
      c.req.header("x-nf-client-connection-ip") ??
      c.req.header("x-forwarded-for")?.split(",")[0].trim() ??
      "unknown";
    const bucket = await store.incrementRateLimit(`rate:${ip}`, REVIEW_RATE_WINDOW_MS, Date.now());
    if (bucket.count > REVIEW_RATE_LIMIT) {
      return c.json({ error: `Rate limit exceeded — max ${REVIEW_RATE_LIMIT} ratings per hour.` }, 429);
    }

    try {
      const rating = await rateSubmission({
        code: body.code,
        language: typeof body.language === "string" ? body.language.slice(0, 30) : "python",
        problem: typeof body.problem === "string" ? body.problem.slice(0, 200) : "",
        optimalComplexity: body.optimalComplexity.slice(0, 300),
      });
      return c.json({ rating });
    } catch (e) {
      const detail = e instanceof RatingUnavailable ? e.message : "rating failed";
      return c.json({ error: detail }, 502);
    }
  });

  // Generic Hermes cloud model query (Nous Research inference API). One shared
  // endpoint so every feature that needs a model answer — Interview Drill
  // "Break it down" today, textbook explainers later — reuses the same key,
  // rate limit, and fallback contract. Accepts raw chat messages or a
  // prompt/system pair. 502 ⇒ the caller falls back to its local heuristic.
  app.post("/api/hermes", async (c) => {
    const body = (await c.req.json().catch(() => null)) as {
      messages?: { role?: string; content?: string }[];
      prompt?: string;
      system?: string;
      model?: string;
      max_tokens?: number;
      temperature?: number;
    } | null;

    const messages: HermesMessage[] = [];
    const rawMessages = body?.messages;
    if (Array.isArray(rawMessages)) {
      for (const m of rawMessages.slice(0, 20)) {
        if (
          (m?.role === "system" || m?.role === "user" || m?.role === "assistant") &&
          typeof m.content === "string"
        ) {
          messages.push({ role: m.role, content: m.content });
        }
      }
    } else if (typeof body?.prompt === "string" && body.prompt.trim()) {
      if (typeof body.system === "string" && body.system.trim()) {
        messages.push({ role: "system", content: body.system });
      }
      messages.push({ role: "user", content: body.prompt });
    }
    if (!messages.length) {
      return c.json({ error: "messages or prompt is required" }, 400);
    }
    const totalBytes = messages.reduce((s, m) => s + m.content.length, 0);
    if (totalBytes > MAX_HERMES_BODY_BYTES) {
      return c.json({ error: "Request too large — maximum 32 KB of message content." }, 413);
    }

    const ip =
      c.req.header("x-nf-client-connection-ip") ??
      c.req.header("x-forwarded-for")?.split(",")[0].trim() ??
      "unknown";
    const bucket = await store.incrementRateLimit(`hermes:${ip}`, HERMES_RATE_WINDOW_MS, Date.now());
    if (bucket.count > HERMES_RATE_LIMIT) {
      return c.json({ error: `Rate limit exceeded — max ${HERMES_RATE_LIMIT} queries per hour.` }, 429);
    }

    try {
      const reply = await queryHermesCloud({
        messages,
        model: typeof body?.model === "string" ? body.model.slice(0, 100) : undefined,
        maxTokens:
          typeof body?.max_tokens === "number"
            ? Math.min(Math.max(1, Math.floor(body.max_tokens)), 2048)
            : undefined,
        temperature:
          typeof body?.temperature === "number"
            ? Math.min(Math.max(0, body.temperature), 2)
            : undefined,
      });
      return c.json({ content: reply.content, model: reply.model, source: "hermes-cloud" });
    } catch (e) {
      const detail = e instanceof HermesUnavailable ? e.message : "hermes query failed";
      return c.json({ error: detail }, 502);
    }
  });

  // Run user code against a problem's hidden + visible tests via Judge0.
  // Hidden cases live in server/problems/{slug}.json — never sent to the client.
  app.post("/api/submissions/run", async (c) => {
    const body = (await c.req.json().catch(() => null)) as
      | { problemId?: string; code?: string; language?: string }
      | null;
    if (!body || typeof body.problemId !== "string" || typeof body.code !== "string") {
      return c.json({ error: "problemId and code are required" }, 400);
    }
    // Older clients send no language; they are Python.
    const language: SubmitLanguage | null =
      body.language === undefined ? "python" : isSubmitLanguage(body.language) ? body.language : null;
    if (!language) {
      return c.json({ error: `unsupported language '${String(body.language).slice(0, 40)}'` }, 400);
    }
    if (body.code.length > MAX_CODE_BYTES) {
      return c.json({ error: `code too large (max ${MAX_CODE_BYTES} bytes)` }, 413);
    }

    const { userId, ip } = getOrSetUserId(c);
    const now = Date.now();

    // Layered rate limits. Run all three buckets (we want every offender to
    // burn quota in every dimension), then short-circuit if any exceeds.
    const [perUser, perIp, perPair] = await Promise.all([
      store.incrementRateLimit(`run:user:${userId}`, RUN_RATE_WINDOW_MS, now),
      store.incrementRateLimit(`run:ip:${ip}`, RUN_RATE_WINDOW_MS, now),
      store.incrementRateLimit(`run:pair:${userId}:${body.problemId}`, RUN_PAIR_WINDOW_MS, now),
    ]);
    if (perUser.count > RUN_RATE_LIMIT_USER) {
      return c.json({ error: `Rate limit: max ${RUN_RATE_LIMIT_USER} runs/hour per user.` }, 429);
    }
    if (perIp.count > RUN_RATE_LIMIT_IP) {
      return c.json({ error: `Rate limit: max ${RUN_RATE_LIMIT_IP} runs/hour from this network.` }, 429);
    }
    if (perPair.count > RUN_PAIR_LIMIT) {
      return c.json(
        { error: `Slow down — max ${RUN_PAIR_LIMIT} submissions per problem in ${RUN_PAIR_WINDOW_MS / 1000}s.` },
        429
      );
    }

    const problem = await getProblem(body.problemId);
    if (!problem) {
      return c.json({ error: `unknown problemId '${body.problemId}'` }, 404);
    }
    if (language !== "python" && !harnessSupports(problem)) {
      return c.json({ error: `'${problem.slug}' cannot be judged in ${languageLabel(language)} yet.` }, 400);
    }

    // JavaScript and TypeScript are parsed here first: a syntax error is
    // reported without spending a judge run.
    let jsCode = "";
    if (language === "javascript" || language === "typescript") {
      const transpiled = await transpileToJs(body.code, language);
      if (transpiled.errors.length > 0) {
        return c.json(compileErrorReport(problem, transpiled.errors.slice(0, 20).join("\n")));
      }
      jsCode = transpiled.code;
    }

    // Circuit breaker — fail fast if Judge0 has been failing repeatedly so we
    // don't pile request after request onto an already-broken backend.
    try {
      await preflight(store, now);
    } catch (e) {
      if (e instanceof CircuitOpen) {
        return c.json(
          {
            passed: 0,
            total: problem.visibleExamples.length + problem.hiddenCases.length,
            visiblePassed: 0,
            visibleTotal: problem.visibleExamples.length,
            hiddenPassed: 0,
            hiddenTotal: problem.hiddenCases.length,
            durationMs: 0,
            cases: [],
            fatal: `Judge cooling down — try again in ~${Math.ceil(e.retryAfterMs / 1000)}s.`,
            status: "judge-unavailable",
          } satisfies RunReport,
          503
        );
      }
      throw e;
    }

    const startedAt = Date.now();
    let report: RunReport;
    try {
      if (language === "python") {
        const judgeResult = await runPython({ sourceCode: buildProgram(problem, body.code) });
        report = parseJudge0Result(problem, judgeResult, Date.now() - startedAt);
      } else {
        // Result lines carry a per-run marker so prints from the solution
        // cannot be mistaken for (or forged as) harness output.
        const mark = `__LC_${crypto.randomUUID().replace(/-/g, "")}__`;
        let judgeResult: Judge0Result;
        if (language === "go") {
          judgeResult = await runSource({
            sourceCode: buildGoProgram(problem, body.code, mark),
            languageId: JUDGE0_LANGUAGE_IDS.go,
            // Compiling takes a few seconds on top of the run itself.
            timeoutMs: GO_JUDGE_TIMEOUT_MS,
          });
        } else {
          judgeResult = await runSource({
            sourceCode: buildJsProgram(problem, jsCode, mark),
            languageId: JUDGE0_LANGUAGE_IDS.javascript,
          });
        }
        report = gradeHarnessOutput(problem, judgeResult, mark, language, Date.now() - startedAt);
      }
      await recordSuccess(store);
    } catch (e) {
      if (e instanceof Judge0LanguageUnsupported) {
        // The judge answered; it just does not run this language. Not an
        // outage, so the circuit breaker is left alone.
        return c.json(
          {
            passed: 0,
            total: problem.visibleExamples.length + problem.hiddenCases.length,
            visiblePassed: 0,
            visibleTotal: problem.visibleExamples.length,
            hiddenPassed: 0,
            hiddenTotal: problem.hiddenCases.length,
            durationMs: Date.now() - startedAt,
            cases: [],
            fatal: `${languageLabel(language)} is not available on the code judge yet. Your code was not run.`,
            status: "language-unavailable",
          } satisfies RunReport,
          501
        );
      }
      if (e instanceof Judge0Unavailable) {
        await recordFailure(store, Date.now());
        return c.json(
          {
            passed: 0,
            total: problem.visibleExamples.length + problem.hiddenCases.length,
            visiblePassed: 0,
            visibleTotal: problem.visibleExamples.length,
            hiddenPassed: 0,
            hiddenTotal: problem.hiddenCases.length,
            durationMs: Date.now() - startedAt,
            cases: [],
            // The cause is logged by judge0Client; visitors get no ops detail.
            fatal: "The code judge is temporarily unavailable. Your code was not run. Please try again later.",
            status: "judge-unavailable",
          } satisfies RunReport,
          503
        );
      }
      throw e;
    }

    void store
      .saveSubmission?.(userId, {
        problemId: problem.slug,
        passed: report.passed,
        total: report.total,
        durationMs: report.durationMs,
        codeHash: null,
        ts: Date.now(),
      })
      .catch(() => {});

    return c.json(report);
  });

  // Submissions endpoint is now history-only (the run endpoint persists internally).
  app.post("/api/submissions", async (c) => {
    const body = (await c.req.json().catch(() => null)) as
      | {
          problemId?: string;
          passed?: number;
          total?: number;
          durationMs?: number;
          codeHash?: string;
          codeBlob?: string;
          saveCode?: boolean;
          user?: string;
        }
      | null;
    if (
      !body ||
      typeof body.problemId !== "string" ||
      typeof body.passed !== "number" ||
      typeof body.total !== "number"
    ) {
      return c.json(
        { error: "problemId, passed, total are required" },
        400
      );
    }

    const ip =
      c.req.header("x-nf-client-connection-ip") ??
      c.req.header("x-forwarded-for")?.split(",")[0].trim() ??
      "unknown";
    const bucket = await store.incrementRateLimit(
      `submit:${ip}`,
      SUBMIT_RATE_WINDOW_MS,
      Date.now()
    );
    if (bucket.count > SUBMIT_RATE_LIMIT) {
      return c.json({ error: "Rate limit exceeded." }, 429);
    }

    const user = body.user ?? DEFAULT_USER;
    const submission = {
      problemId: body.problemId,
      passed: body.passed,
      total: body.total,
      durationMs: body.durationMs ?? 0,
      codeHash: body.codeHash ?? null,
      ts: Date.now(),
    };
    await store.saveSubmission?.(user, submission);
    if (body.saveCode && body.codeBlob && body.codeHash) {
      await store.saveCodeBlob?.(body.codeHash, body.codeBlob);
    }
    return c.json({ ok: true, submission });
  });

  app.get("/api/submissions", async (c) => {
    const user = c.req.query("user") ?? DEFAULT_USER;
    const problemId = c.req.query("problemId") ?? undefined;
    const items = (await store.listSubmissions?.(user, problemId, 50)) ?? [];
    return c.json({ submissions: items });
  });

  app.get("/api/stats", async (c) => {
    const user = c.req.query("user") ?? DEFAULT_USER;
    const reviews = await store.listAllReviews(user);
    const now = Date.now();
    const due = reviews.filter((r) => r.due <= now).length;
    const learning = reviews.filter((r) => r.reps > 0 && r.reps < 3).length;
    const mature = reviews.filter((r) => r.reps >= 3).length;
    const lapsed = reviews.reduce((a, r) => a + r.lapses, 0);
    return c.json({ total: reviews.length, due, learning, mature, lapsed });
  });

  return app;
}

import type { ServerProblem } from "./problemSchema.ts";

function parseJudge0Result(
  problem: ServerProblem,
  judge: Judge0Result,
  durationMs: number
): RunReport {
  const visibleTotal = problem.visibleExamples.length;
  const hiddenTotal = problem.hiddenCases.length;

  // Compile error → no test cases ran.
  if (judge.status.id === JUDGE0_STATUS.COMPILE_ERROR || judge.compileOutput) {
    return {
      passed: 0,
      total: visibleTotal + hiddenTotal,
      visiblePassed: 0,
      visibleTotal,
      hiddenPassed: 0,
      hiddenTotal,
      durationMs,
      cases: [],
      fatal: (judge.compileOutput ?? judge.message ?? "Compile error").trim().slice(0, 2000),
      status: "compile-error",
    };
  }

  // Time limit hit before harness could finish printing all cases.
  if (judge.status.id === JUDGE0_STATUS.TIME_LIMIT) {
    return {
      passed: 0,
      total: visibleTotal + hiddenTotal,
      visiblePassed: 0,
      visibleTotal,
      hiddenPassed: 0,
      hiddenTotal,
      durationMs,
      cases: [],
      fatal: "Time limit exceeded.",
      status: "time-limit",
    };
  }

  // Parse one JSON line per case from stdout. The harness emits __fatal for
  // missing-method / can't-instantiate-Solution scenarios.
  const stdout = judge.stdout ?? "";
  const cases: CaseReport[] = [];
  let fatal: string | undefined;
  for (const line of stdout.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      if (typeof obj.__fatal === "string") {
        fatal = obj.__fatal;
        continue;
      }
      cases.push({
        name: String(obj.name ?? ""),
        visible: Boolean(obj.visible),
        passed: Boolean(obj.passed),
        durationMs: Number(obj.durationMs ?? 0),
        input: obj.input as Record<string, unknown> | undefined,
        expected: obj.expected,
        actual: obj.actual,
        error: typeof obj.error === "string" ? obj.error : undefined,
      });
    } catch {
      // ignore non-JSON lines (e.g. accidental prints in user code)
    }
  }

  if (!fatal && cases.length === 0) {
    fatal = (judge.stderr ?? judge.message ?? "Judge produced no output.").trim().slice(0, 2000);
    return {
      passed: 0,
      total: visibleTotal + hiddenTotal,
      visiblePassed: 0,
      visibleTotal,
      hiddenPassed: 0,
      hiddenTotal,
      durationMs,
      cases: [],
      fatal,
      status: "runtime-error",
    };
  }

  const visibleResults = cases.filter((c) => c.visible);
  const hiddenResults = cases.filter((c) => !c.visible);
  const visiblePassed = visibleResults.filter((c) => c.passed).length;
  const hiddenPassed = hiddenResults.filter((c) => c.passed).length;
  const passed = visiblePassed + hiddenPassed;
  const total = visibleTotal + hiddenTotal;

  // Reveal only the FIRST failing hidden case to the client.
  const firstFailingHidden = hiddenResults.find((c) => !c.passed);
  const reportedCases: CaseReport[] = [
    ...visibleResults,
    ...(firstFailingHidden ? [firstFailingHidden] : []),
  ];

  let status: RunReport["status"] = "accepted";
  if (fatal || cases.some((c) => c.error)) status = "runtime-error";
  if (passed < total) status = "wrong-answer";
  if (passed === total && !fatal) status = "accepted";

  return {
    passed,
    total,
    visiblePassed,
    visibleTotal,
    hiddenPassed,
    hiddenTotal,
    durationMs,
    cases: reportedCases,
    fatal,
    status,
  };
}
