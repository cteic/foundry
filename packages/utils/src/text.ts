import { DEFAULT_LOCALE } from './locale.ts';

export interface TruncateMiddleOptions {
  /** Characters to keep at the start. */
  head: number;
  /** Characters to keep at the end. */
  tail: number;
  /** Defaults to the single character `…`. */
  ellipsis?: string;
}

/**
 * Shortens a long value by cutting out the middle, for hashes and wallet addresses.
 * Counts Unicode code points, so it never splits an emoji or other surrogate pair.
 *
 * `truncateMiddle('0x71c7656ec7ab88b098defb751b7401b5f6d8976f', { head: 6, tail: 4 })` returns `'0x71c7…976f'`.
 */
export function truncateMiddle(value: string, options: TruncateMiddleOptions): string {
  const ellipsis = options.ellipsis ?? '…';
  const characters = Array.from(value);
  const head = Math.max(0, Math.floor(options.head));
  const tail = Math.max(0, Math.floor(options.tail));
  if (characters.length <= head + tail + Array.from(ellipsis).length) return value;
  const end = tail === 0 ? '' : characters.slice(-tail).join('');
  return `${characters.slice(0, head).join('')}${ellipsis}${end}`;
}

/**
 * One wording per plural category. `other` is required. The others fall back to `other`.
 * `{count}` in a form is replaced with the count, formatted for the locale.
 */
export interface PluralForms {
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}

/**
 * Picks the wording that matches a count, using the plural rules of the locale.
 *
 * `pluralise(3, { one: '{count} item', other: '{count} items' })` returns `'3 items'`.
 */
export function pluralise(
  count: number,
  forms: PluralForms,
  locale: string = DEFAULT_LOCALE
): string {
  const category = new Intl.PluralRules(locale).select(count);
  const form = forms[category] ?? forms.other;
  return form.replaceAll('{count}', new Intl.NumberFormat(locale).format(count));
}
