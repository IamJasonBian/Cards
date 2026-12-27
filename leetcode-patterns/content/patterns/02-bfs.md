---
id: 2
name: BFS
tag: Graph
topics: breadth-first-search
---

## Key problems

- [Rotting Oranges](https://leetcode.com/problems/rotting-oranges/) (Medium)
- [01 Matrix](https://leetcode.com/problems/01-matrix/) (Medium)
- [Word Ladder](https://leetcode.com/problems/word-ladder/) (Hard)
- [Binary Tree Level Order Traversal](https://leetcode.com/problems/binary-tree-level-order-traversal/) (Medium)
- [Open the Lock](https://leetcode.com/problems/open-the-lock/) (Medium)
- [Nearest Exit from Entrance in Maze](https://leetcode.com/problems/nearest-exit-from-entrance-in-maze/) (Medium)
- [Shortest Path in Binary Matrix](https://leetcode.com/problems/shortest-path-in-binary-matrix/) (Medium)
- [Bus Routes](https://leetcode.com/problems/bus-routes/) (Hard)
- [Snakes and Ladders](https://leetcode.com/problems/snakes-and-ladders/) (Medium)

## Techniques

- level-order traversal
- multi-source BFS
- bidirectional search
- shortest unweighted path
- visit before enqueue

## Structures

- deque
- set()
- dict()
- level counter

## Reference

Complexity: O(V + E) time, O(V) space

```python
def bfs(graph, start):
    queue = deque([start])
    visited = {start}
    level = 0
    while queue:
        for _ in range(len(queue)):
            node = queue.popleft()
            for nei in graph[node]:
                if nei not in visited:
                    visited.add(nei)
                    queue.append(nei)
        level += 1
    return level
```

## Optimal

Complexity: O(V + E) worst case -- explores O(b^(d/2)) vs O(b^d) nodes

Bidirectional BFS meets in the middle, reducing explored nodes from O(b^d) to O(b^(d/2)). Always expand the smaller frontier.

```python
def bfs_bidirectional(begin, end, word_list):
    words = set(word_list)
    if end not in words:
        return 0
    front, back = {begin}, {end}
    visited = {begin, end}
    steps = 1
    while front and back:
        if len(front) > len(back):
            front, back = back, front
        nxt = set()
        for word in front:
            for i in range(len(word)):
                for c in 'abcdefghijklmnopqrstuvwxyz':
                    w = word[:i] + c + word[i+1:]
                    if w in back:
                        return steps + 1
                    if w in words and w not in visited:
                        visited.add(w)
                        nxt.add(w)
        front = nxt
        steps += 1
    return 0
```
