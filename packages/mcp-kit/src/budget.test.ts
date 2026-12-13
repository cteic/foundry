import { setTimeout as delay } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';

import type { BudgetRecord } from './budget-records.ts';
import { BudgetLedger, OverspendError, type BudgetLimits } from './budget.ts';
import { memoryJournal, type MemoryJournal } from './journal.ts';

const limits: BudgetLimits = { perCall: 1_000n, perSession: 1_000n, perPeriod: 5_000n };

function createLedger(
  overrides: {
    limits?: Partial<BudgetLimits>;
    journal?: MemoryJournal<BudgetRecord>;
    now?: Date;
  } = {}
) {
  const journal = overrides.journal ?? memoryJournal<BudgetRecord>();
  const ledger = new BudgetLedger({
    limits: { ...limits, ...overrides.limits },
    sessionId: 'session-a',
    journal,
    clock: () => overrides.now ?? new Date('2026-12-08T10:00:00Z'),
  });
  return { ledger, journal };
}

async function spend(
  ledger: BudgetLedger,
  key: string,
  amount: bigint
): Promise<'paid' | 'refused'> {
  const result = ledger.reserve({ key, amount });
  if (!result.ok) return 'refused';
  await delay(5);
  result.reservation.commit(amount);
  return 'paid';
}

describe('BudgetLedger', () => {
  it('stops parallel calls at the budget: 15 calls of 100 against 1,000 pay 10', async () => {
    const { ledger } = createLedger();

    const outcomes = await Promise.all(
      Array.from({ length: 15 }, (_, index) => spend(ledger, `call-${String(index)}`, 100n))
    );

    expect(outcomes.filter((outcome) => outcome === 'paid')).toHaveLength(10);
    expect(ledger.snapshot().sessionSpent).toBe(1_000n);
  });

  it('rechecks at reserve time, so a handler that read available() before an await cannot overspend', async () => {
    const { ledger } = createLedger();
    async function checkThenSpend(key: string): Promise<'paid' | 'refused'> {
      if (ledger.available() < 100n) return 'refused';
      await delay(5);
      return spend(ledger, key, 100n);
    }

    await Promise.all(
      Array.from({ length: 15 }, (_, index) => checkThenSpend(`late-${String(index)}`))
    );

    expect(ledger.snapshot().sessionSpent).toBe(1_000n);
  });

  it('keeps a timed-out outcome counted until it is proven either way', () => {
    const { ledger } = createLedger();
    const result = ledger.reserve({ key: 'slow', amount: 600n });
    if (!result.ok) throw new Error('expected a reservation');

    result.reservation.markUnknown();

    expect(ledger.available()).toBe(400n);
    expect(ledger.snapshot().unsettled).toEqual(['slow']);
    expect(() => {
      result.reservation.markUnknown();
    }).toThrow(/cannot unknown/);
  });

  it('frees an unknown outcome only with evidence, or counts what was really spent', () => {
    const { ledger } = createLedger();
    ledger.reserve({ key: 'late', amount: 600n });
    ledger.reserve({ key: 'failed', amount: 300n });

    ledger.resolve('late', { spent: 550n });
    ledger.resolve('failed', { evidence: 'definitive_failure' });

    expect(ledger.snapshot()).toMatchObject({ sessionSpent: 550n, unsettled: [] });
  });

  it('treats a reservation left by a crash as unknown after a restart', () => {
    const journal = memoryJournal<BudgetRecord>();
    createLedger({ journal }).ledger.reserve({ key: 'in-flight', amount: 700n });

    const { ledger } = createLedger({ journal });

    expect(ledger.state('in-flight')).toBe('unknown');
    expect(ledger.available()).toBe(300n);
  });

  it('never floors sub-unit amounts: 30 charges of 999 plus 999 fee count 59,940', () => {
    const { ledger } = createLedger({
      limits: { perCall: 10_000n, perSession: 100_000n, perPeriod: 100_000n },
    });

    for (let index = 0; index < 30; index += 1) {
      const result = ledger.reserve({ key: `tiny-${String(index)}`, amount: 1_998n });
      if (result.ok) result.reservation.commit(999n + 999n);
    }

    expect(ledger.snapshot().sessionSpent).toBe(59_940n);
  });

  it.each([
    { reason: 'over_call_limit', overrides: { perCall: 100n }, amount: 101n, available: 100n },
    { reason: 'over_session_budget', overrides: { perSession: 50n }, amount: 60n, available: 50n },
    { reason: 'over_period_budget', overrides: { perPeriod: 40n }, amount: 45n, available: 40n },
  ])(
    'refuses with $reason when that limit is the tightest',
    ({ reason, overrides, amount, available }) => {
      const { ledger } = createLedger({ limits: overrides });

      expect(ledger.reserve({ key: 'k', amount })).toEqual({
        ok: false,
        refusal: { reason, requested: amount, available },
      });
    }
  );

  it('refuses a zero amount and a key already used', () => {
    const { ledger } = createLedger();
    ledger.reserve({ key: 'once', amount: 1n });

    expect(ledger.reserve({ key: 'zero', amount: 0n })).toMatchObject({
      refusal: { reason: 'invalid_amount' },
    });
    expect(ledger.reserve({ key: 'once', amount: 1n })).toMatchObject({
      refusal: { reason: 'duplicate_key' },
    });
  });

  it('records an overspend before throwing', () => {
    const { ledger } = createLedger();
    const result = ledger.reserve({ key: 'over', amount: 100n });
    if (!result.ok) throw new Error('expected a reservation');

    expect(() => {
      result.reservation.commit(150n);
    }).toThrow(OverspendError);
    expect(ledger.snapshot().sessionSpent).toBe(150n);
  });

  it('fails closed after a journal write fails, keeping the spend it was told', () => {
    const journal = memoryJournal<BudgetRecord>();
    let isBroken = false;
    const { ledger } = createLedger({
      limits: { perCall: 1_000n, perSession: 1_000n, perPeriod: 1_000n },
      journal: {
        entries: journal.entries,
        load: journal.load,
        append: (record) => {
          if (isBroken) throw new Error('disk full');
          journal.append(record);
        },
      },
    });
    const result = ledger.reserve({ key: 'call-1', amount: 100n });
    if (!result.ok) throw new Error('expected a reservation');
    isBroken = true;

    expect(() => {
      result.reservation.commit(150n);
    }).toThrow('disk full');
    isBroken = false;

    expect(ledger.snapshot().sessionSpent).toBe(150n);
    expect(ledger.available()).toBe(0n);
    expect(() => ledger.reserve({ key: 'call-2', amount: 900n })).toThrow(/journal write failed/);
  });

  it('reports one period in a snapshot taken as the day turns', () => {
    let now = new Date('2026-12-08T23:59:59Z');
    let isTurning = false;
    const ledger = new BudgetLedger({
      limits: { perCall: 5_000n, perSession: 5_000n, perPeriod: 1_000n },
      sessionId: 'session-a',
      clock: () => {
        const read = now;
        if (isTurning) now = new Date('2026-12-09T00:00:01Z');
        return read;
      },
    });
    const result = ledger.reserve({ key: 'call-1', amount: 900n });
    if (!result.ok) throw new Error('expected a reservation');
    result.reservation.commit(900n);
    isTurning = true;

    const snapshot = ledger.snapshot();

    expect(snapshot.periodSpent).toBe(900n);
    expect(snapshot.available).toBe(100n);
  });

  it('counts other sessions in the period budget but not in this session', () => {
    const journal = memoryJournal<BudgetRecord>([
      {
        type: 'reserve',
        key: 'other',
        sessionId: 'session-b',
        period: '2026-12-08',
        amount: '4500',
        at: '2026-12-08T09:00:00Z',
      },
      { type: 'commit', key: 'other', amount: '4500', at: '2026-12-08T09:00:01Z' },
    ]);

    const today = createLedger({ journal }).ledger;
    const tomorrow = createLedger({ journal, now: new Date('2026-12-09T00:00:01Z') }).ledger;

    expect(today.snapshot()).toMatchObject({
      sessionSpent: 0n,
      periodSpent: 4_500n,
      available: 500n,
    });
    expect(tomorrow.snapshot()).toMatchObject({ periodSpent: 0n, available: 1_000n });
  });

  it('refuses a journal it cannot read', () => {
    const journal = memoryJournal<BudgetRecord>([
      { type: 'commit', key: 'orphan', amount: '1', at: '2026-12-08T09:00:00Z' },
    ]);

    expect(() => createLedger({ journal })).toThrow(/unknown key orphan/);
  });
});
