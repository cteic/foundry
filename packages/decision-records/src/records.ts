export type Kind = 'adr' | 'rfc';

export interface MarkdownFile {
  name: string;
  text: string;
}

export interface Finding {
  rule: string;
  path: string;
  message: string;
}

export const adrStatuses = ['proposed', 'accepted', 'rejected', 'superseded by NNNN'];
export const rfcStatuses = ['draft', 'accepted', 'rejected', 'withdrawn', 'implemented'];

const notRecords = ['README.md', 'template.md'];
const namePattern = /^(\d{4})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const statusPattern = /^(?:[-*] )?status:[ \t]*(.*)$/im;
const supersededPattern = /^superseded by (\d{4})$/;
const fixedAdrStatuses = ['proposed', 'accepted', 'rejected'];

export function numberOf(name: string): string | undefined {
  return namePattern.exec(name)?.[1];
}

export function parseStatus(text: string): string | undefined {
  const value = statusPattern.exec(text)?.[1];
  if (value === undefined) {
    return undefined;
  }
  return value.trim().replace(/\.$/, '').replace(/\s+/g, ' ').toLowerCase();
}

export function bodyOf(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(statusPattern, '');
}

export function supersededBy(status: string): string | undefined {
  return supersededPattern.exec(status)?.[1];
}

function isValidStatus(kind: Kind, status: string): boolean {
  if (kind === 'rfc') {
    return rfcStatuses.includes(status);
  }
  return fixedAdrStatuses.includes(status) || supersededBy(status) !== undefined;
}

export function recordsIn(files: readonly MarkdownFile[]): MarkdownFile[] {
  return files.filter((file) => numberOf(file.name) !== undefined);
}

function checkNames(dir: string, files: readonly MarkdownFile[]): Finding[] {
  const findings: Finding[] = [];
  const firstByNumber = new Map<string, string>();
  for (const { name } of files.filter((file) => !notRecords.includes(file.name))) {
    const number = numberOf(name);
    const first = number === undefined ? undefined : firstByNumber.get(number);
    if (number === undefined) {
      findings.push({
        rule: 'malformed-name',
        path: `${dir}/${name}`,
        message:
          'Name it NNNN-short-title.md: four digits, then lower-case words joined by hyphens.',
      });
    } else if (first === undefined) {
      firstByNumber.set(number, name);
    } else {
      findings.push({
        rule: 'duplicate-number',
        path: `${dir}/${name}`,
        message: `Number ${number} is already used by ${first}. Take the next free number.`,
      });
    }
  }
  return findings;
}

function checkStatuses(kind: Kind, dir: string, records: readonly MarkdownFile[]): Finding[] {
  const allowed = (kind === 'adr' ? adrStatuses : rfcStatuses).join(', ');
  const numbers = new Set(records.map((record) => numberOf(record.name)));
  const findings: Finding[] = [];
  for (const record of records) {
    const path = `${dir}/${record.name}`;
    const status = parseStatus(record.text);
    const target = status === undefined ? undefined : supersededBy(status);
    if (status === undefined) {
      findings.push({
        rule: 'missing-status',
        path,
        message: `Add a "Status: <value>" line. Allowed: ${allowed}.`,
      });
    } else if (!isValidStatus(kind, status)) {
      findings.push({
        rule: 'invalid-status',
        path,
        message: `Status "${status}" is not allowed. Allowed: ${allowed}.`,
      });
    } else if (target !== undefined && (!numbers.has(target) || target === numberOf(record.name))) {
      findings.push({
        rule: 'superseded-by-unknown',
        path,
        message: `Status names record ${target}, which is not another record in ${dir}.`,
      });
    }
  }
  return findings;
}

export function checkFolder(
  kind: Kind,
  dir: string,
  files: readonly MarkdownFile[] | undefined
): Finding[] {
  if (files === undefined) {
    return kind === 'rfc'
      ? []
      : [
          {
            rule: 'missing-adr-dir',
            path: dir,
            message: `Create ${dir} and record the first decision in ${dir}/0001-<short-title>.md.`,
          },
        ];
  }
  const records = recordsIn(files);
  const empty: Finding[] =
    kind === 'adr' && records.length === 0
      ? [
          {
            rule: 'no-adrs',
            path: dir,
            message: `${dir} holds no record. Record the first decision in ${dir}/0001-<short-title>.md.`,
          },
        ]
      : [];
  return [...empty, ...checkNames(dir, files), ...checkStatuses(kind, dir, records)];
}

function isFrozen(status: string | undefined): boolean {
  return status === 'accepted' || status === 'rejected' || supersededBy(status ?? '') !== undefined;
}

export function checkFrozen(
  path: string,
  baseText: string,
  headText: string | undefined
): Finding[] {
  const baseStatus = parseStatus(baseText);
  if (!isFrozen(baseStatus)) {
    return [];
  }
  if (headText === undefined) {
    return [
      {
        rule: 'frozen-record-removed',
        path,
        message: `This record was "${String(baseStatus)}" on the base. Never delete or rename it. Supersede it with a new record.`,
      },
    ];
  }
  const findings: Finding[] = [];
  const headStatus = parseStatus(headText);
  const isSuperseding = baseStatus === 'accepted' && supersededBy(headStatus ?? '') !== undefined;
  if (headStatus !== baseStatus && !isSuperseding) {
    findings.push({
      rule: 'frozen-status-changed',
      path,
      message: `Status went from "${String(baseStatus)}" to "${String(headStatus)}". The only change allowed is accepted to superseded by NNNN.`,
    });
  }
  if (bodyOf(headText) !== bodyOf(baseText)) {
    findings.push({
      rule: 'frozen-body-edited',
      path,
      message: `This record was "${String(baseStatus)}" on the base, so its text is frozen. Write a new record that supersedes it.`,
    });
  }
  return findings;
}
