---
id: 11
name: 2-D Dynamic Programming
tag: DP
topics: dynamic-programming
---

## Key problems

- [Unique Paths](https://leetcode.com/problems/unique-paths/) (Medium)
- [Longest Common Subsequence](https://leetcode.com/problems/longest-common-subsequence/) (Medium)
- [Edit Distance](https://leetcode.com/problems/edit-distance/) (Medium)
- [Coin Change II](https://leetcode.com/problems/coin-change-ii/) (Medium)
- [Minimum Path Sum](https://leetcode.com/problems/minimum-path-sum/) (Medium)
- [Interleaving String](https://leetcode.com/problems/interleaving-string/) (Medium)
- [Distinct Subsequences](https://leetcode.com/problems/distinct-subsequences/) (Hard)
- [Target Sum](https://leetcode.com/problems/target-sum/) (Medium)
- [Regular Expression Matching](https://leetcode.com/problems/regular-expression-matching/) (Hard)

## Techniques

- rolling single row (space opt)
- diagonal prev variable
- iterate shorter dimension
- knapsack reduction
- min/max/count transitions

## Structures

- 2D dp[][] grid
- 1D dp[] + prev
- string indices

## Reference

Complexity: O(m * n) time, O(m * n) space

```python
dp = [[0] * (n + 1) for _ in range(m + 1)]
for i in range(1, m + 1):
    for j in range(1, n + 1):
        if match(i, j):
            dp[i][j] = dp[i-1][j-1] + 1
        else:
            dp[i][j] = max(dp[i-1][j], dp[i][j-1])
```

## Optimal

Complexity: O(m * n) time, O(min(m, n)) space

Roll the 2D grid into a single row, tracking the diagonal (prev) manually. Always iterate over the longer string as outer loop to minimize the dp array size.

```python
# Space-optimized: single row + prev variable
def lcs(text1, text2):
    if len(text1) < len(text2):
        text1, text2 = text2, text1  # iterate over shorter
    dp = [0] * (len(text2) + 1)
    for c1 in text1:
        prev = 0
        for j, c2 in enumerate(text2, 1):
            tmp = dp[j]
            dp[j] = prev + 1 if c1 == c2 else max(dp[j], dp[j-1])
            prev = tmp
    return dp[-1]
```
