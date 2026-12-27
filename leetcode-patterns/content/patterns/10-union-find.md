---
id: 10
name: Union-Find
tag: Graph
topics: union-find
---

## Key problems

- [Redundant Connection](https://leetcode.com/problems/redundant-connection/) (Medium)
- [Graph Valid Tree](https://leetcode.com/problems/graph-valid-tree/) (Medium)
- [Number of Connected Components in an Undirected Graph](https://leetcode.com/problems/number-of-connected-components-in-an-undirected-graph/) (Medium)
- [Longest Consecutive Sequence](https://leetcode.com/problems/longest-consecutive-sequence/) (Medium)
- [Accounts Merge](https://leetcode.com/problems/accounts-merge/) (Medium)
- [Satisfiability of Equality Equations](https://leetcode.com/problems/satisfiability-of-equality-equations/) (Medium)
- [Most Stones Removed with Same Row or Column](https://leetcode.com/problems/most-stones-removed-with-same-row-or-column/) (Medium)
- [Smallest String With Swaps](https://leetcode.com/problems/smallest-string-with-swaps/) (Medium)

## Techniques

- path compression
- union by rank
- union by size
- cycle detection (return False)
- component counting

## Structures

- parent[] array
- rank[] / size[]
- set comprehension (roots)
- dict (dynamic nodes)

## Reference

Complexity: O(alpha(n)) per op -- effectively O(1)

```python
parent = list(range(n))
rank = [0] * n

def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x

def union(x, y):
    px, py = find(x), find(y)
    if px == py:
        return False
    if rank[px] < rank[py]:
        px, py = py, px
    parent[py] = px
    rank[px] += rank[px] == rank[py]
    return True
```

## Optimal

Complexity: O(alpha(n)) per op -- effectively O(1)

Full recursive path compression flattens the tree completely. Tracking size instead of rank enables counting component sizes. Track component count for 'number of islands' variants.

```python
# Full path compression (recursive, slightly cleaner)
class DSU:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n
        self.components = n

    def find(self, x):
        if self.parent[x] != x:
            self.parent[x] = self.find(self.parent[x])
        return self.parent[x]

    def union(self, x, y):
        px, py = self.find(x), self.find(y)
        if px == py:
            return False
        if self.size[px] < self.size[py]:
            px, py = py, px
        self.parent[py] = px
        self.size[px] += self.size[py]
        self.components -= 1
        return True
```
