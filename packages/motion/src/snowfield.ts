export interface Flake {
  x: number;
  y: number;
  radius: number;
  /** Fall speed in pixels per second. */
  speed: number;
  phase: number;
}

/**
 * Falling and settled snow over a surface. The step functions change it in
 * place, because building new arrays at 60 frames a second makes garbage.
 */
export interface Snowfield {
  readonly width: number;
  readonly height: number;
  /** The y of whatever snow lands on, one entry per pixel column. Larger is lower. */
  readonly surface: Float32Array;
  /** Depth of settled snow per pixel column. */
  readonly pile: Float32Array;
  readonly flakes: Flake[];
  readonly maxFlakes: number;
  time: number;
}

export interface SnowfieldOptions {
  surface: Float32Array;
  height: number;
  maxFlakes?: number;
}

/** Most snow a raised surface, such as a candle top, holds before it spills. */
export const LEDGE_DEPTH = 7;
/** Most snow the floor holds. */
export const FLOOR_DEPTH = 40;
const SPAWN_PER_STEP = 3;
const SLUMP_HEIGHT = 2.2;
const SLUMP_AMOUNT = 0.4;

export function createSnowfield({ surface, height, maxFlakes }: SnowfieldOptions): Snowfield {
  const width = surface.length;
  return {
    width,
    height,
    surface,
    pile: new Float32Array(width),
    flakes: [],
    maxFlakes: maxFlakes ?? Math.min(260, Math.round(width * 0.35)),
    time: 0,
  };
}

function read(values: Float32Array, x: number): number {
  return values[x] ?? 0;
}

function capacity(field: Snowfield, x: number): number {
  return read(field.surface, x) >= field.height - 1 ? FLOOR_DEPTH : LEDGE_DEPTH;
}

/** The y where the next flake in column `x` stops: the surface less the snow on it. */
export function snowTop(field: Snowfield, x: number): number {
  return read(field.surface, x) - read(field.pile, x);
}

/** Add `amount` pixels of snow at column `x`, then spill any excess into adjacent columns. */
export function addSnow(field: Snowfield, x: number, amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0 || Number.isNaN(x)) return;
  const centre = Math.min(Math.max(Math.round(x), 0), field.width - 1);
  let remaining = amount;
  for (const target of [centre, centre - 1, centre + 1]) {
    if (target < 0 || target >= field.width) continue;
    const depth = read(field.pile, target);
    const deposit = Math.min(remaining, capacity(field, target) - depth);
    if (deposit <= 0) continue;
    field.pile[target] = depth + deposit;
    remaining -= deposit;
    if (remaining <= 0) return;
  }
}

/** Move only the snow the lower column can hold. */
function slumpToward(field: Snowfield, from: number, to: number): void {
  const fromDepth = read(field.pile, from);
  const toDepth = read(field.pile, to);
  const transfer = Math.min(SLUMP_AMOUNT, fromDepth, capacity(field, to) - toDepth);
  if (transfer <= 0) return;
  field.pile[from] = fromDepth - transfer;
  field.pile[to] = toDepth + transfer;
}

function slump(field: Snowfield): void {
  for (let x = 1; x < field.width - 1; x++) {
    for (const next of [x - 1, x + 1]) {
      if (snowTop(field, next) - snowTop(field, x) > SLUMP_HEIGHT) {
        slumpToward(field, x, next);
      }
    }
  }
}

function spawn(field: Snowfield, random: () => number): void {
  for (let count = 0; count < SPAWN_PER_STEP && field.flakes.length < field.maxFlakes; count++) {
    field.flakes.push({
      x: random() * field.width * 1.2 - field.width * 0.1,
      y: -6,
      radius: 0.8 + random() * 2.2,
      speed: 18 + random() * 30,
      phase: random() * Math.PI * 2,
    });
  }
}

function landed(field: Snowfield, flake: Flake): boolean {
  const x = Math.round(flake.x);
  return x >= 0 && x < field.width && flake.y >= snowTop(field, x);
}

function gone(field: Snowfield, flake: Flake): boolean {
  return flake.y > field.height + 10 || flake.x < -40 || flake.x > field.width + 40;
}

export interface SnowStepOptions {
  seconds: number;
  random: () => number;
  /** Sideways drift in pixels per second. Positive blows right. */
  wind?: number;
}

/** Move every flake, settle the ones that land, and let steep piles slide. */
export function stepSnowfield(
  field: Snowfield,
  { seconds, random, wind = 0 }: SnowStepOptions
): void {
  field.time += seconds;
  spawn(field, random);
  const falling = field.flakes.splice(0);
  for (const flake of falling) {
    flake.y += flake.speed * seconds;
    flake.x += (wind + Math.sin(field.time * 1.3 + flake.phase) * 8) * seconds;
    if (landed(field, flake)) addSnow(field, flake.x, flake.radius * 0.45);
    else if (!gone(field, flake)) field.flakes.push(flake);
  }
  slump(field);
}

/** Lay settled snow down at once, for a reader who asked for less motion. */
export function settleSnowfield(field: Snowfield, random: () => number): void {
  for (let count = 0; count < field.width * 3; count++) addSnow(field, random() * field.width, 1.2);
  for (let pass = 0; pass < 20; pass++) slump(field);
}

export type SnowCanvas = Pick<
  CanvasRenderingContext2D,
  'fillStyle' | 'globalAlpha' | 'beginPath' | 'arc' | 'fill' | 'fillRect'
>;

export function drawSnowfield(context: SnowCanvas, field: Snowfield, colour = '#f4fbff'): void {
  context.fillStyle = colour;
  for (const flake of field.flakes) {
    context.globalAlpha = Math.min(1, 0.55 + flake.radius / 5);
    context.beginPath();
    context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
  for (let x = 0; x < field.width; x++) {
    const depth = read(field.pile, x);
    if (depth > 0.3) context.fillRect(x, read(field.surface, x) - depth, 1, depth);
  }
}
