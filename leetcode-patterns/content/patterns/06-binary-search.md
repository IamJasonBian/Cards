---
id: 6
name: Binary Search
tag: Search
topics: binary-search
---

## Key problems

- [Koko Eating Bananas](https://leetcode.com/problems/koko-eating-bananas/) (Medium)
- [Search in Rotated Sorted Array](https://leetcode.com/problems/search-in-rotated-sorted-array/) (Medium)
- [Find Minimum in Rotated Sorted Array](https://leetcode.com/problems/find-minimum-in-rotated-sorted-array/) (Medium)
- [Search a 2D Matrix](https://leetcode.com/problems/search-a-2d-matrix/) (Medium)
- [Median of Two Sorted Arrays](https://leetcode.com/problems/median-of-two-sorted-arrays/) (Hard)
- [Split Array Largest Sum](https://leetcode.com/problems/split-array-largest-sum/) (Hard)
- [Capacity To Ship Packages Within D Days](https://leetcode.com/problems/capacity-to-ship-packages-within-d-days/) (Medium)
- [Find Peak Element](https://leetcode.com/problems/find-peak-element/) (Medium)

## Techniques

- search on answer space
- lower/upper bound
- rotated array halving
- condition function
- ceiling division trick

## Structures

- bisect_left / bisect_right
- lo/hi/mid indices
- sorted array

## Reference

Complexity: O(log n) time, O(1) space

```python
lo, hi = min_val, max_val
while lo < hi:
    mid = (lo + hi) // 2
    if condition(mid):
        hi = mid
    else:
        lo = mid + 1
return lo
```

## Optimal

Complexity: O(log n) time, O(1) space

Use stdlib bisect (C-level speed) for sorted array lookups. For search-on-answer, use ceiling division (p + mid - 1) // mid instead of math.ceil to avoid float overhead.

```python
# bisect from stdlib is faster (C implementation)
from bisect import bisect_left, bisect_right

# Find insertion point
i = bisect_left(arr, target)
found = i < len(arr) and arr[i] == target

# Search on answer space with ceiling division
def minEatingSpeed(piles, h):
    lo, hi = 1, max(piles)
    while lo < hi:
        mid = (lo + hi) // 2
        if sum((p + mid - 1) // mid for p in piles) <= h:
            hi = mid
        else:
            lo = mid + 1
    return lo
```
