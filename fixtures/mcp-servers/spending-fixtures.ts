import { setTimeout as delay } from 'node:timers/promises';

import {
  BudgetLedger,
  createAuditLog,
  IdempotencyStore,
  memoryJournal,
  SecretRegistry,
  type BudgetRecord,
  type IdempotencyRecord,
} from '@cteic/mcp-kit';

import { isJobOutcome, type JobOutcome } from './job-outcome.ts';
import type { Meter, MeterOutcome } from './meter.ts';
import type { SpendingServerOptions } from './spending-server.ts';

export const METER_API_KEY = 'mk_test_4f9a1c2e7b';

/**
 * A fake meter. Job names choose the behaviour: `charge-<n>` charges n, `reject` refuses
 * before charging, `lost` charges and then loses the answer, as a timeout would.
 */
export function createFakeMeter(): Meter & { runs: string[]; settled: Map<string, MeterOutcome> } {
  const runs: string[] = [];
  const settled = new Map<string, MeterOutcome>();
  return {
    runs,
    settled,
    run: async ({ job, key, maxCost }) => {
      runs.push(key);
      await delay(5);
      if (job === 'reject') return { status: 'rejected' };
      const charged = job === 'lost' ? maxCost - 50n : BigInt(job.replace('charge-', ''));
      settled.set(key, { status: 'charged', charged });
      if (job === 'lost')
        throw new Error(`timeout calling https://meter.example/run?api_key=${METER_API_KEY}`);
      return { status: 'charged', charged };
    },
    status: (key) => Promise.resolve(settled.get(key) ?? 'not_found'),
  };
}

export interface SpendingWorld {
  options: SpendingServerOptions;
  meter: ReturnType<typeof createFakeMeter>;
  secrets: SecretRegistry;
  auditLines: string[];
  budgetJournal: ReturnType<typeof memoryJournal<BudgetRecord>>;
  jobJournal: ReturnType<typeof memoryJournal<IdempotencyRecord>>;
}

/** Everything a spending server needs, with in-memory journals a test can reopen as a restart. */
export function createSpendingWorld(previous?: SpendingWorld): SpendingWorld {
  const secrets = new SecretRegistry();
  secrets.add('meter_api_key', METER_API_KEY);
  const auditLines: string[] = [];
  const meter = previous?.meter ?? createFakeMeter();
  const budgetJournal = previous?.budgetJournal ?? memoryJournal<BudgetRecord>();
  const jobJournal = previous?.jobJournal ?? memoryJournal<IdempotencyRecord>();
  const options: SpendingServerOptions = {
    meter,
    ledger: new BudgetLedger({
      limits: { perCall: 2_000n, perSession: 1_000n, perPeriod: 5_000n },
      sessionId: `session-${String(previous === undefined ? 1 : 2)}`,
      journal: budgetJournal,
    }),
    jobs: new IdempotencyStore<JobOutcome>({ isOutcome: isJobOutcome, journal: jobJournal }),
    audit: createAuditLog({ secrets, sink: { write: (line) => auditLines.push(line) } }),
    confirmAbove: 500n,
    stateKey: new TextEncoder().encode('a-test-only-state-key-of-32-bytes!!'),
  };
  return { options, meter, secrets, auditLines, budgetJournal, jobJournal };
}
