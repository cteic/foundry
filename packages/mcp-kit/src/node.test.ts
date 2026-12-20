import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { isBudgetRecord } from './budget-records.ts';
import { BudgetLedger } from './budget.ts';
import { JournalCorruptError, JournalLockedError, openFileJournal } from './node.ts';

function journalPath(): string {
  return join(mkdtempSync(join(tmpdir(), 'mcp-kit-')), 'state', 'budget.jsonl');
}

function openLedger(path: string) {
  const journal = openFileJournal({ path, isEntry: isBudgetRecord, isDurable: false });
  const ledger = new BudgetLedger({
    limits: { perCall: 1_000n, perSession: 1_000n, perPeriod: 250n },
    sessionId: 'one',
    journal,
  });
  return { journal, ledger };
}

describe('openFileJournal', () => {
  it('refuses a second writer on the same file in this process', () => {
    const path = journalPath();
    const first = openLedger(path);

    expect(() => openLedger(path)).toThrow(JournalLockedError);
    first.journal.close();
  });

  it('refuses a second writer in another process, so two servers cannot each spend the budget', () => {
    const path = journalPath();
    const first = openLedger(path);
    const script = `
      import { openFileJournal } from ${JSON.stringify(new URL('./node.ts', import.meta.url).href)};
      try { openFileJournal({ path: ${JSON.stringify(path)}, isEntry: () => true }); console.log('opened'); }
      catch (error) { console.log(error.name); }
    `;

    const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      encoding: 'utf8',
    });

    expect(output.trim()).toBe('JournalLockedError');
    first.journal.close();
  });

  it('keeps budgets across a restart', () => {
    const path = journalPath();
    const first = openLedger(path);
    first.ledger.reserve({ key: 'a', amount: 200n });
    first.journal.close();

    const second = openLedger(path);

    expect(second.ledger.reserve({ key: 'b', amount: 100n })).toMatchObject({
      ok: false,
      refusal: { reason: 'over_period_budget', available: 50n },
    });
    expect(second.ledger.state('a')).toBe('unknown');
    second.journal.close();
  });

  it('takes over a lock left by a process on this host that has exited', () => {
    const path = journalPath();
    openLedger(path).journal.close();
    writeFileSync(`${path}.lock`, JSON.stringify({ pid: 2 ** 22 + 7, host: hostname() }));

    const reopened = openLedger(path);

    expect(reopened.ledger.state('a')).toBeUndefined();
    reopened.journal.close();
  });

  it('never takes over a lock held from another host', () => {
    const path = journalPath();
    openLedger(path).journal.close();
    writeFileSync(`${path}.lock`, JSON.stringify({ pid: 1, host: 'another-host' }));

    expect(() => openLedger(path)).toThrow(JournalLockedError);
  });

  it('writes the journal with mode 600', () => {
    const path = journalPath();
    const { journal, ledger } = openLedger(path);
    ledger.reserve({ key: 'a', amount: 1n });

    expect(statSync(path).mode & 0o777).toBe(0o600);
    journal.close();
  });

  it('drops a torn last line but refuses a corrupt line in the middle', () => {
    const path = journalPath();
    const { journal, ledger } = openLedger(path);
    ledger.reserve({ key: 'a', amount: 1n });
    journal.close();
    appendFileSync(path, '{"type":"reserve","key":"b"');

    const reopened = openLedger(path);
    expect(reopened.ledger.state('a')).toBe('unknown');
    reopened.journal.close();

    writeFileSync(path, `garbage\n${readFileSync(path, 'utf8')}`);
    expect(() => openLedger(path)).toThrow(JournalCorruptError);
  });

  it('releases the lock when the journal cannot be opened', () => {
    const path = journalPath();
    mkdirSync(path, { recursive: true });

    expect(() => openLedger(path)).toThrow(/EISDIR/);
    rmdirSync(path);

    const reopened = openLedger(path);
    expect(reopened.ledger.state('a')).toBeUndefined();
    reopened.journal.close();
  });

  it('accepts appends after a restart that dropped a torn last line', () => {
    const path = journalPath();
    const first = openLedger(path);
    first.ledger.reserve({ key: 'a', amount: 1n });
    first.journal.close();
    appendFileSync(path, '{"type":"reserve","key":"b"');

    const second = openLedger(path);
    second.ledger.reserve({ key: 'c', amount: 1n });
    second.journal.close();

    const third = openLedger(path);
    expect(third.ledger.state('a')).toBe('unknown');
    expect(third.ledger.state('b')).toBeUndefined();
    expect(third.ledger.state('c')).toBe('unknown');
    third.journal.close();
  });

  it('keeps a complete last record that lost only its newline', () => {
    const path = journalPath();
    const first = openLedger(path);
    first.ledger.reserve({ key: 'a', amount: 1n });
    first.journal.close();
    writeFileSync(path, readFileSync(path, 'utf8').trimEnd());

    const second = openLedger(path);
    second.ledger.reserve({ key: 'b', amount: 1n });
    second.journal.close();

    const third = openLedger(path);
    expect(third.ledger.state('a')).toBe('unknown');
    expect(third.ledger.state('b')).toBe('unknown');
    third.journal.close();
  });

  it('refuses a line that is not JSON even when every value is an entry', () => {
    const path = journalPath();
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, 'garbage\n');
    const journal = openFileJournal({
      path,
      isEntry: (_value: unknown): _value is unknown => true,
      isDurable: false,
    });

    expect(() => journal.load()).toThrow(JournalCorruptError);
    journal.close();
  });

  it('refuses further appends after a write stores only part of a record', () => {
    const path = journalPath();
    const script = `
      import { openFileJournal } from ${JSON.stringify(new URL('./node.ts', import.meta.url).href)};
      const journal = openFileJournal({ path: ${JSON.stringify(path)}, isEntry: () => true, isDurable: false });
      const outcomes = [];
      for (const size of [300, 3000, 10]) {
        try { journal.append({ pad: 'x'.repeat(size) }); outcomes.push('ok'); }
        catch (error) { outcomes.push(error.code ?? error.message); }
      }
      journal.close();
      console.log(JSON.stringify(outcomes));
    `;

    const output = execFileSync(
      '/bin/sh',
      ['-c', 'ulimit -f 1 && exec "$0" --input-type=module -e "$1"', process.execPath, script],
      { encoding: 'utf8' }
    );
    const outcomes: unknown = JSON.parse(output);

    expect(Array.isArray(outcomes) && outcomes[0]).toBe('ok');
    expect(Array.isArray(outcomes) && outcomes[1]).not.toBe('ok');
    expect(Array.isArray(outcomes) && outcomes[2]).toMatch(/partial record/);
  });

  it('never treats a lock without a readable owner as stale', () => {
    const path = journalPath();
    openLedger(path).journal.close();
    writeFileSync(`${path}.lock`, '');

    expect(() => openLedger(path)).toThrow(/cannot be read/);
  });

  it('refuses a takeover while another process is taking over', () => {
    const path = journalPath();
    openLedger(path).journal.close();
    writeFileSync(`${path}.lock`, JSON.stringify({ pid: 2 ** 22 + 7, host: hostname() }));
    writeFileSync(`${path}.lock.break`, JSON.stringify({ pid: process.ppid, host: hostname() }));

    expect(() => openLedger(path)).toThrow(/taking over a stale lock/);
  });

  it('names the leftover file when a takeover did not finish', () => {
    const path = journalPath();
    openLedger(path).journal.close();
    writeFileSync(`${path}.lock`, JSON.stringify({ pid: 2 ** 22 + 7, host: hostname() }));
    writeFileSync(`${path}.lock.break`, JSON.stringify({ pid: 2 ** 22 + 9, host: hostname() }));

    expect(() => openLedger(path)).toThrow(/remove .*budget\.jsonl\.lock\.break/);
  });

  it('leaves only the journal and its lock in the state directory', () => {
    const path = journalPath();
    const { journal } = openLedger(path);

    expect(readdirSync(dirname(path)).sort()).toEqual(['budget.jsonl', 'budget.jsonl.lock']);
    journal.close();
    expect(existsSync(`${path}.lock`)).toBe(false);
  });
});
