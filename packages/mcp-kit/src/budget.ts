import type { Amount } from './amount.ts';
import {
  isBudgetRecord,
  utcDay,
  type BudgetRecord,
  type ReleaseEvidence,
} from './budget-records.ts';
import { memoryJournal, type Journal } from './journal.ts';

export interface BudgetLimits {
  /** The most one call may reserve, whatever cap the caller states. */
  perCall: Amount;
  /** The most this session (this server process, or this authenticated user) may spend. */
  perSession: Amount;
  /** The most every session together may spend in one period, by default one UTC day. */
  perPeriod: Amount;
}

export interface BudgetLedgerOptions {
  limits: BudgetLimits;
  sessionId: string;
  journal?: Journal<BudgetRecord>;
  clock?: () => Date;
  /** Names the period a date falls in. Default: the UTC day, `2026-12-08`. */
  periodOf?: (date: Date) => string;
}

export type BudgetRefusalCode =
  | 'invalid_amount'
  | 'duplicate_key'
  | 'over_call_limit'
  | 'over_session_budget'
  | 'over_period_budget';

export interface BudgetRefusal {
  reason: BudgetRefusalCode;
  requested: Amount;
  /** The most a call could reserve right now: the tightest limit left. */
  available: Amount;
}

export type ReserveResult =
  { ok: true; reservation: Reservation } | { ok: false; refusal: BudgetRefusal };

export type ReservationState = 'reserved' | 'committed' | 'released' | 'unknown';

/** A held amount. Settle it exactly once: commit what was spent, release with evidence, or mark it unknown. */
export interface Reservation {
  readonly key: string;
  readonly amount: Amount;
  commit: (spent: Amount) => void;
  release: (evidence: ReleaseEvidence) => void;
  markUnknown: () => void;
}

export interface BudgetSnapshot {
  sessionSpent: Amount;
  periodSpent: Amount;
  available: Amount;
  unsettled: string[];
}

interface Entry {
  sessionId: string;
  period: string;
  reserved: Amount;
  spent: Amount;
  state: ReservationState;
}

/** Thrown when a commit is larger than its reservation. The larger amount is recorded first. */
export class OverspendError extends Error {
  constructor(key: string) {
    super(`spent more than was reserved for ${key}`);
    this.name = 'OverspendError';
  }
}

/**
 * Budgets for anything that spends: money, credits, quota. Every method is synchronous, so a
 * reservation is checked and recorded in one step, before the caller's first `await`. Parallel
 * calls cannot all pass a check that only one of them fits.
 *
 * What counts against a budget: the reserved amount until the outcome is known, the spent
 * amount after a commit, nothing after a release with evidence, and the full reservation for
 * an unknown outcome, forever, until someone resolves it.
 */
export class BudgetLedger {
  readonly #options: Required<Omit<BudgetLedgerOptions, 'journal'>>;
  readonly #journal: Journal<BudgetRecord>;
  readonly #entries = new Map<string, Entry>();

  constructor(options: BudgetLedgerOptions) {
    assertLimits(options.limits);
    this.#options = {
      limits: options.limits,
      sessionId: options.sessionId,
      clock: options.clock ?? (() => new Date()),
      periodOf: options.periodOf ?? utcDay,
    };
    this.#journal = options.journal ?? memoryJournal();
    for (const record of this.#journal.load()) this.#replay(record);
    for (const entry of this.#entries.values()) {
      if (entry.state === 'reserved') entry.state = 'unknown';
    }
  }

  reserve(request: { key: string; amount: Amount }): ReserveResult {
    const available = this.available();
    const refusal = this.#refusalFor(request, available);
    if (refusal !== undefined) return { ok: false, refusal: { ...refusal, available } };
    this.#write({
      type: 'reserve',
      key: request.key,
      sessionId: this.#options.sessionId,
      period: this.#options.periodOf(this.#options.clock()),
      amount: request.amount.toString(),
      at: this.#now(),
    });
    return { ok: true, reservation: this.#handle(request.key, request.amount) };
  }

  /** Settles an outcome that was unknown, once it is proven: after a lookup, or by a person. */
  resolve(key: string, outcome: { spent: Amount } | { evidence: ReleaseEvidence }): void {
    if ('spent' in outcome) this.#commit(key, outcome.spent);
    else this.#release(key, outcome.evidence);
  }

  state(key: string): ReservationState | undefined {
    return this.#entries.get(key)?.state;
  }

  available(): Amount {
    const { limits } = this.#options;
    const sessionLeft =
      limits.perSession - this.#counted((entry) => entry.sessionId === this.#options.sessionId);
    const periodLeft =
      limits.perPeriod - this.#counted((entry) => entry.period === this.#currentPeriod());
    const tightest = [limits.perCall, sessionLeft, periodLeft].reduce((low, value) =>
      value < low ? value : low
    );
    return tightest > 0n ? tightest : 0n;
  }

  snapshot(): BudgetSnapshot {
    return {
      sessionSpent: this.#counted((entry) => entry.sessionId === this.#options.sessionId),
      periodSpent: this.#counted((entry) => entry.period === this.#currentPeriod()),
      available: this.available(),
      unsettled: [...this.#entries]
        .filter(([, entry]) => entry.state === 'reserved' || entry.state === 'unknown')
        .map(([key]) => key),
    };
  }

  #refusalFor(
    request: { key: string; amount: Amount },
    available: Amount
  ): Omit<BudgetRefusal, 'available'> | undefined {
    const { amount } = request;
    if (amount <= 0n) return { reason: 'invalid_amount', requested: amount };
    if (this.#entries.has(request.key)) return { reason: 'duplicate_key', requested: amount };
    if (amount <= available) return undefined;
    const { limits } = this.#options;
    if (amount > limits.perCall) return { reason: 'over_call_limit', requested: amount };
    const sessionLeft =
      limits.perSession - this.#counted((entry) => entry.sessionId === this.#options.sessionId);
    return {
      reason: amount > sessionLeft ? 'over_session_budget' : 'over_period_budget',
      requested: amount,
    };
  }

  #handle(key: string, amount: Amount): Reservation {
    return {
      key,
      amount,
      commit: (spent) => {
        this.#commit(key, spent);
      },
      release: (evidence) => {
        this.#release(key, evidence);
      },
      markUnknown: () => {
        this.#settle(key, ['reserved'], { type: 'unknown', key, at: this.#now() });
      },
    };
  }

  #commit(key: string, spent: Amount): void {
    if (spent < 0n) throw new RangeError('spent amount must not be negative');
    this.#settle(key, ['reserved', 'unknown'], {
      type: 'commit',
      key,
      amount: spent.toString(),
      at: this.#now(),
    });
    const entry = this.#entries.get(key);
    if (entry !== undefined && spent > entry.reserved) throw new OverspendError(key);
  }

  #release(key: string, evidence: ReleaseEvidence): void {
    this.#settle(key, ['reserved', 'unknown'], { type: 'release', key, evidence, at: this.#now() });
  }

  #settle(key: string, from: ReservationState[], record: BudgetRecord): void {
    const state = this.#entries.get(key)?.state;
    if (state === undefined || !from.includes(state)) {
      throw new Error(`reservation ${key} is ${state ?? 'missing'}, cannot ${record.type}`);
    }
    this.#write(record);
  }

  #write(record: BudgetRecord): void {
    this.#journal.append(record);
    this.#replay(record);
  }

  #replay(record: BudgetRecord): void {
    if (!isBudgetRecord(record)) throw new Error('budget journal holds a malformed record');
    if (record.type === 'reserve') {
      const amount = BigInt(record.amount);
      this.#entries.set(record.key, {
        sessionId: record.sessionId,
        period: record.period,
        reserved: amount,
        spent: amount,
        state: 'reserved',
      });
      return;
    }
    const entry = this.#entries.get(record.key);
    if (entry === undefined) throw new Error(`budget journal settles unknown key ${record.key}`);
    if (record.type === 'commit')
      Object.assign(entry, { state: 'committed', spent: BigInt(record.amount) });
    else if (record.type === 'release') Object.assign(entry, { state: 'released', spent: 0n });
    else entry.state = 'unknown';
  }

  #counted(filter: (entry: Entry) => boolean): Amount {
    let total = 0n;
    for (const entry of this.#entries.values()) if (filter(entry)) total += entry.spent;
    return total;
  }

  #currentPeriod(): string {
    return this.#options.periodOf(this.#options.clock());
  }

  #now(): string {
    return this.#options.clock().toISOString();
  }
}

function assertLimits(limits: BudgetLimits): void {
  for (const [name, value] of Object.entries(limits)) {
    if (value < 0n) throw new RangeError(`budget limit ${name} must not be negative`);
  }
}
