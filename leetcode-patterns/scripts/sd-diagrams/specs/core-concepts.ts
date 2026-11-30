import type { ChapterSpecs } from "../types.ts";

const specs: ChapterSpecs = {
  caching: {
    title: "Cache-aside read path",
    caption:
      "Reads check the cache first and only fall through to the database on a miss, then fill the cache with a TTL. Writes go to the database and invalidate the key so the next read refills it.",
    nodes: [
      { id: "client", label: "Client", shape: "actor", col: 0, row: 1 },
      { id: "api", label: "App server", sub: "owns the cache logic", col: 1, row: 1 },
      { id: "cache", label: "Cache", sub: "in memory, key to value", shape: "db", tone: "active", col: 2, row: 0 },
      { id: "evict", label: "Eviction policy", sub: "LRU or LFU when full", shape: "note", col: 3, row: 0 },
      { id: "db", label: "Database", sub: "source of truth", shape: "db", col: 2, row: 2 },
      { id: "write", label: "Writes invalidate", sub: "update the DB, then delete the key", shape: "note", col: 1, row: 2 },
    ],
    edges: [
      { from: "client", to: "api", label: "GET item", step: 1 },
      { from: "api", to: "client", label: "response", step: 4 },
      { from: "api", to: "cache", label: "lookup, fill", both: true, step: 2 },
      { from: "api", to: "db", label: "on miss: read", step: 3 },
      { from: "evict", to: "cache", dashed: true, label: "evicts" },
      { from: "write", to: "db", dashed: true, label: "write path" },
    ],
    groups: [{ label: "Cache tier", nodes: ["cache", "evict"] }],
  },
};

export default specs;
