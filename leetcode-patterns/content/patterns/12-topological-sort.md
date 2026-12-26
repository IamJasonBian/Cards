---
id: 12
name: Topological Sort
tag: Graph
topics: topological-sort
---

## Key problems

- [Course Schedule](https://leetcode.com/problems/course-schedule/) (Medium)
- [Course Schedule II](https://leetcode.com/problems/course-schedule-ii/) (Medium)
- [Alien Dictionary](https://leetcode.com/problems/alien-dictionary/) (Hard)
- [Sequence Reconstruction](https://leetcode.com/problems/sequence-reconstruction/) (Medium)
- [Minimum Semesters for Course Plan](https://leetcode.com/problems/parallel-courses/) (Medium)
- [Sort Items by Groups Respecting Dependencies](https://leetcode.com/problems/sort-items-by-groups-respecting-dependencies/) (Hard)
- [Find All Possible Recipes from Given Supplies](https://leetcode.com/problems/find-all-possible-recipes-from-given-supplies/) (Medium)
- [Longest Increasing Path in a Matrix](https://leetcode.com/problems/longest-increasing-path-in-a-matrix/) (Hard)

## Techniques

- Kahn's algorithm (BFS)
- DFS 3-color cycle detection
- dependency ordering
- post-order reversal

## Structures

- indegree[] array
- deque
- defaultdict(list)
- color[] (WHITE/GRAY/BLACK)

## Reference

Complexity: O(V + E) time, O(V + E) space

```python
indegree = [0] * n
graph = defaultdict(list)
for u, v in edges:
    graph[u].append(v)
    indegree[v] += 1

queue = deque(i for i in range(n) if indegree[i] == 0)
order = []
while queue:
    node = queue.popleft()
    order.append(node)
    for nei in graph[node]:
        indegree[nei] -= 1
        if indegree[nei] == 0:
            queue.append(nei)
return order if len(order) == n else []
```

## Optimal

Complexity: O(V + E) time, O(V + E) space

DFS topo sort builds the order in one pass, with GRAY hits flagging cycles mid-walk. Kahn's detects cycles too (order comes back short) — prefer DFS when you're already traversing (Alien Dictionary), Kahn's when you need level-by-level scheduling.

```python
# DFS-based topo sort with 3-color cycle detection
def topo_dfs(n, edges):
    graph = defaultdict(list)
    for u, v in edges:
        graph[u].append(v)
    WHITE, GRAY, BLACK = 0, 1, 2
    color = [WHITE] * n
    order = []

    def dfs(u):
        color[u] = GRAY
        for v in graph[u]:
            if color[v] == GRAY:
                return False  # cycle
            if color[v] == WHITE and not dfs(v):
                return False
        color[u] = BLACK
        order.append(u)
        return True

    if not all(dfs(i) for i in range(n) if color[i] == WHITE):
        return []
    return order[::-1]
```
