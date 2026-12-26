---
id: 15
name: Linked List Patterns
tag: Linked List
topics: linked-list
---

## Key problems

- [Reorder List](https://leetcode.com/problems/reorder-list/) (Medium)
- [Linked List Cycle](https://leetcode.com/problems/linked-list-cycle/) (Easy)
- [Find the Duplicate Number](https://leetcode.com/problems/find-the-duplicate-number/) (Medium)
- [Reverse Linked List](https://leetcode.com/problems/reverse-linked-list/) (Easy)
- [Merge Two Sorted Lists](https://leetcode.com/problems/merge-two-sorted-lists/) (Easy)
- [Remove Nth Node From End of List](https://leetcode.com/problems/remove-nth-node-from-end-of-list/) (Medium)
- [Add Two Numbers](https://leetcode.com/problems/add-two-numbers/) (Medium)
- [Reverse Nodes in k-Group](https://leetcode.com/problems/reverse-nodes-in-k-group/) (Hard)
- [LRU Cache](https://leetcode.com/problems/lru-cache/) (Medium)

## Techniques

- slow/fast pointer (find middle)
- reverse in-place
- dummy node (avoid edge cases)
- reverse in k-groups
- merge two sorted lists

## Structures

- ListNode
- prev/curr/nxt pointers
- dummy ListNode(0)

## Reference

Complexity: O(n) time, O(1) space

```python
# Find middle (slow/fast)
slow = fast = head
while fast and fast.next:
    slow = slow.next
    fast = fast.next.next

# Reverse
prev = None
curr = head
while curr:
    nxt = curr.next
    curr.next = prev
    prev = curr
    curr = nxt
return prev
```

## Optimal

Complexity: O(n) time, O(1) space

Dummy node eliminates head edge cases. The reverse-k-group pattern generalizes to all linked list reversal problems -- reorder list is just reverse-2nd-half + merge.

```python
# Reverse K-group (generalized pattern)
def reverseKGroup(head, k):
    dummy = ListNode(0, head)
    prev_group = dummy
    while True:
        kth = prev_group
        for _ in range(k):
            kth = kth.next
            if not kth:
                return dummy.next
        next_group = kth.next
        prev, curr = next_group, prev_group.next
        for _ in range(k):
            nxt = curr.next
            curr.next = prev
            prev = curr
            curr = nxt
        tmp = prev_group.next
        prev_group.next = kth
        prev_group = tmp
```
