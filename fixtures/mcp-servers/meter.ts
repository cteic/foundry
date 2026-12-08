/**
 * The upstream that spends: it runs a job and charges credits for it. Credits stand for any
 * metered resource (money, API credits, compute minutes), counted in the smallest unit.
 */
export type MeterOutcome = { status: 'charged'; charged: bigint } | { status: 'rejected' };

export interface MeterRequest {
  job: string;
  /** The meter must refuse to charge more than this. */
  maxCost: bigint;
  /** Passed upstream, so a retry after a lost answer cannot charge twice there either. */
  key: string;
  signal: AbortSignal;
}

export interface Meter {
  /** Resolves only with a final answer. Throws when the answer is lost: a timeout, a dropped connection. */
  run: (request: MeterRequest) => Promise<MeterOutcome>;
  /** Looks up an earlier run by key, to settle an outcome that was unknown. */
  status: (key: string) => Promise<MeterOutcome | 'pending' | 'not_found'>;
}
