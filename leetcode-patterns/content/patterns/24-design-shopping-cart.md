---
id: 24
name: Design Shopping Cart
tag: OOD
---

## Key problems

- [Design Parking System](https://leetcode.com/problems/design-parking-system/) (Easy)
- [Design Underground System](https://leetcode.com/problems/design-underground-system/) (Medium)
- [Design Movie Rental System](https://leetcode.com/problems/design-movie-rental-system/) (Hard)

## Techniques

- Strategy (interchangeable discounts)
- Decorator (stack add-ons onto a line item)
- Observer (cart -> inventory/totals)
- Factory (build discount from a promo code)
- State (cart lifecycle)

## Structures

- Dict[str, LineItem] (sku -> item)
- List[Discount] (strategies)
- Enum CartState

## Reference

Complexity: add: O(1), total: O(I*D) items x discounts

```python
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from enum import Enum

@dataclass
class LineItem:
    sku: str
    name: str
    unit_price: float
    qty: int
    @property
    def subtotal(self): return self.unit_price * self.qty

# --- Strategy: each discount is a swappable pricing rule ---
class Discount(ABC):
    @abstractmethod
    def apply(self, items) -> float: ...   # returns amount OFF

class PercentOff(Discount):
    def __init__(self, pct): self.pct = pct
    def apply(self, items):
        return sum(i.subtotal for i in items) * self.pct / 100

class BuyOneGetOne(Discount):
    def __init__(self, sku): self.sku = sku
    def apply(self, items):
        for i in items:
            if i.sku == self.sku:
                return (i.qty // 2) * i.unit_price
        return 0.0

# --- Factory: turn an opaque promo code into the right Strategy ---
class DiscountFactory:
    @staticmethod
    def from_code(code):
        if code == "SAVE10":  return PercentOff(10)
        if code.startswith("BOGO:"): return BuyOneGetOne(code.split(":")[1])
        raise ValueError(f"Unknown code {code}")

class CartState(Enum):
    OPEN = "OPEN"; CHECKED_OUT = "CHECKED_OUT"; PAID = "PAID"

class ShoppingCart:
    def __init__(self):
        self._items = {}                 # sku -> LineItem
        self._discounts = []             # list[Discount]
        self._observers = []             # Observer fan-out
        self.state = CartState.OPEN

    def subscribe(self, fn): self._observers.append(fn)
    def _notify(self):
        for fn in self._observers: fn(self)

    def add(self, item: LineItem):
        if self.state != CartState.OPEN:
            raise ValueError("cart is locked")
        if item.sku in self._items:
            self._items[item.sku].qty += item.qty
        else:
            self._items[item.sku] = item
        self._notify()

    def apply_code(self, code):
        self._discounts.append(DiscountFactory.from_code(code))

    def total(self) -> float:
        items = list(self._items.values())
        gross = sum(i.subtotal for i in items)
        off = sum(d.apply(items) for d in self._discounts)
        return round(max(0.0, gross - off), 2)

    def checkout(self):
        if not self._items: raise ValueError("empty cart")
        self.state = CartState.CHECKED_OUT       # State transition
        self._notify()
        return self.total()
```

## Optimal

Complexity: decorated price: O(L) in #layers, O(1) per layer

Every HelloInterview pattern earns its place: Strategy makes discounts pluggable (PercentOff, BOGO) and total() just sums them; Factory hides which Strategy a promo code maps to; Decorator stacks gift-wrap/warranty add-ons without N*M item subclasses; Observer pushes cart changes to inventory/totals/analytics; State (OPEN->CHECKED_OUT->PAID) blocks mutation after checkout. Gotcha: clamp total at 0 so stacked discounts can't go negative, and apply discounts on the line-item list (BOGO needs qty), not a pre-summed number.

```python
# Decorator: layer optional add-ons (gift wrap, warranty) onto a
# single line item at runtime — no LineItem subclass explosion.
class PricedItem(ABC):
    @abstractmethod
    def price(self) -> float: ...
    @abstractmethod
    def label(self) -> str: ...

class BaseItem(PricedItem):
    def __init__(self, item): self.item = item
    def price(self): return self.item.subtotal
    def label(self): return self.item.name

class AddOn(PricedItem):                 # decorator base
    def __init__(self, wrapped): self.wrapped = wrapped

class GiftWrap(AddOn):
    def price(self): return self.wrapped.price() + 3.0
    def label(self): return self.wrapped.label() + " + gift wrap"

class Warranty(AddOn):
    def __init__(self, wrapped, pct=0.1):
        super().__init__(wrapped); self.pct = pct
    def price(self): return self.wrapped.price() * (1 + self.pct)
    def label(self): return self.wrapped.label() + " + warranty"

# usage: Warranty(GiftWrap(BaseItem(li)))  ->  stacks both, order-independent api
```
