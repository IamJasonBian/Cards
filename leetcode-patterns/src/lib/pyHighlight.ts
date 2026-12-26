// Minimal Python syntax tokenizer for the read-only pattern code blocks.
// Not a parser: it recognises comments, strings (including triple-quoted
// strings spanning lines), numbers, keywords, a few builtins, and the name
// after `def` / `class`. Everything else is plain text.

export type TokenKind = "plain" | "comment" | "string" | "number" | "keyword" | "builtin" | "def";

export interface Token {
  text: string;
  kind: TokenKind;
}

const KEYWORDS = new Set([
  "False", "None", "True", "and", "as", "assert", "async", "await", "break", "class",
  "continue", "def", "del", "elif", "else", "except", "finally", "for", "from", "global",
  "if", "import", "in", "is", "lambda", "nonlocal", "not", "or", "pass", "raise", "return",
  "try", "while", "with", "yield", "self",
]);

const BUILTINS = new Set([
  "abs", "all", "any", "bool", "dict", "divmod", "enumerate", "filter", "float", "int",
  "isinstance", "iter", "len", "list", "map", "max", "min", "next", "print", "range",
  "reversed", "set", "sorted", "str", "sum", "tuple", "zip", "defaultdict", "deque",
  "Counter", "heapq", "bisect", "inf",
]);

const TOKEN_RE =
  /(#.*)|((?:[rbfuRBFU]{0,2})(?:"""|'''))|((?:[rbfuRBFU]{0,2})(?:"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?))|(\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|([A-Za-z_]\w*)|(\s+)|([^\sA-Za-z_#"'\d]+|.)/y;

/** Tokenize source into one token list per line. */
export function highlightPython(source: string): Token[][] {
  let triple: string | null = null; // open triple-quote delimiter, if any
  return source.split("\n").map((line) => {
    const tokens: Token[] = [];
    const push = (text: string, kind: TokenKind) => {
      if (!text) return;
      const last = tokens[tokens.length - 1];
      if (last && last.kind === kind) last.text += text;
      else tokens.push({ text, kind });
    };

    let pos = 0;
    let afterDef = false;
    while (pos < line.length) {
      if (triple) {
        const close = line.indexOf(triple, pos);
        if (close === -1) {
          push(line.slice(pos), "string");
          pos = line.length;
        } else {
          push(line.slice(pos, close + 3), "string");
          pos = close + 3;
          triple = null;
        }
        continue;
      }
      TOKEN_RE.lastIndex = pos;
      const m = TOKEN_RE.exec(line);
      if (!m) {
        push(line.slice(pos), "plain");
        break;
      }
      pos = TOKEN_RE.lastIndex;
      const [text, comment, tripleStart, str, num, ident, space] = m;
      if (comment) push(text, "comment");
      else if (tripleStart) {
        triple = tripleStart.slice(-3);
        push(text, "string");
      } else if (str) push(text, "string");
      else if (num) push(text, "number");
      else if (ident) {
        if (afterDef) push(text, "def");
        else if (KEYWORDS.has(text)) push(text, "keyword");
        else if (BUILTINS.has(text)) push(text, "builtin");
        else push(text, "plain");
        afterDef = text === "def" || text === "class";
        continue;
      } else if (space) {
        push(text, "plain");
        continue; // whitespace keeps `afterDef` armed for the next identifier
      } else push(text, "plain");
      afterDef = false;
    }
    return tokens;
  });
}
