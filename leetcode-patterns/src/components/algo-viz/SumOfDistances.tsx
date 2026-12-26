import { AlgoVizFrame } from "./AlgoVizFrame";
import { Cell, Edge, Ink, Node, Sketch, type Tone } from "./paper";
import { useViz, type NonEmpty, type Scenario } from "./useViz";

interface Input {
  n: number;
  edges: [number, number][];
}

interface Frame {
  count: number[];
  /** Pass 1 fills this with subtree sums; pass 2 overwrites it with final answers. */
  ans: number[];
  note: string;
  /** Edge in use, always stored as the tree has it: parent above child. */
  edge?: { parent: number; child: number };
  /** Node whose row entries were just written. */
  wrote?: number;
  /** Nodes that get one step closer when the root moves; all others get one farther. */
  closer?: number[];
  /** Nodes whose ans is final. */
  final: number[];
}

const SCENARIOS: NonEmpty<Scenario<Input>> = [
  {
    id: "example",
    label: "6 nodes",
    input: { n: 6, edges: [[0, 1], [0, 2], [2, 3], [2, 4], [2, 5]] },
  },
  { id: "path", label: "path", input: { n: 4, edges: [[0, 1], [1, 2], [2, 3]] } },
  {
    id: "disconnected",
    label: "not connected",
    malformed: true,
    input: { n: 4, edges: [[0, 1], [0, 2]] },
  },
];

/** Root the graph at 0. `order` lists reachable nodes, parents before children. */
function rootTree({ n, edges }: Input) {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  const parent = Array.from({ length: n }, () => -1);
  const depth = Array.from({ length: n }, () => 0);
  const order = n > 0 ? [0] : [];
  const seen = new Set(order);
  for (const u of order) {
    for (const v of adj[u]) {
      if (seen.has(v)) continue;
      seen.add(v);
      parent[v] = u;
      depth[v] = depth[u] + 1;
      order.push(v);
    }
  }
  return { parent, depth, order };
}

function buildFrames(input: Input): NonEmpty<Frame> {
  const { n, edges } = input;
  const { parent, order } = rootTree(input);
  const count = Array.from({ length: n }, () => 1);
  const ans = Array.from({ length: n }, () => 0);
  const final: number[] = [];
  const snap = (note: string, extra: Partial<Frame> = {}): Frame => ({
    count: [...count],
    ans: [...ans],
    final: [...final],
    note,
    ...extra,
  });

  const out: NonEmpty<Frame> = [
    snap("Root the tree at 0. Every node starts as a subtree of its own: count = 1, ans = 0."),
  ];

  if (order.length !== n || edges.length !== n - 1) {
    out.push(
      snap(
        `Precondition broken: ${n} nodes and ${edges.length} edges, but only ${order.length} nodes are reachable from 0. This is not a tree.`
      )
    );
    out.push(
      snap("No answer: some distances do not exist, and n - count[child] would count nodes that no path reaches. Reject the input.")
    );
    return out;
  }

  for (const u of order.slice(1).reverse()) {
    const p = parent[u];
    count[p] += count[u];
    ans[p] += ans[u] + count[u];
    out.push(
      snap(
        `Pass 1, up: fold ${u} into ${p}. count[${p}] += ${count[u]}, and ans[${p}] += ${ans[u]} + ${count[u]}, since every node in the subtree of ${u} is one edge farther from ${p}.`,
        { edge: { parent: p, child: u }, wrote: p }
      )
    );
  }

  if (n > 0) final.push(0);
  out.push(
    snap(`The root has seen the whole tree, so ans[0] = ${ans[0] ?? 0} is final. The other ans values only cover their own subtree.`, {
      wrote: 0,
    })
  );

  for (const u of order.slice(1)) {
    const p = parent[u];
    const inside = (v: number): boolean => v === u || (v !== -1 && inside(parent[v]));
    const closer = order.filter(inside);
    const near = count[u];
    const move = { edge: { parent: p, child: u }, closer };
    out.push(
      snap(`Pass 2, down: move the root from ${p} to ${u}. Nodes 1 closer: ${near}. Nodes 1 farther: ${n - near}.`, move)
    );
    ans[u] = ans[p] - near + (n - near);
    final.push(u);
    out.push(
      snap(`ans[${u}] = ans[${p}] - ${near} + ${n - near} = ${ans[p]} - ${near} + ${n - near} = ${ans[u]}.`, { ...move, wrote: u })
    );
  }

  out.push(snap(`Done: ans = [${ans.join(", ")}]. Two passes over the edges, so O(n) instead of a BFS from every node.`));
  return out;
}

const R = 22;
const COL = 84;
const ROW = 74;
const PAD = 40;
const LABEL = 60;
const CELL_W = 52;
const CELL_H = 36;

/** Leaves take the next free column, parents sit centered over their children. */
function layout(input: Input) {
  const { parent, depth, order } = rootTree(input);
  const x = Array.from({ length: input.n }, () => 0);
  let col = 0;
  const place = (u: number) => {
    const kids = order.filter((v) => parent[v] === u);
    kids.forEach(place);
    x[u] = kids.length === 0 ? col++ : (x[kids[0]] + x[kids[kids.length - 1]]) / 2;
  };
  if (order.length > 0) place(0);
  for (let u = 0; u < input.n; u += 1) if (!order.includes(u)) x[u] = col++;
  return { x, depth, parent, order, cols: col, rows: Math.max(0, ...depth) + 1 };
}

export function SumOfDistances() {
  const { input, frame, controls } = useViz(SCENARIOS, buildFrames, 1800);
  const { n } = input;
  const tree = layout(input);
  const { edge, closer, wrote, final } = frame;

  const treeW = (tree.cols - 1) * COL + R * 2;
  const tableW = LABEL + n * CELL_W;
  const width = PAD * 2 + Math.max(treeW, tableW);
  const treeX = (width - treeW) / 2 + R;
  const tableX = (width - tableW) / 2;
  const at = (u: number) => ({ x: treeX + tree.x[u] * COL, y: PAD + tree.depth[u] * ROW });
  const tableY = PAD + (tree.rows - 1) * ROW + R + 44;
  const ansY = tableY + CELL_H + 8;

  const nodeTone = (u: number): Tone => {
    if (!tree.order.includes(u)) return "dim";
    if (closer) return closer.includes(u) ? "active" : "idle";
    if (edge) return u === edge.parent || u === edge.child ? "active" : "idle";
    return final.includes(u) ? "done" : "idle";
  };
  const cellX = (u: number) => tableX + LABEL + u * CELL_W;

  return (
    <AlgoVizFrame
      title="Sum of distances in tree: rerooting"
      subtitle="ans[v] = total distance from v to every other node"
      caption={frame.note}
      {...controls}
    >
      <Sketch
        width={width}
        height={ansY + CELL_H + 20}
        label={`Tree of ${n} nodes with the count and ans value of each node`}
      >
        {tree.order.slice(1).map((v) => {
          const p = tree.parent[v];
          const a = at(p);
          const b = at(v);
          return <Edge key={v} x1={a.x} y1={a.y} x2={b.x} y2={b.y} trim={R} tone={edge?.child === v ? "active" : "idle"} />;
        })}
        {Array.from({ length: n }, (_, u) => {
          const { x, y } = at(u);
          return (
            <g key={u}>
              <Node x={x} y={y} r={R} tone={nodeTone(u)} label={u} />
              {closer && (
                <Ink x={x + R + 5} y={y - 12} size={14} anchor="start" bold>
                  {closer.includes(u) ? "−1" : "+1"}
                </Ink>
              )}
            </g>
          );
        })}

        <Ink x={tableX} y={tableY - 13} size={12} anchor="start" tone="dim">
          node
        </Ink>
        <Ink x={tableX} y={tableY + CELL_H / 2} anchor="start">
          count
        </Ink>
        <Ink x={tableX} y={ansY + CELL_H / 2} anchor="start">
          ans
        </Ink>
        {Array.from({ length: n }, (_, u) => (
          <g key={u}>
            <Ink x={cellX(u) + (CELL_W - 6) / 2} y={tableY - 13} size={12} tone="dim">
              {u}
            </Ink>
            <Cell
              x={cellX(u)}
              y={tableY}
              w={CELL_W - 6}
              h={CELL_H}
              size={16}
              // Pass 1 writes the parent's count; pass 2 reads the child's.
              tone={edge && u === (closer ? edge.child : edge.parent) ? "active" : "idle"}
              label={frame.count[u]}
            />
            <Cell
              x={cellX(u)}
              y={ansY}
              w={CELL_W - 6}
              h={CELL_H}
              size={16}
              tone={u === wrote ? "active" : final.includes(u) ? "done" : "idle"}
              label={frame.ans[u]}
            />
          </g>
        ))}
      </Sketch>
    </AlgoVizFrame>
  );
}
