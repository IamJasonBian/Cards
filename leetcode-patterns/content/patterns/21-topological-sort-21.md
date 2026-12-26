---
id: 21
name: Topological Sort
tag: Graph
topics: topological-sort
---

## Key problems

- [Course Schedule](https://leetcode.com/problems/course-schedule/) (Medium)
- [Course Schedule II](https://leetcode.com/problems/course-schedule-ii/) (Medium)
- [Alien Dictionary](https://leetcode.com/problems/alien-dictionary/) (Hard)
- [Minimum Height Trees](https://leetcode.com/problems/minimum-height-trees/) (Medium)
- [Parallel Courses](https://leetcode.com/problems/parallel-courses/) (Medium)
- [Find All Possible Recipes from Given Supplies](https://leetcode.com/problems/find-all-possible-recipes-from-given-supplies/) (Medium)
- [Longest Increasing Path in a Matrix](https://leetcode.com/problems/longest-increasing-path-in-a-matrix/) (Hard)
- [Sequence Reconstruction](https://leetcode.com/problems/sequence-reconstruction/) (Medium)
- [Sort Items by Groups Respecting Dependencies](https://leetcode.com/problems/sort-items-by-groups-respecting-dependencies/) (Hard)
- [Loud and Rich](https://leetcode.com/problems/loud-and-rich/) (Medium)
- [Course Schedule IV](https://leetcode.com/problems/course-schedule-iv/) (Medium)

## Techniques

- Kahn's algorithm (BFS + indegree)
- DFS post-order + reverse
- cycle detection (impossible if not all visited)
- level-by-level BFS (parallel courses / min semesters)
- peel leaves inward (minimum height trees)

## Structures

- defaultdict(list) (adjacency list)
- indegree[] array
- deque (BFS queue)
- visited set / coloring (white-gray-black)

## Reference

Complexity: O(V + E) time, O(V + E) space

```python
# Kahn's algorithm (BFS)
from collections import deque, defaultdict
def topoSort(n, prereqs):
    graph = defaultdict(list)
    indegree = [0] * n
    for a, b in prereqs:
        graph[b].append(a)
        indegree[a] += 1
    q = deque(i for i in range(n) if indegree[i] == 0)
    order = []
    while q:
        node = q.popleft()
        order.append(node)
        for nei in graph[node]:
            indegree[nei] -= 1
            if indegree[nei] == 0:
                q.append(nei)
    return order if len(order) == n else []
```

## Optimal

Complexity: O(V + E) time, O(V + E) space

BFS (Kahn's) is iterative and gives level-order (useful for parallel scheduling). DFS post-order is recursive and detects cycles via 3-color marking. Both are O(V+E).

```python
# DFS-based topo sort with cycle detection
def topoSort(n, prereqs):
    graph = defaultdict(list)
    for a, b in prereqs:
        graph[b].append(a)
    # 0 = unvisited, 1 = in-stack, 2 = done
    state = [0] * n
    order = []
    def dfs(node):
        if state[node] == 1: return False  # cycle
        if state[node] == 2: return True
        state[node] = 1
        for nei in graph[node]:
            if not dfs(nei): return False
        state[node] = 2
        order.append(node)
        return True
    for i in range(n):
        if state[i] == 0:
            if not dfs(i): return []
    return order[::-1]
```
