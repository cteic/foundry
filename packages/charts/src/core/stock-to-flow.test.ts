import { describe, expect, it } from 'vitest';

import {
  BITCOIN_ERA_STARTS,
  bitcoinSupply,
  PLANB_2019_MODEL,
  stockToFlow,
  stockToFlowModelPrice,
  stockToFlowModelSeries,
} from './stock-to-flow.js';

const DAY_MS = 86_400_000;
const [genesis, halving2012, halving2016, halving2020, halving2024] = BITCOIN_ERA_STARTS;

describe('bitcoinSupply', () => {
  it('is zero at and before the genesis block', () => {
    expect(bitcoinSupply(genesis)).toBe(0);
    expect(bitcoinSupply(genesis - DAY_MS)).toBe(0);
  });

  it('matches the exact supply at each halving', () => {
    expect(bitcoinSupply(halving2012)).toBe(10_500_000);
    expect(bitcoinSupply(halving2016)).toBe(15_750_000);
    expect(bitcoinSupply(halving2020)).toBe(18_375_000);
    expect(bitcoinSupply(halving2024)).toBe(19_687_500);
  });

  it('spreads an era evenly between its halvings', () => {
    const midway = (halving2012 + halving2016) / 2;
    expect(bitcoinSupply(midway)).toBe(13_125_000);
  });

  it('estimates later eras at one block every ten minutes', () => {
    const nextHalving = halving2024 + 210_000 * 600_000;
    expect(bitcoinSupply(nextHalving)).toBeCloseTo(20_343_750, 6);
  });

  it('never passes the 21 million cap', () => {
    expect(bitcoinSupply(Date.UTC(2300, 0, 1))).toBeLessThanOrEqual(21_000_000);
    expect(bitcoinSupply(Date.UTC(2300, 0, 1))).toBeGreaterThan(20_999_999);
  });
});

describe('stockToFlow', () => {
  it('is 1 during the first year, when the whole supply is one year of issuance', () => {
    expect(stockToFlow(genesis + 100 * DAY_MS).ratio).toBe(1);
  });

  it('divides supply by the coins issued over the last 365 days', () => {
    // One year into the 2024 era: 365 days of a 1,458.33-day era issuing 656,250 coins
    const time = halving2024 + 365 * DAY_MS;
    const flow = (365 / (210_000 / 144)) * 656_250;
    const { supply, annualFlow, ratio } = stockToFlow(time);
    expect(annualFlow).toBeCloseTo(flow, 4);
    expect(supply).toBeCloseTo(19_687_500 + flow, 4);
    expect(ratio).toBeCloseTo((19_687_500 + flow) / flow, 6);
  });

  it('roughly doubles across a halving', () => {
    const before = stockToFlow(halving2020).ratio ?? 0;
    const after = stockToFlow(halving2020 + 365 * DAY_MS).ratio ?? 0;
    expect(after / before).toBeGreaterThan(1.9);
    expect(after / before).toBeLessThan(2.3);
  });

  it('has no ratio before any coin exists', () => {
    expect(stockToFlow(genesis - DAY_MS)).toEqual({ supply: 0, annualFlow: 0, ratio: null });
  });
});

describe('stockToFlowModelPrice', () => {
  it('divides the modelled market value by supply', () => {
    const time = halving2020 + 365 * DAY_MS;
    const { supply, ratio } = stockToFlow(time);
    const expected = (Math.exp(14.6) * (ratio ?? 0) ** 3.3) / supply;
    expect(stockToFlowModelPrice(time)).toBeCloseTo(expected, 6);
    expect(PLANB_2019_MODEL).toEqual({ intercept: 14.6, slope: 3.3 });
  });

  it('lands near the 55,000 the 2019 paper gave for the 2020 era', () => {
    const price = stockToFlowModelPrice(halving2020 + 365 * DAY_MS) ?? 0;
    expect(price).toBeGreaterThan(40_000);
    expect(price).toBeLessThan(75_000);
  });

  it('takes a different fit', () => {
    const time = halving2016 + 365 * DAY_MS;
    const flat = stockToFlowModelPrice(time, { intercept: 0, slope: 0 });
    expect(flat).toBeCloseTo(1 / bitcoinSupply(time), 12);
  });

  it('is null before any coin exists', () => {
    expect(stockToFlowModelPrice(genesis - DAY_MS)).toBeNull();
  });
});

describe('stockToFlowModelSeries', () => {
  it('returns a point per timestamp and skips times with no model price', () => {
    const series = stockToFlowModelSeries([genesis - DAY_MS, halving2012, halving2016]);
    expect(series.map((point) => point.x)).toEqual([halving2012, halving2016]);
    expect(series.every((point) => point.y > 0)).toBe(true);
  });
});
