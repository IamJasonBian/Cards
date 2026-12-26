// Builds the JavaScript, TypeScript and Go programs we ship to Judge0.
//
// Unlike the Python harness (judgeHarness.ts), these programs only RUN the
// solution: each test case prints one marked JSON line holding the returned
// value (or the error). Grading happens on the server in judgeGrade.ts, so the
// comparison rules live in one place for all three languages and the expected
// outputs never enter the sandbox.
//
//   JavaScript  user code + harness, run as-is on Node.js
//   TypeScript  types stripped here with the TypeScript compiler, then the
//               JavaScript path (no type checking, like a plain `tsc
//               --transpileOnly`)
//   Go          `package main` + user code + a harness generated from the
//               problem signature, with typed JSON decoding per parameter

import { goType, parseType, signatureSupported, type TypeNode } from "../src/lib/submitLanguages.ts";
import type { ServerProblem } from "./problemSchema.ts";

/** Inputs of every case, visible examples first, in the order they are graded. */
export function caseInputs(problem: ServerProblem): Record<string, unknown>[] {
  return [...problem.visibleExamples.map((v) => v.input), ...problem.hiddenCases.map((h) => h.input)];
}

/** True when the harnesses can marshal every parameter and the return type. */
export function harnessSupports(problem: ServerProblem): boolean {
  return signatureSupported(problem.signature) && /^[A-Za-z_][A-Za-z0-9_]*$/.test(problem.signature.methodName);
}

function isInPlace(problem: ServerProblem): boolean {
  return parseType(problem.signature.returns)?.kind === "void";
}

// ── JavaScript / TypeScript ────────────────────────────────────────────────

export interface TranspileResult {
  code: string;
  /** Syntax errors, formatted `line N: message`. Empty when the code parses. */
  errors: string[];
}

/**
 * Strip TypeScript types and down-level newer syntax so the result runs on
 * any Node.js the judge offers. Also used for plain JavaScript: it reports
 * syntax errors without spending a judge run and lets `?.`/`??` work on old
 * runtimes. Types are not checked.
 */
export async function transpileToJs(source: string, language: "javascript" | "typescript"): Promise<TranspileResult> {
  const ts = (await import("typescript")).default;
  const out = ts.transpileModule(source, {
    fileName: language === "typescript" ? "solution.ts" : "solution.js",
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2019,
      module: ts.ModuleKind.CommonJS,
      allowJs: true,
      removeComments: false,
    },
  });
  const errors = (out.diagnostics ?? [])
    .filter((d) => d.category === ts.DiagnosticCategory.Error)
    .map((d) => {
      const message = ts.flattenDiagnosticMessageText(d.messageText, "\n");
      if (d.file && d.start !== undefined) {
        const { line } = d.file.getLineAndCharacterOfPosition(d.start);
        return `line ${line + 1}: ${message}`;
      }
      return message;
    });
  return { code: out.outputText, errors };
}

const JS_HARNESS = `
;(function () {
  var MARK = __LC_MARK__, METHOD = __LC_METHOD__, PARAMS = __LC_PARAMS__, IN_PLACE = __LC_IN_PLACE__;
  var CASES = JSON.parse(__LC_CASES__);
  function emit(obj) {
    var line;
    try {
      line = JSON.stringify(obj, function (_k, v) { return typeof v === "bigint" ? Number(v) : v; });
    } catch (e) {
      line = JSON.stringify({ i: obj.i, ms: obj.ms, error: "result is not serialisable: " + (e && e.message) });
    }
    process.stdout.write("\\n" + MARK + line + "\\n");
  }
  function describe(e) {
    if (e && typeof e === "object" && e.message !== undefined) return (e.name || "Error") + ": " + e.message;
    return "Thrown: " + String(e);
  }
  var fn = null;
  try {
    if (typeof __LC_NAME__ === "function") fn = __LC_NAME__;
    else if (typeof Solution === "function") {
      var sol = new Solution();
      if (typeof sol[METHOD] === "function") fn = sol[METHOD].bind(sol);
    }
  } catch (e) {
    emit({ fatal: "could not set up the solution: " + describe(e) });
    return;
  }
  if (!fn) {
    emit({ fatal: "No function named '" + METHOD + "' found. Keep the name from the starter code." });
    return;
  }
  for (var i = 0; i < CASES.length; i++) {
    // Fresh copy per case so one case cannot leak mutations into the next.
    var input = JSON.parse(JSON.stringify(CASES[i]));
    var args = PARAMS.map(function (p) { return input[p]; });
    var t0 = Date.now();
    try {
      var result = fn.apply(null, args);
      var actual = IN_PLACE ? args[0] : result;
      emit({ i: i, ms: Date.now() - t0, actual: actual === undefined ? null : actual });
    } catch (e) {
      emit({ i: i, ms: Date.now() - t0, error: describe(e) });
    }
  }
})();
`;

/** `jsCode` must already be plain JavaScript (see transpileToJs). */
export function buildJsProgram(problem: ServerProblem, jsCode: string, mark: string): string {
  const sig = problem.signature;
  const lit = (v: unknown) => JSON.stringify(v);
  const harness = JS_HARNESS.replace("__LC_MARK__", () => lit(mark))
    .replace("__LC_METHOD__", () => lit(sig.methodName))
    .replace("__LC_PARAMS__", () => lit(sig.params.map((p) => p.name)))
    .replace("__LC_IN_PLACE__", () => lit(isInPlace(problem)))
    .replace("__LC_CASES__", () => lit(JSON.stringify(caseInputs(problem))))
    .replaceAll("__LC_NAME__", () => sig.methodName);
  return ["// --- user code ---", jsCode, "", "// --- judge harness ---", harness].join("\n");
}

// ── Go ─────────────────────────────────────────────────────────────────────

// Standard-library packages a solution may use without importing them (as on
// LeetCode). Each is added only when the code mentions `name.` and has not
// imported it; the `var _` line keeps the import used if that mention turns
// out to be a local variable.
const GO_AUTO_IMPORTS: { name: string; path: string; keep: string }[] = [
  { name: "sort", path: "sort", keep: "sort.Ints" },
  { name: "strings", path: "strings", keep: "strings.Contains" },
  { name: "strconv", path: "strconv", keep: "strconv.Itoa" },
  { name: "math", path: "math", keep: "math.Abs" },
  { name: "bits", path: "math/bits", keep: "bits.OnesCount" },
  { name: "heap", path: "container/heap", keep: "heap.Init" },
  { name: "list", path: "container/list", keep: "list.New" },
  { name: "bytes", path: "bytes", keep: "bytes.Equal" },
  { name: "unicode", path: "unicode", keep: "unicode.IsLetter" },
  { name: "fmt", path: "fmt", keep: "fmt.Sprint" },
  { name: "slices", path: "slices", keep: "slices.Contains[[]int]" },
];

function isCharGrid(t: TypeNode): boolean {
  return t.kind === "list" && t.of.kind === "list" && t.of.of.kind === "str";
}

const GO_HARNESS = `
func lcToGrid(rows [][]string) [][]byte {
	out := make([][]byte, len(rows))
	for i, row := range rows {
		out[i] = make([]byte, len(row))
		for j, cell := range row {
			if len(cell) > 0 {
				out[i][j] = cell[0]
			}
		}
	}
	return out
}

func lcFromGrid(rows [][]byte) [][]string {
	out := make([][]string, len(rows))
	for i, row := range rows {
		out[i] = make([]string, len(row))
		for j, cell := range row {
			out[i][j] = string(rune(cell))
		}
	}
	return out
}

func main() {
	var cases []lcjson.RawMessage
	w := lcbufio.NewWriter(lcos.Stdout)
	emit := func(v interface{}) {
		b, err := lcjson.Marshal(v)
		if err != nil {
			b, _ = lcjson.Marshal(map[string]interface{}{"error": "result is not serialisable: " + err.Error()})
		}
		w.WriteString("\\n" + lcMark)
		w.Write(b)
		w.WriteString("\\n")
		w.Flush()
	}
	if err := lcjson.Unmarshal([]byte(lcCases), &cases); err != nil {
		emit(map[string]interface{}{"fatal": "harness could not read the test cases: " + err.Error()})
		return
	}
	for i, raw := range cases {
		out := lcRunCase(raw)
		out["i"] = i
		if _, err := lcjson.Marshal(out); err != nil {
			out = map[string]interface{}{"i": i, "ms": out["ms"], "error": "result is not serialisable: " + err.Error()}
		}
		emit(out)
	}
}
`;

export function buildGoProgram(problem: ServerProblem, userCode: string, mark: string): string {
  const sig = problem.signature;
  const params = sig.params.map((p, i) => ({ ...p, field: `P${i}`, type: parseType(p.pyType)! }));
  const inPlace = isInPlace(problem);

  // The harness supplies the package clause; drop the user's if they kept one.
  const code = userCode.replace(/^[ \t]*package[ \t]+\w+[ \t]*\r?$/m, "");

  const autoImports = GO_AUTO_IMPORTS.filter(
    (p) => new RegExp(`\\b${p.name}\\.`).test(code) && !new RegExp(`"${p.path}"`).test(code)
  );

  const fields = params
    .map((p) => `\t${p.field} ${isCharGrid(p.type) ? "[][]string" : goType(p.type, "param")} \`json:${JSON.stringify(p.name)}\``)
    .join("\n");
  const prep = params
    .filter((p) => isCharGrid(p.type))
    .map((p) => `\targ${p.field} := lcToGrid(in.${p.field})`)
    .join("\n");
  const args = params.map((p) => (isCharGrid(p.type) ? `arg${p.field}` : `in.${p.field}`)).join(", ");
  const first = params[0];
  const mutated = !first ? "nil" : isCharGrid(first.type) ? `lcFromGrid(arg${first.field})` : `in.${first.field}`;
  const call = inPlace
    ? `\t${sig.methodName}(${args})\n\tout["actual"] = ${mutated}`
    : `\tout["actual"] = ${sig.methodName}(${args})`;

  // A raw string literal cannot hold a backtick; JSON lets us escape it.
  const casesLiteral = "`" + JSON.stringify(caseInputs(problem)).replace(/`/g, "\\u0060") + "`";

  return [
    "package main",
    "",
    "import (",
    '\tlcbufio "bufio"',
    '\tlcjson "encoding/json"',
    '\tlcfmt "fmt"',
    '\tlcos "os"',
    '\tlctime "time"',
    ")",
    ...autoImports.map((p) => `import "${p.path}"`),
    // Compiler errors then point at the user's own line numbers.
    "//line solution.go:1",
    code,
    "//line harness.go:1",
    ...autoImports.map((p) => `var _ = ${p.keep}`),
    `const lcMark = ${JSON.stringify(mark)}`,
    `const lcCases = ${casesLiteral}`,
    "",
    "type lcInput struct {",
    fields,
    "}",
    "",
    "func lcRunCase(raw lcjson.RawMessage) (out map[string]interface{}) {",
    "\tout = map[string]interface{}{}",
    "\tvar in lcInput",
    "\tif err := lcjson.Unmarshal(raw, &in); err != nil {",
    '\t\tout["error"] = "harness could not decode the input: " + err.Error()',
    "\t\treturn",
    "\t}",
    prep,
    "\tstart := lctime.Now()",
    "\tdefer func() {",
    '\t\tout["ms"] = lctime.Since(start).Milliseconds()',
    "\t\tif r := recover(); r != nil {",
    '\t\t\tdelete(out, "actual")',
    '\t\t\tout["error"] = lcfmt.Sprintf("panic: %v", r)',
    "\t\t}",
    "\t}()",
    call,
    "\treturn",
    "}",
    GO_HARNESS,
  ].join("\n");
}
