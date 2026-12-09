# @cteic/features

## 1.1.0

### Minor Changes

- 07e5978: Add the `@cteic/features/sky` and `@cteic/features/met-eireann` subpaths, and a `useSky` hook in the root entry.

  `sky` works out the sun's position, the six sky phases, sunrise and sunset, sun height and the moon phase for any latitude and longitude. `met-eireann` parses Met Éireann's point forecast and its weather warnings (RSS and CAP), and adds Fetch API handlers that serve them as JSON with a shared edge cache. Neither subpath imports React, so a site without React can use them. React is now an optional peer dependency.

## 1.0.0

### Major Changes

- 3ea30bb: Add `@cteic/features`: headless business logic shared by web and native apps, starting with an activity feed hook and its pure functions.

  `useActivityFeed` carries a `'use client'` directive, so a Server Component can import `buildActivityFeed` from the root entry. `groupByDay` keeps one section per calendar day when a clock change makes the days interleave. `summariseTotals` throws a `RangeError` on a numeric amount that is not a safe integer.

### Patch Changes

- Updated dependencies [2a69c6e]
  - @cteic/utils@1.0.0
