/**
 * A seeded generator of numbers from 0 up to, but not including, 1.
 *
 * The same seed always gives the same sequence, so an effect or a game can be
 * replayed and a test can assert exact values. It uses mulberry32: fast, 32
 * bits of state, and good enough for visuals and games. It is not for secrets.
 */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
