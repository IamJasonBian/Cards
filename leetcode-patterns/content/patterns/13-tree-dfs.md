---
id: 13
name: Tree DFS
tag: Tree
topics: tree
---

## Key problems

- [Maximum Depth of Binary Tree](https://leetcode.com/problems/maximum-depth-of-binary-tree/) (Easy)
- [Diameter of Binary Tree](https://leetcode.com/problems/diameter-of-binary-tree/) (Easy)
- [Binary Tree Maximum Path Sum](https://leetcode.com/problems/binary-tree-maximum-path-sum/) (Hard)
- [Validate Binary Search Tree](https://leetcode.com/problems/validate-binary-search-tree/) (Medium)
- [Lowest Common Ancestor of a Binary Tree](https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-tree/) (Medium)
- [Kth Smallest Element in a BST](https://leetcode.com/problems/kth-smallest-element-in-a-bst/) (Medium)
- [Serialize and Deserialize Binary Tree](https://leetcode.com/problems/serialize-and-deserialize-binary-tree/) (Hard)
- [Construct Binary Tree from Preorder and Inorder Traversal](https://leetcode.com/problems/construct-binary-tree-from-preorder-and-inorder-traversal/) (Medium)
- [Invert Binary Tree](https://leetcode.com/problems/invert-binary-tree/) (Easy)

## Techniques

- postorder return value
- global state update (self.ans)
- boundary passing (min/max)
- Morris threading (O(1) space)
- inorder/preorder/postorder

## Structures

- recursion stack
- threaded pointers
- tuple return (val, depth)

## Reference

Complexity: O(n) time, O(h) space (h = height)

```python
def dfs(node):
    if not node:
        return 0
    left = dfs(node.left)
    right = dfs(node.right)
    self.ans = max(self.ans, left + right)
    return max(left, right) + 1
```

## Optimal

Complexity: O(n) time, O(1) space

Morris traversal threads the tree to eliminate the recursion stack. O(1) space inorder -- useful when you can't afford O(h) stack space (e.g., Validate BST, Kth Smallest).

```python
# Morris Traversal: O(1) space inorder
def inorder_morris(root):
    result = []
    curr = root
    while curr:
        if not curr.left:
            result.append(curr.val)
            curr = curr.right
        else:
            pred = curr.left
            while pred.right and pred.right != curr:
                pred = pred.right
            if not pred.right:
                pred.right = curr  # thread
                curr = curr.left
            else:
                pred.right = None  # unthread
                result.append(curr.val)
                curr = curr.right
    return result
```
