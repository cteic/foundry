# @cteic/motion

Small, dependency-free helpers for ambient effects and simple games: a fixed-step loop with a pause control, seeded randomness, season windows and a snowfield that settles on any surface. No React and no library. It draws to a plain 2D canvas.

```ts
import { candleSurface } from '@cteic/charts/core';
import {
  createLoop,
  createRandom,
  createSnowfield,
  drawSnowfield,
  prefersReducedMotion,
  seasonFor,
  settleSnowfield,
  stepSnowfield,
} from '@cteic/motion';

if (seasonFor(new Date(), { timeZone: 'Europe/Dublin' }) === 'snow') {
  const random = createRandom(42);
  const snow = createSnowfield({ surface: candleSurface(geometry, width, height - 2), height });
  const loop = createLoop({
    step: (stepMs) => {
      stepSnowfield(snow, { seconds: stepMs / 1000, random });
    },
    render: () => {
      context.clearRect(0, 0, width, height);
      drawSnowfield(context, snow);
    },
  });

  if (prefersReducedMotion()) {
    settleSnowfield(snow, random);
    drawSnowfield(context, snow);
  } else {
    loop.start();
  }
  pauseButton.addEventListener('click', () => (loop.isRunning ? loop.pause() : loop.start()));
}
```

## Install

```sh
pnpm add @cteic/motion
```

## Rules for an ambient effect

WCAG 2.2.2 asks for a pause, stop or hide control on any motion that starts by itself and runs over 5 seconds. A reduced-motion setting does not replace it.

1. **Show a pause control.** `loop.pause()` and `loop.start()` back it.
2. **Honour reduced motion.** Check `prefersReducedMotion()` and draw a still scene with `settleSnowfield`.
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
| `createSnowfield({ surface, height })`   | Snow over a surface given as one y per pixel column                           |
| `stepSnowfield(field, { seconds })`      | Moves flakes, settles the ones that land and lets steep piles slide           |
| `settleSnowfield(field, random)`         | Lays settled snow down at once, for a still scene                             |
| `drawSnowfield(context, field)`          | Paints flakes and settled snow on a 2D canvas                                 |
