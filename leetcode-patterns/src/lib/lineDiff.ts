// Line-level diff between two short code samples (longest common subsequence).
// Lines are compared ignoring indentation and trailing space, so a line that
// only moved in or out of a block is not reported as changed. Blank lines are
// never reported.

export interface LineDiff {
  /** Indexes of lines in `a` that have no counterpart in `b`. */
  removed: Set<number>;
  /** Indexes of lines in `b` that have no counterpart in `a`. */
  added: Set<number>;
  /** Number of non-blank lines the two samples share. */
  shared: number;
}

export function diffLines(a: string, b: string): LineDiff {
  const A = a.split("\n").map((l) => l.trim());
  const B = b.split("\n").map((l) => l.trim());
  const n = A.length;
  const m = B.length;
  // lcs[i][j] = LCS length of A[i..] and B[j..]
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] =
        A[i] !== "" && A[i] === B[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const removed = new Set<number>();
  const added = new Set<number>();
  let shared = 0;
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (A[i] !== "" && A[i] === B[j]) {
      shared++;
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      if (A[i] !== "") removed.add(i);
      i++;
    } else {
      if (B[j] !== "") added.add(j);
      j++;
    }
  }
  for (; i < n; i++) if (A[i] !== "") removed.add(i);
  for (; j < m; j++) if (B[j] !== "") added.add(j);
  return { removed, added, shared };
}
