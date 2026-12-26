// Pattern content lives in content/patterns/*.md, one file per pattern (see
// content/README.md). This module loads and validates those files; the same
// parser runs at build time in scripts/check-patterns.ts, so a malformed file
// fails `npm run build` instead of reaching the browser.
import { loadPatterns } from "../lib/patternFile";
import type { Problem } from "../lib/patternFile";

export type { Difficulty, Pattern, Problem } from "../lib/patternFile";

const files = import.meta.glob<string>("../../content/patterns/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const patterns = loadPatterns(files);

export const tags = [...new Set(patterns.map((p) => p.tag))];

// Tag chip colours. Known tags keep their hand-picked hue; any new tag gets a
// stable hue derived from its name, so adding a pattern never needs an entry
// here. Class strings are spelled out in full so Tailwind emits them.
const TAG_COLORS: Record<string, string> = {
  Graph: "bg-purple-100 text-purple-700",
  DP: "bg-orange-100 text-orange-700",
  Array: "bg-blue-100 text-blue-700",
  Search: "bg-cyan-100 text-cyan-700",
  Recursion: "bg-pink-100 text-pink-700",
  Stack: "bg-amber-100 text-amber-700",
  Heap: "bg-teal-100 text-teal-700",
  Tree: "bg-green-100 text-green-700",
  "Linked List": "bg-indigo-100 text-indigo-700",
  Matrix: "bg-rose-100 text-rose-700",
  String: "bg-lime-100 text-lime-700",
  OOD: "bg-slate-100 text-slate-700",
};

const TAG_PALETTE = [
  "bg-purple-100 text-purple-700",
  "bg-orange-100 text-orange-700",
  "bg-blue-100 text-blue-700",
  "bg-pink-100 text-pink-700",
  "bg-amber-100 text-amber-700",
  "bg-teal-100 text-teal-700",
  "bg-green-100 text-green-700",
  "bg-indigo-100 text-indigo-700",
  "bg-rose-100 text-rose-700",
  "bg-lime-100 text-lime-700",
  "bg-sky-100 text-sky-700",
  "bg-violet-100 text-violet-700",
  "bg-fuchsia-100 text-fuchsia-700",
];

export function tagColor(tag: string): string {
  const known = TAG_COLORS[tag];
  if (known) return known;
  let hash = 0;
  for (const ch of tag) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TAG_PALETTE[hash % TAG_PALETTE.length];
}

export const stats = {
  totalSolved: 639,
  easy: 156,
  medium: 384,
  hard: 99,
  primaryLang: "Python3",
  problemsSolvedInPython: 502,
};

export interface DSRefEntry {
  name: string;
  color: string;
  code: string;
  docUrl: string;
  relatedProblems: Problem[];
}

export const dsReference: DSRefEntry[] = [
  {
    name: "list — array essentials",
    color: "bg-sky-50 text-sky-700 border-sky-200",
    docUrl: "https://docs.python.org/3/tutorial/datastructures.html#more-on-lists",
    code: `# Create
nums = [0] * n                    # n zeros
grid = [[0] * cols for _ in range(rows)]   # 2-D (never [[0] * cols] * rows)
copy = nums[:]                    # shallow copy, O(n)

# Index and slice
nums[-1]                          # last element
nums[i:j]                         # copy of i..j-1, O(j - i)
nums[::-1]                        # reversed copy
nums[i], nums[j] = nums[j], nums[i]   # swap in place

# Grow and shrink
nums.append(x)                    # O(1) amortized
nums.pop()                        # O(1), from the end
nums.pop(0)                       # O(n) -- use deque for a queue
nums.insert(i, x)                 # O(n)
nums.extend(other)                # append every item of other

# Iterate
for i, x in enumerate(nums): ...
for a, b in zip(nums, nums[1:]): ...   # adjacent pairs
for i in range(n - 1, -1, -1): ...     # backwards by index

# Aggregate
sum(nums); min(nums); max(nums)
any(x < 0 for x in nums); all(x >= 0 for x in nums)
x in nums                         # O(n) -- use a set for repeated lookups

# Comprehension
evens = [x for x in nums if x % 2 == 0]`,
    relatedProblems: [
      { name: "Product of Array Except Self", slug: "product-of-array-except-self", difficulty: "Medium" },
      { name: "Rotate Array", slug: "rotate-array", difficulty: "Medium" },
      { name: "Move Zeroes", slug: "move-zeroes", difficulty: "Easy" },
      { name: "Spiral Matrix", slug: "spiral-matrix", difficulty: "Medium" },
      { name: "Rotate Image", slug: "rotate-image", difficulty: "Medium" },
      { name: "Maximum Subarray", slug: "maximum-subarray", difficulty: "Medium" },
    ],
  },
  {
    name: "stack (list) / monotonic stack",
    color: "bg-amber-50 text-amber-700 border-amber-200",
    docUrl: "https://docs.python.org/3/tutorial/datastructures.html#using-lists-as-stacks",
    code: `# A list is the stack: push and pop at the end are O(1)
stack = []
stack.append(x)                   # push
top = stack[-1]                   # peek (check "if stack" first)
x = stack.pop()                   # pop

# Matching brackets
pairs = {")": "(", "]": "[", "}": "{"}
for ch in s:
    if ch in pairs:
        if not stack or stack.pop() != pairs[ch]:
            return False
    else:
        stack.append(ch)
return not stack

# Monotonic stack: next greater element, O(n)
# The stack holds indices whose answer is still unknown.
res = [-1] * len(nums)
stack = []
for i, x in enumerate(nums):
    while stack and nums[stack[-1]] < x:
        res[stack.pop()] = x
    stack.append(i)

# Stack of (value, extra) pairs -- e.g. min so far
stack.append((x, min(x, stack[-1][1] if stack else x)))`,
    relatedProblems: [
      { name: "Valid Parentheses", slug: "valid-parentheses", difficulty: "Easy" },
      { name: "Min Stack", slug: "min-stack", difficulty: "Medium" },
      { name: "Daily Temperatures", slug: "daily-temperatures", difficulty: "Medium" },
      { name: "Evaluate Reverse Polish Notation", slug: "evaluate-reverse-polish-notation", difficulty: "Medium" },
      { name: "Largest Rectangle in Histogram", slug: "largest-rectangle-in-histogram", difficulty: "Hard" },
      { name: "Decode String", slug: "decode-string", difficulty: "Medium" },
    ],
  },
  {
    name: "sorting — sort / sorted with key",
    color: "bg-indigo-50 text-indigo-700 border-indigo-200",
    docUrl: "https://docs.python.org/3/howto/sorting.html",
    code: `nums.sort()                       # in place, O(n log n), stable
ordered = sorted(nums)            # new list; works on any iterable
nums.sort(reverse=True)           # descending

# Sort by a key
intervals.sort(key=lambda iv: iv[0])          # by start
words.sort(key=len)                           # by length
people.sort(key=lambda p: (-p[0], p[1]))      # height desc, then k asc

# Tuples compare element by element, so this sorts by x then y
points.sort()

# Sort indices by value (keep the original positions)
order = sorted(range(len(nums)), key=lambda i: nums[i])

# Custom comparison (e.g. Largest Number)
from functools import cmp_to_key
strs.sort(key=cmp_to_key(lambda a, b: -1 if a + b > b + a else 1))

# Merge intervals after sorting by start
merged = []
for start, end in sorted(intervals):
    if merged and start <= merged[-1][1]:
        merged[-1][1] = max(merged[-1][1], end)
    else:
        merged.append([start, end])`,
    relatedProblems: [
      { name: "Merge Intervals", slug: "merge-intervals", difficulty: "Medium" },
      { name: "Meeting Rooms II", slug: "meeting-rooms-ii", difficulty: "Medium" },
      { name: "Non-overlapping Intervals", slug: "non-overlapping-intervals", difficulty: "Medium" },
      { name: "Largest Number", slug: "largest-number", difficulty: "Medium" },
      { name: "Sort Colors", slug: "sort-colors", difficulty: "Medium" },
      { name: "K Closest Points to Origin", slug: "k-closest-points-to-origin", difficulty: "Medium" },
    ],
  },
  {
    name: "dict / defaultdict",
    color: "bg-purple-50 text-purple-700 border-purple-200",
    docUrl: "https://docs.python.org/3/library/collections.html#collections.defaultdict",
    code: `# Basic dict — O(1) lookup, insert, delete
seen = {}
seen[key] = value
if key in seen: ...

# defaultdict — auto-initializes missing keys
from collections import defaultdict
graph = defaultdict(list)         # adjacency list
graph[u].append(v)

freq = defaultdict(int)           # frequency counter
for x in arr:
    freq[x] += 1

groups = defaultdict(list)        # group by key
for s in strs:
    groups[tuple(sorted(s))].append(s)

# dict.setdefault — Union-Find with dynamic nodes
parent = {}
parent.setdefault(x, x)          # init node if missing

# dict comprehension
index = {val: i for i, val in enumerate(nums)}`,
    relatedProblems: [
      { name: "Two Sum", slug: "two-sum", difficulty: "Easy" },
      { name: "Group Anagrams", slug: "group-anagrams", difficulty: "Medium" },
      { name: "Clone Graph", slug: "clone-graph", difficulty: "Medium" },
      { name: "Course Schedule", slug: "course-schedule", difficulty: "Medium" },
      { name: "LRU Cache", slug: "lru-cache", difficulty: "Medium" },
      { name: "Subarray Sum Equals K", slug: "subarray-sum-equals-k", difficulty: "Medium" },
    ],
  },
  {
    name: 'str — "".join(sorted(word))',
    color: "bg-lime-50 text-lime-700 border-lime-200",
    docUrl: "https://docs.python.org/3/library/stdtypes.html#text-sequence-type-str",
    code: `# Sorted string key (anagram grouping)
key = "".join(sorted(word))       # "eat" -> "aet"
groups[key].append(word)

# String building
"".join(chars)                    # list -> string, O(n)
s[::-1]                           # reverse a string

# Character operations
ord('a')                          # 97 — char to int
chr(97)                           # 'a' — int to char
ord(c) - ord('a')                 # char to 0-25 index

# Frequency array (faster than Counter for fixed charset)
count = [0] * 26
for c in word:
    count[ord(c) - ord('a')] += 1
key = tuple(count)                # hashable freq key

# Common string patterns
s.lower(); s.isalnum()            # clean for palindrome
word[:i] + c + word[i+1:]         # swap char at index i`,
    relatedProblems: [
      { name: "Group Anagrams", slug: "group-anagrams", difficulty: "Medium" },
      { name: "Valid Anagram", slug: "valid-anagram", difficulty: "Easy" },
      { name: "Longest Palindromic Substring", slug: "longest-palindromic-substring", difficulty: "Medium" },
      { name: "Word Ladder", slug: "word-ladder", difficulty: "Hard" },
      { name: "Valid Palindrome", slug: "valid-palindrome", difficulty: "Easy" },
      { name: "Reverse String", slug: "reverse-string", difficulty: "Easy" },
    ],
  },
  {
    name: "heapq (min-heap)",
    color: "bg-teal-50 text-teal-700 border-teal-200",
    docUrl: "https://docs.python.org/3/library/heapq.html",
    code: `import heapq

# Push / Pop — O(log n)
heap = []
heapq.heappush(heap, val)
smallest = heapq.heappop(heap)

# Negate for max-heap (Python has no max-heap)
heapq.heappush(heap, -val)
largest = -heapq.heappop(heap)

# Top-K pattern — maintain size-k heap
for val in stream:
    heapq.heappush(heap, val)
    if len(heap) > k:
        heapq.heappop(heap)       # drop smallest
# heap now has k largest elements

# nlargest / nsmallest shortcuts
heapq.nlargest(k, arr)            # O(n log k)
heapq.nsmallest(k, arr)

# Tuple priority (ties broken by second element)
heapq.heappush(heap, (dist, node))
heapq.heappush(heap, (-freq, val))

# Heapify existing list — O(n)
heapq.heapify(arr)

# Merge k sorted lists
for val in heapq.merge(*lists):   # lazy merge`,
    relatedProblems: [
      { name: "Top K Frequent Elements", slug: "top-k-frequent-elements", difficulty: "Medium" },
      { name: "Merge K Sorted Lists", slug: "merge-k-sorted-lists", difficulty: "Hard" },
      { name: "Find Median from Data Stream", slug: "find-median-from-data-stream", difficulty: "Hard" },
      { name: "Kth Largest Element in an Array", slug: "kth-largest-element-in-an-array", difficulty: "Medium" },
      { name: "Task Scheduler", slug: "task-scheduler", difficulty: "Medium" },
      { name: "Network Delay Time", slug: "network-delay-time", difficulty: "Medium" },
    ],
  },
  {
    name: "Counter / frequency counting",
    color: "bg-orange-50 text-orange-700 border-orange-200",
    docUrl: "https://docs.python.org/3/library/collections.html#collections.Counter",
    code: `from collections import Counter

# Count elements — O(n)
count = Counter(nums)             # {val: freq}
count = Counter(s)                # char freq in string

# Most common
count.most_common(k)              # [(val, freq), ...]

# Arithmetic
count[x] += 1                     # increment
count[x] -= 1                     # decrement
if count[x] == 0: del count[x]   # clean zero entries

# Counter comparison (sliding window anagram check)
window = Counter(s[:len(p)])
target = Counter(p)
if window == target: ...          # O(26) for lowercase

# "missing" count trick (Minimum Window Substring)
need = Counter(t)
missing = len(t)
for c in s:
    if need[c] > 0:
        missing -= 1
    need[c] -= 1

# Subtract / intersection
count1 - count2                   # elements in 1 not in 2
count1 & count2                   # min of each element`,
    relatedProblems: [
      { name: "Top K Frequent Elements", slug: "top-k-frequent-elements", difficulty: "Medium" },
      { name: "Minimum Window Substring", slug: "minimum-window-substring", difficulty: "Hard" },
      { name: "Find All Anagrams in a String", slug: "find-all-anagrams-in-a-string", difficulty: "Medium" },
      { name: "Task Scheduler", slug: "task-scheduler", difficulty: "Medium" },
      { name: "Reorganize String", slug: "reorganize-string", difficulty: "Medium" },
      { name: "First Unique Character in a String", slug: "first-unique-character-in-a-string", difficulty: "Easy" },
    ],
  },
  {
    name: "deque — queue / BFS",
    color: "bg-cyan-100 text-cyan-700 border-cyan-500/30",
    docUrl: "https://docs.python.org/3/library/collections.html#collections.deque",
    code: `from collections import deque

# BFS level-order traversal
queue = deque([start])
visited = {start}
level = 0
while queue:
    for _ in range(len(queue)):   # process one level
        node = queue.popleft()    # O(1) — left pop
        for nei in graph[node]:
            if nei not in visited:
                visited.add(nei)
                queue.append(nei) # O(1) — right push
    level += 1

# Multi-source BFS (start from all sources at once)
queue = deque([(r,c) for r,c in sources])

# 0-1 BFS (binary weights — no heap needed)
dq = deque([src])
if w == 0: dq.appendleft(v)      # weight 0 → front
else:      dq.append(v)          # weight 1 → back

# Sliding window max (monotonic deque)
dq = deque()                      # stores indices
for i, num in enumerate(nums):
    while dq and nums[dq[-1]] < num:
        dq.pop()                  # remove smaller
    dq.append(i)
    if dq[0] <= i - k:
        dq.popleft()              # remove out-of-window`,
    relatedProblems: [
      { name: "Rotting Oranges", slug: "rotting-oranges", difficulty: "Medium" },
      { name: "Word Ladder", slug: "word-ladder", difficulty: "Hard" },
      { name: "Binary Tree Level Order Traversal", slug: "binary-tree-level-order-traversal", difficulty: "Medium" },
      { name: "Walls and Gates", slug: "walls-and-gates", difficulty: "Medium" },
      { name: "Open the Lock", slug: "open-the-lock", difficulty: "Medium" },
      { name: "Sliding Window Maximum", slug: "sliding-window-maximum", difficulty: "Hard" },
    ],
  },
  {
    name: "set()",
    color: "bg-pink-50 text-pink-700 border-pink-200",
    docUrl: "https://docs.python.org/3/library/stdtypes.html#set-types-set-frozenset",
    code: `# O(1) lookup, add, remove (hash-based)
visited = set()
visited.add(node)
if node in visited: ...           # O(1) membership check
visited.remove(node)              # KeyError if missing
visited.discard(node)             # safe remove

# Set from iterable
words = set(word_list)            # dedup + fast lookup

# Visited pattern (DFS / BFS)
visited = set()
def dfs(node):
    if node in visited: return
    visited.add(node)
    for nei in graph[node]:
        dfs(nei)

# Grid visited with (r,c) tuples
visited = set()
visited.add((r, c))
if (nr, nc) not in visited: ...

# Set operations
a | b                             # union
a & b                             # intersection
a - b                             # difference
a ^ b                             # symmetric difference

# Frozenset as dict key (hashable set)
key = frozenset(items)`,
    relatedProblems: [
      { name: "Number of Islands", slug: "number-of-islands", difficulty: "Medium" },
      { name: "Longest Consecutive Sequence", slug: "longest-consecutive-sequence", difficulty: "Medium" },
      { name: "Word Break", slug: "word-break", difficulty: "Medium" },
      { name: "3Sum", slug: "3sum", difficulty: "Medium" },
      { name: "Contains Duplicate", slug: "contains-duplicate", difficulty: "Easy" },
      { name: "Course Schedule", slug: "course-schedule", difficulty: "Medium" },
    ],
  },
  {
    name: "Grid DFS / BFS traversal",
    color: "bg-rose-50 text-rose-700 border-rose-200",
    docUrl: "https://docs.python.org/3/library/collections.html#collections.deque",
    code: `# 4-directional movement
directions = [(0,1), (0,-1), (1,0), (-1,0)]

# Bounds check + visit (DFS)
rows, cols = len(grid), len(grid[0])
def dfs(r, c):
    if r < 0 or r >= rows or c < 0 or c >= cols:
        return                        # out of bounds
    if grid[r][c] != '1':
        return                        # water or visited
    grid[r][c] = '#'                  # mark in-place
    for dr, dc in directions:
        dfs(r + dr, c + dc)

# BFS shortest path on grid
queue = deque([(start_r, start_c, 0)])  # (r, c, dist)
visited = {(start_r, start_c)}
while queue:
    r, c, dist = queue.popleft()
    if r == target_r and c == target_c:
        return dist
    for dr, dc in directions:
        nr, nc = r + dr, c + dc
        if 0 <= nr < rows and 0 <= nc < cols:
            if (nr, nc) not in visited and grid[nr][nc] == 0:
                visited.add((nr, nc))
                queue.append((nr, nc, dist + 1))

# Multi-source BFS (Rotting Oranges / Walls and Gates)
queue = deque()
for r in range(rows):
    for c in range(cols):
        if grid[r][c] == source_val:
            queue.append((r, c, 0))   # all sources at once`,
    relatedProblems: [
      { name: "Number of Islands", slug: "number-of-islands", difficulty: "Medium" },
      { name: "Rotting Oranges", slug: "rotting-oranges", difficulty: "Medium" },
      { name: "Shortest Path in Binary Matrix", slug: "shortest-path-in-binary-matrix", difficulty: "Medium" },
      { name: "Pacific Atlantic Water Flow", slug: "pacific-atlantic-water-flow", difficulty: "Medium" },
      { name: "Surrounded Regions", slug: "surrounded-regions", difficulty: "Medium" },
      { name: "Word Search", slug: "word-search", difficulty: "Medium" },
    ],
  },
  {
    name: "TreeNode / ListNode access",
    color: "bg-green-50 text-green-700 border-green-200",
    docUrl: "https://docs.python.org/3/tutorial/classes.html",
    code: `# TreeNode definition
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

# Tree DFS — postorder return pattern
def dfs(node):
    if not node: return 0
    left = dfs(node.left)
    right = dfs(node.right)
    self.ans = max(self.ans, left + right)  # update global
    return max(left, right) + 1             # return up

# Tree BFS — level-order
queue = deque([root])
while queue:
    for _ in range(len(queue)):
        node = queue.popleft()
        if node.left:  queue.append(node.left)
        if node.right: queue.append(node.right)

# ListNode definition
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

# Linked list traversal
curr = head
while curr:
    # process curr.val
    curr = curr.next

# Dummy node pattern (avoids head edge cases)
dummy = ListNode(0, head)
prev = dummy
# ... modify list ...
return dummy.next

# Slow/fast pointer (find middle)
slow = fast = head
while fast and fast.next:
    slow = slow.next
    fast = fast.next.next
# slow is at the middle`,
    relatedProblems: [
      { name: "Diameter of Binary Tree", slug: "diameter-of-binary-tree", difficulty: "Easy" },
      { name: "Lowest Common Ancestor", slug: "lowest-common-ancestor-of-a-binary-tree", difficulty: "Medium" },
      { name: "Validate BST", slug: "validate-binary-search-tree", difficulty: "Medium" },
      { name: "Reverse Linked List", slug: "reverse-linked-list", difficulty: "Easy" },
      { name: "Merge Two Sorted Lists", slug: "merge-two-sorted-lists", difficulty: "Easy" },
      { name: "Reorder List", slug: "reorder-list", difficulty: "Medium" },
    ],
  },
  {
    name: "@dataclass / namedtuple",
    color: "bg-violet-50 text-violet-700 border-violet-200",
    docUrl: "https://docs.python.org/3/library/dataclasses.html",
    code: `from dataclasses import dataclass, field

# Basic dataclass — auto __init__, __repr__, __eq__
@dataclass
class Point:
    x: int
    y: int

# Frozen (hashable, usable as dict key or in set)
@dataclass(frozen=True)
class State:
    row: int
    col: int
    keys: frozenset

visited = set()
visited.add(State(0, 0, frozenset()))

# Ordered comparison (for heapq)
@dataclass(order=True)
class Entry:
    priority: int
    value: str = field(compare=False)

# Default factory for mutable defaults
@dataclass
class Graph:
    adj: dict = field(default_factory=dict)

# NamedTuple — lightweight alternative
from typing import NamedTuple

class Edge(NamedTuple):
    src: int
    dst: int
    weight: int

edges.sort(key=lambda e: e.weight)  # Kruskal's`,
    relatedProblems: [
      { name: "Design Twitter", slug: "design-twitter", difficulty: "Medium" },
      { name: "Shortest Path to Get All Keys", slug: "shortest-path-to-get-all-keys", difficulty: "Hard" },
      { name: "Serialize and Deserialize Binary Tree", slug: "serialize-and-deserialize-binary-tree", difficulty: "Hard" },
      { name: "LRU Cache", slug: "lru-cache", difficulty: "Medium" },
    ],
  },
  {
    name: "classes / OOP patterns",
    color: "bg-amber-50 text-amber-700 border-amber-200",
    docUrl: "https://docs.python.org/3/tutorial/classes.html",
    code: `# Union-Find with path compression + rank
class UnionFind:
    def __init__(self, n):
        self.parent = list(range(n))
        self.rank = [0] * n

    def find(self, x):
        if self.parent[x] != x:
            self.parent[x] = self.find(self.parent[x])
        return self.parent[x]

    def union(self, x, y):
        px, py = self.find(x), self.find(y)
        if px == py: return False
        if self.rank[px] < self.rank[py]:
            px, py = py, px
        self.parent[py] = px
        if self.rank[px] == self.rank[py]:
            self.rank[px] += 1
        return True

# Trie
class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_end = False

class Trie:
    def __init__(self):
        self.root = TrieNode()

    def insert(self, word):
        node = self.root
        for ch in word:
            if ch not in node.children:
                node.children[ch] = TrieNode()
            node = node.children[ch]
        node.is_end = True

    def search(self, word):
        node = self.root
        for ch in word:
            if ch not in node.children:
                return False
            node = node.children[ch]
        return node.is_end`,
    relatedProblems: [
      { name: "Number of Connected Components", slug: "number-of-connected-components-in-an-undirected-graph", difficulty: "Medium" },
      { name: "Redundant Connection", slug: "redundant-connection", difficulty: "Medium" },
      { name: "Implement Trie", slug: "implement-trie-prefix-tree", difficulty: "Medium" },
      { name: "Word Search II", slug: "word-search-ii", difficulty: "Hard" },
      { name: "Accounts Merge", slug: "accounts-merge", difficulty: "Medium" },
    ],
  },
  {
    name: "TrieNode — prefix tree",
    color: "bg-indigo-50 text-indigo-700 border-indigo-200",
    docUrl: "https://docs.python.org/3/library/stdtypes.html#dict",
    code: `# TrieNode definition
class TrieNode:
    def __init__(self):
        self.children = {}        # char -> TrieNode
        self.is_end = False

# Insert a word — O(len(word))
def insert(root, word):
    node = root
    for ch in word:
        if ch not in node.children:
            node.children[ch] = TrieNode()
        node = node.children[ch]
    node.is_end = True

# Search exact word — O(len(word))
def search(root, word):
    node = root
    for ch in word:
        if ch not in node.children:
            return False
        node = node.children[ch]
    return node.is_end

# Starts-with prefix check — O(len(prefix))
def starts_with(root, prefix):
    node = root
    for ch in prefix:
        if ch not in node.children:
            return False
        node = node.children[ch]
    return True

# Word Search II — Trie + DFS backtracking
def findWords(board, words):
    root = TrieNode()
    for w in words:
        insert(root, w)

    res, rows, cols = [], len(board), len(board[0])
    def dfs(r, c, node, path):
        ch = board[r][c]
        if ch not in node.children: return
        node = node.children[ch]
        if node.is_end:
            res.append(path + ch)
            node.is_end = False       # de-dup
        board[r][c] = '#'             # mark visited
        for dr, dc in [(0,1),(0,-1),(1,0),(-1,0)]:
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and board[nr][nc] != '#':
                dfs(nr, nc, node, path + ch)
        board[r][c] = ch              # backtrack

    for r in range(rows):
        for c in range(cols):
            dfs(r, c, root, "")
    return res`,
    relatedProblems: [
      { name: "Implement Trie", slug: "implement-trie-prefix-tree", difficulty: "Medium" },
      { name: "Word Search II", slug: "word-search-ii", difficulty: "Hard" },
      { name: "Design Add and Search Words", slug: "design-add-and-search-words-data-structure", difficulty: "Medium" },
      { name: "Replace Words", slug: "replace-words", difficulty: "Medium" },
      { name: "Word Break", slug: "word-break", difficulty: "Medium" },
      { name: "Longest Word in Dictionary", slug: "longest-word-in-dictionary", difficulty: "Medium" },
      { name: "Map Sum Pairs", slug: "map-sum-pairs", difficulty: "Medium" },
      { name: "Maximum XOR of Two Numbers", slug: "maximum-xor-of-two-numbers-in-an-array", difficulty: "Medium" },
    ],
  },
  {
    name: "sortedcontainers / bisect",
    color: "bg-sky-50 text-sky-700 border-sky-200",
    docUrl: "https://docs.python.org/3/library/bisect.html",
    code: `import bisect

# Binary search on sorted list — O(log n)
i = bisect.bisect_left(arr, target)   # leftmost insert pos
j = bisect.bisect_right(arr, target)  # rightmost insert pos

# Check if target exists
if i < len(arr) and arr[i] == target: ...

# Insert maintaining sorted order
bisect.insort(arr, val)               # O(n) due to shift

# SortedList — O(log n) add/remove/index
from sortedcontainers import SortedList
sl = SortedList()
sl.add(val)                           # O(log n)
sl.remove(val)                        # O(log n)
sl[0]                                 # min element
sl[-1]                                # max element
sl.bisect_left(val)                   # index of val

# Sliding window with sorted structure
sl = SortedList()
for i, num in enumerate(nums):
    sl.add(num)
    if len(sl) > k:
        sl.remove(nums[i - k])
    # sl[0] is window min, sl[-1] is window max

# SortedDict for ordered key-value
from sortedcontainers import SortedDict
sd = SortedDict()
sd[key] = val
sd.peekitem(0)                        # smallest key
sd.peekitem(-1)                       # largest key`,
    relatedProblems: [
      { name: "Count of Smaller Numbers After Self", slug: "count-of-smaller-numbers-after-self", difficulty: "Hard" },
      { name: "My Calendar I", slug: "my-calendar-i", difficulty: "Medium" },
      { name: "Contains Duplicate III", slug: "contains-duplicate-iii", difficulty: "Hard" },
      { name: "Find Median from Data Stream", slug: "find-median-from-data-stream", difficulty: "Hard" },
    ],
  },
  {
    name: "functools / itertools",
    color: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200",
    docUrl: "https://docs.python.org/3/library/functools.html",
    code: `from functools import lru_cache, cache

# Memoized recursion (top-down DP)
@cache                                # Python 3.9+
def dp(i, j):
    if i == 0: return j
    if j == 0: return i
    return min(dp(i-1, j), dp(i, j-1), dp(i-1, j-1)) + cost

# lru_cache with size limit
@lru_cache(maxsize=None)              # unlimited cache
def fib(n):
    if n < 2: return n
    return fib(n-1) + fib(n-2)

# functools.reduce — accumulate values
from functools import reduce
total = reduce(lambda a, b: a * b, nums)

# itertools essentials
from itertools import (
    combinations,     # C(n,k) — choose k from n
    permutations,     # P(n,k) — ordered arrangements
    product,          # cartesian product (nested loops)
    accumulate,       # running prefix sums / ops
    groupby,          # group consecutive equal elements
    chain,            # flatten iterables
)

# Combinations / permutations
list(combinations([1,2,3], 2))       # [(1,2),(1,3),(2,3)]
list(permutations([1,2,3], 2))       # [(1,2),(1,3),(2,1),...]

# Prefix sums via accumulate
from itertools import accumulate
prefix = list(accumulate(nums))       # running sum`,
    relatedProblems: [
      { name: "Climbing Stairs", slug: "climbing-stairs", difficulty: "Easy" },
      { name: "Edit Distance", slug: "edit-distance", difficulty: "Medium" },
      { name: "Coin Change", slug: "coin-change", difficulty: "Medium" },
      { name: "Subsets", slug: "subsets", difficulty: "Medium" },
      { name: "Permutations", slug: "permutations", difficulty: "Medium" },
      { name: "Letter Combinations of a Phone Number", slug: "letter-combinations-of-a-phone-number", difficulty: "Medium" },
    ],
  },
  {
    name: "BFS — binary tree leftmost node",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    docUrl: "https://docs.python.org/3/library/collections.html#collections.deque",
    code: `from collections import deque

# BFS level-order — track leftmost node per level
def leftmost_values(root):
    if not root: return []
    result = []
    queue = deque([root])
    while queue:
        level_size = len(queue)
        for i in range(level_size):
            node = queue.popleft()
            if i == 0:                    # first node = leftmost
                result.append(node.val)
            if node.left:  queue.append(node.left)
            if node.right: queue.append(node.right)
    return result

# Rightmost node per level (Binary Tree Right Side View)
def right_side_view(root):
    if not root: return []
    result = []
    queue = deque([root])
    while queue:
        level_size = len(queue)
        for i in range(level_size):
            node = queue.popleft()
            if i == level_size - 1:       # last node = rightmost
                result.append(node.val)
            if node.left:  queue.append(node.left)
            if node.right: queue.append(node.right)
    return result

# Find bottom-left value (last level's leftmost)
def bottom_left(root):
    queue = deque([root])
    node = root
    while queue:
        node = queue.popleft()
        # Push right BEFORE left → last popped is bottom-left
        if node.right: queue.append(node.right)
        if node.left:  queue.append(node.left)
    return node.val

# Max width of binary tree (track position indices)
def max_width(root):
    if not root: return 0
    max_w = 0
    queue = deque([(root, 0)])            # (node, index)
    while queue:
        level_size = len(queue)
        _, first_idx = queue[0]
        for _ in range(level_size):
            node, idx = queue.popleft()
            if node.left:  queue.append((node.left,  2*idx))
            if node.right: queue.append((node.right, 2*idx+1))
        max_w = max(max_w, idx - first_idx + 1)
    return max_w`,
    relatedProblems: [
      { name: "Binary Tree Level Order Traversal", slug: "binary-tree-level-order-traversal", difficulty: "Medium" },
      { name: "Binary Tree Right Side View", slug: "binary-tree-right-side-view", difficulty: "Medium" },
      { name: "Find Bottom Left Tree Value", slug: "find-bottom-left-tree-value", difficulty: "Medium" },
      { name: "Maximum Width of Binary Tree", slug: "maximum-width-of-binary-tree", difficulty: "Medium" },
      { name: "Binary Tree Zigzag Level Order", slug: "binary-tree-zigzag-level-order-traversal", difficulty: "Medium" },
      { name: "Average of Levels in Binary Tree", slug: "average-of-levels-in-binary-tree", difficulty: "Easy" },
      { name: "Populating Next Right Pointers", slug: "populating-next-right-pointers-in-each-node", difficulty: "Medium" },
      { name: "Minimum Depth of Binary Tree", slug: "minimum-depth-of-binary-tree", difficulty: "Easy" },
    ],
  },
  {
    name: "Reverse Linked List",
    color: "bg-red-50 text-red-700 border-red-200",
    docUrl: "https://docs.python.org/3/tutorial/classes.html",
    code: `# Iterative reverse — O(n) time, O(1) space
def reverse(head):
    prev = None
    curr = head
    while curr:
        nxt = curr.next
        curr.next = prev              # flip pointer
        prev = curr
        curr = nxt
    return prev                       # new head

# Recursive
def reverse_recursive(head: ListNode | None) -> ListNode | None:
    if not head or not head.next:
        return head
    new_head = reverse_recursive(head.next)
    head.next.next = head
    head.next = None
    return new_head

# Reverse between positions left..right (one-pass)
def reverseBetween(head, left, right):
    dummy = ListNode(0, head)
    prev = dummy
    for _ in range(left - 1):
        prev = prev.next              # node before reversal
    curr = prev.next
    for _ in range(right - left):
        nxt = curr.next
        curr.next = nxt.next
        nxt.next = prev.next
        prev.next = nxt               # move nxt to front
    return dummy.next

# Reverse in k-groups
def reverseKGroup(head, k):
    dummy = ListNode(0, head)
    prev_group = dummy
    while True:
        kth = prev_group
        for _ in range(k):
            kth = kth.next
            if not kth: return dummy.next
        group_next = kth.next
        # reverse the group
        prev, curr = kth.next, prev_group.next
        while curr != group_next:
            nxt = curr.next
            curr.next = prev
            prev = curr
            curr = nxt
        tmp = prev_group.next         # will be group tail
        prev_group.next = kth         # point to new group head
        prev_group = tmp              # advance to group tail

# Stack
def reverse_stack(head: ListNode | None) -> ListNode | None:
    if not head:
        return head
    stack = []
    while head:
        stack.append(head)
        head = head.next
    new_head = cur = stack.pop()
    while stack:
        cur.next = stack.pop()
        cur = cur.next
    cur.next = None
    return new_head

# Palindrome check using reverse
def isPalindrome(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
    rev = reverse(slow)               # reverse second half
    while rev:
        if head.val != rev.val:
            return False
        head = head.next
        rev = rev.next
    return True`,
    relatedProblems: [
      { name: "Reverse Linked List", slug: "reverse-linked-list", difficulty: "Easy" },
      { name: "Reverse Linked List II", slug: "reverse-linked-list-ii", difficulty: "Medium" },
      { name: "Palindrome Linked List", slug: "palindrome-linked-list", difficulty: "Easy" },
      { name: "Reverse Nodes in k-Group", slug: "reverse-nodes-in-k-group", difficulty: "Hard" },
      { name: "Swap Nodes in Pairs", slug: "swap-nodes-in-pairs", difficulty: "Medium" },
      { name: "Reorder List", slug: "reorder-list", difficulty: "Medium" },
      { name: "Add Two Numbers", slug: "add-two-numbers", difficulty: "Medium" },
      { name: "Odd Even Linked List", slug: "odd-even-linked-list", difficulty: "Medium" },
    ],
  },
  {
    name: "Graph (Adjacency List)",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    docUrl: "https://docs.python.org/3/library/collections.html#collections.defaultdict",
    code: `from collections import defaultdict, deque

# Build adjacency list — O(E) time
graph = defaultdict(list)
for u, v in edges:
    graph[u].append(v)
    graph[v].append(u)         # omit for directed graph

# BFS traversal — O(V + E)
def bfs(graph, start):
    visited, order = {start}, []
    queue = deque([start])
    while queue:
        node = queue.popleft()
        order.append(node)
        for nei in graph[node]:
            if nei not in visited:
                visited.add(nei)
                queue.append(nei)
    return order

# DFS traversal — O(V + E)
def dfs(graph, node, visited, order):
    visited.add(node)
    order.append(node)
    for nei in graph[node]:
        if nei not in visited:
            dfs(graph, nei, visited, order)

# Has path (BFS) — O(V + E)
def has_path(graph, src, dst):
    visited = {src}
    queue = deque([src])
    while queue:
        node = queue.popleft()
        if node == dst:
            return True
        for nei in graph[node]:
            if nei not in visited:
                visited.add(nei)
                queue.append(nei)
    return False

# Topological sort (Kahn's BFS) — O(V + E)
def topo_sort(graph, indegree):
    queue = deque(n for n in indegree if indegree[n] == 0)
    order = []
    while queue:
        node = queue.popleft()
        order.append(node)
        for nei in graph[node]:
            indegree[nei] -= 1
            if indegree[nei] == 0:
                queue.append(nei)
    return order if len(order) == len(indegree) else []`,
    relatedProblems: [
      { name: "Number of Islands", slug: "number-of-islands", difficulty: "Medium" },
      { name: "Clone Graph", slug: "clone-graph", difficulty: "Medium" },
      { name: "Course Schedule", slug: "course-schedule", difficulty: "Medium" },
      { name: "Course Schedule II", slug: "course-schedule-ii", difficulty: "Medium" },
      { name: "Pacific Atlantic Water Flow", slug: "pacific-atlantic-water-flow", difficulty: "Medium" },
      { name: "Graph Valid Tree", slug: "graph-valid-tree", difficulty: "Medium" },
      { name: "Number of Connected Components", slug: "number-of-connected-components-in-an-undirected-graph", difficulty: "Medium" },
      { name: "Alien Dictionary", slug: "alien-dictionary", difficulty: "Hard" },
      { name: "Shortest Path in Binary Matrix", slug: "shortest-path-in-binary-matrix", difficulty: "Medium" },
      { name: "Network Delay Time", slug: "network-delay-time", difficulty: "Medium" },
    ],
  },
  {
    name: "Union-Find (disjoint set)",
    color: "bg-teal-50 text-teal-700 border-teal-200",
    docUrl: "https://docs.python.org/3/tutorial/classes.html",
    code: `class UnionFind:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n
        self.count = n                # number of components

    def find(self, x):
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]   # path halving
            x = self.parent[x]
        return x

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False              # already connected (a cycle edge)
        if self.size[ra] < self.size[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra          # attach the smaller tree
        self.size[ra] += self.size[rb]
        self.count -= 1
        return True

uf = UnionFind(n)
for a, b in edges:
    uf.union(a, b)
uf.count                              # connected components
uf.find(a) == uf.find(b)              # same component?
# find and union are near O(1) amortized`,
    relatedProblems: [
      { name: "Number of Connected Components in an Undirected Graph", slug: "number-of-connected-components-in-an-undirected-graph", difficulty: "Medium" },
      { name: "Redundant Connection", slug: "redundant-connection", difficulty: "Medium" },
      { name: "Graph Valid Tree", slug: "graph-valid-tree", difficulty: "Medium" },
      { name: "Accounts Merge", slug: "accounts-merge", difficulty: "Medium" },
      { name: "Number of Provinces", slug: "number-of-provinces", difficulty: "Medium" },
      { name: "Longest Consecutive Sequence", slug: "longest-consecutive-sequence", difficulty: "Medium" },
    ],
  },
  {
    name: "prefix sums / accumulate",
    color: "bg-orange-50 text-orange-700 border-orange-200",
    docUrl: "https://docs.python.org/3/library/itertools.html#itertools.accumulate",
    code: `# prefix[i] = sum of nums[:i], so sum(nums[i:j]) = prefix[j] - prefix[i]
prefix = [0]
for x in nums:
    prefix.append(prefix[-1] + x)

from itertools import accumulate
prefix = [0] + list(accumulate(nums))        # same thing

# Count subarrays with sum k: look for an earlier prefix of (running - k)
count, running = 0, 0
seen = {0: 1}                                # prefix value -> times seen
for x in nums:
    running += x
    count += seen.get(running - k, 0)
    seen[running] = seen.get(running, 0) + 1

# 2-D prefix sum (one extra row and column of zeros)
P = [[0] * (cols + 1) for _ in range(rows + 1)]
for r in range(rows):
    for c in range(cols):
        P[r + 1][c + 1] = grid[r][c] + P[r][c + 1] + P[r + 1][c] - P[r][c]
# sum of rows r1..r2, cols c1..c2 (inclusive)
total = P[r2 + 1][c2 + 1] - P[r1][c2 + 1] - P[r2 + 1][c1] + P[r1][c1]

# Difference array: add v to every index in [l, r], then rebuild
diff = [0] * (n + 1)
diff[l] += v; diff[r + 1] -= v
values = list(accumulate(diff[:n]))`,
    relatedProblems: [
      { name: "Subarray Sum Equals K", slug: "subarray-sum-equals-k", difficulty: "Medium" },
      { name: "Range Sum Query - Immutable", slug: "range-sum-query-immutable", difficulty: "Easy" },
      { name: "Range Sum Query 2D - Immutable", slug: "range-sum-query-2d-immutable", difficulty: "Medium" },
      { name: "Product of Array Except Self", slug: "product-of-array-except-self", difficulty: "Medium" },
      { name: "Contiguous Array", slug: "contiguous-array", difficulty: "Medium" },
      { name: "Car Pooling", slug: "car-pooling", difficulty: "Medium" },
    ],
  },
  {
    name: "OrderedDict — insertion order / LRU",
    color: "bg-purple-50 text-purple-700 border-purple-200",
    docUrl: "https://docs.python.org/3/library/collections.html#collections.OrderedDict",
    code: `from collections import OrderedDict

# LRU cache: most recently used at the end
class LRUCache:
    def __init__(self, capacity):
        self.cap = capacity
        self.data = OrderedDict()

    def get(self, key):
        if key not in self.data:
            return -1
        self.data.move_to_end(key)        # mark as recently used, O(1)
        return self.data[key]

    def put(self, key, value):
        self.data[key] = value
        self.data.move_to_end(key)
        if len(self.data) > self.cap:
            self.data.popitem(last=False)  # drop the oldest, O(1)

# A plain dict also keeps insertion order (Python 3.7+)
first_key = next(iter(d))                 # oldest key
d.pop(first_key)
last_key = next(reversed(d))              # newest key`,
    relatedProblems: [
      { name: "LRU Cache", slug: "lru-cache", difficulty: "Medium" },
      { name: "LFU Cache", slug: "lfu-cache", difficulty: "Hard" },
      { name: "First Unique Character in a String", slug: "first-unique-character-in-a-string", difficulty: "Easy" },
      { name: "Design Twitter", slug: "design-twitter", difficulty: "Medium" },
    ],
  },
  {
    name: "bit manipulation",
    color: "bg-rose-50 text-rose-700 border-rose-200",
    docUrl: "https://docs.python.org/3/library/stdtypes.html#bitwise-operations-on-integer-types",
    code: `x & 1                             # is x odd?
x >> 1; x << 1                    # halve / double
x & (x - 1)                       # clear the lowest set bit
x & -x                            # isolate the lowest set bit
a ^ a                             # 0: XOR cancels equal values
a ^ 0                             # a

(x >> i) & 1                      # read bit i
x | (1 << i)                      # set bit i
x & ~(1 << i)                     # clear bit i
x ^ (1 << i)                      # flip bit i

bin(x).count("1")                 # number of set bits
x.bit_count()                     # same, Python 3.10+
x.bit_length()                    # bits needed to represent x

# Single number: everything else appears twice
ans = 0
for v in nums:
    ans ^= v

# Every subset of n items as a bitmask
for mask in range(1 << n):
    subset = [items[i] for i in range(n) if mask >> i & 1]

# Python ints are unbounded: mask to emulate 32-bit arithmetic
MASK = 0xFFFFFFFF
x &= MASK
if x > 0x7FFFFFFF:                # reinterpret as a signed 32-bit value
    x -= 1 << 32`,
    relatedProblems: [
      { name: "Single Number", slug: "single-number", difficulty: "Easy" },
      { name: "Number of 1 Bits", slug: "number-of-1-bits", difficulty: "Easy" },
      { name: "Counting Bits", slug: "counting-bits", difficulty: "Easy" },
      { name: "Reverse Bits", slug: "reverse-bits", difficulty: "Easy" },
      { name: "Missing Number", slug: "missing-number", difficulty: "Easy" },
      { name: "Sum of Two Integers", slug: "sum-of-two-integers", difficulty: "Medium" },
    ],
  },
  {
    name: "math / numeric helpers",
    color: "bg-lime-50 text-lime-700 border-lime-200",
    docUrl: "https://docs.python.org/3/library/math.html",
    code: `float("inf"); float("-inf")       # sentinels for min / max tracking
import math
math.inf                          # same value
math.gcd(a, b); math.lcm(a, b)    # lcm needs Python 3.9+
math.isqrt(n)                     # integer square root, exact
math.ceil(a / b)                  # or integer-only: (a + b - 1) // b
math.comb(n, k)                   # n choose k

q, r = divmod(a, b)               # quotient and remainder together
a // b                            # floors toward -infinity: -7 // 2 == -4
int(a / b)                        # truncates toward zero:  int(-7 / 2) == -3
a % b                             # takes the sign of b:    -7 % 3 == 2

abs(x); pow(base, exp, mod)       # modular exponentiation, O(log exp)
MOD = 10**9 + 7
ans = (ans + x) % MOD

# Digits of a number
while n:
    n, digit = divmod(n, 10)
digits = [int(ch) for ch in str(n)]

# Characters and numbers
ord("a"); chr(97)                 # 97, "a"
ord(ch) - ord("a")                # letter index 0..25
int("101", 2)                     # parse binary -> 5`,
    relatedProblems: [
      { name: "Pow(x, n)", slug: "powx-n", difficulty: "Medium" },
      { name: "Sqrt(x)", slug: "sqrtx", difficulty: "Easy" },
      { name: "Happy Number", slug: "happy-number", difficulty: "Easy" },
      { name: "Plus One", slug: "plus-one", difficulty: "Easy" },
      { name: "Reverse Integer", slug: "reverse-integer", difficulty: "Medium" },
      { name: "Koko Eating Bananas", slug: "koko-eating-bananas", difficulty: "Medium" },
    ],
  },
];
