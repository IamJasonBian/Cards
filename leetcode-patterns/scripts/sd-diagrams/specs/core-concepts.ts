import type { ChapterSpecs } from "../types.ts";

const specs: ChapterSpecs = {
  "networking-essentials": {
    title: "Pick the protocol and load balancer per hop",
    caption:
      "Plain HTTP requests go through an L7 balancer that routes on the path, while long-lived WebSockets go through an L4 balancer that only spreads TCP connections. Internal hops can use gRPC; static files come from a nearby CDN.",
    nodes: [
      { id: "client", label: "Browser", shape: "actor", col: 0, row: 1 },
      { id: "cdn", label: "CDN edge", sub: "skips the ~80 ms ocean trip", shape: "cloud", col: 0, row: 2 },
      { id: "l7", label: "L7 load balancer", sub: "routes on path, headers", tone: "active", col: 1, row: 0 },
      { id: "l4", label: "L4 load balancer", sub: "spreads TCP connections", tone: "active", col: 1, row: 2 },
      { id: "api", label: "API server", sub: "stateless", col: 2, row: 0 },
      { id: "svc", label: "Order service", sub: "internal only", col: 3, row: 0 },
      { id: "chat", label: "Chat server", sub: "holds open sockets", col: 2, row: 2 },
      { id: "grpc", label: "gRPC stays internal", sub: "browsers lack native support", shape: "note", col: 3, row: 1.25 },
    ],
    edges: [
      { from: "client", to: "l7", label: "HTTPS REST" },
      { from: "client", to: "l4", label: "WebSocket", both: true },
      { from: "client", to: "cdn", label: "GET image" },
      { from: "l7", to: "api", label: "/api/*" },
      { from: "api", to: "svc", label: "gRPC" },
      { from: "l4", to: "chat", label: "TCP pass", both: true },
      { from: "grpc", to: "svc", dashed: true },
    ],
  },
  "api-design": {
    title: "A paginated REST call through the gateway",
    caption:
      "Resources are nouns in the URL and HTTP verbs are the actions. The gateway checks the JWT and the rate limit before any work, and a cursor marks where the next page starts so new posts do not shift the results.",
    nodes: [
      { id: "client", label: "Client", shape: "actor", col: 0, row: 1.75 },
      { id: "gw", label: "API gateway", sub: "verify JWT, rate limit", tone: "active", col: 1, row: 1.75 },
      { id: "deny", label: "429 Too Many Requests", sub: "over the limit", tone: "dim", col: 1, row: 0.25 },
      { id: "svc", label: "Posts service", col: 2, row: 1.75 },
      { id: "db", label: "Posts table", sub: "index on (created_at, id)", shape: "db", col: 3, row: 1.75 },
      {
        id: "routes",
        label: "Resources",
        shape: "list",
        col: 2,
        row: 0,
        h: 1.5,
        lines: ["GET /posts?cursor=c", "GET /posts/{id}", "POST /posts", "DELETE /posts/{id}"],
      },
      { id: "cursor", label: "Cursor, not offset", sub: "stable while new rows arrive", shape: "note", col: 3, row: 0.25 },
    ],
    edges: [
      { from: "client", to: "gw", label: "GET /posts", step: 1 },
      { from: "gw", to: "deny", dashed: true, label: "too many" },
      { from: "gw", to: "svc", label: "user id", step: 2 },
      { from: "svc", to: "db", label: "after c, limit 20", step: 3 },
      { from: "svc", to: "gw", label: "20 + next", step: 4 },
      { from: "gw", to: "client", label: "page", step: 5 },
      { from: "cursor", to: "db", dashed: true },
      { from: "routes", to: "svc", dashed: true, label: "exposes" },
    ],
  },
  "data-modeling": {
    title: "Normalized versus denormalized posts",
    caption:
      "Normalized tables store the author's name once, so a feed read joins two tables but a rename touches one row. Denormalizing copies the name into every post, so reads are one lookup and every rename rewrites many rows.",
    nodes: [
      { id: "users", label: "users", sub: "id, name", shape: "db", col: 0, row: 0 },
      { id: "posts", label: "posts", sub: "id, author_id, text", shape: "db", col: 0, row: 1 },
      { id: "nread", label: "Feed read", sub: "JOIN posts to users", col: 1, row: 0.5 },
      { id: "doc", label: "posts", sub: "id, author_name, text", shape: "db", tone: "active", col: 2.1, row: 0.5 },
      { id: "dread", label: "Feed read", sub: "one lookup, no join", col: 3.1, row: 0 },
      { id: "rename", label: "User renames", sub: "rewrite every post", tone: "dim", col: 3.1, row: 1 },
      { id: "rule", label: "Start normalized", sub: "denormalize only proven hot reads", shape: "note", col: 1.55, row: 2 },
    ],
    edges: [
      { from: "posts", to: "users", label: "author_id" },
      { from: "nread", to: "users", label: "names" },
      { from: "nread", to: "posts", label: "posts" },
      { from: "dread", to: "doc", label: "read" },
      { from: "rename", to: "doc", label: "update N", dashed: true },
    ],
    groups: [
      { label: "Normalized", nodes: ["users", "posts", "nread"] },
      { label: "Denormalized", nodes: ["doc", "dread", "rename"] },
    ],
  },
  "database-indexing": {
    title: "B-tree index lookup versus a full scan",
    caption:
      "Without an index the database reads every row to find a match. A B-tree index walks a few pages from root to leaf, then fetches just the matching row, and its sorted leaves also serve range queries.",
    nodes: [
      { id: "q", label: "Query", sub: "WHERE user_id = 42", shape: "actor", col: 0, row: 0 },
      { id: "root", label: "Root page", sub: "keys 100 | 500", col: 1, row: 0 },
      { id: "branch", label: "Branch page", sub: "keys 20 | 60", col: 2, row: 0 },
      { id: "leaf", label: "Leaf page", sub: "40, 42, 57 -> row ids", tone: "active", col: 3, row: 0 },
      { id: "table", label: "Table rows", sub: "heap pages on disk", shape: "db", col: 3, row: 1.5 },
      { id: "hash", label: "Hash index", sub: "equality only, no ranges", shape: "note", col: 1, row: 2 },
      { id: "compound", label: "Compound index", sub: "(city, date) serves city or both", shape: "note", col: 2, row: 2 },
    ],
    edges: [
      { from: "q", to: "root", label: "seek", step: 1 },
      { from: "root", to: "branch", label: "left of 100", step: 2 },
      { from: "branch", to: "leaf", label: "20 to 60", step: 3 },
      { from: "leaf", to: "table", label: "fetch 1 row", step: 4 },
      { from: "q", to: "table", label: "no index: scan all rows", dashed: true },
    ],
  },
  sharding: {
    title: "The shard key decides one shard or all of them",
    caption:
      "A query that carries the shard key is routed to exactly one shard. A query on any other field has to fan out to every shard and merge the results, so choose the key from your most common query.",
    nodes: [
      { id: "qa", label: "Orders of user 42", sub: "has the shard key", col: 0, row: 0 },
      { id: "qb", label: "Orders placed today", sub: "no shard key", tone: "dim", col: 0, row: 2 },
      { id: "router", label: "Shard router", sub: "shard = hash(user_id)", tone: "active", col: 1, row: 1 },
      { id: "s0", label: "Shard 0", shape: "db", col: 2, row: 0 },
      { id: "s1", label: "Shard 1", sub: "holds user 42", shape: "db", tone: "active", col: 2, row: 1 },
      { id: "s2", label: "Shard 2", shape: "db", col: 2, row: 2 },
      { id: "hot", label: "Hot spot risk", sub: "a celebrity key overloads one shard", shape: "note", col: 3, row: 0.5 },
      { id: "xshard", label: "Cross-shard writes", sub: "need sagas or 2PC", shape: "note", col: 3, row: 1.75 },
    ],
    edges: [
      { from: "qa", to: "router", label: "user_id=42", step: 1 },
      { from: "qb", to: "router", label: "day=today", dashed: true },
      { from: "router", to: "s1", label: "direct", step: 2 },
      { from: "router", to: "s0", label: "fan out", dashed: true },
      { from: "router", to: "s2", label: "fan out", dashed: true },
      { from: "hot", to: "s1", dashed: true },
      { from: "xshard", to: "s2", dashed: true },
    ],
    groups: [{ label: "Shards", nodes: ["s0", "s1", "s2"] }],
  },
  "consistent-hashing": {
    title: "Adding a node to a hash ring",
    caption:
      "Each key belongs to the next node clockwise from its hash. When N5 joins, only the keys between N1 and N5 move, about 1/N of the data, while hash mod N would remap almost every key.",
    nodes: [
      { id: "n1", label: "N1 at 0", sub: "owns (80, 0]", col: 0.75, row: 0 },
      { id: "n5", label: "N5 at 15 (new)", sub: "takes (0, 15]", tone: "active", col: 2.25, row: 0 },
      { id: "n2", label: "N2 at 40", sub: "now owns (15, 40]", col: 3, row: 1 },
      { id: "n3", label: "N3 at 60", sub: "owns (40, 60]", col: 1.5, row: 2 },
      { id: "n4", label: "N4 at 80", sub: "owns (60, 80]", col: 0, row: 1 },
      { id: "key", label: "hash(key) = 10", sub: "walk clockwise", shape: "note", col: 1.5, row: 1 },
      { id: "mod", label: "Versus hash mod N", sub: "10 to 11 nodes moves ~90% of keys", shape: "note", col: 3, row: 2.25 },
    ],
    edges: [
      { from: "n1", to: "n5", label: "clockwise" },
      { from: "n5", to: "n2" },
      { from: "n2", to: "n3" },
      { from: "n3", to: "n4" },
      { from: "n4", to: "n1" },
      { from: "n2", to: "n5", label: "hand off", dashed: true },
      { from: "key", to: "n5", label: "owner", dashed: true },
    ],
  },
  "cap-theorem": {
    title: "During a partition: consistent or available",
    caption:
      "When replicas cannot talk, a read on the cut-off side must either refuse (CP) or answer with possibly stale data (AP). Pick CP where stale reads cost money, like balances or seats, and AP elsewhere.",
    nodes: [
      { id: "writer", label: "Writer", shape: "actor", col: 0, row: 0 },
      { id: "a", label: "Replica A", sub: "x = 2 (new)", shape: "db", col: 0, row: 1.5 },
      { id: "reader", label: "Reader", shape: "actor", col: 2, row: 0 },
      { id: "b", label: "Replica B", sub: "x = 1 (stale)", shape: "db", col: 2, row: 1.5 },
      { id: "cp", label: "CP: refuse", sub: "errors, never stale", tone: "active", col: 3, row: 0.5 },
      { id: "ap", label: "AP: answer x = 1", sub: "stays up, may be stale", tone: "active", col: 3, row: 2.5 },
      { id: "pacelc", label: "PACELC", sub: "no partition: latency vs consistency", shape: "note", col: 1, row: 0 },
    ],
    edges: [
      { from: "writer", to: "a", label: "x = 2", step: 1 },
      { from: "a", to: "b", label: "link down", dashed: true, step: 2 },
      { from: "reader", to: "b", label: "read x", step: 3 },
      { from: "b", to: "cp", label: "if CP" },
      { from: "b", to: "ap", label: "if AP" },
    ],
    groups: [
      { label: "Side 1", nodes: ["writer", "a"] },
      { label: "Side 2", nodes: ["reader", "b"] },
    ],
  },
  "numbers-to-know": {
    title: "Estimate, compare to a ceiling, decide",
    caption:
      "Do the math only when it settles a choice. Turn the load into a per-second number, compare it with what one node handles, and scale out only when the estimate clears that ceiling.",
    nodes: [
      {
        id: "lat",
        label: "Latency ladder",
        shape: "list",
        col: 0,
        row: 0,
        h: 1.5,
        lines: ["Memory read: ~100 ns", "SSD read: ~100 us", "Same-DC call: ~1 ms", "Redis hit: ~1 ms", "US to Europe: ~80 ms"],
      },
      {
        id: "cap",
        label: "One node handles",
        shape: "list",
        col: 1,
        row: 0,
        h: 1.5,
        lines: ["SQL DB: ~10k write TPS", "SQL DB: several TB", "Redis: 100k+ ops/s", "App server: 100k conns", "Broker: up to 1M msg/s"],
      },
      { id: "est", label: "Estimate peak load", sub: "100M users x 10 writes/day", col: 2, row: 0 },
      { id: "per", label: "~12k writes/s", sub: "1B a day / 86,400 s", col: 3, row: 0 },
      { id: "cmp", label: "Above one DB", sub: "12k > ~10k write TPS", col: 2, row: 1.25 },
      { id: "dec", label: "Shard or batch writes", sub: "a decision the math earned", tone: "active", col: 3, row: 1.25 },
    ],
    edges: [
      { from: "est", to: "per", label: "divide" },
      { from: "per", to: "cmp", label: "compare" },
      { from: "cap", to: "cmp", label: "ceiling", dashed: true },
      { from: "cmp", to: "dec", label: "so" },
    ],
  },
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
