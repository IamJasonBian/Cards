// End-to-end check of the Submit judge for every problem and language.
//
// For each problem and language it sends a reference solution (must be
// Accepted, all cases passing) and a deliberately wrong variant of it (must be
// rejected) through the real `POST /api/submissions/run` handler: the same
// request validation, program builders, Judge0 client and grading the
// deployed backend uses. Only the storage is swapped for an in-memory one.
//
// The judge is whatever JUDGE0_URL / JUDGE0_AUTH_TOKEN point at:
//
//   # local toolchains (no sandbox, test only) — start the stub first
//   npx tsx scripts/judge-verify/local-judge.ts &
//   JUDGE0_URL=http://127.0.0.1:2399 npx tsx scripts/judge-verify/verify.ts
//
//   # a real Judge0 CE
//   JUDGE0_URL=https://ce.judge0.com npx tsx scripts/judge-verify/verify.ts --langs go --problems two-sum,3sum
//
// Options: --langs python,javascript,typescript,go   --problems slug,slug
//          --delay <ms between requests>             --skip-wrong
//
// Reference solutions live next to this file and are test fixtures only; they
// are not imported by the app or the server.

import { readFile, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { buildApp } from "../../server/app.ts";
import { getProblem, listProblemSlugs } from "../../server/problemLoader.ts";
import type { RunReport, ServerProblem } from "../../server/problemSchema.ts";
import { InMemoryStore } from "../../server/storage.ts";
import { goType, parseType, type SubmitLanguage, type TypeNode } from "../../src/lib/submitLanguages.ts";

const HERE = dirname(fileURLToPath(import.meta.url));

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const LANGS = (arg("langs") ?? "javascript,typescript,go").split(",") as SubmitLanguage[];
const ONLY = arg("problems")?.split(",");
const DELAY_MS = Number(arg("delay") ?? 0);
const SKIP_WRONG = process.argv.includes("--skip-wrong");

async function loadSolutions(file: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const text = await readFile(join(HERE, file), "utf8").catch(() => "");
  for (const block of text.split(/^\/\/\/\/ /m).slice(1)) {
    const nl = block.indexOf("\n");
    out.set(block.slice(0, nl).trim(), block.slice(nl + 1));
  }
  return out;
}

async function loadPython(): Promise<Map<string, string>> {
  const dir = join(HERE, "..", "references");
  const out = new Map<string, string>();
  for (const f of await readdir(dir)) {
    if (f.endsWith(".py")) out.set(f.slice(0, -3), await readFile(join(dir, f), "utf8"));
  }
  return out;
}

function stripTypes(tsSource: string): string {
  return ts.transpileModule(tsSource, { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
}

// ── deliberately wrong variants ────────────────────────────────────────────
// Each wraps the reference solution and corrupts what it returns, so the
// variant is wrong on every case whatever the problem is. In-place problems
// get a function that leaves its argument untouched.

function wrongJs(problem: ServerProblem, source: string, typed: boolean): string {
  const name = problem.signature.methodName;
  const any = typed ? ": any" : "";
  const renamed = source
    .replace(new RegExp(`function ${name}\\(`), `function __ref_${name}(`)
    .replace(new RegExp(`var ${name} = function`), `var __ref_${name} = function`);
  if (problem.signature.returns === "None") {
    return `${renamed}\nfunction ${name}(...args${typed ? ": any[]" : ""})${typed ? ": void" : ""} {}\n`;
  }
  return `${renamed}
function ${name}(...args${typed ? ": any[]" : ""})${any} {
    const r${any} = (__ref_${name}${typed ? " as any" : ""})(...args);
    if (typeof r === "number") return r + 1;
    if (typeof r === "boolean") return !r;
    if (typeof r === "string") return r + "~";
    return r.concat([r.length ? r[0] : 0]);
}
`;
}

function wrongGo(problem: ServerProblem, source: string): string {
  const sig = problem.signature;
  const name = sig.methodName;
  const ret = parseType(sig.returns) as TypeNode;
  const params = sig.params.map((p) => `${p.name} ${goType(parseType(p.pyType) as TypeNode, "param")}`).join(", ");
  const renamed = source.replace(new RegExp(`func ${name}\\(`), `func lcRef${name}(`);
  if (ret.kind === "void") return `${renamed}\nfunc ${name}(${params}) {}\n`;
  const goRet = goType(ret, "return");
  const corrupt =
    ret.kind === "int" || ret.kind === "float"
      ? "return r + 1"
      : ret.kind === "bool"
        ? "return !r"
        : ret.kind === "str"
          ? 'return r + "~"'
          : `var extra ${goType((ret as { of: TypeNode }).of, "return")}\n\treturn append(r, extra)`;
  return `${renamed}
func ${name}(${params}) ${goRet} {
	r := lcRef${name}(${sig.params.map((p) => p.name).join(", ")})
	${corrupt}
}
`;
}

function wrongPython(problem: ServerProblem, source: string): string {
  const name = problem.signature.methodName;
  if (problem.signature.returns === "None") return source; // the Python harness cannot fail these
  return `${source}
_LcRef = Solution
class Solution:
    def ${name}(self, **kw):
        r = getattr(_LcRef(), "${name}")(**kw)
        if isinstance(r, bool): return not r
        if isinstance(r, int): return r + 1
        if isinstance(r, str): return r + "~"
        return list(r) + [r[0] if r else 0]
`;
}

// ── run ────────────────────────────────────────────────────────────────────

const app = buildApp(new InMemoryStore());
let requestNo = 0;

async function submit(slug: string, language: SubmitLanguage, code: string): Promise<{ http: number; report: RunReport }> {
  if (DELAY_MS) await new Promise((r) => setTimeout(r, DELAY_MS));
  requestNo++;
  const res = await app.fetch(
    new Request("http://localhost/api/submissions/run", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // The endpoint rate-limits per client; each check is its own client.
        "X-Forwarded-For": `10.${(requestNo >> 16) & 255}.${(requestNo >> 8) & 255}.${requestNo & 255}`,
      },
      body: JSON.stringify({ problemId: slug, code, language }),
    })
  );
  return { http: res.status, report: (await res.json()) as RunReport };
}

function brief(r: RunReport): string {
  const detail = r.fatal ?? r.cases.find((c) => !c.passed)?.error ?? "";
  const failing = r.cases.find((c) => !c.passed);
  const diff = failing ? ` [${failing.name}: expected ${JSON.stringify(failing.expected)} got ${JSON.stringify(failing.actual)}]` : "";
  return `${r.status} ${r.passed}/${r.total} ${String(detail).split("\n")[0].slice(0, 160)}${diff.slice(0, 240)}`;
}

async function main() {
  const tsSolutions = await loadSolutions("reference-solutions.ts.txt");
  const jsOverrides = await loadSolutions("reference-solutions.js.txt");
  const goSolutions = await loadSolutions("reference-solutions.go.txt");
  const pySolutions = LANGS.includes("python") ? await loadPython() : new Map<string, string>();

  const slugs = (await listProblemSlugs()).sort().filter((s) => !ONLY || ONLY.includes(s));
  const failures: string[] = [];
  const tally: Record<string, { refOk: number; wrongOk: number; total: number; wrongTotal: number }> = {};

  for (const lang of LANGS) {
    tally[lang] = { refOk: 0, wrongOk: 0, total: 0, wrongTotal: 0 };
    for (const slug of slugs) {
      const problem = (await getProblem(slug))!;
      const tsSrc = tsSolutions.get(slug);
      let ref: string | undefined;
      let wrong: string | undefined;
      if (lang === "typescript" && tsSrc) {
        ref = tsSrc;
        wrong = wrongJs(problem, tsSrc, true);
      } else if (lang === "javascript") {
        ref = jsOverrides.get(slug) ?? (tsSrc ? stripTypes(tsSrc) : undefined);
        if (ref) wrong = jsOverrides.has(slug) && tsSrc ? wrongJs(problem, stripTypes(tsSrc), false) : wrongJs(problem, ref, false);
      } else if (lang === "go" && goSolutions.has(slug)) {
        ref = goSolutions.get(slug)!;
        wrong = wrongGo(problem, ref);
      } else if (lang === "python" && pySolutions.has(slug)) {
        ref = pySolutions.get(slug)!;
        wrong = problem.signature.returns === "None" ? undefined : wrongPython(problem, ref);
      }
      tally[lang].total++;
      if (!ref) {
        failures.push(`${lang} ${slug}: no reference solution`);
        console.log(`MISSING ${lang.padEnd(10)} ${slug}`);
        continue;
      }

      const good = await submit(slug, lang, ref);
      const refOk = good.report.status === "accepted" && good.report.passed === good.report.total && good.report.total > 0;
      if (refOk) tally[lang].refOk++;
      else failures.push(`${lang} ${slug}: reference not accepted: HTTP ${good.http} ${brief(good.report)}`);

      let wrongNote = "wrong: skipped";
      if (wrong && !SKIP_WRONG) {
        tally[lang].wrongTotal++;
        const bad = await submit(slug, lang, wrong);
        const rejected = bad.report.status === "wrong-answer" && bad.report.passed < bad.report.total;
        if (rejected) tally[lang].wrongOk++;
        else failures.push(`${lang} ${slug}: wrong solution not rejected: HTTP ${bad.http} ${brief(bad.report)}`);
        wrongNote = `wrong: ${bad.report.status} ${bad.report.passed}/${bad.report.total}`;
      }
      console.log(
        `${refOk ? "ok  " : "FAIL"} ${lang.padEnd(10)} ${slug.padEnd(54)} ${good.report.status} ${good.report.passed}/${good.report.total} ${good.report.durationMs}ms | ${wrongNote}`
      );
    }
  }

  console.log("\nSummary (judge: " + (process.env.JUDGE0_URL ?? "http://localhost:2358") + ")");
  for (const [lang, t] of Object.entries(tally)) {
    console.log(`  ${lang.padEnd(10)} reference accepted ${t.refOk}/${t.total}   wrong rejected ${t.wrongOk}/${t.wrongTotal}`);
  }
  if (failures.length) {
    console.log(`\n${failures.length} failure(s):`);
    for (const f of failures) console.log("  " + f);
    process.exit(1);
  }
}

void main();
