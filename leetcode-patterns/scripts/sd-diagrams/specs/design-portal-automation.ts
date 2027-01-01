import type { ChapterSpecs } from "../types.ts";

const specs: ChapterSpecs = {
  "portal-requirements": {
    title: "Requirements for portal automation",
    caption:
      "Three capabilities and four qualities. A wrong or duplicate claim costs more than a late one, and that ranking drives the rest of the design.",
    nodes: [
      { id: "staff", label: "Back office staff", shape: "actor", col: 0, row: 0.5 },
      { id: "sys", label: "Pipeline", sub: "records in, claims out", tone: "active", col: 1, row: 0.5 },
      {
        id: "fr", label: "Functional", shape: "list", col: 2, row: 0, w: 2, h: 1.1,
        lines: ["Keep a fresh copy of records", "Check and draft each claim", "Submit once approved"],
      },
      {
        id: "nfr", label: "Non-functional", shape: "list", col: 2, row: 1.45, w: 2, h: 1.25,
        lines: ["No wrong or duplicate claims", "Fresh within hours", "Page changes fail loudly", "Every access is audited"],
      },
      { id: "auth", label: "Confirm access first", sub: "partner allows automation", shape: "note", col: 1, row: 1.75 },
    ],
    edges: [
      { from: "staff", to: "sys", label: "approve" },
      { from: "sys", to: "fr", label: "must do" },
      { from: "sys", to: "nfr", label: "must be" },
      { from: "auth", to: "sys", dashed: true },
    ],
  },

  "portal-core-entities": {
    title: "Five entities around the Case",
    caption:
      "Case is the unit of work. Records are its evidence, a Submission is one attempt to file it, and a Run explains what a connector did.",
    nodes: [
      { id: "tenant", label: "Tenant", sub: "owns credentials", col: 0, row: 0 },
      { id: "case", label: "Case", sub: "status, owner, draft version", tone: "active", col: 1, row: 0 },
      { id: "sub", label: "Submission", sub: "key, confirmation number", col: 2, row: 0 },
      { id: "run", label: "Run", sub: "step status, row counts", col: 0, row: 1.4 },
      { id: "rec", label: "Record", sub: "source id, hash, fetched at", col: 1, row: 1.4 },
      { id: "amb", label: "Two possible matches?", sub: "a person decides", shape: "note", col: 2, row: 1.4 },
    ],
    edges: [
      { from: "tenant", to: "case", label: "has many" },
      { from: "case", to: "sub", label: "attempts" },
      { from: "rec", to: "case", label: "evidence for" },
      { from: "run", to: "rec", label: "fetched" },
      { from: "amb", to: "rec", dashed: true },
    ],
  },

  "portal-api": {
    title: "One connector interface, several ways in",
    caption:
      "The pipeline calls the same four operations whatever sits behind them, so a portal can move from browser automation to an API without changing the pipeline.",
    nodes: [
      {
        id: "api", label: "Staff API", shape: "list", col: 0, row: 0, w: 1.75, h: 1.1,
        lines: ["GET /cases?status=&cursor=", "GET /cases/{id}", "POST /cases/{id}/approve"],
      },
      { id: "stale", label: "Stale draft: 409", sub: "approve sends the version", shape: "note", col: 0, row: 1.7 },
      {
        id: "con", label: "Connector", shape: "list", col: 2, row: 0, h: 1.4, tone: "active",
        lines: ["read", "validate", "submit", "lookup"],
      },
      { id: "http", label: "API client", sub: "first choice", col: 3, row: 0 },
      { id: "csv", label: "File export", sub: "second choice", col: 3, row: 1 },
      { id: "web", label: "Browser", sub: "last resort", tone: "dim", col: 3, row: 2 },
    ],
    edges: [
      { from: "api", to: "con", label: "via queue", dashed: true },
      { from: "stale", to: "api", dashed: true },
      { from: "con", to: "http" },
      { from: "con", to: "csv" },
      { from: "con", to: "web", dashed: true },
    ],
  },

  "portal-data-flow": {
    title: "Each step saves before the next begins",
    caption:
      "A crash resumes at the failed step. Needs-review is a normal outcome with an owner, and nothing reaches the portal without approval.",
    nodes: [
      { id: "pull", label: "Pull records", col: 0, row: 0 },
      { id: "norm", label: "Normalize + hash", col: 1, row: 0 },
      { id: "match", label: "Match to case", col: 2, row: 0 },
      { id: "val", label: "Validate", sub: "against the portal", col: 3, row: 0 },
      { id: "review", label: "Needs review", sub: "a person resolves it", tone: "dim", col: 2, row: 1.2 },
      { id: "draft", label: "Draft claim", sub: "fields link to evidence", col: 3, row: 1.2 },
      { id: "ok", label: "Approve", sub: "human gate", tone: "active", col: 3, row: 2.4 },
      { id: "submit", label: "Submit", col: 2, row: 2.4 },
      { id: "conf", label: "Confirm", sub: "store portal number", tone: "done", col: 1, row: 2.4 },
    ],
    edges: [
      { from: "pull", to: "norm", step: 1 },
      { from: "norm", to: "match", step: 2 },
      { from: "match", to: "val", step: 3 },
      { from: "val", to: "draft", step: 4 },
      { from: "draft", to: "ok", step: 5 },
      { from: "ok", to: "submit", step: 6 },
      { from: "submit", to: "conf", step: 7 },
      { from: "match", to: "review", label: "ambiguous", dashed: true },
    ],
  },

  "portal-high-level-design": {
    title: "Separate read and write paths",
    caption:
      "Reads repeat safely and run often. Writes do neither, so they get their own worker, credentials and retry rules. Postgres holds the truth; the queue only carries ids.",
    nodes: [
      { id: "sched", label: "Scheduler", sub: "job per tenant and source", col: 0, row: 0 },
      { id: "read", label: "Read workers", sub: "safe to repeat", col: 1, row: 0 },
      { id: "src", label: "Records + portals", shape: "cloud", col: 2, row: 0 },
      { id: "blob", label: "Blob storage", sub: "raw documents", shape: "db", col: 0, row: 1.3 },
      { id: "pg", label: "Postgres", sub: "cases, runs, submissions", shape: "db", tone: "active", col: 1, row: 1.3 },
      { id: "case", label: "Case worker", sub: "match, validate, draft", col: 2, row: 1.3 },
      { id: "app", label: "Case app", sub: "staff approve", shape: "actor", col: 0, row: 2.6 },
      { id: "q", label: "Submit queue", sub: "ids only", shape: "queue", col: 1, row: 2.6 },
      { id: "write", label: "Write worker", sub: "one attempt per key", col: 2, row: 2.6 },
      { id: "portal", label: "Partner portal", shape: "cloud", col: 3, row: 2.6 },
    ],
    edges: [
      { from: "sched", to: "read", label: "enqueue" },
      { from: "read", to: "src", label: "pull" },
      { from: "read", to: "blob", label: "files" },
      { from: "read", to: "pg", label: "changes" },
      { from: "case", to: "pg", label: "draft", both: true },
      { from: "app", to: "pg", label: "approve" },
      { from: "pg", to: "q", label: "approved ids" },
      { from: "q", to: "write" },
      { from: "write", to: "portal", label: "submit" },
      { from: "write", to: "pg", label: "result" },
    ],
  },

  "portal-deep-dives": [
    {
      title: "A timeout is an unknown, not a failure",
      caption:
        "Never submitting twice: after a timeout, look the claim up before acting. Retry only when the portal proves it is absent.",
      nodes: [
        { id: "send", label: "Submit", sub: "unique key per draft", col: 0, row: 0 },
        { id: "done", label: "Confirmed", sub: "store portal number", tone: "done", col: 2, row: 0 },
        { id: "unk", label: "Unknown", sub: "timed out", tone: "active", col: 0, row: 1.4 },
        { id: "look", label: "Look up on portal", col: 1, row: 1.4 },
        { id: "person", label: "Person decides", sub: "lookup was unclear", tone: "dim", col: 2, row: 1.4 },
        { id: "rule", label: "Blind retry", sub: "can file the claim twice", shape: "note", col: 0, row: 2.6 },
      ],
      edges: [
        { from: "send", to: "done", label: "accepted" },
        { from: "send", to: "unk", label: "no answer" },
        { from: "unk", to: "look", label: "check" },
        { from: "look", to: "done", label: "found" },
        { from: "look", to: "send", label: "absent: retry" },
        { from: "look", to: "person", label: "unclear", dashed: true },
        { from: "rule", to: "unk", dashed: true },
      ],
    },
    {
      title: "Catching a connector that fails quietly",
      caption:
        "Surviving page changes: check the page before acting and the row count after. An expired login often looks like an empty page, not an error.",
      nodes: [
        { id: "run", label: "Connector run", col: 0, row: 0 },
        { id: "page", label: "Expected page?", sub: "labels, roles, buttons", tone: "active", col: 1, row: 0 },
        { id: "rows", label: "Normal row count?", sub: "compared with past runs", tone: "active", col: 2, row: 0 },
        { id: "save", label: "Save results", tone: "done", col: 3, row: 0 },
        { id: "stop", label: "Stop + screenshot", col: 1, row: 1.4 },
        { id: "hold", label: "Hold the data", sub: "do not overwrite", col: 2, row: 1.4 },
        { id: "alert", label: "Alert the owner", sub: "pause on login failure", col: 1.5, row: 2.6 },
      ],
      edges: [
        { from: "run", to: "page" },
        { from: "page", to: "rows", label: "yes" },
        { from: "rows", to: "save", label: "yes" },
        { from: "page", to: "stop", label: "no" },
        { from: "rows", to: "hold", label: "no" },
        { from: "stop", to: "alert" },
        { from: "hold", to: "alert" },
      ],
    },
  ],
};

export default specs;
