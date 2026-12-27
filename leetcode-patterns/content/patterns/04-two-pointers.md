---
id: 4
name: Two Pointers
tag: Array
topics: two-pointers
---

## Key problems

- [3Sum](https://leetcode.com/problems/3sum/) (Medium)
- [Container With Most Water](https://leetcode.com/problems/container-with-most-water/) (Medium)
- [Two Sum II - Input Array Is Sorted](https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/) (Medium)
- [Valid Palindrome](https://leetcode.com/problems/valid-palindrome/) (Easy)
- [Trapping Rain Water](https://leetcode.com/problems/trapping-rain-water/) (Hard)
- [4Sum](https://leetcode.com/problems/4sum/) (Medium)
- [Maximize Greatness of an Array](https://leetcode.com/problems/maximize-greatness-of-an-array/) (Medium)
- [Sort Colors](https://leetcode.com/problems/sort-colors/) (Medium)
- [Remove Duplicates from Sorted Array](https://leetcode.com/problems/remove-duplicates-from-sorted-array/) (Easy)
- [Boats to Save People](https://leetcode.com/problems/boats-to-save-people/) (Medium)
- [Merge Sorted Array](https://leetcode.com/problems/merge-sorted-array/) (Easy)
- [Squares of a Sorted Array](https://leetcode.com/problems/squares-of-a-sorted-array/) (Easy)

## Techniques

- opposite-end convergence
- skip duplicates
- early termination
- k-sum reduction
- sorted input required
- monotonically increasing/decreasing
- binary search on sorted half
- move min-bound pointer inward (bottleneck = shorter side)

## Structures

- sort()
- two index variables
- set() (dedup alt)
- left/right max arrays

## Reference

Complexity: pair sum: O(n) / 3Sum: O(n^2) time, O(n) space (dedup set)

```python
# Base move: converge from both ends
nums.sort()
l, r = 0, len(nums) - 1
while l < r:
    total = nums[l] + nums[r]
    if total == target:
        return [l, r]
    elif total < target:
        l += 1
    else:
        r -= 1

# 3Sum — same core per anchor i, set() to dedup triplets
def threeSum(nums):
    nums.sort()
    res = set()
    for i in range(len(nums) - 2):
        l, r = i + 1, len(nums) - 1
        while l < r:
            s = nums[i] + nums[l] + nums[r]
            if s == 0:
                res.add((nums[i], nums[l], nums[r]))
                l += 1; r -= 1
            elif s < 0: l += 1
            else: r -= 1
    return [list(t) for t in res]
```

## Optimal

Complexity: 3Sum: O(n^2) time, O(1) extra space

Same two-pointer core as Your Pattern above — but skipping duplicates at both loops and breaking early when nums[i] > 0 removes the dedup set and the redundant scans it papered over.

```python
# Same 3Sum, but skip duplicates inline — no dedup set
def threeSum(nums):
    nums.sort()
    res = []
    for i in range(len(nums) - 2):
        if i > 0 and nums[i] == nums[i-1]:
            continue
        if nums[i] > 0:
            break  # early termination
        l, r = i + 1, len(nums) - 1
        while l < r:
            s = nums[i] + nums[l] + nums[r]
            if s == 0:
                res.append([nums[i], nums[l], nums[r]])
                while l < r and nums[l] == nums[l+1]: l += 1
                while l < r and nums[r] == nums[r-1]: r -= 1
                l += 1; r -= 1
            elif s < 0: l += 1
            else: r -= 1
    return res
```
