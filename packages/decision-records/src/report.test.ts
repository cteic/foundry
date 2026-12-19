import { describe, expect, it } from 'vitest';

import { decideVerdict, formatReport, type Report } from './report.ts';

const clean: Report = {
  verdict: 'pass',
  strict: false,
  adrDir: 'docs/adr',
  rfcDir: 'docs/rfcs',
  adrs: 2,
  rfcs: 1,
  base: { ref: 'origin/dev', sha: '0123456789abcdef' },
  findings: [],
};

describe('decideVerdict', () => {
  it('passes with no finding, warns by default and fails when strict', () => {
    expect(decideVerdict(0, true)).toBe('pass');
    expect(decideVerdict(2, false)).toBe('warn');
    expect(decideVerdict(2, true)).toBe('fail');
  });
});

describe('formatReport', () => {
  it('prints the counts and the base', () => {
    expect(formatReport(clean)).toBe(
      [
        'decision-records: PASS',
        '  2 ADRs in docs/adr',
        '  1 RFC in docs/rfcs',
        '  frozen records compared with origin/dev (0123456)',
        '',
      ].join('\n')
    );
  });

  it('says so when it compared with no base', () => {
    expect(formatReport({ ...clean, base: undefined })).toContain('frozen records not checked');
  });

  it('lists each finding with its rule, and says a warning does not fail', () => {
    const text = formatReport({
      ...clean,
      verdict: 'warn',
      findings: [{ rule: 'missing-status', path: 'docs/adr/0002-b.md', message: 'Add a status.' }],
    });

    expect(text).toContain('decision-records: WARN  (warn only: exit code stays 0.');
    expect(text).toContain('  docs/adr/0002-b.md  [missing-status]\n    Add a status.');
  });
});
