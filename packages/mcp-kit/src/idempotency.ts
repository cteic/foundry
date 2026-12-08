import { memoryJournal, type Journal } from './journal.ts';
import { canonicalJson, isRecord, type JsonValue } from './json.ts';

export type IdempotencyRecord =
  | { type: 'begin'; key: string; fingerprint: string; at: string }
  | { type: 'finish'; key: string; outcome: JsonValue; at: string }
  | { type: 'abandon'; key: string; at: string };

export interface IdempotencyStoreOptions<Outcome extends JsonValue> {
  /** Checks an outcome read back from storage. */
  isOutcome: (value: unknown) => value is Outcome;
  journal?: Journal<IdempotencyRecord>;
  clock?: () => Date;
}

/** What `begin` found for a key. */
export type BeginResult<Outcome> =
  | { state: 'started'; finish: (outcome: Outcome) => void; abandon: () => void }
  | { state: 'in_flight'; settled: Promise<Outcome> }
  | { state: 'done'; outcome: Outcome }
  | { state: 'unresolved' }
  | { state: 'conflict' };

/** Rejects the waiters of an `in_flight` key whose first call abandoned it. */
export class IdempotencyAbandonedError extends Error {
  constructor(key: string) {
    super(`the first call with key ${key} stopped before acting; retry it`);
    this.name = 'IdempotencyAbandonedError';
  }
}

interface Pending<Outcome> {
  settled: Promise<Outcome>;
  resolve: (outcome: Outcome) => void;
  reject: (error: Error) => void;
}

/**
 * Remembers the outcome of every side effect by its idempotency key. A repeated key with the
 * same arguments gets the recorded outcome and acts again never. `begin` is synchronous and
 * writes before it returns, so two parallel calls with one key cannot both start.
 *
 * | Key was                                  | `begin` returns                           |
 * | ---------------------------------------- | ----------------------------------------- |
 * | never seen                               | `started`: act, then `finish` or `abandon` |
 * | started in this process, not finished    | `in_flight`: await `settled`              |
 * | finished                                 | `done` with the recorded outcome          |
 * | started before a restart, never finished | `unresolved`: the effect may have happened |
 * | seen with different arguments            | `conflict`                                |
 */
export class IdempotencyStore<Outcome extends JsonValue> {
  readonly #journal: Journal<IdempotencyRecord>;
  readonly #clock: () => Date;
  readonly #isOutcome: (value: unknown) => value is Outcome;
  readonly #fingerprints = new Map<string, string>();
  readonly #outcomes = new Map<string, Outcome>();
  readonly #pending = new Map<string, Pending<Outcome>>();

  constructor(options: IdempotencyStoreOptions<Outcome>) {
    this.#journal = options.journal ?? memoryJournal();
    this.#clock = options.clock ?? (() => new Date());
    this.#isOutcome = options.isOutcome;
    for (const record of this.#journal.load()) this.#replay(record);
  }

  begin(key: string, args: JsonValue): BeginResult<Outcome> {
    const fingerprint = canonicalJson(args);
    const known = this.#fingerprints.get(key);
    if (known === undefined) return this.#start(key, fingerprint);
    if (known !== fingerprint) return { state: 'conflict' };
    const outcome = this.#outcomes.get(key);
    if (outcome !== undefined) return { state: 'done', outcome };
    const pending = this.#pending.get(key);
    if (pending !== undefined) return { state: 'in_flight', settled: pending.settled };
    return { state: 'unresolved' };
  }

  /** What `begin` would find, without starting anything. */
  peek(key: string, args: JsonValue): BeginResult<Outcome>['state'] | 'new' {
    const known = this.#fingerprints.get(key);
    if (known === undefined) return 'new';
    if (known !== canonicalJson(args)) return 'conflict';
    if (this.#outcomes.has(key)) return 'done';
    return this.#pending.has(key) ? 'in_flight' : 'unresolved';
  }

  /** Records an outcome for a key left unresolved by a restart, once a person or a lookup knows it. */
  resolve(key: string, outcome: Outcome): void {
    if (!this.#fingerprints.has(key) || this.#outcomes.has(key) || this.#pending.has(key)) {
      throw new Error(`key ${key} is not unresolved`);
    }
    this.#write({ type: 'finish', key, outcome, at: this.#now() });
  }

  #start(key: string, fingerprint: string): BeginResult<Outcome> {
    this.#write({ type: 'begin', key, fingerprint, at: this.#now() });
    const pending = createPending<Outcome>();
    this.#pending.set(key, pending);
    return {
      state: 'started',
      finish: (outcome) => {
        this.#assertPending(key, pending);
        this.#write({ type: 'finish', key, outcome, at: this.#now() });
        this.#pending.delete(key);
        pending.resolve(outcome);
      },
      abandon: () => {
        this.#assertPending(key, pending);
        this.#write({ type: 'abandon', key, at: this.#now() });
        this.#pending.delete(key);
        pending.reject(new IdempotencyAbandonedError(key));
      },
    };
  }

  #assertPending(key: string, pending: Pending<Outcome>): void {
    if (this.#pending.get(key) !== pending) throw new Error(`key ${key} is already settled`);
  }

  #write(record: IdempotencyRecord): void {
    this.#journal.append(record);
    this.#replay(record);
  }

  #replay(record: IdempotencyRecord): void {
    if (!isIdempotencyRecord(record))
      throw new Error('idempotency journal holds a malformed record');
    if (record.type === 'begin') this.#fingerprints.set(record.key, record.fingerprint);
    else if (record.type === 'abandon') this.#fingerprints.delete(record.key);
    else if (this.#isOutcome(record.outcome)) this.#outcomes.set(record.key, record.outcome);
    else throw new Error(`idempotency journal holds an invalid outcome for ${record.key}`);
  }

  #now(): string {
    return this.#clock().toISOString();
  }
}

function createPending<Outcome>(): Pending<Outcome> {
  const { promise, resolve, reject } = Promise.withResolvers<Outcome>();
  promise.catch(() => undefined);
  return { settled: promise, resolve, reject };
}

export function isIdempotencyRecord(value: unknown): value is IdempotencyRecord {
  if (!isRecord(value) || typeof value.key !== 'string' || typeof value.at !== 'string')
    return false;
  if (value.type === 'begin') return typeof value.fingerprint === 'string';
  if (value.type === 'finish') return 'outcome' in value;
  return value.type === 'abandon';
}
