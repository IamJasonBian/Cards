---
id: 23
name: Key-Value Logger (Rate Limiter)
tag: OOD
---

## Key problems

- [Logger Rate Limiter](https://leetcode.com/problems/logger-rate-limiter/) (Easy)
- [Design HashMap](https://leetcode.com/problems/design-hashmap/) (Easy)
- [Design Browser History](https://leetcode.com/problems/design-browser-history/) (Medium)

## Techniques

- Strategy (pluggable rate-limit policy)
- Observer (fan-out to log sinks)
- Facade (one log() entry point)
- last-seen timestamp map
- sliding window

## Structures

- Dict[str, int] (key -> last allowed ts)
- List[LogSink] (observers)
- RateLimitPolicy (strategy object)

## Reference

Complexity: log: O(S) where S = #sinks, O(1) per key lookup

```python
from abc import ABC, abstractmethod

# --- Strategy: swap the rate-limit rule without touching the logger ---
class RateLimitPolicy(ABC):
    @abstractmethod
    def allow(self, last_ts, now): ...

class FixedWindowPolicy(RateLimitPolicy):
    def __init__(self, window=10):
        self.window = window
    def allow(self, last_ts, now):
        return last_ts is None or now - last_ts >= self.window

# --- Observer: sinks react to each accepted log line ---
class LogSink(ABC):
    @abstractmethod
    def emit(self, key, value, ts): ...

class ConsoleSink(LogSink):
    def emit(self, key, value, ts):
        print(f"[{ts}] {key}={value}")

# --- Facade: callers only see log(); construction hidden ---
class KeyValueLogger:
    def __init__(self, policy=None):
        self.policy = policy or FixedWindowPolicy(10)
        self._last = {}          # key -> last accepted timestamp
        self._sinks = []         # observers

    def subscribe(self, sink):
        self._sinks.append(sink)

    def log(self, key, value, timestamp) -> bool:
        if not self.policy.allow(self._last.get(key), timestamp):
            return False         # throttled
        self._last[key] = timestamp
        for sink in self._sinks:
            sink.emit(key, value, timestamp)
        return True
```

## Optimal

Complexity: log: O(1) amortized (each ts enqueued/dequeued once)

Same Strategy/Observer/Facade shape as Your Pattern above — the upgrade is moving per-key state into the policy (allow(key, now) instead of allow(last_ts, now)), which lets one Strategy express dedupe (max_events=1) or N-per-window without touching the logger. Gotcha: rate-limit on the ACCEPT decision, not on emit — and use >= window (LC 359) so an event exactly `window` later is allowed.

```python
# Per-key sliding-window count instead of single last-ts:
# allow at most N events per window (not just dedupe).
# Stateful policies own their history, so the Strategy interface
# widens to allow(key, now) — the logger's _last map moves inside.
from collections import deque

class SlidingWindowPolicy(RateLimitPolicy):
    def __init__(self, window=10, max_events=3):
        self.window, self.max_events = window, max_events
        self._hits = {}                       # key -> deque[ts]

    def allow(self, key, now):
        dq = self._hits.setdefault(key, deque())
        while dq and dq[0] <= now - self.window:
            dq.popleft()                      # evict stale
        if len(dq) < self.max_events:
            dq.append(now)
            return True
        return False

# Logger just hands the policy the key — no _last dict of its own
class KeyValueLogger:
    def __init__(self, policy=None):
        self.policy = policy or SlidingWindowPolicy()
        self._sinks = []

    def subscribe(self, sink):
        self._sinks.append(sink)

    def log(self, key, value, timestamp) -> bool:
        if not self.policy.allow(key, timestamp):
            return False                      # throttled
        for sink in self._sinks:
            sink.emit(key, value, timestamp)
        return True
```
