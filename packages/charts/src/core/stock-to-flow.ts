import { at } from '../utils/at.js';
import type { DataPoint } from './types.js';

const DAY_MS = 86_400_000;
const YEAR_MS = 365 * DAY_MS;
const BLOCKS_PER_ERA = 210_000;
const INITIAL_SUBSIDY = 50;
const TARGET_BLOCK_MS = 600_000;
const ERA_SUPPLY = BLOCKS_PER_ERA * INITIAL_SUBSIDY;

/**
 * When each Bitcoin subsidy era began, in ms: the genesis block, then the
 * halvings of 2012, 2016, 2020 and 2024. Later eras are estimated at the
 * target of one block every ten minutes.
 */
export const BITCOIN_ERA_STARTS = [
  Date.UTC(2009, 0, 3),
  Date.UTC(2012, 10, 28),
  Date.UTC(2016, 6, 9),
  Date.UTC(2020, 4, 11),
  Date.UTC(2024, 3, 20),
] as const;

function eraStart(era: number): number {
  const lastKnown = BITCOIN_ERA_STARTS.length - 1;
  if (era <= lastKnown) return at(BITCOIN_ERA_STARTS, era);
  return at(BITCOIN_ERA_STARTS, lastKnown) + (era - lastKnown) * BLOCKS_PER_ERA * TARGET_BLOCK_MS;
}

/** Coins issued before `era` began: 10.5M, 15.75M, 18.375M and so on. */
function supplyBeforeEra(era: number): number {
  return ERA_SUPPLY * (2 - 2 ** (1 - era));
}

// The subsidy reaches zero after 33 halvings, so no date needs a later era.
const LAST_ERA = 33;

/**
 * Estimated bitcoin in circulation at `time` (ms). Each era's coins are
 * spread evenly between halving dates, taken as midnight UTC on the halving
 * day. The estimate is within one day of issuance at a halving and within a
 * fraction of a percent in between.
 */
export function bitcoinSupply(time: number): number {
  if (time <= eraStart(0)) return 0;
  for (let era = 0; era <= LAST_ERA; era++) {
    const start = eraStart(era);
    const end = eraStart(era + 1);
    if (time < end) {
      const elapsed = (time - start) / (end - start);
      return supplyBeforeEra(era) + (elapsed * ERA_SUPPLY) / 2 ** era;
    }
  }
  return supplyBeforeEra(LAST_ERA + 1);
}

export interface StockToFlow {
  /** Coins in circulation. */
  supply: number;
  /** Coins issued over the 365 days before `time`. */
  annualFlow: number;
  /** `supply / annualFlow`, or `null` when nothing was issued. */
  ratio: number | null;
}

/** Stock-to-flow at `time` (ms): how many years of issuance the supply holds. */
export function stockToFlow(time: number): StockToFlow {
  const supply = bitcoinSupply(time);
  const annualFlow = supply - bitcoinSupply(time - YEAR_MS);
  return { supply, annualFlow, ratio: annualFlow > 0 ? supply / annualFlow : null };
}

/** A power-law fit: `ln(market value) = intercept + slope * ln(ratio)`. */
export interface StockToFlowModel {
  intercept: number;
  slope: number;
}

/**
 * The fit from PlanB, "Modeling Bitcoin Value with Scarcity" (March 2019):
 * market value = exp(14.6) * SF ^ 3.3. It is a historical curve fit, not a
 * forecast, and price has spent long periods far from it.
 */
export const PLANB_2019_MODEL: StockToFlowModel = { intercept: 14.6, slope: 3.3 };

/**
 * The price per coin the model gives at `time` (ms): modelled market value
 * divided by supply. `null` before any coin was issued.
 */
export function stockToFlowModelPrice(
  time: number,
  model: StockToFlowModel = PLANB_2019_MODEL
): number | null {
  const { supply, ratio } = stockToFlow(time);
  if (ratio === null || supply <= 0) return null;
  return (Math.exp(model.intercept) * ratio ** model.slope) / supply;
}

/** The model price at each timestamp, as points ready for a line path. */
export function stockToFlowModelSeries(
  times: readonly number[],
  model: StockToFlowModel = PLANB_2019_MODEL
): DataPoint[] {
  const points: DataPoint[] = [];
  for (const time of times) {
    const price = stockToFlowModelPrice(time, model);
    if (price !== null) points.push({ x: time, y: price });
  }
  return points;
}
