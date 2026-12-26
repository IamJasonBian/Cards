---
id: 17
name: Matrix Connected Components
tag: Matrix
topics: matrix
---

## Key problems

- [Most Stones Removed with Same Row or Column](https://leetcode.com/problems/most-stones-removed-with-same-row-or-column/) (Medium)
- [Number of Provinces](https://leetcode.com/problems/number-of-provinces/) (Medium)
- [Accounts Merge](https://leetcode.com/problems/accounts-merge/) (Medium)
- [Making A Large Island](https://leetcode.com/problems/making-a-large-island/) (Hard)
- [Number of Distinct Islands](https://leetcode.com/problems/number-of-distinct-islands/) (Medium)
- [Count Sub Islands](https://leetcode.com/problems/count-sub-islands/) (Medium)
- [Island Perimeter](https://leetcode.com/problems/island-perimeter/) (Easy)
- [Largest Component Size by Common Factor](https://leetcode.com/problems/largest-component-size-by-common-factor/) (Hard)
- [Bricks Falling When Hit](https://leetcode.com/problems/bricks-falling-when-hit/) (Hard)

## Techniques

- ~c coordinate trick (row/col union)
- label + expand (try flipping)
- component counting
- DFS adjacency grouping
- total - components = removable

## Structures

- Union-Find (dict)
- adjacency list
- label grid
- size{} map

## Reference

Complexity: O(n^2) time (pairwise edge scan), O(n^2) space

```python
# Most Stones Removed -- build the graph explicitly, DFS components
def removeStones(stones):
    adj = defaultdict(list)
    for i, (r1, c1) in enumerate(stones):
        for j in range(i+1, len(stones)):
            r2, c2 = stones[j]
            if r1 == r2 or c1 == c2:
                adj[i].append(j)
                adj[j].append(i)

    visited = set()
    components = 0
    def dfs(i):
        visited.add(i)
        for j in adj[i]:
            if j not in visited:
                dfs(j)

    for i in range(len(stones)):
        if i not in visited:
            dfs(i)
            components += 1
    return len(stones) - components
```

## Optimal

Complexity: stones: O(n * alpha(n)) time, O(n) space / island flip: O(n^2)

Union-Find with the ~c trick unions each stone with its row and col directly — that skips the O(n^2) pairwise edge scan and adjacency list entirely. For Making A Large Island: label components first, then try flipping each 0 and summing adjacent unique labels.

```python
# Union-Find with the ~c trick: no pairwise scan at all
def removeStones(stones):
    parent = {}

    def find(x):
        parent.setdefault(x, x)
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a, b):
        parent[find(a)] = find(b)

    for r, c in stones:
        union(r, ~c)  # ~c maps col to negative space

    # answer = total stones - number of components
    return len(stones) - len({find(r) for r, c in stones})

# Making A Large Island: label + expand
def largestIsland(grid):
    n = len(grid)
    label, size = 2, {}

    def dfs(r, c, lbl):
        if r<0 or r>=n or c<0 or c>=n or grid[r][c]!=1:
            return 0
        grid[r][c] = lbl
        return 1 + sum(dfs(r+d, c+e, lbl)
            for d, e in [(0,1),(0,-1),(1,0),(-1,0)])

    for r in range(n):
        for c in range(n):
            if grid[r][c] == 1:
                size[label] = dfs(r, c, label)
                label += 1

    res = max(size.values(), default=0)
    for r in range(n):
        for c in range(n):
            if grid[r][c] == 0:
                seen = set()
                total = 1
                for dr, dc in [(0,1),(0,-1),(1,0),(-1,0)]:
                    nr, nc = r+dr, c+dc
                    if 0<=nr<n and 0<=nc<n and grid[nr][nc]>1:
                        lbl = grid[nr][nc]
                        if lbl not in seen:
                            seen.add(lbl)
                            total += size[lbl]
                res = max(res, total)
    return res
```
