import { describe, expect, it, vi } from 'vitest';

import { createRandom } from './random.ts';
import {
  addSnow,
  createSnowfield,
  drawSnowfield,
  FLOOR_DEPTH,
  LEDGE_DEPTH,
  settleSnowfield,
  snowTop,
  stepSnowfield,
} from './snowfield.ts';

/** A 20px wide field with a ledge at y 50 over columns 8 to 11 and a floor at y 99. */
function field() {
  const surface = new Float32Array(20).fill(99);
  surface.fill(50, 8, 12);
  return createSnowfield({ surface, height: 100 });
}

describe('addSnow', () => {
  it('raises the snow top in the column it lands in', () => {
    const snow = field();
    addSnow(snow, 9, 2);
    expect(snowTop(snow, 9)).toBe(48);
  });

  it('spills to a neighbour once a ledge is full', () => {
    const snow = field();
    for (let count = 0; count < LEDGE_DEPTH + 1; count++) addSnow(snow, 9, 1);
    expect(snow.pile[9]).toBe(LEDGE_DEPTH);
    expect(snow.pile[8]).toBe(1);
  });

  it('fills columns only to capacity and spills the remaining deposit', () => {
    const snow = field();
    addSnow(snow, 9, LEDGE_DEPTH - 0.25);
    addSnow(snow, 8, LEDGE_DEPTH - 0.25);
    addSnow(snow, 9, 0.75);

    expect(Array.from(snow.pile.slice(8, 11))).toEqual([LEDGE_DEPTH, LEDGE_DEPTH, 0.25]);
  });

  it.each([-1, 0, NaN, Infinity])('ignores a non-positive or non-finite deposit (%s)', (amount) => {
    const snow = field();
    addSnow(snow, 9, amount);

    expect(snow.pile.every((depth) => depth === 0)).toBe(true);
  });

  it('lets the floor hold more than a ledge', () => {
    const snow = field();
    for (let count = 0; count < FLOOR_DEPTH; count++) addSnow(snow, 2, 1);
    expect(snow.pile[2]).toBe(FLOOR_DEPTH);
  });
});

describe('stepSnowfield', () => {
  it('settles falling snow on the ledge and the floor', () => {
    const snow = field();
    const random = createRandom(1);
    for (let index = 0; index < 600; index++) stepSnowfield(snow, { seconds: 1 / 60, random });
    expect(Math.max(...snow.pile.slice(8, 12))).toBeGreaterThan(0);
    expect(Math.max(...snow.pile.slice(0, 8))).toBeGreaterThan(0);
  });

  it('moves only the available snow when a shallow ledge slumps', () => {
    const snow = createSnowfield({
      surface: Float32Array.of(99, 50, 99),
      height: 100,
      maxFlakes: 0,
    });
    addSnow(snow, 1, 0.125);

    stepSnowfield(snow, { seconds: 0, random: createRandom(1) });

    expect(Array.from(snow.pile)).toEqual([0.125, 0, 0]);
  });

  it('retains the snow that does not fit the receiving column', () => {
    const snow = createSnowfield({
      surface: Float32Array.of(99, 50, 45),
      height: 100,
      maxFlakes: 0,
    });
    addSnow(snow, 0, FLOOR_DEPTH - 0.125);
    addSnow(snow, 1, 6);

    stepSnowfield(snow, { seconds: 0, random: createRandom(1) });

    expect(Array.from(snow.pile)).toEqual([FLOOR_DEPTH, 5.875, 0]);
  });

  it('never holds more flakes than its limit', () => {
    const snow = createSnowfield({
      surface: new Float32Array(20).fill(99),
      height: 100,
      maxFlakes: 4,
    });
    stepSnowfield(snow, { seconds: 0, random: createRandom(1) });
    stepSnowfield(snow, { seconds: 0, random: createRandom(2) });
    expect(snow.flakes).toHaveLength(4);
  });
});

describe('settleSnowfield', () => {
  it('lays snow down at once with no flakes in the air', () => {
    const snow = field();
    settleSnowfield(snow, createRandom(3));
    expect(snow.flakes).toHaveLength(0);
    expect(snow.pile.reduce((sum, depth) => sum + depth, 0)).toBeGreaterThan(0);
  });
});

describe('drawSnowfield', () => {
  it('paints each settled column from its snow top down to its surface', () => {
    const snow = field();
    addSnow(snow, 9, 3);
    const context = {
      fillStyle: '',
      globalAlpha: 1,
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      fillRect: vi.fn(),
    };
    drawSnowfield(context, snow);
    expect(context.fillRect).toHaveBeenCalledWith(9, 47, 1, 3);
  });
});
