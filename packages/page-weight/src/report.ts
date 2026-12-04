import type { PageMeasurement } from './measure.ts';

export function formatBytes(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} kB`;
}

function isMeasurement(value: unknown): value is Pick<PageMeasurement, 'name' | 'size'> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    'size' in value &&
    typeof value.size === 'number'
  );
}

/** Read the `--json` output of an earlier run, usually the base commit's. */
export function parseBase(text: string): Map<string, number> {
  const parsed: unknown = JSON.parse(text);
  if (!Array.isArray(parsed)) {
    throw new Error('the base file is not a list of measurements');
  }
  return new Map(parsed.filter(isMeasurement).map((row) => [row.name, row.size]));
}

function baseCell(base: ReadonlyMap<string, number>, row: PageMeasurement): string {
  const before = base.get(row.name);
  if (before === undefined) {
    return 'new';
  }
  const diff = row.size - before;
  if (diff === 0) {
    return 'no change';
  }
  return `${diff > 0 ? '+' : '-'}${formatBytes(Math.abs(diff))}`;
}

export function renderTable(
  rows: readonly PageMeasurement[],
  base?: ReadonlyMap<string, number>
): string {
  const lines =
    base === undefined
      ? ['| Page | HTML + CSS + JS (gz) | Budget | Status |', '| --- | ---: | ---: | :---: |']
      : [
          '| Page | HTML + CSS + JS (gz) | vs base | Budget | Status |',
          '| --- | ---: | ---: | ---: | :---: |',
        ];
  for (const row of rows) {
    const change = base === undefined ? '' : ` ${baseCell(base, row)} |`;
    lines.push(
      `| \`${row.name}\` | ${formatBytes(row.size)} |${change} ${formatBytes(row.budget)} | ${row.status} |`
    );
  }
  return lines.join('\n');
}
