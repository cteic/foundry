import type { Finding } from './records.ts';

export type Verdict = 'pass' | 'warn' | 'fail';

export interface Report {
  verdict: Verdict;
  strict: boolean;
  adrDir: string;
  rfcDir: string;
  adrs: number;
  rfcs: number;
  base: { ref: string; sha: string } | undefined;
  findings: Finding[];
}

function plural(count: number, noun: string): string {
  return `${String(count)} ${noun}${count === 1 ? '' : 's'}`;
}

export function decideVerdict(findings: number, isStrict: boolean): Verdict {
  if (findings === 0) {
    return 'pass';
  }
  return isStrict ? 'fail' : 'warn';
}

export function formatReport(report: Report): string {
  const warnOnly =
    report.verdict === 'warn' ? '  (warn only: exit code stays 0. Pass --strict to fail)' : '';
  const frozen =
    report.base === undefined
      ? '  frozen records not checked: pass --base <ref> to compare with a base'
      : `  frozen records compared with ${report.base.ref} (${report.base.sha.slice(0, 7)})`;
  const output = [
    `decision-records: ${report.verdict.toUpperCase()}${warnOnly}`,
    `  ${plural(report.adrs, 'ADR')} in ${report.adrDir}`,
    `  ${plural(report.rfcs, 'RFC')} in ${report.rfcDir}`,
    frozen,
  ];
  for (const finding of report.findings) {
    output.push('', `  ${finding.path}  [${finding.rule}]`, `    ${finding.message}`);
  }
  return `${output.join('\n')}\n`;
}
