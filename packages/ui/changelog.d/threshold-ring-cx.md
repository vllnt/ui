---
type: Changed
---
- **ThresholdRing joins its classes with `cx`, so DataRing no longer bundles
  tailwind-merge** (#1273). DataRing alone drops from 21,055 B to 4,747 B
  minified (7,846 B to 2,148 B gzip), and ThresholdRing alone from 19,134 B to
  2,866 B. Behaviour note: a `className` is now joined after the ring's own
  `inline-block` instead of merged with it, and two conflicting classes in one
  `className` both stay. A class that sets `display` still wins when it comes
  later in Tailwind's stylesheet (`inline`, `flex`, `grid`, `hidden`); `block`
  comes earlier than `inline-block`, so pass `!block`. Every class a
  ThresholdRing or DataRing story renders is unchanged. The DataRing development
  warning for children that are not a `DataRingSeries` now counts them in the
  right number (`1 child that is not`, `2 children that are not`).
