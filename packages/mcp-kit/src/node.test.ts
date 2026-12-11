import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import { join } from 'node:path';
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
});
