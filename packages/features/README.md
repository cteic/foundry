# @cteic/features

Business logic for product features, shared by web (Next.js, Astro) and native (Expo) apps. It holds no UI. Each feature is a set of pure functions plus a React hook that wraps them. The app brings its own components.

```ts
const feed = useActivityFeed({ items, now, timeZone: 'Europe/Dublin' });
feed.sections; // [{ key: '2026-12-03', kind: 'today', title: 'Today', items: [...] }, ...]
```

## Install

```sh
pnpm add @cteic/features react
```

React is an optional peer dependency (`^19.0.0`). The root entry needs it. The `sky` and `met-eireann` subpaths never import React, so a site without React installs the package alone:

```sh
pnpm add @cteic/features
```

`@cteic/utils` comes with it and does the date, money and plural formatting.

| Entry                         | What it holds                                       | Needs React |
| ----------------------------- | --------------------------------------------------- | ----------- |
| `@cteic/features`             | Activity feed functions and hooks, `useSky`         | Yes         |
| `@cteic/features/sky`         | Sun, sky phase, sunrise and sunset, moon phase      | No          |
| `@cteic/features/met-eireann` | Met Éireann forecast and warnings parsers, handlers | No          |

## Rules

1. **No platform code.** No React Native, DOM or Tamagui imports. The same file runs on web and native.
2. **React primitives only.** Hooks and context. Nothing else from React.
3. **No JSX and no presentational components.** A hook returns state and actions. The app renders them.
4. **Pure functions hold the logic. Hooks are thin wrappers.** Test the functions directly, and test each hook with `renderHook` from `@testing-library/react`.
5. **The caller passes `now`, `timeZone` and `locale`.** Nothing reads the system clock, so server and client render the same output, and tests are deterministic.

## Activity feed

| Export                              | What it does                                                                       |
| ----------------------------------- | ---------------------------------------------------------------------------------- |
| `useActivityFeed(options)`          | Returns `{ sections, totals, countLabel, isEmpty, filter, setFilter }`             |
| `buildActivityFeed(items, options)` | The pure function behind the hook: filter, group and total in one call             |
| `groupByDay(items, options)`        | One section per calendar day in a time zone, titled `Today`, `Yesterday` or a date |
| `sortNewestFirst(items)`            | A new array, newest first, stable for equal timestamps                             |
| `filterActivity(items, filter)`     | Keeps items whose status and kind the filter allows                                |
| `summariseTotals(items, options)`   | One `bigint` total per currency. Counts `pending` and `confirmed` by default       |
| `isActivityStatus(value)`           | Type guard for data from an API                                                    |

An item looks like this. Amounts are integer minor units (cents), never floats.

```ts
const item: ActivityItem = {
  id: 'a1',
  kind: 'deposit',
  title: 'Card top-up',
  amount: { amountMinor: 5000, currency: 'EUR' },
  status: 'confirmed', // 'pending' | 'confirmed' | 'failed'
  timestamp: '2026-12-03T09:30:00Z',
};
```

`filter` is the starting filter. Change it later with `setFilter({ statuses: ['pending'] })`. An empty or missing list allows every value.

### Web component

```tsx
'use client';

import { useActivityFeed, type ActivityItem } from '@cteic/features';

export function ActivityList({ items, now }: { items: ActivityItem[]; now: string }) {
  const feed = useActivityFeed({ items, now, timeZone: 'Europe/Dublin' });
  return (
    <>
      <button onClick={() => feed.setFilter({ statuses: ['pending'] })}>Pending only</button>
      <button onClick={() => feed.setFilter({})}>Show all</button>
      {feed.isEmpty && <p>No activity yet</p>}
      {feed.sections.map((section) => (
        <section key={section.key}>
          <h2>{section.title}</h2>
          <ul>
            {section.items.map((item) => (
              <li key={item.id}>{item.title}</li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
```

### Native component

```tsx
import { Pressable, SectionList, Text } from 'react-native';

import { useActivityFeed, type ActivityItem } from '@cteic/features';

export function ActivityList({ items, now }: { items: ActivityItem[]; now: string }) {
  const feed = useActivityFeed({ items, now, timeZone: 'Europe/Dublin' });
  return (
    <>
      <Pressable onPress={() => feed.setFilter({ statuses: ['pending'] })}>
        <Text>Pending only</Text>
      </Pressable>
      <Pressable onPress={() => feed.setFilter({})}>
        <Text>Show all</Text>
      </Pressable>
      {feed.isEmpty && <Text>No activity yet</Text>}
      <SectionList
        sections={feed.sections.map((section) => ({ ...section, data: section.items }))}
        keyExtractor={(item) => item.id}
        renderSectionHeader={({ section }) => <Text>{section.title}</Text>}
        renderItem={({ item }) => <Text>{item.title}</Text>}
      />
    </>
  );
}
```

Both components call the same hook with the same arguments. Only the markup differs.

## Sky

The sky over a place at one moment, for a scene to paint. Pass the latitude and longitude; the package has no built-in places. Colours, palettes and scene art stay in each app.

```ts
import { skyAt } from '@cteic/features/sky';

const sky = skyAt({ now, latitude: 53.3786, longitude: -6.0583 });
sky.phase; // 'night' | 'predawn' | 'sunrise' | 'day' | 'sunset' | 'dusk'
sky.lift; // 0 on the horizon to 1 at 60 degrees
sky.disc; // 'moon' at night and in twilight, 'sun' otherwise
```

| Export                                | What it does                                                                         |
| ------------------------------------- | ------------------------------------------------------------------------------------ |
| `skyAt({ now, latitude, longitude })` | Phase, sun altitude, lift, disc, moon phase and the day's sun times in one call      |
| `useSky(options)`                     | The same, memoised for a React scene. From the root entry                            |
| `sunPosition(at, location)`           | `{ altitudeDeg, isRising }` from NOAA's solar position approximation                 |
| `skyPhase(position)`                  | Night below -12 degrees, twilight below 0, sunrise or sunset below 10, day above     |
| `sunLift(position, ceilingDeg?)`      | Sun height from 0 to 1. The ceiling defaults to 60 degrees                           |
| `sunTimes(at, location)`              | Sunrise and sunset in epoch milliseconds, within a couple of minutes                 |
| `isDaylight(at, location)`            | True between sunrise and sunset                                                      |
| `isDaylightHour(hourStart, location)` | True only when the whole hour is in daylight. False for a date it cannot read        |
| `moonPhase(at, { latitude })`         | Age, lit fraction, name and lit side. South of the equator the lit side is mirrored  |
| `moonLitShape(r, phase)`              | The lit part of the moon as geometry: `dark`, `full` or `partial`                    |
| `moonLitPath({ cx, cy, r }, phase)`   | An SVG path for the lit part, for a web `<path>` or react-native-svg. Empty when new |

The moon phase counts from a known new moon with the mean cycle length. It can be up to a day out: close enough to paint, not to plan by.

## Met Éireann

Parsers for Met Éireann's point forecast and weather warnings, and request handlers that serve them as JSON. They use regular expressions, not `DOMParser`, so they run in Cloudflare Workers, Node and React Native.

Met Éireann's licence for live forecast data has conditions. A site that shows the forecast must also show Met Éireann's current weather warnings, kept up to date and unchanged, and must carry Met Éireann's attribution statements. Read the licence before you ship. `parseCap` keeps every field the licence names as Met Éireann sent it. It only turns the description's HTML into plain text, and joins a warning's areas with semicolons when it names more than one.

| Export                                  | What it does                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------ |
| `forecastUrl({ latitude, longitude })`  | The point forecast URL for a place, to 4 decimals                              |
| `parseForecast(xml, limit?)`            | Hourly `{ time, condition, wind }`, earliest first. Skips hours it cannot pair |
| `conditionFromSymbol(symbol)`           | `LightRainSun` to `rain`: `clear`, `partly`, `overcast`, `rain` or `fog`       |
| `windFromSpeed(metresPerSecond)`        | `calm` under 5, `breezy` under 10, `windy` from 10                             |
| `hourAt(hours, now)`                    | The forecast hour that covers `now`, or undefined                              |
| `capLinks(rss)`                         | The CAP links in the warnings RSS feed, from `cap.met.ie` only, once each      |
| `parseCap(xml)`                         | One Yellow, Orange or Red warning. Undefined for a cancellation or exercise    |
| `readCap(xml)`                          | `warning`, `ignored` (exercise, cancellation, below Yellow) or `malformed`     |
| `currentWarnings(warnings, now)`        | Drops expired warnings and puts the soonest onset first                        |
| `irishDateTime(iso, { timeZone })`      | `Tue 8 Dec, 10:00` in the time zone, the same in every runtime                 |
| `readHours(body)`, `readWarnings(body)` | Type guards over a JSON response body. Malformed entries are dropped           |
| `createForecastHandler(options)`        | A Fetch API handler for `{ hours }`, one shared copy per hour at the edge      |
| `createWarningsHandler(options)`        | A Fetch API handler for `{ warnings }`, refreshed every 5 minutes              |

### Request handlers

Each handler takes no arguments and returns a `Promise<Response>`. It calls Met Éireann itself, so visitors' IP addresses never reach Met Éireann. Where the runtime has the Cache API, as Cloudflare Workers and Pages do, one parsed copy is shared by every visitor. A failed upstream request answers 502. The shared copy never holds a failure, but browsers and other caches may reuse the 502 for 60 seconds. A cache that fails to open, read or write never stops a response: the handler asks Met Éireann instead.

```ts
// functions/api/weather.ts, a Cloudflare Pages Function
import { createForecastHandler } from '@cteic/features/met-eireann';

export const onRequestGet = createForecastHandler({
  latitude: 53.3786,
  longitude: -6.0583,
  userAgent: 'example.ie https://example.ie',
});
```

```ts
// functions/api/weather-warnings.ts
import { createWarningsHandler } from '@cteic/features/met-eireann';

export const onRequestGet = createWarningsHandler({
  userAgent: 'example.ie https://example.ie',
  now: () => Date.now(),
});
```

The warnings handler reads `now` on every request, so the shared copy never serves a warning after it expires, and a visitor's copy lasts no longer than the earliest expiry in it. The whole set fails with a 502 if any CAP file fails to load or is malformed, or if the feed lists more than `maxWarnings` (default 45, which fits Cloudflare's 50 subrequests per request on the free plan). So a warning is never silently missing.

In the browser, read the body with the type guards:

```ts
import { hourAt, readHours } from '@cteic/features/met-eireann';

const hours = readHours(await (await fetch('/api/weather')).json());
const current = hourAt(hours, Date.now());
```

## Licence

MIT
