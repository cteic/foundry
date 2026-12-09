import type { Studies } from './candlestick-geometry.js';

/** Keep the last `count` entries of every study, so they line up with the visible candles. */
export function tailStudies(studies: Studies, count: number): Studies {
  const tail = <T>(items: T[]): T[] => items.slice(-count);
  const { bands, dmi: lines } = studies;
  return {
    bands: bands && {
      middle: tail(bands.middle),
      upper: tail(bands.upper),
      lower: tail(bands.lower),
    },
    overlays: studies.overlays.map((overlay) => ({ ...overlay, series: tail(overlay.series) })),
    rsi: studies.rsi && tail(studies.rsi),
    accelerator: studies.accelerator && tail(studies.accelerator),
    dmi: lines && {
      plusDi: tail(lines.plusDi),
      minusDi: tail(lines.minusDi),
      adx: tail(lines.adx),
    },
  };
}
