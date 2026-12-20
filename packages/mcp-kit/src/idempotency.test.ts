import { setTimeout as delay } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';

import {
  IdempotencyAbandonedError,
  IdempotencyStore,
  type IdempotencyRecord,
} from './idempotency.ts';
import { memoryJournal } from './journal.ts';

interface Outcome {
  [key: string]: string;
  status: string;
}

function isOutcome(value: unknown): value is Outcome {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    typeof value.status === 'string'
  );
}

function createStore(journal = memoryJournal<IdempotencyRecord>()) {
  return { store: new IdempotencyStore<Outcome>({ isOutcome, journal }), journal };
}

describe('IdempotencyStore', () => {
  it('acts once for two parallel calls with one key, and both get the outcome', async () => {
    const { store } = createStore();
    let effects = 0;
    async function call(): Promise<Outcome> {
      const begun = store.begin('k1', { amount: 100 });
      if (begun.state === 'in_flight') return begun.settled;
      if (begun.state !== 'started') throw new Error(begun.state);
      effects += 1;
      await delay(5);
      begun.finish({ status: 'done' });
      return { status: 'done' };
    }

    const outcomes = await Promise.all([call(), call()]);

    expect(effects).toBe(1);
    expect(outcomes).toEqual([{ status: 'done' }, { status: 'done' }]);
  });

  it('replays the recorded outcome for a finished key, and refuses other arguments', () => {
    const { store } = createStore();
    const begun = store.begin('k1', { amount: 100, to: 'a' });
    if (begun.state === 'started') begun.finish({ status: 'failed' });

    expect(store.begin('k1', { to: 'a', amount: 100 })).toEqual({
      state: 'done',
      outcome: { status: 'failed' },
    });
    expect(store.begin('k1', { amount: 999, to: 'a' })).toEqual({ state: 'conflict' });
  });

  it('reports a key started before a restart as unresolved, never as new', () => {
    const journal = memoryJournal<IdempotencyRecord>();
    createStore(journal).store.begin('k1', { amount: 100 });

    const { store } = createStore(journal);

    expect(store.begin('k1', { amount: 100 })).toEqual({ state: 'unresolved' });
    store.resolve('k1', { status: 'settled_late' });
    expect(store.begin('k1', { amount: 100 })).toEqual({
      state: 'done',
      outcome: { status: 'settled_late' },
    });
  });

  it('frees a key abandoned before acting, and tells waiters to retry', async () => {
    const { store } = createStore();
    const first = store.begin('k1', { amount: 1 });
    const waiter = store.begin('k1', { amount: 1 });
    if (first.state !== 'started' || waiter.state !== 'in_flight') throw new Error('unexpected');

    first.abandon();

    await expect(waiter.settled).rejects.toBeInstanceOf(IdempotencyAbandonedError);
    expect(store.begin('k1', { amount: 2 }).state).toBe('started');
  });

  it('peeks without starting', () => {
    const { store } = createStore();

    expect(store.peek('k1', {})).toBe('new');
    expect(store.peek('k1', {})).toBe('new');
    store.begin('k1', {});
    expect(store.peek('k1', {})).toBe('in_flight');
    expect(store.peek('k1', { other: 1 })).toBe('conflict');
  });

  it('refuses to settle a key twice', () => {
    const { store } = createStore();
    const begun = store.begin('k1', {});
    if (begun.state !== 'started') throw new Error('unexpected');
    begun.finish({ status: 'done' });

    expect(() => {
      begun.finish({ status: 'again' });
    }).toThrow(/already settled/);
  });

  it('refuses an invalid outcome before recording it', () => {
    const journal = memoryJournal<IdempotencyRecord>();
    const isFinal = (value: unknown): value is Outcome =>
      isOutcome(value) && (value.status === 'done' || value.status === 'failed');
    const store = new IdempotencyStore<Outcome>({ isOutcome: isFinal, journal });
    const begun = store.begin('k1', {});
    if (begun.state !== 'started') throw new Error(begun.state);

    expect(() => {
      begun.finish({ status: 'pending' });
    }).toThrow(/invalid outcome for k1/);
    begun.finish({ status: 'done' });

    const restarted = new IdempotencyStore<Outcome>({ isOutcome: isFinal, journal });
    expect(restarted.begin('k1', {})).toEqual({ state: 'done', outcome: { status: 'done' } });
  });

  it('keeps the first outcome when callers change the objects they passed or received', async () => {
    const { store, journal } = createStore();
    const begun = store.begin('k1', {});
    if (begun.state !== 'started') throw new Error(begun.state);
    const waiting = store.begin('k1', {});
    if (waiting.state !== 'in_flight') throw new Error(waiting.state);
    const outcome: Outcome = { status: 'done' };

    begun.finish(outcome);
    outcome.status = 'changed by caller';
    (await waiting.settled).status = 'changed by waiter';
    const replayed = store.begin('k1', {});
    if (replayed.state === 'done') replayed.outcome.status = 'changed by reader';

    expect(store.begin('k1', {})).toEqual({ state: 'done', outcome: { status: 'done' } });
    expect(createStore(journal).store.begin('k1', {})).toEqual({
      state: 'done',
      outcome: { status: 'done' },
    });
  });
});
