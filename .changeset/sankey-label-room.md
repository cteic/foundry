---
'@cteic/charts': patch
---

Fix two faults in `SankeyChart` that a browser run showed.

- A long label ran past the edge of the chart, or over the next column. Each label is now cut to the room beside its node. Its count is still printed in full.
- The count beside a label had a contrast of 4.31 to 1 on a light page. It is now above 4.5 to 1.
