import type { ChapterSpecs } from "../types.ts";

const specs: ChapterSpecs = {
  queue: {
    title: "Work queue with retries and a dead-letter queue",
    caption:
      "Producers publish and move on; workers pull messages at their own pace and ack on success. Failed messages are retried and, after N attempts, parked in a dead-letter queue for inspection.",
    nodes: [
      { id: "pa", label: "Producer A", col: 0, row: 0 },
      { id: "pb", label: "Producer B", col: 0, row: 1 },
      { id: "q", label: "Message queue", sub: "durable, buffers bursts", shape: "queue", tone: "active", col: 1, row: 0.5 },
      { id: "w1", label: "Worker 1", col: 2, row: 0 },
      { id: "w2", label: "Worker 2", col: 2, row: 1 },
      { id: "db", label: "Results store", shape: "db", col: 3, row: 0.5 },
      { id: "dlq", label: "Dead-letter queue", sub: "after N failed tries", shape: "queue", tone: "dim", col: 2, row: 2 },
      { id: "idem", label: "At-least-once", sub: "make handlers idempotent", shape: "note", col: 1, row: 2 },
    ],
    edges: [
      { from: "pa", to: "q", label: "publish", step: 1 },
      { from: "pb", to: "q", label: "publish", step: 1 },
      { from: "q", to: "w1", label: "deliver", step: 2 },
      { from: "q", to: "w2", label: "deliver", step: 2 },
      { from: "w1", to: "db", label: "write result", step: 3 },
      { from: "w2", to: "db", label: "write result", step: 3 },
      { from: "q", to: "dlq", dashed: true, label: "retries exhausted" },
      { from: "idem", to: "dlq", dashed: true },
    ],
    groups: [{ label: "Consumer group", nodes: ["w1", "w2"] }],
  },
};

export default specs;
