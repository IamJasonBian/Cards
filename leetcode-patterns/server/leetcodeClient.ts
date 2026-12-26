// Read-only client for a LeetCode user's PUBLIC profile.
//
// LeetCode has no app-login flow, and we deliberately never ask for a password
// or session cookie. The public GraphQL endpoint exposes, for any username:
//   - solved totals (all / easy / medium / hard)
//   - solved counts per topic tag
//   - the ~20 most recent accepted submissions (it will not return more)
// It does NOT expose the full list of solved problems or the user's code.

export interface LeetcodeProfile {
  username: string;
  solved: { all: number; easy: number; medium: number; hard: number };
  /** Topic-tag slug → display name and solved count. */
  topics: Record<string, { name: string; solved: number }>;
  /** Most recent accepted problems, newest first (LeetCode caps this at ~20). */
  recent: { slug: string; title: string; timestamp: number }[];
  fetchedAt: number;
}

export class LeetcodeUserNotFound extends Error {}
export class LeetcodeUnavailable extends Error {}

export const LEETCODE_USERNAME_RE = /^[A-Za-z0-9_-]{1,40}$/;

const ENDPOINT = "https://leetcode.com/graphql";
const TIMEOUT_MS = 10_000;
const RECENT_LIMIT = 20;

const QUERY = `query publicProfile($username: String!, $limit: Int!) {
  matchedUser(username: $username) {
    username
    submitStatsGlobal { acSubmissionNum { difficulty count } }
    tagProblemCounts {
      advanced { tagName tagSlug problemsSolved }
      intermediate { tagName tagSlug problemsSolved }
      fundamental { tagName tagSlug problemsSolved }
    }
  }
  recentAcSubmissionList(username: $username, limit: $limit) { title titleSlug timestamp }
}`;

interface TagCount {
  tagName: string;
  tagSlug: string;
  problemsSolved: number;
}

interface GraphqlResponse {
  errors?: { message: string }[];
  data?: {
    matchedUser: {
      username: string;
      submitStatsGlobal: { acSubmissionNum: { difficulty: string; count: number }[] } | null;
      tagProblemCounts: Record<"advanced" | "intermediate" | "fundamental", TagCount[]> | null;
    } | null;
    recentAcSubmissionList: { title: string; titleSlug: string; timestamp: string }[] | null;
  };
}

export async function fetchLeetcodeProfile(
  username: string,
  fetchImpl: typeof fetch = fetch
): Promise<LeetcodeProfile> {
  let res: Response;
  try {
    res = await fetchImpl(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Referer: "https://leetcode.com",
        "User-Agent": "leetcards-profile-sync",
      },
      body: JSON.stringify({ query: QUERY, variables: { username, limit: RECENT_LIMIT } }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw new LeetcodeUnavailable(`LeetCode request failed: ${err instanceof Error ? err.message : err}`);
  }
  if (!res.ok) throw new LeetcodeUnavailable(`LeetCode responded ${res.status}`);

  let body: GraphqlResponse;
  try {
    body = (await res.json()) as GraphqlResponse;
  } catch {
    throw new LeetcodeUnavailable("LeetCode returned a non-JSON response");
  }
  const user = body.data?.matchedUser;
  if (!user) {
    // An unknown username comes back as matchedUser: null (with an error entry).
    if (body.data && "matchedUser" in body.data) throw new LeetcodeUserNotFound(username);
    throw new LeetcodeUnavailable(body.errors?.[0]?.message ?? "unexpected LeetCode response");
  }

  const count = (difficulty: string) =>
    user.submitStatsGlobal?.acSubmissionNum.find((d) => d.difficulty === difficulty)?.count ?? 0;

  const topics: LeetcodeProfile["topics"] = {};
  for (const group of Object.values(user.tagProblemCounts ?? {})) {
    for (const t of group ?? []) topics[t.tagSlug] = { name: t.tagName, solved: t.problemsSolved };
  }

  return {
    username: user.username,
    solved: { all: count("All"), easy: count("Easy"), medium: count("Medium"), hard: count("Hard") },
    topics,
    recent: (body.data?.recentAcSubmissionList ?? []).map((s) => ({
      slug: s.titleSlug,
      title: s.title,
      timestamp: Number(s.timestamp) * 1000,
    })),
    fetchedAt: Date.now(),
  };
}
