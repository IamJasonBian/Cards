---
id: 3
name: 1-D Dynamic Programming
tag: DP
topics: dynamic-programming
---

## Key problems

- [House Robber](https://leetcode.com/problems/house-robber/) (Medium)
- [Coin Change](https://leetcode.com/problems/coin-change/) (Medium)
- [Climbing Stairs](https://leetcode.com/problems/climbing-stairs/) (Easy)
- [Longest Increasing Subsequence](https://leetcode.com/problems/longest-increasing-subsequence/) (Medium)
- [Decode Ways](https://leetcode.com/problems/decode-ways/) (Medium)
- [Word Break](https://leetcode.com/problems/word-break/) (Medium)
- [Maximum Subarray](https://leetcode.com/problems/maximum-subarray/) (Medium)
- [Jump Game](https://leetcode.com/problems/jump-game/) (Medium)
- [Partition Equal Subset Sum](https://leetcode.com/problems/partition-equal-subset-sum/) (Medium)

## Techniques

- bottom-up tabulation
- top-down memoization
- rolling variables (O(1) space)
- state compression
- patience sort

## Structures

- dp[] array
- @cache / @lru_cache
- bisect_left
- prefix sum[]

## Reference

Complexity: O(n) time, O(n) space

```python
# Bottom-up
dp = [0] * (n + 1)
dp[1] = nums[0]
for i in range(2, n + 1):
    dp[i] = max(dp[i-1], dp[i-2] + nums[i-1])

# Top-down
@cache
def solve(i):
    if i < 0:
        return 0
    return max(solve(i-1), solve(i-2) + nums[i])
```

## Optimal

Complexity: O(n) time, O(1) space / LIS: O(n log n)

Rolling two variables eliminates the dp array. For LIS, patience sort with bisect beats the O(n^2) DP.

```python
# Space-optimized: O(1) space
prev2, prev1 = 0, 0
for num in nums:
    prev2, prev1 = prev1, max(prev1, prev2 + num)
return prev1

# LIS in O(n log n) with patience sort
from bisect import bisect_left
def lis(nums):
    tails = []
    for num in nums:
        i = bisect_left(tails, num)
        if i == len(tails):
            tails.append(num)
        else:
            tails[i] = num
    return len(tails)
```
