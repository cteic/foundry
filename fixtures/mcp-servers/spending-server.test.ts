import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from '@modelcontextprotocol/client';
import { describe, expect, it } from 'vitest';

import {
  assertNoSecrets,
  connectInMemory,
  createTranscript,
  type Transcript,
} from '@cteic/mcp-kit/testing';

import { isRecord } from './guards.ts';
import { createSpendingWorld, type SpendingWorld } from './spending-fixtures.ts';
import { createSpendingServer } from './spending-server.ts';

type Answer = 'approve' | 'decline' | 'cannot_ask';

async function connect(
  world: SpendingWorld,
  answer: Answer = 'cannot_ask',
  transcript?: Transcript
) {
  const capabilities = answer === 'cannot_ask' ? {} : { elicitation: { form: {} } };
  const client = new Client({ name: 'test-harness', version: '1.0.0' }, { capabilities });
  if (answer !== 'cannot_ask') {
    client.setRequestHandler('elicitation/create', () =>
      answer === 'approve'
        ? { action: 'accept', content: { approve: true } }
        : { action: 'decline' }
    );
  }
  const options = transcript === undefined ? {} : { transcript };
  await connectInMemory({ server: createSpendingServer(world.options), client, ...options });
  return client;
}

function runJob(client: Client, job: string, call: { cap: number; key: string }) {
  return client.callTool({
    name: 'run_job',
    arguments: { job, max_cost_credits: call.cap, idempotency_key: call.key },
  });
}

async function budget(client: Client): Promise<unknown> {
  const result = await client.callTool({ name: 'budget_status', arguments: {} });
  return result.structuredContent;
}

function failAuditOnce(world: SpendingWorld, event: string): void {
  const audit = world.options.audit;
  let hasFailed = false;
  world.options.audit = {
    record: (name, fields) => {
      if (name === event && !hasFailed) {
        hasFailed = true;
        throw new Error('audit disk full');
      }
      audit.record(name, fields);
    },
  };
}

function withinASecond<T>(call: Promise<T>): Promise<T | 'still waiting'> {
  return Promise.race([call, delay(1_000).then(() => 'still waiting' as const)]);
}

function status(result: Awaited<ReturnType<typeof runJob>>): unknown {
  const content: unknown = result.structuredContent;
  return isRecord(content) ? content.status : undefined;
}

describe('spending server', () => {
  it('declares run_job as acting on the world, and requires a cap with no default', async () => {
    const client = await connect(createSpendingWorld());

    const { tools } = await client.listTools();
    const run = tools.find((tool) => tool.name === 'run_job');

    expect(run?.annotations).toMatchObject({ readOnlyHint: false, idempotentHint: true });
    expect(run?.inputSchema.required).toContain('max_cost_credits');
  });

  it('stops 15 parallel calls of 100 at the 1,000 session budget', async () => {
    const world = createSpendingWorld();
    const client = await connect(world);

    const results = await Promise.all(
      Array.from({ length: 15 }, (_, index) =>
        runJob(client, 'charge-100', {
          cap: 100,
          key: `parallel-${String(index).padStart(2, '0')}`,
        })
      )
    );

    expect(results.filter((result) => status(result) === 'done')).toHaveLength(10);
    expect(world.meter.charged()).toBe(1_000n);
    expect(await budget(client)).toMatchObject({ sessionSpent: '1000', available: '0' });
  });

  it('runs once for the same key sent twice at the same time', async () => {
    const world = createSpendingWorld();
    const client = await connect(world);

    const [first, second] = await Promise.all([
      runJob(client, 'charge-40', { cap: 100, key: 'same-key-1' }),
      runJob(client, 'charge-40', { cap: 100, key: 'same-key-1' }),
    ]);

    expect(world.meter.charged()).toBe(40n);
    expect(first.structuredContent).toEqual(second.structuredContent);
  });

  it('keeps a lost answer counted, and settles it only from the meter', async () => {
    const world = createSpendingWorld();
    const client = await connect(world);

    const lost = await runJob(client, 'lost', { cap: 300, key: 'lost-key-1' });
    const before = await budget(client);
    await client.callTool({ name: 'check_job', arguments: { idempotency_key: 'lost-key-1' } });

    expect(status(lost)).toBe('outcome_unknown');
    expect(before).toMatchObject({ sessionSpent: '300', unsettled: ['lost-key-1'] });
    expect(await budget(client)).toMatchObject({ sessionSpent: '250', unsettled: [] });
  });

  it('refuses a charge above the threshold when the client cannot ask the person', async () => {
    const world = createSpendingWorld();
    const client = await connect(world, 'cannot_ask');

    const result = await runJob(client, 'charge-600', { cap: 900, key: 'no-ask-key' });

    expect(result.isError).toBe(true);
    expect(world.meter.charged()).toBe(0n);
    expect(await budget(client)).toMatchObject({ available: '1000', sessionSpent: '0' });
  });

  it.each([
    ['approve', 'done'],
    ['decline', 'refused'],
  ] as const)(
    'asks the person over 2025-11-25 and acts only on approval (%s)',
    async (answer, expected) => {
      const world = createSpendingWorld();
      const client = await connect(world, answer);

      const result = await runJob(client, 'charge-600', { cap: 900, key: `ask-${answer}-1` });

      expect(status(result)).toBe(expected);
    }
  );

  it('answers a key left unfinished by a restart as unknown, never as new', async () => {
    const first = createSpendingWorld();
    first.options.jobs.begin('crash-key-1', { job: 'charge-100', cap: '100' });
    first.options.ledger.reserve({ key: 'crash-key-1', amount: 100n });
    const restarted = createSpendingWorld(first);
    const client = await connect(restarted);

    const result = await runJob(client, 'charge-100', { cap: 100, key: 'crash-key-1' });

    expect(result.structuredContent).toMatchObject({
      status: 'outcome_unknown',
      refusal: { reason: 'outcome_unknown' },
    });
    expect(JSON.stringify(result.content[0])).toContain('may have run before a restart');
    expect(restarted.meter.charged()).toBe(0n);
  });

  it('settles the key and frees the budget when the audit fails before the job is sent', async () => {
    const world = createSpendingWorld();
    failAuditOnce(world, 'job_sent');
    const client = await connect(world);

    const failed = await runJob(client, 'charge-100', { cap: 100, key: 'audit-sent-1' });
    const retried = await withinASecond(
      runJob(client, 'charge-100', { cap: 100, key: 'audit-sent-1' })
    );

    expect(failed.isError).toBe(true);
    expect(retried !== 'still waiting' && retried.structuredContent).toMatchObject({
      status: 'refused',
      refusal: { reason: 'not_sent' },
    });
    expect(world.meter.charged()).toBe(0n);
    expect(await budget(client)).toMatchObject({ sessionSpent: '0', unsettled: [] });
  });

  it('keeps a known charge when the audit fails after the meter answers', async () => {
    const world = createSpendingWorld();
    failAuditOnce(world, 'job_charged');
    const client = await connect(world);

    const failed = await runJob(client, 'charge-100', { cap: 100, key: 'audit-charged-1' });
    const retried = await withinASecond(
      runJob(client, 'charge-100', { cap: 100, key: 'audit-charged-1' })
    );

    expect(failed.isError).toBe(true);
    expect(retried !== 'still waiting' && retried.structuredContent).toMatchObject({
      status: 'done',
      charged: '100',
    });
    expect(world.meter.charged()).toBe(100n);
    expect(await budget(client)).toMatchObject({ sessionSpent: '100', unsettled: [] });
  });

  it('reports a charge above the cap as done and counts all of it', async () => {
    const world = createSpendingWorld();
    const client = await connect(world);

    const result = await withinASecond(
      runJob(client, 'charge-150', { cap: 100, key: 'overspend-1' })
    );

    expect(result !== 'still waiting' && result.structuredContent).toMatchObject({
      status: 'done',
      charged: '150',
    });
    expect(await budget(client)).toMatchObject({ sessionSpent: '150', unsettled: [] });
  });

  it('answers two parallel check_job calls for one key without an error', async () => {
    const world = createSpendingWorld();
    const client = await connect(world);
    await runJob(client, 'lost', { cap: 300, key: 'lost-twice-1' });

    const checks = await Promise.all([
      client.callTool({ name: 'check_job', arguments: { idempotency_key: 'lost-twice-1' } }),
      client.callTool({ name: 'check_job', arguments: { idempotency_key: 'lost-twice-1' } }),
    ]);

    expect(checks.map((check) => check.isError ?? false)).toEqual([false, false]);
    expect(checks.map((check) => check.structuredContent)).toEqual(
      expect.arrayContaining([
        { key: 'lost-twice-1', state: 'charged' },
        { key: 'lost-twice-1', state: 'settled' },
      ])
    );
    expect(await budget(client)).toMatchObject({ sessionSpent: '250', unsettled: [] });
  });

  it('leaves no secret in the transcript or the audit log', async () => {
    const world = createSpendingWorld();
    const transcript = createTranscript();
    const client = await connect(world, 'approve', transcript);

    await runJob(client, 'lost', { cap: 200, key: 'audit-key-1' });
    await runJob(client, 'charge-700', { cap: 800, key: 'audit-key-2' });

    expect(() => {
      assertNoSecrets(transcript.toJsonLines(), world.secrets, 'transcript');
      assertNoSecrets(world.auditLines.join('\n'), world.secrets, 'audit log');
    }).not.toThrow();
    expect(world.auditLines.join('\n')).toContain('job_outcome_unknown');
  });

  it('matches the recorded transcript, kept as evidence of what the server says', async () => {
    const path = new URL('./transcripts/spending.jsonl', import.meta.url);
    const world = createSpendingWorld();
    const transcript = createTranscript(world.secrets);
    const client = await connect(world, 'approve', transcript);

    await runJob(client, 'charge-600', { cap: 900, key: 'evidence-key-1' });
    await runJob(client, 'charge-600', { cap: 900, key: 'evidence-key-2' });
    await runJob(client, 'lost', { cap: 300, key: 'evidence-key-3' });

    if (process.env.UPDATE_TRANSCRIPTS === '1' || !existsSync(path)) {
      writeFileSync(path, transcript.toJsonLines());
    }
    expect(transcript.toJsonLines()).toBe(readFileSync(path, 'utf8'));
  });
});
