import type { ChapterSpecs } from "../types.ts";

const specs: ChapterSpecs = {
  "pushing-realtime-updates": {
    title: "Fan-out through pub/sub to connection servers",
    caption:
      "The server that handles a write rarely holds the receiver's connection, so it publishes to a channel and whichever gateway holds that socket pushes the update. Pick the lightest client protocol that meets the latency need.",
    nodes: [
      { id: "sender", label: "Sender", shape: "actor", col: 0, row: 0 },
      { id: "app", label: "App server", sub: "handles the write", col: 2, row: 0 },
      { id: "pubsub", label: "Pub/sub", sub: "channel per user or room", shape: "queue", tone: "active", col: 2, row: 1.5 },
      { id: "gw1", label: "Gateway 1", sub: "holds open sockets", col: 1, row: 1 },
      { id: "gw2", label: "Gateway 2", sub: "holds open sockets", col: 1, row: 2 },
      { id: "rb", label: "Receiver B", shape: "actor", col: 0, row: 1 },
      { id: "rc", label: "Receiver C", shape: "actor", col: 0, row: 2 },
      {
        id: "ladder",
        label: "Client protocol ladder",
        shape: "list",
        col: 3,
        w: 1.5,
        row: 0.75,
        h: 1.5,
        lines: [
          "Polling: simplest, adds lag",
          "Long polling: held request",
          "SSE: one-way server stream",
          "WebSocket: two-way, stateful",
        ],
      },
    ],
    edges: [
      { from: "sender", to: "app", label: "send", step: 1 },
      { from: "app", to: "pubsub", label: "publish", step: 2 },
      { from: "pubsub", to: "gw1", label: "deliver", step: 3 },
      { from: "pubsub", to: "gw2", label: "deliver", step: 3 },
      { from: "gw1", to: "rb", label: "push", step: 4 },
      { from: "gw2", to: "rc", label: "push", step: 4 },
    ],
    groups: [{ label: "Connection tier", nodes: ["gw1", "gw2"] }],
  },

  "managing-long-running-tasks": {
    title: "Accept fast, process in the background",
    caption:
      "The web tier validates, enqueues, and returns a job ID right away; workers do the slow part and record status the client can poll. Web and worker tiers scale and fail independently.",
    nodes: [
      { id: "client", label: "Client", shape: "actor", col: 0, row: 0 },
      { id: "api", label: "Web server", sub: "validate, enqueue, reply", col: 1.5, row: 0 },
      { id: "q", label: "Job queue", sub: "durable backlog", shape: "queue", tone: "active", col: 2.5, row: 0 },
      { id: "workers", label: "Worker pool", sub: "scales on queue depth", tone: "active", col: 3.5, row: 1 },
      { id: "status", label: "Job status store", sub: "id, state, result", shape: "db", col: 2.5, row: 1 },
      { id: "dlq", label: "Dead-letter queue", sub: "after N failed tries", shape: "queue", tone: "dim", col: 3.5, row: 2 },
      { id: "sync", label: "Fast job? Reply inline", sub: "a queue adds latency and parts", shape: "note", col: 0, row: 1.25, w: 1.25 },
    ],
    edges: [
      { from: "client", to: "api", label: "submit, then poll", step: 1 },
      { from: "api", to: "q", label: "enqueue", step: 2 },
      { from: "api", to: "client", label: "202 + job ID", step: 3 },
      { from: "q", to: "workers", label: "pull job", step: 4 },
      { from: "workers", to: "status", label: "save state", step: 5 },
      { from: "api", to: "status", label: "read status", step: 6 },
      { from: "workers", to: "dlq", label: "retries exhausted", dashed: true },
      { from: "sync", to: "api", dashed: true },
    ],
  },

  "dealing-with-contention": {
    title: "Two buyers, one seat: optimistic concurrency",
    caption:
      "Both writers read version 7, but the conditional update succeeds for only one; the loser sees zero rows changed and re-reads or fails. Stay inside one database's guarantees as long as you can before reaching for distributed locks.",
    nodes: [
      { id: "a", label: "Buyer A", shape: "actor", col: 0, row: 0 },
      { id: "b", label: "Buyer B", shape: "actor", col: 0, row: 2 },
      { id: "row", label: "Seat 12A row", sub: "status free, version 7", shape: "db", tone: "active", col: 1, row: 1 },
      { id: "win", label: "A commits", sub: "1 row updated, now version 8", tone: "done", col: 2, row: 0 },
      { id: "lose", label: "B conflicts", sub: "0 rows updated: re-read or fail", tone: "dim", col: 2, row: 2 },
      {
        id: "ladder",
        label: "Escalate only as needed",
        shape: "list",
        col: 3,
        w: 1.5,
        row: 0.75,
        h: 1.5,
        lines: [
          "1 Atomic UPDATE in one DB",
          "2 Pessimistic: SELECT FOR UPDATE",
          "3 Optimistic: version check",
          "4 Distributed lock with TTL",
          "5 2PC or a serializing queue",
        ],
      },
    ],
    edges: [
      { from: "a", to: "row", label: "SET sold WHERE v=7", step: 1 },
      { from: "b", to: "row", label: "SET sold WHERE v=7", step: 2 },
      { from: "row", to: "win", label: "first wins" },
      { from: "row", to: "lose", label: "version moved" },
    ],
  },

  "scaling-reads": {
    title: "Layered read path: CDN, cache, replicas",
    caption:
      "Each layer answers reads before they reach the primary, which keeps the writes. Every layer trades freshness for load: replicas lag, caches need invalidation, and very hot keys can still overload one node.",
    nodes: [
      { id: "client", label: "Client", shape: "actor", col: 0, row: 1 },
      { id: "cdn", label: "CDN", sub: "edge copies of hot content", shape: "cloud", col: 1, row: 0 },
      { id: "app", label: "App servers", col: 1, row: 1 },
      { id: "cache", label: "Cache", sub: "Redis, TTL plus invalidation", shape: "db", tone: "active", col: 2, row: 0 },
      { id: "primary", label: "Primary DB", sub: "takes every write", shape: "db", col: 2, row: 2 },
      { id: "r1", label: "Replica 1", shape: "db", col: 3, row: 1 },
      { id: "r2", label: "Replica 2", shape: "db", col: 3, row: 2 },
      {
        id: "order",
        label: "Try in this order",
        shape: "list",
        col: 0,
        row: 2,
        h: 1.25,
        lines: ["1 Indexes, denormalize", "2 Read replicas", "3 Cache, then CDN"],
      },
    ],
    edges: [
      { from: "client", to: "cdn", label: "static, media" },
      { from: "client", to: "app", label: "API read" },
      { from: "app", to: "cache", label: "hit?", step: 1 },
      { from: "app", to: "r1", label: "miss: read", step: 2 },
      { from: "app", to: "primary", label: "writes" },
      { from: "primary", to: "r1", label: "async, lags", dashed: true },
      { from: "primary", to: "r2", label: "async", dashed: true },
    ],
    groups: [{ label: "Read replicas", nodes: ["r1", "r2"] }],
  },

  "scaling-writes": {
    title: "Buffer, batch, then shard by key",
    caption:
      "A queue absorbs bursts and lets writes be batched, then a hash of the partition key sends each row to exactly one shard. A good key spreads load evenly and keeps rows that are read together on the same shard.",
    nodes: [
      { id: "client", label: "Writers", shape: "actor", col: 0, row: 1 },
      { id: "q", label: "Write queue", sub: "absorbs bursts", shape: "queue", col: 1, row: 1 },
      { id: "router", label: "Shard router", sub: "hash(user_id) mod N", tone: "active", col: 2, row: 1 },
      { id: "s0", label: "Shard 0", shape: "db", col: 3, row: 0 },
      { id: "s1", label: "Shard 1", shape: "db", col: 3, row: 1 },
      { id: "s2", label: "Shard 2", shape: "db", col: 3, row: 2 },
      { id: "batch", label: "Batch writes", sub: "one call, many rows", shape: "note", col: 1, row: 0 },
      { id: "shed", label: "Shed load", sub: "drop low-priority work", shape: "note", col: 1, row: 2 },
    ],
    edges: [
      { from: "client", to: "q", label: "enqueue" },
      { from: "q", to: "router", label: "batches" },
      { from: "router", to: "s0", label: "hash 0" },
      { from: "router", to: "s1", label: "hash 1" },
      { from: "router", to: "s2", label: "hash 2" },
      { from: "batch", to: "q", dashed: true },
      { from: "shed", to: "q", dashed: true },
    ],
    groups: [{ label: "Horizontal shards", nodes: ["s0", "s1", "s2"] }],
  },

  "handling-large-blobs": {
    title: "Presigned upload, CDN download",
    caption:
      "The app hands out short-lived signed URLs and keeps only metadata, so file bytes go straight between the client and storage. A storage event tells the app the upload really landed.",
    nodes: [
      { id: "client", label: "Client", shape: "actor", col: 0, row: 1 },
      { id: "app", label: "App server", sub: "auth and metadata only", col: 1, row: 0 },
      { id: "db", label: "Metadata DB", sub: "pending, then ready", shape: "db", col: 2, row: 0 },
      { id: "blob", label: "Blob storage", sub: "S3, GCS, Azure Blob", shape: "db", tone: "active", col: 2, row: 1 },
      { id: "cdn", label: "CDN", sub: "serves via signed URLs", shape: "cloud", col: 1, row: 2 },
      { id: "rule", label: "Bytes skip the app", sub: "URLs expire in minutes", shape: "note", col: 3, row: 1 },
    ],
    edges: [
      { from: "client", to: "app", label: "ask to upload", step: 1 },
      { from: "app", to: "client", label: "presigned URL", step: 2 },
      { from: "client", to: "blob", label: "PUT bytes directly", step: 3 },
      { from: "blob", to: "app", label: "upload event", dashed: true, step: 4 },
      { from: "app", to: "db", label: "mark ready", step: 5 },
      { from: "client", to: "cdn", label: "GET file" },
      { from: "cdn", to: "blob", label: "fetch on miss" },
      { from: "rule", to: "blob", dashed: true },
    ],
  },

  "multi-step-processes": {
    title: "Durable workflow with a compensation path",
    caption:
      "The engine records every step in a durable history, so a crashed worker resumes where it stopped instead of redoing or losing work. If a later step fails for good, earlier steps are undone by compensating actions.",
    nodes: [
      { id: "trigger", label: "Order placed", shape: "actor", col: 0, row: 1 },
      { id: "engine", label: "Workflow engine", sub: "Temporal, Step Functions", tone: "active", col: 1, row: 1 },
      { id: "history", label: "Event history", sub: "replayed after a crash", shape: "db", col: 1, row: 2 },
      { id: "pay", label: "Charge card", sub: "retry with backoff", col: 2, row: 0 },
      { id: "stock", label: "Reserve stock", col: 2, row: 1 },
      { id: "ship", label: "Create shipment", sub: "slow external API", col: 2, row: 2 },
      { id: "refund", label: "Refund card", sub: "compensating action", tone: "dim", col: 3, row: 0 },
      { id: "idem", label: "At-least-once steps", sub: "make each one idempotent", shape: "note", col: 3, row: 1.5 },
    ],
    edges: [
      { from: "trigger", to: "engine", label: "start" },
      { from: "engine", to: "pay", label: "charge", step: 1 },
      { from: "engine", to: "stock", label: "reserve", step: 2 },
      { from: "engine", to: "ship", label: "ship", step: 3 },
      { from: "engine", to: "history", label: "log each step" },
      { from: "pay", to: "refund", label: "if later fails", dashed: true },
      { from: "idem", to: "stock", dashed: true },
    ],
  },

  "proximity-based-services": {
    title: "Nearby search with a geospatial index",
    caption:
      "The index maps the point to a few grid cells, fetches only the items in them, and the service filters by exact distance. Below roughly a hundred thousand items, a plain scan is often simpler and fast enough.",
    nodes: [
      { id: "drivers", label: "Drivers", sub: "ping every few seconds", shape: "actor", col: 0, row: 0 },
      { id: "ingest", label: "Location ingest", col: 1, row: 0 },
      { id: "user", label: "Rider", sub: "who is within 2 km?", shape: "actor", col: 0, row: 1 },
      { id: "svc", label: "Search service", sub: "exact distance, then sort", col: 1, row: 1 },
      { id: "idx", label: "Geo index", sub: "PostGIS, Redis GEO, Elastic", shape: "db", tone: "active", col: 2, row: 1 },
      {
        id: "cells",
        label: "Geohash cells",
        shape: "list",
        col: 3,
        w: 1.5,
        row: 0.75,
        h: 1.5,
        lines: [
          "Shared prefix: nearby cells",
          "length 5: about 5 x 5 km",
          "length 6: about 1.2 x 0.6 km",
          "Query cell + 8 neighbours",
        ],
      },
      { id: "scan", label: "Small N? Just scan", sub: "index pays off near 100k+", shape: "note", col: 1, row: 2 },
    ],
    edges: [
      { from: "drivers", to: "ingest", label: "lat, lng" },
      { from: "ingest", to: "idx", label: "update cell" },
      { from: "user", to: "svc", label: "query", step: 1 },
      { from: "svc", to: "idx", label: "cell keys", step: 2 },
      { from: "idx", to: "svc", label: "matches", step: 3 },
      { from: "svc", to: "user", label: "sorted hits", step: 4 },
      { from: "cells", to: "idx", dashed: true },
      { from: "scan", to: "svc", dashed: true },
    ],
  },

  "pattern-selection": {
    title: "Which pattern does the requirement point to?",
    caption:
      "Match the stated requirement to a pattern, start with its simplest variant, and add machinery only when a requirement demands it. Real systems combine several, such as blob upload plus a long-running transcode job.",
    nodes: [
      { id: "q1", label: "Users see changes live", col: 0, row: 0 },
      { id: "p1", label: "Realtime updates", sub: "poll, then SSE or WS", tone: "done", col: 1, row: 0 },
      { id: "q2", label: "Work takes minutes", col: 0, row: 1 },
      { id: "p2", label: "Long-running tasks", sub: "queue + job ID", tone: "done", col: 1, row: 1 },
      { id: "q3", label: "Many writers, one record", col: 0, row: 2 },
      { id: "p3", label: "Contention", sub: "atomic op, then locks", tone: "done", col: 1, row: 2 },
      { id: "q4", label: "Reads swamp the DB", col: 0, row: 3 },
      { id: "p4", label: "Scaling reads", sub: "replicas, cache, CDN", tone: "done", col: 1, row: 3 },
      { id: "q5", label: "Writes exceed one node", col: 2, row: 0 },
      { id: "p5", label: "Scaling writes", sub: "shard, batch, queue", tone: "done", col: 3, row: 0 },
      { id: "q6", label: "Files of MB to GB", col: 2, row: 1 },
      { id: "p6", label: "Large blobs", sub: "presigned URL + CDN", tone: "done", col: 3, row: 1 },
      { id: "q7", label: "Steps span services", col: 2, row: 2 },
      { id: "p7", label: "Multi-step processes", sub: "workflow engine", tone: "done", col: 3, row: 2 },
      { id: "q8", label: "Search near a point", col: 2, row: 3 },
      { id: "p8", label: "Proximity search", sub: "geospatial index", tone: "done", col: 3, row: 3 },
    ],
    edges: [
      { from: "q1", to: "p1" },
      { from: "q2", to: "p2" },
      { from: "q3", to: "p3" },
      { from: "q4", to: "p4" },
      { from: "q5", to: "p5" },
      { from: "q6", to: "p6" },
      { from: "q7", to: "p7" },
      { from: "q8", to: "p8" },
    ],
  },
};

export default specs;
