---
id: 7
name: Backtracking
tag: Recursion
topics: backtracking
---

## Key problems

- [Subsets](https://leetcode.com/problems/subsets/) (Medium)
- [Combination Sum](https://leetcode.com/problems/combination-sum/) (Medium)
- [Permutations](https://leetcode.com/problems/permutations/) (Medium)
- [Word Search](https://leetcode.com/problems/word-search/) (Medium)
- [N-Queens](https://leetcode.com/problems/n-queens/) (Hard)
- [Subsets II](https://leetcode.com/problems/subsets-ii/) (Medium)
- [Palindrome Partitioning](https://leetcode.com/problems/palindrome-partitioning/) (Medium)
- [Letter Combinations of a Phone Number](https://leetcode.com/problems/letter-combinations-of-a-phone-number/) (Medium)
- [Generate Parentheses](https://leetcode.com/problems/generate-parentheses/) (Medium)
- [Combination Sum II](https://leetcode.com/problems/combination-sum-ii/) (Medium)

## Techniques

- choose/explore/unchoose
- pruning with sort()
- start index (subsets)
- swap-based (permutations)
- bitmask enumeration

## Structures

- path[:] (copy)
- set() (seen)
- sorted input
- bitmask int

## Reference

Complexity: O(2^n) time, O(n) space

```python
def backtrack(start, path):
    result.append(path[:])
    for i in range(start, len(nums)):
        # if i > start and nums[i] == nums[i-1]: continue
        path.append(nums[i])
        backtrack(i + 1, path)
        path.pop()

result = []
backtrack(0, [])
```

## Optimal

Complexity: O(2^n) time -- same asymptotic, faster constant

Bitmask enumeration avoids recursion overhead for subsets. For Word Search, reverse the word if the last char is rarer -- dramatically prunes the search tree.

```python
# Bitmask enumeration: no recursion overhead
def subsets_bitmask(nums):
    n = len(nums)
    return [
        [nums[j] for j in range(n) if mask >> j & 1]
        for mask in range(1 << n)
    ]

# Prune early in Word Search
def exist(board, word):
    rows, cols = len(board), len(board[0])
    # Frequency prune: start from rarer end
    from collections import Counter
    freq = Counter(c for row in board for c in row)
    if any(word.count(c) > freq.get(c, 0) for c in set(word)):
        return False
    if freq[word[0]] > freq[word[-1]]:
        word = word[::-1]
    # ... then backtrack
```
