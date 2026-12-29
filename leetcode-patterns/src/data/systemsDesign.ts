// Outline + original short summaries of third-party system design write-ups.
// Only the headings mirror the source; the summary bullets are written fresh
// and are a scaffold for the owner's own notes, not a substitute for the
// articles. Do not paste source prose, tables, code or images in here.

export interface NoteImage {
  src: string;
  caption?: string;
}

export interface Section {
  id: string;
  title: string;
  /** Heading anchor on the source page (sourceUrl + "#" + anchor). */
  anchor: string;
  /** Subsection headings in source order, so later notes line up with it. */
  subsections: string[];
  /** Self-contained facts, one per bullet (future flashcards). */
  summary: string[];
  /** Owner-supplied images for this section's AI note (a /public path or data URI). */
  images?: NoteImage[];
  terms: string[];
  /** Owner annotations go here. */
  notes: string[];
}

export interface Chapter {
  id: string;
  title: string;
  /** Top-level nav heading this chapter sits under; chapters without one are listed under "Chapters". */
  group?: string;
  /** Short line for landing cards and nav. */
  description: string;
  sourceUrl: string;
  sections: Section[];
}

export const SOURCE_NAME = "Hello Interview: System Design in a Hurry";

const BASE = "https://www.hellointerview.com/learn/system-design/in-a-hurry";

export const chapters: Chapter[] = [
  {
    id: "core-concepts",
    title: "Core Concepts",
    description: "Networking, APIs, data modeling, indexes, caching, sharding, and CAP.",
    sourceUrl: `${BASE}/core-concepts`,
    sections: [
      {
        id: "networking-essentials",
        title: "Networking Essentials",
        anchor: "networking-essentials",
        subsections: [],
        summary: [
          "HTTP over TCP is the default protocol; pick something else only with a stated reason.",
          "SSE is one-way server push over a plain HTTP connection; WebSockets are two-way and only worth their stateful complexity when clients also push often.",
          "gRPC (binary encoding on HTTP/2) suits internal service-to-service calls; browsers lack native support, so REST stays on the public edge.",
          "L7 load balancers route on request content; L4 balancers just spread TCP connections, which is what long-lived WebSockets usually need.",
          "New York to London costs roughly 80 ms of round-trip physics before any work is done, which is why global low latency needs regional deployments and CDNs.",
          "The usual choice is plain HTTP versus SSE, and only sometimes WebSockets: request/response HTTP until the server must push, SSE when the push is one-way, WebSockets when the client also sends often.",
          "SSE and WebSockets both introduce long-lived connections, and a long-lived connection is a form of state: one specific server holds each client's socket, so servers are no longer interchangeable.",
          "Long-lived connections bring connection management: finding the server that holds a user's connection (usually pub/sub or a connection registry), heartbeats to detect dead peers, reconnect and resume from the last seen event id, and draining connections on deploys and scale-downs.",
        ],
        terms: ["HTTP", "TCP", "SSE", "WebSocket", "gRPC", "L4 vs L7", "long polling", "CDN", "long-lived connection", "connection management"],
        notes: [],
      },
      {
        id: "api-design",
        title: "API Design",
        anchor: "api-design",
        subsections: [],
        summary: [
          "REST is the default: resources as URLs, HTTP verbs as the actions.",
          "Budget a couple of minutes for 4-5 key endpoints; still polishing the API ten minutes in means too much depth.",
          "Cursor pagination suits feeds that change while being read; offset pagination is fine otherwise.",
          "Our Cards module always paginates by cursor, never by offset: every card row has a timestamp, so the cursor is the last row's (timestamp, id), with id breaking ties between equal timestamps.",
          "A cursor page is WHERE (ts, id) < (cursor_ts, cursor_id) ORDER BY ts DESC, id DESC LIMIT n on a compound (ts, id) index; the response carries an opaque next_cursor, and null means the end.",
          "Offset pagination repeats or skips rows when rows are inserted or deleted between requests, and a deep offset scans and discards every row before it.",
          "A JWT is a signed, self-contained token: any server verifies the signature and reads the claims without a lookup, but it stays valid until it expires, so keep it short-lived and pair it with a refresh token.",
          "An opaque session token is a random id the server looks up in a session store on every request: one extra read per call, but deleting the record revokes it at once.",
          "API keys for service-to-service calls, rate limiting when abuse is plausible.",
        ],
        terms: ["REST", "pagination", "cursor", "JWT", "session token", "API key", "rate limiting"],
        notes: [],
      },
      {
        id: "data-modeling",
        title: "Data Modeling",
        anchor: "data-modeling",
        subsections: [],
        summary: [
          "Relational fits structured, related data that needs transactions and strong consistency; NoSQL fits shifting schemas and join-free horizontal scale.",
          "Normalization stores each fact once (consistent, but reads need joins); denormalization duplicates data for fast reads and pays on every update.",
          "Safe default: start normalized, then denormalize only the specific hot read paths you can point to.",
          "Normalized schemas are easier to manage: each fact has one home, so an update is one write and the copies cannot drift apart.",
          "Denormalization is for when queries get expensive: once a hot read needs costly joins or aggregates, store the precomputed or duplicated result and accept keeping every copy in sync on write.",
          "In DynamoDB-style stores the partition and sort keys are chosen from known access patterns; a query you did not design for becomes a full scan.",
          "Keep data that must change together in one database until you can't: a single local transaction then gives all-or-nothing writes for free.",
          "Once transactional data is split across databases or services, atomicity has to be rebuilt with two-phase commit, sagas with compensating steps, or an outbox, so split only when scale or ownership forces it and say what you gave up.",
        ],
        terms: ["normalization", "denormalization", "join", "transaction", "partition key", "sort key", "access pattern"],
        notes: [],
      },
      {
        id: "database-indexing",
        title: "Database Indexing",
        anchor: "database-indexing",
        subsections: [],
        summary: [
          "An index turns a full-table scan into a direct lookup; choose indexes from the fields your queries filter on.",
          "B-trees are the default because they serve both equality and range queries; hash indexes serve equality only.",
          "Tree indexes (binary search tree, B-tree, B+tree) keep keys in sorted order, so they can do ranges: find the first matching key, then walk the neighbours in order. The same ordering serves ORDER BY, min/max and prefix matches.",
          "A B-tree is the on-disk version of a binary search tree: each node holds hundreds of keys instead of one, so the tree stays three or four levels deep and a lookup reads only a few pages.",
          "A hash index maps hash(key) to the row: O(1) equality lookups, but hashing destroys key order, so it cannot serve ranges, sorting or prefix matches.",
          "Before picking a hash index, check that every query on that column is an exact match; a B-tree is nearly as fast for equality and also covers ranges, which is why it stays the default.",
          "Multi-field filters (city plus date) call for a compound index.",
          "Full-text and geospatial needs often go to external indexes such as Elasticsearch or PostGIS, usually fed by CDC, so they trail the primary slightly.",
        ],
        terms: ["B-tree", "binary search tree", "range query", "hash index", "compound index", "full-text index", "geospatial index", "CDC"],
        notes: [],
      },
      {
        id: "caching",
        title: "Caching",
        anchor: "caching",
        subsections: [],
        summary: [
          "A Redis hit is about 1 ms versus 20-50 ms for a typical database query, and it takes read load off the database.",
          "Cache-aside is the workhorse: read the cache, on a miss read the database, then populate the cache with a TTL.",
          "Invalidation is the hard part: delete on write, lean on short TTLs, or do both, depending on how fresh the data must be.",
          "Cache-aside read path: if the key exists in the cache, return it; if not, query Postgres, write the result to the cache with a TTL, and return it to the user. The application does both steps; the cache never talks to the database.",
          "Handling staleness has three options: delete on write (fresh right after a change), a short TTL (stale for at most the TTL, no write-path code), or both (delete for speed, TTL as the backstop when a delete is missed).",
          "Delete on write: the write path commits the change to Postgres first, then deletes the cache key (DEL user:42). The next read misses, queries Postgres, and repopulates the cache with the new value.",
          "Delete on write removes the key instead of updating it because two concurrent writers could set the cache in the wrong order and leave the older value; a delete is safe in any order and the value is rebuilt only if someone reads it.",
          "Delete on write still leaves a gap: a reader that missed just before the write can put the old value back after the delete, and a failed delete leaves the old value in place. That is why it is paired with a TTL, which bounds how long either mistake lives.",
          "A stampede is many simultaneous misses on one expired hot key; counter it with a rebuild lock, early refresh, or jittered TTLs.",
          "Cache stampede sequence: a hot key expires, every request for it misses the cache at the same moment, and each one falls through to the database and runs the same expensive query. The database takes the whole burst at once, and each request then writes the same value back.",
          "Stampede fixes map to the cause: a rebuild lock lets one request query the database while the rest wait or serve the old value; early refresh rebuilds a hot key before it expires so it never goes missing; jittered TTLs stop many keys from expiring in the same second.",
          "Cache only data that is read often and changes rarely; CDN caches cover static assets and in-process caches cover small config-like values.",
        ],
        terms: ["cache-aside", "TTL", "invalidation", "delete on write", "staleness", "cache stampede", "thundering herd", "circuit breaker", "Redis"],
        notes: [],
      },
      {
        id: "sharding",
        title: "Sharding",
        anchor: "sharding",
        subsections: [],
        summary: [
          "Shard only after a single node plus read replicas is exhausted: terabytes of storage or tens of thousands of writes per second.",
          "The shard key decides which queries stay on one shard (fast) and which must fan out to all of them (slow); say that trade-off out loud.",
          "Hash sharding spreads load evenly, range sharding risks hot spots, and directory sharding adds a lookup hop to every request.",
          "Costs of sharding: cross-shard transactions (sagas or distributed transactions), celebrity hot shards, and painful resharding.",
        ],
        terms: ["shard key", "hash sharding", "range sharding", "directory sharding", "hot spot", "saga", "resharding"],
        notes: [],
      },
      {
        id: "consistent-hashing",
        title: "Consistent Hashing",
        anchor: "consistent-hashing",
        subsections: [],
        summary: [
          "With hash-mod-N placement, changing N remaps almost every key.",
          "Consistent hashing puts nodes and keys on a ring and assigns each key to the next node clockwise, so a membership change moves only the neighbouring range.",
          "Growing a 10-node cluster by one moves about 90% of keys under modulo hashing and about 10% on a ring.",
          "It underlies cache clusters, Cassandra and DynamoDB partitioning, and some load balancers and CDNs; mention it when nodes scale elastically.",
        ],
        terms: ["hash ring", "modulo hashing", "rebalancing", "elastic scaling"],
        notes: [],
      },
      {
        id: "cap-theorem",
        title: "CAP Theorem",
        anchor: "cap-theorem",
        subsections: [],
        summary: [
          "Partitions are a given in a distributed system, so the real choice during one is consistency or availability.",
          "Default to availability with eventual consistency; require strong consistency where stale reads cost money: balances, inventory, seat booking.",
          "Consistency can be chosen per feature, for example eventual for reviews and strong for stock counts.",
          "PACELC extends CAP: even with a healthy network, stronger consistency is paid for in latency because replicas must coordinate.",
        ],
        terms: ["consistency", "availability", "partition tolerance", "eventual consistency", "strong consistency", "PACELC"],
        notes: [],
      },
      {
        id: "numbers-to-know",
        title: "Numbers to Know",
        anchor: "numbers-to-know",
        subsections: [],
        summary: [
          "Do estimates at the moment they decide something (shard or not, one cache node or many), not as an opening ritual.",
          "Latency ladder: memory in nanoseconds, SSD in microseconds, same-datacenter network 1-10 ms, cross-continent tens to hundreds of ms.",
          "Modern single nodes are big: a database handles tens of thousands of queries per second and several terabytes; a Redis node handles 100k+ ops per second.",
          "Rough ceilings to scale against: about 10k write TPS per database, about 100k connections per app server, up to about 1M messages per second per broker.",
        ],
        terms: ["back-of-the-envelope", "QPS", "TPS", "latency", "headroom", "consumer lag"],
        notes: [],
      },
    ],
  },
  {
    id: "delivery-framework",
    title: "Delivery Framework",
    description: "Requirements → entities → API → high-level design → deep dives, timed for the interview room.",
    sourceUrl: `${BASE}/delivery`,
    sections: [
      {
        id: "requirements",
        title: "Requirements (~5 minutes)",
        anchor: "requirements-5-minutes",
        subsections: [
          "1) Functional Requirements",
          "2) Non-functional Requirements",
          "3) Capacity Estimation",
        ],
        summary: [
          "Functional requirements are user-facing capabilities; negotiate them with the interviewer and keep only the top three or so.",
          "Non-functional requirements are system qualities; pick the 3-5 that matter here and attach a number and a scope (search under 500 ms, not just \"fast\").",
          "Quality checklist: CAP stance, environment limits, scale shape and read/write mix, latency, durability, security, fault tolerance, compliance.",
          "Skip up-front capacity math and say so; calculate later only when the result would change the design.",
        ],
        terms: ["functional requirements", "non-functional requirements", "DAU", "read/write ratio", "capacity estimation"],
        notes: [],
      },
      {
        id: "core-entities",
        title: "Core Entities (~2 minutes)",
        anchor: "core-entities-2-minutes",
        subsections: [],
        summary: [
          "List the handful of nouns the API exchanges and the system stores, as an explicit first draft.",
          "Leave fields and columns for the high-level design, once it is clear what state each request touches.",
          "Find entities by asking who the actors are and which resources the functional requirements need; name them well.",
        ],
        terms: ["entity", "actor", "resource", "data model"],
        notes: [],
      },
      {
        id: "api-or-system-interface",
        title: "API or System Interface (~5 minutes)",
        anchor: "api-or-system-interface-5-minutes",
        subsections: [],
        summary: [
          "The API is the contract that drives the design and usually maps one-to-one onto the functional requirements.",
          "Default to REST with plural-noun resources; choose GraphQL for clients with varied data needs and RPC for fast internal calls.",
          "Take the caller's identity from the auth token, never from the request body or path.",
          "Design the core request/response API first; layer WebSockets or SSE on afterwards for real-time features.",
        ],
        terms: ["REST", "GraphQL", "RPC", "resource", "auth token"],
        notes: [],
      },
      {
        id: "data-flow",
        title: "[Optional] Data Flow (~5 minutes)",
        anchor: "optional-data-flow-5-minutes",
        subsections: [],
        summary: [
          "For pipeline-style systems, write the ordered steps that turn inputs into outputs as a short list.",
          "That list seeds the high-level design; skip the step when there is no long processing sequence.",
        ],
        terms: ["data flow", "pipeline"],
        notes: [],
      },
      {
        id: "high-level-design",
        title: "High Level Design (~10-15 minutes)",
        anchor: "high-level-design-10-15-minutes",
        subsections: [],
        summary: [
          "Draw boxes and arrows that satisfy the API one endpoint at a time; a simple, complete design comes first.",
          "When a cache or queue seems tempting, note it out loud and defer it to the deep dives.",
          "Narrate how each request moves through the system and which stored state it changes.",
          "Write only the design-relevant fields next to the datastore; skip obvious columns and types.",
        ],
        terms: ["component", "persistence layer", "schema", "whiteboarding"],
        notes: [],
      },
      {
        id: "deep-dives",
        title: "Deep Dives (~10 minutes)",
        anchor: "deep-dives-10-minutes",
        subsections: [],
        summary: [
          "Spend the remaining time hardening the design: meet each non-functional requirement, cover edge cases, remove bottlenecks.",
          "Senior candidates are expected to find and lead these topics; junior candidates can expect more prompting.",
          "Leave room for the interviewer's probes, since talking over them hides the signals they are looking for.",
          "Typical dive for a feed product: fan-out on read versus fan-out on write, plus caching.",
        ],
        terms: ["bottleneck", "horizontal scaling", "fan-out on read", "fan-out on write", "edge case"],
        notes: [],
      },
    ],
  },
  {
    id: "common-patterns",
    title: "Common Patterns",
    description: "Realtime push, long jobs, contention, scaling reads/writes, blobs, workflows, and geo.",
    sourceUrl: `${BASE}/patterns`,
    sections: [
      {
        id: "pushing-realtime-updates",
        title: "Pushing Realtime Updates",
        anchor: "pushing-realtime-updates",
        subsections: [],
        summary: [
          "Client-side protocol ladder: start with plain HTTP polling and move to SSE or WebSockets only when polling stops being good enough.",
          "Server-side fan-out options: pub/sub to decouple senders from connection holders, or stateful servers (for example on a consistent hash ring) when per-connection processing is heavy.",
        ],
        terms: ["polling", "SSE", "WebSocket", "pub/sub", "stateful server"],
        notes: [],
      },
      {
        id: "managing-long-running-tasks",
        title: "Managing Long-Running Tasks",
        anchor: "managing-long-running-tasks",
        subsections: [],
        summary: [
          "Split slow work into a fast acknowledgement and background processing: validate, enqueue, return a job ID, let workers do the rest.",
          "The split gives quick responses, independent scaling of web and worker tiers, and failure isolation.",
          "Do not queue short jobs; a synchronous answer is simpler and gives clearer back-pressure.",
          "Plan for job status tracking, retries, and a dead letter queue for poison messages.",
        ],
        terms: ["job queue", "worker pool", "job ID", "retry", "dead letter queue", "back-pressure"],
        notes: [],
      },
      {
        id: "dealing-with-contention",
        title: "Dealing with Contention",
        anchor: "dealing-with-contention",
        subsections: [],
        summary: [
          "Contention means concurrent writers on one resource, such as the last ticket or a live auction bid.",
          "Escalation path: single-database transactions and atomic operations, then pessimistic or optimistic locking, then distributed locks, two-phase commit, or queue serialization.",
          "Splitting data across databases gives up the contention handling a single database provides, so do it late and be ready to justify it.",
        ],
        terms: ["race condition", "pessimistic locking", "optimistic concurrency", "transaction", "distributed lock", "two-phase commit"],
        notes: [],
      },
      {
        id: "scaling-reads",
        title: "Scaling Reads",
        anchor: "scaling-reads",
        subsections: [],
        summary: [
          "Reads usually outgrow writes first; ratios start near 10:1 and commonly pass 100:1.",
          "Progression: tune inside the database (indexes, denormalization), add read replicas, then add external caches and CDNs.",
          "Each step brings a cost: replication lag on replicas, invalidation on caches, and hot keys for very popular content.",
        ],
        terms: ["read replica", "replication lag", "cache invalidation", "hot key", "denormalization"],
        notes: [],
      },
      {
        id: "scaling-writes",
        title: "Scaling Writes",
        anchor: "scaling-writes",
        subsections: [],
        summary: [
          "Core tools: horizontal sharding, vertical partitioning by data type, and batching to cut per-write overhead.",
          "A good partition key spreads load evenly while keeping related data on the same shard.",
          "Absorb bursts with a write queue, or shed low-priority writes when overloaded.",
        ],
        terms: ["sharding", "vertical partitioning", "partition key", "batching", "write queue", "load shedding"],
        notes: [],
      },
      {
        id: "handling-large-blobs",
        title: "Handling Large Blobs",
        anchor: "handling-large-blobs",
        subsections: [],
        summary: [
          "Keep large files off application servers: clients upload straight to blob storage using short-lived presigned URLs.",
          "Serve downloads through a CDN, with signed URLs for access control.",
          "The hard part is keeping database metadata in step with what is actually in storage; storage event notifications close that loop.",
        ],
        terms: ["presigned URL", "blob storage", "CDN", "resumable upload", "event notification"],
        notes: [],
      },
      {
        id: "multi-step-processes",
        title: "Multi-Step Processes",
        anchor: "multi-step-processes",
        subsections: [],
        summary: [
          "Workflows that span services (orders, onboarding, payments) must survive crashes, retries, and slow external dependencies.",
          "Options run from single-server orchestration, to event-driven steps, to workflow engines such as Temporal or Step Functions.",
          "Durable execution moves state tracking, retries, and audit history out of hand-written code and into the platform.",
        ],
        terms: ["orchestration", "workflow engine", "durable execution", "event sourcing", "Temporal", "Step Functions"],
        notes: [],
      },
      {
        id: "proximity-based-services",
        title: "Proximity-Based Services",
        anchor: "proximity-based-services",
        subsections: [],
        summary: [
          "Location search relies on a geospatial index that carves the map into regions so most of it can be skipped.",
          "Common choices: PostGIS on Postgres, Redis geo commands, or Elasticsearch geo queries.",
          "A geo index pays off at hundreds of thousands of items or more; for about a thousand, a plain scan is better.",
          "Queries are usually local to the user, not global.",
        ],
        terms: ["geospatial index", "PostGIS", "Redis geo", "geo query"],
        notes: [],
      },
      {
        id: "pattern-selection",
        title: "Pattern Selection",
        anchor: "pattern-selection",
        subsections: [],
        summary: [
          "Patterns combine: a video site uses large-blob upload, long-running transcoding, realtime progress, and a multi-step workflow together.",
          "Begin with the simplest variant (polling, one orchestrating server) and add machinery only for a stated requirement.",
        ],
        terms: ["pattern composition", "trade-off"],
        notes: [],
      },
    ],
  },
  {
    id: "key-technologies",
    title: "Key Technologies",
    description: "Databases, blob storage, search, gateways, load balancers, queues, streams, locks, cache, CDN.",
    sourceUrl: `${BASE}/key-technologies`,
    sections: [
      {
        id: "core-database",
        title: "Core Database",
        anchor: "core-database",
        subsections: [
          "Relational Databases",
          "What is a relational database and when should you use it?",
          "Things you should know about relational databases",
          "What are the most common relational databases?",
          "NoSQL Databases",
          "What is a NoSQL database and when should you use it?",
          "Things you should know about NoSQL databases",
          "What are the most common NoSQL databases?",
        ],
        summary: [
          "Know one database deeply (Postgres for product-style rounds, DynamoDB for infrastructure-style) and justify it by the features you will use.",
          "Avoid blanket SQL-versus-NoSQL claims; the two overlap heavily in what they can model and how far they scale.",
          "Relational strengths to cite: arbitrary joins (which are also a performance risk), many and specialised indexes, ACID transactions.",
          "NoSQL covers key-value, document, column-family, and graph models, with consistency from strong to eventual and scale-out via partitioning.",
          "Cassandra's append-only storage favours write-heavy workloads.",
        ],
        terms: ["ACID", "join", "index", "transaction", "key-value", "document store", "column-family", "Postgres", "DynamoDB", "Cassandra"],
        notes: [],
      },
      {
        id: "blob-storage",
        title: "Blob Storage",
        anchor: "blob-storage",
        subsections: [
          "What is blob storage and when should you use it?",
          "Things you should know about blob storage",
          "Examples of blob storage services",
        ],
        summary: [
          "Put large unstructured files in an object store such as S3 and keep only metadata and a pointer in the main database.",
          "Upload and download go directly between client and storage through presigned URLs, with a CDN in front for reads.",
          "Treat durability and capacity as given; object storage costs a small fraction of database storage per gigabyte.",
          "Multipart (chunked) upload makes large transfers resumable and parallel.",
        ],
        terms: ["S3", "object store", "presigned URL", "multipart upload", "erasure coding", "origin"],
        notes: [],
      },
      {
        id: "search-optimized-database",
        title: "Search Optimized Database",
        anchor: "search-optimized-database",
        subsections: [
          "What is a search optimized database and when should you use it?",
          "Things you should know about search optimized databases",
          "Examples of search optimized databases",
        ],
        summary: [
          "Substring matching with LIKE forces a full table scan; a search engine instead keeps an inverted index from term to documents.",
          "Text is tokenized and stemmed before indexing, and fuzzy matching tolerates typos using edit distance.",
          "Elasticsearch (built on Lucene) is the standard pick and scales by sharding across nodes.",
          "Postgres GIN indexes can provide full-text search without adding a second system.",
        ],
        terms: ["inverted index", "tokenization", "stemming", "fuzzy search", "edit distance", "Elasticsearch", "GIN index"],
        notes: [],
      },
      {
        id: "api-gateway",
        title: "API Gateway",
        anchor: "api-gateway",
        subsections: [
          "What is an API gateway and when should you use it?",
          "What are the most common API gateways?",
        ],
        summary: [
          "A gateway is the single client entry point that routes each request to the right backend service.",
          "It also owns cross-cutting concerns: authentication, rate limiting, logging.",
          "Include one in product-style designs, but expect little probing on it.",
        ],
        terms: ["routing", "authentication", "rate limiting", "microservices", "Kong", "nginx"],
        notes: [],
      },
      {
        id: "load-balancer",
        title: "Load Balancer",
        anchor: "load-balancer",
        subsections: [
          "What is a load balancer and when should you use it?",
          "What are the most common load balancers?",
        ],
        summary: [
          "A load balancer spreads traffic across the identical instances of a horizontally scaled service.",
          "On the diagram, draw one at the front or simply state that services are horizontally scaled, not one per service.",
          "Rule of thumb: L4 for persistent connections such as WebSockets, L7 otherwise for flexible content-based routing.",
        ],
        terms: ["horizontal scaling", "L4", "L7", "sticky sessions", "ELB", "HAProxy"],
        notes: [],
      },
      {
        id: "queue",
        title: "Queue",
        anchor: "queue",
        subsections: [
          "What are queues and when should you use them?",
          "Things you should know about queues for your interview",
          "What are the most common queueing technologies?",
        ],
        summary: [
          "Queues buffer bursts and hand work to a pool of workers, decoupling producers from consumers so each scales on its own.",
          "A queue in a synchronous path with a tight latency target (around 500 ms) will almost certainly break that target.",
          "A queue hides a capacity shortfall but does not fix it; apply back-pressure by rejecting or slowing producers.",
          "Know ordering guarantees, retry settings, dead letter queues, and partitioning by key.",
        ],
        terms: ["FIFO", "retry", "dead letter queue", "partition key", "back-pressure", "Kafka", "SQS"],
        notes: [],
      },
      {
        id: "streams-event-sourcing",
        title: "Streams / Event Sourcing",
        anchor: "streams-event-sourcing",
        subsections: [
          "What are streams and when should you use them?",
          "Things you should know about streams for your interview",
          "What are the most common streaming technologies?",
        ],
        summary: [
          "A stream retains messages for a configured period, so consumers can re-read from an earlier position, unlike a queue.",
          "Event sourcing records state changes as an ordered event log that can be replayed to rebuild or audit state.",
          "Reach for streams for high-volume real-time processing, event sourcing, or several independent consumers of the same data.",
          "Concepts to know: partitions, consumer groups, replication, and time or count windows for aggregates.",
        ],
        terms: ["stream", "event sourcing", "consumer group", "partition", "windowing", "Kafka", "Flink", "Kinesis"],
        notes: [],
      },
      {
        id: "distributed-lock",
        title: "Distributed Lock",
        anchor: "distributed-lock",
        subsections: [
          "What are distributed locks and when should you use them?",
          "Things you should know about distributed locks for your interview",
        ],
        summary: [
          "Database transaction locks are short-lived; a distributed lock holds a resource across processes for minutes, such as a seat during checkout.",
          "It is built on an atomic set in a key-value store like Redis or ZooKeeper; Redlock is the multi-instance Redis variant.",
          "Always give the lock an expiry so a crashed holder cannot block everyone.",
          "Decide lock granularity (one item or a group) and guard against deadlock when taking more than one lock.",
        ],
        terms: ["distributed lock", "Redlock", "lock expiry", "TTL", "granularity", "deadlock", "ZooKeeper"],
        notes: [],
      },
      {
        id: "distributed-cache",
        title: "Distributed Cache",
        anchor: "distributed-cache",
        subsections: [
          "What is a distributed cache and when should you use it?",
          "Things you should know about distributed caches for your interview",
          "What are the most common distributed cache technologies?",
        ],
        summary: [
          "An in-memory cache tier cuts latency and database load for expensive queries, precomputed aggregates, and session data.",
          "Eviction policies: LRU, LFU, FIFO.",
          "Write strategies: write-through (consistent, slower writes), write-around (misses after writes), write-back (fast, can lose data).",
          "State exactly what is cached and in which structure, for example a sorted set for a ranked list.",
        ],
        terms: ["LRU", "LFU", "write-through", "write-around", "write-back", "sorted set", "Redis", "Memcached"],
        notes: [],
      },
      {
        id: "cdn",
        title: "CDN",
        anchor: "cdn",
        subsections: [
          "What is a CDN and when should you use it?",
          "Things you should know about CDNs",
          "Examples of CDNs",
        ],
        summary: [
          "A CDN is a geographically distributed cache that answers from the edge nearest the user and pulls from the origin on a miss.",
          "Main use is static media, but it can also cache rarely-changing dynamic pages and API responses.",
          "Freshness is controlled with TTLs and explicit invalidation.",
        ],
        terms: ["edge location", "origin", "TTL", "invalidation", "Cloudflare", "CloudFront"],
        notes: [],
      },
    ],
  },
  {
    id: "design-chatgpt",
    title: "ChatGPT",
    group: "Design",
    description: "Token streaming, resumable runs, GPU scheduling, tiered fairness, and context cost for an LLM chat product.",
    sourceUrl: "https://www.hellointerview.com/learn/system-design/problem-breakdowns/chatgpt",
    sections: [
      {
        id: "chatgpt-understanding-the-problem",
        title: "Understanding the Problem",
        anchor: "understanding-the-problem",
        subsections: ["Functional requirements", "Non-functional requirements"],
        summary: [
          "Scope: text in, text out, with the model treated as a black box; the design work is the serving system wrapped around it.",
          "Two functional requirements: send a prompt and get a generated reply, and reopen an old chat with its earlier turns carried into the next prompt.",
          "Time to first token (around 500 ms) matters more than total generation time, because a blank screen is what feels broken.",
          "An in-flight stream should survive a dropped connection or a server restart without losing tokens.",
          "Conversation state favours availability over strong consistency; only the finished assistant message has to be durable, not each chunk.",
          "Sizing: roughly 200M daily users gives about 20k prompts per second at peak and about 120k replies streaming at once, all against a fixed GPU pool shared by free and paid tiers.",
        ],
        terms: ["TTFT", "streaming", "fault tolerance", "availability", "GPU capacity", "tiers"],
        notes: [],
      },
      {
        id: "chatgpt-the-set-up",
        title: "The Set Up",
        anchor: "the-set-up",
        subsections: ["Plan", "Core entities", "API"],
        summary: [
          "It is a product-style question: build the design one functional requirement at a time and save the hard parts (streaming, scheduling, cost) for the deep dives.",
          "Entities: User (carries the tier), Chat (one thread owned by a user), Message (one turn with a role, content and token count); Run is added later.",
          "API: POST /chats creates a thread, POST /chats/{id}/messages sends a prompt, and two cursor-paginated GETs list chats and a chat's messages.",
          "The first version of the send endpoint returns the finished message; streaming later splits it into create-run plus follow-the-stream.",
          "The user id comes from the session token and ownership is checked on every request; it is never read from the path or body.",
        ],
        terms: ["User", "Chat", "Message", "Run", "cursor pagination", "JWT"],
        notes: [],
      },
      {
        id: "chatgpt-high-level-design",
        title: "High-Level Design",
        anchor: "high-level-design",
        subsections: ["Send a prompt, get a response", "View past chats and resume with context"],
        summary: [
          "Start naive and synchronous: client, API gateway, a stateless Chat Service, Postgres for chats and messages, and an Inference Service of GPU workers.",
          "Splitting Chat Service from Inference Service is the one decision worth dwelling on: one tier is cheap and stateless, the other is GPU-bound, so they must scale separately.",
          "Send path: store the user message, call inference and wait for the whole completion, store the assistant message, return it.",
          "History needs no new service: two paginated reads from Postgres, plus a step that loads earlier messages and prepends them to the new prompt.",
          "Known gaps to fix later: up to 30 s of blank screen, no admission control in front of the GPUs, and a prompt that grows (and costs more) every turn.",
        ],
        terms: ["API gateway", "Chat Service", "Inference Service", "Postgres", "context carry-over"],
        notes: [],
      },
      {
        id: "chatgpt-potential-deep-dives",
        title: "Potential Deep Dives",
        anchor: "potential-deep-dives",
        subsections: [
          "Streaming tokens to the client",
          "Keeping a stream alive across reconnects and deploys",
          "Scheduling requests across GPU workers",
          "Fairness between users and priority between tiers",
          "Context cost as conversations grow",
          "Cancelling a run",
          "Final design",
        ],
        summary: [
          "Streaming: workers send tokens to the Chat Service over server-streaming gRPC, and the Chat Service pushes them to the browser over SSE. Polling adds a poll interval to TTFT and wastes requests; WebSockets work but are two-way when only one direction is used.",
          "A Run is one attempt to produce a reply (queued, streaming, done, cancelled or failed). POST messages returns a runId at once and the client follows GET /runs/{runId}/stream, a GET because EventSource only issues GETs.",
          "Resumable streams: the worker appends token deltas to a per-run Redis Stream and any Chat Service instance reads from the client's last seen entry id, so a reconnect replays the gap. Pub/Sub loses whatever is published while nobody is subscribed.",
          "The stream is short-lived working state (capped length, short TTL); the finished message in Postgres is the durable copy.",
          "Scheduling: a queue between Chat Service and workers absorbs bursts, and workers pull only when they have room. Continuous batching advances many sequences per forward pass and refills a slot the moment a sequence ends.",
          "Backpressure: bound the queue depth and reject or defer early, so users get a quick \"at capacity\" answer and not an unbounded wait.",
          "Fairness: a global limit lets one user starve everyone and a per-user request cap ignores cost, so meter tokens. Debit input tokens, reserve the max output on admission, refund the unused part at the end, and pull paid tiers from the queue first while keeping a floor for free traffic.",
          "Context cost: truncation bounds the prompt but forgets. Prefix (KV) caching makes the repeated prefix cheap when a turn lands on a worker that already holds it, and a rolling summary of older turns keeps the prompt inside the window. Update the summary slowly so the cached prefix stays valid.",
          "Cancel is an explicit POST /runs/{runId}/cancel: the run is marked cancelled, a signal goes out on a per-run control channel, and the worker drops the sequence between token batches, freeing the GPU slot. Closing the tab is not a cancel.",
        ],
        terms: [
          "SSE",
          "gRPC streaming",
          "Run",
          "Redis Streams",
          "XADD / XREAD",
          "continuous batching",
          "backpressure",
          "token bucket",
          "tier priority",
          "prefix caching",
          "rolling summary",
          "cancellation",
        ],
        notes: [],
      },
      {
        id: "chatgpt-what-is-expected-at-each-level",
        title: "What is Expected at Each Level?",
        anchor: "what-is-expected-at-each-level",
        subsections: ["Mid-level", "Senior", "Staff+"],
        summary: [
          "Mid-level: a clear API and data model, a working synchronous design for both requirements, then a move to push-based streaming and a queue in front of the GPUs, possibly with hints.",
          "Senior: get through the high-level design quickly, go deep on at least two of streaming fan-out, GPU scheduling and fairness, justify SSE over WebSockets, and raise context cost with truncation or summarization.",
          "Staff+: lead three or more deep dives, bring up GPU economics unprompted, reach prefix caching alone, keep per-user fairness separate from tier priority, and explain one non-obvious serving choice well.",
        ],
        terms: ["mid-level", "senior", "staff", "GPU economics", "speculative decoding"],
        notes: [],
      },
    ],
  },
  {
    id: "video-recommendations",
    title: "Video Recommendations (ML)",
    group: "Design",
    description: "Up-next recommendations: objectives, the multi-stage funnel, features, two-tower retrieval, a multitask ranker, and evaluation.",
    sourceUrl: "https://www.hellointerview.com/learn/ml-system-design/problem-breakdowns/video-recommendations",
    sections: [
      {
        id: "vidrec-understanding-the-problem",
        title: "Understanding the Problem",
        anchor: "understanding-the-problem",
        subsections: [],
        summary: [
          "The surface is the \"up next\" list shown beside the video a user is watching, not the home page or search.",
          "Recommendations serve two sides at once: viewers find things to watch in a huge catalog and creators reach an audience.",
          "The video being watched right now is the strongest piece of context the system has.",
        ],
        terms: ["up next", "recommendation surface", "catalog", "creators"],
        notes: [],
      },
      {
        id: "vidrec-problem-framing",
        title: "Problem Framing",
        anchor: "problem-framing",
        subsections: ["Clarify the problem", "Business objective", "ML objective"],
        summary: [
          "Working numbers: about 1B videos, about 1B daily users, 5 slots on screen, and roughly 250 ms to fill them.",
          "Click-through rate alone rewards clickbait; total watch time fixes that but drifts toward long or compulsive content.",
          "The working objective is quality-adjusted watch time: watch time weighted by signals such as completion, ratings and shares.",
          "The stronger framing is long-term satisfaction, balancing viewers, creators and the platform so no one side is over-optimized.",
          "ML objective: rank candidates for a user and context by predicted engagement outcomes, then combine those predictions in a value model that can be tuned toward the business goal.",
          "Scoring a billion videos per request is impossible, which forces a staged architecture.",
        ],
        terms: ["CTR", "watch time", "quality-adjusted watch time", "value model", "ranking"],
        notes: [],
      },
      {
        id: "vidrec-high-level-design",
        title: "High Level Design",
        anchor: "high-level-design",
        subsections: [],
        summary: [
          "Four stages narrow the catalog: candidate generators, a light ranker, a heavy ranker, then a re-ranker that builds the slate.",
          "Many generators run in parallel (popular videos, similar-to-current, subscriptions, collaborative filtering). Ones that need little context can be precomputed and cached.",
          "The light ranker is a compute saver: cheap features cut about 10k candidates to about 100, tuned for recall so good videos are not thrown away.",
          "The heavy ranker scores the survivors with the full feature set and is where precision comes from.",
          "The re-ranker works on the whole list: it applies the value model, enforces diversity and handles cases such as new-creator boosts.",
          "Every stage can add bias or drop good items, so each one needs its own monitoring.",
        ],
        terms: ["candidate generation", "light ranker", "heavy ranker", "re-ranking", "slate", "recall"],
        notes: [],
      },
      {
        id: "vidrec-data-and-features",
        title: "Data and Features",
        anchor: "data-and-features",
        subsections: ["Training data", "Video features", "User features"],
        summary: [
          "Explicit feedback (likes, dislikes, subscribes, \"not interested\") is clean but rare.",
          "Implicit feedback carries most of the volume: watch time (absolute and relative to length), clicks, shares, return visits. Leaving the platform after a video is a strong negative.",
          "Context: the current video, earlier videos in the session, recent searches, time of day and device.",
          "Video content features (metadata, thumbnail, audio, topic embeddings) are computed at upload and cached for a long time.",
          "Video engagement features (views, velocity, creator track record) change quickly and must be normalized for age, or new uploads look weak.",
          "User features split into slow profile data (language, topics, subscriptions) and fast behaviour (session history, recent watches).",
          "Each ranker takes two legs, the request context and one candidate. The light ranker can average recent-watch embeddings; the heavy ranker reads the full sequence.",
        ],
        terms: ["explicit feedback", "implicit feedback", "context", "embeddings", "velocity", "feature freshness"],
        notes: [],
      },
      {
        id: "vidrec-modeling",
        title: "Modeling",
        anchor: "modeling",
        subsections: ["Benchmarks", "Model selection", "Candidate generation models", "Heavy ranking model", "Loss function"],
        summary: [
          "Set baselines first, for example a random blend of generator outputs or plain collaborative filtering, to anchor the quality-versus-compute trade.",
          "Many candidate generators are thin wrappers over a vector database: query with a user or video embedding and take the nearest K.",
          "Those embeddings come from a two-tower model trained with a triplet loss on (user, positive video, negative video), with hard negatives sampled more often.",
          "Light ranker: gradient-boosted trees or a very small MLP on CPU with sub-millisecond scoring, optimized for recall and throughput.",
          "Heavy ranker options, weakest to strongest: an MLP over concatenated features, DLRM with separate sparse and dense paths, and a transformer sequence ranker that attends over the user's history.",
          "The transformer ranker is multitask: heads for watch time, click, like, share, completion and return visit. The heads regularize each other and feed the value model.",
          "The loss is a weighted sum of a watch-time-weighted engagement term, auxiliary task terms and a position-bias correction, since logged data reflects where the old system placed items.",
        ],
        terms: ["two-tower", "triplet loss", "hard negatives", "vector database", "GBDT", "DLRM", "transformer ranker", "multitask heads", "position bias"],
        notes: [],
      },
      {
        id: "vidrec-inference-and-evaluation",
        title: "Inference and Evaluation",
        anchor: "inference-and-evaluation",
        subsections: ["Inference system", "Offline evaluation", "Online evaluation"],
        summary: [
          "Latency is met by doing work ahead of time: precompute and cache video embeddings, user embeddings and the output of low-context generators.",
          "The online path is then a few cache lookups plus the two rankers; quantization and GPU serving raise heavy-ranker throughput.",
          "Offline: evaluate each prediction head separately, score the final order with NDCG, MAP and precision/recall, and track video and creator diversity.",
          "Measure each stage on its own, such as generator recall, using items the stage did not select so the measurement is not biased by the current system.",
          "Online: A/B tests on session watch time, return rate, negative feedback and creator metrics, alongside latency and error rate.",
          "Novelty effects can inflate a new model's early results, so run experiments long enough for them to fade.",
        ],
        terms: ["precompute", "caching", "quantization", "NDCG", "MAP", "A/B test", "novelty effect"],
        notes: [],
      },
      {
        id: "vidrec-deep-dives",
        title: "Deep Dives",
        anchor: "deep-dives",
        subsections: ["Feedback loops", "Cold start", "Explore / exploit"],
        summary: [
          "Keep a short list of deep dives collected during the session and offer the interviewer a choice when time is short.",
          "Feedback loops: what the model shows becomes its next training data, which produces popularity bias, filter bubbles and creators chasing the algorithm.",
          "Mitigations: log propensities and reweight by inverse propensity, penalize over-exposure, enforce slate diversity, and keep a slice of uniformly sampled impressions.",
          "Cold-start users: use onboarding picks and coarse clusters of similar users until real behaviour accumulates.",
          "Cold-start videos: score from content features (thumbnail, title, transcript), then give a small, varied audience a controlled exposure to collect first signals.",
          "Explore versus exploit: bandit methods (epsilon-greedy, UCB, Thompson sampling) with a risk budget per slot, safer at the top of the list and bolder lower down or for new users.",
        ],
        terms: ["feedback loop", "popularity bias", "filter bubble", "inverse propensity", "cold start", "bandits", "Thompson sampling"],
        notes: [],
      },
      {
        id: "vidrec-what-is-expected-at-each-level",
        title: "What is Expected at Each Level?",
        anchor: "what-is-expected-at-each-level",
        subsections: [],
        summary: [
          "Mid-level: lay out candidate generation and ranking, use common engagement signals as features, know NDCG and MAP, and acknowledge the scale problem.",
          "Senior: show depth in feature normalization and freshness, multi-stage trade-offs, serving tricks (caching, embedding compression, approximate nearest neighbour), and balancing engagement against diversity and creators.",
          "Staff: settle the architecture fast and spend time on systemic issues such as feedback loops, cold start, position bias and evaluation method. The limit is usually data and evaluation, not the model.",
        ],
        terms: ["mid-level", "senior", "staff", "ANN search", "evaluation methodology"],
        notes: [],
      },
    ],
  },
];

/** Chapters bucketed by their top-level heading, in first-seen order. */
export const chapterGroups: { label: string; chapters: Chapter[] }[] = [];
for (const chapter of chapters) {
  const label = chapter.group ?? "Chapters";
  const bucket = chapterGroups.find((g) => g.label === label);
  if (bucket) bucket.chapters.push(chapter);
  else chapterGroups.push({ label, chapters: [chapter] });
}
