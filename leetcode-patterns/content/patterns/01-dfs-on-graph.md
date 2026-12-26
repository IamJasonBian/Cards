---
id: 1
name: DFS on Graph
tag: Graph
topics: depth-first-search
---

## Key problems

- [Number of Islands](https://leetcode.com/problems/number-of-islands/) (Medium)
- [Clone Graph](https://leetcode.com/problems/clone-graph/) (Medium)
- [Course Schedule](https://leetcode.com/problems/course-schedule/) (Medium)
- [Pacific Atlantic Water Flow](https://leetcode.com/problems/pacific-atlantic-water-flow/) (Medium)
- [All Paths From Source to Target](https://leetcode.com/problems/all-paths-from-source-to-target/) (Medium)
- [Keys and Rooms](https://leetcode.com/problems/keys-and-rooms/) (Medium)
- [Evaluate Division](https://leetcode.com/problems/evaluate-division/) (Medium)
- [Reconstruct Itinerary](https://leetcode.com/problems/reconstruct-itinerary/) (Hard)
- [Loud and Rich](https://leetcode.com/problems/loud-and-rich/) (Medium)

## Techniques

- recursive traversal
- iterative traversal
- connected components
- cycle detection
- path tracking

## Structures

- set()
- defaultdict(list)
- stack (iterative)
- visited array

## Reference

Complexity: O(V + E) time, O(V) space

```python
def dfs(graph, node, visited):
    if node in visited:
        return
    visited.add(node)
    for nei in graph[node]:
        dfs(graph, nei, visited)

# Setup
graph = defaultdict(list)
for u, v in edges:
    graph[u].append(v)
    graph[v].append(u)
visited = set()
dfs(graph, start, visited)
```

## Optimal

Complexity: O(V + E) time, O(V) space

Iterative DFS avoids Python's ~1000-frame recursion limit. Check membership before recursing instead of at entry to reduce call overhead.

```python
def dfs(graph, node, visited):
    visited.add(node)
    for nei in graph[node]:
        if nei not in visited:
            dfs(graph, nei, visited)

# Iterative DFS avoids stack overflow on deep graphs
def dfs_iterative(graph, start):
    stack, visited = [start], set()
    while stack:
        node = stack.pop()
        if node in visited:
            continue
        visited.add(node)
        stack.extend(graph[node])
    return visited
```
