import type { DataPoint, ScaleConfig } from './types.js';

export function createLinearScale(config: ScaleConfig) {
  const { domain, range } = config;
  const domainSpan = domain[1] - domain[0];
  const rangeSpan = range[1] - range[0];

  return (value: number): number => {
    if (domainSpan === 0) return range[0];
    return range[0] + ((value - domain[0]) / domainSpan) * rangeSpan;
  };
}

/**
 * The smallest and largest value, found in one pass. `Math.min(...values)`
 * throws on very long arrays because each value becomes an argument.
 */
function extent(values: readonly number[]): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return [min, max];
}

export function computeDomain(values: number[], padding = 0): [number, number] {
  if (values.length === 0) return [0, 1];
  const [min, max] = extent(values);
  const span = max - min || 1;
  return [min - span * padding, max + span * padding];
}

export function computeDomainFromPoints(points: DataPoint[]): {
  xDomain: [number, number];
  yDomain: [number, number];
} {
  return {
    xDomain: computeDomain(points.map((p) => p.x)),
    yDomain: computeDomain(
      points.map((p) => p.y),
      0.05
    ),
  };
}

export function niceNumber(value: number, round: boolean): number {
  const exponent = Math.floor(Math.log10(value));
  const fraction = value / Math.pow(10, exponent);
  let nice: number;

  if (round) {
    if (fraction < 1.5) nice = 1;
    else if (fraction < 3) nice = 2;
    else if (fraction < 7) nice = 5;
    else nice = 10;
  } else {
    if (fraction <= 1) nice = 1;
    else if (fraction <= 2) nice = 2;
    else if (fraction <= 5) nice = 5;
    else nice = 10;
  }

  return nice * Math.pow(10, exponent);
}

export function niceTicks(min: number, max: number, count = 5): number[] {
  const range = niceNumber(max - min, false);
  const step = niceNumber(range / (count - 1), true);
  const niceMin = Math.floor(min / step) * step;
  const niceMax = Math.ceil(max / step) * step;

  const ticks: number[] = [];
  for (let v = niceMin; v <= niceMax + step * 0.5; v += step) {
    ticks.push(parseFloat(v.toPrecision(12)));
  }
  return ticks;
}

/**
 * A base-10 log scale, for values that span several orders of magnitude.
 * Both ends of the domain must be above zero. A value at or below zero has
 * no logarithm, so it maps to the start of the range.
 */
export function createLogScale(config: ScaleConfig) {
  const { domain, range } = config;
  if (domain[0] <= 0 || domain[1] <= 0) {
    throw new RangeError(
      `a log scale needs a domain above zero, got [${String(domain[0])}, ${String(domain[1])}]`
    );
  }
  const start = Math.log10(domain[0]);
  const domainSpan = Math.log10(domain[1]) - start;
  const rangeSpan = range[1] - range[0];

  return (value: number): number => {
    if (domainSpan === 0 || value <= 0) return range[0];
    return range[0] + ((Math.log10(value) - start) / domainSpan) * rangeSpan;
  };
}

/**
 * The domain of the values above zero, padded by a share of its span in log
 * space. Returns `[1, 10]` when no value is above zero.
 */
export function computeLogDomain(values: readonly number[], padding = 0): [number, number] {
  const positive = values.filter((value) => value > 0);
  if (positive.length === 0) return [1, 10];
  const [smallest, largest] = extent(positive);
  const low = Math.log10(smallest);
  const high = Math.log10(largest);
  const span = high - low || 1;
  return [10 ** (low - span * padding), 10 ** (high + span * padding)];
}

/**
 * Tick values for a log axis: every power of ten inside the domain. A domain
 * that holds fewer than two powers of ten also gets the 2 and 5 multiples.
 */
export function logTicks(min: number, max: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min <= 0 || max <= 0 || min > max) return [];
  const first = Math.floor(Math.log10(min));
  const last = Math.ceil(Math.log10(max));
  const candidates = (multiples: readonly number[]) => {
    const ticks: number[] = [];
    for (let exponent = first; exponent <= last; exponent++) {
      for (const multiple of multiples) {
        const tick = parseFloat((multiple * 10 ** exponent).toPrecision(12));
        if (tick >= min && tick <= max) ticks.push(tick);
      }
    }
    return ticks;
  };

  const powers = candidates([1]);
  return powers.length >= 2 ? powers : candidates([1, 2, 5]);
}
