---
id: 8
name: Monotonic Stack
tag: Stack
topics: monotonic-stack
---

## Key problems

- [Daily Temperatures](https://leetcode.com/problems/daily-temperatures/) (Medium)
- [Next Greater Element I](https://leetcode.com/problems/next-greater-element-i/) (Easy)
- [Largest Rectangle in Histogram](https://leetcode.com/problems/largest-rectangle-in-histogram/) (Hard)
- [Online Stock Span](https://leetcode.com/problems/online-stock-span/) (Medium)
- [Maximal Rectangle](https://leetcode.com/problems/maximal-rectangle/) (Hard)
- [Remove K Digits](https://leetcode.com/problems/remove-k-digits/) (Medium)
- [Sum of Subarray Minimums](https://leetcode.com/problems/sum-of-subarray-minimums/) (Medium)
- [Trapping Rain Water](https://leetcode.com/problems/trapping-rain-water/) (Hard)

## Techniques

- next greater/smaller element
- span calculation
- sentinel trick (avoid edge cases)
- index-based popping
- area under histogram

## Structures

- stack (list)
- index array
- sentinel values [0]+arr+[0]

## Reference

Complexity: O(n) time, O(n) space

```python
stack = []  # indices
res = [0] * len(nums)
for i, num in enumerate(nums):
    while stack and nums[stack[-1]] < num:
        j = stack.pop()
        res[j] = i - j
    stack.append(i)
```

## Optimal

Complexity: O(n) time, O(n) space

Adding sentinel values (0 at both ends) eliminates all edge-case handling for empty stack and remaining elements. Cleaner and fewer branches.

```python
# Largest Rectangle: sentinel trick avoids edge cases
def largestRectangleArea(heights):
    heights = [0] + heights + [0]  # sentinels
    stack = [0]
    max_area = 0
    for i in range(1, len(heights)):
        while heights[i] < heights[stack[-1]]:
            h = heights[stack.pop()]
            w = i - stack[-1] - 1
            max_area = max(max_area, h * w)
        stack.append(i)
    return max_area
```
