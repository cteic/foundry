/**
 * Amounts are integers in the smallest unit the resource has: cents, thousandths of a credit,
 * tokens. Never a float, never a rounded larger unit: 30 charges of 999 thousandths are 29,970
 * thousandths, not 0 whole units.
 */
export type Amount = bigint;

const DECIMAL_INTEGER = /^(0|[1-9][0-9]*)$/;

/**
 * Reads an amount from a tool argument or a stored record: a safe non-negative integer number,
 * or a string of decimal digits. Anything else, a fraction included, is `undefined`.
 */
export function parseAmount(value: unknown): Amount | undefined {
  if (typeof value === 'bigint') return value >= 0n ? value : undefined;
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value >= 0 ? BigInt(value) : undefined;
  }
  if (typeof value === 'string' && DECIMAL_INTEGER.test(value)) return BigInt(value);
  return undefined;
}

/** Converts a count of a larger unit to the smallest one, exactly: `toSmallestUnit(21, 1000n)`. */
export function toSmallestUnit(whole: number, perWhole: bigint): Amount {
  if (!Number.isSafeInteger(whole) || whole < 0) {
    throw new RangeError('whole amount must be a safe non-negative integer');
  }
  return BigInt(whole) * perWhole;
}

export function minAmount(first: Amount, ...rest: Amount[]): Amount {
  return rest.reduce((low, value) => (value < low ? value : low), first);
}
