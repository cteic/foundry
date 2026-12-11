export type MeterOutcome = { status: 'charged'; charged: bigint } | { status: 'rejected' };

export interface MeterRequest {
  job: string;
  maxCost: bigint;
  key: string;
  signal: AbortSignal;
}

export interface Meter {
  run: (request: MeterRequest) => Promise<MeterOutcome>;
  status: (key: string) => Promise<MeterOutcome | 'pending' | 'not_found'>;
}
