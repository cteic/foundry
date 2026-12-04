# @cteic/utils

Formatting for money, numbers, dates and text, built on the `Intl` APIs that ship with every JavaScript runtime. It has no dependencies and no React, DOM or Node code, so the same functions run in a browser, Node, Cloudflare Workers and React Native.

```ts
import { formatMoney, parseMoney } from '@cteic/utils';

formatMoney(123450, 'EUR'); // '€1,234.50'
parseMoney('1.234,50', 'EUR', { locale: 'de-DE' }); // { ok: true, value: 123450n }
```

## Install

```sh
pnpm add @cteic/utils
```

## Rules

1. **Output never depends on the machine.** Every function takes a `locale`, which defaults to `'en-IE'`. Date functions take a `timeZone`, such as `'Europe/Dublin'`, and it is required. Nothing reads the system clock: `formatRelativeTime` takes `now` as a parameter. A date string must name its instant with `Z` or an offset, such as `'2026-12-03T09:30:00Z'` or `'2026-12-03T10:30:00+01:00'`. A string without one, such as `'2026-12-03T09:30:00'` or the date-only `'2026-12-03'`, throws a `RangeError`, because JavaScript would read it in the machine's time zone or as UTC midnight.
2. **Money is an integer count of minor units.** Store `123450` cents, never `1234.5` euros. A float cannot hold `0.1` exactly, so sums drift. Pass a `bigint` for amounts beyond `Number.MAX_SAFE_INTEGER`.
3. **The currency decides the decimal places.** EUR has 2, JPY has 0 and KWD has 3. `formatMoney` and `parseMoney` read this from `Intl`, so `100` means €1.00 but ¥100.
4. **Bad user input is a value, not an exception.** `parseMoney` returns `{ ok: true, value }` or `{ ok: false, reason }` and never throws. Formatting functions throw a `RangeError` on a programming mistake, such as a fractional amount or an unknown currency code.

## Functions

| Function                                   | Example                                                                              | Result                         |
| ------------------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------ |
| `formatMoney(amountMinor, currency, opts)` | `formatMoney(123450, 'EUR', { locale: 'de-DE' })`                                    | `'1.234,50 €'`                 |
| `parseMoney(input, currency, opts)`        | `parseMoney('€1,234.56', 'EUR')`                                                     | `{ ok: true, value: 123456n }` |
| `minorUnitDigits(currency)`                | `minorUnitDigits('JPY')`                                                             | `0`                            |
| `minorToDecimalString(amount, digits)`     | `minorToDecimalString(-12345n, 2)`                                                   | `'-123.45'`                    |
| `formatNumber(value, opts)`                | `formatNumber(1234567.891)`                                                          | `'1,234,567.891'`              |
| `formatPercent(value, opts)`               | `formatPercent(0.125)`                                                               | `'12.5%'`                      |
| `formatCompactNumber(value, opts)`         | `formatCompactNumber(1234)`                                                          | `'1.2K'`                       |
| `formatDate(date, opts)`                   | `formatDate('2026-12-03T09:30:00Z', { timeZone: 'Europe/Dublin' })`                  | `'3 Dec 2026'`                 |
| `formatRelativeTime(date, now, opts)`      | `formatRelativeTime('2026-12-02T09:30:00Z', '2026-12-03T09:30:00Z')`                 | `'yesterday'`                  |
| `startOfDay(date, timeZone)`               | `startOfDay('2026-12-03T23:30:00Z', 'Asia/Tokyo')`                                   | `2026-12-03T15:00:00.000Z`     |
| `isSameDay(a, b, timeZone)`                | `isSameDay('2026-12-03T23:30:00Z', '2026-12-03T01:00:00Z', 'Asia/Tokyo')`            | `false`                        |
| `toDayKey(date, timeZone)`                 | `toDayKey('2026-12-03T23:30:00Z', 'Asia/Tokyo')`                                     | `'2026-12-04'`                 |
| `toDate(input)`                            | `toDate(1796290200000)`                                                              | a `Date`                       |
| `truncateMiddle(value, { head, tail })`    | `truncateMiddle('0x71c7656ec7ab88b098defb751b7401b5f6d8976f', { head: 6, tail: 4 })` | `'0x71c7…976f'`                |
| `pluralise(count, forms, locale)`          | `pluralise(3, { one: '{count} item', other: '{count} items' })`                      | `'3 items'`                    |

Dates accept a `Date`, a millisecond timestamp or an ISO 8601 date-time string with `Z` or an offset.

## Money

`formatMoney` options:

| Option        | Values                                                        | Default    |
| ------------- | ------------------------------------------------------------- | ---------- |
| `locale`      | Any BCP 47 tag                                                | `'en-IE'`  |
| `display`     | `'symbol'` (€), `'code'` (EUR), `'name'` (euros)              | `'symbol'` |
| `signDisplay` | `'auto'`, `'always'`, `'exceptZero'`, `'negative'`, `'never'` | `'auto'`   |
| `compact`     | `true` gives `€1.2K`                                          | `false`    |

`parseMoney` reads what a person typed, using the group and decimal separators of the locale. It accepts the currency symbol or code at either end, a leading or trailing minus sign, and the locale's own digits. It ignores Unicode direction marks, which Arabic and Hebrew formats put around numbers. An unknown currency code, such as `'ZZZ'`, fails with `invalid-currency`.

- **Separators follow the locale, strictly.** In `de-DE`, `.` groups thousands and `,` marks decimals. A group separator must sit before exactly three digits. So `'1.5'` in `de-DE` fails with `invalid-grouping` instead of being read as fifteen euros.
- **Extra decimal places round half away from zero.** `'1.005'` EUR becomes `101n`. Pass `excessDigits: 'reject'` to fail with `too-many-decimals` instead.
- **No floating-point maths.** The string is split into digits and joined into a `bigint`.

Failure reasons: `empty`, `invalid-locale`, `invalid-currency`, `invalid-number`, `invalid-grouping`, `too-many-decimals`.

## Dates

`startOfDay`, `isSameDay` and `toDayKey` answer "which calendar day is this in that time zone?". Use `toDayKey` as a key when you group a list by day. `startOfDay` copes with clock changes: on a day when the clocks skip midnight, it returns the first time that exists. On a day when midnight happens twice, it returns the first one.

`formatRelativeTime` counts whole units, so 59 minutes and 59 seconds is `'59 minutes ago'`, not `'1 hour ago'`. A month is 30 days and a year is 365 days.

## Runtime support

The output comes from the runtime's `Intl` data (ICU), so a different ICU version can change spacing or abbreviations. The tests pin output for Node 24. `formatMoney` passes the amount to `Intl.NumberFormat` as a decimal string to keep large amounts exact, which needs ES2023 `Intl.NumberFormat` support. On React Native, check that the Hermes build provides `Intl.PluralRules`, `Intl.RelativeTimeFormat` and string input to `Intl.NumberFormat`, and add polyfills where it does not.

## Licence

MIT
