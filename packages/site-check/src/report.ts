import type { Finding } from './check.ts';

/** Text that a Markdown table cell shows as written: no new column, no HTML tag. */
function cell(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('|', '\\|')
    .replaceAll('\n', ' ');
}

function codeCell(text: string): string {
  return `\`${text.replaceAll('|', '\\|').replaceAll('\n', ' ')}\``;
}

export function renderTable(findings: readonly Finding[]): string {
  if (findings.length === 0) return 'site-check: no defects found.';
  return [
    '| Page | Rule | Defect |',
    '| --- | --- | --- |',
    ...findings.map(
      (finding) => `| ${codeCell(finding.page)} | ${finding.rule} | ${cell(finding.message)} |`
    ),
  ].join('\n');
}
