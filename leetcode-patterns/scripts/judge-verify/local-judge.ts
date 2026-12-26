// TEST ONLY. A minimal stand-in for the Judge0 `POST /submissions?wait=true`
// endpoint that runs submissions with the toolchains installed on this
// machine (python3, node, go). It exists so `verify.ts` can drive the real
// /api/submissions/run handler end to end without a Judge0 instance.
//
// There is NO sandbox: it executes whatever source it is sent, as you. It
// binds to 127.0.0.1 only. Never expose it, and never point a deployed
// backend at it.
//
//   npx tsx scripts/judge-verify/local-judge.ts [port]      (default 2399)

import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = Number(process.argv[2] ?? 2399);
const RUN_LIMIT_MS = 8_000;
const COMPILE_LIMIT_MS = 60_000;

// Judge0 CE language ids, old and current.
const PYTHON = new Set([71, 92, 100, 109, 113]);
const NODE = new Set([63, 93, 97, 102]);
const GO = new Set([60, 95, 106, 107]);

interface Exec {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  ms: number;
}

function exec(cmd: string, args: string[], cwd: string, limitMs: number): Promise<Exec> {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(cmd, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, limitMs);
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("error", (e) => {
      clearTimeout(timer);
      resolve({ code: 127, stdout, stderr: String(e), timedOut, ms: Date.now() - started });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut, ms: Date.now() - started });
    });
  });
}

function result(r: Exec, compileOutput: string | null, statusId: number, description: string) {
  return {
    stdout: r.stdout || null,
    stderr: r.stderr || null,
    compile_output: compileOutput,
    message: null,
    status: { id: statusId, description },
    time: (r.ms / 1000).toFixed(3),
    memory: null,
    exit_code: r.code,
  };
}

async function judge(languageId: number, source: string) {
  const dir = await mkdtemp(join(tmpdir(), "lc-local-judge-"));
  try {
    let run: Exec;
    if (PYTHON.has(languageId)) {
      await writeFile(join(dir, "script.py"), source);
      run = await exec("python3", ["script.py"], dir, RUN_LIMIT_MS);
    } else if (NODE.has(languageId)) {
      await writeFile(join(dir, "script.js"), source);
      run = await exec("node", ["script.js"], dir, RUN_LIMIT_MS);
    } else if (GO.has(languageId)) {
      await writeFile(join(dir, "main.go"), source);
      const build = await exec("go", ["build", "-o", "main", "main.go"], dir, COMPILE_LIMIT_MS);
      if (build.code !== 0) {
        return result({ ...build, stdout: "", stderr: "" }, build.stderr || build.stdout, 6, "Compilation Error");
      }
      run = await exec("./main", [], dir, RUN_LIMIT_MS);
    } else {
      return null;
    }
    if (run.timedOut) return result(run, null, 5, "Time Limit Exceeded");
    if (run.code !== 0) return result(run, null, 11, "Runtime Error (NZEC)");
    return result(run, null, 3, "Accepted");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

createServer((req, res) => {
  const send = (status: number, body: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (req.method !== "POST" || !req.url?.startsWith("/submissions")) return send(404, { error: "not found" });
  let raw = "";
  req.on("data", (d) => (raw += d));
  req.on("end", () => {
    let body: { language_id?: number; source_code?: string };
    try {
      body = JSON.parse(raw);
    } catch {
      return send(400, { error: "invalid JSON" });
    }
    judge(Number(body.language_id), String(body.source_code ?? ""))
      .then((r) => (r ? send(201, r) : send(422, { language_id: [`language with id ${body.language_id} doesn't exist`] })))
      .catch((e) => send(500, { error: String(e) }));
  });
}).listen(PORT, "127.0.0.1", () => {
  console.log(`[local-judge] UNSANDBOXED test judge on http://127.0.0.1:${PORT}`);
});
