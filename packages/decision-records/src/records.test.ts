import { describe, expect, it } from 'vitest';

import { bodyOf, checkFolder, checkFrozen, parseStatus, type MarkdownFile } from './records.ts';

function record(name: string, status: string): MarkdownFile {
  return { name, text: `# Title\n\n- Status: ${status}\n- Date: 2026-01-05\n\nBody.\n` };
}

function rules(files: MarkdownFile[] | undefined, kind: 'adr' | 'rfc' = 'adr'): string[] {
  return checkFolder(kind, 'docs/x', files).map((finding) => finding.rule);
}

describe('parseStatus', () => {
  it.each([
    ['- Status: accepted\n', 'accepted'],
    ['Status: Accepted.\n', 'accepted'],
    ['* status:  superseded  by 0007\n', 'superseded by 0007'],
    ['# Title\n\nNo such line.\n', undefined],
  ])('reads %j as %j', (text, expected) => {
    expect(parseStatus(text)).toBe(expected);
  });
});

describe('checkFolder', () => {
  it('passes a folder of well-formed records, a template and a README', () => {
    const files = [
      record('0001-use-postgres.md', 'superseded by 0002'),
      record('0002-use-sqlite.md', 'accepted'),
      record('template.md', 'proposed'),
      { name: 'README.md', text: 'About this folder.\n' },
    ];

    expect(rules(files)).toEqual([]);
  });

  it('reports a missing ADR folder, and accepts a missing RFC folder', () => {
    expect(rules(undefined)).toEqual(['missing-adr-dir']);
    expect(rules(undefined, 'rfc')).toEqual([]);
  });

  it('reports an ADR folder with no record, so a template alone does not pass', () => {
    expect(rules([record('template.md', 'proposed')])).toEqual(['no-adrs']);
    expect(rules([record('template.md', 'draft')], 'rfc')).toEqual([]);
  });

  it.each(['1-short.md', '0001_snake_case.md', '0001-Title-Case.md', 'notes.md', '0001-.md'])(
    'reports the malformed name %s',
    (name) => {
      expect(rules([record('0002-fine.md', 'accepted'), record(name, 'accepted')])).toEqual([
        'malformed-name',
      ]);
    }
  );

  it('reports the second record that takes a number, and names the first', () => {
    const findings = checkFolder('adr', 'docs/adr', [
      record('0001-first.md', 'accepted'),
      record('0001-second.md', 'accepted'),
    ]);

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      rule: 'duplicate-number',
      path: 'docs/adr/0001-second.md',
    });
    expect(findings[0]?.message).toContain('0001-first.md');
  });

  it('reports a record with no status line', () => {
    expect(rules([{ name: '0001-first.md', text: '# Title\n\nBody.\n' }])).toEqual([
      'missing-status',
    ]);
  });

  it.each([
    ['adr', 'done'],
    ['adr', 'draft'],
    ['adr', 'superseded'],
    ['rfc', 'proposed'],
    ['rfc', 'superseded by 0002'],
  ] as const)('reports the %s status "%s"', (kind, status) => {
    expect(rules([record('0001-first.md', status)], kind)).toEqual(['invalid-status']);
  });

  it.each(['draft', 'accepted', 'rejected', 'withdrawn', 'implemented'])(
    'accepts the RFC status "%s"',
    (status) => {
      expect(rules([record('0001-first.md', status)], 'rfc')).toEqual([]);
    }
  );

  it('reports a record superseded by itself or by a record that does not exist', () => {
    expect(rules([record('0001-first.md', 'superseded by 0001')])).toEqual([
      'superseded-by-unknown',
    ]);
    expect(rules([record('0001-first.md', 'superseded by 0009')])).toEqual([
      'superseded-by-unknown',
    ]);
  });
});

describe('checkFrozen', () => {
  const path = 'docs/adr/0001-first.md';
  const accepted = record('0001-first.md', 'accepted').text;

  function frozenRules(baseText: string, headText: string | undefined): string[] {
    return checkFrozen(path, baseText, headText).map((finding) => finding.rule);
  }

  it('allows an unchanged record and a change from accepted to superseded', () => {
    expect(frozenRules(accepted, accepted)).toEqual([]);
    expect(frozenRules(accepted, record('0001-first.md', 'superseded by 0002').text)).toEqual([]);
  });

  it('reports an edit to the body of an accepted record', () => {
    expect(frozenRules(accepted, accepted.replace('Body.', 'A different body.'))).toEqual([
      'frozen-body-edited',
    ]);
  });

  it('reports a body edit hidden behind a change to superseded', () => {
    const head = record('0001-first.md', 'superseded by 0002').text.replace('Body.', 'Other.');

    expect(frozenRules(accepted, head)).toEqual(['frozen-body-edited']);
  });

  it('reads a CRLF checkout of an unchanged record as unchanged', () => {
    const crlf = accepted.replace(/\n/g, '\r\n');

    expect(frozenRules(accepted, crlf)).toEqual([]);
    expect(frozenRules(accepted, crlf.replace('Body.', 'Other.'))).toEqual(['frozen-body-edited']);
  });

  it.each(['proposed', 'rejected'])('reports accepted moving to %s', (status) => {
    expect(frozenRules(accepted, record('0001-first.md', status).text)).toEqual([
      'frozen-status-changed',
    ]);
  });

  it('reports an accepted record that was deleted or renamed', () => {
    expect(frozenRules(accepted, undefined)).toEqual(['frozen-record-removed']);
  });

  it('freezes rejected and superseded records as well', () => {
    const superseded = record('0001-first.md', 'superseded by 0002').text;

    expect(frozenRules(superseded, record('0001-first.md', 'accepted').text)).toEqual([
      'frozen-status-changed',
    ]);
    expect(frozenRules(record('0001-first.md', 'rejected').text, undefined)).toEqual([
      'frozen-record-removed',
    ]);
  });

  it('leaves a proposed record free to change or go', () => {
    const proposed = record('0001-first.md', 'proposed').text;

    expect(frozenRules(proposed, accepted.replace('Body.', 'Rewritten.'))).toEqual([]);
    expect(frozenRules(proposed, undefined)).toEqual([]);
  });
});

describe('bodyOf', () => {
  it('drops only the status line', () => {
    expect(bodyOf('# T\n\n- Status: accepted\n- Date: 2026-01-05\n')).toBe(
      '# T\n\n\n- Date: 2026-01-05\n'
    );
  });
});
