/** Always the same length, so the mask does not tell an onlooker how long the secret is. */
export const SECRET_MASK = '••••••••';

export interface MaskedSecret {
  /** The characters shown in place of the hidden part. */
  mask: string;
  /** The last characters, shown so a person can tell two secrets apart. Empty when none. */
  tail: string;
}

/**
 * Hides a secret behind a fixed-length mask and keeps the last `visibleTail` characters. A tail
 * that would show half the secret or more is dropped, so a short secret is never mostly visible.
 */
export function maskSecret(value: string, visibleTail: number): MaskedSecret {
  const tailLength = Number.isFinite(visibleTail) ? Math.max(0, Math.floor(visibleTail)) : 0;
  if (tailLength === 0 || tailLength * 2 > value.length) return { mask: SECRET_MASK, tail: '' };
  return { mask: SECRET_MASK, tail: value.slice(-tailLength) };
}

/** The words a screen reader reads in place of the mask. */
export function describeMaskedSecret(hiddenLabel: string, tail: string): string {
  return tail === '' ? hiddenLabel : `${hiddenLabel}, ends with ${tail}`;
}
