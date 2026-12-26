---
id: 9
name: Heap / Top-K
tag: Heap
topics: heap-priority-queue
---

## Key problems

- [Top K Frequent Elements](https://leetcode.com/problems/top-k-frequent-elements/) (Medium)
- [K Closest Points to Origin](https://leetcode.com/problems/k-closest-points-to-origin/) (Medium)
- [Merge K Sorted Lists](https://leetcode.com/problems/merge-k-sorted-lists/) (Hard)
- [Task Scheduler](https://leetcode.com/problems/task-scheduler/) (Medium)
- [Kth Largest Element in an Array](https://leetcode.com/problems/kth-largest-element-in-an-array/) (Medium)
- [Find Median from Data Stream](https://leetcode.com/problems/find-median-from-data-stream/) (Hard)
- [Reorganize String](https://leetcode.com/problems/reorganize-string/) (Medium)
- [Ugly Number II](https://leetcode.com/problems/ugly-number-ii/) (Medium)
- [Smallest Range Covering Elements from K Lists](https://leetcode.com/problems/smallest-range-covering-elements-from-k-lists/) (Hard)

## Techniques

- maintain size-k heap
- frequency counting
- bucket sort (O(n))
- quickselect (avg O(n))
- negate for max-heap

## Structures

- heapq
- Counter()
- tuple (-freq, val)
- bucket[] array

## Reference

Complexity: O(n log k) time, O(k) space

```python
# Top K
count = Counter(nums)
return heapq.nlargest(k, count, key=count.get)

# Running K smallest
heap = []
for val in stream:
    heapq.heappush(heap, val)
    if len(heap) > k:
        heapq.heappop(heap)
```

## Optimal

Complexity: O(n) time, O(n) space

Bucket sort beats heap for top-k frequency. Quickselect finds kth element in average O(n) vs O(n log n) sort or O(n log k) heap.

```python
# Bucket sort: O(n) for top-k frequent
def topKFrequent(nums, k):
    count = Counter(nums)
    buckets = [[] for _ in range(len(nums) + 1)]
    for num, freq in count.items():
        buckets[freq].append(num)
    res = []
    for i in range(len(buckets) - 1, -1, -1):
        res.extend(buckets[i])
        if len(res) >= k:
            return res[:k]

# Quickselect for kth largest: avg O(n)
import random
def quickselect(nums, k):
    pivot = random.choice(nums)
    lo = [x for x in nums if x < pivot]
    eq = [x for x in nums if x == pivot]
    hi = [x for x in nums if x > pivot]
    if k <= len(hi): return quickselect(hi, k)
    elif k <= len(hi) + len(eq): return pivot
    else: return quickselect(lo, k - len(hi) - len(eq))
```
