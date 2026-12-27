---
id: 19
name: Trie (Prefix Tree)
tag: String
topics: trie
---

## Key problems

- [Implement Trie (Prefix Tree)](https://leetcode.com/problems/implement-trie-prefix-tree/) (Medium)
- [Word Search II](https://leetcode.com/problems/word-search-ii/) (Hard)
- [Design Add and Search Words Data Structure](https://leetcode.com/problems/design-add-and-search-words-data-structure/) (Medium)
- [Word Break](https://leetcode.com/problems/word-break/) (Medium)
- [Replace Words](https://leetcode.com/problems/replace-words/) (Medium)
- [Map Sum Pairs](https://leetcode.com/problems/map-sum-pairs/) (Medium)
- [Longest Word in Dictionary](https://leetcode.com/problems/longest-word-in-dictionary/) (Medium)
- [Search Suggestions System](https://leetcode.com/problems/search-suggestions-system/) (Medium)
- [Stream of Characters](https://leetcode.com/problems/stream-of-characters/) (Hard)

## Techniques

- prefix lookup
- wildcard DFS ('.' matching)
- backtracking + trie pruning
- word termination flag
- node deletion after match

## Structures

- dict-of-dicts (children)
- TrieNode class
- set() (word list)
- boolean end flag

## Reference

Complexity: O(m) per insert/search (m = word length)

```python
class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_end = False

class Trie:
    def __init__(self):
        self.root = TrieNode()

    def insert(self, word):
        node = self.root
        for c in word:
            if c not in node.children:
                node.children[c] = TrieNode()
            node = node.children[c]
        node.is_end = True

    def search(self, word):
        node = self.root
        for c in word:
            if c not in node.children:
                return False
            node = node.children[c]
        return node.is_end

    def startsWith(self, prefix):
        node = self.root
        for c in prefix:
            if c not in node.children:
                return False
            node = node.children[c]
        return True
```

## Optimal

Complexity: O(m) per op / Word Search II: O(m*n * 4^L)

defaultdict(Trie) is a one-liner trie. For Word Search II, store the full word at the leaf (no reconstruction), pop on find (dedup), and prune empty branches to shrink the trie as words are found.

```python
# defaultdict trie (fewer lines)
Trie = lambda: defaultdict(Trie)
trie = Trie()

def insert(word):
    node = trie
    for c in word:
        node = node[c]
    node['#'] = True  # end marker

# Word Search II: trie + backtracking with pruning
def findWords(board, words):
    trie = Trie()
    for w in words:
        node = trie
        for c in w:
            node = node[c]
        node['#'] = w  # store full word at leaf

    rows, cols = len(board), len(board[0])
    res = []

    def dfs(r, c, node):
        c_val = board[r][c]
        if c_val not in node:
            return
        nxt = node[c_val]
        if '#' in nxt:
            res.append(nxt.pop('#'))  # dedup + prune
        board[r][c] = '.'
        for dr, dc in [(0,1),(0,-1),(1,0),(-1,0)]:
            nr, nc = r+dr, c+dc
            if 0 <= nr < rows and 0 <= nc < cols and board[nr][nc] != '.':
                dfs(nr, nc, nxt)
        board[r][c] = c_val
        if not nxt:
            del node[c_val]  # prune empty branches

    for r in range(rows):
        for c in range(cols):
            dfs(r, c, trie)
    return res
```
