# @cteic/features

Business logic for product features, shared by web (Next.js) and native (Expo) apps. It holds no UI. Each feature is a set of pure functions plus a React hook that wraps them. The app brings its own components.

```ts
const feed = useActivityFeed({ items, now, timeZone: 'Europe/Dublin' });
feed.sections; // [{ key: '2026-12-03', kind: 'today', title: 'Today', items: [...] }, ...]
```

## Install

```sh
pnpm add @cteic/features react
```

React is a peer dependency (`^19.0.0`). `@cteic/utils` comes with it and does the date, money and plural formatting.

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

## Licence

MIT
