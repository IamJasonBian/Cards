import type { ChapterSpecs } from "../types.ts";

const specs: ChapterSpecs = {
  "core-database": {
    title: "Relational vs NoSQL: pick by the features you use",
    caption:
      "Choose Postgres when you need joins, many indexes and multi-row transactions; choose a partitioned key-value store like DynamoDB when access is by key at huge scale. Both scale further than blanket claims suggest.",
    nodes: [
      { id: "app", label: "App server", sub: "owns the data model", col: 0, row: 1 },
      { id: "pg", label: "Postgres", sub: "relational, one primary", shape: "db", tone: "active", col: 1, row: 0 },
      {
        id: "pgwhy",
        label: "Reach for it when",
        shape: "list",
        col: 2,
        row: 0,
        w: 1,
        lines: ["JOINs, many indexes", "ACID across rows"],
      },
      { id: "ddb", label: "DynamoDB", sub: "key-value, partitioned", shape: "db", tone: "active", col: 1, row: 2 },
      {
        id: "ddbwhy",
        label: "Reach for it when",
        shape: "list",
        col: 2,
        row: 2,
        lines: ["get/put by partition key", "scale out by partition"],
      },
      { id: "rule", label: "Joins cost", sub: "flexible, but slow at scale", shape: "note", col: 3, row: 0 },
      { id: "cass", label: "Cassandra", sub: "append-only: write-heavy loads", shape: "note", col: 3, row: 2 },
    ],
    edges: [
      { from: "app", to: "pg", label: "SQL + JOIN" },
      { from: "app", to: "ddb", label: "GetItem(pk)" },
      { from: "rule", to: "pgwhy", dashed: true },
      { from: "cass", to: "ddbwhy", dashed: true },
    ],
    groups: [
      { label: "Relational", nodes: ["pg", "pgwhy"] },
      { label: "NoSQL", nodes: ["ddb", "ddbwhy"] },
    ],
  },

  "blob-storage": {
    title: "Direct upload and download with presigned URLs",
    caption:
      "The app server only hands out a short-lived presigned URL and stores a pointer; the file bytes go straight between the client and the object store, and reads are served through a CDN.",
    nodes: [
      { id: "client", label: "Client", shape: "actor", col: 0, row: 1 },
      { id: "api", label: "App server", sub: "signs URLs, no file bytes", col: 1, row: 0 },
      { id: "meta", label: "Metadata DB", sub: "file id, owner, object key", shape: "db", col: 2, row: 0 },
      { id: "s3", label: "Object store (S3)", sub: "durable, cheap per GB", shape: "db", tone: "active", col: 2, row: 1 },
      { id: "cdn", label: "CDN", sub: "caches popular files", shape: "cloud", col: 1, row: 2 },
      { id: "signed", label: "Presigned URL", sub: "one object, expires in minutes", shape: "note", col: 3, row: 1 },
    ],
    edges: [
      { from: "client", to: "api", label: "ask to upload", step: 1 },
      { from: "api", to: "meta", label: "save key", step: 2 },
      { from: "api", to: "client", label: "presigned URL", step: 3 },
      { from: "client", to: "s3", label: "PUT parts", step: 4 },
      { from: "s3", to: "cdn", label: "origin fetch", dashed: true },
      { from: "cdn", to: "client", label: "GET file", step: 5 },
      { from: "signed", to: "s3", dashed: true },
    ],
  },

  "search-optimized-database": {
    title: "Inverted index: from term to documents",
    caption:
      "Documents and queries pass through the same analyzer, so a search becomes a lookup of each term's posting list instead of a LIKE scan over every row.",
    nodes: [
      {
        id: "docs",
        label: "Documents",
        shape: "list",
        col: 0,
        row: 0,
        h: 1.25,
        lines: ["d1: Running shoes", "d2: Trail runner", "d3: Red shoes"],
      },
      { id: "query", label: "Query", sub: "\"red running shoe\"", shape: "actor", col: 0, row: 1.5 },
      { id: "an", label: "Analyzer", sub: "tokenize, lowercase, stem", col: 1, row: 0.75 },
      {
        id: "idx",
        label: "Inverted index",
        shape: "list",
        tone: "active",
        col: 2,
        row: 0,
        h: 1.5,
        lines: ["run -> d1, d2", "shoe -> d1, d3", "trail -> d2", "red -> d3"],
      },
      {
        id: "res",
        label: "Ranked results",
        shape: "list",
        col: 3,
        row: 0.25,
        h: 1.25,
        lines: ["d1: run + shoe", "d3: red + shoe", "d2: run"],
      },
      { id: "like", label: "LIKE '%shoe%'", sub: "full table scan", tone: "dim", col: 1, row: 2 },
      { id: "shard", label: "Shard the index", sub: "by doc id across nodes", shape: "note", col: 2, row: 2 },
    ],
    edges: [
      { from: "docs", to: "an", label: "index time" },
      { from: "query", to: "an", label: "query time" },
      { from: "an", to: "idx", label: "terms" },
      { from: "idx", to: "res", label: "score" },
      { from: "query", to: "like", dashed: true, label: "no index" },
      { from: "shard", to: "idx", dashed: true },
    ],
  },

  "api-gateway": {
    title: "API gateway: one front door for many services",
    caption:
      "Every client request enters through the gateway, which authenticates, rate limits and logs it once, then routes it by path to the owning service. Rejected requests never reach a backend.",
    nodes: [
      { id: "client", label: "Client", sub: "web or mobile", shape: "actor", col: 0, row: 1 },
      { id: "gw", label: "API gateway", sub: "single public entry point", tone: "active", col: 1, row: 1 },
      {
        id: "steps",
        label: "Per request",
        shape: "list",
        col: 1,
        row: 0,
        w: 1,
        lines: ["auth, rate limit", "log, route by path"],
      },
      { id: "users", label: "User service", sub: "/users/*", col: 3, row: 0 },
      { id: "orders", label: "Order service", sub: "/orders/*", col: 3, row: 1 },
      { id: "search", label: "Search service", sub: "/search", col: 3, row: 2 },
    ],
    edges: [
      { from: "client", to: "gw", label: "HTTPS", step: 1 },
      { from: "gw", to: "client", label: "401 / 429", dashed: true },
      { from: "steps", to: "gw", dashed: true, label: "checks" },
      { from: "gw", to: "users", label: "GET /users/42", step: 2 },
      { from: "gw", to: "orders", label: "POST /orders", step: 2 },
      { from: "gw", to: "search", label: "GET /search", step: 2 },
    ],
    groups: [{ label: "Private network", nodes: ["users", "orders", "search"] }],
  },

  "load-balancer": {
    title: "Load balancer in front of identical stateless servers",
    caption:
      "The load balancer spreads requests across interchangeable instances and drops any that fail health checks, so you scale by adding servers. Use L4 for long-lived connections like WebSockets, L7 for routing on HTTP content.",
    nodes: [
      { id: "client", label: "Clients", shape: "actor", col: 0, row: 1 },
      { id: "lb", label: "Load balancer", sub: "round robin, least conns", tone: "active", col: 1, row: 1 },
      { id: "s1", label: "Server 1", col: 2, row: 0 },
      { id: "s2", label: "Server 2", col: 2, row: 1 },
      { id: "s3", label: "Server 3", sub: "unhealthy, taken out", tone: "dim", col: 2, row: 2 },
      { id: "db", label: "Shared database", sub: "state lives here", shape: "db", col: 3, row: 1 },
      {
        id: "layers",
        label: "L4 vs L7",
        shape: "list",
        col: 0,
        row: 2,
        lines: ["L4: TCP, WebSockets", "L7: HTTP path, header"],
      },
    ],
    edges: [
      { from: "client", to: "lb", label: "requests" },
      { from: "lb", to: "s1", label: "forward" },
      { from: "lb", to: "s2", label: "forward" },
      { from: "lb", to: "s3", label: "health fails", dashed: true },
      { from: "s1", to: "db", label: "read/write" },
      { from: "s2", to: "db", label: "read/write" },
    ],
    groups: [{ label: "Identical instances", nodes: ["s1", "s2", "s3"] }],
  },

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

  "streams-event-sourcing": {
    title: "Append-only log read by independent consumer groups",
    caption:
      "Events are appended to a retained log and never removed by reads. Each consumer group tracks its own offset, so a new service can replay from offset 0 to rebuild state.",
    nodes: [
      { id: "prod", label: "Order service", sub: "appends events", col: 0, row: 0.5 },
      {
        id: "log",
        label: "Partition 0 log",
        shape: "list",
        tone: "active",
        col: 1,
        row: 0,
        h: 2,
        lines: ["0: OrderPlaced", "1: ItemAdded", "2: PaymentTaken", "3: OrderShipped", "4: OrderPlaced", "5: next append"],
      },
      { id: "ga", label: "Billing", sub: "group A, at offset 4", col: 2, row: 0 },
      { id: "gb", label: "Analytics", sub: "group B, lagging at 2", col: 2, row: 1 },
      { id: "gc", label: "New read model", sub: "group C, replays from 0", tone: "active", col: 2, row: 2 },
      { id: "view", label: "Rebuilt state", sub: "state = fold(events)", shape: "db", col: 3, row: 2 },
      { id: "keep", label: "Reads do not delete", sub: "retained for days or forever", shape: "note", col: 0, row: 2 },
    ],
    edges: [
      { from: "prod", to: "log", label: "append" },
      { from: "log", to: "ga", label: "read 4" },
      { from: "log", to: "gb", label: "read 2" },
      { from: "log", to: "gc", label: "replay 0..4" },
      { from: "gc", to: "view", label: "rebuild" },
      { from: "keep", to: "log", dashed: true },
    ],
  },

  "distributed-lock": {
    title: "Distributed lock with an atomic set and a TTL",
    caption:
      "Only one server can create the lock key, so only one can hold the seat; the other is refused and retries later. The TTL releases the lock if the holder crashes before deleting it.",
    nodes: [
      { id: "a", label: "Checkout server A", col: 0, row: 0 },
      { id: "b", label: "Checkout server B", col: 0, row: 2 },
      { id: "redis", label: "Redis", sub: "SET key NX EX is atomic", shape: "db", tone: "active", col: 1, row: 1 },
      {
        id: "key",
        label: "lock:seat-12A",
        shape: "list",
        col: 2,
        row: 1,
        lines: ["owner: token of A", "expires: in 10 min"],
      },
      { id: "book", label: "Booking DB", sub: "seat sold to A", shape: "db", col: 2, row: 0 },
      { id: "ttl", label: "Always set a TTL", sub: "a crashed holder frees the lock", shape: "note", col: 3, row: 1 },
    ],
    edges: [
      { from: "a", to: "redis", label: "SET NX: OK", step: 1 },
      { from: "b", to: "redis", label: "SET NX", step: 2 },
      { from: "redis", to: "b", label: "nil: retry", step: 3, dashed: true },
      { from: "a", to: "book", label: "book seat", step: 4 },
      { from: "redis", to: "key", label: "holds", dashed: true },
      { from: "ttl", to: "key", dashed: true },
    ],
  },

  "distributed-cache": {
    title: "Cache cluster: keys sharded across primaries",
    caption:
      "The cache client hashes each key to one shard, so capacity grows by adding shards. Each shard has a replica for failover, and entries leave by TTL expiry or by eviction when memory is full.",
    nodes: [
      { id: "app", label: "App server", sub: "client hashes the key", col: 0, row: 1 },
      { id: "p1", label: "Shard 1 primary", sub: "slots 0-5460", shape: "db", col: 1, row: 0 },
      { id: "p2", label: "Shard 2 primary", sub: "slots 5461-10922", shape: "db", tone: "active", col: 1, row: 1 },
      { id: "p3", label: "Shard 3 primary", sub: "slots 10923-16383", shape: "db", col: 1, row: 2 },
      { id: "r1", label: "Replica 1", col: 2, row: 0 },
      { id: "r2", label: "Replica 2", sub: "promoted if primary dies", col: 2, row: 1 },
      { id: "r3", label: "Replica 3", col: 2, row: 2 },
      {
        id: "life",
        label: "How keys leave",
        shape: "list",
        col: 3,
        row: 0.25,
        h: 1.5,
        lines: ["TTL: expire after N s", "full: evict LRU/LFU", "write: delete key"],
      },
    ],
    edges: [
      { from: "app", to: "p1", label: "other keys" },
      { from: "app", to: "p2", label: "user:42" },
      { from: "app", to: "p3", label: "other keys" },
      { from: "p1", to: "r1", label: "replicate", dashed: true },
      { from: "p2", to: "r2", label: "replicate", dashed: true },
      { from: "p3", to: "r3", label: "replicate", dashed: true },
    ],
    groups: [{ label: "Cache cluster", nodes: ["p1", "p2", "p3", "r1", "r2", "r3", "life"] }],
  },

  cdn: {
    title: "CDN: serve from the nearest edge, pull from origin on a miss",
    caption:
      "Each user hits the closest edge location. A hit returns in milliseconds; a miss fetches once from the origin and caches it until the TTL expires or you invalidate it.",
    nodes: [
      { id: "ua", label: "User in Paris", shape: "actor", col: 0, row: 0 },
      { id: "ub", label: "User in Tokyo", shape: "actor", col: 0, row: 2 },
      { id: "ea", label: "Paris edge", sub: "cache hit, ~10 ms", tone: "active", col: 2, row: 0 },
      { id: "eb", label: "Tokyo edge", sub: "cache miss", col: 2, row: 2 },
      { id: "origin", label: "Origin", sub: "S3 bucket or app server", shape: "db", col: 3, row: 1 },
      {
        id: "fresh",
        label: "Freshness",
        shape: "list",
        col: 3,
        row: 0,
        lines: ["TTL via Cache-Control", "purge to invalidate"],
      },
    ],
    edges: [
      { from: "ua", to: "ea", label: "GET: hit", both: true },
      { from: "ub", to: "eb", label: "GET: miss", step: 1 },
      { from: "eb", to: "origin", label: "miss: fetch, fill", both: true, step: 2 },
      { from: "eb", to: "ub", label: "serve", step: 3 },
      { from: "fresh", to: "origin", dashed: true },
    ],
    groups: [{ label: "Edge locations", nodes: ["ea", "eb"] }],
  },
};

export default specs;
