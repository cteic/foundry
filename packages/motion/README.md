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

## Rules for an ambient effect

WCAG 2.2.2 asks for a pause, stop or hide control on any motion that starts by itself and runs over 5 seconds. A reduced-motion setting does not replace it.

1. **Show a pause control.** `loop.pause()` and `loop.start()` back it.
2. **Honour reduced motion.** Check `prefersReducedMotion()` and draw a still scene instead.
3. **Hide the canvas from screen readers** with `aria-hidden="true"`. The effect is decoration.
4. **Stop in the background.** The loop already stops while the page is hidden.
5. **Cap the pixel ratio at 2** when sizing the canvas. A 3x screen draws 9 times the pixels of a 1x screen.

## Functions

| Function                                 | What it does                                                                  |
| ---------------------------------------- | ----------------------------------------------------------------------------- |
| `createRandom(seed)`                     | Seeded numbers from 0 up to 1. Same seed, same sequence                       |
| `seasonFor(date, { timeZone, windows })` | `'snow'` from 1 Dec to 6 Jan, `'bats'` from 15 Oct to 2 Nov, otherwise `null` |
| `advanceFixedStep(carry, elapsed, step)` | Splits frame time into fixed steps, capped at `MAX_FRAME_MS`                  |
| `createLoop({ step, render })`           | A `requestAnimationFrame` loop with `start`, `pause` and `dispose`            |
| `prefersReducedMotion()`                 | `true` when the reader asked for less motion                                  |
