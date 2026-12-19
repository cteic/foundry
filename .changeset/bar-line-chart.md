---
'@cteic/charts': minor
---

Add `BarLineChart`: a count per day as bars, with its trailing mean as a line on the same zero-based axis.

- `@cteic/charts/core` exports `fillDailyCounts`, `trailingMean`, `bucketDailyCounts` and `summarizeDailyCounts`. A missing day counts as zero. A mean with less than a full window behind it is flagged and divided by the days it has.
- `bucket` adds the bars up by week or month and leaves the line a mean per day. An optional `target` draws a labelled dashed line.
- Each bar is a button: arrow keys move along the bars, Enter chooses one, and `onSelect` reports the first and last day it covers.
- `BarLineTable` gives the same bars as a table. `ChartMessage` is the loading, error and empty message that this chart and `SankeyChart` share.
