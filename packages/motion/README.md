# @cteic/motion

Small, dependency-free helpers for ambient effects and simple games. No React and no library.

```ts
import { createRandom, seasonFor } from '@cteic/motion';

seasonFor(new Date('2026-12-13T12:00:00Z'), { timeZone: 'Europe/Dublin' }); // 'snow'

const random = createRandom(42);
random(); // the same first value on every run
```

## Install

```sh
pnpm add @cteic/motion
```

## Functions

| Function                                 | What it does                                                                  |
| ---------------------------------------- | ----------------------------------------------------------------------------- |
| `createRandom(seed)`                     | Seeded numbers from 0 up to 1. Same seed, same sequence                       |
| `seasonFor(date, { timeZone, windows })` | `'snow'` from 1 Dec to 6 Jan, `'bats'` from 15 Oct to 2 Nov, otherwise `null` |
