import type { CandleGeometry } from './candles.js';

/**
 * The top edge of a candlestick chart, one y per pixel column, for a particle
 * effect to land on. Snow settles on candle bodies and on the tip of each wick.
 * A column with no candle reads as `floorY`.
 *
 * It has no animation code, so the charts package stays dependency-free. Pass
 * the result as `surface` to `createSnowfield` from `@cteic/motion`.
 */
export function candleSurface(
  geometry: readonly CandleGeometry[],
  width: number,
  floorY: number
): Float32Array {
  const surface = new Float32Array(Math.max(Math.ceil(width), 0)).fill(floorY);

  function raise(x: number, y: number) {
    if (x >= 0 && x < surface.length) surface[x] = Math.min(surface[x] ?? floorY, y);
  }

  for (const candle of geometry) {
    const left = Math.floor(candle.bodyX);
    const right = Math.ceil(candle.bodyX + candle.bodyWidth);
    for (let x = left; x < right; x++) raise(x, candle.bodyY);
    raise(Math.round(candle.x), candle.wickTop);
  }

  return surface;
}
