import type { Finding } from './check.ts';

function cell(text: string): string {
  return text.replaceAll('|', '\\|').replaceAll('\n', ' ');
}

export function renderTable(findings: readonly Finding[]): string {
  if (findings.length === 0) return 'site-check: no defects found.';
  return [
    '| Page | Rule | Defect |',
    '| --- | --- | --- |',
    ...findings.map(
      (finding) => `| \`${finding.page}\` | ${finding.rule} | ${cell(finding.message)} |`
    ),
  ].join('\n');
}
