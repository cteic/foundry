# @cteic/features

## 1.0.0

### Major Changes

- 3ea30bb: Add `@cteic/features`: headless business logic shared by web and native apps, starting with an activity feed hook and its pure functions.

  `useActivityFeed` carries a `'use client'` directive, so a Server Component can import `buildActivityFeed` from the root entry. `groupByDay` keeps one section per calendar day when a clock change makes the days interleave. `summariseTotals` throws a `RangeError` on a numeric amount that is not a safe integer.

### Patch Changes

- Updated dependencies [2a69c6e]
  - @cteic/utils@1.0.0
