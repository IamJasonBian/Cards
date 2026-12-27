---
id: 14
name: Dijkstra's Shortest Path
tag: Graph
topics: shortest-path
---

## Key problems

- [Network Delay Time](https://leetcode.com/problems/network-delay-time/) (Medium)
- [Cheapest Flights Within K Stops](https://leetcode.com/problems/cheapest-flights-within-k-stops/) (Medium)
- [Swim in Rising Water](https://leetcode.com/problems/swim-in-rising-water/) (Hard)
- [Path with Maximum Probability](https://leetcode.com/problems/path-with-maximum-probability/) (Medium)
- [Path With Minimum Effort](https://leetcode.com/problems/path-with-minimum-effort/) (Medium)
- [Minimum Obstacle Removal to Reach Corner](https://leetcode.com/problems/minimum-obstacle-removal-to-reach-corner/) (Hard)
- [Find the City With the Smallest Number of Neighbors at a Threshold Distance](https://leetcode.com/problems/find-the-city-with-the-smallest-number-of-neighbors-at-a-threshold-distance/) (Medium)
- [Minimum Cost to Make at Least One Valid Path in a Grid](https://leetcode.com/problems/minimum-cost-to-make-at-least-one-valid-path-in-a-grid/) (Hard)

## Techniques

- lazy deletion (skip stale)
- 0-1 BFS (binary weights)
- Bellman-Ford (k stops)
- modified weights (min-bottleneck)
- early termination

## Structures

- heapq (min-heap)
- deque (0-1 BFS)
- dist[] array
- adjacency list + weights

## Reference

Complexity: O((V + E) log V) time, O(V) space

```python
def dijkstra(graph, src, n):
    dist = [float('inf')] * n
    dist[src] = 0
    heap = [(0, src)]
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u]:
            continue
        for v, w in graph[u]:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                heapq.heappush(heap, (dist[v], v))
    return dist
```

## Optimal

Complexity: O(V + E) time, O(V) space

When edge weights are 0 or 1, use 0-1 BFS with a deque instead of Dijkstra's heap. O(V+E) vs O((V+E) log V). For k-stop limits, use Bellman-Ford (k relaxation rounds).

```python
# 0-1 BFS for binary-weight graphs: O(V + E)
def bfs_01(graph, src, n):
    dist = [float('inf')] * n
    dist[src] = 0
    dq = deque([src])
    while dq:
        u = dq.popleft()
        for v, w in graph[u]:  # w is 0 or 1
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                if w == 0:
                    dq.appendleft(v)
                else:
                    dq.append(v)
    return dist
```
