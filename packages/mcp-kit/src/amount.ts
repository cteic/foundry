export type Amount = bigint;

const DECIMAL_INTEGER = /^(0|[1-9][0-9]*)$/;

export function parseAmount(value: unknown): Amount | undefined {
  if (typeof value === 'bigint') return value >= 0n ? value : undefined;
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value >= 0 ? BigInt(value) : undefined;
  }
  if (typeof value === 'string' && DECIMAL_INTEGER.test(value)) return BigInt(value);
  return undefined;
}

export function toSmallestUnit(whole: number, perWhole: bigint): Amount {
  if (!Number.isSafeInteger(whole) || whole < 0) {
    throw new RangeError('whole amount must be a safe non-negative integer');
  }
  return BigInt(whole) * perWhole;
}

export function minAmount(first: Amount, ...rest: Amount[]): Amount {
  return rest.reduce((low, value) => (value < low ? value : low), first);
}
