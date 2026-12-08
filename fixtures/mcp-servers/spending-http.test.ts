import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { describe, expect, it } from 'vitest';

import { createSpendingWorld, type SpendingWorld } from './spending-fixtures.ts';
import { createSpendingServer } from './spending-server.ts';

type Answer = 'approve' | 'decline' | 'cannot_ask';

/** A 2026-07-28 client: confirmation travels as an input_required result the client answers and retries. */
async function connectModern(world: SpendingWorld, answer: Answer) {
  const handler = createMcpHandler(() => createSpendingServer(world.options), { legacy: 'reject' });
  const transport = new StreamableHTTPClientTransport(new URL('http://test.local/mcp'), {
    fetch: (url, init) => handler.fetch(new Request(url, init)),
  });
  const capabilities = answer === 'cannot_ask' ? {} : { elicitation: { form: {} } };
  const client = new Client(
    { name: 'test-harness', version: '1.0.0' },
    { capabilities, versionNegotiation: { mode: { pin: '2026-07-28' } } }
  );
  if (answer !== 'cannot_ask') {
    client.setRequestHandler('elicitation/create', () =>
      answer === 'approve'
        ? { action: 'accept', content: { approve: true } }
        : { action: 'decline' }
    );
  }
  await client.connect(transport);
  return client;
}

describe('spending server over Streamable HTTP, 2026-07-28', () => {
  it.each([
    { answer: 'approve', expected: { status: 'done', charged: '600' }, runs: 1 },
    {
      answer: 'decline',
      expected: { status: 'refused', refusal: { reason: 'confirmation_declined' } },
      runs: 0,
    },
    {
      answer: 'cannot_ask',
      expected: { status: 'refused', refusal: { reason: 'confirmation_unavailable' } },
      runs: 0,
    },
  ] as const)('confirms through input_required: $answer', async ({ answer, expected, runs }) => {
    const world = createSpendingWorld();
    const client = await connectModern(world, answer);

    const result = await client.callTool({
      name: 'run_job',
      arguments: { job: 'charge-600', max_cost_credits: 900, idempotency_key: `modern-${answer}` },
    });

    expect(result.structuredContent).toMatchObject(expected);
    expect(world.meter.runs).toHaveLength(runs);
  });

  it('holds no budget while the question is out with the person', async () => {
    const world = createSpendingWorld();
    const client = await connectModern(world, 'decline');

    await client.callTool({
      name: 'run_job',
      arguments: { job: 'charge-600', max_cost_credits: 900, idempotency_key: 'modern-held' },
    });

    expect(world.options.ledger.snapshot()).toMatchObject({ sessionSpent: 0n, unsettled: [] });
  });
});
