# Pattern content

Each file in `content/patterns/` is one pattern on the Patterns page. To add a
pattern, add one file; nothing else needs editing (tag colour, counts and the
code diff are all derived).

`npm run check-patterns` validates every file and is the first step of
`npm run build`, so a malformed file fails the build with the file name and the
problem.

## Format

````markdown
---
id: 26
name: Prefix Sums
tag: Array
topics: prefix-sum
---

## Key problems

- [Range Sum Query - Immutable](https://leetcode.com/problems/range-sum-query-immutable/) (Easy)
- [Subarray Sum Equals K](https://leetcode.com/problems/subarray-sum-equals-k/) (Medium)

## Techniques

- running total
- difference of two prefixes

## Structures

- list
- defaultdict(int)

## Reference

Complexity: O(n) time, O(n) space

```python
def build(nums):
    ...
```

## Optimal

Complexity: O(n) time, O(1) space

One or two sentences on what the optimal version changes and why.

```python
def build(nums):
    ...
```
````

## Rules

- File name: `NN-some-name.md`. The part after the number is the pattern's
  stable key (used for per-user data), so avoid renaming a published file.
- `id` is a unique positive integer and sets the display order.
- `tag` is the filter chip. A new tag gets a colour automatically.
- `topics` (optional) is a comma-separated list of LeetCode topic-tag slugs,
  e.g. `depth-first-search`. A visitor who syncs a LeetCode username sees how
  many problems they have solved under the first topic.
- `## Key problems` needs at least one item, each exactly
  `- [Name](https://leetcode.com/problems/<slug>/) (Easy|Medium|Hard)`.
- `## Reference` needs a code block. `## Optimal` is optional; when present,
  the page shows both versions side by side with the changed lines marked.
- Section headings must be one of: Key problems, Techniques, Structures,
  Reference, Optimal.
