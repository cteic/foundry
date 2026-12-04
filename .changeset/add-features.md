---
'@cteic/features': major
---

Add `@cteic/features`: headless business logic shared by web and native apps, starting with an activity feed hook and its pure functions.

`useActivityFeed` carries a `'use client'` directive, so a Server Component can import `buildActivityFeed` from the root entry. `groupByDay` keeps one section per calendar day when a clock change makes the days interleave. `summariseTotals` throws a `RangeError` on a numeric amount that is not a safe integer.
