---
id: 25
name: Temporal Key-Value Store (Mock)
tag: OOD
---

## Key problems

- [Time Based Key-Value Store](https://leetcode.com/problems/time-based-key-value-store/) (Medium)
- [Snapshot Array](https://leetcode.com/problems/snapshot-array/) (Medium)
- [My Calendar I](https://leetcode.com/problems/my-calendar-i/) (Medium)

## Techniques

- binary search on (timestamp, seq)
- tombstones for delete
- global sequence # for same-ts tie-break
- Command journal for restore
- Memento / point-in-time recovery

## Structures

- Dict[str, list[(ts, seq, value|None)]] sorted
- global seq counter
- bisect

## Reference

Complexity: get: O(log n), set/delete: O(n) insort, restore: O(K + total_dropped)

```python
import bisect

# MOCK: temporal config store. Timestamps are NON-MONOTONIC — reads and
# writes arrive out of order. Same timestamp? last-invoked wins, so every
# event carries a global seq number to break ties. value=None is a tombstone.
class TemporalKVStore:
    def __init__(self):
        self.store = {}          # key -> sorted list of (ts, seq, value|None)
        self._seq = 0

    def _tick(self):
        self._seq += 1
        return self._seq

    def _latest(self, key, timestamp):
        events = self.store.get(key)
        if not events:
            return None
        # rightmost event with ts <= timestamp (ties broken by higher seq,
        # since the list is sorted ascending by (ts, seq))
        i = bisect.bisect_right(events, (timestamp, float('inf'), None)) - 1
        return events[i] if i >= 0 else None

    def get(self, key, timestamp):
        ev = self._latest(key, timestamp)
        return ev[2] if ev else None          # None if missing OR tombstoned

    def set(self, key, value, timestamp):
        bisect.insort(self.store.setdefault(key, []),
                      (timestamp, self._tick(), value))

    def delete(self, key, timestamp) -> bool:
        ev = self._latest(key, timestamp)     # state as of ts, before delete
        existed = ev is not None and ev[2] is not None
        bisect.insort(self.store.setdefault(key, []),
                      (timestamp, self._tick(), None))   # tombstone
        return existed

    def restore(self, timestamp):
        # drop every event with ts > timestamp, on every key — as if those
        # operations were never invoked. Events AT timestamp are kept.
        for events in self.store.values():
            cut = bisect.bisect_right(events, (timestamp, float('inf'), None))
            del events[cut:]
```

## Optimal

Complexity: restore: O(R log n) where R = commands after t (vs O(all keys))

Mock interview problem (~75 min). Three subtleties drive the design: (1) timestamps are non-monotonic, so writes need binary-search insertion, not append; (2) same-timestamp ties resolve by invocation order, so every event carries a monotonic seq — read/get sees writes at its own ts; (3) delete is a TOMBSTONE (value=None), and returns True only if an active value existed as of that ts. restore is the Memento/point-in-time-recovery pattern: drop events with ts > target. Gotchas: don't physically erase on delete (a later restore or earlier read still needs history), and keep events AT the restore timestamp.

```python
# Restore via a Command journal (undo log): record every mutation in
# invocation order; restore(t) replays-by-removing only the tail it touched
# instead of scanning every key. Per-key dict still answers get() in O(log n).
import bisect

class TemporalKVStore:
    def __init__(self):
        self.store = {}          # key -> sorted [(ts, seq, value|None)]
        self.journal = []        # [(ts, seq, key, value)] in invocation order
        self._seq = 0

    def _apply(self, key, value, timestamp):
        self._seq += 1
        ev = (timestamp, self._seq, value)
        bisect.insort(self.store.setdefault(key, []), ev)
        self.journal.append((timestamp, self._seq, key, value))

    def get(self, key, timestamp):
        evs = self.store.get(key)
        if not evs: return None
        i = bisect.bisect_right(evs, (timestamp, float('inf'), None)) - 1
        return evs[i][2] if i >= 0 else None

    def set(self, key, value, timestamp):
        self._apply(key, value, timestamp)

    def delete(self, key, timestamp) -> bool:
        existed = self.get(key, timestamp) is not None
        self._apply(key, None, timestamp)
        return existed

    def restore(self, timestamp):
        keep = []
        for ts, seq, key, value in self.journal:
            if ts > timestamp:                 # undo this command
                evs = self.store[key]
                idx = bisect.bisect_left(evs, (ts, seq, value))
                if idx < len(evs) and evs[idx][:2] == (ts, seq):
                    evs.pop(idx)
            else:
                keep.append((ts, seq, key, value))
        self.journal = keep
```
