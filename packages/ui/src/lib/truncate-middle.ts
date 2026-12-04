export interface TruncateMiddleOptions {
  head: number;
  tail: number;
}

export const ELLIPSIS = '…';

/**
 * Keeps the first `head` and last `tail` characters of a long value and puts an ellipsis
 * between them: `0x71c7656ec7ab88b098defb751b7401b5f6d8976f` becomes `0x71c7…976f`.
 * A value that would not get shorter comes back unchanged.
 */
export function truncateMiddle(value: string, { head, tail }: TruncateMiddleOptions): string {
  const headLength = toLength(head);
  const tailLength = toLength(tail);
  if (value.length <= headLength + tailLength + ELLIPSIS.length) return value;
  const end = tailLength === 0 ? '' : value.slice(-tailLength);
  return `${value.slice(0, headLength)}${ELLIPSIS}${end}`;
}

function toLength(count: number): number {
  if (!Number.isFinite(count) || count < 0) return 0;
  return Math.floor(count);
}
