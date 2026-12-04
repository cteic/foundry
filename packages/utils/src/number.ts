import { DEFAULT_LOCALE } from './locale.ts';
import type { SignDisplay } from './money.ts';

export interface FormatNumberOptions {
  locale?: string;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  signDisplay?: SignDisplay;
}

export interface FormatCompactNumberOptions {
  locale?: string;
  /** `short` gives `1.2K`. `long` gives `1.2 thousand`. Defaults to `short`. */
  display?: 'short' | 'long';
}

function fractionOptions(options: FormatNumberOptions): Intl.NumberFormatOptions {
  return {
    ...(options.minimumFractionDigits === undefined
      ? {}
      : { minimumFractionDigits: options.minimumFractionDigits }),
    ...(options.maximumFractionDigits === undefined
      ? {}
      : { maximumFractionDigits: options.maximumFractionDigits }),
  };
}

/** `formatNumber(1234567.891)` returns `'1,234,567.891'`. */
export function formatNumber(value: number | bigint, options: FormatNumberOptions = {}): string {
  return new Intl.NumberFormat(options.locale ?? DEFAULT_LOCALE, {
    ...fractionOptions(options),
    signDisplay: options.signDisplay ?? 'auto',
  }).format(value);
}

/**
 * Formats a ratio as a percentage. The input is a fraction of one, so `0.125` means 12.5 percent.
 * Shows at most one decimal place unless `maximumFractionDigits` says otherwise.
 *
 * `formatPercent(0.125)` returns `'12.5%'`.
 */
export function formatPercent(value: number, options: FormatNumberOptions = {}): string {
  return new Intl.NumberFormat(options.locale ?? DEFAULT_LOCALE, {
    style: 'percent',
    ...fractionOptions({
      maximumFractionDigits: Math.max(1, options.minimumFractionDigits ?? 0),
      ...options,
    }),
    signDisplay: options.signDisplay ?? 'auto',
  }).format(value);
}

/** `formatCompactNumber(1234)` returns `'1.2K'`. */
export function formatCompactNumber(
  value: number | bigint,
  options: FormatCompactNumberOptions = {}
): string {
  return new Intl.NumberFormat(options.locale ?? DEFAULT_LOCALE, {
    notation: 'compact',
    compactDisplay: options.display ?? 'short',
  }).format(value);
}
