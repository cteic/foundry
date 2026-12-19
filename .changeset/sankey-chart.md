---
'@cteic/charts': minor
---

Add `SankeyChart`: weighted flows between nodes in columns.

- `@cteic/charts/core` exports `layoutSankey`, which places nodes and returns each ribbon as an SVG path on one shared scale, plus `traceSankeyPath`, `readSankeyMark`, `layoutSankeyLabels`, `fitSankeyLabel` and `formatShare`.
- `SankeyChart` makes every node and ribbon a button. Pointing at one or focusing it lights the whole route through it. The chart reads out its count, what it is a share of, and the percentage. A click or Enter chooses it and calls `onSelect`.
- `SankeyTable` gives the same flows as a table. The chart includes it for screen readers and shows it with `table="visible"`.
- Loading, error and empty states show a message in place of the drawing. A long label is shortened and its count is not.
