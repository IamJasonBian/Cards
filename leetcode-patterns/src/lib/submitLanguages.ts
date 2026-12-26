// Languages the Submit page can be judged in, and how a problem's
// language-neutral signature maps onto each one.
//
// Shared by the browser (starter code, language picker) and the server
// (server/judgeHarness.ts generates the Go harness from the same type
// mapping), so keep this file free of DOM and Node APIs.

export type SubmitLanguage = "python" | "javascript" | "typescript" | "go";

export const SUBMIT_LANGUAGES: { id: SubmitLanguage; label: string }[] = [
  { id: "python", label: "Python 3" },
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "go", label: "Go" },
];

export function isSubmitLanguage(v: unknown): v is SubmitLanguage {
  return SUBMIT_LANGUAGES.some((l) => l.id === v);
}

export function languageLabel(lang: SubmitLanguage): string {
  return SUBMIT_LANGUAGES.find((l) => l.id === lang)?.label ?? lang;
}

export interface SignatureParam {
  name: string;
  pyType: string;
  inputKind?: string;
}

export interface ProblemSignature {
  className: string;
  methodName: string;
  params: SignatureParam[];
  returns: string;
}

/** A parsed `pyType`: a scalar, or a list of another type. */
export type TypeNode =
  | { kind: "int" | "str" | "bool" | "float" | "void" }
  | { kind: "list"; of: TypeNode };

/**
 * Parse the Python-style type strings used in problem signatures
 * (`int`, `str`, `bool`, `float`, `None`, `list[...]`, `List[...]`).
 * Returns null for anything else (linked lists, trees, ...), which marks the
 * problem as not expressible in the typed harnesses.
 */
export function parseType(pyType: string): TypeNode | null {
  const t = pyType.trim();
  if (t === "int") return { kind: "int" };
  if (t === "str") return { kind: "str" };
  if (t === "bool") return { kind: "bool" };
  if (t === "float") return { kind: "float" };
  if (t === "None") return { kind: "void" };
  const m = /^[Ll]ist\[(.+)\]$/.exec(t);
  if (m) {
    const of = parseType(m[1]);
    if (!of || of.kind === "void") return null;
    return { kind: "list", of };
  }
  return null;
}

function isCharGrid(t: TypeNode): boolean {
  return t.kind === "list" && t.of.kind === "list" && t.of.of.kind === "str";
}

/**
 * Go type for a parameter or return value. A `list[list[str]]` parameter is a
 * character grid in every problem we ship, so it is passed as `[][]byte`, the
 * conventional Go shape; a returned `list[list[str]]` stays `[][]string`.
 */
export function goType(t: TypeNode, position: "param" | "return"): string {
  if (position === "param" && isCharGrid(t)) return "[][]byte";
  switch (t.kind) {
    case "int":
      return "int";
    case "str":
      return "string";
    case "bool":
      return "bool";
    case "float":
      return "float64";
    case "void":
      return "";
    case "list":
      return `[]${goType(t.of, "return")}`;
  }
}

export function tsType(t: TypeNode): string {
  switch (t.kind) {
    case "int":
    case "float":
      return "number";
    case "str":
      return "string";
    case "bool":
      return "boolean";
    case "void":
      return "void";
    case "list":
      return `${tsType(t.of)}[]`;
  }
}

/** True when every type in the signature is one the harnesses can marshal. */
export function signatureSupported(sig: ProblemSignature): boolean {
  if (!parseType(sig.returns)) return false;
  return sig.params.every((p) => {
    const t = parseType(p.pyType);
    return t !== null && t.kind !== "void";
  });
}

/**
 * Starter code for a language, derived from the signature. Python keeps the
 * hand-written starter stored with the problem. Returns null when the
 * signature uses a type the language harness cannot express.
 */
export function starterCodeFor(
  lang: SubmitLanguage,
  sig: ProblemSignature | undefined,
  pythonStarter: string
): string | null {
  if (lang === "python") return pythonStarter;
  if (!sig || !signatureSupported(sig)) return null;
  const ret = parseType(sig.returns)!;
  const params = sig.params.map((p) => ({ name: p.name, type: parseType(p.pyType)! }));
  const inPlace = ret.kind === "void";

  if (lang === "javascript") {
    const doc = [
      "/**",
      ...params.map((p) => ` * @param {${tsType(p.type)}} ${p.name}`),
      inPlace
        ? ` * @return {void} Do not return anything, modify ${params[0]?.name ?? "the input"} in-place instead.`
        : ` * @return {${tsType(ret)}}`,
      " */",
    ].join("\n");
    return `${doc}\nvar ${sig.methodName} = function(${params.map((p) => p.name).join(", ")}) {\n    \n};\n`;
  }

  if (lang === "typescript") {
    const args = params.map((p) => `${p.name}: ${tsType(p.type)}`).join(", ");
    const note = inPlace
      ? `/**\n Do not return anything, modify ${params[0]?.name ?? "the input"} in-place instead.\n */\n`
      : "";
    return `${note}function ${sig.methodName}(${args}): ${tsType(ret)} {\n    \n};\n`;
  }

  const args = params.map((p) => `${p.name} ${goType(p.type, "param")}`).join(", ");
  const goRet = goType(ret, "return");
  return `func ${sig.methodName}(${args})${goRet ? ` ${goRet}` : ""} {\n    \n}\n`;
}
