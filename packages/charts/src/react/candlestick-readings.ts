/** The indicator values under the pointer. `null` means hidden or still warming up. */
export interface IndicatorReadings {
  rsi: number | null;
  accelerator: number | null;
  dmi: { plusDi: number | null; minusDi: number | null; adx: number | null } | null;
}

function formatReading(value: number | null, digits: number): string {
  return value === null ? 'n/a' : value.toFixed(digits);
}

/**
 * One tooltip line per visible indicator, in pane order: RSI, accelerator,
 * then DMI. RSI and DMI show one decimal place and the accelerator three
 * significant digits, since its scale follows the price.
 */
export function indicatorLines({ rsi, accelerator, dmi }: IndicatorReadings): string[] {
  const lines: string[] = [];
  if (rsi !== null) lines.push(`RSI ${rsi.toFixed(1)}`);
  if (accelerator !== null) {
    lines.push(`AC ${Number(accelerator.toPrecision(3)).toString()}`);
  }
  if (dmi) {
    lines.push(
      `+DI ${formatReading(dmi.plusDi, 1)}  -DI ${formatReading(dmi.minusDi, 1)}`,
      `ADX ${formatReading(dmi.adx, 1)}`
    );
  }
  return lines;
}
