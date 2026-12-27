---
id: 18
name: Anagram / Frequency Counting
tag: String
topics: hash-table
---

## Key problems

- [Group Anagrams](https://leetcode.com/problems/group-anagrams/) (Medium)
- [Valid Anagram](https://leetcode.com/problems/valid-anagram/) (Easy)
- [Find All Anagrams in a String](https://leetcode.com/problems/find-all-anagrams-in-a-string/) (Medium)
- [Minimum Window Substring](https://leetcode.com/problems/minimum-window-substring/) (Hard)
- [Top K Frequent Words](https://leetcode.com/problems/top-k-frequent-words/) (Medium)
- [First Unique Character in a String](https://leetcode.com/problems/first-unique-character-in-a-string/) (Easy)
- [Sort Characters By Frequency](https://leetcode.com/problems/sort-characters-by-frequency/) (Medium)
- [Ransom Note](https://leetcode.com/problems/ransom-note/) (Easy)
- [Custom Sort String](https://leetcode.com/problems/custom-sort-string/) (Medium)

## Techniques

- sorted key grouping
- frequency array (26-slot)
- sliding window + counter match
- counter diff tracking
- tuple as dict key

## Structures

- Counter()
- defaultdict(list)
- sorted()
- "".join(sorted(word))
- freq[26] array
- tuple(sorted(s))

## Reference

Complexity: O(n * k log k) grouping / O(n) sliding window

```python
# Group Anagrams
def groupAnagrams(strs):
    groups = defaultdict(list)
    for s in strs:
        key = tuple(sorted(s))
        groups[key].append(s)
    return list(groups.values())

# Find All Anagrams (sliding window)
def findAnagrams(s, p):
    if len(p) > len(s):
        return []
    p_count = Counter(p)
    window = Counter(s[:len(p)])
    res = []
    if window == p_count:
        res.append(0)
    for i in range(len(p), len(s)):
        window[s[i]] += 1
        window[s[i - len(p)]] -= 1
        if window[s[i - len(p)]] == 0:
            del window[s[i - len(p)]]
        if window == p_count:
            res.append(i - len(p) + 1)
    return res
```

## Optimal

Complexity: O(n * k) grouping / O(n) min window

Frequency tuple key avoids O(k log k) sorting per string. For min window, track 'missing' count instead of comparing two Counter objects each step.

```python
# O(n * k) grouping with frequency tuple key
def groupAnagrams(strs):
    groups = defaultdict(list)
    for s in strs:
        count = [0] * 26
        for c in s:
            count[ord(c) - ord('a')] += 1
        groups[tuple(count)].append(s)
    return list(groups.values())

# Minimum Window Substring with counter diff
def minWindow(s, t):
    need = Counter(t)
    missing = len(t)
    l = start = 0
    min_len = float('inf')
    for r, c in enumerate(s):
        if need[c] > 0:
            missing -= 1
        need[c] -= 1
        while missing == 0:
            if r - l + 1 < min_len:
                min_len = r - l + 1
                start = l
            need[s[l]] += 1
            if need[s[l]] > 0:
                missing += 1
            l += 1
    return "" if min_len == float('inf') else s[start:start + min_len]
```
