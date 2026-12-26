---
id: 20
name: Palindrome Patterns
tag: String
---

## Key problems

- [Longest Palindromic Substring](https://leetcode.com/problems/longest-palindromic-substring/) (Medium)
- [Palindromic Substrings](https://leetcode.com/problems/palindromic-substrings/) (Medium)
- [Valid Palindrome II](https://leetcode.com/problems/valid-palindrome-ii/) (Easy)
- [Longest Palindrome](https://leetcode.com/problems/longest-palindrome/) (Easy)
- [Palindrome Partitioning](https://leetcode.com/problems/palindrome-partitioning/) (Medium)
- [Shortest Palindrome](https://leetcode.com/problems/shortest-palindrome/) (Hard)
- [Palindrome Pairs](https://leetcode.com/problems/palindrome-pairs/) (Hard)
- [Break a Palindrome](https://leetcode.com/problems/break-a-palindrome/) (Medium)
- [Longest Palindromic Subsequence](https://leetcode.com/problems/longest-palindromic-subsequence/) (Medium)

## Techniques

- expand from center
- two pointer inward check
- odd/even center handling
- skip one char (k-tolerance)
- frequency counting (build palindrome)

## Structures

- two index variables (l, r)
- Counter()
- string slicing
- dp[][] (interval DP)

## Reference

Complexity: O(n^2) time, O(1) space

```python
# Expand from center
def longestPalindrome(s):
    res = ""
    for i in range(len(s)):
        for l, r in [(i, i), (i, i+1)]:  # odd + even
            while l >= 0 and r < len(s) and s[l] == s[r]:
                if r - l + 1 > len(res):
                    res = s[l:r+1]
                l -= 1
                r += 1
    return res

# Count palindromic substrings
def countSubstrings(s):
    count = 0
    for i in range(len(s)):
        for l, r in [(i, i), (i, i+1)]:
            while l >= 0 and r < len(s) and s[l] == s[r]:
                count += 1
                l -= 1
                r += 1
    return count
```

## Optimal

Complexity: O(n) time (Manacher's), O(n) space

Manacher's uses previously computed palindromes to skip redundant comparisons. For building a palindrome from chars, just count pairs + at most one odd center.

```python
# Manacher's Algorithm: O(n) longest palindrome
def manacher(s):
    t = '#' + '#'.join(s) + '#'
    n = len(t)
    p = [0] * n
    c = r = 0
    for i in range(n):
        mirror = 2 * c - i
        if i < r:
            p[i] = min(r - i, p[mirror])
        while (i + p[i] + 1 < n and i - p[i] - 1 >= 0
               and t[i + p[i] + 1] == t[i - p[i] - 1]):
            p[i] += 1
        if i + p[i] > r:
            c, r = i, i + p[i]
    max_len = max(p)
    center = p.index(max_len)
    start = (center - max_len) // 2
    return s[start:start + max_len]

# Build longest palindrome from chars
def longestPalindromeBuild(s):
    counts = Counter(s)
    length = 0
    odd_found = False
    for cnt in counts.values():
        length += cnt // 2 * 2
        if cnt % 2 == 1:
            odd_found = True
    return length + (1 if odd_found else 0)
```
