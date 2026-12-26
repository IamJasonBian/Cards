---
id: 5
name: Sliding Window
tag: Array
topics: sliding-window
---

## Key problems

- [Longest Substring Without Repeating Characters](https://leetcode.com/problems/longest-substring-without-repeating-characters/) (Medium)
- [Longest Repeating Character Replacement](https://leetcode.com/problems/longest-repeating-character-replacement/) (Medium)
- [Permutation in String](https://leetcode.com/problems/permutation-in-string/) (Medium)
- [Minimum Size Subarray Sum](https://leetcode.com/problems/minimum-size-subarray-sum/) (Medium)
- [Fruit Into Baskets](https://leetcode.com/problems/fruit-into-baskets/) (Medium)
- [Subarrays with K Different Integers](https://leetcode.com/problems/subarrays-with-k-different-integers/) (Hard)
- [Max Consecutive Ones III](https://leetcode.com/problems/max-consecutive-ones-iii/) (Medium)
- [Grumpy Bookstore Owner](https://leetcode.com/problems/grumpy-bookstore-owner/) (Medium)

## Techniques

- expand/shrink window
- constant-space index tracking
- last-seen index jump
- fixed-size window
- at most K distinct

## Structures

- defaultdict(int)
- Counter()
- dict() (last index)
- left/right pointers

## Reference

Complexity: O(n) time, O(k) space (k = charset size)

```python
l = 0
window = defaultdict(int)
res = 0
for r in range(len(s)):
    window[s[r]] += 1
    while not valid(window):
        window[s[l]] -= 1
        if window[s[l]] == 0:
            del window[s[l]]
        l += 1
    res = max(res, r - l + 1)
```

## Optimal

Complexity: O(n) time, O(k) space

Tracking last-seen index lets l jump directly past the duplicate instead of shrinking one step at a time. Fewer iterations on strings with repeated chars.

```python
# Jump-ahead: track last seen index to skip
def lengthOfLongestSubstring(s):
    last = {}
    l = res = 0
    for r, c in enumerate(s):
        if c in last and last[c] >= l:
            l = last[c] + 1
        last[c] = r
        res = max(res, r - l + 1)
    return res
```
