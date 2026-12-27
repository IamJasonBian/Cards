---
id: 16
name: Grid DFS / BFS (Matrix Traversal)
tag: Matrix
topics: matrix
---

## Key problems

- [Number of Islands](https://leetcode.com/problems/number-of-islands/) (Medium)
- [Max Area of Island](https://leetcode.com/problems/max-area-of-island/) (Medium)
- [Surrounded Regions](https://leetcode.com/problems/surrounded-regions/) (Medium)
- [Flood Fill](https://leetcode.com/problems/flood-fill/) (Easy)
- [Shortest Path in Binary Matrix](https://leetcode.com/problems/shortest-path-in-binary-matrix/) (Medium)
- [01 Matrix](https://leetcode.com/problems/01-matrix/) (Medium)
- [Pacific Atlantic Water Flow](https://leetcode.com/problems/pacific-atlantic-water-flow/) (Medium)
- [Rotting Oranges](https://leetcode.com/problems/rotting-oranges/) (Medium)
- [Word Search](https://leetcode.com/problems/word-search/) (Medium)
- [Nearest Exit from Entrance in Maze](https://leetcode.com/problems/nearest-exit-from-entrance-in-maze/) (Medium)

## Techniques

- in-place marking (no visited set)
- 4-directional traversal
- 8-directional traversal
- boundary-first DFS
- BFS shortest path
- connected components

## Structures

- directions[] array
- set() (visited)
- deque (BFS)
- grid mutation (mark '#')
- (r,c) tuple keys

## Reference

Complexity: O(m * n) time, O(m * n) space

```python
def numIslands(grid):
    rows, cols = len(grid), len(grid[0])
    visited = set()
    count = 0

    def dfs(r, c):
        if (r < 0 or r >= rows or c < 0 or c >= cols
                or grid[r][c] == '0' or (r, c) in visited):
            return
        visited.add((r, c))
        for dr, dc in [(0,1),(0,-1),(1,0),(-1,0)]:
            dfs(r + dr, c + dc)

    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == '1' and (r, c) not in visited:
                dfs(r, c)
                count += 1
    return count
```

## Optimal

Complexity: O(m * n) time, O(min(m, n)) space for DFS stack

Mark cells in-place ('1' -> '#') to eliminate the visited set entirely. For shortest path problems, use BFS with distance tracking. 8-directional for binary matrix.

```python
# In-place marking: no visited set needed
def numIslands(grid):
    rows, cols = len(grid), len(grid[0])
    count = 0

    def dfs(r, c):
        if r < 0 or r >= rows or c < 0 or c >= cols or grid[r][c] != '1':
            return
        grid[r][c] = '#'  # mark visited in-place
        dfs(r+1, c); dfs(r-1, c); dfs(r, c+1); dfs(r, c-1)

    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == '1':
                dfs(r, c)
                count += 1
    return count

# BFS for shortest path (8-directional)
def shortestPathBinaryMatrix(grid):
    n = len(grid)
    if grid[0][0] or grid[n-1][n-1]:
        return -1
    q = deque([(0, 0, 1)])
    grid[0][0] = 1
    for r, c, dist in q:
        if r == n-1 and c == n-1:
            return dist
        for dr in [-1, 0, 1]:
            for dc in [-1, 0, 1]:
                nr, nc = r+dr, c+dc
                if 0 <= nr < n and 0 <= nc < n and not grid[nr][nc]:
                    grid[nr][nc] = 1
                    q.append((nr, nc, dist+1))
    return -1
```
