// Thin client for Judge0 CE (judge0/judge0). We use the synchronous
// `wait=true` mode so a single POST returns the full result — fits inside
// the Netlify Function 10 s sync cap as long as wall_time_limit < 9.
//
// Auth: optional X-Auth-Token header (configured server-side in judge0.conf).
// We never send the user's IP onward; the function is the only caller.

const DEFAULT_URL = process.env.JUDGE0_URL ?? "http://localhost:2358";
const AUTH_TOKEN = process.env.JUDGE0_AUTH_TOKEN ?? "";
const DEFAULT_CPU_LIMIT_S = 5;

// Judge0 language ids, overridable per instance. Python and the older ids are
// present on every Judge0 CE; the JavaScript and Go defaults are the current
// CE runtimes (Node.js 22, Go 1.23) and need Judge0 CE >= 1.13.1. TypeScript
// has no id of its own: the server strips types and runs it as JavaScript.
function languageId(envName: string, fallback: number): number {
  const n = Number(process.env[envName]);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}
export const JUDGE0_LANGUAGE_IDS = {
  python: languageId("JUDGE0_LANG_ID_PYTHON", 71), // Python 3.8.1
  javascript: languageId("JUDGE0_LANG_ID_JAVASCRIPT", 102), // Node.js 22.08.0
  go: languageId("JUDGE0_LANG_ID_GO", 107), // Go 1.23.5
} as const;
const DEFAULT_WALL_LIMIT_S = 8;

export interface Judge0SubmitOptions {
  sourceCode: string;
  /** Judge0 language id. Defaults to Python. */
  languageId?: number;
  /** Abort the HTTP call after this long. Compiled languages need more. */
  timeoutMs?: number;
  stdin?: string;
  cpuTimeLimitS?: number;
  wallTimeLimitS?: number;
  memoryLimitKb?: number;
}

export interface Judge0Result {
  stdout: string | null;
  stderr: string | null;
  compileOutput: string | null;
  message: string | null;
  status: { id: number; description: string };
  time: string | null; // seconds, as string
  memory: number | null; // KB
  exitCode: number | null;
}

export class Judge0Unavailable extends Error {
  constructor(public readonly cause: string) {
    super(`Judge0 unavailable: ${cause}`);
  }
}

/**
 * The judge is up but does not run this language id. Not an outage: callers
 * must not count it against the circuit breaker, or one unsupported language
 * would take the working ones down with it.
 */
export class Judge0LanguageUnsupported extends Error {
  constructor(public readonly languageId: number) {
    super(`Judge0 does not support language_id ${languageId}`);
  }
}

/** Name the upstream failure: a rejected key/subscription, a quota, or other. */
export function describeFailure(status: number): string {
  if (status === 401 || status === 403) {
    return `auth rejected (HTTP ${status}: key invalid or not subscribed)`;
  }
  if (status === 429) return "quota exceeded (HTTP 429: rate limit or plan quota)";
  return `HTTP ${status}`;
}

export async function runPython(opts: Judge0SubmitOptions): Promise<Judge0Result> {
  return runSource({ ...opts, languageId: JUDGE0_LANGUAGE_IDS.python });
}

export async function runSource(opts: Judge0SubmitOptions): Promise<Judge0Result> {
  const langId = opts.languageId ?? JUDGE0_LANGUAGE_IDS.python;
  const url = `${DEFAULT_URL}/submissions?base64_encoded=false&wait=true`;
  const body = {
    language_id: langId,
    source_code: opts.sourceCode,
    stdin: opts.stdin ?? "",
    cpu_time_limit: opts.cpuTimeLimitS ?? DEFAULT_CPU_LIMIT_S,
    wall_time_limit: opts.wallTimeLimitS ?? DEFAULT_WALL_LIMIT_S,
    memory_limit: opts.memoryLimitKb ?? 256000,
    redirect_stderr_to_stdout: false,
  };
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (AUTH_TOKEN) {
    // RapidAPI-hosted Judge0 CE authenticates with X-RapidAPI-Key/Host; a
    // self-hosted instance uses X-Auth-Token. Pick based on the configured URL.
    if (/rapidapi\.com$/i.test(new URL(DEFAULT_URL).hostname)) {
      headers["X-RapidAPI-Key"] = AUTH_TOKEN;
      headers["X-RapidAPI-Host"] = new URL(DEFAULT_URL).hostname;
    } else {
      headers["X-Auth-Token"] = AUTH_TOKEN;
    }
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      // Function-side timeout slightly under Netlify's 10 s cap.
      signal: AbortSignal.timeout(opts.timeoutMs ?? 9_000),
    });
  } catch (e) {
    const cause = e instanceof Error ? e.message : String(e);
    console.error(`[judge0] ${new URL(DEFAULT_URL).host} unreachable: ${cause}`);
    throw new Judge0Unavailable(cause);
  }

  if (!res.ok) {
    // Log the upstream status and message so the cause is one log read away.
    // The cause string is for logs only; callers must not show it to users.
    const upstream = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
    // 422 naming the language means "this instance cannot run that id".
    if (res.status === 422 && /language/i.test(upstream)) {
      console.error(`[judge0] ${new URL(DEFAULT_URL).host} rejected language_id ${langId}: ${upstream}`);
      throw new Judge0LanguageUnsupported(langId);
    }
    const cause = describeFailure(res.status);
    console.error(`[judge0] ${new URL(DEFAULT_URL).host} ${cause}: ${upstream}`);
    throw new Judge0Unavailable(cause);
  }

  const json = (await res.json()) as Record<string, unknown>;
  return {
    stdout: (json.stdout as string | null) ?? null,
    stderr: (json.stderr as string | null) ?? null,
    compileOutput: (json.compile_output as string | null) ?? null,
    message: (json.message as string | null) ?? null,
    status: (json.status as { id: number; description: string }) ?? {
      id: 0,
      description: "unknown",
    },
    time: (json.time as string | null) ?? null,
    memory: (json.memory as number | null) ?? null,
    exitCode: (json.exit_code as number | null) ?? null,
  };
}

// Judge0 status IDs we care about (from judge0/judge0 docs):
//   1=in queue, 2=processing, 3=accepted, 4=wrong answer, 5=time limit,
//   6=compile error, 7-12=runtime error variants, 13=internal error, 14=exec format error
export const JUDGE0_STATUS = {
  ACCEPTED: 3,
  TIME_LIMIT: 5,
  COMPILE_ERROR: 6,
} as const;
